// Slows down password guessing: after 5 wrong tries for the same email (or 20 from one connection)
// sign-in is locked for 15 minutes. Kept in the store, so it holds across serverless instances.
import crypto from 'node:crypto';

const LIMITS = { email: 5, ip: 20 }, LOCK_MS = 15 * 60e3;
const keyOf = (kind, v) => kind + '_' + crypto.createHash('sha256').update(String(v).toLowerCase()).digest('hex').slice(0, 40);

export async function lockedFor(store, email, ip) {
  const now = Date.now();
  const docs = await Promise.all([store.get('throttle', keyOf('email', email)), store.get('throttle', keyOf('ip', ip))]);
  const until = Math.max(...docs.map(d => (d && d.until > now ? d.until : 0)));
  return until ? Math.ceil((until - now) / 60e3) : 0;
}

export async function failed(store, email, ip) {
  const now = Date.now();
  for (const [kind, v] of [['email', email], ['ip', ip]]) {
    if (!v) continue;
    const id = keyOf(kind, v), d = (await store.get('throttle', id)) || {};
    const n = (d.first && now - d.first < LOCK_MS ? d.n || 0 : 0) + 1;
    await store.set('throttle', id, { n, first: n === 1 ? now : d.first, until: n >= LIMITS[kind] ? now + LOCK_MS : 0 });
  }
}

export async function succeeded(store, email) { await store.del('throttle', keyOf('email', email)); }
