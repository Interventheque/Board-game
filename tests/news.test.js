import test from 'node:test';
import assert from 'node:assert/strict';
import { REGIONS, PROVINCES } from '../js/map-data.js';
import { add, forget, digest } from '../js/news.js';

const H = ['human', 'human', 'human'], IN = r => PROVINCES.map((_, p) => p).filter(p => PROVINCES[p].region === r);
const board = f => ({ sides: H, owner: PROVINCES.map((_, p) => f(p)), armies: PROVINCES.map(() => 1) });
// Applies conquests to the board, and returns the news.
const run = (s, list, sides = H) => list.reduce((news, [by, p]) => { add(news, { type: 'battle', conquered: true, to: p, defender: s.owner[p] }, by, sides); s.owner[p] = by; return news; }, []);

test('what was taken from me, and what the others took from each other', () => {
  const s = board(p => p % 3), d = digest(run(s, [[1, 0], [1, 2], [2, 3], [2, 1]]), s, 0);
  assert.deepEqual(d.lost, [{ by: 1, list: [0] }, { by: 2, list: [3] }]);
  assert.deepEqual(d.taken, [{ by: 1, side: 2, list: [2] }, { by: 2, side: 1, list: [1] }]);
});
test('a province that changes hands twice', () => {
  let s = board(p => p % 3), d = digest(run(s, [[1, 0], [2, 0]]), s, 0);
  assert.deepEqual([d.lost, d.taken], [[{ by: 1, list: [0] }], [{ by: 2, side: 1, list: [0] }]]);
  s = board(p => p % 3); d = digest(run(s, [[1, 2], [2, 2]]), s, 0);
  assert.deepEqual([d.lost, d.taken], [[], []]);
});
test('region bonuses won and lost, and players without provinces', () => {
  const italia = IN(2), s = board(p => PROVINCES[p].region === 2 ? 0 : p === 0 ? 2 : 1), d = digest(run(s, [...italia.map(p => [1, p]), [1, 0]]), s, 0);
  assert.deepEqual(d.regions[0], { side: 0, r: 2, won: false });
  assert.ok(d.regions.some(x => x.side === 1 && x.r === 2 && x.won)); assert.deepEqual(d.gone, [0, 2]); assert.equal(REGIONS[2].bonus, 4);
});
test('each player reads only what came after their own turn, and robots read nothing', () => {
  const s = board(p => p % 3); let news = run(s, [[0, 1], [0, 2]]);
  assert.equal(digest(news, s, 1).lost.length, 1); assert.equal(digest(news, s, 0).taken.length, 0);
  news = forget(news, 1); assert.equal(digest(news, s, 1).lost.length, 0); assert.equal(digest(news, s, 2).lost.length, 1);
  assert.equal(forget(news, 2).length, 0);
  assert.equal(run(board(p => p % 3), [[0, 1]], ['human', 'bot', 'bot']).length, 0);
});
