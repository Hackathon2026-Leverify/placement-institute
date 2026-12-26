// Data store, same interface everywhere (list, get, set, del, ping):
//   - Netlify Blobs on Netlify (netlify/functions/api.mjs), keys "collection/id", JSON values
//   - Firestore on Google Cloud Run
//   - an in-memory copy for local testing
// Collections: companies, jobs, stories, batches, trainers, site (docs: contact, inbox), leads, log,
// requests and visitors (one doc per visitor or account: assistant handovers, career profile), talent,
// accounts (one doc per signed-up user), owner (doc: credential), resets, throttle, stats (one doc per day), ops.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const CONTENT = ['companies', 'jobs', 'stories', 'batches', 'trainers'];

export function loadSeed(file) {
  const ctx = { window: {} };
  vm.runInNewContext(readFileSync(file, 'utf8'), ctx, { timeout: 1000 });
  return JSON.parse(JSON.stringify(ctx.window.SITE_DATA || {}));
}

export async function createStore({ mode, projectId, seedFile }) {
  if (mode === 'memory') return memoryStore(seedFile ? loadSeed(seedFile) : {});
  const pkg = '@google-cloud/firestore'; // loaded only on Cloud Run (kept out of the Netlify bundle)
  const { Firestore } = await import(pkg);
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

export function memoryStore(seed = {}) {
  const db = new Map();
  const col = c => { if (!db.has(c)) db.set(c, new Map()); return db.get(c); };
  for (const c of CONTENT) for (const x of seed[c] || []) if (x && x.id) col(c).set(x.id, structuredClone(x));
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

// Netlify Blobs: `blobs` is a function returning getStore({ name, consistency: 'strong' }) (made per request,
// so it always uses the credentials of the current invocation).
// The first time it runs on an empty store it copies in the website's published data (public/data.js).
export function blobStore(getBlobs, seed = {}) {
  const B = () => (typeof getBlobs === 'function' ? getBlobs() : getBlobs);
  const key = (c, id) => `${c}/${id}`;
  const strip = ({ id, ...rest }) => rest;
  let seeded = null;
  const ready = () => seeded || (seeded = (async () => {
    if (await B().get('_meta/seeded', { type: 'json' })) return;
    for (const c of CONTENT) for (const x of seed[c] || []) if (x && x.id) await B().setJSON(key(c, x.id), strip(x));
    if (seed.contact && !(await B().get('site/contact'))) await B().setJSON('site/contact', seed.contact);
    await B().setJSON('_meta/seeded', { at: Date.now() });
  })().catch(e => { seeded = null; throw e; }));
  return {
    kind: 'netlify-blobs',
    async list(c) {
      await ready();
      const { blobs: items } = await B().list({ prefix: c + '/' });
      const out = await Promise.all(items.map(async b => {
        const v = await B().get(b.key, { type: 'json' });
        return v ? { id: b.key.slice(c.length + 1), ...v } : null;
      }));
      return out.filter(Boolean);
    },
    async get(c, id) { await ready(); const v = await B().get(key(c, id), { type: 'json' }); return v ? { id, ...v } : null; },
    async set(c, id, data) { await ready(); const d = strip(data); await B().setJSON(key(c, id), d); return { id, ...d }; },
    async del(c, id) { await ready(); await B().delete(key(c, id)); },
    async ping() { await B().get('_meta/seeded'); return true; }
  };
}
