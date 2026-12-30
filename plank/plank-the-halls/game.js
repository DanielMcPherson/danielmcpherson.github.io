'use strict';
{
const $=i=>document.getElementById(i), T=THREE, CAP=!!window.__CAP;
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t, ss=t=>t*t*(3-2*t);
let seed=CAP?7:(Math.random()*1e9)|0;
const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}, pick=a=>a[(rnd()*a.length)|0], rr=(a,b)=>a+rnd()*(b-a);
const mmss=s=>{s=Math.max(0,Math.floor(s));return (s/60|0)+':'+String(s%60).padStart(2,'0')};
const store={get(k,d){try{return JSON.parse(localStorage.getItem('pth.'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('pth.'+k,JSON.stringify(v))}catch{}}};
const opt=Object.assign({goal:120,lean:9,inv:false,snd:true},store.get('opt',{}));

/* ---------- tuning ---------- */
const XMAX=6, YMIN=5.4, YMID=7.6, YMAX=11.6, SPRINT=30;
const speedAt=t=>t>=S.goal?33:21+8*clamp(t/90,0,1);

/* ---------- scene ---------- */
const ren=new T.WebGLRenderer({canvas:$('gl'),antialias:true,preserveDrawingBuffer:CAP});
const scene=new T.Scene(), cam=new T.PerspectiveCamera(60,1,.1,420);
const HORIZON=new T.Color('#e58aa0'), FOG=new T.Color('#8b5a9c');
scene.fog=new T.Fog(FOG,45,165);
scene.add(new T.HemisphereLight('#c9b8ff','#8a5f9e',2.1));
const sun=new T.DirectionalLight('#ffd9c4',2.6);sun.position.set(-6,10,9);scene.add(sun);
const lit=new T.MeshLambertMaterial({vertexColors:true,flatShading:true}), glow=new T.MeshBasicMaterial({vertexColors:true,fog:false});
function P(geo,col,x=0,y=0,z=0,o={}){let g=geo.index?geo.toNonIndexed():geo.clone();
  const m=new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(o.rx||0,o.ry||0,o.rz||0)),new T.Vector3(o.sx||o.s||1,o.sy||o.s||1,o.sz||o.s||1));
  g.applyMatrix4(m);const n=g.attributes.position.count,c=new T.Color(col),a=new Float32Array(n*3);for(let i=0;i<n;i++)c.toArray(a,i*3);g.setAttribute('color',new T.BufferAttribute(a,3));return g}
function merge(l){const out=new T.BufferGeometry();for(const k of['position','normal','color']){let n=0;l.forEach(g=>n+=g.attributes[k].array.length);const a=new Float32Array(n);n=0;l.forEach(g=>{a.set(g.attributes[k].array,n);n+=g.attributes[k].array.length});out.setAttribute(k,new T.BufferAttribute(a,3))}return out}
const box=(x,y,z)=>new T.BoxGeometry(x,y,z), cyl=(a,b,h,n=8)=>new T.CylinderGeometry(a,b,h,n), sph=(r,n=10)=>new T.SphereGeometry(r,n,Math.ceil(n*.7)), cone=(r,h,n=8)=>new T.ConeGeometry(r,h,n), tor=(r,t,a=6.2832)=>new T.TorusGeometry(r,t,8,22,a);
const prism=(w,h,d)=>{const s=new T.Shape([new T.Vector2(-w/2,0),new T.Vector2(w/2,0),new T.Vector2(0,h)]);const g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:false});g.translate(0,0,-d/2);return g};
const star5=(R,r,d)=>{const p=[];for(let i=0;i<10;i++){const a=i*Math.PI/5+Math.PI/2,q=i%2?r:R;p.push(new T.Vector2(Math.cos(a)*q,Math.sin(a)*q))}const g=new T.ExtrudeGeometry(new T.Shape(p),{depth:d,bevelEnabled:false});g.translate(0,0,-d/2);return g};
const SNOW='#fdf4ff', XCOL=['#ff4d5e','#ffd36b','#58e08a','#6fc4ff'];
function houseGeo(wall,trim){const L=[P(box(4.4,2.4,5.4),wall,0,1.2),P(prism(5.4,1.6,6),SNOW,0,2.4),P(box(5.3,.16,5.9),trim,0,2.36),P(box(.9,1.5,.12),trim,0,.75,2.75),
  P(box(1.3,1.7,1.3),'#b0483f',0,4.1),P(box(1.7,.3,1.7),SNOW,0,5),P(sph(.9,8),SNOW,-2.6,.1,3,{sy:.6}),P(sph(1.1,8),SNOW,2.7,.1,2.8,{sy:.5})];
  const G=[P(box(.95,.95,.1),'#ffd98a',-1.4,1.35,2.74),P(box(.95,.95,.1),'#ffd98a',1.4,1.35,2.74),P(box(.7,.5,.1),'#ffc46b',0,3.1,3.02)];
  L.push(P(box(.08,.95,.14),trim,-1.4,1.35,2.76),P(box(.08,.95,.14),trim,1.4,1.35,2.76));
  for(let i=0;i<=5;i++)for(const s of[-1,1])G.push(P(sph(.11,5),XCOL[(i+(s>0))%4],s*2.7*(1-i/5),2.42+1.6*i/5,3.08));return[merge(L),merge(G)]}
const pineGeo=(()=>{const L=[P(cyl(.35,.45,1.6),'#5d3b39',0,.8)],G=[P(star5(.55,.24,.16),'#ffe28a',0,9.6)];
  [[2.1,3.4,2.6],[1.7,3,4.7],[1.2,2.8,6.8]].forEach(([r,h,y],k)=>{L.push(P(cone(r,h,9),['#1f6f5c','#26806a','#2f9178'][k],0,y),P(cone(r*.62,h*.55,9),SNOW,0,y+h*.24));for(let i=0;i<7;i++){const a=i*.9+k;G.push(P(sph(.13,5),XCOL[(i+k)%4],Math.cos(a)*r*.86,y-h*.36,Math.sin(a)*r*.86))}});return[merge(L),merge(G)]})();
const strG=(()=>{const L=[],G=[];for(const s of[-1,1])L.push(P(cyl(.14,.18,8.4,6),'#6b4a63',s*9,0),P(sph(.35,7),SNOW,s*9,4.3));
  for(let i=0;i<=26;i++){const u=i/13-1;G.push(P(sph(.24,6),XCOL[i%4],u*9,-.75+u*u*.75+4.2-4.2))}return[merge(L),merge(G)]})();
const balG=(()=>{const L=[P(sph(1.5,12),SNOW,0,-1),P(sph(1.05,12),SNOW,0,1.05),P(cone(.17,.8,6),'#ff8a3c',0,1.05,1.3,{rx:Math.PI/2}),P(tor(.85,.2),'#d8263c',0,.3,0,{rx:Math.PI/2}),P(cyl(.8,.8,.12,12),'#33264f',0,1.95),P(cyl(.52,.55,.8,12),'#33264f',0,2.35),P(cyl(.56,.57,.18,12),'#d8263c',0,2.1),P(cyl(.03,.03,5,4),'#ffffff',0,-4.6)];
  for(const s of[-1,1])L.push(P(sph(.12,6),'#33264f',s*.36,1.35,.92));for(let i=0;i<3;i++)L.push(P(sph(.13,6),'#33264f',0,-.4-i*.5,1.42-.02*i));return[merge(L),null]})();
const starG=[null,merge([P(star5(.75,.34,.25),'#ffe07a')])];
const wreG=(()=>{const L=[P(tor(2.35,.38),'#1f7a58'),P(tor(2.35,.2),'#38a679',0,0,.3)],G=[];for(let i=0;i<14;i++){const a=i*Math.PI/7;G.push(P(sph(.18,6),XCOL[i%4],Math.cos(a)*2.35,Math.sin(a)*2.35,.42))}
  L.push(P(cone(.5,1.1,5),'#d8263c',-.6,-2.35,.5,{rz:-Math.PI/2}),P(cone(.5,1.1,5),'#d8263c',.6,-2.35,.5,{rz:Math.PI/2}),P(sph(.3,8),'#ff5a6b',0,-2.35,.6));return[merge(L),merge(G)]})();
const HOUSES=[houseGeo('#c9606b','#fff1e6'),houseGeo('#5b7fc0','#fff1e6'),houseGeo('#d99a5b','#7a3148')];
const beamTex=(()=>{const c=document.createElement('canvas');c.width=32;c.height=128;const g=c.getContext('2d'),a=g.createLinearGradient(0,128,0,0);a.addColorStop(0,'rgba(255,255,255,.95)');a.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=a;g.fillRect(0,0,32,128);return new T.CanvasTexture(c)})();
const dotTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),a=g.createRadialGradient(32,32,0,32,32,32);a.addColorStop(0,'#fff');a.addColorStop(.25,'rgba(255,255,255,.75)');a.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=a;g.fillRect(0,0,64,64);return new T.CanvasTexture(c)})();
const beamGeo=cyl(1.15,.75,7,14).clone();beamGeo.translate(0,3.5,0);
const sprite=(col,s)=>{const m=new T.Sprite(new T.SpriteMaterial({map:dotTex,color:col,blending:T.AdditiveBlending,depthWrite:false,transparent:true,fog:false}));m.scale.setScalar(s);return m};
function make(kind,v=0){const [l,g]=kind=='house'?HOUSES[v]:{pine:pineGeo,string:strG,balloon:balG,star:starG,wreath:wreG}[kind];const o=new T.Group();if(l)o.add(new T.Mesh(l,lit));if(g)o.add(new T.Mesh(g,glow));
  if(kind=='house'){const b=new T.Mesh(beamGeo,new T.MeshBasicMaterial({map:beamTex,color:'#ffd36b',transparent:true,opacity:.6,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false}));b.position.y=5.1;o.add(b);o.beam=b}
  if(kind=='star'){const s=sprite('#ffb94a',2.6);s.material.opacity=.45;o.add(s)}
  scene.add(o);return o}

/* sky */
const sky=new T.Mesh(new T.SphereGeometry(380,24,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{t:{value:0},a:{value:0}},vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 d;uniform float t,a;void main(){float h=clamp(d.y,0.,1.);vec3 c=mix(vec3(.93,.52,.58),vec3(.46,.27,.62),smoothstep(0.,.22,h));c=mix(c,vec3(.13,.09,.32),smoothstep(.16,.62,h));
 float x=atan(d.x,-d.z)*3.;float w=sin(x*1.7+t*.5)*.05+sin(x*4.1-t*.8)*.025;float b=smoothstep(.0,.04,h-.2-w)*smoothstep(.34,.0,h-.2-w);float r=.6+.4*sin(x*22.+sin(t+x*3.)*3.);c+=a*b*r*mix(vec3(.15,.95,.6),vec3(.75,.35,1.),smoothstep(.22,.45,h));gl_FragColor=vec4(c,1.);}`}));
scene.add(sky);
const far=new T.Group();scene.add(far);
{const n=420,p=new Float32Array(n*3);for(let i=0;i<n;i++){const a=rnd()*6.28,e=.22+rnd()*1.2;p.set([Math.sin(a)*Math.cos(e)*340,Math.sin(e)*340,Math.cos(a)*Math.cos(e)*340],i*3)}const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));far.add(new T.Points(g,new T.PointsMaterial({color:'#fff4e0',size:2.2,sizeAttenuation:false,fog:false,transparent:true,opacity:.85})));
 const m=new T.Mesh(new T.CircleGeometry(17,40),new T.MeshBasicMaterial({color:'#fff3d6',fog:false}));m.position.set(74,86,-300);far.add(m);const h=sprite('#ffcf9a',95);h.material.opacity=.4;h.position.copy(m.position).multiplyScalar(1.05);h.material.depthTest=false;h.renderOrder=-1;far.add(h);
 const L=[];for(let i=0;i<26;i++){const a=(i/25-.5)*2.9,hh=16+rnd()*26;L.push(P(cone(30,hh,5),'#7a5aa6',Math.sin(a)*250,hh/2-3,-Math.cos(a)*250,{ry:i}),P(cone(12,hh*.4,5),'#efd3ee',Math.sin(a)*249,hh*.8-2.7,-Math.cos(a)*249,{ry:i}))}
 far.add(new T.Mesh(merge(L),new T.MeshLambertMaterial({vertexColors:true,flatShading:true,fog:false})))}
/* ground */
const gTex=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.fillStyle='#efe0fa';g.fillRect(0,0,256,256);for(let i=0;i<70;i++){g.fillStyle=i%2?'#e3d0f3':'#f8eefe';const x=rnd()*256,y=rnd()*256,w=8+rnd()*26,h=3+rnd()*7;for(const a of[-256,0,256])for(const b of[-256,0,256]){g.beginPath();g.ellipse(x+a,y+b,w,h,0,0,7);g.fill()}}const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(16,20);t.colorSpace=T.SRGBColorSpace;return t})();
const ground=new T.Mesh(new T.PlaneGeometry(320,400),new T.MeshLambertMaterial({map:gTex}));ground.rotation.x=-Math.PI/2;scene.add(ground);
const shadow=new T.Mesh(new T.CircleGeometry(1.7,20),new T.MeshBasicMaterial({color:'#4b3078',transparent:true,opacity:.35,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.05;scene.add(shadow);

/* sleigh */
const sleigh=new T.Group(), body=new T.Group();sleigh.add(body);scene.add(sleigh);
{const sh=new T.Shape();sh.moveTo(-1.5,.2);sh.lineTo(1.2,.2);sh.quadraticCurveTo(1.9,.4,1.75,1.25);sh.quadraticCurveTo(1.3,.85,.8,.85);sh.lineTo(-.5,.85);sh.quadraticCurveTo(-1.1,1,-1.35,1.75);sh.quadraticCurveTo(-1.95,1.2,-1.5,.2);
 const g=new T.ExtrudeGeometry(sh,{depth:1.7,bevelEnabled:true,bevelSize:.08,bevelThickness:.08,bevelSegments:1,curveSegments:5});g.translate(0,0,-.85);g.rotateY(Math.PI/2);
 const L=[P(g,'#d8263c')];for(const s of[-1,1])L.push(P(box(.12,.12,3.5),'#ffd36b',s*.8,-.22),P(tor(.42,.06,Math.PI),'#ffd36b',s*.8,.2,-1.75,{ry:Math.PI/2,rz:0}),P(box(.09,.5,.09),'#ffd36b',s*.8,0,.9),P(box(.09,.5,.09),'#ffd36b',s*.8,0,-.8),P(box(.1,.12,2.9),'#ffd36b',s*.96,.95,.1));
 L.push(P(box(1.75,.13,.1),'#ffd36b',0,1.62,1.5),P(box(1.5,.09,.1),'#ffd36b',0,.42,1.6),P(tor(.36,.11),'#2f9d6c',0,1,1.62),P(sph(.12,6),'#ff8fb0',0,.68,1.72));L.push(P(sph(.85,10),'#2f9d6c',0,1.45,.85,{sy:1.05}),P(tor(.4,.12),'#ffd36b',0,2.15,.85,{rx:Math.PI/2}),P(box(.55,.55,.55),'#6fc4ff',-.42,2.3,.75,{ry:.4}),P(box(.5,.5,.5),'#ff8fb0',.4,2.28,1,{ry:.9}),P(box(.58,.12,.58),'#fff',-.42,2.32,.75,{ry:.4}));
 L.push(P(sph(.62,10),'#d8263c',0,1.35,-.45,{sy:1.1}),P(tor(.55,.12),'#fff',0,1.05,-.45,{rx:Math.PI/2}),P(sph(.36,10),'#ffd2b8',0,2.05,-.5),P(sph(.38,9),'#fff',0,1.9,-.62,{sy:.9}),P(tor(.36,.11),'#fff',0,2.22,-.48,{rx:Math.PI/2}),P(cone(.36,.75,9),'#e23a4d',0,2.6,-.42,{rx:.35}),P(sph(.14,7),'#fff',0,2.92,-.26));
 const sm=new T.Mesh(merge(L),lit);sm.scale.setScalar(.8);body.add(sm)}
const deer=[];const deerG=(()=>{const f='#a8683f',L=[P(sph(.42,9),f,0,.95,0,{sz:1.75}),P(cyl(.16,.23,.75,7),f,0,1.4,-.7,{rx:-.5}),P(sph(.25,8),f,0,1.78,-.98,{sz:1.45}),P(sph(.13,6),'#fff1e0',0,1.08,.74),P(tor(.27,.06),'#d8263c',0,1.32,-.65,{rx:1})];
 for(const s of[-1,1])L.push(P(cyl(.035,.05,.7,5),'#f1d9b0',s*.22,2.25,-.85,{rz:-s*.45}),P(cyl(.03,.035,.35,5),'#f1d9b0',s*.42,2.35,-.85,{rz:-s*1.2}),P(cone(.08,.25,5),f,s*.26,1.92,-.8,{rz:-s*1.3}));return merge(L)})(), legG=(()=>{const g=P(cyl(.085,.06,.85,5),'#8a5230',0,-.42);return merge([g])})();
for(let i=0;i<5;i++){const g=new T.Group();g.add(new T.Mesh(deerG,lit));g.legs=[];for(const[x,z]of[[-.2,-.5],[.2,-.5],[-.2,.5],[.2,.5]]){const l=new T.Mesh(legG,lit);l.position.set(x,.8,z);g.add(l);g.legs.push(l)}
 const lead=i==4;g.position.set(lead?0:(i%2?1.05:-1.05),lead?.75:.05+.35*(i>>1),lead?-8.2:-3.4-2.5*(i>>1));g.base=g.position.clone();g.scale.setScalar(1.12);if(lead){const n=new T.Mesh(sph(.13,8),new T.MeshBasicMaterial({color:'#ff3347',fog:false}));n.position.set(0,1.76,-1.36);g.add(n);const h=sprite('#ff3347',2.6);h.position.copy(n.position);g.add(h);g.halo=h}body.add(g);deer.push(g)}
{const g=new T.BufferGeometry();const p=[];for(const s of[-1,1])p.push(s*.5,.9,-1.3,s*1.05,1.5,-3.4,s*1.05,1.5,-3.4,s*1.05,1.9,-5.9,s*1.05,1.9,-5.9,0,2.2,-8.2);g.setAttribute('position',new T.Float32BufferAttribute(p,3));body.add(new T.LineSegments(g,new T.LineBasicMaterial({color:'#7a2136'})))}

/* particles and snow */
const NP=360,pp=new Float32Array(NP*3).fill(-999),pc=new Float32Array(NP*3),pv=new Float32Array(NP*3),pl=new Float32Array(NP);let pi=0;
const pg=new T.BufferGeometry();pg.setAttribute('position',new T.BufferAttribute(pp,3));pg.setAttribute('color',new T.BufferAttribute(pc,3));
const pts=new T.Points(pg,new T.PointsMaterial({map:dotTex,size:.5,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false}));pts.frustumCulled=false;scene.add(pts);
const tc=new T.Color();function spark(x,y,z,col,n,sp,vz=0){for(let k=0;k<n;k++){const i=pi=(pi+1)%NP;pp.set([x,y,z],i*3);const a=Math.random()*6.28,e=Math.random()*2-1,q=sp*(.4+Math.random()*.6);pv.set([Math.cos(a)*q*Math.sqrt(1-e*e),e*q+sp*.3,Math.sin(a)*q*Math.sqrt(1-e*e)+vz],i*3);tc.set(col).toArray(pc,i*3);pl[i]=1}}
const NS=700,sp=new Float32Array(NS*3);for(let i=0;i<NS;i++)sp.set([rnd()*50,rnd()*28,rnd()*60],i*3);const sg=new T.BufferGeometry();const sa=new Float32Array(NS*3);sg.setAttribute('position',new T.BufferAttribute(sa,3));const snow=new T.Points(sg,new T.PointsMaterial({map:dotTex,color:'#fff',size:.34,transparent:true,opacity:.85,depthWrite:false,fog:false}));snow.frustumCulled=false;scene.add(snow);

/* side village */
const SPAN=190,decor=[];for(let i=0;i<44;i++){const s=i%2?1:-1,h=rnd()<.55,o=make(h?'house':'pine',(rnd()*3)|0);if(o.beam)o.beam.visible=false;const k=h?1.05:rr(.55,.9);o.scale.setScalar(k);o.position.x=s*(h?rr(14,30):rr(12,36));o.rotation.y=h?-s*.35:0;o.d=(i>>1)*(SPAN/22)+rnd()*5;decor.push(o)}

/* ---------- run state ---------- */
const S={mode:'menu',goal:120,t:0,dist:0,v:21,x:0,y:YMID,vx:0,vy:0,tx:0,ty:0,score:0,gifts:0,bull:0,combo:0,mult:1,slow:0,inv:0,phase:0,shake:0,said:{},hits:0};
let objs=[],wps=[],falling=[],genD=0,genT=0,lastPat='',events=[];const free={};
function spawn(kind,d,x,y,e={}){const v=kind=='house'?(rnd()*3)|0:0,key=kind+v;let m=(free[key]||[]).pop()||make(kind,v);m.visible=true;m.position.set(x,y,-d);m.scale.setScalar(1);m.rotation.set(0,0,0);if(m.beam){m.beam.visible=true;m.beam.material.color.set('#ffd36b')}objs.push(Object.assign({kind,key,d,x,y,m,hit:false},e))}
function release(o){o.m.visible=false;(free[o.key]=free[o.key]||[]).push(o.m)}
const wp=(d,x,y)=>wps.push({d,x,y});
function route(d){let i=0;while(i<wps.length-1&&wps[i+1].d<d)i++;const a=wps[i],b=wps[i+1]||a;const u=b.d>a.d?ss(clamp((d-a.d)/(b.d-a.d),0,1)):0;return[lerp(a.x,b.x,u),lerp(a.y,b.y,u)]}
function stars(d0,d1,n){for(let i=0;i<n;i++){const d=lerp(d0,d1,(i+.5)/n),[x,y]=route(d);spawn('star',d,x,y)}}
const PAT={
 calm(D){wp(D(1),0,YMID);wp(D(2.6),0,YMID);stars(D(1),D(2.6),4);return 2.8},
 houses(D){const n=4;let x=lastX(),t=.9;for(let i=0;i<n;i++){let nx;do nx=pick([-4.4,-2.2,0,2.2,4.4]);while(Math.abs(nx-x)<2);x=nx;spawn('house',D(t),x,0);const y=rnd()<.6?5.8:7;const p=wps[wps.length-1].d;wp(D(t),x,y);stars(p+(D(t)-p)*.35,D(t)-6,2);t+=1.45}return t-.4},
 hold(D){const s=pick([-1,1]);wp(D(1),s*4.6,YMID);wp(D(3.4),s*4.6,YMID);stars(D(1),D(3.4),9);wp(D(4.6),0,YMID);spawn('house',D(4.7),0,0);return 5.1},
 wave(D){wp(D(1),0,5.8);wp(D(2.2),0,11);wp(D(3.4),0,5.8);wp(D(4.6),0,11);stars(D(.8),D(4.6),14);return 5},
 strings(D){let t=1.2,up=rnd()<.5;for(let i=0;i<3;i++){spawn('string',D(t),0,8.7);const y=up?11.2:5.7,x=rr(-2,2);wp(D(t)-7,x,y);wp(D(t)+3,x,y);stars(D(t)-8,D(t)+2,4);up=!up;t+=1.75}return t-.5},
 pines(D){let t=1.2,g=0;for(let i=0;i<4;i++){let n;do n=pick([-4,-1.5,1.5,4]);while(Math.abs(n-g)<2.4);g=n;for(const x of[-7.4,-4.6,-1.6,1.6,4.6,7.4])if(Math.abs(x-g)>2.9)spawn('pine',D(t),x,0);wp(D(t)-4,g,7);wp(D(t)+3,g,7);stars(D(t)-7,D(t)+3,3);t+=1.7}return t-.5},
 balloons(D){let t=1.1,s=pick([-1,1]);for(let i=0;i<4;i++){spawn('balloon',D(t),-s*1.6,rr(7,9.4),{ph:rnd()*6});wp(D(t)-2,s*3.4,rr(6,9));wp(D(t)+3,s*3.4,7);if(i%2)spawn('house',D(t)+10,s*3.4,0);stars(D(t)-6,D(t)+1,2);s=-s;t+=1.75}return t-.5},
 wreaths(D){let t=1.1,a=rnd()*6;for(let i=0;i<5;i++){const x=Math.cos(a)*3.8,y=8.3+Math.sin(a)*2.3;spawn('wreath',D(t),x,y);wp(D(t),x,y);const p=wps[wps.length-2].d;stars(p+(D(t)-p)*.4,D(t)-5,2);a+=1.35;t+=1.35}return t-.4}};
const lastX=()=>wps.length?wps[wps.length-1].x:0;
function gen(){while(genD<S.dist+175){const v=speedAt(genT),d0=genD,D=s=>d0+s*v;let set=genT<12?['houses','hold']:genT<30?['houses','hold','wave','wreaths']:genT<S.goal?['houses','houses','hold','wave','strings','pines','balloons','wreaths']:['houses','wreaths','wave','houses','pines'];
  let k=genT==0?'calm':(genT>25&&lastPat!='calm'&&rnd()<.16)?'calm':pick(set.filter(p=>p!=lastPat));if(!wps.length)wp(0,0,YMID);const dur=PAT[k](D);lastPat=k;genD=D(dur);genT+=dur}
 while(wps.length>3&&wps[1].d<S.dist-10)wps.shift()}
function reset(goal){objs.forEach(release);objs=[];falling.forEach(f=>scene.remove(f.m));falling=[];wps=[];genD=0;genT=0;lastPat='';events=[];Object.assign(S,{goal,t:0,dist:0,v:21,x:0,y:YMID,vx:0,vy:0,tx:0,ty:0,score:0,gifts:0,bull:0,combo:0,mult:1,slow:0,inv:0,phase:0,shake:0,said:{},hits:0});decor.forEach((o,i)=>o.d=(i>>1)*(SPAN/22)+(i*7%5));gen()}

/* ---------- sound (all synthesised; tunes are traditional) ---------- */
const NOTE={A3:57,B3:59,C4:60,D4:62,E4:64,F4:65,Fs4:66,G4:67,A4:69,B4:71,C5:72,Cs5:73,D5:74,E5:76,Fs5:78,G5:79};const hz=m=>440*2**((m-69)/12);
/* [note, eighths] with one chord root per bar of 8 */
const JB=['B4 2 B4 2 B4 4','B4 2 B4 2 B4 4','B4 2 D5 2 G4 3 A4 1','B4 8','C5 2 C5 2 C5 3 C5 1','C5 2 B4 2 B4 2 B4 1 B4 1','B4 2 A4 2 A4 2 B4 2','A4 4 D5 4','B4 2 B4 2 B4 4','B4 2 B4 2 B4 4','B4 2 D5 2 G4 3 A4 1','B4 8','C5 2 C5 2 C5 3 C5 1','C5 2 B4 2 B4 2 B4 1 B4 1','D5 2 D5 2 C5 2 A4 2','G4 8'],JBc='GGGGCGADGGGGCGDG';
const DH=['D5 3 C5 1 B4 2 A4 2','G4 2 A4 2 B4 2 G4 2','A4 1 B4 1 C5 1 A4 1 B4 3 A4 1','G4 2 Fs4 2 G4 4','D5 3 C5 1 B4 2 A4 2','G4 2 A4 2 B4 2 G4 2','A4 1 B4 1 C5 1 A4 1 B4 3 A4 1','G4 2 Fs4 2 G4 4','A4 3 B4 1 C5 2 A4 2','B4 3 C5 1 D5 2 A4 2','B4 1 Cs5 1 D5 2 E5 1 Fs5 1 G5 2','Fs5 2 E5 2 D5 4','D5 3 C5 1 B4 2 A4 2','G4 2 A4 2 B4 2 G4 2','E5 1 E5 1 E5 1 E5 1 D5 3 C5 1','B4 2 A4 2 G4 4'],DHc='GGDGGGDGDGGDGGCG';
const SONG=[];for(const[m,c]of[[JB,JBc],[DH,DHc]])m.forEach((bar,i)=>{const a=bar.split(' '),ns=[];let p=0;for(let k=0;k<a.length;k+=2){ns.push([p,NOTE[a[k]],+a[k+1]]);p+=+a[k+1]}SONG.push({ns,root:{G:43,C:48,D:50,A:45}[c[i]],minor:c[i]=='A'&&false})});
class Snd{constructor(ctx){this.c=ctx;this.o=ctx.createGain();this.o.gain.value=1.15;const k=ctx.createDynamicsCompressor();this.o.connect(k);k.connect(ctx.destination);this.mus=ctx.createGain();this.mus.gain.value=.5;this.mus.connect(this.o);const n=ctx.createBuffer(1,ctx.sampleRate*.3,ctx.sampleRate),d=n.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;this.n=n;this.i=0;this.next=0}
 tone(f,t,d,v,type='triangle',out=this.o,f2){const o=this.c.createOscillator(),g=this.c.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.008);g.gain.exponentialRampToValueAtTime(.0008,t+d);o.connect(g);g.connect(out);o.start(t);o.stop(t+d+.02)}
 bell(m,t,d,v,out=this.o){this.tone(hz(m),t,d,v,'triangle',out);this.tone(hz(m)*2.01,t,d*.7,v*.4,'sine',out);this.tone(hz(m)*5.4,t,.12,v*.18,'sine',out)}
 noise(t,d,v,f,out=this.o){const s=this.c.createBufferSource(),b=this.c.createBiquadFilter(),g=this.c.createGain();s.buffer=this.n;b.type='bandpass';b.frequency.value=f;b.Q.value=1.4;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0008,t+d);s.connect(b);b.connect(g);g.connect(out);s.start(t);s.stop(t+d)}
 bars(until,bpm){while(this.next<until){const e=30/bpm,b=SONG[this.i%SONG.length],t=this.next,o=this.mus;for(const[p,m,l]of b.ns)this.bell(m+12,t+p*e,Math.max(.3,l*e*1.5),.2,o);
  for(let k=0;k<8;k++)this.noise(t+k*e,.06,k%2?.07:.13,7200,o);for(let k=0;k<4;k++){this.tone(hz(b.root+(k%2?7:0)),t+k*2*e,e*1.8,.26,'triangle',o);for(const q of[12,16,19])this.tone(hz(b.root+q),t+(k*2+1)*e,e*.8,.05,'square',o)}this.next+=8*e;this.i++}}
 fx(k,t,a=0){const s=(m,d,l=.35,v=.2)=>this.bell(m,t+d,l,v);if(k=='star')this.bell(84+[0,2,4,7,9,12][a%6],t,.22,.1);if(k=='gift'){s(79,0);s(83,.07);s(86,.14,.5)}if(k=='bull'){s(79,0);s(83,.06);s(86,.12);s(91,.18,.7,.24)}if(k=='wreath'){s(83,0);s(90,.08,.6)}if(k=='hit'){this.tone(170,t,.35,.4,'sawtooth',this.o,50);this.noise(t,.25,.5,700)}
  if(k=='goal'||k=='win')[67,71,74,79,83,86].forEach((m,i)=>s(m,i*.09,.9,.2));if(k=='tick')this.bell(79,t,.2,.2);if(k=='go')[79,83,86,91].forEach((m,i)=>s(m,i*.05,.6));if(k=='end')[86,83,79].forEach((m,i)=>s(m,i*.16,.8))}}
let snd=null;const bpmNow=()=>S.t>=S.goal?204:172;
function fx(k,a){if(S.mode=='menu')return;events.push([S.t,k,a]);if(snd&&opt.snd)snd.fx(k,snd.c.currentTime+.005,a)}
function say(s){if(!opt.snd||CAP)return;try{const u=new SpeechSynthesisUtterance(s);u.rate=1.05;speechSynthesis.speak(u)}catch{}}

/* ---------- hud ---------- */
const hudEl={time:$('time'),phase:$('phase'),bar:$('bar').firstChild,g:$('gifts'),s:$('score'),m:$('mult'),pop:$('pop'),dot:$('lean').firstElementChild,flash:$('flash')};let popT=0;
function pop(s,c='#fff6f2',d=.9){hudEl.pop.textContent=s;hudEl.pop.style.color=c;popT=d;S.popD=d}
const set=(e,v)=>{if(e.textContent!==v)e.textContent=v};
function hud(dt){const left=S.goal-S.t;set(hudEl.time,mmss(S.t));
 if(S.phase==0){set(hudEl.phase,left>0&&left<=30?`${Math.ceil(left)} seconds to your goal`:`Goal ${mmss(S.goal)}`);hudEl.bar.style.width=100*S.t/S.goal+'%'}
 else if(S.phase==1){set(hudEl.phase,`North Pole sprint: ${Math.ceil(S.goal+SPRINT-S.t)}. Double points`);hudEl.bar.style.width=100*(S.t-S.goal)/SPRINT+'%'}
 else{set(hudEl.phase,'Overtime. Triple points');hudEl.bar.style.width='100%'}
 set(hudEl.g,`${S.gifts} presents`);set(hudEl.s,S.score.toLocaleString('en-US'));set(hudEl.m,S.mult>1?`x${S.mult}`:'');
 hudEl.dot.style.transform=`translate(${S.tx*24}px,${S.ty*24}px)`;popT-=dt;const u=clamp(popT/(S.popD||1),0,1);hudEl.pop.style.opacity=Math.min(1,u*2.5);hudEl.pop.style.transform=`translateY(${-(1-u)*40}px)`;hudEl.flash.style.opacity=S.inv>.9?.32*(S.inv-.9)/.6:0}

/* ---------- simulation ---------- */
/* S.tx: -1 left..1 right; S.ty: -1 full forward..1 full back */
const pm=()=>S.phase+1;
function add(n){S.score+=n*S.mult*pm()}
function bump(){S.combo++;const m=Math.min(5,1+(S.combo/4|0));if(m>S.mult){S.mult=m;pop(`Combo x${m}`,'#ffd36b')}}
function crash(){if(S.inv>0)return;S.inv=1.5;S.slow=1;S.combo=0;S.mult=1;S.shake=1;S.hits++;spark(S.x,S.y+1,-S.dist-2,'#ffffff',30,9);fx('hit');pop('Bonk!','#ffb3bd');try{navigator.vibrate?.(120)}catch{}}
function sim(dt,bot){S.t+=dt;S.slow=Math.max(0,S.slow-dt*.8);S.inv=Math.max(0,S.inv-dt);S.shake=Math.max(0,S.shake-dt*2.4);
 S.v=lerp(S.v,speedAt(S.t)*(1-.45*S.slow),1-Math.exp(-dt*4));S.dist+=S.v*dt;gen();
 if(bot){const[x,y]=route(S.dist+S.v*.17),w=S.t;S.tx=clamp((x+Math.sin(w*1.9)*.35+Math.sin(w*5.3)*.12)/XMAX,-1,1);const yy=y+Math.sin(w*2.3)*.18;S.ty=clamp(yy>YMID?(yy-YMID)/(YMAX-YMID):(yy-YMID)/(YMID-YMIN),-1,1)}
 const gx=S.tx*XMAX,gy=S.ty>0?lerp(YMID,YMAX,S.ty):lerp(YMID,YMIN,-S.ty),k=1-Math.exp(-dt*6.5),ox=S.x,oy=S.y;S.x=lerp(S.x,gx,k);S.y=lerp(S.y,gy,k);S.vx=lerp(S.vx,(S.x-ox)/dt,.2);S.vy=lerp(S.vy,(S.y-oy)/dt,.2);
 for(const o of objs){const ahead=o.d-S.dist;if(o.kind=='balloon')o.y+=Math.sin(S.t*2+o.ph)*dt*.5;if(o.hit||ahead>7)continue;const dx=Math.abs(S.x-o.x),dy=Math.abs(S.y+.8-o.y);
  if(o.kind=='house'){if(ahead<5&&ahead>-1.5&&dx<1.95){o.hit=true;const bull=S.y<6.6&&dx<1.5;S.gifts++;if(bull)S.bull++;add(bull?100:50);bump();if(popT<.3||bull)pop(bull?'Bullseye!':'Delivered',bull?'#ffd36b':'#fff6f2');fx(bull?'bull':'gift');drop(o,bull)}}
  else if(ahead<1.2&&ahead>-1.6){if(o.kind=='star'&&dx<1.7&&dy<1.8){o.hit=true;o.m.visible=false;add(10);S.stars=(S.stars||0)+1;spark(o.x,o.y,-o.d,'#ffd36b',7,5,-S.v*.8);fx('star',S.stars)}
   else if(o.kind=='wreath'&&Math.hypot(S.x-o.x,S.y+.8-o.y)<2.6){o.hit=true;add(75);bump();spark(o.x,o.y,-o.d,'#58e08a',26,9,-S.v*.7);fx('wreath');pop('Wreath!','#8df0b4')}
   else if(o.kind=='pine'&&dx<1.55&&S.y<9.6)crash();else if(o.kind=='balloon'&&dx<2&&dy<2.2)crash();else if(o.kind=='string'&&Math.abs(S.y+.5-(o.y-.5))<.95)crash()}}
 for(let i=objs.length;i--;)if(objs[i].d<S.dist-14){release(objs[i]);objs.splice(i,1)}
 const live=S.mode!='menu',once=(k,f)=>{if(!S.said[k]){S.said[k]=1;f()}};
 if(live){if(S.goal>=90&&S.t>=S.goal/2)once('half',()=>{say('Halfway');pop('Halfway','#ffd36b',1.4)});if(S.t>=S.goal-30&&S.goal>45)once('l30',()=>say('Thirty seconds to your goal'));
  if(S.phase==0&&S.t>=S.goal){S.phase=1;fx('goal');say('Goal! Thirty more seconds to the North Pole');pop('Goal! Now 30 more','#ffd36b',2.2);spark(S.x,S.y+2,-S.dist-8,'#ffd36b',60,14,-S.v)}
  if(S.phase==1){const r=Math.ceil(S.goal+SPRINT-S.t);if(r<=5&&r>0)once('c'+r,()=>{fx('tick');say(''+r)});if(S.t>=S.goal+SPRINT){S.phase=2;fx('win');say('North Pole! Everything from here is a bonus');pop('North Pole!','#8df0b4',2.4);for(const c of XCOL)spark(S.x,S.y+3,-S.dist-10,c,40,17,-S.v)}}}}
const giftG=merge([P(box(.8,.8,.8),'#ff4d5e'),P(box(.84,.84,.2),'#fff'),P(box(.2,.84,.84),'#fff'),P(tor(.2,.07),'#fff',-.2,.5),P(tor(.2,.07),'#fff',.2,.5)]);
function drop(o,b){const m=new T.Mesh(giftG,lit);scene.add(m);falling.push({m,o,t:0,b,x:S.x,y:S.y+1.6,z:-S.dist})}

/* ---------- drawing ---------- */
let clock=0;
function draw(dt){clock+=dt;const z=-S.dist;
 sleigh.position.set(S.x,S.y+Math.sin(clock*3)*.08,z);body.rotation.z=clamp(-S.vx*.055,-.65,.65);body.rotation.y=clamp(-S.vx*.022,-.3,.3);body.rotation.x=clamp(S.vy*.045,-.4,.4);sleigh.visible=!(S.inv>0&&(S.inv*9|0)%2);
 deer.forEach((g,i)=>{const f=clock*11+i*1.3;g.position.y=g.base.y+Math.sin(f)*.13;g.position.x=g.base.x-S.vx*.012*(i==4?4:2+(i>>1));g.legs.forEach((l,k)=>l.rotation.x=Math.sin(f+(k>1?2.4:0)+(k%2)*.5)*.85);if(g.halo)g.halo.scale.setScalar(2.3+Math.sin(clock*7)*.5)});
 for(const o of objs){o.m.position.y=o.kind=='house'||o.kind=='pine'?0:o.y;if(o.kind=='star')o.m.rotation.y=clock*2.5+o.d;if(o.kind=='wreath')o.m.rotation.z=Math.sin(clock*2+o.d)*.12;if(o.m.beam)o.m.beam.material.opacity=o.hit?Math.max(0,o.m.beam.material.opacity-dt*1.2):.5+.16*Math.sin(clock*5);if(o.kind=='balloon')o.m.rotation.z=Math.sin(clock*1.6+o.d)*.12}
 for(let i=falling.length;i--;){const f=falling[i];f.t+=dt/.3;const u=Math.min(1,f.t);f.m.position.set(lerp(f.x,f.o.x,ss(u)),lerp(f.y,5,u*u)+Math.sin(u*3.14)*.6,lerp(f.z,-f.o.d,u));f.m.rotation.set(u*4,u*3,0);if(u==1){scene.remove(f.m);falling.splice(i,1);spark(f.o.x,5.6,-f.o.d,f.b?'#ffd36b':'#58e08a',f.b?34:20,8,-S.v*.35);if(f.o.m.beam)f.o.m.beam.material.color.set('#58e08a')}}
 for(const o of decor){while(o.d<S.dist-16)o.d+=SPAN;o.position.z=-o.d}
 if(S.mode!='x'){const gold=S.phase>0;for(const q of[-1,1])if(gold||Math.random()<.5)spark(S.x+q*.65,S.y-.2,z+1.6,gold?XCOL[(Math.random()*4)|0]:'#ffb050',1,.7,-S.v*.72)}
 for(let i=0;i<NP;i++)if(pl[i]>0){pl[i]-=dt*1.25;for(let k=0;k<3;k++)pp[i*3+k]+=pv[i*3+k]*dt;pv[i*3+1]-=5*dt;const q=1-dt*1.6;pc[i*3]*=q;pc[i*3+1]*=q;pc[i*3+2]*=q;if(pl[i]<=0)pp[i*3+1]=-999}pg.attributes.position.needsUpdate=pg.attributes.color.needsUpdate=true;
 const wrap=(a,n)=>((a%n)+n)%n,cx=cam.position.x;for(let i=0;i<NS;i++){sa[i*3]=cx-25+wrap(sp[i*3]+Math.sin(clock+i)*.5-cx,50);sa[i*3+1]=wrap(sp[i*3+1]-clock*(2+i%3*.6),28);sa[i*3+2]=z+12-wrap(sp[i*3+2]-S.dist,60)}sg.attributes.position.needsUpdate=true;
 ground.position.z=z-150;gTex.offset.y=(S.dist/20)%1;shadow.position.set(S.x,.06,z);
 const port=cam.aspect<1,back=port?15:12;cam.fov=port?68:56;const sh=S.shake*.5;cam.position.set(S.x*.78+Math.sin(clock*61)*sh,S.y*.62+9.2+Math.sin(clock*47)*sh,z+back);cam.lookAt(S.x*.84,S.y*.72+(port?(S.mode=='menu'?-5:-.4):2.2),z-16);cam.updateProjectionMatrix();
 sky.position.copy(cam.position);far.position.set(cam.position.x,0,cam.position.z);sky.material.uniforms.t.value=clock;const A=sky.material.uniforms.a;A.value=lerp(A.value,S.phase>0?1:.0,1-Math.exp(-dt*1.5));ren.render(scene,cam)}
function size(){const w=innerWidth,h=innerHeight;ren.setPixelRatio(Math.min(devicePixelRatio,2));ren.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}addEventListener('resize',size);size();

/* ---------- tilt input ---------- */
const M={ok:false,rx:0,ry:0,zx:0,zy:0,last:0,hist:[]};let samples=[];
/* pure: gravity in the phone's frame + screen angle -> [right lean, forward lean] in degrees */
function leanFrom(ax,ay,az,ang){if(az<0){ax=-ax;ay=-ay;az=-az}const a=ang*Math.PI/180,c=Math.cos(a),s=Math.sin(a),r=ax*c-ay*s,u=ax*s+ay*c,D=180/Math.PI;return[Math.atan2(-r,Math.hypot(az,u))*D,Math.atan2(-u,Math.hypot(az,r))*D]}
const angle=()=>screen.orientation?.angle??(window.orientation||0);
function onMotion(e){const g=e.accelerationIncludingGravity;if(!g||g.x==null||g.z==null)return;const now=performance.now(),k=1-Math.exp(-Math.min(.1,(now-M.last)/1000||.016)*14),v=[g.x,g.y,g.z];M.last=now;M.g=M.ok?M.g.map((q,i)=>lerp(q,v[i],k)):v;M.ok=true;aim()}
function aim(){const a=angle();[M.rx,M.ry]=leanFrom(...M.g,a);if(M.zero)[M.zx,M.zy]=leanFrom(...M.zero,a)}
function readTilt(){if(!M.ok)return;const x=M.rx-M.zx,f=M.ry-M.zy,dz=v=>Math.sign(v)*Math.max(0,Math.abs(v)-.35);S.tx=clamp(dz(x)/opt.lean,-1,1);S.ty=clamp(dz(f)/opt.lean,-1,1)*(opt.inv?1:-1);S.ty=S.ty||0}
/* off the board: tipped far past play range, or resting at an angle with no human wobble */
function dropped(dt){if(!M.ok)return 0;const x=M.rx-M.zx,y=M.ry-M.zy,m=Math.hypot(x,y);M.far=m>Math.max(40,opt.lean*3)?(M.far||0)+dt:0;if(M.far>2.5)return 2.5;M.hist.push([x,y,dt]);let tot=0;for(let i=M.hist.length;i--;){tot+=M.hist[i][2];if(tot>12.4){M.hist.splice(0,i);break}}
 if(tot>=12&&m>4){let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const h of M.hist){a=Math.min(a,h[0]);b=Math.max(b,h[0]);c=Math.min(c,h[1]);d=Math.max(d,h[1])}if(b-a<.2&&d-c<.2)return 12}return 0}
/* fallback: drag or arrow keys */
const keys={};let drag=null;addEventListener('keydown',e=>{keys[e.key]=1;if(S.mode=='play'&&(e.key=='Escape'))pause()});addEventListener('keyup',e=>keys[e.key]=0);
/* a drop of sweat counts as a touch, so pausing takes two quick taps in the same place */
let tap=null;const twice=e=>{if(!e.isPrimary)return false;const t=performance.now(),p=tap,g=p?t-p[2]:0,ok=p&&g>80&&g<450&&Math.hypot(e.clientX-p[0],e.clientY-p[1])<70;tap=ok?null:[e.clientX,e.clientY,t];return ok};
$('gl').addEventListener('pointerdown',e=>{if(S.mode!='play')return;if(M.ok){if(twice(e))pause();return}drag=[e.clientX,e.clientY]});addEventListener('pointermove',e=>{if(drag&&!M.ok){S.tx=clamp((e.clientX-drag[0])/90,-1,1);S.ty=clamp(-(e.clientY-drag[1])/90,-1,1)}});addEventListener('pointerup',()=>{if(drag){drag=null;S.tx=S.ty=0}});
function readKeys(dt){if(M.ok||drag)return;const x=(keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0),y=(keys.ArrowUp?1:0)-(keys.ArrowDown?1:0),k=1-Math.exp(-dt*7);S.tx=lerp(S.tx,x,k);S.ty=lerp(S.ty,y,k)}

/* ---------- flow ---------- */
const show=id=>['menu','setup','paused','done'].forEach(k=>$(k).hidden=k!=id);
let warned=0,setupT=0,wake=null,lastTick=0;
async function askMotion(){
 try{const p=await Promise.race([window.claude?.use?.('permissions'),new Promise(r=>setTimeout(()=>r(null),2500))]);if(p&&await p.state?.('motion')!='unavailable')await Promise.race([p.request(['motion']),new Promise(r=>setTimeout(r,30000))])}catch{}
 try{if(typeof DeviceMotionEvent!='undefined'&&DeviceMotionEvent.requestPermission)await DeviceMotionEvent.requestPermission()}catch{}
 removeEventListener('devicemotion',onMotion);addEventListener('devicemotion',onMotion);
 for(let i=0;i<12&&!M.ok;i++)await new Promise(r=>setTimeout(r,100))}
async function stayAwake(){try{wake=await navigator.wakeLock.request('screen')}catch{wake=null}}
async function begin(){$('start').disabled=true;if(!snd){try{snd=new Snd(new (window.AudioContext||window.webkitAudioContext)())}catch{}}snd?.c.resume?.();
 if(!M.ok)await askMotion();
 if(!M.ok&&!warned&&matchMedia('(pointer:coarse)').matches){warned=1;$('note').textContent=note();$('start').textContent='Play by dragging';$('start').disabled=false;return}
 $('start').textContent='Start';
 try{if(!document.fullscreenElement&&M.ok)await document.documentElement.requestFullscreen({navigationUI:'hide'});await screen.orientation?.lock?.(screen.orientation.type)}catch{}
 await stayAwake();$('start').disabled=false;
 $('setNote').textContent=wake||!M.ok?'':'If your screen dims on its own, set its timeout to 10 minutes before you start.';S.goal=opt.goal;reset(opt.goal);S.mode='setup';setupT=M.ok?10:4;samples=[];lastTick=0;show('setup');$('hud').hidden=true}
const note=()=>!window.isSecureContext||!/^https/.test(location.protocol)?'Chrome blocks tilt in a downloaded file. Open the game from its https web link instead.':'No tilt signal here. To play on the board, open this page in Chrome on your phone and allow motion. Tilt does not work inside the Claude app.';
function setup(dt){setupT-=dt;const n=Math.ceil(setupT);set($('count'),String(Math.max(1,n)));set($('setMsg'),!M.ok?'Drag anywhere, or use arrow keys':n>3?'Get into your plank':'Hold it level and still');
 if(M.ok){if(setupT<2.5)samples.push(M.g);const s=v=>clamp(v*5,-66,66);$('dish').firstElementChild.style.transform=`translate(${s(M.rx)}px,${s(-M.ry)}px)`}
 if(n<=3&&n>0&&n!=lastTick){lastTick=n;if(snd&&opt.snd)snd.fx('tick',snd.c.currentTime)}
 if(setupT<=0){if(samples.length){const md=i=>samples.map(a=>a[i]).sort((a,b)=>a-b)[samples.length>>1];M.zero=[md(0),md(1),md(2)];aim()}M.hist=[];M.far=0;show('');$('hud').hidden=false;S.mode='play';if(snd){snd.next=snd.c.currentTime+.1;snd.i=0}fx('go');pop('Go!')}}
function pause(){if(S.mode!='play')return;S.mode='paused';show('paused');snd?.mus.gain.setTargetAtTime(0,snd.c.currentTime,.05)}
$('resume').onclick=()=>{S.mode='setup';setupT=M.ok?6:2;samples=[];lastTick=0;show('setup');if(snd)snd.mus.gain.setTargetAtTime(.5,snd.c.currentTime,.1)};
$('finish').onclick=()=>finish(0);$('again').onclick=begin;$('start').onclick=begin;$('toMenu').onclick=menu;
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else if(S.mode!='menu')stayAwake()});
setInterval(()=>{const c=snd?.c;if(c&&!document.hidden&&(S.mode=='setup'||S.mode=='play')&&c.state!='running'&&c.state!='closed')c.resume().catch(()=>{})},700);
function finish(back){const t=Math.max(0,S.t-back);S.mode='done';$('hud').hidden=true;fx('end');snd?.mus.gain.setTargetAtTime(0,snd.c.currentTime,.1);
 const b=store.get('best',{t:0,s:0}),nt=t>b.t,ns=S.score>b.s;if(t>5)store.set('best',{t:Math.max(t,b.t),s:Math.max(S.score,b.s)});
 $('verdict').textContent=t>=S.goal+SPRINT?'You made it to the North Pole.':t>=S.goal?'Goal reached, and then some.':t>=S.goal*.6?'Solid shift. Santa approves.':'A warm-up lap. The elves have seen worse.';
 $('final').textContent=mmss(t);$('finalSub').textContent=t>=S.goal?`${Math.floor(t-S.goal)} seconds past your ${mmss(S.goal)} goal`:`Goal was ${mmss(S.goal)}`;$('rG').textContent=S.gifts;$('rB').textContent=S.bull;$('rS').textContent=S.score.toLocaleString('en-US');
 $('bests').textContent=(nt&&t>5?'New longest plank! ':`Longest plank ${mmss(b.t)}. `)+(ns&&t>5?'New top score!':`Top score ${b.s.toLocaleString('en-US')}.`);show('done')}
function menu(){S.mode='menu';reset(120);S.t=20;$('hud').hidden=true;show('menu');$('note').textContent=''}
function choice(row,list,key){$(row).innerHTML=list.map(([v,l])=>`<button data-v="${v}">${l}</button>`).join('');const up=()=>[...$(row).children].forEach(b=>b.setAttribute('aria-pressed',+b.dataset.v==opt[key]));$(row).onclick=e=>{const v=e.target.dataset.v;if(v){opt[key]=+v;store.set('opt',opt);up()}};up()}
choice('goalRow',[[60,'1:00'],[90,'1:30'],[120,'2:00'],[180,'3:00'],[240,'4:00']],'goal');choice('leanRow',[[6,'A little'],[9,'Medium'],[13,'A lot']],'lean');
for(const[id,k]of[['inv','inv'],['snd','snd']]){const b=$(id),u=()=>b.setAttribute('aria-pressed',opt[k]);b.onclick=()=>{opt[k]=!opt[k];store.set('opt',opt);u()};u()}

function frame(dt){if(S.mode=='menu'){sim(dt,true);if(S.t>100)S.t=20}
 else if(S.mode=='setup'){setup(dt)}
 else if(S.mode=='play'){if(window.__BOT)sim(dt,true);else{readTilt();readKeys(dt);sim(dt,false);const b=dropped(dt);if(b)finish(b)}hud(dt);if(snd&&!CAP){snd.mus.gain.value=opt.snd?.5:0;snd.bars(snd.c.currentTime+.6,bpmNow())}}
 draw(S.mode=='paused'||S.mode=='done'?dt*.15:dt)}
menu();
if(!CAP){let p=performance.now();const loop=n=>{const dt=Math.min(.05,(n-p)/1000);p=n;frame(dt);requestAnimationFrame(loop)};requestAnimationFrame(loop)}
/* test and filming hooks */
window.__pth={snd:()=>snd,begin,sim,readTilt,S,M,opt,frame,reset,leanFrom,dropped,onMotion,show,finish,events:()=>events,play(goal){reset(goal);S.mode='play';show('');$('hud').hidden=false;fx('go');pop('Go!')},
 async audio(dur,evs,goal){const sr=44100,c=new OfflineAudioContext(2,dur*sr,sr),s=new Snd(c);s.next=.1;let t=0;while(t<dur){t+=.5;s.bars(t,t>=goal?204:172)}for(const[a,k,b]of evs)if(a<dur-.1)s.fx(k,a+.005,b);const b=await c.startRendering();const L=b.getChannelData(0),o=new Int16Array(L.length);for(let i=0;i<L.length;i++)o[i]=clamp(L[i],-1,1)*32767;let r='';const u=new Uint8Array(o.buffer);for(let i=0;i<u.length;i+=32768)r+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(r)}};
}
