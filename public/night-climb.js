/* Version C, "night climb": a field of light in the hero and in every page header.
   The particles form the eight-week staircase (the module you pick lights its two steps, a climber marks where you are),
   a bridge for partners, a shield for the job checker, a door for applying.
   Decoration only: content never waits for it, it stops when off screen, and it can be paused. */
{
const $=s=>document.querySelector(s);
const canvas=document.createElement('canvas');canvas.className='nc-sky';canvas.setAttribute('aria-hidden','true');
const gl=canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:true});
if(gl){
document.documentElement.classList.add('nc-on');
const FONT="'Bricolage Grotesque','Trebuchet MS',sans-serif";
const small=innerWidth<=820,N=small?6000:12000,DUST=Math.floor(N*.07),M=N-DUST;
const seed=Float32Array.from({length:N},Math.random);
const rand=(a,b)=>a+Math.random()*(b-a),pick=(a,b)=>Math.random()<.5?a:b;
const blank=()=>({p:new Float32Array(N*3),t:new Float32Array(N)});
const put=(f,i,x,y,z,tag)=>{f.p[3*i]=x;f.p[3*i+1]=y;f.p[3*i+2]=z;f.t[i]=tag};
const dust=f=>{for(let i=M;i<N;i++)put(f,i,rand(-1.7,1.7),rand(-1.1,1.1),rand(-.8,.8),0);return f};
function boxPoint(x0,x1,y0,y1,z0,z1){const u=Math.random();
  if(u<.62){const e=Math.random()*3|0,k=Math.random();if(e===0)return[x0+(x1-x0)*k,pick(y0,y1),pick(z0,z1)];if(e===1)return[pick(x0,x1),y0+(y1-y0)*k,pick(z0,z1)];return[pick(x0,x1),pick(y0,y1),z0+(z1-z0)*k]}
  if(u<.82)return[rand(x0,x1),y1,rand(z0,z1)];return[rand(x0,x1),rand(y0,y1),z1]}
function ball(f,i,cx,cy,r,tag){const a=rand(0,6.2832),b=Math.acos(rand(-1,1)),d=r*Math.cbrt(Math.random());put(f,i,cx+d*Math.sin(b)*Math.cos(a),cy+d*Math.cos(b),d*Math.sin(b)*Math.sin(a),tag)}
const off=document.createElement('canvas');off.width=1200;off.height=480;const octx=off.getContext('2d',{willReadFrequently:true});
function glyphs(text){octx.clearRect(0,0,1200,480);let size=390;octx.font=`700 ${size}px ${FONT}`;const w=octx.measureText(text).width;
  if(w>1140){size=Math.floor(size*1140/w);octx.font=`700 ${size}px ${FONT}`}
  octx.textAlign='center';octx.textBaseline='middle';octx.fillStyle='#fff';octx.fillText(text,600,250);
  const d=octx.getImageData(0,0,1200,480).data,pts=[];for(let y=0;y<480;y+=3)for(let x=0;x<1200;x+=3)if(d[(y*1200+x)*4+3]>128)pts.push([(x-600)/600,-(y-240)/600]);return pts}
const SHAPES={
  word(text){const f=blank(),pts=glyphs(text);for(let i=0;i<M;i++){const q=pts.length?pts[Math.random()*pts.length|0]:[rand(-1,1),rand(-.3,.3)];put(f,i,q[0]+rand(-.004,.004),q[1]+rand(-.004,.004),rand(-.05,.05),Math.random()<.08?1:0)}return dust(f)},
  stairs(m){const f=blank(),climber=Math.floor(M*.07),Z=.24,rise=i=>-.64+i*.152;
    for(let i=0;i<M-climber;i++){const k=Math.random()*8|0,x0=-1+k*.25,x1=x0+.25,lo=rise(k),hi=rise(k+1),u=Math.random();let x,y,z;
      if(u<.34){z=pick(-Z,Z);if(Math.random()<.4){x=x0;y=rand(lo,hi)}else{x=rand(x0,x1);y=hi}}
      else if(u<.52){x=x0;y=pick(hi,lo);z=rand(-Z,Z)}else if(u<.8){x=rand(x0+.015,x1-.015);y=hi;z=rand(-Z,Z)}
      else if(u<.93){x=x0;y=rand(lo,hi);z=rand(-Z,Z)}else{x=rand(x0,x1);y=Math.random()<.35?rise(0):rand(rise(0),hi);z=pick(-Z,Z)}
      put(f,i,x,y,z,Math.floor(k/2)===m?1:0)}
    for(let i=M-climber;i<M;i++)ball(f,i,-1+(2*m+1.5)*.25,rise(2*m+2)+.14,.08,2);return dust(f)},
  meter(lit){const f=blank(),all=lit.every(Boolean),top=all?Math.floor(M*.09):0;
    for(let i=0;i<M-top;i++){const c=i%4,cx=-.69+c*.46,h=lit[c]?.34+c*.24:.1;const[x,y,z]=boxPoint(cx-.16,cx+.16,-.64,-.64+h,-.16,.16);put(f,i,x,y,z,lit[c]?(all?2:1):0)}
    for(let i=M-top;i<M;i++)ball(f,i,.69,.62,.1,1);return dust(f)},
  shield(){const f=blank(),sym=glyphs('?'),side=s=>[.66*(1-Math.pow(s,2.4)),.64-1.38*s];
    for(let i=0;i<M;i++){const u=Math.random();let x,y,tag=0;
      if(u<.56){if(Math.random()<.24){x=rand(-.66,.66);y=.64}else{[x,y]=side(Math.random());x*=pick(-1,1)}x+=rand(-.018,.018);y+=rand(-.018,.018)}
      else if(u<.72){const[w,yy]=side(Math.random());x=rand(-w,w)*.92;y=yy*.92}
      else{tag=1;const q=sym[Math.random()*sym.length|0]||[0,0];x=q[0]*1.15;y=q[1]*1.15+.04}
      put(f,i,x,y,rand(-.08,.08),tag)}return dust(f)},
  bridge(){const f=blank(),arch=x=>-.16+.66*Math.cos(x/.82*Math.PI/2);
    for(let i=0;i<M;i++){const u=Math.random();let x,y,z=rand(-.08,.08),tag=0;
      if(u<.34){const s=pick(-.86,.86);[x,y,z]=boxPoint(s-.13,s+.13,-.64,.3,-.13,.13)}
      else if(u<.68){x=rand(-.82,.82);y=arch(x)+rand(-.012,.012);tag=1}
      else if(u<.86){x=rand(-1.1,1.1);y=-.2+rand(-.008,.008)}
      else{x=-.66+(Math.random()*7|0)*.22;y=rand(-.2,arch(x))}
      put(f,i,x,y,z,tag)}return dust(f)},
  door(){const f=blank();
    for(let i=0;i<M;i++){const u=Math.random();let x,y,z=rand(-.03,.03),tag=0;
      if(u<.3){if(Math.random()<.68){x=pick(-.42,.42);y=rand(-.42,.74)}else{x=rand(-.42,.42);y=.74}x+=rand(-.015,.015)}
      else if(u<.5){const s=Math.random()<.5?pick(0,1):Math.random();const e=(s===0||s===1)?Math.random():pick(0,1);x=-.42+.34*s;z=.3*s;y=(-.42-.07*s)+e*(1.16+.02*s)}
      else if(u<.78){x=rand(-.04,.4);y=rand(-.4,.72);z=rand(-.2,0);tag=1}
      else{const k=Math.random()*3|0,w=.5+k*.14,t=-.43-k*.09;[x,y,z]=boxPoint(-w,w,t-.07,t,0,.14+k*.1)}
      put(f,i,x,y,z,tag)}return dust(f)}
};

/* morphing between shapes */
let from=blank(),to=blank(),prog=1,duration=1.8,swirl=.3,dirty=true;
for(let i=0;i<N;i++)put(from,i,rand(-1.6,1.6),rand(-1,1),rand(-1,1),0);
const clamp=v=>Math.min(1,Math.max(0,v));
function snapshot(){const c=blank();for(let i=0;i<N;i++){let k=clamp(prog*1.45-seed[i]*.45);k=k*k*(3-2*k);for(let j=0;j<3;j++)c.p[3*i+j]=from.p[3*i+j]+(to.p[3*i+j]-from.p[3*i+j])*k;c.t[i]=k<.5?from.t[i]:to.t[i]}return c}
function morph(next,s=.3,d=1.8){from=snapshot();to=next;prog=paused?1:0;swirl=s;duration=d;dirty=true;wake()}

const vs=`attribute vec3 a,b;attribute float s,ta,tb;uniform float t,time,aspect,size,swirl,motion,sc,yaw,pitch;uniform vec2 off,mouse;varying float tag,sd;
void main(){float k=clamp(t*1.45-s*.45,0.,1.);k=k*k*(3.-2.*k);vec3 p=mix(a,b,k);
p+=sin(k*3.14159)*swirl*vec3(sin(s*40.+time*1.3+p.y*3.),cos(s*71.+time+p.x*3.),sin(s*13.+time*.7));
p+=motion*.007*vec3(sin(time*1.7+s*90.),cos(time*1.3+s*50.),sin(time+s*20.));
float cy=cos(yaw),sy=sin(yaw);p=vec3(cy*p.x+sy*p.z,p.y,cy*p.z-sy*p.x);
float cp=cos(pitch),sp=sin(pitch);p=vec3(p.x,cp*p.y-sp*p.z,sp*p.y+cp*p.z);
p*=sc;float persp=3./(3.-p.z);vec2 q=p.xy*persp+off;vec2 d=q-mouse;float r=length(d);q+=d/(r+.0001)*max(0.,.2-r)*.55;
gl_Position=vec4(q.x/aspect,q.y,0.,1.);gl_PointSize=size*persp*(.55+s*.9);tag=mix(ta,tb,step(.5,k));sd=s;}`;
const fs=`precision mediump float;varying float tag,sd;uniform vec3 c0,c1,c2;uniform float alpha;
void main(){float r=length(gl_PointCoord-.5);if(r>.5)discard;vec3 c=tag<.5?c0:(tag<1.5?c1:c2);float a=smoothstep(.5,.12,r)*alpha*(.55+.45*sd);gl_FragColor=vec4(c*a,a);}`;
const sh=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);return s};
const program=gl.createProgram();gl.attachShader(program,sh(gl.VERTEX_SHADER,vs));gl.attachShader(program,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);gl.useProgram(program);
const buffers={},uni={};
for(const[name,n]of[['a',3],['b',3],['s',1],['ta',1],['tb',1]]){const buf=gl.createBuffer(),loc=gl.getAttribLocation(program,name);buffers[name]={buf,loc};gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,0,0)}
const upload=(name,data)=>{gl.bindBuffer(gl.ARRAY_BUFFER,buffers[name].buf);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW)};
upload('s',seed);
for(const u of['t','time','aspect','size','swirl','motion','sc','yaw','pitch','off','mouse','c0','c1','c2','alpha'])uni[u]=gl.getUniformLocation(program,u);
gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);

/* where the field sits and how it turns, per shape */
const view={ox:0,oy:0,sc:1,yaw:0,pitch:0},goal={...view};
let W=0,H=0,dpr=1,kind='stairs';
function resize(){dpr=Math.min(devicePixelRatio||1,2);W=canvas.clientWidth;H=canvas.clientHeight;canvas.width=W*dpr;canvas.height=H*dpr;gl.viewport(0,0,canvas.width,canvas.height);place()}
function place(){const a=W/Math.max(H,1);
  goal.sc=Math.min(a*.92,1.15);goal.ox=0;goal.oy=kind==='stairs'?.02:0;
  goal.yaw=kind==='stairs'?.56:kind==='meter'?.38:kind==='bridge'?-.2:0;goal.pitch=kind==='stairs'||kind==='meter'?.3:.05}
const mouse={x:9,y:9};
addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect();if(!r.width||e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){mouse.x=mouse.y=9;return}
  mouse.x=((e.clientX-r.left)/r.width*2-1)*r.width/r.height;mouse.y=1-(e.clientY-r.top)/r.height*2},{passive:true});

/* pause: saved, and on by default for people who ask for less motion */
let paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
try{const v=localStorage.getItem('pi-motion');if(v)paused=v==='off'}catch(e){}
const btn=document.createElement('button');btn.type='button';btn.className='ghost sm nc-pause';
const label=()=>{btn.textContent=paused?'Play motion':'Pause motion';btn.setAttribute('aria-pressed',paused)};label();
btn.onclick=()=>{paused=!paused;label();try{localStorage.setItem('pi-motion',paused?'off':'on')}catch(e){}wake()};

/* draw only while visible */
let visible=false,raf=0,clock=0,last=0;
new IntersectionObserver(es=>{visible=es[0].isIntersecting;wake()}).observe(canvas);
document.addEventListener('visibilitychange',wake);
function wake(){if(!raf&&visible&&!document.hidden){last=performance.now();raf=requestAnimationFrame(frame)}}
const C0=[.55,.64,1],C1=[1,.48,.14],C2=[1,1,1];
function frame(now){
  raf=0;const dt=Math.min(.05,(now-last)/1000);last=now;
  if(!paused)clock+=dt;
  if(prog<1)prog=paused?1:Math.min(1,prog+dt/duration);
  const ease=paused?1:Math.min(1,dt*4);for(const k in view)view[k]+=(goal[k]-view[k])*ease;
  const yaw=view.yaw+(paused?0:Math.sin(clock*.45)*.07+(mouse.x<8?mouse.x*.06:0));
  if(dirty){upload('a',from.p);upload('ta',from.t);upload('b',to.p);upload('tb',to.t);dirty=false}
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform1f(uni.t,prog);gl.uniform1f(uni.time,clock);gl.uniform1f(uni.aspect,W/Math.max(H,1));
  gl.uniform1f(uni.size,(small?2.1:2.4)*dpr);gl.uniform1f(uni.swirl,swirl);gl.uniform1f(uni.motion,paused?0:1);
  gl.uniform1f(uni.sc,view.sc);gl.uniform1f(uni.yaw,yaw);gl.uniform1f(uni.pitch,view.pitch);
  gl.uniform2f(uni.off,view.ox,view.oy);gl.uniform2f(uni.mouse,paused?9:mouse.x,paused?9:mouse.y);
  gl.uniform3fv(uni.c0,C0);gl.uniform3fv(uni.c1,C1);gl.uniform3fv(uni.c2,C2);gl.uniform1f(uni.alpha,.82);
  gl.drawArrays(gl.POINTS,0,N);
  if(!paused||prog<1||Object.keys(view).some(k=>Math.abs(goal[k]-view[k])>.001))wake();
}

/* each page gets its own shape */
const SHAPE={home:'stairs',students:'stairs',companies:'bridge',universities:'bridge',jobs:'shield',stories:'word',about:'door',contact:'door',me:'meter'};
let page='home',step=0,pinned=-1,meterN=1;
function shape(){
  kind=SHAPE[page]||'stairs';place();
  if(kind==='stairs')return SHAPES.stairs(pinned>=0?pinned:step);
  if(kind==='meter')return SHAPES.meter([0,1,2,3].map(i=>i<meterN));
  if(kind==='word')return SHAPES.word('Hired');
  return SHAPES[kind]();
}
function attach(p){
  page=p;
  const host=document.querySelector(`.page[data-page="${p}"] [data-stairs]`),head=document.querySelector(`.page[data-page="${p}"] .hero, .page[data-page="${p}"] .ph`);
  if(head)head.appendChild(btn);
  if(!host){canvas.remove();return}
  host.appendChild(canvas);
  requestAnimationFrame(()=>{resize();Object.assign(view,goal);morph(shape(),.35,2)});
}
addEventListener('pi:page',e=>attach(e.detail));
addEventListener('resize',()=>{if(canvas.isConnected)resize()});

/* the module strip under the hero picks two steps */
const bar=$('#modbar');
if(bar){
  bar.addEventListener('click',()=>setTimeout(()=>{const b=bar.querySelector('[aria-pressed=true]');pinned=b?+b.dataset.mod:-1;if(page==='home')morph(shape(),.14,1.2)}));
  bar.addEventListener('pointerover',e=>{const b=e.target.closest('[data-mod]');if(b&&pinned<0&&+b.dataset.mod!==step){step=+b.dataset.mod;if(page==='home')morph(shape(),.14,1.2)}});
}
/* the climber moves up the stairs on its own until you pick a module */
setInterval(()=>{if(paused||document.hidden||!visible)return;
  if(kind==='stairs'&&pinned<0){step=(step+1)%4;morph(shape(),.14,1.3)}
  else if(kind==='meter'){meterN=meterN%4+1;morph(shape(),.1,1)}},3600);

const start=()=>attach((document.querySelector('.page:not([hidden])')||{}).dataset?.page||'home');
Promise.race([document.fonts.load(`700 100px ${FONT}`),new Promise(r=>setTimeout(r,1200))]).catch(()=>{}).then(start);
}
}
