# Douze (Skip-Bo style): where the work stands

Branch `claude/project-thread-kpm1su`, started from main 7c8b6a2. **Jay has not approved publishing.** The way back is 7c8b6a2, or the last commit of main before the merge.

## Jay's decisions
- Table mode: shared piles and every player's piles on the iPad, the secret hand on each player's phone, sideways or upright. Touch a card, then a pile on the iPad.
- Mode without phones or Internet: pass the iPad, the hand shows only on your turn.
- The player to move is big, the others compact. Paper cards of Sept, green back, dark felt, cards always straight.
- 10, 20 or 30 cards to empty, 20 by default. One card sound, always the same, in step with the movement.
- French, "vous", simple words. No dots or lights showing where a card may go, no confirm button.

## Done
Both modes, robots (two levels), menu, saved game, codes to scan, lost phone, home page line, card and icon, offline list.
- `layout.js` places everything and is tested for overlaps on nine iPad sizes and three phones. `app.js` is the screen, `table.js` and `phone.js` the phones, `server/relay.js` sends a hand to one phone only (`to`).
- With one person, or without a server, there are no phones. One person alone always sees their hand.

## Tested
- `npm test`. Whole games with simulated touches on the test address: 3 people with phones, 2 people and 2 robots with phones, 3 people and 1 robot without phones and without a server. Every message to a phone was checked: only its own hand.
- A phone that goes out (its code comes back after 5 seconds), and the iPad opened again in the middle of a turn.
- The real `server/worker.js` in Node with real WebSockets: presence, secret hands, return.

## Not tested
Real phones and a real iPad, Safari, the sound by ear, the live connection at the test address (the browser used there cannot open WebSockets).

## The bench
`tools/douze/`: copy `banc.html`, `banc-page.html`, `banc-page.js` and `banc-art.html` to `douze/`, and `server/relay.js` to `douze/banc-relay.js`, push, then open `douze/banc?n=3&fast=8` at the test address. `mode=pass`, `bots=`, `ipad=834x1194`, `moves=`, `held`, `codes`, `menu`, `perte` (lost phone), `offline`. Remove them from `douze/` before delivery. `banc-art?q=carte` and `?q=icone` draw the pictures of the home page.

## Merging with Sept
Both branches add a name to the same line of `wrangler.jsonc` and of `tests/offline.test.js`: keep both names. `js/cards.js` and `css/cards.css` are the same file on both branches.
