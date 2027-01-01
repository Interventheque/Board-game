// Le robot : il essaie chaque bille avec chaque quart de tour, puis regarde les réponses. Plus il voit loin, plus il est fort.
import { LIGNES, TOURNE, quart, rang, vers } from './regles.js';
// Un côté du plateau = deux nombres de 18 bits : les quarts 0 et 1, puis 2 et 3.
const COMPTE = new Uint8Array(1 << 18); for (let i = 1; i < COMPTE.length; i++) COMPTE[i] = COMPTE[i >> 1] + (i & 1);
const TOUR = [0, 1].map(sens => Uint16Array.from({ length: 512 }, (_, m) => { let r = 0; for (let p = 0; p < 9; p++) if (m >> p & 1) r |= 1 << vers(p, sens); return r; }));
const bit = k => 1 << rang(k) + 9 * (quart(k) & 1), moitie = k => quart(k) >> 1, somme = (l, h) => l.filter(k => moitie(k) === h).reduce((a, k) => a | bit(k), 0);
const HAUT = Int32Array.from(LIGNES, l => somme(l, 0)), BAS = Int32Array.from(LIGNES, l => somme(l, 1)), POIDS = [0, 1, 6, 25, 70], GAGNE = 1e5;
const tourne = (v, d, sens) => v & ~(511 << d) | TOUR[sens][v >> d & 511] << d;
// La valeur d'une position pour le côté a : ±GAGNE si quelqu'un a cinq billes, 0 si les deux les ont.
function valeur(a0, a1, b0, b1) {
  let v = 0, moi = false, lui = false;
  for (let i = 0; i < HAUT.length; i++) { const a = COMPTE[a0 & HAUT[i]] + COMPTE[a1 & BAS[i]], b = COMPTE[b0 & HAUT[i]] + COMPTE[b1 & BAS[i]]; if (a && b) continue; if (a === 5) moi = true; else if (b === 5) lui = true; else v += POIDS[a] - POIDS[b]; }
  return moi || lui ? moi && lui ? 0 : moi ? GAGNE : -GAGNE : v;
}
const aCinq = (a0, a1) => { for (let i = 0; i < HAUT.length; i++) if (COMPTE[a0 & HAUT[i]] + COMPTE[a1 & BAS[i]] === 5) return true; return false; };
// Tous les tours possibles pour a : [valeur, coups, a0, a1, b0, b1, fini]. tournerSeul : la bille est déjà posée.
function suites(a0, a1, b0, b1, tournerSeul = false) {
  const l = [], reste = 35 - COMPTE[a0] - COMPTE[a1] - COMPTE[b0] - COMPTE[b1];
  for (let k = 0; k < (tournerSeul ? 1 : 36); k++) {
    let p0 = a0, p1 = a1; if (!tournerSeul) { const b = bit(k); if (moitie(k)) { if ((a1 | b1) & b) continue; p1 |= b; } else { if ((a0 | b0) & b) continue; p0 |= b; } if (aCinq(p0, p1)) return [[GAGNE, [k], p0, p1, b0, b1, true]]; }
    let inutile = false;
    for (let t = 0; t < 8; t++) {
      const d = (t >> 1 & 1) * 9, sens = t & 1, bas = t > 3, x0 = bas ? p0 : tourne(p0, d, sens), x1 = bas ? tourne(p1, d, sens) : p1, y0 = bas ? b0 : tourne(b0, d, sens), y1 = bas ? tourne(b1, d, sens) : b1;
      if (x0 === p0 && x1 === p1 && y0 === b0 && y1 === b1) { if (inutile) continue; inutile = true; }   // tourner un quart vide : une seule fois suffit
      const v = valeur(x0, x1, y0, y1), fini = reste <= (tournerSeul ? -1 : 0) || Math.abs(v) === GAGNE || v === 0 && aCinq(x0, x1); l.push([fini && Math.abs(v) !== GAGNE ? 0 : v, tournerSeul ? [TOURNE + t] : [k, TOURNE + t], x0, x1, y0, y1, fini]);
    }
  }
  return l.sort((x, y) => y[0] - x[0]);
}
// La meilleure valeur que b peut obtenir en un tour, sans garder les coups.
function meilleur(a0, a1, b0, b1) {
  let v = -Infinity; const pleins = COMPTE[a0] + COMPTE[a1] + COMPTE[b0] + COMPTE[b1];
  for (let k = 0; k < 36; k++) {
    let p0 = b0, p1 = b1; const b = bit(k); if (moitie(k)) { if ((a1 | b1) & b) continue; p1 |= b; } else { if ((a0 | b0) & b) continue; p0 |= b; }
    for (let t = 0; t < 8; t++) {
      const d = (t >> 1 & 1) * 9, sens = t & 1, w = t > 3 ? valeur(p0, tourne(p1, d, sens), a0, tourne(a1, d, sens)) : valeur(tourne(p0, d, sens), p1, tourne(a0, d, sens), a1);
      if (w === GAGNE) return w; if (w > v) v = w;
    }
    if (aCinq(p0, p1)) return GAGNE;
  }
  return pleins >= 35 && v !== -GAGNE ? 0 : v;
}
// La valeur pour b, qui joue. Toutes ses réponses comptent : en oublier une ferait croire à une victoire.
let arret = Infinity;
function voir([, , a0, a1, b0, b1], reste, alpha, beta) {
  if (reste <= 1) return meilleur(a0, a1, b0, b1); if (performance.now() > arret) throw arret; const l = suites(b0, b1, a0, a1); if (!l.length) return 0; if (l[0][0] === GAGNE) return GAGNE + reste;
  let v = -Infinity; for (const x of l) { const w = x[6] ? x[0] : -voir(x, reste - 1, -beta, -alpha); if (w > v) v = w; if (v > alpha) alpha = v; if (alpha >= beta) break; } return v;
}
export const NIVEAUX = { facile: { loin: 1, distrait: .35 }, normal: { loin: 2, distrait: 0 }, difficile: { loin: 3, distrait: 0, temps: 900 } };
// Rend les coups du tour : [bille, quart de tour], [bille] si elle gagne, ou [quart de tour] si la bille est posée.
export function choisir(s, niveau = 'normal', hasard = Math.random, { loin, distrait, temps = Infinity } = NIVEAUX[niveau]) {
  const c = [0, 0, 0, 0]; s.cases.forEach((qui, k) => { if (qui !== null) c[(qui === s.tour ? 0 : 2) + moitie(k)] |= bit(k); });
  let l = suites(...c, s.phase === 'tourner'); if (l[0][0] === GAGNE) return l[0][1];
  // Distrait, il joue parfois sans regarder : on peut alors le battre.
  if (distrait && hasard() < distrait) return l[Math.floor(hasard() * l.length)][1];
  const trier = notes => notes.map(([v, x]) => [v + hasard() * 3, x]).sort((x, y) => y[0] - x[0]).map(x => x[1]);   // un peu de hasard entre des coups qui se valent
  l = trier(l.map(x => [x[0], x]));
  if (loin > 1) l = trier(l.map(x => [x[6] ? x[0] : -voir(x, 1, -Infinity, Infinity), x]));
  // Les plus prometteurs, un tour plus loin. Quand le temps est fini, le meilleur trouvé jusque-là est joué.
  arret = performance.now() + temps;
  try {
    for (let d = 3; d <= loin; d++) { let haut = -Infinity; for (const x of l.slice(0, 60)) { const v = x[6] ? x[0] : -voir(x, d - 1, -Infinity, -haut); if (v > haut) { haut = v; l = [x, ...l.filter(y => y !== x)]; } } if (Math.abs(haut) >= GAGNE) break; }
  } catch (e) { if (e !== arret) throw e; } finally { arret = Infinity; }
  return l[0][1];
}
