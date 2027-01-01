// Markup of the paper cards, styled by css/cards.css. o: { w: width in px, k: extra classes }.
export const COLOURS = ['#6d7780', '#3a4fb8', '#1f5fb8', '#0f74a8', '#0c7f86', '#0e7d50', '#3c8226', '#76820f', '#b17f00', '#cc6a00', '#cf4f12', '#c52c20', '#9a1745'];
const open = (c, k, { w = 88, k: more = '' } = {}) => `<div class="card ${k} ${more}" style="--c:${c};--w:${w}px">`;
export function number(n, o, colour = COLOURS[n]) {
  const u = n === 6 || n === 9 ? 'u' : '';
  return `${open(colour, '', o)}<i class=frame></i><span class="i ${u}">${n}</span><span class="i ${u}">${n}</span><span class="n ${u}">${n}</span></div>`;
}
// Emblems for the backs, without text: a seven-pointed star (Sept) and a rosette of twelve petals (Douze). Each point has a light and a dark half.
const at = (r, deg) => `${(50 + r * Math.sin(deg * Math.PI / 180)).toFixed(2)} ${(50 - r * Math.cos(deg * Math.PI / 180)).toFixed(2)}`, all = (n, f) => Array.from({ length: n }, (_, i) => f(i * 360 / n)).join('');
const emblem = (colour, points) => `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="49" fill="#f3ead6"/><circle cx="50" cy="50" r="46" fill="${colour}"/><circle cx="50" cy="50" r="43" fill="none" stroke="#f3ead6" stroke-width="1"/>${points}</svg>`;
export const BACKS = {
  sept: { colour: '#23415f', points: all(7, a => `<path fill="#f3ead6" d="M50 50 ${at(39, a)} ${at(17, a - 180 / 7)}z"/><path fill="#a9b3b8" d="M50 50 ${at(39, a)} ${at(17, a + 180 / 7)}z"/>`) },
  douze: { colour: '#1f5a3c', points: all(12, a => `<path fill="#f3ead6" d="M${at(9, a)}Q${at(27, a - 21)} ${at(39, a)}z"/><path fill="#a9c3b0" d="M${at(9, a)}Q${at(27, a + 21)} ${at(39, a)}z"/>`) + '<circle cx="50" cy="50" r="6" fill="#f3ead6"/>' },
};
export const back = (game, o) => `${open(BACKS[game].colour, 'back', o)}<div class=field>${emblem(BACKS[game].colour, BACKS[game].points)}</div></div>`;
// A special card: a full colour field holding a big text or an icon, with an optional name under it.
export const special = (inside, colour, o, name = '') => `${open(colour, 'special', o)}<div class=field>${inside[0] === '<' ? inside : `<b>${inside}</b>`}${name && `<small>${name}</small>`}</div></div>`;
const arm = [0, 60, 120, 180, 240, 300].map(a => `<path transform="rotate(${a} 12 12)" d="M12 12V2.200M8.800 3.800 12 7l3.200-3.200"/>`).join('');
export const ICONS = {
  heart: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21C5 15.500 2 12 2 8.200 2 5.200 4.300 3 7 3c2 0 3.900 1.100 5 3 1.100-1.900 3-3 5-3 2.700 0 5 2.200 5 5.200 0 3.800-3 7.300-10 12.800z"/></svg>',
  freeze: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round">${arm}</svg>`,
  three: '<svg viewBox="0 0 24 24" stroke="var(--c)" stroke-width="1.200" fill="currentColor"><rect x="7.500" y="4" width="9" height="13.500" rx="1.300" transform="rotate(-24 12 22)"/><rect x="7.500" y="4" width="9" height="13.500" rx="1.300"/><rect x="7.500" y="4" width="9" height="13.500" rx="1.300" transform="rotate(24 12 22)"/></svg>',
};
