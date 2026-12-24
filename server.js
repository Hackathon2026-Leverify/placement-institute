// Placement Institute: website + API in one app, for Google Cloud Run.
import express from 'express';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { config, checkConfig } from './src/config.js';
import { createStore } from './src/store.js';
import { authRoutes, requireTeam } from './src/auth.js';
import { aiRoutes } from './src/ai.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(dir, 'public');

/* ---------- validation helpers ---------- */
const FIELDS = {
  companies: ['name', 'industry', 'city', 'field', 'roles', 'site', 'sample', 'added'],
  jobs: ['title', 'company', 'city', 'type', 'field', 'deadline', 'via', 'disciplines', 'details', 'link', 'sample', 'added'],
  stories: ['name', 'university', 'discipline', 'company', 'role', 'batch', 'quote', 'sample', 'added']
};
const ID = /^[a-zA-Z0-9_-]{1,64}$/;
const VID = /^v_[a-f0-9]{32}$/;
const str = (v, n = 5000) => String(v ?? '').slice(0, n);
const httpsOnly = v => (/^https:\/\//i.test(v || '') ? str(v, 500) : '');
function pick(col, body) {
  const out = {};
  for (const k of FIELDS[col]) {
    const v = body?.[k];
    if (v === undefined || v === null || v === '') continue;
    if (k === 'sample') out[k] = !!v;
    else if (k === 'added') out[k] = Number(v) || Date.now();
    else if (k === 'site' || k === 'link') { const u = httpsOnly(v); if (u) out[k] = u; }
    else out[k] = str(v);
  }
  if (!out.added) out.added = Date.now();
  return out;
}
const visitorId = req => { const v = String(req.get('X-Visitor-Id') || ''); return VID.test(v) ? v : ''; };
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
    if (origin && origin !== `${req.protocol}://${req.get('host')}`) return res.status(403).json({ error: 'Cross-site request blocked' });
    next();
  });

  app.get('/healthz', (req, res) => res.json({ ok: true }));
  authRoutes(app);
  aiRoutes(app, visitorId);

  // Public website content (read-only)
  app.get('/api/content', async (req, res) => {
    const [companies, jobs, stories, contact] = await Promise.all([store.list('companies'), store.list('jobs'), store.list('stories'), store.get('site', 'contact')]);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ companies, jobs, stories, contact: contact ? { phone: contact.phone || '', email: contact.email || '' } : {} });
  });

  // Team: companies, jobs, stories (create/update/delete)
  for (const col of Object.keys(FIELDS)) {
    app.get(`/api/${col}`, async (req, res) => res.json(await store.list(col)));
    app.put(`/api/${col}/:id`, requireTeam, async (req, res) => {
      if (!ID.test(req.params.id)) return res.status(400).json({ error: 'Bad id' });
      const data = pick(col, req.body);
      if (col === 'companies' && !data.name) return res.status(400).json({ error: 'Name is required' });
      if (col === 'jobs' && (!data.title || !data.company)) return res.status(400).json({ error: 'Title and company are required' });
      if (col === 'stories' && (!data.name || !data.quote)) return res.status(400).json({ error: 'Name and quote are required' });
      res.json(await store.set(col, req.params.id, data));
    });
    app.delete(`/api/${col}/:id`, requireTeam, async (req, res) => {
      if (!ID.test(req.params.id)) return res.status(400).json({ error: 'Bad id' });
      await store.del(col, req.params.id); res.status(204).end();
    });
  }

  // Team: contact details and inbox status
  app.put('/api/site/contact', requireTeam, async (req, res) => {
    res.json(await store.set('site', 'contact', { phone: str(req.body?.phone, 40), email: str(req.body?.email, 200) }));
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

  // Website
  app.use(express.static(PUBLIC, { extensions: ['html'], maxAge: config.production ? '1h' : 0, index: 'index.html' }));
  app.get('/{*splat}', (req, res) => res.sendFile(path.join(PUBLIC, 'index.html')));

  app.use((err, req, res, next) => {
    console.error(err);
    if (res.headersSent) return next(err);
    res.status(err.status || 500).json({ error: err.expose ? err.message : 'Server error' });
  });
  return app;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  checkConfig();
  const store = await createStore({ mode: config.db, projectId: config.gcpProject, seedFile: path.join(PUBLIC, 'data.js') });
  const app = await buildApp(store);
  app.listen(config.port, () => console.log(`Placement Institute listening on port ${config.port} (db: ${store.kind})`));
}
