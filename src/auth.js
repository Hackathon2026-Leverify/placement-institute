// Team sign-in: the browser gets a Google ID token (Google Identity Services),
// we verify it, check the email against TEAM_EMAILS / TEAM_DOMAIN, and set a signed session cookie.
import crypto from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import { config } from './config.js';

const COOKIE = 'pi_team';
const google = new OAuth2Client();

const sign = v => crypto.createHmac('sha256', config.sessionSecret).update(v).digest('base64url');

export function allowed(email) {
  email = String(email || '').toLowerCase();
  if (!email) return false;
  if (config.teamEmails.includes(email)) return true;
  if (config.devLoginEmail && email === config.devLoginEmail) return true; // local testing only
  return !!config.teamDomain && email.endsWith('@' + config.teamDomain);
}

function readCookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return '';
}

export function sessionUser(req) {
  if (!config.sessionSecret) return null;
  const v = readCookie(req, COOKIE);
  const [body, mac] = v.split('.');
  if (!body || !mac) return null;
  const want = sign(body);
  if (mac.length !== want.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(want))) return null;
  try {
    const s = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!s.email || !s.exp || s.exp < Date.now() || !allowed(s.email)) return null;
    return { email: s.email, name: s.name || '' };
  } catch { return null; }
}

function setSession(res, user) {
  const body = Buffer.from(JSON.stringify({ email: user.email, name: user.name || '', exp: Date.now() + config.sessionHours * 3600e3 })).toString('base64url');
  res.setHeader('Set-Cookie', `${COOKIE}=${body}.${sign(body)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${config.sessionHours * 3600}${config.production ? '; Secure' : ''}`);
}

export function requireTeam(req, res, next) {
  const u = sessionUser(req);
  if (!u) return res.status(401).json({ error: 'Team sign-in required' });
  req.team = u;
  next();
}

export function authRoutes(app) {
  app.get('/api/auth/config', (req, res) => res.json({ clientId: config.googleClientId, devLogin: !!config.devLoginEmail }));

  app.get('/api/auth/me', (req, res) => {
    const u = sessionUser(req);
    res.json(u ? { signedIn: true, ...u } : { signedIn: false });
  });

  app.post('/api/auth/google', async (req, res) => {
    if (!config.googleClientId || !config.sessionSecret) return res.status(503).json({ error: 'Sign-in is not configured' });
    const credential = String(req.body?.credential || '');
    if (!credential) return res.status(400).json({ error: 'Missing credential' });
    let p;
    try {
      const ticket = await google.verifyIdToken({ idToken: credential, audience: config.googleClientId });
      p = ticket.getPayload();
    } catch { return res.status(401).json({ error: 'Google sign-in could not be verified' }); }
    if (!p?.email || !p.email_verified) return res.status(401).json({ error: 'Email not verified' });
    if (!allowed(p.email)) return res.status(403).json({ error: 'This Google account is not on the team list' });
    setSession(res, { email: p.email.toLowerCase(), name: p.name });
    res.json({ signedIn: true, email: p.email.toLowerCase(), name: p.name || '' });
  });

  // Local testing only (DEV_LOGIN_EMAIL set and NODE_ENV not production)
  app.post('/api/auth/dev', (req, res) => {
    if (!config.devLoginEmail || !config.sessionSecret) return res.status(404).end();
    setSession(res, { email: config.devLoginEmail, name: 'Local tester' });
    res.json({ signedIn: true, email: config.devLoginEmail });
  });

  app.post('/api/auth/logout', (req, res) => {
    res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${config.production ? '; Secure' : ''}`);
    res.json({ signedIn: false });
  });
}
