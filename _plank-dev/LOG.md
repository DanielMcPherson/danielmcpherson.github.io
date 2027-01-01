# Log, newest first

## Fringe Club: Unlicensed (2027-01-01, published)
Movement: slow circles, with off-center holds and level rests.
Lean to move clippers, scissors, dye and water over a client's head while the chair turns by itself; level lifts the tool off. No score: the clients' faces and remarks are the reward. Each haircut, a photo and the odd tips are kept, and clients come back with the hair he gave them, a little grown out. After the goal there are several strange appointments in a row (not told to Daniel).
It wraps the real Fringe Club salon engine (private repository `fringe-club`, branch `reaction-review`). Our part is `unlicensed.js` and `index.html`; `game.js`, `expressions.js`, `moments.js`, `tools.js`, `haircuts.js`, `score.js` and the `.mjs` files are copied from there, with model loading changed in `maya.mjs` and one line in `GLTFLoader.mjs`. Models are `artwork/<name>-face.json`: the game's GLB with smaller textures, as base64. Don't add FBX or Blender files.
First kept as a private artifact because of a rule against paid assets; Daniel dropped that rule the same day.
Daniel played it (2027-01-01): "funny", lots of funny lines, laughed out loud at the mustache. It was not immediately clear how to play; he worked out that the tool should stay in the moving circle until it fills. Fixed the same day: dots lead from the tool to the ring, the ring fills visibly, the label on screen says what to do until three rings are filled, and the menu and countdown say it too. New save field `rings`.
Lessons: it loads its models with fetch, so `tools/playtest.py` (file://) can't run it; test through a local web server. `__CAP` runs it on its own clock and `__SKIP` skips drawing for speed, which leaves false white balloons after a wash in pictures. The engine has global names such as `tilt` and `pointer`, so test code must not reuse them. Its judge calls nearly every plank haircut botched, so our own kinder measure decides her reaction.
Big models are left out of the offline copy in `build.py`; each is saved the first time it is played.

## Moonshiner update (2026-12-31 to 2027-01-01, published 2027-01-01)
Movement unchanged: following a line, with slow sweeps on the new night roads.
Not told to Daniel; these are surprises.
- **The light has a driver.** After two touches, or about 17 seconds of trying, it turns onto a road of its own. Six parts in `TALE` (words, colors, road) and `ENDS` (the short staged scene that closes each), told in order across planks and chained in one plank for as long as he holds: about 35 s of road, 7 to 10 s of scene, then the light again. After part 6 the last road keeps coming back with changes, mixed with the older ones. Lanterns mark a gentle sweep and play a tune. Keepsakes, a lamp on the truck and a mark in the night sky stay.
- **Forks matter.** Eight roads in `ROADS`, each with its own land (`LAND`, `TINT`, `WILD`), scenery (`DRESS`) and things to bump. Signs name the road and the landmark. Roads he has not driven come first; four open by doing favors.
- **Favors.** A choice on the start screen, with the first already picked, so Start still just works. Six in `FAVS`. They ride along with the usual delivery and change the truck, and one changes the music.
- Six new customers (`FOLK2`, taking turns with the old ten), more radio, rhyming roadside signs, ramps.
Save: new fields `nell stars favs roads r0 fav rhyme`, all with defaults; old saves checked.
Testing: `__CH=0..5` forces a part, `__FAV='hens'` a favor.
Lessons: additive see-through models burn out to white near the camera; normal blending reads better. Film scenes need the leading truck off to one side or it hides everything. localStorage can come back empty after a reload from `file://` in the test browser (also loses saves planted by the test); check saves over http.
Ideas left: more favors and roads, more ways to lose the sheriff (a parade, a drive-in movie), the county remembering favors, people from favors turning up later.
The play history repository could not be opened by this run.

## Sound fix (2026-12-30)
Crabzilla once started silent on his phone; he quit and started again. Cause not confirmed, but the games asked for sound only once, at Start. They now ask again every 0.7 s during the countdown and play. A silent start can also leave a few seconds in the play log; `tools/plays.py` ignores anything under 15 seconds.

## Moonshiner: ways to lose the sheriff (2026-12-30, asked for by Daniel between releases)
Not the weekly release: the January 1 Moonshiner update still goes ahead, on top of this.
He loved the line about beating the train but never saw it, because it crossed behind him. The end of the chase is now staged: the truck drives itself for about 7 seconds while a film camera watches, partly in slow motion, then he gets the wheel back and the light appears as before. Five endings: `train`, `creek`, `hay`, `balloon`, `ham`. The train comes first, then ones he has not seen, then any but the last one. New save fields `ways` and `lastWay`; the menu and end screen count them.
He was told about the train only. Don't list the others to him; they are surprises.
To add another: one entry in `WAYS` in `game.js` (see the comment there). Set `window.__WAY='creek'` to force one while testing.
Lessons: his phone is upright in the board, so film along the road, not across it; a wide side view crops everything. Light the scene from the camera's side, or things look grey at night. Put "Lost him!" high on the screen, off the action. Keep the road behind the truck while a scene is showing.

## Fixes after Daniel played (2026-12-25)
- All games: a single touch paused the game, most likely a drop of sweat mid-plank. Pausing now takes a double tap in one place.
- All games: the "board was put down" check fired after 3 seconds of steady tilt or 0.8 s of extreme lean, so hard leaning could end a plank. It now needs 12 seconds of stillness or 2.5 s past 40 degrees. The playtest checks for this.
- Sore Losers: the puck was untouchable while it dropped, so his mallet ended up in front of it and he knocked it into his own goal. Now it lands beyond his reach, is live at once, and a freshly dropped puck that ends up behind the mallet hops to the front. Once it has been hit, own goals are possible, which he wants. Opponents have no score, so he can't lose. Every 30 seconds held is cheered.
- Crabzilla: small food was only near the start, and walking straight inland starved the crab for 141 of 150 seconds. Food of every size now appears wherever the crab goes, and the land has no edge.

## Sore Losers (2026-12-25, published)
Movement: quick shifts.
Air hockey in a 1970s rec room. Lean places the mallet directly; level is home. Ten opponents fall apart a stage per goal, and their portraits hang on the wall. Tickets win mallets; a house rule changes daily after the first run. After the goal: the lights go out for 30 seconds of neon pucks (again every 75 seconds in overtime).
Lessons: opponents that track the puck honestly saved everything (0 goals in 2 minutes), so each shot now rolls for a wrong-way dive that gets likelier as the rally goes on: about 4 or 5 opponents in 2 minutes. A puck could sit behind an idle player for a minute, so slow pucks hop back to the middle. Test with an idle and a clumsy player as well as the bot.

## Moonshiner (built 2026-12-24, published 2026-12-25)
Movement: following a line.
Lean to drive a 1940s pickup of moonshine through the Blue Ridge at sunset; mailboxes, forks, landmarks. After the goal: a sheriff chase. Saves cash, truck upgrades, postcards.
Daniel played it on the board: "lots of fun", more fun than the commercial plank app he uses. This and Plank the Halls are his favorites so far: both are about steering forward through a world.
His favorite so far (2026-12-27). What he likes: the truck flying through the air as it banks off curves; funny moments sprinkled all through (running commentary, the details of each delivery, reactions when he bumps into things); and good extra material that tempts him to keep going after the goal. He has outrun the sheriff and chased the light, and wondered whether anything comes after it. Nothing does yet.
Lessons: a frame time of zero turned the menu black (divide by zero). A covered bridge and a train blocked the camera. The sheriff was behind the player and unseen until a rear-view mirror was added.

## Crabzilla (2026-12-24, published)
Movement: free steering in all directions.
A growing crab eats a city, saved between mornings, with a rival chef and 15 trophies.
Lessons: growth was far too fast at first; tune it over several simulated days, not one. The bot got stuck on obstacles until sliding was added. Draw only what is near. Don't let the menu demo earn trophies.

## Plank the Halls (2026-12-24, published)
Movement: following a line.
Fly a sleigh, drop presents down chimneys. After the goal: a 30 second dash to the North Pole.
Daniel played it on the board: "worked great", "fun to play". He liked the handling and the surprise after the goal.
