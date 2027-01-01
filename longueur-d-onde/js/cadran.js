// Le cadran, dessiné en SVG. Le moyeu est à (0, 0), le rayon fait 500 ; 0° est tout à gauche, 180° tout à droite.
import { BANDE } from './regles.js';
export const CIBLE = { 4: '#1fa574', 3: '#ffb01f', 2: '#f0742a' };
const pt = (a, r) => `${(-r * Math.cos(a * Math.PI / 180)).toFixed(1)} ${(-r * Math.sin(a * Math.PI / 180)).toFixed(1)}`, F = 470;   // F : le bord de la face
const part = (a, b) => `M0 0L${pt(a, F)}A${F} ${F} 0 0 1 ${pt(b, F)}Z`;
// cible : un angle, ou null quand elle est cachée. aiguille : un angle, ou null pour ne pas la montrer.
export function cadran({ cible = null, aiguille = null, couleur = '#e8352c', attend = false }) {
  const bandes = cible === null ? '' : [-2, -1, 0, 1, 2].map(k => { const v = 4 - Math.abs(k), c = cible + k * BANDE, a = Math.max(0, c - BANDE / 2), b = Math.min(180, c + BANDE / 2); return b <= a ? '' : `<path d="${part(a, b)}" fill="${CIBLE[v]}"/>${c < 1 || c > 179 ? '' : `<text transform="rotate(${c - 90}) translate(0 ${-F * .875})" dy=".35em">${v}</text>`}`; }).join('');
  const traits = Array.from({ length: 19 }, (_, i) => `<path d="M${pt(i * 10, F - 4)}L${pt(i * 10, F - (i % 9 ? 20 : 36))}"/>`).join('');
  return `<svg class="cadran" viewBox="-512 -512 1024 572" aria-hidden="true"><defs>
    <linearGradient id="bord" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#566675"/><stop offset=".5" stop-color="#2f3b47"/><stop offset="1" stop-color="#202932"/></linearGradient>
    <radialGradient id="face" gradientUnits="userSpaceOnUse" cx="-120" cy="-330" r="720"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#dbe1e7"/></radialGradient>
    <radialGradient id="verre" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${F}"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset=".93" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#000" stop-opacity=".12"/></radialGradient>
    <linearGradient id="lame" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient>
    <radialGradient id="rond" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></radialGradient>
    <clipPath id="dedans"><path d="${part(0, 180)}"/></clipPath></defs>
    <path d="M-508 0A508 508 0 0 1 508 0V18A18 18 0 0 1 490 36H-490A18 18 0 0 1 -508 18Z" fill="url(#bord)"/><path d="${part(0, 180)}" fill="url(#face)"/>
    <g class="traits">${traits}</g><g clip-path="url(#dedans)"><g class="bandes">${bandes}${bandes && `<path d="${part(Math.max(0, cible - 2.5 * BANDE), Math.min(180, cible + 2.5 * BANDE))}" fill="url(#verre)"/>`}</g></g>
    <path d="M-${F} 0A${F} ${F} 0 0 1 ${F} 0" fill="none" stroke="#0d1319" stroke-opacity=".35" stroke-width="5"/>
    ${aiguille === null ? '' : `<g id="aiguille" class="${attend ? 'attend' : ''}" style="transform:rotate(${aiguille - 90}deg)"><path d="M-11 0L-4 -438Q0 -448 4 -438L11 0Z" fill="#000" opacity=".2" transform="translate(7 5)"/>${[couleur, 'url(#lame)'].map(f => `<path d="M-11 0L-4 -438Q0 -448 4 -438L11 0Z" fill="${f}"/>`).join('')}</g>`}
    ${[couleur, 'url(#rond)'].map(f => `<circle r="44" fill="${aiguille === null && f === couleur ? '#3a4653' : f}"/>`).join('')}</svg>`;
}
