// Le robot. Il ne reçoit que ce que tout le monde voit (vue, dans regles.js), jamais la flotte cachée.
import { N, NAVIRES } from './regles.js';
const voisines = k => [[k >= N, k - N], [k < N * (N - 1), k + N], [k % N > 0, k - 1], [k % N < N - 1, k + 1]].flatMap(([ok, x]) => ok ? [x] : []);
// Pour chaque case, de combien de façons un navire encore à flot peut-il y être ? Les places qui passent par un feu comptent bien plus.
function chances({ mer, reste }) {
  const p = Array(N * N).fill(0);
  for (const n of reste) for (const pas of [1, N]) for (let k = 0; k < N * N; k++) { const long = NAVIRES[n]; if (pas === 1 ? k % N + long > N : k + N * (long - 1) >= N * N) continue;
    const ou = Array.from({ length: long }, (_, i) => k + i * pas); if (ou.some(x => mer[x] === 'eau' || mer[x] === 'coule')) continue;
    const feux = ou.filter(x => mer[x] === 'touche').length; for (const x of ou) if (!mer[x]) p[x] += feux ? 60 ** feux : 1; }
  return p;
}
export function viser(v, niveau = 'normal', hasard = Math.random) {
  const choix = liste => liste[Math.floor(hasard() * liste.length)], vides = v.mer.flatMap((x, k) => x ? [] : [k]), feux = v.mer.flatMap((x, k) => x === 'touche' ? [k] : []), pres = [...new Set(feux.flatMap(voisines))].filter(k => !v.mer[k]);
  if (niveau === 'facile') return choix(pres.length && hasard() < .6 ? pres : vides);
  const p = chances(v), plus = Math.max(...vides.map(k => p[k]));
  if (niveau === 'difficile' || feux.length) return choix(vides.filter(k => p[k] === plus));
  return choix(vides.filter(k => (Math.floor(k / N) + k % N) % 2 === 0 && p[k])) ?? choix(vides.filter(k => p[k] === plus));
}
