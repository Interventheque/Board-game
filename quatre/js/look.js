// What the iPad and the phones draw alike: the cards of Quatre. The paper comes from css/cards.css, the rest from css/quatre.css.
import { CARDS } from './rules.js';
export const NAME = 'Quatre', CALL = 'Carte !';   // the name of the game, and the word said with one card left
export const INK = [{ name: 'rouge', c: '#cf2b28', on: '#fdf6e6' }, { name: 'jaune', c: '#f0b51c', on: '#38270a' }, { name: 'vert', c: '#2c8f45', on: '#fdf6e6' }, { name: 'bleu', c: '#2260bd', on: '#fdf6e6' }], DARK = '#26222b';
export const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
// One shape per colour, for those who do not see the colours alike: a flame, a sun, a leaf, a moon. Drawn in a square of 100.
const rays = Array.from({ length: 8 }, (_, i) => `<path transform="rotate(${i * 45} 50 50)" d="M50 0 61 24H39z"/>`).join('');
export const SHAPES = [
  '<path d="M52 1c3 21 30 31 30 62a32 34 0 0 1-64 0c0-15 8-22 12-34 6 4 9 9 10 15C47 32 53 20 52 1z"/>',
  `<circle cx="50" cy="50" r="25"/>${rays}`,
  '<path d="M8 92C2 40 34 6 95 5c2 58-28 92-72 80l20-31-29 38z"/>',
  '<path d="M66 4a48 48 0 1 0 29 69A42 42 0 0 1 66 4z"/>',
];
export const shape = (c, fill = 'currentColor') => `<svg class="shape" viewBox="0 0 100 100" fill="${fill}" aria-hidden="true">${SHAPES[c]}</svg>`;
const line = inside => `<svg class="sign" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="5.500" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inside}</svg>`;
const SIGNS = {
  // An arrow that leaps over somebody; an arrow that comes back.
  passe: line('<path d="M6 31C10 9 36 7 41 27"/><path d="M31.500 20.500 41.500 28.500 46 17"/><circle cx="24" cy="36" r="5.500" fill="currentColor" stroke="none"/>'),
  tour: line('<path d="M10 42V19a12.500 12.500 0 0 1 25 0v20"/><path d="M25.500 30.500 35 41l9.500-10.500"/>'),
};
// The four shapes together, in clearer colours because they lie on the dark. far: what is left free between them.
const GLOW = ['#ee4a40', '#f7c02b', '#47b55f', '#4f8ef0'], four = (far = 53, h = 100) => `<svg class="four" viewBox="0 0 100 ${h}" aria-hidden="true">${SHAPES.map((p, c) => `<g fill="${GLOW[c]}" transform="translate(${c % 2 * far + (100 - far - 43) / 2} ${(c > 1) * (far + h - 100) + (100 - far - 43) / 2}) scale(.43)">${p}</g>`).join('')}</svg>`;
const text = v => v === 'plus2' ? '+2' : v === 'plus4' ? '+4' : typeof v === 'number' ? `${v}` : null;
export const label = id => { const { c, v } = CARDS[id], n = { passe: 'passe', tour: 'demi-tour', plus2: 'plus 2', joker: 'joker', plus4: 'joker plus 4' }[v] ?? v; return c === null ? n : `${n} ${INK[c].name}`; };
// as: the colour a joker stands for, once it is on the pile.
export function card(id, w, as) {
  const { c, v } = CARDS[id], tint = c ?? as, t = text(v), u = v === 6 || v === 9 ? ' u' : '', ink = tint === undefined || tint === null ? { c: DARK, on: '#fdf6e6' } : INK[tint], wild = c === null;
  const corner = t ?? (wild ? four() : SIGNS[v]), middle = wild ? as === undefined ? t ? `${four(57, 168)}<b>${t}</b>` : four() : `${shape(as)}${t ? `<b>${t}</b>` : ''}` : t ? `<b class="${u}">${t}</b>` : SIGNS[v];
  const edge = `<span class="k"><i class="${u}">${corner}</i>${tint === undefined || tint === null ? '' : shape(tint)}</span>`;
  return `<div class="card q${wild ? ' wild' : ''}${t ? '' : ' sign'}${t?.length > 1 ? ' two' : ''}" style="--w:${w}px;--c:${ink.c};--on:${ink.on}"><div class="field">${middle}</div>${edge}${edge}</div>`;
}
// The back: bold, dark and tilted, without a word. Three tries; BACK is the one in use.
const P = '#f8f2e4', C = INK.map(x => x.c), at = (c, x, y, k, fill = P) => `<g fill="${fill}" transform="translate(${x - 50 * k} ${y - 50 * k}) scale(${k})">${SHAPES[c]}</g>`;
export const BACKS = {
  // A big tilted square, cut in four colours.
  carreau: `<g transform="rotate(-24 43 63)"><rect x="5" y="25" width="76" height="76" rx="9" fill="${P}"/>${[[8, 28, 0], [44.500, 28, 1], [8, 64.500, 2], [44.500, 64.500, 3]].map(([x, y, c]) => `<rect x="${x}" y="${y}" width="33.500" height="33.500" rx="6" fill="${C[c]}"/>${at(c, x + 16.750, y + 16.750, .2, c === 1 ? '#38270a' : P)}`).join('')}</g>`,
  // Four ribbons thrown across the card.
  rubans: `<g transform="rotate(-38 43 63)">${C.map((c, i) => `<rect x="-60" y="${25 + i * 19.500}" width="206" height="16.500" fill="${c}"/>`).join('')}<circle cx="43" cy="63" r="25" fill="${P}"/><circle cx="43" cy="63" r="21.500" fill="#1d1a22"/></g>${[0, 1, 2, 3].map(c => at(c, 43 + (c % 2 ? 8 : -8), 63 + (c > 1 ? 8 : -8), .125, C[c])).join('')}`,
  // Tilted frames, one inside the other, like a tunnel.
  tunnel: `<g transform="rotate(-28 43 63)">${[[57, 0], [44, 1], [31.500, 2], [19.500, 3]].map(([r, c]) => `<rect x="${43 - r * .72}" y="${63 - r}" width="${r * 1.44}" height="${r * 2}" rx="${r * .3}" fill="${C[c]}" stroke="${P}" stroke-width="1.800"/>`).join('')}<rect x="37.500" y="55" width="11" height="16" rx="3.500" fill="${P}"/></g>`,
};
export const BACK = 'rubans';
export const reverse = (w, which = BACK) => `<div class="card q back" style="--w:${w}px;--c:#1d1a22"><div class="field"><svg viewBox="0 0 86 126" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${BACKS[which]}</svg></div></div>`;
