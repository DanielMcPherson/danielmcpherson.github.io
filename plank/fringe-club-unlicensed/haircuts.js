'use strict';
// Save a haircut as JSON and load it back. Used by the Face lab's Review section and by
// tasks/tools. The format is described in tasks/HAIRCUT-FORMAT.md; keep them in step.
var haircuts=(()=>{
  const version=1;
  // Where the lock is rooted never changes for a client, so it is saved for readers
  // (the haircut judge) and ignored on load. The rest is what styling changes.
  const rooted=['a','polar','front','row','crown','variation'];
  const styled=['max','fullLength','color','base','dyed','roots','rootLength','scissorGuide',
    'cut','fringe','comb','sweep','sweepDepth','forward'];
  // Where each lock ends, hanging still and unpinned, now and before anything was cut, in
  // the model's units (x her left, y down, z forward). The judge reads the hem from these.
  function ends(){
    const was=pinned;
    pinned=false;
    try{
      const end=lock=>{const p=groomedPath(lock,true).at(-1);return [p.x,p.y,p.z].map(v=>Math.round(v*10)/10);};
      return locks.map(lock=>{
        const now={...lock,length:lock.target,up:0,ponied:false,air:0,flutter:0,pour:0,lift:0,sway:0,wet:0,damp:0};
        const full=lock.fullLength??lock.target, here=end(now);
        return {end:here,startEnd:full-lock.target<.5?here:end({...now,length:full,scissorGuide:undefined})};
      });
    }finally{pinned=was;}
  }
  const tidy=v=>typeof v==='number'?Math.round(v*1000)/1000:v;
  function capture(label='',note=''){
    const tips=usesMayaModel()?ends():[];
    return {version,client:client.asset,label,note,
      locks:locks.map((lock,i)=>{
        const out={length:tidy(lock.target)};
        for(const key of [...rooted,...styled]) if(lock[key]!=null && lock[key]!==false) out[key]=tidy(lock[key]);
        return Object.assign(out,tips[i]);
      })};
  }
  // Returns a problem to show, or null when the haircut is on her head.
  function load(data){
    if(data?.version!==version || !Array.isArray(data.locks)) return 'Not a saved haircut (version '+version+').';
    const index=clients.findIndex(c=>c.asset===data.client);
    if(index<0) return 'Unknown client: '+data.client;
    if(data.locks.some(l=>!Number.isFinite(l.length) || l.length<0)) return 'A lock has no valid length.';
    if(index!==clientIndex){ clientIndex=index; seatClient(); }
    if(data.locks.length!==locks.length) return `Expected ${locks.length} locks for ${data.client}, found ${data.locks.length}.`;
    pointer=undefined;
    setPin(false);
    clippings=[]; detachedTail=null; particles=[];
    undoStack=[]; $('undo').disabled=true;
    locks=originalLocks.map((root,i)=>{
      const saved=data.locks[i], lock={...root,wet:0};
      for(const key of styled) if(saved[key]!=null) lock[key]=saved[key]; else delete lock[key];
      lock.max??=root.max;
      lock.base??=root.base;
      lock.color??=lock.base;
      lock.dyed??=false;
      lock.rootLength??=0;
      lock.sweep??=0;
      lock.length=lock.target=saved.length;
      lock.fullLength??=lock.length;
      return lock;
    });
    visit=newVisit(performance.now());
    if([...$('starter').options].some(o=>o.value===locks[0].cut)) $('starter').value=locks[0].cut;
    showBase();
    lockPaths=locks.map(makePath).sort((a,b)=>b.depth-a.depth);
    schedule();
    return null;
  }
  return {capture,load};
})();
