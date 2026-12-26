/* Remembers every plank: which game, when, how long, how far past the goal. It only watches the games (window.__g.C, or
   window.__pth in Plank the Halls), so it can't disturb one. Kept in this browser; if he has connected a private
   GitHub repository on plays.html, also copied there so the weekly game task can read it. Nothing is sent otherwise. */
const Plays=(()=>{'use strict';
const game=document.currentScript?.dataset.game,LOG='plays.log',NET='plays.sync',MIN=5;
const get=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
/* what the games had saved before this log existed */
const before=()=>{const o={};for(const [d,k] of [['moonshiner','moon.save'],['sore-losers','sore.save'],['crabzilla','crab.save']]){const s=get(k);if(s&&s.runs)o[d]={plays:s.runs,longest:Math.round(s.long||0)}}const b=get('pth.best');if(b&&b.t)o['plank-the-halls']={longest:Math.round(b.t)};return o};
const load=()=>{let l=get(LOG);if(!l||!Array.isArray(l.plays)){l={id:Math.random().toString(36).slice(2,8),since:new Date().toISOString(),before:before(),plays:[],rev:1,sent:0};set(LOG,l)}return l};
/* ---- watching a game ---- */
let cur=null,prev='',lastT=0,wrote=0;
const put=()=>{if(!cur||cur.secs<MIN)return;const l=load(),i=l.plays.findIndex(p=>p.at==cur.at),old=i<0?'':JSON.stringify(l.plays[i]);if(old==JSON.stringify(cur))return;i<0?l.plays.push(cur):l.plays[i]=cur;if(l.plays.length>5000)l.plays.splice(0,l.plays.length-5000);l.rev++;set(LOG,l);wrote=Date.now()};
function look(){const a=window.__g?.C,b=window.__pth;if(!a&&!b)return;const mode=a?a.mode:b.S.mode,t=(a?a.time:b.S.t)||0,M=a?a.M:b.M,goal=a?a.opt.goal:b.S.goal;
 if(mode=='play'){if(!cur||t<lastT-1){put();cur={game,at:new Date(Date.now()-t*1000).toISOString(),secs:0,goal,board:false}}cur.secs=Math.round(t);cur.board=!!M?.ok;lastT=t;if(Date.now()-wrote>5000)put()}
 else if(cur&&mode=='done'&&prev!='done'){/* straight from play to done means the board was put down, noticed late */const back=prev=='play'&&M?.ok?(M.far>2.5?2.5:12):0;cur.secs=Math.max(0,Math.round(t-back));put();cur=null;lastT=0;sync()}
 else if(cur&&mode=='menu'){put();cur=null;lastT=0;sync()}
 else if(mode=='paused'&&prev=='play')put();
 prev=mode}
/* ---- copying to the private repository ---- */
const api=async(net,path,o={})=>{const r=await fetch('https://api.github.com/repos/'+net.repo+path,{cache:'no-store',...o,headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+net.token}});return r};
const why=s=>s==401?'GitHub did not accept the token. It may have expired.':s==403?'The token needs Contents set to Read and write.':s==404?'GitHub can’t find that repository with this token.':'GitHub answered with error '+s+'.';
let busy=false;
async function sync(force){const net=get(NET),l=load();if(!net||busy||(!force&&l.sent==l.rev))return;busy=true;let err='';
 try{const path='/contents/plays-'+l.id+'.json',{rev,sent,...out}=l,text=JSON.stringify(out,null,1),content=btoa(unescape(encodeURIComponent(text)));
  for(let i=0;i<2;i++){const g=await api(net,path);if(!g.ok&&g.status!=404){err=why(g.status);break}const sha=g.ok?(await g.json()).sha:undefined;
   const r=await api(net,path,{method:'PUT',body:JSON.stringify({message:'Plank play history',content,sha})});if(r.ok){err='';const n=load();n.sent=rev;set(LOG,n);break}err=why(r.status);if(r.status!=409)break}
 }catch{err='No connection. It will try again next time you open the games.'}
 busy=false;const n=get(NET);if(n&&n.token==net.token)set(NET,{...n,err,ok:err?n.ok:Date.now()});return err}
async function connect(repo,token){repo=repo.trim().replace(/^https:\/\/github\.com\//,'').replace(/(\.git)?\/?$/,'');token=token.trim();if(!/^[\w.-]+\/[\w.-]+$/.test(repo))return'Write the repository as owner/name.';if(!token)return'Paste the token first.';
 let r;try{r=await api({repo,token},'')}catch{return'No connection to GitHub.'}if(!r.ok)return why(r.status);if(!(await r.json()).private)return'That repository is public. Make it private first.';
 set(NET,{repo,token});const e=await sync(true);if(e)try{localStorage.removeItem(NET)}catch{}return e}
const disconnect=()=>{try{localStorage.removeItem(NET)}catch{}};
load();
if(game&&!window.__BOT&&!window.__CAP){setInterval(look,250);addEventListener('pagehide',()=>{look();put()});document.addEventListener('visibilitychange',()=>{if(document.hidden){look();put()}})}
sync();
return{load,sync,connect,disconnect,net:()=>get(NET)}})();
