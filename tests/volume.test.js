import test from 'node:test';
import assert from 'node:assert/strict';
import { STEPS, gain, level } from '../js/volume.js';
import { FAMILIES, SOUNDS } from '../js/sound.js';
test('a volume kept from before keeps its meaning', () => {
  assert.equal(level(undefined), 100); assert.equal(level(true), 100); assert.equal(level(false), 0);
  assert.equal(level(undefined, 50), 50); assert.equal(level(true, 50), 50); assert.equal(level(false, 50), 0);
  for (const v of STEPS) { assert.equal(level(v, 50), v); assert.equal(level(JSON.parse(JSON.stringify(v))), v); }
  assert.equal(level('x'), 100); assert.equal(level(37, 0), 0);
});
test('each step is louder than the one before', () => {
  assert.equal(gain(0), 0); assert.equal(gain(100), 1);
  STEPS.slice(1).forEach((v, i) => assert.ok(gain(v) > gain(STEPS[i])));
});
test('every sound of Conquête has a family, so a volume', () => {
  const known = Object.values(FAMILIES).flatMap(f => f[3]);
  for (const name of Object.keys(SOUNDS)) assert.ok(known.includes(name), name);
});
