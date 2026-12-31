import test from 'node:test';
import assert from 'node:assert/strict';
import { tumble, leaning, numbering, turn, mul, FLAT, FACE } from '../js/dice.js';

test('a die always shows the number of the rules', () => {
  for (const flat of FLAT) for (let n = 1; n <= 6; n++) assert.ok(turn(mul(flat, numbering(flat, n)), FACE[n])[2] > .999, `${n}`);
});
test('thrown dice stay on the table and stop near the middle', () => {
  let slow = 0; const t0 = performance.now();
  for (let i = 0; i < 60; i++) {
    const { frames } = tumble([0, 0, 0, 1, 1], [Math.cos(i), Math.sin(i)], Math.random);
    for (const d of frames.at(-1)) { assert.ok(d.p[2] > .3 && d.p[2] < 3 && Math.hypot(d.p[0], d.p[1]) < 9, JSON.stringify(d.p)); if (leaning(d.q) < .03) slow++; }
  }
  assert.ok(slow > 150, `${slow} of 300 dice lie flat`); console.log('flat', slow, 'ms a throw', ((performance.now() - t0) / 60).toFixed(1));
});
