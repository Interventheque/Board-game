# Menteur (Perudo style): where the work stands

Made on the branch `claude/menteur`. On January 1, 2027, Jay wrote: "Publish them when your testing is done". The way back is the last commit of main before this game's merge (b5847b7, or the Uno style game if it came first).

## Jay's decisions
- Dice secret on each phone, the count on the iPad. Jay found the centre of the iPad crowded, so with phones the bid is made on the player's own phone, and the iPad shows only the last bid, whose turn it is and the dice in play. On the phone and without phones, in two moments: raise or doubt, then the number and how many. Classic rules by default; two options when the game is created: "Exact !" and showing dice to roll the others again.
- One dice colour per player, a wooden table and leather cups.
- "Menteur" is a working name. To change it: `js/games.js`, `menteur/index.html`, `menteur/manifest.json`, the titles in `app.js`, `tests/offline.test.js`.
- Like the other games: French, our own art, one real dice sound in step with the cups, volumes, offline from the menu, no zoom.

## Choices made here
- The star is the 1, a joker. The number never goes down when the dice go up. "Exact !" is said on one's own turn. Every time someone falls to one die, the next round is without joker.
- Six phones at most: `server/relay.js` now makes six keys instead of four.
- `js/dice.js` can draw a star on the 1 (`star: true`), with a second program (`STARRED`), so the dice of Conquête keep theirs.

## Tested, and not
- Whole games on the bench without error: 1 to 6 people, robots, with phones and without, with and without the two options, short phones, a lost phone. Every secret message was checked: a phone gets only its own dice.
- The browser used for the tests has no WebGL and no WebSockets. The throw was checked with `faux-gl.js`, which does the sums of the shader in JavaScript; the star's shader itself has never been compiled. If it fails, the dice appear without rolling. To try on real devices: the roll, the sounds, joining with a phone, airplane mode.

## The bench
`tools/menteur/`: copy its `.html` and `.js` files to `menteur/`, and `server/relay.js` to `menteur/banc-relay.js`, push, then open `menteur/banc?n=3&fast=8` at the test address. `mode=pass`, `bots=`, `exact`, `reroll`, `ipad=834x1194`, `moves=`, `stop=bid|keep|rolled|doubt|shout|verdict|pass`, `codes`, `menu`, `rules`, `perte` (lost phone), `offline`, `vide` (only the result), `gros` (one phone, large), `court` (short phones), `fast=0.1` (slow motion). `menteur/banc-des?t=430` stops a throw after 430 ms, above the pictures that take its place; `k=` colour, `s` other numbers. Remove them from `menteur/` before delivery.
