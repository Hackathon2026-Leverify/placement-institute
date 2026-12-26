/* Static-site stand-in for the server (only in the Netlify build; the Cloud Run app never loads it).
   It answers the website's /api calls from this browser's storage, using the same rules as the server (pi-core.js,
   inlined by scripts/build-site.mjs), so the forms, the career dashboard and the admin dashboard all work on a
   static preview. Nothing leaves the browser; everything is labelled as a preview. */
const KEY = 'pi-demo-db', TEAM = 'pi-demo-team';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || null; } catch { return null; } };
let db = null;
const D = () => { // first use: this browser's saved copy, or the site's published data (data.js loads after this file)
  if (db) return db;
  db = read();
  if (!db) {
    const seed = window.SITE_DATA || {};
    db = {};
    for (const c of ['companies', 'jobs', 'stories', 'batches', 'trainers']) for (const x of seed[c] || []) if (x && x.id) (db[c] = db[c] || {})[x.id] = { ...x };
    if (seed.contact) db.site = { contact: { ...seed.contact } };
  } else { // a copy saved earlier: published details fill in anything still empty there
    const pubc = (window.SITE_DATA || {}).contact || {};
    const c = ((db.site = db.site || {}).contact = db.site.contact || {});
    for (const [k, v] of Object.entries(pubc)) if (v && !c[k]) c[k] = v;
  }
  return db;
};
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(D())); } catch {} };
const clone = v => JSON.parse(JSON.stringify(v));
const store = {
  kind: 'browser',
  async list(c) { return Object.entries(D()[c] || {}).map(([id, v]) => ({ id, ...clone(v) })); },
  async get(c, id) { const v = D()[c]?.[id]; return v ? { id, ...clone(v) } : null; },
  async set(c, id, data) { (D()[c] = D()[c] || {})[id] = clone(data); persist(); return { id, ...clone(data) }; },
  async del(c, id) { if (D()[c]) delete D()[c][id]; persist(); }
};

const VID = /^v_[a-f0-9]{32}$/, ID = /^[a-zA-Z0-9_-]{1,64}$/;
const LABEL = { companies: 'company', jobs: 'job', stories: 'story', batches: 'batch', trainers: 'trainer' };
const me = () => { try { return localStorage.getItem(TEAM) ? { signedIn: true, email: 'demo@preview', name: 'Demo admin' } : null; } catch { return null; } };
const json = (body, status = 200) => new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'X-PI-Demo': '1' } });
const err = (status, error) => json({ error }, status);

async function handle(method, url, headers, body) {
  const p = url.pathname, vid = VID.test(headers.get('X-Visitor-Id') || '') ? headers.get('X-Visitor-Id') : '';
  const team = me(), by = 'Demo admin';
  const needTeam = () => team ? null : err(401, 'Team sign-in required');
  const needVid = () => vid ? null : err(400, 'Missing visitor id');
  let m;

  // sign-in (demo: one button, saved in this browser)
  if (p === '/api/auth/config') return json({ clientId: '', devLogin: true, demo: true });
  if (p === '/api/auth/me') return json(team || { signedIn: false });
  if (p === '/api/auth/dev' && method === 'POST') { localStorage.setItem(TEAM, '1'); return json(me()); }
  if (p === '/api/auth/logout') { localStorage.removeItem(TEAM); return json({ signedIn: false }); }

  // public content
  if (p === '/api/content') {
    const [companies, jobs, stories, batches, trainers, contact] = await Promise.all(['companies', 'jobs', 'stories', 'batches', 'trainers'].map(c => store.list(c)).concat(store.get('site', 'contact')));
    return json({ companies, jobs, stories, batches: batches.filter(b => b.status !== 'Draft'), trainers, contact: publicSettings(contact) });
  }
  if ((m = p.match(/^\/api\/(companies|jobs|stories|batches|trainers)(?:\/([^/]+))?$/))) {
    const [, col, id] = m;
    if (!id && method === 'GET') return json(await store.list(col));
    if (!id) return err(404, 'Not found');
    const no = needTeam(); if (no) return no;
    if (!ID.test(id)) return err(400, 'Bad id');
    if (method === 'PUT') {
      const data = pick(col, body), need = missing(col, data);
      if (need.length) return err(400, `Please fill in: ${need.join(', ')}`);
      const old = await store.get(col, id), saved = await store.set(col, id, data);
      await logAction(store, by, `${old ? 'Edited' : 'Added'} ${LABEL[col]}: ${data.name || data.title}`);
      return json(saved);
    }
    if (method === 'DELETE') { const old = await store.get(col, id); await store.del(col, id); if (old) await logAction(store, by, `Removed ${LABEL[col]}: ${old.name || old.title}`); return json(null, 204); }
  }

  // settings and inbox
  if (p === '/api/site/settings') { const no = needTeam(); if (no) return no; return json(cleanSettings({}, (await store.get('site', 'contact')) || {})); }
  if (p === '/api/site/contact' && method === 'PUT') { const no = needTeam(); if (no) return no; const s = await store.set('site', 'contact', cleanSettings(body, (await store.get('site', 'contact')) || {})); await logAction(store, by, 'Updated the website settings'); return json(s); }
  if (p === '/api/site/inbox') {
    const no = needTeam(); if (no) return no;
    if (method === 'PUT') { const ids = a => (Array.isArray(a) ? a.filter(x => ID.test(x)) : []); return json(await store.set('site', 'inbox', { done: ids(body?.done), hidden: ids(body?.hidden) })); }
    return json((await store.get('site', 'inbox')) || { done: [], hidden: [] });
  }
  if (p === '/api/requests') { const no = needTeam(); if (no) return no; return json(await store.list('requests')); }

  // visitor: own requests, profile, talent pool, applications
  if (p === '/api/me/requests') {
    const no = needVid(); if (no) return no;
    if (method === 'PUT') {
      const items = (Array.isArray(body?.items) ? body.items : []).slice(-40).map(r => ({ id: ID.test(r?.id) ? r.id : newId('r'), who: str(r?.who, 20), name: str(r?.name, 120), contact: str(r?.contact, 120), topic: str(r?.topic, 160), details: str(r?.details, 3000), status: 'new', added: Number(r?.added) || Date.now() }));
      return json(await store.set('requests', vid, { items, updated: Date.now() }));
    }
    return json((await store.get('requests', vid)) || { items: [] });
  }
  if (p === '/api/me/profile') {
    const no = needVid(); if (no) return no;
    if (method === 'PUT') { await store.set('visitors', vid, { profile: JSON.stringify(body ?? {}), updated: Date.now() }); return json(null, 204); }
    if (method === 'DELETE') { await store.del('visitors', vid); return json(null, 204); }
    const d = await store.get('visitors', vid); return json(d?.profile ? JSON.parse(d.profile) : null);
  }
  if (p === '/api/me/talent') {
    const no = needVid(); if (no) return no;
    if (method === 'DELETE') { await store.del('talent', vid); return json(null, 204); }
    if (method === 'PUT') {
      const b = body || {}; if (b.consent !== true) return err(400, 'Consent is required');
      const old = await store.get('talent', vid);
      const t = { code: 'PI-' + vid.slice(2, 8).toUpperCase(), consent: true, joined: old?.joined || Date.now(), updated: Date.now(), name: str(b.name, 120), contact: str(b.contact, 160), field: CAREER_FIELDS.includes(b.field) ? b.field : '', degree: str(b.degree, 160), university: str(b.university, 160), city: str(b.city, 80), stage: str(b.stage, 80), skills: str(b.skills, 600), target_role: str(b.target_role, 160), availability: str(b.availability, 80), languages: str(b.languages, 120), readiness: Number.isFinite(+b.readiness) && b.readiness !== null && b.readiness !== '' ? Math.max(0, Math.min(100, Math.round(+b.readiness))) : null };
      if (!t.name || !t.contact) return err(400, 'Name and contact are required');
      return json(await store.set('talent', vid, t));
    }
    const t = await store.get('talent', vid); return json(t ? { ...t, id: undefined } : null);
  }
  if (p === '/api/talent') { const no = needTeam(); if (no) return no; return json((await store.list('talent')).map(t => ({ ...t, id: undefined })).sort((a, b) => (b.updated || 0) - (a.updated || 0))); }
  if (p === '/api/apply' && method === 'POST') return json(await createLead(store, { kind: String(body?.kind || ''), fields: body?.fields, vid }), 201);
  if (p === '/api/me/applications') { const no = needVid(); if (no) return no; return json(await myApplications(store, vid)); }

  // admin
  if (p.startsWith('/api/admin/')) {
    const no = needTeam(); if (no) return no;
    if (p === '/api/admin/overview') return json(await overview(store));
    if (p === '/api/admin/leads') return json(await listLeads(store));
    if (p === '/api/admin/leads.csv') { const kind = KINDS[url.searchParams.get('kind')] ? url.searchParams.get('kind') : ''; return new Response(leadsCsv((await listLeads(store)).filter(l => !kind || l.kind === kind), await store.list('batches')), { headers: { 'Content-Type': 'text/csv' } }); }
    if (p === '/api/admin/learners') { const [docs, talent] = await Promise.all([store.list('visitors'), store.list('talent')]); return json(docs.map(d => learnerSummary(d, talent)).filter(Boolean).sort((a, b) => b.updated - a.updated)); }
    if (p === '/api/admin/log') return json((await store.list('log')).sort((a, b) => b.at - a.at).slice(0, 200).map(({ id, ...x }) => x));
    if ((m = p.match(/^\/api\/admin\/leads\/([^/]+)$/))) {
      if (method === 'PATCH') return json(await updateLead(store, m[1], body, by));
      if (method === 'DELETE') { const l = await store.get('leads', m[1]); if (l) { await store.del('leads', m[1]); await logAction(store, by, `Deleted ${KINDS[l.kind]}: ${l.fields?.name || ''}`); } return json(null, 204); }
    }
  }
  return err(404, 'Not found'); // includes /api/ai and /api/ops: the AI needs the real server
}

const realFetch = window.fetch.bind(window);
window.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' || input instanceof URL ? String(input) : input.url, location.href);
  if (url.origin !== location.origin || !url.pathname.startsWith('/api/')) return realFetch(input, init);
  const method = String(init.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
  const headers = new Headers(init.headers || (input instanceof Request ? input.headers : undefined));
  let body = null; try { body = init.body ? JSON.parse(init.body) : null; } catch { body = null; }
  await new Promise(r => setTimeout(r, 60)); // feel like a network call
  try { return await handle(method, url, headers, body); }
  catch (e) { return err(e.status || 500, e.expose ? e.message : 'Something went wrong'); }
};

/* demo helpers for the admin dashboard: sample records (clearly marked) and a full reset */
window.PI_DEMO = {
  async fill() {
    const day = 864e5, now = Date.now(), b = 'bsample';
    await store.set('batches', b, { name: 'Sample batch (demo)', start: new Date(now + 20 * day).toISOString().slice(0, 10), end: new Date(now + 80 * day).toISOString().slice(0, 10), city: 'Lahore', mode: 'In person and online', schedule: 'Mon to Thu, 6 to 9 pm', seats: '30', status: 'Draft', notes: 'Sample record for trying the dashboard.', added: now });
    const people = [
      ['join', 'new', 2, { name: 'Sample student A', phone: '0300 0000001', email: 'student.a@example.com', city: 'Lahore', university: 'University of the Punjab', degree: 'BBA', field: 'Business & Marketing', job: 'Management trainee' }],
      ['join', 'contacted', 5, { name: 'Sample student B', phone: '0300 0000002', email: 'student.b@example.com', city: 'Islamabad', university: 'COMSATS University Islamabad', degree: 'BS Computer Science', field: 'Computing & IT', job: 'Junior developer' }],
      ['join', 'enrolled', 9, { name: 'Sample student C', phone: '0300 0000003', email: 'student.c@example.com', city: 'Karachi', university: 'University of Karachi', degree: 'BS Accounting & Finance', field: 'Accounting & Finance', job: 'Accounts officer' }],
      ['hire', 'new', 1, { company: 'Sample Company Ltd', name: 'Sample HR contact', phone: '042 0000004', email: 'hr@example.com', role: 'Sales trainee', field: 'Business & Marketing', count: '3', city: 'Lahore' }],
      ['uni', 'talks', 6, { university: 'Sample University', city: 'Multan', name: 'Sample career officer', role: 'Career services', phone: '061 0000005', email: 'careers@example.com' }]
    ];
    for (const [kind, status, ago, fields] of people) {
      const added = now - ago * day;
      await store.set('leads', newId('a'), { kind, status, fields, vid: '', batch: status === 'enrolled' ? b : '', owner: '', notes: [{ at: added, by: 'Demo', text: 'Sample record for trying the dashboard.' }], history: [{ at: added, by: 'Website form', status: 'new' }].concat(status === 'new' ? [] : [{ at: added + day, by: 'Demo admin', status }]), added, updated: added + day });
    }
    await logAction(store, 'Demo admin', 'Added sample records');
  },
  reset() { for (const k of [KEY, TEAM, 'pi-profile']) localStorage.removeItem(k); db = null; }
};
