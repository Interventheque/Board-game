import test from 'node:test';
import assert from 'node:assert/strict';
import { tumble, leaning, numbering, turn, mul, FLAT, FACE } from '../js/dice.js';
import { roll } from '../js/dice-table.js';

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
test('dice of a table stop where they should, apart from each other and from the tokens', () => {
  let bad = 0, far = 0, out = 0; const t0 = performance.now(), n = 60;
  for (let i = 0; i < n; i++) {
    const a = i * 2.399, from = { x: 13 * Math.cos(a), y: 9 * Math.sin(a) }, to = { x: 3 * Math.cos(i), y: 2 * Math.sin(i * 1.7) }, token = { x: to.x + 2.6, y: to.y, r: .5 }, first = i % 2 ? [[to.x, to.y + 3.6, .5]] : [];
    const t = roll(1 + i % 3, from, to, { rocks: first, keep: [token], room: { x: Math.abs(to.x) + 2.6, y: 9 } }), end = t.frames.at(-1).map(d => [d.p[0] + t.miss[0], d.p[1] + t.miss[1]]);
    end.forEach((p, k) => { if (Math.abs(p[0]) > Math.abs(to.x) + 2.1) out++; far = Math.max(far, Math.hypot(p[0] - to.x, p[1] - to.y)); if ([...end.slice(0, k), ...first].some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1.05) || Math.hypot(p[0] - token.x, p[1] - token.y) < .95) bad++; });
  }
  assert.ok(bad <= 2, `${bad} dice too close`); assert.ok(out <= 1, `${out} dice off the screen`); console.log('table: farthest', far.toFixed(1), 'too close', bad, 'out', out, 'ms', ((performance.now() - t0) / n).toFixed(0));
});
