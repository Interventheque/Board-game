// Les trains posés sur la carte. Chaque joueur a une planche d'images par côté de la table (img/trains-joueur-côté.webp),
// où les trains penchent vers la personne qui regarde : on voit toujours leur toit et un flanc.
import { LIAISONS } from './regles.js';
import { cases, versEcran } from './plateau.js';

const LOCOS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 70, 75, 85, 90, 95, 105, 110, 115, 120, 125, 135, 140, 145, 150, 155, 160, 165, 170, 175, 185, 190, 195, 205, 220, 225, 230, 240, 245, 250, 255, 265, 285, 290, 300, 305, 310, 315, 320, 325, 330, 335, 340, 345], WAGONS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 105, 110, 115, 120, 125, 130, 135, 140, 145, 150, 155, 160, 165, 170, 175];
const COTE = 144, COLONNES = 12, UNITES = 17;   // une image fait 144 points de côté et montre 17 unités; un wagon en mesure 10
// Les pièces d'une voie, dans l'ordre où elles se posent : la locomotive à un bout, puis les wagons.
export function pieces(i, k, j) {
  const c = cases(i, k), inv = (i + k) % 2, out = c.map(([x, y, t], q) => {
    const loco = q === (inv ? 0 : c.length - 1), a = loco ? (Math.round((t + (inv ? 180 : 0)) / 5) * 5 + 360) % 360 : (Math.round(t / 5) * 5 + 360) % 180;
    const n = loco ? LOCOS.indexOf(a) : LOCOS.length + WAGONS.indexOf(a);
    return { x, y, n, j, grand: UNITES * (loco && c.length > 1 ? 4.05 : 3.5) };
  });
  return inv ? out : out.reverse();
}
const planches = new Map();
export function planche(j, quart, base = 'img/') {
  const cle = `${j}-${quart}`;
  if (!planches.has(cle)) { const im = new Image(); const p = new Promise(ok => { im.onload = () => { im.prete = true; ok(im); }; im.onerror = () => { planches.delete(cle); ok(null); }; }); im.src = `${base}trains-${cle}.webp`; im.fin = p; planches.set(cle, im); }
  return planches.get(cle);
}
const DROITE = [p => p.y, p => -p.x, p => -p.y, p => p.x];   // les pièces du fond d'abord, selon le côté d'où on regarde
// pose : { i, k, t } pour une voie qu'on est en train de construire, t de 0 à son nombre de wagons.
export function dessiner(ctx, v, g, quart, zoom, pose = null) {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  const P = [];
  LIAISONS.forEach((l, i) => l.c.forEach((_, k) => {
    const j = v.voie[i][k]; if (j < 0) return;
    pieces(i, k, j).forEach((p, q) => { const t = pose && pose.i === i && pose.k === k ? Math.max(0, Math.min(1, pose.t - q)) : 1; if (t > 0) P.push({ ...p, t }); });
  }));
  P.sort((a, b) => DROITE[quart](a) - DROITE[quart](b));
  const [hx, hy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][quart];
  for (const p of P) {
    const im = planche(p.j, quart); if (!im.prete || p.n < 0) continue;
    const w = p.grand * g.k * zoom, [x, y] = versEcran(g, p.x, p.y), chute = (1 - p.t) ** 2 * 46 * g.k * zoom;
    ctx.globalAlpha = Math.min(1, p.t * 3); ctx.drawImage(im, p.n % COLONNES * COTE, Math.floor(p.n / COLONNES) * COTE, COTE, COTE, x * zoom - w / 2 + hx * chute, y * zoom - w / 2 + hy * chute, w, w);
  }
  ctx.globalAlpha = 1;
}
