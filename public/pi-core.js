/* Shared rules for the Placement Institute data: what each record may contain, the status steps of every
   application, the public settings, and the numbers on the admin dashboard.
   Used by the server (server.js, src/admin.js) and by the in-browser demo (demo-api.js), so both behave the same.
   No secrets here: this file is also served to browsers. */

export const CAREER_FIELDS = ['Business & Marketing', 'Accounting & Finance', 'HR & Administration', 'Computing & IT', 'Engineering', 'Medicine & Health', 'Pharmacy', 'Law', 'Education', 'Media, Design & Arts', 'Architecture & Planning', 'Agriculture, Food & Veterinary', 'Sciences & Research', 'Social Sciences & Psychology', 'Languages & Islamic Studies', 'Tourism & Hospitality', 'Supply chain & Operations'];

/* ---------- website content the team edits ---------- */
export const COLLECTIONS = {
  companies: ['name', 'industry', 'city', 'field', 'roles', 'site', 'sample', 'added'],
  jobs: ['title', 'company', 'city', 'type', 'field', 'deadline', 'via', 'disciplines', 'details', 'link', 'sample', 'added'],
  stories: ['name', 'university', 'discipline', 'company', 'role', 'batch', 'quote', 'sample', 'added'],
  batches: ['name', 'start', 'end', 'city', 'mode', 'schedule', 'seats', 'status', 'fee', 'notes', 'added'],
  trainers: ['name', 'role', 'bio', 'photo', 'linkedin', 'order', 'added']
};
export const REQUIRED = { companies: ['name'], jobs: ['title', 'company'], stories: ['name', 'quote'], batches: ['name'], trainers: ['name'] };
const LINKS = new Set(['site', 'link', 'photo', 'linkedin']);
export const str = (v, n = 5000) => String(v ?? '').slice(0, n);
const httpsOnly = v => (/^https:\/\//i.test(v || '') ? str(v, 500) : '');

export function pick(col, body) {
  const out = {};
  for (const k of COLLECTIONS[col] || []) {
    const v = body?.[k];
    if (v === undefined || v === null || v === '') continue;
    if (k === 'sample') out[k] = !!v;
    else if (k === 'added') out[k] = Number(v) || Date.now();
    else if (LINKS.has(k)) { const u = httpsOnly(v); if (u) out[k] = u; }
    else out[k] = str(v);
  }
  if (!out.added) out.added = Date.now();
  return out;
}
export const missing = (col, data) => (REQUIRED[col] || []).filter(k => !data[k]);

/* ---------- settings shown on the website (fee, dates, contact) ---------- */
export const SETTINGS = ['phone', 'email', 'address', 'city', 'fee', 'feeNote', 'nextStart', 'schedule', 'hours', 'mode'];
export function cleanSettings(body, old = {}) {
  const out = {};
  for (const k of SETTINGS) {
    const v = body && k in body ? body[k] : old[k];
    out[k] = str(v, k === 'address' || k === 'feeNote' ? 300 : 160).trim();
  }
  return out;
}
export const publicSettings = s => Object.fromEntries(SETTINGS.map(k => [k, str(s?.[k], 300)]).filter(([, v]) => v));

/* ---------- applications from the website forms ---------- */
export const KINDS = { join: 'Student application', hire: 'Talent request', uni: 'University partnership' };
export const LEAD_FIELDS = {
  join: ['name', 'phone', 'email', 'city', 'university', 'degree', 'stage', 'field', 'job', 'companies'],
  hire: ['company', 'name', 'phone', 'email', 'role', 'field', 'count', 'city', 'notes'],
  uni: ['university', 'city', 'name', 'role', 'phone', 'email', 'notes']
};
export const FIELD_LABELS = { name: 'Name', phone: 'Phone', email: 'Email', city: 'City', university: 'University', degree: 'Degree', stage: 'Where they are now', field: 'Career field', job: 'Job they want', companies: 'Companies they like', company: 'Company', role: 'Role', count: 'Number of people', notes: 'Notes' };
export const STATUSES = {
  join: [['new', 'New'], ['contacted', 'Contacted'], ['enrolled', 'Enrolled'], ['training', 'In training'], ['ready', 'Job-ready'], ['placed', 'Placed'], ['closed', 'Not joining']],
  hire: [['new', 'New'], ['contacted', 'Contacted'], ['shortlist', 'Shortlist sent'], ['interviews', 'Interviewing'], ['hired', 'Hired'], ['closed', 'Closed']],
  uni: [['new', 'New'], ['talks', 'In talks'], ['partner', 'Partner'], ['closed', 'Not now']]
};
export const statusLabel = (kind, s) => (STATUSES[kind] || []).find(x => x[0] === s)?.[1] || s;
const IN_PROGRAM = ['enrolled', 'training', 'ready', 'placed'];

const hex = n => [...globalThis.crypto.getRandomValues(new Uint8Array(n))].map(x => x.toString(16).padStart(2, '0')).join('');
export const newId = p => p + Date.now().toString(36) + hex(3);
const fail = (status, message) => Object.assign(new Error(message), { status, expose: true });
const DAY = 864e5;
const pkDay = t => new Date(t + 5 * 3600e3).toISOString().slice(0, 10); // Pakistan time
const isDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '');

export async function logAction(store, by, action) {
  await store.set('log', newId('l'), { at: Date.now(), by: str(by, 200), action: str(action, 300) });
}

export async function createLead(store, { kind, fields, vid }) {
  if (!LEAD_FIELDS[kind]) throw fail(400, 'Unknown form');
  const f = {};
  for (const k of LEAD_FIELDS[kind]) { const v = str(fields?.[k], k === 'notes' ? 2000 : 300).trim(); if (v) f[k] = v; }
  if (!f.name || !f.phone || !f.email) throw fail(400, 'Name, phone and email are required');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) throw fail(400, 'Please give a valid email address');
  const id = newId('a'), now = Date.now();
  await store.set('leads', id, { kind, status: 'new', fields: f, vid: vid || '', batch: '', owner: '', notes: [], history: [{ at: now, by: 'Website form', status: 'new' }], added: now, updated: now });
  return { id, status: 'new' };
}

/* what a visitor sees about their own applications (never notes or who handled it) */
export async function myApplications(store, vid) {
  if (!vid) return [];
  const [leads, batches] = await Promise.all([store.list('leads'), store.list('batches')]);
  return leads.filter(l => l.vid === vid).sort((a, b) => b.added - a.added).map(l => {
    const b = batches.find(x => x.id === l.batch);
    return {
      id: l.id, kind: l.kind, title: KINDS[l.kind], status: l.status, statusLabel: statusLabel(l.kind, l.status),
      steps: STATUSES[l.kind].filter(s => s[0] !== 'closed'), added: l.added, updated: l.updated,
      about: l.fields?.job || l.fields?.role || l.fields?.university || l.fields?.degree || '',
      batch: b ? { name: b.name, start: b.start || '', end: b.end || '', city: b.city || '', mode: b.mode || '', schedule: b.schedule || '' } : null
    };
  });
}

export async function listLeads(store) {
  return (await store.list('leads')).map(({ vid, ...l }) => ({ ...l, learner: vid ? vid.slice(2, 10) : '' })).sort((a, b) => b.added - a.added);
}

export async function updateLead(store, id, body, by) {
  const l = await store.get('leads', id);
  if (!l) throw fail(404, 'Not found');
  const { id: _, ...d } = l, now = Date.now(), did = [];
  const b = body || {};
  if (b.status && b.status !== d.status && STATUSES[d.kind].some(s => s[0] === b.status)) {
    d.status = b.status; d.history = [...(d.history || []), { at: now, by, status: b.status }].slice(-60); did.push('moved to ' + statusLabel(d.kind, b.status));
  }
  if (str(b.note).trim()) { d.notes = [...(d.notes || []), { at: now, by, text: str(b.note, 2000).trim() }].slice(-100); did.push('added a note'); }
  if (b.batch !== undefined && b.batch !== d.batch) { d.batch = /^[\w-]{1,64}$/.test(b.batch) ? b.batch : ''; did.push(d.batch ? 'set the batch' : 'removed the batch'); }
  if (b.owner !== undefined && str(b.owner, 120) !== d.owner) { d.owner = str(b.owner, 120); did.push('set who handles it'); }
  if (b.fields && typeof b.fields === 'object') {
    d.fields = { ...d.fields };
    for (const k of LEAD_FIELDS[d.kind]) if (k in b.fields) { const v = str(b.fields[k], k === 'notes' ? 2000 : 300).trim(); if (v) d.fields[k] = v; else delete d.fields[k]; }
    did.push('edited the details');
  }
  d.updated = now;
  await store.set('leads', id, d);
  if (did.length) await logAction(store, by, `${KINDS[d.kind]}, ${d.fields.name || d.fields.company || 'unnamed'}: ${did.join(', ')}`);
  const { vid, ...out } = d;
  return { id, ...out, learner: vid ? vid.slice(2, 10) : '' };
}

/* ---------- numbers for the admin overview ---------- */
export async function overview(store) {
  const L = n => store.list(n);
  const [leads, jobs, companies, stories, batches, trainers, talent, visitors, requests, inbox, log, settings] = await Promise.all([
    L('leads'), L('jobs'), L('companies'), L('stories'), L('batches'), L('trainers'), L('talent'), L('visitors'), L('requests'), store.get('site', 'inbox'), L('log'), store.get('site', 'contact')]);
  const now = Date.now(), today = pkDay(now);
  const byKind = k => {
    const ls = leads.filter(l => l.kind === k);
    return { total: ls.length, waiting: ls.filter(l => l.status === 'new').length, byStatus: Object.fromEntries(STATUSES[k].map(([s]) => [s, ls.filter(l => l.status === s).length])) };
  };
  const trend = Array.from({ length: 14 }, (_, i) => { const day = pkDay(now - (13 - i) * DAY); return { day, n: leads.filter(l => pkDay(l.added) === day).length }; });
  const live = jobs.filter(j => !j.sample);
  const daysTo = d => Math.round((Date.parse(d + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / DAY);
  const open = live.filter(j => !isDate(j.deadline) || j.deadline >= today);
  const done = new Set(inbox?.done || []), hidden = new Set(inbox?.hidden || []);
  const handovers = requests.flatMap(d => (Array.isArray(d.items) ? d.items : [])).filter(r => r && r.id && !hidden.has(r.id));
  const profiles = visitors.map(v => { try { return JSON.parse(v.profile || 'null'); } catch { return null; } }).filter(p => p && typeof p === 'object');
  const scores = profiles.map(p => { const v = Object.values(p.scores || {}).filter(x => typeof x === 'number'); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }).filter(x => x != null);
  const s = settings || {};
  const todo = [];
  for (const [kind, view, one, many] of [['join', 'join', 'student application is', 'student applications are'], ['hire', 'hire', 'company request is', 'company requests are'], ['uni', 'uni', 'university request is', 'university requests are']]) {
    const n = leads.filter(l => l.kind === kind && l.status === 'new').length;
    if (n) todo.push({ view, text: `${n} new ${n === 1 ? one : many} waiting for a reply` });
  }
  const expired = live.filter(j => isDate(j.deadline) && j.deadline < today);
  if (expired.length) todo.push({ view: 'jobs', text: `${expired.length} ${expired.length === 1 ? 'job has' : 'jobs have'} passed the deadline but ${expired.length === 1 ? 'is' : 'are'} still listed` });
  const openHand = handovers.filter(r => !done.has(r.id)).length;
  if (openHand) todo.push({ view: 'inbox', text: `${openHand} assistant ${openHand === 1 ? 'request needs' : 'requests need'} a reply` });
  const gaps = [['fee', 'the program fee'], ['nextStart', 'the next start date'], ['email', 'your email'], ['phone', 'your phone number'], ['address', 'your address']].filter(([k]) => !s[k]).map(([, t]) => t);
  if (gaps.length) todo.push({ view: 'settings', text: `Add ${gaps.slice(0, 3).join(', ')}${gaps.length > 3 ? ' and more' : ''}, so the website stops showing placeholders` });
  if (!trainers.length) todo.push({ view: 'trainers', text: 'Add your trainers, so the About page shows real people' });
  return {
    leads: { join: byKind('join'), hire: byKind('hire'), uni: byKind('uni') },
    newWeek: leads.filter(l => now - l.added < 7 * DAY).length,
    inProgram: leads.filter(l => l.kind === 'join' && IN_PROGRAM.includes(l.status)).length,
    placed: leads.filter(l => l.kind === 'join' && l.status === 'placed').length,
    trend,
    jobs: { open: open.length, closing: open.filter(j => isDate(j.deadline) && daysTo(j.deadline) <= 7).length, expired: expired.length },
    companies: companies.filter(c => !c.sample).length, stories: stories.length, trainers: trainers.length,
    batches: batches.filter(b => b.status !== 'Finished').sort((a, b) => String(a.start || '9').localeCompare(String(b.start || '9'))).slice(0, 4)
      .map(b => ({ id: b.id, name: b.name, start: b.start || '', status: b.status || '', seats: +b.seats || null, enrolled: leads.filter(l => l.batch === b.id && IN_PROGRAM.includes(l.status)).length })),
    talent: talent.length,
    handovers: { open: openHand, total: handovers.length },
    learners: { profiles: profiles.length, checked: scores.length, avgReadiness: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
      cvs: profiles.filter(p => (p.docs || []).some(d => d.kind === 'cv')).length, interviews: profiles.reduce((n, p) => n + (Array.isArray(p.interviews) ? p.interviews.length : 0), 0) },
    todo,
    recent: log.sort((a, b) => b.at - a.at).slice(0, 12).map(({ id, ...x }) => x)
  };
}

/* what the team sees about a learner who uses the career dashboard */
export function learnerSummary(doc, talent = []) {
  const DIMS = ['cv', 'interview', 'communication', 'field', 'workplace', 'search'];
  let p = null; try { p = JSON.parse(doc.profile || 'null'); } catch { p = null; }
  if (!p || typeof p !== 'object') return null;
  const a = p.about || {}, sc = p.scores || {};
  const vals = DIMS.map(k => sc[k]).filter(x => typeof x === 'number');
  const plan = Array.isArray(p.plan) ? p.plan : [], ivs = Array.isArray(p.interviews) ? p.interviews : [], docs = Array.isArray(p.docs) ? p.docs : [];
  const t = talent.find(x => x.id === doc.id);
  return {
    key: doc.id.slice(2, 10), name: String(a.name || '').slice(0, 80), degree: String(a.degree || '').slice(0, 120), university: String(a.university || '').slice(0, 120),
    city: String(a.city || '').slice(0, 60), field: String(a.field || '').slice(0, 80), target_role: String(a.target_role || '').slice(0, 120), stage: String(a.stage || '').slice(0, 60),
    readiness: vals.length ? Math.round(vals.reduce((x, y) => x + y, 0) / vals.length) : null, scores: Object.fromEntries(DIMS.map(k => [k, typeof sc[k] === 'number' ? sc[k] : null])),
    gaps: (p.gaps || []).slice(0, 5).map(String), plan: { done: plan.filter(x => x.done).length, total: plan.length },
    docs: docs.map(d => String(d.kind || 'other')), interviews: ivs.slice(0, 8).map(i => ({ role: String(i.role || '').slice(0, 80), avg: +i.avg || 0, date: +i.date || 0 })),
    talent: t ? t.code : '', updated: +doc.updated || +p.updated || 0
  };
}

/* ---------- spreadsheet export (opens in Excel; formulas are neutralised) ---------- */
export function leadsCsv(leads, batches = []) {
  const keys = [...new Set(Object.values(LEAD_FIELDS).flat())];
  const head = ['Type', 'Status', 'Received', ...keys.map(k => FIELD_LABELS[k] || k), 'Batch', 'Handled by', 'Last note'];
  const cell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const rows = leads.map(l => [KINDS[l.kind], statusLabel(l.kind, l.status), new Date(l.added).toISOString().slice(0, 10), ...keys.map(k => l.fields?.[k] || ''),
    batches.find(b => b.id === l.batch)?.name || '', l.owner || '', (l.notes || []).slice(-1)[0]?.text || '']);
  return '\ufeff' + [head, ...rows].map(r => r.map(cell).join(',')).join('\r\n');
}
