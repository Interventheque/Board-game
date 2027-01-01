import test from 'node:test';
import assert from 'node:assert/strict';
import { MOTS, mots as niveau } from '../devine-le-mot/js/mots.js';
import { commencer, combien, corriger, devineurs, entrer, finTemps, gagnants, mot, nouvelle, passer, suivant, tirer, totaux, trouver, trouves, valable, valider } from '../devine-le-mot/js/regles.js';
const mots = ['a', 'b', 'c', 'd'];
test('the words are all different, and a word comes back only when the list is used up', () => {
  const tout = niveau('melange'); assert.deepEqual(Object.keys(MOTS), ['facile', 'moyen', 'difficile']); assert.ok(Object.values(MOTS).every(l => l.length > 200)); assert.equal(new Set(tout).size, tout.length); assert.equal(niveau('facile'), MOTS.facile);
  let servis = [], tous = []; for (let i = 0; i < 4; i++) { const t = tirer(tout, 40, servis); servis = t.servis; tous.push(...t.mots); } assert.equal(new Set(tous).size, 160);
  const t = tirer(mots, 3, ['a', 'b', 'autre niveau']); assert.equal(t.mots.length, 3); assert.equal(t.servis.length, 4);
});
test('teams: found words score, a passed word comes back, a mistake is corrected', () => {
  let s = commencer(nouvelle({ mots, nombre: 3, premier: 2, manches: 1 })); const un = mot(s);
  s = passer(s); assert.notEqual(mot(s), un); assert.equal(trouver(s, 0), s); s = trouver(trouver(s, 2), 2); const reste = s.pile[0];
  s = finTemps(s); assert.equal(s.phase, 'bilan'); assert.equal(trouves(s).length, 2);
  s = corriger(s, reste); assert.equal(trouves(s).length, 3); assert.ok(!s.pile.includes(reste)); s = corriger(s, reste); assert.ok(s.pile.includes(reste)); s = corriger(s, reste);
  s = valider(s); assert.deepEqual([s.phase, s.tour, totaux(s), s.pile.length], ['pret', 0, [0, 0, 3], 1]);
  s = valider(trouver(commencer(s), 0)); assert.equal(s.phase, 'fin'); assert.deepEqual(gagnants(s), [2]);
});
test('three rounds use the same words again', () => {
  let s = nouvelle({ mots }); for (let m = 0; m < 3; m++) { assert.equal(s.manche, m); assert.equal(s.pile.length, 4); s = commencer(s); while (s.phase === 'parle') s = trouver(s, s.tour); s = valider(s); assert.ok(valable(s)); assert.equal(s.phase, m < 2 ? 'manche' : 'fin'); s = entrer(s); }
  assert.deepEqual(totaux(s), [8, 4]);
});
test('without teams the speaker and the finder both score, and the driver never speaks', () => {
  let s = nouvelle({ mots, equipes: false, nombre: 3, conduit: 1, premier: 1 }); assert.equal(s.tour, 2); assert.equal(combien(s), 3); assert.deepEqual(devineurs(s), [0, 1]); assert.equal(suivant(s), 0);
  s = valider(finTemps(trouver(commencer(s), 1))); assert.deepEqual([totaux(s), s.tour], [[0, 1, 1], 0]); assert.equal(suivant(s), 2);
});
test('only a whole saved game is taken back', () => { assert.ok(!valable(null)); assert.ok(!valable({ ...nouvelle({ mots }), pile: [9] })); assert.ok(valable(JSON.parse(JSON.stringify(nouvelle({ mots }))))); });
