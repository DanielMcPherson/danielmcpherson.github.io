'use strict';

const $ = id => document.getElementById(id);
const canvas = $('chair');
const ctx = canvas.getContext('2d');
let maya, loadGeneration=0, loadingModel=false;
const mayaCanvas=$('maya3d');
const usesMayaModel=()=>!loadingModel && Boolean(maya?.asset && maya.asset===client?.asset);
const viewReady=import('./maya.mjs?style=moments1').then(({buildMaya})=>{
  try {
    const view=buildMaya(mayaCanvas);
    mayaCanvas.addEventListener('webglcontextlost',()=>{
      maya=undefined;
      mayaCanvas.hidden=true;
      loadingModel=false;
      $('texture').textContent=client.texture;
      schedule();
    },{once:true});
    maya=view;
    return view;
  } catch {
    return null;
  }
}).catch(()=>null);

async function loadPortrait(seated) {
  const generation=++loadGeneration;
  loadingModel=true;
  $('texture').textContent='Loading 3D model…';
  try {
    const view=await viewReady;
    if(generation!==loadGeneration) return;
    if(view && maya===view) await view.seat(seated.asset);
  } catch {
    // A local model or WebGL error leaves the 2D salon playable.
  } finally {
    if(generation===loadGeneration) {
      loadingModel=false;
      showBase();
      schedule();
    }
  }
}

const clients = [
  {name:'Hana',asset:'hana',texture:'Chestnut waves',skin:'#ca8a6e',light:'#f4b894',shadow:'#995740',hair:'#513127',cape:'#354747',iris:'#668348',style:1,length:154},
  {name:'Sara',asset:'sara',texture:'Copper layers',skin:'#cf926f',light:'#f5bda0',shadow:'#995642',hair:'#90472e',cape:'#354747',iris:'#6a4e3a',style:1,length:162},
  {name:'Jols',asset:'jols',texture:'Dark textured crop',skin:'#b47a60',light:'#ecc1a1',shadow:'#824b44',hair:'#352821',cape:'#354747',iris:'#533c2d',style:2,length:85},
  {name:'Sona',asset:'sona',texture:'Soft black waves',skin:'#cc9579',light:'#f3b798',shadow:'#965c4e',hair:'#272124',cape:'#354747',iris:'#523f33',style:1,length:166},
  // Trial clients from the same artist (Ana, Mana). Each starts
  // in one of the existing moods; take any out again if she looks like a duplicate.
  {name:'Ana',asset:'ana',mood:'warm',personality:'sara',texture:'Honey waves',skin:'#c07a62',light:'#eab094',shadow:'#8a4f3c',hair:'#bb8646',cape:'#354747',iris:'#4b3527',style:1,length:154},
  {name:'Mana',asset:'mana',mood:'blush',personality:'hana',texture:'Chestnut layers',skin:'#d08c70',light:'#f7bc9c',shadow:'#9a5a44',hair:'#5a3828',cape:'#354747',iris:'#3f4a5a',style:1,length:158},
  // More from the same artist (2026-12-19): Emily, Lucy, Luna, and two named here (FBX got, ip).
  {name:'Emily',asset:'emily',mood:'hana',personality:'hana',texture:'Auburn ponytail',skin:'#e69986',light:'#f6c0ac',shadow:'#a8604e',hair:'#7a3420',cape:'#354747',iris:'#4a3b2c',style:1,length:160},
  {name:'Lucy',asset:'lucy',mood:'sara',personality:'sara',texture:'Honey curls',skin:'#ef9a7e',light:'#f8bca2',shadow:'#a8644e',hair:'#b47a38',cape:'#354747',iris:'#3e6a4a',style:1,length:120},
  {name:'Luna',asset:'luna',mood:'jols',personality:'jols',texture:'Silver pixie',skin:'#e8997e',light:'#f4bba2',shadow:'#a4604c',hair:'#a3a3ab',cape:'#354747',iris:'#3a3a40',style:2,length:85},
  {name:'Nia',asset:'got',mood:'sona',personality:'sona',texture:'Dark brown bob',skin:'#815040',light:'#a87060',shadow:'#5a3428',hair:'#3a2218',cape:'#354747',iris:'#2e2620',style:1,length:120},
  {name:'Ivy',asset:'ip',mood:'regret',personality:'sara',texture:'Grown-out pink',skin:'#e69886',light:'#f6c0ac',shadow:'#a8604e',hair:'#e8507f',roots:'#3b2a26',cape:'#354747',iris:'#4c291d',style:1,length:150},
];
const tools = [
  ['cut','✂︎','Scissors','Sweep straight across the back to trim the layers together. Tap for a small snip.'],
  ['clip','▤','Clippers','Trim where the blade meets the hair. At the scalp, the guard sets the length.'],
  ['dye','◒','Dye','Choose a base shade or paint individual locks.'],
  ['grow','✦','Growth serum','Hold over the roots to grow hair. Pin up the top to reach underneath.'],
  ['wash','♒︎','Wash','Soak the hair and let it drip.'],
  ['dry','≋','Blow-dry','Dry wet hair, make it flutter or blow clippings off the cape.'],
  ['brush','▥','Brush','Drag down to smooth a section, or sideways to sweep it over.'],
];
const colors = [
  ['Rose','#eb5e89'],['Cherry','#c8243a'],['Magenta','#c93aa6'],['Clementine','#ed7740'],
  ['Lemon','#edcd48'],['Mint','#4cb48d'],['Teal','#1b8f99'],['Sky','#499be0'],
  ['Lavender','#9a69d9'],['Rose gold','#e0a08c'],['Pearl','#e4ded7'],['Jet','#242130'],
];
const guards = [
  ['Skin','Bare scalp',0],['#0','Stubble',5],['#1','Short buzz',11],
  ['#2','Medium buzz',17],['#4','Long buzz',24],
];
let clipLength=5;
let pinned=false;
// ?wall=2 or ?wall=3 tries the other painted salon walls.
// ?floor=2 tries the other floor.
for(const part of ['wall','floor']) {
  const choice=new URLSearchParams(location.search).get(part);
  if(choice) document.querySelector('.stage')?.setAttribute('data-'+part,choice);
}
let pinMode='top',toolBeforePick='cut';
// In a ponytail, hair above the ears too short to reach the band is still brushed back
// toward it, lying flat and ending short (maya.gather), instead of hanging forward over
// her face. Lower, shorter hair at the sides and nape falls loose, as it would.
function combedBack(lock){
  return lock.polar<1.45 && lock.length<lock.toTie+7 && lock.length>=.55*(lock.toTie+7);
}
function held(lock){
  if(!pinned) return false;
  if(pinMode==='pick') return !!lock.chosen;
  if(pinMode==='pony') return lock.length>=lock.toTie+7 || combedBack(lock);
  return pinMode==='bun' ? lock.length>24 : lock.polar<sectionLine;
}
const shades=[
  ['Soft black','#221c21'],['Espresso','#372324'],['Chestnut','#68402e'],
  ['Walnut','#865939'],['Auburn','#873b29'],['Copper','#ba5831'],
  ['Strawberry blonde','#d58e63'],['Honey','#c59453'],['Sandy blonde','#daba86'],
  ['Platinum','#f3e3c7'],['Ash brown','#82746b'],['Silver','#c3c4cb'],
];
// Grown-out color (player's idea): dyed ends faded, the client's own color growing in
// at the roots. Picked as a starting base; each lock keeps lock.roots (her natural color)
// for its first lock.rootLength, so cutting takes off the dyed ends, the clippers leave
// her natural color and the serum grows more of it. A natural shade covers it all again.
const grownOut=[
  ['Grown-out platinum','#ede0c4'],['Faded pink','#e98aac'],['Faded teal','#77b9b3'],['Faded violet','#a48fd0'],
];
// Her natural color: what the roots grow in as. Set when she sits down or a natural
// shade is chosen.
let naturalColor;
const rootGrowth=lock=>42+7*lock.variation+5*Math.sin(lock.seed*1.7);
const shortestScissorCut=30; // above the #4 guard (24), so scissors always leave short strands
// How short scissors may take a lock. Hair that grows shorter than that (Sara's nape
// curls) can still be trimmed once, by a little, or the scissors couldn't touch it.
const scissorFloor=lock=>lock.scissorGuide?shortestScissorCut:Math.min(shortestScissorCut,Math.max(18,lock.length-6));
let clientIndex = 0, client, locks, selected = 'cut', dye = colors[0][1], angle = 0, tilt = 0, cameraElevation = 0;
let width, height, scale, originX, originY, ratio, sceneryElevation, lockPaths = [];
let clippings=[],detachedTail=null,strokes=0;
let pointer, undoStack = [], particles = [], sound = false, audio;
let noiseBuffer, lastSound = -Infinity;
let visit;
let face = freshFace();
let follicles = [];

let lastFrame = 0, previousAngle = 0, hairTurn = 0, hairTurnSpeed = 0;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const startingCuts={hana:'long',sara:'bob',jols:'undercut',sona:'shag',ana:'long',mana:'shag',emily:'long',lucy:'bob',luna:'undercut',got:'bob',ip:'long'};
let originalLocks,coatReach;
function startingLock(root,cut,previous){
  // Reuse the exact root order so the scalp and stubble keep their owners.
  const l={...root,cut,base:previous.base,color:previous.color,dyed:previous.dyed,roots:previous.roots,rootLength:previous.rootLength};
  if(cut==='original') return l;
  const {polar,front,a,variation:v,row}=l;
  const side=Math.sin(a),back=Math.max(0,-front);
  const bang=Math.max(0,front)**3;
  // Locks near the nape need less travel over the skull to reach the same hem.
  const reach=(2.16-polar)*118;
  let length;
  if(cut==='long' || cut==='flow'){
    length=reach+140+v*20-38*bang;
    l.comb=.2;
    l.max=360;
    if(cut==='flow'){
      length+=68+18*bang;
      l.max=468;
      l.comb=.12;
    }
  } else if(cut==='undercut'){
    length=reach+45+v*12-24*bang;
    l.comb=.32;
    l.max=320;
    if(polar>=1.32){
      // A grown-out undercut that needs a touch-up: the sides and back are a short, even
      // crop, longer than the #4 guard. Marked as cut, so it shows as a crop rather than
      // as separate short strands (which read as tufts).
      length=33+4*v;
      l.scissorGuide=length+40;
    }
  } else if(cut==='bob'){
    length=reach+36+side*30+v*8-18*back;
    l.comb=.62;
    l.max=310;
  } else if(cut==='pixie'){
    // Luna's: a short crop at the back and sides, longer on top, and the fringe swept
    // over to one side. Behind the fringe each lock is graduated to end just past the
    // crop line, so the top blends into the crop instead of stopping halfway down.
    l.comb=.88;
    l.max=300;
    l.sweep=.3;
    if(polar>=1.2 && front<.55){
      length=34+4*v;
      l.scissorGuide=length+40;
    } else if(front>.35) length=70+9*v+30*bang;
    else length=(1.32-polar)*118+26+5*v;
  } else if(cut==='french'){
    // A blunt chin-length bob with a full fringe at the brows (Ivy's on the seller's page).
    length=reach+12+v*4-6*back;
    l.comb=.6;
    l.max=300;
    if(front>.6 && polar<1.2){
      l.fringe=true;
      length=(1.42-polar+.03*v)*136;
    }
  } else {
    length=116+row*11+v*21+back*(row>=3?33:9)-bang*33;
    l.sweep=.13*side;
    if(front>.73 && row>=2){
      l.fringe=true;
      length=(1.45-polar+.065*v)*136;
      l.sweep=.035*side;
    }
  }
  l.length=l.target=clamp(length,28,l.max-10);
  return l;
}
function startCut(cut){
  locks=originalLocks.map((root,i)=>startingLock(root,cut,locks[i]));
  for(const lock of locks) lock.fullLength=lock.target;
  $('starter').value=cut;
  showBase();
}
$('starter').onchange=event=>{
  pointer=undefined;
  const snapshot=locks.map(l=>({...l}));
  snapshot.wasPinned=pinned;
  snapshot.pinMode=pinMode;
  snapshot.clippings=clippings;
  clippings=[];
  detachedTail=null;
  undoStack.push(snapshot);
  if(undoStack.length>35) undoStack.shift();
  $('undo').disabled=false;
  setPin(false);
  particles=[];
  visit=newVisit(performance.now());
  startCut(event.target.value);
  lockPaths=locks.map(makePath).sort((a,b)=>b.depth-a.depth);
  react('Let’s try a fresh look!','curious','smile');
  schedule();
};

function seatClient() {
  pointer = undefined;
  client = clients[clientIndex];
  zoom=1;panX=panY=0;
  if(width) frameView();
  setPin(false);
  locks = [];
  for (let row = 0; row < 5; row++) {
    const count = [9,17,23,27,29][row];
    for (let i = 0; i < count; i++) {
      const seed = row*103 + i*37 + 1;
      const a = (i + (row % 2) * .5 + Math.sin(seed)*.31) / count * Math.PI * 2;
      const front = Math.cos(a);
      const polar = (.17 + row*.196 + Math.cos(seed)*.03)*hairline(a);
      const variation = Math.sin(i * 41.7 + row * 9.2);
      const length=client.length*(.76+.24*row/4+.105*variation-.27*Math.max(0,front)**2);
      locks.push({
        a, polar, front, row, seed, variation, length, target:length,
        max: Math.max(260,length), color:client.hair, wet:0, sweep:0,
      });
    }
  }
  // A staggered row over the occipital curve bridges the wide gap above the nape.
  for(let i=0;i<12;i++) {
    const a=Math.PI+(i-5.5)*.185+.025*Math.sin(i*7.7);
    const front=Math.cos(a),variation=Math.sin(i*2.41);
    const polar=mix(hairline(a)*.49,1.247,clamp((-front-.25)*1.7,0,1))+.018*variation;
    const length=client.length*(1.07+.055*variation);
    locks.push({a,polar,front,row:2,seed:1400+i*37,variation,length,target:length,
      max:Math.max(260,length),color:client.hair,wet:0,sweep:0});
  }
  // Split the upper and lower sections along a real row. This prevents an
  // empty belt of scalp appearing when the upper layers are gathered.
  for(let i=0;i<14;i++){
    const a=Math.PI+(i-6.5)*.19+.023*Math.sin(i*4.11);
    const front=Math.cos(a),variation=Math.sin(i*3.53);
    const polar=1.354+.028*variation;
    const length=client.length*(.93+.1*variation);
    locks.push({a,polar,front,row:3,seed:2107+i*29,variation,length,target:length,
      max:Math.max(260,length),color:client.hair,wet:0,sweep:0});
  }
  // Stagger roots across the dome. Space their outgoing directions evenly,
  // so that the longer locks overlap as they fan out toward the back.
  function crownLock(a,polar,i){
    const front=Math.cos(a),variation=Math.sin(i*3.74+.8);
    const length=client.length*(.83+.08*variation-.24*Math.max(0,front)**2);
    locks.push({a,polar,front,row:0,crown:true,seed:601+i*37,variation,
      length,target:length,max:Math.max(260,length),color:client.hair,wet:0,sweep:0});
  }
  const spacing=2*Math.PI/34;
  for(let i=0;i<34;i++){
    const a=(i+.45+.072*Math.sin(i*2.1))*spacing;
    const polar=.049+.114*((i*.618034+.23)%1);
    crownLock(a,polar,i);
  }
  for(let i=0;i<14;i++){
    const a=Math.PI+(i-6.5)*spacing*1.16+.023*Math.sin(i*4);
    crownLock(a,.285+.065*Math.sin(i*2.45),34+i);
  }
  // Short inner spiral at the apex. These are normal editable roots.
  for(let i=0;i<6;i++) crownLock(.32+i*2.39996,.012+.008*i,48+i);
  // Sideburns: in front of and above the ears the painted hair runs well below the
  // rows above. Root locks there too, so that strip has real hair that can be cut,
  // shaved and dyed, and that hangs free below the line when the top is pinned up.
  for(const side of [-1,1]) for(let k=0;k<10;k++){
    const a=side*(.95+k*.115);
    const top=hairline(a),band=scalpReach(a)-top;
    if(band<.1) continue;
    const rows=band>.32?2:1;
    for(let r=0;r<rows;r++){
      const i=locks.length,variation=Math.sin(i*5.17+k);
      const polar=top+band*(rows===1?.5:.3+.42*r)+.015*variation;
      if(earDistance(a,polar)<1.15) continue;
      const front=Math.cos(a);
      const length=client.length*(.93+.105*variation-.27*Math.max(0,front)**2);
      locks.push({a,polar,front,row:4,seed:3001+i*31,variation,length,target:length,
        max:Math.max(260,length),color:client.hair,wet:0,sweep:0});
    }
  }
  follicles = Array.from({length:2600},(_,i)=>{
    const a = i*2.399963229728653 + .028*Math.sin(i*71.431);
    const polar = Math.acos(1-1.56*(i+.5)/2600) + .012*Math.sin(i*42.708);
    const edge = scalpReach(a)-polar;
    if(edge<=0 || earDistance(a,polar)<1) return null;
    const x=Math.sin(a)*Math.sin(polar), y=Math.cos(polar), z=Math.cos(a)*Math.sin(polar);
    let owner=0, best=-Infinity;
    locks.forEach((lock,index)=>{
      const dot=sectionScore((x*Math.sin(lock.a)+z*Math.cos(lock.a))*Math.sin(lock.polar)+y*Math.cos(lock.polar),polar,lock);
      if(dot>best) { best=dot; owner=index; }
    });
    return {a,polar,owner,edge,weight:.7+.3*Math.sin(i*17.36)};
  }).filter(Boolean);
  for(const lock of locks) {
    lock.base=client.hair; lock.dyed=false;
    lock.roots=client.roots??null; lock.rootLength=client.roots?rootGrowth(lock):0;
    // Arc length along the head plus the short run out to the elastic.
    const dot=Math.cos(lock.polar)*Math.cos(.96)-Math.sin(lock.polar)*Math.sin(.96)*lock.front;
    lock.toTie=24+86*Math.acos(clamp(dot,-1,1));
  }
  // The root coat in maya.mjs reaches as far as the hair grows, one value per coat column.
  coatReach=Array.from({length:97},(_,i)=>scalpReach((i/96-.5)*2*Math.PI));
  naturalColor=client.roots??client.hair;
  originalLocks=locks;
  startCut(startingCuts[client.asset]);
  undoStack = [];
  clippings=[];
  detachedTail=null;
  particles = [];
  angle = previousAngle = hairTurn = hairTurnSpeed = 0;
  tilt=0;
  aimCamera(0);
  face = freshFace();
  visit=newVisit(performance.now());
  $('mood').value=client.mood || client.asset;
  $('clientName').textContent = client.name;
  loadPortrait(client);
  $('undo').disabled = true;

  react(['Have fun with it!','I’m ready for something fun.','Let’s see what happens.','Surprise me!','Do your thing.','Something playful, maybe?'][clientIndex],'smile');
}

$('mood').onchange=event=>{
  client.mood=event.target.value;
  visit=newVisit(performance.now());
  visit.neutral=true;
  $('reaction').textContent='';
  schedule();
};

function selectTool(id) {
  pointer = undefined;
  if(id==='section' && selected!=='section') toolBeforePick=selected;
  if(visit && id!==selected) visit.approach=id==='clip'?performance.now():null;
  selected = id;
  updateSection();
  const tool = id==='section' ? ['section','','Pin up','Drag across the hair you want to save. Tap Done or choose any tool.'] : tools.find(entry => entry[0] === id);
  $('toolName').textContent = tool[2];
  $('tip').textContent = tool[3];
  $('palette').hidden = id !== 'dye';
  $('guards').hidden = id !== 'clip';
  for (const button of $('tools').querySelectorAll('[data-tool]')) button.setAttribute('aria-pressed',button.dataset.tool === id);
}
for (const [id, icon, label] of tools) {
  const button = document.createElement('button');
  button.className = 'tool';
  button.dataset.tool = id;
  const symbol = document.createElement('span');
  symbol.textContent = icon;
  symbol.setAttribute('aria-hidden','true');
  button.append(symbol,label);
  button.onclick = () => selectTool(id);
  $('tools').append(button);
}
const pin=document.createElement('button');
pin.id='pin';
pin.className='tool';
pin.title='Hold the upper layers out of the way while styling underneath';
$('tools').append(pin);
function updateSection(){
  $('sections').hidden=!pinned;
  $('section').value=pinMode;
  const pony=pinMode==='pony',custom=pinMode==='pick';
  $('snipTail').hidden=!pony;
  $('snipTail').disabled=pony && !locks?.some(l=>held(l) && l.target>l.toTie+9);
  $('pickLocks').hidden=!custom;
  $('pickLocks').textContent=selected==='section'?'Done':'Pick more';
  $('sectionNote').textContent=pony?
    ($('snipTail').disabled?'Grow longer hair for a ponytail.':selected==='cut'||selected==='clip'?'Cut below the band or snip at the tie.':'Let down to work at the roots.'):
    custom?(selected==='section'?'Drag over loose hair to pin it.':'Picked locks are protected.'):
    pinMode==='bun'?'Twist the hair up in a knot.':'Trim the hair underneath.';
}
function setPin(value,mode='top'){
  if(selected==='section') selectTool(toolBeforePick);
  pinned=value;
  pinMode=mode;
  pin.setAttribute('aria-pressed',value);
  pin.innerHTML='<span aria-hidden="true"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 19 16 4a3 3 0 0 1 4 4L5 21M8 14l2 1 1-3 3-1 1-3"/></svg></span>'+(value?'Let down':'Pin up');
  updateSection();
}
pin.onclick=()=>{
  pointer=undefined;
  setPin(!pinned);
  lockPaths=accessiblePaths(locks.map(makePath)).sort((a,b)=>b.depth-a.depth);
  if(!visit.reveal) react(pinned?'Ready for an undercut!':'Let’s see it move!','smile');
  schedule();
};
$('section').onchange=event=>{
  pointer=undefined;
  const mode=event.target.value;
  setPin(true,mode);
  if(mode==='pick'){
    for(const l of locks) l.chosen=false;
    selectTool('section');
  }
  if(mode==='pony') selectTool('cut');
  schedule();
};
$('pickLocks').onclick=()=>selectTool(selected==='section'?toolBeforePick:'section');
function pickSection(x,y){
  // Pick the outermost layer at this spot, never the far side of the head.
  const candidates=[];
  let nearest=-Infinity;
  for(const {points,lock} of lockPaths){
    if(lock.length<=24 || lock.chosen) continue;
    let front=-Infinity;
    for(let i=1;i<points.length;i++){
      const p=points[i-1],q=points[i];
      if(distanceToSegment(x,y,p,q)>13) continue;
      const z=(p.z+q.z)*.5;
      if(z<0 && insideScalp(x,y)) continue;
      front=Math.max(front,z);
    }
    if(!isFinite(front)) continue;
    nearest=Math.max(nearest,front);
    candidates.push({lock,front});
  }
  for(const {lock,front} of candidates){
    if(nearest-front>20) continue;
    if(!pointer.changed){
      pointer.snapshot.wasPinned=true;
      pointer.snapshot.pinMode='pick';
      saveStroke(false);
    }
    lock.chosen=true;
  }
  schedule();
}
function showBase() {
  const base=locks[0].base;
  for(const b of $('natural').children) b.setAttribute('aria-pressed',b.dataset.color===base);
  $('grown').style.setProperty('--roots',naturalColor);
  for(const b of $('grown').children) b.setAttribute('aria-pressed',b.dataset.color===base && !!locks[0].roots);
  const name=locks[0].roots ? grownOut.find(([,color])=>color===base)?.[0] : shades.find(([,color])=>color===base)?.[0];
  const cut=locks[0].cut;
  const label=cut==='original'?client.texture:$('starter').selectedOptions[0].textContent;
  $('texture').textContent=name || label;
}
for(const [name,color] of shades) {
  const b=document.createElement('button');
  b.className='swatch';
  b.title=name;
  b.dataset.color=color;
  b.setAttribute('aria-label',name+' base');
  b.style.background='linear-gradient(125deg,#0003,transparent 40%,#fff2 55%,#0002),'+color;
  b.onclick=()=>{
    if(locks[0].base===color && !locks[0].roots) return;
    undoStack.push(locks.map(l=>({...l})));
    if(undoStack.length>35) undoStack.shift();
    $('undo').disabled=false;
    // A natural shade colors her whole head, roots and dye included: the way to start
    // over now that washing keeps the color.
    naturalColor=color;
    for(const l of locks) {
      l.color=color; l.dyed=false;
      l.base=color;
      l.roots=null;
      l.rootLength=0;
    }
    showBase();
    playEdit({tool:'dye'},performance.now());
    schedule();
  };
  $('natural').append(b);
}
for(const [name,color] of grownOut) {
  const b=document.createElement('button');
  b.className='swatch';
  b.title=name;
  b.dataset.color=color;
  b.setAttribute('aria-label',name+' base, natural roots');
  b.style.background='linear-gradient(125deg,#0003,transparent 40%,#fff2 55%,#0002),linear-gradient(180deg,var(--roots) 0 32%,'+color+' 52%)';
  b.onclick=()=>{
    if(locks[0].base===color && locks[0].roots) return;
    undoStack.push(locks.map(l=>({...l})));
    if(undoStack.length>35) undoStack.shift();
    $('undo').disabled=false;
    for(const l of locks) {
      l.color=color; l.dyed=false;
      l.base=color;
      l.roots=naturalColor;
      l.rootLength=rootGrowth(l);
    }
    showBase();
    playEdit({tool:'dye'},performance.now());
    schedule();
  };
  $('grown').append(b);
}
for(const [label,description,length] of guards) {
  const button=document.createElement('button');
  button.textContent=label;
  button.title=description;
  button.setAttribute('aria-label',label+' · '+description);
  button.setAttribute('aria-pressed',length===clipLength);
  button.onclick=()=>{
    clipLength=length;
    for(const item of $('guards').children) item.setAttribute('aria-pressed',item===button);
  };
  $('guards').append(button);
}
function selectColor(color) {
  dye = color;
  $('customColor').value = color;
  for (const button of $('swatches').children) button.setAttribute('aria-pressed',button.dataset.color === dye);
}
for (const [label, color] of colors) {
  const button = document.createElement('button');
  button.className = 'swatch';
  button.style.background = color;
  button.dataset.color = color;
  button.setAttribute('aria-label',label + ' dye');
  button.onclick = () => selectColor(color);
  $('swatches').append(button);
}
$('customColor').oninput = event => selectColor(event.target.value);
$('next').onclick = () => { clientIndex = (clientIndex + 1) % clients.length; seatClient(); };
$('prev').onclick = () => { clientIndex = (clientIndex + clients.length - 1) % clients.length; seatClient(); };
$('undo').onclick = () => {
  const snapshot = undoStack.pop();
  if (!snapshot) return;
  pointer = undefined;
  visit=newVisit(performance.now());
  locks = snapshot;
  if(snapshot.emotion && snapshot.emotion.mood===client.mood){
    visit.neutral=snapshot.emotion.neutral;
    visit.growing=snapshot.emotion.growing;
    visit.checked=snapshot.emotion.checked;
  }
  if(snapshot.clippings) clippings=snapshot.clippings;
  detachedTail=null;
  if(snapshot.wasPinned!==undefined) setPin(snapshot.wasPinned,snapshot.pinMode);
  else updateSection();
  $('starter').value=locks[0].cut;
  showBase();
  lockPaths=accessiblePaths(locks.map(makePath)).sort((a,b)=>b.depth-a.depth);
  particles = [];
  $('undo').disabled = !undoStack.length;
};
function turn(value) {
  angle = ((value+180)%360+360)%360-180;
}
function aimCamera(value) {
  cameraElevation=clamp(value,0,66);
  gauge.style.setProperty('--rise',(cameraElevation/66).toFixed(3));
  schedule();
}
// The left and right edges of the stage raise and lower the camera (scroll, or drag up
// and down); the top and bottom edges turn the chair. A small gauge on that side shows
// the camera height while it changes.
const gauge=document.querySelector('.camera-gauge');
let gaugeTimer;
function showGauge(right,linger=900) {
  gauge.classList.toggle('right',right);
  gauge.classList.add('show');
  clearTimeout(gaugeTimer);
  gaugeTimer=setTimeout(()=>gauge.classList.remove('show'),linger);
}
function edgeZone(clientX,clientY) {
  const r=canvas.getBoundingClientRect(), x=clientX-r.left, y=clientY-r.top;
  const side=Math.min(72,width*.13);
  if(x<side) return 'left';
  if(x>width-side) return 'right';
  if(y<Math.min(62,height*.11) || y>height-Math.min(84,height*.15)) return 'spin';
  return '';
}
// The start position owns a one-finger gesture until release. A second
// finger takes over the whole gesture, including a partly started stroke.
let zoom=1,panX=0,panY=0,baseScale=1,rise;
const contacts=new Map();
let spin,pinch,pendingTouch,pan;
function frameView(factor=zoom,x=panX,y=panY) {
  zoom=clamp(factor,.75,2.35);
  scale=baseScale*zoom;
  const room=Math.max(0,zoom-1);
  panX=clamp(x,-width*.35*room,width*.35*room);
  panY=clamp(y,-height*.42*room,height*.37*room);
  originX=width*.5+panX;
  originY=height*.45+panY;
  canvas.parentElement.classList.toggle('close-up',zoom>1.18);
  schedule();
}
function pinchGeometry(){
  const [a,b]=contacts.values();
  const rect=canvas.getBoundingClientRect();
  return {x:(a.x+b.x)*.5-rect.left,y:(a.y+b.y)*.5-rect.top,
    span:Math.max(8,Math.hypot(a.x-b.x,a.y-b.y))};
}
function cancelPending(){
  clearTimeout(pendingTouch?.timer);
  pendingTouch=undefined;
}
function beginPinch(){
  cancelPending();
  spin=undefined;
  if(pointer?.changed && undoStack.at(-1)===pointer.snapshot){
    locks=undoStack.pop();
    if(locks.clippings) clippings=locks.clippings;
    if(pointer.displaced) undoStack.unshift(pointer.displaced);
    $('undo').disabled=!undoStack.length;
    particles=[];
    Object.assign(visit,pointer.priorVisit);
  }
  pointer=undefined;
  const mid=pinchGeometry();
  pinch={span:mid.span,zoom,x:(mid.x-originX)/scale,y:(mid.y-originY)/scale};
  schedule();
}
function updatePinch(){
  const mid=pinchGeometry();
  const factor=clamp(pinch.zoom*mid.span/pinch.span,.75,2.35);
  frameView(factor,mid.x-width*.5-pinch.x*baseScale*factor,
    mid.y-height*.45-pinch.y*baseScale*factor);
}
// Mouse wheel (and a laptop trackpad's pinch, which browsers send as ctrl+wheel)
// zooms like a pinch: the point under the cursor stays put, so zooming in also
// pans toward what you're pointing at.
canvas.addEventListener('wheel',event=>{
  event.preventDefault(); // keep the page and the browser's own zoom still
  if(loadingModel || contacts.size) return;
  const rect=canvas.getBoundingClientRect();
  const cx=event.clientX-rect.left, cy=event.clientY-rect.top;
  const px=(cx-originX)/scale, py=(cy-originY)/scale;
  const lines=event.deltaMode===1?16:event.deltaMode===2?height:1;
  const zone=event.ctrlKey?'':edgeZone(event.clientX,event.clientY);
  if(zone==='left' || zone==='right') {
    // Scrolling up raises the camera; about 5 degrees a wheel notch.
    aimCamera(cameraElevation-event.deltaY*lines*.05);
    showGauge(zone==='right');
    return;
  }
  const factor=clamp(zoom*Math.exp(-event.deltaY*lines*(event.ctrlKey?.01:.0015)),.75,2.35);
  frameView(factor,cx-width*.5-px*baseScale*factor,cy-height*.45-py*baseScale*factor);
},{passive:false});
canvas.onkeydown=event=>{
  if(contacts.size) return;
  switch(event.key){
    case 'ArrowLeft':turn(angle-15);break;
    case 'ArrowRight':turn(angle+15);break;
    case 'ArrowUp':aimCamera(cameraElevation+11);break;
    case 'ArrowDown':aimCamera(cameraElevation-11);break;
    case '+':case '=':frameView(zoom*1.15);break;
    case '-':frameView(zoom/1.15);break;
    case '0':frameView(1,0,0);break;
    default:return;
  }
  event.preventDefault();
  schedule();
};
canvas.oncontextmenu=event=>event.preventDefault();
$('sound').onclick = async () => {
  sound = !sound;
  $('sound').setAttribute('aria-pressed',sound);
  $('sound').querySelector('span').textContent = sound ? 'Sound on' : 'Sound off';
  if (sound) {
    try {
      audio ??= new AudioContext();
      await audio.resume();
      chime('grow');
    } catch { /* The salon remains playable when sound is unavailable. */ }
  }
};
const continuousSounds = {
  clip:{filter:'bandpass',hz:890,q:.8,noise:.055,motor:113,motorGain:.12},
  wash:{filter:'bandpass',hz:2900,q:.58,noise:.29},
  dry:{filter:'lowpass',hz:1350,q:.55,noise:.41,motor:172,motorGain:.032},
};
const soundProfiles = {
  cut:   {noise:'bandpass', frequency:3340, duration:.077, volume:.19},
  dye:   {noise:'lowpass', frequency:580, duration:.16, volume:.15},
  grow:  {hum:[390,1000,.048,'sine'], duration:.23, pulses:3},
  brush: {noise:'bandpass', frequency:820, duration:.225, volume:.05, attack:.072, q:.48},
};
let playingTool;
function prepareNoise() {
  if(noiseBuffer) return;
  noiseBuffer=audio.createBuffer(1,audio.sampleRate,audio.sampleRate*2);
  const samples=noiseBuffer.getChannelData(0);
  for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
}
function syncToolAudio() {
  const tool=sound && audio?.state==='running' && pointer && continuousSounds[selected] ? selected : null;
  if((playingTool?.tool??null)===tool) return;
  if(playingTool) {
    const now=audio.currentTime;
    playingTool.gain.gain.setTargetAtTime(.001,now,.026);
    playingTool.sources.forEach(source=>source.stop(now+.13));
    playingTool=null;
  }
  if(!tool) return;
  const profile=continuousSounds[tool],now=audio.currentTime;
  prepareNoise();
  const noise=audio.createBufferSource(), filter=audio.createBiquadFilter();
  const noiseGain=audio.createGain(), mix=audio.createGain();
  noise.buffer=noiseBuffer;
  noise.loop=true;
  filter.type=profile.filter;
  filter.frequency.value=profile.hz;
  filter.Q.value=profile.q;
  noiseGain.gain.value=profile.noise;
  mix.gain.setValueAtTime(.001,now);
  mix.gain.setTargetAtTime(1,now,.033);
  noise.connect(filter).connect(noiseGain).connect(mix).connect(audio.destination);
  noise.start(now);
  const sources=[noise];
  if(profile.motor) {
    const motor=audio.createOscillator(),timbre=audio.createBiquadFilter(),level=audio.createGain();
    motor.type=tool==='clip'?'sawtooth':'triangle';
    motor.frequency.setValueAtTime(profile.motor*.8,now);
    motor.frequency.setTargetAtTime(profile.motor,now,.045);
    timbre.type='lowpass';
    timbre.frequency.value=tool==='clip'?785:390;
    level.gain.value=profile.motorGain;
    motor.connect(timbre).connect(level).connect(mix);
    motor.start(now);
    sources.push(motor);
  }
  playingTool={tool,gain:mix,sources};
}
function chime(tool) {
  if (!sound || audio?.state !== 'running') return;
  const profile = soundProfiles[tool];
  if(!profile) return;
  const now = audio.currentTime;
  if (now-lastSound < .085) return;
  lastSound = now;
  prepareNoise();
  const count = profile.pulses ?? 1;
  for(let i=0;i<count;i++) {
    const start=now+i*profile.duration/count;
    const end=start+profile.duration/count;
    if(profile.noise) {
      const source=audio.createBufferSource();
      const filter=audio.createBiquadFilter();
      const gain=audio.createGain();
      source.buffer=noiseBuffer;
      filter.type=profile.noise;
      filter.frequency.value=profile.frequency;
      filter.Q.value=profile.q??1;
      gain.gain.setValueAtTime(.001,start);
      gain.gain.exponentialRampToValueAtTime(profile.volume,start+(profile.attack??.012));
      gain.gain.exponentialRampToValueAtTime(.001,end);
      source.connect(filter).connect(gain).connect(audio.destination);
      source.start(start,Math.random()*.6);
      source.stop(end);
    }
    if(profile.hum) {
      const [from,to,volume,type]=profile.hum;
      const tone=audio.createOscillator();
      const gain=audio.createGain();
      tone.type=type;
      tone.frequency.setValueAtTime(from*(1+i*.18),start);
      tone.frequency.exponentialRampToValueAtTime(to*(1+i*.18),end);
      gain.gain.setValueAtTime(.001,start);
      gain.gain.exponentialRampToValueAtTime(volume,start+.018);
      gain.gain.exponentialRampToValueAtTime(.001,end);
      tone.connect(gain).connect(audio.destination);
      tone.start(start);
      tone.stop(end);
    }
  }
}
const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
const radians = () => angle * Math.PI / 180;
const pitchRadians = () => tilt*Math.PI/180;
function skullHeight() {
  const p=pitchRadians();
  return Math.hypot(101*Math.cos(p),68*Math.sin(p));
}
function cameraPoint(x,y,z) {
  const elevation=pitchRadians();
  const centeredY=y+23;
  const depth=z*Math.cos(elevation)-centeredY*Math.sin(elevation);
  const rotatedY=centeredY*Math.cos(elevation)+z*Math.sin(elevation)-23;
  if(usesMayaModel()) {
    const perspective=952/(952-depth);
    return {x:x*perspective,y:(rotatedY+23)*perspective-23,z:depth};
  }
  const perspective=1+depth*.00105;
  return {x:x*perspective,y:rotatedY*perspective,z:depth};
}
function project(x,y,z) {
  const a=radians();
  return cameraPoint(x*Math.cos(a)+z*Math.sin(a),y,z*Math.cos(a)-x*Math.sin(a));
}
function tint(hex, multiplier, lift=0) {
  const value = Number.parseInt(hex.slice(1),16);
  return 'rgb('+ [16,8,0].map(shift=>clamp(Math.round(((value>>shift)&255)*multiplier+lift),0,255)).join(',') + ')';
}
function ellipse(x,y,rx,ry,fill,rotation=0) {
  if (rx < .1 || ry < .1) return;
  ctx.beginPath();
  ctx.ellipse(x,y,rx,ry,rotation,0,Math.PI*2);
  ctx.fillStyle = fill;
  ctx.fill();
}
function shaded(x,y,rx,ry,fill,light,shadow,rotation=0) {
  const gradient = ctx.createRadialGradient(x-rx*.30,y-ry*.36,0,x,y,Math.max(rx,ry)*1.02);
  gradient.addColorStop(0,light);
  gradient.addColorStop(.50,fill);
  gradient.addColorStop(1,shadow);
  ellipse(x,y,rx,ry,gradient,rotation);
}
function hairline(a) {
  const front=Math.cos(a);
  return front>=0?1.28-.28*front:1.28-.85*front;
}
// Where each client's painted hair actually reaches, as a polar angle from the crown,
// every 15 degrees from the face round to the back (both sides alike). Measured from the
// head textures by hairlines.py. hairline() above stops short of the sideburns, so with
// the top pinned up they used to show only the buzz cut painted into the skin.
const paintedHairline={
  hana:[0.83,0.80,0.79,0.87,1.29,1.69,1.84,1.85,1.85,1.95,1.97,2.15,2.15],
  sara:[0.77,0.77,0.75,0.96,1.33,1.82,1.80,1.84,1.88,1.98,2.06,2.25,2.25],
  jols:[0.86,0.85,0.86,1.05,1.29,1.83,1.71,1.68,1.70,1.95,2.14,2.24,2.24],
  sona:[0.80,0.81,0.83,1.02,1.28,1.83,1.54,1.53,1.69,1.95,2.14,2.24,2.23],
  ana:[0.80,0.76,0.76,0.88,1.34,1.81,1.78,1.81,1.86,1.95,1.92,2.25,2.25],
  mana:[0.92,0.88,0.86,0.99,1.27,1.77,1.72,1.67,1.63,1.87,2.13,2.24,2.24],
  emily:[0.85,0.82,0.81,0.86,1.32,1.80,1.87,1.84,1.87,1.95,1.93,2.24,2.24],
  lucy:[0.82,0.78,0.77,0.88,1.35,1.73,1.87,1.90,1.89,2.02,2.06,2.25,2.25],
  luna:[0.80,0.81,0.83,1.03,1.29,1.75,1.89,1.89,1.78,1.94,2.14,2.24,2.23],
  got:[0.80,0.80,0.83,1.02,1.27,1.75,1.90,1.89,1.78,1.95,2.14,2.24,2.24],
  ip:[0.86,0.83,0.82,0.87,1.32,1.71,1.82,1.86,1.86,1.96,2.05,2.24,2.24],
};
// Each ear on the scalp, from hairlines.py: [angle from the face, half-width, polar
// angle, half-height], the same on both sides. No roots, coat or fuzz go there.
const earsOnScalp={
  hana:[1.87,0.19,1.59,0.21],
  sara:[1.84,0.17,1.67,0.24],
  jols:[1.63,0.40,1.83,0.37],
  sona:[1.62,0.41,1.83,0.37],
  ana:[1.90,0.18,1.67,0.25],
  mana:[1.53,0.51,1.80,0.37],
  emily:[1.83,0.18,1.65,0.22],
  lucy:[1.88,0.21,1.69,0.24],
  luna:[1.62,0.41,1.83,0.38],
  got:[1.62,0.41,1.83,0.37],
  ip:[1.75,0.33,1.76,0.34],
};
// Below 1 inside the ear (0 at its middle), for keeping hair out of it.
function earDistance(a,polar){
  const ear=earsOnScalp[client?.asset];
  if(!ear) return Infinity;
  const side=Math.abs(Math.atan2(Math.sin(a),Math.cos(a)));
  return Math.hypot((side-ear[0])/ear[1],(polar-ear[2])/ear[3]);
}
// How far down the scalp the client's hair grows at angle a.
function scalpReach(a) {
  const table=paintedHairline[client?.asset];
  if(!table) return hairline(a);
  const t=Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))/(Math.PI/12);
  const i=Math.min(11,Math.floor(t));
  return Math.max(hairline(a),mix(table[i],table[i+1],t-i));
}
// Pinning the top layers holds every lock rooted above this line (see held()).
const sectionLine=1.32;
// Scalp coverage belongs to the nearest root on the same side of the section line,
// so with the top pinned up the edge of the remaining hair follows the line instead
// of zigzagging between neighbouring roots.
function sectionScore(dot,polar,lock){
  return dot-((polar>=sectionLine)!==(lock.polar>=sectionLine)?.06:0);
}
const mix = (a,b,t) => a+(b-a)*t;
function accessiblePaths(paths){
  if(!pinned) return paths;
  // The brush styles the tail and the clippers cut it, though both leave the gathered
  // hair on the scalp alone.
  const styleTail=pinMode==='pony' && ['brush','dye','clip'].includes(selected);
  // Water soaks pinned hair too (soakHead), so the dryer reaches it as well. Dye reaches
  // pinned hair however it is held: a colorist paints the roots of a pinned section, and
  // a grown-out client's roots must all be reachable to fix them.
  const reachHeld=selected==='dry' || selected==='wash' || selected==='dye';
  const active=[];
  for(const path of paths){
    if(!held(path.lock) || reachHeld) active.push(path);
    else if(styleTail && path.lock.up>=.94 && path.model){
      const points=path.points.slice(7);
      active.push({...path,points,model:path.model.slice(7),depth:points[2].z,tail:true});
    }
  }
  return active;
}
// Hair physics (maya.stepHair) swings free locks around their groomed shape. Turn it off
// with ?physics=0 or the face lab, to compare with the springs below.
let hairPhysics=!/[?&]physics=0/.test(location.search);
function groomedPath(lock,still=false) {
  // The dryer's air and the wash's water (pour) both push the ends sideways.
  const swing=(lock.air??0)*(46+(lock.flutter??0)*9)+(lock.pour??0)*60;
  return maya.groomPath(still?{...lock,bend:0,swing:0}:lock,Math.cos(radians())*swing,Math.sin(radians())*swing,held(lock));
}
// The shape physics pulls each lock toward: its groomed style without the chair-turn
// springs, which physics replaces. Pinned and tied hair keeps its groomed shape.
// Brushing sideways moves a lock's ends sideways by almost half its length, even where
// nothing holds them up (Codex's groom). Real hair keeps the brushed path only while it
// lies on her head: above her brows it is laid flat on her head along the brushed path,
// and from there down it hangs straight from where the brush left it (shaped like the
// unbrushed lock, but not swinging back to its styled place). A front lock brushed across then falls in front of her face.
// The shape also stays clear of her head and face, so physics doesn't fight it.
// How far above her head a brushed lock lies: hair from the crown passes over the rows
// rooted nearer the hairline, so it lies outermost (the other way round, every lower root
// showed as a shingle).
function layerOnHead(lock){ return 3+1.6*Math.max(0,5-lock.row); }
function physicsRest(lock) {
  if(held(lock) || (lock.up??0)>0) return null;
  const rest=groomedPath(lock,true);
  let wrapped=0; // leading points laid on her head by the brush
  if(Math.abs(lock.sweep??0)+Math.abs(lock.sweepDepth??0)>.02) {
    const hang=groomedPath({...lock,sweep:0,sweepDepth:0},true);
    let free=false;
    for(let i=2;i<rest.length;i++) {
      free ||= rest[i].y>-35;
      if(!free) { maya.wrapOnHead(rest[i],layerOnHead(lock)); wrapped=i+1; continue; }
      const p=rest[i-1], dx=hang[i].x-hang[i-1].x, dy=hang[i].y-hang[i-1].y, dz=hang[i].z-hang[i-1].z;
      // Keep the unbrushed lock's droop and segment length, but not a styled swing back
      // toward her nape beside her face (Sara's swept-back front). Elsewhere it drapes as the
      // unbrushed lock does; hanging straight pushed it into her shoulders and the cape.
      const across=Math.hypot(dx,dz), step=Math.hypot(dx,dy,dz);
      const back=clamp(-dz/Math.max(across,1e-6),0,1)*clamp((p.z+10)/20,0,1)*clamp((40-p.y)/20,0,1);
      const keep=mix(1,Math.min(across,step*.25)/Math.max(across,1e-6),back);
      const down=Math.sqrt(Math.max(0,step*step-(across*keep)**2));
      rest[i]={x:p.x+dx*keep,y:p.y+down,z:p.z+dz*keep};
    }
  }
  // Combed forward by the brush, plastered down by water, or blown down by the dryer.
  const forward=Math.max(lock.forward??0,lock.plaster??0,lock.gust??0);
  if(forward>.01) {
    // Combed forward: over the top of her head to her hairline above the face, then
    // hanging straight down in front of it.
    // Evenly spaced along the lock, as the physics keeps it: a curly cut's styled points
    // are unevenly spaced, and a shape the strand could not reach made it buckle.
    const n=rest.length;
    let total=0;
    for(let i=1;i<n;i++) total+=Math.hypot(rest[i].x-rest[i-1].x,rest[i].y-rest[i-1].y,rest[i].z-rest[i-1].z);
    const along=Array.from({length:n},(_,i)=>total*i/(n-1));
    // Toward the front hairline, a little toward the middle, but never up: a temple
    // lock rooted below the hairline height comes down over the temple, not across her head.
    // Wet hair clings: aimed into her face, so the clearance below lays it on her skin
    // instead of hanging just in front.
    const cling=clamp(lock.wet??0,0,1)*clamp(Math.max(lock.plaster??0,lock.forward??0),0,1);
    const root=rest[0], edge=maya.scalp(Math.atan2(Math.sin(lock.a),Math.cos(lock.a))*.6,Math.max(.98,lock.polar+.3));
    const over=Math.hypot(edge.x-root.x,edge.y-root.y,edge.z-root.z)*1.15;
    for(let i=1;i<n;i++) {
      const s=along[i];
      let p;
      if(s<over) {
        const t=s/over;
        p=maya.wrapOnHead({x:mix(root.x,edge.x,t),y:mix(root.y,edge.y,t),z:mix(root.z,edge.z,t)},layerOnHead(lock));
      } else p={x:edge.x,y:edge.y+(s-over),z:edge.z+6-24*cling};
      rest[i]={x:mix(rest[i].x,p.x,forward),y:mix(rest[i].y,p.y,forward),z:mix(rest[i].z,p.z,forward)};
      if(s<over) wrapped=Math.max(wrapped,i+1);
    }
    outwardOnHead(rest,wrapped,behindEar(lock,rest[0]));
    // Below her nose it hangs straight down from the furthest point out (over her lips
    // and chin), not tucking back under her chin into the cape collar.
    for(let i=1;i<rest.length;i++)
      if(rest[i].y>20 && rest[i].z<rest[i-1].z) rest[i].z=mix(rest[i].z,rest[i-1].z,forward);
    return rest;
  }
  return outwardOnHead(rest,wrapped,behindEar(lock,rest[0]));
}
// Short hair rooted under the rim of her ear lies on her head behind the ear. The measured
// head counts the ear as solid down to the scalp, so it stood straight out over the ear, a
// short cut piece like a pill.
function behindEar(lock,root){
  const phi=Math.atan2(root.x,root.z);
  return lock.tucked=lock.length<=60 && Math.abs(Math.cos(phi))<.5 && maya.clearance(phi,root.y,0)>Math.hypot(root.x,root.z)+4;
}
// Keep a lock clear of her head and face; where the brush laid it on her head it only
// ever moves outward, away from her head's axis: the measured head is patchy up there, and
// each dip folded the strand into a flicker.
function outwardOnHead(rest,wrapped,tucked=false){
  maya.clearOfHead(rest,tucked);
  const end=Math.min(wrapped,rest.length);
  const out=(p,r)=>{ const now=Math.hypot(p.x,p.z); if(now<r && now>1e-3) { p.x*=r/now; p.z*=r/now; } };
  for(let i=2;i<end;i++) out(rest[i],Math.hypot(rest[i-1].x,rest[i-1].z));
  // ...and rises toward a step in it over the points before (at most half a segment's
  // length out per segment), never a cliff a short strand cannot follow.
  for(let i=end-1;i>2;i--) {
    const seg=Math.hypot(rest[i].x-rest[i-1].x,rest[i].y-rest[i-1].y,rest[i].z-rest[i-1].z);
    out(rest[i-1],Math.hypot(rest[i].x,rest[i].z)-Math.max(.5,seg*.5));
  }
  return rest;
}
function makePath(lock) {
  if(usesMayaModel()) {
    // Right after a cut, until the next physics step, draw the part above the blade.
    const sim=lock.sim;
    const model=!sim ? groomedPath(lock) : lock.length<sim.lockLength ? maya.trimmedPoints(sim.points,lock.length/sim.lockLength) : sim.points;
    const points=model.map(projectHair);
    return {lock,points,model,depth:points.reduce((sum,p)=>sum+p.z,0)/points.length};
  }
  const {a, polar, front, row, wet, sweep, comb = 0, sweepDepth = 0, sway = 0, lift = 0} = lock;
  const length=Math.max(lock.scissorGuide??0,lock.length);
  const remaining=length?lock.length/length:1;
  const rootX = Math.sin(a)*74*Math.sin(polar);
  const rootY = -24-Math.cos(polar)*102;
  const rootZ = Math.cos(a)*66*Math.sin(polar);
  const bang = Math.max(0,front);
  const side = Math.sin(a) < -.08 ? -1 : 1;
  const mayaClient = client.name==='Maya';
  const fringeSweep = mayaClient ? (side===1 ? .62 : .51) : .42;
  const fringeLift = mayaClient ? .58 : .39;
  const fringeHeight = mayaClient ? -11*bang*Math.sin(polar) : 0;
  const points = [];
  const air=lock.air??0;
  const flutter=Math.abs(air)*(10+4*Math.sin(lastFrame/54+lock.seed));
  const airLift=Math.abs(air)*(5+3*Math.sin(lastFrame/72+lock.seed*.5));
  for (let i=0;i<=12;i++) {
    const t=i/12*remaining;
    const curl = Math.sin(t*(4+client.style*4)+row*.8) * t * client.style * (1-wet*.74) * Math.min(length/7,8);
    const motion = t*t*Math.min(1,length/60);
    const fall = t**1.55;
    const scalpPolar = polar+Math.min(1.42,length/68)*Math.sin(t*Math.PI/2);
    const radiating = Math.sin(Math.min(Math.PI/2,scalpPolar))-Math.sin(polar);
    const looseX = rootX+Math.sin(a)*length*.30*Math.sin(t*2.15)+side*bang*length*fringeSweep*t+curl;
    const looseY = rootY+fringeHeight+length*(.84-bang*fringeLift)*t-length*.21*Math.sin(t*Math.PI);
    const looseZ = rootZ+front*length*.22*Math.sin(t*2.5)+11*Math.sin(Math.PI*t);
    const hangingX = rootX+Math.sin(a)*77*radiating;
    const hangingY = rootY+length*(.15*t+.96*fall);
    const hangingZ = rootZ+front*71*radiating;
    const alignment = Math.max(comb*.88,wet);
    const x = mix(looseX,hangingX,alignment)+sweep*length*.56*fall*(1-wet*.85)
      +motion*(sway+Math.cos(radians())*hairTurn)*(1-wet*.86);
    const y = mix(looseY,hangingY,alignment)+motion*lift*(1-wet*.82);
    const z = mix(looseZ,hangingZ,alignment)+sweepDepth*length*.56*fall*(1-wet*.85)
      +motion*Math.sin(radians())*hairTurn*(1-wet*.86);
    const point=project(x,y,z);
    point.x+=motion*flutter*Math.sign(air);
    point.y-=motion*airLift;
    points.push(point);
  }
  return {lock,points,depth:points.reduce((sum,p)=>sum+p.z,0)/points.length};
}
function projectHair(p){
  const q=maya.headPoint(p);
  return project(q.x,-q.y,q.z);
}
function scalpPoint(a,polar) {
  if(usesMayaModel()) {
    return projectHair(maya.scalp(a,polar));
  }
  return project(74*Math.sin(a)*Math.sin(polar),-23-101*Math.cos(polar),68*Math.cos(a)*Math.sin(polar));
}
function drawRoots(lock) {
  if(lock.length<=24) return;
  const center=scalpPoint(lock.a,lock.polar);
  if(center.z<=0) return;
  const phase=Math.min(1,(lock.length-24)/15);
  const tangent=scalpPoint(lock.a+.19,lock.polar);
  const radial=scalpPoint(lock.a,lock.polar+.16);
  const rx=Math.max(3,Math.hypot(tangent.x-center.x,tangent.y-center.y)*1.5);
  const ry=Math.max(4,Math.hypot(radial.x-center.x,radial.y-center.y)*1.5);
  const radius=Math.max(rx,ry);
  const shade=ctx.createRadialGradient(center.x,center.y,0,center.x,center.y,radius);
  shade.addColorStop(0,tint(lock.color,.76));
  shade.addColorStop(.65,tint(lock.color,.84));
  shade.addColorStop(1,tint(lock.color,.84).replace('rgb(','rgba(').replace(')',',0)'));
  ctx.globalAlpha=phase*.92*Math.min(1,center.z/12);
  ellipse(center.x,center.y,rx,ry,shade,Math.atan2(tangent.y-center.y,tangent.x-center.x));
  ctx.globalAlpha=1;
}
function drawBuzz() {
  const crops=locks.map(lock=>{
    const size=lock.length;
    if(lock.scissorGuide || size<.1 || size>=29) return null;
    return {size, color:tint(lock.color,.58+size*.012), opacity:clamp(size/5,0,1)*clamp((29-size)/4,0,1)};
  });
  if(!crops.some(Boolean)) return;
  for(const {a,polar,owner,edge,weight} of follicles) {
    const crop=crops[owner];
    if(!crop) continue;
    const point=scalpPoint(a,polar);
    if(point.z<=0) continue;
    const coverage=clamp((crop.size-5)/19,0,1);
    ctx.fillStyle=crop.color;
    ctx.globalAlpha=crop.opacity*weight*mix(.52,1,coverage)*Math.min(1,edge/.075,point.z/12);
    const puff=coverage*(1.5+weight*3.2);
    const x=point.x*(1+coverage*.068);
    const y=point.y+(point.y+23)*coverage*.055;
    if(puff>.85) {
      ellipse(x,y,1+puff*.65,1.1+puff*.82,crop.color);
    } else ctx.fillRect(x,y,1.05,1.15);
  }
  ctx.globalAlpha=1;
}
// Water (Claude): lock.water is how soaked a lock is, 1 just washed, drying away over half
// a minute; it sets how many tips drip and how fast. lock.flow is water running down the
// hair right now, while she is being washed (drawn as sheets of water on the strands). lock.wet is the look (darker, heavier) and
// stays until the dryer.
const hash=x=>{const v=Math.sin(x)*43758.5453;return v-Math.floor(v);};
function drawDrips(paths,time) {
  for(const {lock,points,model} of paths) {
    const water=lock.water??0;
    if(water && lock.length>=18) {
      const cycle=Math.floor(lock.dripPhase??0), phase=(lock.dripPhase??0)-cycle;
      // Soaked hair drips from many tips; as it dries, fewer and fewer.
      const drips=hash(lock.seed*7.31+cycle*1.73)<water*.5;
      if(usesMayaModel()) {
        // Real drops in the scene: start one at the tip as each drip cycle begins.
        if(cycle!==lock.dripCycle) {
          if(lock.dripCycle!==undefined && drips && !reducedMotion.matches && model) maya.drip(model.at(-1));
          lock.dripCycle=cycle;
        }
      } else if(phase<.6 && drips) {
        const tip=points.at(-1), fall=(phase/.6)**1.7, y=tip.y+1+fall*51;
        ctx.globalAlpha=(1-fall)*.83;
        ellipse(tip.x,y,1.6,2+fall*2,'#9bdaf1');
        ellipse(tip.x-.38,y-.7,.66,1.32,'#f2ffff');
      }
    }
  }
  ctx.globalAlpha=1;
}
function trace(points) {
  ctx.beginPath();
  ctx.moveTo(points[0].x,points[0].y);
  for(let i=1;i<points.length-1;i++) {
    const point=points[i], next=points[i+1];
    ctx.quadraticCurveTo(point.x,point.y,(point.x+next.x)/2,(point.y+next.y)/2);
  }
  const end=points.at(-1);
  ctx.lineTo(end.x,end.y);
}
function drawLock(path) {
  const {lock,points,depth} = path;
  if(!lock.scissorGuide && lock.length<=24) return;
  const light = clamp(.98+depth*.002+lock.variation*.057,.70,1.19)*(1-lock.wet*.22);
  const width = (15+client.style*1.35+lock.variation*1.9)*(1-lock.wet*.17)*clamp((lock.length-7)/24,.16,1);
  const edges=[[],[]];
  const strands=Array.from({length:client.name==='Maya'?5:3},()=>[]);
  for(let i=0;i<points.length;i++) {
    const point=points[i], previous=points[Math.max(0,i-1)], next=points[Math.min(points.length-1,i+1)];
    const dx=next.x-previous.x, dy=next.y-previous.y;
    const length=Math.hypot(dx,dy)||1;
    const tx=i/(points.length-1);
    const taper=lock.scissorGuide>lock.length+.1?.46:.87;
    const radius=width*.5*(.92+.45*Math.sin(Math.PI*tx))*(1-taper*tx**5);
    const nx=dy/length*radius, ny=-dx/length*radius;
    edges[0].push({x:point.x+nx,y:point.y+ny});
    edges[1].push({x:point.x-nx,y:point.y-ny});
    for(let strand=0;strand<strands.length;strand++) {
      const offset=(strand/(strands.length-1)-.5)*1.45+.09*Math.sin(i*.48+lock.seed);
      strands[strand].push({x:point.x+nx*offset,y:point.y+ny*offset});
    }
  }
  const start=points[0], end=points.at(-1);
  const gradient=ctx.createLinearGradient(start.x,start.y,end.x+.01,end.y+.01);
  gradient.addColorStop(0,tint(lock.color,light*.68));
  gradient.addColorStop(.36,tint(lock.color,light,11));
  gradient.addColorStop(.68,tint(lock.color,light*.94,4));
  gradient.addColorStop(1,tint(lock.color,light*.68));
  trace(edges[0].concat(edges[1].reverse()));
  ctx.closePath();
  ctx.fillStyle=gradient;
  ctx.fill();
  ctx.lineCap='round';
  strands.forEach((strand,i)=>{
    const highlight=i===1;
    trace(strand.slice(highlight?2:3,highlight?11:10+(i%2)));
    ctx.strokeStyle=tint(lock.color,light*(i%2?.99:.79),highlight?(lock.wet?69:39):10);
    ctx.lineWidth=highlight?.82:.44;
    ctx.globalAlpha=highlight?(lock.wet?.83:.62):.50;
    ctx.stroke();
  });
  ctx.globalAlpha=1;
}
function drawCape(front,turnSide) {
  const span=.8+.2*Math.abs(front);
  const body=(x,y,z)=>cameraPoint(x*span,y,z);
  const move=(x,y,z)=>{
    const p=body(x,y,z);
    ctx.moveTo(p.x,p.y);
  };
  const curve=(x1,y1,z1,x2,y2,z2,x3,y3,z3)=>{
    const a=body(x1,y1,z1),b=body(x2,y2,z2),c=body(x3,y3,z3);
    ctx.bezierCurveTo(a.x,a.y,b.x,b.y,c.x,c.y);
  };
  const back=body(0,209,-36),seat=body(0,207,-18);
  const camera=pitchRadians();
  shaded(back.x,back.y,133*span,86*Math.max(.54,Math.cos(camera)),'#65364d','#9f6684','#482838');
  shaded(seat.x,seat.y,112*span,79*Math.max(.55,Math.cos(camera)),'#e1a67b','#fbd8a5','#b97b5c');

  const light=body(-110,130,4), dark=body(120,315,60);
  const cape=ctx.createLinearGradient(light.x,light.y,dark.x,dark.y);
  cape.addColorStop(0,tint(client.cape,1,42));
  cape.addColorStop(.5,client.cape);
  cape.addColorStop(1,tint(client.cape,.55));
  ctx.beginPath();
  move(-28,106,-28);
  curve(-79,111,-24,-118,132,-10,-133,185,5);
  curve(-147,235,28,-157,335,62,-178,455,177);
  curve(-100,470,190,100,470,190,178,455,177);
  curve(157,335,62,147,235,28,133,185,5);
  curve(118,132,-10,79,111,-24,28,106,-28);
  curve(16,97,-37,-16,97,-37,-28,106,-28);
  ctx.closePath();
  ctx.fillStyle=cape;
  ctx.fill();
  ctx.save();
  ctx.clip();
  for(let i=-3;i<=3;i++) {
    const pleat=12*turnSide;
    ctx.beginPath();
    move(i*9+pleat*.2,121,34);
    curve(i*18+pleat,162,49,i*31+pleat,254,65,i*45+pleat,455,182);
    ctx.strokeStyle=i%2?'#ffffff16':'#351b361b';
    ctx.lineWidth=5;
    ctx.stroke();
  }
  ctx.restore();

  const collar=[];
  for(let i=0;i<28;i++) {
    const a=i/28*Math.PI*2;
    collar.push(cameraPoint(Math.cos(a)*38,112+Math.sin(a)*9,Math.sin(a)*29));
  }
  trace(collar.concat(collar[0]));
  ctx.closePath();
  ctx.fillStyle=tint(client.cape,.62);
  ctx.fill();

  const left=cameraPoint(-31,110,4),right=cameraPoint(31,110,4);
  const neck=ctx.createLinearGradient(left.x,left.y,right.x,right.y);
  neck.addColorStop(0,client.light);
  neck.addColorStop(.48,client.skin);
  neck.addColorStop(1,client.shadow);
  const edge=[
    [-26,52,0],[-24,77,8],[-30,111,9],[-20,115,22],[0,116,27],
    [20,115,22],[30,111,9],[24,77,8],[26,52,0],[-26,52,0],
  ].map(([x,y,z])=>cameraPoint(x+turnSide*5,y,z));
  trace(edge);
  ctx.closePath();
  ctx.fillStyle=neck;
  ctx.fill();
}

function drawClient(time) {
  const front=Math.cos(radians()),turnSide=Math.sin(radians());
  const {smile,gasp,nervous,look,up}=face;
  const blink=1-.94*Math.max(face.blink,face.close);
  drawCape(front,turnSide);

  for(const side of [-1,1]) {
    const ear=project(side*74,1,1);
    if(ear.z < -25) continue;
    shaded(ear.x,ear.y,16,25,client.skin,client.light,client.shadow,side*.18);
    ellipse(ear.x+side*2,ear.y,7,13,tint(client.shadow,.94));
    if(!client.beard && client.name!=='Jules') {
      if(client.name==='Maya') {
        for (const offset of [-1.1,1.1]) {
          ctx.beginPath();
          ctx.ellipse(ear.x+offset,ear.y+24,5.1,8,side*.19,0,Math.PI*2);
          ctx.strokeStyle=offset<0?'#97613d':'#ffe2a0';
          ctx.lineWidth=1.6;
          ctx.stroke();
        }
      } else shaded(ear.x,ear.y+21,5,6,'#dba344','#fff1b0','#985522');
    }
  }
  if(tilt<39 && front < .45 && front > -.27) {
    const bridge = project(0,1,73);
    const tip = project(0,9,83);
    shaded(bridge.x,bridge.y,9,17,client.skin,client.light,client.shadow,turnSide*.42);
    shaded(tip.x,tip.y,10,9,client.skin,client.light,client.shadow);
  }
  const complexion = ctx.createRadialGradient(-22,-48,2,4,-15,107);
  complexion.addColorStop(0,client.light);
  complexion.addColorStop(.55,client.skin);
  complexion.addColorStop(1,client.shadow);
  ctx.save();
  ctx.translate(0,-23);
  ctx.scale(1,skullHeight()/101);
  ctx.translate(0,23);
  ctx.beginPath();
  ctx.moveTo(0,-124);
  ctx.bezierCurveTo(44,-125,75,-83,76,-29);
  ctx.bezierCurveTo(78,17,61,59,23+turnSide*11,73);
  ctx.quadraticCurveTo(turnSide*11,86,-23+turnSide*11,73);
  ctx.bezierCurveTo(-61,59,-78,17,-76,-29);
  ctx.bezierCurveTo(-75,-83,-44,-125,0,-124);
  ctx.fillStyle=complexion;
  ctx.fill();
  ctx.restore();
  if(front<-.12 || tilt>=55) return;
  ctx.clip();
  ctx.globalAlpha=clamp((55-tilt)/15,0,1);
  const faceOpacity=ctx.globalAlpha;
  const visible = (x,y,z) => project(x,y,z).z > 10;
  for(const side of [-1,1]) {
    if(!visible(side*31,-13,56)) continue;
    const eye = project(side*31,-13,58);
    const cheek = project(side*42,17,52);
    const squish = clamp(Math.abs(front)+side*(-turnSide)*.45,.27,1);
    const r = 20*squish;
    const h = (13.5 + 5*gasp - 2.8*smile + side*1.8*nervous)*blink;
    const blush=ctx.createRadialGradient(cheek.x,cheek.y,0,cheek.x,cheek.y,20);
    blush.addColorStop(0,'#db637777');
    blush.addColorStop(1,'#db637700');
    ellipse(cheek.x,cheek.y,20,13,blush);
    ellipse(eye.x,eye.y-1,r+1,h+2,tint(client.shadow,.77));
    shaded(eye.x,eye.y+1,r,h,'#faf2e4','#fffefa','#c7aaa1');
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(eye.x,eye.y+1,r,h,0,0,Math.PI*2);
    ctx.clip();
    const gaze=eye.x+(turnSide*2+look)*squish;
    const gazeY=eye.y+up;
    shaded(gaze,gazeY+1,9*squish,11,client.iris,tint(client.iris,1,44),'#302023');
    if(client.name==='Maya' && blink>.45) {
      for(let ray=0;ray<20;ray++) {
        const azimuth=ray*Math.PI/10;
        ctx.beginPath();
        ctx.moveTo(gaze+Math.cos(azimuth)*5.2*squish,gazeY+1+Math.sin(azimuth)*6.8);
        ctx.lineTo(gaze+Math.cos(azimuth)*8.1*squish,gazeY+1+Math.sin(azimuth)*9.8);
        ctx.strokeStyle=ray%3===0?'#71442d':'#bc8254';
        ctx.globalAlpha=faceOpacity*.28;
        ctx.lineWidth=.68;
        ctx.stroke();
      }
      ctx.globalAlpha=faceOpacity;
    }
    ellipse(gaze,gazeY+1,4.8*squish,6.5,'#241a24');
    ellipse(gaze-2.7*squish,gazeY-3.2,2.7*squish,2.7,'#fffafd');
    ellipse(gaze+3*squish,gazeY+3,1.25*squish,1.25,'#fff4eb');
    ctx.restore();
    if(blink>.5 && ['Maya','Imani','Sofia','Nari'].includes(client.name)) {
      ctx.beginPath();
      const corner=eye.x+side*r*.92;
      ctx.moveTo(corner,eye.y-h*.28);
      ctx.quadraticCurveTo(corner+side*4,eye.y-h*.3,corner+side*6,eye.y-h*.7);
      ctx.strokeStyle=tint(client.shadow,.56);
      ctx.lineWidth=1.55;
      ctx.stroke();
    }
    if(client.name==='Maya' || client.name==='Jules') {
      for(let i=0;i<6;i++) {
        const fx=cheek.x+(i-2.5)*2.8*squish;
        const fy=cheek.y+Math.sin(i*2.4)*2.9;
        ctx.globalAlpha=faceOpacity*.53;
        ellipse(fx,fy,.95,.76,client.shadow);
        ctx.globalAlpha=faceOpacity;
      }
    }
    const brow=project(side*31,-34-11*gasp-3*smile-5*nervous*(side>0?1:.36),57);
    const outer=brow.x+side*r*.91;
    const inner=brow.x-side*r*.83;
    ctx.beginPath();
    ctx.moveTo(inner,brow.y-5*nervous);
    ctx.quadraticCurveTo(brow.x,brow.y-7-4*gasp,outer,brow.y+3);
    ctx.quadraticCurveTo(brow.x,brow.y-2,inner,brow.y+4-5*nervous);
    ctx.fillStyle=tint(client.hair,.62);
    ctx.fill();
  }
  if(!visible(0,9,75)) return;
  const nose=project(0,9,78);
  const noseW=10.5+Math.abs(turnSide)*3;
  shaded(nose.x,nose.y,noseW,13,client.skin,client.light,client.shadow,-turnSide*.26);
  ellipse(nose.x-turnSide*3,nose.y+8,4.4,2,tint(client.shadow,.81));
  const mouth=project(0,38,59);
  if(!visible(0,38,59)) return;
  const mouthW=clamp(front,.24,1);
  if(client.beard) {
    const beard=project(0,47,47);
    ellipse(beard.x,beard.y,43*mouthW,26,tint(client.hair,.9,14));
  }
  const w=(15+10*smile-5*gasp)*mouthW;
  const open=2+14*gasp+8*smile;
  const corner=mouth.y-7*smile;
  const asymmetry=5*nervous;
  ctx.beginPath();
  ctx.moveTo(mouth.x-w,corner+asymmetry);
  ctx.bezierCurveTo(mouth.x-w*.55,mouth.y-open*.84,mouth.x+w*.55,mouth.y-open*.84,mouth.x+w,corner-asymmetry);
  ctx.bezierCurveTo(mouth.x+w*.80,mouth.y+open*1.18,mouth.x-w*.76,mouth.y+open*1.25,mouth.x-w,corner+asymmetry);
  ctx.fillStyle='#672d3e';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ellipse(mouth.x,mouth.y-open*.37,w*.89,1+4*smile,'#fff0df');
  shaded(mouth.x,mouth.y+open*.71,w*.64,1+3*(smile+gasp),'#d67478','#eea19e','#984957');
  ctx.restore();
}

// Angular momentum propagates from roots to tips. Integrating in small steps
// keeps the two springs stable when a phone delivers sparse touch events.
// The stream from the nozzle presses on wet hair (lock.dent, where along the lock it hits:
// lock.dentAt) and swiping the nozzle carries the hair with it (lock.pour, signed, screen
// sideways). Wet hair is heavy: it follows slowly and lets go slowly, and physics adds
// its momentum.
function sprayWeight(lock,dt,time,motionAllowed) {
  const sprayed=motionAllowed && time-(lock.sprayedAt??-1e9)<140;
  const dentTarget=sprayed?1:0, pourTarget=sprayed?(pointer?.sweep??0):0;
  const dent=lock.dent??0, pour=lock.pour??0;
  lock.dent=Math.abs(dentTarget-dent)<.01 ? dentTarget : mix(dent,dentTarget,1-.86**dt);
  lock.pour=Math.abs(pourTarget-pour)<.01 ? pourTarget : mix(pour,pourTarget,1-(sprayed?.88:.975)**dt);
  return lock.dent!==0 || lock.pour!==0;
}
// The front locks the dryer blows forward, over her face: from above her hairline blowing
// down when she faces you, or from behind her head blowing toward her face in profile.
function blowsForward(x,y){
  const turn=radians(), facing=Math.cos(turn), side=Math.sin(turn);
  const fromAbove=facing>.5 && y<-112 && Math.abs(x)<70;
  const fromBehind=Math.abs(side)>.5 && pointer.airDirection*side>0;
  if(!fromAbove && !fromBehind) return null;
  const reached=new Set();
  for(const {lock,points} of lockPaths) {
    if(!frontLock(lock)) continue;
    const near=points.filter(p=>p.z>=0);
    if(!near.length) continue;
    const top=near.reduce((a,b)=>a.y<b.y?a:b);
    if(fromAbove ? Math.abs(top.x-x)<38 && top.y>y-10 && top.y<y+60
                 : near.some(p=>Math.abs(p.y-y)<30 && (p.x-x)*pointer.airDirection>-10 && (p.x-x)*pointer.airDirection<70)) reached.add(lock);
  }
  return reached;
}
function soakWater(lock,dt,motionAllowed) {
  const seconds=dt*16.67/1000;
  if(lock.water) {
    lock.water=lock.water<.02 ? 0 : lock.water*Math.exp(-seconds/9);
    // Drips come faster from soaked hair.
    if(motionAllowed) lock.dripPhase=(lock.dripPhase??lock.seed%1)+seconds*1000/mix(1700,600,lock.water);
  }
  if(lock.flow) lock.flow=lock.flow<.03 ? 0 : lock.flow*Math.exp(-seconds/.45);
  // Water holds a plastered fringe down only while the hair is wet.
  if(lock.plaster && !lock.wet) lock.plaster=lock.plaster<.03 || !motionAllowed ? 0 : lock.plaster*Math.exp(-seconds/.35);
  return Boolean(lock.water || lock.flow || (lock.plaster && !lock.wet));
}
function moveLock(lock,dt,change,time,motionAllowed){
  const wantUp=held(lock)&&lock.length>24?1:0;
  // Hair left down under a pinned section starts full width at the root (strands.mjs),
  // so its top edge reads as a neat line instead of a row of points.
  lock.under=pinned && !held(lock);
  const previous=lock.up??0;
  if(wantUp) lock.ponied=pinMode==='pony';
  const speed=(wantUp?.064:.049)*(1+lock.variation*.13+.12*lock.row);
  lock.up=!motionAllowed ? wantUp : clamp(previous+(wantUp?1:-1)*speed*dt,0,1);
  if(previous && !lock.up && motionAllowed){
    lock.swing=(lock.swing??0)+lock.variation*.07;
    lock.liftSpeed=2+1.5*lock.variation;
  }
  if(!lock.up) lock.ponied=false;
  const damp=lock.damp??lock.wet;
  // Water reaching this lock from the nozzle: it darkens once the water gets there.
  if(!(lock.soakAt>time && motionAllowed)) lock.damp=!motionAllowed || Math.abs(lock.wet-damp)<.015 ? lock.wet : mix(damp,lock.wet,1-.82**dt);
  const free=clamp((lock.length-25)/186,0,1);
  const weight=free*(1-.49*damp);
  let middle=lock.bend??0, vm=lock.bendV??0, tip=lock.swing??0, vt=lock.swingV??0;
  if(!motionAllowed || !weight || (!change && Math.abs(middle)+Math.abs(vm)+Math.abs(tip)+Math.abs(vt)<.003)){
    lock.bend=lock.bendV=lock.swing=lock.swingV=0;
  }else{
    const impulse=clamp(-change*Math.PI/180,-.72,.72)*weight;
    middle=clamp(middle+.31*impulse,-.37,.37);
    tip=clamp(tip+.64*impulse,-.82,.82);
    const steps=Math.ceil(dt/.66),step=dt/steps;
    const stiffness=(1.17-.46*free)*(1+.17*lock.variation+.065*lock.row);
    const drag=Math.pow(.79-.09*damp,step);
    for(let j=0;j<steps;j++){
      vm=(vm-.12*stiffness*middle*step)*drag;
      vt=(vt+.064*stiffness*(middle-tip)*step)*drag;
      middle+=vm*step;
      tip+=vt*step;
    }
    lock.bend=middle;lock.bendV=vm;lock.swing=tip;lock.swingV=vt;
  }
  lock.flutter=lock.air?Math.sin(time*.017+lock.seed)+.36*Math.sin(time*.029+lock.a):0;
  return lock.up!==wantUp || lock.damp!==lock.wet || lock.swing!==0 || lock.bend!==0;
}

function advanceMotion(time) {
  const dt=clamp((time-lastFrame)/16.67,.1,2);
  lastFrame=time;
  const response=1-.78**dt;
  const targets=facialTargets(time);
  // Only working on her hair holds off or interrupts a reach; turning the chair or
  // zooming to watch doesn't (player, 2026-12-21).
  const gesture=pauseGesture(time,pointer||pendingTouch);
  toolMoments(time);
  // Turning the chair counts as doing something, so nothing new starts then.
  const idling=idleLife(targets,time,Boolean(pointer||pendingTouch||gesture||contacts.size||visit.scripted||visit.touchTarget));
  const enjoying=enjoyTool(targets,time);
  if(gesture) touchExpression(targets,gesture);
  scriptedReaction(targets,time);
  steadyHead(targets);
  window.faceLab?.adjust(targets);
  const cameraGap=cameraElevation-tilt;
  if(cameraGap) {
    tilt+=reducedMotion.matches || Math.abs(cameraGap)<.06?cameraGap:cameraGap*(1-.87**dt);
  }
  let animating=tilt!==cameraElevation || Boolean(gesture) || Boolean(visit.scripted) || idling || enjoying;
  for(const key of Object.keys(face)) {
    const gap=targets[key]-face[key];
    const headAxis=key==='pitch'||key==='yaw'||key==='roll';
    const blend=headAxis?1-.88**dt:response;
    face[key]+=key==='blink'||Math.abs(gap)<.018||(headAxis&&reducedMotion.matches)?gap:gap*blend;
    animating ||= face[key]!==targets[key];
  }
  if(usesMayaModel()) maya.poseHead(face);
  const change=(angle-previousAngle+540)%360-180;
  previousAngle=angle;
  const motionAllowed=!reducedMotion.matches;
  if(motionAllowed) hairTurnSpeed=clamp(hairTurnSpeed-change*.43,-24,24);
  hairTurnSpeed=(hairTurnSpeed-hairTurn*.15*dt)*.73**dt;
  hairTurn=motionAllowed ? hairTurn+hairTurnSpeed*dt : 0;
  animating ||= Math.abs(hairTurn)+Math.abs(hairTurnSpeed)>.15;
  const blowing=motionAllowed && pointer && selected==='dry';
  // A swipe of the nozzle carries the hair while it lasts; holding still lets it go.
  if(pointer?.sweep) pointer.sweep=Math.abs(pointer.sweep)<.01 ? 0 : pointer.sweep*.9**dt;
  const airLocks=blowing ? new Set(spraySection(pointer.x,pointer.y,true)) : null;
  const gusting=blowing && usesMayaModel() ? blowsForward(pointer.x,pointer.y) : null;
  for(const lock of locks) {
    const airTarget=airLocks?.has(lock)?pointer.airDirection:0;
    const air=lock.air??0;
    lock.air=Math.abs(airTarget-air)<.04 ? airTarget : mix(air,airTarget,response);
    // The dryer's push forward lasts only while it blows: dry hair drifts back after.
    const gustTarget=gusting?.has(lock)?.85:0, gust=lock.gust??0;
    if(gust!==gustTarget) lock.gust=!motionAllowed || Math.abs(gustTarget-gust)<.02 ? gustTarget : mix(gust,gustTarget,1-(gustTarget>gust?.93:.96)**dt);
    animating ||= Boolean(lock.gust);
    const moving=moveLock(lock,dt,change,time,motionAllowed);
    const dripping=soakWater(lock,dt,motionAllowed);
    const pressed=sprayWeight(lock,dt,time,motionAllowed);
    animating ||= lock.air!==0 || moving || dripping || pressed;
    const gap=lock.target-lock.length;
    lock.length += Math.abs(gap)<.15 ? gap : gap*(1-.77**dt);
    for(const [displacement,velocity] of [['sway','swaySpeed'],['lift','liftSpeed']]) {
      let offset=lock[displacement] ?? 0;
      let speed=lock[velocity] ?? 0;
      if(!motionAllowed || Math.abs(offset)+Math.abs(speed)<.12) offset=speed=0;
      speed=(speed-offset*.14*dt)*(.79-lock.wet*.10)**dt;
      lock[displacement]=offset+speed*dt;
      lock[velocity]=speed;
      animating ||= offset!==0 || speed!==0;
    }
    animating ||= lock.length!==lock.target;
  }
  return animating || (motionAllowed && time-visit.blinkStart<220);
}
function draw(time) {
  syncToolAudio();
  const animating=advanceMotion(time);
  if(sceneryElevation!==tilt) {
    sceneryElevation=tilt;
    layoutRoom();
  }
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,width,height);
  ctx.translate(originX,originY);
  ctx.scale(scale,scale);
  const hairMoving=usesMayaModel() && maya.stepHair(locks,physicsRest,angle,time,hairPhysics && !reducedMotion.matches);
  const paths=locks.map(makePath);
  const using3d=usesMayaModel();
  if(maya) maya.visible=using3d;
  let falling=false;
  if(using3d) {
    falling=maya.draw({
      clippings,detachedTail,gesture:visit.reach,
      width,height,scale,originX,originY,ratio,angle,elevation:tilt,time,
      face,reducedMotion:reducedMotion.matches,locks,follicles,coatReach,ear:earsOnScalp[client.asset],paths:paths.map(path=>path.model),
      // The nozzle's spout (the stream starts 49 units above its contact point) and where
      // its water meets the hair.
      spray:pointer && selected==='wash' ? (({x,y})=>({x,y:y-49,hit:pointer.washHit??null}))(toolContact('wash',pointer)) : null,
    });
  }
  if(detachedTail?.done) detachedTail=null;
  paths.sort((a,b)=>a.depth-b.depth);
  const back=paths.filter(path=>path.depth<0);
  const front=paths.filter(path=>path.depth>=0);
  if(!using3d) {
    for(const path of back) drawLock(path);
    ctx.save();
    drawClient(time);
    ctx.restore();
    for(const lock of locks) drawRoots(lock);
    drawBuzz();
    for(const path of front) drawLock(path);
  }
  drawDrips(paths,time);
  lockPaths = accessiblePaths(paths).reverse();
  if(pointer && selected==='section'){
    ctx.lineWidth=1.5;
    ctx.strokeStyle='#f6fff9';
    ctx.beginPath();
    ctx.arc(pointer.x,pointer.y,13,0,2*Math.PI);
    ctx.stroke();
  }
  if(pointer && selected==='grow' && time>(pointer.nextGrowth??0)) {
    useTool(pointer.x,pointer.y);
    pointer.nextGrowth=time+180;
  }
  particles = particles.filter(p=>p.life>0);
  for(const p of particles) {
    ctx.globalAlpha = Math.min(1,p.life/10);
    ellipse(p.x,p.y,p.size,p.size*(p.aspect??.72),p.color,p.life*.13);
    ctx.globalAlpha = 1;
    p.x += p.dx;
    p.y += p.dy;
    p.dy += .13;
    p.life--;
  }
  drawHandTool(time);
  return falling || animating || hairMoving || particles.length>0 || Boolean(pointer && handTools.has(selected));
}
let framePending = false;
function schedule() {
  if(framePending) return;
  framePending = true;
  requestAnimationFrame(time=>{
    framePending = false;
    if(!width) return;
    if(draw(time)) schedule();
  });
}
function resize() {
  const bounds = canvas.getBoundingClientRect();
  width = bounds.width;
  height = bounds.height;
  ratio = Math.min(2,devicePixelRatio);
  canvas.width = Math.round(width*ratio);
  canvas.height = Math.round(height*ratio);
  baseScale=Math.min((height-115)/340,width/370,1.85);
  frameView();
  layoutRoom();
}
// The painted wall stands behind the client and the floor runs from its foot toward
// the viewer. The scene pivots about the client's head as the camera rises, so the wall
// slides up and away and the floor comes into view. At eye level the wall fills the
// stage as a flat picture would.
const room=document.querySelector('.salon-scene');
function layoutRoom() {
  if(!room || !width) return;
  const P=900, D=600, near=600, k=(P+D)/P;
  const ox=width/2, oy=height*.45;
  const wallW=width*k*2.2, wallH=height*1.1*k;
  const bottom=oy+(height*1.05-oy)*k;
  const [floor,wall]=room.children;
  Object.assign(wall.style,{width:wallW+'px',height:wallH+'px',
    transform:`translate3d(${ox-wallW/2}px,${bottom-wallH}px,${-D}px)`});
  const floorW=width*k*3;
  Object.assign(floor.style,{width:floorW+'px',height:D+near+'px',transformOrigin:'50% 0',
    transform:`translate3d(${ox-floorW/2}px,${bottom}px,${-D}px) rotateX(90deg)`});
  room.style.transformOrigin=`${ox}px ${oy}px 0`;
  room.style.transform=`rotateX(${-tilt}deg)`;
}
function distanceToSegment(x,y,a,b) {
  const dx=b.x-a.x, dy=b.y-a.y;
  const t=clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy || 1),0,1);
  return Math.hypot(x-a.x-t*dx,y-a.y-t*dy);
}
const insideScalp = (x,y) => (x/76)**2+((y+23)/skullHeight())**2<1;
function lengthAtCut(lock,progress,signedDistance,minimum) {
  let low=minimum, high=lock.target;
  const tipDistance=size=>signedDistance(makePath({...lock,length:size}).points.at(-1));
  const sign=Math.sign(tipDistance(low));
  if(sign===Math.sign(tipDistance(high))) return lock.length*progress;
  for(let step=0;step<10;step++) {
    const middle=(high+low)/2;
    if(Math.sign(tipDistance(middle))===sign) low=middle;
    else high=middle;
  }
  return (low+high)/2;
}
function clipSection(x,y) {
  const contacts=[];
  for(const path of lockPaths) {
    const {lock,points,depth}=path;
    if(lock.target<=clipLength) continue;
    if(path.tail){
      // A ponytail is cut where the clippers cross it, never closer than the band.
      for(const {progress} of bladeContacts(points,{x:x-15,y},{x:x+15,y})){
        const cutAt=lock.toTie+Math.max(8,(lock.length-lock.toTie)*progress);
        if(cutAt<lock.target-.55) contacts.push({path,distance:0,cutAt});
        break;
      }
      continue;
    }
    const root=scalpPoint(lock.a,lock.polar);
    const rootDistance=Math.hypot((root.x-x)/18,(root.y-y)/13);
    // A guard controls the cut only when its teeth reach the local scalp.
    if(root.z>=0 && rootDistance<=1) {
      contacts.push({path,distance:rootDistance,cutAt:clipLength});
      continue;
    }
    if(!lock.scissorGuide && lock.length<=24) continue;
    for(let i=1;i<points.length;i++) {
      const a=points[i-1],b=points[i];
      if((a.y-y)*(b.y-y)>0 || a.y===b.y) continue;
      const fraction=(y-a.y)/(b.y-a.y);
      const px=mix(a.x,b.x,fraction);
      const lateral=Math.abs(px-x);
      if(lateral>15 || ((depth<0 || mix(a.z,b.z,fraction)<0) && insideScalp(px,y))) continue;
      const progress=(i-1+fraction)/(points.length-1);
      const cutAt=lengthAtCut(lock,progress,point=>point.y-y,clipLength);
      if(cutAt<lock.target-.55) contacts.push({path,distance:lateral/15,cutAt});
      break;
    }
  }
  return contacts.sort((a,b)=>a.distance-b.distance);
}
function spraySection(x,y,includeDry=false,anyWash=false) {
  const matches=[];
  for(const {lock,points} of lockPaths) {
    if(lock.target<=8 || (selected==='wash' ? !anyWash && lock.wet : !includeDry && !lock.wet)) continue;
    if(points.some(point=>{
      if(point.z<0 && insideScalp(point.x,point.y)) return false;
      if(selected==='wash') {
        const height=point.y-y;
        return height>=-40 && height<=15 && Math.abs(point.x-x)<mix(7,22,(height+40)/55);
      }
      const along=(point.x-x)*pointer.airDirection;
      return along>=-44 && along<=21 && Math.abs(point.y-y+Math.max(0,-along)*.66)<mix(8,25,(along+44)/65);
    })) matches.push(lock);
  }
  return matches;
}
// Water from the nozzle runs over the whole head, the back included, not just the hair
// facing the player: every lock gets soaked, soonest near the stream. The hair under the
// stream streams with water and moves (physics). Rinsing dye stays with the stream.
function soakHead(x,y) {
  const under=spraySection(x,y,false,true);
  if(pointer) pointer.washHit=null;
  if(!under.length) return;
  const now=performance.now();
  for(const lock of locks) {
    if(!lock.wet) {
      saveStroke(false);
      const root=scalpPoint(lock.a,lock.polar);
      lock.wet=1;
      lock.soakAt=now+Math.hypot(root.x-x,root.y-y,root.z)*3.5;
    }
    lock.water=1;
    lock.flow=Math.max(lock.flow??0,.35);
  }
  for(const {lock,points} of lockPaths) {
    // Pinned hair gets wet but doesn't stream: it's held in place.
    if(!under.includes(lock) || held(lock)) continue;
    lock.flow=1;
    // Where the stream meets the lock: the first point below the nozzle, inside the stream.
    const i=points.findIndex(p=>p.y>y-8 && Math.abs(p.x-x)<14+.12*Math.max(0,p.y-y));
    if(i<0) continue;
    // The stream lands on the hair nearest the viewer, under the nozzle.
    const model=lockPaths.find(path=>path.lock===lock)?.model;
    if(pointer && model?.[i] && (!pointer.washHit || points[i].z>pointer.washHitDepth)) { pointer.washHit=model[i]; pointer.washHitDepth=points[i].z; }
    lock.sprayedAt=now;
    lock.dentAt=mix(lock.dentAt??i/(points.length-1),i/(points.length-1),.5);
    // Poured over the top of a front lock, water flattens it down over her forehead.
    // Only the fringe: the front rows at the hairline, right under the stream.
    const root=points[0];
    if(usesMayaModel() && i/(points.length-1)<.5 && frontLock(lock) && lock.row<=1 && Math.cos(lock.a)>.5 && Math.abs(root.x-x)<26 && (lock.plaster??0)<.75) {
      saveStroke(false);
      lock.plaster=Math.min(.75,(lock.plaster??0)+.05);
    }
  }
}
// A lock rooted above her ears on the front half: one that can come down over her face.
function frontLock(lock){
  return !held(lock) && lock.polar<=1.3 && lock.length>=30 && Math.cos(lock.a)>=-.35;
}
function* bladeContacts(points,start,end) {
  const dx=end.x-start.x,dy=end.y-start.y;
  const length=Math.hypot(dx,dy);
  const signedDistance=p=>((p.x-start.x)*dy-(p.y-start.y)*dx)/length;
  for(let i=1;i<points.length;i++) {
    const a=points[i-1],b=points[i];
    const before=signedDistance(a),after=signedDistance(b);
    if(before*after>0 || before===after) continue;
    const fraction=before/(before-after);
    const x=mix(a.x,b.x,fraction),y=mix(a.y,b.y,fraction);
    const distance=((x-start.x)*dx+(y-start.y)*dy)/length;
    if(distance < -3 || distance > length+3) continue;
    // At the silhouette the model is narrower than the scalp ellipsoid.
    // Allow a grazing cut on the near temple, while protecting the face.
    const depth=mix(a.z,b.z,fraction);
    if(insideScalp(x,y) && depth<0 && (depth< -13 || Math.abs(x)<69)) continue;
    yield {x,y,progress:(i-1+fraction)/(points.length-1)};
  }
}
function cutAlongStroke(start,end,protectFarSide=false) {
  for(const path of pointer.cutPaths) {
    const {lock,points}=path;
    if(path.tail){
      // Gathered lengths have a different coordinate system. The cut can
      // only shorten the free section, so it can never buzz the crown.
      for(const {x,y,progress} of bladeContacts(points.slice(7),start,end)){
        const endLength=lock.toTie+Math.max(8,(lock.length-lock.toTie)*progress);
        applyTool(x,y,0,0,lock,endLength);
        path.points=makePath(lock).points;
        break;
      }
      continue;
    }
    if(protectFarSide){
      const root=scalpPoint(lock.a,lock.polar);
      if(root.z< -13 || (root.z< -8 && Math.abs(root.x)<50)) continue;
    }
    for(const {x,y,progress} of bladeContacts(points,start,end)) {
      // Keep the original curve above the blade, with a little length where
      // the blades catch a strand close to its root.
      const cutAt=Math.max(scissorFloor(lock),lock.length*progress);
      if(progress<.02 || cutAt>=lock.length-.35) continue;
      applyTool(x,y,0,0,lock,cutAt);
      path.points=makePath(lock).points;
      break;
    }
  }
}
function trimSectionUnderlayers(start,end) {
  const width=end.x-start.x;
  if(Math.abs(width)<23 || Math.abs(end.y-start.y)>Math.min(14,Math.abs(width)*.23)) return;
  const guide=[];
  const left=Math.min(start.x,end.x),right=Math.max(start.x,end.x);
  for(const {originalPoints,tail} of pointer.cutPaths) {
    if(tail) continue;
    for(const {x,progress} of bladeContacts(originalPoints,start,end)) {
      if(progress>.05) guide.push(x);
    }
  }
  if(!guide.length) return;
  for(const path of pointer.cutPaths) {
    const {lock}=path;
    if(path.tail || lock.row<3 || lock.target<=scissorFloor(lock)+1) continue;
    const root=scalpPoint(lock.a,lock.polar);
    if(root.z<7 || root.x<left-5 || root.x>right+5) continue;
    if(!guide.some(x=>Math.abs(x-root.x)<17)) continue;
    const railY=mix(start.y,end.y,clamp((root.x-start.x)/width,0,1));
    const gap=root.y-railY;
    if(gap< -3 || gap>77) continue;
    // Lift the lower section to the guide and leave a short, visible nape.
    // A root physically below the cut line cannot terminate above its root.
    const cutAt=Math.max(scissorFloor(lock),Math.min(shortestScissorCut+clamp(gap*.12,0,8),lock.target-6));
    if(cutAt>=lock.target-.65) continue;
    applyTool(root.x,railY,0,0,lock,cutAt);
    path.points=makePath(lock).points;
  }
}
// The dye brush colors the strands on top where it touches: of all the strand segments
// within a few units of its tip, those nearest the viewer (highest z, within a small
// margin). hitLock alone takes the first lock close enough in a whole-lock depth order,
// so strands lying on top locally but sorted behind were out of reach however often she
// painted over them (dark streaks along the parting).
function dyeReach(x,y,reach=6,margin=2.5) {
  const insideHead=insideScalp(x,y), near=[];
  for(const path of lockPaths) {
    let best=-Infinity;
    for(let i=1;i<path.points.length;i++) {
      const a=path.points[i-1], b=path.points[i], z=(a.z+b.z)/2;
      if(insideHead && z<0) continue;
      if(distanceToSegment(x,y,a,b)<reach) best=Math.max(best,z);
    }
    if(best>-Infinity) near.push({lock:path.lock,z:best});
  }
  const top=Math.max(...near.map(n=>n.z));
  const reached=new Set(near.filter(n=>n.z>=top-margin).map(n=>n.lock));
  if(!reached.size) { const first=hitLock(x,y); if(first) reached.add(first); }
  return reached;
}
function hitLock(x,y,tool=selected) {
  if(tool==='clip') return clipSection(x,y)[0]?.path.lock;
  let best, nearest = 15;
  const insideHead=insideScalp(x,y);
  for(const path of lockPaths) {
    for(let i=1;i<path.points.length;i++) {
      const a=path.points[i-1], b=path.points[i];
      if(insideHead && (a.z+b.z)/2 < 0) continue;
      const distance = distanceToSegment(x,y,a,b);
      if(distance<nearest) {
        nearest=distance;
        best=path.lock;
      }
    }
    if(nearest<7) break;
  }
  return best;
}
function dropHair(path,removed,x,y){
  if(removed<1) return;
  // Find the old point touching the blade before the lock springs back.
  let best=Infinity,origin;
  for(let i=1;i<path.points.length;i++){
    const a=path.points[i-1],b=path.points[i];
    const dx=b.x-a.x,dy=b.y-a.y;
    const t=clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
    const distance=Math.hypot(x-a.x-dx*t,y-a.y-dy*t);
    if(distance>=best) continue;
    best=distance;
    const start=path.model[i-1],end=path.model[i];
    origin={x:mix(start.x,end.x,t),y:mix(start.y,end.y,t),z:mix(start.z,end.z,t)};
  }
  const clip=selected==='clip',count=clip?3:removed>28?3:2;
  const a=Math.atan2(origin.x,origin.z);
  for(let i=0;i<count;i++){
    const pony=path.lock.ponied && pinned && pinMode==='pony';
    const seed=Math.random(),spread=(Math.random()-.5)*(pony?156:78);
    const outward=clamp((85-Math.hypot(origin.x,origin.z))*2.6,0,190)+Math.random()*24*(1-.7*path.lock.wet);
    const long=!clip && i===0;
    if(pony && (i || (path.lock.seed%5!==0 && !pointer.firstClip))) continue;
    if(pony) pointer.firstClip=false;
    const size=clamp(removed*(.47+seed*.53),4,long?30+seed*25:clip?5+seed*10:10+seed*15);
    clippings.push({
      x:origin.x+Math.sin(a)*3,y:origin.y,z:origin.z+Math.cos(a)*3,
      vx:Math.sin(a)*outward+Math.cos(a)*spread,vz:Math.cos(a)*outward-Math.sin(a)*spread,
      vy:-25+Math.random()*65,age:0,seed,size,
      angle:(Math.random()-.5)*1.7,twist:(Math.random()-.5)*10,
      slant:(Math.random()-.5)*Math.PI,bend:(Math.random()-.5)*1.9,
      color:path.lock.color,shade:(.7+Math.random()*.65)*(1-path.lock.wet*.4),
      width:long ? .85+seed*.58 : .42+seed*.48,grip:2.4+Math.random()*4.5,
      ...(pony?{stroke:pointer.stroke,lock:path.lock}:{})
    });
  }
  if(clippings.length>maya.clippingLimit) clippings.splice(0,clippings.length-maya.clippingLimit);
}

function applyTool(x,y,dx,dy,lock=hitLock(x,y),cutAt) {
  if(!lock) return;
  const now = performance.now();
  const repeat = {cut:180,grow:80,brush:36}[selected] ?? Infinity;
  const last = pointer.hits.get(lock);
  if(cutAt===undefined && last!==undefined && now-last<repeat) return;
  const {target,color,wet,sweep,dyed} = lock;
  const before=(selected==='cut'||selected==='clip') && usesMayaModel()?makePath(lock):null;
  const neighbors=[];
  if(selected==='brush' && target>8) {
    const amount = Math.hypot(dx,dy);
    const directionX=amount>.1?dx/amount:Math.sign(x || 1)*.18;
    const directionY=amount>.1?dy/amount:1;
    for(const path of lockPaths) {
      const other=path.lock;
      // In 3D, judge by the strand's own points on the near side (filtered below), not its
      // root: in profile the front hair is rooted along the parting, right at the edge, and
      // half of it was skipped though it lies nearest the brush.
      if(other.target<=8 || (!usesMayaModel() && insideScalp(x,y) && scalpPoint(other.a,other.polar).z<0)) continue;
      const nearSide=point=>point.z>=0 || (!insideScalp(point.x,point.y) && !(usesMayaModel() && insideScalp(x,y)));
      const distance=Math.min(Infinity,...path.points.filter(nearSide).map(point=>Math.hypot(x-point.x,y-point.y)));
      if(other!==lock && distance>33) continue;
      neighbors.push(other);
      const weight=other===lock?.65:mix(.51,.22,clamp(distance/33,0,1));
      other.comb=mix(other.comb??0,.98,weight);
      const sideways=directionX*.88;
      other.sweep=mix(other.sweep,sideways*Math.cos(radians()),weight);
      other.sweepDepth=mix(other.sweepDepth??0,sideways*Math.sin(radians()),weight);
      if(directionY<-.3) other.liftSpeed = -5;
    }
  }
  switch(selected) {
    case 'cut': {
      const visible=Math.min(target,lock.length);
      const remaining=cutAt??Math.max(scissorFloor(lock),visible-19);
      if(remaining<scissorFloor(lock) || remaining>=visible-.35) return;
      if(held(lock) && pinMode==='pony') delete lock.scissorGuide;
      else lock.scissorGuide=Math.max(lock.scissorGuide??0,lock.length);
      lock.target=lock.length=remaining;
      break;
    }
    case 'clip': {
      const remaining=clamp(cutAt??clipLength,clipLength,target);
      if(remaining>=target) return;
      if(remaining===clipLength) delete lock.scissorGuide;
      lock.target=remaining;
      lock.length=Math.min(lock.length,remaining);
      break;
    }
    case 'dye': lock.color=dye; lock.dyed=dye!==lock.base || !!lock.roots; break; // dye in her own color still covers grown-out roots
    case 'grow':
      lock.target=Math.min(lock.max,Math.max(42,target+27));
      if(lock.roots) lock.rootLength+=lock.target-target; // new growth comes in natural
      break;
    case 'wash': lock.wet=1; break; // Washing wets the hair; the color stays (the player's call).
    case 'dry': lock.wet=0; lock.water=lock.flow=0; break;
  }
  if(target===lock.target && color===lock.color && wet===lock.wet && dyed===lock.dyed && sweep===lock.sweep && !neighbors.length) return;
  saveStroke(!!before);
  pointer.hits.set(lock,now);
  recordEdit(now,lock,target);
  const nudge={cut:[2,-3],clip:[1,-2],dye:[1,0],grow:[1,-5],wash:[.4,3],dry:[5,-9],brush:[4,-2]}[selected];
  lock.swaySpeed=clamp((lock.swaySpeed??0)+clamp(dx*.55,-8,8)+Math.sign(x)*nudge[0],-15,15);
  lock.liftSpeed=clamp((lock.liftSpeed??0)+nudge[1]+clamp(dy*.38,-4,4),-15,15);
  if(before) {
    dropHair(before,target-lock.target,x,y);
    chime(selected);
    schedule();
    return;
  }
  const effect = {cut:color,clip:color,dye:dye,grow:'#fff5ad',wash:'#dcf8ff',dry:'#fff9e8',brush:'#fff7e8'}[selected];
  const direction = selected==='grow'||selected==='dry' ? -3 : -1;
  const scissorCut=selected==='cut';
  // In the 3D scene the water splashes for real (maya's water).
  const splashes=selected==='wash' && usesMayaModel() ? 0 : scissorCut?2:5;
  for(let i=0;i<splashes;i++) {
    particles.push({
      x,y,dx:(Math.random()-.5)*(scissorCut?3.4:5),
      dy:scissorCut?.3+Math.random():direction-Math.random()*2,
      life:18+Math.random()*11,
      size:scissorCut?.6+Math.random()*.55:1.5+Math.random()*2,
      aspect:scissorCut?2.4:.72,color:effect,
    });
  }
  chime(selected);
  schedule();
}
function saveStroke(includeClippings){
  if(includeClippings && !pointer.snapshot.clippings) pointer.snapshot.clippings=clippings.map(b=>({...b}));
  if(pointer.changed) return;
  pointer.snapshot.emotion={
    mood:client.mood,neutral:visit.neutral,growing:visit.growing,checked:visit.checked
  };
  undoStack.push(pointer.snapshot);
  if(undoStack.length>35) pointer.displaced=undoStack.shift();
  $('undo').disabled=false;
  pointer.changed=true;
}
function clearCape(x,y){
  const dir=pointer.airDirection;
  for(const b of clippings){
    if(!b.landed) continue;
    const p=project(b.x,b.y,b.z),along=(p.x-x)*dir;
    if(p.z<0 || along< -44 || along>48 || Math.abs(p.y-y+Math.max(0,-along)*.66)>24) continue;
    saveStroke(true);
    b.landed=false;
    b.shed=true;
    b.angle=b.slant;
    b.age=0;
    const gust=dir*(125+155*b.seed);
    b.vx=Math.cos(radians())*gust+b.x*.65;
    b.vz=Math.sin(radians())*gust+b.z*.65;
    b.vy=-80-93*b.seed;
  }
}
// The wash's stream rinses clippings off the cape too: those under it (water runs down the
// cape) come loose and run
// down and off with the water, carried the way the nozzle sweeps.
function rinseCape(x,y){
  for(const b of clippings){
    if(!b.landed) continue;
    const p=project(b.x,b.y,b.z);
    if(p.z<0 || Math.abs(p.x-x)>22 || p.y<y-12) continue;
    saveStroke(true);
    b.landed=false;
    b.shed=true;
    b.angle=b.slant;
    b.age=0;
    const push=(pointer?.sweep??0)*90+(Math.random()-.5)*40;
    b.vx=Math.cos(radians())*push+b.x*.45;
    b.vz=Math.sin(radians())*push+b.z*.45;
    b.vy=25+40*b.seed;
  }
}
function useTool(x,y,dx=0,dy=0) {
  if(selected==='section') return pickSection(x,y);
  if(selected==='grow') {
    const roots=[];
    for(const lock of locks) {
      if(held(lock)) continue;
      const root=scalpPoint(lock.a,lock.polar);
      const distance=Math.hypot(x-root.x,y-root.y);
      if(root.z>=0 && distance<=34) roots.push({lock,distance});
    }
    roots.sort((a,b)=>a.distance-b.distance);
    if(roots.length) {
      // Keep the brush local even when the closest roots are fully grown.
      const radius=Math.max(23,roots[0].distance+4);
      for(const {lock,distance} of roots) {
        if(distance>radius) break;
        if(lock.target<lock.max) applyTool(x,y,dx,dy,lock);
      }
    } else applyTool(x,y,dx,dy);
  } else if(selected==='wash' || selected==='dry') {
    if(selected==='dry') clearCape(x,y);
    if(selected==='wash') rinseCape(x,y);
    for(const lock of spraySection(x,y)) applyTool(x,y,dx,dy,lock);
    // Blowing down over the fringe (or toward her face) dries it too, letting wet hair go.
    if(selected==='dry' && usesMayaModel()) for(const lock of blowsForward(x,y) ?? []) if(lock.wet) applyTool(x,y,dx,dy,lock);
    if(selected==='wash') {
      soakHead(x,y);
      if(pointer) pointer.sweep=clamp((pointer.sweep??0)+dx*.12,-1,1);
    }
  } else {
    const contact=toolContact(selected,{x,y});
    if(selected==='clip') {
      let nearest;
      for(const {path,cutAt} of clipSection(contact.x,contact.y)) {
        const previous=visit.touchTarget;
        applyTool(contact.x,contact.y,dx,dy,path.lock,cutAt);
        if(visit.touchTarget!==previous) nearest??=visit.touchTarget;
        path.points=makePath(path.lock).points;
      }
      if(nearest) visit.touchTarget=nearest;
    } else {
      const home=selected==='brush' && usesMayaModel() ? brushForward(contact.x,contact.y,dx,dy) : null;
      // Dye paints where the brush touches however the hair is held (a ponytail or bun
      // used to take it all at once from one touch, coloring her whole head).
      if(selected==='dye') {
        for(const lock of dyeReach(contact.x,contact.y)) applyTool(contact.x,contact.y,dx,dy,lock);
      } else applyTool(contact.x,contact.y,dx,dy);
      if(home) brushHome(home);
    }
  }
}
// Brushing the top section toward her face combs it forward, over her forehead and face:
// bangs to cut. That is a downward stroke when she faces you, a stroke toward her face in
// profile. Brushing the other way combs it back. (lock.forward, 0 to 1; shaped in
// physicsRest, so it needs hair physics.) The strands are found by their own points near
// the brush on the near side, like Codex's brush, so the top layer moves, not the one below.
function brushForward(x,y,dx,dy){
  const amount=Math.hypot(dx,dy), turn=radians();
  if(amount<.5 || !insideScalp(x,y)) return null;
  // Her face's direction on screen: toward the viewer's right as she turns to angle 90.
  const toward=(dx*Math.sin(turn)+dy*Math.max(0,Math.cos(turn)))/amount;
  if(Math.abs(toward)<.6) return null;
  const touched=[];
  for(const path of lockPaths) {
    const lock=path.lock;
    // Any lock rooted above her ears on the front half: the temple sections too, not just
    // the top rows.
    if(!frontLock(lock)) continue;
    const near=path.points.filter(p=>p.z>=0);
    if(!near.length || Math.min(...near.map(p=>Math.hypot(x-p.x,y-p.y)))>26) continue;
    touched.push(lock);
    const before=lock.forward??0, plaster=lock.plaster??0;
    // Brushing back undoes it quicker than combing forward builds it, wet or dry.
    const next=clamp(before+(toward>0?.2:-.35),0,1), dried=toward>0?plaster:Math.max(0,plaster-.35);
    if(next===before && dried===plaster) continue;
    saveStroke(false);
    lock.forward=next;
    lock.plaster=dried;
  }
  return toward<0 ? touched : null;
}
// Brushed back the way it was styled, hair returns toward its style: what the brush swept
// sideways eases back too (Codex's brush, applied just before, only swings it around).
function brushHome(locks){
  for(const lock of locks) {
    lock.sweep=(lock.sweep??0)*.55;
    lock.sweepDepth=(lock.sweepDepth??0)*.55;
    if(Math.abs(lock.sweep)<.03) lock.sweep=0;
    if(Math.abs(lock.sweepDepth)<.03) lock.sweepDepth=0;
  }
}
function position(event) {
  const rect=canvas.getBoundingClientRect();
  return {x:(event.clientX-rect.left-originX)/scale,y:(event.clientY-rect.top-originY)/scale};
}
function beginTool(event){
  lockPaths=accessiblePaths(locks.map(makePath)).sort((a,b)=>b.depth-a.depth);
  const point = position(event);
  visit.nextLook=0;
  pointer = {...point,id:event.pointerId,stroke:++strokes,hits:new Map(),snapshot:locks.map(lock=>({...lock,length:lock.target,sway:0,lift:0,swaySpeed:0,liftSpeed:0,air:0}))};
  pointer.priorVisit={...visit};
  pointer.airDirection=point.x>0?-1:1;
  if(selected==='cut') {
    pointer.cutPaths=lockPaths.map(path=>({...path,originalPoints:path.points}));
    if(pinned && pinMode==='pony' && usesMayaModel()){
      for(const l of locks){
        if(!held(l) || l.up<.94) continue;
        const path=makePath(l);
        pointer.cutPaths.push({...path,tail:true,originalPoints:path.points});
      }
    }
    pointer.cutStart=toolContact(selected,point);
    pointer.sectionSweep=Math.cos(radians())<.23;
  }
  else useTool(point.x,point.y);
  pointer.nextGrowth=performance.now()+180;
  schedule();
};
function moveTool(event){
  if(pointer?.id!==event.pointerId) return;
  if(selected==='cut') {
    const samples=event.getCoalescedEvents?.() ?? [];
    for(const sample of samples.length ? samples : [event]) {
      const next=position(sample);
      const dx=next.x-pointer.x, dy=next.y-pointer.y;
      if(Math.hypot(dx,dy)<1.4) continue;
      pointer.moved=true;
      pointer.heading=Math.atan2(dy,dx)+Math.PI;
      const contact=toolContact(selected,next);
      if(Math.abs(contact.y-pointer.cutStart.y)>14) pointer.sectionSweep=false;
      const sectionStroke=pointer.sectionSweep && Math.abs(dy)<=Math.abs(dx)*.4;
      cutAlongStroke(toolContact(selected,pointer),contact,sectionStroke);
      if(sectionStroke) trimSectionUnderlayers(pointer.cutStart,contact);
      pointer.x=next.x;
      pointer.y=next.y;
    }
    schedule();
    return;
  }
  const {x,y}=position(event);
  const dx=x-pointer.x, dy=y-pointer.y;
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/7));
  for(let i=1;i<=steps;i++) useTool(pointer.x+dx*i/steps,pointer.y+dy*i/steps,dx/steps,dy/steps);
  pointer.x=x;
  pointer.y=y;
  schedule();
};
function release(event) {
  if(pointer?.id!==event.pointerId) return;
  if(selected==='cut' && event.type==='pointerup' && !pointer.moved) {
    const contact=toolContact(selected,pointer);
    const tails=pointer.cutPaths.filter(p=>p.tail);
    if(tails.some(p=>p.points.slice(8).some((q,i)=>distanceToSegment(contact.x,contact.y,p.points[7+i],q)<11))){
      cutAlongStroke({x:contact.x-11,y:contact.y},{x:contact.x+11,y:contact.y});
    }else applyTool(contact.x,contact.y,0,0);
  }
  if((selected==='cut' || selected==='clip') && pointer.changed) afterCut(pointer,performance.now());
  pointer=undefined;
  if(pinned && pinMode==='pony')updateSection();
  schedule();
}
// The ponytail falls with its elastic (maya's detachedHair): a sample of the tail's locks
// as they were before the cut.
function dropTail(bundle){
  if(reducedMotion.matches || !bundle.length) return;
  const count=Math.min(bundle.length,32);
  // Preserve the actual dye pattern, wave and momentum up to the snip.
  const pieces=Array.from({length:count},(_,i)=>({
    ...bundle[Math.floor(i*bundle.length/count)],up:1,ponied:true
  }));
  detachedTail={pieces,age:0};
}
// After a scissor or clipper stroke (player, 2026-12-21). Cut down to the band, the
// ponytail drops with its elastic and the hair comes down, as with Snip tail. Most of
// the ponytail, or a lot of her hair gone in one scissor stroke, gets the chop reaction.
function afterCut(stroke,time){
  if(!usesMayaModel()) return;
  const pony=pinned && pinMode==='pony', tails=[];
  let before=0,removed=0,tail=0,tailRemoved=0;
  stroke.snapshot.forEach((old,i)=>{
    const lock=locks[i], lost=Math.max(0,old.target-lock.target);
    before+=old.target;
    removed+=lost;
    if(!pony || !held(old) || old.target<=old.toTie+9) return;
    tail+=old.target-old.toTie-8;
    tailRemoved+=lost;
    tails.push(i);
  });
  // A stroke across the band always misses a few strands of the tail: when it takes most
  // of it down to the band, the rest goes with it, as with Snip tail.
  // Cut a little lower, she keeps a short ponytail.
  const left=i=>locks[i].target-locks[i].toTie;
  const stubs=tails.map(left).sort((a,b)=>a-b), stub=stubs[stubs.length>>1];
  const tieOff=tailRemoved>0 && ((tailRemoved>=.7*tail && stub<=20) || stubs.at(-1)<=9);
  if(tieOff){
    for(const i of tails){
      if(left(i)<=stub) continue;
      const lock=locks[i];
      lock.target=lock.length=lock.toTie+stub;
      delete lock.scissorGuide;
    }
    const cut=new Set(tails.map(i=>locks[i]));
    if(!reducedMotion.matches) clippings=clippings.filter(c=>!(c.stroke===stroke.stroke && cut.has(c.lock)));
    dropTail(tails.map(i=>stroke.snapshot[i]));
    stroke.snapshot.wasPinned=true;
    stroke.snapshot.pinMode='pony';
    setPin(false);
  }
  // A clipper pass gets her hand-to-head reactions instead (touchExpression): one tap on
  // the crown of long hair takes a fifth of it. A scissor stroke across long hair at the
  // shoulders takes a fifth to a third.
  if((selected==='cut' && removed>=.2*before) || (tail && tailRemoved>=.6*tail)) chopReaction(time);
}
// One dramatic chop at the band. Save the whole ponytail as a single edit,
// including the pin style, so Undo can put the elastic back in place.
$('snipTail').onclick=()=>{
  if(!pinned || pinMode!=='pony' || !usesMayaModel())return;
  selectTool('cut');
  const snapshot=locks.map(l=>({...l}));
  snapshot.wasPinned=true;
  snapshot.pinMode='pony';
  pointer={hits:new Map(),snapshot,firstClip:true};
  detachedTail=null;
  dropTail(locks.filter(l=>held(l)&&l.length>l.toTie+10));
  for(const l of locks){
    if(!held(l)) continue;
    l.up=1;
    l.ponied=true;
    const p=makePath(l).points[7];
    applyTool(p.x,p.y,0,0,l,l.toTie+8);
  }
  pointer=undefined;
  setPin(false);
  chopReaction(performance.now());
  schedule();
};
function activateTouch(){
  const first=pendingTouch;
  cancelPending();
  if(first && contacts.size===1 && first.tool===selected && first.owner===client && !loadingModel)
    beginTool(first.event);
}
canvas.onpointerdown=event=>{
  if(loadingModel) return;
  // Right or middle mouse button drags the view, like moving two fingers in a pinch.
  if(event.pointerType==='mouse' && (event.button===1 || event.button===2) && !contacts.size){
    canvas.setPointerCapture(event.pointerId);
    pan={id:event.pointerId,x:event.clientX,y:event.clientY,panX,panY};
    event.preventDefault();
    return;
  }
  if(event.button!==0) return;
  fingerInput=event.pointerType==='touch';
  canvas.setPointerCapture(event.pointerId);
  contacts.set(event.pointerId,{x:event.clientX,y:event.clientY});
  if(contacts.size>=2){
    if(contacts.size===2) beginPinch();
    return;
  }
  const zone=edgeZone(event.clientX,event.clientY);
  if(zone==='left' || zone==='right'){
    rise={id:event.pointerId,y:event.clientY,elevation:cameraElevation,right:zone==='right'};
    showGauge(rise.right,60000);
    return;
  }
  if(zone==='spin'){
    spin={id:event.pointerId,x:event.clientX,angle};
    return;
  }
  if(event.pointerType==='touch'){
    pendingTouch={event,tool:selected,owner:client,timer:setTimeout(activateTouch,115)};
  } else beginTool(event);
};
canvas.onpointermove=event=>{
  if(event.pointerType!=='touch'){
    hoverPoint=spin||rise||pan||pinch||edgeZone(event.clientX,event.clientY)?null:position(event);
    schedule();
  }
  if(pan?.id===event.pointerId){
    frameView(zoom,pan.panX+event.clientX-pan.x,pan.panY+event.clientY-pan.y);
    return;
  }
  if(!contacts.has(event.pointerId)) {
    // Hovering: show which edge does what.
    if(event.pointerType!=='touch') {
      const zone=edgeZone(event.clientX,event.clientY);
      // The tool itself stands in for the cursor, except on the edges.
      canvas.style.cursor=zone==='spin'?'ew-resize':zone?'ns-resize':handTools.has(selected)?'none':'';
      if(zone==='left' || zone==='right') showGauge(zone==='right',500);
    }
    return;
  }
  contacts.set(event.pointerId,{x:event.clientX,y:event.clientY});
  if(pinch){
    if(contacts.size===2) updatePinch();
    return;
  }
  if(rise){
    // Dragging up raises the camera.
    aimCamera(rise.elevation+(rise.y-event.clientY)*.32);
    return;
  }
  if(spin){
    turn(spin.angle+(event.clientX-spin.x)*.94);
    schedule();
    return;
  }
  if(pendingTouch){
    const first=pendingTouch.event;
    if(Math.hypot(event.clientX-first.clientX,event.clientY-first.clientY)<4) return;
    activateTouch();
  }
  moveTool(event);
};
function endContact(event){
  if(pan?.id===event.pointerId){ pan=undefined; return; }
  if(!contacts.has(event.pointerId)) return;
  if(pinch){
    contacts.delete(event.pointerId);
    if(contacts.size===2) beginPinch();
    if(!contacts.size) pinch=undefined;
    return;
  }
  if(event.type==='pointerup') activateTouch();
  else cancelPending();
  contacts.delete(event.pointerId);
  spin=undefined;
  if(rise){ rise=undefined; showGauge(gauge.classList.contains('right')); }
  release(event);
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=endContact;
canvas.onpointerleave=()=>{ hoverPoint=null; schedule(); };

document.querySelector('main').addEventListener('click',schedule);
new ResizeObserver(resize).observe(canvas);
setInterval(schedule,110);
selectTool(selected);
selectColor(dye);
seatClient();
