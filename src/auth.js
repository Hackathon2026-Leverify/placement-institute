// Owner (admin) sign-in. Two ways, both end with a signed, HttpOnly session cookie:
//   1. Email + password of the site owner. The password is set on the owner's own computer with
//      `npm run owner-password`, which stores only a scrypt hash (store: owner/credential).
//   2. Google sign-in (optional): GOOGLE_CLIENT_ID set and the Google account listed in TEAM_EMAILS / TEAM_DOMAIN.
import crypto from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import { config } from './config.js';
import { checkPassword } from './password.js';
import { lockedFor, failed, succeeded } from './throttle.js';

const COOKIE = 'pi_team';
const google = new OAuth2Client();

export const secretReady = () => String(config.sessionSecret || '').length >= 32;
export const sign = v => crypto.createHmac('sha256', config.sessionSecret).update(v).digest('base64url');

export function allowed(email) {
  email = String(email || '').toLowerCase();
  if (!email) return false;
  if (config.teamEmails.includes(email)) return true;
  if (config.devLoginEmail && email === config.devLoginEmail) return true; // local testing only
  return !!config.teamDomain && email.endsWith('@' + config.teamDomain);
}

export function readCookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return '';
}

// Signed cookie helpers, shared with user accounts (src/accounts.js)
export function readSigned(req, name) {
  if (!secretReady()) return null;
  const [body, mac] = readCookie(req, name).split('.');
  if (!body || !mac) return null;
  const want = sign(body);
  if (mac.length !== want.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(want))) return null;
  try {
    const s = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    return s && s.exp > Date.now() ? s : null;
  } catch { return null; }
}
export function cookieHeader(name, value, maxAgeSec) {
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${config.production ? '; Secure' : ''}`;
}
export function writeSigned(res, name, data, maxAgeSec) {
  if (!secretReady()) throw Object.assign(new Error('Sign-in is not configured on the server (SESSION_SECRET)'), { status: 503, expose: true });
  const body = Buffer.from(JSON.stringify({ ...data, exp: Date.now() + maxAgeSec * 1000 })).toString('base64url');
  res.append('Set-Cookie', cookieHeader(name, `${body}.${sign(body)}`, maxAgeSec));
}

export function sessionUser(req) {
  const s = readSigned(req, COOKIE);
  if (!s || !s.email) return null;
  if (s.role !== 'owner' && !allowed(s.email)) return null;
  return { email: s.email, name: s.name || '', role: s.role || 'team' };
}

const setSession = (res, user) => writeSigned(res, COOKIE, { email: user.email, name: user.name || '', role: user.role || 'team' }, config.sessionHours * 3600);

export function requireTeam(req, res, next) {
  const u = sessionUser(req);
  if (!u) return res.status(401).json({ error: 'Owner sign-in required' });
  req.team = u;
  next();
}

export function authRoutes(app, store) {
  app.get('/api/auth/config', async (req, res) => {
    const cred = store ? await store.get('owner', 'credential').catch(() => null) : null;
    res.json({ clientId: config.googleClientId, devLogin: !!config.devLoginEmail, ownerReady: !!cred?.hash, signInReady: secretReady() });
  });

  app.get('/api/auth/me', (req, res) => {
    const u = sessionUser(req);
    res.json(u ? { signedIn: true, ...u } : { signedIn: false });
  });

  // Owner: email + password
  app.post('/api/auth/owner', async (req, res) => {
    if (!secretReady()) return res.status(503).json({ error: 'Sign-in is not configured on the server yet.' });
    const cred = await store.get('owner', 'credential');
    if (!cred?.hash) return res.status(503).json({ error: 'The owner password has not been set yet. Run "npm run owner-password" on your computer.', code: 'not_set' });
    const email = String(req.body?.email || '').trim().toLowerCase(), pw = String(req.body?.password || '');
    const wait = await lockedFor(store, 'owner:' + email, req.ip);
    if (wait) return res.status(429).json({ error: `Too many wrong tries. Please wait ${wait} minute${wait === 1 ? '' : 's'} and try again.` });
    const ok = email === String(cred.email || '').toLowerCase() && (await checkPassword(pw, cred.hash));
    if (!ok) { await failed(store, 'owner:' + email, req.ip); return res.status(401).json({ error: 'That email and password do not match.' }); }
    await succeeded(store, 'owner:' + email);
    setSession(res, { email, name: cred.name || 'Owner', role: 'owner' });
    res.json({ signedIn: true, email, name: cred.name || 'Owner', role: 'owner' });
  });

  // Owner: Google sign-in (optional)
  app.post('/api/auth/google', async (req, res) => {
    if (!config.googleClientId || !secretReady()) return res.status(503).json({ error: 'Google sign-in is not configured' });
    const credential = String(req.body?.credential || '');
    if (!credential) return res.status(400).json({ error: 'Missing credential' });
    let p;
    try {
      const ticket = await google.verifyIdToken({ idToken: credential, audience: config.googleClientId });
      p = ticket.getPayload();
    } catch { return res.status(401).json({ error: 'Google sign-in could not be verified' }); }
    if (!p?.email || !p.email_verified) return res.status(401).json({ error: 'Email not verified' });
    if (!allowed(p.email)) return res.status(403).json({ error: 'This Google account is not allowed to open the admin portal' });
    setSession(res, { email: p.email.toLowerCase(), name: p.name });
    res.json({ signedIn: true, email: p.email.toLowerCase(), name: p.name || '' });
  });

  // Local testing only (DEV_LOGIN_EMAIL set and NODE_ENV not production)
  app.post('/api/auth/dev', (req, res) => {
    if (!config.devLoginEmail || !secretReady()) return res.status(404).end();
    setSession(res, { email: config.devLoginEmail, name: 'Local tester', role: 'owner' });
    res.json({ signedIn: true, email: config.devLoginEmail, role: 'owner' });
  });

  app.post('/api/auth/logout', (req, res) => {
    res.append('Set-Cookie', cookieHeader(COOKIE, '', 0));
    res.json({ signedIn: false });
  });
}
