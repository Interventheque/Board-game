# Cuatro (Uno style): where the work stands

Published on January 1, 2027, when Jay said "Publish them when your testing is done". The way back is main 3c5471a. Jay chose the name, "Cuatro"; the address stays `quatre/`. To change it: `NAME` and `CALL` in `quatre/js/look.js`, the titles in `quatre/index.html` and `quatre/manifest.json`, the line in `js/games.js` and `tests/offline.test.js`.

## Jay's decisions (January 1, 2027)
- Four versions, chosen when the game is created: classic, house rules (three switches), deadly (who cannot play is out), teams (two against two).
- The hand on the phone, the pile on the iPad. Fully coloured cards in the usual red, yellow, green and blue, without shapes. The shapes (flame, sun, leaf, moon) are an option, off at first, when a game is created and in the menu; the back keeps them.
- The back: the big tilted tile, kept whole. No word on it.
- "Make sure the symbols are clear", on the special cards: somebody who has never played should see what they do.
- From Siete and Doce, taken as the standard here too: paper, straight cards on dark felt, the player to move big, one card sound in step with the movement, no dots or lights showing what may be played, offline from the menu.

## Choices made here, which Jay may change
- There is one pile, so a card touched on the phone goes to it at once. Only a joker (colour), a 7 (who) and a trade ask something more.
- A +4 is refused when the hand holds the current colour, so there is no bluff and no challenge.
- A round begins on a number. Out of turn, only the same card with a colour; not when the iPad is passed around.
- The word at one card is "Carte !". The others may notice it is missing after 1.3 seconds, until the next player moves: two cards.
- Deadly: +2 and +4 still give cards; nobody takes one otherwise. Teams: the deck of 112 is our own mix, because the rules sheet does not give its details (16 numbers with the trade sign, 4 relay jokers, 4 team +2 jokers).

## The files
`rules.js` has every version in one place: `KINDS` (what a card does), `deck()`, `VERSIONS` (`options`: switches, `always`: rules of that version, `players`). `bot.js`, `layout.js` (places and `fan()`, tested on nine iPad sizes and three phones), `look.js` (cards), `words.js`, `app.js` (iPad), `phone.js`. The room and the codes are those of Doce (`douze/`): `douze/js/table.js` takes the room name and the page as an option, Doce itself is unchanged. `server/relay.js` sends a hand to one phone only.

## The bench
`tools/quatre/poser.sh` puts it in `quatre/`, `tools/quatre/poser.sh retirer` takes it away before delivery. At the test address: `quatre/banc?n=3&v=maison&fast=8`, with the options listed in `banc.html`; `muet` shows only the result. `banc-art?q=choix`, `equipes`, `carte`, `icone` draw pictures.
