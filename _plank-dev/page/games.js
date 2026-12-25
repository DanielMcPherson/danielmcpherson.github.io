/* One entry per game, newest first. dir is the folder and the picture name (dir.jpg). mine shows the player's own progress. */
const GAMES=[
 {dir:'crabzilla',name:'Crabzilla',line:'Eat the city. Keep growing tomorrow.',mine:(get,t)=>{const s=get('crab.save');return s&&s.runs?`${(s.troph||[]).length} of 15 trophies. Longest plank ${t(s.long)}`:''}},
 {dir:'plank-the-halls',name:'Plank the Halls',line:'Fly the sleigh. Drop the presents.',mine:(get,t)=>{const b=get('pth.best');return b&&b.t?`Longest plank ${t(b.t)}. Top score ${b.s.toLocaleString('en-US')}`:''}},
];
