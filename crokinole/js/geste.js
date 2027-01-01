// Le doigt qui lance. Le jeton suit le doigt, puis part avec sa vitesse : on lance comme on pousse un vrai jeton.
// Sans écran, pour être essayé par les tests. Les positions sont en unités du plateau, depuis son centre ; le temps est en millisecondes.
import { JETON, L10, L5, QUART, VMAX, depart, ecart, libre } from './physique.js';
const ZONE = 64, SEUIL = 9, MIN = 220, MEMOIRE = 65;   // ZONE : jusqu'où le doigt peut pousser le jeton avant qu'il ne parte
// Un lancer vif reste jouable : la vitesse du doigt est adoucie quand elle monte.
export const force = (v, gain = 1) => Math.min(VMAX, 1000 * (v * gain / 1250) ** .7);
// Commence un geste. a : l'angle du jeton sur la ligne. Rend null si le doigt est trop loin du jeton et de la ligne.
export function saisir(x, y, t, a, milieu, jetons) {
  const [jx, jy] = depart(a), r = Math.hypot(x, y), b = Math.atan2(y, x);
  if (Math.hypot(x - jx, y - jy) > 72) { if (r < L10 || Math.abs(ecart(b, milieu)) > QUART + .2) return null; a = libre(jetons, b, milieu); }
  const [u, v] = depart(a); return { a, milieu, jetons, dx: u - x, dy: v - y, x: u, y: v, pousse: false, passe: [{ t, x, y }], bouge: false };
}
// Le doigt avance. Met à jour g.a, g.x, g.y, et rend { cap, v } quand le jeton part tout seul au bout de la zone.
export function suivre(g, x, y, t, gain) {
  g.passe.push({ t, x, y }); while (g.passe.length > 2 && t - g.passe[0].t > MEMOIRE) g.passe.shift();
  const qx = x + g.dx, qy = y + g.dy, [ox, oy] = depart(g.a), prof = L5 - Math.hypot(qx, qy);
  if (prof < SEUIL) { if (!g.pousse || prof < 0) { g.pousse = false; g.a = libre(g.jetons, Math.atan2(qy, qx), g.milieu); [g.x, g.y] = depart(g.a); return null; } }
  g.pousse = true; const ex = qx - ox, ey = qy - oy, l = Math.hypot(ex, ey) || 1; let n = Math.min(l, ZONE);
  const gene = n => g.jetons.some(p => p.etat === 'jeu' && Math.hypot(ox + ex / l * n - p.x, oy + ey / l * n - p.y) < 2 * JETON + 1); while (n > 0 && gene(n)) n -= 2; n = Math.max(0, n);
  g.x = ox + ex / l * n; g.y = oy + ey / l * n; return n < l ? partir(g, gain) : null;
}
export function lacher(g, x, y, t, gain) { const der = g.passe[g.passe.length - 1]; if (t - der.t > 90) return null; if (x !== der.x || y !== der.y) { const c = suivre(g, x, y, t, gain); if (c) return c; } return partir(g, gain); }
function partir(g, gain) {
  const p = g.passe, n = p.length; if (!g.pousse || n < 2) return null; let t = 0, x = 0, y = 0; for (const e of p) { t += e.t / n; x += e.x / n; y += e.y / n; }
  let tt = 0, tx = 0, ty = 0; for (const e of p) { tt += (e.t - t) ** 2; tx += (e.t - t) * (e.x - x); ty += (e.t - t) * (e.y - y); } if (!tt) return null;
  const vx = tx / tt * 1000, vy = ty / tt * 1000, v = Math.hypot(vx, vy), [ox, oy] = depart(g.a); if (v * gain < MIN || vx * ox + vy * oy >= 0) return null;
  // La direction vient surtout de tout le trajet du doigt, plus sûr que ses derniers millimètres.
  const ex = p[n - 1].x + g.dx - ox, ey = p[n - 1].y + g.dy - oy, l = Math.hypot(ex, ey), part = Math.min(.65, l / 60); const cx = vx / v * (1 - part) + ex / (l || 1) * part, cy = vy / v * (1 - part) + ey / (l || 1) * part;
  return { cap: Math.atan2(cy, cx), v: force(v, gain) };
}
