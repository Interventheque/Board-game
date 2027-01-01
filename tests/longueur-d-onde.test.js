import test from 'node:test';
import assert from 'node:assert/strict';
import { PAIRES } from '../longueur-d-onde/js/paires.js';
import { autre, cacher, gains, inventer, nouvelle, parier, placer, suite, valable, valider, voir } from '../longueur-d-onde/js/regles.js';
const jouer = (s, cible, k) => valider(placer({ ...cacher(voir(s)), cible }, k));
test('the cards are pairs, all different', () => { assert.ok(PAIRES.length > 140 && PAIRES.every(p => p.length === 2 && p.every(Boolean))); assert.equal(new Set(PAIRES.map(String)).size, PAIRES.length); });
test('together: 4, 3, 2 or 0 points, and the game ends after its cards', () => {
  let s = nouvelle({ but: 5 }, PAIRES); const vues = [];
  for (const [k, p] of [[103.9, 4], [110, 3], [81, 2], [79, 0], [125, 0]]) { vues.push(String(s.carte)); assert.equal(valider(cacher(voir(s))).phase, 'deviner'); s = jouer(s, 100, k); assert.equal(s.phase, 'montre'); assert.equal(gains(s)[0], p); assert.ok(valable(JSON.parse(JSON.stringify(s)))); s = suite(s, PAIRES); }
  assert.equal(s.phase, 'fin'); assert.deepEqual(s.points, [9]); assert.equal(new Set(vues).size, 5);
});
test('teams: the other team scores on the right side only, turns are equal and a tie goes on', () => {
  let s = nouvelle({ equipes: true, but: 5, premier: 1 }, PAIRES);
  s = parier(jouer(s, 90, 98), -1); assert.deepEqual(s.points, [1, 3]); s = suite(s, PAIRES); assert.equal(s.tour, 0);
  s = parier(jouer(s, 90, 90), 1); assert.deepEqual(s.points, [5, 3]); assert.equal(suite(s, PAIRES).phase, 'fin');
  const egal = suite({ ...s, points: [5, 5] }, PAIRES); assert.equal(egal.phase, 'pret'); assert.equal(suite(parier(jouer(egal, 3, 3), 1), PAIRES).phase, 'pret');
});
test('the needle stays on the dial, and another card changes the pair', () => { let s = voir(nouvelle({}, PAIRES)); assert.notDeepEqual(autre(s, PAIRES).carte, s.carte); s = cacher(s); assert.equal(placer(s, 999).aiguille, 180); assert.equal(placer(s, -4).aiguille, 0); assert.ok(!valable({ ...s, cible: 400 })); });
test('an invented category replaces the card, with a new target, before the needle only', () => {
  const s = nouvelle({}, PAIRES), t = inventer(s, 'Nul', 'Génial', () => .5); assert.deepEqual([t.phase, t.carte, t.cible], ['indice', ['Nul', 'Génial'], 90]); assert.ok(valable(t));
  assert.equal(inventer(s, '', 'Génial'), s); const d = cacher(t); assert.equal(inventer(d, 'a', 'b'), d);
});
