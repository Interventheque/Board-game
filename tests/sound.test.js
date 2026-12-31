import test from 'node:test';
import assert from 'node:assert/strict';
import { SOUNDS, FAMILIES } from '../js/sound.js';
test('every sound belongs to exactly one family of the menu', () => {
  const all = Object.values(FAMILIES).flatMap(f => f[3]);
  assert.equal(new Set(all).size, all.length);
  for (const name of Object.keys(SOUNDS)) assert.ok(all.includes(name), name);
  for (const f of Object.values(FAMILIES)) assert.ok(f[3].includes(f[2]) && SOUNDS[f[2]]);
});
