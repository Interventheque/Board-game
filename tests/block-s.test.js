import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../block-s/js/rules.js';
import { botMove } from '../block-s/js/bot.js';
const seeded = n => () => (n = n * 48271 % 2147483647) / 2147483647;
const people = (n, bot = null) => Array.from({ length: n }, (_, i) => ({ name: `J${i}`, bot }));

test('21 different shapes, 89 squares, 63 ways to hold them without flipping', () => {
  assert.equal(R.SHAPES.length, 21); assert.equal(R.SHAPES.flat().length, 89); assert.equal(R.WAYS.flat().length, 63);
  assert.equal(new Set(R.WAYS.flat().map(String)).size, 63);
});
test('everyone starts in a corner of their own', () => { for (const [n, { size, starts }] of Object.entries(R.BOARDS)) { assert.equal(starts.length, +n); assert.equal(new Set(starts.map(String)).size, +n); assert.ok(starts.flat().every(v => v === 0 || v === size - 1)); } });
test('a mirrored piece is refused', () => { const s = R.newGame(people(2)), i = R.SHAPES.findIndex(c => String(c) === '0,0,1,0,2,0,0,1'); assert.throws(() => R.place(s, i, [[0, 13], [1, 13], [2, 13], [0, 12]])); R.place(s, i, [[0, 13], [1, 13], [2, 13], [2, 12]]); });
test('the first piece covers the start, the next ones touch by a corner only', () => {
  const s = R.newGame(people(4));
  assert.equal(R.problem(s, 0, [[5, 5]]), 'start'); assert.equal(R.problem(s, 0, [[0, 20]]), 'out');
  R.place(s, 1, [[0, 19], [1, 19]]); assert.equal(s.turn, 1);
  R.place(s, 0, [[0, 0]]); R.place(s, 0, [[19, 0]]); R.place(s, 0, [[19, 19]]); assert.equal(s.turn, 0);
  assert.equal(R.problem(s, 0, [[2, 19]]), 'side'); assert.equal(R.problem(s, 0, [[2, 18], [1, 18]]), 'side');
  assert.equal(R.problem(s, 0, [[5, 5]]), 'corner'); assert.equal(R.problem(s, 0, [[1, 19]]), 'taken'); assert.equal(R.problem(s, 0, [[2, 18]]), '');
  assert.throws(() => R.place(s, 1, [[2, 18], [3, 18]]));   // already played
  assert.throws(() => R.place(s, 0, [[2, 18], [3, 18]]));   // not the shape of that piece
});
test('the openings give exactly the moves found by trying every square', () => {
  const s = R.newGame(people(3)), random = seeded(5); for (let i = 0; i < 15; i++) { const m = botMove(s, 'normal', random); R.place(s, m.piece, m.cells); }
  const fast = new Set(R.moves(s, s.turn).map(m => m.piece + ':' + [...m.cells].sort())), slow = new Set();
  for (const piece of s.players[s.turn].left) for (const w of R.WAYS[piece]) for (let y = 0; y < s.size; y++) for (let x = 0; x < s.size; x++) { const c = w.map(([a, b]) => [a + x, b + y]); if (!R.problem(s, s.turn, c)) slow.add(piece + ':' + [...c].sort()); }
  assert.ok(slow.size > 20); assert.deepEqual([...fast].sort(), [...slow].sort());
});
test('whole games of robots end, and the count is right', () => {
  for (const n of [2, 3, 4]) for (const level of ['easy', 'normal']) {
    const s = R.newGame(people(n, level), n - 1), random = seeded(n + 10); let turns = 0;
    while (!s.over) { const m = botMove(s, level, random); R.place(s, m.piece, m.cells); assert.ok(++turns <= 84); }
    for (let i = 0; i < n; i++) { assert.equal(R.squares(s, i) + s.board.filter(c => c === i + 1).length, 89); assert.equal(R.moves(s, i).length, 0); }
    const r = R.ranking(s); assert.equal(r[0].rank, 1); assert.ok(r[0].left <= r.at(-1).left);
  }
});
