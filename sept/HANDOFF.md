# Sept: handoff (2027-01-01)

Card game in the style of Flip 7, with its own name, cards and art. On screen everything is in French. Delete this file before merging: the site serves every file of this folder.

## Done (branch `claude/project-thread-s3m3sn`, no pull request yet)
- `js/regles.js`: all the rules, without display. Loop: read `attente(s)`, then call `tirer`, `donner`, `arreter` or `mancheSuivante`. `tirer` returns `{ s, evt }`; `evt.type` says what to animate. The state is a plain object, to keep in localStorage (check it with `valable`).
- `js/robot.js`: one robot level, `continuer(s, j)` and `cible(s, j, carte)`.
- `tests/sept.test.js`: 9 tests, all pass, including 150 whole games between robots (about 5 rounds a game).
- `css/cards.css` and `js/cards.js` (root folders): the paper cards, shared with the game "Douze" (its back is green, Jay's choice). Keep them the same on both branches.
- `tools/sept/`: `page.html` is the source of the picture Jay saw, `table-ipad.webp` the picture, `shot.cjs` takes it. The seat layout has changed since (see below).

## Left
1. `index.html`, `manifest.json`, `css/sept.css`, `js/app.js`: the table. `memoire/` is the closest example (menu, names, saved game, dialogs).
2. Sounds (`js/son.js`). Nothing is in `sons/` yet.
3. New-game screen: 3 to 6 seats, each a person or a robot, game to 200 or 100.
4. `img/carte.webp` (1200 × 900) and `img/icone.png` (512 × 512); one line in `js/games.js`; the folder in `watch_dir` of `wrangler.jsonc`; the list of names in `tests/offline.test.js`; a line in `README.md`.
5. Tries in Chromium and in Safari's engine, then a pull request.

## Jay's decisions
- One iPad lying flat, works offline. Touch the deck to draw, touch your own row to stop. No other buttons.
- Cards: paper look with corner numbers, on a dark felt table. Cards are STRAIGHT, never tilted. Backs: a drawn symbol and no text (seven-pointed star for Sept).
- Layout: only the player to move is big, with room for seven cards. The others overlap their cards like a hand, corner numbers showing, in about half the space. A row grows back when something happens to it (freeze, three cards). No empty places drawn; a small "4/7" beside the name and the score.
- Special cards: +2 +4 +6 +8 +10 x2 and the heart are small, above the numbers. For Gel, Trois cartes and a second heart, the players who can receive it light up and you touch one.
- One real card sound, always the same, SYNCHRONIZED with the animation. Small extra sounds for the heart breaking and for reaching seven. Jay finds mixed or filtered sounds fake: use plain recordings.
- Updates go live in blocks, one merge, only when Jay says so. Publishing Sept is NOT approved yet.

## Ideas ready to use (Claude's, not discussed with Jay)
- Card sound: `memoire/sons/tourne.mp3`, with the way `memoire/js/son.js` puts its loudest moment on the landing. Seven: `quatre-en-ligne/sons/gagne.mp3`. Heart: "Glass Break" by unfa, CC0 (freesound 221528); the copy inside npm `@glassware/sounds-glass` is filtered.
- Seats, clockwise: bottom, left, top, right; with 5 or 6, two on each long side.
- Three cards: the draws follow each other by themselves. Next round: touch the deck.
- Do not use CSS `preserve-3d` (cards vanished in Safari's engine): change the face when the card stands on its edge, as in `memoire/js/app.js`.
- Import `js/fullscreen.js`, which also blocks the zoom, and use `js/volume.js` for the volume.
