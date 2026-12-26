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

test('public content has no sample companies or jobs', async () => {
  const c = await (await req('/api/content')).json();
  assert.ok(Array.isArray(c.companies) && Array.isArray(c.jobs));
  assert.ok(![...c.companies, ...c.jobs].some(x => x.sample), 'no sample entries');
});

test('every page has its own address and title', async () => {
  for (const [url, title] of [['/students', 'For students'], ['/recruiters', 'For recruiters'], ['/my-career', 'My career'], ['/apply', 'Apply']]) {
    const r = await req(url);
    assert.equal(r.status, 200, url);
    const html = await r.text();
    assert.match(html, new RegExp(`<title>${title}[^<]*</title>`), url);
  }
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

test('talent pool: opt in with consent, private to the visitor, visible to the team, can leave', async () => {
  const h = { 'X-Visitor-Id': VID };
  const body = { name: 'Ayesha Khan', contact: '0300 1234567', field: 'Accounting & Finance', degree: 'BS Accounting', city: 'Lahore', skills: 'Excel, QuickBooks', readiness: 72, consent: true };
  assert.equal((await req('/api/me/talent', { method: 'PUT', headers: h, body: JSON.stringify({ ...body, consent: false }) })).status, 400, 'consent required');
  const r = await req('/api/me/talent', { method: 'PUT', headers: h, body: JSON.stringify(body) });
  assert.equal(r.status, 200);
  const t = await r.json();
  assert.match(t.code, /^PI-[0-9A-F]{6}$/);
  assert.equal((await (await req('/api/me/talent', { headers: { 'X-Visitor-Id': 'v_' + 'c'.repeat(32) } })).json()), null, 'others cannot read it');
  assert.equal((await req('/api/talent')).status, 401, 'team only');
  const cookie = (await req('/api/auth/dev', { method: 'POST' })).headers.get('set-cookie').split(';')[0];
  const list = await (await req('/api/talent', { headers: { Cookie: cookie } })).json();
  assert.ok(list.some(x => x.code === t.code && x.contact === '0300 1234567'));
});

test('Ops Bot daily run: team or scheduler only, works without AI', async () => {
  assert.equal((await req('/api/ops/run', { method: 'POST', body: '{}' })).status, 401);
  assert.equal((await req('/api/ops/run', { method: 'POST', body: '{}', headers: { 'X-Ops-Key': 'k'.repeat(40) } })).status, 401, 'no key configured = no scheduler access');
  const cookie = (await req('/api/auth/dev', { method: 'POST' })).headers.get('set-cookie').split(';')[0];
  const h = { Cookie: cookie };
  const soon = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
  await req('/api/jobs/jops1', { method: 'PUT', headers: h, body: JSON.stringify({ title: 'Junior accountant', company: 'Test Co', city: 'Lahore', field: 'Accounting & Finance', disciplines: 'BS Accounting', deadline: soon }) });
  await req('/api/jobs/jops2', { method: 'PUT', headers: h, body: JSON.stringify({ title: 'Old job', company: 'Test Co', deadline: '2020-01-01' }) });
  const r = await req('/api/ops/run', { method: 'POST', headers: h, body: '{}' });
  assert.equal(r.status, 200);
  const { briefing: b } = await r.json();
  assert.ok(b.stats.open >= 1, 'counts the open inbox request');
  assert.ok(b.closingSoon.some(j => j.id === 'jops1'));
  assert.ok(b.expired.some(j => j.id === 'jops2'));
  assert.ok(b.matches.some(m => m.job_id === 'jops1' && m.candidates[0].code.startsWith('PI-') && !('contact' in m.candidates[0])), 'anonymous matches');
  assert.equal(b.ai, false);
  assert.ok(b.headline.length > 0);
  const latest = await (await req('/api/ops/latest', { headers: h })).json();
  assert.equal(latest.briefing.at, b.at);
  assert.equal((await req('/api/ops/chat', { method: 'POST', headers: h, body: JSON.stringify({ messages: [{ role: 'user', content: 'hi' }] }) })).status, 503);
  assert.equal((await req('/api/ops/extract-job', { method: 'POST', headers: h, body: JSON.stringify({ text: 'x'.repeat(50) }) })).status, 503);
  assert.equal((await req('/api/me/talent', { method: 'DELETE', headers: { 'X-Visitor-Id': VID } })).status, 204);
});

test('applications: public form, visitor tracking, team pipeline, export', async () => {
  const V2 = 'v_' + 'd'.repeat(32), h = { 'X-Visitor-Id': V2 };
  assert.equal((await req('/api/apply', { method: 'POST', headers: h, body: JSON.stringify({ kind: 'join', fields: { name: 'No phone' } }) })).status, 400, 'phone required');
  assert.equal((await req('/api/apply', { method: 'POST', headers: h, body: JSON.stringify({ kind: 'join', fields: { name: 'No email', phone: '0300 0000000' } }) })).status, 400, 'email required: the team works by email');
  assert.equal((await req('/api/apply', { method: 'POST', headers: h, body: JSON.stringify({ kind: 'evil', fields: { name: 'x', phone: '1' } }) })).status, 400, 'known forms only');
  const r = await req('/api/apply', { method: 'POST', headers: h, body: JSON.stringify({ kind: 'join', fields: { name: 'Sara Ahmed', phone: '0300 0000000', email: 'sara@example.com', degree: 'BBA', job: 'Sales trainee', status: 'placed' } }) });
  assert.equal(r.status, 201);
  const { id } = await r.json();
  let mine = await (await req('/api/me/applications', { headers: h })).json();
  assert.equal(mine.length, 1);
  assert.equal(mine[0].status, 'new', 'applicants cannot set their own status');
  assert.equal((await (await req('/api/me/applications', { headers: { 'X-Visitor-Id': VID } })).json()).length, 0, 'private to the applicant');
  assert.equal((await req('/api/admin/leads')).status, 401, 'team only');
  const cookie = (await req('/api/auth/dev', { method: 'POST' })).headers.get('set-cookie').split(';')[0], t = { Cookie: cookie };
  const b = await req('/api/batches/b1', { method: 'PUT', headers: t, body: JSON.stringify({ name: 'Batch 1', start: '2027-03-01', seats: 30, status: 'Open' }) });
  assert.equal(b.status, 200);
  const leads = await (await req('/api/admin/leads', { headers: t })).json();
  assert.ok(leads.some(l => l.id === id && !('vid' in l)), 'visitor id stays hidden');
  const u = await req('/api/admin/leads/' + id, { method: 'PATCH', headers: t, body: JSON.stringify({ status: 'enrolled', batch: 'b1', note: 'Called, joining batch 1' }) });
  assert.equal(u.status, 200);
  const upd = await u.json();
  assert.equal(upd.status, 'enrolled');
  assert.equal(upd.notes[0].text, 'Called, joining batch 1');
  mine = await (await req('/api/me/applications', { headers: h })).json();
  assert.equal(mine[0].statusLabel, 'Enrolled');
  assert.equal(mine[0].batch.name, 'Batch 1');
  assert.ok(!('notes' in mine[0]), 'team notes stay private');
  const o = await (await req('/api/admin/overview', { headers: t })).json();
  assert.equal(o.inProgram, 1);
  assert.equal(o.batches[0].enrolled, 1);
  assert.ok(o.recent.some(x => /Enrolled/.test(x.action)), 'activity log');
  const csv = await req('/api/admin/leads.csv?kind=join', { headers: t });
  assert.match(csv.headers.get('content-type'), /text\/csv/);
  assert.match(await csv.text(), /Sara Ahmed/);
  assert.equal((await req('/api/admin/leads/' + id, { method: 'DELETE', headers: t })).status, 204);
});

test('website settings: team edits, public sees only the public fields', async () => {
  const cookie = (await req('/api/auth/dev', { method: 'POST' })).headers.get('set-cookie').split(';')[0], t = { Cookie: cookie };
  assert.equal((await req('/api/site/contact', { method: 'PUT', headers: t, body: JSON.stringify({ fee: 'PKR 1', nextStart: '1 March 2027', phone: '0300 1112223', secret: 'x' }) })).status, 200);
  const c = (await (await req('/api/content')).json()).contact;
  assert.equal(c.fee, 'PKR 1');
  assert.equal(c.phone, '0300 1112223');
  assert.equal(c.secret, undefined);
  await req('/api/site/contact', { method: 'PUT', headers: t, body: JSON.stringify({ fee: '' }) });
  const c2 = (await (await req('/api/content')).json()).contact;
  assert.equal(c2.fee, undefined, 'cleared');
  assert.equal(c2.nextStart, '1 March 2027', 'other settings kept');
});

test('AI endpoint reports unavailable without a key', async () => {
  const r = await req('/api/ai', { method: 'POST', headers: { 'X-Visitor-Id': VID }, body: JSON.stringify({ messages: [{ role: 'user', content: 'hi' }] }) });
  assert.equal(r.status, 503);
});
