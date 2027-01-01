// Les règles de 4 en ligne, sans affichage. Une case = rangée × 7 + colonne, la rangée 0 est en bas.
export const L = 7, H = 6;
export const nouvelle = (premier = 0) => ({ cases: Array(L * H).fill(null), coups: [], premier, tour: premier, gagnant: null, ligne: [] });   // gagnant : null, 0, 1 ou 'nul'
// La rangée où tombe un jeton dans la colonne, ou -1 si elle est pleine.
export function rangee(s, c) { if (c >= 0 && c < L) for (let r = 0; r < H; r++) if (s.cases[r * L + c] === null) return r; return -1; }
// Les cases de toutes les lignes d'au moins quatre jetons qui passent par cette case.
export function lignes(cases, k) {
  const r0 = Math.floor(k / L), c0 = k % L, qui = cases[k], tout = new Set();
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const suite = [k];
    for (const sens of [1, -1]) for (let r = r0 + dr * sens, c = c0 + dc * sens; r >= 0 && r < H && c >= 0 && c < L && cases[r * L + c] === qui; r += dr * sens, c += dc * sens) suite.push(r * L + c);
    if (suite.length >= 4) suite.forEach(x => tout.add(x));
  }
  return [...tout];
}
export function jouer(s, c) {
  const r = rangee(s, c); if (s.gagnant !== null || r < 0) throw new Error('coup impossible');
  const cases = [...s.cases], k = r * L + c; cases[k] = s.tour; const ligne = lignes(cases, k), coups = [...s.coups, c];
  return { ...s, cases, coups, ligne, tour: 1 - s.tour, gagnant: ligne.length ? s.tour : coups.length === L * H ? 'nul' : null };
}
export const rejouer = (premier, coups) => coups.reduce(jouer, nouvelle(premier));
export const reculer = (s, n = 1) => rejouer(s.premier, s.coups.slice(0, -n));
