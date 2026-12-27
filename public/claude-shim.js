/* Adapter: gives the website the same window.claude.use(...) features it had as a Claude artifact,
   backed by this app's own server (Firestore, Google sign-in, Claude API proxy) and the browser's
   built-in speech features. Load before app.js. */
(() => {
  'use strict';

  /* ---------- anonymous visitor id (keys the private career profile) ---------- */
  let vid = '';
  try { vid = localStorage.getItem('pi-visitor') || ''; } catch (e) {}
  if (!/^v_[a-f0-9]{32}$/.test(vid)) {
    const b = new Uint8Array(16); crypto.getRandomValues(b);
    vid = 'v_' + [...b].map(x => x.toString(16).padStart(2, '0')).join('');
    try { localStorage.setItem('pi-visitor', vid); } catch (e) {}
  }

  async function api(path, opts = {}) {
    const r = await fetch(path, {
      credentials: 'same-origin', ...opts,
      headers: { 'Content-Type': 'application/json', 'X-Visitor-Id': vid, ...(opts.headers || {}) }
    });
    if (!r.ok) {
      let body = {}; try { body = await r.json(); } catch (e) {}
      throw Object.assign(new Error(body.error || 'HTTP ' + r.status), { status: r.status, code: body.code });
    }
    return r.status === 204 ? null : r.json();
  }
  const put = (p, body) => api(p, { method: 'PUT', body: JSON.stringify(body) });

  /* ---------- team session ---------- */
  let team = null;
  const teamReady = api('/api/auth/me').then(m => { team = m.signedIn ? m : null; }).catch(() => {});

  /* ---------- db ---------- */
  const freeze = o => Object.freeze(JSON.parse(JSON.stringify(o)));
  const docSnap = (id, data) => ({ id, exists: data != null, data: () => (data == null ? undefined : freeze(data)), metadata: { fromCache: false } });
  const colSnap = list => ({ docs: list.map(x => docSnap(x.id, x)), size: list.length, empty: !list.length, metadata: { fromCache: false } });

  // Each "source" is one server resource that one or more listeners watch.
  const sources = new Map();
  function source(key, fetcher) {
    if (!sources.has(key)) sources.set(key, { key, fetcher, subs: new Set(), last: undefined, loading: null });
    return sources.get(key);
  }
  async function refresh(src) {
    if (src.loading) return src.loading;
    src.loading = (async () => {
      try { src.last = await src.fetcher(); for (const s of src.subs) s.ok(src.last); }
      catch (e) { for (const s of src.subs) s.err && s.err(e); }
      finally { src.loading = null; }
    })();
    return src.loading;
  }
  setInterval(() => { if (document.visibilityState === 'visible') for (const s of sources.values()) if (s.subs.size) refresh(s); }, 180000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') for (const s of sources.values()) if (s.subs.size) refresh(s); });

  const content = source('content', () => api('/api/content'));
  const inbox = source('inbox', () => api('/api/site/inbox'));
  const requests = source('requests', () => api('/api/requests'));
  const CONTENT = ['companies', 'jobs', 'stories', 'batches', 'trainers'];

  function watch(src, map, cb, err) {
    const sub = { ok: v => cb(map(v)), err };
    src.subs.add(sub);
    if (src.last !== undefined) setTimeout(() => sub.ok(src.last), 0);
    refresh(src);
    return () => src.subs.delete(sub);
  }

  function resolve(path) {
    const p = String(path).split('/').filter(Boolean);
    if (p.length === 1 && CONTENT.includes(p[0])) return { kind: 'col', col: p[0] };
    if (p.length === 1 && p[0] === 'requests') return { kind: 'requests' };
    if (p.length === 2 && CONTENT.includes(p[0])) return { kind: 'item', col: p[0], id: p[1] };
    if (p.join('/') === 'site/contact') return { kind: 'contact' };
    if (p.join('/') === 'site/inbox') return { kind: 'inbox' };
    if (p.length === 2 && p[0] === 'requests') return { kind: 'myRequests' };
    if (p.length === 4 && p[0] === 'data' && p[1] === 'users' && p[3] === 'profile') return { kind: 'profile' };
    throw new Error('Unsupported path: ' + path);
  }

  const db = {
    collection(path) {
      const r = resolve(path);
      if (r.kind === 'col') {
        const map = c => colSnap(c[r.col] || []);
        return { onSnapshot: (cb, err) => watch(content, map, cb, err), get: async () => map(await api('/api/content')) };
      }
      if (r.kind === 'requests') {
        return { onSnapshot: (cb, err) => watch(requests, l => colSnap(l), cb, err), get: async () => colSnap(await api('/api/requests')) };
      }
      throw new Error('Unsupported collection: ' + path);
    },
    doc(path) {
      const r = resolve(path);
      switch (r.kind) {
        case 'item': return {
          get: async () => { const c = await api('/api/content'); return docSnap(r.id, (c[r.col] || []).find(x => x.id === r.id)); },
          onSnapshot: (cb, err) => watch(content, c => docSnap(r.id, (c[r.col] || []).find(x => x.id === r.id)), cb, err),
          set: async data => { await put(`/api/${r.col}/${encodeURIComponent(r.id)}`, data); refresh(content); },
          delete: async () => { await api(`/api/${r.col}/${encodeURIComponent(r.id)}`, { method: 'DELETE' }); refresh(content); }
        };
        case 'contact': return {
          get: async () => docSnap('contact', (await api('/api/content')).contact || null),
          onSnapshot: (cb, err) => watch(content, c => docSnap('contact', c.contact && Object.keys(c.contact).length ? c.contact : null), cb, err),
          set: async data => { await put('/api/site/contact', data); refresh(content); }
        };
        case 'inbox': return {
          get: async () => docSnap('inbox', await api('/api/site/inbox')),
          onSnapshot: (cb, err) => watch(inbox, v => docSnap('inbox', v), cb, err),
          set: async data => { await put('/api/site/inbox', data); refresh(inbox); }
        };
        case 'myRequests': return {
          get: async () => { const v = await api('/api/me/requests'); return docSnap('mine', v && v.items && v.items.length ? v : null); },
          set: async data => { await put('/api/me/requests', data); if (requests.subs.size) refresh(requests); }
        };
        case 'profile': return {
          get: async () => docSnap('profile', await api('/api/me/profile')),
          set: async data => { await put('/api/me/profile', data); },
          delete: async () => { await api('/api/me/profile', { method: 'DELETE' }); }
        };
      }
      throw new Error('Unsupported doc: ' + path);
    }
  };

  /* ---------- user ---------- */
  const user = {
    id: async () => vid,
    me: async () => ({ id: vid, name: team ? team.name || team.email : '' }),
    isOwner: async () => { await teamReady; return !!team; },
    canEdit: async () => { await teamReady; return !!team; },
    can: async () => { await teamReady; return !!team; },
    profiles: async ids => Object.fromEntries((ids || []).map(i => [i, { id: i, name: '' }]))
  };

  /* ---------- AI (Claude via /api/ai, tool loop runs here in the page) ---------- */
  async function sample(input, opts = {}) {
    const messages = typeof input === 'string' ? [{ role: 'user', content: input }] : input.map(m => ({ role: m.role, content: m.content }));
    const tools = opts.tools || [];
    const defs = tools.map(t => ({ name: t.name, description: t.description || '', input_schema: t.inputSchema || { type: 'object', properties: {} } }));
    opts.onText && opts.onText({ text: 'Thinking...', delta: '' });
    let text = '';
    const sources = [];
    for (let step = 0; step < 10; step++) {
      if (opts.signal && opts.signal.aborted) throw Object.assign(new Error('Aborted'), { name: 'AbortError', text });
      let r;
      try {
        r = await api('/api/ai', { method: 'POST', body: JSON.stringify({ messages, tools: defs, web: opts.web ?? defs.length > 0, effort: opts.modelTier === 'quick' ? 'low' : opts.modelTier === 'deep' ? 'high' : 'medium' }), signal: opts.signal });
      } catch (e) {
        if (e.name === 'AbortError') throw Object.assign(e, { text });
        throw { code: e.status === 429 ? 'rate_limited' : e.code === 'unavailable' ? 'unavailable' : 'failed', message: e.message, text };
      }
      const blocks = r.content || [];
      for (const b of blocks) for (const c of b.citations || []) if (c.url && /^https:\/\//.test(c.url) && !sources.some(s => s.url === c.url)) sources.push({ url: c.url, title: c.title || c.url });
      const said = blocks.filter(b => b.type === 'text').map(b => b.text).join('');
      if (said) { text = text ? text + '\n\n' + said : said; opts.onText && opts.onText({ text, delta: said }); }
      if (r.stop_reason === 'pause_turn') { messages.push({ role: 'assistant', content: blocks }); continue; } // long web search: resume the same turn
      if (r.stop_reason !== 'tool_use') break;
      messages.push({ role: 'assistant', content: blocks }); // thinking/fallback blocks go back unchanged
      const results = [];
      for (const b of blocks.filter(x => x.type === 'tool_use')) {
        const t = tools.find(x => x.name === b.name);
        try {
          if (!t) throw new Error('Unknown tool ' + b.name);
          const out = await t.execute(b.input || {});
          results.push({ type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(out ?? { ok: true }).slice(0, 20000) });
        } catch (e) {
          results.push({ type: 'tool_result', tool_use_id: b.id, is_error: true, content: String(e && e.message || e).slice(0, 2000) });
        }
      }
      messages.push({ role: 'user', content: results });
    }
    if (sources.length) { text += '\n\nSources:\n' + sources.slice(0, 5).map(s => `- [${s.title.replace(/[\[\]]/g, '')}](${s.url})`).join('\n'); opts.onText && opts.onText({ text, delta: '' }); }
    return { text, truncated: false, sources };
  }
  sample.json = async (input, opts = {}) => {
    const ask = typeof input === 'string' ? input + '\n\nReply with only valid JSON, no other text.' : input;
    const { text } = await sample(ask, { ...opts, tools: undefined });
    const m = text.match(/[\[{][\s\S]*[\]}]/);
    if (!m) throw { code: 'failed', message: 'No JSON in reply' };
    return JSON.parse(m[0]);
  };
  sample.limits = async () => ({ images: false, webSearch: true });

  /* ---------- speech out (browser voice) ---------- */
  const tts = 'speechSynthesis' in window ? (() => {
    const fns = new Set(); let rate = 1;
    const emit = s => fns.forEach(f => { try { f(s); } catch (e) {} });
    return {
      speak(text, o = {}) {
        const lines = Array.isArray(text) ? text.map(l => l.text).join('\n') : String(text);
        return new Promise((res, rej) => {
          speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(lines.slice(0, 2000));
          u.rate = o.rate || rate;
          if (o.language) u.lang = o.language;
          u.onstart = () => emit({ state: 'speaking' });
          u.onend = () => { emit({ state: 'idle', reason: 'completed' }); res(); };
          u.onerror = e => { emit({ state: 'idle', reason: e.error === 'interrupted' || e.error === 'canceled' ? 'viewer_stopped' : 'error' }); rej({ code: e.error || 'failed' }); };
          speechSynthesis.speak(u);
        });
      },
      stop() { speechSynthesis.cancel(); },
      pause() { speechSynthesis.pause(); }, resume() { speechSynthesis.resume(); },
      setRate(r) { rate = r; },
      onState(f) { fns.add(f); return () => fns.delete(f); },
      onLine() { return () => {}; }, onPosition() { return () => {}; }
    };
  })() : null;

  /* ---------- speech in (browser dictation, Chrome/Edge) ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const dictation = SR ? (() => {
    const on = { partial: new Set(), final: new Set(), state: new Set() };
    const emit = (k, v) => on[k].forEach(f => { try { f(v); } catch (e) {} });
    let rec = null, ended = null;
    return {
      start() {
        return new Promise((res, rej) => {
          rec = new SR(); rec.continuous = true; rec.interimResults = true; rec.lang = navigator.language || 'en-US';
          ended = new Promise(r => { rec.onend = () => { emit('state', { state: 'idle', reason: 'stopped' }); r(); }; });
          rec.onstart = () => { emit('state', { state: 'listening' }); res(); };
          rec.onerror = e => { const code = e.error === 'not-allowed' ? 'not_granted' : e.error; emit('state', { state: 'idle', reason: code }); rej({ code }); };
          rec.onresult = e => {
            let interim = '';
            for (let i = e.resultIndex; i < e.results.length; i++) {
              const t = e.results[i][0].transcript;
              if (e.results[i].isFinal) emit('final', { text: t.trim() }); else interim += t;
            }
            emit('partial', { text: interim });
          };
          rec.start();
        });
      },
      async stop() { if (rec) { rec.stop(); await ended; } },
      onPartial(f) { on.partial.add(f); return () => on.partial.delete(f); },
      onFinal(f) { on.final.add(f); return () => on.final.delete(f); },
      onState(f) { on.state.add(f); return () => on.state.delete(f); }
    };
  })() : null;

  /* ---------- downloads ---------- */
  const downloads = {
    async save({ filename, data }) {
      const type = /\.html?$/i.test(filename) ? 'text/html' : /\.json$/i.test(filename) ? 'application/json' : 'text/plain';
      const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: type + ';charset=utf-8' }));
      const a = Object.assign(document.createElement('a'), { href: url, download: filename || 'download.txt' });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }
  };

  const NS = { db, user, sample, tts, dictation, downloads };
  window.claude = { use: name => new Promise(r => setTimeout(() => r(NS[name] || null), 0)) };

  /* ---------- team sign-in for "Manage site" ---------- */
  let gisLoaded = null;
  const loadGis = () => gisLoaded || (gisLoaded = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = res; s.onerror = () => rej(new Error('Google sign-in could not load')); document.head.appendChild(s);
  }));
  const toast = m => { const t = document.getElementById('toast'); if (!t) return; t.textContent = m; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 3500); };

  function signedIn(m, turnOn) {
    team = m; footer();
    const d = document.getElementById('piLogin'); if (d && d.open) d.close();
    toast('Signed in as ' + m.email);
    if (turnOn) { const b = document.querySelector('[data-act="admin"]'); b && b.click(); }
  }

  async function openLogin() {
    let d = document.getElementById('piLogin');
    if (!d) {
      d = document.createElement('dialog'); d.id = 'piLogin';
      d.innerHTML = '<h3>Team sign-in</h3><p class="small">Sign in with your Google account to manage companies, jobs, stories and the team inbox. Only accounts on the team list can sign in.</p><div id="piGsi" style="min-height:44px;margin:16px 0"></div><p id="piErr" class="small" role="alert"></p><div class="row" style="justify-content:flex-end"><button type="button" class="ghost" id="piClose">Close</button></div>';
      document.body.appendChild(d);
      d.querySelector('#piClose').onclick = () => d.close();
    }
    const err = d.querySelector('#piErr'); err.textContent = '';
    d.showModal();
    let cfg = {};
    try { cfg = await api('/api/auth/config'); } catch (e) {}
    const box = d.querySelector('#piGsi'); box.innerHTML = '';
    if (cfg.devLogin) {
      const b = document.createElement('button'); b.className = 'btn'; b.textContent = 'Sign in (local test account)';
      b.onclick = async () => { try { signedIn(await api('/api/auth/dev', { method: 'POST' }), true); } catch (e) { err.textContent = e.message; } };
      box.appendChild(b); return;
    }
    if (!cfg.clientId) { err.textContent = 'Sign-in is not set up yet (GOOGLE_CLIENT_ID is missing on the server).'; return; }
    try {
      await loadGis();
      google.accounts.id.initialize({
        client_id: cfg.clientId,
        callback: async r => {
          try { signedIn(await api('/api/auth/google', { method: 'POST', body: JSON.stringify({ credential: r.credential }) }), true); }
          catch (e) { err.textContent = e.message; }
        }
      });
      google.accounts.id.renderButton(box, { theme: 'filled_black', size: 'large', text: 'signin_with', shape: 'pill' });
    } catch (e) { err.textContent = e.message; }
  }

  function footer() {
    const row = document.querySelector('footer .row'); if (!row) return;
    let b = document.getElementById('piSignOut');
    if (team && !b) {
      b = document.createElement('button'); b.id = 'piSignOut'; b.className = 'sm ghost';
      b.onclick = async () => { await api('/api/auth/logout', { method: 'POST' }).catch(() => {}); team = null; document.body.classList.remove('admin'); b.remove(); toast('Signed out'); };
      row.appendChild(b);
    }
    if (b) { if (team) b.textContent = 'Sign out (' + team.email + ')'; else b.remove(); }
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act="admin"]');
    if (!b || team || document.body.classList.contains('admin')) return;
    e.preventDefault(); e.stopImmediatePropagation();
    openLogin();
  }, true);
  teamReady.then(() => { if (document.readyState === 'loading') addEventListener('DOMContentLoaded', footer); else footer(); });
})();
