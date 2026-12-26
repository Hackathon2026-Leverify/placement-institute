// Ops Bot: the team's AI operations assistant.
// - Daily run: inbox triage with draft replies, jobs closing or expired, new talent, candidate matches per job.
// - Chat: the team asks it to do work; it reads site data with tools and PROPOSES every change
//   (new job, job removal, message, request done). Nothing changes or is sent until a team member approves.
// - Talent pool: students opt in from their dashboard; the team sees them, companies only see anonymised shortlists.
import crypto from 'node:crypto';
import { config } from './config.js';
import { requireTeam, sessionUser } from './auth.js';
import { claude, Anthropic } from './ai.js';

export const FIELDS = ['Business & Marketing', 'Accounting & Finance', 'HR & Administration', 'Computing & IT', 'Engineering', 'Medicine & Health', 'Pharmacy', 'Law', 'Education', 'Media, Design & Arts', 'Architecture & Planning', 'Agriculture, Food & Veterinary', 'Sciences & Research', 'Social Sciences & Psychology', 'Languages & Islamic Studies', 'Tourism & Hospitality', 'Supply chain & Operations'];
const DAY = 864e5;
const str = (v, n = 500) => String(v ?? '').slice(0, n);
const isDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
const todayPK = () => new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10); // Pakistan time, UTC+5
const daysUntil = d => Math.round((Date.parse(d + 'T00:00:00Z') - Date.parse(todayPK() + 'T00:00:00Z')) / DAY);
const words = s => new Set(String(s || '').toLowerCase().match(/[a-z][a-z+#.]{2,}/g) || []);
const STOP = new Set(['and', 'the', 'for', 'with', 'job', 'jobs', 'graduate', 'graduates', 'fresh', 'student', 'students', 'trainee', 'any', 'from', 'are', 'will', 'you', 'our', 'have', 'who', 'all', 'can', 'apply', 'bs', 'ms']);

/* ---------- data helpers ---------- */
export const talentCode = vid => 'PI-' + crypto.createHash('sha256').update(String(vid)).digest('hex').slice(0, 6).toUpperCase();

async function inboxItems(store) {
  const [docs, mark] = await Promise.all([store.list('requests'), store.get('site', 'inbox')]);
  const done = new Set(mark?.done || []), hidden = new Set(mark?.hidden || []);
  return docs.flatMap(d => (Array.isArray(d.items) ? d.items : []))
    .filter(r => r && r.id && !hidden.has(r.id))
    .map(r => ({ ...r, status: done.has(r.id) ? 'done' : 'open' }))
    .sort((a, b) => (b.added || 0) - (a.added || 0));
}

export function matchScore(t, j) {
  let s = 0;
  if (j.field && t.field === j.field) s += 40;
  const need = [...words([j.title, j.disciplines, j.details].join(' '))].filter(w => !STOP.has(w));
  const have = words([t.degree, t.skills, t.target_role, t.field].join(' '));
  s += Math.min(30, need.filter(w => have.has(w)).length * 6);
  if (!j.city || !t.city || String(j.city).toLowerCase().includes(String(t.city).toLowerCase())) s += 15;
  s += Math.round((Number(t.readiness) || 0) * 0.15);
  return Math.min(100, s);
}
const anon = (t, score) => ({ code: t.code, score, field: t.field || '', degree: t.degree || '', university: t.university || '', city: t.city || '', stage: t.stage || '', skills: str(t.skills, 300), readiness: t.readiness ?? null, availability: t.availability || '' });

function matchesFor(job, talent, n = 3) {
  return talent.map(t => [t, matchScore(t, job)]).filter(([, s]) => s >= 35).sort((a, b) => b[1] - a[1]).slice(0, n).map(([t, s]) => anon(t, s));
}

/* ---------- AI helpers ---------- */
const SYSTEM = () => `You are Ops Bot, the operations assistant for the team of "Placement Institute", a 2-month career readiness and placement program in Pakistan (any discipline, any university; companies hire trained graduates; universities share jobs with students). Today is ${todayPK()} (Pakistan time).
Rules: Only use facts from your tools. Never invent fees, dates, salaries or promises of jobs. Never ask for or store passwords, CNIC, bank or card numbers. Messages you draft are sent by a human team member after review, so write them ready to send, short, warm and professional, in English unless the person wrote in Urdu or Roman Urdu. The team contacts people by email only, never WhatsApp. Talent pool candidates are anonymous (codes like PI-1A2B3C): never guess who they are.`;

async function structured(prompt, schema, effort = 'low') {
  const r = await claude.beta.messages.create({
    model: config.claudeModel,
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    thinking: { type: 'adaptive' },
    output_config: { effort, format: { type: 'json_schema', schema } },
    system: SYSTEM(),
    messages: [{ role: 'user', content: prompt }]
  });
  if (r.stop_reason !== 'end_turn') throw new Error('AI stopped: ' + r.stop_reason);
  return JSON.parse(r.content.filter(b => b.type === 'text').map(b => b.text).join(''));
}
const aiError = err => {
  if (err instanceof Anthropic.RateLimitError) return 'The AI is busy. Try again in a minute.';
  if (err instanceof Anthropic.AuthenticationError) return 'The AI key is not valid (check ANTHROPIC_API_KEY).';
  console.error('Ops AI error:', err?.message || err);
  return 'The AI could not finish this step.';
};

/* ---------- daily run ---------- */
const TRIAGE = {
  type: 'object', additionalProperties: false, required: ['headline', 'items'],
  properties: {
    headline: { type: 'string', description: 'Two or three sentences: what matters most today and what to do first.' },
    items: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false, required: ['id', 'priority', 'category', 'action', 'reply'],
        properties: {
          id: { type: 'string' },
          priority: { type: 'string', enum: ['high', 'medium', 'low'] },
          category: { type: 'string', enum: ['student', 'company', 'university', 'other'] },
          action: { type: 'string', description: 'The next step for the team, one sentence.' },
          reply: { type: 'string', description: 'Ready-to-send email reply to the person, under 120 words. No promises the team has not made.' }
        }
      }
    }
  }
};

export async function runDaily(store, by = 'team') {
  const now = Date.now();
  const [reqs, jobs, talent, prev] = await Promise.all([inboxItems(store), store.list('jobs'), store.list('talent'), store.get('ops', 'latest')]);
  const open = reqs.filter(r => r.status === 'open');
  const dated = jobs.filter(j => isDate(j.deadline));
  const live = jobs.filter(j => !isDate(j.deadline) || daysUntil(j.deadline) >= 0);
  const closingSoon = dated.map(j => ({ j, d: daysUntil(j.deadline) })).filter(x => x.d >= 0 && x.d <= 7).sort((a, b) => a.d - b.d)
    .map(({ j, d }) => ({ id: j.id, title: j.title, company: j.company, deadline: j.deadline, days: d }));
  const expired = dated.filter(j => daysUntil(j.deadline) < 0).map(j => ({ id: j.id, title: j.title, company: j.company, deadline: j.deadline }));
  const matches = live.map(j => ({ job_id: j.id, title: j.title, company: j.company, candidates: matchesFor(j, talent) })).filter(m => m.candidates.length).slice(0, 12);

  const b = {
    at: now, by,
    stats: {
      open: open.length,
      new24: open.filter(r => now - (r.added || 0) < DAY).length,
      oldestDays: open.length ? Math.floor((now - Math.min(...open.map(r => r.added || now))) / DAY) : 0,
      jobsOpen: live.length, closingSoon: closingSoon.length, expired: expired.length,
      newJobs7: jobs.filter(j => now - (j.added || 0) < 7 * DAY).length,
      talent: talent.length, talentNew7: talent.filter(t => now - (t.joined || 0) < 7 * DAY).length
    },
    closingSoon, expired, matches, triage: [], headline: '', ai: false, aiNote: ''
  };

  // Keep earlier drafts for requests already triaged, so the AI only works on new ones.
  const old = new Map((prev?.triage || []).map(t => [t.id, t]));
  const fresh = open.filter(r => !old.has(r.id)).slice(0, 25);
  b.triage = open.filter(r => old.has(r.id)).map(r => old.get(r.id));

  if (!claude) b.aiNote = 'AI is off (no ANTHROPIC_API_KEY on the server). Counts and matches still work.';
  else {
    try {
      const out = await structured(
        `Daily run. Triage these open requests from the website (the assistant passed them to the team) and write the headline for the team's morning briefing.\n\nNUMBERS: ${JSON.stringify(b.stats)}\nJOBS CLOSING IN 7 DAYS: ${JSON.stringify(closingSoon)}\nEXPIRED JOBS STILL LISTED: ${JSON.stringify(expired.slice(0, 10))}\nCANDIDATE MATCHES: ${JSON.stringify(matches.map(m => ({ job: m.title + ' at ' + m.company, candidates: m.candidates.map(c => c.code + ' ' + c.score + '%') })))}\n\nNEW OPEN REQUESTS (triage each one, use its id):\n${JSON.stringify(fresh.map(r => ({ id: r.id, who: r.who, name: r.name, contact: r.contact ? 'given' : 'none', topic: r.topic, details: str(r.details, 1200), waiting_days: Math.floor((now - (r.added || now)) / DAY) })))}`,
        TRIAGE, 'medium');
      const ids = new Set(fresh.map(r => r.id));
      b.triage.push(...(out.items || []).filter(t => ids.has(t.id)).map(t => ({ id: t.id, priority: t.priority, category: t.category, action: str(t.action, 300), reply: str(t.reply, 1500) })));
      b.headline = str(out.headline, 600); b.ai = true;
    } catch (err) { b.aiNote = aiError(err); }
  }
  if (!b.headline) b.headline = [
    open.length ? `${open.length} open request${open.length > 1 ? 's' : ''} in the inbox${b.stats.new24 ? `, ${b.stats.new24} new today` : ''}.` : 'The inbox is clear.',
    closingSoon.length ? `${closingSoon.length} job${closingSoon.length > 1 ? 's' : ''} close within a week: remind matching students.` : '',
    expired.length ? `${expired.length} expired job${expired.length > 1 ? 's are' : ' is'} still listed.` : ''
  ].filter(Boolean).join(' ');
  const rank = { high: 0, medium: 1, low: 2 };
  b.triage.sort((x, y) => (rank[x.priority] ?? 3) - (rank[y.priority] ?? 3));
  await store.set('ops', 'latest', b);
  return b;
}

/* ---------- chat with tools ---------- */
const TOOLS = [
  { name: 'get_briefing', description: "Today's numbers: open requests, jobs closing soon or expired, talent pool size, matches.", input_schema: { type: 'object', properties: {}, additionalProperties: false } },
  { name: 'list_requests', description: 'Requests the website assistant passed to the team.', input_schema: { type: 'object', properties: { status: { type: 'string', enum: ['open', 'done', 'all'] } }, additionalProperties: false } },
  { name: 'list_jobs', description: 'Jobs listed on the website, with id, deadline and whether closed.', input_schema: { type: 'object', properties: { query: { type: 'string' }, include_closed: { type: 'boolean' } }, additionalProperties: false } },
  { name: 'list_companies', description: 'Partner companies on the website.', input_schema: { type: 'object', properties: { query: { type: 'string' } }, additionalProperties: false } },
  { name: 'list_talent', description: 'Anonymous talent pool (students who opted in). Filter by field or city.', input_schema: { type: 'object', properties: { field: { type: 'string' }, city: { type: 'string' } }, additionalProperties: false } },
  { name: 'match_talent', description: 'Best anonymous candidates from the talent pool for one job (by job id), with match scores.', input_schema: { type: 'object', properties: { job_id: { type: 'string' } }, required: ['job_id'], additionalProperties: false } },
  { name: 'propose_job', description: 'Propose adding a job to the website (e.g. from an email the team pasted). A team member reviews and publishes it.', input_schema: { type: 'object', properties: { title: { type: 'string' }, company: { type: 'string' }, city: { type: 'string' }, type: { type: 'string', enum: ['Job', 'Internship'] }, field: { type: 'string', enum: FIELDS }, deadline: { type: 'string', description: 'YYYY-MM-DD or empty' }, disciplines: { type: 'string' }, via: { type: 'string', description: 'Universities it was shared with' }, details: { type: 'string' }, link: { type: 'string', description: 'https link or empty' } }, required: ['title', 'company'], additionalProperties: false } },
  { name: 'propose_remove_job', description: 'Propose removing a job from the website (expired, filled or wrong).', input_schema: { type: 'object', properties: { job_id: { type: 'string' }, reason: { type: 'string' } }, required: ['job_id', 'reason'], additionalProperties: false } },
  { name: 'propose_done', description: 'Propose marking an inbox request as done.', input_schema: { type: 'object', properties: { request_id: { type: 'string' }, reason: { type: 'string' } }, required: ['request_id'], additionalProperties: false } },
  { name: 'draft_message', description: 'Draft a ready-to-send message (to a student, company, university or anyone). The team sends it by email after review.', input_schema: { type: 'object', properties: { to: { type: 'string', description: 'Who it is for, e.g. "Career office, UET Lahore"' }, contact: { type: 'string', description: 'Email address if known, else empty' }, subject: { type: 'string' }, body: { type: 'string' } }, required: ['to', 'subject', 'body'], additionalProperties: false } }
];

async function runTool(store, name, a, proposals) {
  const q = s => String(s || '').toLowerCase().split(/\s+/).filter(Boolean);
  switch (name) {
    case 'get_briefing': { const b = await store.get('ops', 'latest'); return b ? { at: new Date(b.at).toISOString(), headline: b.headline, stats: b.stats, closingSoon: b.closingSoon, expired: b.expired, matches: b.matches } : { note: 'No daily run yet.' }; }
    case 'list_requests': { const all = await inboxItems(store); const st = a.status || 'open'; return all.filter(r => st === 'all' || r.status === st).slice(0, 40).map(r => ({ id: r.id, status: r.status, who: r.who, name: r.name, contact: r.contact, topic: r.topic, details: str(r.details, 800), added: new Date(r.added || 0).toISOString().slice(0, 10) })); }
    case 'list_jobs': { const w = q(a.query); return (await store.list('jobs')).filter(j => (a.include_closed || !isDate(j.deadline) || daysUntil(j.deadline) >= 0) && w.every(x => [j.title, j.company, j.city, j.field, j.disciplines, j.details].join(' ').toLowerCase().includes(x))).slice(0, 40).map(j => ({ id: j.id, title: j.title, company: j.company, city: j.city, type: j.type, field: j.field, deadline: j.deadline || '', closed: isDate(j.deadline) && daysUntil(j.deadline) < 0, disciplines: j.disciplines, via: j.via, sample: !!j.sample })); }
    case 'list_companies': { const w = q(a.query); return (await store.list('companies')).filter(c => w.every(x => [c.name, c.industry, c.city, c.roles, c.field].join(' ').toLowerCase().includes(x))).slice(0, 40).map(c => ({ name: c.name, industry: c.industry, city: c.city, field: c.field, roles: c.roles, sample: !!c.sample })); }
    case 'list_talent': return (await store.list('talent')).filter(t => (!a.field || t.field === a.field) && (!a.city || String(t.city).toLowerCase().includes(String(a.city).toLowerCase()))).slice(0, 40).map(t => anon(t, null));
    case 'match_talent': { const j = await store.get('jobs', str(a.job_id, 64)); if (!j) throw new Error('No job with that id'); return { job: j.title + ' at ' + j.company, candidates: matchesFor(j, await store.list('talent'), 8) }; }
    case 'propose_job': {
      const job = { title: str(a.title, 160), company: str(a.company, 160), city: str(a.city, 80), type: a.type === 'Internship' ? 'Internship' : 'Job', field: FIELDS.includes(a.field) ? a.field : '', deadline: isDate(a.deadline) ? a.deadline : '', disciplines: str(a.disciplines, 300), via: str(a.via, 300), details: str(a.details, 4000), link: /^https:\/\//i.test(a.link || '') ? str(a.link, 500) : '' };
      proposals.push({ kind: 'job', job }); return { proposed: true, note: 'Shown to the team for review; not published yet.' };
    }
    case 'propose_remove_job': { const j = await store.get('jobs', str(a.job_id, 64)); if (!j) throw new Error('No job with that id'); proposals.push({ kind: 'remove_job', id: j.id, title: j.title, company: j.company, reason: str(a.reason, 300) }); return { proposed: true }; }
    case 'propose_done': { const r = (await inboxItems(store)).find(x => x.id === a.request_id); if (!r) throw new Error('No request with that id'); proposals.push({ kind: 'done', id: r.id, topic: r.topic, reason: str(a.reason, 300) }); return { proposed: true }; }
    case 'draft_message': proposals.push({ kind: 'message', to: str(a.to, 160), contact: str(a.contact, 160), subject: str(a.subject, 200), body: str(a.body, 4000) }); return { drafted: true, note: 'Shown to the team to send.' };
  }
  throw new Error('Unknown tool ' + name);
}

async function chat(store, history) {
  const messages = history.map(m => ({ role: m.role, content: m.content }));
  const proposals = [], used = [];
  let reply = '';
  for (let step = 0; step < 8; step++) {
    const r = await claude.beta.messages.create({
      model: config.claudeModel, max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      thinking: { type: 'adaptive' }, output_config: { effort: 'medium' },
      system: SYSTEM() + '\nYou work for the team. Use tools to look things up and to propose changes; say clearly that proposals wait for their approval. Keep replies short.',
      tools: TOOLS, messages
    });
    const said = r.content.filter(b => b.type === 'text').map(b => b.text).join('');
    if (said) reply = reply ? reply + '\n\n' + said : said;
    if (r.stop_reason !== 'tool_use') { if (r.stop_reason === 'refusal') reply ||= 'I can\'t help with that one.'; break; }
    messages.push({ role: 'assistant', content: r.content });
    const results = [];
    for (const b of r.content.filter(x => x.type === 'tool_use')) {
      used.push(b.name);
      try { results.push({ type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(await runTool(store, b.name, b.input || {}, proposals)).slice(0, 30000) }); }
      catch (e) { results.push({ type: 'tool_result', tool_use_id: b.id, is_error: true, content: str(e.message, 500) }); }
    }
    messages.push({ role: 'user', content: results });
  }
  return { reply: reply || 'Done.', proposals, used };
}

/* ---------- routes ---------- */
const hits = new Map();
const busy = key => { const now = Date.now(), a = (hits.get(key) || []).filter(t => now - t < 600e3); a.push(now); hits.set(key, a); return a.length > 60; };
const VID = /^v_[a-f0-9]{32}$/;

export function opsRoutes(app, store, visitorId) {
  const cronOrTeam = (req, res, next) => {
    const key = String(req.get('X-Ops-Key') || '');
    if (config.opsCronKey && key.length === config.opsCronKey.length && crypto.timingSafeEqual(Buffer.from(key), Buffer.from(config.opsCronKey))) { req.by = 'schedule'; return next(); }
    const u = sessionUser(req); if (!u) return res.status(401).json({ error: 'Team sign-in required' });
    req.by = u.email; next();
  };

  app.get('/api/ops/latest', requireTeam, async (req, res) => res.json({ briefing: await store.get('ops', 'latest'), ai: !!claude }));
  app.post('/api/ops/run', cronOrTeam, async (req, res) => {
    if (busy('run')) return res.status(429).json({ error: 'Too many runs, wait a few minutes' });
    res.json({ briefing: await runDaily(store, req.by) });
  });

  app.post('/api/ops/extract-job', requireTeam, async (req, res) => {
    if (!claude) return res.status(503).json({ error: 'AI is off: set ANTHROPIC_API_KEY on the server.' });
    if (busy(req.team.email)) return res.status(429).json({ error: 'Too many requests, wait a few minutes' });
    const text = str(req.body?.text, 12000).trim();
    if (text.length < 30) return res.status(400).json({ error: 'Paste the whole job email or post.' });
    const S = { type: 'string' };
    const schema = { type: 'object', additionalProperties: false, required: ['title', 'company', 'city', 'type', 'field', 'deadline', 'disciplines', 'via', 'details', 'link'],
      properties: { title: S, company: S, city: S, type: { type: 'string', enum: ['Job', 'Internship'] }, field: { type: 'string', enum: [...FIELDS, ''] }, deadline: { type: 'string', description: 'YYYY-MM-DD, or empty if none' }, disciplines: { type: 'string', description: 'Who can apply' }, via: { type: 'string', description: 'Universities it was shared with, if stated' }, details: { type: 'string', description: 'Clean job description and how to apply, plain text' }, link: { type: 'string', description: 'https link to the post, or empty' } } };
    try { res.json({ job: await structured('Turn this job email or post into a website job listing. Leave a field empty if it is not stated; do not guess.\n\n---\n' + text, schema, 'low') }); }
    catch (err) { res.status(502).json({ error: aiError(err) }); }
  });

  app.post('/api/ops/chat', requireTeam, async (req, res) => {
    if (!claude) return res.status(503).json({ error: 'AI is off: set ANTHROPIC_API_KEY on the server.' });
    if (busy(req.team.email)) return res.status(429).json({ error: 'Too many requests, wait a few minutes' });
    const h = Array.isArray(req.body?.messages) ? req.body.messages.slice(-24) : [];
    const msgs = h.filter(m => (m?.role === 'user' || m?.role === 'assistant') && typeof m.content === 'string' && m.content.trim()).map(m => ({ role: m.role, content: str(m.content, 12000) }));
    while (msgs.length && msgs[0].role !== 'user') msgs.shift();
    if (!msgs.length || msgs.at(-1).role !== 'user') return res.status(400).json({ error: 'Bad messages' });
    try { res.json(await chat(store, msgs)); }
    catch (err) { res.status(502).json({ error: aiError(err) }); }
  });

  // Talent pool: visitor side (opt in / update / leave) and team side.
  app.get('/api/me/talent', async (req, res) => { const v = visitorId(req); if (!v) return res.status(400).json({ error: 'Missing visitor id' }); const t = await store.get('talent', v); res.json(t ? { ...t, id: undefined } : null); });
  app.put('/api/me/talent', async (req, res) => {
    const v = visitorId(req); if (!v) return res.status(400).json({ error: 'Missing visitor id' });
    const b = req.body || {};
    if (b.consent !== true) return res.status(400).json({ error: 'Consent is required' });
    const old = await store.get('talent', v);
    const t = { code: talentCode(v), consent: true, joined: old?.joined || Date.now(), updated: Date.now(),
      name: str(b.name, 120), contact: str(b.contact, 160), field: FIELDS.includes(b.field) ? b.field : '', degree: str(b.degree, 160), university: str(b.university, 160),
      city: str(b.city, 80), stage: str(b.stage, 80), skills: str(b.skills, 600), target_role: str(b.target_role, 160), availability: str(b.availability, 80), languages: str(b.languages, 120),
      readiness: Number.isFinite(+b.readiness) && b.readiness !== null && b.readiness !== '' ? Math.max(0, Math.min(100, Math.round(+b.readiness))) : null };
    if (!t.name || !t.contact) return res.status(400).json({ error: 'Name and phone or email are required' });
    await store.set('talent', v, t);
    res.json({ ...t });
  });
  app.delete('/api/me/talent', async (req, res) => { const v = visitorId(req); if (!v || !VID.test(v)) return res.status(400).json({ error: 'Missing visitor id' }); await store.del('talent', v); res.status(204).end(); });
  app.get('/api/talent', requireTeam, async (req, res) => res.json((await store.list('talent')).map(t => ({ ...t, id: undefined })).sort((a, b) => (b.updated || 0) - (a.updated || 0))));
}
