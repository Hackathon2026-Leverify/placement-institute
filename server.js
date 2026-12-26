// Placement Institute: website + API in one app, for Google Cloud Run.
import express from 'express';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { config, checkConfig } from './src/config.js';
import { createStore } from './src/store.js';
import { authRoutes, requireTeam } from './src/auth.js';
import { aiRoutes } from './src/ai.js';
import { opsRoutes } from './src/ops.js';
import { ROUTES, renderPage } from './src/pages.js';
import { adminRoutes } from './src/admin.js';
import { accountRoutes, accountMiddleware } from './src/accounts.js';
import { COLLECTIONS, pick, missing, str, cleanSettings, publicSettings, logAction } from './public/pi-core.js';
import fs from 'node:fs';

// import.meta is empty when Netlify bundles this file for a function; the function never serves files itself
const SELF = (() => { try { return fileURLToPath(import.meta.url); } catch (e) { return ''; } })();
const dir = SELF ? path.dirname(SELF) : process.cwd();
const PUBLIC = path.join(dir, 'public');

/* ---------- validation helpers (rules shared with the browser demo: public/pi-core.js) ---------- */
const ID = /^[a-zA-Z0-9_-]{1,64}$/;
const VID = /^v_[a-f0-9]{32}$/;
const LABEL = { companies: 'company', jobs: 'job', stories: 'story', batches: 'batch', trainers: 'trainer' };
// Signed-in users always get their account's private id; anonymous visitors use the random id kept in their browser.
const visitorId = req => { if (req.account?.vid) return req.account.vid; const v = String(req.get('X-Visitor-Id') || ''); return VID.test(v) ? v : ''; };
function requireVisitor(req, res, next) { const v = visitorId(req); if (!v) return res.status(400).json({ error: 'Missing visitor id' }); req.vid = v; next(); }
const jsonSize = v => Buffer.byteLength(JSON.stringify(v ?? null));

/* ---------- app ---------- */
export async function buildApp(store) {
  const app = express();
  app.set('trust proxy', true);
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups'); // needed by Google sign-in popups
    next();
  });
  app.use(express.json({ limit: '600kb' }));

  // Same-origin check on API writes (blocks cross-site form posts using the team cookie)
  app.use('/api', (req, res, next) => {
    if (req.method === 'GET' || req.method === 'HEAD') return next();
    const origin = req.get('Origin');
    if (origin && origin !== `${req.protocol}://${req.get('host')}` && !config.allowedOrigins.includes(origin.toLowerCase())) return res.status(403).json({ error: 'Cross-site request blocked' });
    next();
  });

  app.get('/healthz', (req, res) => res.json({ ok: true }));
  app.use('/api', accountMiddleware(store));
  authRoutes(app, store);
  accountRoutes(app, store);
  aiRoutes(app, visitorId);
  opsRoutes(app, store, visitorId);
  adminRoutes(app, store, visitorId);

  // Public website content (read-only)
  app.get('/api/content', async (req, res) => {
    const [companies, jobs, stories, batches, trainers, contact] = await Promise.all(['companies', 'jobs', 'stories', 'batches', 'trainers'].map(c => store.list(c)).concat(store.get('site', 'contact')));
    res.setHeader('Cache-Control', 'no-store');
    res.json({ companies, jobs, stories, batches: batches.filter(b => b.status !== 'Draft'), trainers, contact: publicSettings(contact) });
  });

  // Team: companies, jobs, stories, batches, trainers (create/update/delete)
  const who = req => req.team.name || req.team.email;
  for (const col of Object.keys(COLLECTIONS)) {
    app.get(`/api/${col}`, async (req, res) => res.json(await store.list(col)));
    app.put(`/api/${col}/:id`, requireTeam, async (req, res) => {
      if (!ID.test(req.params.id)) return res.status(400).json({ error: 'Bad id' });
      const data = pick(col, req.body), need = missing(col, data);
      if (need.length) return res.status(400).json({ error: `Please fill in: ${need.join(', ')}` });
      const old = await store.get(col, req.params.id);
      const saved = await store.set(col, req.params.id, data);
      await logAction(store, who(req), `${old ? 'Edited' : 'Added'} ${LABEL[col]}: ${data.name || data.title}`);
      res.json(saved);
    });
    app.delete(`/api/${col}/:id`, requireTeam, async (req, res) => {
      if (!ID.test(req.params.id)) return res.status(400).json({ error: 'Bad id' });
      const old = await store.get(col, req.params.id);
      await store.del(col, req.params.id);
      if (old) await logAction(store, who(req), `Removed ${LABEL[col]}: ${old.name || old.title}`);
      res.status(204).end();
    });
  }

  // Team: website settings (contact, fee, dates) and inbox status
  app.get('/api/site/settings', requireTeam, async (req, res) => res.json(cleanSettings({}, (await store.get('site', 'contact')) || {})));
  app.put('/api/site/contact', requireTeam, async (req, res) => {
    const saved = await store.set('site', 'contact', cleanSettings(req.body, (await store.get('site', 'contact')) || {}));
    await logAction(store, who(req), 'Updated the website settings');
    res.json(saved);
  });
  app.get('/api/site/inbox', requireTeam, async (req, res) => res.json((await store.get('site', 'inbox')) || { done: [], hidden: [] }));
  app.put('/api/site/inbox', requireTeam, async (req, res) => {
    const ids = a => (Array.isArray(a) ? a.filter(x => ID.test(x)).slice(-2000) : []);
    res.json(await store.set('site', 'inbox', { done: ids(req.body?.done), hidden: ids(req.body?.hidden) }));
  });

  // Team: requests the assistant handed over (one doc per visitor)
  app.get('/api/requests', requireTeam, async (req, res) => res.json(await store.list('requests')));

  // Visitor: own requests and private career profile (keyed by an anonymous id kept in their browser)
  app.get('/api/me/requests', requireVisitor, async (req, res) => res.json((await store.get('requests', req.vid)) || { items: [] }));
  app.put('/api/me/requests', requireVisitor, async (req, res) => {
    const items = (Array.isArray(req.body?.items) ? req.body.items : []).slice(-40).map(r => ({
      id: ID.test(r?.id) ? r.id : 'r' + crypto.randomBytes(5).toString('hex'),
      who: str(r?.who, 20), name: str(r?.name, 120), contact: str(r?.contact, 120),
      topic: str(r?.topic, 160), details: str(r?.details, 3000), status: 'new', added: Number(r?.added) || Date.now()
    }));
    res.json(await store.set('requests', req.vid, { items, updated: Date.now() }));
  });
  app.get('/api/me/profile', requireVisitor, async (req, res) => {
    const d = await store.get('visitors', req.vid);
    res.json(d?.profile ? JSON.parse(d.profile) : null);
  });
  app.put('/api/me/profile', requireVisitor, async (req, res) => {
    if (jsonSize(req.body) > 200_000) return res.status(413).json({ error: 'Profile too large' });
    await store.set('visitors', req.vid, { profile: JSON.stringify(req.body ?? {}), updated: Date.now() });
    res.status(204).end();
  });
  app.delete('/api/me/profile', requireVisitor, async (req, res) => { await store.del('visitors', req.vid); res.status(204).end(); });

  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  // Website: every page has its own address, title and description
  const shell = () => fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8');
  const page = route => (req, res) => res.type('html').set('Cache-Control', config.production ? 'public, max-age=300' : 'no-cache').send(renderPage(shell(), route));
  for (const r of ROUTES) app.get(r.path === '/' ? ['/', '/index.html'] : [r.path, r.path + '/'], page(r));
  app.use(express.static(PUBLIC, { extensions: ['html'], maxAge: config.production ? '1h' : 0, index: false }));
  app.get('/{*splat}', page(ROUTES[0]));

  app.use((err, req, res, next) => {
    if (!err.status || err.status >= 500) console.error(err);
    if (res.headersSent) return next(err);
    res.status(err.status || 500).json({ error: err.expose ? err.message : 'Server error' });
  });
  return app;
}

// Started directly (node server.js / Cloud Run). On Netlify the app is built by netlify/functions/api.mjs instead.
if (SELF && process.argv[1] && SELF === path.resolve(process.argv[1])) {
  (async () => {
    checkConfig();
    const store = await createStore({ mode: config.db, projectId: config.gcpProject, seedFile: path.join(PUBLIC, 'data.js') });
    const app = await buildApp(store);
    app.listen(config.port, () => console.log(`Placement Institute listening on port ${config.port} (db: ${store.kind})`));
  })().catch(e => { console.error(e); process.exit(1); });
}
