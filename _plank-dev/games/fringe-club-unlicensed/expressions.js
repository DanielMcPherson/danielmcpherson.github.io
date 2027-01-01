// Facial poses are blended on the model. A reaction can change as the client
// takes in the result, e.g. a startled intake of breath followed by a grin.
// See ../REACTIONS.md for pose meanings, trigger tables and future ideas.
// Model keys double as default moods. The selector can override any model.
const personalities={
  hana:{watch:.62,favorite:'brush',rest:.13},
  sara:{watch:.78,favorite:'grow',rest:.08},
  jols:{watch:.42,favorite:'clip',rest:.22},
  sona:{watch:.52,favorite:'dye',rest:.17}
};
// Base facial blends. tilt shapes the brows and squint, roll leans the head.
// See headPose for motion and settledExpression for the calm interval.
const poses={
  calm:{},
  smile:{smile:.94,cheek:.55,open:.035},
  delight:{smile:1,cheek:.86,open:.20,raise:.53,wide:.15},
  gasp:{gasp:1,open:.51,pout:.34,wide:.78,raise:.9},
  curious:{tilt:.94,smile:.24,wide:.22,pout:.13},
  nervous:{nervous:.9,bite:.62,tilt:.34,wide:.36},
  doubt:{nervous:.32,tilt:1,tight:.77,drop:.45},
  unhappy:{frown:.92,nervous:.52,drop:.53,tight:.28},
  relaxed:{smile:.54,cheek:.61,close:.96},
  laugh:{smile:1,open:.32,cheek:1,close:.92},
  smirk:{smile:.45,tilt:.81,cheek:.35,smirk:.64}
};
// Each entry gives dialogue, first pose and settling pose. playEdit chooses
// the sequence. The regret and blush moods bypass these namesake presets.
const performances={
  warm:['Oh… I love it!', 'nervous','delight'],
  blush:['The clippers! Yes!', 'gasp','delight'],
  pleased:['I like that!', 'smile','smirk'],
  thrill:['Yes! Keep going!', 'gasp','delight'],
  giggle:['Oh, that tickles!', 'laugh','smile'],
  intrigued:['Ooh, let me see…','curious','smile'],
  unsure:['Going shorter?','nervous','doubt'],
  relieved:['Oh… actually, I like it!','nervous','smile'],
  regret:['Oh… my hair!','gasp','unhappy'],
  bliss:['Mmm, that feels good.','relaxed','smile'],
  playful:['That’s more like it!','smirk','delight']
};
function stylingReaction(style,tool,roll=Math.random()) {
  if(tool==='wash'||tool==='brush') return roll<.65?'bliss':'giggle';
  if(style.favorite===tool) return roll<.65?'thrill':'playful';
  if(tool==='dry') return roll<.6?'giggle':'intrigued';
  return roll<.38?'thrill':roll<.7?'intrigued':'pleased';
}
function freshFace(){
  return {pitch:0,yaw:0,roll:0,smile:0,gasp:0,nervous:0,look:0,up:0,open:0,raise:0,wide:0,tilt:0,
    cheek:0,pout:0,bite:0,tight:0,drop:0,frown:0,close:0,smirk:0,blink:0,blush:0};
}
function newVisit(now){
  return {nextBlink:now+1800+Math.random()*2100,watchUntil:0,nextLook:0,
    until:0,switchAt:0,nextReaction:0,pose:'calm',last:'',pending:null,reveal:null,scripted:null,shownLoss:0,idle:null,treat:null,nextIdle:0,quietSince:null,blade:null};
}
function react(line,pose,settle=pose,now=performance.now()){
  $('reaction').textContent=line;
  visit.flushAt=null;
  visit.pose=pose;
  visit.settle=settle;
  visit.switchAt=now+(pose==='gasp'?430:790);
  visit.until=now+(pose===settle?1400:2300);
}
function recordEdit(now,lock,oldLength){
  const amount=oldLength-lock.target;
  if(visit.scripted?.yields) visit.scripted=null; // the real thing takes over
  if(amount>0) visit.cutSide=Math.sin(lock.a)<0?-1:1;
  rememberBuzz(lock,amount,now);
  lock.fullLength=Math.max(lock.fullLength??oldLength,lock.target);
  if(amount!==0){
    const growing=amount<0;
    if(visit.lastChange==null || visit.growing!==growing || now-visit.lastChange>1800){
      visit.started=now;
      visit.reveal=null;
    }
    visit.neutral=false;
    visit.lastChange=now;
    visit.growing=growing;
    visit.approach=null;
    visit.contact=selected;
    if(!growing && selected==='clip') visit.clipped=true;
    if(!growing && selected==='cut') visit.snipped=true;
  }
  if(!visit.pending || visit.pending.tool!==selected) {
    visit.pending={tool:selected,at:now+115,amount:0,patchy:false};
  }
  const edit=visit.pending;
  edit.amount=Math.max(edit.amount,amount);
  // A new isolated buzzed patch among long neighbors may draw a double take.
  if(!pinned && amount>65 && lock.target<25 && lock.front>.35){
    edit.patchy ||= locks.filter(l=>l.row===lock.row && Math.cos(l.a-lock.a)>.82 && l.target>85).length>=2;
  }
}
function faceHidden(){ return Math.abs(angle)>115 || tilt>44; }
function currentStyle(){
  return personalities[client.mood] || personalities[client.asset] || personalities[client.personality];
}
function perform(key,time){
  react(...performances[key],time);
  if(key==='blush') visit.flushAt=time+230;
  if(key==='warm') visit.switchAt=time+1050;
  if(['warm','blush','regret'].includes(key)) visit.until=time+3100;
  // Replayed later only if her face was hidden (from behind or high above); a profile
  // or silhouette counts as seen (player, 2026-12-21).
  visit.reveal=faceHidden() ? {key,expires:time+30000} : null;
}
// Scissors and clippers share cut judgments. Use stylingReaction for other
// edits. The two extremes get their continuous response from storyFace.
function playEdit(edit,time){
  const style=currentStyle();
  const cutting=edit.tool==='cut'||edit.tool==='clip';
  let key;
  if(extremeMood()){
    // Keep visual reactions independent of the dialogue cooldown.
    if(cutting || edit.tool==='grow'){
      const growing=edit.tool==='grow';
      const happy=client.mood==='blush';
      $('reaction').textContent=growing?(happy?'A fresh start.':'What a relief!'):
        (happy?'A little more?':'Oh… my hair!');
      visit.reveal=faceHidden() ? {story:true,expires:time+30000} : null;
    }
    return;
  }
  if(cutting){
    const loss=haircutLoss();
    const bold=loss>.32 || edit.amount>90 && edit.tool==='clip' && loss>.15;
    switch(reactionMood()){
      case 'hana': key=bold?'giggle':'intrigued'; break;
      case 'sara': key=bold||edit.patchy?'unsure':'relieved'; break;
      case 'jols': key=bold?'thrill':'playful'; break;
      case 'sona': key=colorInterest()>.2?'playful':bold?'unsure':'intrigued'; break;
      case 'warm': key=confidence(loss)>.55?'thrill':'warm'; break;
    }
  } else {
    key=stylingReaction(style,edit.tool);
    if(key===visit.last) key=stylingReaction(style,edit.tool);
  }
  visit.last=key;
  visit.nextReaction=time+(['blush','warm','regret'].includes(key)?3250:2040);
  perform(key,time);
}
function facialTargets(time){
  if(visit.pending && time>=visit.pending.at){
    const edit=visit.pending;
    visit.pending=null;
    if(time>=visit.nextReaction || edit.tool!==visit.tool){
      playEdit(edit,time);
      visit.tool=edit.tool;
    }
  }
  if(Math.abs(angle)<48 && tilt<36 && visit.reveal){
    const reveal=visit.reveal;
    visit.reveal=null;
    if(time<reveal.expires){
      if(revealReaction(time)){
        if(!reveal.story) $('reaction').textContent=performances[reveal.key][0];
      } else if(reveal.story){
        visit.started=time;
        visit.lastChange=time;
      } else perform(reveal.key,time);
    }
  }
  const style=currentStyle();
  const pose=time>=visit.until?'calm':time>=visit.switchAt?visit.settle:visit.pose;
  const target={...freshFace(),smile:pose==='calm'?style.rest:0,...poses[pose]};
  if(visit.flushAt!=null){
    const t=time-visit.flushAt;
    target.blush=clamp(Math.min(t/560,(3300-t)/1200),0,1);
  }
  if(extremeMood()) Object.assign(target,freshFace(),storyFace(time));
  else if(pose==='calm') settledExpression(target,time);
  if(!reducedMotion.matches) headPose(target,pose,time);
  if(reducedMotion.matches){
    target.look=target.up=0;
    return target;
  }
  if(time>=visit.nextBlink){
    visit.blinkStart=time;
    visit.nextBlink=time+2450+Math.random()*3300;
  }
  const elapsed=time-visit.blinkStart;
  if(elapsed>=0 && elapsed<210) target.blink=elapsed<75?elapsed/75:Math.min(1,(210-elapsed)/115);
  const interest=toolInterest(), point=toolPoint();
  if(point && (pointer || interest) && !(extremeMood() && target.look) && Math.abs(angle)<68 && tilt<42){
    if(time>=visit.nextLook){
      // Keen interest means longer looks, coming back sooner.
      const watch=Math.max(pointer?style.watch:0,interest);
      visit.watchUntil=Math.random()<watch?time+540+Math.random()*740+1500*interest:0;
      visit.nextLook=Math.max(visit.watchUntil+250+Math.random()*700*(1-interest),
        time+(1550+Math.random()*1050)*(1-.5*interest));
    }
    if(time<visit.watchUntil){
      // The color lover perks up at the dye between her reactions.
      if(pose==='calm' && !extremeMood() && selected==='dye' && interest){
        target.smile=Math.max(target.smile,.55);
        target.cheek=Math.max(target.cheek??0,.35);
        target.raise=Math.max(target.raise??0,.4);
        target.wide=Math.max(target.wide??0,.18);
      }
      const center=project(0,-8,78);
      target.look=clamp((point.x-center.x)*.085,-7,7);
      target.up=clamp((point.y-center.y)*.052,-4.4,3.6);
    }
  } else if(pose==='unhappy'||pose==='doubt'){
    target.look=pose==='doubt'?3:-2;
    target.up=2;
  }
  return target;
}

function reactionMood(){
  return client.mood || client.asset;
}

// Count visible dyed hair, so washing out or cutting off color matters too.
function colorInterest(){
  let dyed=0;
  for(const lock of locks) if(lock.dyed) dyed+=clamp((lock.target-5)/35,0,1);
  return clamp(4*dyed/Math.max(1,locks.length),0,1);
}

function confidence(loss){
  return clamp(1.65*loss+(visit.checked ? .52 : 0)*clamp(loss*50,0,1),0,1);
}

// Return to the client's opinion of this cut between short tool reactions.
function settledExpression(face,time){
  const loss=haircutLoss(), amount=Math.sqrt(loss);
  const wait=selected==='clip' && visit.approach!=null
    ? clamp((visit.approach+1800-time)/950,0,1) : 0;
  const interest=Math.max(amount,wait*.45);
  switch(reactionMood()){
    case 'hana':
      face.tilt=.65*interest;
      face.raise=.45*interest;
      face.smirk=.6*amount;
      face.smile+=.5*loss;
      break;
    case 'sara':
      face.nervous=.7*interest;
      face.bite=.4*interest;
      face.frown=.44*loss;
      face.smile=.08+.4*amount*(1-loss);
      break;
    case 'jols':
      face.smile+=.74*interest;
      face.cheek=.8*amount;
      face.raise=.36*interest;
      face.open=.18*loss;
      break;
    case 'sona': {
      const color=colorInterest();
      face.smile+=.72*color;
      face.cheek=.72*color;
      face.tilt=.6*interest;
      face.nervous=.38*amount*(1-color);
      break;
    }
    case 'warm': {
      const joy=confidence(loss);
      face.nervous=(1-joy)*Math.max(wait,Math.min(1,amount*3))*.8;
      face.smile=.1+.83*joy;
      face.cheek=.8*joy;
      face.raise=.32*joy;
      break;
    }
  }
}

// How strongly the client keeps watching the selected tool, 0 to 1, even while it only
// hovers (mouse or pen). Most clients glance at a tool in use now and then (watch in
// personalities); the two extremes can't keep their eyes off the scissors and clippers,
// all the more once both have been used, and the color lover follows the dye.
function toolInterest(){
  if(extremeMood()){
    const both=visit.clipped && visit.snipped ? 1 : 0;
    if(selected==='clip') return visit.clipped ? .9+.1*both : .78;
    if(selected==='cut') return .5+.2*both;
    return 0;
  }
  return selected==='dye' && currentStyle()?.favorite==='dye' ? .88 : 0;
}
function toolPoint(){
  return pointer ? toolContact(selected,pointer) : hoverPoint;
}

function extremeMood(){
  return client.mood==='regret'||client.mood==='blush';
}

// Compare each lock with its own longest length in this style. Undo restores
// those lengths too. A pre-existing undercut doesn't count as a new shave.
function haircutLoss(){
  let removed=0, total=0, exposed=0;
  for(const lock of locks){
    const full=lock.fullLength??lock.target;
    total+=full;
    removed+=Math.max(0,full-lock.target);
    exposed+=clamp((Math.min(full,30)-lock.target)/25,0,1);
  }
  return clamp(.78*removed/Math.max(total,1)+.22*exposed/Math.max(locks.length,1),0,1);
}

// Reluctant carries worry into the pause and finds relief in regrowth.
// Secretly delighted anticipates the tool, flushes with loss and resets on growth.
function storyFace(time){
  const happy=client.mood==='blush';
  const loss=haircutLoss();
  const age=time-(visit.started??-Infinity);
  const pause=time-(visit.lastChange??-Infinity);
  const recent=clamp((2700-pause)/1800,0,1);
  const growing=visit.growing;
  const buzz=visit.contact==='clip';
  const onset=clamp((age-100)/720,0,1);
  const rush=growing?0:recent*onset*(buzz?1:.65);
  const intensity=visit.neutral ? 0 : Math.sqrt(loss);
  // A short expectant look at pickup, stronger as the tool nears the scalp.
  // The scissors draw a milder version of it, and once the clippers have been used, just
  // watching them come back stirs it: what are they going to do next?
  let wait=0;
  const blade=selected==='clip'?1:selected==='cut'?.55:0;
  if(blade && (visit.approach!=null || pause>350)){
    if(visit.approach!=null && selected==='clip') wait=.52*clamp((1900-time+visit.approach)/800,0,1);
    const point=toolPoint();
    if(point) wait=Math.max(wait,blade*clamp((200-Math.hypot(point.x,point.y+24))/95,0,1));
    if(time<visit.watchUntil) wait=Math.max(wait,blade*(visit.clipped?.6:.35));
  }
  if(growing && (happy || recent>0) && !wait){
    const relief=happy?0:recent;
    return {smile:happy?.12:.25+.68*relief,cheek:.65*relief,
      close:age<520?.8*relief:0,raise:.38*relief,
      frown:happy?0:intensity*(1-recent),blush:0};
  }
  const shock=!growing && age<(buzz?390:260) ? (buzz?1:.55) : 0;
  if(!happy){
    const worry=Math.max(intensity,wait*.75,rush*.55);
    return {smile:.31*Math.max(0,1-3*worry-4*shock),
      frown:Math.max(intensity,rush*.42)*(1-shock),drop:.38*intensity,
      nervous:worry,bite:.56*wait,tight:.21*worry,tilt:.14*worry,
      wide:.48*wait+.48*shock,raise:Math.max(.65*wait,.96*shock),
      gasp:shock,open:.53*shock,pout:.62*worry*(1-shock),up:2.6*intensity};
  }
  const joy=growing?0:Math.max(intensity,rush*.85);
  const shy=age<1450?rush:0;
  return {smile:clamp(.1+.88*joy+.28*wait-.26*shy,0,1)*(1-.85*shock),
    blush:growing?0:Math.max(.95*intensity,rush),cheek:.88*joy,
    bite:.5*wait+.42*shy,tilt:.46*wait+.32*shy,smirk:.42*shy,
    raise:Math.max(.6*wait,.87*shock),wide:.54*shock,
    gasp:shock,open:.42*shock+.16*joy,
    close:age>1450 && age<2050?.86*rush:0,
    look:reducedMotion.matches?0:-3*shy,up:reducedMotion.matches?0:2*shy};
}

// Remember a newly buzzed area, never a tool selection or an idle timeout alone.
const pauseBeforeReach=2000;
function rememberBuzz(lock,amount,now){
  if(amount<0){ visit.touchTarget=null; return; }
  if(selected!=='clip'||amount<20||lock.target>24) return;
  const a=Math.acos(Math.cos(lock.a));
  const crown=lock.polar<.67;
  if(!crown && (a<.86||a>2.05)) return;
  const side=Math.sin(lock.a)<0?-1:1;
  const region=crown?'crown':side<0?'left':'right';
  if(now<(visit.cooldowns?.[region]??0)) return;
  visit.touchTarget={side,region,crown,a:clamp(a,1.12,1.75),
    polar:clamp(lock.polar,.87,1.17),depth:clamp(75*Math.sin(lock.polar)*Math.cos(a),-22,28),
    due:now+pauseBeforeReach};
}

// One pending target, independent cooldowns for left, right and crown.
// Busy input postpones a pending reach or interrupts a moving hand.
function pauseGesture(time,busy){
  if(reducedMotion.matches){
    visit.touchTarget=visit.reach=null;
    return null;
  }
  if(visit.touchTarget && busy) visit.touchTarget.due=time+pauseBeforeReach;
  if(visit.touchTarget && !visit.reach && time>=visit.touchTarget.due && !busy){
    visit.reach={...visit.touchTarget,start:time};
    visit.cooldowns={...visit.cooldowns,[visit.reach.region]:time+11000};
    visit.touchTarget=null;
    visit.nextRub=time+12000;
  }
  const g=visit.reach;
  if(!g) return null;
  if(g.idle) return idleRub(g,time,busy);
  const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
  const mood=reactionMood(),happy=mood==='blush',t=time-g.start;
  // Continuous velocity and acceleration through the reluctant lift and
  // withdrawal. Let the fingertips rest from 1.8 to 2.95 seconds.
  const glide=x=>{x=clamp(x,0,1);return x*x*x*(10+x*(6*x-15))};
  const rise=.67*glide(t/1570)+.33*glide((t-490)/1310);
  const release=.22*glide((t-2950)/830)+.78*glide((t-3100)/1440);
  let lift=happy?ease(t/1080)*(1-ease((t-2790)/1080)):rise*(1-release);
  g.hesitation=happy?0:glide(t/1010)*(1-glide((t-880)/920));
  g.recoil=happy?0:glide((t-2950)/620)*(1-glide((t-3570)/970));
  let rub=happy?9*Math.sin(4*Math.PI*ease((t-1080)/1710)):0;
  g.t=t;
  if(!extremeMood()){
    // Freeze the gesture when it starts. Completing the first inspection
    // can change the next reach without changing this one's trajectory.
    g.confidence??=confidence(haircutLoss());
    const {riseMs,holdMs,fallMs,pause,stroke}=touchStyle(mood,g.confidence);
    const contact=glide((t-riseMs)/holdMs);
    const hover=glide(t/(riseMs*.62))*(1-glide((t-riseMs*.55)/(riseMs*.45)));
    g.hesitation=pause*hover;
    g.recoil=0;
    lift=(glide(t/riseMs)-.12*g.hesitation)*(1-glide((t-riseMs-holdMs)/fallMs));
    g.contact=contact;
    rub=stroke(contact);
    if(mood==='warm' && contact>.5 && g.cancel==null && !busy) visit.checked=true;
  }
  if(busy && g.cancel==null){g.cancel=time;g.height=g.lift??lift;}
  if(g.cancel!=null) lift=g.height*(1-ease((time-g.cancel)/360));
  if(lift<=0 && (t>2000||g.cancel!=null)){visit.reach=null;return null;}
  g.lift=lift;
  g.rub=rub;
  g.happy=happy;
  return g;
}


// Rubbing a shaved head while the player does nothing (player, 2026-12-23). Secretly
// delighted strokes it slowly, lost in the feeling, with the wash's blissful look;
// Adventurous scrubs at it, thrilled; Reluctant feels what is left and is miserable.
// Times are milliseconds; stroke is the travel of the hand, swing how long one takes.
const rubStyle={
  blush:{rise:1250,hold:5400,fall:1250,stroke:9,swing:2100},
  jols:{rise:700,hold:3700,fall:750,stroke:11,swing:680},
  regret:{rise:1900,hold:4600,fall:1700,stroke:3.5,swing:3000},
  // Color lover pats the hair she had dyed instead.
  sona:{rise:1150,hold:4300,fall:1100,stroke:3,swing:620},
};
// Other faces for the same rub, by mood ('' is idleRubFace's own). toward says whether her
// head's lean in the script goes to the hand's side (1) or away from it (-1).
const rubFaces={
  blush:[{id:''},{id:'buzzrub-blush-a',toward:-1},{id:'buzzrub-blush-b',toward:-1}],
  jols:[{id:''},{id:'shavedrub-jols-a',toward:1,sideOnly:true},{id:'shavedrub-jols-b',toward:-1}],
  sona:[{id:'dyepat-sona-a',toward:1},{id:'dyepat-sona-b',toward:1}],
};
// Where Color lover's dyed hair is thickest within reach.
function dyedSpot(){
  const count={'-1':0,1:0};
  for(const lock of locks){
    const a=Math.acos(Math.cos(lock.a));
    if(lock.dyed && lock.target>24 && lock.polar>=.67 && a>.86 && a<2.05) count[Math.sin(lock.a)<0?-1:1]++;
  }
  if(Math.max(count[-1],count[1])<4) return null;
  const side=count[1]===count[-1]?(visit.lastRub==='left'?1:-1):count[1]>count[-1]?1:-1;
  return {side,region:side<0?'left':'right',crown:false,a:1.35,polar:1,depth:0};
}
const rubSpot=()=>reactionMood()==='sona'?dyedSpot():shavedSpot();
// The shaved parts within reach: the crown and either side, each when most of its hair is
// buzzed or bald. Reluctant only minds what the player shaved, not a cut she came with.
function shavedSpot(){
  const regions={crown:[0,0],left:[0,0],right:[0,0]};
  for(const lock of locks){
    const a=Math.acos(Math.cos(lock.a));
    const name=lock.polar<.67?'crown':a<.86||a>2.05?null:Math.sin(lock.a)<0?'left':'right';
    if(!name) continue;
    regions[name][1]++;
    const lost=(lock.fullLength??lock.target)-lock.target;
    if(lock.target<=24 && (lost>=20 || reactionMood()!=='regret')) regions[name][0]++;
  }
  const spots=Object.keys(regions).filter(k=>regions[k][1] && regions[k][0]>=.75*regions[k][1]);
  if(!spots.length) return null;
  const others=spots.filter(k=>k!==visit.lastRub), from=others.length?others:spots;
  const region=from[Math.floor(Math.random()*from.length)], crown=region==='crown';
  const side=region==='left'?-1:region==='right'?1:Math.random()<.5?-1:1;
  return {side,region,crown,a:1.35,polar:1,depth:0};
}
function startRub(time){
  const mood=reactionMood(), style=rubStyle[mood], spot=style && rubSpot();
  if(!spot) return false;
  const faces=(rubFaces[mood]??[]).filter(f=>f.id!==visit.lastRubFace && !(f.sideOnly && spot.crown) && (playMoments || !f.id));
  const look=faces[Math.floor(Math.random()*faces.length)];
  visit.lastRubFace=look?.id;
  visit.lastRub=spot.region;
  visit.reach={...spot,idle:true,mood,start:time,look:look?.id?look:null};
  visit.nextRub=time+style.rise+style.hold+style.fall+6000;
  return true;
}
// The hand's part: up, back and forth, and down. The player starting work, or a startle,
// sends it back down.
function idleRub(g,time,busy){
  const {rise,hold,fall,stroke,swing}=rubStyle[g.mood], t=time-g.start;
  const ease=x=>{x=clamp(x,0,1);return x*x*x*(10+x*(6*x-15))};
  let lift=ease(t/rise)*(1-ease((t-rise-hold)/fall));
  if((busy || visit.scripted) && g.cancel==null){g.cancel=time;g.height=g.lift??lift;}
  if(g.cancel!=null) lift=g.height*(1-ease((time-g.cancel)/360));
  if(lift<=0 && (t>rise || g.cancel!=null)){visit.reach=null;return null;}
  const touching=clamp((t-rise*.9)/350,0,1)*clamp((rise+hold-t)/350,0,1);
  g.t=t;
  g.lift=lift;
  g.sway=touching*Math.sin(2*Math.PI*(t-rise*.9)/swing);
  g.rub=stroke*g.sway;
  g.hesitation=g.mood==='regret'?.5*ease(t/1000)*(1-ease((t-900)/900)):0;
  g.recoil=0;
  return g;
}
// Her face and head while she rubs. s counts from the fingers' touch.
function idleRubFace(g){
  const {rise,hold}=rubStyle[g.mood], s=(g.t-rise)/1000, side=g.side, sway=g.sway;
  if(g.look) return mirrored(scriptFace(momentScripts[g.look.id],(g.t-.35*rise)/1000),side*g.look.toward);
  const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
  // Leans into the hand: toward it for a side, and down to meet it at the crown.
  const lean=g.crown?.5:1;
  switch(g.mood){
    case 'blush': {
      const melt=ease((s+.35)/.9);
      return {...bliss(melt),blush:.45+.45*melt,smirk:0,
        roll:-side*(9+2.2*sway)*lean*(.4+.6*melt),yaw:side*(2+1.5*sway),pitch:g.crown?3+1.3*sway:-2.5+.8*sway};
    }
    case 'jols': {
      const joy=ease((s+.6)/.6);
      return {smile:.6+.4*joy,cheek:.8*joy,open:joy*(.55+.1*sway),raise:.55+.35*joy,wide:.45*joy,close:0,
        blush:0,smirk:0,tilt:0,frown:0,roll:-side*(6+1.6*sway)*lean,yaw:side*2.5*Math.sin(2*Math.PI*s/2.4),
        pitch:(g.crown?2:-2.5)+.9*sway,look:side*3,up:-1.5};
    }
    // Hopes it isn't so as the hand goes up; feels it; closes her eyes on it, lip quivering.
    default: {
      const grief=ease((s+.2)/.8), shut=ease((s-1.5)/.5)*(1-ease((s-3)/.6));
      return {frown:1,nervous:.7+.3*grief,smile:0,cheek:0,bite:-.65*grief,drop:.3*grief,
        pout:grief*(.55+.09*Math.sin(2*Math.PI*s*3)),open:.12*(1-grief),wide:.35*(1-grief),
        raise:.3*(1-grief),close:.15*grief+.75*shut,tight:.5*ease((s-hold/1000+.6)/.6),blush:.25*grief,
        roll:side*2*grief,yaw:-side*3*grief,pitch:-1.5+6.5*grief,look:-side*2.5,up:3*grief};
    }
  }
}

// Degrees around the neck. Keep cutting steady, then let the client
// take in the result as the tool leaves the hair.
function headPose(target,pose,time){
  if(pointer) return;
  if(extremeMood()){
    const elapsed=time-(visit.lastChange??-Infinity);
    const beat=clamp(1-elapsed/1700,0,1);
    if(visit.growing){
      if(client.mood==='regret') target.pitch=-3*beat;
    } else if(client.mood==='regret'){
      target.pitch=4.2*target.frown-3*target.gasp;
      target.yaw=-2.3*target.frown;
      target.roll=1.5*target.frown;
    } else {
      target.pitch=-2.8*target.gasp+beat*2.5*target.cheek;
      target.roll=-2.2*target.blush;
      target.yaw=2*target.blush;
    }
    return;
  }
  // The other clients follow the two stages of the existing reaction.
  switch(pose){
    case 'calm':
      target.pitch=3.8*target.nervous-2.5*target.cheek;
      target.roll=3.5*target.tilt-1.8*target.cheek;
      target.yaw=2*target.smirk;
      break;
    case 'gasp': target.pitch=-3.8; break;
    case 'curious': target.roll=3.6; target.yaw=2; break;
    case 'nervous': case 'doubt': target.roll=-2; target.pitch=2; break;
    case 'unhappy': target.pitch=4.5; break;
    case 'laugh': case 'relaxed': target.pitch=-3; break;
    case 'delight': target.roll=-2.8; target.pitch=-1.6; break;
    case 'smirk': target.yaw=3; break;
  }
}

// All strokes start and end at the scalp target. The rig applies the
// displacement along the surface on either side and across the crown.
// Curious explores back and forth, Cautious barely moves after hesitating,
// Adventurous sweeps broadly, Color lover strokes the other way to inspect.
// Nervous, then happy trades hesitation for rubbing as confidence grows.
// Times are milliseconds. pause scales hesitation, stroke returns displacement.
function touchStyle(mood,joy){
  const arc=t=>Math.sin(Math.PI*t);
  switch(mood){
    case 'hana': return {riseMs:1120,holdMs:1350,fallMs:990,pause:.16,
      stroke:t=>6*Math.sin(2*Math.PI*t)};
    case 'sara': return {riseMs:1710,holdMs:1160,fallMs:1320,pause:.9,
      stroke:t=>2*arc(t)};
    case 'jols': return {riseMs:900,holdMs:1420,fallMs:920,pause:0,
      stroke:t=>10*arc(t)};
    case 'sona': return {riseMs:1320,holdMs:1350,fallMs:1100,pause:.24,
      stroke:t=>-7*arc(t)};
    case 'warm': return {riseMs:1740-640*joy,holdMs:1480,fallMs:1270-230*joy,pause:1-joy,
      stroke:t=>joy*8*Math.sin(2*Math.PI*t)};
  }
}

// Pair the five touchStyle strokes with their expressions. contact is the
// eased fraction of the hold, so worry can soften while the fingers rest.
function inspectionFace(g){
  const side=g.side, settle=g.contact;
  switch(reactionMood()){
    case 'hana': return {tilt:.9,raise:.7,wide:.28,smirk:.7,smile:.35+.6*settle,
      roll:-5*side,yaw:3*side,pitch:1.5-settle*4};
    case 'sara': return {nervous:.84*(1-settle),bite:.42*(1-settle),frown:0,
      smile:.06+.62*settle,cheek:.4*settle,pitch:4-6*settle,roll:side*2};
    case 'jols': return {smile:1,cheek:.93,open:.32,raise:.56,
      pitch:-3-g.rub*.16,roll:-7*side,yaw:side*4};
    case 'sona': {
      const color=colorInterest();
      return {tilt:.72,raise:.52,smile:.32+.65*color,cheek:.67*color,
        roll:3*side,yaw:-side*(3+3*settle),pitch:-1.5};
    }
    case 'warm': {
      const joy=g.confidence+(1-g.confidence)*settle*.68;
      return {nervous:.95*(1-joy),bite:.5*(1-joy),smile:.04+.94*joy,
        cheek:.85*joy,close:.46*joy,pitch:4-7*joy,roll:side*(2-6*joy)};
    }
  }
}

// The delighted side rub, from the player's Face lab script (2026-12-20), in seconds
// from the start of the reach: a hopeful look as the hand rises, a gasp as it nears the
// buzzed patch, held as the fingers land (1.08 s), then she melts into a big smile.
const delightedRub=[
  {t:0,  state:{smile:.2,raise:.3}},
  {t:.6, state:{smile:.2,raise:.9,open:.5,wide:.8}},     // gasp
  {t:1.2,state:{smile:.2,raise:.9,open:.5,wide:.8}},     // hold
  {t:1.8,state:{smile:.9,cheek:.6}},                      // reset to the smile
];
// The reluctant rub (player's Face lab scripts, 2026-12-21). Her head holds still; only
// her face reacts. A buzzed side: the frown comes as the hand rises, she bites her lip
// and pouts as the fingers rest, blinks, then presses her lips together.
const reluctantSide=[
  {t:0,   state:{frown:0}},
  {t:.8,  state:{frown:1}},
  {t:1.2, state:{frown:1}},
  {t:2,   state:{frown:1,bite:-.65,pout:.5,blush:.4}},
  {t:3,   state:{frown:1,bite:-.65,pout:.7,blush:.5,blink:0}},
  {t:3.05,state:{frown:1,bite:-.65,pout:.7,blush:.5,blink:1}},
  {t:3.25,state:{frown:1,bite:-.65,pout:.7,blush:.5,blink:0}},
  {t:3.8, state:{frown:1,bite:-.65,pout:0,blush:.5}},
  {t:4.5, state:{frown:1,bite:-.65,pout:0,blush:.5,tight:.6}},
];
// The crown, sadder: inner brows up with the frown, eyes down and away, a slow heavy
// blink and a lip quiver before she presses her lips together.
const reluctantCrown=[
  {t:0,   state:{frown:0}},
  {t:.8,  state:{frown:1,nervous:.7}},
  {t:1.2, state:{frown:1,nervous:.7}},
  {t:2,   state:{frown:1,nervous:.7,bite:-.65,pout:.5,blush:.25,up:2.5,look:-3}},
  {t:3,   state:{frown:1,nervous:.7,bite:-.65,pout:.65,blush:.25,up:2.5,look:-3}},
  {t:3.15,state:{frown:1,nervous:.7,bite:-.65,pout:.65,blush:.25,up:2.5,look:-3,blink:1}},
  {t:3.35,state:{frown:1,nervous:.7,bite:-.65,pout:.65,blush:.25,up:2.5,look:-3,blink:1}},
  {t:3.5, state:{frown:1,nervous:.7,bite:-.65,pout:.5,blush:.25,up:2.5,look:-3}},
  {t:3.65,state:{frown:1,nervous:.7,bite:-.65,pout:.62,blush:.25,up:2.5,look:-3}},
  {t:3.8, state:{frown:1,nervous:.7,bite:-.65,pout:.5,blush:.25,up:2.5,look:-3}},
  {t:3.95,state:{frown:1,nervous:.7,bite:-.65,pout:.6,blush:.25,up:2.5,look:-3}},
  {t:4.5, state:{frown:1,nervous:.7,bite:-.65,pout:0,blush:.25,up:2.5,look:-1,tight:.6}},
];
// The ponytail chop (player's Face lab script, 2026-12-21): a quick gasp with her head
// pulling back, a blink, then a big grin as the surprise turns to delight, settling
// into a smirk. Secretly delighted blushes and ends sly; Adventurous is openly thrilled.
function chopScript(blush,smirk){
  return [
    {t:0,   state:{smile:0,smirk:0,open:0}},
    {t:.3,  state:{open:1,smile:.5,wide:1,raise:1,nervous:1,blush}},
    {t:.45, state:{open:1,smile:.5,wide:1,raise:1,nervous:.5,blush,pitch:-3.2}},
    {t:.8,  state:{open:1,smile:.5,wide:1,raise:1,nervous:.5,blush,pitch:-3.2}},
    {t:1,   state:{open:1,smile:.5,wide:1,raise:1,nervous:.5,blush,pitch:-3.2,blink:1}},
    {t:1.1, state:{open:1,smile:.5,wide:1,raise:1,nervous:.5,blush,pitch:-3.2,blink:0}},
    {t:1.2, state:{open:1,smile:1,cheek:.7,wide:.3,raise:.4,nervous:.5,blush,pitch:-3.2}},
    {t:2,   state:{open:1,smile:1,cheek:.7,wide:.3,raise:.4,nervous:.5,blush,pitch:0}},
    {t:2.4, state:{open:.5,smile:1,cheek:.7,wide:.3,raise:.4,nervous:0,blush,pitch:0}},
    {t:2.8, state:{open:.16,smile:1,cheek:.7,wide:.3,raise:.4,blush,pitch:0,smirk}},
    {t:4,   state:{open:.16,smile:1,cheek:.7,wide:.3,raise:.4,blush,pitch:0,smirk}},
  ];
}
// Cautious and Reluctant (player's script, 2026-12-21): the same gasp but with a frown,
// a blink, then she turns her head toward the player, eyes down and away, flushed:
// "What did you do?" Written for her facing left; mirrored when she faces right.
const unhappyChop=[
  {t:0,  state:{smile:0,smirk:0,open:0}},
  {t:.5, state:{open:.711,frown:1,wide:1,raise:1,nervous:1,blush:.55,pitch:-3.2}},
  {t:1,  state:{open:.711,frown:1,wide:1,raise:1,nervous:1,blush:.55,pitch:-3.2,blink:1}},
  {t:1.1,state:{open:.711,frown:1,wide:1,raise:1,nervous:1,blush:.55,pitch:-3.2,blink:0}},
  {t:2,  state:{open:.711,frown:1,wide:1,raise:.21,nervous:1,blush:.55,pitch:0}},
  {t:2.4,state:{open:.21,frown:1,wide:1,raise:.21,nervous:.56,blush:1,pitch:0,yaw:8,roll:-4,look:7,up:3.6}},
  {t:4,  state:{open:.21,frown:1,wide:1,raise:.21,nervous:.56,blush:1,pitch:0,yaw:8,roll:-4,look:7,up:3.6}},
];
const chopReactions={blush:chopScript(.55,.77),jols:chopScript(0,.3),sara:unhappyChop,regret:unhappyChop};
// Play the chop reaction for her mood, if she has one, right away: it is written to read
// in silhouette too, and makes no sense as a delayed reaction (player, 2026-12-21).
// With her face hidden from the player, the happy moods save it for the reveal, which
// tells the same story once she is turned around (player, 2026-12-22).
function chopReaction(time){
  if(faceHidden() && ['blush','jols'].includes(reactionMood())) return;
  const keys=chopReactions[reactionMood()];
  visit.scripted=keys?{keys,start:time,mirror:angle>3?-1:1}:null;
}
// Turned back to face the player after a real change made behind her (player's script,
// 2026-12-22): shock, a blink, then a flustered laugh that settles into a smile. The
// first line also clears the mood's own gasp, lip bite and frown. The smile is held .7 s
// past the player's last line before easing back to her mood.
const revealShock={open:.711,wide:1,raise:1,nervous:.2,blush:.35,pitch:-3.2};
const happyReveal=[
  {t:0,   state:{smile:0,smirk:0,open:0,gasp:0,bite:0,frown:0,tight:0,pout:0,drop:0}},
  {t:.5,  state:revealShock},
  {t:1,   state:revealShock},
  {t:1,   state:{...revealShock,blink:1}},
  {t:1.1, state:{...revealShock,blink:0}},
  {t:2,   state:{...revealShock,pitch:0,raise:.21}},
  {t:2.5, state:{open:.62,wide:1,raise:.21,blush:.35,smile:1,nervous:.45}},
  {t:3,   state:{open:.62,wide:1,raise:.21,blush:.49,smile:1,pitch:2.47,yaw:-1.73,roll:1.99}},
  {t:3.5, state:{open:.21,wide:.52,raise:.01,blush:.65,smile:1,pitch:3.58,yaw:-.73,roll:-3.87,look:-1.04,up:-.62,tilt:.43}},
  {t:4,   state:{raise:.2,blush:.65,smile:1,pitch:-.59,yaw:-4.16,tilt:.49,look:-3.25,up:-.41,smirk:.84,open:.37,close:.13,roll:-.11}},
  {t:4.5, state:{open:.04,smile:.94,cheek:.55}},
  {t:5.2, state:{open:.04,smile:.94,cheek:.55}},
];
// Only for the moods that enjoy a cut, and only when she has lost clearly more hair than
// the last time she saw it. A chop reaction still playing is left to finish. Returns
// whether a script has the face, so the short stock reaction is skipped.
function revealReaction(time){
  if(visit.scripted && !visit.scripted.yields && !visit.scripted.idle) return true;
  if(reducedMotion.matches) return false;
  const mood=reactionMood(), loss=haircutLoss(), color=colorInterest(), change=loss-(visit.shownLoss??0);
  if(change<.08 && !(mood==='sona' && color-(visit.shownColor??0)>=.15)) return false;
  // The haircut judge's opinion (score.js); without it, only the moods that enjoy a cut react.
  const opinion=playMoments ? globalThis.haircutOpinion?.() : null;
  const keys=opinion ? revealFor(mood,opinion,change) : ['sara','regret'].includes(mood) || change<.08 ? null : happyReveal;
  if(!keys) return false;
  visit.shownLoss=loss;
  visit.shownColor=color;
  visit.scripted={keys,start:time,mirror:angle>3?-1:1};
  return true;
}
// Which reveal suits what she thinks of the cut: botched, not her taste, or liked, where a
// big change gets the big reaction and a smaller one a quiet, pleased look. In between she
// keeps the short stock reaction.
const botchedReveal={hana:'botched-hana-a',sara:'botched-sara-a',jols:'botched-jols-a',sona:'botched-jols-a',
  warm:'unhappy-reveal-sara-a',regret:'botched-regret-a',blush:'botched-blush-a'};
const dislikedReveal={jols:'botched-jols-a',regret:'unhappy-reveal-regret-a'};
function revealFor(mood,opinion,change){
  if(opinion.verdict==='botched') return momentScripts[botchedReveal[mood]];
  if(opinion.happiness<.35) return momentScripts[dislikedReveal[mood]??'unhappy-reveal-sara-a'];
  if(opinion.happiness<.6) return null;
  if(change>=.2 && mood!=='sara' && mood!=='regret') return happyReveal;
  return momentScripts[Math.random()<.5?'calm-love-sona-a':'calm-love-sona-b'];
}

// Reactions the player kept in the Reaction review (2026-12-26). Their scripts are in
// moments.js, made from tasks/animations/drafts.
// The review turns this off, so that only the reaction being looked at plays.
let playMoments=true;
const headKeys=['pitch','yaw','roll'];
// The same script without head movement, for while the player is working on her hair.
const stillScripts=new Map();
function stillScript(id){
  if(!stillScripts.has(id)) stillScripts.set(id,momentScripts[id].map(({t,state})=>
    ({t,state:Object.fromEntries(Object.entries(state).filter(([key])=>!headKeys.includes(key)))})));
  return stillScripts.get(id);
}
function mirrored(state,side){
  const out={...state};
  for(const key of ['yaw','roll','look']) if(out[key]!=null) out[key]*=side;
  return out;
}
// The first touch of a tool. Scripts are written looking to her right (negative look):
// eyes 1 turns them to the tool and follows it, -1 keeps them off it.
const unsure={ids:['dye-sara-a'],eyes:1};
const firstTouch={
  clip:{blush:{ids:['clippers-blush-a'],eyes:-1},jols:{ids:['clippers-jols-a'],eyes:-1},regret:{ids:['clippers-regret-b'],eyes:1},sara:unsure},
  cut:{sara:unsure},
  dye:{sara:unsure,sona:{ids:['dye-sona-b'],eyes:-1}},
  brush:{regret:{ids:['brush-regret-a','brush-regret-b'],eyes:1},sona:{ids:['dye-sona-b'],eyes:-1}},
};
const touchAgain=45000;
// Which side of her face the tool is on: 1 is screen right. Tools come from the tray there.
function toolSide(){
  const point=toolPoint();
  return point && point.x<project(0,-8,78).x ? -1 : 1;
}
let touched={};
function toolMoments(time){
  if(!playMoments || !pointer?.changed || pointer.greeted) return;
  pointer.greeted=true;
  const mood=reactionMood(), moment=firstTouch[selected]?.[mood];
  if(reducedMotion.matches || !moment || (visit.scripted && !visit.scripted.idle) || faceHidden()) return;
  // Once per client and tool, then only after a good while without it.
  if(touched.client!==client.asset) touched={client:client.asset};
  const key=mood+moment.ids[0], last=touched[key];
  touched[key]=time;
  if(last!=null && time-last<touchAgain) return;
  const id=moment.ids[Math.floor(Math.random()*moment.ids.length)];
  visit.idle=null;
  visit.scripted={keys:stillScript(id),start:time,mirror:-toolSide()*moment.eyes,follow:moment.eyes>0};
}
// Bored by waiting, she dozes off or rolls her eyes and stays that way for a while; a blade
// coming out then wakes her (noticeBlade). Without one she comes round by herself and goes on
// to some other idle moment. wake is where the waking starts in the script, in seconds; hold
// is how long she stays bored.
const wakes={
  hana:[{id:'jolted-hana-a',wake:.7,hold:6}],
  sona:[{id:'jolted-sona-a',wake:.6,hold:6}],
  warm:[{id:'jolted-warm-a',wake:.6,hold:6}],
  sara:[{id:'wary-sara-a',wake:.6,hold:5},{id:'wary-sara-b',wake:.5}],
  jols:[{id:'finally-jols-a',wake:1.6,hold:1.6},{id:'finally-jols-b',wake:0}],
  blush:[{id:'finally-blush-a',wake:.6,hold:4.5}],
};
const dozers=mood=>(wakes[mood]??[]).filter(w=>w.hold);
// The bored start of a script as an idle moment, which adds to her resting face.
function dozeKeys({id,wake,hold}){
  const ease=1.3, lead=momentScripts[id].filter(k=>k.t<=wake), last=lead.at(-1);
  // Zeros in a script mean "no smile", which here has to be taken away.
  const flat=state=>({...state,smile:state.smile||-1,cheek:state.cheek||-1});
  const at=ease+last.t, nod={...flat(last.state),pitch:(last.state.pitch??0)+1.6,close:Math.min(1,(last.state.close??0)+.15)};
  return [{t:0,state:{}},...lead.map(k=>({t:ease+k.t,state:flat(k.state)})),
    {t:at+hold*.45,state:nod},{t:at+hold*.6,state:flat(last.state)},{t:at+hold,state:flat(last.state)},{t:at+hold+1.1,state:{}}];
}
function wakeUp(time){
  const doze=visit.idle?.doze, bored=doze && time-visit.idle.start>1000 && visit.idle.cancel==null;
  const all=wakes[reactionMood()];
  if(!all) return;
  const {id,wake}=bored?doze:all[Math.floor(Math.random()*all.length)];
  const script=momentScripts[id], start=sampleScript(script,wake);
  // From the bored pose if she is in it, or else straight from her resting face.
  const keys=[{t:0,state:bored?start:{}},...script.filter(k=>k.t>wake).map(k=>({...k,t:k.t-wake}))];
  if(!bored) keys[0].state={smile:0,cheek:0};
  visit.scripted={keys,start:time,mirror:bored?visit.idle.side:-toolSide(),yields:true};
}
// Play a queued scripted reaction over everything else, easing in and back out.
function scriptedReaction(target,time){
  const play=visit.scripted;
  if(!play) return;
  // Scripts are written for her facing left (the chair turned negative); facing right
  // when it starts, turns, tilts and glances go the other way (chopReaction).
  const s=(time-play.start)/1000, end=play.keys[play.keys.length-1].t;
  // One of her idle moments gives way when the player starts on her hair.
  if(play.idle && pointer) play.cancel??=time;
  const fade=play.cancel==null?1:1-(time-play.cancel)/250;
  if(s>end+.6 || fade<=0){visit.scripted=null;return;}
  // Eyes that follow the tool cross over smoothly when it changes sides.
  if(play.follow && pointer) play.mirror+=clamp(-toolSide()-play.mirror,-.12,.12);
  const weight=fade*Math.min(clamp(s/(play.idle?.4:.15),0,1),clamp((end+.6-s)/.6,0,1));
  for(const [key,value] of Object.entries(mirrored(scriptFace(play.keys,s),play.mirror)))
    target[key]+=weight*(value-target[key]);
}
// Every control a script names, at 0 where a line leaves it out (the lab's playback).
function scriptFace(keys,t){
  const out=sampleScript(keys,t);
  for(const key of new Set(keys.flatMap(k=>Object.keys(k.state)))) out[key]??=0;
  return out;
}
// Smoothstep between script lines, like the Face lab's playback.
function sampleScript(keys,t){
  if(t<=keys[0].t) return keys[0].state;
  for(let i=1;i<keys.length;i++){
    const a=keys[i-1],b=keys[i];
    if(t>b.t) continue;
    const u=b.t>a.t?(t-a.t)/(b.t-a.t):1, e=u*u*(3-2*u), out={};
    for(const key of new Set([...Object.keys(a.state),...Object.keys(b.state)]))
      out[key]=(a.state[key]??0)+((b.state[key]??0)-(a.state[key]??0))*e;
    return out;
  }
  return keys[keys.length-1].state;
}

// Washing and drying (player, 2026-12-23): she enjoys the water, rocking her head slowly
// from side to side, and leans with the dryer's air, or squints and laughs when it blows
// in her face. Every other tool needs a steady head (steadyHead). move scales her head
// movement; wary is how many seconds she takes to relax under the water; fun is how
// much the dryer makes her laugh.
const washStyle={hana:{move:1,wary:0,fun:.95},sara:{move:.7,wary:1.2,fun:.7},jols:{move:1.3,wary:0,fun:1},sona:{move:.9,wary:0,fun:.9},
  warm:{move:.85,wary:1.6,fun:.8},regret:{move:.55,wary:2.4,fun:.4},blush:{move:1.05,wary:0,fun:.95}};
// The blissful face of a head wash, 0 to 1.
function bliss(ease){
  return {smile:.15+.45*ease,cheek:.4*ease,close:.5+.45*ease,frown:0,open:.07*ease,raise:.18*ease,
    wide:0,pout:0,bite:0,gasp:0,smirk:0,tilt:0,drop:0,look:0,up:0};
}
// Where the dryer's air pushes her head, in her own frame: screen right is her side or
// her front depending on how the chair is turned. into is 1 with the air in her face.
function airOnHead(){
  const turn=radians(), d=pointer.airDirection, facing=Math.sin(turn);
  const fromAbove=Math.cos(turn)>.5 && toolContact('dry',pointer).y<-112;
  return {roll:-d*Math.cos(turn),pitch:d*facing,into:fromAbove?1:clamp((-d*facing-.45)/.3,0,1)};
}
// More ways to enjoy the water, taking turns with the first: each loops, and dozing off
// has to wait until she has been at it for a while.
const washTakes=['','wash-all-a','wash-all-b','wash-all-c'];
function washLook(play,own,s,settled,move){
  if(!playMoments) return own;
  if(play.take==null || s>=play.takeUntil){
    const others=washTakes.filter(id=>id!==play.take && (id!=='wash-all-c' || s>8));
    play.before=play.take;
    play.take=others[Math.floor(Math.random()*others.length)];
    play.takeStart=s;
    play.takeUntil=s+(play.take?momentScripts[play.take].at(-1).t:6.8);
  }
  const look=id=>{
    if(!id) return own;
    const keys=momentScripts[id], out={...bliss(0),blush:0,...scriptFace(keys,s%keys.at(-1).t)};
    for(const key of headKeys) out[key]*=move;
    return out;
  };
  const blend=(from,to,w)=>{
    const out={};
    for(const key of new Set([...Object.keys(from),...Object.keys(to)])) out[key]=(from[key]??0)+((to[key]??0)-(from[key]??0))*w;
    return out;
  };
  const turn=clamp((s-play.takeStart)/1.2,0,1);
  const now=play.before==null?look(play.take):blend(look(play.before),look(play.take),turn*turn*(3-2*turn));
  return blend(own,now,settled);
}
// The dryer's first blast: turning away from it, a startle, or keeping a straight face; all
// end laughing, and her own laugh (below) carries on from there.
const dryerTakes={sara:['a','c'],regret:['a','c'],warm:['a','c']}, dryerAgain=20000;
function enjoyTool(target,time){
  const at=pointer && toolContact(selected,pointer);
  const on=selected==='wash' ? Boolean(pointer?.washHit)
    : selected==='dry' && Boolean(at) && Math.hypot(at.x,at.y+60)<200;
  let play=visit.treat;
  if(on && play?.tool!==selected) play=visit.treat={tool:selected,start:time,last:time,level:0,air:null};
  if(!play) return false;
  const dt=clamp((time-play.last)/1000,0,.1), s=(time-play.start)/1000;
  play.last=time;
  play.level=clamp(play.level+(on?dt/.6:-dt/.8),0,1);
  if(!play.level && !on){visit.treat=null;return false;}
  const weight=play.level*play.level*(3-2*play.level), tau=2*Math.PI;
  const {move,wary,fun}=washStyle[reactionMood()];
  let want;
  if(play.tool==='wash'){
    const ease=wary?clamp((s-.35*wary)/wary,0,1):1, sway=move*(.25+.75*ease);
    const settled=wary?clamp((s-1.35*wary)/.9,0,1):1;
    want={...bliss(ease),nervous:.55*(1-ease),tight:.3*(1-ease),
      roll:6.5*sway*Math.sin(tau*s/3.4),yaw:3.5*sway*Math.sin(tau*s/3.4-.7),
      pitch:-3*ease+1.1*sway*Math.sin(tau*s/1.7)};
    want=washLook(play,want,s,settled,move);
  }else{
    if(on){
      // Ease between directions, so passing over her head doesn't jerk it.
      const air=airOnHead();
      play.air??=air;
      for(const key of ['roll','pitch','into']) play.air[key]+=(air[key]-play.air[key])*Math.min(1,dt*4);
    }
    const {roll,pitch,into}=play.air;
    const buffet=.75*Math.sin(tau*s*1.35)+.45*Math.sin(tau*s*2.3+1);
    // Her hair blowing about makes her laugh (player, 2026-12-23: not the wash's blissful
    // look): bright eyes that crinkle with each burst of giggles. With the air in her
    // face she screws up her eyes and turns away first, then sees the funny side.
    const mixed=(side,face)=>side+(face-side)*into;
    const laugh=fun*clamp((s-mixed(.2,1.1))/.6,0,1);
    const burst=.5+.5*Math.sin(tau*s/2.3-1), chuckle=laugh*burst*Math.sin(tau*s*3.1);
    want={smile:.3+.7*laugh,cheek:mixed(.3+.6*laugh,.75),close:mixed(.34*laugh*burst*burst,.92-.1*laugh),
      open:laugh*(.34+.42*burst)+.07*chuckle+.04*into,raise:mixed(.12+.45*laugh,0),
      tight:mixed(0,.45*(1-laugh)),nervous:mixed(0,.35*(1-laugh)),drop:mixed(0,.3*(1-laugh)),
      frown:0,wide:0,pout:0,bite:0,gasp:0,smirk:0,tilt:mixed(0,.35),look:0,up:0,
      roll:roll*4.5*move+.8*buffet+3*into*Math.sin(tau*s/2.6),
      pitch:pitch*3.5*move+.4*buffet-2*laugh*burst+1.1*chuckle,yaw:mixed(2*laugh*Math.sin(tau*s/3.7),5*Math.sin(tau*s/2.6))};
    if(play.blast===undefined){
      const takes=dryerTakes[reactionMood()]??['a','b','c'];
      play.blast=playMoments && time-(visit.lastBlast??-Infinity)>dryerAgain ? 'dryer-all-'+takes[Math.floor(Math.random()*takes.length)] : null;
      if(play.blast) visit.lastBlast=time;
      play.away=roll<0?-1:1; // the way the air blows, so away from the dryer
    }
    if(play.blast){
      const keys=momentScripts[play.blast], end=keys.at(-1).t, w=clamp((end-s)/.8,0,1);
      const first=mirrored(scriptFace(keys,s),play.away);
      for(const key of new Set([...Object.keys(first),...Object.keys(want)]))
        want[key]=(want[key]??0)+w*((first[key]??0)-(want[key]??0));
      if(w===0) play.blast=null;
    }
  }
  for(const [key,value] of Object.entries(want)){
    if(reducedMotion.matches && ['roll','yaw','pitch'].includes(key)) continue;
    target[key]+=weight*(value-target[key]);
  }
  return true;
}
// Cutting, clipping, dyeing, brushing and picking locks: her head stays exactly where it
// was when the tool touched her, whatever her face does.
function steadyHead(target){
  if(!pointer || selected==='wash' || selected==='dry') return;
  pointer.head??={pitch:face.pitch,yaw:face.yaw,roll:face.roll};
  Object.assign(target,pointer.head);
}

// Small moments while the player isn't doing anything (player, 2026-12-22), so she looks
// alive. Each is a short script of changes ADDED to her resting face (negative takes
// away), so it always comes back to whatever that is. Written for one side; half the
// time yaw, roll and look are mirrored. up is positive for eyes down.
const idleMoments={
  lilt:[{t:0,state:{}},{t:.8,state:{roll:5.5,yaw:1.5,raise:.12}},{t:2.1,state:{roll:5.5,yaw:1.5,raise:.12}},{t:3,state:{}}],
  smile:[{t:0,state:{}},{t:.55,state:{smile:.5,cheek:.4,close:.1}},{t:1.6,state:{smile:.5,cheek:.4,close:.1}},{t:2.5,state:{}}],
  frown:[{t:0,state:{}},{t:.6,state:{frown:.55,smile:-.4,tight:.2,pitch:1.5}},{t:1.6,state:{frown:.55,smile:-.4,tight:.2,pitch:1.5}},{t:2.5,state:{}}],
  smirk:[{t:0,state:{}},{t:.45,state:{smirk:.7,smile:.15,yaw:2,look:1.5}},{t:1.5,state:{smirk:.7,smile:.15,yaw:2,look:1.5}},{t:2.2,state:{}}],
  dart:[{t:0,state:{}},{t:.12,state:{look:-5}},{t:.6,state:{look:-5}},{t:.74,state:{look:4.5,up:-.8}},{t:1.25,state:{look:4.5,up:-.8}},{t:1.4,state:{}}],
  brows:[{t:0,state:{}},{t:.25,state:{raise:.75,wide:.15}},{t:.75,state:{raise:.75,wide:.15}},{t:1.25,state:{}}],
  fringe:[{t:0,state:{}},{t:.2,state:{up:-3.6,raise:.3}},{t:1.1,state:{up:-3.6,raise:.3,look:1.5}},{t:1.4,state:{}}],
  // Turns her head to see the side of her hair, with her eyes staying on the mirror.
  side:[{t:0,state:{}},{t:.8,state:{yaw:7,look:-4.5,roll:1.5}},{t:1.9,state:{yaw:7,look:-4.5,pitch:-1.5,roll:1.5}},{t:2.8,state:{}}],
  lips:[{t:0,state:{}},{t:.35,state:{tight:.6}},{t:.95,state:{tight:.6}},{t:1.4,state:{}}],
  bite:[{t:0,state:{}},{t:.5,state:{bite:.55,nervous:.25,up:1.2}},{t:1.5,state:{bite:.55,nervous:.25,up:1.2}},{t:2.2,state:{}}],
  sigh:[{t:0,state:{}},{t:.7,state:{pitch:-1.8,raise:.15}},{t:1.4,state:{pitch:2.2,open:.14,close:.35}},{t:2.2,state:{pitch:2.2,open:.05,close:.35}},{t:3,state:{}}],
  // Waiting (player, 2026-12-22), once nothing has happened for a while. "Well? Are you
  // going to get on with it?": one brow up, lips pressed, then a second, sharper look.
  impatient:[{t:0,state:{}},{t:.5,state:{tilt:1,drop:.4,smile:-1,smirk:-1,cheek:-1,open:-1,frown:.32,tight:.5,yaw:4,roll:4,look:-2.5}},
    {t:1.6,state:{tilt:1,drop:.4,smile:-1,smirk:-1,cheek:-1,open:-1,frown:.32,tight:.5,yaw:4,roll:4,look:-2.5}},
    {t:1.85,state:{tilt:1,drop:.25,raise:.4,wide:.2,smile:-1,smirk:-1,cheek:-1,open:-1,frown:.32,tight:.5,yaw:4,roll:5.5,look:-2.5,pitch:-2.5}},
    {t:2.8,state:{tilt:1,drop:.25,raise:.4,wide:.2,smile:-1,smirk:-1,cheek:-1,open:-1,frown:.32,tight:.5,yaw:4,roll:5.5,look:-2.5,pitch:-2.5}},{t:3.5,state:{}}],
  eyeroll:[{t:0,state:{}},{t:.35,state:{look:-4.5,up:-2,smile:-.9,cheek:-.8,frown:.15}},{t:.75,state:{look:0,up:-4.2,raise:.25,smile:-.9,cheek:-.8,frown:.15,pitch:-2}},
    {t:1.15,state:{look:4.5,up:-2,smile:-.9,cheek:-.8,frown:.15,pitch:-1}},{t:1.6,state:{look:3,up:1.5,close:.4,tight:.3,smile:-.9,cheek:-.8,frown:.15,pitch:2}},{t:2.6,state:{}}],
  bored:[{t:0,state:{}},{t:.9,state:{close:.42,drop:.15,smile:-.9,cheek:-.8,frown:.15,roll:5,pitch:1.5,look:-4.5,up:.8}},
    {t:2.4,state:{close:.42,drop:.15,smile:-.9,cheek:-.8,frown:.15,roll:5,pitch:1.5,look:-4.5,up:.8}},{t:2.65,state:{close:.95,drop:.15,smile:-.9,cheek:-.8,frown:.15,roll:5,pitch:2.2,look:-4.5,up:.8}},
    {t:3,state:{close:.42,drop:.15,smile:-.9,cheek:-.8,frown:.15,roll:5,pitch:1.5,look:1,up:-2.5}},{t:3.8,state:{close:.42,smile:-.9,cheek:-.8,frown:.15,roll:5,pitch:1.5,look:1,up:-2.5}},{t:4.7,state:{}}],
  // Kept in the Reaction review: bored, she drifts off and catches herself, or hides a yawn.
  ...(typeof momentScripts==='undefined'?{}:{daydream:momentScripts['idle-daydream-all-a'],yawn:momentScripts['idle-yawn-all-a']}),
  // Looks around for what is coming, her head following her eyes.
  worried:[{t:0,state:{}},{t:.2,state:{look:-5.5,nervous:.45,wide:.3}},{t:.8,state:{look:-5,yaw:-4,nervous:.45,wide:.3}},{t:1.3,state:{look:-5,yaw:-4,nervous:.45,wide:.3}},
    {t:1.5,state:{look:5.5,yaw:-2,nervous:.5,wide:.35}},{t:2.2,state:{look:5,yaw:4,nervous:.5,wide:.35}},{t:2.8,state:{look:5,yaw:4,nervous:.5,wide:.35}},
    {t:3,state:{look:0,up:2,nervous:.5,bite:.5}},{t:3.6,state:{up:2,nervous:.5,bite:.5}},{t:4.3,state:{}}],
};
const waitingAfter=10000;
const waitingMoments={blush:{impatient:4,eyeroll:1.5,yawn:1.2,doze:3},jols:{impatient:4,eyeroll:1,yawn:1.5,doze:3},regret:{worried:6,daydream:1,yawn:.8}};
const boredWaiting={bored:2.5,eyeroll:1,daydream:2,yawn:1.8,doze:4};
// Reluctant, left alone a while, when the scissors or clippers appear: a start with her
// head pulling back, a blink, then nervous lip biting. Her eyes go to the tool.
const startleAfter=7000;
const startled=[
  {t:0,   state:{smile:0}},
  {t:.18, state:{wide:1,raise:.95,nervous:.8,open:.32,pitch:-3.6}},
  {t:.95, state:{wide:1,raise:.95,nervous:.8,open:.32,pitch:-3.6}},
  {t:1.02,state:{wide:1,raise:.95,nervous:.8,open:.32,pitch:-3.6,blink:1}},
  {t:1.15,state:{wide:.9,raise:.7,nervous:.9,open:.2,pitch:-3,blink:0}},
  {t:1.7, state:{wide:.5,raise:.3,nervous:1,bite:.65,frown:.35,pitch:1}},
  {t:3.2, state:{wide:.5,raise:.3,nervous:1,bite:.65,frown:.35,pitch:1}},
];
// Notices a blade being picked up or coming into view, and how long she had been left
// alone until then. Picking up any tool ends the wait.
function noticeBlade(time){
  const blade=selected==='cut'||selected==='clip', near=Boolean(toolPoint());
  const before=visit.blade, quiet=time-(visit.quietSince??time);
  visit.blade={tool:selected,near};
  if(!before) return;
  const picked=before.tool!==selected, appeared=blade && (picked || (near && !before.near));
  const free=!visit.scripted || visit.scripted.idle;
  // The others have to have got bored first; one who hasn't isn't surprised.
  if(appeared && playMoments && visit.bored && free && wakes[reactionMood()]) wakeUp(time);
  if(appeared && playMoments && quiet>=startleAfter && reactionMood()==='regret' && free){
    visit.scripted={keys:startled,start:time,mirror:1,yields:true};
    visit.watchUntil=time+2800;
    visit.nextLook=time+3200;
    visit.quietSince=time;
  }
  if(picked){visit.quietSince=time;visit.bored=false;}
}
// How happy she is with her hair right now, 0 to 1: the same judgment that shapes her
// resting face (settledExpression, storyFace).
function contentment(){
  const loss=haircutLoss(), amount=Math.sqrt(loss);
  switch(reactionMood()){
    case 'regret': return clamp(.6-1.1*amount,0,1);
    case 'sara': return clamp(.65-.9*loss,0,1);
    case 'blush': return clamp(.5+.6*amount,0,1);
    case 'jols': return clamp(.65+.4*amount,0,1);
    case 'sona': return clamp(.55+.45*colorInterest()-.3*amount*(1-colorInterest()),0,1);
    case 'warm': return clamp(.35+.65*confidence(loss)-.3*amount*(1-confidence(loss)),0,1);
    default: return clamp(.62+.2*amount,0,1);
  }
}
function idleChoices(time){
  const mood=reactionMood(), h=contentment();
  const sly=['blush','jols','hana'].includes(mood), shy=['sara','warm','regret'].includes(mood);
  const waiting=time-(visit.quietSince??time)>=waitingAfter ? {...waitingMoments[mood]??boredWaiting} : {};
  if(!playMoments || !dozers(mood).length) delete waiting.doze;
  // The first thing the wait does is bore her.
  if(waiting.eyeroll && !visit.bored) return waiting;
  return {...waiting,lilt:1,dart:1,brows:.7,fringe:.7,side:.8,lips:.4+.4*(1-h),
    smile:h<.35?0:1.8*h,frown:h>.55?0:2.2*(1-h),
    smirk:h<.45?0:sly?1:.25,
    rub:rubStyle[mood] && time>=(visit.nextRub??0) && rubSpot() ? (mood==='sona'?5:10) : 0,
    // Reluctant frets at the side that was cut last, once there is something to fret about.
    fret:playMoments && mood==='regret' && visit.cutSide && h<.4 && time>=(visit.nextFret??0) ? 4 : 0,bite:shy?.9*(1-h):mood==='blush'?.4:0,sigh:h<.35?.9:.3};
}
// Runs after facialTargets. busy: she is being worked on, or another reaction has her
// face; a moment under way then fades out quickly. Returns whether one is showing.
const idleWait=1600;
function idleLife(target,time,busy){
  if(reducedMotion.matches){visit.idle=null;return false;}
  const settling=time<visit.until || time-(visit.lastChange??-Infinity)<2700;
  if((busy && !visit.reach?.idle && !visit.scripted?.idle) || settling || visit.quietSince==null){visit.quietSince=time;visit.bored=false;}
  noticeBlade(time);
  if(busy || settling) visit.nextIdle=Math.max(visit.nextIdle,time+idleWait);
  let play=visit.idle;
  if(!play){
    if(busy || settling) return false;
    if(!visit.nextIdle) visit.nextIdle=time+idleWait;
    if(time<visit.nextIdle) return false;
    const choices=Object.entries(idleChoices(time)).filter(([name])=>name!==visit.lastIdle);
    let roll=Math.random()*choices.reduce((sum,[,weight])=>sum+weight,0);
    const name=(choices.find(([,weight])=>(roll-=weight)<0)??choices[0])[0];
    visit.lastIdle=name;
    // The hand takes over (pauseGesture, touchExpression); the next moment waits for it.
    if(name==='rub') return startRub(time);
    if(name==='fret'){
      visit.nextFret=time+22000;
      visit.nextIdle=time+7000;
      visit.scripted={keys:momentScripts[Math.random()<.6?'fret-regret-a':'fret-regret-b'],start:time,mirror:-visit.cutSide,idle:true};
      return true;
    }
    if(name in (waitingMoments[reactionMood()]??boredWaiting)) visit.bored=true;
    if(name==='doze'){
      const from=dozers(reactionMood()), doze=from[Math.floor(Math.random()*from.length)];
      play=visit.idle={keys:dozeKeys(doze),doze,start:time,side:-toolSide(),size:1};
    }else play=visit.idle={keys:idleMoments[name],start:time,side:Math.random()<.5?-1:1,size:.75+Math.random()*.35};
  }
  if((busy || settling) && play.cancel==null) play.cancel=time;
  const s=(time-play.start)/1000, fade=play.cancel==null?1:1-(time-play.cancel)/250;
  if(fade<=0 || s>=play.keys[play.keys.length-1].t){
    visit.idle=null;
    visit.nextIdle=Math.max(visit.nextIdle,time+1400+Math.random()*3200);
    return false;
  }
  for(const [key,value] of Object.entries(sampleScript(play.keys,s))){
    // Her eyes stay on the tool while she is watching it.
    if((key==='look'||key==='up') && time<visit.watchUntil) continue;
    const turn=key==='yaw'||key==='roll'||key==='look', free=turn||key==='pitch'||key==='up';
    const next=target[key]+value*fade*play.size*(turn?play.side:1);
    target[key]=free?next:clamp(next,Math.min(0,target[key]),Math.max(1,target[key]));
  }
  return true;
}

// Overlay the reach on the ongoing mood. The extremes use bespoke accents
// for the delighted double rub and the reluctant still hold.
function touchExpression(target,g){
  if(g.idle){
    // Her face starts with the hand, and lets go as it comes down.
    const w=clamp(g.t/600,0,1)*Math.min(1,1.6*g.lift+(g.t<rubStyle[g.mood].rise && g.cancel==null?1:0));
    for(const [key,value] of Object.entries(idleRubFace(g))) target[key]+=w*(value-target[key]);
    return;
  }
  let weight=g.lift**3;
  const sway=g.rub/9;
  let accent;
  if(!extremeMood()) accent=inspectionFace(g);
  else if(g.happy && !g.crown){
    // Delighted, a buzzed side: the scripted gasp and smile play from the start of the
    // reach (so they show while the hand rises), and she tilts her head into the hand,
    // nuzzling a little with the rub, more as the smile comes and her eyes close.
    const s=g.t/1000, melt=clamp((s-1.2)/.6,0,1), lean=melt*melt*(3-2*melt);
    accent={...sampleScript(delightedRub,s),blush:1,smirk:.35*lean,close:.83*lean,
      pitch:-2.9+.85*sway,roll:-g.side*(13+2.5*sway)*(.35+.65*lean),yaw:g.side*(2.8+1.7*sway)};
    for(const key of ['smile','raise','open','wide','cheek']) accent[key]??=0;
    weight=g.cancel!=null || g.t>2790 ? Math.min(g.lift,1) : clamp(g.t/300,0,1);
  }
  else accent=g.happy
    // Delighted, the crown: she tilts her head into the hand, nuzzling a little with the rub.
    ? {smile:1,cheek:1,blush:1,smirk:.35,close:.83,raise:.23,
       pitch:2.6+1.5*sway,roll:-g.side*(6+1.5*sway),yaw:g.side*(2.8+1.7*sway)}
    // Reluctant: the player's scripts; her face reacts but her head holds still.
    : scriptFace(g.crown?reluctantCrown:reluctantSide,g.t/1000);
  if(extremeMood() && !g.happy)
    weight=g.cancel!=null ? Math.min(g.lift,1) : clamp(g.t/300,0,1);
  for(const [key,value] of Object.entries(accent))
    target[key]+=weight*(value-target[key]);
  if(g.crown && g.happy) target.up=-2*weight;
  else if(accent.look==null) target.look=g.side*2.4*weight;
}
