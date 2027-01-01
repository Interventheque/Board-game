import test from 'node:test';
import assert from 'node:assert/strict';
import { blank, record, luck } from '../js/stats.js';
const roll = (attack, defend, lostA, lostD) => ({ attack, defend, lostA, lostD });
const fight = (from, to, defender, conquered, ...history) => ({ type: 'battle', from, to, defender, conquered, history, lostA: history.reduce((t, r) => t + r.lostA, 0), lostD: history.reduce((t, r) => t + r.lostD, 0) });

test('several rolls on one province count as one battle', () => {
  const s = blank();
  record(s, fight(1, 2, 1, false, roll([5], [6], 1, 0)), 0, 1);
  assert.deepEqual([s.fights, s.wins], [[1, 1, 0, 0], [0, 1, 0, 0]]);
  record(s, fight(1, 2, 1, true, roll([6], [2], 0, 1)), 0, 1);
  assert.deepEqual([s.fights, s.wins, s.conquests], [[1, 1, 0, 0], [1, 0, 0, 0], [1, 0, 0, 0]]);
  assert.deepEqual([s.killed, s.lost], [[1, 1, 0, 0], [1, 1, 0, 0]]);
  assert.deepEqual([s.dice, s.pips], [[2, 2, 0, 0], [11, 8, 0, 0]]);
});
test('a new round is a new battle, and other events are ignored', () => {
  const s = blank(), miss = fight(1, 2, 2, false, roll([1], [6], 1, 0));
  record(s, miss, 0, 1); record(s, miss, 0, 2); record(s, { type: 'turn' }, 0, 2);
  assert.deepEqual([s.fights, s.wins], [[2, 0, 2, 0], [0, 0, 2, 0]]);
});
test('luck compares the average die with what is usual', () => {
  const s = blank(); s.dice = [100, 100, 0]; s.pips = [400, 355, 0];
  assert.deepEqual([luck(s, 0), luck(s, 1).sign, luck(s, 2)], [{ average: 4, sign: 1 }, 0, { average: null, sign: 0 }]);
});
