// Le robot : il essaie des coups avec la vraie physique, garde le meilleur, et sa main tremble plus ou moins selon le niveau.
import { DT, FREIN, L5, QUART, VMAX, depart, finirCoup, jeton, libre } from './physique.js';
import { adversaires, camp, juger, valeur } from './regles.js';
export const NIVEAUX = { facile: { essais: 40, angle: .045, force: .1 }, normal: { essais: 110, angle: .02, force: .05 }, difficile: { essais: 260, angle: .008, force: .022 } };
const gauss = h => Math.sqrt(-2 * Math.log(1 - h())) * Math.cos(2 * Math.PI * h());
export const lancer = (c, { a, cap, v }) => { const [x, y] = depart(a); return jeton(c, x, y, v * Math.cos(cap), v * Math.sin(cap)); };
const tremble = (coup, n, h) => ({ a: coup.a, cap: coup.cap + gauss(h) * n.angle, v: Math.min(VMAX, coup.v * (1 + gauss(h) * n.force)) });
function note(s, c, coup) {
  const js = finirCoup([lancer(c, coup), ...s.jetons.map(p => ({ ...p }))]), { faute, sortis } = juger(js, c, adversaires(s, c));
  let t = 0; for (const p of js) if (!sortis.includes(p)) t += (p.camp === c ? 1 : -1) * (valeur(p) + (p.etat === 'jeu' ? 1 - Math.hypot(p.x, p.y) / L5 : 2));
  return t - (faute ? 4 : 0);
}
// Un générateur : il rend la main souvent, pour que l'écran reste fluide pendant qu'il réfléchit. Sa valeur finale est le coup, tremblement compris.
export function* reflechir(s, milieu, niveau = 'normal', h = Math.random) {
  const n = NIVEAUX[niveau], c = camp(s.tour), cibles = s.jetons.filter(p => p.camp !== c), vus = [];
  for (let k = 0; k < n.essais; k++) {
    const a = libre(s.jetons, milieu + (h() * 2 - 1) * QUART * .95, milieu), [x, y] = depart(a); let tx = 0, ty = 0, v;
    if (cibles.length) { const p = cibles[k % cibles.length], d = Math.hypot(p.x - x, p.y - y), cote = (h() * 2 - 1) * 30; tx = p.x - (p.y - y) / d * cote; ty = p.y + (p.x - x) / d * cote; v = Math.sqrt(2 * FREIN * d) * (1.05 + h() * 1.1); }
    else { tx = (h() - .5) * 20; ty = (h() - .5) * 20; v = Math.sqrt(2 * FREIN * L5) * (.97 + h() * .25); }
    const coup = { a, cap: Math.atan2(ty - y, tx - x), v: Math.min(VMAX, v) }; vus.push({ coup, t: note(s, c, coup) }); yield;
  }
  // Les meilleurs sont revus avec la main qui tremble : un beau coup trop risqué perd sa place.
  vus.sort((p, q) => q.t - p.t); let mieux = vus[0], haut = -Infinity;
  for (const e of vus.slice(0, 8)) { let t = 0; for (let k = 0; k < 6; k++) { t += note(s, c, tremble(e.coup, n, h)); yield; } if (t > haut) { haut = t; mieux = e; } }
  return tremble(mieux.coup, n, h);
}
export function choisir(s, milieu, niveau, h) { const g = reflechir(s, milieu, niveau, h); let r; while (!(r = g.next()).done); return r.value; }
