// Le robot : il compare les chemins de chacun et choisit entre avancer et poser un mur.
import { chemin, destinations, distance, jouer, refus } from './regles.js';
const BRUIT = { facile: 2.5, normal: .6, difficile: .05 };
// Entre deux chemins aussi courts, chacun regarde d'abord devant soi : aucun côté du plateau n'est favorisé.
const devant = (cote, hasard) => { const d = cote, e = hasard() < .5 ? 1 : 3; return [d, (d + e) % 4, (d + 4 - e) % 4, (d + 2) % 4]; };
function valeur(s, j) {
  if (s.gagnant !== null) return s.gagnant === j ? 1e3 : -1e3;
  const d = s.joueurs.map((_, k) => distance(s, k)), autres = d.filter((_, k) => k !== j), avant = Math.min(...autres);
  return avant * .85 - d[j] + (autres.reduce((a, b) => a + b, 0) / autres.length) * .15 + s.joueurs[j].murs * .45 + (avant <= 1 && s.tour !== j ? -6 : 0);
}
// Les murs utiles : ceux qui coupent le chemin d'un adversaire.
function murs(s, hasard) {
  if (!s.joueurs[s.tour].murs) return [];
  const vus = new Map();
  s.joueurs.forEach((p, k) => { if (k === s.tour) return; const r = chemin(s, k, undefined, devant(p.cote, hasard));
    for (let i = 0; i < Math.min(r.length - 1, 8); i++) { const [[a, b], [x, y]] = [r[i], r[i + 1]], sens = a === x ? 'v' : 'h', l = Math.min(a, x), c = Math.min(b, y);
      for (const q of [0, 1]) { const m = { type: 'mur', sens, l: sens === 'h' ? l : l - q, c: sens === 'h' ? c - q : c }; vus.set(sens + m.l + m.c, m); } } });
  return [...vus.values()].filter(m => !refus(s, m));
}
export function choisir(s, niveau = 'normal', hasard = Math.random) {
  const j = s.tour, moi = s.joueurs[j], pas = destinations(s).map(([l, c]) => ({ type: 'pas', l, c }));
  const but = chemin(s, j, undefined, devant(moi.cote, hasard))[1];
  // Le robot facile oublie souvent les murs.
  const coups = niveau === 'facile' && pas.length && hasard() < .6 ? pas : [...pas, ...murs(s, hasard)];
  const idees = coups.map(coup => { const t = jouer(s, coup);
    return { coup, t, v: valeur(t, j) + hasard() * BRUIT[niveau] + (coup.type === 'pas' && coup.l === but[0] && coup.c === but[1] ? .2 : 0) }; }).sort((a, b) => b.v - a.v);
  // Le difficile garde ses meilleures idées et joue la suite dans sa tête : la réponse de chacun, puis son propre coup suivant.
  if (niveau === 'difficile') { idees.length = Math.min(idees.length, 8);
    for (const i of idees) { let t = i.t; for (let n = 0; n < s.joueurs.length && t.gagnant === null; n++) { const r = choisir(t, 'normal', () => 0); if (!r) break; t = jouer(t, r); } i.v = valeur(t, j) + i.v * .1; } }
  return idees.sort((a, b) => b.v - a.v)[0]?.coup ?? null;
}
