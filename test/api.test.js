// Run: npm test   (uses the in-memory database, no Google or Anthropic calls)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.SESSION_SECRET = 'x'.repeat(40);
process.env.DEV_LOGIN_EMAIL = 'tester@example.com';
process.env.NODE_ENV = 'test';
process.env.ANTHROPIC_API_KEY = ''; // never call the real API from tests

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { createStore } = await import('../src/store.js');
const { buildApp } = await import('../server.js');

let server, base;
const VID = 'v_' + 'a'.repeat(32);
before(async () => {
  const store = await createStore({ mode: 'memory', seedFile: path.join(root, 'public', 'data.js') });
  const app = await buildApp(store);
  await new Promise(r => { server = app.listen(0, '127.0.0.1', r); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const req = (p, o = {}) => fetch(base + p, { ...o, headers: { 'Content-Type': 'application/json', ...(o.headers || {}) } });

test('serves the website and health check', async () => {
  const r = await req('/');
  assert.equal(r.status, 200);
  assert.match(await r.text(), /claude-shim\.js/);
  assert.equal((await req('/healthz')).status, 200);
});

test('public content includes sample data', async () => {
  const c = await (await req('/api/content')).json();
  assert.ok(c.companies.length > 0 && c.jobs.length > 0);
});

test('team APIs need sign-in', async () => {
  assert.equal((await req('/api/companies/c1', { method: 'DELETE' })).status, 401);
  assert.equal((await req('/api/requests')).status, 401);
  assert.equal((await req('/api/site/contact', { method: 'PUT', body: '{}' })).status, 401);
});

test('cross-site writes are blocked', async () => {
  const r = await req('/api/auth/dev', { method: 'POST', headers: { Origin: 'https://evil.example' } });
  assert.equal(r.status, 403);
});

test('team member can add, edit and delete a job', async () => {
  const login = await req('/api/auth/dev', { method: 'POST' });
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const h = { Cookie: cookie };
  let r = await req('/api/jobs/jtest1', { method: 'PUT', headers: h, body: JSON.stringify({ title: 'QA trainee', company: 'Test Co', link: 'javascript:alert(1)', evil: 'x' }) });
  assert.equal(r.status, 200);
  const saved = await r.json();
  assert.equal(saved.title, 'QA trainee');
  assert.equal(saved.link, undefined, 'non-https links are dropped');
  assert.equal(saved.evil, undefined, 'unknown fields are dropped');
  const c = await (await req('/api/content')).json();
  assert.ok(c.jobs.some(j => j.id === 'jtest1'));
  assert.equal((await req('/api/jobs/jtest1', { method: 'DELETE', headers: h })).status, 204);
  assert.equal((await req('/api/jobs', { method: 'PUT', headers: h, body: '{}' })).status, 404);
});

test('visitor profile is private to its visitor id', async () => {
  assert.equal((await req('/api/me/profile')).status, 400);
  const h = { 'X-Visitor-Id': VID };
  assert.equal((await req('/api/me/profile', { method: 'PUT', headers: h, body: JSON.stringify({ summary: 'hi', updated: 1 }) })).status, 204);
  assert.deepEqual(await (await req('/api/me/profile', { headers: h })).json(), { summary: 'hi', updated: 1 });
  const other = await (await req('/api/me/profile', { headers: { 'X-Visitor-Id': 'v_' + 'b'.repeat(32) } })).json();
  assert.equal(other, null);
});

test('visitor handover requests reach the team inbox', async () => {
  const h = { 'X-Visitor-Id': VID };
  const r = await req('/api/me/requests', { method: 'PUT', headers: h, body: JSON.stringify({ items: [{ id: 'r1', who: 'student', topic: 'Fees', details: 'Asked about fees', status: 'done' }] }) });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).items[0].status, 'new', 'visitors cannot set status');
  const cookie = (await req('/api/auth/dev', { method: 'POST' })).headers.get('set-cookie').split(';')[0];
  const list = await (await req('/api/requests', { headers: { Cookie: cookie } })).json();
  assert.ok(list.some(d => d.id === VID && d.items[0].topic === 'Fees'));
});

test('AI endpoint reports unavailable without a key', async () => {
  const r = await req('/api/ai', { method: 'POST', headers: { 'X-Visitor-Id': VID }, body: JSON.stringify({ messages: [{ role: 'user', content: 'hi' }] }) });
  assert.equal(r.status, 503);
});
