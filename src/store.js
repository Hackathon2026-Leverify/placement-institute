// Data store: Firestore in production, an in-memory copy for local testing.
// Collections: companies, jobs, stories, site (docs: contact, inbox), requests (one doc per visitor), visitors (one doc per visitor: profile),
// talent (one doc per visitor who opted in to the talent pool), ops (doc: latest = Ops Bot daily briefing).
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

export function loadSeed(file) {
  const ctx = { window: {} };
  vm.runInNewContext(readFileSync(file, 'utf8'), ctx, { timeout: 1000 });
  return ctx.window.SITE_DATA || {};
}

export async function createStore({ mode, projectId, seedFile }) {
  if (mode === 'memory') return memoryStore(seedFile ? loadSeed(seedFile) : {});
  const { Firestore } = await import('@google-cloud/firestore');
  const fs = new Firestore(projectId ? { projectId, ignoreUndefinedProperties: true } : { ignoreUndefinedProperties: true });
  return {
    kind: 'firestore',
    async list(col) { const s = await fs.collection(col).get(); return s.docs.map(d => ({ id: d.id, ...d.data() })); },
    async get(col, id) { const s = await fs.collection(col).doc(id).get(); return s.exists ? { id: s.id, ...s.data() } : null; },
    async set(col, id, data) { await fs.collection(col).doc(id).set(data); return { id, ...data }; },
    async del(col, id) { await fs.collection(col).doc(id).delete(); },
    async ping() { await fs.listCollections(); return true; }
  };
}

function memoryStore(seed) {
  const db = new Map();
  const col = c => { if (!db.has(c)) db.set(c, new Map()); return db.get(c); };
  for (const c of ['companies', 'jobs', 'stories']) for (const x of seed[c] || []) col(c).set(x.id, structuredClone(x));
  if (seed.contact) col('site').set('contact', structuredClone(seed.contact));
  return {
    kind: 'memory',
    async list(c) { return [...col(c)].map(([id, v]) => ({ id, ...structuredClone(v) })); },
    async get(c, id) { const v = col(c).get(id); return v ? { id, ...structuredClone(v) } : null; },
    async set(c, id, data) { col(c).set(id, structuredClone(data)); return { id, ...data }; },
    async del(c, id) { col(c).delete(id); },
    async ping() { return true; }
  };
}
