'use strict';
// The haircut judge's opinion, live, in a corner of the stage. A testing aid; the game itself
// asks for the same opinion when she sees a new cut (haircutOpinion, revealReaction in
// expressions.js). Open it from the footer, with the J key or with ?judge.
// Two separate scores (player, 2026-12-25): how well the cut is done, the same for every
// client, and whether this client wants such a cut, however well it is done.
var haircutScore=(()=>{
  const storeKey='fringe-judge';
  let judge, open=false, seen='';
  const card=document.createElement('section');
  card.id='haircutScore';
  card.hidden=true;
  card.setAttribute('aria-label','Haircut judge');
  card.innerHTML=`<h3>The cut <b data-out="cut"></b></h3><meter data-out="cutBar" max="100" aria-label="How well the cut is done"></meter><p data-out="cutWhy"></p>
    <h3><span data-out="who"></span> <b data-out="taste"></b></h3><meter data-out="tasteBar" max="100" aria-label="How much she wants this cut"></meter><p data-out="tasteWhy"></p>
    <p class="mood-now">Overall: <b data-out="mood"></b></p>`;
  document.querySelector('.stage').append(card);
  const out=Object.fromEntries([...card.querySelectorAll('[data-out]')].map(e=>[e.dataset.out,e]));
  const places={fringe:'fringe',crown:'top',left:'her left side',right:'her right side',back:'back',nape:'nape',all:'all over'};
  const verdicts={clean:'clean',soso:'so-so',botched:'botched'};

  // Judges only when the hair, the client or the personality changed.
  function update(force){
    if(!open || !judge || !locks.length || !usesMayaModel()) return;
    const mood=reactionMood();
    let now=client.asset+mood;
    for(const l of locks) now+='|'+Math.round(l.target)+(l.dyed?l.color:'')+(l.roots??'');
    if(now===seen && force!==true) return;
    seen=now;
    const cut=haircuts.capture(), result=judge.judgeHaircut(cut), taste=judge.tasteFor(mood,result,cut);
    const show=(name,value)=>{
      const score=Math.round(value*100);
      out[name+'Bar'].value=score;
      out[name+'Bar'].dataset.level=value<.4?'low':value<=.7?'mid':'high';
      return score;
    };
    out.cut.textContent=`${show('cut',result.execution)} · ${verdicts[result.verdict]}`;
    out.cutWhy.textContent=result.problems.slice(0,3).map(p=>`${p.text} (${places[p.where]??p.where})`).join('. ') || 'Looks deliberate';
    out.who.textContent=`${client.name}’s taste`;
    out.taste.textContent=show('taste',taste.likes);
    out.tasteWhy.textContent=`${[...$('mood').options].find(o=>o.value===mood)?.text??mood}: ${taste.likesReason[0].toLowerCase()+taste.likesReason.slice(1)}`;
    out.mood.textContent=taste.happiness>=.6?'happy':taste.happiness>=.35?'not sure':'unhappy';
    card.dataset.result=JSON.stringify({execution:result.execution,verdict:result.verdict,likes:taste.likes,happiness:taste.happiness});
  }
  // What she makes of the cut as it is now, or null while the judge or her model is loading.
  globalThis.haircutOpinion=()=>{
    if(!judge || !locks.length || !usesMayaModel()) return null;
    const cut=haircuts.capture(), result=judge.judgeHaircut(cut);
    return {verdict:result.verdict,...tasteNumbers(judge.tasteFor(reactionMood(),result,cut))};
  };
  const tasteNumbers=({likes,happiness})=>({likes,happiness});
  const ready=import('./judge.mjs?style=moments1').then(module=>{judge=module;});
  async function toggle(show=!open){
    open=show;
    card.hidden=!open;
    opener.setAttribute('aria-pressed',open);
    try{localStorage.setItem(storeKey,open?'1':'');}catch{}
    if(!open) return;
    await ready;
    update(true);
  }
  const opener=document.createElement('button');
  opener.id='scoreToggle';
  opener.type='button';
  opener.textContent='Haircut judge';
  opener.title='Show or hide the haircut judge (J)';
  opener.onclick=()=>toggle();
  document.querySelector('footer')?.append(opener);
  addEventListener('keydown',event=>{
    if(event.key.toLowerCase()!=='j'||event.ctrlKey||event.metaKey||event.altKey) return;
    if(event.target.closest?.('input,select,textarea')) return;
    toggle();
  });
  setInterval(update,250);
  let remembered=false;
  try{remembered=Boolean(localStorage.getItem(storeKey));}catch{}
  if(remembered || new URLSearchParams(location.search).has('judge')) toggle(true);
  return {toggle,update};
})();

{
  const style=document.createElement('style');
  style.textContent=`
#haircutScore{position:absolute;z-index:1;bottom:14px;left:14px;width:216px;box-sizing:border-box;padding:9px 12px;border-radius:14px;background:#fffaf3e8;box-shadow:0 2px 10px #85385222;font:12px/1.35 system-ui,sans-serif;color:#2c2420;pointer-events:none}
#haircutScore[hidden]{display:none}
#haircutScore h3{display:flex;justify-content:space-between;gap:8px;margin:0;font-size:12px}
#haircutScore p{margin:2px 0 8px;color:#594250;overflow-wrap:anywhere}
#haircutScore .mood-now{margin:0;color:inherit}
#haircutScore meter{display:block;width:100%;height:7px;margin:3px 0;appearance:none;border:0;border-radius:4px;background:#e4d9d0;overflow:hidden}
#haircutScore meter::-webkit-meter-bar{height:7px;border:0;border-radius:4px;background:#e4d9d0}
#haircutScore meter::-webkit-meter-optimum-value{background:var(--level)}
#haircutScore meter::-moz-meter-bar{background:var(--level)}
#haircutScore [data-level=low]{--level:#c2334a}#haircutScore [data-level=mid]{--level:#d6962c}#haircutScore [data-level=high]{--level:#3a9a62}
#scoreToggle{margin-left:18px;font:inherit;color:#793453;background:none;border:0;padding:0;text-decoration:underline;cursor:pointer;min-height:0;box-shadow:none}
@media(max-width:750px){#haircutScore{width:150px;bottom:8px;left:8px;padding:6px 8px;font-size:10px}#haircutScore h3{font-size:10px}}`;
  document.head.append(style);
}
