'use strict';
/* Fringe Club: Unlicensed. A plank game wrapped around the real salon engine (game.js, expressions.js, moments.js, maya.mjs).
   The engine draws her, her hair and her reactions. This file is the barber: it turns leaning into tool strokes, turns the chair, and runs the appointments. */
{
const G=i=>document.getElementById(i),lp=(a,b,t)=>a+(b-a)*t,TAU=Math.PI*2,R=Math.random,pick=a=>a[(R()*a.length)|0],CAP=!!window.__CAP;
const sst=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)},mmss=s=>{s=Math.max(0,Math.floor(s));return(s/60|0)+':'+String(s%60).padStart(2,'0')};
const now=()=>performance.now(),by=Object.fromEntries(clients.map(c=>[c.asset,c]));
/* ---------- who comes in ---------- */
const QUEUE=['hana','jols','sara','luna','sona','ana','emily','got','mana','lucy','ip'];   // the order they hear about the place
const VOICE={hana:1.25,sara:1.05,jols:.95,sona:1.1,ana:1.3,mana:1.2,emily:1.35,lucy:1.15,luna:.85,got:.9,ip:1};
const ABOUT={hana:'will try anything twice',jols:'dared herself to come',sara:'asked to see the license',luna:'does not blink enough',sona:'here for the color',ana:'has a wedding at four',emily:'thinks this is the dentist',got:'says do what you feel',mana:'giggles at scissors',lucy:'brought a coupon',ip:'regrets it already'};
/* an appointment: what she says, then the jobs. Each job is a tool and how it asks you to move */
const ORDERS=[
 {say:'Just a trim. Same as last time, whoever that was.',t:[['cut','sweep'],['dry','hold']]},
 {say:'Take a little off the sides. And the little off the other sides.',t:[['clip','hold',3],['cut','sweep']]},
 {say:'I want to look like I own a boat.',t:[['clip','hold',4],['dye','circle','#499be0']]},
 {say:'My horoscope said change. It did not say what.',t:[['dye','hold'],['cut','sweep']]},
 {say:'Something low maintenance. I have a lot of geese.',t:[['clip','circle',2]],short:1},
 {say:'Make me look like my passport photo. I do not have a passport photo.',t:[['cut','sweep'],['clip','hold',3]]},
 {say:'I would like to be taken seriously by pigeons.',t:[['dye','circle','#e4ded7'],['clip','hold',2]]},
 {say:'My ex is at the bakery next door. Go big.',t:[['dye','hold','#c8243a'],['dry','circle']]},
 {say:'Can you do layers? I want at least forty.',t:[['cut','sweep'],['cut','hold']]},
 {say:'Do you do eyebrows? No? Then do not do eyebrows.',t:[['clip','hold',3],['dye','hold']]},
 {say:'I need it aerodynamic. I am not going to say why.',t:[['clip','circle',1],['dry','hold']]},
 {say:'Business in the front. What is the back doing lately?',t:[['cut','hold'],['dye','circle','#9a69d9']]},
 {say:'I brought a picture. It is of a dog, but look at the attitude.',t:[['cut','sweep'],['brush','circle']]},
 {say:'Surprise me. Not like the man at the zoo.',t:[['dye','circle'],['clip','hold',0]]},
 {say:'Could you make it longer? No rush.',t:[['grow','circle'],['brush','hold']],needs:3},
 {say:'I want volume. Loud volume.',t:[['grow','hold'],['dry','circle']],needs:3},
 {say:'One half for work, one half for the weekend.',t:[['dye','hold','#eb5e89'],['clip','hold',2]]},
 {say:'I have to be on television. As a witness.',t:[['cut','sweep'],['dye','hold','#242130']]},
 {say:'Nothing crazy. Crazy is extra, I assume?',t:[['clip','hold',2],['dye','circle']]},
 {say:'My sister said you could not do a mullet. I have five dollars on you.',t:[['cut','hold'],['clip','hold',3]]},
 {say:'I am going undercover at a children\'s party.',t:[['dye','circle','#edcd48'],['dye','hold','#eb5e89']]},
 {say:'Whatever you gave the last one. I passed her. She was crying, but it suited her.',t:[['clip','circle',3],['cut','sweep']]},
 {say:'I would like to start a rumor.',t:[['dye','hold','#4cb48d'],['clip','hold',0]]},
 {say:'Is that a real diploma? It says swimming.',t:[['cut','sweep'],['dye','hold']]},
];
const WASH=['Oh, that is nice. Is that shampoo?','The water is warm! The last place used soup.','Mmm. Do not stop. Do not talk, either.','I could fall asleep. Legally, should I?','Is the foam supposed to have a shape?','You have soft elbows for a barber.'];
const AHEAD={clip:['That is a confident noise.','Are those for sheep?','I can hear my thoughts now!','Breezy. Is it breezy in here?','Keep going, I have hats.'],cut:['That sounded expensive.','Snip snip! Ha. Ha.','Was that the good side?','I felt that one leave.','My hat is going to be so surprised.'],dye:['Is it meant to tingle?','What color is that? Do not tell me.','It smells like a birthday.','Do I have a forehead? Is that blue?'],dry:['WHAT?','I CANNOT HEAR YOU. IT IS LOVELY.','It is like driving a convertible into a wall.'],grow:['Oh! Oh, that is new.','It tickles on the inside.','Is this from a pharmacy or a garden?'],brush:['Ow. Lovely. Ow.','My grandmother did this. She also had opinions.','That is a knot. I named it.']};
/* what she says at the mirror: liked it, not sure, hated it */
const SAY={yes:['I LOVE it. Do not tell anyone who did this.','Oh. Oh! I am going to walk past the bakery. Twice.','I look like somebody with a secret.','My face makes sense now!','Ha! My mother is going to sit down.','I am going to have to buy a better coat.','Finally, hair that returns calls.','Is this legal? It should not be.'],
 eh:['It is... hair. That is definitely hair.','If I tilt my head, and you tilt yours...','I think it is growing on me. Is it growing?','Do you have another mirror?','It has confidence. I will try to match it.','I asked for less and somehow got more.'],
 no:['What have I done. What have YOU done.','I have a hat at home. I have several hats.','My own dog is going to bark.','Who taught you this? I want their name.','It was a trim. I said the word trim.','I will be telling people it was a fire.','Is the rest of it... over there?']};
const BACK={yes:['I am back! Strangers touched it. Do it again.','People keep asking who does my hair. I said a professional.','I told two friends. They told the police. Anyway!'],eh:['It grew out. I told people it was on purpose.','We need to talk about the left side.','I got used to it. So undo that.'],no:['You again. Good. Fix it.','I came back because nobody else will touch it.','I wore a helmet for a week. Hello.']};
const TIPS=['half a sandwich (the good half)','a coupon for a different salon','a very small spoon','three buttons and a wink','somebody else\'s library card','a signed photo of a horse','a warm grape','directions to a lake','one glove, left','a whistle that only Gary can hear','a compliment, folded','a jar of marbles, minus one','a ticket to a play that happened','a key. She would not say to what','a turnip with a face','a bus transfer from 1988','a tiny trophy for "Participation"','an IOU for an IOU','a harmonica with one note','a postcard from next door','a button that says ASK ME ABOUT SOUP','some advice about moths','an egg. Handle with care','a map of her garden','a tooth (probably a walnut)','a spare eyebrow','her second favorite pen','a ribbon for best goose','a recipe for toast','a single roller skate','a snow globe of this exact street','a bell, for emergencies'];
const NOTICES=['STATE BOARD OF HAIR. It has come to our attention that you are cutting hair. Please hold up your license in the window.','STATE BOARD OF HAIR. That was a fishing license.','STATE BOARD OF HAIR. We sent an inspector. She has not come back. She sent a photo. She looks incredible.','STATE BOARD OF HAIR. Kindly stop giving our inspectors bangs.','STATE BOARD OF HAIR. We are now mostly people you have shaved. The vote was close.','STATE BOARD OF HAIR. Re: your application. In the box marked EXPERIENCE you wrote "yes".','STATE BOARD OF HAIR. We hear you take walk-ins. Is Thursday good? Asking for the Board.','STATE BOARD OF HAIR. Your license is in the mail. It is a license for a boat. Do what you can with it.'];
const ISAY=['Good afternoon. I am a normal customer.','Hello. I have hair and no questions.','One haircut please, for my normal head.','I am here about the hair. As a fan.','Do not mind the clipboard. It is a snack.'];
const IEND=['I saw nothing. I look FANTASTIC.','My report will say "windy".','The Board will hear about this. They will want one.','I have forgotten why I came. Is that a mirror?','I am losing my clipboard. On purpose.'];
const NEON=['#ff3fb4','#3fe8ff','#c8ff3f','#ffb03f','#a04fff','#ff5a3c'];
const EXTRA=[{k:'party',sign:'The fuse box has gone. So have the rules',hint:'Any lean paints. The chair does the rest'},{k:'fountain',sign:'You have opened the wrong bottle of serum',hint:'Lean where you want more'},{k:'mow',sign:'Well, now somebody has to mow it',hint:'Hold a lean. Let the chair do it'},{k:'twins',sign:'A lady says "the same, but wrong"',hint:'Do whatever you did. Worse'}];
/* ---------- state ---------- */
const S={save:{v:1,runs:0,long:0,visits:0,hair:{},tips:[],insp:0,neon:0,rings:0},q:[],job:null,ph:'off',t:0,px:0,py:-23,lx:0,ly:0,fill:0,fills:0,tgt:null,spin:0,want:0,foam:[],today:[],tips:[],over:0,ex:0,moodT:0,busy:0,still:0,stillN:0,disg:-1,last:'',line:0,laps:0,ang:null,who:'',down:0,re:0,party:0,night:0,wash:0};
let C,photos={};try{photos=JSON.parse(localStorage.getItem('unlic.photos'))||{}}catch{}
let VT=0;if(CAP){performance.now=()=>VT;framePending=true}   // tests run on their own clock and draw by hand
/* ---------- her hair, kept small enough to save ---------- */
const d2=n=>clamp(Math.round(n),0,1295).toString(36).padStart(2,'0');
function packHair(){const P=[],L=locks.map(l=>d2(l.target)).join(''),K=locks.map(l=>{const c=l.dyed?l.color:l.color===l.base?'-':l.color;let i=P.indexOf(c);if(i<0)i=P.push(c)-1;return Math.min(i,35).toString(36)}).join('');return{c:locks[0].cut||'original',L,K,P,at:Date.now()}}
function wearHair(h){if(!h||h.L.length!=locks.length*2)return;const days=Math.max(0,(Date.now()-h.at)/864e5),grow=Math.min(70,6+days*4);startCut(h.c);locks.forEach((l,i)=>{const was=parseInt(h.L.substr(i*2,2),36)||0,full=l.target,c=h.P[parseInt(h.K[i],36)];l.target=l.length=Math.min(Math.max(full,was),was+grow);if(l.target<full-4&&l.target>=30)l.scissorGuide=full;l.fullLength=l.target;if(c&&c!='-'){l.color=c;l.dyed=true;l.rootLength=Math.min(l.target,(l.rootLength||0)+grow);l.roots??=l.base}});clippings=[];undoStack=[]}
/* ---------- appointments ---------- */
function roster(){return QUEUE.slice(0,clamp(4+Math.floor(S.save.visits/2),4,QUEUE.length))}
function nextClient(){const r=roster().filter(k=>k!=S.who&&!S.today.some(d=>d.k==k)),l=r.length?r:roster().filter(k=>k!=S.who);const fresh=l.filter(k=>!S.save.hair[k]);return fresh.length&&R()<.7?fresh[0]:pick(l)}
let lastO=[];function nextOrder(){const l=ORDERS.filter((o,i)=>!lastO.includes(i)&&(!o.needs||S.save.visits>=o.needs)),o=pick(l);lastO.push(ORDERS.indexOf(o));if(lastO.length>12)lastO.shift();return o}
const pal=()=>pick(colors.slice(0,10))[1];
let fetchModel=()=>{},dropModel=()=>{};import('./maya.mjs?style=moments1').then(m=>{fetchModel=m.fetchModel;dropModel=m.dropModel;prefetch()});
function prefetch(){if(!S.up)S.up=nextClient();for(const k of['-face','-arm'])fetchModel(S.up+k)?.catch?.(()=>{})}
function seat(k,extra){const i=clients.findIndex(c=>c.asset===k);clientIndex=i;S.who=k;S.disg=extra=='insp'?S.save.insp%5:-1;seatClient();const id=extra=='insp'?'insp':k;S.hairId=id;wearHair(S.save.hair[id]);S.foam=[];lockPaths=accessiblePaths(locks.map(makePath)).reverse();frame()}
const ready=()=>maya&&maya.asset===client.asset&&!loadingModel;
/* begin an appointment: curtain down, swap her in, curtain up */
function call(kind){S.kind=kind||'visit';S.ph='curtain';S.t=0;S.seated=0;up();S.job=null;S.tgt=null;const d=G('drape');d.classList.add('on');if(S.kind=='insp'){G('drapeText').textContent='Knock knock';C.fx('knock')}else G('drapeText').textContent=pick(['Next!','Who\'s next?','Next victim','Next, please','Do come in'])}
function plan(){const t=S.save.visits;let o,T0=[];if(S.kind=='insp'){o={say:ISAY[S.save.insp%ISAY.length]};T0=[['wash','circle'],['clip','hold',pick([1,2])],['dye','circle',pal()]]}else if(S.kind=='party'){o={say:'Is it dark in here, or is it me?'};T0=[['dye','circle','neon'],['dye','hold','neon'],['dye','circle','neon']]}else if(S.kind=='fountain'){o={say:'Just a drop of serum. Oh. You said a drop.'};T0=[['grow','circle'],['grow','hold'],['dry','circle']]}else if(S.kind=='mow'){o={say:'Everything must go.'};T0=[['clip','hold',1],['clip','circle',0]]}else{o=nextOrder();T0=[...(S.first||o.short||R()<.55?[['wash','circle']]:[]),...o.t];S.first=0}
 S.jobs=T0;S.ji=-1;const h=S.save.hair[S.hairId],b=h&&h.v;S.wait=S.waitSay='';S.tipT=0;newsT=0;say(S.kind=='visit'&&b&&R()<.75?pick(BACK[b]):o.say);S.order=o;S.fills=0;S.ph='hello';S.t=0;S.laps=0}
const NAME={wash:'Wash',clip:'Clippers',cut:'Scissors',dye:'Dye',dry:'Blow-dry',grow:'Growth serum',brush:'Brush'},HOW={circle:'follow the ring',hold:'stay in the ring',sweep:'follow the ring'},THING={wash:'shower',clip:'clippers',cut:'scissors',dye:'brush',dry:'dryer',grow:'serum',brush:'brush'};
function nextJob(){up();S.ji++;const j=S.jobs[S.ji];if(!j){S.ph='mirror';S.t=0;S.still=S.stillN=0;S.tgt=null;spinTo(0);for(const l of locks){l.wet=0;l.water=l.flow=0}sign('Hold still. She is looking');S.shot=S.told=0;return}
 const[k,pat,x]=j;S.job={k,pat,x,len:{circle:13,hold:16,sweep:13}[pat],side:(S.side=-(S.side||1))};S.ph='work';S.t=0;S.fill=0;S.line=3+R()*2;selectTool(k);if(k=='clip')clipLength=guards[x??2][2];if(k=='dye')dye=x=='neon'?NEON[0]:x||pal();S.spd=(S.spd>0?-1:1)*(S.kind=='party'?62:k=='wash'||k=='dry'||k=='brush'?0:k=='grow'?30:27);if(!S.spd)spinTo(0);C.fx('swap');pop(x=='neon'?'Spin art':NAME[k])}
const spinTo=a=>{S.spd=0;S.want=a};
/* ---------- barbering ---------- */
const ev=(x,y)=>{const r=canvas.getBoundingClientRect();return{pointerId:7,type:'pointerup',clientX:r.left+originX+x*scale,clientY:r.top+originY+y*scale}};
function down(x,y){if(S.down)return;fingerInput=false;beginTool(ev(x,y));undoStack.length=0;S.down=1;S.stroke=0}
function move(x,y){if(S.down)moveTool(ev(x,y))}
function up(){if(S.down||pointer){S.down=0;if(pointer)release(ev(S.px,S.py));pointer=undefined;undoStack.length=0}}
/* where a lean puts the tool: level is off her head, by her ear */
function spot(x,y,k){if(k=='wash')return[x*132,y>=0?-14-y*138:-14-y*112];const low=k=='cut'?128:k=='brush'||k=='dye'||k=='dry'?96:84;return[x*(k=='cut'?96:88),y>=0?-18-y*92:-18-y*low]}
/* the suggested lean, in the same -1..1 units as the player's */
function target(j,t){if(j.pat=='circle'){const half=j.len/2,d=t<half?1:-1,a=(t<half?t:t-half)*TAU/5.2*d*j.side+Math.PI/2;return{x:Math.cos(a)*.56,y:Math.sin(a)*.56}}
 if(j.pat=='sweep'){return{x:Math.sin(t*TAU/6.5)*.62*j.side,y:-.3-.12*Math.sin(t*.7)}}
 const h=t<8?0:1,u=h?t-8:t;if(u<1.2||u>7.4)return null;const s=h?-j.side:j.side,Y=j.k=='cut'?-.34:j.k=='clip'?[.12,.42,-.12][(S.ji+S.save.visits)%3]:.2;return{x:s*.56,y:Y}}
function work(dt){const j=S.job,k=j.k;S.t+=dt;const g=S.tgt=target(j,S.t),L=Math.hypot(C.x,C.y);
 const[tx,ty]=spot(C.x,C.y,k),e=1-Math.exp(-dt*7);S.px=lp(S.px,tx,e);S.py=lp(S.py,ty,e);
 const on=L>.17;if(k=='cut'){/* the blades walk along by themselves while he leans */if(on){if((S.snip=(S.snip||0)-dt)<0){S.snip=.34;const w=15*(S.sw=-(S.sw||1));up();down(S.px-w,S.py-3);move(S.px,S.py);move(S.px+w,S.py+3);S.hold=.2}else if(S.down&&(S.hold-=dt)<0)up();}else up()}
 else if(on){down(S.px,S.py);move(S.px+(k=='brush'?Math.sin(now()/130)*16:0),S.py+(k=='brush'?Math.cos(now()/130)*10:0));if((S.re-=dt)<0){S.re=1.6;up()}}else up();
 hoverPoint=on?null:{x:S.px*.5+66,y:S.py*.4+30};
 if(on){/* smooth rounds: count them both ways */const a=Math.atan2(C.y,C.x);if(S.ang!=null){let d=a-S.ang;d=Math.atan2(Math.sin(d),Math.cos(d));if(Math.abs(d)<.25)S.laps+=d/TAU}S.ang=a;if(k=='wash')lather(dt)}else S.ang=null;
 if(g){const near=Math.hypot(C.x-g.x,C.y-g.y);S.near=near<.34;S.fill=clamp(S.fill+(S.near?dt/(j.pat=='hold'?5:6):-dt/16),0,1);if(S.near&&(S.hum=(S.hum||0)-dt)<0){S.hum=.5;C.fx('hum',S.fill)}if(S.fill>=1){S.fill=0;S.fills++;S.ringT=1;S.save.rings++;C.fx('full');if(S.save.rings==1)sign('Full ring! Fill them and she tips. Spill outside them and it is still a haircut');pop(pick(['Lovely','Ooh','Artist','Like butter','Mmm','Bold']));spark(14);if(S.fills<3)gift()}}else S.near=false;
 if(j.x=='neon'){const c=NEON[(S.t/2.2|0)%6];if(dye!=c){dye=c}}
 if((S.line-=dt)<0&&S.t<j.len-3){S.line=7+R()*3;say(pick(k=='wash'?WASH:AHEAD[k]))}
 if(S.t>j.len)nextJob()}
function gift(){const have=new Set(S.save.tips),l=TIPS.map((_,i)=>i).filter(i=>!have.has(i));const i=l.length?pick(l):-1;if(i<0||S.tips.length>5)return;S.save.tips.push(i);S.tips.push(TIPS[i]);S.tipT=1.6}
/* ---------- the mirror, and the photo ---------- */
function mirror(dt){const L=Math.hypot(C.x,C.y);S.t+=dt;S.stillN+=dt;if(L<.24)S.still+=dt;hoverPoint=null;
 if(S.t>1.5&&!S.told&&Math.abs(angle)<8){S.told=1;const o=globalThis.haircutOpinion?.()||{happiness:R(),verdict:'soso'};S.op=o;/* kinder than the judge: this barber has no license, and she knows it */const joy=.25+.3*o.happiness+(S.kind=='party'||S.kind=='insp'?.3:0)+Math.min(.4,S.fills*.13)+(R()-.5)*.5,v=joy<.42?'no':joy<.56?'eh':'yes';S.v=v;const m=reactionMood(),keys=v=='eh'?null:revealFor(m,{verdict:v=='no'&&R()<.6?'botched':'clean',happiness:v=='yes'?.9:.2},R());(window.__ops||=[]).push([S.hairId,S.kind,o.verdict,+o.happiness.toFixed(2),v]);visit.nextReaction=now()+4500;if(keys)visit.scripted={keys,start:now(),mirror:1};else perform('intrigued',now());C.fx(v);say(S.kind=='insp'?IEND[S.save.insp%IEND.length]:pick(SAY[v]))}
 if(S.told&&S.t>4.4&&!S.shot){S.shot=1;S.snap=1;S.flash=1;C.fx('photo');const s=S.save;s.hair[S.hairId]=Object.assign(packHair(),{v:S.v});s.visits++;if(S.kind=='insp')s.insp++;if(S.kind=='party')s.neon++;gift();keep()}
 if(S.t>8){S.up=null;if(S.kind!='visit')S.ex++;else if(S.over)S.ex++;route()}}
/* what happens after her: more clients, then the knock at the door, then the strange hours */
function route(){const s=S.ex;document.body.className='';if(!S.over)return call('visit');if(S.kind=='visit'&&!S.inspected||!S.inspected){S.inspected=1;return call('insp')}const e=EXTRA[(S.exN=(S.exN??-1)+1)%EXTRA.length];S.e=e;if(e.k=='mow')S.up=S.who;/* the same head, now with consequences */call(e.k=='twins'?'visit':e.k)}
function takePhoto(){const w=132,h=160,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),r=ratio,z=Math.min(mayaCanvas.width,mayaCanvas.height*w/h)*.86,zz=z/mayaCanvas.width,cx=originX/width,cy=(originY-6*scale)/height,sw=z,sh=z*h/w;const wall=document.body.classList.contains('party')?['#2a0f5c','#7a1f8c']:['#f6c9b4','#d98a92'];const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,wall[0]);q.addColorStop(1,wall[1]);g.fillStyle=q;g.fillRect(0,0,w,h);const blur=S.still/Math.max(1,S.stillN)<.45?3:0;if(blur)g.filter=`blur(${blur}px)`;g.drawImage(mayaCanvas,cx*mayaCanvas.width-sw/2,cy*mayaCanvas.height-sh/2,sw,sh,0,0,w,h);if(S.disg>=0)g.drawImage(X,cx*X.width-sw/2*X.width/mayaCanvas.width,cy*X.height-sh/2*X.height/mayaCanvas.height,sw*X.width/mayaCanvas.width,sh*X.height/mayaCanvas.height,0,0,w,h);const u=c.toDataURL('image/jpeg',.8);photos[S.hairId]=u;S.today.push({k:S.hairId,u,n:S.hairId=='insp'?'Nobody':client.name});try{localStorage.setItem('unlic.photos',JSON.stringify(photos))}catch{}if(blur)pop('Blurry!')}
/* ---------- drawn on top: foam, the guide, sparkles, disguises ---------- */
const X=G('extra'),gx=X.getContext('2d');let bits=[];
function spark(n,c){for(let i=0;i<n;i++)bits.push({x:S.px,y:S.py,vx:(R()-.5)*190,vy:-60-R()*150,l:1,c:c||pick(['#ffcf5c','#fff3e2','#ff8fb0']),s:3+R()*5,r:R()*6})}
function lather(dt){if((S.wash-=dt)>0)return;S.wash=.07;const x=S.px+(R()-.5)*30,y=S.py+(R()-.5)*24;const r=Math.hypot(x/84,(y+30)/96);if(r>1.35)return;let fx=x*Math.min(1,1/r),fy=y;/* never over her face: it slides out to the hairline, or down into a beard */const q=Math.hypot(fx/56,(fy-2)/50);if(q<1){fx/=Math.max(.05,q);fy=2+(fy-2)/Math.max(.05,q)}S.foam.push({x:fx,y:fy,r:0,R:8+R()*11,p:R()*6});if(S.foam.length>150)S.foam.shift()}
function drawFoam(t,dt){const going=!(S.ph=='work'&&S.job.k=='wash');for(const f of S.foam){f.r=lp(f.r,going?0:f.R,1-Math.exp(-dt*(going?1.6:7)));if(going)f.y+=dt*26}if(going)S.foam=S.foam.filter(f=>f.r>.6);for(const pass of[0,1])for(const f of S.foam){const y=f.y+Math.sin(t*2+f.p)*1.2;gx.beginPath();gx.arc(f.x+(pass?-f.r*.18:0),y+(pass?-f.r*.2:1.5),f.r*(pass?.82:1.06),0,TAU);gx.fillStyle=pass?'#fffdf9':'#c9d7e6';gx.fill()}for(const f of S.foam){gx.beginPath();gx.arc(f.x-f.r*.35,f.y-f.r*.4,f.r*.2,0,TAU);gx.fillStyle='#ffffff';gx.fill()}}
const face3=(x,y,z)=>{const p=maya.headPoint({x,y,z});return project(p.x,-p.y,p.z)};
const DISG=[g=>stache(g),g=>{stache(g);specs(g)},g=>beard(g),g=>{nose(g);specs(g)},g=>{beard(g);specs(g);nose(g)}];
const faceMatrix=(x,y,z,f)=>{const a=face3(x-14,y,z-3),b=face3(x+14,y,z-3),m=face3(x,y,z);if(m.z<20)return;gx.save();gx.translate(m.x,m.y);const w=Math.hypot(b.x-a.x,b.y-a.y)/28*Math.sign(b.x-a.x||1);gx.rotate(Math.atan2((b.y-a.y)*Math.sign(w),Math.abs(b.x-a.x)));gx.scale(w,1);f(gx);gx.restore()};
const MO=[0,24.5,84],EY=[0,-10,80],NO=[0,10,94];
function stache(){faceMatrix(...MO.map((v,i)=>i==1?17.5:v),g=>{g.fillStyle='#2c1a14';g.strokeStyle='#120a08';g.lineWidth=.8;for(const s of[-1,1]){g.beginPath();g.moveTo(0,-3);g.bezierCurveTo(s*8,-7,s*17,-3,s*25,-9);g.bezierCurveTo(s*23,2,s*12,7,0,3);g.closePath();g.fill();g.stroke()}})}
function specs(){faceMatrix(...EY,g=>{g.lineWidth=3.2;g.strokeStyle='#1c1420';g.fillStyle='#ffffff22';for(const s of[-1,1]){g.beginPath();g.arc(s*16.5,0,12.5,0,TAU);g.fill();g.stroke()}g.beginPath();g.moveTo(-4,-1);g.quadraticCurveTo(0,-5,4,-1);g.stroke()})}
function beard(){faceMatrix(0,38,76,g=>{g.fillStyle='#8a5a34';g.beginPath();g.moveTo(-34,-30);for(let i=0;i<=12;i++){const u=i/12,a=Math.PI*(1-u);g.lineTo(Math.cos(a)*(34+(i%2)*4),Math.sin(a)*(38+(i%2)*6)-8)}g.lineTo(34,-30);g.quadraticCurveTo(20,-14,0,-16);g.quadraticCurveTo(-20,-14,-34,-30);g.fill();g.fillStyle='#b3525a';g.beginPath();g.ellipse(0,-10,9,3,0,0,TAU);g.fill()})}
function nose(){faceMatrix(...NO,g=>{const q=g.createRadialGradient(-3,-4,1,0,0,12);q.addColorStop(0,'#ff9a8a');q.addColorStop(1,'#d8202c');g.fillStyle=q;g.beginPath();g.arc(0,0,11,0,TAU);g.fill()})}
function overlay(t,dt){const w=canvas.width,h=canvas.height;if(X.width!=w||X.height!=h){X.width=w;X.height=h}gx.setTransform(ratio,0,0,ratio,0,0);gx.clearRect(0,0,width,height);gx.translate(originX,originY);gx.scale(scale,scale);if(!ready())return;
 if(S.disg>=0&&Math.abs(angle)<72)DISG[S.disg](gx);drawFoam(t,dt);
 const g=S.ph=='work'&&S.tgt;S.gA=lp(S.gA||0,g?1:0,1-Math.exp(-dt*5));if(g){const[x,y]=spot(g.x,g.y,S.job.k);S.gx=x;S.gy=y}
 if(S.gA>.02&&S.job){const x=S.gx,y=S.gy,r=25,a=S.gA;S.ringT=Math.max(0,(S.ringT||0)-dt*1.6);
  const fx=hoverPoint?hoverPoint.x:S.px,fy=hoverPoint?hoverPoint.y:S.py,d=Math.hypot(fx-x,fy-y);if(!S.near&&d>r+12){/* dots run from the tool to the ring */gx.fillStyle='#fff3e2';const n=Math.floor((d-r)/11);for(let i=0;i<n;i++){const u=(i+(t*2.4)%1)*11/d;gx.globalAlpha=a*.95;gx.beginPath();gx.arc(lp(fx,x,u),lp(fy,y,u),3.1,0,TAU);gx.fillStyle='#4a1530';gx.fill();gx.beginPath();gx.arc(lp(fx,x,u),lp(fy,y,u),2.1,0,TAU);gx.fillStyle='#fff3e2';gx.fill()}}
  gx.globalAlpha=a*.34;gx.fillStyle='#fff3e2';gx.beginPath();gx.arc(x,y,r,0,TAU);gx.fill();if(S.fill>.01){gx.globalAlpha=a*.6;gx.fillStyle='#d8365f';gx.beginPath();gx.moveTo(x,y);gx.arc(x,y,r,-Math.PI/2,-Math.PI/2+TAU*S.fill);gx.closePath();gx.fill()}
  gx.globalAlpha=a;gx.lineWidth=8;gx.strokeStyle='#4a1530';gx.beginPath();gx.arc(x,y,r,0,TAU);gx.stroke();gx.lineWidth=4.5;gx.strokeStyle=S.near?'#ffcf5c':'#fff3e2';gx.beginPath();gx.arc(x,y,r,0,TAU);gx.stroke();if(S.fill>.01){gx.lineWidth=7;gx.lineCap='round';gx.strokeStyle='#d8365f';gx.beginPath();gx.arc(x,y,r+7,-Math.PI/2,-Math.PI/2+TAU*S.fill);gx.stroke()}if(S.ringT>0){gx.globalAlpha=S.ringT;gx.lineWidth=5;gx.strokeStyle='#ffcf5c';gx.beginPath();gx.arc(x,y,r+(1-S.ringT)*46,0,TAU);gx.stroke();gx.globalAlpha=a}
  if(S.job.pat=='circle'){/* a small arrow says which way round */const j=S.job,d=(S.t<j.len/2?1:-1)*j.side,A=Math.atan2(target(j,S.t).y,target(j,S.t).x)+d*.55,[ax,ay]=spot(Math.cos(A)*.56,Math.sin(A)*.56,j.k),B=Math.atan2(ay-y,ax-x);gx.save();gx.translate(ax,ay);gx.rotate(B);gx.fillStyle='#fff3e2';gx.beginPath();gx.moveTo(9,0);gx.lineTo(-5,-7);gx.lineTo(-5,7);gx.fill();gx.restore()}gx.globalAlpha=1}
 for(const b of bits){b.l-=dt*1.3;b.vy+=260*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;gx.save();gx.globalAlpha=Math.max(0,b.l);gx.translate(b.x,b.y);gx.rotate(b.r+b.l*5);gx.fillStyle=b.c;gx.beginPath();for(let i=0;i<8;i++){const r=i%2?b.s*.4:b.s;gx.lineTo(Math.cos(i*TAU/8)*r,Math.sin(i*TAU/8)*r)}gx.fill();gx.restore()}bits=bits.filter(b=>b.l>0);gx.globalAlpha=1}
/* ---------- camera ---------- */
function frame(){if(!width)return;const menu=!C||C.mode=='menu',port=height>width;S.z??=1;const want=menu?(port?.8:.95):S.ph=='mirror'?1.5:1.24,pan=menu&&port?-height*.235:height*.035;S.z=want;zoom=clamp(want,.75,2.35);scale=baseScale*zoom;originX=width*(port||menu?.5:.56);originY=height*.45+pan}
function camera(dt){const menu=C.mode=='menu'||C.mode=='setup',port=height>width,want=menu?(port?.8:.95):S.ph=='mirror'?1.34:1.2,e=1-Math.exp(-dt*2.6);S.z=lp(S.z??want,want,e);S.oy=lp(S.oy??0,menu&&port?-.235:S.ph=='mirror'?.085:.055,e);zoom=S.z;scale=baseScale*zoom;originX=width*(port||menu?.5:.56);originY=height*(.45+S.oy)}
/* ---------- one step ---------- */
function sim(dt){if(CAP)VT+=dt*1000;if(!client)return;if(window.__BOT)bot();
 if(C.mode=='menu'||C.mode=='setup'){turn(angle+(0-angle)*Math.min(1,dt*2));S.ph='off';return}if(C.mode!='play')return;
 const t=C.time,g=C.opt.goal;
 if(S.spd)turn(angle+S.spd*dt);else{let d=((S.want-angle+540)%360)-180;turn(angle+clamp(d*2.4,-150,150)*dt)}
 if(S.ph=='curtain'){S.t+=dt;if(S.t>.6&&!S.seated){S.seated=1;if(!S.up)S.up=nextClient();if(S.kind=='insp')S.up=S.up||'got';S.spd=0;S.want=0;const k=S.up;seat(k,S.kind=='insp'?'insp':'');document.body.className=S.kind=='party'?'party':S.kind=='insp'?'inspect':'';document.querySelector('.stage').dataset.wall=1+(S.save.visits%3);document.querySelector('.stage').dataset.floor=1+(S.save.visits%2);sel=null}
  if(S.t>20){/* she never arrived: slow connection, so try somebody else */S.t=0;S.seated=0;S.up=nextClient();G('drapeText').textContent='She is parking'}
  if(S.seated&&S.t>1.4&&ready()){G('drape').classList.remove('on');C.fx('bell');plan();if(S.kind!='visit'&&S.kind!='insp'||S.e&&S.e.k=='twins'&&S.kind=='visit')sign(S.e.sign);S.up=null;const keepK=S.who;S.up=nextClient();prefetch()}}
 else if(S.ph=='hello'){S.t+=dt;const[tx,ty]=[C.x*40+60,-10];S.px=lp(S.px,tx,.05);S.py=lp(S.py,ty,.05);if(S.t>3.2)nextJob()}
 else if(S.ph=='work')work(dt);else if(S.ph=='mirror')mirror(dt);
 if(!S.over&&t>=g){S.over=1;S.bell=1;C.fx('knock');S.flash=.4;pop('Knock knock!');sign('Somebody is at the door with a clipboard. Finish up!');if(S.ph=='work'||S.ph=='hello'){if(S.ph=='work'&&S.ji<S.jobs.length-1)S.jobs.length=S.ji+1;if(S.ph=='work')S.job.len=Math.min(S.job.len,S.t+5)}}
 const once=(k,f)=>{if(!S.said[k]){S.said[k]=1;f()}};if(g>=90&&t>g/2)once('half',()=>{pop('Halfway');C.fx('bell')});if(g>45&&t>g-15)once('l15',()=>sign('There is a clipboard coming down the street'));
 if(S.tipT>0&&(S.tipT-=dt)<=0&&S.tips.length)sign('In the tip jar: '+S.tips[S.tips.length-1])}
let sel=null;
/* ---------- words ---------- */
let popT=0,popD=1,newsT=0,seen='';
function pop(s){if(C.mode!='play')return;G('pop').textContent=s;popT=popD=1.5}
function news(s,cls){if(C.mode!='play')return;const n=G('news');n.textContent=s;n.className='on'+(cls||'');newsT=4.6}
const sign=s=>{S.wait=s;if(newsT<1.6)flushSign()};function flushSign(){if(!S.wait)return;const s=S.wait;S.wait='';news(s,' sign')}
function say(s){if(newsT>2.6&&G('news').className.includes('sign')){S.waitSay=s;return}news(s);if(C.opt.snd&&!CAP)try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(s);u.pitch=VOICE[S.who]||1;u.rate=1.05;speechSynthesis.speak(u)}catch{}}
function hud(dt){const t=C.time,g=C.opt.goal,put=(i,v)=>{const e=G(i);if(e.textContent!==v)e.textContent=v};put('time',mmss(t));put('phase',S.over?S.kind=='insp'?'Look busy':S.kind=='party'?'Lights out':'After hours':`Goal ${mmss(g)}`);G('bar').firstChild.style.width=Math.min(100,100*t/g)+'%';const j=S.job;
 const fresh=S.save.rings<3,w=S.ph=='work'?!S.tgt?'Level: rest your arms':fresh?S.near?'That\'s it! Stay in until it fills':`Lean the ${THING[j.k]} into the ring`:`${S.kind=='party'?'Spin art':NAME[j.k]}: ${HOW[j.pat]}`:S.ph=='mirror'?'Level, and hold still':S.ph=='hello'?S.disg>=0?'A completely normal customer':`${client.name}, ${ABOUT[S.who]}`:'';put('what',w);G('what').style.opacity=w?1:0;
 popT-=dt;const u=clamp(popT/popD,0,1),p=G('pop');p.style.opacity=Math.min(1,u*3);p.style.transform=`translateY(${-(1-u)*30}px) scale(${1+sst(.8,1,u)*.25})`;if((newsT-=dt)<0){G('news').classList.remove('on')}if(newsT<.3){if(S.wait)flushSign();else if(S.waitSay){const s=S.waitSay;S.waitSay='';say(s)}}
 if(document.body.className=='party'){[...G('mood2').children].forEach((e,i)=>e.style.transform=`translateX(-50%) rotate(${Math.sin(t*.9+i*2.1)*38}deg)`)}}
/* ---------- drawing: the engine first, then ours ---------- */
let clock=0;function drawAll(dt){clock+=dt;if(!width||!client)return;camera(dt);S.flash=Math.max(0,(S.flash||0)-dt*2.2);G('flash').style.opacity=clamp(S.flash,0,.8);
 if(CAP&&window.__SKIP&&!S.snap){/* fast tests: everything but the picture */advanceMotion(VT);if((S.fr=(S.fr||0)+1)%3==0)lockPaths=accessiblePaths(locks.map(makePath).sort((a,b)=>a.depth-b.depth)).reverse();overlay(clock,dt)}else if(CAP){draw(VT);overlay(clock,dt)}else{/* the engine draws on its own frame; photos need to be taken in the same breath */if(S.snap){draw(now())}overlay(clock,dt);schedule()}
 if(S.snap&&ready()){S.snap=0;takePhoto()}}
/* ---------- a player for testing ---------- */
function bot(){if(window.__LEAN){[C.x,C.y]=window.__LEAN(C.time);return}let x=0,y=0;if(S.ph=='work'&&S.tgt){x=S.tgt.x+Math.sin(C.time*1.7)*.05;y=S.tgt.y+Math.cos(C.time*1.3)*.05}C.x=lp(C.x,x,.14);C.y=lp(C.y,y,.14)}
/* ---------- sound: a lazy bossa on an electric piano, and a disco when the fuse goes ---------- */
const CH=[[50,57,60,64],[43,53,59,64],[48,55,59,64],[45,55,60,64],[50,57,60,65],[43,53,57,62],[48,52,59,62],[48,52,57,64]],MEL=[76,0,74,72,0,69,0,72,71,0,0,74,0,71,69,0,67,0,71,0,74,0,76,0,72,0,0,69,0,0,0,0,77,0,76,74,0,72,0,69,71,0,69,0,65,0,62,0,64,0,67,0,71,0,74,0,72,0,0,0,0,0,0,0];
function ep(s,m,t,d,v){s.note(m,t,d,v,'sine',s.mus);s.note(m+12,t,d*.5,v*.3,'sine',s.mus);s.note(m,t,d*.7,v*.25,'triangle',s.mus)}
function bars(s,until,t){while(s.next<until){const party=S.kind=='party'&&S.over,insp=S.kind=='insp',e=party?.25:insp?.19:.215,i=s.i%8,b=CH[i],t0=s.next,o=s.mus;if(party){for(let k=0;k<8;k++){const q=t0+k*e;if(k%2==0)s.tone(120,q,.16,.5,'sine',o,42);if(k%2)s.noise(q,.07,.2,8000,o,'highpass');if(k%4==2)s.noise(q,.14,.3,1800,o);s.note(b[0]-12+(k%2?12:0),q,.2,.26,'sawtooth',o);if([0,3,6].includes(k))for(const m of b.slice(1))s.note(m+12,q,.16,.06,'square',o)}s.next+=8*e}
 else{for(const k of[0,3,6,10,12])for(const m of b.slice(1))ep(s,m,t0+k*e/1,.5,.06);for(const[k,m]of[[0,b[0]],[3,b[0]],[4,b[0]+7],[7,b[0]],[8,b[0]+7]].slice(0,5))s.note(m-12,t0+k*e*1.6,.5,.3,'triangle',o);for(let k=0;k<16;k++)s.noise(t0+k*e,.035,k%4==2?.1:.045,7000,o,'highpass');for(const k of[0,3,6,10,12])s.noise(t0+k*e,.03,.1,2100,o);if((s.i/8|0)%2||insp)for(let k=0;k<8;k++){const m=MEL[(i*8+k)%64];if(m)ep(s,insp?m-12:m,t0+k*e*2,.55,.13)}s.next+=16*e}s.i++}}
function fx(s,k,t,a=0){const n=(m,d,l=.3,v=.18,w='triangle')=>s.note(m,t+d,l,v,w);switch(k){case'tick':n(76,0,.15,.2);break;case'go':case'bell':n(91,0,.9,.16,'sine');n(96,.12,1.1,.14,'sine');break;case'swap':s.noise(t,.08,.3,2600);n(67,.05,.14,.14);n(74,.13,.2,.14);break;case'hum':n(67+[0,2,4,7,9,12][Math.min(5,a*6|0)],0,.3,.09,'sine');break;case'full':[72,76,79,84,88].forEach((m,i)=>n(m,i*.07,.5,.16,'sine'));break;case'yes':[67,71,74,79,83].forEach((m,i)=>n(m,i*.08,.6,.17));break;case'eh':n(67,0,.3,.16);n(66,.25,.5,.16);break;case'no':[62,61,60,55].forEach((m,i)=>s.tone(440*2**((m-69)/12),t+i*.24,.34,.16,'sawtooth',s.o,430*2**((m-70)/12)));break;case'photo':s.noise(t,.03,.5,5000);s.noise(t+.1,.06,.45,3000);n(96,.25,1.2,.08,'sine');break;case'knock':for(const d of[0,.2,.4,1,1.2])(s.tone(150,t+d,.1,.6,'square',s.o,70),s.noise(t+d,.06,.5,420));break;case'end':[74,71,67].forEach((m,i)=>n(m,i*.16,.6,.2))}}
/* ---------- flow ---------- */
const keep=r=>C.save(S.save,r);
const fig=(u,n)=>`<figure>${u?`<img alt="" src="${u}">`:''}${n}</figure>`;
function start(){Object.assign(S,{said:{},today:[],tips:[],over:0,ex:0,exN:-1,e:null,inspected:0,first:1,kind:'visit',side:1,laps:0,wait:'',waitSay:'',foam:[],flash:0,tipT:0,spd:0,want:0,job:null,tgt:null});bits=[];newsT=0;S.save.runs++;
 sound=C.opt.snd&&!CAP;if(C.snd)audio=C.snd.c;document.body.className='';if(!S.who||S.shot||S.disg>=0){S.up=null;call('visit')}else{/* whoever is already in the chair goes first */S.kind='visit';S.ph='curtain';S.t=1;S.seated=1}S.shot=0;keep()}
function menu(){C.mode='menu';C.show('menu');G('hud').hidden=true;up();hoverPoint=null;document.body.className='';G('drape').classList.remove('on');const s=S.save;const k=S.up&&S.up!=S.who?S.up:nextClient();S.up=null;if(!S.who||S.disg>=0||S.shot){seat(k)}S.shot=0;prefetch2();
 const ks=[...QUEUE,'insp'].filter(k=>photos[k]&&s.hair[k]).slice(-10);G('wall').innerHTML=ks.map(k=>fig(photos[k],k=='insp'?'Nobody':by[k].name)).join('');G('intro').hidden=s.rings>=3;const nt=s.runs?NOTICES[(s.runs-1)%NOTICES.length]:'';G('notice').hidden=!nt;G('notice').textContent=nt;
 G('troph').textContent=s.visits?`${Object.keys(s.hair).filter(k=>k!='insp').length} of ${QUEUE.length} regulars. ${s.visits} ${s.visits==1?'haircut':'haircuts'}, no questions. ${s.tips.length} of ${TIPS.length} things in the tip jar. Longest plank ${mmss(s.long)}.`:''}
function prefetch2(){S.up=nextClient();prefetch()}
function finish(t){const s=S.save;up();pointer=undefined;S.ph='off';S.spd=0;s.long=Math.max(s.long,Math.round(t));if(S.shot!=1&&S.jobs&&S.ji>=0&&ready()){/* she leaves with whatever is on her head */s.hair[S.hairId]=Object.assign(packHair(),{v:'eh'});S.shot=1}keep(true);G('verdict').textContent=S.over?'The Board of Hair was never here.':S.today.length?'Nobody asked to see the license.':'She left with the cape on. She may come back.';G('final').textContent=mmss(t);const n=S.today.length;G('finalSub').textContent=n?`${n} ${n==1?'haircut':'haircuts'} today. None of them on paper.`:'';G('today').innerHTML=S.today.slice(-6).map(d=>fig(d.u,d.n)).join('');G('grew').textContent=S.tips.length?`In the tip jar: ${S.tips.join('; ')}.`:'';const r=roster(),nw=r.find(k=>!s.hair[k]);G('tom').textContent=nw?`Tomorrow: ${by[nw].name}, who ${ABOUT[nw]}.`:`Tomorrow: ${by[pick(r)].name} wants to talk about last time.`;document.body.className='';G('drape').classList.remove('on')}
C=PlankCore({key:'unlic',goals:[60,90,120,180,240],onStart:start,onFinish:finish,onPause:()=>{up();keep(true)},bars,fx,onFrame(dt){if(C.mode!='paused'&&C.mode!='done')sim(dt);if(C.mode=='play')hud(dt);if(C.mode!='done')drawAll(C.mode=='paused'?0:dt)}});
const old=C.load();if(old&&old.v==1)S.save=Object.assign(S.save,old);S.who='';S.up=null;menu();C.sync(r=>{if(r.v==1&&C.mode=='menu'){S.save=Object.assign(S.save,r);S.who='';menu()}});
G('cont').onclick=()=>C.begin();G('again').onclick=()=>C.begin();G('toMenu').onclick=menu;
C.run();window.__g={G:S,S,C,sim,draw:drawAll,menu,packHair,ready,ORDERS,call};
}
