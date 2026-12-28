{
const FIELDS=['Business & Marketing','Accounting & Finance','HR & Administration','Computing & IT','Engineering','Medicine & Health','Pharmacy','Law','Education','Media, Design & Arts','Architecture & Planning','Agriculture, Food & Veterinary','Sciences & Research','Social Sciences & Psychology','Languages & Islamic Studies','Tourism & Hospitality','Supply chain & Operations'];
const PATH=[['Apply','Any time, any discipline'],['Assessment','Where you stand today'],['Learn','Eight weeks of training'],['Practise','Projects and mock interviews'],['Readiness check','Score, CV and portfolio'],['Matched','With companies that fit you'],['Hired','Internship or job']];
const MODS=[
  {name:'Workplace foundations',weeks:'Weeks 1–2',topics:['Choosing a direction and target companies','Professional email and messaging','Excel, Google Workspace and everyday tools','How companies and teams work'],hands:'A personal career plan with three to five companies you want to work for.',leave:'A clear goal and the basic tools every office expects.'},
  {name:'Skills for your field',weeks:'Weeks 3–4',topics:['The practical skills employers in your field ask for','Industry tools and software','Case studies from real companies','Talks by people working in the field'],hands:'A mini project solving a real problem from your field.',leave:'A portfolio piece and the vocabulary of your industry.'},
  {name:'Personal brand and job search',weeks:'Weeks 5–6',topics:['CV built with our team','Cover letters for specific roles','LinkedIn profile and networking','Finding and judging opportunities'],hands:'Applications prepared for the companies on your list.',leave:'A finished CV, LinkedIn profile and portfolio.'},
  {name:'Interviews and placement',weeks:'Weeks 7–8',topics:['Common and field-specific interview questions','Scored mock interviews with feedback','Salary, offers and first-week expectations','Meeting partner companies'],hands:'A readiness check, then interviews with matched companies.',leave:'A certificate of completion and introductions to companies that are hiring.'}
];
/* every page has a real address */
const ROUTES={home:'/',students:'/students',companies:'/recruiters',universities:'/universities',jobs:'/jobs',stories:'/stories',about:'/about',contact:'/apply',me:'/my-career'};
const TITLES={home:'gradnudge | Get job-ready in two months',students:'For students | gradnudge',companies:'For recruiters | gradnudge',universities:'Universities | gradnudge',jobs:'Open jobs | gradnudge',stories:'Stories | gradnudge',about:'About us | gradnudge',contact:'Apply | gradnudge',me:'My career | gradnudge'};
const PAGES=Object.keys(ROUTES);
const ALIAS={apply:'contact',recruiters:'companies','my-career':'me'};
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const seed=window.SITE_DATA||{};
let db=null,ready=false,companies=[],jobs=[],stories=[],batches=[],trainers=[],contact={};

/* ---------- the lit staircase: eight steps, one per week, climbing to an open door ---------- */
const mix=(a,b,t)=>{const p=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),A=p(a),B=p(b);return '#'+A.map((v,i)=>Math.round(v+(B[i]-v)*t).toString(16).padStart(2,'0')).join('')};
const TOPS=['#ffe8db','#ffd6bd','#ffc29f','#ffb184','#ff9d63','#ff8a45','#ff7a2e','#ff6b1a'];
function stairs(mini){
  const u=46,c=.866,s=.5,W=2.3,D=1,H=.78,N=8,ox=30,oy=Math.ceil((N*D*s+N*H+2.6)*u)+20;
  const P=(x,y,z)=>[(ox+(x-y)*c*u).toFixed(1),(oy+(x+y)*s*u-z*u).toFixed(1)].join(',');
  const poly=(pts,fill,cls='')=>`<polygon ${cls?`class="${cls}" `:''}points="${pts.map(p=>P(...p)).join(' ')}" fill="${fill}"/>`;
  let g='';
  for(let i=N-1;i>=0;i--){
    const y0=-i*D,y1=-(i+1)*D,z=(i+1)*H,top=TOPS[i];
    const riser=mix(top,'#7a2c06',.28),side=mix(top,'#2a1206',.55);
    g+=`<g class="st" data-i="${i}">`+
      poly([[W,y0,0],[W,y0,z],[W,y1,z],[W,y1,0]],side)+
      poly([[0,y0,i*H],[W,y0,i*H],[W,y0,z],[0,y0,z]],riser)+
      poly([[0,y0,z],[W,y0,z],[W,y1,z],[0,y1,z]],top)+
      `<line x1="${P(0,y0,z).split(',')[0]}" y1="${P(0,y0,z).split(',')[1]}" x2="${P(W,y0,z).split(',')[0]}" y2="${P(W,y0,z).split(',')[1]}" stroke="#fff" stroke-opacity=".55" stroke-width="1.5"/>`+
      (mini?'':(()=>{const [tx,ty]=P(W*.5,y0,i*H+H*.5).split(',').map(Number);return `<text class="num" transform="matrix(${c} ${s} 0 1 ${tx-9} ${ty+8})" fill="${i<3?'#7a2c06':'#2a1206'}" fill-opacity=".8">${i+1}</text>`})())+
      `</g>`;
  }
  /* door at the top: frame, light pouring out, leaf swung open */
  const yb=-N*D,zb=N*H,dx0=.55,dx1=1.75,dh=2.3;
  const [gx,gy]=P((dx0+dx1)/2,yb,zb+dh*.55).split(',').map(Number);
  const glow=`<circle class="halo" cx="${gx}" cy="${gy}" r="${u*2.8}" fill="url(#pi-glow)"/>`;
  const door=`<g class="door">`+
    poly([[dx0-.14,yb,zb],[dx1+.14,yb,zb],[dx1+.14,yb,zb+dh+.14],[dx0-.14,yb,zb+dh+.14]],'#2a1206')+
    poly([[dx0,yb,zb],[dx1,yb,zb],[dx1,yb,zb+dh],[dx0,yb,zb+dh]],'url(#pi-light)')+
    poly([[dx1,yb,zb],[dx1-.32,yb+1.05,zb],[dx1-.32,yb+1.05,zb+dh],[dx1,yb,zb+dh]],'#fff')+
    poly([[dx1-.32,yb+1.05,zb],[dx1-.32,yb+1.05,zb+dh],[dx1-.36,yb+1.0,zb+dh],[dx1-.36,yb+1.0,zb]],'#ff6b1a')+`</g>`;
  const vw=Math.ceil(ox+(W+N*D)*c*u+30),vh=Math.ceil(oy+W*s*u+10);
  return `<svg viewBox="0 0 ${vw} ${vh}" aria-hidden="true">${glow}${g}${door}</svg>`;
}
document.body.insertAdjacentHTML('afterbegin','<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs><radialGradient id="pi-glow"><stop offset="0" stop-color="#ff8a45" stop-opacity=".6"/><stop offset=".55" stop-color="#ff6b1a" stop-opacity=".18"/><stop offset="1" stop-color="#ff6b1a" stop-opacity="0"/></radialGradient><linearGradient id="pi-light" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#ffd2b0"/></linearGradient></defs></svg>');
$$('[data-stairs]').forEach(el=>el.innerHTML=stairs(el.dataset.stairs==='mini'));

/* the four modules light up their two steps */
const modbar=$('#modbar');
if(modbar){
  modbar.innerHTML=MODS.map((m,i)=>`<button type="button" aria-pressed="false" data-mod="${i}"><small>${m.weeks}</small><b>${esc(m.name)}</b></button>`).join('');
  const hs=$('[data-stairs="hero"]');
  const pick=i=>{
    $$('#modbar button').forEach((b,k)=>b.setAttribute('aria-pressed',k===i));
    hs.classList.toggle('pick',i>=0);
    hs.querySelectorAll('.st').forEach(s=>s.classList.toggle('lit',i>=0&&Math.floor(+s.dataset.i/2)===i));
  };
  modbar.addEventListener('click',e=>{const b=e.target.closest('[data-mod]');if(!b)return;const i=+b.dataset.mod;pick(b.getAttribute('aria-pressed')==='true'?-1:i)});
  modbar.addEventListener('pointerover',e=>{const b=e.target.closest('[data-mod]');if(b&&!modbar.querySelector('[aria-pressed=true]')){hs.classList.add('pick');hs.querySelectorAll('.st').forEach(s=>s.classList.toggle('lit',Math.floor(+s.dataset.i/2)===+b.dataset.mod))}});
  modbar.addEventListener('pointerleave',()=>{if(!modbar.querySelector('[aria-pressed=true]'))pick(-1)});
}

/* ticker of career fields */
{const list=FIELDS.concat(['Any university','Any discipline','Two months']),one=list.map(n=>`<span>${esc(n)}</span>`).join('');const mq=$('#mq');if(mq)mq.innerHTML=one+one}

/* ---------- coach demo (example data, clearly labelled) ---------- */
const COACH=[
  ['Readiness score','Five questions, six skills scored',()=>`<h3>Your readiness score</h3><p class="ex">Example result</p>
    <div class="donut"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="48" fill="none" stroke="#ffe8db" stroke-width="14"/><circle cx="60" cy="60" r="48" fill="none" stroke="#ff6b1a" stroke-width="14" stroke-dasharray="${(.68*301.6).toFixed(1)} 301.6" transform="rotate(-90 60 60)"/><text x="60" y="62" text-anchor="middle" font-family="Red Hat Display" font-weight="900" font-size="30" fill="#18191b">68</text><text x="60" y="82" text-anchor="middle" font-size="11" fill="#5b5f66">out of 100</text></svg><p>Six skills scored from your answers, each with the next step to take.</p></div>
    <div class="bars">${[['CV and profile',75],['Interviews',55,1],['Communication',70],['Field skills',80],['Workplace habits',72],['Job search',56,1]].map(([n,v,o])=>`<div><span>${n}</span><i style="--v:${v}%${o?';--c:#ff6b1a':''}"></i><b>${v}</b></div>`).join('')}</div>
    <p class="note"><b>Start here:</b> interviews and job search are holding you back the most.</p>`],
  ['Mock interviews','Answer out loud, get feedback',()=>`<h3>Mock interview</h3><p class="ex">Example question and feedback</p><div class="qa"><p class="q">"Tell me about a time you solved a problem under pressure."</p><p class="a">You answered in 1 minute 40 seconds.</p><div class="s"><b>7/10</b><p><b>Good:</b> a clear situation and result.<br><b>Improve:</b> say what you did yourself, and add a number to the result.</p></div><p class="note">Every answer gets a score and a stronger version you can practise.</p></div><button class="btn sm" data-cp="room">Start a practice interview</button>`],
  ['CV and cover letter','Built for the job you want',()=>`<h3>CV studio</h3><p class="ex">Example layout</p><div class="cv"><h4>Your name</h4><p>BS Civil Engineering · Lahore · your phone · your email</p><h5>Profile</h5><p>Two lines on who you are and the job you want.</p><h5>Projects</h5><p>Your mini project from weeks 3–4, with the result.</p><h5>Skills</h5><p>AutoCAD, Excel, site reports, English and Urdu</p></div><p class="note">Then a cover letter written for each job you apply to.</p>`],
  ['Eight-week plan','Tasks built around you',()=>`<h3>Your eight-week plan</h3><p class="ex">Example plan</p><ul class="plan">${[['Week 1','Pick three target companies',1],['Week 2','Rewrite your LinkedIn headline',1],['Week 3','Start your mini project',0],['Week 5','Finish your CV with our team',0],['Week 7','Two scored mock interviews',0]].map(([w,t,d])=>`<li class="${d?'done':''}"><i></i><small>${w}</small><span>${t}</span></li>`).join('')}</ul><p class="note">Tick tasks off as you go. Your progress stays private to you.</p>`]
];
const ctabs=$('#ctabs');
if(ctabs){
  ctabs.innerHTML=COACH.map(([t,s],i)=>`<button role="tab" id="ct${i}" aria-controls="cpanel" data-coach="${i}"><b>${t}</b><span>${s}</span></button>`).join('');
  const show=i=>{$$('#ctabs button').forEach((b,k)=>{b.setAttribute('aria-selected',k===i);b.tabIndex=k===i?0:-1});$('#cpanel').setAttribute('aria-labelledby','ct'+i);$('#cpanel').innerHTML=COACH[i][2]()};
  ctabs.addEventListener('click',e=>{const b=e.target.closest('[data-coach]');if(b)show(+b.dataset.coach)});
  show(0);
}

/* ---------- students page ---------- */
const BAR=['#ffe8db','#ffd0b3','#ffb184','#ff8f4d','#ff6b1a','#b03f00','#18191b'];
$('#climb').innerHTML=PATH.map(([a,b],i)=>`<li style="--c:${BAR[i]}"><small>Step ${i+1}</small><b>${a}</b><span>${b}</span></li>`).join('');
const opts=FIELDS.map(f=>`<option>${esc(f)}</option>`).join('');
$('#j_field').innerHTML=opts;$('#h_field').innerHTML=opts;$('#jf').innerHTML+=opts;
$('#fields').innerHTML=FIELDS.map(f=>`<button data-act="field" data-id="${esc(f)}">${esc(f)}</button>`).join('');
$('#modTabs').innerHTML=MODS.map((m,i)=>`<button role="tab" id="m${i}" aria-controls="modPanel" data-act="mod" data-id="${i}">${m.weeks}</button>`).join('');
function showMod(i){
  const m=MODS[i];
  $$('#modTabs button').forEach((b,k)=>{b.setAttribute('aria-selected',k===i);b.tabIndex=k===i?0:-1});
  $('#modPanel').setAttribute('aria-labelledby','m'+i);
  $('#modPanel').innerHTML=`<div><p class="wk">${m.weeks}</p><h3>${m.name}</h3><dl><div><dt>Hands-on</dt><dd>${m.hands}</dd></div><div><dt>You leave with</dt><dd>${m.leave}</dd></div></dl></div><ul>${m.topics.map(t=>`<li>${t}</li>`).join('')}</ul>`;
}
showMod(0);
document.addEventListener('keydown',e=>{
  const t=e.target.closest('[role=tab]');if(!t)return;
  const step={ArrowDown:1,ArrowRight:1,ArrowUp:-1,ArrowLeft:-1}[e.key];if(!step)return;
  e.preventDefault();const all=[...t.parentElement.children],n=all[(all.indexOf(t)+step+all.length)%all.length];n.focus();n.click();
});

/* ---------- universities ---------- */
const UNIS=[];{let region='';for(const l of UDIR.split('\n')){if(l[0]==='#'){region=l.slice(1).trim();continue}const [name,city,sector,disc]=l.split('|');if(name)UNIS.push({name,city,sector,region,disc})}}
const REGIONS=[...new Set(UNIS.map(u=>u.region))];
$('#ur').innerHTML+=REGIONS.map(r=>`<option>${esc(r)}</option>`).join('');
$('#unilist').innerHTML=UNIS.map(u=>`<option value="${esc(u.name)}">`).join('');
$('#uCount').textContent=`We list ${UNIS.length} universities in ${REGIONS.length} regions of Pakistan, and any other is welcome too.`;
$$('[data-unis]').forEach(e=>e.textContent=UNIS.length);
$$('[data-regions]').forEach(e=>e.innerHTML=REGIONS.map(r=>`<button type="button" aria-pressed="false" data-act="region" data-id="${esc(r)}"><b>${UNIS.filter(u=>u.region===r).length}</b>${esc(r)}</button>`).join(''));
let uAll=false;
function drawUnis(){
  const q=$('#uq').value.trim().toLowerCase(),r=$('#ur').value,full=q||r||uAll;
  const hit=UNIS.filter(u=>(!r||u.region===r)&&(!q||(u.name+' '+u.city+' '+u.disc).toLowerCase().includes(q)));
  const show=full?hit:hit.slice(0,12);
  let html='',last='';
  for(const u of show){
    if(full&&u.region!==last){html+=`<h3 class="reg">${esc(u.region)}</h3>`;last=u.region}
    html+=`<div class="uni"><b>${esc(u.name)}</b><small>${[u.city,u.sector].filter(Boolean).map(esc).join(', ')}</small><span>${esc(u.disc)}</span></div>`;
  }
  $('#ulist').innerHTML=html||'<div class="empty"><h3>No match</h3><p>Your university can still join. Type its name in the application form.</p><a class="btn" href="/apply" data-tab="join">Apply now</a></div>';
  $('#uMore').textContent=hit.length?`Showing ${show.length} of ${UNIS.length} universities`:'';
  $('#uAll').hidden=show.length===hit.length;
  $$('[data-regions] button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.id===r));
}
$('#uq').addEventListener('input',drawUnis);$('#ur').addEventListener('change',drawUnis);drawUnis();

/* ---------- companies, jobs, stories ---------- */
const initials=n=>String(n||'?').split(/\s+/).filter(w=>/^[\p{L}\d]/u.test(w)).slice(0,2).map(w=>w[0].toUpperCase()).join('');
const https=u=>/^https:\/\//.test(u||'')?u:'';
const real=l=>l.filter(x=>!x.sample);
/* Sample listings (samples.js): shown, clearly labelled, only while no real company or job has been added */
const SAMPLE=window.GN_SAMPLES||{companies:[],jobs:[]};
const SAMPLE_NOTE=w=>`<p class="sample-note" role="note"><b>Sample listings.</b> These ${w} are examples to show how this page works; the names are invented. Real partner ${w} appear here as they join.</p>`;
const sampleTag='<span class="sample-tag">Sample</span>';
const wait='<p class="small">Loading…</p>';
function drawCos(){
  for(const el of $$('[data-cos]')){
    const demo=ready&&!companies.length&&SAMPLE.companies.length,show=(demo?SAMPLE.companies:companies).slice(0,+el.dataset.cos);
    el.innerHTML=!ready?wait:!show.length?'<div class="empty"><h3>Our first partner companies are joining now</h3><p>They will be listed here once they agree. Hiring? You can already send us a talent request.</p><a class="btn" href="/apply" data-tab="hire">Request talent</a></div>':
    (demo?SAMPLE_NOTE('companies'):'')+show.map(c=>`<div class="co${demo?' is-sample':''}"><span class="av" aria-hidden="true">${esc(initials(c.name))}</span><h3>${esc(c.name)}${demo?' '+sampleTag:''}</h3><small>${[c.industry,c.city].filter(Boolean).map(esc).join(', ')}</small>${c.roles?`<p>Hires for: ${esc(c.roles)}</p>`:''}${https(c.site)?`<a href="${esc(c.site)}" target="_blank" rel="noopener">Website</a>`:''}${demo?'':`<button class="sm ghost adm" data-act="delco" data-id="${esc(c.id)}">Remove</button>`}</div>`).join('');
  }
}
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const isDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'');
const fmt=d=>isDate(d)?new Date(d+'T00:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):d||'';
const closed=j=>isDate(j.deadline)&&j.deadline<today();
const jobRow=j=>`<article class="job${j.sample?' is-sample':''}"><div><h3>${esc(j.title)}${j.sample?' '+sampleTag:''}</h3><p class="meta">${[j.company,j.city,j.type||'Job'].filter(Boolean).map(esc).join(', ')}</p>${j.disciplines?`<p class="more">For: ${esc(j.disciplines)}</p>`:''}${j.details||j.via||https(j.link)?`<details><summary>Job details</summary>${j.details?`<p>${esc(j.details)}</p>`:''}${j.via?`<p>Shared with: ${esc(j.via)}</p>`:''}${https(j.link)?`<p><a href="${esc(j.link)}" target="_blank" rel="noopener">Company's job post</a></p>`:''}</details>`:''}</div><div class="side">${j.deadline?`<div class="dl">${closed(j)?'Closed':'Apply by'}<b>${esc(fmt(j.deadline))}</b></div>`:''}${closed(j)?'':`<button class="sm" data-act="prep" data-id="${esc(j.id)}">Get ready for this job</button>`}${j.sample?'':`<button class="sm ghost adm" data-act="deljob" data-id="${esc(j.id)}">Remove</button>`}</div></article>`;
const byDate=(a,b)=>(closed(a)-closed(b))||String(a.deadline||'9999').localeCompare(String(b.deadline||'9999'));
function drawJobs(){
  const none='<div class="empty"><h3>New openings are posted here</h3><p>When companies share jobs and internships with universities, you\'ll find them on this page. Until then, apply to the program and tell us the job you want.</p><a class="btn" href="/apply" data-tab="join">Apply now</a></div>';
  const q=$('#jq').value.trim().toLowerCase(),f=$('#jf').value,t=$('#jt').value;
  const demo=ready&&!jobs.length&&SAMPLE.jobs.length,base=demo?SAMPLE.jobs.map(j=>({...j,sample:true})):jobs;
  const hit=base.filter(j=>(!f||j.field===f)&&(!t||j.type===t)&&(!q||[j.title,j.company,j.city,j.disciplines,j.field,j.details].join(' ').toLowerCase().includes(q))).sort(byDate);
  $('#jMsg').textContent=ready&&hit.length?`${hit.length} ${demo?'sample ':''}${hit.length===1?'opening':'openings'}`:'';
  $('#jlist').innerHTML=!ready?wait:!base.length?none:demo&&hit.length?SAMPLE_NOTE('jobs')+hit.map(jobRow).join(''):!hit.length?'<div class="empty"><h3>No jobs match</h3><p>Try another field or search, or apply anyway and tell us the job you want.</p><a class="btn" href="/apply" data-tab="join">Apply now</a></div>':hit.map(jobRow).join('');
}
for(const [id,ev] of [['jq','input'],['jf','change'],['jt','change']])$('#'+id).addEventListener(ev,drawJobs);
function drawStories(){
  /* Stories stay hidden until there is a real one */
  $$('[data-if-stories]').forEach(e=>e.hidden=!stories.length);
  for(const el of $$('[data-stories]')){
    el.innerHTML=!ready?wait:!stories.length?'<div class="empty"><h3>Our first stories are on the way</h3><p>Stories from graduates of the program will be shared here once they are placed.</p></div>':
    stories.map(s=>`<article class="story"><blockquote>${esc(s.quote)}</blockquote><div><b>${esc(s.name)}</b><small>${[s.discipline,s.university].filter(Boolean).map(esc).join(', ')}</small>${s.company?`<small>Hired at ${esc(s.company)}${s.role?' as '+esc(s.role):''}</small>`:''}${s.batch?`<small>${esc(s.batch)}</small>`:''}</div><button class="sm ghost adm" data-act="delst" data-id="${esc(s.id)}">Remove</button></article>`).join('');
  }
}
const waNum=p=>{let d=String(p||'').replace(/\D/g,'');if(d.startsWith('00'))d=d.slice(2);else if(d[0]==='0')d='92'+d.slice(1);return d.length>9?d:''};
function drawContact(){
  const ph=t=>`<span class="cline"><span class="ph-x">${t}</span></span>`;
  const where=[contact.address,contact.city].filter(Boolean).join(', ');
  $('#contactFoot').innerHTML=
    (contact.email?`<a class="cline" href="mailto:${esc(contact.email)}">${esc(contact.email)}</a>`:ph('[EMAIL]'))+
    (where?`<span class="cline">${esc(where)}</span>`:ph('[STREET ADDRESS, CITY]'))+
    (contact.phone?`<a class="cline" href="tel:${esc(contact.phone.replace(/[^\d+]/g,''))}">${esc(contact.phone)}</a>`:'')+
    (contact.hours?`<span class="cline">${esc(contact.hours)}</span>`:'');
  $('#contactTop').innerHTML=contact.email?`Or email us: <a href="mailto:${esc(contact.email)}">${esc(contact.email)}</a>`:'';
  drawFacts();
  if(lastMsg&&!lastMsg.sent)drawSend();
}
/* fee, next start and place come from the admin dashboard (Website settings and Batches) */
const nextBatch=()=>batches.filter(b=>b.status==='Open'&&(!isDate(b.start)||b.start>=today())).sort((a,b)=>String(a.start||'9').localeCompare(String(b.start||'9')))[0];
function drawFacts(){
  const ph=t=>`<span class="ph-x">${t}</span>`,nb=nextBatch(),where=[contact.address,contact.city].filter(Boolean).join(', ');
  const set=(id,html)=>{const e=document.getElementById(id);if(e&&e.innerHTML!==html)e.innerHTML=html};
  set('factFee',contact.fee?esc(contact.fee)+(contact.feeNote?`<small style="display:block;font-weight:500">${esc(contact.feeNote)}</small>`:''):ph('[PROGRAM FEE]'));
  set('factStart',contact.nextStart?esc(contact.nextStart):nb&&nb.start?esc(fmt(nb.start))+(nb.name?`<small style="display:block;font-weight:500">${esc(nb.name)}</small>`:''):ph('[START DATE]'));
  set('factWhere',contact.mode?esc(contact.mode):where?esc(where)+' and online':ph('[ADDRESS, CITY]')+' and online');
}
function drawTrainers(){
  const el=$('#trainerList');if(!el||!trainers.length)return;
  el.innerHTML=trainers.slice().sort((a,b)=>(+a.order||99)-(+b.order||99)).map(t=>`<div>${https(t.photo)?`<img class="photo sm" src="${esc(t.photo)}" alt="${esc(t.name)}" loading="lazy" style="object-fit:cover">`:`<div class="photo sm" role="img" aria-label="Space for a photo of ${esc(t.name)}"><span>${esc(initials(t.name))}</span></div>`}<h3>${esc(t.name)}</h3>${t.role?`<p>${esc(t.role)}</p>`:''}${t.bio?`<p class="small">${esc(t.bio)}</p>`:''}${https(t.linkedin)?`<a href="${esc(t.linkedin)}" target="_blank" rel="noopener">LinkedIn</a>`:''}</div>`).join('');
}
const drawAll=()=>{drawCos();drawJobs();drawStories();drawContact();drawTrainers()};

/* ---------- forms: sent straight to the team ---------- */
let lastMsg=null;
function tab(k){
  $$('.tabs button').forEach(b=>{const on=b.dataset.tab===k;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1});
  for(const f of $$('form[data-f]'))f.hidden=f.dataset.f!==k;
  if(lastMsg&&lastMsg.kind!==k){lastMsg=null;$('#out').hidden=true}
}
const FORMS={
  join:['Application: career readiness program','j_name','j_phone',[['Name','j_name'],['Phone','j_phone'],['Email','j_email'],['City','j_city'],['University','j_uni'],['Degree or discipline','j_deg'],['Where I am now','j_stage'],['Field I want to work in','j_field'],['Job I want to get ready for','j_job'],["Companies I'd like to work for",'j_cos']]],
  hire:['Talent request','h_name','h_phone',[['Company','h_co'],['Contact','h_name'],['Phone','h_phone'],['Email','h_email'],['Role','h_role'],['Career field','h_field'],['Number of people','h_count'],['City','h_city'],['Notes','h_note']]],
  uni:['University partnership','u_name','u_phone',[['University','u_uni'],['City','u_city'],['Contact','u_name'],['Role','u_role'],['Phone','u_phone'],['Email','u_email'],['Notes','u_note']]]
};
const WHO={join:'student',hire:'company',uni:'university'};
/* form inputs -> application fields (same names as the admin dashboard) */
const MAP={join:{j_name:'name',j_phone:'phone',j_email:'email',j_city:'city',j_uni:'university',j_deg:'degree',j_stage:'stage',j_field:'field',j_job:'job',j_cos:'companies'},
  hire:{h_co:'company',h_name:'name',h_phone:'phone',h_email:'email',h_role:'role',h_field:'field',h_count:'count',h_city:'city',h_note:'notes'},
  uni:{u_uni:'university',u_city:'city',u_name:'name',u_role:'role',u_phone:'phone',u_email:'email',u_note:'notes'}};
function drawSend(){
  const t=encodeURIComponent(lastMsg.text),b=[];
  if(contact.email)b.push(`<a class="btn" href="mailto:${esc(contact.email)}?subject=${encodeURIComponent(lastMsg.title)}&body=${t}">Send by email</a>`);
  b.push(`<button class="${b.length?'ghost':''}" data-act="copy">Copy text</button>`);
  $('#send').innerHTML=b.join('');
  $('#sendNote').textContent=contact.email?'It is not sent until you press send in your email app.':'Copy your message and keep it: our email address will be added here soon.';
}
const vid=()=>{try{return localStorage.getItem('pi-visitor')||''}catch(e){return ''}};
async function toServer(m){
  const r=await fetch('/api/apply',{method:'POST',headers:{'Content-Type':'application/json','X-Visitor-Id':vid()},body:JSON.stringify({kind:m.kind,fields:m.fields})});
  if(!r.ok){let b={};try{b=await r.json()}catch(e){}throw Object.assign(new Error(b.error||'save failed'),{status:r.status})}
}
async function toNetlify(m){
  const f=m.fields||{},body=new URLSearchParams({'form-name':'apply',kind:m.title,name:m.name,contact:[f.email,f.phone].filter(Boolean).join(' · ')||m.contact,message:m.text});
  const r=await fetch('/',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body});if(!r.ok)throw new Error('form failed');
}
document.addEventListener('submit',async e=>{
  const k=e.target.dataset.f;if(!k)return;e.preventDefault();
  const [title,nameId,phoneId,rows]=FORMS[k],btn=e.target.querySelector('button:not([type=button])');
  const text=title+'\n\n'+rows.map(([l,id])=>[l,$('#'+id).value.trim()]).filter(r=>r[1]).map(r=>r.join(': ')).join('\n');
  const fields=Object.fromEntries(Object.entries(MAP[k]).map(([id,f])=>[f,$('#'+id).value.trim()]).filter(r=>r[1]));
  lastMsg={kind:k,title,text,fields,who:WHO[k],name:$('#'+nameId).value.trim(),contact:fields.email||$('#'+phoneId).value.trim()};
  btn.disabled=true;const label=btn.textContent;btn.textContent='Sending…';
  let ok=false,why='';try{await toServer(lastMsg);ok=true;if(!window.PI_DEMO)toNetlify(lastMsg).catch(()=>{})/* the owner's email alert */}catch(err){if(err.status===400||err.status===429)why=err.message;else try{await toNetlify(lastMsg);ok=true}catch(e2){}}
  btn.disabled=false;btn.textContent=label;
  let net=false;if(ok&&window.PI_DEMO){try{await toNetlify(lastMsg);net=true}catch(e3){}}
  lastMsg.sent=ok&&(!window.PI_DEMO||net);$('#out').hidden=false;
  if(ok&&window.PI_DEMO&&!net){
    $('#outTitle').textContent='Saved in this preview';
    $('#outMsg').innerHTML='This preview site has no server yet, so your application is saved only in this browser. You can follow it on <a href="/my-career">My career</a>. To reach our team now, send it by email below.';
    $('#out pre').textContent=text;$('#outFallback').hidden=false;drawSend();e.target.reset();
  }else if(ok){
    $('#outTitle').textContent='Thank you. It reached our team.';
    $('#outMsg').innerHTML='We will reply to '+esc(fields.email||'your email')+' within two working days. You can follow your application on <a href="/my-career">My career</a>.';
    $('#outFallback').hidden=true;e.target.reset();
  }else if(why){
    $('#outTitle').textContent='Please check the form';
    $('#outMsg').textContent=why;$('#outFallback').hidden=true;
  }else{
    $('#outTitle').textContent='We could not send it from here';
    $('#outMsg').textContent='Your details are below. Send them to us another way so nothing is lost.';
    $('#out pre').textContent=text;$('#outFallback').hidden=false;drawSend();
  }
  $('#outTitle').focus({preventScroll:true});$('#out').scrollIntoView({block:'nearest'});
});

/* ---------- pages ---------- */
const BYPATH=Object.fromEntries(Object.entries(ROUTES).map(([k,v])=>[v,k]));
const clean=p=>('/'+String(p||'/').replace(/^\/+|\/+$/g,'').replace(/(^|\/)index\.html$/,'').replace(/\.html$/,'')).replace(/^\/$/,'/');
const pageFromPath=p=>BYPATH[clean(p)]||'home';
function show(page,anchor,focus){
  $$('.page').forEach(p=>p.hidden=p.dataset.page!==page);
  $$('[data-nav]').forEach(a=>{const on=a.dataset.nav===page;a.classList.toggle('on',on);on?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')});
  document.title=TITLES[page];menu(false);dispatchEvent(new CustomEvent('pi:page',{detail:page}));
  const el=anchor&&document.getElementById(anchor);
  if(el&&el.closest('.page')?.dataset.page===page)el.scrollIntoView({behavior:'instant'});
  else{scrollTo({top:0,behavior:'instant'});if(focus)$(`.page[data-page="${page}"] h1`)?.focus({preventScroll:true})}
}
/* old links like /#students or /#apply go to the new addresses */
function legacy(){
  let h='';try{h=decodeURIComponent(location.hash.slice(1))}catch(e){}
  if(!h)return false;
  const n=ALIAS[h]||h;
  if(PAGES.includes(n)){history.replaceState(null,'',ROUTES[n]+location.search);return true}
  const el=document.getElementById(h),pg=el?.closest('.page')?.dataset.page;
  if(pg&&ROUTES[pg]!==clean(location.pathname)){history.replaceState(null,'',ROUTES[pg]+location.search+'#'+h);return true}
  return false;
}
function route(focus){legacy();show(pageFromPath(location.pathname),decodeURIComponent(location.hash.slice(1)),focus)}
function go(name){
  const n=ALIAS[name]||name;
  if(PAGES.includes(n)){history.pushState(null,'',ROUTES[n]);show(n,'',true);return}
  const el=document.getElementById(name),pg=el?.closest('.page')?.dataset.page;
  if(pg){history.pushState(null,'',ROUTES[pg]+'#'+name);show(pg,name,false)}
}
function menu(on){$('#links').classList.toggle('on',on);$('#menu').setAttribute('aria-expanded',on);$('#menu').textContent=on?'Close':'Menu'}
$('#menu').onclick=()=>menu(!$('#links').classList.contains('on'));
addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#links').classList.contains('on')){menu(false);$('#menu').focus()}});
addEventListener('popstate',()=>route(false));
addEventListener('hashchange',()=>{if(legacy())route(true)});

function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('on'),3000)}

/* ---------- team tools (hidden from the public; open with ?team in the address) ---------- */
const NODB='The site database is not reachable right now. Please try again in a minute.';
function dialog(html,onSave,label='Save'){
  const d=$('#dlg');
  d.innerHTML=`<form>${html}<div class="row" style="justify-content:flex-end"><button type="button" class="ghost" data-act="close">Cancel</button><button>${label}</button></div></form>`;
  d.querySelector('form').onsubmit=async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.target));for(const k in v)v[k]=v[k].trim();try{await onSave(v);d.close()}catch(err){toast(err&&err.status===401?'Your team sign-in has ended. Sign in again.':'Could not save: '+((err&&err.message)||'please try again'))}};
  d.showModal();
}
const newId=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const add=(col,p,html,name)=>{if(!db)return toast(NODB);dialog(html,async v=>{const id=newId(p);await db.doc(col+'/'+id).set({...v,id,added:Date.now()});toast(name+' added')})};
const del=(col,list,id,label)=>{if(!db)return;const x=list.find(i=>i.id===id);dialog(`<h3>Remove ${esc(x?label(x):'this')}?</h3><p class="small">It will disappear from the website for everyone.</p>`,async()=>{await db.doc(col+'/'+id).delete();toast('Removed')},'Remove')};
const A={
  mod:i=>showMod(+i),
  field:f=>{$('#jf').value=f;$('#jq').value='';$('#jt').value='';drawJobs();go('openings')},
  region:r=>{$('#ur').value=$('#ur').value===r?'':r;$('#uq').value='';drawUnis()},
  uall:()=>{uAll=true;drawUnis()},
  prep:id=>{const j=jobs.find(x=>x.id===id)||SAMPLE.jobs.find(x=>x.id===id);if(!j)return;tab('join');$('#j_job').value=[j.title,j.company].filter(Boolean).join(' at ');if(FIELDS.includes(j.field))$('#j_field').value=j.field;go('contact');toast('Job added to your application')},
  copy:async()=>{try{await navigator.clipboard.writeText(lastMsg.text);toast('Copied')}catch(e){toast('Copy was blocked. Select the text instead.')}},
  close:()=>$('#dlg').close(),
  admin:()=>{if(!db)return toast(NODB);const on=document.body.classList.toggle('admin');toast(on?'Manage mode on. You can add and remove companies, jobs and stories.':'Manage mode off')},
  contact:()=>{if(!db)return toast(NODB);dialog(`<h3>Contact details</h3><p class="small">Shown on the site and used by the forms.</p><label>Phone number (optional)<input name="phone" type="tel" placeholder="e.g. 042 1234567" value="${esc(contact.phone||'')}"></label><label>Email<input name="email" type="email" value="${esc(contact.email||'')}"></label><label>Address<input name="address" value="${esc(contact.address||'')}"></label>`,async v=>{await db.doc('site/contact').set({...contact,email:v.email,phone:v.phone,address:v.address});toast('Contact details saved')})},
  addco:()=>add('companies','c',`<h3>Add a partner company</h3><p class="small">Only add a company that has agreed to be listed.</p><label>Company name<input name="name" required></label><div class="g2"><label>Industry<input name="industry" placeholder="e.g. Construction"></label><label>City<input name="city"></label></div><label>Main career field<select name="field"><option value="">Any</option>${opts}</select></label><label>Roles they hire for<input name="roles" placeholder="e.g. Site engineer, QA trainee"></label><label>Website<input name="site" type="url" placeholder="https://"></label>`,'Company'),
  addjob:()=>add('jobs','j',`<h3>Add a job or internship</h3><p class="small">Copy the details from the company's email to universities.</p><label>Job title<input name="title" required placeholder="e.g. Graduate trainee engineer"></label><div class="g2"><label>Company<input name="company" required></label><label>City<input name="city"></label><label>Type<select name="type"><option>Job</option><option>Internship</option></select></label><label>Career field<select name="field"><option value="">Any</option>${opts}</select></label><label>Apply by<input name="deadline" type="date"></label><label>Shared with<input name="via" placeholder="e.g. NUST, UET Lahore"></label></div><label>Who can apply<input name="disciplines" placeholder="e.g. BS Civil Engineering, fresh graduates"></label><label>Job details<textarea name="details" rows="5" placeholder="Paste the job description and how to apply"></textarea></label><label>Link to the company's job post<input name="link" type="url" placeholder="https://"></label>`,'Job'),
  addst:()=>add('stories','s',`<h3>Add a success story</h3><p class="small">Only add a story with the graduate's permission to show their name and words.</p><label>Graduate's name<input name="name" required></label><div class="g2"><label>University<input name="university" list="unilist"></label><label>Degree or discipline<input name="discipline"></label><label>Hired at (company)<input name="company"></label><label>Role<input name="role" placeholder="e.g. Junior accountant"></label></div><label>Batch<input name="batch" placeholder="e.g. Batch 1, March 2027"></label><label>Their words<textarea name="quote" rows="4" required></textarea></label>`,'Story'),
  delco:id=>del('companies',companies,id,c=>c.name),
  deljob:id=>del('jobs',jobs,id,j=>j.title),
  delst:id=>del('stories',stories,id,s=>s.name+"'s story")
};
if(/[?&]team\b/.test(location.search))$('.foot-admin').hidden=false;
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-tab]');if(t)tab(t.dataset.tab);
  const a=e.target.closest('[data-act]');if(a&&A[a.dataset.act]){e.preventDefault();A[a.dataset.act](a.dataset.id);return}
  /* links between pages change the page without reloading */
  const l=e.target.closest('a[href]');
  if(!l||l.target||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  const u=new URL(l.href,location.href);if(u.origin!==location.origin)return;
  const pg=BYPATH[clean(u.pathname)];
  if(!pg)return;
  e.preventDefault();
  if(u.pathname!==location.pathname||u.hash!==location.hash)history.pushState(null,'',u.pathname+location.search.replace(/^(?!\?team).*/,'')+u.hash);
  show(pg,decodeURIComponent(u.hash.slice(1)),!u.hash);
});

/* ---------- data ---------- */
function useFile(){companies=real(seed.companies||[]);jobs=real(seed.jobs||[]);stories=seed.stories||[];batches=seed.batches||[];trainers=seed.trainers||[];contact=seed.contact||{};ready=true;drawAll()}
tab('join');drawAll();route(false);
(async()=>{
  if(!window.claude?.use)return useFile();
  const timer=setTimeout(()=>{if(!ready)useFile()},10000);
  try{db=await window.claude.use('db')}catch(e){db=null}
  if(!db){clearTimeout(timer);return useFile()}
  const live=(col,put)=>db.collection(col).onSnapshot(s=>{clearTimeout(timer);ready=true;put(s.docs.map(d=>({...d.data()})));drawAll()},()=>{clearTimeout(timer);if(!ready)useFile()});
  live('companies',l=>companies=real(l).sort((a,b)=>(a.added||0)-(b.added||0)));
  live('jobs',l=>jobs=real(l));
  live('stories',l=>stories=l.sort((a,b)=>(b.added||0)-(a.added||0)));
  live('batches',l=>batches=l);
  live('trainers',l=>trainers=l);
  db.doc('site/contact').onSnapshot(s=>{contact=s.exists?{...s.data()}:{};drawContact()},()=>{});
})();
/* bridge for the assistant (agent.js) */
window.PI={FIELDS,MODS,PATH,UNIS,REGIONS,PAGES,ROUTES,go,tab,toast,esc,waNum,newId,closed,fmt,
  get companies(){return companies},get jobs(){return jobs},get stories(){return stories},get batches(){return batches},get trainers(){return trainers},get contact(){return contact},get db(){return db},nextBatch,
  isAdmin:()=>document.body.classList.contains('admin'),
  fill(kind,vals){tab(kind);for(const [id,v] of Object.entries(vals||{})){const el=document.getElementById(id);if(el&&v!=null&&v!=='')el.value=String(v)}
    const f=document.querySelector(`form[data-f="${kind}"]`);if(!f)return false;
    const miss=[...f.querySelectorAll('[required]')].filter(e=>!e.value.trim()).map(e=>e.id);
    go('apply');if(miss.length)return {missing:miss};f.requestSubmit();return {ready:true}}};
}
