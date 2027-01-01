// Players around a tablet lying flat. The board stays in the middle and never moves; the panel goes to the side of the
// player to move and turns toward them, with the scores on the opposite side. Used with css/board.css and this page:
//   <main class="game"><section class="board">…</section><section class="panel">…</section><aside class="other"></aside></main>
// seat(game, side) lays it out and returns the angle, in degrees, at which that player sees the screen. side: one of SIDES, or null
// when the device is passed around: then the panel is wide and always at the same place. It is also so on a phone, which has no room.
export const SIDES = ['bas', 'gauche', 'haut', 'droite'], ANGLE = { bas: 0, gauche: 90, haut: 180, droite: -90 };
const LEAST = 150, NAMES = { 2: ['bas', 'haut'], 3: ['bas', 'gauche', 'droite'] };
// The usual side of each of n players, clockwise from the bottom.
export const usual = n => NAMES[n] ?? SIDES;
// Is there room around the board for the two strips?
function room(game) {
  const css = getComputedStyle(game), px = k => parseFloat(css[k]) || 0, x = px('paddingLeft'), y = px('paddingTop'), W = game.clientWidth - x - px('paddingRight'), H = game.clientHeight - y - px('paddingBottom');
  const S = Math.floor(Math.min(W, H, Math.max(W, H) - 2 * LEAST)); return { x, y, W, H, S, ok: S >= 560 };
}
export const canSit = game => room(game).ok;
export function seat(game, side) {
  const board = game.querySelector('.board'), panel = game.querySelector('.panel'), other = game.querySelector('.other'), r = room(game), around = !!side && r.ok, parts = [board, panel, other];
  game.classList.toggle('around', around);
  if (!around) { for (const e of parts) e.removeAttribute('style'); panel.classList.remove('flat'); game.dataset.side = ''; return 0; }
  const { x, y, W, H, S } = r, lying = W >= H, deep = Math.floor(((lying ? W : H) - S) / 2), across = side === 'gauche' || side === 'droite', flat = lying === across, angle = ANGLE[side];
  // The far strip is the right one, or the bottom one. Someone facing the end of the board has the panel by their right hand.
  const far = lying ? side === 'droite' || side === 'bas' : side === 'bas' || side === 'gauche';
  board.style.cssText = `position:absolute;width:${S}px;height:${S}px;left:${x + (W - S) / 2}px;top:${y + (H - S) / 2}px`;
  const strip = (e, end) => {
    const cx = lying ? (end ? x + W - deep / 2 : x + deep / 2) : x + W / 2, cy = lying ? y + H / 2 : end ? y + H - deep / 2 : y + deep / 2;
    e.classList.toggle('flat', flat); e.style.cssText = `position:absolute;width:${flat ? S : deep}px;height:${flat ? deep : S}px;left:${cx}px;top:${cy}px;transform:translate(-50%,-50%) rotate(${angle}deg)`;
  };
  strip(panel, far); strip(other, !far);
  if (game.dataset.side !== side) { game.dataset.side = side; for (const e of [panel, other]) e.animate?.([{ opacity: 0 }, { opacity: 1 }], 260); }
  return angle;
}
