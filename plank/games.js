/* One entry per game, newest first. dir is the folder and the picture name (dir.jpg). mine shows the player's own progress. */
const GAMES=[
 {dir:'fringe-club-unlicensed',name:'Fringe Club: Unlicensed',line:'Cut hair by leaning. What license?',mine:(get,t)=>{const s=get('unlic.save');return s&&s.runs?`${s.visits} ${s.visits==1?'haircut':'haircuts'}. Longest plank ${t(s.long)}`:''}},
 {dir:'moonshiner',name:'Moonshiner',line:'Haul the jars. Mind the sheriff.',mine:(get,t)=>{const s=get('moon.save');return s&&s.runs?`$${s.cash} earned. Longest plank ${t(s.long)}`:''}},
 {dir:'sore-losers',name:'Sore Losers',line:'Air hockey. They take it badly.',mine:(get,t)=>{const s=get('sore.save');return s&&s.runs?`${(s.beat||[]).filter(Boolean).length} of 10 on the wall. Longest plank ${t(s.long)}`:''}},
 {dir:'crabzilla',name:'Crabzilla',line:'Eat the city. Keep growing tomorrow.',mine:(get,t)=>{const s=get('crab.save');return s&&s.runs?`${(s.troph||[]).length} of 15 trophies. Longest plank ${t(s.long)}`:''}},
 {dir:'plank-the-halls',name:'Plank the Halls',line:'Fly the sleigh. Drop the presents.',mine:(get,t)=>{const b=get('pth.best');return b&&b.t?`Longest plank ${t(b.t)}. Top score ${b.s.toLocaleString('en-US')}`:''}},
];
