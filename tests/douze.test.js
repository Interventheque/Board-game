import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../douze/js/rules.js';
import { botMove } from '../douze/js/bot.js';
const seeded = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const all = s => [...s.deck, ...s.aside, ...s.piles.flat(), ...s.players.flatMap(p => [...p.stock, ...p.hand, ...p.rows.flat()])];

test('a new game: 162 cards, the chosen number to empty, five in hand for the first player', () => {
  const s = R.newGame([{}, {}, {}], 20, 1, seeded(1)); assert.equal(all(s).length, 162); assert.ok(s.players.every(p => p.stock.length === 20));
  assert.deepEqual(s.players.map(p => p.hand.length), [0, 5, 0]);
});
test('a pile goes up by one, a joker takes any place, and twelve clears it', () => {
  const s = R.newGame([{}, {}], 10, 0, seeded(2)), p = s.players[0]; p.hand = [1, 3, 0, 7, 8]; s.piles = [[], [1, 2], [], []];
  assert.ok(!R.can(s, { k: 'hand', i: 1 }, 0)); assert.equal(R.play(s, { k: 'hand', i: 3 }, 0), null);
  R.play(s, { k: 'hand', i: 1 }, 1); R.play(s, { k: 'hand', i: 1 }, 1); assert.equal(R.needs(s, 1), 5); assert.deepEqual(p.hand, [1, 7, 8]);
  s.piles[2] = Array(11).fill(0); p.rows[0] = [12]; const r = R.play(s, { k: 'row', i: 0 }, 2); assert.ok(r.full); assert.equal(s.piles[2].length, 0); assert.equal(s.aside.length, 12);
});
test('an empty hand is filled at once, and a discard ends the turn', () => {
  const s = R.newGame([{}, {}], 10, 0, seeded(3)), p = s.players[0]; p.hand = [1]; assert.equal(R.play(s, { k: 'hand', i: 0 }, 0).drawn, 5); assert.equal(s.turn, 0);
  assert.ok(R.discard(s, 2, 3)); assert.equal(p.rows[3].length, 1); assert.equal(s.turn, 1); assert.equal(R.draw(s), 5);
});
test('the last card to empty wins', () => { const s = R.newGame([{}, {}], 10, 0, seeded(4)); s.players[0].stock = [1]; R.play(s, { k: 'stock' }, 0); assert.ok(s.over); assert.equal(s.winner, 0); });
test('robots finish their games, no card is lost, and the normal one is the better', () => {
  let won = 0, turns = 0; const games = 120;
  for (let g = 0; g < games; g++) {
    const rnd = seeded(g), s = R.newGame([{ l: 'normal' }, { l: 'easy' }], 20, g % 2, rnd); let moves = 0;
    while (!s.over) { assert.ok(moves++ < 6000); const m = botMove(s, s.players[s.turn].l); if (m.pass) { assert.ok(R.pass(s)); if (!s.over) R.draw(s, rnd); } else if (m.from) assert.ok(R.play(s, m.from, m.pile, rnd)); else { assert.ok(R.discard(s, m.i, m.row)); turns++; R.draw(s, rnd); } }
    assert.equal(all(s).length, 162); won += s.winner === 0;
  }
  assert.ok(won > games * .7, `${won}`); console.log('normal wins', won, 'of', games, '· turns per player', Math.round(turns / games / 2));
});
