{
const FIELDS=['Business & Marketing','Accounting & Finance','HR & Administration','Computing & IT','Engineering','Medicine & Health','Pharmacy','Law','Education','Media, Design & Arts','Architecture & Planning','Agriculture, Food & Veterinary','Sciences & Research','Social Sciences & Psychology','Languages & Islamic Studies','Tourism & Hospitality','Supply chain & Operations'];
const PATH=[['Apply','Any time, any discipline'],['Assessment','Where you stand today'],['Learn','Eight weeks of training'],['Practise','Projects and mock interviews'],['Readiness check','Score, CV and portfolio'],['Matched','With companies that fit you'],['Hired','Internship or job']];
const MODS=[
  {name:'Workplace foundations',weeks:'Weeks 1 and 2',topics:['Choosing a direction and target companies','Professional email and messaging','Excel, Google Workspace and everyday tools','How companies and teams work'],hands:'A personal career plan with three to five companies you want to work for.',leave:'A clear goal and the basic tools every office expects.'},
  {name:'Skills for your field',weeks:'Weeks 3 and 4',topics:['The practical skills employers in your field ask for','Industry tools and software','Case studies from real companies','Talks by people working in the field'],hands:'A mini project solving a real problem from your field.',leave:'A portfolio piece and the vocabulary of your industry.'},
  {name:'Personal brand and job search',weeks:'Weeks 5 and 6',topics:['CV built with our team','Cover letters for specific roles','LinkedIn profile and networking','Finding and judging opportunities'],hands:'Applications prepared for the companies on your list.',leave:'A finished CV, LinkedIn profile and portfolio.'},
  {name:'Interviews and placement',weeks:'Weeks 7 and 8',topics:['Common and field-specific interview questions','Scored mock interviews with feedback','Salary, offers and first-week expectations','Meeting partner companies'],hands:'A readiness check, then interviews with matched companies.',leave:'A certificate of completion and introductions to companies that are hiring.'}
];
const PAGES=['home','about','students','companies','universities','jobs','stories','contact','me'];
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const seed=window.SITE_DATA||{};
let db=null,ready=false,companies=[],jobs=[],stories=[],contact={};

/* ---------- hero scene ---------- */
{
  const S='#17181a';
  const person=(x,y,o)=>{
    const legs=`<path d="M-3-54-13-28-25-3M4-54 17-32 15-2" fill="none" stroke="${o.leg}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>`;
    const body=o.gown?`<path d="M-15-101Q0-109 16-101L27-30Q2-20-25-28Z" fill="${o.top}"/>`:`<path d="M-16-101Q0-109 16-101L14-48H-14Z" fill="${o.top}"/>`;
    const arm=`<path d="M11-93 24-76 38-${o.wave?104:70}" fill="none" stroke="${o.top}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>`;
    const head=`<circle cx="4" cy="-120" r="13" fill="${o.skin}"/>`+(o.scarf?`<path d="M6-136C-14-138-15-116-13-101Q0-94 14-102 3-108 4-118 5-128 16-128 12-135 6-136Z" fill="${o.scarf}"/>`:`<path d="M-9-119Q-11-135 5-135 17-134 16-125 4-128 0-122-3-117-9-119Z" fill="${o.hair}"/>`);
    const cap=o.gown?`<path d="M-19-134 4-143 27-134 4-125Z" fill="${S}"/><path d="M-19-134 4-143 27-134 4-125Z" fill="none" stroke="#fff" stroke-width="1.5"/><path d="M4-134-16-128V-112" fill="none" stroke="#ff6b1a" stroke-width="3"/>`:'';
    const bag=o.bag?`<path d="M31-72h22a4 4 0 0 1 4 4v18a4 4 0 0 1-4 4H29a4 4 0 0 1-4-4v-18a4 4 0 0 1 4-4zM35-72v-6h12v6" fill="${o.bag}" stroke="${o.bag}" stroke-width="3"/>`:'';
    return `<g transform="translate(${x} ${y})"><g class="pp" style="--d:${(x%7)*.3}s">${legs}${body}${head}${cap}${arm}${bag}</g></g>`;
  };
  // skyline
  const B=[[690,300,92],[790,235,74],[872,330,88],[968,180,84],[1060,285,96],[1164,130,86],[1258,230,80],[1346,95,94]];
  let s=`<defs><filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="60"/></filter><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141517"/><stop offset="1" stop-color="#24201e"/></linearGradient></defs><rect width="1440" height="760" fill="url(#sky)"/><g class="par" style="--k:.6"><circle class="halo" cx="1130" cy="330" r="300" fill="#ff6b1a" filter="url(#glow)"/><circle class="sun" cx="1130" cy="330" r="232" fill="#ff6b1a"/></g><g class="par" style="--k:1">`;
  B.forEach(([x,y,w],b)=>{
    s+=`<g class="bld" style="--i:${b}"><rect x="${x}" y="${y}" width="${w}" height="${760-y}" fill="#303339"/>`;
    for(let r=0;r<9;r++)for(let c=0;c<3;c++)if((r*7+c*5+b*3)%4===0)s+=`<rect class="win" style="--d:${((r*13+c*7+b*11)%40)/10}s" x="${x+14+c*(w-28-12)/2}" y="${y+20+r*30}" width="12" height="15" fill="#ffc9a3"/>`;
    s+='</g>';
  });
  s+='</g><g class="par" style="--k:1.6">';
  // eight steps
  for(let i=0;i<8;i++){
    const x=480+i*120,y=700-i*46;
    s+=`<g class="st" style="--i:${i}"><rect x="${x}" y="${y}" width="${1440-x}" height="${760-y}" fill="${i%2?'#25272b':'#202226'}"/><rect class="edge" x="${x}" y="${y}" width="120" height="9" fill="#fff"/><text x="${x+14}" y="${y+36}" fill="#d3d6db" font-family="Red Hat Text,sans-serif" font-weight="600" font-size="17">Week ${i+1}</text></g>`;
  }
  const at=i=>[480+i*120+56,700-i*46];
  s+=person(...at(1),{gown:1,top:'#5a5f69',leg:'#8b909a',skin:'#c58a62',hair:S});
  s+=person(...at(3),{top:'#ffffff',leg:'#6d727c',skin:'#b97a52',scarf:'#ff6b1a',bag:'#b04a10'});
  s+=person(...at(5),{top:'#e4e6ea',leg:'#17181a',skin:'#a86b45',hair:S,bag:'#17181a'});
  s+=person(...at(7),{top:'#ffffff',leg:'#17181a',skin:'#c58a62',hair:S,wave:1});
  s+='</g>';
  $('#scene').innerHTML=s;
  // phones: show the climb, not the empty sky
  const mq=matchMedia('(max-width:640px)'),fit=()=>$('#scene').setAttribute('viewBox',mq.matches?'700 108 740 652':'0 0 1440 760');
  mq.addEventListener('change',fit);fit();
}

/* ---------- fixed content ---------- */
$('#climb').innerHTML=PATH.map(([a,b],i)=>`<li style="--i:${i}"><b>${a}</b><span>${b}</span></li>`).join('');
const opts=FIELDS.map(f=>`<option>${esc(f)}</option>`).join('');
$('#j_field').innerHTML=opts;$('#h_field').innerHTML=opts;$('#jf').innerHTML+=opts;
$('#fields').innerHTML=FIELDS.map(f=>`<button data-act="field" data-id="${esc(f)}">${esc(f)}</button>`).join('');

$('#modTabs').innerHTML=MODS.map((m,i)=>`<button role="tab" id="m${i}" aria-controls="modPanel" data-act="mod" data-id="${i}">${esc(m.name)}<small>${m.weeks}</small></button>`).join('');
function showMod(i){
  const m=MODS[i];
  $$('#modTabs button').forEach((b,k)=>{b.setAttribute('aria-selected',k===i);b.tabIndex=k===i?0:-1});
  $('#modPanel').setAttribute('aria-labelledby','m'+i);
  $('#modPanel').innerHTML=`<h3>${m.name}</h3><ul>${m.topics.map(t=>`<li>${t}</li>`).join('')}</ul><dl><div><dt>Hands-on</dt><dd>${m.hands}</dd></div><div><dt>You leave with</dt><dd>${m.leave}</dd></div></dl>`;
}
showMod(0);
// arrow keys move between tabs in any tab list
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
  $('#ulist').innerHTML=html||'<div class="empty"><h3>No match</h3><p>Your university can still join. Type its name in the application form.</p><a class="btn" href="#apply" data-tab="join">Apply now</a></div>';
  $('#uMore').textContent=hit.length?`Showing ${show.length} of ${UNIS.length} universities`:'';
  $('#uAll').hidden=show.length===hit.length;
  $$('[data-regions] button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.id===r));
}
$('#uq').addEventListener('input',drawUnis);$('#ur').addEventListener('change',drawUnis);drawUnis();
$('#homeUni').addEventListener('submit',e=>{e.preventDefault();$('#uq').value=$('#hu').value;$('#ur').value='';drawUnis();go('finduni')});

/* ---------- companies, jobs, stories ---------- */
const initials=n=>String(n||'?').split(/\s+/).filter(w=>/^[\p{L}\d]/u.test(w)).slice(0,2).map(w=>w[0].toUpperCase()).join('');
const https=u=>/^https:\/\//.test(u||'')?u:'';
const sampleNote=(list,what)=>list.some(x=>x.sample)?`<p class="small" style="grid-column:1/-1;margin-top:14px">Sample ${what}, shown until real ones are added.</p>`:'';
const wait='<p class="small">Loading…</p>';
function drawCos(){
  for(const el of $$('[data-cos]')){
    const show=companies.slice(0,+el.dataset.cos);
    el.innerHTML=!ready?wait:!show.length?'<div class="empty"><h3>Partner companies will be listed here</h3><p>Hiring? You can already send us a talent request.</p><a class="btn" href="#apply" data-tab="hire">Request talent</a></div>':
    show.map(c=>`<div class="co"><span class="av" aria-hidden="true">${esc(initials(c.name))}</span><h3>${esc(c.name)}</h3><small>${[c.industry,c.city].filter(Boolean).map(esc).join(', ')}</small>${c.roles?`<p>Hires for: ${esc(c.roles)}</p>`:''}${https(c.site)?`<a href="${esc(c.site)}" target="_blank" rel="noopener">Website</a>`:''}<button class="sm ghost adm" data-act="delco" data-id="${esc(c.id)}">Remove</button></div>`).join('')+sampleNote(show,'companies');
  }
}
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const isDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'');
const fmt=d=>isDate(d)?new Date(d+'T00:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):d||'';
const closed=j=>isDate(j.deadline)&&j.deadline<today();
const jobRow=(j,brief)=>`<article class="job"><div><h3>${esc(j.title)}</h3><p class="meta">${[j.company,j.city,j.type||'Job'].filter(Boolean).map(esc).join(', ')}</p>${j.disciplines?`<p class="more">For: ${esc(j.disciplines)}</p>`:''}${!brief&&(j.details||j.via||https(j.link))?`<details><summary>Job details</summary>${j.details?`<p>${esc(j.details)}</p>`:''}${j.via?`<p>Shared with: ${esc(j.via)}</p>`:''}${https(j.link)?`<p><a href="${esc(j.link)}" target="_blank" rel="noopener">Company's job post</a></p>`:''}</details>`:''}</div><div class="side">${j.deadline?`<div class="dl">${closed(j)?'Closed':'Apply by'}<b>${esc(fmt(j.deadline))}</b></div>`:''}${closed(j)?'':`<button class="sm" data-act="prep" data-id="${esc(j.id)}">Get ready for this job</button>`}${brief?'':`<button class="sm ghost adm" data-act="deljob" data-id="${esc(j.id)}">Remove</button>`}</div></article>`;
const byDate=(a,b)=>(closed(a)-closed(b))||String(a.deadline||'9999').localeCompare(String(b.deadline||'9999'));
function drawJobs(){
  const none='<div class="empty"><h3>New openings are posted here</h3><p>When companies share jobs and internships with universities, you\'ll find them on this page.</p></div>';
  const home=$('[data-jobs="3"]'),open=jobs.filter(j=>!closed(j)).sort(byDate).slice(0,3);
  home.innerHTML=!ready?wait:open.length?open.map(j=>jobRow(j,true)).join('')+sampleNote(open,'jobs'):none;
  const q=$('#jq').value.trim().toLowerCase(),f=$('#jf').value,t=$('#jt').value;
  const hit=jobs.filter(j=>(!f||j.field===f)&&(!t||j.type===t)&&(!q||[j.title,j.company,j.city,j.disciplines,j.field,j.details].join(' ').toLowerCase().includes(q))).sort(byDate);
  $('#jMsg').textContent=ready&&hit.length?`${hit.length} ${hit.length===1?'opening':'openings'}`:'';
  $('#jlist').innerHTML=!ready?wait:!jobs.length?none:!hit.length?'<div class="empty"><h3>No jobs match</h3><p>Try another field or search, or apply anyway and tell us the job you want.</p><a class="btn" href="#apply" data-tab="join">Apply now</a></div>':hit.map(j=>jobRow(j)).join('')+sampleNote(hit,'jobs');
}
for(const [id,ev] of [['jq','input'],['jf','change'],['jt','change']])$('#'+id).addEventListener(ev,drawJobs);
function drawStories(){
  for(const el of $$('[data-stories]')){
    const show=stories.slice(0,+el.dataset.stories);
    el.innerHTML=!ready?wait:!show.length?'<div class="empty"><h3>Our first stories are on the way</h3><p>Stories from graduates of the program will be shared here once they are placed.</p></div>':
    show.map(s=>`<article class="story"><blockquote>${esc(s.quote)}</blockquote><div><b>${esc(s.name)}</b><small>${[s.discipline,s.university].filter(Boolean).map(esc).join(', ')}</small>${s.company?`<small>Hired at ${esc(s.company)}${s.role?' as '+esc(s.role):''}</small>`:''}${s.batch?`<small>${esc(s.batch)}</small>`:''}</div><button class="sm ghost adm" data-act="delst" data-id="${esc(s.id)}">Remove</button></article>`).join('');
  }
}
// 0300 1234567 and +92 300 1234567 both become 923001234567
const waNum=p=>{let d=String(p||'').replace(/\D/g,'');if(d.startsWith('00'))d=d.slice(2);else if(d[0]==='0')d='92'+d.slice(1);return d.length>9?d:''};
function drawContact(){
  const bits=[];
  if(contact.phone)bits.push(`<a href="https://wa.me/${waNum(contact.phone)}" target="_blank" rel="noopener">${esc(contact.phone)}</a>`);
  if(contact.email)bits.push(`<a href="mailto:${esc(contact.email)}">${esc(contact.email)}</a>`);
  $('#contactTop').innerHTML=bits.length?'Or reach us directly: '+bits.join(' or '):'';
  $('#contactFoot').innerHTML=bits.join('<br>');
  if(lastMsg)drawSend();
}
const drawAll=()=>{drawCos();drawJobs();drawStories();drawContact()};

/* ---------- forms ---------- */
let lastMsg=null;
function tab(k){
  $$('.tabs button').forEach(b=>{const on=b.dataset.tab===k;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1});
  for(const f of $$('form[data-f]'))f.hidden=f.dataset.f!==k;
  if(lastMsg&&lastMsg.kind!==k){lastMsg=null;$('#out').hidden=true}
}
const FORMS={
  join:['Application: career readiness program',[['Name','j_name'],['Phone or WhatsApp','j_phone'],['Email','j_email'],['City','j_city'],['University','j_uni'],['Degree or discipline','j_deg'],['Where I am now','j_stage'],['Field I want to work in','j_field'],['Job I want to get ready for','j_job'],["Companies I'd like to work for",'j_cos']]],
  hire:['Talent request',[['Company','h_co'],['Contact','h_name'],['Phone or WhatsApp','h_phone'],['Email','h_email'],['Role','h_role'],['Career field','h_field'],['Number of people','h_count'],['City','h_city'],['Notes','h_note']]],
  uni:['University partnership',[['University','u_uni'],['City','u_city'],['Contact','u_name'],['Role','u_role'],['Phone or WhatsApp','u_phone'],['Email','u_email'],['Notes','u_note']]]
};
function drawSend(){
  const t=encodeURIComponent(lastMsg.text),n=waNum(contact.phone),b=[];
  if(n)b.push(`<a class="btn" href="https://wa.me/${n}?text=${t}" target="_blank" rel="noopener">Send on WhatsApp</a>`);
  if(contact.email)b.push(`<a class="btn${n?' ghost':''}" href="mailto:${esc(contact.email)}?subject=${encodeURIComponent(lastMsg.title)}&body=${t}">Send by email</a>`);
  b.push(`<button class="${b.length?'ghost':''}" data-act="copy">Copy text</button>`);
  $('#send').innerHTML=b.join('');
  $('#sendNote').textContent=b.length>1?'Your message is not sent until you send it in WhatsApp or email.':'Your message is not sent yet. Copy it and keep it: our contact details will be added here soon.';
}
document.addEventListener('submit',e=>{
  const k=e.target.dataset.f;if(!k)return;e.preventDefault();
  const [title,rows]=FORMS[k];
  const text=title+'\n\n'+rows.map(([l,id])=>[l,$('#'+id).value.trim()]).filter(r=>r[1]).map(r=>r.join(': ')).join('\n');
  lastMsg={kind:k,title,text};
  $('#out pre').textContent=text;$('#out').hidden=false;drawSend();
  $('#outTitle').focus({preventScroll:true});$('#out').scrollIntoView({block:'start'});
});

/* ---------- pages ---------- */
function route(first){
  let h='';try{h=decodeURIComponent(location.hash.slice(1))}catch(e){}
  const el=h&&!PAGES.includes(h)?document.getElementById(h):null;
  const page=PAGES.includes(h)?h:el?.closest('.page')?.dataset.page||'home';
  $$('.page').forEach(p=>p.hidden=p.dataset.page!==page);
  $$('[data-nav]').forEach(a=>{const on=a.dataset.nav===page;a.classList.toggle('on',on);on?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')});
  menu(false);
  if(el&&el.closest('.page'))el.scrollIntoView({behavior:'instant'});
  else{scrollTo({top:0,behavior:'instant'});if(first!==true)$(`.page[data-page="${page}"] h1`).focus({preventScroll:true})}
}
function go(h){if(location.hash==='#'+h)route();else location.hash=h}
function menu(on){$('#links').classList.toggle('on',on);$('#menu').setAttribute('aria-expanded',on);$('#menu').textContent=on?'Close':'Menu'}
$('#menu').onclick=()=>menu(!$('#links').classList.contains('on'));
addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#links').classList.contains('on')){menu(false);$('#menu').focus()}});
addEventListener('hashchange',route);

function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('on'),3000)}

/* ---------- manage site (owner and editors, on claude.ai) ---------- */
const NODB='The site database is not reachable right now. Please try again in a minute.';
function dialog(html,onSave,label='Save'){
  const d=$('#dlg');
  d.innerHTML=`<form>${html}<div class="row" style="justify-content:flex-end"><button type="button" class="ghost" data-act="close">Cancel</button><button>${label}</button></div></form>`;
  d.querySelector('form').onsubmit=async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.target));for(const k in v)v[k]=v[k].trim();try{await onSave(v);d.close()}catch(err){toast(err&&err.status===401?'Your team sign-in has ended. Press "Manage site" to sign in again.':'Could not save: '+((err&&err.message)||'please try again'))}};
  d.showModal();
}
const newId=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const add=(col,p,html,name)=>{if(!db)return toast(NODB);dialog(html,async v=>{const id=newId(p);await db.doc(col+'/'+id).set({...v,id,added:Date.now()});toast(name+' added')})};
const del=(col,list,id,label)=>{if(!db)return;const x=list.find(i=>i.id===id);dialog(`<h3>Remove ${esc(x?label(x):'this')}?</h3><p class="small">It will disappear from the website for everyone.</p>`,async()=>{await db.doc(col+'/'+id).delete();toast('Removed')},'Remove')};
const A={
  mod:i=>showMod(+i),
  field:f=>{$('#jf').value=f;$('#jq').value='';$('#jt').value='';drawJobs();go('openings')},
  region:r=>{const same=$('#ur').value===r&&!$('.page[data-page=universities]').hidden;$('#ur').value=same?'':r;$('#uq').value='';drawUnis();if($('.page[data-page=universities]').hidden)go('finduni')},
  uall:()=>{uAll=true;drawUnis()},
  prep:id=>{const j=jobs.find(x=>x.id===id);if(!j)return;tab('join');$('#j_job').value=[j.title,j.company].filter(Boolean).join(' at ');if(FIELDS.includes(j.field))$('#j_field').value=j.field;go('apply');toast('Job added to your application')},
  copy:async()=>{try{await navigator.clipboard.writeText(lastMsg.text);toast('Copied')}catch(e){toast('Copy was blocked. Select the text instead.')}},
  close:()=>$('#dlg').close(),
  admin:()=>{if(!db)return toast(NODB);const on=document.body.classList.toggle('admin');toast(on?'Manage mode on. You can add and remove companies, jobs and stories.':'Manage mode off')},
  contact:()=>{if(!db)return toast(NODB);dialog(`<h3>Contact details</h3><p class="small">Shown on the site and used by the forms.</p><label>WhatsApp number<input name="phone" type="tel" placeholder="e.g. 0300 1234567" value="${esc(contact.phone||'')}"></label><label>Email<input name="email" type="email" value="${esc(contact.email||'')}"></label>`,async v=>{await db.doc('site/contact').set({email:v.email,phone:v.phone});toast('Contact details saved')})},
  addco:()=>add('companies','c',`<h3>Add a partner company</h3><label>Company name<input name="name" required></label><div class="g2"><label>Industry<input name="industry" placeholder="e.g. Construction"></label><label>City<input name="city"></label></div><label>Main career field<select name="field"><option value="">Any</option>${opts}</select></label><label>Roles they hire for<input name="roles" placeholder="e.g. Site engineer, QA trainee"></label><label>Website<input name="site" type="url" placeholder="https://"></label>`,'Company'),
  addjob:()=>add('jobs','j',`<h3>Add a job or internship</h3><p class="small">Copy the details from the company's email to universities.</p><label>Job title<input name="title" required placeholder="e.g. Graduate trainee engineer"></label><div class="g2"><label>Company<input name="company" required></label><label>City<input name="city"></label><label>Type<select name="type"><option>Job</option><option>Internship</option></select></label><label>Career field<select name="field"><option value="">Any</option>${opts}</select></label><label>Apply by<input name="deadline" type="date"></label><label>Shared with<input name="via" placeholder="e.g. NUST, UET Lahore"></label></div><label>Who can apply<input name="disciplines" placeholder="e.g. BS Civil Engineering, fresh graduates"></label><label>Job details<textarea name="details" rows="5" placeholder="Paste the job description and how to apply"></textarea></label><label>Link to the company's job post<input name="link" type="url" placeholder="https://"></label>`,'Job'),
  addst:()=>add('stories','s',`<h3>Add a success story</h3><p class="small">Only add a story with the graduate's permission to show their name and words.</p><label>Graduate's name<input name="name" required></label><div class="g2"><label>University<input name="university" list="unilist"></label><label>Degree or discipline<input name="discipline"></label><label>Hired at (company)<input name="company"></label><label>Role<input name="role" placeholder="e.g. Junior accountant"></label></div><label>Batch<input name="batch" placeholder="e.g. Batch 1, March 2027"></label><label>Their words<textarea name="quote" rows="4" required></textarea></label>`,'Story'),
  delco:id=>del('companies',companies,id,c=>c.name),
  deljob:id=>del('jobs',jobs,id,j=>j.title),
  delst:id=>del('stories',stories,id,s=>s.name+"'s story")
};
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-tab]');if(t)tab(t.dataset.tab);
  const a=e.target.closest('[data-act]');if(a&&A[a.dataset.act]){e.preventDefault();A[a.dataset.act](a.dataset.id);return}
  const l=e.target.closest('a[href^="#"]');if(l&&l.getAttribute('href')===location.hash){e.preventDefault();route()}
});

/* ---------- data ---------- */
function useFile(){companies=seed.companies||[];jobs=seed.jobs||[];stories=seed.stories||[];contact=seed.contact||{};ready=true;drawAll()}
tab('join');drawAll();route(true);
(async()=>{
  if(!window.claude?.use)return useFile();
  const timer=setTimeout(()=>{if(!ready)useFile()},10000);
  try{db=await window.claude.use('db')}catch(e){db=null}
  if(!db){clearTimeout(timer);return useFile()}
  const live=(col,put)=>db.collection(col).onSnapshot(s=>{clearTimeout(timer);ready=true;put(s.docs.map(d=>({...d.data()})));drawAll()},()=>{clearTimeout(timer);if(!ready)useFile()});
  live('companies',l=>companies=l.sort((a,b)=>(a.added||0)-(b.added||0)));
  live('jobs',l=>jobs=l);
  live('stories',l=>stories=l.sort((a,b)=>(b.added||0)-(a.added||0)));
  db.doc('site/contact').onSnapshot(s=>{contact=s.exists?{...s.data()}:{};drawContact()},()=>{});
})();
/* bridge for the assistant (agent.js) */
window.PI={FIELDS,MODS,PATH,UNIS,REGIONS,PAGES,go,tab,toast,esc,waNum,newId,closed,fmt,
  get companies(){return companies},get jobs(){return jobs},get stories(){return stories},get contact(){return contact},get db(){return db},
  isAdmin:()=>document.body.classList.contains('admin'),
  fill(kind,vals){tab(kind);for(const [id,v] of Object.entries(vals||{})){const el=document.getElementById(id);if(el&&v!=null&&v!=='')el.value=String(v)}
    const f=document.querySelector(`form[data-f="${kind}"]`);if(!f)return false;
    const miss=[...f.querySelectorAll('[required]')].filter(e=>!e.value.trim()).map(e=>e.id);
    go('apply');if(miss.length)return {missing:miss};f.requestSubmit();return {ready:true}}};
}
