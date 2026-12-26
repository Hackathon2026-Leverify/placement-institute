/* Ops Bot console: the team's daily briefing, triaged inbox, job watch, talent matches, job-email reader and chat.
   Every change the bot suggests waits for a team member's approval here. */
(() => {
'use strict';
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FIELDS = ['Business & Marketing', 'Accounting & Finance', 'HR & Administration', 'Computing & IT', 'Engineering', 'Medicine & Health', 'Pharmacy', 'Law', 'Education', 'Media, Design & Arts', 'Architecture & Planning', 'Agriculture, Food & Veterinary', 'Sciences & Research', 'Social Sciences & Psychology', 'Languages & Islamic Studies', 'Tourism & Hospitality', 'Supply chain & Operations'];
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 3200); };

const emailOf = s => (String(s || '').match(/[^\s@<>,;]+@[^\s@<>,;]+\.[a-z]{2,}/i) || [''])[0];
const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
const newId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

async function api(path, opts = {}) {
  const r = await fetch(path, { credentials: 'same-origin', ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) } });
  if (!r.ok) { let b = {}; try { b = await r.json(); } catch (e) {} throw Object.assign(new Error(b.error || 'HTTP ' + r.status), { status: r.status }); }
  return r.status === 204 ? null : r.json();
}
const put = (p, b) => api(p, { method: 'PUT', body: JSON.stringify(b) });
const fail = e => toast(e.status === 401 ? 'Your sign-in has ended. Reload to sign in again.' : e.message || 'Something went wrong');

/* ---------- state ---------- */
let B = null, aiOn = false, jobs = [], requests = [], mark = { done: [], hidden: [] }, talent = [];
async function load() {
  const [l, c, r, m, t] = await Promise.all([api('/api/ops/latest'), api('/api/content'), api('/api/requests'), api('/api/site/inbox'), api('/api/talent').catch(() => [])]);
  B = l.briefing; aiOn = l.ai; jobs = c.jobs || []; mark = { done: m.done || [], hidden: m.hidden || [] }; talent = t;
  requests = r.flatMap(d => d.items || []).filter(x => x && x.id && !mark.hidden.includes(x.id));
  draw();
}
async function run(auto) {
  const b = $('#run'); b.disabled = true; b.textContent = 'Working…'; $('.face').classList.add('work');
  if (!auto) $('#headline').textContent = 'Going through the inbox, jobs and talent pool…';
  try { B = (await api('/api/ops/run', { method: 'POST', body: '{}' })).briefing; await load(); if (!auto) toast('Today\'s work is done'); }
  catch (e) { fail(e); }
  finally { b.disabled = false; b.textContent = 'Run today\'s work'; $('.face').classList.remove('work'); }
}

/* ---------- drawing ---------- */
function draw() {
  const h = new Date().getHours();
  $('#hello').textContent = (h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening') + ', here is today';
  $('#aiChip').className = 'chip ' + (aiOn ? 'ok' : 'off');
  $('#aiChip').textContent = aiOn ? 'AI on' : 'AI off: counts only';
  if (!B) { $('#headline').textContent = 'No briefing yet. Press "Run today\'s work".'; return; }
  $('#headline').textContent = B.headline || 'All quiet today.';
  $('#ranAt').textContent = `Last run ${ago(B.at)}${B.by === 'schedule' ? ' (automatic, every morning)' : ''}${B.aiNote ? ' · ' + B.aiNote : ''}`;
  const s = B.stats || {};
  const K = [[s.open, 'open requests', s.open ? 'warn' : 'good'], [s.new24, 'new in 24 h'], [s.closingSoon, 'jobs close this week', s.closingSoon ? 'warn' : ''], [s.expired, 'expired, still listed', s.expired ? 'warn' : 'good'], [s.jobsOpen, 'open jobs'], [s.talent, `in talent pool${s.talentNew7 ? ` (+${s.talentNew7} this week)` : ''}`]];
  $('#kpis').innerHTML = K.map(([v, l, c]) => `<div class="kpi ${c || ''}"><b>${v ?? 0}</b><span>${esc(l)}</span></div>`).join('');
  drawTasks(); drawJobs(); drawMatches(); drawTalent();
}

function drawTasks() {
  const tri = new Map((B?.triage || []).map(t => [t.id, t]));
  const rank = { high: 0, medium: 1, low: 2 };
  const list = requests.map(r => ({ r, t: tri.get(r.id), done: mark.done.includes(r.id) }))
    .sort((a, b) => (a.done - b.done) || ((rank[a.t?.priority] ?? 3) - (rank[b.t?.priority] ?? 3)) || ((b.r.added || 0) - (a.r.added || 0)));
  const open = list.filter(x => !x.done).length;
  $('#taskCount').textContent = list.length ? `${open} open of ${list.length}` : '';
  $('#tasks').innerHTML = list.length ? list.slice(0, 40).map(({ r, t, done }) => {
    const em = emailOf(r.contact);
    return `<div class="task ${done ? 'done' : ''}" data-id="${esc(r.id)}">
      <div class="t">${t ? `<span class="chip ${esc(t.priority)}">${esc(t.priority)}</span>` : ''}<span class="chip">${esc(t?.category || r.who || 'other')}</span><b>${esc(r.topic)}</b></div>
      <p class="meta">${esc(r.name || 'No name')} · ${esc(r.contact || 'no contact given')} · ${ago(r.added || 0)}</p>
      ${t ? `<p class="act">${esc(t.action)}</p><textarea rows="4" aria-label="Draft reply">${esc(t.reply)}</textarea>` : `<p class="meta">${aiOn ? 'Not triaged yet: press "Run today\'s work".' : 'Turn on AI to get a drafted reply.'}</p>`}
      <details class="d"><summary>What they asked</summary><p>${esc(r.details).replace(/\n/g, '<br>')}</p></details>
      <div class="row">${t && em ? `<button class="sm" data-do="mail">Email reply</button>` : ''}${t ? `<button class="sm ghost" data-do="copy">Copy reply</button>` : ''}<button class="sm ghost" data-do="toggle">${done ? 'Reopen' : 'Mark done'}</button></div></div>`;
  }).join('') : '<p class="empty">The inbox is empty. When the website assistant passes a request to the team, it appears here with a drafted reply.</p>';
}

function drawJobs() {
  const soon = B?.closingSoon || [], ex = B?.expired || [];
  const rows = [
    ...ex.map(j => `<div class="li"><div><b>${esc(j.title)}</b><small>${esc(j.company)} · closed ${esc(j.deadline)}</small></div><div class="row" style="margin:0"><span class="days x">Expired</span><button class="sm ghost" data-rm="${esc(j.id)}">Remove</button></div></div>`),
    ...soon.map(j => `<div class="li"><div><b>${esc(j.title)}</b><small>${esc(j.company)} · apply by ${esc(j.deadline)}</small></div><div class="row" style="margin:0"><span class="days">${j.days ? j.days + ' day' + (j.days > 1 ? 's' : '') : 'Today'}</span><button class="sm ghost" data-ask="Draft a short email reminder for students about the job ${esc(j.title)} at ${esc(j.company)} (job id ${esc(j.id)}), closing ${esc(j.deadline)}. Also list which talent pool candidates match it.">Remind students</button></div></div>`)
  ];
  $('#jobsAttn').innerHTML = rows.join('') || '<p class="empty">No job closes in the next 7 days and nothing expired is still listed.</p>';
}

function drawMatches() {
  const m = B?.matches || [];
  $('#matches').innerHTML = m.length ? m.map(x => `<div class="li"><div><b>${esc(x.title)}</b><small>${esc(x.company)}</small><div class="cand">${x.candidates.map(c => `<span title="${esc([c.degree, c.university, c.city].filter(Boolean).join(', '))}"><b>${esc(c.code)}</b> ${c.score}%</span>`).join('')}</div></div><button class="sm ghost" data-ask="Write an anonymous shortlist for ${esc(x.company)} for the job ${esc(x.title)} (job id ${esc(x.job_id)}): use match_talent, then draft a message to the company presenting the candidates by code only, with their degree, skills and readiness.">Shortlist</button></div>`).join('')
    : `<p class="empty">${talent.length ? 'No strong matches between the talent pool and open jobs yet.' : 'When students join the talent pool from their dashboard, Ops Bot matches them to open jobs here.'}</p>`;
}

function drawTalent() {
  const q = $('#tq').value.trim().toLowerCase();
  const list = talent.filter(t => !q || Object.values(t).join(' ').toLowerCase().includes(q));
  $('#talent').innerHTML = talent.length ? `<table><thead><tr><th>Code</th><th>Name and contact</th><th>Field and degree</th><th>City</th><th>Readiness</th><th>Skills</th><th>Available</th></tr></thead><tbody>${list.map(t => `<tr><td><code>${esc(t.code)}</code></td><td>${esc(t.name)}<br><span class="meta">${esc(t.contact)}</span></td><td>${esc(t.field)}<br><span class="meta">${esc([t.degree, t.university].filter(Boolean).join(', '))}</span></td><td>${esc(t.city)}</td><td>${t.readiness == null ? '–' : esc(t.readiness) + '/100'}</td><td>${esc(t.skills)}</td><td>${esc(t.availability)}</td></tr>`).join('')}</tbody></table>`
    : '<p class="empty">Nobody has joined yet. Students join from "My career" on the website.</p>';
}
$('#tq').addEventListener('input', drawTalent);

/* ---------- inbox actions ---------- */
$('#tasks').addEventListener('click', async e => {
  const b = e.target.closest('[data-do]'); if (!b) return;
  const card = b.closest('.task'), id = card.dataset.id, r = requests.find(x => x.id === id), text = card.querySelector('textarea')?.value || '';

  if (b.dataset.do === 'mail') location.href = `mailto:${emailOf(r.contact)}?subject=${encodeURIComponent('Re: ' + r.topic)}&body=${encodeURIComponent(text)}`;
  if (b.dataset.do === 'copy') navigator.clipboard.writeText(text).then(() => toast('Reply copied'), () => toast('Copy was blocked'));
  if (b.dataset.do === 'toggle') await setDone(id, !mark.done.includes(id));
});
async function setDone(id, on) {
  const m = await api('/api/site/inbox');
  const done = new Set(m.done || []); on ? done.add(id) : done.delete(id);
  try { mark = await put('/api/site/inbox', { done: [...done], hidden: m.hidden || [] }); drawTasks(); toast(on ? 'Marked done' : 'Reopened'); } catch (e) { fail(e); }
}
async function removeJob(id) {
  try { await api('/api/jobs/' + encodeURIComponent(id), { method: 'DELETE' }); toast('Job removed from the website'); await run(true); } catch (e) { fail(e); }
}
$('#jobsAttn').addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (b && confirm('Remove this job from the website?')) removeJob(b.dataset.rm); });
document.addEventListener('click', e => { const b = e.target.closest('[data-ask]'); if (b) { e.preventDefault(); say(b.dataset.ask); $('.chat').scrollIntoView({ behavior: 'smooth', block: 'start' }); } });

/* ---------- job email reader ---------- */
const jobFormHtml = j => `
  <label class="full">Job title<input name="title" required value="${esc(j.title)}"></label>
  <label>Company<input name="company" required value="${esc(j.company)}"></label>
  <label>City<input name="city" value="${esc(j.city)}"></label>
  <label>Type<select name="type"><option ${j.type !== 'Internship' ? 'selected' : ''}>Job</option><option ${j.type === 'Internship' ? 'selected' : ''}>Internship</option></select></label>
  <label>Career field<select name="field"><option value="">Any</option>${FIELDS.map(f => `<option ${f === j.field ? 'selected' : ''}>${esc(f)}</option>`).join('')}</select></label>
  <label>Apply by<input name="deadline" type="date" value="${esc(j.deadline)}"></label>
  <label>Shared with<input name="via" value="${esc(j.via)}"></label>
  <label class="full">Who can apply<input name="disciplines" value="${esc(j.disciplines)}"></label>
  <label class="full">Job details<textarea name="details" rows="6">${esc(j.details)}</textarea></label>
  <label class="full">Link to the company's post<input name="link" type="url" value="${esc(j.link)}" placeholder="https://"></label>
  <div class="row full"><button>Publish on the website</button><button type="button" class="ghost" data-x>Discard</button></div>`;
$('#doExtract').onclick = async () => {
  const text = $('#jobText').value.trim(); if (text.length < 30) return toast('Paste the whole job email first');
  const b = $('#doExtract'); b.disabled = true; b.textContent = 'Reading…';
  try { const { job } = await api('/api/ops/extract-job', { method: 'POST', body: JSON.stringify({ text }) }); showJobForm(job); }
  catch (e) { fail(e); }
  finally { b.disabled = false; b.textContent = 'Read it for me'; }
};
function showJobForm(job) { const f = $('#jobForm'); f.innerHTML = jobFormHtml(job); f.hidden = false; f.querySelector('input').focus(); }
$('#jobForm').addEventListener('click', e => { if (e.target.closest('[data-x]')) { $('#jobForm').hidden = true; } });
$('#jobForm').onsubmit = async e => {
  e.preventDefault();
  const v = Object.fromEntries(new FormData(e.target)); for (const k in v) v[k] = String(v[k]).trim();
  try { await put('/api/jobs/' + newId('j'), { ...v, added: Date.now() }); toast('Published on the Jobs page'); e.target.hidden = true; $('#jobText').value = ''; jobs = (await api('/api/content')).jobs || []; }
  catch (err) { fail(err); }
};

/* ---------- chat ---------- */
const KEY = 'pi-ops-chat';
let chat = []; try { chat = JSON.parse(sessionStorage.getItem(KEY) || '[]'); } catch (e) {}
const QUICK = [
  ['What should I do first today?', 'Look at today\'s briefing and the open requests. What should I do first today? Give me a short ordered list.'],
  ['Draft replies for all high priority', 'Draft ready-to-send replies for every open high-priority request.'],
  ['Weekly jobs email to universities', 'Draft one email to university career offices listing all open jobs on the website, grouped by field, with deadlines. Keep it short and professional.'],
  ['Clean up expired jobs', 'Find jobs whose deadline has passed and propose removing them.'],
  ['Company outreach', 'Look at our partner companies and the talent pool, then draft a short outreach message to one company inviting them to hire trained graduates through us.']
];
$('#quick').innerHTML = QUICK.map(([l, q]) => `<button type="button" data-ask="${esc(q)}">${esc(l)}</button>`).join('');
const log = $('#log');
function bubble(cls, html) { const d = document.createElement('div'); d.className = 'msg ' + cls; d.innerHTML = html; log.appendChild(d); log.scrollTop = log.scrollHeight; return d; }
function redraw() { log.innerHTML = ''; for (const m of chat) bubble(m.role === 'user' ? 'me' : 'bot', esc(m.content)); if (!chat.length) bubble('bot', 'Hi! I can triage requests, draft emails, read job emails, check deadlines and match the talent pool to jobs. What should I do?'); }
const saveChat = () => { try { sessionStorage.setItem(KEY, JSON.stringify(chat.slice(-24))); } catch (e) {} };
$('#newChat').onclick = () => { chat = []; saveChat(); redraw(); };
$('#ask').onsubmit = e => { e.preventDefault(); const t = e.target.querySelector('textarea'); const q = t.value.trim(); if (q) { t.value = ''; say(q); } };
$('#ask textarea').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#ask').requestSubmit(); } });
let talking = false;
async function say(q) {
  if (talking) return toast('Ops Bot is still working on the last task');
  talking = true; chat.push({ role: 'user', content: q }); saveChat(); bubble('me', esc(q));
  const w = bubble('bot typing', '');
  try {
    const r = await api('/api/ops/chat', { method: 'POST', body: JSON.stringify({ messages: chat }) });
    w.className = 'msg bot'; w.textContent = r.reply;
    chat.push({ role: 'assistant', content: r.reply }); saveChat();
    for (const p of r.proposals || []) proposal(p);
  } catch (e) { w.className = 'msg bot err'; w.textContent = e.message; chat.pop(); saveChat(); }
  finally { talking = false; }
}

function proposal(p) {
  const d = document.createElement('div'); d.className = 'prop'; log.appendChild(d);
  if (p.kind === 'job') {
    d.innerHTML = `<p class="k">Proposed new job</p><b>${esc(p.job.title)}</b> · ${esc(p.job.company)}${p.job.deadline ? ' · apply by ' + esc(p.job.deadline) : ''}<div class="row"><button class="sm" data-p="review">Review and publish</button><button class="sm ghost" data-p="no">Dismiss</button></div>`;
    d.querySelector('[data-p="review"]').onclick = () => { showJobForm(p.job); $('#extract').scrollIntoView({ behavior: 'smooth' }); d.classList.add('ok'); };
  } else if (p.kind === 'remove_job') {
    d.innerHTML = `<p class="k">Proposed: remove job</p><b>${esc(p.title)}</b> · ${esc(p.company)}<p class="meta">${esc(p.reason)}</p><div class="row"><button class="sm" data-p="yes">Remove it</button><button class="sm ghost" data-p="no">Keep it</button></div>`;
    d.querySelector('[data-p="yes"]').onclick = async () => { await removeJob(p.id); d.classList.add('ok'); d.querySelector('.row').innerHTML = '<span class="meta">Removed</span>'; };
  } else if (p.kind === 'done') {
    d.innerHTML = `<p class="k">Proposed: mark request done</p><b>${esc(p.topic)}</b><p class="meta">${esc(p.reason)}</p><div class="row"><button class="sm" data-p="yes">Mark done</button><button class="sm ghost" data-p="no">Not yet</button></div>`;
    d.querySelector('[data-p="yes"]').onclick = async () => { await setDone(p.id, true); d.classList.add('ok'); d.querySelector('.row').innerHTML = '<span class="meta">Done</span>'; };
  } else if (p.kind === 'message') {
    d.innerHTML = `<p class="k">Draft message · to ${esc(p.to)}</p><input aria-label="Subject" value="${esc(p.subject)}"><textarea rows="7" aria-label="Message">${esc(p.body)}</textarea><input aria-label="Send to" placeholder="Email address to send to" value="${esc(p.contact)}"><div class="row"><button class="sm" data-p="mail">Email</button><button class="sm ghost" data-p="copy">Copy</button><button class="sm ghost" data-p="no">Dismiss</button></div>`;
    const [subj, , to] = d.querySelectorAll('input'), body = d.querySelector('textarea');
    d.querySelector('[data-p="mail"]').onclick = () => { const a = emailOf(to.value); location.href = `mailto:${a}?subject=${encodeURIComponent(subj.value)}&body=${encodeURIComponent(body.value)}`; };

    d.querySelector('[data-p="copy"]').onclick = () => navigator.clipboard.writeText(subj.value + '\n\n' + body.value).then(() => toast('Copied'), () => toast('Copy was blocked'));
  }
  d.querySelector('[data-p="no"]').onclick = () => { d.classList.add('no'); d.querySelector('.row').innerHTML = '<span class="meta">Dismissed</span>'; };
  log.scrollTop = log.scrollHeight;
}

/* ---------- sign-in ---------- */
async function gate() {
  $('#gate').hidden = false;
  const box = $('#gsi'), err = $('#gerr');
  let cfg = {}; try { cfg = await api('/api/auth/config'); } catch (e) { err.textContent = 'The Ops Bot server is not reachable. It runs with the full app (Cloud Run or locally), not on the static website.'; return; }
  const done = async m => { if (m) start(m); };
  if (cfg.devLogin) { const b = document.createElement('button'); b.textContent = 'Sign in (local test account)'; b.onclick = async () => { try { done(await api('/api/auth/dev', { method: 'POST' })); } catch (e) { err.textContent = e.message; } }; box.appendChild(b); return; }
  if (!cfg.clientId) { err.textContent = 'Sign-in is not set up yet (GOOGLE_CLIENT_ID is missing on the server).'; return; }
  const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
  s.onload = () => { google.accounts.id.initialize({ client_id: cfg.clientId, callback: async r => { try { done(await api('/api/auth/google', { method: 'POST', body: JSON.stringify({ credential: r.credential }) })); } catch (e) { err.textContent = e.message; } } }); google.accounts.id.renderButton(box, { size: 'large', shape: 'pill', text: 'signin_with' }); };
  s.onerror = () => { err.textContent = 'Google sign-in could not load.'; };
  document.head.appendChild(s);
}
async function start(me) {
  $('#gate').hidden = true; $('#desk').hidden = false;
  $('#who').textContent = me.email; $('#out').hidden = false;
  redraw();
  try { await load(); if (!B || Date.now() - B.at > 12 * 3600e3) run(true); } catch (e) { fail(e); }
}
$('#out').onclick = async () => { await api('/api/auth/logout', { method: 'POST' }).catch(() => {}); location.reload(); };
$('#run').onclick = () => run(false);
api('/api/auth/me').then(m => m.signedIn ? start(m) : gate()).catch(gate);
})();
