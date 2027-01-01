import test from 'node:test';
import assert from 'node:assert/strict';
import { PARTIES, actifs, arreter, attente, cibles, donner, mancheSuivante, nouvelle, points, tirer, tout, valable } from '../sept/js/regles.js';
import { cible, continuer } from '../sept/js/robot.js';
// Une partie dont on connaît les prochaines cartes, dans l'ordre. Les autres cartes restent dessous, pour garder 94 cartes.
function avec(n, cartes) { const s = nouvelle(n, 200, 0), reste = tout(); for (const c of cartes) reste.splice(reste.indexOf(c), 1); s.paquet = [...reste, ...[...cartes].reverse()]; return s; }
const tire = (s, n = 1) => { let e; for (; n--;) ({ s, evt: e } = tirer(s)); return [s, e]; };
test('the deck has 94 cards', () => { const t = tout(); assert.equal(t.length, 94); assert.equal(t.filter(c => c === 12).length, 12); assert.equal(t.filter(c => c === 0).length, 1); assert.equal(t.filter(c => typeof c === 'number').length, 79); });
test('one card each, then turns; a second same number loses the row', () => {
  let [s, e] = tire(avec(3, [5, 7, 9, 5]), 3); assert.equal(s.phase, 'jeu'); assert.equal(s.tour, 0);
  [s, e] = tire(s); assert.equal(e.type, 'double'); assert.equal(points(s.mains[0]), 0); assert.equal(s.tour, 1);
  s = arreter(arreter(s)); assert.equal(s.phase, 'manche'); assert.deepEqual(s.scores, [0, 7, 9]); s = mancheSuivante(s); assert.equal(s.tour, 1); assert.ok(valable(s));
});
test('the heart saves once and both cards leave', () => {
  let [s, e] = tire(avec(3, ['coeur', 7, 9, 5, 1, 2, 5]), 7); assert.equal(e.type, 'sauve'); assert.deepEqual(s.mains[0].nombres, [5]); assert.ok(!s.mains[0].coeur); assert.deepEqual(s.defausse, ['coeur', 5]); assert.equal(s.tour, 1);
});
test('a second heart goes to someone without one', () => {
  let [s, e] = tire(avec(3, ['coeur', 7, 9, 'coeur']), 4); assert.equal(e.type, 'special'); assert.deepEqual(cibles(s), [1, 2]); s = donner(s, 0); assert.equal(attente(s).quoi, 'donner'); s = donner(s, 2); assert.ok(s.mains[2].coeur); assert.equal(s.tour, 1);
});
test('freeze keeps the points and can be given during the deal', () => {
  let [s] = tire(avec(3, [5, 'gel', 9]), 2); assert.deepEqual(attente(s), { quoi: 'donner', j: 1, carte: 'gel' }); s = donner(s, 0); assert.equal(s.mains[0].etat, 'gel'); assert.equal(points(s.mains[0]), 5);
  [s] = tire(s); assert.equal(s.tour, 1); assert.ok(attente(s).force);   // rien devant soi : il faut tirer
  [s] = tire(avec(3, [5, 'gel', 9]), 2); s = donner(s, 2); assert.equal(s.phase, 'jeu');   // gelé avant sa carte : il n'en reçoit pas
});
test('three cards: special cards wait for the end, a loss cancels them', () => {
  let [s] = tire(avec(3, [5, 7, 9, 'trois', 'gel', 1, 2]), 4); s = donner(s, 1); assert.equal(attente(s).j, 1); [s] = tire(s, 3);
  assert.deepEqual(s.mains[1].nombres, [7, 1, 2]); assert.deepEqual(attente(s), { quoi: 'donner', j: 1, carte: 'gel' }); s = donner(s, 1); assert.equal(s.tour, 2);
  [s] = tire(avec(3, [5, 7, 9, 'trois', 'gel', 7]), 4); s = donner(s, 1); [s] = tire(s, 2); assert.equal(s.mains[1].etat, 'saute'); assert.equal(attente(s).quoi, 'tirer'); assert.equal(s.tour, 2); assert.ok(valable(s));
});
test('score: numbers, then double, then bonuses, then 15 for seven', () => {
  assert.equal(points({ nombres: [5, 6], bonus: ['x2', '+10'], etat: 'arret' }), 32);
  let s = avec(3, [0]); s.phase = 'jeu'; s.mains[0].nombres = [1, 2, 3, 4, 5, 6]; s.mains[1].nombres = [9]; const r = tirer(s); assert.equal(r.evt.type, 'sept'); assert.equal(r.s.phase, 'manche'); assert.deepEqual(r.s.scores, [36, 9, 0]);
});
test('a tie at the top means one more round', () => { let s = avec(3, []); s.phase = 'jeu'; s.scores = [195, 195, 0]; s.mains.forEach(m => { m.nombres = [6]; }); s = arreter(arreter(arreter(s))); assert.equal(s.phase, 'manche'); });
test('robots finish whole games, and no card is ever lost', () => {
  let manches = 0, sautes = 0, mains = 0;
  for (let g = 0; g < 150; g++) {
    let s = nouvelle(3 + g % 4, PARTIES[g % 2]), pas = 0;
    for (let a; (a = attente(s)).quoi !== 'fin';) {
      assert.ok(valable(s)); assert.ok(pas++ < 5000);
      if (a.quoi === 'manche') { manches++; mains += s.mains.length; sautes += s.mains.filter(m => m.etat === 'saute').length; s = mancheSuivante(s); } else if (a.quoi === 'donner') { const k = cible(s, a.j, a.carte); assert.ok(actifs(s).includes(k)); s = donner(s, k); }
      else s = a.force || continuer(s, a.j) ? tirer(s).s : arreter(s);
    }
    assert.ok(Math.max(...s.scores) >= s.but);
  }
  assert.ok(sautes / mains > .1 && sautes / mains < .6, `${sautes / mains}`); console.log('rounds per game', manches / 150, 'lost rows', sautes / mains);
});
