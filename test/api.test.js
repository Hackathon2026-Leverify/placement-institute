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

let server, base, store;
const VID = 'v_' + 'a'.repeat(32);
before(async () => {
  store = await createStore({ mode: 'memory', seedFile: path.join(root, 'public', 'data.js') });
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

/* ---------- user accounts ---------- */
const cookieOf = r => (r.headers.getSetCookie?.() || []).map(c => c.split(';')[0]).filter(c => !c.endsWith('=')).join('; ');
const VID2 = 'v_' + 'b'.repeat(32);

test('accounts: sign up keeps anonymous work, sign in, private data per account', async () => {
  // anonymous visitor saves a career profile first
  await req('/api/me/profile', { method: 'PUT', headers: { 'X-Visitor-Id': VID2 }, body: JSON.stringify({ about: { name: 'Hira' }, updated: 1 }) });
  const bad = await req('/api/account/signup', { method: 'POST', headers: { 'X-Visitor-Id': VID2 }, body: JSON.stringify({ name: 'Hira Khan', email: 'hira@example.com', phone: '0300 1234567', password: 'short' }) });
  assert.equal(bad.status, 400);
  const noPhone = await req('/api/account/signup', { method: 'POST', body: JSON.stringify({ name: 'Hira Khan', email: 'hira@example.com', phone: '', password: 'a-good-password-1' }) });
  assert.equal(noPhone.status, 400);
  const r = await req('/api/account/signup', { method: 'POST', headers: { 'X-Visitor-Id': VID2 }, body: JSON.stringify({ name: 'Hira Khan', email: 'Hira@Example.com', phone: '0300 1234567', password: 'a-good-password-1' }) });
  assert.equal(r.status, 201);
  const hira = cookieOf(r);
  assert.match(hira, /pi_user=/);
  assert.equal((await req('/api/account/signup', { method: 'POST', body: JSON.stringify({ name: 'Other', email: 'hira@example.com', phone: '0300 7654321', password: 'another-password-2' }) })).status, 409);

  // her anonymous profile moved to the account; the old anonymous id no longer has it
  const mine = await (await req('/api/me/profile', { headers: { Cookie: hira, 'X-Visitor-Id': VID2 } })).json();
  assert.equal(mine.about.name, 'Hira');
  assert.equal(await (await req('/api/me/profile', { headers: { 'X-Visitor-Id': VID2 } })).json(), null);

  // a second account sees nothing of hers
  const r2 = await req('/api/account/signup', { method: 'POST', body: JSON.stringify({ name: 'Bilal Ahmed', email: 'bilal@example.com', phone: '0321 5555555', password: 'bilal-password-9' }) });
  const bilal = cookieOf(r2);
  assert.equal(await (await req('/api/me/profile', { headers: { Cookie: bilal } })).json(), null);

  // sign in with the wrong and the right password
  assert.equal((await req('/api/account/signin', { method: 'POST', body: JSON.stringify({ email: 'hira@example.com', password: 'wrong-password' }) })).status, 401);
  const s = await req('/api/account/signin', { method: 'POST', body: JSON.stringify({ email: 'hira@example.com', password: 'a-good-password-1' }) });
  assert.equal(s.status, 200);
  const me = await (await req('/api/account/me', { headers: { Cookie: cookieOf(s) } })).json();
  assert.equal(me.signedIn, true); assert.equal(me.email, 'hira@example.com'); assert.equal(me.hash, undefined);

  // applications made while signed in show on her dashboard
  await req('/api/apply', { method: 'POST', headers: { Cookie: hira }, body: JSON.stringify({ kind: 'join', fields: { name: 'Hira Khan', phone: '0300 1234567', email: 'hira@example.com' } }) });
  assert.equal((await (await req('/api/me/applications', { headers: { Cookie: hira } })).json()).length, 1);
  assert.equal((await (await req('/api/me/applications', { headers: { Cookie: bilal } })).json()).length, 0);

  // changing the password ends old sessions
  assert.equal((await req('/api/account/password', { method: 'POST', headers: { Cookie: hira }, body: JSON.stringify({ current: 'a-good-password-1', password: 'a-new-password-22' }) })).status, 200);
  assert.equal((await (await req('/api/account/me', { headers: { Cookie: hira } })).json()).signedIn, false);
});

test('owner portal: only the owner password opens it; reset links and user list', async () => {
  const { hashPassword } = await import('../src/password.js');
  assert.equal((await req('/api/auth/owner', { method: 'POST', body: JSON.stringify({ email: 'owner@example.com', password: 'x' }) })).status, 503); // not set yet
  await store.set('owner', 'credential', { email: 'owner@example.com', name: 'Owner', hash: await hashPassword('owner-password-123') });
  assert.equal((await req('/api/admin/users')).status, 401);
  assert.equal((await req('/api/auth/owner', { method: 'POST', body: JSON.stringify({ email: 'owner@example.com', password: 'nope-nope-nope' }) })).status, 401);
  // a signed-in student is not the owner
  const st = await req('/api/account/signin', { method: 'POST', body: JSON.stringify({ email: 'bilal@example.com', password: 'bilal-password-9' }) });
  assert.equal((await req('/api/admin/users', { headers: { Cookie: cookieOf(st) } })).status, 401);
  const o = await req('/api/auth/owner', { method: 'POST', body: JSON.stringify({ email: 'OWNER@example.com', password: 'owner-password-123' }) });
  assert.equal(o.status, 200);
  const owner = cookieOf(o);
  const users = await (await req('/api/admin/users', { headers: { Cookie: owner } })).json();
  assert.ok(users.some(u => u.email === 'hira@example.com' && u.applications === 1));
  assert.ok(users.every(u => !u.hash && !u.vid));
  // reset link: owner makes it, the user sets a new password with it, it works once
  const bilal = users.find(u => u.email === 'bilal@example.com');
  const { link } = await (await req(`/api/admin/users/${bilal.id}/reset-link`, { method: 'POST', headers: { Cookie: owner } })).json();
  assert.match(link, /\/my-career#reset-/);
  const token = link.split('#reset-')[1];
  assert.equal((await req('/api/account/reset', { method: 'POST', body: JSON.stringify({ token, password: 'bilal-new-pass-77' }) })).status, 200);
  assert.equal((await req('/api/account/reset', { method: 'POST', body: JSON.stringify({ token, password: 'bilal-new-pass-88' }) })).status, 400);
  assert.equal((await req('/api/account/signin', { method: 'POST', body: JSON.stringify({ email: 'bilal@example.com', password: 'bilal-new-pass-77' }) })).status, 200);
  // page views are counted and the owner sees them
  await req('/api/track', { method: 'POST', headers: { 'X-Visitor-Id': VID }, body: JSON.stringify({ path: '/students' }) });
  const tr = await (await req('/api/admin/traffic', { headers: { Cookie: owner } })).json();
  assert.ok(tr.days.at(-1).views >= 1 && tr.pages.some(([p]) => p === '/students'));
  assert.equal(tr.accounts, 2);
  // the owner can delete an account
  assert.equal((await req(`/api/admin/users/${bilal.id}`, { method: 'DELETE', headers: { Cookie: owner } })).status, 204);
  assert.equal((await req('/api/account/signin', { method: 'POST', body: JSON.stringify({ email: 'bilal@example.com', password: 'bilal-new-pass-77' }) })).status, 401);
});

test('sign-in is locked after too many wrong passwords', async () => {
  for (let i = 0; i < 5; i++) await req('/api/account/signin', { method: 'POST', body: JSON.stringify({ email: 'hira@example.com', password: 'guess-' + i }) });
  const r = await req('/api/account/signin', { method: 'POST', body: JSON.stringify({ email: 'hira@example.com', password: 'a-new-password-22' }) });
  assert.equal(r.status, 429);
});