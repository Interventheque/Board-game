// Les règles de Longueur d'onde, sans affichage. Un cadran de 180 degrés va d'un mot à son contraire ; la cible y est cachée.
//   equipes   vrai : deux équipes, jusqu'à `but` points. Faux : tous ensemble, `but` cartes
//   phase     pret (on passe la tablette), indice (une personne voit la cible), deviner, cote (l'autre équipe dit de quel côté est la cible), montre, fin
//   carte     la paire de mots      cible  l'angle du milieu de la cible      aiguille  l'angle choisi, null avant le premier toucher
export const TOUR = 180, BANDE = 8, CARTES = [5, 7, 10], BUTS = [5, 10, 15];
const viser = hasard => 4 + Math.round(hasard() * (TOUR - 8));
const tirer = (s, paires, hasard) => {
  let libres = paires.map((_, i) => i).filter(i => !s.servis.includes(i)), servis = s.servis; if (!libres.length) { servis = []; libres = paires.map((_, i) => i); }
  const i = libres[Math.floor(hasard() * libres.length)];
  return { ...s, servis: [...servis, i], carte: paires[i], cible: viser(hasard), aiguille: null, cote: 0 };
};
export const nouvelle = ({ equipes = false, but = 7, premier = 0, servis = [] }, paires, hasard = Math.random) => tirer({ equipes, but, tour: equipes ? premier : 0, premier: equipes ? premier : 0, points: equipes ? [0, 0] : [0], jouees: 0, phase: 'pret', servis }, paires, hasard);
export const voir = s => s.phase === 'pret' ? { ...s, phase: 'indice' } : s;
export const autre = (s, paires, hasard = Math.random) => s.phase === 'indice' ? tirer(s, paires, hasard) : s;
// Une catégorie inventée remplace la carte. La cible est tirée après, pour ne pas inventer les mots d'après elle.
export const inventer = (s, a, b, hasard = Math.random) => ['pret', 'indice'].includes(s.phase) && a && b ? { ...s, phase: 'indice', carte: [a, b], cible: viser(hasard) } : s;
export const cacher = s => s.phase === 'indice' ? { ...s, phase: 'deviner' } : s;
export const placer = (s, k) => s.phase === 'deviner' ? { ...s, aiguille: Math.max(0, Math.min(TOUR, k)) } : s;
export const valeur = (cible, k) => [4, 3, 2][Math.round(Math.abs(cible - k) / BANDE)] ?? 0;
// Les points de la carte : [l'équipe qui devine, l'autre équipe]. L'autre équipe n'a rien quand l'aiguille est en plein milieu.
export const gains = s => [valeur(s.cible, s.aiguille), s.cote && Math.sign(s.cible - s.aiguille) === s.cote ? 1 : 0];
const montrer = s => { const [a, b] = gains(s); return { ...s, phase: 'montre', jouees: s.jouees + 1, points: s.points.map((p, j) => p + (j === s.tour ? a : b)) }; };
export const valider = s => s.phase !== 'deviner' || s.aiguille === null ? s : s.equipes ? { ...s, phase: 'cote' } : montrer(s);
export const parier = (s, cote) => s.phase === 'cote' ? montrer({ ...s, cote }) : s;
// Les deux équipes jouent le même nombre de cartes, et une égalité continue.
export const finie = s => s.equipes ? s.jouees % 2 === 0 && Math.max(...s.points) >= s.but && s.points[0] !== s.points[1] : s.jouees >= s.but;
export const suite = (s, paires, hasard = Math.random) => s.phase !== 'montre' ? s : finie(s) ? { ...s, phase: 'fin' } : tirer({ ...s, phase: 'pret', tour: s.equipes ? 1 - s.tour : 0 }, paires, hasard);
const angle = k => Number.isFinite(k) && k >= 0 && k <= TOUR;
export const valable = s => !!s && ['pret', 'indice', 'deviner', 'cote', 'montre', 'fin'].includes(s.phase) && s.carte?.length === 2 && angle(s.cible) && (s.aiguille === null ? ['pret', 'indice', 'deviner'].includes(s.phase) : angle(s.aiguille)) && Array.isArray(s.servis) && s.points?.length === (s.equipes ? 2 : 1) && s.tour < s.points.length && s.but > 0;
