// Le dessin du plateau, en SVG. Une case fait 78 unités et l'espace entre deux cases, où vont les murs, 18.
import { N } from './regles.js';
export const CASE = 78, JOINT = 18, PAS = CASE + JOINT, BORD = 44, TAILLE = BORD * 2 + N * PAS - JOINT;
export const COULEURS = ['#cf4a35', '#3a78b8'], SOMBRES = ['#8f2a1c', '#21507f'];
const debut = i => BORD + i * PAS, rect = (x, y, w, h, r, plus = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ${plus}/>`;
export const defs = `<defs>${COULEURS.map((c, i) => `<radialGradient id="pion${i}" cx=".38" cy=".3" r=".85"><stop stop-color="#fff" stop-opacity=".75"/><stop offset=".22" stop-color="${c}"/><stop offset="1" stop-color="${SOMBRES[i]}"/></radialGradient>`).join('')}
<filter id="ombre" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="3.500" flood-color="#1a0b04" flood-opacity=".65"/></filter><clipPath id="coupe"><rect width="174" height="20" rx="6"/></clipPath></defs>`;
// Une latte de bois de 174 sur 20. Celles de la réserve sont teintes à la couleur du joueur ; une fois posées, toutes sont pareilles.
export const latte = (teinte = '') => `<g clip-path="url(#coupe)"><image href="${new URL('../img/mur.webp', import.meta.url).pathname}" width="174" height="20" preserveAspectRatio="none"/>${teinte && `<rect width="174" height="20" fill="${teinte}" opacity=".8"/><rect width="174" height="5" fill="#fff" opacity=".22"/>`}</g>`;
export const centre = (l, c) => [debut(c) + CASE / 2, debut(l) + CASE / 2];
export function boite(m) { const L = CASE * 2 + JOINT, e = JOINT + 2; return m.sens === 'h' ? [debut(m.c), debut(m.l) + CASE - 1, L, e] : [debut(m.c) + CASE - 1, debut(m.l), e, L]; }
export function mur(m, teinte = '', plus = '') { const [x, y] = boite(m);
  return `<g ${plus}><g filter="url(#ombre)"><g transform="translate(${x} ${y})${m.sens === 'v' ? ' translate(20 0) rotate(90)' : ''}">${latte(teinte)}</g></g></g>`; }
// Le mur qu'on est en train de placer : entouré de blanc s'il est permis, de noir et pâle sinon.
export const essai = (m, coul, permis) => { const [x, y, w, h] = boite(m); return rect(x - 6, y - 6, w + 12, h + 12, 12, `fill="${permis ? '#fff' : '#120905'}"`) + mur(m, COULEURS[coul], permis ? '' : 'opacity=".45"'); };
export function fond(s) {
  let o = `<image href="${new URL('../img/plateau.webp', import.meta.url).pathname}" width="${TAILLE}" height="${TAILLE}"/>`;
  // L'arrivée de chacun : une bande de sa couleur, sur le bord d'en face.
  s.joueurs.forEach((j, i) => { const L = TAILLE - 2 * BORD, loin = TAILLE - 32; o += rect(...[[BORD, 20, L, 12], [loin, BORD, 12, L], [BORD, loin, L, 12], [20, BORD, 12, L]][j.cote], 6, `fill="${COULEURS[i]}"`); });
  return o;
}
export const point = (l, c, i) => { const [x, y] = centre(l, c); return `<circle cx="${x}" cy="${y}" r="15" fill="${COULEURS[i]}" stroke="#fff" stroke-width="6"/>`; };
export function pion(l, c, i, plus = '') { const [x, y] = centre(l, c);
  return `<g style="transform:translate(${x}px,${y}px)" ${plus}><g filter="url(#ombre)"><circle r="29" fill="${SOMBRES[i]}"/><circle r="29" cy="-4" fill="url(#pion${i})"/><circle r="12" cy="-4" fill="none" stroke="#fbe9c8" stroke-width="4" opacity=".8"/></g></g>`; }
