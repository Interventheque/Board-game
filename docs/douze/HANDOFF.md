# Douze (Skip-Bo style): handoff

Branch `claude/project-thread-kpm1su`, started from main (7c8b6a2). Do not merge: Jay has not approved publishing.

## Jay's decisions
- Table mode first: shared piles and every player's piles on the iPad, the secret hand on each player's phone, held sideways or upright as each one likes. Usually about 3 people play.
- After that, a mode without phones or Internet: pass the iPad, the hand shows only on your turn.
- The player to move is big, the others smaller, showing only their top cards. This is for the mode without phones; use it in table mode too where it makes the iPad less crowded.
- Same paper cards as the game Sept, GREEN back for Douze (done in js/cards.js; the picture still shows burgundy). Dark felt. Numbers in opposite corners. Cards stay straight.
- 10, 20 or 30 cards to empty, 20 by default.
- One real card sound, always the same, synchronized with the animation.
- The game is in French ("vous"), simple words. Jay's rule for other small games: no dots or lights showing where a card may go, no confirm button.
- The name "Douze" and the layout were shown to Jay, who asked only for the green back.

## Done
- `js/rules.js`, `js/bot.js` (easy and normal) and `tests/douze.test.js`: 5 tests pass (`node --test tests/douze.test.js`). 18 jokers, 144 numbers.
- `js/cards.js`, `css/cards.css`: cherry-picked from Sept's branch `claude/project-thread-s3m3sn`. Keep them identical there.

## Written but NEVER RUN
- `index.html`, `manifest.json`, `css/douze.css`, `js/main.js`.
- `js/phone.js`: the hand on a phone. `js/table.js`: room, QR codes, messages. `js/sound.js`: `lands(ms)` puts the loudest moment of the sound when the card lands. `js/look.js`: cards and player colours.
- `server/relay.js` and `js/link.js`: small addition, `whisper(to, m)` sends a hand to one phone only. Block-S uses the same relay: check that it still works.

## Left
1. `js/app.js`, the iPad's screen, does not exist, so the page opens empty. What the written files expect:
   - From `table.js`: `new Table(take, changed)`, then `tell({ [slot]: { n, name, colour, hand, on, pick, say } })`. `n` is `s.n`, `pick` the index of the chosen card of the hand; ignore a `take` whose `n` is old.
   - From `douze.css`: #stage with a short side of 820 scaled to the screen, one `.spot` of 690 x 180 per player (`.on` for the player to move), `.pile`, `.deck`, `#cover`, `.picked`, `.fly`.
   - Touch a card (hand on the phone; stock or row on the iPad), then a shared pile. A hand card on one of your own rows ends the turn.
   - Plan: fly the card first, then change the layout for the next player, then draw the new cards.
   - `block-s/js/app.js` is the model for the menu, sides, join screen, saved game, rotation and volumes.
2. Mode without phones, also used by one person against robots.
3. Home page line in `js/games.js`, `img/carte.webp` (1200 x 900), `img/icone.png` (512), `douze` in `watch_dir` of `wrangler.jsonc`, the list of names in `tests/offline.test.js`.
4. Try a whole game with a simulated iPad and phones, upright and sideways, also in Safari's engine, then the full tests.

Picture shown to Jay: `docs/douze/table.png`. Its source `docs/douze/table-source.cjs` reads the cards from a path outside the repository: point it to `js/cards.js` and `css/cards.css`.
