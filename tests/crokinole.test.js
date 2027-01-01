import test from 'node:test';
import assert from 'node:assert/strict';
import { FREIN, JETON, L15, L5, POTEAUX, depart, finirCoup, jeton, libre } from '../crokinole/js/physique.js';
import { adversaires, apres, compter, juger, nouvelle, points, suivante, valeur } from '../crokinole/js/regles.js';
import { choisir, lancer } from '../crokinole/js/robot.js';
import { lacher, saisir, suivre } from '../crokinole/js/geste.js';
const BAS = Math.PI / 2, HAUT = -Math.PI / 2, hasard = g => () => { g = g * 16807 % 2147483647; return g / 2147483647; };
const arrete = (c, x, y) => jeton(c, x, y), tir = (v, x = 0) => jeton(0, x, L5, 0, -v);

test('un jeton lancé droit glisse la bonne distance', () => { const [p] = finirCoup([tir(600, 60)]); assert.ok(Math.abs(L5 - p.y - 600 ** 2 / 2 / FREIN) < 3); assert.equal(p.etat, 'jeu'); });
test('le trou prend un jeton lent et laisse passer un jeton trop rapide', () => { assert.equal(finirCoup([tir(1000)])[0].etat, 'trou'); assert.equal(finirCoup([tir(2200)])[0].etat, 'fosse'); });
test('plein choc : le jeton lancé s’arrête presque, l’autre part', () => { const [a, b] = finirCoup([tir(750), arrete(1, 0, 200)]); assert.ok(b.y < 150 && a.y > 200 && a.touche && b.touche); });
test('un poteau renvoie le jeton', () => { const [x, y] = POTEAUX[1]; const [p] = finirCoup([jeton(0, x, y + 200, 0, -900)]); assert.ok(p.y > y + 30); });
test('aucun jeton ne se chevauche après un gros choc', () => {
  const js = [tir(2700)]; for (let i = 0; i < 12; i++) js.push(arrete(i % 2, (i % 4) * 41 - 62, Math.floor(i / 4) * 41 + 20)); finirCoup(js);
  const la = js.filter(p => p.etat === 'jeu'); for (const p of la) for (const q of la) if (p !== q) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 2 * JETON - 1);
});
test('une ligne touchée donne la plus petite valeur', () => { assert.deepEqual([0, L15 - 21, L15 - 19, 235, 237, 363, 365].map(x => valeur(arrete(0, x, 0))), [15, 15, 10, 10, 5, 5, 0]); });
test('fautes : toucher l’autre camp, ou finir au cœur quand il n’a rien', () => {
  const loin = arrete(0, 200, 0); assert.equal(juger([loin], 0, false).faute, 'coeur'); assert.equal(juger([arrete(0, L15 + 19, 0)], 0, false).faute, '');
  const mien = { ...arrete(0, 50, 0), touche: true }, autre = arrete(1, 0, 90), r = juger([arrete(0, 60, 60), mien, autre], 0, true); assert.equal(r.faute, 'adverse'); assert.equal(r.sortis.length, 2); assert.ok(!r.sortis.includes(autre));
});
test('les vingts restent comptés, la différence va au plus haut, et l’autre commence ensuite', () => {
  let s = nouvelle({ but: 50 }); ({ s } = apres(s, finirCoup([tir(1000)]))); assert.deepEqual([s.vingts, s.jetons.length, s.tour, s.reste], [[1, 0], 0, 1, [7, 8]]);
  s = { ...s, jetons: [arrete(1, 40, 0)] }; assert.ok(adversaires(s, 0)); assert.deepEqual([points(s, 0), points(s, 1)], [20, 15]); const r = compter(s); assert.deepEqual([r.s.total, r.s.gagnant], [[5, 0], null]); const t = suivante(r.s); assert.deepEqual([t.tour, t.manche, t.total, t.reste], [1, 2, [5, 0], [8, 8]]);
});
test('un jeton déjà sur la ligne de départ laisse la place', () => { const [x, y] = depart(BAS), a = libre([arrete(1, x, y - 22)], BAS, BAS), [u, v] = depart(a); assert.ok(Math.hypot(u - x, v - y + 22) >= 2 * JETON); });
test('le robot joue des manches entières, et le difficile bat le facile', () => {
  const h = hasard(11); let d = 0, fautes = 0;
  for (let m = 0; m < 4; m++) { let s = nouvelle({ premier: m % 2 }); while (!s.fini) { const c = s.tour, r = apres(s, finirCoup([lancer(c, choisir(s, c ? HAUT : BAS, c ? 'facile' : 'difficile', h)), ...s.jetons.map(p => ({ ...p }))])); if (r.faute && !c) fautes++; s = r.s; } d += compter(s).ecart; }
  assert.ok(d > 60, `${d}`); assert.ok(fautes < 8, `${fautes}`);
});
// Un doigt qui glisse de y = 384 vers le centre, à la vitesse v (unités par seconde), une mesure toutes les 8 ms.
const glisse = (v, biais = 0) => { const g = saisir(4, L5 + 5, 0, BAS, BAS, []); let c = null, t = 0, y = L5 + 5, x = 4; while (!c && t < 2000 && y > 250) { t += 8; y -= v * .008; x += biais * v * .008; c = suivre(g, x, y, t, 1); } return { g, c }; };
test('le lancer part à la vitesse du doigt, dans sa direction', () => {
  const { c } = glisse(1250); assert.ok(Math.abs(c.v - 1000) < 20 && Math.abs(c.cap + Math.PI / 2) < .01); const b = glisse(1250, .2).c; assert.ok(Math.abs(b.cap + Math.PI / 2 - Math.atan(.2)) < .05, `${b.cap}`);
  assert.ok(glisse(700).c.v < c.v && glisse(2500).c.v > c.v);
});
test('pousser lentement ou s’arrêter ne lance rien', () => {
  assert.equal(glisse(100).c, null); const g = saisir(0, L5, 0, BAS, BAS, []); suivre(g, 0, L5 - 30, 30, 1); assert.ok(g.pousse); assert.equal(lacher(g, 0, L5 - 30, 300, 1), null);
});
test('glisser le long de la ligne déplace le jeton, sans sortir de son quart', () => { const g = saisir(0, L5, 0, BAS, BAS, []); for (let k = 1; k < 60; k++) { const a = BAS - k * .02; assert.equal(suivre(g, L5 * Math.cos(a), L5 * Math.sin(a), k * 16, 1), null); } assert.ok(Math.abs(g.a - Math.PI / 4) < .01); });
test('un doigt posé au milieu du plateau ne prend rien', () => assert.equal(saisir(0, 50, 0, BAS, BAS, []), null));
