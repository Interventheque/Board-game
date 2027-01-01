// Les trains posés sur la carte. Chaque joueur a une planche d'images par côté de la table (img/trains-joueur-côté.webp),
// où les trains penchent vers la personne qui regarde : on voit toujours leur toit et un flanc.
import { LIAISONS } from './regles.js';
import { cases, caseDe, versEcran, LOCOS } from './plateau.js';

const WAGONS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 105, 110, 115, 120, 125, 130, 135, 140, 145, 150, 155, 160, 165, 170, 175];
const COTE = 144, COLONNES = 12, UNITES = 17;   // une image fait 144 points de côté et montre 17 unités; un wagon en mesure 10
const ecart = (a, b) => ((a - b) % 360 + 540) % 360 - 180;
// L'image la plus proche de cet angle, et le petit reste dont il faut la tourner.
const proche = (liste, a) => { let n = 0; liste.forEach((x, k) => { if (Math.abs(ecart(a, x)) < Math.abs(ecart(a, liste[n])) - .01) n = k; }); return [n, ecart(a, liste[n])]; };
// Les pièces d'une voie, dans l'ordre où elles se posent : la locomotive à un bout, puis les wagons. Elle prend le bout où son image va le mieux.
export function pieces(i, k, j) {
  const c = cases(i, k), pas = caseDe(i) + 3, nez = bout => proche(LOCOS, c[bout ? 0 : c.length - 1][2] + (bout ? 180 : 0)), r = [nez(false), nez(true)].map(x => Math.abs(x[1])), inv = Math.abs(r[0] - r[1]) > 4 ? r[1] < r[0] : (i + k) % 2 === 1;
  const out = c.map(([x, y, t], q) => {
    const loco = q === (inv ? 0 : c.length - 1), [n, tour] = loco ? nez(inv) : proche(WAGONS, ((t % 180) + 180) % 180 > 177.5 ? 0 : ((t % 180) + 180) % 180);
    return { x, y, n: loco ? n : LOCOS.length + n, tour: Math.abs(tour) < .8 ? 0 : tour, j, grand: UNITES * pas / 10 * (loco && c.length > 1 ? 1.13 : .98) };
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
    ctx.globalAlpha = Math.min(1, p.t * 3); ctx.setTransform(1, 0, 0, 1, x * zoom + hx * chute, y * zoom + hy * chute); if (p.tour) ctx.rotate(p.tour * Math.PI / 180);
    ctx.drawImage(im, p.n % COLONNES * COTE, Math.floor(p.n / COLONNES) * COTE, COTE, COTE, -w / 2, -w / 2, w, w);
  }
  ctx.globalAlpha = 1; ctx.setTransform(1, 0, 0, 1, 0, 0);
}
