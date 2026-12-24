/* Motion layer: reveals, kinetic type, parallax, spotlight cards, counters, marquee. */
{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine=matchMedia('(hover:hover) and (pointer:fine)').matches;

/* headline: split into words, the "two months" part glows */
{
  const h=$('.hero h1');
  if(h&&!h.dataset.split){
    h.dataset.split=1;
    const words=h.textContent.trim().split(/\s+/);
    h.setAttribute('aria-label',h.textContent.trim());
    h.innerHTML=words.map((w,i)=>`<span class="w" aria-hidden="true"><span class="${/^(two|months\.)$/i.test(w)?'hl':''}" style="--i:${i}">${w.replace(/&/g,'&amp;').replace(/</g,'&lt;')}</span></span>`).join(' ');
  }
}

/* marquee of career fields */
{
  const names=$$('#fields button').map(b=>b.textContent);
  const list=(names.length?names:['Engineering','Medicine & Health','Law','Computing & IT','Business & Marketing']).concat(['Any university','Any discipline','Two months']);
  const one=list.map(n=>`<span>${n.replace(/&/g,'&amp;').replace(/</g,'&lt;')}</span>`).join('');
  $('#mq').innerHTML=one+one;
}

/* floating sparks in the hero */
if(!calm){
  const sp=$('.sparks');let s='';
  for(let i=0;i<22;i++){const r=(i*37%100);s+=`<b style="left:${r}%;--s:${2+i%4}px;--t:${7+i%6}s;--d:${(i*0.7)%8}s;--x:${(i%2?1:-1)*(10+i*3%40)}px"></b>`}
  sp.innerHTML=s;
}

/* parallax: hero follows the mouse */
if(fine&&!calm){
  const hero=$('.hero');let raf=0;
  hero.addEventListener('pointermove',e=>{
    const r=hero.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
    cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{hero.style.setProperty('--mx',x.toFixed(3));hero.style.setProperty('--my',y.toFixed(3))});
  });
  hero.addEventListener('pointerleave',()=>{hero.style.setProperty('--mx',0);hero.style.setProperty('--my',0)});
}

/* quote lights up word by word */
const say=$('.say');
if(say){
  const ws=say.textContent.trim().split(/\s+/);
  say.innerHTML=ws.map((w,i)=>`<span class="sw${i>=ws.length-5?' o':''}">${w.replace(/&/g,'&amp;').replace(/</g,'&lt;')}</span>`).join(' ');
}
const sw=say?[...say.querySelectorAll('.sw')]:[];

/* scroll: progress bar, glass nav, quote */
const bar=$('.progress'),nav=$('nav');
function onScroll(){
  const max=document.documentElement.scrollHeight-innerHeight;
  bar.style.setProperty('--p',max>0?(scrollY/max).toFixed(4):0);
  nav.classList.toggle('glass',scrollY>20);
  if(sw.length&&say.offsetParent){
    const r=say.getBoundingClientRect(),p=Math.min(1,Math.max(0,(innerHeight*.85-r.top)/(innerHeight*.55)));
    const n=calm?sw.length:Math.round(p*sw.length);
    sw.forEach((w,i)=>w.classList.toggle('lit',i<n));
  }
}
addEventListener('scroll',onScroll,{passive:true});addEventListener('resize',onScroll);

/* scroll reveal */
const RV=[
  ['.head',''],['.door',''],['.co','rv-s'],['.job',''],['.story','rv-s'],['.climb','grow'],['.nums>div',''],
  ['.cols>div',''],['.learn li',''],['.regions button','rv-s'],['.faq details',''],['.cta .wrap>*',''],
  ['.mods',''],['.fields button','rv-s'],['.uni',''],['.form',''],['.tabs',''],['.empty','rv-s'],['#homeUni',''],['footer .cols>div','']
];
const io=calm?null:new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);if(e.target.matches('.nums>div'))count(e.target)}},{rootMargin:'0px 0px -8% 0px',threshold:.12});
function tag(root){
  for(const [sel,kind] of RV){
    const els=[...root.querySelectorAll(sel)].filter(e=>!e.dataset.rv);
    els.forEach((el,k)=>{
      el.dataset.rv=1;
      if(calm){el.classList.add('in');return}
      if(kind==='grow'){el.classList.add('rv-grow')}
      else{el.classList.add('rv');if(kind)el.classList.add(kind);
        const sib=el.parentElement?[...el.parentElement.children].indexOf(el):k;
        el.style.setProperty('--d',Math.min(sib,8)*80+'ms');}
      io.observe(el);
    });
  }
  if(fine)root.querySelectorAll('.co,.story,.door,.empty,.regions button,.cols>div,.learn li,.mod').forEach(el=>el.classList.add('spot'));
}
tag(document);
/* new cards (companies, jobs, stories load later) get the same treatment */
new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)if(n.nodeType===1)tag(n.parentElement||n)}).observe($('main'),{childList:true,subtree:true});

/* counters */
function count(box){
  const b=box.querySelector('b');if(!b||b.dataset.done)return;b.dataset.done=1;
  const end=parseInt(b.textContent,10);if(!end)return;
  const t0=performance.now(),dur=1400;
  const tick=t=>{const p=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-p,4);b.textContent=Math.round(end*e);if(p<1)requestAnimationFrame(tick)};
  b.textContent='0';requestAnimationFrame(tick);
}

/* spotlight + tilt follow the pointer */
if(fine&&!calm){
  document.addEventListener('pointermove',e=>{
    const el=e.target.closest('.spot');if(!el)return;
    const r=el.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    el.style.setProperty('--x',x+'px');el.style.setProperty('--y',y+'px');
    if(el.matches('.co,.story')){el.style.setProperty('--ry',((x/r.width-.5)*8).toFixed(2)+'deg');el.style.setProperty('--rx',((.5-y/r.height)*8).toFixed(2)+'deg')}
  },{passive:true});
  document.addEventListener('pointerout',e=>{const el=e.target.closest('.co,.story');if(el&&!el.contains(e.relatedTarget)){el.style.setProperty('--rx','0deg');el.style.setProperty('--ry','0deg')}});

  /* magnetic buttons */
  document.addEventListener('pointermove',e=>{
    const b=e.target.closest('.btn,.hero button');
    $$('.mag').forEach(m=>{if(m!==b){m.style.transform='';m.classList.remove('mag')}});
    if(!b)return;
    const r=b.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
    b.classList.add('mag');b.style.transform=`translate(${(x*.18).toFixed(1)}px,${(y*.28).toFixed(1)}px)`;
  },{passive:true});
}

/* re-run on page change so each page animates in */
addEventListener('hashchange',()=>requestAnimationFrame(()=>{onScroll()}));
onScroll();
}
