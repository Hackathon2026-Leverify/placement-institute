/* Accounts on the public website: sign up, sign in, sign out, account settings, password reset links.
   Signed-in people get their own private career dashboard (My career) that works on any device.
   Also counts page views for the owner's admin portal (no cookies, no tracking companies). */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const vid = () => { try { return localStorage.getItem('pi-visitor') || ''; } catch (e) { return ''; } };
  async function api(path, method = 'GET', body) {
    const r = await fetch(path, { method, credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Visitor-Id': vid() }, body: body ? JSON.stringify(body) : undefined });
    let data = null; try { data = r.status === 204 ? null : await r.json(); } catch (e) {}
    if (!r.ok) throw Object.assign(new Error((data && data.error) || 'Something went wrong. Please try again.'), { status: r.status, code: data && data.code });
    return data;
  }
  const toast = m => { const t = $('#toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 3500); };
  const first = n => String(n || '').split(' ')[0];

  let me = null, live = !window.PI_DEMO;
  // After signing in or out, start the dashboard fresh so nobody sees another person's saved copy.
  function fresh({ newVisitor = false } = {}) {
    try {
      localStorage.removeItem('pi-profile');
      if (newVisitor) localStorage.removeItem('pi-visitor');
    } catch (e) {}
    location.reload();
  }

  /* ---------- header button and My career ---------- */
  function paint() {
    document.body.classList.toggle('pi-in', !!me);
    const b = $('#acctBtn');
    if (b) {
      b.textContent = me ? first(me.name) || 'My account' : 'Sign in';
      b.setAttribute('aria-label', me ? 'Account menu, signed in as ' + me.name : 'Sign in or create an account');
      b.href = '/my-career';
      if (me) { b.setAttribute('aria-haspopup', 'menu'); b.setAttribute('aria-expanded', 'false'); } else { b.removeAttribute('aria-haspopup'); b.removeAttribute('aria-expanded'); }
    }
    closeMenu();
    const gate = $('#meGate');
    if (gate) gate.innerHTML = me ? '' : `
      <div class="acct-gate">
        <div><p class="eyebrow">Your free account</p><h2>Create your account to start your dashboard</h2>
          <p>Your readiness score, personal 8-week plan, CV and cover letters, interview practice, saved jobs and the status of your application, all in one private place. Sign in from any phone or computer.</p>
          <div class="row"><button class="btn" data-acct="signup">Create account</button><button class="btn ghost" data-acct="signin">I already have an account</button></div></div>
        <ul class="acct-list"><li>Private to you. Only you can see your dashboard.</li><li>Free. It takes one minute.</li><li>We use your email and phone number only to reply about the program.</li></ul>
      </div>`;
    const bar = $('#meAcct');
    if (bar) bar.innerHTML = me ? `<div class="acct-bar"><span>Signed in as <b>${esc(me.name)}</b> <span class="small">${esc(me.email)}</span></span><span class="row"><button class="sm ghost" data-acct="settings">Account settings</button><button class="sm ghost" data-acct="signout">Sign out</button></span></div>` : '';
    prefill();
  }
  function prefill() {
    if (!me) return;
    for (const p of ['j', 'h', 'u']) for (const [k, v] of [['name', me.name], ['email', me.email], ['phone', me.phone]]) { const el = $(`#${p}_${k}`); if (el && !el.value) el.value = v || ''; }
  }

  /* ---------- dialogs ---------- */
  function dlg() {
    let d = $('#acctDlg');
    if (!d) { d = document.createElement('dialog'); d.id = 'acctDlg'; d.className = 'acct-dlg'; document.body.appendChild(d); d.addEventListener('click', e => { if (e.target === d) d.close(); }); }
    return d;
  }
  const field = (name, label, type = 'text', extra = '') => `<label>${label}<input name="${name}" type="${type}" ${extra}></label>`;
  function form(d, html, onSubmit) {
    d.innerHTML = `<form novalidate>${html}<p class="acct-err" role="alert"></p></form><button class="acct-x ghost sm" aria-label="Close">✕</button>`;
    d.querySelector('.acct-x').onclick = () => d.close();
    const f = d.querySelector('form'), err = f.querySelector('.acct-err');
    f.querySelectorAll('[data-acct]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); open(b.dataset.acct); }));
    f.onsubmit = async e => {
      e.preventDefault(); err.textContent = '';
      if (!f.reportValidity()) return;
      const btn = f.querySelector('button.btn'); btn.disabled = true;
      try { await onSubmit(Object.fromEntries(new FormData(f)), f); } catch (x) { err.textContent = x.message; } finally { btn.disabled = false; }
    };
    if (!d.open) d.showModal();
    f.querySelector('input')?.focus();
    return f;
  }

  function open(kind, extra) {
    const d = dlg();
    if (!live) {
      d.innerHTML = '<h3>Accounts are coming soon</h3><p class="small">This preview of the website runs without a server, so accounts are switched off here.</p><button class="btn" onclick="this.closest(\'dialog\').close()">OK</button>';
      return d.open || d.showModal();
    }
    if (kind === 'signup') form(d, `<h3>Create your free account</h3><p class="small">Your own private career dashboard. Already have an account? <a href="#" data-acct="signin">Sign in</a></p>
        ${field('name', 'Full name', 'text', 'autocomplete="name" required minlength="2"')}
        ${field('email', 'Email', 'email', 'autocomplete="email" required')}
        ${field('phone', 'Phone number', 'tel', 'autocomplete="tel" required placeholder="e.g. 0300 1234567" pattern="[+0-9][0-9 \\(\\)\\-]{6,24}"')}
        ${field('password', 'Choose a password', 'password', 'autocomplete="new-password" required minlength="8"')}
        <p class="small">At least 8 characters. We reply by email only, and never share your details.</p>
        <button class="btn">Create account</button>`,
      async v => { await api('/api/account/signup', 'POST', v); toast('Welcome! Your account is ready.'); goDashboard(); });
    else if (kind === 'signin') form(d, `<h3>Sign in</h3><p class="small">New here? <a href="#" data-acct="signup">Create a free account</a></p>
        ${field('email', 'Email', 'email', 'autocomplete="username" required')}
        ${field('password', 'Password', 'password', 'autocomplete="current-password" required')}
        <button class="btn">Sign in</button>
        <p class="small" style="margin-top:14px"><a href="#" data-acct="forgot">Forgot your password?</a></p>`,
      async v => { await api('/api/account/signin', 'POST', v); fresh(); });
    else if (kind === 'forgot') {
      const email = ((document.querySelector('#contactFoot a[href^="mailto:"]') || {}).href || '').replace(/^mailto:/, '').split('?')[0];
      d.innerHTML = `<h3>Forgot your password?</h3><p>Email us from the address you signed up with${email ? ` at <a href="mailto:${esc(email)}?subject=${encodeURIComponent('Password reset')}">${esc(email)}</a>` : ''} and we will send you a link to choose a new password.</p><div class="row"><button class="btn" data-acct="signin">Back to sign in</button></div>`;
      if (!d.open) d.showModal();
    }
    else if (kind === 'reset') form(d, `<h3>Choose a new password</h3><p class="small">This link works once.</p>
        ${field('password', 'New password', 'password', 'autocomplete="new-password" required minlength="8"')}
        <button class="btn">Save and sign in</button>`,
      async v => { await api('/api/account/reset', 'POST', { token: extra, password: v.password }); toast('Your new password is saved.'); fresh(); });
    else if (kind === 'settings' && me) {
      form(d, `<h3>Account settings</h3>
        ${field('name', 'Full name', 'text', `required minlength="2" value="${esc(me.name)}"`)}
        <label>Email<input value="${esc(me.email)}" disabled></label>
        ${field('phone', 'Phone number', 'tel', `required pattern="[+0-9][0-9 \\(\\)\\-]{6,24}" value="${esc(me.phone)}"`)}
        <button class="btn">Save</button>
        <div class="acct-more"><a href="#" data-acct="password">Change password</a> · <a href="#" data-acct="delete">Delete my account</a></div>`,
        async v => { me = await api('/api/account', 'PUT', v); paint(); d.close(); toast('Saved'); });
    }
    else if (kind === 'password') form(d, `<h3>Change password</h3>
        ${field('current', 'Current password', 'password', 'autocomplete="current-password" required')}
        ${field('password', 'New password', 'password', 'autocomplete="new-password" required minlength="8"')}
        <button class="btn">Change password</button>`,
      async v => { await api('/api/account/password', 'POST', v); d.close(); toast('Password changed. Other devices are signed out.'); });
    else if (kind === 'delete') form(d, `<h3>Delete your account?</h3><p class="small">Your sign-in and your career dashboard (profile, plan, documents, saved jobs) are deleted for good. Applications you sent to the team stay with the team.</p>
        ${field('password', 'Type your password to confirm', 'password', 'autocomplete="current-password" required')}
        <button class="btn danger">Delete my account</button>`,
      async v => { await api('/api/account', 'DELETE', v); fresh({ newVisitor: true }); });
  }
  function goDashboard() { try { localStorage.removeItem('pi-profile'); } catch (e) {} if (location.pathname === '/my-career') location.reload(); else location.href = '/my-career'; }
  async function signOut() { await api('/api/account/signout', 'POST').catch(() => {}); fresh({ newVisitor: true }); }

  document.addEventListener('click', e => {
    const a = e.target.closest('[data-acct]'); if (!a || a.closest('#acctDlg form')) return;
    e.preventDefault();
    if (a.dataset.acct === 'signout') signOut(); else open(a.dataset.acct);
  });
  /* ---------- header account menu (signed in): dashboard, settings, sign out ---------- */
  function closeMenu() {
    const m = $('#acctMenu'); if (m) m.remove();
    const b = $('#acctBtn'); if (b && me) b.setAttribute('aria-expanded', 'false');
  }
  function openMenu(b) {
    closeMenu();
    const m = document.createElement('div');
    m.id = 'acctMenu'; m.className = 'acct-menu'; m.setAttribute('role', 'menu');
    m.innerHTML = `<p class="acct-menu-who"><b>${esc(me.name)}</b><span>${esc(me.email)}</span></p>
      <a role="menuitem" href="/my-career">My dashboard</a>
      <button type="button" role="menuitem" data-acct="settings">Account settings</button>
      <button type="button" role="menuitem" class="acct-out" data-acct="signout">Sign out</button>`;
    document.body.appendChild(m);
    const r = b.getBoundingClientRect();
    m.style.top = (r.bottom + 8) + 'px';
    m.style.right = Math.max(8, innerWidth - r.right) + 'px';
    b.setAttribute('aria-expanded', 'true');
    m.querySelector('[role=menuitem]').focus();
  }
  // header button: signed out opens sign in; signed in opens the account menu
  document.addEventListener('click', e => {
    const b = e.target.closest('#acctBtn');
    if (!b) { if (!e.target.closest('#acctMenu')) closeMenu(); return; }
    e.preventDefault(); e.stopPropagation();
    if (!me) return open('signin');
    if ($('#acctMenu')) closeMenu(); else openMenu(b);
  }, true);
  document.addEventListener('click', e => { if (e.target.closest('#acctMenu [role=menuitem]')) setTimeout(closeMenu, 0); });
  document.addEventListener('keydown', e => {
    const m = $('#acctMenu'); if (!m) return;
    if (e.key === 'Escape') { closeMenu(); $('#acctBtn')?.focus(); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const items = [...m.querySelectorAll('[role=menuitem]')], i = items.indexOf(document.activeElement);
      items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus(); e.preventDefault();
    }
  });
  addEventListener('resize', closeMenu); addEventListener('scroll', closeMenu, { passive: true });

  /* ---------- page views for the owner ---------- */
  let lastPath = '';
  function track() {
    if (!live || location.pathname === lastPath) return;
    lastPath = location.pathname;
    fetch('/api/track', { method: 'POST', credentials: 'same-origin', keepalive: true, headers: { 'Content-Type': 'application/json', 'X-Visitor-Id': vid() }, body: JSON.stringify({ path: location.pathname }) }).catch(() => {});
  }
  addEventListener('pi:page', () => setTimeout(track, 50));

  /* ---------- start ---------- */
  const reset = /^#reset-([A-Za-z0-9_-]{20,80})$/.exec(location.hash);
  if (reset) history.replaceState(null, '', location.pathname);
  const start = async () => {
    try { const m = await api('/api/account/me'); me = m && m.signedIn ? m : null; } catch (e) { me = null; }
    paint(); track();
    if (reset) open('reset', reset[1]);
  };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', start); else start();
  window.PI_ACCOUNT = { get me() { return me; }, open };
})();
