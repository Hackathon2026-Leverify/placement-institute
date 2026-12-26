// Admin dashboard API (team only) and the public application endpoints.
// The rules live in public/pi-core.js, shared with the in-browser demo used on static previews.
import { requireTeam } from './auth.js';
import { createLead, myApplications, listLeads, updateLead, overview, leadsCsv, logAction, learnerSummary, KINDS } from '../public/pi-core.js';

const ID = /^[a-zA-Z0-9_-]{1,64}$/;

/* small in-memory limiter: stops one address from flooding the forms */
const hits = new Map();
function limited(key, max, ms) {
  const now = Date.now(), h = (hits.get(key) || []).filter(t => now - t < ms);
  h.push(now); hits.set(key, h);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some(t => now - t < ms)) hits.delete(k);
  return h.length > max;
}

export function adminRoutes(app, store, visitorId) {
  /* public: the three website forms */
  app.post('/api/apply', async (req, res) => {
    if (limited('apply:' + req.ip, 8, 10 * 60e3)) return res.status(429).json({ error: 'Too many forms from this connection. Please try again in a few minutes.' });
    res.status(201).json(await createLead(store, { kind: String(req.body?.kind || ''), fields: req.body?.fields, vid: visitorId(req) }));
  });
  app.get('/api/me/applications', async (req, res) => {
    const v = visitorId(req); if (!v) return res.status(400).json({ error: 'Missing visitor id' });
    res.json(await myApplications(store, v));
  });

  /* team */
  app.get('/api/admin/overview', requireTeam, async (req, res) => res.json(await overview(store)));
  app.get('/api/admin/leads', requireTeam, async (req, res) => res.json(await listLeads(store)));
  app.patch('/api/admin/leads/:id', requireTeam, async (req, res) => {
    if (!ID.test(req.params.id)) return res.status(400).json({ error: 'Bad id' });
    res.json(await updateLead(store, req.params.id, req.body, req.team.name || req.team.email));
  });
  app.delete('/api/admin/leads/:id', requireTeam, async (req, res) => {
    if (!ID.test(req.params.id)) return res.status(400).json({ error: 'Bad id' });
    const l = await store.get('leads', req.params.id);
    if (l) { await store.del('leads', req.params.id); await logAction(store, req.team.name || req.team.email, `Deleted ${KINDS[l.kind] || 'record'}: ${l.fields?.name || l.fields?.company || ''}`); }
    res.status(204).end();
  });
  app.get('/api/admin/leads.csv', requireTeam, async (req, res) => {
    const kind = KINDS[req.query.kind] ? req.query.kind : '';
    const leads = (await listLeads(store)).filter(l => !kind || l.kind === kind);
    res.type('text/csv').set('Content-Disposition', `attachment; filename="placement-institute-${kind || 'all'}-${new Date().toISOString().slice(0, 10)}.csv"`).send(leadsCsv(leads, await store.list('batches')));
  });
  app.get('/api/admin/learners', requireTeam, async (req, res) => {
    const [docs, talent] = await Promise.all([store.list('visitors'), store.list('talent')]);
    res.json(docs.map(d => learnerSummary(d, talent)).filter(Boolean).sort((a, b) => b.updated - a.updated));
  });
  app.get('/api/admin/log', requireTeam, async (req, res) => res.json((await store.list('log')).sort((a, b) => b.at - a.at).slice(0, 200).map(({ id, ...x }) => x)));
}
