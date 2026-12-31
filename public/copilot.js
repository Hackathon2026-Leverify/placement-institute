/* Career copilot: memory, readiness score, 8-week plan, job fit, CV studio, voice interview room. */
{
const P=window.PI,AG=window.AGENT;if(!P||!AG)throw new Error('copilot needs app.js and agent.js');
const $=s=>document.querySelector(s),esc=P.esc;
const DIMS=[['cv','CV & profile'],['interview','Interviews'],['communication','Communication'],['field','Field skills'],['workplace','Workplace habits'],['search','Job search']];
const KINDS={cv:'CV',cover_letter:'Cover letter',linkedin:'LinkedIn profile',job_description:'Job description',hiring_kit:'Hiring kit',email:'Email',other:'Document'};
const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
const clamp=n=>Math.max(0,Math.min(100,Math.round(+n||0)));

/* ---------- memory: private to each person ---------- */
const blank=()=>({about:{},scores:{},summary:'',strengths:[],gaps:[],plan:[],fits:{},docs:[],interviews:[],saved:[],updated:0});
let me=blank(),ref=null,saveT=0;
try{const l=JSON.parse(localStorage.getItem('pi-profile')||'null');if(l)me={...blank(),...l}}catch(e){}
function save(){
  me.updated=Date.now();
  try{localStorage.setItem('pi-profile',JSON.stringify(me))}catch(e){}
  clearTimeout(saveT);saveT=setTimeout(()=>{if(ref)ref.set(JSON.parse(JSON.stringify(me))).catch(()=>{})},600);
  draw();
}
(async()=>{
  try{
    const db=await window.claude?.use?.('db'),u=await window.claude?.use?.('user'),id=u&&await u.id();
    if(!db||!id)return;
    ref=db.doc('data/users/'+id+'/profile');
    const s=await ref.get();
    if(s.exists){const v=s.data();if((v.updated||0)>=(me.updated||0)){me={...blank(),...JSON.parse(JSON.stringify(v))};try{localStorage.setItem('pi-profile',JSON.stringify(me))}catch(e){}draw()}else save()}
    else if(me.updated)save();
  }catch(e){}
})();
const readiness=()=>{const v=DIMS.map(([k])=>me.scores[k]).filter(x=>x!=null);return v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length):null};

/* ---------- what the assistant knows and can do ---------- */
window.AGENT_EXTRA=()=>`COPILOT TOOLS (use them; they make this website different from any other):
- remember_profile: whenever the visitor tells you about themselves (name, degree, university, city, stage, field, skills, goals, experience), save it. Never ask again for what is already remembered.
- Readiness check: when asked (or when a student is new), ask at most 5 short questions, ONE per message (degree and stage; target field and role; skills and tools; any internships/projects; how confident they feel about CV, interviews and speaking). Then call set_readiness with honest scores 0-100 for cv, interview, communication, field, workplace, search, and set_plan with a personal 8-week plan (8-12 concrete tasks, week 1-8) built on the program's modules. Then explain the result in 3-4 lines and suggest the next step.
- Job fit: to check fit, call search_jobs, then save_job_fit for each relevant open job (fit 0-100, honest reasons, gaps, prep steps). Summarise the best 2-3.
- Documents: write CVs, cover letters, LinkedIn profiles, emails, job descriptions and hiring kits with make_document (not as long chat text). A hiring kit = job description, must-have skills, 6-8 screening questions, an interview scorecard and a 30-day onboarding plan. After make_document, reply in one or two lines.
- Interview practice: call start_interview with the role and 6 good questions (mix of common, field-specific and behavioural) to open the voice interview room. Then tell the visitor to answer there.
- open_page "me" shows their personal career dashboard.

WHAT YOU REMEMBER ABOUT THIS VISITOR (private to them):
${JSON.stringify({about:me.about,readiness:readiness(),scores:me.scores,gaps:me.gaps,plan_done:me.plan.filter(p=>p.done).length+'/'+me.plan.length,documents:me.docs.map(d=>d.title),interviews:me.interviews.map(i=>({role:i.role,avg:i.avg}))}).slice(0,2500)}`;

AG.addTools([
  {name:'remember_profile',label:'Remembering this',description:'Save facts the visitor shared about themselves so you never ask again.',
   inputSchema:{type:'object',properties:{name:{type:'string'},degree:{type:'string'},university:{type:'string'},city:{type:'string'},stage:{type:'string'},field:{type:'string'},target_role:{type:'string'},skills:{type:'string'},experience:{type:'string'},goals:{type:'string'},languages:{type:'string'}},additionalProperties:false},
   execute:a=>{for(const[k,v]of Object.entries(a))if(v)me.about[k]=String(v).slice(0,400);save();return {saved:Object.keys(a)}}},
  {name:'set_readiness',label:'Scoring your job readiness',description:'Save the visitor\'s job-readiness scores (0-100 each) after the readiness check.',
   inputSchema:{type:'object',properties:{scores:{type:'object',properties:Object.fromEntries(DIMS.map(([k])=>[k,{type:'number'}])),required:DIMS.map(d=>d[0])},summary:{type:'string'},strengths:{type:'array',items:{type:'string'}},gaps:{type:'array',items:{type:'string'}}},required:['scores','summary'],additionalProperties:false},
   execute:a=>{for(const[k]of DIMS)if(a.scores[k]!=null)me.scores[k]=clamp(a.scores[k]);me.summary=String(a.summary||'').slice(0,600);me.strengths=(a.strengths||[]).slice(0,5).map(String);me.gaps=(a.gaps||[]).slice(0,5).map(String);me.checked=Date.now();save();
     AG.bubble('card',`<p class="ag-h">Your readiness score: ${readiness()}/100</p><p class="small">${esc(me.summary)}</p><div class="row"><button class="btn sm" data-ag="page" data-p="me">Open my dashboard</button></div>`);
     return {readiness:readiness(),shown:'dashboard updated'}}},
  {name:'set_plan',label:'Building your 8-week plan',description:'Save a personal 8-week plan: concrete tasks, each with a week number 1-8. Replaces the old plan.',
   inputSchema:{type:'object',properties:{items:{type:'array',items:{type:'object',properties:{week:{type:'number'},task:{type:'string'}},required:['week','task']}}},required:['items'],additionalProperties:false},
   execute:a=>{me.plan=a.items.slice(0,16).map(i=>({id:uid('p'),week:Math.max(1,Math.min(8,Math.round(i.week)||1)),task:String(i.task).slice(0,200),done:false}));save();return {saved:me.plan.length}}},
  {name:'save_job_fit',label:'Checking your fit',description:'Save how well the visitor fits one job (by job id from search_jobs).',
   inputSchema:{type:'object',properties:{job_id:{type:'string'},fit:{type:'number'},why:{type:'string'},gaps:{type:'array',items:{type:'string'}},prep:{type:'array',items:{type:'string'}}},required:['job_id','fit','why'],additionalProperties:false},
   execute:a=>{const j=P.jobs.find(x=>x.id===a.job_id);if(!j)throw new Error('No job with that id');me.fits[a.job_id]={fit:clamp(a.fit),why:String(a.why).slice(0,300),gaps:(a.gaps||[]).slice(0,4).map(String),prep:(a.prep||[]).slice(0,4).map(String),title:j.title,company:j.company,at:Date.now()};save();badges();return {saved:true,job:j.title}}},
  {name:'make_document',label:'Writing your document',description:'Create a finished document (CV, cover letter, LinkedIn profile, email, job description, hiring kit) and open it in the document studio. Body text: plain text, lines starting with "- " become bullets.',
   inputSchema:{type:'object',properties:{kind:{type:'string',enum:Object.keys(KINDS)},title:{type:'string'},subtitle:{type:'string',description:'e.g. contact line under the name on a CV'},sections:{type:'array',items:{type:'object',properties:{heading:{type:'string'},body:{type:'string'}},required:['heading','body']}}},required:['kind','title','sections'],additionalProperties:false},
   execute:a=>{const d={id:uid('d'),kind:a.kind,title:String(a.title).slice(0,120),subtitle:String(a.subtitle||'').slice(0,200),sections:a.sections.slice(0,14).map(s=>({heading:String(s.heading).slice(0,80),body:String(s.body).slice(0,3000)})),updated:Date.now()};
     const old=me.docs.findIndex(x=>x.kind===d.kind&&x.title===d.title);if(old>=0)me.docs.splice(old,1);me.docs.unshift(d);me.docs=me.docs.slice(0,12);save();studio(d.id);
     AG.bubble('card',`<p class="ag-h">${esc(KINDS[d.kind])} ready</p><p>${esc(d.title)}</p><div class="row"><button class="btn sm" data-cp="doc" data-id="${esc(d.id)}">Open it</button></div>`);
     return {opened_in_studio:d.title}}},
  {name:'start_interview',label:'Setting up your interview room',description:'Open the voice interview room with questions for a role.',
   inputSchema:{type:'object',properties:{role:{type:'string'},questions:{type:'array',items:{type:'string'}}},required:['role','questions'],additionalProperties:false},
   execute:a=>{room({role:String(a.role).slice(0,100),questions:a.questions.slice(0,10).map(String)});return {opened:'interview room',questions:a.questions.length}}}
]);

/* ---------- dashboard page ---------- */
function ring(v){
  const r=54,c=2*Math.PI*r,p=v==null?0:v/100;
  return `<svg class="cp-ring" viewBox="0 0 140 140" role="img" aria-label="Readiness ${v??'not checked'} out of 100"><circle cx="70" cy="70" r="${r}" class="bg"/><circle cx="70" cy="70" r="${r}" class="fg" style="--c:${c};--o:${c*(1-p)}" stroke-dasharray="${c}" stroke-dashoffset="${c}"/><text x="70" y="68">${v??'–'}</text><text x="70" y="90" class="s">${v==null?'not checked':'/ 100'}</text></svg>`;
}
function radar(){
  const n=DIMS.length,cx=150,cy=130,R=95,pt=(i,f)=>{const a=-Math.PI/2+i*2*Math.PI/n;return [cx+Math.cos(a)*R*f,cy+Math.sin(a)*R*f]};
  let s=`<svg class="cp-radar" viewBox="0 0 300 270" role="img" aria-label="Skill scores">`;
  for(const f of [.25,.5,.75,1])s+=`<polygon class="grid" points="${DIMS.map((_,i)=>pt(i,f).join(',')).join(' ')}"/>`;
  DIMS.forEach(([k,l],i)=>{const [x,y]=pt(i,1),[lx,ly]=pt(i,1.2);s+=`<line class="grid" x1="${cx}" y1="${cy}" x2="${x}" y2="${y}"/><text x="${lx}" y="${ly}" text-anchor="${lx<cx-5?'end':lx>cx+5?'start':'middle'}">${esc(l)} ${me.scores[k]??''}</text>`});
  if(readiness()!=null)s+=`<polygon class="val" points="${DIMS.map(([k],i)=>pt(i,(me.scores[k]||0)/100).join(',')).join(' ')}"/>`;
  return s+'</svg>';
}
/* applications sent with the website forms, and their status set by the team */
let apps=null;
const vidOf=()=>{try{return localStorage.getItem('pi-visitor')||''}catch(e){return ''}};
async function loadApps(){
  try{const r=await fetch('/api/me/applications',{headers:{'X-Visitor-Id':vidOf()}});apps=r.ok?await r.json():null}catch(e){apps=null}
  draw();
}
addEventListener('pi:page',e=>{if(e.detail==='me')loadApps()});
loadApps();
function appsCard(){
  if(apps===null)return `<div class="cp-card"><div class="cp-h"><h3>My applications</h3></div><p class="small">Applications you send with the form on the Apply page show here, with their status.</p><a class="btn sm" href="/apply" data-tab="join">Apply now</a></div>`;
  if(!apps.length)return `<div class="cp-card"><div class="cp-h"><h3>My applications</h3></div><p class="small">You haven't applied yet. Apply in two minutes, and follow every step of your application here.</p><a class="btn sm" href="/apply" data-tab="join">Apply now</a></div>`;
  return `<div class="cp-card"><div class="cp-h"><h3>My applications</h3><a class="small" href="/apply" data-tab="join">New</a></div>${apps.map(x=>{
    const i=x.steps.findIndex(s=>s[0]===x.status),closed=x.status==='closed';
    return `<div class="cp-app"><div class="cp-h"><b>${esc(x.title)}${x.about?' · '+esc(x.about):''}</b><span class="cp-st ${closed?'off':''}">${esc(x.statusLabel)}</span></div>
      ${closed?'<p class="small">This application is closed. You are welcome to apply again at any time.</p>':`<ol class="cp-steps">${x.steps.map((s,k)=>`<li class="${k<i?'done':k===i?'cur':''}">${esc(s[1])}</li>`).join('')}</ol>`}
      ${x.batch?`<p class="small"><b>${esc(x.batch.name)}</b>${x.batch.start?' · starts '+esc(P.fmt(x.batch.start)):''}${x.batch.schedule?' · '+esc(x.batch.schedule):''}${x.batch.city?' · '+esc(x.batch.city):''}</p>`:''}
      <p class="small">Sent ${new Date(x.added).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})}${x.updated>x.added+6e4?' · updated '+new Date(x.updated).toLocaleDateString('en-GB',{day:'numeric',month:'short'}):''}. The team replies by email.</p></div>`}).join('')}</div>`;
}
function nextSteps(){
  const a=me.about,steps=[
    [!!(a.name&&a.degree&&(a.target_role||a.field)),'Fill in your profile','profile'],
    [readiness()!=null,'Take the readiness check','check'],
    [me.docs.some(d=>d.kind==='cv'),'Make your CV','cv'],
    [me.interviews.length>0,'Practise one interview','room'],
    [!!(apps&&apps.some(x=>x.kind==='join')),'Apply to the program','apply'],
    [!!document.querySelector('.xk-pool .xk-badge'),'Join the talent pool','pool']];
  const n=steps.filter(s=>s[0]).length;
  return `<div class="cp-card"><div class="cp-h"><h3>Next steps</h3><span class="small">${n} of ${steps.length} done</span></div><div class="cp-bar"><i style="width:${n/steps.length*100}%"></i></div>
    <ul class="cp-next">${steps.map(([ok,t,k])=>`<li class="${ok?'done':''}">${ok?'<span aria-hidden="true">✓</span>':'<span aria-hidden="true">○</span>'}<span>${esc(t)}</span>${ok?'':k==='apply'?'<a class="linkish" href="/apply" data-tab="join">Start</a>':`<button class="linkish" data-cp="${k==='pool'?'gopool':k}">Start</button>`}</li>`).join('')}</ul></div>`;
}
const PROF=[['name','Full name'],['degree','Degree','e.g. BS Accounting & Finance'],['university','University'],['city','City'],['stage','Where you are now'],['field','Career field'],['target_role','Job you want','e.g. Junior accountant'],['skills','Skills and tools','e.g. Excel, QuickBooks, English and Urdu'],['languages','Languages','e.g. English, Urdu'],['experience','Internships or experience'],['goals','Goals']];
function profileCard(){
  const a=me.about,has=PROF.filter(([k])=>a[k]);
  return `<div class="cp-card"><div class="cp-h"><h3>My profile</h3><button class="sm ghost" data-cp="profile">${has.length?'Edit':'Fill in'}</button></div>
    ${has.length?`<dl class="cp-prof-dl">${has.slice(0,8).map(([k,l])=>`<dt>${esc(l)}</dt><dd>${esc(a[k])}</dd>`).join('')}</dl>`:'<p class="small">Tell us about yourself once. Your CV, job matches, interview practice and the assistant all use it.</p>'}</div>`;
}
function profileForm(){
  const a=me.about,stages=['','Student, before final year','Final-year student','Fresh graduate','Graduate, still looking for work','Working, want to switch fields'];
  const f=([k,l,ph])=>k==='stage'?`<label>${l}<select name="stage">${stages.map(s=>`<option ${s===(a.stage||'')?'selected':''}>${esc(s)}</option>`).join('')}</select></label>`
    :k==='field'?`<label>${l}<select name="field"><option value="">Choose…</option>${P.FIELDS.map(x=>`<option ${x===a.field?'selected':''}>${esc(x)}</option>`).join('')}</select></label>`
    :k==='university'?`<label>${l}<input name="university" list="unilist" value="${esc(a.university||'')}"></label>`
    :['experience','goals'].includes(k)?`<label class="xk-full">${l}<textarea name="${k}" rows="2">${esc(a[k]||'')}</textarea></label>`
    :`<label${k==='skills'?' class="xk-full"':''}>${l}<input name="${k}" value="${esc(a[k]||'')}" placeholder="${esc(ph||'')}"></label>`;
  overlay('roomv',`<div class="cp-room"><header><div><p class="eyebrow">My profile</p><h2>About you</h2></div><div class="row"><button class="sm ghost" data-cp="close" aria-label="Close">✕</button></div></header>
   <div class="cp-stage one"><form class="cp-prof"><p class="small">Private to you. Fill in what you like; you can change it any time.</p><div class="g2">${PROF.map(f).join('')}</div><div class="row"><button class="btn">Save my profile</button></div></form></div></div>`);
  setTimeout(()=>ov.querySelector('.cp-prof input')?.focus(),60);
}
/* simple matching when the AI is not checking fit: same field, or words of the job you want in the title */
function suggested(){
  const a=me.about,words=String(a.target_role||'').toLowerCase().match(/[a-z]{3,}/g)||[];
  if(!a.field&&!words.length)return [];
  return P.jobs.filter(j=>!P.closed(j)&&!me.fits[j.id]).map(j=>[j,(a.field&&j.field===a.field?2:0)+words.filter(w=>String(j.title).toLowerCase().includes(w)).length]).filter(x=>x[1]>0).sort((x,y)=>y[1]-x[1]).slice(0,4).map(x=>x[0]);
}
function savedCard(){
  const list=(me.saved||[]).map(id=>P.jobs.find(j=>j.id===id)).filter(Boolean);
  return `<div class="cp-card"><div class="cp-h"><h3>Saved jobs</h3><a class="small" href="/jobs">Browse jobs</a></div>
    ${list.length?list.map(j=>`<div class="cp-fit"><div><b>${esc(j.title)}</b><span class="small"> · ${esc(j.company||'')}</span><p class="small">${P.closed(j)?'Closed':j.deadline?'Apply by '+esc(P.fmt(j.deadline)):'Open'}${j.city?' · '+esc(j.city):''}</p></div><button class="linkish" data-cp="unsave" data-id="${esc(j.id)}">Remove</button></div>`).join('')
      :'<p class="small">Press "Save" on any job on the Jobs page to keep it here with its deadline.</p>'}</div>`;
}
function draw(){
  const box=$('#meApp');if(!box)return;
  const v=readiness(),a=me.about,done=me.plan.filter(p=>p.done).length;
  const fits=Object.entries(me.fits).filter(([id])=>P.jobs.some(j=>j.id===id)).sort((x,y)=>y[1].fit-x[1].fit),sug=suggested();
  const hi=a.name?`Welcome back, ${esc(String(a.name).split(' ')[0])}`:'Your career, in one place';
  box.innerHTML=`
  <div class="cp-top">
    <div class="cp-card cp-score">${ring(v)}<div><p class="eyebrow">Job readiness</p><h2>${hi}</h2><p class="small">${v==null?'Take the 3-minute readiness check. The assistant asks a few questions, scores you on six skills and builds your own 8-week plan.':esc(me.summary)}</p>
      <div class="row"><button class="btn sm" data-cp="check">${v==null?'Start readiness check':'Check again'}</button><button class="btn sm ghost" data-cp="room">Practise an interview</button></div></div></div>
    <div class="cp-card">${radar()}</div>
  </div>
  <div class="cp-two">${appsCard()}${nextSteps()}</div>
  ${me.strengths.length||me.gaps.length?`<div class="cp-two"><div class="cp-card"><h3>Strengths</h3><ul>${me.strengths.map(x=>`<li>${esc(x)}</li>`).join('')||'<li class="small">Not checked yet</li>'}</ul></div><div class="cp-card"><h3>To work on</h3><ul>${me.gaps.map(x=>`<li>${esc(x)}</li>`).join('')||'<li class="small">Not checked yet</li>'}</ul></div></div>`:''}
  <div class="cp-card"><div class="cp-h"><h3>My 8-week plan</h3><span class="small">${me.plan.length?`${done} of ${me.plan.length} done`:''}</span></div>
    ${me.plan.length?`<div class="cp-bar"><i style="width:${me.plan.length?done/me.plan.length*100:0}%"></i></div><ol class="cp-plan">${me.plan.slice().sort((x,y)=>x.week-y.week).map(p=>`<li class="${p.done?'done':''}"><label><input type="checkbox" data-cp="tick" data-id="${esc(p.id)}" ${p.done?'checked':''}><span class="wk">Week ${p.week}</span><span>${esc(p.task)}</span></label></li>`).join('')}</ol>`
      :'<p class="small">Your plan appears here after the readiness check.</p>'}</div>
  <div class="cp-two">
    <div class="cp-card"><div class="cp-h"><h3>Jobs that fit me</h3><button class="sm ghost" data-cp="fitall">Check all jobs</button></div>
      ${fits.length?fits.slice(0,5).map(([id,f])=>`<div class="cp-fit"><b class="pct" style="--f:${f.fit}">${f.fit}%</b><div><b>${esc(f.title)}</b><span class="small"> · ${esc(f.company)}</span><p class="small">${esc(f.why)}</p></div></div>`).join(''):''}
      ${sug.length?`${fits.length?'<p class="small" style="margin-top:10px"><b>Also worth a look</b></p>':'<p class="small">Matched to your career field and the job you want:</p>'}${sug.map(j=>`<div class="cp-fit"><div><b>${esc(j.title)}</b><span class="small"> · ${esc(j.company||'')}</span><p class="small">${esc([j.city,j.deadline?'apply by '+P.fmt(j.deadline):''].filter(Boolean).join(' · '))}</p></div><button class="linkish" data-cp="savejob" data-id="${esc(j.id)}">${(me.saved||[]).includes(j.id)?'Saved':'Save'}</button></div>`).join('')}`
        :fits.length?'':`<p class="small">${a.field||a.target_role?'No open jobs match your field yet. New jobs are added as companies share them.':'Add your career field and the job you want to your profile, and matching jobs show here.'}</p>`}</div>
    ${savedCard()}
  </div>
  <div class="cp-two">
    <div class="cp-card"><div class="cp-h"><h3>My documents</h3><button class="sm ghost" data-cp="cv">Write my CV</button></div>
      ${me.docs.length?me.docs.map(d=>`<button class="cp-doc" data-cp="doc" data-id="${esc(d.id)}"><span>${esc(KINDS[d.kind]||'Document')}</span><b>${esc(d.title)}</b></button>`).join(''):'<p class="small">Your CV and other documents are kept here.</p>'}</div>
    ${profileCard()}
  </div>
  <div class="cp-card"><div class="cp-h"><h3>Interview practice</h3><button class="sm ghost" data-cp="room">New interview</button></div>
    ${me.interviews.length?`<div class="cp-ivs">${me.interviews.slice(0,6).map(i=>`<div><b>${i.avg}/10</b><span>${esc(i.role)}</span><span class="small">${new Date(i.date).toLocaleDateString('en-GB',{day:'numeric',month:'short'})}</span></div>`).join('')}</div>`:'<p class="small">Practise out loud in the interview room. Every answer gets a score and a better version.</p>'}</div>
  <p class="small cp-priv">Your dashboard is private to you. <button class="linkish" data-cp="export">Download my data</button> · <button class="linkish" data-cp="reset">Clear my data</button></p>`;
  requestAnimationFrame(()=>box.querySelectorAll('.cp-ring .fg').forEach(c=>c.style.strokeDashoffset=c.style.getPropertyValue('--o')));
}

/* ---------- job cards: fit badge + check button ---------- */
function badges(){
  document.querySelectorAll('.job [data-act="prep"]').forEach(b=>{
    if(b.closest('.is-sample'))return;
    const side=b.parentElement,id=b.dataset.id,f=me.fits[id];
    let k=side.querySelector('.cp-fitbtn');
    if(!k){k=document.createElement('button');k.className='sm ghost cp-fitbtn';k.dataset.cp='fit';k.dataset.id=id;side.insertBefore(k,b.nextSibling)}
    const t=f?`${f.fit}% fit · why?`:'Check my fit';if(k.textContent!==t)k.textContent=t;if(k.classList.contains('has')!==!!f)k.classList.toggle('has',!!f);
    let sv=side.querySelector('.cp-save');
    if(!sv){sv=document.createElement('button');sv.className='sm ghost cp-save';sv.dataset.cp='savejob';sv.dataset.id=id;side.appendChild(sv)}
    const on=(me.saved||[]).includes(id),st=on?'Saved ✓':'Save';if(sv.textContent!==st){sv.textContent=st;sv.setAttribute('aria-pressed',on)}
  });
}
new MutationObserver(badges).observe($('main'),{childList:true,subtree:true});

/* ---------- document studio ---------- */
function body(t){
  let out='',list=false;
  for(const l of String(t).split('\n')){const m=l.match(/^\s*[-•*]\s+(.*)/);
    if(m){if(!list){out+='<ul>';list=true}out+=`<li>${esc(m[1])}</li>`;continue}
    if(list){out+='</ul>';list=false}if(l.trim())out+=`<p>${esc(l)}</p>`}
  return out+(list?'</ul>':'');
}
const paper=d=>`<article class="cp-paper"><h1>${esc(d.title)}</h1>${d.subtitle?`<p class="sub">${esc(d.subtitle)}</p>`:''}${d.sections.map(s=>`<section><h2>${esc(s.heading)}</h2>${body(s.body)}</section>`).join('')}</article>`;
const plain=d=>[d.title,d.subtitle,'',...d.sections.flatMap(s=>[s.heading.toUpperCase(),s.body,''])].filter(x=>x!=null).join('\n');
let ov=null;
function overlay(cls,html){
  if(!ov){ov=document.createElement('div');ov.className='cp-ov';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');document.body.appendChild(ov)}
  ov.className='cp-ov '+cls;ov.innerHTML=html;ov.hidden=false;document.body.classList.add('cp-lock');
  setTimeout(()=>ov.querySelector('[data-focus]')?.focus(),60);
}
function closeOv(){if(!ov)return;ov.hidden=true;document.body.classList.remove('cp-lock');stopTalk()}
function studio(id){
  const d=me.docs.find(x=>x.id===id);if(!d)return;
  overlay('studio',`<div class="cp-st"><header><div><p class="eyebrow">Document studio</p><h2>${esc(KINDS[d.kind]||'Document')}</h2></div>
    <div class="row"><button class="sm" data-cp="dl" data-id="${esc(d.id)}">Download</button><button class="sm ghost" data-cp="copydoc" data-id="${esc(d.id)}">Copy text</button><button class="sm ghost" data-cp="improve" data-id="${esc(d.id)}">Edit or improve</button><button class="sm ghost" data-cp="close" data-focus aria-label="Close">✕</button></div></header>
    <div class="cp-desk">${paper(d)}</div></div>`);
}
const docCss='body{font:15px/1.55 Georgia,serif;color:#1d1e21;max-width:760px;margin:40px auto;padding:0 24px}h1{font:800 30px/1.1 Helvetica,Arial,sans-serif;margin:0 0 6px}.sub{color:#555;margin:0 0 18px}h2{font:700 13px Helvetica,Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#d9530a;border-bottom:2px solid #ff6b1a;padding-bottom:4px;margin:22px 0 8px}ul{padding-left:20px;margin:6px 0}p{margin:4px 0}';

/* ---------- voice interview room ---------- */
let R=null,tts=null,dict=null,voiceOn=true;
const mic={ta:null,base:'',fin:''};
(async()=>{try{tts=await window.claude?.use?.('tts')}catch(e){}try{dict=await window.claude?.use?.('dictation')}catch(e){}
  if(dict){
    dict.onPartial(({text})=>{if(mic.ta)mic.ta.value=mic.base+mic.fin+text});
    dict.onFinal(({text})=>{if(mic.ta){mic.fin+=text+' ';mic.ta.value=mic.base+mic.fin}});
    dict.onState(({state})=>{if(R)R.listening=state==='listening';const m=ov?.querySelector('.cp-mic');if(m){m.classList.toggle('on',state==='listening');m.textContent=state==='listening'?'■ Stop':'🎙 Speak'}});
  }
})();
function stopTalk(){try{tts?.stop()}catch(e){}try{dict&&R?.listening&&dict.stop()}catch(e){}}
async function say(t){
  const orb=ov?.querySelector('.cp-orb');
  if(!tts||!voiceOn){return}
  try{orb?.classList.add('talk');await tts.speak(String(t).slice(0,1900))}catch(e){}finally{orb?.classList.remove('talk')}
}
/* Interview bank (interview-bank.js): questions in the style top global employers use, each with what
   recruiters listen for, the signals that earn marks, and an example of a top answer. Used to score without AI,
   and to steer the AI interviewer when it is available. */
const IV=()=>window.GN_IV;
const SEEN_K='gn-iv-seen';
const seenQs=()=>{try{return JSON.parse(localStorage.getItem(SEEN_K)||'[]')}catch(e){return []}};
const fill=(s,role)=>String(s||'').replace(/\{role\}/g,role||'this');
function ivField(role){
  const B=IV(),hay=role+' '+(me.about.field||'')+' '+(me.about.degree||'');
  const k=Object.keys(B.fields).find(f=>B.fields[f].re.test(role))||Object.keys(B.fields).find(f=>B.fields[f].re.test(hay));
  return k?B.fields[k]:null;
}
const IV_TYPES={mixed:'Full interview (mixed)',behavioural:'Behavioural / competency',technical:'Technical / role skills',screening:'HR screening'};
const IV_MIX={mixed:{mot:.15,tech:.35,beh:.35,press:.15},behavioural:{mot:.1,tech:0,beh:.7,press:.2},technical:{mot:0,tech:.85,beh:.15,press:0},screening:{mot:.35,tech:0,beh:.3,press:.35}};
function bankItems(role,o={}){
  const B=IV();if(!B)return [];
  const n=Math.max(4,Math.min(20,+o.n||6)),mix=IV_MIX[o.type]||IV_MIX.mixed;
  const seen=seenQs(),shuffle=a=>[...a].sort(()=>Math.random()-.5),used=new Set();
  const pick=(list,k)=>{const avail=(list||[]).filter(x=>!used.has(x.q));const fresh=shuffle(avail.filter(x=>!seen.includes(x.q))),old=shuffle(avail.filter(x=>seen.includes(x.q)));const out=[...fresh,...old].slice(0,Math.max(0,k));out.forEach(x=>used.add(x.q));return out};
  const field=ivField(role),techPool=[...(field?field.list:[]),...B.general];
  const body=n-2,cnt={mot:Math.round(body*mix.mot),tech:Math.round(body*mix.tech),press:Math.round(body*mix.press)};
  cnt.beh=Math.max(0,body-cnt.mot-cnt.tech-cnt.press);
  const tech=[...pick(field?field.list:[],cnt.tech)];if(tech.length<cnt.tech)tech.push(...pick(B.general,cnt.tech-tech.length));
  const parts=[[B.intro],pick(B.motivation,cnt.mot),tech,pick(B.behaviour,cnt.beh),pick(B.pressure||[],cnt.press)];
  let items=parts.flat();
  for(const pool of [B.behaviour,techPool,B.pressure||[],B.motivation])if(items.length<n-1)items.push(...pick(pool,n-1-items.length));
  items=[...items.slice(0,n-1),...(B.closing&&B.closing.length?[B.closing[0]]:[])];
  return items.map(x=>({...x,q:fill(x.q,role),model:fill(x.model,role),s:x.s.map(r=>[r[0],r[1],fill(r[2],role)])}));
}
function markSeen(items){try{const s=[...items.map(x=>x.q),...seenQs()].filter((v,i,a)=>a.indexOf(v)===i).slice(0,60);localStorage.setItem(SEEN_K,JSON.stringify(s))}catch(e){}}
const bankQuestions=role=>bankItems(role).map(x=>x.q);
/* An item for a question the bank does not have (for example one the AI wrote). */
function genericItem(q){
  const story=/time (you|when)|describe a|tell me about a|give (me )?an example|walk me through/i.test(q);
  return story?{type:'story',comp:'Behavioural evidence',q,why:'Recruiters at top companies judge behavioural answers on one specific, real example and what YOU did.',
    expect:['One specific situation, briefly set up','Two or three actions you took personally, with your reasoning','A measurable result and what you learned'],
    s:[[/\b(when|during|in my|at my|last (year|semester|month)|internship|project)\b/i,'You anchored the answer in a real situation.','Anchor it in one specific situation: where, when, what was at stake.'],
       [/\b(i (decided|took|led|built|asked|called|analy[sz]ed|organi[sz]ed|set up|changed|suggested|created|checked))\b/i,'You described what you did personally.','Say what YOU did, step by step, with "I", not only "we".'],
       [/\b(result|as a result|in the end|increased|reduced|saved|improved|learned|learnt|since then)\b|\d/i,'You closed with a result and a lesson.','Close with the result (a number if you can) and what you learned.']],model:''}
   :{type:'technical',comp:'Role knowledge',q,why:'Recruiters check that you can structure an answer and back it with real knowledge or experience.',
    expect:['A direct answer in your first sentence','A clear structure: steps, factors or examples','Evidence from your studies, projects or work'],
    s:[[/\b(first|then|next|finally|step|because|so that)\b/i,'You structured your answer.','Structure it: "First..., then..., finally...".'],
       [/\b(for example|for instance|in my|during|project|internship|course)\b/i,'You backed your answer with an example.','Back it with an example from your studies, a project or work.'],
       [/\b(result|which means|this (helps|matters|reduces|improves)|so the|impact|risk)\b/i,'You explained why it matters.','Explain why it matters: the impact on the customer, team or business.']],model:''};
}
const BUZZ=/\b(hard.?working|passionate|team player|quick learner|go.?getter|perfectionist|think outside the box|result.?oriented|self.?motivated|dynamic|dedicated)\b/gi;
const FILLER=/\b(um+|uh+|like,|you know|basically|actually|kind of|sort of)\b/gi;
function verdict(sc){return sc>=8?'Strong: this would impress a top recruiter.':sc>=6?'Promising: close to the bar, needs sharper evidence.':sc>=4?'Below the bar at top companies: key points recruiters listen for are missing.':'Not yet: rebuild it with the example answer as your guide.'}
/* Score an answer against what recruiters at leading employers listen for, specific to the question. */
function checkAnswer(item,ans){
  const text=ans.trim(),words=text.split(/\s+/).filter(Boolean).length;
  const better=item.model||'',listen=item.expect||[];
  if(words<8)return {score:1,good:'You made a start.',improve:'That answer is far too short for a real interview. Aim for 90 seconds out loud: about 150 to 250 words.',better,listen,verdict:verdict(1)};
  const sig=(item.s||[]).map(([re,ok,miss])=>({hit:re.test(text),ok,miss}));
  const hits=sig.filter(x=>x.hit),misses=sig.filter(x=>!x.hit);
  const own=/\bI\b/.test(text)&&(text.match(/\bI\b/g)||[]).length>=(text.match(/\bwe\b/gi)||[]).length/2;
  const numbers=/\d|percent|\b(half|double|twice|three times)\b/i.test(text);
  const buzz=(text.match(BUZZ)||[]).length,filler=(text.match(FILLER)||[]).length;
  const bad=item.bad&&item.bad[0].test(text)?item.bad[1]:'';
  const goodLen=words>=70&&words<=300,tooLong=words>300;
  let score=hits.length*2+(goodLen?1:0)+(own?1:0)+(numbers?1:0)+(buzz||filler>2?0:1);
  if(bad)score-=2;
  if(R?.opts?.level==='experienced'&&!numbers&&item.type!=='pitch')score-=1;
  if(buzz&&!numbers)score-=1;
  if(words<40)score=Math.min(score,3);else if(words<70)score=Math.min(score,6);
  score=Math.max(1,Math.min(10,score));
  const good=[...hits.map(x=>x.ok),numbers?'You used numbers, which makes your claims believable.':'',own?'You owned your actions with "I".':''].filter(Boolean).slice(0,3);
  const fix=[bad,...misses.map(x=>x.miss),
    words<70?'Go deeper: a strong answer takes about 90 seconds (150 to 250 words).':'',
    tooLong?'Tighten it: top recruiters lose attention after about two minutes. Cut background and keep your actions and result.':'',
    !numbers&&item.type!=='pitch'?'Add a number: a percentage, an amount, a count or a time saved.':'',
    !own?'Say "I" for your own actions: recruiters need to know what YOU did, not only the team.':'',
    buzz?'Replace adjectives like "hard-working" or "passionate" with evidence: recruiters ignore claims they cannot check.':'',
    filler>2?'Cut filler words ("basically", "you know"): practise until the answer flows.':''].filter(Boolean).slice(0,3);
  return {score,good:good.join(' ')||'You answered the question directly.',improve:fix.join(' ')||'Excellent. Now practise saying it out loud in under two minutes without notes.',better,listen,verdict:verdict(score)};
}
async function askAI(prompt){
  if(R.offline)throw 0;
  const s=await AG.sample();if(!s)throw 0;
  try{return await Promise.race([s.json(prompt,{modelTier:'default'}),new Promise((_,j)=>setTimeout(()=>j(0),25000))])}
  catch(e){R.offline=true;throw e}
}
function room(init){
  R={role:init?.role||'',questions:init?.questions||[],items:[],i:0,answers:[],busy:false,listening:false,offline:false};
  if(!R.questions.length)return roomStart();
  R.items=R.questions.map(q=>genericItem(String(q)));
  roomQ();
}
function shell(inner){
  return `<div class="cp-room"><header><div><p class="eyebrow">Interview room</p><h2>${esc(R.role||'Mock interview')}</h2></div>
   <div class="row">${tts?`<button class="sm ghost" data-cp="voice" aria-pressed="${voiceOn}">${voiceOn?'🔊 Voice on':'🔇 Voice off'}</button>`:''}<button class="sm ghost" data-cp="end">End</button><button class="sm ghost" data-cp="close" aria-label="Close">✕</button></div></header>
   <div class="cp-stage"><div class="cp-orb" aria-hidden="true"><i></i><i></i><i></i><b>AI</b></div>${inner}</div></div>`;
}
function roomStart(){
  const o=me.ivOpts||{type:'mixed',n:10,level:'graduate'},opt=(v,l,cur)=>`<option value="${v}"${String(cur)===String(v)?' selected':''}>${l}</option>`;
  overlay('roomv',shell(`<div class="cp-q"><p class="eyebrow">Set up your interview</p><h3>Which job are you practising for?</h3>
   <form class="cp-setup"><input name="role" required placeholder="e.g. Junior accountant, Site engineer, Staff nurse" value="${esc(R.role||me.about.target_role||'')}" data-focus>
   <div class="cp-opts">
    <label>Interview type<select name="type">${Object.entries(IV_TYPES).map(([v,l])=>opt(v,l,o.type)).join('')}</select></label>
    <label>Length<select name="n">${[[6,'Quick: 6 questions (~15 min)'],[10,'Standard: 10 questions (~25 min)'],[15,'Full: 15 questions (~40 min)']].map(([v,l])=>opt(v,l,o.n)).join('')}</select></label>
    <label>Level<select name="level">${[['graduate','Graduate / entry level'],['experienced','1 to 3 years experience']].map(([v,l])=>opt(v,l,o.level)).join('')}</select></label>
   </div><button class="btn">Start interview</button></form>
   <p class="small">Questions in the style leading global employers use: your pitch, motivation, role-specific technical questions, behavioural competencies, pressure questions and a closing question. Answer by typing${dict?' or speaking':''}, ideally in about two minutes. Each answer is scored out of 10 against what top recruiters listen for, with a model answer, and you get a full report at the end.</p></div>`));
}
async function roomGen(role,o){
  o=o||me.ivOpts||{type:'mixed',n:10,level:'graduate'};R.role=role;R.opts=o;
  overlay('roomv',shell(`<div class="cp-q"><p class="eyebrow">Preparing</p><h3>Writing questions for ${esc(role)}…</h3><p class="ag-typing"><i></i><i></i><i></i></p></div>`));
  try{
    const v=await askAI(`You are a senior recruiter who hires graduates for leading global employers (top tech, consulting, FMCG, banking and Big Four firms) and for strong Pakistani companies. Write ${o.n||10} interview questions for a ${o.level==='experienced'?'candidate with 1 to 3 years of experience':'graduate or entry-level candidate'} for a "${role}" role, at the standard those employers use today. Interview type: ${IV_TYPES[o.type]||IV_TYPES.mixed}. Start with "Tell me about yourself" or a close variant and end with "Do you have any questions for us?". In between, follow the interview type: for a full interview mix motivation, role-specific technical, case or scenario questions that test real job knowledge for ${role}, behavioural competency questions on different competencies (ownership, problem solving, influence, learning from failure, disagreeing and committing, integrity, customer focus, prioritising under pressure, leadership) and one or two pressure questions; for behavioural mostly competency questions; for technical mostly role knowledge, cases and problem solving that get harder as the interview goes on; for HR screening motivation, fit, salary and availability, and pressure questions. Make them specific and probing, not generic; avoid clichés like "What is your greatest weakness?". Tailor them to this candidate where useful: ${JSON.stringify(me.about).slice(0,600)}. Return JSON only: {"questions":[{"q":"the question","competency":"2-4 words","why":"why recruiters ask it, one sentence","looksFor":["what a top answer contains","...","..."]}]}`);
    const qs=(v?.questions||[]).slice(0,20).filter(x=>x&&(x.q||typeof x==='string'));if(qs.length<4)throw 0;
    R.items=qs.map(x=>typeof x==='string'?genericItem(x):{...genericItem(String(x.q)),comp:String(x.competency||'Interview skill'),why:String(x.why||''),expect:(x.looksFor||[]).map(String).slice(0,4)});
  }catch(e){R.offline=true;R.items=bankItems(role,o);if(!R.items.length)R.items=['Tell me about yourself.','Why do you want this role?','Tell me about a problem you solved.'].map(genericItem)}
  R.questions=R.items.map(x=>x.q);markSeen(R.items);
  roomQ();
}
function roomQ(){
  const q=R.questions[R.i],n=R.questions.length;
  overlay('roomv',shell(`<div class="cp-q"><div class="cp-steps">${R.questions.map((_,k)=>`<i class="${k<R.i?'done':k===R.i?'on':''}"></i>`).join('')}</div>
   <p class="eyebrow">Question ${R.i+1} of ${n}${R.items[R.i]?.comp?' · '+esc(R.items[R.i].comp):''}<span class="cp-timer" aria-live="off">0:00</span></p><h3 class="cp-ask">${esc(q)}</h3>
   <form class="cp-ans"><textarea rows="5" placeholder="Your answer…" data-focus></textarea>
   <div class="row">${dict?'<button type="button" class="ghost cp-mic" data-cp="mic">🎙 Speak</button>':''}<button class="btn">Submit answer</button><button type="button" class="ghost" data-cp="skip">Skip</button></div></form><div class="cp-fb"></div></div>`));
  say(`Question ${R.i+1}. ${q}`);
  clearInterval(R.tick);R.t0=Date.now();
  R.tick=setInterval(()=>{const el=ov?.querySelector('.cp-timer');if(!el||!R){clearInterval(R?.tick);return}const s=Math.round((Date.now()-R.t0)/1000);el.textContent=`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;el.classList.toggle('long',s>180)},1000);
}
async function grade(ans){
  const q=R.questions[R.i],fb=ov.querySelector('.cp-fb'),form=ov.querySelector('.cp-ans');
  form.querySelectorAll('button,textarea').forEach(e=>e.disabled=true);
  fb.innerHTML='<p class="ag-typing"><i></i><i></i><i></i></p>';
  const item=R.items[R.i]||genericItem(q);clearInterval(R.tick);const secs=Math.round((Date.now()-(R.t0||Date.now()))/1000);
  let v,ai=true;
  try{v=await askAI(`You are a senior recruiter at a leading global employer, interviewing a ${R.opts?.level==='experienced'?'candidate with 1 to 3 years of experience':'graduate'} for a "${R.role}" role. Grade against the bar that top companies (leading tech, consulting, FMCG, banking and Big Four firms) set for graduate hires: honest, specific and demanding, but kind. Question: "${q}". Competency tested: ${item.comp}. A top answer contains: ${(item.expect||[]).join('; ')}. Candidate's answer: "${ans.slice(0,3000)}".
Scoring: 9-10 = would clearly pass at a top company; 7-8 = good, minor gaps; 5-6 = average, missing evidence or structure; 3-4 = vague or generic, no personal example or result; 1-2 = off-topic or a few words. Penalise buzzwords without evidence, "we" with no personal role, no measurable result, and blaming others.
Reply in English. Return JSON only: {"score":integer 0-10,"verdict":"one line: how a top recruiter would see this answer","good":"what worked, quoting the candidate's own words, 1-2 sentences","improve":"the two most important, specific fixes, 2-3 sentences","listen":["what the recruiter was listening for","...","..."],"better":"a model answer of 130-180 words written for THIS candidate, reusing their real story and details where possible (STAR for behavioural questions), clearly better than theirs"}`)}
  catch(e){v=checkAnswer(item,ans);ai=false}
  const sc=Math.max(0,Math.min(10,Math.round(+v.score||0)));
  R.answers.push({q,score:sc,comp:item.comp||'',type:item.type||'',secs});
  const listen=(Array.isArray(v.listen)&&v.listen.length?v.listen:item.expect||[]).slice(0,4).map(String);
  const model=String(v.better||item.model||'');
  fb.innerHTML=`<div class="cp-grade"><b class="big" style="--f:${sc*10}">${sc}<small>/10</small></b><div><p class="cp-verdict">${esc(v.verdict||verdict(sc))}</p><p><b>What worked:</b> ${esc(v.good||'')}</p><p><b>To reach the top bar:</b> ${esc(v.improve||'')}</p>${listen.length?`<details class="cp-listen"><summary>What top recruiters listen for</summary>${item.why&&!ai?`<p class="small">${esc(item.why)}</p>`:''}<ul>${listen.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></details>`:''}<details${sc<7?' open':''}><summary>${model?(ai?'A top answer, built from your story':'Example of a top answer'):'How to build a top answer'}</summary><p>${esc(model||'Situation: one sentence on where you were and what was at stake. Task: what needed to happen. Action: two or three things YOU did and why. Result: what changed, with a number, and what you learned.')}</p>${model&&!ai?'<p class="small">Use its structure and level of detail, not its words: tell your own true story.</p>':''}</details>${secs>180?'<p class="small"><b>Timing:</b> over 3 minutes. Top interviewers prefer about two minutes: lead with your main point.</p>':''}${ai?'':'<p class="small">Scored offline against the signals recruiters at leading employers look for in this question. With live AI, the feedback and the model answer are written for your exact answer.</p>'}</div></div><div class="row"><button class="btn" data-cp="next" data-focus>${R.i+1<R.questions.length?'Next question':'See my result'}</button></div>`;
  fb.querySelector('[data-cp=next]').focus();
  say(`${sc} out of 10. ${v.verdict||verdict(sc)} ${v.improve||''}`);
}
function roomEnd(){
  stopTalk();
  const sc=R.answers.filter(a=>a.score!=null);
  if(R.ended||!sc.length){closeOv();return}
  R.ended=true;
  const avg=Math.round(sc.reduce((a,b)=>a+b.score,0)/sc.length*10)/10;
  me.interviews.unshift({id:uid('i'),role:R.role,date:Date.now(),avg,answers:R.answers});me.interviews=me.interviews.slice(0,20);
  me.scores.interview=clamp(me.scores.interview==null?avg*10:(me.scores.interview+avg*10)/2);save();
  clearInterval(R.tick);
  const done=R.answers.filter(a=>a.score!=null).sort((x,y)=>y.score-x.score),best=done[0],worst=done[done.length-1];
  const low=done.filter(a=>a.score<5).length,skipped=R.answers.filter(a=>a.score==null).length;
  const rec=avg>=8&&!low?['Strong hire signal','At this level you would likely pass to the next round at a leading employer.']:avg>=6.5&&low<=1?['Close to the bar','A good interview. Fix your weakest answers below and you would be competitive.']:avg>=4.5?['Not yet at the top-company bar','Your answers need more specific examples, numbers and structure. Practise the weakest areas below.']:['Needs more preparation','Start with the model answers: learn their structure, write your own stories, then try again.'];
  const LBL={pitch:'Pitch',motivation:'Motivation',technical:'Role skills',story:'Behavioural',pressure:'Pressure'};
  const groups={};done.forEach(a=>{const k=LBL[a.type]||'Other';(groups[k]=groups[k]||[]).push(a.score)});
  const rows=Object.entries(groups).map(([k,v])=>[k,Math.round(v.reduce((x,y)=>x+y,0)/v.length*10)/10,v.length]);
  const timed=done.filter(a=>a.secs),avgSecs=timed.length?Math.round(timed.reduce((x,a)=>x+a.secs,0)/timed.length):0;
  const actions=[...done].reverse().slice(0,3).map(a=>`Rewrite your answer to "${a.q}" (${a.score}/10) using its model answer's structure, with your own example and one number.`);
  if(avgSecs>180)actions.push('Shorten your answers to about two minutes: point first, then example, then result.');
  if(skipped)actions.push(`Answer every question: you skipped ${skipped}. In a real interview, a short honest attempt beats silence.`);
  overlay('roomv',shell(`<div class="cp-q cp-report"><p class="eyebrow">Interview report · ${esc(IV_TYPES[R.opts?.type]||'Interview')}</p><h3>You scored ${avg}/10 across ${sc.length} answers</h3>
   <p class="cp-verdict">${esc(rec[0])}: ${esc(rec[1])}</p>
   ${rows.length>1?`<table class="cp-tbl"><thead><tr><th>Area</th><th>Average</th><th>Questions</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r[0])}</td><td><b>${r[1]}</b>/10</td><td>${r[2]}</td></tr>`).join('')}</tbody></table>`:''}
   ${avgSecs?`<p class="small"><b>Average answer time:</b> ${Math.floor(avgSecs/60)}:${String(avgSecs%60).padStart(2,'0')} (aim for about 2:00).</p>`:''}
   <h4>Your next steps</h4><ol class="cp-next">${actions.slice(0,4).map(x=>`<li>${esc(x)}</li>`).join('')}</ol>
   <h4>Every answer</h4>
   <ol class="cp-res">${R.answers.map(a=>`<li><b>${a.score==null?'skipped':a.score+'/10'}</b> ${esc(a.q)}</li>`).join('')}</ol>
   <div class="row"><button class="btn" data-cp="room">Practise again</button><button class="ghost" data-cp="gome">Open my dashboard</button></div></div>`));
  say(`Well done. Your average is ${avg} out of 10.`);
}

/* ---------- readiness check without AI: six questions, honest self-rating, then scores and a plan ---------- */
const QZ=[
  ['cv','Which is closest to your CV right now?',[['I don\'t have one yet',15],['I have an old or general one',40],['I have one, but it isn\'t written for the job I want',62],['I have a CV written for my target job',85]]],
  ['interview','How do you feel about job interviews?',[['I\'ve never had one and feel nervous',20],['I\'ve practised a little',42],['I\'ve had a few and can answer the common questions',65],['I prepare examples with results and feel confident',85]]],
  ['communication','How comfortable are you writing and speaking professionally in English?',[['Not comfortable yet',20],['I manage, but it takes effort',45],['Comfortable most of the time',70],['Very comfortable, including presentations',88]]],
  ['field','Have you done practical work in your field?',[['Not yet, only coursework',20],['One university project',45],['Several projects or one internship',70],['Real work experience I can show',88]]],
  ['workplace','How well do you know everyday office tools and habits: email, Excel, deadlines, meetings?',[['I\'m new to most of this',20],['I know the basics',45],['I use them regularly',70],['I use them confidently',88]]],
  ['search','How is your job search going?',[['I haven\'t started',15],['I apply now and then, with no plan',40],['I have target companies and apply each week',68],['I have a plan, contacts and I follow up',85]]]
];
const GAP={cv:'A CV written for the job you want',interview:'Answering interview questions with real examples',communication:'Professional writing and speaking',field:'Practical work to show employers',workplace:'Everyday office tools and habits',search:'A planned job search'};
const TASKS={cv:[[5,'Rewrite your CV for your target role with our team'],[6,'Write a cover letter for one real job']],
  interview:[[7,'Do two scored mock interviews in the interview room'],[8,'Prepare three examples: a problem you solved, teamwork, a result']],
  communication:[[1,'Write one professional email a day for a week'],[3,'Give a three-minute talk about your project to the group']],
  field:[[3,'Start a mini project in your field'],[4,'Finish your project and write down the result in numbers']],
  workplace:[[1,'Practise Excel basics: sort, filter, SUM and VLOOKUP'],[2,'Plan your week in a calendar and keep every deadline']],
  search:[[1,'Pick three target companies and follow them on LinkedIn'],[6,'Apply to five matching roles and track them in a sheet']]};
let QS=null;
function quizShell(inner,step){
  return `<div class="cp-room"><header><div><p class="eyebrow">Readiness check</p><h2>Where do you stand today?</h2></div><div class="row"><button class="sm ghost" data-cp="close" aria-label="Close">✕</button></div></header>
   <div class="cp-stage one"><div class="cp-q">${step!=null?`<div class="cp-steps">${QZ.map((_,k)=>`<i class="${k<step?'done':k===step?'on':''}"></i>`).join('')}</div>`:''}${inner}</div></div></div>`;
}
function quiz(){
  QS={i:-1,ans:{}};const a=me.about;
  overlay('roomv',quizShell(`<p class="eyebrow">About you</p><h3>Six quick questions, about two minutes.</h3>
   <form class="cp-quiz-me g2"><label>What did you study?<input name="degree" value="${esc(a.degree||'')}" placeholder="e.g. BBA, BS Computer Science, Nursing" data-focus></label>
   <label>The job you want<input name="target_role" value="${esc(a.target_role||'')}" placeholder="e.g. Junior accountant"></label>
   <label>Where you are now<select name="stage">${['Student, before final year','Final-year student','Fresh graduate','Graduate, still looking for work','Working, want to switch fields'].map(s=>`<option${a.stage===s?' selected':''}>${s}</option>`).join('')}</select></label>
   <div class="row"><button class="btn">Start</button></div></form>`));
}
function quizQ(){
  const [k,q,opts]=QZ[QS.i];
  overlay('roomv',quizShell(`<p class="eyebrow">Question ${QS.i+1} of ${QZ.length}</p><h3>${esc(q)}</h3>
   <div class="cp-opts">${opts.map(([t,v],n)=>`<button class="ghost" data-cp="qopt" data-v="${v}"${n===0?' data-focus':''}>${esc(t)}</button>`).join('')}</div>
   ${QS.i?'<button class="linkish" data-cp="qback">Back</button>':''}`,QS.i));
}
function quizDone(){
  for(const[k]of QZ)me.scores[k]=clamp(QS.ans[k]);
  const sorted=QZ.map(([k])=>k).sort((x,y)=>me.scores[x]-me.scores[y]);
  const weak=sorted.filter(k=>me.scores[k]<60).slice(0,3),strong=sorted.filter(k=>me.scores[k]>=65).reverse();
  me.strengths=strong.slice(0,3).map(k=>DIMS.find(d=>d[0]===k)[1]);
  me.gaps=(weak.length?weak:sorted.slice(0,2)).map(k=>GAP[k]);
  const v=readiness(),role=me.about.target_role;
  me.summary=`${v>=70?'You are close to ready':v>=45?'A good base with clear gaps':'An early start, and that is fine'}${role?' for a '+role+' role':''}. Focus first on: ${me.gaps.slice(0,2).join(' and ').toLowerCase()}.`;
  const focus=new Set(weak.length?weak:sorted.slice(0,2));
  me.plan=QZ.flatMap(([k])=>(focus.has(k)?TASKS[k]:TASKS[k].slice(0,1))).sort((a,b)=>a[0]-b[0]).map(([w,t])=>({id:uid('p'),week:w,task:t,done:false}));
  me.checked=Date.now();save();
  overlay('roomv',quizShell(`<p class="eyebrow">Your result</p><div class="cp-quiz-res">${ring(v)}<div><h3>${v} out of 100</h3><p>${esc(me.summary)}</p></div></div>
   <div class="cp-two"><div class="cp-card"><h3>Strengths</h3><ul>${me.strengths.map(x=>`<li>${esc(x)}</li>`).join('')||'<li class="small">You\'ll build these in the program</li>'}</ul></div><div class="cp-card"><h3>To work on</h3><ul>${me.gaps.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div></div>
   <p class="small">A self-check from your answers. Your trainer does a full assessment in week 1. Your ${me.plan.length}-task plan is on your dashboard.</p>
   <div class="row"><button class="btn" data-cp="gome" data-focus>Open my dashboard</button><button class="ghost" data-cp="room">Practise an interview</button></div>`));
  requestAnimationFrame(()=>ov.querySelectorAll('.cp-ring .fg').forEach(c=>c.style.strokeDashoffset=c.style.getPropertyValue('--o')));
}

/* ---------- CV builder without AI: a short form that lays out a clean CV in the document studio ---------- */
function cvForm(){
  const a=me.about,old=me.docs.find(d=>d.kind==='cv'),sec=h=>old?.sections.find(s=>s.heading===h)?.body||'';
  const f=(n,l,v,ph,wide,rows)=>`<label${wide?' class="xk-full"':''}>${l}${rows?`<textarea name="${n}" rows="${rows}" placeholder="${esc(ph)}">${esc(v)}</textarea>`:`<input name="${n}" value="${esc(v)}" placeholder="${esc(ph)}">`}</label>`;
  overlay('roomv',`<div class="cp-room"><header><div><p class="eyebrow">CV builder</p><h2>Your CV</h2></div><div class="row"><button class="sm ghost" data-cp="close" aria-label="Close">✕</button></div></header>
   <div class="cp-stage one"><form class="cp-cvf"><p class="small">Fill in what you have. Empty parts are left out. Lines in the bigger boxes become bullet points.</p><div class="g2">
   ${f('name','Full name',old?.title||a.name||'','e.g. Ayesha Khan')}
   ${f('contact','Phone, email and city',old?.subtitle||'','03XX XXXXXXX · you@email.com · Lahore')}
   ${f('role','The job you want',a.target_role||'','e.g. Junior accountant')}
   ${f('degree','Degree, university and years',sec('Education')||[a.degree,a.university].filter(Boolean).join(', '),'BS Accounting & Finance, University of the Punjab, 2021–2025',1)}
   ${f('profile','Profile (two lines about you, optional)',sec('Profile'),'Leave empty and we write one from your details',1,2)}
   ${f('projects','Projects, one per line',sec('Projects').replace(/^- /gm,''),'Final-year project: … (what you did and the result)',1,3)}
   ${f('experience','Experience and internships, one per line',sec('Experience').replace(/^- /gm,''),'Intern, ABC & Co, Jun–Aug 2024: reconciled 120 accounts…',1,3)}
   ${f('skills','Skills, separated by commas',sec('Skills')||a.skills||'','Excel, QuickBooks, report writing',1)}
   ${f('languages','Languages',sec('Languages')||a.languages||'','English, Urdu')}
   </div><div class="row"><button class="btn">Make my CV</button></div></form></div></div>`);
  setTimeout(()=>ov.querySelector('.cp-cvf input')?.focus(),60);
}
function cvMake(fm){
  const v=k=>String(fm.elements[k]?.value||'').trim(),lines=k=>v(k).split('\n').map(s=>s.trim()).filter(Boolean).map(s=>'- '+s).join('\n');
  const name=v('name')||'Your name',role=v('role');
  if(role)me.about.target_role=role;if(v('name'))me.about.name=v('name');if(v('skills'))me.about.skills=v('skills');
  const profile=v('profile')||[`${v('degree')?v('degree').split(',')[0]+' graduate':'Graduate'}${role?' looking for a '+role+' role':''}.`,v('skills')?`Skilled in ${v('skills').split(',').slice(0,4).map(s=>s.trim()).join(', ')}.`:'','Reliable, quick to learn and ready to contribute from day one.'].filter(Boolean).join(' ');
  const sections=[['Profile',profile],['Education',v('degree')],['Projects',lines('projects')],['Experience',lines('experience')],['Skills',v('skills')],['Languages',v('languages')]].filter(s=>s[1]).map(([heading,body])=>({heading,body}));
  const d={id:uid('d'),kind:'cv',title:name.slice(0,120),subtitle:v('contact').slice(0,200),sections,updated:Date.now()};
  me.docs=me.docs.filter(x=>x.kind!=='cv');me.docs.unshift(d);me.docs=me.docs.slice(0,12);save();studio(d.id);
}
AG.hooks.check=quiz;AG.hooks.cv=cvForm;
const viaAI=(ask,local)=>AG.online().then(on=>on?AG.send(ask):local());

/* ---------- clicks ---------- */
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-cp]');if(!b)return;
  const k=b.dataset.cp,id=b.dataset.id;if(k==='tick')return;e.preventDefault();
  if(k==='check')viaAI('Start my readiness check.',quiz);
  if(k==='qopt'){QS.ans[QZ[QS.i][0]]=+b.dataset.v;QS.i++;if(QS.i<QZ.length)quizQ();else quizDone()}
  if(k==='qback'){QS.i=Math.max(0,QS.i-1);quizQ()}
  if(k==='fitall')AG.send('Check my fit for all open jobs and tell me the best ones.');
  if(k==='cv')viaAI(me.about.name?'Write my CV using what you know about me. Ask only for what is missing.':'Help me write my CV.',cvForm);
  if(k==='fit'){const j=P.jobs.find(x=>x.id===id),f=me.fits[id];
    if(f){AG.open(true);AG.bubble('card',`<p class="ag-h">${f.fit}% fit · ${esc(j?.title||f.title)}</p><p>${esc(f.why)}</p>${f.gaps.length?`<p><b>Gaps:</b> ${f.gaps.map(esc).join('; ')}</p>`:''}${f.prep.length?`<p><b>Prepare:</b> ${f.prep.map(esc).join('; ')}</p>`:''}`)}
    else if(j)AG.send(`Check my fit for the job "${j.title}" at ${j.company} (job id ${j.id}).`)}
  if(k==='doc')studio(id);
  if(k==='profile')profileForm();
  if(k==='savejob'||k==='unsave'){const s=new Set(me.saved||[]);if(k==='unsave'||s.has(id)){s.delete(id);P.toast('Removed from saved jobs')}else{s.add(id);P.toast('Saved. Find it on My career.')}me.saved=[...s];save();badges()}
  if(k==='gopool'){const pl=$('#xkPool');if(pl){pl.scrollIntoView({behavior:'smooth',block:'start'});pl.querySelector('input')?.focus({preventScroll:true})}}
  if(k==='export'){const data=JSON.stringify({exported:new Date().toISOString(),profile:me,applications:apps||[]},null,2);
    const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));Object.assign(document.createElement('a'),{href:url,download:'my-career-data.json'}).click();setTimeout(()=>URL.revokeObjectURL(url),4000)}
  if(k==='close')closeOv();
  if(k==='gome'){closeOv();P.go('me')}
  if(k==='room'){room()}
  if(k==='improve'){const d=me.docs.find(x=>x.id===id);if(!(await AG.online())){if(d?.kind==='cv')cvForm();else P.toast('Editing needs the AI, which is not available here');return}closeOv();AG.send(`Improve my ${KINDS[d?.kind]||'document'} "${d?.title}". Ask me what to change, then save the new version with make_document.`)}
  if(k==='copydoc'){const d=me.docs.find(x=>x.id===id);try{await navigator.clipboard.writeText(plain(d));P.toast('Copied')}catch(err){P.toast('Copy was blocked')}}
  if(k==='dl'){const d=me.docs.find(x=>x.id===id);if(!d)return;
    const html=`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(d.title)}</title><style>${docCss}</style></head><body>${paper(d).replace('class="cp-paper"','')}</body></html>`;
    let dl=null;try{dl=await window.claude?.use?.('downloads')}catch(err){}
    if(dl){try{await dl.save({filename:(d.title.replace(/[^\w\- ]+/g,'').trim()||'document')+'.html',data:html});P.toast('Saved. Open it and print to PDF if you need one.')}catch(err){P.toast('Download was cancelled')}}
    else{try{await navigator.clipboard.writeText(plain(d));P.toast('Download isn\'t available here, so the text was copied')}catch(err){P.toast('Download isn\'t available here')}}}
  if(k==='reset'){if(b.dataset.sure){me=blank();save();P.toast('Your data was cleared')}else{b.dataset.sure=1;b.textContent='Press again to clear everything';setTimeout(()=>{delete b.dataset.sure;b.textContent='Clear my data'},4000)}}
  if(k==='voice'){voiceOn=!voiceOn;if(!voiceOn)stopTalk();b.textContent=voiceOn?'🔊 Voice on':'🔇 Voice off';b.setAttribute('aria-pressed',voiceOn)}
  if(k==='skip'){R.answers.push({q:R.questions[R.i],score:null});next()}
  if(k==='next')next();
  if(k==='end')roomEnd();
  if(k==='mic'){
    if(!dict)return;
    const ta=ov.querySelector('.cp-ans textarea');
    if(R.listening){dict.stop().catch(()=>{});return}
    mic.ta=ta;mic.base=ta.value?ta.value.trim()+' ':'';mic.fin='';
    dict.start().catch(()=>P.toast('The microphone is not available'));
    stopTalk();
  }
});
function next(){stopTalk();R.i++;if(R.i<R.questions.length)roomQ();else roomEnd()}
document.addEventListener('change',e=>{const b=e.target.closest('[data-cp="tick"]');if(b){const p=me.plan.find(x=>x.id===b.dataset.id);if(p){p.done=b.checked;save()}}});
document.addEventListener('submit',e=>{
  if(e.target.matches('.cp-quiz-me')){e.preventDefault();e.stopPropagation();const fm=e.target;for(const n of ['degree','target_role','stage']){const v=fm.elements[n].value.trim();if(v)me.about[n]=v.slice(0,200)}QS.i=0;quizQ()}
  if(e.target.matches('.cp-cvf')){e.preventDefault();e.stopPropagation();cvMake(e.target)}
  if(e.target.matches('.cp-prof')){e.preventDefault();e.stopPropagation();const fm=e.target;for(const [k] of PROF){const v=String(fm.elements[k]?.value||'').trim().slice(0,400);if(v)me.about[k]=v;else delete me.about[k]}save();closeOv();P.toast('Profile saved')}
  if(e.target.matches('.cp-setup')){e.preventDefault();e.stopPropagation();const fm=e.target,r=fm.role.value.trim();if(r){me.about.target_role=me.about.target_role||r;me.ivOpts={type:fm.type?.value||'mixed',n:+(fm.n?.value||10),level:fm.level?.value||'graduate'};save();roomGen(r,me.ivOpts)}}
  if(e.target.matches('.cp-ans')){e.preventDefault();e.stopPropagation();const a=e.target.querySelector('textarea').value.trim();if(!a)return P.toast('Type or speak your answer first');stopTalk();grade(a)}
},true);
addEventListener('keydown',e=>{if(e.key==='Escape'&&ov&&!ov.hidden){closeOv()}});
addEventListener('hashchange',()=>{if(ov&&!ov.hidden)closeOv()});

/* ---------- home showcase: a live "agent at work" console ---------- */
const CON=[['Reading your profile','BS Computer Science · Lahore · final year'],['Scoring six job skills','Readiness 68 / 100'],['Scanning open jobs','3 strong matches found'],['Writing a tailored CV','Junior developer, Tarbela Digital (sample)'],['Building your 8-week plan','11 tasks, starting Monday'],['Booking interview practice','6 questions ready']];
function consoleLoop(){
  const c=$('#cpConsole');if(!c||matchMedia('(prefers-reduced-motion: reduce)').matches){if(c)c.innerHTML=CON.map(([a,b])=>`<li class="done"><span>${esc(a)}</span><em>${esc(b)}</em></li>`).join('');return}
  let i=0;c.innerHTML='';
  const step=()=>{
    if(i>=CON.length){setTimeout(()=>{c.classList.add('fade');setTimeout(()=>{c.classList.remove('fade');consoleLoop()},600)},2600);return}
    const li=document.createElement('li');li.innerHTML=`<span>${esc(CON[i][0])}</span><em>${esc(CON[i][1])}</em>`;c.appendChild(li);
    setTimeout(()=>{li.classList.add('done');i++;step()},900);
  };step();
}
consoleLoop();
draw();badges();
}
