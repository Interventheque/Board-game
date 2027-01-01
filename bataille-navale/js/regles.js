// Les règles de Bataille navale, sans affichage. Une mer a 10 rangées et 10 colonnes. On tire une fois chacun son tour.
//   navire : { n: nom, l: rangée, c: colonne, v: debout ? }   sa case de départ est en haut ou à gauche
//   s      : { flottes: [f0, f1], tirs: [t0, t1], tour, gagnant, coups }   tirs[j] : les cases de la mer de j déjà visées
export const N = 10;
export const NAVIRES = { porte: 5, croiseur: 4, contre: 3, sous: 3, torpilleur: 2 };
export const NOMS = { porte: 'Porte-avions', croiseur: 'Croiseur', contre: 'Contre-torpilleur', sous: 'Sous-marin', torpilleur: 'Torpilleur' };
export const cases = ({ n, l, c, v }) => Array.from({ length: NAVIRES[n] }, (_, i) => v ? (l + i) * N + c : l * N + c + i);
export const dedans = ({ n, l, c, v }) => Number.isInteger(l) && Number.isInteger(c) && l >= 0 && c >= 0 && l + (v ? NAVIRES[n] : 1) <= N && c + (v ? 1 : NAVIRES[n]) <= N;
// Un navire va-t-il ici, parmi les autres de sa flotte ?
export function libre(flotte, navire) { if (!dedans(navire)) return false; const pris = new Set(flotte.filter(x => x.n !== navire.n).flatMap(cases)); return cases(navire).every(k => !pris.has(k)); }
// La place libre la plus proche de celle demandée, dans le même sens, sinon dans l'autre.
export function proche(flotte, navire) {
  for (const v of [navire.v, !navire.v]) { let mieux = null, d = Infinity;
    for (let l = 0; l < N; l++) for (let c = 0; c < N; c++) { const e = (l - navire.l) ** 2 + (c - navire.c) ** 2, x = { ...navire, l, c, v }; if (e < d && libre(flotte, x)) { d = e; mieux = x; } }
    if (mieux) return mieux; }
  return null;
}
// Une flotte au hasard. Les navires ne se touchent pas : c'est plus clair à regarder. À la main, ils le peuvent.
export function melanger(hasard = Math.random) {
  for (;;) { const f = [], pris = new Set();
    for (const n of Object.keys(NAVIRES)) for (let essai = 0; essai < 60; essai++) { const x = { n, l: Math.floor(hasard() * N), c: Math.floor(hasard() * N), v: hasard() < .5 }; if (!dedans(x) || cases(x).some(k => pris.has(k))) continue;
      f.push(x); for (const k of cases(x)) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = Math.floor(k / N) + a, c = k % N + b; if (l >= 0 && c >= 0 && l < N && c < N) pris.add(l * N + c); } break; }
    if (f.length === Object.keys(NAVIRES).length) return f; }
}
export const complete = f => Object.keys(NAVIRES).every(n => f.filter(x => x.n === n).length === 1) && f.length === Object.keys(NAVIRES).length && f.every(x => libre(f, x));
export function nouvelle(flottes, premier = 0) { if (!flottes.every(complete)) throw new Error('flotte incomplète'); return { flottes, tirs: [[], []], tour: premier, gagnant: null, coups: 0 }; }
export const coule = (s, j, navire) => cases(navire).every(k => s.tirs[j].includes(k));
export const permis = (s, k) => s.gagnant === null && Number.isInteger(k) && k >= 0 && k < N * N && !s.tirs[1 - s.tour].includes(k);
// Rend { s, issue, navire } ; issue : 'eau', 'touche' ou 'coule'. Le navire n'est dit que s'il coule.
export function tirer(s, k) {
  if (!permis(s, k)) throw new Error('tir refusé');
  const j = 1 - s.tour, tirs = s.tirs.map((t, i) => i === j ? [...t, k] : t), t = { ...s, tirs, coups: s.coups + 1 }, navire = s.flottes[j].find(x => cases(x).includes(k));
  const perdu = navire && coule(t, j, navire); if (perdu && s.flottes[j].every(x => coule(t, j, x))) t.gagnant = s.tour; else t.tour = j;
  return { s: t, issue: perdu ? 'coule' : navire ? 'touche' : 'eau', navire: perdu ? navire : null };
}
// Ce que tout le monde voit de la mer de j : chaque case, puis les navires encore à flot. Les robots ne reçoivent rien d'autre.
export function vue(s, j) { const mer = Array(N * N).fill(''), reste = [];
  for (const k of s.tirs[j]) mer[k] = 'eau';
  for (const x of s.flottes[j]) { const fini = coule(s, j, x); if (!fini) reste.push(x.n); for (const k of cases(x)) if (mer[k]) mer[k] = fini ? 'coule' : 'touche'; }
  return { mer, reste };
}
