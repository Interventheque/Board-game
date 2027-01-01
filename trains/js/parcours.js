// Le parcours des points : une voie ferrée étroite qui fait le tour de l'iPad, de 0 à 100. La locomotive de chaque joueur y avance avec ses points.
// Passé 100, elle refait un tour. Sous zéro, elle recule derrière le départ, qui est en bas à gauche.
import { JOUEUR, OR, icone, symbole, echappe } from './dessins.js';
export const bande = g => Math.round(25 * Math.max(.8, Math.min(1, g.k)));   // sa largeur, un peu plus petite sur un petit iPad
const DEG = Math.PI / 180, NOIR = '#3a2a1c', DEDANS = [[0, -1], [1, 0], [0, 1], [-1, 0]], TOUR = [0, 90, 180, -90], DROIT = [180, 270, 0, 90];   // par côté : bas, gauche, haut, droite
// Un point du parcours : sa place, le sens de la marche (en degrés) et le côté de la table qu'il longe.
export function point(g, pts) {
  const M = bande(g) / 2, R = M * 1.6, w = g.W - 2 * M, h = g.H - 2 * M, a = h - 2 * R, b = w - 2 * R, c = R * Math.PI / 2, L = 2 * (a + b) + 4 * c;
  let s = ((pts / 100 * L) % L + L) % L; const X = M, Y = M, X2 = g.W - M, Y2 = g.H - M;
  const coin = (cx, cy, t0, cote) => { const t = (t0 + s / c * 90) * DEG; return { x: cx + R * Math.cos(t), y: cy + R * Math.sin(t), a: t / DEG + 90, c: cote }; };
  if (s <= a) return { x: X, y: Y2 - R - s, a: 270, c: 1 }; s -= a; if (s <= c) return coin(X + R, Y + R, 180, 1); s -= c;
  if (s <= b) return { x: X + R + s, y: Y, a: 360, c: 2 }; s -= b; if (s <= c) return coin(X2 - R, Y + R, 270, 2); s -= c;
  if (s <= a) return { x: X2, y: Y + R + s, a: 90, c: 3 }; s -= a; if (s <= c) return coin(X2 - R, Y2 - R, 0, 3); s -= c;
  if (s <= b) return { x: X2 - R - s, y: Y2, a: 180, c: 0 }; s -= b; return coin(X + R, Y2 - R, 90, 0);
}
// La voie elle-même, dessinée une seule fois avec le fond.
export function voie(g) {
  const B = bande(g), M = B / 2, z = B / 25, { W, H } = g, cadre = (d, r, plus) => `<rect x="${d}" y="${d}" width="${W - 2 * d}" height="${H - 2 * d}" rx="${r}" fill="none" ${plus}/>`, r = 7;
  let s = cadre(M, M, `stroke="#000" stroke-opacity=".22" stroke-width="${B + 5}"`) + `<path fill-rule="evenodd" fill="#f3e8cb" d="M0 0H${W}V${H}H0zM${B + r} ${B}H${W - B - r}a${r} ${r} 0 0 1 ${r} ${r}V${H - B - r}a${r} ${r} 0 0 1 ${-r} ${r}H${B + r}a${r} ${r} 0 0 1 ${-r} ${-r}V${B + r}a${r} ${r} 0 0 1 ${r} ${-r}z"/>` + cadre(B, r, 'stroke="#a78449" stroke-width="1.5"');
  // Les traverses : une par point, plus foncée aux cinq points. Les dizaines sont des gares.
  for (let n = 1; n < 100; n++) { if (n % 5 === 0) continue; const p = point(g, n); s += `<path d="M0 ${-6 * z}V${6 * z}" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.a.toFixed(1)})" stroke="#b79a6c" stroke-width="${4 * z}" stroke-linecap="round"/>`; }
  for (const d of [M - 3.8 * z, M + 3.8 * z]) s += cadre(d, M * 1.6 + M - d, `stroke="${NOIR}" stroke-width="1.6"`);
  for (let n = 0; n < 100; n += 5) { const p = point(g, n), dix = n % 10 === 0; s += `<g transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${TOUR[p.c]}) scale(${z})" text-anchor="middle">${dix ? `<rect x="-14.5" y="-10.5" width="29" height="21" rx="6" fill="${n ? '#fffaf0' : '#7a2030'}" stroke="${n ? '#7a2030' : OR}" stroke-width="2"/><text y="5.7" font-size="16.5" font-weight="900" fill="${n ? '#7a2030' : '#fff3d6'}">${n}</text>` : `<circle r="8.5" fill="#f3e8cb" stroke="#a78449"/><text y="4.2" font-size="11.5" font-weight="800" fill="#6a4b32">${n}</text>`}</g>`; }
  return s;
}
// Sur une même case, les locomotives se rangent côte à côte vers l'intérieur : toutes restent visibles et touchables.
export const rangs = (points, tour = -1) => points.map((p, j) => j === tour ? 0 : points.filter((q, k) => q === p && (k < j || k === tour)).length);
// Elles débordent vers la carte, jamais hors de l'écran : celle dont c'est le tour, plus grande, un peu plus.
export function place(g, pts, rang = 0, actif = false) { const p = point(g, pts), [dx, dy] = DEDANS[p.c], d = (actif ? 29 : 20) - bande(g) / 2 + rang * 19; return { ...p, x: p.x + dx * d, y: p.y + dy * d }; }
// Ce qui change pendant qu'une locomotive roule : sa place, son angle et le côté d'où on la voit.
export const pose = q => ({ place: `translate(${q.x.toFixed(1)} ${q.y.toFixed(1)})`, tour: `rotate(${(((q.a - DROIT[q.c]) % 360 + 540) % 360 - 180).toFixed(1)})`, x: q.c * 144 });
const TAILLE = 82;
export function locomotive(j, q, { actif = false, tours = 0, img = 'img/' } = {}) {
  const p = pose(q), t = actif ? 104 : TAILLE, [dx, dy] = DEDANS[q.c];
  return `<g data-loco="${j}" transform="${p.place}"><g class="tourne" transform="${p.tour}">${actif ? `<g transform="rotate(${DROIT[q.c]})"><g class="halo"><rect x="-43" y="-25" width="86" height="50" rx="25" fill="#ffd447" fill-opacity=".5"/><rect x="-38" y="-20" width="76" height="40" rx="20" fill="#ffd447"/></g></g>` : ''}<svg x="${-t / 2}" y="${-t / 2}" width="${t}" height="${t}" viewBox="${p.x} ${j * 144} 144 144"><image width="576" height="576" href="${img}locos.webp"/></svg></g>${tours ? `<g transform="translate(${dx * 30} ${dy * 30}) rotate(${TOUR[q.c]})"><rect x="-23" y="-10" width="46" height="20" rx="10" fill="#7a2030" stroke="#fff3d6"/><text y="5" text-anchor="middle" font-size="14" font-weight="900" fill="#fff3d6">${tours > 0 ? '+100' : 'sous 0'}</text></g>` : ''}</g>`;
}
export const tours = p => p >= 100 ? 1 : p < 0 ? -1 : 0;
// sauf : celles qui roulent en ce moment, dessinées à part.
export function locomotives(g, points, tour, { sauf = [], img } = {}) { const R = rangs(points, tour); return points.map((p, j) => sauf.includes(j) ? '' : locomotive(j, place(g, p, R[j], j === tour), { actif: j === tour, tours: tours(p), img })).join(''); }
// La locomotive sous le doigt, ou -1. La zone à toucher est plus grande que le dessin.
export function touchee(g, points, x, y) {
  const R = rangs(points); let b = -1, d = 36; points.forEach((p, j) => { const q = place(g, p, R[j]), e = Math.hypot(q.x - x, q.y - y); if (e < d) { d = e; b = j; } }); return b;
}
// Un joueur qui attend : son nom et ses wagons, parce que les wagons annoncent la fin.
export function etiquette(j, p, J, nom, etat, k = 1, longue = 0) {
  const w = 76 + nom.length * 9.4 + (etat ? etat.length * 7 + 8 : 0) + (longue ? 46 : 0), presque = J.w <= 8;
  return `<g transform="translate(${p.x} ${p.y}) rotate(${p.r}) scale(${k})"><rect x="${-w / 2 + 1}" y="-14" width="${w}" height="33" rx="9" fill="#1a0f08" fill-opacity=".28"/><rect x="${-w / 2}" y="-17" width="${w}" height="33" rx="9" fill="${presque ? '#7a2030' : '#fbf3df'}" stroke="${presque ? '#ffd447' : '#a78449'}" stroke-width="${presque ? 2.5 : 1.4}"/><rect x="${-w / 2 + 5}" y="-12" width="9" height="23" rx="3" fill="${JOUEUR[j]}" stroke="#a78449" stroke-width=".8"/><text x="${-w / 2 + 21}" y="5.5" font-size="17" font-weight="800" fill="${presque ? '#fff3d6' : '#2b1d16'}">${echappe(nom)}${etat ? `<tspan font-size="13" font-weight="600"> ${etat}</tspan>` : ''}</text>${longue ? `<rect x="${w / 2 - 98}" y="-12" width="43" height="23" rx="7" fill="#7a2030" stroke="#ffd447"/>${symbole('rose', w / 2 - 87, -.5, 14, 0, '#ffd447')}<text x="${w / 2 - 78}" y="5" font-size="15" font-weight="800" fill="#fff3d6">${longue}</text>` : ''}${icone('wagon', w / 2 - 40, 0, 22, presque ? '#ffd447' : '#6a3a16')}<text x="${w / 2 - 26}" y="5.5" font-size="18" font-weight="900" fill="${presque ? '#ffd447' : '#2b1d16'}">${J.w}</text></g>`;
}
