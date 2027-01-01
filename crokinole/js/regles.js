// Les règles du crokinole : à qui le tour, les coups manqués, les points. Chaque état est un objet neuf, facile à garder.
import { JETON, L10, L15, L5 } from './physique.js';
export const PAR_JOUEUR = { 2: 8, 4: 6 };   // comme en tournoi : 8 jetons chacun à deux, 6 chacun à quatre
// joueurs : 2 ou 4. À quatre, les places 0 et 2 sont ensemble, contre 1 et 3. but : 0 pour une seule manche, sinon les points à atteindre.
export const nouvelle = ({ joueurs = 2, but = 50, premier = 0 } = {}) => ({ joueurs, but, premier, manche: 1, total: [0, 0], ...vide(joueurs, premier) });
const vide = (n, premier) => ({ tour: premier, reste: Array(n).fill(PAR_JOUEUR[n]), vingts: [0, 0], jetons: [], fini: false, gagnant: null });
export const camp = i => i % 2;
export const rayon = p => Math.hypot(p.x, p.y);
// Sur une ligne, un jeton compte la plus petite des deux valeurs.
export const valeur = p => { const r = rayon(p) + JETON; return p.etat === 'trou' ? 20 : r < L15 ? 15 : r < L10 ? 10 : r < L5 ? 5 : 0; };
export const points = (s, c) => s.vingts[c] * 20 + s.jetons.reduce((t, p) => t + (p.camp === c ? valeur(p) : 0), 0);
// Juge un coup terminé. js : tous les jetons après le mouvement, le lancé en premier. avant : y avait-il un jeton de l'autre camp ?
// Rend { faute, sortis } : faute '' ou 'adverse' (il fallait en toucher un) ou 'coeur' (il fallait finir au cœur).
export function juger(js, c, avant) {
  let faute = '';
  if (avant) { if (!js.some(p => p.camp !== c && p.touche)) faute = 'adverse'; }
  else if (!js.some((p, i) => (i === 0 || p.touche) && p.camp === c && (p.etat === 'trou' || p.etat === 'jeu' && rayon(p) - JETON <= L15))) faute = 'coeur';
  const sortis = js.filter((p, i) => p.etat === 'fosse' || p.etat === 'jeu' && valeur(p) === 0 || faute && p.camp === c && (i === 0 || p.touche));
  return { faute, sortis };
}
export const adversaires = (s, c) => s.jetons.some(p => p.camp !== c);
// L'état après le coup.
export function apres(s, js) {
  const c = camp(s.tour), { faute, sortis } = juger(js, c, adversaires(s, c)), restent = js.filter(p => !sortis.includes(p)), vingts = [...s.vingts], reste = [...s.reste]; reste[s.tour]--;
  for (const p of restent) if (p.etat === 'trou') vingts[p.camp]++;
  const jetons = restent.filter(p => p.etat === 'jeu').map(p => ({ camp: p.camp, x: p.x, y: p.y, vx: 0, vy: 0, a: p.a, w: 0, etat: 'jeu', bouge: false, touche: false }));
  return { faute, sortis, s: { ...s, vingts, reste, jetons, tour: (s.tour + 1) % s.joueurs, fini: reste.every(n => n === 0) } };
}
// Fin de manche : la différence va au camp qui a le plus. Avec but 0, une seule manche décide.
export function compter(s) {
  const p = [points(s, 0), points(s, 1)], d = p[0] - p[1], total = [...s.total]; if (d) total[d > 0 ? 0 : 1] += Math.abs(d);
  const gagnant = s.but ? total.findIndex(t => t >= s.but) : d > 0 ? 0 : d < 0 ? 1 : 2; return { points: p, ecart: d, s: { ...s, total, gagnant: gagnant < 0 ? null : gagnant } };   // 2 : égalité
}
export const suivante = s => ({ ...s, manche: s.manche + 1, premier: (s.premier + 1) % s.joueurs, ...vide(s.joueurs, (s.premier + 1) % s.joueurs) });
