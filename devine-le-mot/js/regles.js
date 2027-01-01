// Les règles de Devine le mot, sans affichage. Une partie :
//   mots       tous les mots de la partie, les mêmes à chaque manche      pile    les numéros des mots à trouver, le premier est montré
//   manches    1 ou 3              manche   0, 1 ou 2                     mime    la 3e manche : des mimes, sinon des bruits
//   equipes    vrai : des équipes. Faux : chacun pour soi, celui qui parle et celui qui trouve gagnent un point chacun
//   conduit    chacun pour soi : celui qui conduit devine mais ne tient jamais la tablette (-1 : personne)
//   tour       l'équipe ou le joueur qui fait deviner       points  points[manche][équipe ou joueur]
//   phase      pret, parle, bilan (on vérifie les mots du tour), manche (une autre commence), fin
//   vus        les mots montrés pendant ce tour : { m, qui }, qui = celui qui l'a trouvé ou null
export const NOMBRES = [20, 30, 40], TEMPS = [30, 45, 60], MOINS = { equipes: 2, seuls: 3 }, PLUS = { equipes: 4, seuls: 6 };
export function melanger(liste, hasard = Math.random) { const l = [...liste]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(hasard() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }
// Tire n mots qui n'ont pas servi récemment. Rend les mots et la nouvelle liste de ceux qui ont servi.
export function tirer(liste, n, servis = [], hasard = Math.random) {
  const vieux = new Set(servis); let libres = liste.filter(m => !vieux.has(m)); if (libres.length < n) { const l = new Set(liste); servis = servis.filter(m => !l.has(m)); libres = liste; }   // les autres niveaux gardent ce qui a servi
  const mots = melanger(libres, hasard).slice(0, n); return { mots, servis: [...servis, ...mots] };
}
const paquet = (mots, hasard) => melanger(mots.map((_, i) => i), hasard), parleur = (s, j) => s.equipes || j !== s.conduit;
export function nouvelle({ mots, manches = 3, mime = false, equipes = true, nombre = 2, conduit = -1, premier = 0 }, hasard = Math.random) {
  const s = { mots, pile: paquet(mots, hasard), manches, manche: 0, mime, equipes, conduit: equipes ? -1 : conduit, tour: premier, points: Array.from({ length: manches }, () => Array(nombre).fill(0)), phase: 'pret', vus: [] };
  return parleur(s, premier) ? s : { ...s, tour: suivant(s) };
}
export const combien = s => s.points[0].length;
export function suivant(s) { let j = s.tour; do j = (j + 1) % combien(s); while (!parleur(s, j)); return j; }
export const devineurs = s => s.equipes ? [s.tour] : s.points[0].map((_, j) => j).filter(j => j !== s.tour);
export const mot = s => s.mots[s.pile[0]];
export const commencer = s => s.phase === 'pret' ? { ...s, phase: 'parle', vus: [] } : s;
const noter = (vus, m, qui) => vus.some(v => v.m === m) ? vus.map(v => v.m === m ? { m, qui } : v) : [...vus, { m, qui }];
export function trouver(s, qui) {
  if (s.phase !== 'parle' || !devineurs(s).includes(qui)) return s;
  const [m, ...pile] = s.pile; return { ...s, pile, vus: noter(s.vus, m, qui), phase: pile.length ? 'parle' : 'bilan' };
}
export function passer(s) { if (s.phase !== 'parle' || s.pile.length < 2) return s; const [m, ...pile] = s.pile; return { ...s, pile: [...pile, m], vus: noter(s.vus, m, null) }; }
export const finTemps = s => s.phase === 'parle' ? { ...s, vus: noter(s.vus, s.pile[0], null), phase: 'bilan' } : s;
// Pendant le bilan, toucher un mot le corrige : pas trouvé, puis trouvé par chacun des devineurs.
export function corriger(s, m) {
  const v = s.vus.find(x => x.m === m); if (s.phase !== 'bilan' || !v) return s;
  const choix = [null, ...devineurs(s)], qui = choix[(choix.indexOf(v.qui) + 1) % choix.length], pile = s.pile.filter(x => x !== m);
  return { ...s, vus: noter(s.vus, m, qui), pile: qui === null ? [...pile, m] : pile };
}
export const trouves = s => s.vus.filter(v => v.qui !== null);
// Après le bilan : les points, puis le tour suivant, la manche suivante ou la fin. La pile est remêlée, pour ne pas donner aussitôt le mot qu'on vient d'entendre.
export function valider(s, hasard = Math.random) {
  if (s.phase !== 'bilan') return s;
  const gain = Array(combien(s)).fill(0); for (const { qui } of trouves(s)) { gain[qui]++; if (!s.equipes) gain[s.tour]++; }
  const t = { ...s, points: s.points.map((l, k) => k === s.manche ? l.map((p, j) => p + gain[j]) : l), vus: [], tour: suivant(s) };
  if (s.pile.length) return { ...t, pile: melanger(s.pile, hasard), phase: 'pret' };
  return s.manche + 1 === s.manches ? { ...t, phase: 'fin' } : { ...t, manche: s.manche + 1, pile: paquet(s.mots, hasard), phase: 'manche' };
}
export const entrer = s => s.phase === 'manche' ? { ...s, phase: 'pret' } : s;
export const totaux = s => s.points[0].map((_, j) => s.points.reduce((t, l) => t + l[j], 0));
export const gagnants = s => { const t = totaux(s), m = Math.max(...t); return t.flatMap((p, j) => p === m ? [j] : []); };
// Une partie gardée sur l'appareil n'est reprise que si elle est entière.
export const valable = s => !!s && Array.isArray(s.mots) && Array.isArray(s.pile) && s.pile.every(i => i in s.mots) && Array.isArray(s.vus) && [1, 3].includes(s.manches) && s.points?.length === s.manches && s.manche < s.manches && s.tour < s.points[0]?.length && ['pret', 'parle', 'bilan', 'manche', 'fin'].includes(s.phase) && (s.phase !== 'parle' || s.pile.length > 0);
