'use strict';
/* Shared by every plank game: tilt input, calibration, sound, settings, saves, start/pause/finish flow.
   A game calls PlankCore({key, goals, onStart, onFrame, onPause, onFinish}) and reads core.x / core.y (-1..1, y = forward). */
function PlankCore(cfg){
const $=i=>document.getElementById(i),clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t;
const CAP=!!window.__CAP,C={x:0,y:0,mode:'menu',snd:null,CAP};
const store={get(k,d){try{return JSON.parse(localStorage.getItem(cfg.key+'.'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem(cfg.key+'.'+k,JSON.stringify(v))}catch{}}};
const opt=C.opt=Object.assign({goal:120,lean:9,inv:false,snd:true},store.get('opt',{}));C.store=store;
/* ---- saves: this browser at once, plus the page's own database when it is there ---- */
let db=null,dbBusy=false,dbNext=null;C.dbState='none';
const push=async v=>{if(!db)return;if(dbBusy){dbNext=v;return}dbBusy=true;try{await db.doc('saves/main').set(v);C.dbState='saved'}catch{C.dbState='failed'}dbBusy=false;if(dbNext){const n=dbNext;dbNext=null;push(n)}};
C.save=(v,remote)=>{v.at=Date.now();store.set('save',v);if(remote)push(v)};C.load=()=>store.get('save',null);
C.sync=async cb=>{try{const d=await window.claude?.use?.('db');if(!d)return;const s=await d.doc('saves/main').get(),r=s.exists?JSON.parse(JSON.stringify(s.data())):null,l=C.load();if(r&&(!l||r.at>l.at)){store.set('save',r);cb(r)}if(!(s.metadata&&s.metadata.fromCache&&!s.exists)){db=d;if(l&&(!r||l.at>r.at))push(l)}}catch{}};
/* ---- tilt ---- */
const M=C.M={ok:false,rx:0,ry:0,zx:0,zy:0,last:0,hist:[],far:0};
function leanFrom(ax,ay,az,ang){if(az<0){ax=-ax;ay=-ay;az=-az}const a=ang*Math.PI/180,c=Math.cos(a),s=Math.sin(a),r=ax*c-ay*s,u=ax*s+ay*c,D=180/Math.PI;return[Math.atan2(-r,Math.hypot(az,u))*D,Math.atan2(-u,Math.hypot(az,r))*D]}
const angle=()=>screen.orientation?.angle??(window.orientation||0);
function onMotion(e){const g=e.accelerationIncludingGravity;if(!g||g.x==null||g.z==null)return;const now=performance.now(),k=1-Math.exp(-Math.min(.1,(now-M.last)/1000||.016)*14),v=[g.x,g.y,g.z];M.last=now;M.g=M.ok?M.g.map((q,i)=>lerp(q,v[i],k)):v;M.ok=true;aim()}
function aim(){const a=angle();[M.rx,M.ry]=leanFrom(...M.g,a);if(M.zero)[M.zx,M.zy]=leanFrom(...M.zero,a)}
const dz=v=>Math.sign(v)*Math.max(0,Math.abs(v)-.35);
/* Leaning hard, or resting against the board's stop for a while, must never end a plank: be slow and sure. */
function dropped(dt){const x=M.rx-M.zx,y=M.ry-M.zy,m=Math.hypot(x,y);M.far=m>Math.max(40,opt.lean*3)?M.far+dt:0;if(M.far>2.5)return 2.5;M.hist.push([x,y,dt]);let tot=0;for(let i=M.hist.length;i--;){tot+=M.hist[i][2];if(tot>12.4){M.hist.splice(0,i);break}}
 if(tot>=12&&m>4){const xs=M.hist.map(h=>h[0]),ys=M.hist.map(h=>h[1]);if(Math.max(...xs)-Math.min(...xs)<.2&&Math.max(...ys)-Math.min(...ys)<.2)return 12}return 0}
/* ---- mouse, touch, keys for the desk ---- */
const keys={};let drag=null;addEventListener('keydown',e=>{keys[e.key]=1;if(e.key=='Escape')pause()});addEventListener('keyup',e=>keys[e.key]=0);
/* a drop of sweat counts as a touch, so pausing takes two quick taps in the same place */
let tap=null;const twice=e=>{if(!e.isPrimary)return false;const t=performance.now(),p=tap,g=p?t-p[2]:0,ok=p&&g>80&&g<450&&Math.hypot(e.clientX-p[0],e.clientY-p[1])<70;tap=ok?null:[e.clientX,e.clientY,t];return ok};
$('gl').addEventListener('pointerdown',e=>{if(C.mode!='play')return;if(M.ok){if(twice(e))pause();return}drag=[e.clientX,e.clientY]});addEventListener('pointermove',e=>{if(drag&&!M.ok){C.x=clamp((e.clientX-drag[0])/80,-1,1);C.y=clamp(-(e.clientY-drag[1])/80,-1,1)}});addEventListener('pointerup',()=>{if(drag){drag=null;C.x=C.y=0}});
function read(dt){if(M.ok){C.x=clamp(dz(M.rx-M.zx)/opt.lean,-1,1);C.y=clamp(dz(M.ry-M.zy)/opt.lean,-1,1)*(opt.inv?-1:1)}else if(!drag){const k=1-Math.exp(-dt*8),d=(a,b)=>(keys[a]?1:0)-(keys[b]?1:0);C.x=lerp(C.x,d('ArrowRight','ArrowLeft'),k);C.y=lerp(C.y,d('ArrowUp','ArrowDown'),k)}}
/* ---- sound ---- */
const hz=m=>440*2**((m-69)/12);
class Snd{constructor(ctx){this.c=ctx;this.o=ctx.createGain();this.o.gain.value=1;const k=ctx.createDynamicsCompressor();this.o.connect(k);k.connect(ctx.destination);this.mus=ctx.createGain();this.mus.gain.value=.55;this.mus.connect(this.o);const n=ctx.createBuffer(1,ctx.sampleRate*.6,ctx.sampleRate),d=n.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;this.n=n;this.i=0;this.next=0}
 tone(f,t,d,v,type='triangle',out=this.o,f2){const o=this.c.createOscillator(),g=this.c.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.006);g.gain.exponentialRampToValueAtTime(.0008,t+d);o.connect(g);g.connect(out);o.start(t);o.stop(t+d+.02)}
 noise(t,d,v,f,out=this.o,type='bandpass',f2){const s=this.c.createBufferSource(),b=this.c.createBiquadFilter(),g=this.c.createGain();s.buffer=this.n;b.type=type;b.frequency.setValueAtTime(f,t);if(f2)b.frequency.exponentialRampToValueAtTime(f2,t+d);b.Q.value=1;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0008,t+d);s.connect(b);b.connect(g);g.connect(out);s.start(t);s.stop(t+d)}
 note(m,...a){this.tone(hz(m),...a)}}
C.Snd=Snd;C.fx=(k,a)=>{if(C.mode=='menu')return;C.events?.push([C.time||0,k,a]);if(C.snd&&opt.snd)cfg.fx(C.snd,k,C.snd.c.currentTime+.005,a)};C.events=[];
C.say=s=>{if(!opt.snd||CAP)return;try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(s);u.rate=1.08;speechSynthesis.speak(u)}catch{}};
/* ---- flow ---- */
const show=C.show=id=>['menu','setup','paused','done'].forEach(k=>$(k).hidden=k!=id);
let warned=0,setupT=0,last=0,samples=[],wake=null,fresh=true,arg;
async function askMotion(){try{const p=await Promise.race([window.claude?.use?.('permissions'),new Promise(r=>setTimeout(()=>r(null),2500))]);if(p&&await p.state?.('motion')!='unavailable')await Promise.race([p.request(['motion']),new Promise(r=>setTimeout(r,30000))])}catch{}
 try{if(typeof DeviceMotionEvent!='undefined'&&DeviceMotionEvent.requestPermission)await DeviceMotionEvent.requestPermission()}catch{}
 removeEventListener('devicemotion',onMotion);addEventListener('devicemotion',onMotion);for(let i=0;i<12&&!M.ok;i++)await new Promise(r=>setTimeout(r,100))}
const awake=async()=>{try{wake=await navigator.wakeLock.request('screen')}catch{wake=null}};let busy=false;
C.begin=async a=>{if(busy)return;busy=true;arg=a;if(!C.snd){try{C.snd=new Snd(new (window.AudioContext||window.webkitAudioContext)())}catch{}}C.snd?.c.resume?.();if(!M.ok)await askMotion();
 if(!M.ok&&!warned&&matchMedia('(pointer:coarse)').matches){warned=1;$('note').textContent=location.protocol!='https:'?'Chrome blocks tilt in a downloaded file. Open the game from its https web link. Tap again to play by dragging.':'No tilt signal here. Open this page in Chrome and allow motion; tilt does not work inside the Claude app. Tap again to play by dragging.';busy=false;return}
 try{if(!document.fullscreenElement&&M.ok)await document.documentElement.requestFullscreen({navigationUI:'hide'});await screen.orientation?.lock?.(screen.orientation.type)}catch{}
 await awake();busy=false;$('note').textContent='';$('setNote').textContent=wake||!M.ok?'':'If your screen dims on its own, set its timeout to 10 minutes first.';fresh=true;C.mode='setup';setupT=M.ok?10:3;samples=[];last=0;$('hud').hidden=true;show('setup')};
const put=(e,v)=>{if(e.textContent!==v)e.textContent=v};
function setup(dt){setupT-=dt;const n=Math.ceil(setupT);put($('count'),String(Math.max(1,n)));put($('setMsg'),!M.ok?'Drag anywhere, or use arrow keys':n>3?'Get into your plank':'Hold it level and still');
 if(M.ok){if(setupT<2.5)samples.push(M.g);const s=v=>clamp(v*5,-66,66);$('dish').firstElementChild.style.transform=`translate(${s(M.rx)}px,${s(-M.ry)}px)`}
 if(n<=3&&n>0&&n!=last){last=n;if(C.snd&&opt.snd)cfg.fx(C.snd,'tick',C.snd.c.currentTime)}
 if(setupT<=0){if(samples.length){const md=i=>samples.map(a=>a[i]).sort((a,b)=>a-b)[samples.length>>1];M.zero=[md(0),md(1),md(2)];aim()}M.hist=[];M.far=0;C.x=C.y=0;go()}}
function go(){show('');$('hud').hidden=false;C.mode='play';if(C.snd){C.snd.next=C.snd.c.currentTime+.1;C.snd.i=0}if(fresh){C.time=0;C.events=[];cfg.onStart(arg);fresh=false}C.fx('go')}
C.quick=a=>{arg=a;fresh=true;go()};
function pause(){if(C.mode!='play')return;C.mode='paused';cfg.onPause?.();show('paused')}
C.finish=back=>{C.mode='done';$('hud').hidden=true;cfg.onFinish(Math.max(0,C.time-back));C.mode='play';C.fx('end');C.mode='done';show('done')};
$('resume').onclick=()=>{C.mode='setup';setupT=M.ok?6:2;samples=[];last=0;show('setup')};$('finish').onclick=()=>C.finish(0);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else if(C.mode!='menu')awake()});
/* the phone can hold sound back at the start or cut it off later, so keep asking for it */
setInterval(()=>{const c=C.snd?.c;if(c&&!document.hidden&&(C.mode=='setup'||C.mode=='play')&&c.state!='running'&&c.state!='closed')c.resume().catch(()=>{})},700);
C.choice=(row,list,key)=>{$(row).innerHTML=list.map(([v,l])=>`<button data-v="${v}">${l}</button>`).join('');const up=()=>[...$(row).children].forEach(b=>b.setAttribute('aria-pressed',+b.dataset.v==opt[key]));$(row).onclick=e=>{const v=e.target.dataset.v;if(v){opt[key]=+v;store.set('opt',opt);up()}};up()};
C.choice('goalRow',cfg.goals.map(s=>[s,(s/60|0)+':'+String(s%60).padStart(2,'0')]),'goal');C.choice('leanRow',[[6,'A little'],[9,'Medium'],[13,'A lot']],'lean');
for(const k of['inv','snd']){const b=$(k),u=()=>b.setAttribute('aria-pressed',opt[k]);b.onclick=()=>{opt[k]=!opt[k];store.set('opt',opt);u()};u()}
C.frame=dt=>{if(C.mode=='setup')setup(dt);if(C.mode=='play'){C.time+=dt;if(!window.__BOT){read(dt);const b=M.ok?dropped(dt):0;if(b){C.finish(b);return cfg.onFrame(dt)}}
  if(C.snd&&!CAP){C.snd.mus.gain.value=opt.snd?.55:0;cfg.bars(C.snd,C.snd.c.currentTime+.6,C.time)}}else if(C.snd&&!CAP)C.snd.mus.gain.setTargetAtTime(0,C.snd.c.currentTime,.05);cfg.onFrame(dt)};
C.run=()=>{if(CAP)return;let p=performance.now();const loop=n=>{const dt=Math.min(.05,(n-p)/1000);p=n;C.frame(dt);requestAnimationFrame(loop)};requestAnimationFrame(loop)};
C.audio=async(dur,evs)=>{const sr=44100,c=new OfflineAudioContext(1,dur*sr,sr),s=new Snd(c);s.next=.1;for(let t=0;t<dur;t+=.5)cfg.bars(s,t+.5,t);for(const[a,k,b]of evs)if(a<dur-.1)cfg.fx(s,k,a+.005,b);const L=(await c.startRendering()).getChannelData(0),o=new Int16Array(L.length);for(let i=0;i<L.length;i++)o[i]=clamp(L[i],-1,1)*32767;let r='';const u=new Uint8Array(o.buffer);for(let i=0;i<u.length;i+=32768)r+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(r)};
C.leanFrom=leanFrom;return C}
