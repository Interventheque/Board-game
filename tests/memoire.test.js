import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { IMAGES, TAILLES, finie, gagnants, nouvelle, paire, peut, suite, tourner, valable } from '../memoire/js/regles.js';
test('every size deals complete pairs, and every picture exists', () => {
  for (const n of TAILLES) { const s = nouvelle(n, 2), c = {}; s.cartes.forEach(x => { c[x] = (c[x] ?? 0) + 1; }); assert.equal(s.cartes.length, n); assert.equal(Object.keys(c).length, n / 2); assert.ok(Object.values(c).every(x => x === 2)); assert.ok(valable(s)); }
  for (let i = 0; i < IMAGES; i++) assert.ok(existsSync(new URL(`../memoire/img/${i}.webp`, import.meta.url)));
});
test('a pair is won and the player goes on, a miss passes the turn', () => {
  let s = nouvelle(16, 3, 2); const b = s.cartes.indexOf(s.cartes[0], 1), x = s.cartes.findIndex((c, i) => i && i !== b);
  s = tourner(tourner(s, 0), 0); assert.equal(s.ouvertes.length, 1); assert.ok(!peut(s, 0));
  const rate = suite(tourner(s, x)); assert.deepEqual([rate.tour, rate.essais, rate.ouvertes.length], [0, 1, 0]); assert.ok(rate.prises.every(p => p === -1));
  s = tourner(s, b); assert.ok(paire(s)); assert.equal(tourner(s, x), s); s = suite(s); assert.deepEqual([s.tour, s.points], [2, [0, 0, 1]]); assert.ok(!peut(s, 0));
});
test('a game ends when every card is won, with its winners', () => {
  let s = nouvelle(16, 2); while (!finie(s)) { const a = s.prises.indexOf(-1), b = s.cartes.indexOf(s.cartes[a], a + 1); s = suite(tourner(tourner(s, a), b)); } assert.deepEqual(s.points, [8, 0]); assert.deepEqual(gagnants(s), [0]); assert.deepEqual(gagnants({ points: [4, 4] }), [0, 1]);
});
