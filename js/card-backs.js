// The backs of Sept and Douze, without text. Drawn on a field of 86 × 126, its middle at 43, 63. Turned upside down, each looks the same.
const r2 = v => v.toFixed(2), P = (r, deg) => { const a = deg * Math.PI / 180; return `${r2(43 + r * Math.sin(a))} ${r2(63 - r * Math.cos(a))}`; };
const all = (n, f) => Array.from({ length: n }, (_, i) => f(i * 360 / n)).join(''), CREAM = '#fff6e0';
const frame = (d, colour, dark) => `<path fill="none" stroke="${dark}" stroke-width="3.400" d="${d}"/><path fill="none" stroke="${colour}" stroke-width="2" d="${d}"/>`;
// Sept: two fans of seven cards, one for each colour, around a seven-pointed star, in a stepped gold frame.
const NAVY = '#12324f', GOLD = '#ffc933', SEVEN = ['#e2382d', '#f5821f', GOLD, '#43a83f', '#19a3a0', '#2c5fc7', '#8b3fa6'];
const small = (colour, turn) => `<g transform="rotate(${turn} 43 63)"><rect x="34.700" y="14.800" width="16.600" height="31.800" rx="2.600" fill="#0b243a66"/><rect x="35.500" y="15" width="15" height="30" rx="2" fill="${CREAM}"/><rect x="36.800" y="16.300" width="12.400" height="27.400" rx="1.100" fill="${colour}"/></g>`;
const star = all(7, a => `<path fill="${CREAM}" d="M43 63 ${P(12, a)} ${P(5.300, a - 180 / 7)}z"/><path fill="#d9c48d" d="M43 63 ${P(12, a)} ${P(5.300, a + 180 / 7)}z"/>`);
const sept = [0, 180].map(t => SEVEN.map((c, i) => small(c, t + (i - 3) * 12.500)).join('')).join('') + `<circle cx="43" cy="63" r="17" fill="${NAVY}"/><circle cx="43" cy="63" r="15.600" fill="${GOLD}"/><circle cx="43" cy="63" r="13.600" fill="${NAVY}"/>${star}`
  + frame('M12 5H74V8.500H77.500V12H81V114H77.500V117.500H74V121H12V117.500H8.500V114H5V12H8.500V8.500H12z', GOLD, NAVY);
// Douze: a whirl of twelve blades around a flower of twelve petals, in a frame with hollow corners.
const PINE = '#0f3d2c', AMBER = '#ffb52e', hollow = 'M13 5H73A8 8 0 0 0 81 13V113A8 8 0 0 0 73 121H13A8 8 0 0 0 5 113V13A8 8 0 0 0 13 5z';
const blade = (turn, wide, colour) => { const a = [], b = []; for (let r = 7; r <= 84.500; r += 2.500) { const half = wide * Math.sin(Math.min(1, (r - 7) / 35) * Math.PI / 2) / 2; a.push(P(r, turn + 1.150 * r - half)); b.unshift(P(r, turn + 1.150 * r + half)); } return `<path fill="${colour}" d="M${a.concat(b).join('L')}z"/>`; };
const douze = all(12, a => blade(a, 17, '#9bd130') + blade(a + 3, 6, '#d3ec5c')) + `<circle cx="43" cy="63" r="20" fill="${PINE}"/><circle cx="43" cy="63" r="18.400" fill="#ff9a1f"/>${all(12, a => `<path fill="${CREAM}" d="M${P(3, a)}Q${P(11, a - 22)} ${P(16.500, a)}Q${P(11, a + 22)} ${P(3, a)}z"/>`)}<circle cx="43" cy="63" r="4.200" fill="${PINE}"/><path fill="#1c6b33" fill-rule="evenodd" d="M-2 -2H88V128H-2z${hollow}"/>`
  + frame(hollow, AMBER, PINE) + [[6, 6], [80, 6], [6, 120], [80, 120]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="${AMBER}"/>`).join('');
export const BACKS = { sept: { field: 'radial-gradient(circle,#9adcf6,#2f9bd8 72%)', art: sept }, douze: { field: '#2f9a3c', art: douze } };
