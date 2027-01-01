// Le billet de train de chaque joueur, au bord de l'iPad : son nom, ses points, ses wagons, ses cartes et ses trajets.
import { JOUEUR, icone, symbole, echappe } from './dessins.js';
const ENCRE = '#2b1d16', DOUX = '#8a6a48', LOCO = 53;   // l'image d'une locomotive vue de trois quarts, sur la planche du joueur (wagons.js)
const texte = (x, y, t, s, f = ENCRE, w = 800, a = 'middle', plus = '') => `<text x="${x}" y="${y}" font-size="${s}" font-weight="${w}" fill="${f}" text-anchor="${a}" ${plus}>${echappe(t)}</text>`;
const loco = (j, x, y, t, img) => `<svg x="${x - t / 2}" y="${y - t / 2}" width="${t}" height="${t}" viewBox="${LOCO % 12 * 144} ${Math.floor(LOCO / 12) * 144} 144 144"><image width="1728" height="1152" href="${img}trains-${j}-0.webp"/></svg>`;
export const BILLET = { w: 322, h: 70 };
const TITRE = 'font-family="Josefin Sans, Avenir Next, Futura, sans-serif"';
const large = nom => nom.length > 9 ? 16 : nom.length > 7 ? 18.5 : 21;
// Un vieux billet de papier, avec un talon à la couleur du joueur, des encoches et un pointillé à détacher.
function papier(j, J, nom, etat, actif, img, longue) {
  const { w, h } = BILLET, x = -w / 2, y = -h / 2, t = 74, presque = J.w <= 8, e = 7, c = JOUEUR[j] === '#ffffff' ? '#c9ccd2' : JOUEUR[j], n = 6;
  const bord = `M${x + 9} ${y}H${x + t - e}a${e} ${e} 0 0 0 ${2 * e} 0H${x + w - 9}a9 9 0 0 0 9 9V${y + h - 9}a9 9 0 0 0 -9 9H${x + t + e}a${e} ${e} 0 0 0 ${-2 * e} 0H${x + 9}a9 9 0 0 0 -9 -9V${y + 9}a9 9 0 0 0 9 -9z`;
  let s = `<path d="${bord}" transform="translate(1.5 ${actif ? 7 : 3})" fill="#1a0f08" fill-opacity="${actif ? .38 : .26}"/>`;
  if (actif) s += `<path d="${bord}" fill="none" stroke="#ffd447" stroke-width="11" stroke-linejoin="round" stroke-opacity=".95"/>`;
  s += `<path d="${bord}" fill="#fbf3df"/><clipPath id="t${j}"><path d="${bord}"/></clipPath><g clip-path="url(#t${j})"><rect x="${x}" y="${y}" width="${t}" height="${h}" fill="url(#pj${j})"/>${j === 2 ? `<rect x="${x + t - 3}" y="${y}" width="3" height="${h}" fill="#b9bcc4"/>` : ''}<rect x="${x + t}" y="${y + h - 27}" width="${w - t}" height="27" fill="#efe1bf"/></g>`;
  s += `<path d="${bord}" fill="none" stroke="${actif ? '#8a5a12' : '#a78449'}" stroke-width="1.5"/><path d="M${x + t} ${y + e + 4}V${y + h - e - 3}" stroke="${j === 2 ? '#8f939c' : '#fbf3df'}" stroke-width="2.2" stroke-dasharray="1 5" stroke-linecap="round"/>`;
  s += loco(j, x + t / 2 + 1, 0, 98, img);
  // La plus longue ligne : un ruban dans le billet, entre le nom et les points.
  if (longue) { const mot = nom.length < 9 && !etat, l = mot ? 84 : 48, a = x + w - 66; s += `<path d="M${a - l} ${y + 10}H${a}V${y + 33}H${a - l}L${a - l + 7} ${y + 21.5}z" fill="#7a2030"/>${symbole('rose', a - l + 19, y + 21.5, 15, 0, '#ffd447')}${texte(a - 5, y + 27, mot ? `Ligne ${longue}` : longue, 15, '#fff3d6', 800, 'end')}`; }
  s += texte(x + t + 15, y + 29, nom, large(nom), ENCRE, 700, 'start', TITRE) + (etat ? texte(x + t + 15 + nom.length * large(nom) * .6 + 8, y + 28, etat, 13, DOUX, 700, 'start') : '');
  [['wagon', J.w, 'wagons'], ['cartes', J.nm, 'cartes'], ['trajet', J.nt, 'trajets']].forEach(([i, v], q) => { const a = x + t + 13 + q * 53; s += icone(i, a + 11, y + h - 13.5, 23, !q && presque ? '#b3232c' : '#6a3a16') + texte(a + 25, y + h - 7, v, 20, !q && presque ? '#b3232c' : ENCRE, 800, 'start'); });
  const r = x + w - 36; return s + `<circle cx="${r}" cy="-1" r="27.5" fill="#fbf3df" stroke="#a78449" stroke-width="1.5"/><circle cx="${r}" cy="-1" r="24.5" fill="none" stroke="#a78449" stroke-width=".8"/>` + texte(r, 7, J.pts, J.pts > 99 ? 24 : 29, '#7a2030', 900) + texte(r, 17.5, 'points', 10.5, DOUX, 800);
}
export function billet(j, p, v, place, actif, taille, absent, img = 'img/', longue = 0) {
  const etat = place.relais ? 'robot' : absent ? 'absent' : '', k = taille * (actif ? 1.07 : .93);
  return `<g transform="translate(${p.x} ${p.y}) rotate(${p.r}) scale(${k.toFixed(3)})">${papier(j, v.J[j], place.nom, etat, actif, img, longue)}</g>`;
}
