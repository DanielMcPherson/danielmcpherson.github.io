# Plank games: start here

Small games Daniel plays on his phone while holding a forearm plank on a tilting board. The phone sits in the board; leaning the body steers. A new game is made about once a week. This folder is the workshop; `../plank/` is the live site it builds: https://danielmcpherson.github.io/plank/

Read this file, then `IDEAS.md` (what to make) and `LOG.md` (what exists and what went wrong before).

## The assignment

Make him want to get on the board tomorrow morning. His own fun comes first; nothing here is a product.

- **One sentence of rules, fun within five seconds.** He is mid-plank and can't read or think hard.
- **Hands-free.** After Start, everything is lean left, right, forward, back. No taps, no buttons, no aiming at small things.
- **Continuous.** Mistakes are funny and cost a little. Nothing ends the run except him putting the board down.
- **Plan for 2 to 3 minutes,** still interesting at 5. When the plank goal is reached, something surprising starts and pulls him through another 15 to 30 seconds. He liked this in Plank the Halls more than anything else.
- **A reason to come back:** a saved world, collections, unlocks, recurring characters. Progress must survive closing the page.
- **Depth from content, humor and discovery,** not from complicated controls.
- **Each game its own look and feel.** Choose a distinct setting, palette, typeface and sound. Don't reskin the last one.
- Ideas here are suggestions. Use your own judgment and put your own spin on them.

## Rules

- This repository is public. Only commit art, fonts and sound you made or that are free to redistribute (OFL fonts, for example). Never commit purchased assets, and no personal details.
- Never use known characters or brands.
- Don't change published games while adding a new one, and don't change `shared/plank-core.js` in a way that breaks them. If it must change, playtest every game that uses it.
- Everything runs offline from local files: no CDN links.

## Making a game

1. Make `games/<name>/` with `index.html` and `game.js`. Start from the newest game's `index.html`; keep the ids and the menu, setup, paused and done panels, because the engine and the site build need them. Fonts go in the same folder (woff2). `three.min.js` (r160) and `plank-core.js` are copied in from `shared/` when `index.html` loads them.
2. `PlankCore({key, goals, onStart, onFrame, onPause, onFinish, bars, fx})` handles tilt, calibration, countdown, settings, sound, saving, pausing and noticing the board was put down. Read `C.x` and `C.y`: -1 to 1, forward is positive. Use a new `key` for each game. `games/crabzilla` and `games/moonshiner` are the examples to copy; Plank the Halls came before the engine.
3. Include a bot that plays when `window.__BOT` is set, and expose `window.__g={C,sim,draw,...}`. The tools depend on both.
4. Test: `python3 tools/playtest.py <name>`. Every line must say ok. Then **look at the pictures**: is the player easy to see, is the text readable at arm's length, does it look good?
5. Film: `python3 tools/film.py <name> 0-13 57-66 113-133`, about 60 seconds of the best parts including the surprise after the goal. He watches this first to decide whether to play. Check a few stills and that there is sound.
6. Publish: add the game at the top of `page/games.js`, add an 880x520 picture as `page/<name>.jpg`, run `python3 build.py`, open `../plank/index.html` through a local web server and start each game, then commit and push to `master`. The site updates within a few minutes.
7. Add an entry to `LOG.md` and cross the idea off in `IDEAS.md`, in the same commit.

Keep it light: aim for under 200 draw calls and 200,000 triangles, and add instanced meshes for anything repeated. It runs on an Android phone in Chrome.

## Tools

`pip install playwright` and a Chromium, plus ffmpeg. The tools draw in software, so filming takes several minutes; run one at a time. Tilt only works on an `https` page in Chrome, not in a downloaded file or inside another app.
