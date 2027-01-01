// Le dessin : la grille claire de Block-S percée de trous ronds, et les jetons de verre. Tailles en pixels de l'écran.
import { disc } from '../../js/glass.js';
import { H, L } from './regles.js';
export const COULEURS = ['#d8392f', '#2468c4'];
// M : le cadre, C : une case, haut : la place au-dessus de la grille, où flotte le jeton avant de tomber.
export function mesures(S) { const M = Math.round(S * .022), C = Math.floor((S - 2 * M) / L), x = Math.floor((S - L * C) / 2); return { S, M: x, C, haut: S - H * C - x }; }
const rond = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); };
export function grille({ S, M, C, haut }, dos, face) {
  for (const c of [dos, face]) c.width = c.height = S;
  const e = Math.max(1, Math.round(C / 60)), r = C * .425, Y = haut - M, trous = f => { for (let l = 0; l < H; l++) for (let c = 0; c < L; c++) f(M + (c + .5) * C, haut + (l + .5) * C); };
  let g = dos.getContext('2d'); g.fillStyle = '#b3bdc8'; g.fillRect(M, haut, L * C, H * C);
  g = face.getContext('2d'); const bord = g.createLinearGradient(0, Y, S, S); bord.addColorStop(0, '#465463'); bord.addColorStop(.5, '#28323d'); bord.addColorStop(1, '#1d252e');
  g.fillStyle = bord; g.beginPath(); g.roundRect(0, Y, S, S - Y, M * .9); g.fill(); g.strokeStyle = '#ffffff30'; g.lineWidth = e; g.stroke();
  g.fillStyle = '#0d1319'; g.fillRect(M - 2 * e, haut - 2 * e, L * C + 4 * e, H * C + 4 * e); g.fillStyle = '#fbfcfd'; g.fillRect(M, haut, L * C, H * C);
  const j = Math.max(2, Math.round(C / 40)), a = j >> 1;
  for (let l = 0; l < H; l++) for (let c = 0; c < L; c++) { const x = M + c * C + a, y = haut + l * C + a, t = C - j; g.fillStyle = '#e6eaee'; g.fillRect(x, y, t, t); g.fillStyle = '#c3ccd5'; g.fillRect(x, y, t, e); g.fillRect(x, y, e, t); g.fillStyle = '#fff'; g.fillRect(x, y + t - e, t, e); g.fillRect(x + t - e, y, e, t); }
  // L'arête de chaque trou : claire en bas à droite, sombre en haut à gauche.
  trous((x, y) => { const d = g.createLinearGradient(x - r, y - r, x + r, y + r); d.addColorStop(.1, '#8f9ba8'); d.addColorStop(.5, '#dfe5ea'); d.addColorStop(.9, '#ffffff'); g.fillStyle = d; rond(g, x, y, r + 3 * e); g.fill(); });
  g.globalCompositeOperation = 'destination-out'; trous((x, y) => { rond(g, x, y, r); g.fill(); }); g.globalCompositeOperation = 'source-over';
  // L'ombre de la grille sur ce qui est derrière.
  trous((x, y) => { g.save(); rond(g, x, y, r + .5); g.clip(); g.shadowColor = '#0d1319c0'; g.shadowBlur = C * .09; g.shadowOffsetX = C * .025; g.shadowOffsetY = C * .04; g.strokeStyle = '#0d1319'; g.lineWidth = C * .1; rond(g, x, y, r + C * .05); g.stroke(); g.restore(); });
}
const faits = new Map();
// Un jeton et son ombre ; pad : la marge de l'ombre.
export function jeton(qui, C, leve = 0) { const k = `${qui} ${C} ${leve}`; if (!faits.has(k)) { if (faits.size > 12) faits.clear(); faits.set(k, disc(Math.round(C * .88), COULEURS[qui], C, leve)); } return faits.get(k); }
