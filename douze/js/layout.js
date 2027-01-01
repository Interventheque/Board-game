// Where everything goes on the iPad, without any display. The stage has a short side of SHORT, then app.js scales it as a whole.
// x and y are always the middle of a thing. w is the width of a card; its height is 1.4 times that.
export const SHORT = 820, LONG = 690, DEEP = 180, SMALL = .86, DEEPER = 24;   // DEEPER: how much a card of a row leaves of the one under it
export const stage = (w, h) => { const k = Math.min(w, h) / SHORT; return { k, W: w / k, H: h / k }; };
const TURN = { bas: 0, gauche: 90, haut: 180, droite: -90 };
// With phones: one place per player, in front of them. The player to move is bigger.
export function places(W, H, sides, turn) {
  return sides.map((side, i) => {
    const on = i === turn, scale = on ? 1 : SMALL, d = DEEP / 2 * scale + 5;
    return { angle: TURN[side], scale, on, x: side === 'gauche' ? d : side === 'droite' ? W - d : W / 2, y: side === 'haut' ? d : side === 'bas' ? H - d : H / 2 };
  });
}
// What is left in the middle for the deck and the four shared piles.
export function middle(W, H, sides) {
  const m = DEEP + 24, x0 = sides.includes('gauche') ? m : 20, x1 = W - (sides.includes('droite') ? m : 20), y0 = sides.includes('haut') ? m : 20, y1 = H - (sides.includes('bas') ? m : 20);
  const w = x1 - x0, h = y1 - y0, x = (x0 + x1) / 2, y = (y0 + y1) / 2, MOST = 156, g = 22, far = 46;
  const line = Math.min(MOST, (w - 3 * g - far) / 5, h / 1.4), rows = Math.min(MOST, (w - 3 * g) / 4, (h - far) / 2.8), square = Math.min(MOST, (w - g) / 2, (h - far - g) / 4.2), c = Math.max(line, rows, square), at = (n, i) => (i - (n - 1) / 2) * (c + g);
  if (c === line) return { w: c, deck: { x: x - (3 * g + far + 4 * c) / 2, y }, piles: [0, 1, 2, 3].map(i => ({ x: x + (c + far) / 2 + at(4, i), y })) };
  if (c === rows) { const t = (1.4 * c + far) / 2; return { w: c, deck: { x, y: y - t }, piles: [0, 1, 2, 3].map(i => ({ x: x + at(4, i), y: y + t })) }; }
  const t = 1.4 * c, top = y - (3 * t + far + g) / 2; return { w: c, deck: { x, y: top + t / 2 }, piles: [0, 1, 2, 3].map(i => ({ x: x + at(2, i % 2), y: top + t * 1.5 + far + (i > 1 ? t + g : 0) })) };
}
// Without phones: everything faces the person holding the iPad. The others are small at the top, showing only their top cards.
export const MINI = [336, 140];
export function passing(W, H, others) {
  const wide = W >= 900, two = !wide && others > 2, lines = others ? two ? 2 : 1 : 0, per = two ? 2 : Math.max(1, others), s = Math.min(wide ? 1.05 : 1.15, (W - 12 - 10 * per) / per / MINI[0]);
  const pile = wide ? 118 : 134, row = wide ? 112 : 128, hand = wide ? 132 : 142, fan = 2 * DEEPER, parts = [lines * MINI[1] * s + (lines - 1) * 10, 1.4 * pile, ...wide ? [] : [58], 1.4 * row + fan, 1.4 * hand], gap = Math.max(8, (H - parts.reduce((a, b) => a + b, 0)) / (parts.length + 1));
  const ys = []; let y = 0; for (const p of parts) { ys.push(y + gap + p / 2); y += gap + p; } const [a, b] = ys, [c, d, e] = wide ? [null, ys[2], ys[3]] : ys.slice(2);
  const minis = Array.from({ length: others }, (_, i) => { const line = two && i > 1 ? 1 : 0, n = two ? line ? others - 2 : 2 : others; return { x: W / 2 + ((two ? i % 2 : i) - (n - 1) / 2) * (MINI[0] * s + 10), y: a + (two ? (line - .5) * (MINI[1] * s + 10) : 0), scale: s }; });
  const g = 16, far = 40, across = 5 * pile + 3 * g + far, left = (W - across + pile) / 2, own = 5 * row + 3 * 14 + 34, who = wide ? 190 : 0, first = (W - own - who) / 2 + who + row / 2;
  return {
    minis, piles: { w: pile, deck: { x: left, y: b }, piles: [0, 1, 2, 3].map(i => ({ x: left + pile + far + i * (pile + g), y: b })) },
    who: wide ? { x: first - row / 2 - 20 - 85, y: d, w: 170, h: 130 } : { x: W / 2, y: c, w: W - 40, h: 58 },
    own: { w: row, stock: { x: first, y: d }, rows: [0, 1, 2, 3].map(i => ({ x: first + row + 34 + i * (row + 14), y: d })) },
    hand: { w: hand, y: e, at: n => Array.from({ length: n }, (_, i) => ({ x: W / 2 + (i - (n - 1) / 2) * (hand + 14), y: e })) },
    tools: wide ? [{ x: 36, y: H - 36 }, { x: 96, y: H - 36 }] : [{ x: W - 46, y: c }, { x: W - 106, y: c }], wide,
  };
}
