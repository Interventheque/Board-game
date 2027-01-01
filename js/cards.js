// Markup of the paper cards, styled by css/cards.css. o: { w: width in px, k: extra classes }.
import { BACKS } from './card-backs.js';
export const COLOURS = ['#6d7780', '#3a4fb8', '#1f5fb8', '#0f74a8', '#0c7f86', '#0e7d50', '#3c8226', '#76820f', '#b17f00', '#cc6a00', '#cf4f12', '#c52c20', '#9a1745'];
const open = (c, k, { w = 88, k: more = '' } = {}) => `<div class="card ${k} ${more}" style="--c:${c};--w:${w}px">`;
export function number(n, o, colour = COLOURS[n]) {
  const u = n === 6 || n === 9 ? 'u' : '';
  return `${open(colour, '', o)}<i class=frame></i><span class="i ${u}">${n}</span><span class="i ${u}">${n}</span><span class="n ${u}">${n}</span></div>`;
}
// The back of a game's cards, from js/card-backs.js.
export const back = (game, { w = 88, k = '' } = {}) => `<div class="card back ${k}" style="--w:${w}px"><div class=field style="background:${BACKS[game].field}"><svg viewBox="0 0 86 126" preserveAspectRatio="none" aria-hidden="true">${BACKS[game].art}</svg></div></div>`;
// A special card: a full colour field holding a big text or an icon, with an optional name under it.
export const special = (inside, colour, o, name = '') => `${open(colour, 'special', o)}<div class=field>${inside[0] === '<' ? inside : `<b>${inside}</b>`}${name && `<small>${name}</small>`}</div></div>`;
const arm = [0, 60, 120, 180, 240, 300].map(a => `<path transform="rotate(${a} 12 12)" d="M12 12V2.200M8.800 3.800 12 7l3.200-3.200"/>`).join('');
export const ICONS = {
  heart: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21C5 15.500 2 12 2 8.200 2 5.200 4.300 3 7 3c2 0 3.900 1.100 5 3 1.100-1.900 3-3 5-3 2.700 0 5 2.200 5 5.200 0 3.800-3 7.300-10 12.800z"/></svg>',
  freeze: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round">${arm}</svg>`,
  three: '<svg viewBox="0 0 24 24" stroke="var(--c)" stroke-width="1.200" fill="currentColor"><rect x="7.500" y="4" width="9" height="13.500" rx="1.300" transform="rotate(-24 12 22)"/><rect x="7.500" y="4" width="9" height="13.500" rx="1.300"/><rect x="7.500" y="4" width="9" height="13.500" rx="1.300" transform="rotate(24 12 22)"/></svg>',
};
