# Plank games: start here

Small games Daniel plays on his phone while holding a forearm plank on a tilting board. The phone sits in the board; leaning the body steers. Once a week there is one new thing: a new game or an update to one he keeps playing. This folder is the workshop; `../plank/` is the live site it builds: https://danielmcpherson.github.io/plank/

Read this file, then `IDEAS.md` (what to make) and `LOG.md` (what exists and what went wrong before).

## The assignment

Make him want to get on the board tomorrow morning, and keep him holding the plank today. The plank is the point and the game is there to make it entertaining; it does not have to stand up as a game without the plank. His own fun comes first; nothing here is a product.

- **One sentence of rules, fun within five seconds.** He is mid-plank and can't read or think hard.
- **Hands-free.** After Start, everything is lean left, right, forward, back. No taps, no buttons, no aiming at small things.
- **Continuous.** Mistakes are funny and cost a little. **Nothing ends or interrupts the run except him putting the board down or double-tapping.** Sweat drips on the phone and counts as a touch, so a single tap must do nothing. No losing, no opponent winning on points, no game over, no starting again. Reward and cheer the time held.
- **Plan for 2 to 3 minutes,** still interesting at 5. When the plank goal is reached, something surprising starts and pulls him through another 15 to 30 seconds. He liked this in Plank the Halls more than anything else.
- **A reason to come back:** a saved world, collections, unlocks, recurring characters. Progress must survive closing the page.
- **Depth from content, humor and discovery,** not from complicated controls.
- **Each game its own look and feel.** Choose a distinct setting, palette, typeface and sound. Don't reskin the last one.
- Ideas here are suggestions. Use your own judgment and put your own spin on them.

## Each week: a new game or an update

One thing a week, not both. More than that is overwhelming and leaves him no time to play and explore what he has. (Daniel can ask for both in a particular week; the scheduled task says so when he does.)

- **Roughly alternate.** Look at the dated entries in `LOG.md`: after a week with a new game, lean toward an update, and after an update, a new game. This is a default, not a rule. Skip an update if no game has earned one.
- **Which game to update:** one he has been playing a lot lately and has likely seen most of. Moonshiner is his favorite and the first choice when the play history says little. Don't update the same game twice in a row unless he asks.
- "Never clone the most played game" is about new games. Updating that game itself is welcome.

**An update adds; it never replaces.** Daniel's words, in short: new material added to the game he has, without losing progress or anything he currently enjoys. Extend the existing world before offering a separate second one. Everything he could do, see or had unlocked before the update must still be there after it. If something old has to change to make room, leave it alone and add beside it.

What makes a good update:
- **Real new material:** places, routes, missions, characters, dialogue, reactions, and more to discover after the goal. Not just new numbers or colors.
- **He should meet something new in the first planks after it,** with more left to find over the next week or two.
- **Keep what he likes:** the handling, controls and overall feel stay as they are.
- **Never lose his progress.** Keep the same `key` and every saved field; add new fields with defaults. Test by loading a save from the old version, partly progressed, and checking that everything carries over (in Crabzilla: the crab's size, cities opened, trophies; in Moonshiner: cash, truck, postcards).
- Stretches that ask for a different movement are welcome as contrast (next sections). The rule about a new main pattern applies to new games only.
- Change only the game being updated. Playtest it like a new one, including past the goal to at least 5 minutes.

### Two kinds of pull

Every game and update should have both (Daniel's own way of putting it):
- **Come back over several days:** something that grows and is kept, like leveling up the crab, opening roads or finishing missions.
- **Thirty more seconds:** small temptations while he is on the board: finish this bonus mission, see what happens next. The police chase and then the light in Moonshiner kept him planking at least another minute. Chain several, each starting as the last one ends, so there is always one more thing just ahead.

As of 2026-12-27 he says exploring these games has him using the board more often and for longer than the commercial ones did. Finding out what is in there is a big part of it: keep things to discover.

## What he actually plays

`page/plays.js` is added to every published game by `build.py`. It watches `window.__g.C` and logs each plank: game, start, seconds, goal, and whether he was on the board. He sees it on `plays.html`. If he has connected it, the log is also copied to his **private** repository `DanielMcPherson/plank-plays`. Clone that and run `python3 tools/plays.py <clone>` before choosing what to make. If the repository is missing, empty or can't be reached, carry on without it.

How to use it (Daniel's own instruction: get a general idea of the themes and styles of play that motivate him, never clone the most played game, and keep coming up with new ideas):
- Time held past the goal and coming back on other days say the most. Total time favors older games, and every new game gets a novelty play or two, so compare fairly.
- Take away qualities, not games: "a place that changes as he goes", "characters who react", "a surprise at the end". Put them in a new setting with a new thing to do.
- A new idea with a new body challenge (next section) beats a safe one. If the history and variety pull apart, choose variety.
- A few planks prove little. Until there are about 15 across 3 or more games, treat it as a hint. Roughly one game in four should ignore it entirely.
- A pattern he plays less may just be harder. Don't drop it; make it more fun.
- Note in `LOG.md` how the numbers shaped the choice in general words only ("steering games hold him longest"). Never copy the log, dates or times into this public repository.

## How his body should move

Choose the movement first, then the game that makes it natural. Each game has one main pattern and usually a second one for contrast. **The main pattern must differ from the last two games in `LOG.md`**, and all of them should come around over time. Write the pattern in the game's log entry.

| Pattern | What he does | Game verbs that ask for it |
|---|---|---|
| Steady hold | Level and still for 5 to 10 seconds, then a break | winch, balance, aim, photograph, sneak, pour |
| Off-center hold | Part lean to a side, front, back or corner, held 5 to 8 seconds | beam, pull, bank a long turn, shield, fill |
| Slow circles | Smooth rounds, 4 to 6 seconds each, both directions | stir, wind, orbit, polish, spin up |
| Slow sweeps | Side to side or front to back, 3 to 5 seconds each way | paint, mow, swing, row, scan |
| Diagonals | Corner to corner, figure eights | weave, lace, carve, skate |
| Steady against a push | The game drifts or gusts; he answers with small corrections | wind, waves, a wobbling load |
| Following a line | Continuous gentle steering | drive, fly |
| Quick shifts | Fast changes of side. Use as short spice, not the main thing | dodge, hit |

Rules for all of them:
- **Smooth earns more than fast.** Never reward jerking, shaking or slamming the board to its stop. Useful targets sit between 30% and 80% of full lean.
- **Alternate effort and ease.** After a hold or a hard stretch, give 5 to 10 seconds of easy, near-level play.
- **Balance the sides.** Over two minutes, left and right (and both circle directions) should come out about even. Check this in the bot run.
- **Holds build in small wins.** Show the hold filling up. A slip slows or drains it a little and never resets it.
- **A tilted hold must stay under 10 seconds.** The engine takes 12 seconds of tilted, near-perfect stillness as the board having been put down.
- **Get easier to steer as he tires.** Form fades late in a plank, so the surprise after the goal should be exciting but need only gentle movement.
- **The board can't see his hips.** Don't claim to judge form. A rare, friendly line in the game's own voice ("hips level, breathe") is fine. Never push him to go on or scold him for stopping.

Why (checked December 2026; mostly small lab studies of muscle activity, so a guide and not proof of results):
- Slow circles on a ball ("stir the pot") reached very high activity in the front and side abdominals: https://pubmed.ncbi.nlm.nih.gov/28922049/
- Unstable surfaces raise core muscle activity moderately: https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11055131/
- Isometric training built more core stiffness than dynamic training (Lee and McGill 2015), and McGill favors repeated holds of about 10 seconds.
- Upper-back posture shifts and the front abdominals tire by the end of a long plank: https://bmcsportsscimedrehabil.biomedcentral.com/counter/pdf/10.1186/s13102-023-00668-6.pdf
- The rest periods, angles, timings of sweeps and balance rule are our own judgment from these. Adjust them if he says something feels wrong.

## Rules

- This repository is public. Commit art, fonts and sound you made or that are free to redistribute (OFL fonts, for example). **Assets Daniel paid for may be used in games and published in them** (his decision, January 1, 2027), in the form the game loads, such as converted and compressed models. Never commit or publish the original asset files themselves: no FBX files, Blender scenes or other source files. No personal details.
- Never use known characters or brands.
- Don't change published games, except the one being updated that week, and don't change `shared/plank-core.js` in a way that breaks them. If it must change, playtest every game that uses it.
- Everything runs offline from local files: no CDN links.

## Making a game

1. Make `games/<name>/` with `index.html` and `game.js`. Start from the newest game's `index.html`; keep the ids and the menu, setup, paused and done panels, because the engine and the site build need them. Fonts go in the same folder (woff2). `three.min.js` (r160) and `plank-core.js` are copied in from `shared/` when `index.html` loads them.
2. `PlankCore({key, goals, onStart, onFrame, onPause, onFinish, bars, fx})` handles tilt, calibration, countdown, settings, sound, saving, pausing and noticing the board was put down. Read `C.x` and `C.y`: -1 to 1, forward is positive. Use a new `key` for each game. `games/crabzilla` and `games/moonshiner` are the examples to copy; Plank the Halls came before the engine.
3. Include a bot that plays when `window.__BOT` is set, and expose `window.__g={C,sim,draw,...}`. The tools depend on both.
4. Test: `python3 tools/playtest.py <name>`. Every line must say ok. Also try an idle player and a clumsy one, and one who only leans forward, not just the bot: that is how a puck stuck behind a still player, and a crab with nothing to eat, were found. The tool skips ahead between pictures without moving the camera, so if a picture looks wrong, check it in continuous play. Then **look at the pictures**: is the player easy to see, is the text readable at arm's length, does it look good?
5. No video. Daniel would rather play a new plank game and be surprised, so don't film it and don't give away the surprise after the goal when you tell him it is ready. (`tools/film.py` is there in case he asks for one.)
6. Publish: add the game at the top of `page/games.js`, add an 880x520 picture as `page/<name>.jpg`, run `python3 build.py`, open `../plank/index.html` through a local web server and start each game, then commit and push to `master`. The site updates within a few minutes. Check the live page; if it can't be opened from a scheduled run, use GitHub's record instead: `gh api repos/danielmcpherson/danielmcpherson.github.io/deployments?per_page=1` should show the pushed commit, and `.../deployments/<id>/statuses` should say success.
7. Add an entry to `LOG.md` and cross the idea off in `IDEAS.md`, in the same commit.

Keep it light: aim for under 200 draw calls and 200,000 triangles, and add instanced meshes for anything repeated. It runs on an Android phone in Chrome.

## Updating a game

Edit it in `games/<name>/`, then follow steps 3 to 6 above. It keeps its folder and address; move it to the top of `page/games.js` and refresh its picture only if it looks different now. Add a dated `LOG.md` entry titled `<Game> update`, saying what was added and which ideas are left. Tell him it is ready without giving away what is new.

## Tools

`pip install playwright` and a Chromium, plus ffmpeg only if filming. The tools draw in software and are slow; run one at a time. Tilt only works on an `https` page in Chrome, not in a downloaded file or inside another app.
