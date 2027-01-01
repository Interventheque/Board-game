import test from 'node:test';
import assert from 'node:assert/strict';
import { MOTS, NIVEAUX } from '../dessine/js/mots.js';
import { duree, finie, gagnants, nouvelle, piocher, suite, temps, trouves, valable } from '../dessine/js/regles.js';
test('the lists of words are large, and no word comes twice', () => {
  const tous = NIVEAUX.flatMap(n => MOTS[n]); for (const n of NIVEAUX) assert.ok(MOTS[n].length >= 100, `${n} ${MOTS[n].length}`);
  assert.deepEqual(tous.filter((m, i) => tous.indexOf(m) !== i), []); assert.ok(tous.every(m => m.length <= 26 && !/\s{2}|\n/.test(m)));
});
test('every word of a level comes out before one comes back', () => {
  let vus = []; const sortis = []; for (let i = 0; i < MOTS.facile.length; i++) { const r = piocher('facile', vus); vus = r.vus; sortis.push(r.mot); } assert.equal(new Set(sortis).size, MOTS.facile.length);
  const r = piocher('facile', vus); assert.notEqual(r.mot, sortis.at(-1)); assert.equal(r.vus.length, 1); const melange = piocher('melange').mot; assert.ok(NIVEAUX.some(n => MOTS[n].includes(melange)));
});
test('points: alone, in teams, and two together', () => {
  let s = suite(nouvelle('chacun', 3, 1, 2), 0); assert.deepEqual([s.points, s.tour], [[1, 0, 1], 0]); s = suite(s, null); assert.deepEqual(s.points, [1, 0, 1]); assert.ok(valable(s)); s = suite(s, 0); assert.ok(finie(s) && !valable(s)); assert.deepEqual(gagnants(s), [0]);
  assert.deepEqual(suite(nouvelle('equipes', 2, 1), 0).points, [1, 0]); let d = suite(suite(nouvelle('chacun', 2, 1), 0), 1); assert.equal(trouves(d), 2);
});
test('the time can be set, or have no limit', () => { assert.deepEqual([temps(0), temps(3), temps(62), temps(999), temps('x')], [0, 10, 60, 300, 60]); assert.deepEqual([0, 45, 60, 65, 90].map(duree), ['Sans limite', '45 s', '1 min', '1 min 05', '1 min 30']); });
