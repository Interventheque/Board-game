import test from 'node:test';
import assert from 'node:assert/strict';
import { N, arrive, chemin, destinations, distance, jouer, nouvelle, refus } from '../corridor/js/regles.js';
import { choisir } from '../corridor/js/robot.js';
const h = (l, c) => ({ type: 'mur', sens: 'h', l, c }), v = (l, c) => ({ type: 'mur', sens: 'v', l, c });
const place = (s, ...ou) => { const t = structuredClone(s); ou.forEach(([l, c], i) => Object.assign(t.joueurs[i], { l, c })); return t; };
const ok = (s, attendu) => assert.deepEqual(destinations(s).map(String).sort(), attendu.map(String).sort());
const pose = (s, ...murs) => ({ ...s, murs: murs.map(m => ({ ...m, par: 0 })) });

test('départ : chacun au milieu de son côté, même distance', () => {
  for (const n of [2, 3, 4]) { const s = nouvelle({ joueurs: n }); assert.equal(s.joueurs.length, n); s.joueurs.forEach((_, j) => assert.equal(distance(s, j), N - 1)); }
  ok(nouvelle(), [[7, 4], [8, 3], [8, 5]]);
});
test('un mur arrête le pion des deux côtés', () => {
  const s = pose(place(nouvelle(), [4, 4]), h(3, 4)); ok(s, [[4, 3], [4, 5], [5, 4]]);
  ok(pose(place(nouvelle(), [3, 5]), h(3, 4)), [[2, 5], [3, 4], [3, 6]]);
});
test('saut tout droit, puis de côté si un mur, le bord ou un pion gêne', () => {
  const s = place(nouvelle(), [4, 4], [3, 4]); ok(s, [[2, 4], [4, 3], [4, 5], [5, 4]]);
  ok(pose(s, h(2, 4)), [[3, 3], [3, 5], [4, 3], [4, 5], [5, 4]]);
  ok(pose(s, h(2, 4), v(2, 4)), [[3, 3], [4, 3], [4, 5], [5, 4]]);
  ok(place(nouvelle(), [1, 4], [0, 4]), [[0, 3], [0, 5], [1, 3], [1, 5], [2, 4]]);
  ok(place(nouvelle({ joueurs: 3 }), [4, 4], [3, 4], [2, 4]), [[3, 3], [3, 5], [4, 3], [4, 5], [5, 4]]);
  ok(pose(s, h(3, 4)), [[4, 3], [4, 5], [5, 4]]);   // pas de saut à travers un mur
});
test('murs : ni dehors, ni l’un sur l’autre, ni en croix', () => {
  const s = pose(nouvelle(), h(3, 3));
  for (const m of [h(3, 3), h(3, 4), h(3, 2), v(3, 3)]) assert.equal(refus(s, m), 'occupe');
  for (const m of [h(3, 5), h(3, 1), v(3, 4), v(2, 3) ]) assert.equal(refus(s, m), '');
  for (const m of [h(8, 0), h(0, 8), h(-1, 0), h(1.5, 0)]) assert.equal(refus(s, m), 'dehors');
});
test('on ne peut enfermer personne', () => {
  const s = pose(nouvelle(), h(0, 0), h(0, 2), h(0, 4), h(0, 6));   // il reste un passage dans la colonne 8
  assert.ok(chemin(s, 0)); assert.equal(refus(s, v(0, 7)), 'enferme'); assert.equal(refus(s, v(1, 7)), '');
});
test('les murs se comptent et s’épuisent', () => {
  let s = nouvelle(); s = jouer(s, h(0, 0)); assert.equal(s.joueurs[0].murs, 9); assert.equal(s.tour, 1);
  s.joueurs[1].murs = 0; assert.equal(refus(s, h(4, 4)), 'plus'); assert.throws(() => jouer(s, h(4, 4)));
});
test('le premier au bord d’en face gagne et la partie s’arrête', () => {
  const s = jouer(place(nouvelle(), [1, 0]), { type: 'pas', l: 0, c: 0 }); assert.equal(s.gagnant, 0); assert.throws(() => jouer(s, { type: 'pas', l: 0, c: 1 }));
  assert.ok(arrive(1, 5, 8) && arrive(3, 5, 0) && arrive(2, 8, 1));
});
test('les robots finissent leurs parties avec des coups permis', () => {
  let x = 5; const hasard = () => (x = x * 16807 % 2147483647) / 2147483647;
  for (const n of [2, 3, 4]) for (const niveau of ['facile', 'normal', 'difficile']) { let s = nouvelle({ joueurs: n }); while (s.gagnant === null) { s = jouer(s, choisir(s, niveau, hasard)); assert.ok(s.coups < 400); } }
});
test('un pion coincé passe son tour, et seulement lui', () => {
  const s = pose(place(nouvelle({ joueurs: 4 }), [8, 0], [7, 0], [6, 0], [0, 8]), v(7, 0)); s.joueurs[0].murs = 0;
  assert.deepEqual(destinations(s), []); assert.deepEqual(choisir(s), { type: 'passe' }); assert.equal(jouer(s, { type: 'passe' }).tour, 1);
  assert.throws(() => jouer(nouvelle(), { type: 'passe' }));
});
