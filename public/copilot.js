/* Career copilot: memory, readiness score, 8-week plan, job fit, CV studio, voice interview room. */
{
const P=window.PI,AG=window.AGENT;if(!P||!AG)throw new Error('copilot needs app.js and agent.js');
const $=s=>document.querySelector(s),esc=P.esc;
const DIMS=[['cv','CV & profile'],['interview','Interviews'],['communication','Communication'],['field','Field skills'],['workplace','Workplace habits'],['search','Job search']];
const KINDS={cv:'CV',cover_letter:'Cover letter',linkedin:'LinkedIn profile',job_description:'Job description',hiring_kit:'Hiring kit',email:'Email',other:'Document'};
const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
const clamp=n=>Math.max(0,Math.min(100,Math.round(+n||0)));

/* ---------- memory: private to each person ---------- */
const blank=()=>({about:{},scores:{},summary:'',strengths:[],gaps:[],plan:[],fits:{},docs:[],interviews:[],updated:0});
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
function draw(){
  const box=$('#meApp');if(!box)return;
  const v=readiness(),a=me.about,done=me.plan.filter(p=>p.done).length;
  const fits=Object.entries(me.fits).filter(([id])=>P.jobs.some(j=>j.id===id)).sort((x,y)=>y[1].fit-x[1].fit);
  const hi=a.name?`Welcome back, ${esc(String(a.name).split(' ')[0])}`:'Your career, in one place';
  box.innerHTML=`
  <div class="cp-top">
    <div class="cp-card cp-score">${ring(v)}<div><p class="eyebrow">Job readiness</p><h2>${hi}</h2><p class="small">${v==null?'Take the 3-minute readiness check. The assistant asks a few questions, scores you on six skills and builds your own 8-week plan.':esc(me.summary)}</p>
      <div class="row"><button class="btn sm" data-cp="check">${v==null?'Start readiness check':'Check again'}</button><button class="btn sm ghost" data-cp="room">Practise an interview</button></div></div></div>
    <div class="cp-card">${radar()}</div>
  </div>
  ${me.strengths.length||me.gaps.length?`<div class="cp-two"><div class="cp-card"><h3>Strengths</h3><ul>${me.strengths.map(x=>`<li>${esc(x)}</li>`).join('')||'<li class="small">Not checked yet</li>'}</ul></div><div class="cp-card"><h3>To work on</h3><ul>${me.gaps.map(x=>`<li>${esc(x)}</li>`).join('')||'<li class="small">Not checked yet</li>'}</ul></div></div>`:''}
  <div class="cp-card"><div class="cp-h"><h3>My 8-week plan</h3><span class="small">${me.plan.length?`${done} of ${me.plan.length} done`:''}</span></div>
    ${me.plan.length?`<div class="cp-bar"><i style="width:${me.plan.length?done/me.plan.length*100:0}%"></i></div><ol class="cp-plan">${me.plan.slice().sort((x,y)=>x.week-y.week).map(p=>`<li class="${p.done?'done':''}"><label><input type="checkbox" data-cp="tick" data-id="${esc(p.id)}" ${p.done?'checked':''}><span class="wk">Week ${p.week}</span><span>${esc(p.task)}</span></label></li>`).join('')}</ol>`
      :'<p class="small">Your plan appears here after the readiness check.</p>'}</div>
  <div class="cp-two">
    <div class="cp-card"><div class="cp-h"><h3>Jobs that fit me</h3><button class="sm ghost" data-cp="fitall">Check all jobs</button></div>
      ${fits.length?fits.slice(0,5).map(([id,f])=>`<div class="cp-fit"><b class="pct" style="--f:${f.fit}">${f.fit}%</b><div><b>${esc(f.title)}</b><span class="small"> · ${esc(f.company)}</span><p class="small">${esc(f.why)}</p></div></div>`).join(''):'<p class="small">Ask the assistant to check your fit and your best matches show here, with what to prepare.</p>'}</div>
    <div class="cp-card"><div class="cp-h"><h3>My documents</h3><button class="sm ghost" data-cp="cv">Write my CV</button></div>
      ${me.docs.length?me.docs.map(d=>`<button class="cp-doc" data-cp="doc" data-id="${esc(d.id)}"><span>${esc(KINDS[d.kind]||'Document')}</span><b>${esc(d.title)}</b></button>`).join(''):'<p class="small">CVs, cover letters and LinkedIn profiles the assistant writes for you are kept here.</p>'}</div>
  </div>
  <div class="cp-card"><div class="cp-h"><h3>Interview practice</h3><button class="sm ghost" data-cp="room">New interview</button></div>
    ${me.interviews.length?`<div class="cp-ivs">${me.interviews.slice(0,6).map(i=>`<div><b>${i.avg}/10</b><span>${esc(i.role)}</span><span class="small">${new Date(i.date).toLocaleDateString('en-GB',{day:'numeric',month:'short'})}</span></div>`).join('')}</div>`:'<p class="small">Practise out loud in the interview room. Every answer gets a score and a better version.</p>'}</div>
  <p class="small cp-priv">Your dashboard is private to you. <button class="linkish" data-cp="reset">Clear my data</button></p>`;
  requestAnimationFrame(()=>box.querySelectorAll('.cp-ring .fg').forEach(c=>c.style.strokeDashoffset=c.style.getPropertyValue('--o')));
}

/* ---------- job cards: fit badge + check button ---------- */
function badges(){
  document.querySelectorAll('.job [data-act="prep"]').forEach(b=>{
    const side=b.parentElement,id=b.dataset.id,f=me.fits[id];
    let k=side.querySelector('.cp-fitbtn');
    if(!k){k=document.createElement('button');k.className='sm ghost cp-fitbtn';k.dataset.cp='fit';k.dataset.id=id;side.insertBefore(k,b.nextSibling)}
    const t=f?`${f.fit}% fit · why?`:'Check my fit';if(k.textContent!==t)k.textContent=t;if(k.classList.contains('has')!==!!f)k.classList.toggle('has',!!f);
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
    <div class="row"><button class="sm" data-cp="dl" data-id="${esc(d.id)}">Download</button><button class="sm ghost" data-cp="copydoc" data-id="${esc(d.id)}">Copy text</button><button class="sm ghost" data-cp="improve" data-id="${esc(d.id)}">Improve with AI</button><button class="sm ghost" data-cp="close" data-focus aria-label="Close">✕</button></div></header>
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
function room(init){
  R={role:init?.role||'',questions:init?.questions||[],i:0,answers:[],busy:false,listening:false};
  if(!R.questions.length)return roomStart();
  roomQ();
}
function shell(inner){
  return `<div class="cp-room"><header><div><p class="eyebrow">Interview room</p><h2>${esc(R.role||'Mock interview')}</h2></div>
   <div class="row">${tts?`<button class="sm ghost" data-cp="voice" aria-pressed="${voiceOn}">${voiceOn?'🔊 Voice on':'🔇 Voice off'}</button>`:''}<button class="sm ghost" data-cp="end">End</button><button class="sm ghost" data-cp="close" aria-label="Close">✕</button></div></header>
   <div class="cp-stage"><div class="cp-orb" aria-hidden="true"><i></i><i></i><i></i><b>AI</b></div>${inner}</div></div>`;
}
function roomStart(){
  overlay('roomv',shell(`<div class="cp-q"><p class="eyebrow">Set up</p><h3>Which job are you practising for?</h3>
   <form class="cp-setup"><input name="role" required placeholder="e.g. Junior accountant, Site engineer, Staff nurse" value="${esc(R.role||me.about.target_role||'')}" data-focus><button class="btn">Start interview</button></form>
   <p class="small">6 questions. Answer by typing${dict?' or speaking':''}. Each answer gets a score out of 10 and a stronger version.</p></div>`));
}
async function roomGen(role){
  R.role=role;
  overlay('roomv',shell(`<div class="cp-q"><p class="eyebrow">Preparing</p><h3>Writing questions for ${esc(role)}…</h3><p class="ag-typing"><i></i><i></i><i></i></p></div>`));
  const s=await AG.sample();
  if(!s){overlay('roomv',shell(`<div class="cp-q"><h3>The interviewer can't run on this copy of the site.</h3><p class="small">Open the site on claude.ai while signed in.</p></div>`));return}
  try{
    const v=await s.json(`Write 6 interview questions for an entry-level "${role}" role in Pakistan: 2 common, 3 role-specific, 1 behavioural. The candidate: ${JSON.stringify(me.about).slice(0,600)}. Return JSON {"questions":["..."]} only.`,{modelTier:'default'});
    R.questions=(v?.questions||[]).slice(0,8).map(String);if(!R.questions.length)throw 0;
    roomQ();
  }catch(e){overlay('roomv',shell(`<div class="cp-q"><h3>Couldn't prepare the questions.</h3><button class="btn sm" data-cp="room">Try again</button></div>`))}
}
function roomQ(){
  const q=R.questions[R.i],n=R.questions.length;
  overlay('roomv',shell(`<div class="cp-q"><div class="cp-steps">${R.questions.map((_,k)=>`<i class="${k<R.i?'done':k===R.i?'on':''}"></i>`).join('')}</div>
   <p class="eyebrow">Question ${R.i+1} of ${n}</p><h3 class="cp-ask">${esc(q)}</h3>
   <form class="cp-ans"><textarea rows="5" placeholder="Your answer…" data-focus></textarea>
   <div class="row">${dict?'<button type="button" class="ghost cp-mic" data-cp="mic">🎙 Speak</button>':''}<button class="btn">Submit answer</button><button type="button" class="ghost" data-cp="skip">Skip</button></div></form><div class="cp-fb"></div></div>`));
  say(`Question ${R.i+1}. ${q}`);
}
async function grade(ans){
  const q=R.questions[R.i],fb=ov.querySelector('.cp-fb'),form=ov.querySelector('.cp-ans');
  form.querySelectorAll('button,textarea').forEach(e=>e.disabled=true);
  fb.innerHTML='<p class="ag-typing"><i></i><i></i><i></i></p>';
  const s=await AG.sample();
  try{
    const v=await s.json(`You are a fair, encouraging interviewer for an entry-level "${R.role}" role. Question: "${q}". Candidate's answer: "${ans.slice(0,2500)}". Reply in the language of the answer (English if unclear). Return JSON only: {"score":0-10 integer,"good":"one sentence","improve":"one or two sentences","better":"a stronger sample answer in 60-90 words"}.`,{modelTier:'default'});
    const sc=Math.max(0,Math.min(10,Math.round(+v.score||0)));
    R.answers.push({q,score:sc});
    fb.innerHTML=`<div class="cp-grade"><b class="big" style="--f:${sc*10}">${sc}<small>/10</small></b><div><p><b>Good:</b> ${esc(v.good||'')}</p><p><b>Improve:</b> ${esc(v.improve||'')}</p><details><summary>See a stronger answer</summary><p>${esc(v.better||'')}</p></details></div></div><div class="row"><button class="btn" data-cp="next" data-focus>${R.i+1<R.questions.length?'Next question':'See my result'}</button></div>`;
    fb.querySelector('[data-cp=next]').focus();
    say(`${sc} out of 10. ${v.good||''} ${v.improve||''}`);
  }catch(e){fb.innerHTML='<p class="small">Couldn\'t score that answer. Try again.</p>';form.querySelectorAll('button,textarea').forEach(e=>e.disabled=false)}
}
function roomEnd(){
  stopTalk();
  const sc=R.answers.filter(a=>a.score!=null);
  if(R.ended||!sc.length){closeOv();return}
  R.ended=true;
  const avg=Math.round(sc.reduce((a,b)=>a+b.score,0)/sc.length*10)/10;
  me.interviews.unshift({id:uid('i'),role:R.role,date:Date.now(),avg,answers:R.answers});me.interviews=me.interviews.slice(0,20);
  me.scores.interview=clamp(me.scores.interview==null?avg*10:(me.scores.interview+avg*10)/2);save();
  overlay('roomv',shell(`<div class="cp-q"><p class="eyebrow">Result</p><h3>You scored ${avg}/10 across ${sc.length} answers</h3>
   <ol class="cp-res">${R.answers.map(a=>`<li><b>${a.score==null?'skipped':a.score+'/10'}</b> ${esc(a.q)}</li>`).join('')}</ol>
   <div class="row"><button class="btn" data-cp="room">Practise again</button><button class="ghost" data-cp="gome">Open my dashboard</button></div></div>`));
  say(`Well done. Your average is ${avg} out of 10.`);
}

/* ---------- clicks ---------- */
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-cp]');if(!b)return;
  const k=b.dataset.cp,id=b.dataset.id;if(k==='tick')return;e.preventDefault();
  if(k==='check')AG.send('Start my readiness check.');
  if(k==='fitall')AG.send('Check my fit for all open jobs and tell me the best ones.');
  if(k==='cv')AG.send(me.about.name?'Write my CV using what you know about me. Ask only for what is missing.':'Help me write my CV.');
  if(k==='fit'){const j=P.jobs.find(x=>x.id===id),f=me.fits[id];
    if(f){AG.open(true);AG.bubble('card',`<p class="ag-h">${f.fit}% fit · ${esc(j?.title||f.title)}</p><p>${esc(f.why)}</p>${f.gaps.length?`<p><b>Gaps:</b> ${f.gaps.map(esc).join('; ')}</p>`:''}${f.prep.length?`<p><b>Prepare:</b> ${f.prep.map(esc).join('; ')}</p>`:''}`)}
    else if(j)AG.send(`Check my fit for the job "${j.title}" at ${j.company} (job id ${j.id}).`)}
  if(k==='doc')studio(id);
  if(k==='close')closeOv();
  if(k==='gome'){closeOv();P.go('me')}
  if(k==='room'){room()}
  if(k==='improve'){const d=me.docs.find(x=>x.id===id);closeOv();AG.send(`Improve my ${KINDS[d?.kind]||'document'} "${d?.title}". Ask me what to change, then save the new version with make_document.`)}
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
  if(e.target.matches('.cp-setup')){e.preventDefault();e.stopPropagation();const r=e.target.role.value.trim();if(r){me.about.target_role=me.about.target_role||r;roomGen(r)}}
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
