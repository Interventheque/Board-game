import test from 'node:test';
import assert from 'node:assert/strict';
import { PAIRES } from '../imposteur/js/mots.js';
import { continuer, deviner, dernier, eliminer, mot, nouvelle, ordre, pareil, permis, restants, tirer, valable, voter, vu } from '../imposteur/js/regles.js';
const paire = ['café', 'thé'], commencer = o => { let s = nouvelle({ paire, ...o }); while (s.phase === 'distribue') s = vu(s); return s; }, qui = (s, r) => restants(s).find(j => s.roles[j] === r), sortir = (s, r) => eliminer(voter(s), qui(s, r));
test('the pairs are whole, different, and come back only when all were played', () => {
  assert.ok(PAIRES.length > 300); for (const p of PAIRES) { assert.equal(p.length, 2, p.join()); assert.ok(p.every(m => m && m === m.trim() && m.length <= 32), p.join()); assert.ok(!pareil(p[1], p), p.join()); }
  assert.equal(new Set(PAIRES.map(p => [...p].sort().join())).size, PAIRES.length);
  let servis = []; for (let i = 0; i < PAIRES.length; i++) servis = tirer(PAIRES, servis).servis; assert.equal(new Set(servis).size, PAIRES.length); assert.notEqual(tirer(PAIRES, servis).servis[1], servis.at(-1));
});
test('one player gets the other word, and the one without a word never opens', () => {
  for (let i = 0; i < 200; i++) { const s = nouvelle({ paire, nombre: 5, sans: 1 }), m = s.roles.map((_, j) => mot(s, j)); assert.deepEqual([m.filter(x => x === 'café').length, m.filter(x => x === 'thé').length, m.filter(x => x === null).length], [3, 1, 1]); assert.notEqual(s.roles[s.premier], 'sans'); assert.equal(ordre(s)[0], s.premier); assert.ok(valable(s)); }
  assert.deepEqual([permis(3, 1, 0), permis(4, 1, 1), permis(5, 1, 1), permis(4, 2, 0), permis(7, 2, 1)], [true, false, true, false, true]);
});
test('finding the impostor gives a point to every innocent, even one who is out', () => {
  let s = continuer(sortir(commencer({ nombre: 5 }), 'innocent')); assert.equal(s.phase, 'parle'); assert.ok(restants(s).includes(s.premier)); s = continuer(sortir(s, 'imposteur'));
  assert.equal(s.bilan.camp, 'innocents'); assert.equal(s.points.reduce((a, b) => a + b), 4); assert.equal(s.points[dernier(s)], 0);
  assert.deepEqual(nouvelle({ paire, nombre: 5, points: s.points }).points, s.points);
});
test('the impostor wins when only one innocent is left', () => {
  let s = continuer(sortir(commencer({ nombre: 4 }), 'innocent')); assert.equal(s.phase, 'parle'); s = continuer(sortir(s, 'innocent')); assert.deepEqual([s.bilan.camp, s.points[qui(s, 'imposteur')]], ['imposteurs', 2]);
});
test('the player without a word can still win by writing the word', () => {
  const s = sortir(commencer({ nombre: 5, sans: 1 }), 'sans'); assert.equal(s.phase, 'devine'); assert.equal(deviner(s, 'Le CAFE ').bilan.camp, 'sans'); const t = deviner(s, 'thé'); assert.equal(t.phase, 'elimine'); assert.equal(continuer(t).phase, 'parle');
  assert.ok(pareil('les gant', ['gants', 'mitaines']) && pareil('guitarre', ['guitare', 'violon']) && !pareil('', paire) && pareil('oeuf', ['œuf', 'omelette']) && pareil('lampe', ['lampe', 'bougie']));
});
