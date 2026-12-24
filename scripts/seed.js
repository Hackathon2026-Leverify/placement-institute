// Copy the sample companies, jobs and stories from public/data.js into Firestore.
// Only fills empty collections, so it never overwrites what your team added.
// Run: npm run seed   (needs GOOGLE_CLOUD_PROJECT and Google credentials: gcloud auth application-default login)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStore, loadSeed } from '../src/store.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const seed = loadSeed(path.join(root, 'public', 'data.js'));
const store = await createStore({ mode: 'firestore', projectId: process.env.GOOGLE_CLOUD_PROJECT });

for (const col of ['companies', 'jobs', 'stories']) {
  const existing = await store.list(col);
  if (existing.length) { console.log(`${col}: already has ${existing.length}, skipped`); continue; }
  for (const x of seed[col] || []) { const { id, ...rest } = x; await store.set(col, id, { ...rest, added: rest.added || Date.now() }); }
  console.log(`${col}: added ${(seed[col] || []).length}`);
}
if (!(await store.get('site', 'contact'))) { await store.set('site', 'contact', seed.contact || { phone: '', email: '' }); console.log('site/contact: created'); }
