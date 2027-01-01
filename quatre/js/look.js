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
// The special cards say what they do in a picture: somebody barred, two arrows that go opposite ways, cards to take, the four colours to choose from.
// big: the one in the middle of the card; the corners hold a simpler one.
const svg = (k, inside, box = '0 0 100 100') => `<svg class="${k}" viewBox="${box}" fill="currentColor" aria-hidden="true">${inside}</svg>`;
const BAR = '<circle cx="50" cy="50" r="41" fill="none" stroke="currentColor" stroke-width="13"/><path d="M21 21 79 79" stroke="var(--c)" stroke-width="23"/><path d="M21 21 79 79" stroke="currentColor" stroke-width="13"/>';
const MAN = '<circle cx="50" cy="31" r="13.500"/><path d="M26 77c0-19 9-30 24-30s24 11 24 30z"/>', PAWN = `<g stroke="var(--c)" stroke-width="12" fill="var(--c)" stroke-linejoin="round">${MAN}</g>${MAN}`;
const WAYS = '<path d="M5 23h52V7l38 25-38 25V41H5z"/><path d="M95 77H43v16L5 68l38-25v16h52z"/>';
const SIGNS = { passe: { big: svg('sign', BAR + PAWN), small: svg('sign', BAR) }, tour: { big: svg('sign', WAYS), small: svg('sign', WAYS) } };
// Small cards held like a hand: two in the colour of the card, or one of each colour.
const PAPER = '#f8f2e4', hand = tints => { const n = tints.length; return svg('fan', tints.map((c, i) => `<g transform="rotate(${(i - (n - 1) / 2) * 20} 50 ${n > 2 ? 104 : 92})"><rect x="33" y="8" width="34" height="48" rx="5" fill="${PAPER}" stroke="#0004"/><rect x="37" y="12" width="26" height="40" rx="2.500" fill="${c}"/></g>`).join(''), '-16 -6 132 74'); };
const TILES = svg('tiles', INK.map((x, c) => `<g transform="translate(${c % 2 * 55} ${(c > 1) * 55})"><rect width="49" height="49" rx="9" fill="${x.c}" stroke="${PAPER}" stroke-width="3.500"/><g fill="${x.on}" transform="translate(9 9) scale(.31)">${SHAPES[c]}</g></g>`).join(''), '-3 -3 110 110');
const DOTS = svg('tiles', INK.map((x, c) => `<rect x="${c % 2 * 51}" y="${(c > 1) * 51}" width="47" height="47" rx="10" fill="${x.c}"/>`).join(''));
const SAYS = { passe: 'Saute un tour', tour: 'Change de sens', plus2: 'Pige 2', joker: 'Couleur au choix', plus4: 'Pige 4 et couleur' };
const text = v => v === 'plus2' ? '+2' : v === 'plus4' ? '+4' : typeof v === 'number' ? `${v}` : null;
export const label = id => { const { c, v } = CARDS[id], n = { passe: 'passe', tour: 'demi-tour', plus2: 'plus 2', joker: 'joker', plus4: 'joker plus 4' }[v] ?? v; return c === null ? n : `${n} ${INK[c].name}`; };
// as: the colour a joker stands for, once it is on the pile.
export function card(id, w, as) {
  const { c, v } = CARDS[id], tint = c ?? as ?? null, t = text(v), u = v === 6 || v === 9 ? ' u' : '', wild = c === null, ink = tint === null ? { c: DARK, on: '#fdf6e6' } : INK[tint];
  const middle = typeof v === 'number' ? `<b class="${u}">${t}</b>` : SIGNS[v]?.big ?? (wild && tint !== null ? `${shape(tint)}${t ? `<b>${t}</b>` : ''}` : t ? `${hand(wild ? INK.map(x => x.c) : ['var(--c)', 'var(--c)'])}<b>${t}</b>` : TILES);
  const edge = `<span class="k"><i class="${u}">${t ?? SIGNS[v]?.small ?? DOTS}</i>${tint === null ? '' : shape(tint)}</span>`, says = SAYS[v] && w >= 96 ? `<small>${SAYS[v]}</small>` : '';
  return `<div class="card q${typeof v === 'number' ? '' : ' act'}${wild && tint !== null ? ' chosen' : ''}${t?.length > 1 ? ' two' : ''}" style="--w:${w}px;--c:${ink.c};--on:${ink.on}"><div class="field">${middle}</div>${edge}${edge}${says}</div>`;
}
// The back, chosen by Jay among three: a big tilted tile cut in four, whole, on the dark. No word.
const BACK = `<g transform="rotate(-17 43 63)"><rect x="9.500" y="29.500" width="67" height="67" rx="8" fill="${PAPER}"/>${INK.map((x, c) => { const a = 12.500 + c % 2 * 31.500, b = 32.500 + (c > 1) * 31.500; return `<rect x="${a}" y="${b}" width="29.500" height="29.500" rx="5.500" fill="${x.c}"/><g fill="${x.on}" transform="translate(${a + 4.250} ${b + 4.250}) scale(.21)">${SHAPES[c]}</g>`; }).join('')}</g>`;
export const reverse = w => `<div class="card q back" style="--w:${w}px;--c:#1d1a22"><div class="field"><svg viewBox="0 0 86 126" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${BACK}</svg></div></div>`;
