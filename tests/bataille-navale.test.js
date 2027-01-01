import test from 'node:test';
import assert from 'node:assert/strict';
import { NAVIRES, N, cases, complete, libre, melanger, nouvelle, permis, proche, tirer, vue } from '../bataille-navale/js/regles.js';
import { viser } from '../bataille-navale/js/robot.js';
let x = 7; const hasard = () => (x = x * 16807 % 2147483647) / 2147483647;
const rangee = Object.keys(NAVIRES).map((n, l) => ({ n, l, c: 0, v: false }));   // un navire par rangée, collé à gauche

test('le hasard donne toujours une flotte complète, sans navires collés', () => { for (let i = 0; i < 300; i++) { const f = melanger(hasard); assert.ok(complete(f)); const de = new Map(f.flatMap(b => cases(b).map(k => [k, b.n])));
  for (const [k, n] of de) for (const d of [1, N, N + 1, N - 1]) if (!(d !== N && Math.abs(k % N - (k + d) % N) > 1) && de.has(k + d)) assert.equal(de.get(k + d), n); } });
test('un navire ne sort pas et ne passe pas sur un autre ; la place proche est toujours bonne', () => {
  assert.ok(!libre(rangee, { n: 'torpilleur', l: 0, c: 4, v: false })); assert.ok(!libre(rangee, { n: 'porte', l: 0, c: 6, v: false })); assert.ok(libre(rangee, { n: 'porte', l: 9, c: 5, v: false }));
  for (let i = 0; i < 200; i++) { const f = melanger(hasard), b = { ...f[i % 5], l: hasard() * 14 - 2, c: hasard() * 14 - 2, v: hasard() < .5 }; assert.ok(libre(f, proche(f, b))); }
});
test('un tir chacun : eau, touché, puis coulé', () => {
  let s = nouvelle([rangee, rangee], 0), r = tirer(s, 99); assert.equal(r.issue, 'eau'); s = r.s; assert.equal(s.tour, 1);
  s = tirer(s, 98).s; r = tirer(s, 40); assert.equal(r.issue, 'touche'); assert.equal(r.navire, null); s = r.s; s = tirer(s, 97).s;
  assert.ok(!permis(s, 40)); assert.throws(() => tirer(s, 40)); r = tirer(s, 41); assert.equal(r.issue, 'coule'); assert.equal(r.navire.n, 'torpilleur');
  const v = vue(r.s, 1); assert.equal(v.mer[40], 'coule'); assert.equal(v.mer[99], 'eau'); assert.deepEqual(v.reste, ['porte', 'croiseur', 'contre', 'sous']); assert.ok(!('flottes' in v));
});
test('la partie finit au dernier navire', () => { let s = nouvelle([rangee, rangee], 0), n = 50; for (const k of rangee.flatMap(cases)) { s = tirer(s, k).s; if (s.gagnant === null) s = tirer(s, n++).s; } assert.equal(s.gagnant, 0); assert.equal(s.coups, 33); assert.ok(!permis(s, 99)); });
test('une flotte incomplète est refusée', () => assert.throws(() => nouvelle([rangee, rangee.slice(1)])));
test('les robots tirent sur des cases permises, et chaque niveau est plus fort que le précédent', () => {
  const moyenne = niveau => { let total = 0; for (let g = 0; g < 60; g++) { let s = nouvelle([rangee, melanger(hasard)], 0); while (s.gagnant === null) { s = tirer(s, viser(vue(s, 1), niveau, hasard)).s; s = { ...s, tour: 0 }; } total += s.coups; } return total / 60; };
  const [f, n, d] = ['facile', 'normal', 'difficile'].map(moyenne); console.log({ f, n, d }); assert.ok(f > n + 5 && n > d, `${f} ${n} ${d}`);
});
