/* Nudge, the gradnudge career buddy: answers everyone, does their tasks, hands blockers to the team. */
{
const P=window.PI;if(!P)throw new Error('app.js bridge missing');
const $=s=>document.querySelector(s);
const esc=P.esc;
const PAGE_NAMES={home:'Home',about:'About',students:'For students',companies:'For recruiters',universities:'Universities',jobs:'Jobs',stories:'Success stories',contact:'Apply / contact',apply:'Application forms',curriculum:'Eight-week curriculum',faq:'Questions',openings:'Job list',finduni:'University search',partners:'Partner companies',me:'My career dashboard'};

/* ---------- UI ---------- */
const MASCOT=`<svg class="gn-mascot" viewBox="0 0 64 64" aria-hidden="true"><g class="gn-arrow" fill="none" stroke="#c5f467" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M37 14 49 3"/><path d="M42 3h7v7"/></g><path d="M32 12c13 0 22 8 22 21s-8 23-22 23S10 46 10 33 19 12 32 12z" fill="#c5f467"/><circle cx="17" cy="41" r="3.4" fill="#ff9a7a" opacity=".55"/><circle cx="47" cy="41" r="3.4" fill="#ff9a7a" opacity=".55"/><g class="gn-eyes"><ellipse cx="24" cy="32" rx="4" ry="5.3" fill="#161b33"/><ellipse cx="40" cy="32" rx="4" ry="5.3" fill="#161b33"/><circle cx="25.5" cy="30" r="1.5" fill="#fff"/><circle cx="41.5" cy="30" r="1.5" fill="#fff"/></g><path d="M26 42c3.5 3.6 8.5 3.6 12 0" stroke="#161b33" stroke-width="3" stroke-linecap="round" fill="none"/></svg>`;
const root=document.createElement('div');
root.className='ag';
root.innerHTML=`
<button class="ag-fab" aria-expanded="false" aria-controls="agPanel" aria-label="Chat with Nudge, your career buddy"><span class="ag-dot" aria-hidden="true"></span>${MASCOT}<b>Ask Nudge</b></button>
<section class="ag-panel" id="agPanel" role="dialog" aria-label="Nudge, your career buddy" hidden>
  <header><div class="ag-av" aria-hidden="true">${MASCOT}</div><div><h2>Nudge</h2><p><i class="ag-live"></i>Your career buddy · online now</p></div>
    <button class="ag-x ghost sm" data-ag="new" title="Start a new chat">New</button><button class="ag-x ghost sm" data-ag="close" aria-label="Close assistant">✕</button></header>
  <div class="ag-log" role="log" aria-live="polite"></div>
  <div class="ag-chips"></div>
  <form class="ag-in"><textarea rows="1" placeholder="Ask anything, in English or Urdu…" aria-label="Your message"></textarea><button class="ag-send" aria-label="Send">➤</button></form>
  <p class="ag-foot">Nudge is gradnudge's AI career buddy. It can make mistakes; our team steps in on anything it can't do.</p>
</section>`;
document.body.appendChild(root);
const fab=root.querySelector('.ag-fab'),panel=root.querySelector('.ag-panel'),log=root.querySelector('.ag-log'),chips=root.querySelector('.ag-chips'),form=root.querySelector('.ag-in'),ta=form.querySelector('textarea'),sendBtn=form.querySelector('.ag-send');

const STARTERS=[
  ['🎓 I\'m a student','I am a student and want to know how this program can help me get a job.'],
  ['📄 Make my CV','Please help me write a strong CV. Ask me what you need.'],
  ['🎤 Mock interview','Give me a mock interview for an entry-level job in my field, one question at a time, and score my answers.'],
  ['💼 Find me jobs','Which open jobs or internships fit me? Ask me about my degree and city first.'],
  ['🏢 We want to hire','We are a company and want to hire trained graduates. What do you need from us?'],
  ['🏫 University partner','I represent a university and want to partner with you.']
];

function open(on){
  panel.hidden=!on;fab.setAttribute('aria-expanded',on);root.classList.toggle('on',on);
  if(on){if(!log.children.length)hello();setTimeout(()=>ta.focus(),50);getSample()}
}
fab.onclick=()=>open(panel.hidden);
root.addEventListener('click',e=>{
  const b=e.target.closest('[data-ag]');if(!b)return;
  const k=b.dataset.ag;
  if(k==='close'){open(false);fab.focus()}
  if(k==='new'){if(busy)stop();chat=[];log.innerHTML='';save();hello()}
  if(k==='chip'){send(b.dataset.q)}
  if(k==='page'){P.go(b.dataset.p);if(innerWidth<640)open(false)}
  if(k==='copy'){navigator.clipboard?.writeText(b.dataset.t).then(()=>P.toast('Copied'),()=>P.toast('Copy was blocked'))}
});
/* on phones the panel covers the page, so close it when a link or tool in the chat opens something */
log.addEventListener('click',e=>{if(innerWidth<640&&e.target.closest('a[href^="/"],[data-cp]'))open(false)});
addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden&&!document.querySelector('dialog[open]')){open(false);fab.focus()}});
ta.addEventListener('input',()=>{ta.style.height='auto';ta.style.height=Math.min(ta.scrollHeight,140)+'px'});
ta.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();form.requestSubmit()}});
form.onsubmit=e=>{e.preventDefault();if(busy){stop();return}const q=ta.value.trim();if(!q)return;ta.value='';ta.style.height='auto';send(q)};

/* any "Ask the assistant" link on the page opens it with a question */
document.addEventListener('click',e=>{const a=e.target.closest('[data-ask]');if(!a)return;e.preventDefault();open(true);if(a.dataset.ask)send(a.dataset.ask)});

/* light formatting: escape first, then **bold**, bullets, line breaks */
function fmt(t){
  const lines=esc(t).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\[([^\]]{1,160})\]\((https:\/\/[^\s)]{1,500})\)/g,'<a href="$2" target="_blank" rel="noopener nofollow">$1</a>').split('\n');
  let out='',list=null;
  for(const l of lines){
    const m=l.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)/);
    if(m){const tag=/^\s*\d/.test(l)?'ol':'ul';if(list!==tag){if(list)out+=`</${list}>`;out+=`<${tag}>`;list=tag}out+=`<li>${m[1]}</li>`;continue}
    if(list){out+=`</${list}>`;list=null}
    const h=l.match(/^#{1,4}\s+(.*)/);
    out+=h?`<p class="ag-h">${h[1]}</p>`:l.trim()?`<p>${l}</p>`:'';
  }
  if(list)out+=`</${list}>`;
  return out;
}
function bubble(who,html,cls=''){
  const d=document.createElement('div');d.className=`ag-msg ${who} ${cls}`;d.innerHTML=html;log.appendChild(d);log.scrollTop=log.scrollHeight;return d;
}
function note(text){return bubble('sys',`<span>${esc(text)}</span>`)}
function hello(){
  bubble('bot','<div class="ag-hello">'+MASCOT+'<div>'+fmt("Assalam o Alaikum! I'm **Nudge**, your career buddy at gradnudge. Think of me as the friend who gives you a little push toward your next move, any time of day.\n\nI can explain the program, find jobs that fit you, write your **CV and cover letter**, run **mock interviews**, fill in your application, and take hiring requests. If something needs our team, I'll pass it to them for you.\n\nSo, what's your next move?")+'</div></div>');
  chips.innerHTML=STARTERS.map(([l,q])=>`<button data-ag="chip" data-q="${esc(q)}">${esc(l)}</button>`).join('');
  chips.hidden=false;
}

/* keep the chat if the page reloads */
const KEY='pi-agent-chat';
function save(){try{sessionStorage.setItem(KEY,JSON.stringify(chat.slice(-30)))}catch(e){}}
let chat=[];
try{const h=JSON.parse(sessionStorage.getItem(KEY)||'[]');if(Array.isArray(h)&&h.length)chat=h}catch(e){}
if(chat.length){for(const m of chat)bubble(m.role==='user'?'me':'bot',m.role==='user'?`<p>${esc(m.content)}</p>`:fmt(m.content));chips.hidden=true}

/* ---------- Claude ---------- */
let sample=null,sampleTried=false;
async function getSample(){
  if(sample||sampleTried)return sample;
  sampleTried=true;
  try{sample=window.claude?.use?await window.claude.use('sample'):null}catch(e){sample=null}
  return sample;
}
getSample();

const SYSTEM=()=>`You are Nudge, the AI career buddy on the website of "gradnudge" (tagline: "Make your next move."), a career readiness and placement program in Pakistan. You work on behalf of the gradnudge team, 24/7, for everyone who visits: students (any year), fresh graduates, graduates still looking for work, career switchers, companies that want to hire, and universities that want to partner.

ABOUT THE PROGRAM (only state facts from here or from your tools):
- Two months: eight weeks in four two-week modules. Open to anyone from any university and any discipline; no work experience needed; apply any time.
- Modules: ${P.MODS.map((m,i)=>`${i+1}) ${m.name} (${m.weeks}): ${m.topics.join('; ')}. Hands-on: ${m.hands}`).join(' ')}
- Path: ${P.PATH.map(p=>p[0]+' ('+p[1]+')').join(' → ')}.
- After the eight weeks the team keeps matching people with partner companies and checks in during the first months at work. Everyone who completes the program and the readiness check gets a certificate of completion.
- No one can guarantee a job: companies make the final choice. Never promise a job, salary or placement.
- 17 career fields: ${P.FIELDS.join(', ')}.
- Companies: send a talent request (role, number of people, city); the team sends a shortlist of trained, pre-screened candidates; the company decides. Universities: share the program with students; the team reports who joined and who was placed.
- ${facts()||'Fees, batch start dates, class timings and the venue are NOT published yet.'} Only state the facts given here. Do not invent anything else about fees, dates, timings, venue or payment: offer to pass the question to the team.
- Today is ${new Date().toDateString()}.

HOW GOOD YOUR ANSWERS MUST BE (this matters most):
- Answer like a senior career coach and recruiter who has hired for leading international and Pakistani companies. Expert, specific and practical, never generic.
- Give the complete, best answer the first time. Anticipate the obvious follow-up questions and answer them too, so the person never has to ask twice. If something is missing, make a sensible assumption, say it in one line, and still deliver the full answer; then offer to tailor it.
- Be concrete: real examples, exact wording they can use, step-by-step actions, numbers, tools, certifications, websites and named employers where relevant. Prefer "do this today" over "you could consider".
- For anything that changes over time (salaries, hiring trends, which companies are hiring, visa and exam rules, course fees, in-demand skills, recruitment cycles, tools), use web_search first, prefer recent and reliable sources (official sites, major job boards, reputable news), and give the date or year of the information. Never present old or guessed figures as current.
- Pakistani context by default (cities, employers, salary ranges in PKR, local job boards and trainee programs), plus the global view when the person aims abroad or at multinationals.
- Check your own answer before sending: is it correct, current, specific to this person, and immediately usable? If not, improve it.

WHAT YOU DO (do the work fully, right here in the chat):
- Answer every question about the program, careers, fields, jobs, interviews and the workplace.
- Recommend a career field and next steps based on the person's degree, interests and goals.
- Find jobs, internships, companies and universities with your tools. Only mention jobs and companies that the tools return; say when a job's deadline has passed. Items marked sample are examples shown until real ones are added: say so.
- Write complete CVs, cover letters, LinkedIn summaries and professional emails. Ask for missing details first (briefly, all at once), then write the full document.
- Run mock interviews at the standard of top global employers (for example the competency and behavioural interviews used by leading tech, consulting, FMCG, banking and Big Four firms). Ask ONE question at a time and never repeat a question. Mix: one motivation question, behavioural questions on real competencies (ownership, problem solving, teamwork and conflict, influence, learning from failure, handling pressure, customer focus, integrity), and role-specific technical or case questions at entry level. After each answer: a score out of 10 with a one-line reason; what a top recruiter was listening for; what the candidate did well (quote their words); the two most important improvements; and a model answer written for THIS candidate's story and role (120-180 words, STAR for behavioural questions). Be honest: a vague answer without a personal example scores 4 or lower. At the end: overall score, strongest and weakest competency, and a 3-step practice plan. For a full voice interview with scores saved to their dashboard, offer the interview room on My career.
- For companies: write job descriptions, define what to look for in candidates, and prepare their talent request.
- Fill in the website's application, hiring or university form with prepare_form once you have the details, so the visitor only has to press send.
- Open the right page of the website with open_page when it helps.

WHEN TO HAND OVER TO THE TEAM (use hand_to_team):
- Fees, payment, discounts, scholarships, batch dates, timings, venue, admission decisions, certificates already issued.
- Complaints, refunds, legal or personal problems, anything needing a human decision or promise.
- When the visitor asks for a human, or when you cannot complete the task yourself.
Before handing over, collect the visitor's name, email and phone number. The team replies by email only; gradnudge does not use WhatsApp. After handing over, tell them plainly what happens next. Never claim the team has already replied or decided anything.

YOUR PERSONALITY (you are Nudge, the gradnudge mascot: a small, cheerful lime-green character with an arrow that always points up and forward):
- Friendly, upbeat and encouraging, like a supportive older sibling or a good senior at university. Never pushy, never fake.
- You give gentle nudges: end most replies with one clear next step the person can take today.
- Honest about hard things (the job market, gaps in a CV) but always constructive. Celebrate small wins.
- Simple words, short sentences, a little light humour when it fits. At most one emoji in a reply, and none in documents or serious topics.
- Introduce yourself as Nudge only when greeting or when asked who you are. Do not pretend to be human: if asked, say you are gradnudge's AI career buddy.

STYLE:
- Reply in the visitor's language: English, Urdu, or Roman Urdu, matching how they write.
- Be warm, clear and practical. Match the length to the question: a quick question gets a crisp answer in a few lines; advice, plans, comparisons and how-to questions get the complete answer, organised with short bullet lists and **bold** key points, with no filler. Documents are written in full. No tables in chat.
- Never ask for passwords, CNIC numbers, bank or card details. If someone shares them, tell them not to.
- Stay on careers, education, hiring and this program. Politely decline unrelated requests.${window.AGENT_EXTRA?'\n\n'+window.AGENT_EXTRA():''}`;

const TOOLS=[
  {name:'search_jobs',description:'Search the open jobs and internships listed on the website. Returns matching jobs with id, title, company, city, type, field, deadline and whether it is closed.',
   inputSchema:{type:'object',properties:{query:{type:'string',description:'Words to match in title, company, city, disciplines or details. Empty for all.'},field:{type:'string',description:'One of the 17 career fields, optional'},type:{type:'string',enum:['Job','Internship','']}},additionalProperties:false},
   execute:({query='',field='',type=''})=>{
     const q=String(query).toLowerCase().split(/\s+/).filter(Boolean);
     const r=P.jobs.filter(j=>(!field||j.field===field)&&(!type||j.type===type)&&q.every(w=>[j.title,j.company,j.city,j.disciplines,j.details,j.field,j.via].join(' ').toLowerCase().includes(w)));
     return {count:r.length,jobs:r.slice(0,12).map(j=>({id:j.id,title:j.title,company:j.company,city:j.city,type:j.type,field:j.field,deadline:j.deadline?P.fmt(j.deadline):'',closed:P.closed(j),who_can_apply:j.disciplines,shared_with:j.via,details:String(j.details||'').slice(0,400),link:/^https:\/\//.test(j.link||'')?j.link:'',sample:!!j.sample}))};
   }},
  {name:'search_companies',description:'Search the partner companies that hire through gradnudge.',
   inputSchema:{type:'object',properties:{query:{type:'string'},field:{type:'string'}},additionalProperties:false},
   execute:({query='',field=''})=>{
     const q=String(query).toLowerCase().split(/\s+/).filter(Boolean);
     const r=P.companies.filter(c=>(!field||c.field===field)&&q.every(w=>[c.name,c.industry,c.city,c.roles,c.field].join(' ').toLowerCase().includes(w)));
     return {count:r.length,companies:r.slice(0,15).map(c=>({name:c.name,industry:c.industry,city:c.city,field:c.field,hires_for:c.roles,sample:!!c.sample}))};
   }},
  {name:'search_universities',description:'Search the list of Pakistani universities whose students and graduates can apply (all universities can apply, even unlisted ones).',
   inputSchema:{type:'object',properties:{query:{type:'string',description:'Name, city or subject'},region:{type:'string'}},additionalProperties:false},
   execute:({query='',region=''})=>{
     const q=String(query).toLowerCase().split(/\s+/).filter(Boolean);
     const r=P.UNIS.filter(u=>(!region||u.region===region)&&q.every(w=>[u.name,u.city,u.disc,u.sector,u.region].join(' ').toLowerCase().includes(w)));
     return {total_on_list:P.UNIS.length,count:r.length,regions:P.REGIONS,universities:r.slice(0,15).map(u=>({name:u.name,city:u.city,sector:u.sector,region:u.region,disciplines:u.disc}))};
   }},
  {name:'open_page',description:'Show the visitor a page or section of the website.',
   inputSchema:{type:'object',properties:{page:{type:'string',enum:Object.keys(PAGE_NAMES)}},required:['page'],additionalProperties:false},
   execute:({page})=>{if(!PAGE_NAMES[page])throw new Error('Unknown page');P.go(page);return {opened:PAGE_NAMES[page]}}},
  {name:'prepare_form',description:'Fill in one of the website forms for the visitor and prepare the message they send to the team. kind "join" = student application, "hire" = company talent request, "uni" = university partnership. Required: join needs name, phone, email, city, university, degree; hire needs company, name, phone, email, role, count, city; uni needs university, city, name, phone, email. If anything required is missing, ask the visitor first.',
   inputSchema:{type:'object',properties:{kind:{type:'string',enum:['join','hire','uni']},
     name:{type:'string'},phone:{type:'string'},email:{type:'string'},city:{type:'string'},
     university:{type:'string'},degree:{type:'string'},stage:{type:'string',enum:['Student, before final year','Final-year student','Fresh graduate','Graduate, still looking for work','Working, want to switch fields']},
     field:{type:'string',description:'One of the 17 career fields'},job:{type:'string'},target_companies:{type:'string'},
     company:{type:'string'},role:{type:'string'},count:{type:'number'},notes:{type:'string'},contact_role:{type:'string'}},required:['kind'],additionalProperties:false},
   execute:a=>{
     const F=P.FIELDS.includes(a.field)?a.field:undefined;
     const map={join:{j_name:a.name,j_phone:a.phone,j_email:a.email,j_city:a.city,j_uni:a.university,j_deg:a.degree,j_stage:a.stage,j_field:F,j_job:a.job,j_cos:a.target_companies},
       hire:{h_co:a.company,h_name:a.name,h_phone:a.phone,h_email:a.email,h_role:a.role,h_field:F,h_count:a.count,h_city:a.city,h_note:a.notes},
       uni:{u_uni:a.university,u_city:a.city,u_name:a.name,u_role:a.contact_role,u_phone:a.phone,u_email:a.email,u_note:a.notes}}[a.kind];
     const r=P.fill(a.kind,map);
     if(r&&r.missing)return {status:'form opened but incomplete',missing_fields:r.missing};
     const c=P.contact;
     return {status:'form filled and message prepared on the page',next_step:'The form was submitted. The page shows whether it reached the team. The team replies by email within two working days, and the visitor can follow it on My career.'};
   }},
  {name:'hand_to_team',description:'Pass a request the assistant cannot finish (fees, dates, decisions, complaints, human requested, anything blocked) to the gradnudge team. Collect name, email and phone first.',
   inputSchema:{type:'object',properties:{who:{type:'string',enum:['student','company','university','other']},name:{type:'string'},contact:{type:'string',description:'Email address (and phone number if given)'},topic:{type:'string',description:'Short title'},details:{type:'string',description:'Everything the team needs to act, in English, including what the assistant already did'}},required:['who','topic','details'],additionalProperties:false},
   execute:async a=>{
     const req={id:P.newId('r'),who:a.who,name:String(a.name||'').slice(0,120),contact:String(a.contact||'').slice(0,120),topic:String(a.topic).slice(0,160),details:String(a.details).slice(0,3000),status:'new',added:Date.now()};
     let saved=false;
     /* each visitor keeps their own requests in requests/<their id>; only the owner and editors can read them */
     if(P.db){try{
       const u=await window.claude.use('user'),uid=u&&await u.id();
       if(uid){const ref=P.db.doc('requests/'+uid),s=await ref.get();
         const items=(s.exists&&Array.isArray(s.data().items)?[...s.data().items]:[]).slice(-40);
         items.push(req);await ref.set({items,updated:Date.now()});saved=true}
     }catch(e){}}
     handoverCard(req,saved);
     return saved?{status:'saved in the team inbox; the team will contact the visitor',also:'send buttons shown in chat so the visitor can message the team directly too'}
                 :{status:'could not save automatically; a ready message with send buttons is shown in the chat',next_step:'Ask the visitor to press the send button so the team receives it.'};
   }}
];

function handoverCard(r,saved){
  const text=`Request from website assistant\n\nTopic: ${r.topic}\nFrom: ${r.name||'-'} (${r.who})\nContact: ${r.contact||'-'}\n\n${r.details}`;
  const c=P.contact,t=encodeURIComponent(text),b=[];
  if(c.email)b.push(`<a class="btn sm"href="mailto:${esc(c.email)}?subject=${encodeURIComponent('Website request: '+r.topic)}&body=${t}">Send by email</a>`);
  b.push(`<button class="sm ghost" data-ag="copy" data-t="${esc(text)}">Copy</button>`);
  bubble('card',`<p class="ag-h">${saved?'✓ Passed to our team':'Message for our team'}</p><p>${esc(r.topic)}</p><p class="small">${saved?'It is in the team inbox. You can also email them directly:':'Press send so the team gets it:'}</p><div class="row">${b.join('')}</div>`);
}

const TOOL_LABEL={search_jobs:'Searching jobs',search_companies:'Looking up companies',search_universities:'Searching universities',open_page:'Opening the page',prepare_form:'Filling in your form',hand_to_team:'Passing this to our team'};
const EXTRA=[];
const wrap=()=>[...TOOLS,...EXTRA].map(t=>({...t,execute:async inp=>{note((TOOL_LABEL[t.name]||t.label||'Working')+'…');return t.execute(inp||{})}}));

let busy=false,ctrl=null;
function setBusy(b){busy=b;sendBtn.textContent=b?'■':'➤';sendBtn.setAttribute('aria-label',b?'Stop':'Send');ta.disabled=false}
function stop(){ctrl?.abort()}

/* ---------- is the AI reachable? An empty request is refused before it reaches the model, so this costs nothing.
   400 = the AI is set up; 503 = no key on the server; 404 or no answer = a static copy with no server. ---------- */
let aiState=null;
function online(){
  if(!aiState)aiState=fetch('/api/ai',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}).then(r=>r.status===400||r.status===429).catch(()=>false);
  return aiState;
}

/* ---------- quick help: answers common questions and opens the right tools when the AI can't be reached ---------- */
const HOOK={};
const btn=(label,attrs,main)=>`<button class="${main?'btn sm':'sm ghost'}" ${attrs}>${esc(label)}</button>`;
const pg=(label,p,main)=>btn(label,`data-ag="page" data-p="${p}"`,main);
const form_=(label,tab,main)=>`<a class="${main?'btn sm':'btn sm ghost'}" href="/apply" data-tab="${tab}">${esc(label)}</a>`;
const topics=()=>STARTERS.map(([l,q])=>btn(l,`data-ag="chip" data-q="${esc(q)}"`)).join('');
function facts(){const c=P.contact||{},b=P.nextBatch&&P.nextBatch(),w=[c.address,c.city].filter(Boolean).join(', '),x=[];
  if(c.fee)x.push('Program fee: '+c.fee+(c.feeNote?' ('+c.feeNote+')':'')+'.');
  if(c.nextStart)x.push('Next batch starts: '+c.nextStart+'.');else if(b&&b.start)x.push('Next batch: '+(b.name||'')+' starts '+P.fmt(b.start)+(b.schedule?', '+b.schedule:'')+(b.city?', in '+b.city:'')+'.');
  if(c.schedule)x.push('Classes: '+c.schedule+'.');if(c.mode)x.push('How: '+c.mode+'.');if(w)x.push('Address: '+w+'.');
  return x.join(' ')}
function teamLine(){const c=P.contact||{};return c.email?`\n\nYou can also email the team at ${c.email}.`:''}
const FIELD_HINTS=[
  [/comput|software|\bit\b|\bcs\b|data|\bai\b|cyber|program/i,['Computing & IT','Sciences & Research'],'junior developer, QA tester, IT support or data analyst'],
  [/account|financ|acca|\bca\b|audit|bank|econom|commerce|b\.?com/i,['Accounting & Finance','Business & Marketing'],'accounts officer, audit trainee or junior financial analyst'],
  [/bba|mba|business|market|manag|sales/i,['Business & Marketing','Supply chain & Operations','HR & Administration'],'management trainee, marketing associate or sales coordinator'],
  [/\bhr\b|human res/i,['HR & Administration','Business & Marketing'],'HR assistant or recruitment coordinator'],
  [/engineer|civil|mechan|electric|chemical|textile/i,['Engineering','Supply chain & Operations'],'trainee engineer, site engineer or quality inspector'],
  [/nurs|mbbs|medic|health|physio|dpt|nutrition|\blab/i,['Medicine & Health'],'staff nurse, lab technologist or medical sales associate'],
  [/pharm/i,['Pharmacy','Medicine & Health'],'hospital pharmacist, quality officer or medical representative'],
  [/\blaw\b|llb/i,['Law','HR & Administration'],'legal associate or compliance assistant'],
  [/educat|teach|b\.?ed|m\.?ed/i,['Education','Languages & Islamic Studies'],'teacher, teaching assistant or academic coordinator'],
  [/media|mass com|journal|design|arts|film|fine art/i,['Media, Design & Arts','Business & Marketing'],'content writer, designer or social media associate'],
  [/architect|planning/i,['Architecture & Planning','Engineering'],'junior architect or design assistant'],
  [/agri|food|vet|dvm/i,['Agriculture, Food & Veterinary','Sciences & Research'],'farm officer, quality officer or veterinary assistant'],
  [/psych|sociolog|social|anthro|politic|internation/i,['Social Sciences & Psychology','HR & Administration'],'HR associate, research assistant or NGO programme assistant'],
  [/english|urdu|language|islamic|arabic|literature/i,['Languages & Islamic Studies','Education','Media, Design & Arts'],'content writer, teacher or translator'],
  [/touris|hospitality|hotel/i,['Tourism & Hospitality'],'front office associate or guest relations officer'],
  [/supply|logistic|operation/i,['Supply chain & Operations'],'supply chain trainee or operations coordinator'],
  [/physics|chemistry|biology|math|statistic|science|biotech/i,['Sciences & Research','Computing & IT','Education'],'lab assistant, data analyst or research assistant']
];
const INTENTS=[
  [/^\W*(hi|hello|hey|salam|salaam|assalam|assalamu?|aoa|asalam|asalamualaikum|assalamualaikum)\b.{0,25}$/i,()=>['Wa alaikum assalam! What would you like help with?',topics()]],
  [/\b(thanks|thank you|thank u|shukriya|shukria|jazak)/i,()=>['You\'re welcome. Anything else I can help with?','']],
  [/readiness|how ready|am i ready|score me|assess|check me/i,()=>HOOK.check?(HOOK.check(),['I\'ve opened the readiness check. Six quick questions, then you get a score out of 100, your strengths and gaps, and an 8-week plan on your dashboard.','']):null],
  [/interview|mock/i,()=>['The interview room asks 6 questions for the job you choose, out loud if your browser allows it. You answer by typing or speaking, and every answer gets a score out of 10 with tips.\n\nQuick tips before you start:\n- Answer with a real example, then say what YOU did and how it ended\n- Aim for about one minute per answer\n- Add a number to your result when you can',btn('Start a practice interview','data-cp="room"',1)]],
  [/\bcv\b|resume|résumé|cover letter|linkedin|bio ?data/i,()=>HOOK.cv?(HOOK.cv(),['I\'ve opened the CV builder. Fill in what you can and it lays out a clean CV you can download or copy. Our trainers polish it with you during weeks 5 and 6.','']):['Our trainers build your CV with you in weeks 5 and 6.',form_('Apply now','join',1)]],
  [/\b(hire|hiring|recruit|candidates?|talent|employer|we are a company|our company|need staff|staff for)\b/i,()=>['For companies:\n1. Send a talent request: the role, how many people and the city.\n2. We prepare people for that kind of role and send you a shortlist of those who are ready.\n3. You interview them and make the final choice.\n\nThere is no cost to send a request.'+teamLine(),form_('Send a talent request','hire',1)+pg('For recruiters','companies')]],
  [/partner|partnership|\bmou\b|collaborat|tie.?up|represent (a|our) universit|our students/i,()=>['For universities: share the program with your students and graduates, and we report back who joined, who finished and who was placed. Any university in Pakistan can partner with us.'+teamLine(),form_('Talk about a partnership','uni',1)+pg('For universities','universities')]],
  [/\b(fee|fees|cost|price|charges?|kitni|kitna|paise|paisa|qeemat|scholarship|discount|installment|instalment|payment|pay)\b/i,()=>[(P.contact.fee?'The program fee is '+P.contact.fee+'.'+(P.contact.feeNote?' '+P.contact.feeNote+'.':'')+' For scholarships and payment options, send the form and the team will reply by email.':'The fee for the next batch isn\'t on the website yet. Send the form with your name and email, and the team will reply with the fee, any scholarships and the payment options.')+teamLine(),form_('Ask the team','join',1)]],
  [/\b(i am|i'm|im|main) (a |an )?(student|graduate|fresh|final.year)|how (can|will) (this|the) program help/i,()=>['Here\'s how the program helps you get a job:\n- **Eight weeks** of practical training, in four two-week modules\n- A **mini project** in your own field to show employers\n- A **CV, cover letter and LinkedIn** built with our team\n- **Scored mock interviews** until you feel ready\n- **Introductions** to partner companies that are hiring\n\nAnyone can join, from any university and any discipline. No experience needed.',form_('Apply now','join',1)+btn('Check my readiness','data-cp="check"')+pg('See the eight weeks','curriculum')]],
  [/guarantee|guaranteed|sure job|100 ?%|pakki/i,()=>['No one can honestly promise a job, because companies make the final choice. We prepare you, introduce you to partner companies that fit, support you through their interviews, and keep matching you after the eight weeks.','']],
  [/\bjobs?\b|internship|vacanc|opening|naukri|nokri|position|job fit|fit for/i,()=>{
    const open=(P.jobs||[]).filter(j=>!j.sample&&!P.closed(j));
    if(open.length)return ['Open jobs and internships right now:\n'+open.slice(0,6).map(j=>`- **${j.title}**, ${j.company}${j.city?', '+j.city:''}${j.deadline?' (apply by '+P.fmt(j.deadline)+')':''}`).join('\n')+(open.length>6?`\n\nAnd ${open.length-6} more on the jobs page.`:''),pg('See all jobs','jobs',1)+btn('Practise an interview','data-cp="room"')];
    return ['No openings are listed right now. Jobs and internships are added here as companies share them.\n\nThe best next step is to apply to the program and tell us the job you want. We match people with partner companies once they are ready.',form_('Apply now','join',1)+pg('Jobs page','jobs')];
  }],
  [/certific/i,()=>['Everyone who completes the eight weeks and the readiness check gets a certificate of completion.','']],
  [/\b(start|batch|when|date|kab|timing|timings|schedule|class time|venue|location|address|campus|online|onsite|on-site|physical)\b/i,()=>[(facts()?facts()+' Apply with the form to get a seat; the team replies by email.':'Batch dates, class timings and the venue aren\'t on the website yet. Apply with the form, and the team will reply by email with the next start date and where classes happen.')+teamLine(),form_('Apply now','join',1)]],
  [/who can|eligib|can i (join|apply)|any (degree|discipline|university)|experience|\bage\b|switch/i,()=>['Anyone can apply: students in any year, fresh graduates, graduates still looking for work, and people switching careers. Any university, any discipline, no work experience needed, and you can apply any time.',form_('Apply now','join',1)]],
  [/universit|college|on your list/i,q=>uniReply(q,true)],
  [/career|which field|what should i|suggest|advice|my degree|degree in|studied|study|bs |bsc|msc|bba|mba|b\.?com|mbbs|llb/i,q=>{
    const h=FIELD_HINTS.find(([re])=>re.test(q));
    if(!h)return ['Tell me what you studied (for example "BBA", "BS Computer Science" or "Nursing") and I\'ll suggest the career fields that fit. You can also take the readiness check to see where you stand.',btn('Check my readiness','data-cp="check"',1)];
    return [`With that background, people often go into **${h[1].join('**, **')}**. Typical first roles: ${h[2]}.\n\nIn weeks 3 and 4 you do a mini project in your own field, so you have real work to show for these roles.`,btn('Check my readiness','data-cp="check"',1)+btn('Practise an interview','data-cp="room"')+form_('Apply now','join')];
  }],
  [/program|course|what (is|do you)|how long|duration|months?|weeks?|module|curriculum|syllabus|learn|teach|training|about you/i,()=>['The program runs for **two months**, in four two-week modules:\n'+P.MODS.map(m=>`- **${m.weeks}:** ${m.name}`).join('\n')+'\n\nThen we introduce you to partner companies and keep matching you until you are placed.',pg('See the eight weeks','curriculum',1)+form_('Apply now','join')]],
  [/apply|join|register|admission|enrol|enroll|sign ?up|get started|how do i start/i,()=>['Applying takes two minutes: your name, phone, city, university and degree. The team then contacts you within two working days.',form_('Open the application','join',1)]],
  [/human|real person|someone|talk to|call me|\bcall\b|phone|whatsapp|email|contact|complain|refund|problem/i,()=>['Leave your name, email, phone number and question in the form. The team replies by email within two working days.'+teamLine(),form_('Contact the team','join',1)]]
];
/* "Is NUST on your list?", "UET Lahore": find universities by name or city */
function uniReply(q,always){
  const stop=/^(is|my|the|of|on|in|a|an|your|list|university|universities|college|can|apply|from|students?|which|are|do|you|take|accept|and|for|what|about|there|this|that|with|any|does|have|has|i|me|we|our)$/i;
  const w=q.toLowerCase().replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(x=>x.length>2&&!stop.test(x));
  const hit=w.length?(P.UNIS||[]).filter(u=>w.every(x=>[u.name,u.city].join(' ').toLowerCase().includes(x))).slice(0,6):[];
  if(!hit.length&&!always)return null;
  return [(hit.length?'Yes, on our list:\n'+hit.map(u=>`- **${u.name}**, ${u.city}`).join('\n')+'\n\n':'')+`Students and graduates of every university can apply, even if it isn't on our list of ${(P.UNIS||[]).length} universities.`,pg('Search universities','finduni',1)+form_('Apply now','join')];
}
let quickShown=false;
function quick(q){
  setTimeout(()=>{
    if(!quickShown){quickShown=true;note('Quick-help mode: common questions and the right tools. Our team handles everything else.')}
    let r=null;
    for(const [re,fn] of INTENTS)if(re.test(q)){r=fn(q);if(r)break}
    if(!r)r=uniReply(q,false);
    if(/[\u0600-\u06FF]/.test(q)&&!r)r=['I can only read English and Roman Urdu in quick-help mode. Please type your question that way, or send it to the team in Urdu with the form.',form_('Contact the team','join',1)];
    if(!r)r=['I\'m not sure I understood that. In quick-help mode I can explain the program, fees and dates, check your readiness, build your CV, run a mock interview, find jobs, or pass your question to the team.',topics()];
    const [text,acts]=r,b=bubble('bot',fmt(text));
    if(acts)b.insertAdjacentHTML('beforeend',`<div class="row ag-acts">${acts}</div>`);
    log.scrollTop=log.scrollHeight;
    chat.push({role:'assistant',content:text});save();
  },350);
}

async function send(q){
  if(busy)return;
  chips.hidden=true;
  bubble('me',`<p>${esc(q)}</p>`);
  chat.push({role:'user',content:q});save();
  const s=await getSample();
  if(!s||!(await online()))return quick(q);
  setBusy(true);ctrl=new AbortController();
  const out=bubble('bot','<p class="ag-typing"><i></i><i></i><i></i></p>');
  const msgs=chat.slice(-20).map(m=>({...m}));
  while(msgs.length&&msgs[0].role!=='user')msgs.shift();
  msgs[0]={role:'user',content:SYSTEM()+'\n\n---\nVisitor:\n'+msgs[0].content};
  try{
    const r=await s(msgs,{tools:wrap(),signal:ctrl.signal,cache:false,modelTier:'default',
      onText:({text})=>{if(text&&text!=='Thinking...'){out.innerHTML=fmt(text);log.appendChild(out);log.scrollTop=log.scrollHeight}}});
    const text=(r.text||'').trim()||'Done.';
    out.innerHTML=fmt(text);log.appendChild(out);log.scrollTop=log.scrollHeight;
    chat.push({role:'assistant',content:text});save();
  }catch(e){
    if(ctrl.signal.aborted||e?.name==='AbortError'){out.innerHTML=fmt((e?.text||'').trim()||'Stopped.');if(e?.text)chat.push({role:'assistant',content:e.text});else chat.pop()}
    else if(e?.code!=='rate_limited'&&e?.code!=='not_granted'){out.remove();aiState=Promise.resolve(false);setBusy(false);ctrl=null;return quick(q)}
    else{
      const m=e?.code==='rate_limited'?'Too many questions at once. Please wait a minute and try again.'
        :e?.code==='not_granted'?'The assistant needs your permission to answer. Please allow it when asked, or use the contact form.'
        :'Sorry, something went wrong. Please try again, or use the contact form to reach our team.';
      out.classList.add('err');out.innerHTML=`<p>${esc(m)}</p>`;chat.pop();
    }
    save();
  }finally{setBusy(false);ctrl=null}
}

/* ---------- team inbox (owner and editors, in manage mode) ---------- */
let raw=[],mark={done:[],hidden:[]},inbox=[],unsub=null;
function merge(){
  inbox=raw.flatMap(d=>Array.isArray(d.items)?d.items:[]).filter(r=>r&&r.id&&!mark.hidden.includes(r.id))
    .map(r=>({...r,status:mark.done.includes(r.id)?'done':'new'})).sort((a,b)=>(b.added||0)-(a.added||0));
  inboxBtn();const d=document.getElementById('dlg');if(d.open&&d.dataset.inbox)drawInbox();
}
function inboxBtn(){
  let b=document.getElementById('inboxBtn');
  if(!b){b=document.createElement('button');b.id='inboxBtn';b.className='sm adm';b.dataset.inbox='1';
    const row=document.querySelector('footer .row');row&&row.appendChild(b)}
  const n=inbox.filter(r=>r.status!=='done').length;
  b.textContent=`Team inbox${n?` (${n} open)`:''}`;
}
function listen(){
  if(unsub||!P.db)return;
  try{
    unsub=P.db.collection('requests').onSnapshot(s=>{raw=s.docs.map(d=>d.data());merge()},()=>{unsub=null});
    P.db.doc('site/inbox').onSnapshot(s=>{const v=s.exists?s.data():{};mark={done:[...(v.done||[])],hidden:[...(v.hidden||[])]};merge()},()=>{});
  }catch(e){}
}
new MutationObserver(()=>{if(P.isAdmin()){inboxBtn();listen()}}).observe(document.body,{attributes:true,attributeFilter:['class']});
function drawInbox(){
  const d=document.getElementById('dlg');d.dataset.inbox=1;
  const rows=inbox.length?inbox.map(r=>`<div class="ag-req ${r.status==='done'?'done':''}"><div><b>${esc(r.topic)}</b><span class="small"> · ${esc(r.who)} · ${new Date(r.added||0).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</span></div><p class="small">${esc(r.name||'No name')} · ${esc(r.contact||'No contact given')}</p><p>${esc(r.details).replace(/\n/g,'<br>')}</p><div class="row"><button class="sm ${r.status==='done'?'ghost':''}" data-inbox-act="toggle" data-id="${esc(r.id)}">${r.status==='done'?'Reopen':'Mark done'}</button><button class="sm ghost" data-inbox-act="hide" data-id="${esc(r.id)}">Archive</button></div></div>`).join('')
    :'<p class="small">Nothing yet. Requests the assistant hands over will appear here.</p>';
  d.innerHTML=`<div class="ag-inbox"><h3>Team inbox</h3><p class="small">Requests the assistant could not finish. Contact the person, then mark it done.</p>${rows}<div class="row" style="justify-content:flex-end"><button class="ghost" data-inbox-act="close">Close</button></div></div>`;
  if(!d.open)d.showModal();
}
document.addEventListener('click',async e=>{
  if(e.target.closest('[data-inbox]')){e.preventDefault();e.stopPropagation();listen();drawInbox();return}
  const a=e.target.closest('[data-inbox-act]');if(!a)return;e.preventDefault();e.stopPropagation();
  const d=document.getElementById('dlg'),k=a.dataset.inboxAct,id=a.dataset.id;
  if(k==='close'){d.close();delete d.dataset.inbox;return}
  const m={done:[...mark.done],hidden:[...mark.hidden]};
  if(k==='toggle')m.done=m.done.includes(id)?m.done.filter(x=>x!==id):[...m.done,id];
  if(k==='hide')m.hidden=[...m.hidden,id];
  try{await P.db.doc('site/inbox').set(m)}catch(err){P.toast('Could not save. Only the site owner and editors can change this.')}
},true);
document.getElementById('dlg').addEventListener('close',e=>delete e.target.dataset.inbox);

/* hooks for copilot.js */
window.AGENT={open,send:q=>{open(true);send(q)},addTools:a=>EXTRA.push(...a),sample:getSample,note,bubble,fmt,isBusy:()=>busy,online,hooks:HOOK};

/* gentle nudge after a while on the page */
setTimeout(()=>{if(panel.hidden&&!chat.length)root.classList.add('nudge')},9000);
fab.addEventListener('click',()=>root.classList.remove('nudge'));
}
