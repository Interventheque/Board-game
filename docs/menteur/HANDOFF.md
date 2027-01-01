# Menteur (Perudo style): where the work stands

Branch `claude/menteur`, started from main 765c12c. **Jay has not approved publishing.** The way back is the last commit of main before the merge.

## Jay's decisions
- Dice secret on each phone, bids and the count on the iPad. Classic rules by default; two options when the game is created: "Exact !" and showing dice to roll the others again.
- One dice colour per player, a wooden table and leather cups.
- "Menteur" is a working name. To change it: `js/games.js`, `menteur/index.html`, `menteur/manifest.json`, the titles in `app.js`, `tests/offline.test.js`.
- Like the other games: French, our own art, one real dice sound in step with the cups, volumes, offline from the menu, no zoom.

## Choices made here
- The star is the 1, a joker. The number never goes down when the dice go up. "Exact !" is said on one's own turn. Every time someone falls to one die, the next round is without joker.
- Six phones at most: `server/relay.js` now makes six keys instead of four.
- `js/dice.js` can draw a star on the 1 (`star: true`), off for Conquête.

## The bench
`tools/menteur/`: copy `banc.html`, `banc-page.html` and `banc-page.js` to `menteur/`, and `server/relay.js` to `menteur/banc-relay.js`, push, then open `menteur/banc?n=3&fast=8` at the test address. `mode=pass`, `bots=`, `exact`, `reroll`, `ipad=834x1194`, `moves=`, `stop=bid|keep|rolled|doubt|shout|verdict|pass`, `codes`, `menu`, `rules`, `perte` (lost phone), `offline`, `vide` (only the result). Remove them from `menteur/` before delivery.
