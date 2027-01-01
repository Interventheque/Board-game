// Les règles de Pivot, sans affichage. Une case = rangée × 6 + colonne, la rangée 0 est en haut.
// Un tour a deux coups : poser une bille (0 à 35), puis tourner un quart du plateau (36 + quart × 2, et 1 de plus dans l'autre sens).
export const N = 6, TOURNE = 36;
export const quart = k => (k >= 18 ? 2 : 0) + (k % 6 > 2 ? 1 : 0), rang = k => Math.floor(k / 6) % 3 * 3 + k % 3;   // le quart d'une case, et sa place de 0 à 8 dans ce quart
export const case_ = (q, p) => ((q >> 1) * 3 + Math.floor(p / 3)) * 6 + (q & 1) * 3 + p % 3;
// Où va la place p quand le quart tourne comme les aiguilles d'une montre (sens 0) ou dans l'autre sens (sens 1).
export const vers = (p, sens) => { const l = Math.floor(p / 3), c = p % 3; return sens ? (2 - c) * 3 + l : c * 3 + 2 - l; };
export const LIGNES = [];
for (let l = 0; l < N; l++) for (let c = 0; c < N; c++) for (const [dl, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
  const fl = l + 4 * dl, fc = c + 4 * dc; if (fl < N && fc >= 0 && fc < N) LIGNES.push([0, 1, 2, 3, 4].map(i => (l + i * dl) * N + c + i * dc));
}
export const nouvelle = (premier = 0) => ({ cases: Array(36).fill(null), coups: [], premier, tour: premier, phase: 'poser', gagnant: null, ligne: [], derniere: null, angles: [0, 0, 0, 0] });   // gagnant : null, 0, 1 ou 'nul'
const gagnantes = (cases, qui) => [...new Set(LIGNES.filter(l => l.every(k => cases[k] === qui)).flat())];
export const permis = (s, x) => s.gagnant === null && Number.isInteger(x) && (s.phase === 'poser' ? x >= 0 && x < 36 && s.cases[x] === null : x >= TOURNE && x < TOURNE + 8);
export function jouer(s, x) {
  if (!permis(s, x)) throw new Error('coup impossible');
  const cases = [...s.cases], coups = [...s.coups, x], moi = s.tour;
  if (s.phase === 'poser') {   // cinq billes alignées dès la pose : la partie est gagnée sans tourner
    cases[x] = moi; const ligne = gagnantes(cases, moi); return { ...s, cases, coups, derniere: x, ligne, phase: 'tourner', gagnant: ligne.length ? moi : null };
  }
  const q = (x - TOURNE) >> 1, sens = x & 1, angles = [...s.angles]; angles[q] += sens ? -90 : 90;
  for (let p = 0; p < 9; p++) cases[case_(q, vers(p, sens))] = s.cases[case_(q, p)];
  const derniere = s.derniere !== null && quart(s.derniere) === q ? case_(q, vers(rang(s.derniere), sens)) : s.derniere;
  const l = [gagnantes(cases, 0), gagnantes(cases, 1)], gagnant = l[0].length && l[1].length ? 'nul' : l[0].length ? 0 : l[1].length ? 1 : cases.includes(null) ? null : 'nul';
  return { ...s, cases, coups, derniere, angles, ligne: l.flat(), phase: 'poser', tour: 1 - moi, gagnant };
}
export const rejouer = (premier, coups) => coups.reduce(jouer, nouvelle(premier));
export const reculer = (s, n = 1) => rejouer(s.premier, s.coups.slice(0, -n));
