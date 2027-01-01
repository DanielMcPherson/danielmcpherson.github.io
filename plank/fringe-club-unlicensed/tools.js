'use strict';

const handTools = new Set(['wash','dry','cut','clip','brush','dye','grow']);

// Painted tool art (generated with Codex, artwork/salon/). Each picture is drawn so that
// its working point (anchor, as a fraction of the picture) sits where the tool acts;
// height is in scene units. Until a picture loads, the old drawing stands in.
const toolArt = {
  clip:{file:'artwork/salon/clippers.png',height:52,anchor:[.477,.02]},
  dye:{file:'artwork/salon/dye.png',height:56,anchor:[.2,.09]},
  grow:{file:'artwork/salon/serum.png',height:50,anchor:[.03,.97]},
  wash:{file:'artwork/salon/wash.png',height:58,anchor:[.316,.97]},
  dry:{file:'artwork/salon/dryer.png',height:54,anchor:[.98,.2]},
  brush:{file:'artwork/salon/brush.png',height:56,anchor:[.42,.3]},
};
for(const art of Object.values(toolArt)) {
  art.image=new Image();
  art.image.src=art.file;
}
// Draw a tool's picture with its anchor at the origin. False if it hasn't loaded.
function drawArt(tool) {
  const art=toolArt[tool], image=art?.image;
  if(!image?.complete || !image.naturalWidth) return false;
  const h=art.height, w=h*image.naturalWidth/image.naturalHeight;
  ctx.shadowColor='#38284044';
  ctx.shadowBlur=6;
  ctx.shadowOffsetY=2;
  ctx.drawImage(image,-art.anchor[0]*w,-art.anchor[1]*h,w,h);
  ctx.shadowColor='transparent';
  ctx.shadowOffsetY=0;
  return true;
}

const toolOffsets = {cut:45,clip:46,brush:34};
// A fingertip hides the spot it touches, so on touch screens the tool works just
// above it. A mouse or pen cursor doesn't, so there the tool works right at the
// cursor. Set from each pointerdown in game.js; a touchscreen laptop gets both.
let fingerInput = false;
// Where a mouse or pen hovers over the stage, away from the edges (null otherwise). The
// selected tool is drawn there at rest, so it is always in view; set in game.js.
let hoverPoint = null;

function toolContact(tool,{x,y}) {
  return {x,y:y-(fingerInput ? toolOffsets[tool]??0 : 0)};
}

function toolBox(x,y,w,h,r,color,edge) {
  ctx.beginPath();
  ctx.roundRect(x,y,w,h,r);
  ctx.fillStyle=color;
  ctx.fill();
  if(edge) {
    ctx.lineWidth=1.6;
    ctx.strokeStyle=edge;
    ctx.stroke();
  }
}

function drawHandTool(time) {
  const held=pointer, at=held??hoverPoint;
  if(!at || !handTools.has(selected)) return;
  const {x,y}=held?toolContact(selected,held):at;
  ctx.save();
  ctx.lineCap='round';
  if(selected==='cut') {
    ctx.translate(x,y);
    ctx.rotate(at.heading??-.25);
    ctx.translate(17,0);
    const opening=held?.16+.12*Math.sin(time/42):.07;
    for(const angle of [opening,-opening]) {
      ctx.save();
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(10,0);
      ctx.quadraticCurveTo(-2,-5,-23,-3);
      ctx.lineTo(-32,1);
      ctx.lineTo(-1,3);
      ctx.closePath();
      ctx.fillStyle='#edeef6';
      ctx.fill();
      ctx.strokeStyle='#596076';
      ctx.lineWidth=1.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(17,0,9,5.7,0,0,Math.PI*2);
      ctx.lineWidth=3.8;
      ctx.strokeStyle='#aa3867';
      ctx.stroke();
      ctx.restore();
    }
    ellipse(0,0,2.8,2.8,'#798296');
  } else if(selected==='clip' && (ctx.translate(x,y),drawArt('clip'))) {
    // drawn
  } else if(selected==='clip') {
    ctx.translate(0,6.72);
    ctx.scale(.84,.84);
    toolBox(-14,3,28,46,9,'#43506b','#28324d');
    toolBox(-7,17,14,23,5,'#6e82a0');
    toolBox(-15,-6,30,15,3,'#dce3eb','#515d6e');
    for(let i=-11;i<=11;i+=4.4) toolBox(i,-10,2,10,.8,'#faf8f4');
    ellipse(0,33,2,2,'#aef3d5');
  } else if(selected==='brush' && (ctx.translate(x,y),drawArt('brush'))) {
    // drawn
  } else if(selected==='brush') {
    ctx.rotate(-.38);
    toolBox(-4,6,8,27,4,'#a84666','#77334a');
    toolBox(-14,-19,28,32,9,'#ce6684','#77334a');
    toolBox(-11,-16,22,25,7,'#703b56');
    for(let row=0;row<4;row++) {
      for(let col=0;col<4;col++) {
        ellipse(-7.5+col*5,-12.5+row*5.7,1.18,1.18,'#f1b0bc');
      }
    }
  } else if(selected==='dry') {
    drawDryer(x,y,held?held.airDirection:(x>0?-1:1),time,!held);
  } else if(selected==='dye' || selected==='grow') {
    ctx.translate(x,y);
    if(drawArt(selected) && selected==='dye') {
      // the chosen shade on the bristle tip
      ctx.globalAlpha=.9;
      ellipse(0,0,4.2,3,dye);
      ctx.globalAlpha=1;
    }
  } else {
    const streamLength=49;
    ctx.translate(x,y-streamLength);
    const phase=reducedMotion.matches?0:time;
    const water=ctx.createLinearGradient(0,0,0,streamLength);
    water.addColorStop(0,'#ecfcffdf');
    water.addColorStop(.55,'#8ed9f3bc');
    water.addColorStop(1,'#d5f6ff52');
    ctx.strokeStyle=water;
    ctx.lineWidth=1.65;
    // With the 3D models the scene draws the water itself (maya's water); only the nozzle here.
    const flat=held && !usesMayaModel();
    for(let jet=-3;jet<=3 && flat;jet++) {
      ctx.beginPath();
      ctx.moveTo(jet*2.2,0);
      ctx.quadraticCurveTo(jet*3.1,streamLength*.63,jet*4,streamLength);
      ctx.stroke();
    }
    for(let i=0;i<28 && flat;i++) {
      const t=(phase*.0031+i*.179)%1;
      const spread=Math.sin(i*7.81)*(4+9*t);
      ctx.globalAlpha=.87-.39*t;
      ellipse(spread,streamLength*t,1,1.75,'#ddf8ff');
    }
    ctx.globalAlpha=1;
    if(drawArt('wash')) { ctx.restore(); return; }
    ctx.shadowColor='#38284055';
    ctx.shadowBlur=5;
    ctx.beginPath();
    ctx.moveTo(-27,-22);
    ctx.quadraticCurveTo(-42,-17,-44,-6);
    ctx.lineWidth=4;
    ctx.strokeStyle='#537b88';
    ctx.stroke();
    toolBox(-29,-28,36,15,6,'#73b8c4','#31576a');
    toolBox(-12,-22,25,19,7,'#73b8c4','#31576a');
    toolBox(-13,-7,27,8,3,'#d7e6e8','#31576a');
    toolBox(-24,-25,15,2.5,1,'#a5e0e0');
    for(let slot=-8;slot<=8;slot+=4) toolBox(slot,-2,1.5,2,.5,'#749caa');
    ctx.shadowBlur=0;
  }
  ctx.restore();
}

function drawDryer(x,y,direction,time,idle=false) {
  ctx.translate(x-direction*44,y-31);
  ctx.scale(direction,1);
  const phase=reducedMotion.matches?0:time;
  ctx.strokeStyle='#fff1ca';
  ctx.lineWidth=1.65;
  for(let i=-2;i<=2 && !idle;i++) {
    const offset=3*Math.sin(phase/90+i*1.8);
    ctx.globalAlpha=.65;
    ctx.beginPath();
    ctx.moveTo(2,i*3);
    ctx.quadraticCurveTo(23,i*4+8+offset,59,24+i*7);
    ctx.stroke();
  }
  ctx.globalAlpha=1;
  if(drawArt('dry')) return;
  ctx.shadowColor='#38284055';
  ctx.shadowBlur=5;
  ctx.save();
  ctx.rotate(.2);
  toolBox(-28,4,12,27,5,'#a03561','#60314c');
  ctx.restore();
  toolBox(-43,-12,35,24,9,'#c75b84','#77314f');
  toolBox(-12,-8,13,16,3,'#543955','#392742');
  toolBox(-39,-8,6,15,3,'#81405f');
  toolBox(-29,-8,13,2.5,1.25,'#eb94aa');
  ctx.shadowBlur=0;
}
