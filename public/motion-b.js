/* Version B motion: aurora and sparks in the hero, statement lights up on scroll, spotlight on cards,
   progress bar and glass menu. Nothing hides content and nothing moves buttons. */
{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine=matchMedia('(hover:hover) and (pointer:fine)').matches;
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');

document.body.insertAdjacentHTML('afterbegin','<div class="progress" aria-hidden="true"></div>');
const hero=$('.hero');
if(hero){
  hero.insertAdjacentHTML('afterbegin','<div class="aurora" aria-hidden="true"><i></i><i></i><i></i></div><div class="sparks" aria-hidden="true"></div>');
  if(!calm){let s='';for(let i=0;i<22;i++){const r=i*37%100;s+=`<b style="left:${r}%;--s:${2+i%4}px;--t:${7+i%6}s;--d:${(i*.7)%8}s;--x:${(i%2?1:-1)*(10+i*3%40)}px"></b>`}$('.sparks').innerHTML=s}
  if(fine&&!calm){let raf=0;
    hero.addEventListener('pointermove',e=>{const r=hero.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{hero.style.setProperty('--mx',x.toFixed(3));hero.style.setProperty('--my',y.toFixed(3))})});
    hero.addEventListener('pointerleave',()=>{hero.style.setProperty('--mx',0);hero.style.setProperty('--my',0)});
  }
  /* step order for the rise-in: front step first */
  hero.querySelectorAll('.stairs .st').forEach(g=>g.style.setProperty('--n',g.dataset.i));
}

/* the statement lights up word by word */
const say=$('.say');let sw=[];
if(say){const ws=say.textContent.trim().split(/\s+/);say.setAttribute('aria-label',say.textContent.trim());
  say.innerHTML=ws.map((w,i)=>`<span class="sw${i>=ws.length-5?' o':''}" aria-hidden="true">${esc(w)}</span>`).join(' ');sw=[...say.querySelectorAll('.sw')]}

const bar=$('.progress'),nav=$('nav');
function onScroll(){
  const max=document.documentElement.scrollHeight-innerHeight;
  bar.style.setProperty('--p',max>0?(scrollY/max).toFixed(4):0);
  nav.classList.toggle('glass',scrollY>20);
  if(sw.length&&say.offsetParent){
    const r=say.getBoundingClientRect(),p=Math.min(1,Math.max(0,(innerHeight*.9-r.top)/(innerHeight*.5)));
    const n=calm?sw.length:Math.round(p*sw.length);sw.forEach((w,i)=>w.classList.toggle('lit',i<n));
  }
}
addEventListener('scroll',onScroll,{passive:true});addEventListener('resize',onScroll);addEventListener('popstate',()=>requestAnimationFrame(onScroll));
document.addEventListener('click',()=>requestAnimationFrame(onScroll));

/* spotlight on cards */
if(fine&&!calm){
  const SEL='.route,.co,.story,.empty,.regions button,.cols>div,.learn li,.wcard,.path7 li';
  const tag=()=>$$(SEL).forEach(el=>el.classList.add('spot'));tag();
  new MutationObserver(tag).observe($('main'),{childList:true,subtree:true});
  document.addEventListener('pointermove',e=>{const el=e.target.closest('.spot');if(!el)return;const r=el.getBoundingClientRect();el.style.setProperty('--x',e.clientX-r.left+'px');el.style.setProperty('--y',e.clientY-r.top+'px')},{passive:true});
}
onScroll();
}
