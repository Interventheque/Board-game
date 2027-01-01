// Ce que montre l'iPad de la table, en SVG : voies, gares, noms, cartes à piger et panneaux.
// Des fonctions pures : elles reçoivent la vue de la partie et rendent du texte. Les trains sont dans wagons.js.
import { RESEAU } from './reseau.js';
import { TRACE } from './trace.js';
import { LIAISONS, VILLES, COULEURS, POINTS, LOCO } from './regles.js';
import { COUL, JOUEUR, SUR, FOND, OR, symbole, marque, icone, echappe } from './dessins.js';

const V = VILLES.map(k => RESEAU.villes[k]), GRANDES = new Set(['VAN', 'CAL', 'EDM', 'WIN', 'TOR', 'MTL', 'QUE', 'OTT', 'HAL', 'NYC', 'CHG', 'BOS', 'SEA']), DEG = Math.PI / 180;
export const nomCarte = c => c === LOCO ? 'locomotive' : COULEURS[c];
// La carte est dessinée sur 1366 x 1024 points. k : sa taille sur cet écran; X0 : ce qui dépasse à gauche.
export function geometrie(W, H) {
  const k = Math.min(H / 1024, W / 1336), vw = W / k, vh = H / k;
  return { W, H, k, X0: (1366 - vw) / 2, Y0: (1024 - vh) / 2, modele: k > .9 ? '13' : '11' };
}
export const versEcran = (g, x, y) => [(x - g.X0) * g.k, (y - g.Y0) * g.k];
export const versCarte = (g, x, y) => [x / g.k + g.X0, y / g.k + g.Y0];
const carte = (g, dedans) => `<g transform="scale(${g.k}) translate(${-g.X0} ${-g.Y0})">${dedans}</g>`;
const texte = (x, y, t, s, f = '#fff', w = 800, a = 'middle', plus = '') => `<text x="${x}" y="${y}" font-size="${s}" font-weight="${w}" fill="${f}" text-anchor="${a}" ${plus}>${echappe(t)}</text>`;
export const DEFS = `<defs><linearGradient id="pan" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d5f5b"/><stop offset="1" stop-color="#0e3634"/></linearGradient>${FOND.map(([a, b], j) => `<linearGradient id="pj${j}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`).join('')}</defs>`;

// ---------- les voies
export const caseDe = i => TRACE.sl[i];
export const cases = (i, k) => TRACE.voies[i][k];
function ligne(i, k, plus) {
  const c = cases(i, k), w = caseDe(i) / 2 + plus, a = c[0], b = c.at(-1);
  return `M${(a[0] - w * Math.cos(a[2] * DEG)).toFixed(1)} ${(a[1] - w * Math.sin(a[2] * DEG)).toFixed(1)}${c.map(([x, y]) => `L${x} ${y}`).join('')}L${(b[0] + w * Math.cos(b[2] * DEG)).toFixed(1)} ${(b[1] + w * Math.sin(b[2] * DEG)).toFixed(1)}`;
}
const trait = (d, c, w, plus = '') => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linejoin="round" ${plus}/>`;
// choix : la voie touchée, [liaison, côté]. quart : d'où on lit, pour que les symboles restent droits.
export function voies(v, g, quart = 0, choix = null) {
  const s = [], faites = [], SW = TRACE.SW;
  LIAISONS.forEach((l, i) => l.c.forEach((c, k) => {
    const d = ligne(i, k, 2), pris = (v?.voie[i][k] ?? -1) >= 0;
    if (choix && choix[0] === i && choix[1] === k) s.push(trait(d, '#ffd447', SW + 20, 'stroke-opacity=".5" stroke-linecap="round"') + trait(d, '#fff3b8', SW + 12, 'stroke-linecap="round"'));
    if (pris) {   // construite : de la pierre, des traverses et de l'acier, sans la couleur de la voie
      const q = ligne(i, k, 5);
      faites.push(trait(q, '#000', 20, 'stroke-opacity=".35"') + trait(q, '#f3ead6', 18.5) + trait(q, '#4a4744', 16) + trait(q, '#8d7558', 12.5, 'stroke-dasharray="2.6 3.2"') + trait(q, '#26272b', 8.6) + trait(q, '#e4e9ee', 6.8) + trait(q, '#3c3a39', 4.2)); return;
    }
    const nom = c < 0 ? 'gris' : COULEURS[c], w = caseDe(i);
    s.push(trait(d, '#1d2a2c', SW + 3.4, 'stroke-opacity=".55"') + cases(i, k).map(([x, y, t]) => `<g transform="translate(${x} ${y}) rotate(${t})"><rect x="${-w / 2}" y="${-SW / 2}" width="${w}" height="${SW}" rx="2.2" fill="${COUL[nom]}" stroke="#fffaf0" stroke-width=".9"/></g>` + (c < 0 ? `<circle cx="${x}" cy="${y}" r="2.4" fill="#fff"/>` : `<circle cx="${x}" cy="${y}" r="7" fill="${COUL[nom]}" stroke="#fffaf0" stroke-width="1.1"/>${symbole(nom, x, y, 10, quart * 90)}`)).join(''));
  }));
  return carte(g, s.join('') + faites.join(''));
}
export function gares(g, quart = 0, villes = []) {
  const s = V.map((v, i) => { const grande = GRANDES.has(VILLES[i]), r = grande ? 9.6 : 7.8; return `${villes.includes(i) ? `<circle cx="${v.x}" cy="${v.y}" r="19" fill="#ffd447" fill-opacity=".5"/>` : ''}<circle cx="${v.x}" cy="${v.y + 1.5}" r="${r + 1.6}" fill="#000" fill-opacity=".35"/><circle cx="${v.x}" cy="${v.y}" r="${r}" fill="#fff8e8" stroke="#2b1d16" stroke-width="2.2"/><circle cx="${v.x}" cy="${v.y}" r="${r * .48}" fill="${grande ? '#b3232c' : '#2b1d16'}"/>`; }).join('');
  const t = g.modele === '13' ? 18 : 20.5, N = TRACE.noms[`${g.modele}-${quart}`];
  const noms = Object.entries(N).map(([c, [x, y, deux]]) => { const l = deux ? deux.split('|') : [RESEAU.villes[c].nom]; return `<g transform="translate(${x} ${y}) rotate(${quart * 90})" font-size="${t}" font-weight="800" text-anchor="middle" fill="#1d130d" stroke="#fff7e3" stroke-width="4.4" stroke-linejoin="round" paint-order="stroke">${l.map((z, i) => `<text y="${(t * (.32 + .92 * (i - (l.length - 1) / 2))).toFixed(1)}">${echappe(z)}</text>`).join('')}</g>`; }).join('');
  return carte(g, s + noms);
}
// Le mode solo montre un trajet sur la carte : une ligne pointillée entre ses deux villes, avec ses points. liste : { a, b, p, plein }.
export function lignes(g, liste) {
  return carte(g, liste.map(({ a, b, plein }) => { const d = `M${V[a].x} ${V[a].y}L${V[b].x} ${V[b].y}`, o = plein ? 1 : .55; return `<g opacity="${o}">${trait(d, '#fff7e3', plein ? 12 : 9, 'stroke-linecap="round" stroke-opacity=".9"')}${trait(d, '#7a2030', plein ? 7 : 5, 'stroke-linecap="round" stroke-dasharray="1 15"')}</g>`; }).join('')
    + liste.map(({ a, b, p, plein }) => `<g transform="translate(${(V[a].x + V[b].x) / 2} ${(V[a].y + V[b].y) / 2})"><circle r="19" fill="${plein ? '#7a2030' : '#fffaf0'}" stroke="${plein ? '#fff7e3' : '#7a2030'}" stroke-width="3"/>${texte(0, 7.5, p, 22, plein ? '#fff' : '#7a2030', 900)}</g>`).join(''));
}
// La case la plus proche d'un point de la carte : [liaison, côté], ou null si c'est trop loin.
export function voieProche(x, y, portee = 17) {
  let b = null;
  TRACE.voies.forEach((l, i) => l.forEach((c, k) => c.forEach(([cx, cy, t]) => {
    const u = (x - cx) * Math.cos(t * DEG) + (y - cy) * Math.sin(t * DEG), w = -(x - cx) * Math.sin(t * DEG) + (y - cy) * Math.cos(t * DEG), d = Math.hypot(Math.max(0, Math.abs(u) - caseDe(i) / 2), w);
    if (d < portee && (!b || d < b.d)) b = { d, v: [i, k] };
  })));
  return b?.v ?? null;
}

// ---------- les cartes à piger et les panneaux
// haut : quelqu'un est assis en haut, alors la rangée de cartes se tasse à gauche pour lui laisser le bord.
export function disposition(g, haut) {
  const grand = g.W > 1290 && g.H > 860, bas = g.H < 810, cw = bas ? 76 : haut ? (grand ? 88 : 76) : (grand ? 104 : 90), ch = Math.round(cw * .7), large = 7 * cw + 4 * 8 + 24 + 8, x0 = haut ? 31 : Math.round(g.W / 2 - large / 2), y = 26;
  const cartes = [0, 1, 2, 3, 4].map(i => ({ x: x0 + i * (cw + 8), y, w: cw, h: ch })), paquet = { x: x0 + 5 * cw + 4 * 8 + 24, y, w: cw, h: ch }, trajets = { x: x0 + 6 * cw + 4 * 8 + 32, y, w: cw, h: ch };
  const bx = g.W - 26 - 48, menu = { x: bx, y: 26, w: 48, h: 48 }, tourner = { x: bx - 126, y: 26, w: 118, h: 48 };
  const pl = grand ? 306 : 262, yb = Math.min(g.H - pl / 2 - 24, 800 * g.k + 10);
  return { cw, ch, large, x0, y, cartes, paquet, trajets, menu, tourner, pl, cotes: [{ x: g.W * .366, y: g.H - 45, r: 0 }, { x: 45, y: yb, r: 90 }, { x: (x0 + large + 11 + bx - 126) / 2, y: 45, r: 180 }, { x: g.W - 45, y: yb, r: -90 }] };
}
const ombre = (x, y, w, h, r) => `<rect x="${x - 2}" y="${y + 2}" width="${w + 4}" height="${h + 4}" rx="${r + 2}" fill="#000" fill-opacity=".28"/>`;
function plaque(j, p, v, place, actif, w, absent) {
  const J = v.J[j], h = 54, t = SUR[j], z = w / 306;
  let s = `<g transform="translate(${p.x} ${p.y}) rotate(${p.r})">`;
  if (actif) s += `<rect x="${-w / 2 - 5}" y="${-h / 2 - 5}" width="${w + 10}" height="${h + 10}" rx="17" fill="#ffd447" fill-opacity=".9"/>`;
  s += ombre(-w / 2, -h / 2, w, h, 12) + `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="12" fill="url(#pj${j})" stroke="${OR}" stroke-width="2"/>` + marque(j, -w / 2 + 25 * z, 0, 15);
  s += texte(-w / 2 + 46 * z, place.relais || absent ? 0 : 7, place.nom, place.nom.length > 7 ? 15.5 * z : 20 * z, t, 800, 'start') + (place.relais || absent ? texte(-w / 2 + 46 * z, 16, place.relais ? 'robot' : 'absent', 13, t, 700, 'start') : '');
  s += texte(-w / 2 + 138 * z, 9, J.pts, 27 * z, t, 900) + texte(-w / 2 + 160 * z, 8, 'pts', 13 * z, t, 700, 'start');
  [['wagon', J.w], ['cartes', J.nm], ['trajet', J.nt]].forEach(([n, x], q) => { const a = -w / 2 + (197 + q * 40) * z; s += icone(n, a - 5, 0, 18 * z, t) + texte(a + 6 * z, 6, x, 17 * z, t, 800, 'start'); });
  return s + '</g>';
}
// o : { cotes, quart, choix, carte (carte touchée, 0 à 4, -1 pour le paquet), bulle, avis, absents, img }
export function interfaceTable(v, places, g, o) {
  const haut = o.cotes.includes(2), D = disposition(g, haut), img = o.img ?? 'img/', { cw, ch, x0, y, large } = D, tour = v.phase === 'jeu' ? v.tour : -1; let s = DEFS;
  s += ombre(x0 - 11, y - 9, large + 22, ch + 18, 14) + `<rect x="${x0 - 11}" y="${y - 9}" width="${large + 22}" height="${ch + 18}" rx="14" fill="url(#pan)" stroke="${OR}" stroke-width="2"/><path d="M${x0 + 5 * cw + 44} ${y + 3}V${y + ch - 3}" stroke="${OR}" stroke-opacity=".6" stroke-width="1.5"/>`;
  const une = (r, nom, leve) => `<g transform="translate(0 ${leve ? 7 : 0})">${leve ? `<rect x="${r.x - 5}" y="${r.y - 5}" width="${cw + 10}" height="${ch + 10}" rx="12" fill="#ffd447"/>` : ''}<image x="${r.x}" y="${r.y}" width="${cw}" height="${ch}" href="${img}carte-${nom}.webp"/></g>`;
  D.cartes.forEach((r, k) => { s += v.table[k] === null || v.table[k] === undefined ? `<rect x="${r.x}" y="${r.y}" width="${cw}" height="${ch}" rx="7" fill="none" stroke="#fff" stroke-opacity=".3" stroke-dasharray="5 5"/>` : une(r, nomCarte(v.table[k]), o.carte === k); });
  const pile = (r, nom, n, leve) => (n ? `<rect x="${r.x + 3}" y="${r.y + 3}" width="${cw}" height="${ch}" rx="6" fill="#0a2422"/><rect x="${r.x + 1.5}" y="${r.y + 1.5}" width="${cw}" height="${ch}" rx="6" fill="#d9cfb8"/>${une(r, nom, leve)}` : `<rect x="${r.x}" y="${r.y}" width="${cw}" height="${ch}" rx="7" fill="none" stroke="#fff" stroke-opacity=".3" stroke-dasharray="5 5"/>`) + `<g transform="translate(${r.x + cw - 15} ${r.y + ch - 13})"><rect x="-16" y="-11" width="32" height="22" rx="11" fill="#fffaf0" stroke="${OR}" stroke-width="1.5"/>${texte(0, 5.5, n, 16, '#2b1d16')}</g>`;
  s += pile(D.paquet, 'dos', v.pioche + (v.pioche ? 0 : v.defausse), o.carte === -1) + pile(D.trajets, 'dos-trajet', v.trajets, false);
  const bouton = (r, c) => ombre(r.x, r.y, r.w, r.h, 7) + `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="7" fill="#0e3634" stroke="#c99a3c" stroke-width="1.5"/>${c}`;
  if (!o.solo) s += bouton(D.menu, icone('menu', D.menu.x + 24, 50, 24, '#fbf1d9')) + bouton(D.tourner, icone('tourner', D.tourner.x + 22, 50, 24, '#fbf1d9') + texte(D.tourner.x + 42, 56, 'Tourner', 17, '#fbf1d9', 800, 'start'));
  places.forEach((p, j) => { s += plaque(j, D.cotes[o.cotes[j]], v, p, j === tour, D.pl, o.absents?.[j]); });
  // Un mot pour le joueur dont c'est le tour, devant lui.
  if (o.mot && (tour >= 0 || o.solo)) { const p = o.solo ? { x: g.W / 2, y: g.H + 10, r: 0 } : D.cotes[o.cotes[tour]], w = 26 + o.mot.length * 8.1, e = 51, rad = p.r * DEG, x = p.x + e * Math.sin(rad), yy = p.y - e * Math.cos(rad); s += `<g transform="translate(${x} ${yy}) rotate(${p.r})"><rect x="${-w / 2}" y="-15" width="${w}" height="28" rx="14" fill="#fffaf0" stroke="${OR}" stroke-width="2"/>${texte(0, 5, o.mot, 16.5, '#2b1d16')}</g>`; }
  if (o.choix && o.bulle) {
    const [i, k] = o.choix, c = cases(i, k), m = c[c.length >> 1], [x, yy] = versEcran(g, m[0], m[1]), q = o.quart ?? 0, w = Math.max(188, 30 + Math.max(...o.bulle.map(t => t.length)) * 7.4), loin = 54;
    const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][q], demiX = q % 2 ? 30 : w / 2, demiY = q % 2 ? w / 2 : 30;
    // Du côté de la voie où la bulle tient sans la cacher.
    const coin = sens => [Math.max(demiX + 30, Math.min(g.W - demiX - 30, x + dx * loin * sens)), Math.max(demiY + 112, Math.min(g.H - demiY - 84, yy + dy * loin * sens))];
    const ecart = ([u, v]) => Math.abs(u - x) * Math.abs(dx) + Math.abs(v - yy) * Math.abs(dy), [px, py] = ecart(coin(1)) >= loin - 1 ? coin(1) : [coin(1), coin(-1)].sort((u, v) => ecart(v) - ecart(u))[0];
    s += `<g transform="translate(${px} ${py}) rotate(${q * 90})">${ombre(-w / 2, -29, w, 58, 12)}<rect x="${-w / 2}" y="-29" width="${w}" height="58" rx="12" fill="#fffaf0" stroke="${OR}" stroke-width="2.5"/>${texte(0, -5, o.bulle[0], 18, '#2b1d16')}${texte(0, 16, o.bulle[1], 14.5, '#6a4b32', 700)}</g>`;
  }
  if (o.avis) {
    // Pendant le choix des trajets, tout le monde regarde la carte : le mot se met au nord, où il ne cache aucune ville.
    const T = o.avisHaut ? 20 : 26, w = 2.2 * T + o.avis.length * T * .43, m = T * 1.15;
    s += `<g transform="translate(${g.W * (o.avisHaut ? .62 : .5)} ${o.avisHaut ? y + ch + 36 : g.H * .46})">${ombre(-w / 2, -m, w, 2 * m, 14)}<rect x="${-w / 2}" y="${-m}" width="${w}" height="${2 * m}" rx="14" fill="url(#pan)" stroke="${OR}" stroke-width="3"/>${texte(0, T * .34, o.avis, T, '#fbf1d9', 800)}</g>`;
  }
  const c = tour >= 0 ? JOUEUR[tour] : '#1d5f5b';
  return s + `<rect x="5" y="5" width="${g.W - 10}" height="${g.H - 10}" fill="none" stroke="${c}" stroke-width="10"/><rect x="11" y="11" width="${g.W - 22}" height="${g.H - 22}" fill="none" stroke="${OR}" stroke-width="2.2"/>`;
}
export const motVoie = i => { const { n } = LIAISONS[i], p = POINTS[n]; return `${n} wagon${n > 1 ? 's' : ''}, ${p} point${p > 1 ? 's' : ''}`; };
