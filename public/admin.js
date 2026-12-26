/* Admin dashboard for the Placement Institute team.
   Applications (students, companies, universities) with status, batch, notes and history; learners using the career dashboard;
   talent pool; website content (jobs, companies, stories, batches, trainers); assistant inbox; website settings; activity log. */
import { KINDS, STATUSES, LEAD_FIELDS, FIELD_LABELS, CAREER_FIELDS, SETTINGS, statusLabel } from '/pi-core.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 864e5;
const today = () => new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);
const isDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
const fmtDate = d => isDate(d) ? new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : (d || '');
const fmtTime = t => t ? new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
const ago = t => { if (!t) return ''; const s = (Date.now() - t) / 1000; return s < 60 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' min ago' : s < 86400 ? Math.round(s / 3600) + ' h ago' : s < 7 * 86400 ? Math.round(s / 86400) + ' d ago' : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };
const newId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const opt = (list, v) => list.map(o => { const [val, lab] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(val)}" ${String(val) === String(v ?? '') ? 'selected' : ''}>${esc(lab)}</option>`; }).join('');

async function api(path, o = {}) {
  const r = await fetch(path, { credentials: 'same-origin', ...o, headers: { 'Content-Type': 'application/json', ...(o.headers || {}) } });
  if (!r.ok) { let b = {}; try { b = await r.json(); } catch {} throw Object.assign(new Error(b.error || 'HTTP ' + r.status), { status: r.status }); }
  return r.status === 204 ? null : (r.headers.get('content-type') || '').includes('json') ? r.json() : r.text();
}
const send = (path, method, body) => api(path, { method, body: JSON.stringify(body ?? {}) });
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 3200); }
const failed = e => toast(e.status === 401 ? 'Your sign-in has ended. Please sign in again.' : 'Could not do that: ' + e.message);

/* ---------- what the dashboard knows ---------- */
const S = { me: null, leads: null, content: null, settings: null, learners: null, talent: null, requests: null, inbox: null, ov: null, users: null, traffic: null };
const load = {
  leads: async () => (S.leads = await api('/api/admin/leads')),
  content: async () => (S.content = await api('/api/content')),
  settings: async () => (S.settings = await api('/api/site/settings')),
  learners: async () => (S.learners = await api('/api/admin/learners')),
  talent: async () => (S.talent = await api('/api/talent')),
  inbox: async () => { [S.requests, S.inbox] = await Promise.all([api('/api/requests'), api('/api/site/inbox')]); },
  ov: async () => (S.ov = await api('/api/admin/overview')),
  users: async () => (S.users = await api('/api/admin/users')),
  traffic: async (days = 30) => (S.traffic = await api('/api/admin/traffic?days=' + days))
};
const handovers = () => {
  const done = new Set(S.inbox?.done || []), hidden = new Set(S.inbox?.hidden || []);
  return (S.requests || []).flatMap(d => (d.items || []).map(r => ({ ...r, doc: d.id }))).filter(r => r.id && !hidden.has(r.id))
    .map(r => ({ ...r, open: !done.has(r.id) })).sort((a, b) => (b.added || 0) - (a.added || 0));
};

/* ---------- navigation ---------- */
const VIEWS = [
  ['Today'],
  ['overview', 'Overview'], ['traffic', 'Website visits'],
  ['Applications'],
  ['join', 'Students'], ['hire', 'Company requests'], ['uni', 'Universities'], ['inbox', 'Assistant inbox'],
  ['People'],
  ['users', 'Accounts'], ['learners', 'Learners'], ['talent', 'Talent pool'],
  ['Program and website'],
  ['batches', 'Batches'], ['jobs', 'Jobs'], ['companies', 'Partner companies'], ['stories', 'Success stories'], ['trainers', 'Trainers'], ['settings', 'Website settings'],
  ['Records'],
  ['activity', 'Activity log']
];
const TITLES = Object.fromEntries(VIEWS.filter(v => v[1]).map(v => v));
function drawNav() {
  const counts = {
    join: S.leads?.filter(l => l.kind === 'join' && l.status === 'new').length,
    hire: S.leads?.filter(l => l.kind === 'hire' && l.status === 'new').length,
    uni: S.leads?.filter(l => l.kind === 'uni' && l.status === 'new').length,
    inbox: S.requests ? handovers().filter(r => r.open).length : undefined
  };
  const cur = view();
  $('#nav').innerHTML = VIEWS.map(([k, l]) => !l ? `<span class="grp">${esc(k)}</span>` :
    `<a href="#${k}" class="${k === cur ? 'on' : ''}" ${k === cur ? 'aria-current="page"' : ''}><span>${esc(l)}</span>${counts[k] != null ? `<span class="n ${counts[k] ? '' : 'z'}">${counts[k]}</span>` : ''}</a>`).join('');
}
const view = () => { const v = location.hash.slice(1).split('/')[0]; return TITLES[v] ? v : 'overview'; };
const crumbs = { join: 'Applications', hire: 'Applications', uni: 'Applications', inbox: 'Applications', users: 'People', learners: 'People', talent: 'People', traffic: 'Today', batches: 'Program and website', jobs: 'Program and website', companies: 'Program and website', stories: 'Program and website', trainers: 'Program and website', settings: 'Program and website', activity: 'Records', overview: 'Today' };

async function route() {
  const v = view();
  closeDrawer(); side(false);
  $('#title').textContent = TITLES[v]; $('#crumb').textContent = crumbs[v] || ''; $('#barActions').innerHTML = '';
  document.title = TITLES[v] + ' · Admin · Placement Institute';
  drawNav();
  $('#view').innerHTML = '<p class="small">Loading…</p>';
  try { await RENDER[v](); } catch (e) { $('#view').innerHTML = `<div class="card empty"><h3>Could not load this section</h3><p>${esc(e.message)}</p><button data-a="retry">Try again</button></div>`; if (e.status === 401) gate(); }
  drawNav();
}
addEventListener('hashchange', route);
const side = on => { $('#side').classList.toggle('on', on); $('#menu').setAttribute('aria-expanded', on); };
$('#menu').onclick = () => side(!$('#side').classList.contains('on'));

/* ---------- overview ---------- */
function bars(trend) {
  const max = Math.max(1, ...trend.map(t => t.n));
  return `<div class="bars" role="img" aria-label="Applications per day, last 14 days">${trend.map(t => `<div title="${esc(fmtDate(t.day))}: ${t.n}"><small>${t.n || ''}</small><i class="${t.n ? '' : 'zero'}" style="height:${Math.max(2, t.n / max * 100)}%"></i><small>${t.day.slice(8)}</small></div>`).join('')}</div>`;
}
function funnel(kind, by) {
  const st = STATUSES[kind].filter(s => s[0] !== 'closed'), max = Math.max(1, ...st.map(s => by[s[0]] || 0));
  return `<div class="funnel">${st.map(([k, l]) => `<div><span>${esc(l)}</span><s><i style="width:${(by[k] || 0) / max * 100}%"></i></s><b>${by[k] || 0}</b></div>`).join('')}</div>`;
}
const RENDER = {};
RENDER.overview = async () => {
  await Promise.all([load.ov(), load.leads(), load.inbox().catch(() => {}), load.users().catch(() => {}), load.traffic(14).catch(() => {})]);
  const o = S.ov, L = o.leads;
  const hello = (() => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; })();
  $('#crumb').textContent = hello + (S.me?.name ? ', ' + S.me.name.split(' ')[0] : '');
  $('#barActions').innerHTML = '<button class="ghost sm" data-a="refresh">Refresh</button><a class="btn sm" href="#jobs" data-a="newjob">Add a job</a>';
  const k = (n, label, href, hot) => `<a class="kpi ${hot ? 'hot' : ''}" href="${href}"><b>${n}</b><span>${label}</span></a>`;
  $('#view').innerHTML = `
  <section class="kpis" aria-label="Key numbers">
    ${k(L.join.waiting, 'students waiting for a reply', '#join', L.join.waiting)}
    ${k(L.hire.waiting + L.uni.waiting, 'new company or university requests', L.hire.waiting ? '#hire' : '#uni', L.hire.waiting + L.uni.waiting)}
    ${k(o.newWeek, 'applications this week', '#join')}
    ${k(o.inProgram, 'students in the program', '#join')}
    ${k(o.placed, 'placed in jobs', '#join')}
    ${k(o.jobs.open, `open jobs${o.jobs.closing ? ` (${o.jobs.closing} closing soon)` : ''}`, '#jobs', o.jobs.expired)}
    ${S.users ? k(S.users.length, `accounts (${S.users.filter(u => Date.now() - u.created < 7 * DAY).length} new this week)`, '#users') : ''}
    ${S.traffic ? k(S.traffic.days.at(-1).views, `page views today (${S.traffic.days.at(-1).visitors} visitors)`, '#traffic') : ''}
  </section>
  <div class="cols">
    <section class="card"><div class="h"><h2>To do</h2></div>
      ${o.todo.length ? `<ul class="todo">${o.todo.map(t => `<li>${esc(t.text)}<a href="#${esc(t.view)}">Open</a></li>`).join('')}</ul>` : '<ul class="todo ok"><li>All caught up. Nothing is waiting.</li></ul>'}
    </section>
    <section class="card"><div class="h"><h2>Applications, last 14 days</h2><span class="small">${o.trend.reduce((a, t) => a + t.n, 0)} total</span></div>${bars(o.trend)}</section>
  </div>
  <div class="cols even">
    <section class="card"><div class="h"><h2>Student pipeline</h2><a class="small" href="#join">All students</a></div>${funnel('join', L.join.byStatus)}</section>
    <section class="card"><div class="h"><h2>Companies and universities</h2></div>${funnel('hire', L.hire.byStatus)}<div style="height:14px"></div>${funnel('uni', L.uni.byStatus)}</section>
  </div>
  <div class="cols">
    <section class="card"><div class="h"><h2>Batches</h2><a class="small" href="#batches">Manage batches</a></div>
      ${o.batches.length ? o.batches.map(b => `<div style="margin-bottom:12px"><div class="row" style="justify-content:space-between"><b>${esc(b.name)}</b><span class="pill ${esc(b.status)}">${esc(b.status || 'No status')}</span></div><span class="small">${b.start ? 'Starts ' + esc(fmtDate(b.start)) + ' · ' : ''}${b.enrolled}${b.seats ? ' of ' + b.seats : ''} enrolled</span>${b.seats ? `<div class="seats"><i style="width:${Math.min(100, b.enrolled / b.seats * 100)}%"></i></div>` : ''}</div>`).join('')
        : '<div class="empty"><h3>No batches yet</h3><p>Add your next batch so students can be placed in it and the website shows the start date.</p><a class="btn sm" href="#batches">Add a batch</a></div>'}
    </section>
    <section class="card"><div class="h"><h2>Recent activity</h2><a class="small" href="#activity">Full log</a></div>
      ${o.recent.length ? `<ul class="feed">${o.recent.slice(0, 8).map(r => `<li><time>${esc(ago(r.at))}</time><b>${esc(r.action)}</b><span>${esc(r.by)}</span></li>`).join('')}</ul>` : '<p class="small">Changes your team makes show here.</p>'}
    </section>
  </div>
  <div class="cols even">
    <section class="card"><div class="h"><h2>Learners on the career dashboard</h2><a class="small" href="#learners">See learners</a></div>
      <div class="learner-sc"><div><b>${o.learners.profiles}</b>profiles</div><div><b>${o.learners.avgReadiness ?? '–'}</b>average readiness</div><div><b>${o.learners.checked}</b>readiness checks</div><div><b>${o.learners.cvs}</b>CVs made</div><div><b>${o.learners.interviews}</b>practice interviews</div><div><b>${o.talent}</b>in talent pool</div></div>
    </section>
    <section class="card"><div class="h"><h2>Website content</h2></div>
      <div class="learner-sc"><div><b>${o.companies}</b>partner companies</div><div><b>${o.jobs.open}</b>open jobs</div><div><b>${o.stories}</b>success stories</div><div><b>${o.trainers}</b>trainers</div><div><b>${o.handovers.open}</b>assistant requests open</div><div><b>${o.jobs.expired}</b>expired jobs listed</div></div>
    </section>
  </div>`;
};

/* ---------- applications ---------- */
const F = { join: { q: '', st: '' }, hire: { q: '', st: '' }, uni: { q: '', st: '' } };
const leadName = l => l.kind === 'hire' ? (l.fields.company || l.fields.name) : l.kind === 'uni' ? (l.fields.university || l.fields.name) : l.fields.name;
const leadSub = l => l.kind === 'join' ? [l.fields.degree, l.fields.university, l.fields.city].filter(Boolean).join(' · ') : l.kind === 'hire' ? [l.fields.name, l.fields.role && 'needs ' + (l.fields.count ? l.fields.count + ' × ' : '') + l.fields.role, l.fields.city].filter(Boolean).join(' · ') : [l.fields.name, l.fields.role, l.fields.city].filter(Boolean).join(' · ');
function leadRows(kind) {
  const f = F[kind], q = f.q.toLowerCase();
  return S.leads.filter(l => l.kind === kind && (!f.st || l.status === f.st) && (!q || JSON.stringify(l.fields).toLowerCase().includes(q) || String(l.owner).toLowerCase().includes(q)));
}
function drawLeadTable(kind) {
  const rows = leadRows(kind), batches = S.content?.batches || [];
  const want = kind === 'join' ? 'Wants' : kind === 'hire' ? 'Role' : 'Contact role';
  $('#leadTable').innerHTML = rows.length ? `<div class="tw"><table><thead><tr><th>Name</th><th>${want}</th><th>Status</th>${kind === 'join' ? '<th>Batch</th>' : ''}<th>Handled by</th><th>Received</th></tr></thead><tbody>${rows.map(l => `
    <tr class="click" data-lead="${esc(l.id)}" tabindex="0"><td><b>${esc(leadName(l))}</b><span class="small">${esc(leadSub(l))}</span></td>
    <td>${esc(kind === 'join' ? [l.fields.job, l.fields.field].filter(Boolean).join(' · ') : kind === 'hire' ? [l.fields.role, l.fields.field].filter(Boolean).join(' · ') : l.fields.role || '')}</td>
    <td><span class="pill ${esc(l.status)}">${esc(statusLabel(kind, l.status))}</span></td>
    ${kind === 'join' ? `<td>${esc(batches.find(b => b.id === l.batch)?.name || '')}</td>` : ''}
    <td>${esc(l.owner || '')}</td><td><span title="${esc(fmtTime(l.added))}">${esc(ago(l.added))}</span></td></tr>`).join('')}</tbody></table></div>`
    : `<div class="card empty"><h3>${S.leads.some(l => l.kind === kind) ? 'Nothing matches' : 'No ' + KINDS[kind].toLowerCase() + 's yet'}</h3><p>${S.leads.some(l => l.kind === kind) ? 'Try another search or status.' : 'When someone sends the ' + KINDS[kind].toLowerCase() + ' form on the website, it appears here.'}</p></div>`;
}
function leadsView(kind) {
  return async () => {
    await Promise.all([load.leads(), load.content()]);
    $('#barActions').innerHTML = `<button class="ghost sm" data-a="csv" data-kind="${kind}">Export to Excel (CSV)</button><button class="sm" data-a="addlead" data-kind="${kind}">Add manually</button>`;
    const all = S.leads.filter(l => l.kind === kind);
    $('#view').innerHTML = `<div class="tools"><input type="search" id="lq" placeholder="Search name, phone, university, role…" value="${esc(F[kind].q)}" aria-label="Search">
      <div class="chips" role="group" aria-label="Filter by status"><button aria-pressed="${!F[kind].st}" data-st="">All<em>${all.length}</em></button>${STATUSES[kind].map(([s, l]) => `<button aria-pressed="${F[kind].st === s}" data-st="${s}">${esc(l)}<em>${all.filter(x => x.status === s).length}</em></button>`).join('')}</div></div>
      <div id="leadTable"></div>`;
    drawLeadTable(kind);
    $('#lq').oninput = e => { F[kind].q = e.target.value; drawLeadTable(kind); };
    $$('.chips [data-st]').forEach(b => b.onclick = () => { F[kind].st = b.dataset.st; $$('.chips [data-st]').forEach(x => x.setAttribute('aria-pressed', x === b)); drawLeadTable(kind); });
    const open = location.hash.split('/')[1]; if (open) openLead(open);
  };
}
RENDER.join = leadsView('join'); RENDER.hire = leadsView('hire'); RENDER.uni = leadsView('uni');

const TEMPLATES = {
  join: [['Thank you, next steps', l => `Dear ${first(l)}, thank you for applying to Placement Institute's 2-month career readiness program. ${S.settings?.nextStart ? 'Our next batch starts ' + S.settings.nextStart + '. ' : ''}When is a good time for a short call to talk about your goals? Please reply to this email with a time that suits you.`, 'Your application to Placement Institute'],
    ['Enrolled, batch details', l => { const b = (S.content?.batches || []).find(x => x.id === l.batch); return `Dear ${first(l)}, welcome to Placement Institute!${b ? ` You are in ${b.name}${b.start ? ', starting ' + fmtDate(b.start) : ''}${b.schedule ? ' (' + b.schedule + ')' : ''}${b.city ? ' in ' + b.city : ''}.` : ''} Please reply to this email to confirm. We look forward to seeing you.`; }, 'Welcome to Placement Institute'],
    ['Interview with a company', l => `Dear ${first(l)}, good news: a company would like to interview you. Please reply with the times you are free this week.`, 'Interview invitation']],
  hire: [['Thank you, call', l => `Dear ${first(l)}, thank you for your talent request${l.fields.role ? ' for ' + l.fields.role : ''}. Our trained graduates are ready to interview. Please reply with a good time to talk, so we can understand the role.`, 'Your talent request'],
    ['Shortlist sent', l => `Dear ${first(l)}, we have shared a shortlist of trained candidates${l.fields.role ? ' for ' + l.fields.role : ''}. Please reply with the candidates you would like to interview.`, 'Your candidate shortlist']],
  uni: [['Thank you, meeting', l => `Dear ${first(l)}, thank you for your interest in partnering with Placement Institute. We would like to meet your career office to share how your students can join the program and get jobs. Please reply with a date and time that suit you.`, 'Partnership with Placement Institute']]
};
const first = l => String(l.fields.name || '').split(' ')[0] || 'there';

function openDrawer(html) { $('#dBody').innerHTML = html; $('#drawer').classList.add('on'); $('#drawer').setAttribute('aria-hidden', 'false'); $('#scrim').hidden = false; setTimeout(() => $('#dTitle')?.focus(), 50); }
function closeDrawer() { $('#drawer').classList.remove('on'); $('#drawer').setAttribute('aria-hidden', 'true'); $('#scrim').hidden = true; }
$('#scrim').onclick = closeDrawer;
addEventListener('keydown', e => { if (e.key === 'Escape' && $('#drawer').classList.contains('on') && !$('#dlg').open) closeDrawer(); });

async function openLead(id) {
  const l = S.leads?.find(x => x.id === id); if (!l) return;
  if (l.learner && !S.learners) await load.learners().catch(() => {});
  const lr = l.learner && S.learners?.find(x => x.key === l.learner);
  const st = STATUSES[l.kind], idx = st.findIndex(s => s[0] === l.status), batches = S.content?.batches || [];
  const em = l.fields.email || '';
  openDrawer(`
    <div class="d-head"><div><p class="eyebrow">${esc(KINDS[l.kind])}</p><h2 id="dTitle" tabindex="-1">${esc(leadName(l))}</h2><span class="small">Received ${esc(fmtTime(l.added))}</span></div><button class="ghost sm" data-a="close" aria-label="Close">✕</button></div>
    <div class="contact">${em ? `<a class="btn sm" href="mailto:${esc(em)}?subject=${encodeURIComponent('Placement Institute: ' + KINDS[l.kind])}">Email ${esc(first(l))}</a>` : '<span class="small">No email address given. Add one with Edit.</span>'}</div>
    <p class="small" style="margin:10px 0 0">Status</p>
    <div class="steps" role="group" aria-label="Status">${st.map(([s, lab], i) => `<button data-a="status" data-id="${esc(l.id)}" data-s="${s}" class="${s === l.status ? 'cur' : s !== 'closed' && i < idx ? 'done' : ''}" aria-pressed="${s === l.status}">${esc(lab)}</button>`).join('')}</div>
    <div class="g2">
      ${l.kind === 'join' ? `<label>Batch<select data-a="batch" data-id="${esc(l.id)}"><option value="">Not in a batch yet</option>${opt(batches.map(b => [b.id, b.name + (b.start ? ' (' + fmtDate(b.start) + ')' : '')]), l.batch)}</select></label>` : ''}
      <label>Handled by<input data-a="owner" data-id="${esc(l.id)}" value="${esc(l.owner || '')}" placeholder="Team member's name"></label>
    </div>
    <div class="sec"><div class="h"><h3>Details</h3><button class="ghost sm" data-a="editlead" data-id="${esc(l.id)}">Edit</button></div>
      <dl class="facts">${LEAD_FIELDS[l.kind].filter(k => l.fields[k]).map(k => `<dt>${esc(FIELD_LABELS[k])}</dt><dd>${esc(l.fields[k])}</dd>`).join('')}</dl></div>
    ${lr ? `<div class="sec"><h3>Career dashboard</h3><p class="small">This applicant also uses the career dashboard on the website.</p><div class="learner-sc"><div><b>${lr.readiness ?? '–'}</b>readiness</div><div><b>${lr.plan.total ? lr.plan.done + '/' + lr.plan.total : '–'}</b>plan tasks done</div><div><b>${lr.interviews.length}</b>practice interviews</div></div>${lr.gaps.length ? `<p class="small">To work on: ${esc(lr.gaps.join(', '))}</p>` : ''}</div>` : ''}
    <div class="sec"><h3>Ready-made messages</h3><p class="small">Opens your email app with the message filled in. You check it and press send.</p>
      <div class="row">${(TEMPLATES[l.kind] || []).map(([t], i) => `<button class="ghost sm" data-a="tpl" data-id="${esc(l.id)}" data-i="${i}" ${em ? '' : 'disabled title="No email address"'}>${esc(t)}</button>`).join('')}</div></div>
    <div class="sec"><h3>Notes</h3>
      <form data-f="note" data-id="${esc(l.id)}"><textarea name="note" rows="2" placeholder="e.g. Called, interested in the March batch. Will pay the fee next week." required></textarea><div class="row" style="margin-top:8px"><button class="sm">Add note</button></div></form>
      <ul class="notes">${(l.notes || []).slice().reverse().map(n => `<li>${esc(n.text)}<span>${esc(n.by)} · ${esc(fmtTime(n.at))}</span></li>`).join('') || '<li class="small">No notes yet.</li>'}</ul></div>
    <div class="sec"><h3>History</h3><ul class="feed">${(l.history || []).slice().reverse().map(h => `<li><time>${esc(ago(h.at))}</time><b>${esc(statusLabel(l.kind, h.status))}</b><span>${esc(h.by)}</span></li>`).join('')}</ul></div>
    <div class="sec"><button class="danger sm" data-a="dellead" data-id="${esc(l.id)}">Delete this record</button></div>`);
}
async function patchLead(id, body, msg) {
  try {
    const u = await send('/api/admin/leads/' + id, 'PATCH', body);
    S.leads = S.leads.map(l => l.id === id ? u : l);
    if (TITLES[view()] && ['join', 'hire', 'uni'].includes(view())) drawLeadTable(view());
    drawNav(); if (msg) toast(msg);
    if ($('#drawer').classList.contains('on')) openLead(id);
  } catch (e) { failed(e); }
}

/* ---------- learners and talent ---------- */
RENDER.learners = async () => {
  await load.learners();
  const L = S.learners;
  $('#view').innerHTML = `<p class="small" style="margin:0 0 12px">People who use the career dashboard on the website (readiness check, plan, CV, interview practice). Names show only if they told the assistant. Their data belongs to them; use it to help them, never share it.</p>
  <div class="tools"><input type="search" id="lnq" placeholder="Search name, degree, role…" aria-label="Search learners"></div><div id="lnt"></div>`;
  const drawT = () => {
    const q = $('#lnq').value.toLowerCase(), rows = L.filter(x => !q || JSON.stringify(x).toLowerCase().includes(q));
    $('#lnt').innerHTML = rows.length ? `<div class="tw"><table><thead><tr><th>Learner</th><th>Wants</th><th>Readiness</th><th>Plan</th><th>CV</th><th>Interviews</th><th>Talent pool</th><th>Active</th></tr></thead><tbody>${rows.map(x => `
      <tr class="click" data-learner="${esc(x.key)}" tabindex="0"><td><b>${esc(x.name || 'Learner ' + x.key.slice(0, 4).toUpperCase())}</b><span class="small">${esc([x.degree, x.university, x.city].filter(Boolean).join(' · '))}</span></td><td>${esc(x.target_role || x.field || '')}</td>
      <td><span class="score">${x.readiness ?? '–'}</span></td><td>${x.plan.total ? x.plan.done + '/' + x.plan.total : '–'}</td><td>${x.docs.includes('cv') ? '✓' : ''}</td><td>${x.interviews.length || ''}</td><td>${esc(x.talent)}</td><td>${esc(ago(x.updated))}</td></tr>`).join('')}</tbody></table></div>`
      : '<div class="card empty"><h3>No learners yet</h3><p>When visitors use "My career" on the website, their progress shows here.</p></div>';
  };
  $('#lnq').oninput = drawT; drawT();
};
function openLearner(key) {
  const x = S.learners?.find(l => l.key === key); if (!x) return;
  const DL = { cv: 'CV & profile', interview: 'Interviews', communication: 'Communication', field: 'Field skills', workplace: 'Workplace habits', search: 'Job search' };
  openDrawer(`<div class="d-head"><div><p class="eyebrow">Learner</p><h2 id="dTitle" tabindex="-1">${esc(x.name || 'Learner ' + x.key.slice(0, 4).toUpperCase())}</h2><span class="small">Active ${esc(ago(x.updated))}</span></div><button class="ghost sm" data-a="close" aria-label="Close">✕</button></div>
    <dl class="facts">${[['Degree', x.degree], ['University', x.university], ['City', x.city], ['Stage', x.stage], ['Field', x.field], ['Job they want', x.target_role], ['Talent pool code', x.talent]].filter(r => r[1]).map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl>
    <div class="sec"><h3>Readiness ${x.readiness ?? '–'}/100</h3><div class="learner-sc">${Object.entries(x.scores).map(([k, v]) => `<div><b>${v ?? '–'}</b>${DL[k]}</div>`).join('')}</div>${x.gaps.length ? `<p class="small">To work on: ${esc(x.gaps.join(', '))}</p>` : ''}</div>
    <div class="sec"><h3>Progress</h3><p class="small">${x.plan.total ? `${x.plan.done} of ${x.plan.total} plan tasks done.` : 'No plan yet.'} ${x.docs.length ? 'Documents: ' + esc(x.docs.join(', ')) + '.' : ''}</p>
      ${x.interviews.length ? `<ul class="feed">${x.interviews.map(i => `<li><time>${esc(ago(i.date))}</time><b>${esc(i.role)}: ${i.avg}/10</b><span>Practice interview</span></li>`).join('')}</ul>` : ''}</div>`);
}
RENDER.talent = async () => {
  const [t] = await Promise.all([load.talent(), load.content()]);
  $('#barActions').innerHTML = '<a class="btn sm ghost" href="/ops.html">Match to jobs in Ops Bot</a>';
  $('#view').innerHTML = `<p class="small" style="margin:0 0 12px">Students who chose to join the talent pool. Companies only ever see the anonymous code until the student agrees to an introduction.</p>
    <div class="tools"><input type="search" id="tq" placeholder="Filter by field, city, skill…" aria-label="Filter talent pool"><select id="tf" aria-label="Career field"><option value="">All fields</option>${opt(CAREER_FIELDS)}</select></div><div id="tt"></div>`;
  const drawT = () => {
    const q = $('#tq').value.toLowerCase(), f = $('#tf').value, rows = t.filter(x => (!f || x.field === f) && (!q || JSON.stringify(x).toLowerCase().includes(q)));
    $('#tt').innerHTML = rows.length ? `<div class="tw"><table><thead><tr><th>Code</th><th>Name and contact</th><th>Field and degree</th><th>Skills</th><th>Readiness</th><th>Available</th><th>Joined</th></tr></thead><tbody>${rows.map(x => `<tr><td><b>${esc(x.code)}</b></td><td>${esc(x.name)}<span class="small">${esc(x.contact)}</span></td><td>${esc(x.field)}<span class="small">${esc([x.degree, x.university, x.city].filter(Boolean).join(' · '))}</span></td><td>${esc(x.skills)}</td><td><span class="score">${x.readiness ?? '–'}</span></td><td>${esc(x.availability)}</td><td>${esc(ago(x.joined))}</td></tr>`).join('')}</tbody></table></div>`
      : `<div class="card empty"><h3>${t.length ? 'Nothing matches' : 'The talent pool is empty'}</h3><p>${t.length ? 'Try another filter.' : 'Students join from their career dashboard on the website.'}</p></div>`;
  };
  $('#tq').oninput = drawT; $('#tf').onchange = drawT; drawT();
};

/* ---------- assistant inbox ---------- */
RENDER.inbox = async () => {
  await load.inbox();
  const items = handovers(), WHO = { student: 'Student', company: 'Company', university: 'University' };
  $('#view').innerHTML = `<p class="small" style="margin:0 0 12px">Requests the website assistant passed on to the team (for example "talk to a person").</p>` + (items.length ? `<div class="tw"><table><thead><tr><th>Who</th><th>Topic</th><th>Details</th><th>Received</th><th></th></tr></thead><tbody>${items.map(r => `
    <tr style="${r.open ? '' : 'opacity:.55'}"><td><b>${esc(r.name || 'Visitor')}</b><span class="small">${esc(WHO[r.who] || r.who || '')}${r.contact ? ' · ' + esc(r.contact) : ''}</span>${/@/.test(r.contact || '') ? `<a class="small" href="mailto:${esc(r.contact)}?subject=${encodeURIComponent('Placement Institute: ' + (r.topic || 'your question'))}">Email</a>` : ''}</td>
    <td>${esc(r.topic)}</td><td style="max-width:420px;white-space:pre-wrap">${esc(String(r.details || '').slice(0, 600))}</td><td>${esc(ago(r.added))}</td>
    <td><div class="row" style="flex-wrap:nowrap"><button class="sm ${r.open ? '' : 'ghost'}" data-a="done" data-id="${esc(r.id)}">${r.open ? 'Mark done' : 'Reopen'}</button><button class="sm ghost" data-a="hide" data-id="${esc(r.id)}">Hide</button></div></td></tr>`).join('')}</tbody></table></div>`
    : '<div class="card empty"><h3>Nothing in the inbox</h3><p>When the assistant hands a visitor over to the team, the request appears here.</p></div>');
};
async function inboxMark(id, key) {
  const m = { done: [...(S.inbox?.done || [])], hidden: [...(S.inbox?.hidden || [])] };
  const set = new Set(m[key]); set.has(id) ? set.delete(id) : set.add(id); m[key] = [...set];
  try { S.inbox = await send('/api/site/inbox', 'PUT', m); RENDER.inbox(); drawNav(); } catch (e) { failed(e); }
}

/* ---------- website content ---------- */
const FIELD_OPTS = [['', 'Any field'], ...CAREER_FIELDS];
const BATCH_STATUS = ['Draft', 'Open', 'Running', 'Finished'];
const SCHEMA = {
  batches: { one: 'batch', p: 'b', intro: 'Your program batches. Students can be placed in a batch from their application. "Open" batches show on the website; "Draft" ones stay hidden.',
    fields: [['name', 'Batch name', 'text', { req: 1, ph: 'e.g. Batch 1, March 2027' }], ['status', 'Status', 'select', { list: BATCH_STATUS }], ['start', 'Starts', 'date'], ['end', 'Ends', 'date'], ['city', 'City', 'text'], ['mode', 'How', 'select', { list: ['', 'In person', 'Online', 'In person and online'] }], ['schedule', 'Days and times', 'text', { ph: 'e.g. Mon to Thu, 6 to 9 pm' }], ['seats', 'Seats', 'number'], ['fee', 'Fee for this batch', 'text', { ph: 'Leave empty to use the main fee' }], ['notes', 'Notes (team only)', 'textarea', { full: 1 }]],
    cols: [['Batch', b => `<b>${esc(b.name)}</b><span class="small">${esc([b.city, b.mode, b.schedule].filter(Boolean).join(' · '))}</span>`], ['Dates', b => esc([fmtDate(b.start), fmtDate(b.end)].filter(Boolean).join(' to '))], ['Enrolled', b => { const n = (S.leads || []).filter(l => l.batch === b.id && ['enrolled', 'training', 'ready', 'placed'].includes(l.status)).length; return `${n}${b.seats ? ' / ' + esc(b.seats) : ''}`; }], ['Status', b => `<span class="pill ${esc(b.status)}">${esc(b.status || '')}</span>`]] },
  jobs: { one: 'job', p: 'j', intro: 'Jobs and internships shown on the Jobs page. Copy them from the emails companies send to universities.',
    fields: [['title', 'Job title', 'text', { req: 1 }], ['company', 'Company', 'text', { req: 1 }], ['city', 'City', 'text'], ['type', 'Type', 'select', { list: ['Job', 'Internship'] }], ['field', 'Career field', 'select', { list: FIELD_OPTS }], ['deadline', 'Apply by', 'date'], ['via', 'Shared with (universities)', 'text', { full: 1 }], ['disciplines', 'Who can apply', 'text', { full: 1, ph: 'e.g. BS Civil Engineering, fresh graduates' }], ['details', 'Job details and how to apply', 'textarea', { full: 1, rows: 6 }], ['link', 'Link to the job post', 'url', { full: 1 }]],
    cols: [['Job', j => `<b>${esc(j.title)}</b><span class="small">${esc([j.company, j.city, j.type].filter(Boolean).join(' · '))}</span>`], ['Field', j => esc(j.field || '')], ['Apply by', j => j.deadline ? esc(fmtDate(j.deadline)) : '<span class="small">No deadline</span>'], ['Status', j => { const d = isDate(j.deadline) ? (Date.parse(j.deadline) - Date.parse(today())) / DAY : null; return d == null ? '<span class="pill good">Open</span>' : d < 0 ? '<span class="pill bad">Closed</span>' : d <= 7 ? '<span class="pill warn">Closes soon</span>' : '<span class="pill good">Open</span>'; }]] },
  companies: { one: 'partner company', p: 'c', intro: 'Companies listed on the Recruiters page. Only add a company that has agreed to be listed.',
    fields: [['name', 'Company name', 'text', { req: 1 }], ['industry', 'Industry', 'text'], ['city', 'City', 'text'], ['field', 'Main career field', 'select', { list: FIELD_OPTS }], ['roles', 'Roles they hire for', 'text', { full: 1 }], ['site', 'Website', 'url', { full: 1 }]],
    cols: [['Company', c => `<b>${esc(c.name)}</b><span class="small">${esc([c.industry, c.city].filter(Boolean).join(' · '))}</span>`], ['Hires for', c => esc(c.roles || '')], ['Website', c => c.site ? `<a href="${esc(c.site)}" target="_blank" rel="noopener">Open</a>` : '']] },
  stories: { one: 'success story', p: 's', intro: 'Stories show on the Stories page and the home page. Only add a real story, with the graduate\'s permission.', consent: 'The graduate agreed that we can show their name and words on the website.',
    fields: [['name', "Graduate's name", 'text', { req: 1 }], ['university', 'University', 'text'], ['discipline', 'Degree', 'text'], ['company', 'Hired at', 'text'], ['role', 'Role', 'text'], ['batch', 'Batch', 'text'], ['quote', 'Their words', 'textarea', { req: 1, full: 1, rows: 4 }]],
    cols: [['Graduate', s => `<b>${esc(s.name)}</b><span class="small">${esc([s.discipline, s.university].filter(Boolean).join(' · '))}</span>`], ['Hired', s => esc([s.role, s.company].filter(Boolean).join(' at '))], ['Words', s => esc(String(s.quote).slice(0, 90)) + (String(s.quote).length > 90 ? '…' : '')]] },
  trainers: { one: 'trainer', p: 't', intro: 'Trainers show on the About page. Add a photo link (https) or leave it empty for a placeholder.', consent: 'The trainer agreed to be shown on the website.',
    fields: [['name', 'Name', 'text', { req: 1 }], ['role', 'Role and experience', 'text', { ph: 'e.g. HR lead, 12 years in banking' }], ['bio', 'Short bio', 'textarea', { full: 1 }], ['photo', 'Photo link (https)', 'url', { full: 1 }], ['linkedin', 'LinkedIn link', 'url', { full: 1 }], ['order', 'Order on the page', 'number']],
    cols: [['Trainer', t => `<b>${esc(t.name)}</b><span class="small">${esc(t.role || '')}</span>`], ['Bio', t => esc(String(t.bio || '').slice(0, 90))], ['Order', t => esc(t.order || '')]] }
};
function contentView(col) {
  return async () => {
    await Promise.all([load.content(), col === 'batches' ? load.leads() : null]);
    const sc = SCHEMA[col];
    $('#barActions').innerHTML = (col === 'jobs' ? '<button class="ghost sm" data-a="purge">Remove closed jobs</button>' : '') + `<button class="sm" data-a="add" data-col="${col}">Add ${sc.one}</button>`;
    const list = col === 'batches' ? await api('/api/batches') : (S.content[col] || []).filter(x => !x.sample || col === 'stories');
    if (col === 'batches') S.allBatches = list;
    const sorted = list.slice().sort(col === 'jobs' ? (a, b) => String(a.deadline || '9').localeCompare(String(b.deadline || '9')) : col === 'trainers' ? (a, b) => (+a.order || 99) - (+b.order || 99) : col === 'batches' ? (a, b) => String(b.start || '').localeCompare(String(a.start || '')) : (a, b) => (b.added || 0) - (a.added || 0));
    $('#view').innerHTML = `<p class="small" style="margin:0 0 12px">${esc(sc.intro)}</p><div class="tools"><input type="search" id="cq" placeholder="Search…" aria-label="Search"></div><div id="ct"></div>`;
    const drawT = () => {
      const q = $('#cq').value.toLowerCase(), rows = sorted.filter(x => !q || JSON.stringify(x).toLowerCase().includes(q));
      $('#ct').innerHTML = rows.length ? `<div class="tw"><table><thead><tr>${sc.cols.map(c => `<th>${c[0]}</th>`).join('')}<th></th></tr></thead><tbody>${rows.map(x => `<tr>${sc.cols.map(c => `<td>${c[1](x)}</td>`).join('')}<td><div class="row" style="flex-wrap:nowrap;justify-content:flex-end"><button class="ghost sm" data-a="edit" data-col="${col}" data-id="${esc(x.id)}">Edit</button><button class="danger sm" data-a="del" data-col="${col}" data-id="${esc(x.id)}">Remove</button></div></td></tr>`).join('')}</tbody></table></div>`
        : `<div class="card empty"><h3>${list.length ? 'Nothing matches' : 'Nothing here yet'}</h3><p>${list.length ? 'Try another search.' : 'Add the first ' + sc.one + '.'}</p>${list.length ? '' : `<button data-a="add" data-col="${col}">Add ${sc.one}</button>`}</div>`;
    };
    $('#cq').oninput = drawT; drawT();
    if (location.hash.split('/')[1] === 'new') { history.replaceState(null, '', '#' + col); editItem(col); }
  };
}
for (const c of Object.keys(SCHEMA)) RENDER[c] = contentView(c);
const findItem = (col, id) => (col === 'batches' ? S.allBatches : S.content?.[col])?.find(x => x.id === id);

function input([k, label, type, o = {}], v) {
  const req = o.req ? 'required' : '', ph = o.ph ? `placeholder="${esc(o.ph)}"` : '';
  const ctl = type === 'textarea' ? `<textarea name="${k}" rows="${o.rows || 3}" ${req} ${ph}>${esc(v)}</textarea>`
    : type === 'select' ? `<select name="${k}">${opt(o.list, v)}</select>`
    : `<input name="${k}" type="${type === 'url' ? 'url' : type}" value="${esc(v)}" ${req} ${ph} ${type === 'url' ? 'pattern="https://.*"' : ''} ${type === 'number' ? 'min="0"' : ''}>`;
  return `<label class="${o.full ? 'full' : ''}">${esc(label)}${o.req ? ' *' : ''}${ctl}</label>`;
}
function dialog(html, onSave, label = 'Save') {
  const d = $('#dlg');
  d.innerHTML = `<form>${html}<div class="acts"><button type="button" class="ghost" data-a="dclose">Cancel</button><button>${esc(label)}</button></div></form>`;
  d.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    const b = e.target.querySelector('.acts button:last-child'); b.disabled = true;
    const v = Object.fromEntries(new FormData(e.target)); for (const k in v) v[k] = String(v[k]).trim();
    try { await onSave(v); d.close(); } catch (err) { failed(err); } finally { b.disabled = false; }
  };
  d.showModal(); d.querySelector('input,select,textarea')?.focus();
}
function editItem(col, id) {
  const sc = SCHEMA[col], x = id ? findItem(col, id) : {};
  if (id && !x) return;
  dialog(`<h2>${id ? 'Edit' : 'Add'} ${esc(sc.one)}</h2><div class="g2">${sc.fields.map(f => input(f, x[f[0]] ?? (f[0] === 'status' && col === 'batches' ? 'Open' : ''))).join('')}</div>${sc.consent && !id ? `<label class="check"><input type="checkbox" required> ${esc(sc.consent)}</label>` : ''}`,
    async v => {
      const nid = id || newId(sc.p);
      await send(`/api/${col}/${nid}`, 'PUT', { ...v, added: x.added || Date.now() });
      toast(id ? 'Saved' : sc.one[0].toUpperCase() + sc.one.slice(1) + ' added');
      route();
    }, id ? 'Save changes' : 'Add');
}
function removeItem(col, id) {
  const x = findItem(col, id); if (!x) return;
  dialog(`<h2>Remove ${esc(x.name || x.title)}?</h2><p class="small">It disappears from the website for everyone. This cannot be undone.</p>`, async () => { await api(`/api/${col}/${id}`, { method: 'DELETE' }); toast('Removed'); route(); }, 'Remove');
}

/* ---------- settings ---------- */
const SET_FORM = [
  ['Program', 'Shown in "Fee and batches" on the Students page and used by the website assistant.', [['fee', 'Program fee', 'text', { ph: 'e.g. PKR 45,000 (two instalments)' }], ['feeNote', 'Fee note', 'text', { ph: 'e.g. Scholarships for top university students' }], ['nextStart', 'Next batch starts', 'text', { ph: 'e.g. 2 March 2027 (or leave empty to use the next open batch)' }], ['schedule', 'Class days and times', 'text', { ph: 'e.g. Mon to Thu, 6 to 9 pm' }], ['mode', 'How classes run', 'text', { ph: 'e.g. In person in Lahore and online' }]]],
  ['Contact', 'Shown in the footer and on the Apply page. Visitors contact the team by email.', [['email', 'Team email', 'email'], ['phone', 'Phone number (optional)', 'text', { ph: 'e.g. 042 1234567' }], ['address', 'Street address', 'text', { full: 1 }], ['city', 'City', 'text'], ['hours', 'Office hours', 'text', { ph: 'e.g. Mon to Sat, 10 am to 6 pm' }]]]
];
RENDER.settings = async () => {
  await load.settings();
  $('#view').innerHTML = `<form id="setForm" class="settings">${SET_FORM.map(([h, p, fs]) => `<section class="card"><h2>${esc(h)}</h2><p class="small">${esc(p)}</p><div class="g2">${fs.map(f => input(f, S.settings[f[0]])).join('')}</div></section>`).join('')}
    <div class="row"><button>Save settings</button><span class="small">Empty fields keep showing a placeholder on the website until you fill them.</span></div></form>`;
  $('#setForm').onsubmit = async e => {
    e.preventDefault(); const v = Object.fromEntries(new FormData(e.target)); for (const k in v) v[k] = String(v[k]).trim();
    try { S.settings = await send('/api/site/contact', 'PUT', Object.fromEntries(SETTINGS.map(k => [k, v[k] ?? S.settings[k] ?? '']))); toast('Settings saved. The website shows them now.'); } catch (err) { failed(err); }
  };
};

/* ---------- accounts (people who signed up on the website) ---------- */
RENDER.users = async () => {
  await Promise.all([load.users(), load.learners().catch(() => {})]);
  const U = S.users;
  $('#view').innerHTML = `<p class="small" style="margin:0 0 12px">Everyone who created an account on the website. Each person sees only their own dashboard. Passwords are never stored or shown: if someone forgets theirs, make a reset link here and email it to them.</p>
    <div class="tools"><input type="search" id="uq" placeholder="Search name, email, phone…" aria-label="Search accounts"></div><div id="ut"></div>`;
  const drawT = () => {
    const q = $('#uq').value.toLowerCase(), rows = U.filter(u => !q || [u.name, u.email, u.phone].join(' ').toLowerCase().includes(q));
    $('#ut').innerHTML = rows.length ? `<div class="tw"><table><thead><tr><th>Name</th><th>Phone</th><th>Readiness</th><th>Applications</th><th>Joined</th><th>Last sign-in</th><th></th></tr></thead><tbody>${rows.map(u => {
      const lr = S.learners?.find(x => x.key === u.learner);
      return `<tr><td><b>${esc(u.name)}</b><a class="small" href="mailto:${esc(u.email)}?subject=${encodeURIComponent('Placement Institute')}">${esc(u.email)}</a></td><td>${esc(u.phone)}</td>
        <td>${lr ? `<button class="ghost sm" data-learner="${esc(lr.key)}">${lr.readiness ?? '–'}${lr.readiness != null ? '/100' : ''}</button>` : '<span class="small">Not started</span>'}</td><td>${u.applications || ''}</td>
        <td><span title="${esc(fmtTime(u.created))}">${esc(ago(u.created))}</span></td><td><span title="${esc(fmtTime(u.lastLogin))}">${esc(ago(u.lastLogin))}</span>${u.logins ? `<span class="small">${u.logins} sign-ins</span>` : ''}</td>
        <td><div class="row" style="flex-wrap:nowrap;justify-content:flex-end"><button class="ghost sm" data-a="resetlink" data-id="${esc(u.id)}">Reset link</button><button class="danger sm" data-a="deluser" data-id="${esc(u.id)}">Delete</button></div></td></tr>`; }).join('')}</tbody></table></div>`
      : `<div class="card empty"><h3>${U.length ? 'Nothing matches' : 'No accounts yet'}</h3><p>${U.length ? 'Try another search.' : 'When someone signs up on the website, they appear here.'}</p></div>`;
  };
  $('#uq').oninput = drawT; drawT();
};
async function resetLink(id) {
  try {
    const r = await send(`/api/admin/users/${id}/reset-link`, 'POST', {});
    const body = `Dear ${r.name.split(' ')[0]},\n\nYou asked us to reset your Placement Institute password. Open this link within 48 hours and choose a new password:\n\n${r.link}\n\nIf you did not ask for this, you can ignore this email.\n\nKind regards,\nPlacement Institute`;
    dialog(`<h2>Reset link for ${esc(r.name)}</h2><p class="small">It works once, for 48 hours. Send it only to ${esc(r.email)}.</p><textarea rows="4" readonly style="width:100%">${esc(r.link)}</textarea>
      <div class="row" style="margin-top:10px"><a class="btn sm" href="mailto:${esc(r.email)}?subject=${encodeURIComponent('Reset your Placement Institute password')}&body=${encodeURIComponent(body)}">Email it to ${esc(r.name.split(' ')[0])}</a><button type="button" class="ghost sm" data-a="copylink">Copy link</button></div>`, async () => {}, 'Done');
    $('#dlg [data-a="copylink"]').onclick = () => navigator.clipboard.writeText(r.link).then(() => toast('Link copied'));
  } catch (e) { failed(e); }
}

/* ---------- website visits ---------- */
RENDER.traffic = async () => {
  await Promise.all([load.traffic(30), load.users().catch(() => {})]);
  const T = S.traffic, d = T.days, sum = (k, n) => d.slice(-n).reduce((a, x) => a + x[k], 0);
  const max = Math.max(1, ...d.map(x => x.views));
  $('#view').innerHTML = `<section class="kpis" aria-label="Visits">
      <div class="kpi"><b>${d.at(-1).views}</b><span>page views today</span></div><div class="kpi"><b>${d.at(-1).visitors}</b><span>visitors today</span></div>
      <div class="kpi"><b>${sum('views', 7)}</b><span>page views, last 7 days</span></div><div class="kpi"><b>${sum('signups', 7)}</b><span>new accounts, last 7 days</span></div>
      <div class="kpi"><b>${sum('views', 30)}</b><span>page views, last 30 days</span></div><div class="kpi"><b>${T.accounts}</b><span>accounts in total</span></div></section>
    <div class="cols"><section class="card"><div class="h"><h2>Page views, last 30 days</h2></div>
      <div class="bars" role="img" aria-label="Page views per day">${d.map(x => `<div title="${esc(fmtDate(x.day))}: ${x.views} views, ${x.visitors} visitors, ${x.signups} sign-ups"><small>${x.views || ''}</small><i class="${x.views ? '' : 'zero'}" style="height:${Math.max(2, x.views / max * 100)}%"></i><small>${x.day.slice(8)}</small></div>`).join('')}</div></section>
    <section class="card"><div class="h"><h2>Most visited pages</h2><span class="small">30 days</span></div>${T.pages.length ? `<div class="funnel">${T.pages.map(([p, n]) => `<div><span>${esc(p)}</span><s><i style="width:${n / T.pages[0][1] * 100}%"></i></s><b>${n}</b></div>`).join('')}</div>` : '<p class="small">Visits show here as people use the website.</p>'}</section></div>
    <p class="small">Counted on the website itself, without cookies or tracking companies. A "visitor" is one browser or account per day.</p>`;
};

/* ---------- activity ---------- */
RENDER.activity = async () => {
  const log = await api('/api/admin/log');
  $('#view').innerHTML = `<section class="card">${log.length ? `<ul class="feed">${log.map(r => `<li><time title="${esc(fmtTime(r.at))}">${esc(ago(r.at))}</time><b>${esc(r.action)}</b><span>${esc(r.by)} · ${esc(fmtTime(r.at))}</span></li>`).join('')}</ul>` : '<p class="small">Changes your team makes show here.</p>'}</section>`;
};

/* ---------- manual record ---------- */
function addLead(kind) {
  dialog(`<h2>Add ${esc(KINDS[kind].toLowerCase())}</h2><p class="small">For people who applied by phone, email or in person. An email address is needed: the team replies by email.</p><div class="g2">${LEAD_FIELDS[kind].map(k => input([k, FIELD_LABELS[k], k === 'notes' ? 'textarea' : k === 'field' ? 'select' : k === 'email' ? 'email' : 'text', { req: k === 'name' || k === 'phone' || k === 'email', full: k === 'notes', list: FIELD_OPTS }], '')).join('')}</div>`,
    async v => {
      const r = await send('/api/apply', 'POST', { kind, fields: v });
      await send('/api/admin/leads/' + r.id, 'PATCH', { note: 'Added by hand by the team' });
      toast('Added'); route();
    }, 'Add');
}
function editLead(id) {
  const l = S.leads.find(x => x.id === id); if (!l) return;
  dialog(`<h2>Edit details</h2><div class="g2">${LEAD_FIELDS[l.kind].map(k => input([k, FIELD_LABELS[k], k === 'notes' ? 'textarea' : 'text', { req: k === 'name' || k === 'phone' || k === 'email', full: k === 'notes' }], l.fields[k])).join('')}</div>`,
    v => patchLead(id, { fields: v }, 'Details saved'));
}
async function csv(kind) {
  try {
    const r = await fetch('/api/admin/leads.csv?kind=' + kind, { credentials: 'same-origin' });
    if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { status: r.status });
    const url = URL.createObjectURL(new Blob([await r.text()], { type: 'text/csv;charset=utf-8' }));
    Object.assign(document.createElement('a'), { href: url, download: `placement-institute-${kind}-${today()}.csv` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  } catch (e) { failed(e); }
}

/* ---------- clicks ---------- */
document.addEventListener('click', e => {
  const row = e.target.closest('[data-lead]'); if (row && !e.target.closest('a,button')) { history.replaceState(null, '', '#' + view() + '/' + row.dataset.lead); return openLead(row.dataset.lead); }
  const lr = e.target.closest('[data-learner]'); if (lr) return openLearner(lr.dataset.learner);
  const a = e.target.closest('[data-a]'); if (!a) return;
  const { id, col, kind } = a.dataset;
  const act = {
    retry: route, refresh: route, close: () => { closeDrawer(); history.replaceState(null, '', '#' + view()); }, dclose: () => $('#dlg').close(),
    newjob: () => { e.preventDefault(); location.hash = 'jobs/new'; },
    status: () => patchLead(id, { status: a.dataset.s }, 'Status: ' + a.textContent),
    editlead: () => editLead(id), addlead: () => addLead(kind), csv: () => csv(kind),
    dellead: () => dialog('<h2>Delete this record?</h2><p class="small">It is removed for the whole team. This cannot be undone.</p>', async () => { await api('/api/admin/leads/' + id, { method: 'DELETE' }); toast('Deleted'); closeDrawer(); route(); }, 'Delete'),
    tpl: () => { const l = S.leads.find(x => x.id === id), t = TEMPLATES[l.kind][+a.dataset.i]; location.href = `mailto:${encodeURIComponent(l.fields.email)}?subject=${encodeURIComponent(t[2] || 'Placement Institute')}&body=${encodeURIComponent(t[1](l) + '\n\nKind regards,\nPlacement Institute')}`; },
    add: () => editItem(col), edit: () => editItem(col, id), del: () => removeItem(col, id),
    purge: () => { const old = (S.content.jobs || []).filter(j => isDate(j.deadline) && j.deadline < today()); if (!old.length) return toast('No closed jobs to remove'); dialog(`<h2>Remove ${old.length} closed ${old.length === 1 ? 'job' : 'jobs'}?</h2><p class="small">${old.map(j => esc(j.title + ' · ' + j.company)).join('<br>')}</p>`, async () => { for (const j of old) await api('/api/jobs/' + j.id, { method: 'DELETE' }); toast('Closed jobs removed'); route(); }, 'Remove'); },
    done: () => inboxMark(id, 'done'), hide: () => inboxMark(id, 'hidden'),
    resetlink: () => resetLink(id),
    deluser: () => { const u = S.users?.find(x => x.id === id); if (u) dialog(`<h2>Delete the account of ${esc(u.name)}?</h2><p class="small">Their sign-in and career dashboard (profile, plan, documents) are deleted. Applications they sent stay in your lists. This cannot be undone.</p>`, async () => { await api('/api/admin/users/' + id, { method: 'DELETE' }); toast('Account deleted'); route(); }, 'Delete'); }
  }[a.dataset.a];
  if (act) act();
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('tr[data-lead],tr[data-learner]')) e.target.click(); });
document.addEventListener('change', e => {
  const t = e.target;
  if (t.matches('[data-a="batch"]')) patchLead(t.dataset.id, { batch: t.value }, t.value ? 'Batch set' : 'Batch removed');
  if (t.matches('[data-a="owner"]')) patchLead(t.dataset.id, { owner: t.value.trim() }, 'Saved');
});
document.addEventListener('submit', e => {
  if (e.target.dataset.f !== 'note') return; e.preventDefault();
  const v = e.target.note.value.trim(); if (v) patchLead(e.target.dataset.id, { note: v }, 'Note added');
});

/* ---------- sign-in ---------- */
function start(me) {
  S.me = me; $('#gate').hidden = true; $('#shell').hidden = false;
  $('#who').textContent = me.name ? me.name + ' · ' + me.email : me.email;
  Promise.all([load.leads(), load.inbox()]).then(drawNav).catch(() => {});
  route();
}
async function gate() {
  $('#shell').hidden = true; $('#gate').hidden = false;
  const box = $('#gsi'), err = $('#gerr'); box.innerHTML = ''; err.textContent = '';
  let cfg = {}; try { cfg = await api('/api/auth/config'); } catch { err.textContent = 'The server is not reachable right now. Please try again in a minute.'; return; }
  const done = m => start(m);
  if (cfg.devLogin) { const b = document.createElement('button'); b.textContent = cfg.demo ? 'Open the demo dashboard' : 'Sign in (local test account)'; b.onclick = async () => { try { done(await api('/api/auth/dev', { method: 'POST' })); } catch (e) { err.textContent = e.message; } }; box.appendChild(b); }
  const f = $('#ownerForm');
  if (cfg.ownerReady) {
    f.hidden = false; f.email.focus();
    f.onsubmit = async e => {
      e.preventDefault(); err.textContent = ''; const b = f.querySelector('button'); b.disabled = true;
      try { done(await send('/api/auth/owner', 'POST', { email: f.email.value.trim(), password: f.password.value })); f.reset(); }
      catch (x) { err.textContent = x.message; f.password.value = ''; f.password.focus(); } finally { b.disabled = false; }
    };
  } else if (!cfg.devLogin) err.textContent = 'The owner password is not set yet. On your computer, in the project folder, run: npm run owner-password';
  if (!cfg.clientId) return;
  const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
  s.onload = () => { google.accounts.id.initialize({ client_id: cfg.clientId, callback: async r => { try { done(await api('/api/auth/google', { method: 'POST', body: JSON.stringify({ credential: r.credential }) })); } catch (e) { err.textContent = e.message; } } }); google.accounts.id.renderButton(box, { size: 'large', shape: 'pill', text: 'signin_with' }); };
  s.onerror = () => { err.textContent = 'Google sign-in could not load.'; };
  document.head.appendChild(s);
}
$('#out').onclick = async () => { await api('/api/auth/logout', { method: 'POST' }).catch(() => {}); location.reload(); };
if (window.PI_DEMO) {
  $('#demoBar').hidden = false; $('#opsLink').hidden = true;
  $('#demoFill').onclick = async () => { await window.PI_DEMO.fill(); toast('Sample records added (marked as samples)'); route(); };
  $('#demoReset').onclick = () => dialog('<h2>Reset the demo?</h2><p class="small">Removes everything saved in this browser\'s demo: applications, jobs, settings and your career dashboard data.</p>', async () => { window.PI_DEMO.reset(); location.reload(); }, 'Reset');
}
api('/api/auth/me').then(m => m.signedIn ? start(m) : gate()).catch(gate);
