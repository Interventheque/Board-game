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

// The screen of the iPad: nothing covers anything else, in both directions, for every number of players.
import { stage, places, middle, passing, LONG, DEEP, MINI, DEEPER } from '../douze/js/layout.js';
const SCREENS = [[1194, 834], [834, 1194], [1024, 768], [768, 1024], [1366, 1024], [1024, 1366], [1180, 820], [1133, 744], [744, 1133]], PHONES = [[390, 844], [844, 390], [430, 932]];
const box = ({ x, y }, w, h, name) => ({ name, l: x - w / 2, r: x + w / 2, t: y - h / 2, b: y + h / 2 }), cardBox = (at, w, name, more = 0) => box(at, w, w * 1.4 + more, name);
function clear(list, W, H, note) { list.forEach((a, i) => { assert.ok(a.l >= 0 && a.t >= 0 && a.r <= W && a.b <= H, `${note}: ${a.name} leaves the screen ${JSON.stringify([a, W, H])}`); for (const b of list.slice(i + 1)) assert.ok(a.r <= b.l + .01 || b.r <= a.l + .01 || a.b <= b.t + .01 || b.b <= a.t + .01, `${note}: ${a.name} on ${b.name}`); }); }
test('with phones, the places, the piles and the menu never overlap', () => {
  for (const [w, h] of SCREENS) for (const sides of [['bas', 'haut'], ['gauche', 'droite'], ['bas', 'gauche'], ['bas', 'gauche', 'droite'], ['bas', 'gauche', 'haut'], ['bas', 'gauche', 'haut', 'droite']]) for (let turn = -1; turn < sides.length; turn++) {
    const { W, H } = stage(w, h), m = middle(W, H, sides), list = places(W, H, sides, turn).map((p, i) => Math.abs(p.angle) === 90 ? box(p, DEEP * p.scale, LONG * p.scale, sides[i]) : box(p, LONG * p.scale, DEEP * p.scale, sides[i]));
    assert.ok(m.w >= 105, `${w}x${h} ${sides}: ${m.w}`); clear([...list, cardBox(m.deck, m.w, 'deck'), ...m.piles.map((p, i) => cardBox(p, m.w, `pile ${i}`))], W, H, `${w}x${h} ${sides} ${turn}`);
  }
});
test('without phones, neither', () => {
  for (const [w, h] of [...SCREENS, ...PHONES]) for (const others of [1, 2, 3]) {
    const { W, H } = stage(w, h), l = passing(W, H, others), own = l.own.w;
    clear([...l.minis.map((m, i) => box(m, MINI[0] * m.scale, MINI[1] * m.scale, `mini ${i}`)), cardBox(l.piles.deck, l.piles.w, 'deck'), ...l.piles.piles.map((p, i) => cardBox(p, l.piles.w, `pile ${i}`)), box(l.who, l.wide ? l.who.w : l.who.w - 250, l.who.h, 'who'), cardBox(l.own.stock, own + 10, 'stock'), ...l.own.rows.map((p, i) => cardBox(p, own, `row ${i}`, 2 * DEEPER)), ...l.hand.at(5).map((p, i) => cardBox(p, l.hand.w, `hand ${i}`)), ...l.tools.map((p, i) => box(p, 52, 52, `tool ${i}`))], W, H, `${w}x${h} ${others}`);
  }
});
