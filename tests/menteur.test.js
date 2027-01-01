import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../menteur/js/rules.js';
import { botMove, atLeast } from '../menteur/js/bot.js';
import { stage, places, middle, passing, corner, seats, moved, LONG, DEEP, CONSOLE, MINI, TRAY, TOOL } from '../menteur/js/layout.js';
const seeded = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const game = (dice, more = {}, options = {}) => { const s = R.newGame(dice.map(() => ({})), options, 0, seeded(1)); dice.forEach((d, i) => { s.players[i].dice = [...d]; s.players[i].shown = d.map(() => false); }); return Object.assign(s, more); };
const lowest = s => [2, 3, 4, 5, 6, 1].map(f => R.least(s, f));

test('a round opens on any number but not on the stars', () => { const s = game([[1, 2, 3, 4, 5], [2, 2, 2, 2, 2], [6, 6, 6, 6, 6]]); assert.deepEqual(lowest(s), [1, 1, 1, 1, 1, null]); assert.ok(!R.bid(s, 2, 1)); assert.ok(!R.bid(s, 16, 4)); assert.ok(R.bid(s, 4, 4)); assert.equal(s.turn, 1); });
test('a bid goes up by dice or by number, and never down', () => { const s = game([[1, 2, 3, 4, 5], [2, 2, 2, 2, 2], [6, 6, 6, 6, 6]]); R.bid(s, 5, 4); assert.deepEqual(lowest(s), [null, null, 6, 5, 5, 3]); assert.ok(!R.bid(s, 6, 3)); assert.ok(!R.bid(s, 5, 4)); assert.ok(R.bid(s, 7, 6)); });
test('stars: half the dice rounded up, then twice plus one to come back', () => {
  const s = game([[1, 2, 3, 4, 5], [2, 2, 2, 2, 2], [6, 6, 6, 6, 6]]); R.bid(s, 11, 2); assert.equal(R.least(s, 1), 6); R.bid(s, 6, 1); assert.deepEqual(lowest(s), [13, 13, 13, 13, 13, 7]); R.bid(s, 8, 1); assert.deepEqual(lowest(s), [null, null, null, null, null, 9]);
});
test('when nothing higher can be bid, one can only doubt', () => { const s = game([[1], [1]], {}); s.last = true; R.bid(s, 2, 6); assert.ok(!R.mayRaise(s)); assert.ok(R.doubt(s)); });
test('doubt: the stars count; enough dice, the doubter loses one, too few, the bidder does', () => {
  const d = [[4, 4, 1, 2, 6], [3, 3, 4, 5, 5], [1, 2, 2, 6, 6]]; let s = game(d); R.bid(s, 5, 4); let r = R.doubt(s); assert.deepEqual([r.count, r.right, r.loser], [5, false, 1]); R.next(s); assert.deepEqual(s.players.map(p => p.dice.length), [5, 4, 5]); assert.equal(s.turn, 1); assert.equal(s.bid, null);
  s = game(d); R.bid(s, 6, 4); r = R.doubt(s); assert.deepEqual([r.right, r.loser], [true, 0]); R.next(s); assert.equal(s.turn, 0);
  s = game(d); R.bid(s, 2, 4); R.bid(s, 3, 1); r = R.doubt(s); assert.deepEqual([r.count, r.loser], [2, 1]);   // a bid on the stars counts only the stars
});
test('exact: only with the option; right gives a lost die back, never a sixth; wrong costs one', () => {
  const d = [[4, 4, 1, 2, 6], [3, 3, 4, 5], [1, 2, 2, 6, 6]]; let s = game(d); R.bid(s, 5, 4); assert.equal(R.exact(s), null);
  s = game(d, {}, { exact: true }); R.bid(s, 5, 4); let r = R.exact(s); assert.deepEqual([r.right, r.winner, r.loser], [true, 1, null]); R.next(s); assert.deepEqual(s.players.map(p => p.dice.length), [5, 5, 5]); assert.equal(s.turn, 1);
  s = game(d, {}, { exact: true }); R.bid(s, 2, 4); R.bid(s, 5, 4); r = R.exact(s); assert.deepEqual([r.right, r.winner], [true, null]); R.next(s); assert.equal(s.players[2].dice.length, 5);
  s = game(d, {}, { exact: true }); R.bid(s, 4, 4); r = R.exact(s); assert.deepEqual([r.right, r.loser], [false, 1]); R.next(s); assert.equal(s.players[1].dice.length, 3);
});
test('the last die: no joker, the number stays, the stars may open, for one round only', () => {
  const s = game([[4, 4], [3, 3, 4], [1, 2, 2]]); R.bid(s, 6, 4); assert.equal(R.doubt(s).loser, 0); R.next(s); assert.ok(s.last); assert.equal(s.turn, 0); assert.deepEqual(lowest(s), [1, 1, 1, 1, 1, 1]);
  s.players[0].dice = [4]; s.players[1].dice = [4, 1, 1]; s.players[2].dice = [1, 2, 2]; R.bid(s, 1, 4); assert.deepEqual(lowest(s), [null, null, 2, null, null, null]); R.bid(s, 2, 4); assert.deepEqual([R.doubt(s).count, s.result.loser], [2, 2]); R.next(s); assert.ok(!s.last);
});
test('a player without dice leaves, the next one begins, and the last one wins', () => {
  const s = game([[4], [3, 3], [2, 2]]); R.bid(s, 5, 6); R.doubt(s); R.next(s); assert.equal(s.turn, 1); assert.deepEqual(R.playing(s), [1, 2]); assert.equal(s.players[0].place, 3); R.bid(s, 1, 2); assert.equal(s.turn, 2); s.players[1].dice = [6]; s.players[2].dice = [6, 6]; s.bid = { q: 3, f: 2, by: 1 }; R.doubt(s); R.next(s); assert.equal(s.phase, 'over'); assert.equal(s.winner, 2); assert.deepEqual(R.ranking(s).map(x => x.who), [2, 1, 0]);
});
test('show and roll again: only with the option, one die at least stays secret, and those in the open stay', () => {
  const d = [[4, 4, 1, 2, 6], [3, 3, 4, 5, 5]]; assert.ok(!R.bid(game(d), 3, 4, [0])); const s = game(d, {}, { reroll: true }); assert.ok(!R.mayShow(s, [0, 1, 2, 3, 4])); assert.ok(!R.mayShow(s, [])); assert.ok(R.bid(s, 3, 4, [0, 1, 2], () => .999));
  assert.deepEqual(s.players[0].dice, [4, 4, 1, 6, 6]); assert.deepEqual(s.players[0].shown, [true, true, true, false, false]); R.bid(s, 4, 4); assert.ok(!R.mayShow(s, [0])); assert.ok(R.mayShow(s, [3]));
});
test('robots finish their games within the rules, with every option, and the normal one is the better', () => {
  assert.ok(Math.abs(atLeast(5, 2, 1 / 3) - .5391) < .001);
  for (const o of [{}, { exact: true }, { reroll: true }, { exact: true, reroll: true }]) for (const n of [2, 4, 6]) {
    let won = 0; const games = n === 2 ? 150 : 25; for (let g = 0; g < games; g++) {
      const rnd = seeded(g * 7 + n), s = R.newGame(Array.from({ length: n }, (_, i) => ({ l: i % 2 ? 'easy' : 'normal' })), o, g % n, rnd); let moves = 0;
      while (s.phase !== 'over') { assert.ok(moves++ < 3000); if (s.phase === 'show') { assert.ok(R.next(s, rnd)); assert.ok(s.players.every(p => p.dice.length <= 5)); continue; } const m = botMove(s, s.players[s.turn].l, rnd); assert.ok(m.doubt ? R.doubt(s) : m.exact ? R.exact(s) : R.bid(s, m.q, m.f, m.keep, rnd), JSON.stringify(m)); }
      won += s.winner % 2 === 0;
    }
    if (n === 2) assert.ok(won > games * .55, `${JSON.stringify(o)} ${won}`);
  }
});
test('a robot does not look under the other cups', () => { const a = game([[2, 3, 4, 5, 6], [6, 6, 6, 6, 6], [2, 2, 2, 2, 2]]), b = game([[2, 3, 4, 5, 6], [3, 3, 3, 3, 3], [1, 1, 1, 1, 1]]); for (let i = 0; i < 40; i++) assert.deepEqual(botMove(a, 'normal', seeded(i)), botMove(b, 'normal', seeded(i))); });

// The screen of the iPad: nothing covers anything else, in both directions, for every number of players.
const SCREENS = [[1194, 834], [834, 1194], [1024, 768], [768, 1024], [1366, 1024], [1024, 1366], [1180, 820], [1133, 744], [744, 1133]];
const box = ({ x, y }, w, h, name) => ({ name, l: x - w / 2, r: x + w / 2, t: y - h / 2, b: y + h / 2 });
function clear(list, W, H, note) { list.forEach((a, i) => { assert.ok(a.l >= -.01 && a.t >= -.01 && a.r <= W + .01 && a.b <= H + .01, `${note}: ${a.name} leaves the screen ${JSON.stringify([a, W, H])}`); for (const b of list.slice(i + 1)) assert.ok(a.r <= b.l + .01 || b.r <= a.l + .01 || a.b <= b.t + .01 || b.b <= a.t + .01, `${note}: ${a.name} on ${b.name} ${JSON.stringify([a, b])}`); }); }
test('with phones, the places, the square and the menu never overlap', () => {
  for (const [w, h] of SCREENS) for (const list of [['bas', 'haut'], ['gauche', 'droite'], ['bas', 'gauche'], ['bas', 'gauche', 'haut'], seats(4), seats(6, w > h), seats(5, w > h).slice(1)]) for (let turn = -1; turn < list.length; turn++) {
    const { W, H } = stage(w, h), m = middle(W, H, list), l = places(W, H, list, turn).map((p, i) => Math.abs(p.angle) === 90 ? box(p, DEEP * p.scale, LONG * p.scale, list[i]) : box(p, LONG * p.scale, DEEP * p.scale, list[i]));
    assert.ok(m.scale > .95, `${w}x${h} ${list}: ${m.scale}`); clear([...l, box(m, CONSOLE * m.scale, CONSOLE * m.scale, 'square'), ...corner(W, H).map((p, i) => box(p, TOOL, TOOL, `tool ${i}`))], W, H, `${w}x${h} ${list} ${turn}`);
  }
});
test('without phones, neither', () => {
  for (const [w, h] of [...SCREENS, [390, 844], [430, 932]]) for (let others = 1; others <= 5; others++) { const { W, H } = stage(w, h), l = passing(W, H, others); assert.equal(l.minis.length, others); clear([...l.minis.map((m, i) => box(m, MINI[0] * m.scale, MINI[1] * m.scale, `mini ${i}`)), box(l.mid, CONSOLE * l.mid.scale, CONSOLE * l.mid.scale, 'square'), box(l.tray, ...TRAY, 'tray'), ...l.tools.map((p, i) => box(p, TOOL, TOOL, `tool ${i}`))], W, H, `${w}x${h} ${others}`); }
});
test('everyone keeps their seat when the iPad turns its picture', () => { for (const turn of [90, -90, 180]) for (const wide of [true, false]) { const a = seats(6, wide), b = a.map(s => moved(s, turn)); assert.deepEqual(new Set(b), new Set(seats(6, turn === 180 ? wide : !wide))); assert.deepEqual(b.map(s => moved(s, -turn)), a); } });
test('the star has its own program, and the dice of Conquête keep the plain one', async () => { const { STARRED } = await import('../js/dice.js'); assert.match(STARRED[1], /float starry\(vec2 p\)/); assert.match(STARRED[1], /if \(k == 1\) \{ d = starry\(u\)/); assert.equal(STARRED[1].split('starry').length, 3); });
