// Players around a tablet lying flat. The board stays in the middle; the strips on both sides of it hold one panel per player,
// always at the same place and turned toward that player. Used with css/board.css.
export const SIDES = ['bas', 'gauche', 'haut', 'droite'], ANGLE = { bas: 0, gauche: 90, haut: 180, droite: -90 };   // the angle at which each side sees the screen
const LEAST = 150, TOOLS = 54;
const lying = game => game.clientWidth >= game.clientHeight;
// The usual side of each of n people, clockwise. One alone sits at the bottom, two at the ends, where the strips are.
export const usual = (n, game) => n === 1 ? ['bas'] : n === 2 ? lying(game) ? ['gauche', 'droite'] : ['bas', 'haut'] : n === 3 ? lying(game) ? ['bas', 'gauche', 'droite'] : ['bas', 'gauche', 'haut'] : SIDES;
// The short sides of the tablet, next to the strips. With three or four people, those on the long sides use their phone.
export const ends = game => lying(game) ? ['gauche', 'droite'] : ['haut', 'bas'];
// The side where someone sitting at `side` is now, once the tablet has turned its picture by `turn` degrees: people do not move, the picture does.
export const shifted = (side, turn) => side && SIDES[(SIDES.indexOf(side) - Math.round(turn / 90) + 8) % 4];
function room(game) {
  const css = getComputedStyle(game), px = k => parseFloat(css[k]) || 0, x = px('paddingLeft'), y = px('paddingTop'), W = game.clientWidth - x - px('paddingRight'), H = game.clientHeight - y - px('paddingBottom');
  const S = Math.floor(Math.min(W, H, Math.max(W, H) - 2 * LEAST)); return { x, y, W, H, S, ok: S >= 560 };
}
export const canSit = game => room(game).ok;
// sides: for each player one of SIDES, or null for a robot. Returns where everything goes, in css pixels:
// With phones, only the people at the ends have a panel here; the others get { angle, away: true }.
// { board: {x, y, w, h}, tools: {…}, panels: [{ x, y, w, h, angle }] }, x and y being the middle and w × h the size before turning.
export function around(game, sides, phones = false) {
  const { x, y, W, H, S } = room(game), wide = W >= H, deep = Math.floor(((wide ? W : H) - S) / 2), at = ends(game), far = wide ? { bas: 1, haut: 0 } : { gauche: 1, droite: 0 };
  const all = sides; if (phones) sides = sides.map(side => at.includes(side) ? side : null);
  const people = sides.filter(Boolean), strips = [[], []], put = (i, k, side) => strips[k].push({ i, side });
  sides.forEach((side, i) => { if (at.includes(side)) put(i, at.indexOf(side), side); });
  // The others read their panel across the strip, so either strip will do: the emptier one.
  sides.forEach((side, i) => { if (side && !at.includes(side)) put(i, strips[0].length === strips[1].length ? far[side] : strips[0].length < strips[1].length ? 0 : 1, side); });
  if (!phones) sides.forEach((side, i) => { if (!side) { const k = strips[0].length <= strips[1].length ? 0 : 1; put(i, k, people.length === 1 ? people[0] : at[k]); } });
  const place = wide ? { haut: 0, bas: 2 } : { gauche: 0, droite: 2 }, panels = [];
  strips.forEach((list, k) => {
    list.sort((a, b) => (place[a.side] ?? 1) - (place[b.side] ?? 1));
    // The menu has the start of the first strip: the iPad puts its own button to leave the full screen there.
    const skip = k === 0 ? TOOLS : 0, long = (S - skip) / list.length;
    list.forEach(({ i, side }, n) => {
      const along = (wide ? y + (H - S) / 2 : x + (W - S) / 2) + skip + long * (n + .5), cross = (wide ? x : y) + (k ? (wide ? W : H) - deep / 2 : deep / 2), turned = Math.abs(ANGLE[side]) === 90, w = wide ? deep : long, h = wide ? long : deep;
      panels[i] = { x: wide ? cross : along, y: wide ? along : cross, w: turned ? h : w, h: turned ? w : h, angle: ANGLE[side] };
    });
  });
  if (phones) all.forEach((side, i) => { panels[i] ??= { angle: ANGLE[side] ?? 0, away: true }; });
  return { board: { x: x + W / 2, y: y + H / 2, w: S, h: S }, panels,
    tools: wide ? { x: x + deep / 2, y: y + (H - S) / 2 + TOOLS / 2, w: deep, h: TOOLS } : { x: x + (W - S) / 2 + TOOLS / 2, y: y + deep / 2, w: TOOLS, h: deep } };
}
export const fit = (e, { x, y, w, h, angle = 0 }) => { e.style.cssText = `position:absolute;left:${x - w / 2}px;top:${y - h / 2}px;width:${w}px;height:${h}px;transform:rotate(${angle}deg)`; };
