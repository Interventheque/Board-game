// Where everything goes, without any display. On the iPad, the stage has a short side of SHORT and app.js scales it as a whole.
// x and y are always the middle of a thing. w is the width of a card; its height is 1.4 times that.
export const SHORT = 820, LONG = 600, DEEP = 156, SMALL = .84;
export const stage = (w, h) => { const k = Math.min(w, h) / SHORT; return { k, W: w / k, H: h / k }; };
const TURN = { bas: 0, gauche: 90, haut: 180, droite: -90 };
// With phones: one place per player, in front of them. The player to move is bigger.
export function places(W, H, sides, turn) {
  return sides.map((side, i) => {
    const on = i === turn, scale = on ? 1 : SMALL, d = DEEP / 2 * scale + 6;
    return { angle: TURN[side], scale, on, x: side === 'gauche' ? d : side === 'droite' ? W - d : W / 2, y: side === 'haut' ? d : side === 'bas' ? H - d : H / 2 };
  });
}
// The deck, the pile, and the arrows that show which way the game goes, in a box. The arrows stand beside the cards, or above and below when that leaves bigger cards.
const MOST = 212, GAP = 26, ARROW = 64;
function centre(x, y, w, h) {
  const beside = Math.min(MOST, (w - GAP - 2 * ARROW) / 2, h / 1.4), over = Math.min(MOST, (w - GAP) / 2, (h - 2 * ARROW) / 1.4), side = beside >= over - 8, c = side ? beside : over, far = c + GAP;
  return { w: c, deck: { x: x - far / 2, y }, pile: { x: x + far / 2, y }, side, ring: { x, y, w: side ? 2 * c + GAP + 2 * ARROW : 2 * c + GAP, h: side ? 1.4 * c : 1.4 * c + 2 * ARROW } };
}
export function middle(W, H, sides) {
  const m = DEEP + 22, x0 = sides.includes('gauche') ? m : 20, x1 = W - (sides.includes('droite') ? m : 20), y0 = sides.includes('haut') ? m : 20, y1 = H - (sides.includes('bas') ? m : 20);
  return centre((x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0);
}
// Cards that overlap, in as many rows as it takes to keep them big. Of each card, the left side stays visible, with its number, and the top of the rows under.
// Returns { w, at: [{ x, y }, …] }, from the middle of the box.
export const SHOWN = .44, ROW = .6;
export function fan(n, W, H, most = 190) {
  let best = null; if (!n) return { w: 0, at: [] };
  for (let rows = 1; rows <= 5; rows++) { const per = Math.ceil(n / rows), w = Math.min(most, W / (1 + (per - 1) * SHOWN), H / (1.4 * (1 + (rows - 1) * ROW))); if (!best || w > best.w * 1.04) best = { rows, per, w }; }
  const { rows, per, w } = best, h = 1.4 * w, step = per > 1 ? Math.min(w + 12, (W - w) / (per - 1)) : 0, down = rows > 1 ? Math.min(h + 12, (H - h) / (rows - 1)) : 0, at = [];
  for (let i = 0; i < n; i++) { const r = Math.floor(i / per), k = i % per, many = r === rows - 1 ? n - r * per : per; at.push({ x: rows > 1 ? k * step - (per - 1) * step / 2 : (k - (many - 1) / 2) * step, y: (r - (rows - 1) / 2) * down }); }
  return { w, at };
}
// Without phones: everything faces the person holding the iPad. The others are small at the top.
export const MINI = [258, 96];
export function passing(W, H, others) {
  const top = MINI[1], who = 62, hand = Math.min(H * .42, W > H ? 330 : 560), free = H - 12 - top - who - hand - 12, c = centre(W / 2, 12 + top + free / 2, W - 40, free - 54)   // the frame of the pile takes 15 on each side;
  return {
    minis: Array.from({ length: others }, (_, i) => ({ x: W / 2 + (i - (others - 1) / 2) * (MINI[0] + 10), y: 12 + top / 2 })), mid: c,
    who: { x: W / 2, y: H - 12 - hand - who / 2, w: W - 40, h: who }, hand: { x: W / 2, y: H - 12 - hand / 2, w: W - 40, h: hand - 16 },
    tools: [{ x: W - 46, y: H - 12 - hand - who / 2 }, { x: W - 106, y: H - 12 - hand - who / 2 }],
  };
}
