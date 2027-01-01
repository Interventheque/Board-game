// Where everything goes on the iPad, without any display. The stage has a short side of SHORT, then app.js scales it as a whole.
// x and y are always the middle of a thing, w and h its size before it is turned.
import { SIDES, shifted } from '../../js/seats.js';
export const SHORT = 820, LONG = 420, DEEP = 128, SMALL = .9, CONSOLE = 524, MINI = [272, 132], TRAY = [648, 138], TOOL = 52;
export const stage = (w, h) => { const k = Math.min(w, h) / SHORT; return { k, W: w / k, H: h / k }; };
const TURN = { bas: 0, gauche: 90, haut: 180, droite: -90 };
// The seats around the iPad, clockwise. With five or six players, two sit along each long side: 1 then 2, clockwise.
export const seats = (n, wide) => n <= 4 ? SIDES : wide ? ['bas1', 'bas2', 'gauche', 'haut1', 'haut2', 'droite'] : ['bas', 'gauche1', 'gauche2', 'haut', 'droite1', 'droite2'];
const split = seat => [seat.replace(/\d/, ''), +(/\d/.exec(seat)?.[0] ?? 0)];
// The same seat once the iPad has turned its picture by `turn` degrees: people do not move, the picture does.
export const moved = (seat, turn) => { const [side, part] = split(seat); return shifted(side, turn) + (part || ''); };
export const angleOf = seat => TURN[split(seat)[0]];
// With phones: one place per player, in front of them. The one to move is bigger.
export function places(W, H, list, turn) {
  return list.map((seat, i) => {
    const [side, part] = split(seat), on = i === turn, scale = on ? 1 : SMALL, d = DEEP / 2 * scale + 5, along = part ? (part === 1 ? 1 : -1) * (LONG + 10) / 2 : 0;
    return { angle: TURN[side], scale, on, x: side === 'gauche' ? d : side === 'droite' ? W - d : W / 2 + (side === 'bas' ? along : -along), y: side === 'haut' ? d : side === 'bas' ? H - d : H / 2 + (side === 'gauche' ? along : -along) };
  });
}
// The square in the middle, with the bid: it turns to face the player to move.
export function middle(W, H, list) {
  const at = list.map(s => split(s)[0]), m = DEEP + 14, x0 = at.includes('gauche') ? m : 8, x1 = W - (at.includes('droite') ? m : 8), y0 = at.includes('haut') ? m : 8, y1 = H - (at.includes('bas') ? m : 8);
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, scale: Math.min(1.25, (x1 - x0) / CONSOLE, (y1 - y0) / CONSOLE) };
}
export const corner = (W, H) => W > H ? [{ x: 32, y: H - 32 }, { x: 88, y: H - 32 }] : [{ x: 32, y: H - 32 }, { x: 32, y: H - 88 }];
// Without phones: everything faces the person holding the iPad. Their dice are at the bottom, the others around the middle, clockwise from the left.
export function passing(W, H, others) {
  const wide = W >= 1040, [w, h] = MINI, g = 10, tray = { x: W / 2, y: H - TRAY[1] / 2 - 8 }, minis = []; let mid;
  if (wide) {
    const left = Math.ceil(others / 2), right = others - left, high = H - TRAY[1] - 16, side = Math.min(w, (W - CONSOLE) / 2 - 16), s = side / w, cy = high / 2 + 4, at = (n, i) => cy + ((n - 1) / 2 - i) * (h * s + 14);
    for (let i = 0; i < left; i++) minis.push({ x: 8 + side / 2, y: at(left, i), scale: s }); for (let i = 0; i < right; i++) minis.push({ x: W - 8 - side / 2, y: at(right, right - 1 - i), scale: s });
    mid = { x: W / 2, y: cy, scale: Math.min(1.25, (high - 12) / CONSOLE, (W - 2 * side - 40) / CONSOLE) };
  } else {
    const per = Math.min(3, others), rows = Math.ceil(others / 3), s = Math.min(1.1, (W - 16 - g * (per - 1)) / per / w), deep = rows * h * s + (rows - 1) * g;
    for (let i = 0; i < others; i++) { const r = Math.floor(i / 3), n = r ? others - 3 : per; minis.push({ x: W / 2 + (i % 3 - (n - 1) / 2) * (w * s + g), y: 8 + h * s / 2 + r * (h * s + g), scale: s }); }
    const top = 8 + (others ? deep + g : 0), bottom = H - TRAY[1] - 8 - g; mid = { x: W / 2, y: (top + bottom) / 2, scale: Math.min(1.45, (bottom - top) / CONSOLE, (W - 16) / CONSOLE) };
  }
  return { minis, mid, tray, tools: W > H ? [{ x: 32, y: H - 32 }, { x: 88, y: H - 32 }] : [{ x: 36, y: H - 36 }, { x: 36, y: H - 96 }] };
}
