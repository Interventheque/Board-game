import test from 'node:test';
import assert from 'node:assert/strict';
import { jouer, nouvelle, rangee, rejouer, reculer } from '../quatre-en-ligne/js/regles.js';
import { choisir } from '../quatre-en-ligne/js/robot.js';
let x = 9; const hasard = () => (x = x * 16807 % 2147483647) / 2147483647;
const PLEINE = [0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 2, 3, 2, 3, 3, 2, 3, 2, 2, 3, 2, 3, 4, 5, 4, 5, 5, 4, 5, 4, 4, 5, 4, 5, 6, 6, 6, 6, 6, 6];

test('quatre en ligne dans les quatre sens, et le tour s’arrête là', () => {
  for (const [coups, qui] of [[[0, 0, 1, 1, 2, 2, 3], 0], [[6, 1, 6, 1, 6, 2, 6], 0], [[0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3], 0], [[6, 5, 5, 4, 4, 3, 4, 3, 3, 0, 3], 0], [[0, 1, 0, 1, 0, 1, 5, 1], 1]]) {
    const avant = rejouer(0, coups.slice(0, -1)), s = rejouer(0, coups); assert.equal(avant.gagnant, null); assert.equal(s.gagnant, qui); assert.equal(s.ligne.length, 4); assert.throws(() => jouer(s, 3));
  }
  assert.equal(rejouer(0, [0, 0, 1, 1, 2, 2, 4, 4, 5, 5, 3]).ligne.length, 6);
});
test('une ligne ne passe pas d’un bord à l’autre', () => assert.equal(rejouer(0, [4, 4, 5, 5, 6, 6, 0]).gagnant, null));
test('une colonne pleine refuse, et la grille pleine donne une égalité', () => {
  const s = rejouer(0, [3, 3, 3, 3, 3, 3]); assert.equal(rangee(s, 3), -1); assert.throws(() => jouer(s, 3)); assert.throws(() => jouer(s, 7));
  assert.equal(rejouer(0, PLEINE).gagnant, 'nul');
});
test('annuler remet la partie comme avant', () => { const s = rejouer(1, [3, 2, 3]); assert.deepEqual(reculer(jouer(s, 4)), s); assert.deepEqual(reculer(s, 3), nouvelle(1)); });
test('le robot gagne quand il peut et bloque quand il doit', () => {
  for (const n of ['normal', 'difficile']) { assert.equal(choisir(rejouer(0, [0, 6, 1, 6, 2, 5]), n, hasard), 3); assert.equal(choisir(rejouer(0, [0, 6, 1, 6, 2]), n, hasard), 3); assert.equal(choisir(rejouer(0, [3, 0, 3, 0, 3]), n, hasard), 3); }
});
test('les robots finissent leurs parties, et le plus fort gagne presque toujours', () => {
  const gagne = (fort, faible, n) => { let g = 0; for (let i = 0; i < n; i++) { let s = nouvelle(i % 2); while (s.gagnant === null) s = jouer(s, s.tour ? choisir(s, faible, hasard) : choisir(s, fort, hasard, fort === 'difficile' ? { loin: 7 } : undefined)); g += s.gagnant === 0; } return g; };
  assert.ok(gagne('normal', 'facile', 10) >= 8); assert.ok(gagne('difficile', 'normal', 6) >= 4);
});
