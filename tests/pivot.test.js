import test from 'node:test';
import assert from 'node:assert/strict';
import { LIGNES, TOURNE, jouer, nouvelle, permis, rejouer, reculer } from '../pivot/js/regles.js';
import { choisir } from '../pivot/js/robot.js';
let x = 9; const hasard = () => (x = x * 16807 % 2147483647) / 2147483647;
const place = (rouges, bleues, plus = {}) => { const s = nouvelle(0); rouges.forEach(k => { s.cases[k] = 0; }); bleues.forEach(k => { s.cases[k] = 1; }); return { ...s, ...plus }; };
const tour = (s, coups) => coups.reduce(jouer, s);

test('il y a 32 lignes de cinq', () => assert.equal(LIGNES.length, 32));
test('un quart tourne dans les deux sens, et quatre fois le remettent en place', () => {
  const s = jouer(nouvelle(), 1);   // en haut, au milieu du premier quart
  assert.equal(jouer(s, TOURNE).cases.indexOf(0), 8); assert.equal(jouer(s, TOURNE + 1).cases.indexOf(0), 6); assert.equal(jouer(s, TOURNE).derniere, 8); assert.equal(jouer(s, TOURNE + 2).cases.indexOf(0), 1);
  let t = place([0, 4, 20, 35], [7, 9, 33]); const avant = t.cases; for (let q = 0; q < 4; q++) for (let i = 0; i < 4; i++) t = jouer({ ...t, phase: 'tourner' }, TOURNE + q * 2 + (q & 1)); assert.deepEqual(t.cases, avant);
});
test('on pose, puis on tourne, puis c’est à l’autre', () => {
  const s = jouer(nouvelle(), 0); assert.equal(s.tour, 0); assert.equal(s.phase, 'tourner'); assert.ok(!permis(s, 1)); const t = jouer(s, TOURNE + 6); assert.equal(t.tour, 1); assert.ok(!permis(t, 0) && !permis(t, TOURNE) && permis(t, 35)); assert.throws(() => jouer(t, 0));
});
test('cinq billes gagnent à la pose, ou après le quart de tour, même celui de l’autre', () => {
  const s = jouer(place([0, 1, 2, 3], []), 4); assert.equal(s.gagnant, 0); assert.deepEqual([...s.ligne].sort((a, b) => a - b), [0, 1, 2, 3, 4]); assert.throws(() => jouer(s, TOURNE));
  assert.equal(tour(place([0, 6, 3, 4], []), [12, TOURNE]).gagnant, 0);   // la colonne de gauche se couche en haut
  assert.equal(tour(place([35], [0, 6, 12, 3, 4]), [30, TOURNE]).gagnant, 1);
});
test('deux lignes en même temps, ou un plateau plein : égalité', () => {
  const d = tour(place([0, 6, 12, 3, 4], [2, 8, 14, 15, 16]), [35, TOURNE]); assert.equal(d.gagnant, 'nul'); assert.equal(d.ligne.length, 10);
  const plein = place([], []); for (let k = 0; k < 36; k++) plein.cases[k] = (k % 6 + Math.floor(k / 6) * 2) % 4 < 2 ? 0 : 1; const c = plein.cases[35]; plein.cases[35] = null; const f = tour({ ...plein, tour: c }, [35, TOURNE + 6]); assert.equal(f.gagnant, 'nul'); assert.equal(f.ligne.length, 0);
});
test('annuler remet la partie comme avant', () => { const s = rejouer(1, [3, 38, 20]); assert.deepEqual(reculer(jouer(s, 41)), s); assert.deepEqual(reculer(s, 3), nouvelle(1)); });
test('le robot gagne quand il peut, et bloque quand il doit', () => {
  for (const n of ['normal', 'difficile']) {
    assert.equal(tour(place([0, 1, 2, 3], [20, 30]), choisir(place([0, 1, 2, 3], [20, 30]), n, hasard)).gagnant, 0);
    const t = place([0, 6, 12, 3, 4], [20, 30, 17, 23], { phase: 'tourner' }); assert.equal(tour(t, choisir(t, n, hasard)).gagnant, 0);
    const b = place([30, 9], [1, 2, 3]), apres = tour(b, choisir(b, n, hasard)); let perd = false; for (let k = 0; k < 36; k++) if (apres.cases[k] === null) { const p = jouer(apres, k); if (p.gagnant === 1) perd = true; else for (let q = 0; q < 8; q++) if (jouer(p, TOURNE + q).gagnant === 1) perd = true; } assert.ok(!perd);
  }
});
test('les robots finissent leurs parties, et le plus fort gagne presque toujours', () => {
  const gagne = (fort, faible, n) => { let g = 0; for (let i = 0; i < n; i++) { let s = nouvelle(i % 2); while (s.gagnant === null) s = tour(s, choisir(s, s.tour ? faible : fort, hasard)); g += s.gagnant === 0; } return g; };
  const a = gagne('normal', 'facile', 10), b = gagne('difficile', 'normal', 6); assert.ok(a >= 8 && b >= 4, `${a} sur 10, ${b} sur 6`);
});
