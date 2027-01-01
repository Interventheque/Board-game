// Le mouvement des jetons. Pas d'écran ici : le jeu, le robot et les tests s'en servent. 32 unités font un pouce d'un vrai plateau.
export const TAILLE = 968, SURFACE = 416, L5 = 384, L10 = 256, L15 = 128, TROU = 22, FOSSE = 462, JETON = 20, POTEAU = 6;
export const POTEAUX = Array.from({ length: 8 }, (_, k) => [L15 * Math.cos((k + .5) * Math.PI / 4), L15 * Math.sin((k + .5) * Math.PI / 4)]);
export const DT = 1 / 480, FREIN = 1100, VMAX = 2700;
const REBOND = .9, CAOUTCHOUC = .78, MOU = .35, DD = 4 * JETON * JETON, DP = (JETON + POTEAU) ** 2, PRES = (L15 + JETON + POTEAU) ** 2, LOIN = (L15 - JETON - POTEAU) ** 2, ASSEZ = (FOSSE - JETON) ** 2;
// etat : 'jeu' sur le plateau, 'trou' tombé au centre, 'fosse' tombé à côté. x, y partent du centre ; a est l'angle du bois, w sa vitesse.
export const jeton = (camp, x, y, vx = 0, vy = 0) => ({ camp, x, y, vx, vy, a: 0, w: 0, etat: 'jeu', bouge: vx !== 0 || vy !== 0, touche: false });
// Avance d'un pas de DT. dire(nom, force, x, y) raconte les chocs. Rend vrai tant que quelque chose bouge.
export function pas(js, dire) {
  let vie = false;
  for (const p of js) {
    if (!p.bouge) continue;
    const v = Math.hypot(p.vx, p.vy), r2 = p.x * p.x + p.y * p.y; let f = p.etat === 'fosse' ? FREIN * 1.6 : FREIN;
    if (p.etat === 'jeu' && r2 < TROU * TROU) {
      // Au-dessus du trou : il tombe s'il ne va pas trop vite pour la longueur de vide qu'il traverse. Sinon le bord le freine et le dévie.
      const d = Math.sqrt(r2), long = Math.sqrt(1 - d / TROU);
      if (v < 130 + 560 * long) { p.etat = 'trou'; p.touche = true; p.bouge = false; dire?.('trou', v, p.x, p.y); continue; }
      f *= 2.2; p.vx -= p.x * 90 * DT; p.vy -= p.y * 90 * DT;
    }
    if (v <= f * DT) { p.vx = p.vy = p.w = 0; p.bouge = false; continue; }
    const k = 1 - f * DT / v; p.vx *= k; p.vy *= k; p.x += p.vx * DT; p.y += p.vy * DT; p.a += p.w * DT; p.w *= 1 - 1.6 * DT; vie = true;
    const q = p.x * p.x + p.y * p.y;
    if (p.etat === 'jeu') {
      if (q > SURFACE * SURFACE) { p.etat = 'fosse'; p.vx *= .6; p.vy *= .6; }
      else if (q < PRES && q > LOIN) for (const [x, y] of POTEAUX) {
        const dx = p.x - x, dy = p.y - y, d2 = dx * dx + dy * dy; if (d2 >= DP) continue;
        const d = Math.sqrt(d2) || 1, nx = dx / d, ny = dy / d, n = p.vx * nx + p.vy * ny; p.x = x + nx * (JETON + POTEAU); p.y = y + ny * (JETON + POTEAU);
        if (n < 0) { const g = p.vy * nx - p.vx * ny; p.vx -= (1 + CAOUTCHOUC) * n * nx; p.vy -= (1 + CAOUTCHOUC) * n * ny; p.w -= g / JETON * .3; dire?.('poteau', -n, p.x, p.y); }
      }
    } else if (q > ASSEZ) {   // le bord de la fosse
      const d = Math.sqrt(q), nx = p.x / d, ny = p.y / d, n = p.vx * nx + p.vy * ny; p.x = nx * (FOSSE - JETON); p.y = ny * (FOSSE - JETON);
      if (n > 0) { p.vx -= (1 + MOU) * n * nx; p.vy -= (1 + MOU) * n * ny; dire?.('fosse', n, p.x, p.y); }
    }
  }
  for (let i = 0; i < js.length; i++) for (let j = i + 1; j < js.length; j++) {
    const p = js[i], q = js[j]; if (!p.bouge && !q.bouge || p.etat !== 'jeu' || q.etat !== 'jeu') continue;
    const dx = q.x - p.x, dy = q.y - p.y, d2 = dx * dx + dy * dy; if (d2 >= DD) continue;
    const d = Math.sqrt(d2) || 1, nx = d2 ? dx / d : 1, ny = dy / d, trop = (2 * JETON - d) / 2; p.x -= nx * trop; p.y -= ny * trop; q.x += nx * trop; q.y += ny * trop;
    const n = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny; p.touche = q.touche = true; if (n <= 0) continue;
    const g = (p.vy - q.vy) * nx - (p.vx - q.vx) * ny, k = (1 + REBOND) / 2 * n; p.vx -= k * nx; p.vy -= k * ny; q.vx += k * nx; q.vy += k * ny;
    p.w -= g / JETON * .25; q.w -= g / JETON * .25; p.bouge = q.bouge = vie = true; dire?.('clac', n, (p.x + q.x) / 2, (p.y + q.y) / 2);
  }
  return vie;
}
// Jusqu'à l'arrêt. Pour le robot et les tests.
export function finirCoup(js) { let k = 0; while (pas(js) && ++k < 4000); return js; }
// La place sur la ligne de départ : a est l'angle autour du centre. Chacun garde le quart de plateau devant soi.
export const QUART = Math.PI / 4;
export const depart = a => [L5 * Math.cos(a), L5 * Math.sin(a)];
export const ecart = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
// L'endroit libre le plus proche de celui qu'on demande, quand un jeton arrêté touche la ligne.
export function libre(js, a, milieu) {
  const borne = Math.max(-QUART, Math.min(QUART, ecart(a, milieu))), ok = t => { const [x, y] = depart(milieu + t); return js.every(p => p.etat !== 'jeu' || (p.x - x) ** 2 + (p.y - y) ** 2 >= DD + 4); };
  for (let d = 0; d < 2 * QUART; d += .004) for (const t of [borne + d, borne - d]) if (Math.abs(t) <= QUART && ok(t)) return milieu + t;
  return milieu + borne;
}
