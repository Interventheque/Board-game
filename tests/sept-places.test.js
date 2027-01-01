// Les rangées de Sept autour de la tablette : rien ne se touche et rien ne sort, sur chaque iPad, dans les deux sens, de 3 à 6 places.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dansRangee, places } from '../sept/js/places.js';
const boite = r => { const debout = r.a % 180 !== 0, a = debout ? r.T : r.L, b = debout ? r.L : r.T; return [r.x - a / 2, r.y - b / 2, r.x + a / 2, r.y + b / 2]; };
const touche = (a, b) => a[0] < b[2] - .5 && b[0] < a[2] - .5 && a[1] < b[3] - .5 && b[1] < a[3] - .5;
const IPAD = [[1194, 834], [1194, 746], [1366, 1024], [1180, 820], [1080, 810], [1080, 700], [1133, 744], [1024, 650]];
test('rows, deck and discard never touch, whoever is to move', () => {
  for (const [a, b] of IPAD) for (const [W, H] of [[a, b], [b, a]]) for (let n = 3; n <= 6; n++) for (const v of [null, ...Array(n).keys()]) {
    const p = places(W, H, n, v), D = p.D, l = [...p.t.map(boite), ...['defausse', 'jeu', 'paquet'].map(k => [p[k].x - D / 2, p[k].y - .7 * D, p[k].x + D / 2, p[k].y + .7 * D]), p.couche ? [p.outils.x - 23, p.outils.y - 49, p.outils.x + 23, p.outils.y + 49] : [p.outils.x - 49, p.outils.y - 23, p.outils.x + 49, p.outils.y + 23]];
    assert.ok(p.w >= 75, `${W}x${H}, ${n} : cartes de ${p.w}`); assert.equal(p.t.filter(r => r.grande).length, v === null ? 0 : 1);
    l.forEach((x, i) => { assert.ok(x[0] >= 0 && x[1] >= 0 && x[2] <= W && x[3] <= H, `${W}x${H}, ${n}, ${v} : ${i} sort`); l.forEach((y, j) => assert.ok(j <= i || !touche(x, y), `${W}x${H}, ${n}, ${v} : ${i} touche ${j}`)); });
  }
});
test('seven numbers and every bonus fit in a row, big or small', () => {
  for (const v of [0, 1]) { const { t, w } = places(1194, 834, 4, v), r = t[0]; for (const [sorte, n] of [['nombre', 7], ['bonus', 7]]) for (let i = 0; i < n; i++) { const c = dansRangee(r, w, sorte, i, n), l = c.k * w / 2; assert.ok(c.x - l > -r.L / 2 && c.x + l < r.L / 2 && Math.abs(c.y) + 1.4 * l < r.T / 2 + 1, `${v} ${sorte} ${i}`); } }
});
