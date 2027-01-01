// Le robot : il regarde quelques coups à l'avance. Plus il voit loin, plus il est fort.
import { H, L } from './regles.js';
const LIGNES = [], PAR = Array.from({ length: L * H }, () => []);
for (let r = 0; r < H; r++) for (let c = 0; c < L; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
  const fin = [r + 3 * dr, c + 3 * dc]; if (fin[0] >= H || fin[1] < 0 || fin[1] >= L) continue;
  for (let i = 0; i < 4; i++) PAR[(r + i * dr) * L + c + i * dc].push(LIGNES.length); LIGNES.push(1);
}
const ORDRE = [3, 2, 4, 1, 5, 0, 6], POIDS = [0, 1, 6, 30, 0], GAGNE = 1e5;
export const NIVEAUX = { facile: { loin: 2, distrait: .3 }, normal: { loin: 4, distrait: 0 }, difficile: { loin: 42, distrait: 0, temps: 450 } };
export function choisir(s, niveau = 'normal', hasard = Math.random, { loin, distrait, temps = Infinity } = NIVEAUX[niveau]) {
  const haut = Array(L).fill(0), n = [new Int8Array(LIGNES.length), new Int8Array(LIGNES.length)]; let points = 0, poses = 0;   // points : vus par le joueur 0
  const valeur = i => n[0][i] && n[1][i] ? 0 : POIDS[n[0][i]] - POIDS[n[1][i]];
  const poser = (c, qui) => { let gagne = false; for (const i of PAR[haut[c]++ * L + c]) { points -= valeur(i); if (++n[qui][i] === 4) gagne = true; points += valeur(i); } poses++; return gagne; };
  const oter = (c, qui) => { for (const i of PAR[--haut[c] * L + c]) { points -= valeur(i); n[qui][i]--; points += valeur(i); } poses--; };
  s.coups.forEach((c, i) => poser(c, (s.premier + i) % 2));
  const fin = performance.now() + temps; let vus = 0;
  function voir(qui, reste, a, b) {
    if (poses === L * H) return 0; if (!reste) return qui ? -points : points;
    if (!(++vus & 1023) && performance.now() > fin) throw fin;
    for (const c of ORDRE) {
      if (haut[c] === H) continue;
      const v = poser(c, qui) ? GAGNE + reste : -voir(1 - qui, reste - 1, -b, -a); oter(c, qui);
      if (v > a) { a = v; if (a >= b) break; }
    }
    return a;
  }
  const libres = ORDRE.filter(c => haut[c] < H), qui = s.tour;
  // Distrait, il joue parfois sans regarder : on peut alors le battre.
  if (distrait && hasard() < distrait) return libres[Math.floor(hasard() * libres.length)];
  let choix = libres[0];
  for (let d = temps === Infinity ? loin : 1; d <= loin && d <= L * H - s.coups.length + (temps === Infinity ? 42 : 0); d++) {
    const avant = [...haut], copie = [n[0].slice(), n[1].slice()], p = points, k = poses;
    try {
      // Un peu de hasard entre des coups qui se valent, pour que les parties ne se ressemblent pas.
      const notes = libres.map(c => { const v = poser(c, qui) ? GAGNE + d : -voir(1 - qui, d - 1, -Infinity, Infinity); oter(c, qui); return [v + hasard() * 3, c]; }).sort((x, y) => y[0] - x[0]);
      choix = notes[0][1]; if (Math.abs(notes[0][0]) > GAGNE / 2) break;
    } catch (e) { if (e !== fin) throw e; avant.forEach((v, i) => { haut[i] = v; }); n[0] = copie[0]; n[1] = copie[1]; points = p; poses = k; break; }
  }
  return choix;
}
