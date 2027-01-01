// Le dessin du plateau, en SVG. Une case fait 78 unités et l'espace entre deux cases, où vont les murs, 18.
import { N } from './regles.js';
export const CASE = 78, JOINT = 18, PAS = CASE + JOINT, BORD = 44, TAILLE = BORD * 2 + N * PAS - JOINT;
export const COULEURS = ['#e4483d', '#3f83de', '#f5ab1c', '#2bb28b'], SOMBRES = ['#a82a22', '#245aa8', '#c07c05', '#17805f'];
const debut = i => BORD + i * PAS, rect = (x, y, w, h, r, plus = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ${plus}/>`;
export const defs = `<defs><linearGradient id="dalle" x2="0" y2="1"><stop stop-color="#f4f7f9"/><stop offset="1" stop-color="#dfe5ea"/></linearGradient>
${COULEURS.map((c, i) => `<linearGradient id="verre${i}" x2=".5" y2="1"><stop stop-color="${c}"/><stop offset="1" stop-color="${SOMBRES[i]}"/></linearGradient><radialGradient id="pion${i}" cx=".36" cy=".3" r=".8"><stop stop-color="#fff" stop-opacity=".9"/><stop offset=".16" stop-color="${c}"/><stop offset="1" stop-color="${SOMBRES[i]}"/></radialGradient>`).join('')}
<filter id="ombre" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="4" stdDeviation="3.500" flood-color="#0b151d" flood-opacity=".5"/></filter></defs>`;
export const centre = (l, c) => [debut(c) + CASE / 2, debut(l) + CASE / 2];
export function boite(m) { const L = CASE * 2 + JOINT, e = JOINT + 2; return m.sens === 'h' ? [debut(m.c), debut(m.l) + CASE - 1, L, e] : [debut(m.c) + CASE - 1, debut(m.l), e, L]; }
export function mur(m, coul, plus = '') { const [x, y, w, h] = boite(m), v = m.sens === 'v';
  return `<g ${plus}>${rect(x, y, w, h, 7, `fill="url(#verre${coul})" filter="url(#ombre)"`)}${rect(x + 5, y + 4, v ? 4 : w - 10, v ? h - 10 : 4, 2, 'fill="#fff" opacity=".5"')}</g>`; }
// Le mur qu'on est en train de placer : entouré de blanc s'il est permis, de noir et rayé sinon.
export const essai = (m, coul, permis) => { const [x, y, w, h] = boite(m); return rect(x - 6, y - 6, w + 12, h + 12, 12, `fill="${permis ? '#fff' : '#11181f'}"`) + mur(m, coul, permis ? '' : 'opacity=".45"'); };
export function fond(s) {
  let o = rect(8, 8, TAILLE - 16, TAILLE - 16, 26, 'fill="#2c3641" stroke="#465361" stroke-width="5"');
  for (let l = 0; l < N; l++) for (let c = 0; c < N; c++) o += rect(debut(c), debut(l), CASE, CASE, 10, 'fill="url(#dalle)"');
  // L'arrivée de chacun : une bande de sa couleur, sur le bord d'en face.
  s.joueurs.forEach((j, i) => { const L = TAILLE - 2 * BORD, loin = TAILLE - 32; o += rect(...[[BORD, 20, L, 12], [loin, BORD, 12, L], [BORD, loin, L, 12], [20, BORD, 12, L]][j.cote], 6, `fill="${COULEURS[i]}"`); });
  return o;
}
export const point = (l, c, i) => { const [x, y] = centre(l, c); return `<circle cx="${x}" cy="${y}" r="15" fill="${COULEURS[i]}" stroke="#fff" stroke-width="6"/>`; };
export function pion(l, c, i, plus = '') { const [x, y] = centre(l, c);
  return `<g style="transform:translate(${x}px,${y}px)" ${plus}><g filter="url(#ombre)"><circle r="29" fill="${SOMBRES[i]}"/><circle r="29" cy="-4" fill="url(#pion${i})"/><circle r="12" cy="-4" fill="none" stroke="#fff" stroke-width="4" opacity=".85"/></g></g>`; }
