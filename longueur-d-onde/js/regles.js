// Les règles de Longueur d'onde, sans affichage. Une ligne de 25 cases va d'un mot à son contraire ; la cible y est cachée.
//   equipes   vrai : deux équipes, jusqu'à `but` points. Faux : tous ensemble, `but` cartes
//   phase     pret (on passe la tablette), indice (une personne voit la cible), deviner, cote (l'autre équipe dit de quel côté est la cible), montre, fin
//   carte     la paire de mots      cible  la case du milieu de la cible      aiguille  la case choisie, null avant le premier toucher
export const CASES = 25, CARTES = [5, 7, 10], BUTS = [5, 10, 15];
const tirer = (s, paires, hasard) => {
  let libres = paires.map((_, i) => i).filter(i => !s.servis.includes(i)), servis = s.servis; if (!libres.length) { servis = []; libres = paires.map((_, i) => i); }
  const i = libres[Math.floor(hasard() * libres.length)];
  return { ...s, servis: [...servis, i], carte: paires[i], cible: Math.floor(hasard() * CASES), aiguille: null, cote: 0 };
};
export const nouvelle = ({ equipes = false, but = 7, premier = 0, servis = [] }, paires, hasard = Math.random) => tirer({ equipes, but, tour: equipes ? premier : 0, premier: equipes ? premier : 0, points: equipes ? [0, 0] : [0], jouees: 0, phase: 'pret', servis }, paires, hasard);
export const voir = s => s.phase === 'pret' ? { ...s, phase: 'indice' } : s;
export const autre = (s, paires, hasard = Math.random) => s.phase === 'indice' ? tirer(s, paires, hasard) : s;
export const cacher = s => s.phase === 'indice' ? { ...s, phase: 'deviner' } : s;
export const placer = (s, k) => s.phase === 'deviner' ? { ...s, aiguille: Math.max(0, Math.min(CASES - 1, k)) } : s;
export const valeur = (cible, k) => Math.max(0, [4, 3, 2][Math.abs(cible - k)] ?? 0);
// Les points de la carte : [l'équipe qui devine, l'autre équipe]. L'autre équipe n'a rien quand l'aiguille est en plein milieu.
export const gains = s => [valeur(s.cible, s.aiguille), s.cote && Math.sign(s.cible - s.aiguille) === s.cote ? 1 : 0];
const montrer = s => { const [a, b] = gains(s); return { ...s, phase: 'montre', jouees: s.jouees + 1, points: s.points.map((p, j) => p + (j === s.tour ? a : b)) }; };
export const valider = s => s.phase !== 'deviner' || s.aiguille === null ? s : s.equipes ? { ...s, phase: 'cote' } : montrer(s);
export const parier = (s, cote) => s.phase === 'cote' ? montrer({ ...s, cote }) : s;
// Les deux équipes jouent le même nombre de cartes, et une égalité continue.
export const finie = s => s.equipes ? s.jouees % 2 === 0 && Math.max(...s.points) >= s.but && s.points[0] !== s.points[1] : s.jouees >= s.but;
export const suite = (s, paires, hasard = Math.random) => s.phase !== 'montre' ? s : finie(s) ? { ...s, phase: 'fin' } : tirer({ ...s, phase: 'pret', tour: s.equipes ? 1 - s.tour : 0 }, paires, hasard);
const caseValable = k => Number.isInteger(k) && k >= 0 && k < CASES;
export const valable = s => !!s && ['pret', 'indice', 'deviner', 'cote', 'montre', 'fin'].includes(s.phase) && s.carte?.length === 2 && caseValable(s.cible) && (s.aiguille === null ? ['pret', 'indice', 'deviner'].includes(s.phase) : caseValable(s.aiguille)) && Array.isArray(s.servis) && s.points?.length === (s.equipes ? 2 : 1) && s.tour < s.points.length && s.but > 0;
