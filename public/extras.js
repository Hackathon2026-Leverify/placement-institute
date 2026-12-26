/* New features: fake job checker, talent pool (opt in), apply kit and share on every job. */
{
const P=window.PI;if(!P)throw new Error('extras need app.js');
const $=s=>document.querySelector(s),esc=P.esc;

/* ---------- 1. Fake job checker (works without a server: checks run in the browser) ---------- */
const RULES=[
  [40,'hi','Asks you to pay','Real employers never charge for a job, training, interview, medical, visa or "registration".',/\b(registration|processing|security|training|joining|application|form|visa|medical|interview|refundable|kit|uniform)\s*(fee|fees|charges?|deposit|amount)\b|\b(pay|send|deposit|transfer)\b[^.\n]{0,40}\b(rs\.?|pkr|rupees|fee|easypaisa|jazz ?cash|advance)\b|\b(easypaisa|jazz ?cash)\b|advance payment/i],
  [30,'hi','Asks for private details','CNIC copies, bank details, OTP codes or passwords are never needed to apply.',/\b(cnic|id card)\b[^.\n]{0,30}\b(copy|picture|photo|number|send)\b|\bbank\s*(account|details|statement)\b|\b(atm|debit|credit)\s*card\b|\botp\b|\bpassword\b|\bpin\b(?! code)/i],
  [25,'hi','Promises a job without an interview','"No interview", "guaranteed selection" and "instant joining" are classic scam lines.',/no interview|without (any )?interview|guaranteed (job|selection|placement)|100\s*%\s*(job|selection|guaranteed)|instant (job|hiring|joining|selection)|selected without/i],
  [20,'md','Easy money from home','Paid tasks, liking videos, data entry from your phone or "investment" jobs are usually scams.',/(earn|income|kamai|kamayen)[^.\n]{0,40}(daily|per day|from home|from mobile|ghar baith)|like (videos|posts|pages)|task[- ]based|online (typing|data entry)|copy[- ]paste|part[- ]time[^.\n]{0,30}(earn|income)|investment (required|plan)|commission only|crypto|binary/i],
  [15,'md','Pay that sounds too good','Very high pay for freshers with no experience is a common hook.',/(rs\.?|pkr)\s*([2-9]\d{2}|[1-9]\d{3})[,\s]?\d{3}\b[^.\n]{0,30}(fresh|no experience|matric|intermediate)|\b(lakh|lac)s?\b[^.\n]{0,25}(month|monthly)[^.\n]{0,40}(fresh|no experience)|(\$|usd)\s*\d{3,}[^.\n]{0,20}(day|week)/i],
  [12,'md','Hurry pressure','"Urgent", "limited seats" or "today only" push you to act before you check.',/\burgent(ly)?\b|limited (seats|slots|posts)|last (date|chance) (is )?today|today only|within 24 ?h(ours)?|hurry/i],
  [10,'md','Personal email or chat-only contact','Real companies usually recruit from a company email or website, not only Gmail, WhatsApp or Telegram.',/@(gmail|yahoo|hotmail|outlook)\.com|\btelegram\b|whats ?app (only|par|pe)|only on whats ?app|contact on whats ?app/i],
  [10,'md','Abroad job through an agent','Overseas jobs through agents often hide fees. Check the agent is licensed by the Bureau of Emigration & Overseas Employment.',/\b(dubai|saudi|ksa|qatar|uae|oman|kuwait|malaysia|europe|abroad|overseas)\b[^.\n]{0,60}\b(agent|visa|ticket|work permit)\b/i]
];
const GOOD=[
  [/https:\/\/(?!(?:forms\.gle|bit\.ly|wa\.me|t\.me|chat\.whatsapp))[a-z0-9.-]+\.[a-z]{2,}/i,'Links to a company website or careers page'],
  [/@(?!(gmail|yahoo|hotmail|outlook)\.)[a-z0-9-]+\.(com|pk|org|net|edu)(\.pk)?\b/i,'Uses a company email address'],
  [/\b(interview|assessment|test|shortlist(ed)?)\b/i,'Mentions an interview or selection process'],
  [/\b(responsibilit|requirement|qualification)/i,'Lists real duties and requirements']
];
function check(text){
  const t=String(text||''),flags=[];let score=0;
  for(const [pts,lvl,title,why,re] of RULES)if(re.test(t)){flags.push({lvl,title,why});score+=pts}
  const good=GOOD.filter(([re])=>re.test(t)).map(g=>g[1]);
  score=Math.max(0,Math.min(100,score-(flags.length?good.length*3:good.length*5)));
  return {score,flags,good};
}
function scamSection(){
  document.querySelectorAll('[data-scam]').forEach(host=>{
    if(host.dataset.done)return;host.dataset.done=1;const k=host.dataset.scam;
    host.innerHTML=`<div class="xk-two xk-scam">
    <div><h2>Got a job offer by message or email? Check it first.</h2>
      <p class="lead">Fake jobs ask for fees, CNIC copies or "registration" money. Paste the message and we look for the warning signs. Nothing you paste leaves your browser.</p>
      <div class="xk-res" id="xkRes-${k}" aria-live="polite"></div></div>
    <div><label for="xkText-${k}">Job message</label><textarea id="xkText-${k}" rows="7" placeholder="Paste the job message, post or email here…"></textarea>
      <div class="row" style="margin-top:12px"><button class="ink" data-xkgo="${k}">Check this job</button><button class="ghost" data-xkask="${k}">Ask the assistant</button></div></div>
  </div>`;
  });
}
document.addEventListener('click',e=>{
  const go=e.target.closest('[data-xkgo]'),ask=e.target.closest('[data-xkask]');if(!go&&!ask)return;
  const k=(go||ask).dataset.xkgo||(go||ask).dataset.xkask,v=$('#xkText-'+k).value.trim();
  if(v.length<20){P.toast('Paste the whole job message first');return}
  if(ask){window.AGENT?.send('Is this job offer real or a scam? Check it carefully for warning signs (fees, CNIC or bank requests, no interview, unrealistic pay, personal email, pressure), tell me what to verify and what to do next.\n\n---\n'+v.slice(0,4000));return}
  const r=check(v),lvl=r.score>=45?['Looks like a scam','#e5484d','Do not pay anything or send documents. Report the number or page, and warn your friends.']:r.score>=20?['Be careful','#f5a524','Check the company yourself: find its official website and call its office before sharing anything.']:['No common scam signs found','#30a46c','That is a good sign, but still check the company is real before you share documents.'];
  $('#xkRes-'+k).innerHTML=`<p class="eyebrow">Risk ${r.score}/100</p><p class="xk-verdict" style="color:${lvl[1]}">${lvl[0]}</p><div class="xk-meter"><i style="width:${Math.max(4,r.score)}%;background:${lvl[1]}"></i></div>
    <ul class="xk-flags">${r.flags.map(f=>`<li class="xk-${f.lvl}"><b>${esc(f.title)}</b><span>${esc(f.why)}</span></li>`).join('')}${r.good.map(g=>`<li class="xk-ok"><b>${esc(g)}</b><span>A sign of a real employer.</span></li>`).join('')}</ul>
    <p class="xk-tip">${lvl[2]}</p>`;
});

/* ---------- 2. Apply kit + share on every open job (phone share sheet, or copy the text) ---------- */
function jobButtons(){
  document.querySelectorAll('.job [data-act="prep"]').forEach(b=>{
    const side=b.parentElement,id=b.dataset.id;if(side.querySelector('.xk-kit'))return;
    const j=P.jobs.find(x=>x.id===id);if(!j)return;
    const kit=document.createElement('button');kit.className='sm ghost xk-kit';kit.dataset.xk='kit';kit.dataset.id=id;kit.textContent='Apply kit';
    kit.title='Fit check, tailored cover letter and likely interview questions for this job';
    const share=document.createElement('button');share.className='sm ghost xk-wa';share.dataset.xk='share';
    const msg=`Job: ${j.title}${j.company?' at '+j.company:''}${j.city?', '+j.city:''}${j.deadline?'. Apply by '+P.fmt(j.deadline):''}. Get ready for it with Placement Institute: ${location.origin}/jobs`;
    share.dataset.msg=msg;share.textContent='Share';share.setAttribute('aria-label','Share this job');
    side.append(kit,share);
  });
}
document.addEventListener('click',async e=>{
  const s=e.target.closest('[data-xk="share"]');if(s){e.preventDefault();const text=s.dataset.msg;
    if(navigator.share){try{await navigator.share({title:'Job opening',text})}catch(err){}return}
    try{await navigator.clipboard.writeText(text);P.toast('Job details copied. Paste them to share.')}catch(err){P.toast('Copy was blocked')}return}
  const b=e.target.closest('[data-xk="kit"]');if(!b)return;e.preventDefault();
  const j=P.jobs.find(x=>x.id===b.dataset.id);if(!j)return;
  window.AGENT?.send(`Make my apply kit for "${j.title}" at ${j.company||'this company'} (job id ${j.id}). First ask me, all at once, for anything you don't know about me yet. Then: 1) check my fit with save_job_fit, 2) write a cover letter for this exact job with make_document, 3) list 5 interview questions they are likely to ask, and offer to start a practice interview for this role.`);
});

/* ---------- 3. Talent pool: students choose to be found by companies ---------- */
const vid=(()=>{try{return localStorage.getItem('pi-visitor')||''}catch(e){return ''}})();
const api=async(path,opts={})=>{const r=await fetch(path,{...opts,headers:{'Content-Type':'application/json','X-Visitor-Id':vid}});if(!r.ok){let b={};try{b=await r.json()}catch(e){}throw Object.assign(new Error(b.error||'HTTP '+r.status),{status:r.status})}return r.status===204?null:r.json()};
const profile=()=>{try{return JSON.parse(localStorage.getItem('pi-profile')||'null')||{}}catch(e){return {}}};
const readiness=p=>{const v=Object.values(p.scores||{}).filter(x=>typeof x==='number');return v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length):null};
let pool={state:'loading',me:null};
async function poolLoad(){
  try{pool={state:'ok',me:await api('/api/me/talent')}}catch(e){pool={state:e.status===404||e.status===405||!e.status?'offline':'ok',me:null}}
  if(pool.state!=='ok')pool.state='offline';
  poolDraw();
}
function poolDraw(){
  let box=$('#xkPool');
  if(!box){const me=$('#meApp');if(!me)return;me.closest('section').insertAdjacentHTML('afterend','<section style="padding-top:0"><div class="wrap"><div class="xk-box xk-pool" id="xkPool"></div></div></section>');box=$('#xkPool')}
  const p=profile(),a=p.about||{},m=pool.me,r=readiness(p);
  const v=k=>esc(m?.[k]??a[k]??'');
  const head=`<p class="eyebrow">Talent pool · Let companies find you</p>`;
  if(pool.state==='loading'){box.innerHTML=head+'<p class="small">Loading…</p>';return}
  if(pool.state==='offline'){box.innerHTML=head+`<h2>Get matched to jobs automatically</h2><p class="small">Join our talent pool and our team matches you to new jobs as companies share them. Companies see your skills, never your name or number, until you agree to an introduction. The talent pool opens soon on this site. Until then, <a href="/apply">apply here</a>.</p>`;return}
  const fieldOpts=P.FIELDS.map(f=>`<option ${f===(m?.field||a.field)?'selected':''}>${esc(f)}</option>`).join('');
  box.innerHTML=head+(m?`<div class="cp-h"><h2>You're in the talent pool <span class="xk-badge">✓ Active</span></h2></div><p class="small">Companies see you as <span class="xk-code">${esc(m.code)}</span>: your field, degree, skills, city and readiness score. Our team contacts you before sharing your name or number with anyone.</p>`
    :`<h2>Get matched to jobs automatically</h2><p class="small">Join and our team's Ops Bot matches you to every new job that fits. Companies see an anonymous code with your skills, never your name or number, until you agree to an introduction.</p>`)+
  `<form id="xkPoolForm"><div class="xk-grid">
    <label>Full name<input name="name" required value="${v('name')}" autocomplete="name"></label>
    <label>Email and phone <small>(only our team sees this)</small><input name="contact" required value="${esc(m?.contact||'')}" placeholder="e.g. sara@example.com, 0300 1234567"></label>
    <label>Career field<select name="field"><option value="">Choose…</option>${fieldOpts}</select></label>
    <label>Degree<input name="degree" value="${v('degree')}" placeholder="e.g. BS Accounting & Finance"></label>
    <label>University<input name="university" value="${v('university')}" list="unilist"></label>
    <label>City<input name="city" value="${v('city')}"></label>
    <label>Job you want<input name="target_role" value="${v('target_role')}" placeholder="e.g. Junior accountant"></label>
    <label>Available<select name="availability">${['Immediately','Within a month','After my degree','Internship only','Part-time only'].map(o=>`<option ${o===m?.availability?'selected':''}>${o}</option>`).join('')}</select></label>
    <label class="xk-full">Skills and tools<input name="skills" value="${v('skills')}" placeholder="e.g. Excel, QuickBooks, English and Urdu, customer service"></label>
  </div>
  <input type="hidden" name="stage" value="${v('stage')}"><input type="hidden" name="languages" value="${v('languages')}">
  <p class="small" style="margin-top:12px">Readiness score shared: <b>${r??'not checked yet'}</b>${r==null?' · <a href="/my-career" data-ask="Start my readiness check.">take the readiness check</a> to stand out':''}</p>
  <label class="xk-consent"><input type="checkbox" name="consent" required ${m?'checked':''}> I agree that Placement Institute keeps these details and shares them anonymously with hiring companies. I can leave at any time.</label>
  <div class="row"><button>${m?'Update my details':'Join the talent pool'}</button>${m?'<button type="button" class="ghost" id="xkLeave">Leave the talent pool</button>':''}</div></form>`;
  $('#xkPoolForm').onsubmit=async e=>{
    e.preventDefault();const f=Object.fromEntries(new FormData(e.target));for(const k in f)f[k]=String(f[k]).trim();
    try{pool.me=await api('/api/me/talent',{method:'PUT',body:JSON.stringify({...f,consent:true,readiness:r})});poolDraw();P.toast(m?'Details updated':'You joined the talent pool')}catch(err){P.toast('Could not save: '+err.message)}
  };
  const leave=$('#xkLeave');if(leave)leave.onclick=async()=>{if(!confirm('Leave the talent pool? Your details are deleted.'))return;try{await api('/api/me/talent',{method:'DELETE'});pool.me=null;poolDraw();P.toast('You left the talent pool. Your details were deleted.')}catch(err){P.toast('Could not remove: '+err.message)}};
}

/* ---------- wiring ---------- */
scamSection();jobButtons();
new MutationObserver(()=>{jobButtons();if(!$('#xkPool')&&$('#meApp'))poolDraw()}).observe($('main'),{childList:true,subtree:true});
poolLoad();
}
