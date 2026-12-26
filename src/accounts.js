// User accounts for the public website: sign up, sign in, own dashboard on any device.
// Each account has its own private id (vid). Everything the career dashboard saves (profile, assistant
// requests, talent pool, applications) is kept under that id, so signed-in people only ever see their own data.
// Also: owner-made password reset links (sent by email by the owner) and simple page-view counts for the admin.
import crypto from 'node:crypto';
import { config } from './config.js';
import { readSigned, writeSigned, cookieHeader, requireTeam, secretReady } from './auth.js';
import { hashPassword, checkPassword, passwordProblem } from './password.js';
import { lockedFor, failed, succeeded } from './throttle.js';
import { logAction } from '../public/pi-core.js';

const COOKIE = 'pi_user';
const VID = /^v_[a-f0-9]{32}$/;
const UID = /^u[a-f0-9]{32}$/;
const EMAIL = /^[^\s@<>()",;]{1,64}@[^\s@<>()",;]{1,190}\.[a-z]{2,}$/i;
const sha = v => crypto.createHash('sha256').update(String(v)).digest('hex');
const accountId = email => 'u' + sha(String(email).trim().toLowerCase()).slice(0, 32);
const newVid = () => 'v_' + crypto.randomBytes(16).toString('hex');
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);
const pkDay = (t = Date.now()) => new Date(t + 5 * 3600e3).toISOString().slice(0, 10);
const headerVid = req => { const v = String(req.get('X-Visitor-Id') || ''); return VID.test(v) ? v : ''; };
const pub = a => ({ id: a.id, name: a.name, email: a.email, phone: a.phone, created: a.created });

/* in-memory limiter for sign-ups (per serverless instance) */
const hits = new Map();
const limited = (key, max, ms) => {
  const now = Date.now(), h = (hits.get(key) || []).filter(t => now - t < ms);
  h.push(now); hits.set(key, h);
  if (hits.size > 5000) hits.clear();
  return h.length > max;
};

function startSession(res, acc) { writeSigned(res, COOKIE, { uid: acc.id, vid: acc.vid, sv: acc.sv || 0 }, config.userSessionDays * 86400); }
const endSession = res => res.append('Set-Cookie', cookieHeader(COOKIE, '', 0));

// Runs before every /api route: checks the account cookie against the stored account
// (a password change or a deleted account ends old sessions) and sets req.account.
export function accountMiddleware(store) {
  return async (req, res, next) => {
    req.account = null;
    const s = readSigned(req, COOKIE);
    if (!s || !UID.test(s.uid || '')) return next();
    try {
      const acc = await store.get('accounts', s.uid);
      if (acc && acc.vid === s.vid && (acc.sv || 0) === (s.sv || 0)) req.account = acc;
      else endSession(res);
    } catch (e) { return next(e); }
    next();
  };
}

// Moves what an anonymous visitor saved (before signing up) to their new account
async function adopt(store, from, to) {
  if (!from || from === to) return;
  for (const col of ['visitors', 'requests', 'talent']) {
    const d = await store.get(col, from);
    if (d) { const { id, ...data } = d; await store.set(col, to, data); await store.del(col, from); }
  }
  for (const l of await store.list('leads')) if (l.vid === from) { const { id, ...data } = l; await store.set('leads', id, { ...data, vid: to }); }
}

// Removes an account and the private data kept under it. Applications stay with the team, without the link.
async function removeAccount(store, acc) {
  for (const col of ['visitors', 'requests', 'talent']) await store.del(col, acc.vid);
  for (const l of await store.list('leads')) if (l.vid === acc.vid) { const { id, ...data } = l; await store.set('leads', id, { ...data, vid: '' }); }
  await store.del('accounts', acc.id);
}

function checkFields(b, { needPassword = true } = {}) {
  const f = { name: clean(b?.name, 120), email: clean(b?.email, 200).toLowerCase(), phone: clean(b?.phone, 30) };
  if (f.name.length < 2) return { error: 'Please enter your full name.' };
  if (!EMAIL.test(f.email)) return { error: 'Please enter a valid email address.' };
  if (!/^[+0-9][0-9 ()-]{6,24}$/.test(f.phone)) return { error: 'Please enter your phone number (digits only, for example 0300 1234567).' };
  if (needPassword) { const p = passwordProblem(b?.password); if (p) return { error: p }; }
  return { f };
}

export function accountRoutes(app, store) {
  const need = (req, res, next) => (req.account ? next() : res.status(401).json({ error: 'Please sign in first.' }));
  const ready = (req, res, next) => (secretReady() ? next() : res.status(503).json({ error: 'Accounts are not switched on yet. Please try again later.' }));

  app.post('/api/account/signup', ready, async (req, res) => {
    if (limited('signup:' + req.ip, 10, 60 * 60e3)) return res.status(429).json({ error: 'Too many sign-ups from this connection. Please try again later.' });
    const { f, error } = checkFields(req.body);
    if (error) return res.status(400).json({ error });
    const id = accountId(f.email);
    if (await store.get('accounts', id)) return res.status(409).json({ error: 'An account with this email already exists. Please sign in instead.', code: 'exists' });
    const now = Date.now();
    const acc = { ...f, hash: await hashPassword(req.body.password), vid: newVid(), sv: 0, created: now, lastLogin: now, logins: 1 };
    await adopt(store, headerVid(req), acc.vid);
    await store.set('accounts', id, acc);
    await logAction(store, 'Website', `New sign-up: ${f.name}`);
    startSession(res, { id, ...acc });
    res.status(201).json({ signedIn: true, ...pub({ id, ...acc }) });
  });

  app.post('/api/account/signin', ready, async (req, res) => {
    const email = clean(req.body?.email, 200).toLowerCase(), pw = String(req.body?.password || '');
    const wait = await lockedFor(store, 'user:' + email, req.ip);
    if (wait) return res.status(429).json({ error: `Too many wrong tries. Please wait ${wait} minute${wait === 1 ? '' : 's'} and try again.` });
    const acc = EMAIL.test(email) ? await store.get('accounts', accountId(email)) : null;
    if (!acc || !(await checkPassword(pw, acc.hash))) {
      await failed(store, 'user:' + email, req.ip);
      return res.status(401).json({ error: 'That email and password do not match.' });
    }
    await succeeded(store, 'user:' + email);
    const { id, ...data } = acc;
    await store.set('accounts', id, { ...data, lastLogin: Date.now(), logins: (data.logins || 0) + 1 });
    startSession(res, acc);
    res.json({ signedIn: true, ...pub(acc) });
  });

  app.post('/api/account/signout', (req, res) => { endSession(res); res.json({ signedIn: false }); });

  app.get('/api/account/me', (req, res) => res.set('Cache-Control', 'no-store').json(req.account ? { signedIn: true, ...pub(req.account) } : { signedIn: false }));

  app.put('/api/account', need, async (req, res) => {
    const { f, error } = checkFields({ ...req.body, email: req.account.email }, { needPassword: false });
    if (error) return res.status(400).json({ error });
    const { id, ...data } = req.account;
    await store.set('accounts', id, { ...data, name: f.name, phone: f.phone });
    res.json({ signedIn: true, ...pub({ ...req.account, name: f.name, phone: f.phone }) });
  });

  app.post('/api/account/password', need, async (req, res) => {
    if (!(await checkPassword(String(req.body?.current || ''), req.account.hash))) return res.status(401).json({ error: 'Your current password is not right.' });
    const p = passwordProblem(req.body?.password); if (p) return res.status(400).json({ error: p });
    const { id, ...data } = req.account, sv = (data.sv || 0) + 1;
    await store.set('accounts', id, { ...data, hash: await hashPassword(req.body.password), sv });
    startSession(res, { ...req.account, sv });
    res.json({ ok: true });
  });

  app.delete('/api/account', need, async (req, res) => {
    if (!(await checkPassword(String(req.body?.password || ''), req.account.hash))) return res.status(401).json({ error: 'Your password is not right.' });
    await removeAccount(store, req.account);
    await logAction(store, 'Website', `Account deleted by its owner: ${req.account.name}`);
    endSession(res);
    res.status(204).end();
  });

  // A reset link the site owner made in the admin portal and sent by email
  app.post('/api/account/reset', ready, async (req, res) => {
    const token = String(req.body?.token || '');
    const r = /^[A-Za-z0-9_-]{20,80}$/.test(token) ? await store.get('resets', sha(token).slice(0, 40)) : null;
    if (!r || r.exp < Date.now()) return res.status(400).json({ error: 'This reset link has expired or was already used. Please ask us for a new one by email.' });
    const p = passwordProblem(req.body?.password); if (p) return res.status(400).json({ error: p });
    const acc = await store.get('accounts', r.uid);
    await store.del('resets', sha(token).slice(0, 40));
    if (!acc) return res.status(400).json({ error: 'This account no longer exists.' });
    const { id, ...data } = acc, sv = (data.sv || 0) + 1;
    await store.set('accounts', id, { ...data, hash: await hashPassword(req.body.password), sv, lastLogin: Date.now() });
    await succeeded(store, 'user:' + acc.email);
    await logAction(store, 'Website', `Password reset by ${acc.name}`);
    startSession(res, { ...acc, sv });
    res.json({ signedIn: true, ...pub(acc) });
  });

  /* page views, counted per day (no cookies, no personal data: a short one-way code per visitor) */
  app.post('/api/track', async (req, res) => {
    let p = String(req.body?.path || '/').split(/[?#]/)[0].slice(0, 80);
    if (!p.startsWith('/') || !/^[\w\-/.]*$/.test(p)) p = '/other';
    const who = sha('pi-visitor:' + (req.account?.id || headerVid(req) || req.ip)).slice(0, 10);
    if (limited('track:' + who, 120, 60 * 60e3)) return res.status(204).end();
    const day = pkDay(), d = (await store.get('stats', day)) || { views: 0, pages: {}, visitors: [] };
    d.views = (d.views || 0) + 1;
    d.pages = d.pages || {}; d.pages[p] = (d.pages[p] || 0) + 1;
    d.visitors = d.visitors || []; if (!d.visitors.includes(who) && d.visitors.length < 5000) d.visitors.push(who);
    const { id, ...data } = d;
    await store.set('stats', day, data);
    res.status(204).end();
  });

  /* owner */
  app.get('/api/admin/users', requireTeam, async (req, res) => {
    const [accounts, leads] = await Promise.all([store.list('accounts'), store.list('leads')]);
    res.json(accounts.map(a => ({ ...pub(a), lastLogin: a.lastLogin, logins: a.logins || 0, learner: String(a.vid || '').slice(2, 10), applications: leads.filter(l => l.vid && l.vid === a.vid).length }))
      .sort((a, b) => b.created - a.created));
  });

  app.post('/api/admin/users/:id/reset-link', requireTeam, async (req, res) => {
    if (!UID.test(req.params.id)) return res.status(400).json({ error: 'Bad id' });
    const acc = await store.get('accounts', req.params.id);
    if (!acc) return res.status(404).json({ error: 'No such account' });
    const token = crypto.randomBytes(24).toString('base64url'), exp = Date.now() + 48 * 3600e3;
    await store.set('resets', sha(token).slice(0, 40), { uid: acc.id, exp });
    await logAction(store, req.team.name || req.team.email, `Made a password reset link for ${acc.name}`);
    const base = config.siteUrl || `${req.protocol}://${req.get('host')}`;
    res.json({ link: `${base}/my-career#reset-${token}`, expires: exp, email: acc.email, name: acc.name });
  });

  app.delete('/api/admin/users/:id', requireTeam, async (req, res) => {
    if (!UID.test(req.params.id)) return res.status(400).json({ error: 'Bad id' });
    const acc = await store.get('accounts', req.params.id);
    if (acc) { await removeAccount(store, acc); await logAction(store, req.team.name || req.team.email, `Deleted the account of ${acc.name}`); }
    res.status(204).end();
  });

  app.get('/api/admin/traffic', requireTeam, async (req, res) => {
    const n = Math.min(90, Math.max(7, Number(req.query.days) || 30)), days = [];
    for (let i = n - 1; i >= 0; i--) days.push(pkDay(Date.now() - i * 864e5));
    const [docs, accounts] = await Promise.all([Promise.all(days.map(d => store.get('stats', d))), store.list('accounts')]);
    const pages = {};
    const out = days.map((day, i) => {
      const d = docs[i] || {};
      for (const [p, c] of Object.entries(d.pages || {})) pages[p] = (pages[p] || 0) + c;
      return { day, views: d.views || 0, visitors: (d.visitors || []).length, signups: accounts.filter(a => pkDay(a.created) === day).length };
    });
    res.json({ days: out, pages: Object.entries(pages).sort((a, b) => b[1] - a[1]).slice(0, 15), accounts: accounts.length });
  });
}
