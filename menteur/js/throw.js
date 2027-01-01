// A throw of up to five dice: they roll in from the bottom of the box, tumble, then line up at the places where the page shows them. Seen from straight above.
import { simulate, paint, ready, fit, take, holds, clear, numbering, turn, mul, about, cross, slerp, unit, rgb, smooth, leaning, FLAT, FACE } from '../../js/dice.js';
import { COLOURS } from './look.js';
const EYE = [1, 0, 24], ROLL = 800, LINE = 260, NEAR = 1 - 1 / 24, UPRIGHT = [null, [0, 1, 0], [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 1, 0]];
// How a die lies when it shows n the way the pictures do (tools/menteur/images.py).
const close = (a, b) => Math.hypot(...a.map((x, i) => x - b[i])) < .01;
export const LAID = FACE.map((f, n) => f && FLAT.find(q => close(turn(q, f), [0, 0, 1]) && close(turn(q, UPRIGHT[n]), [0, 1, 0])));
const HALFWAY = about([0, 0, 1], Math.PI), dot = (a, b) => a.reduce((t, x, i) => t + x * b[i], 0);
// values: the numbers; spots: for each, { x, y, w } in the pixels of the box, its middle and its width; colour: of the player.
// Resolves with true when they have stopped there, or with false when the device cannot draw them or something else took their place.
export function throwDice(box, values, spots, colour) {
  if (!values.length || !ready(true)) return Promise.resolve(false);
  const mine = take(), wide = box.clientWidth, high = box.clientHeight, size = spots[0].w * NEAR, k = COLOURS[colour], random = Math.random, any = n => (random() - .5) * n;
  const o = { host: box, x: wide / 2, y: high / 2, wide, high, size, turn: 0, eye: EYE, star: true, colours: [{ paint: rgb(k.dye), pip: rgb(k.pip) }] }; fit(o);
  const to = spots.map(s => [(s.x - wide / 2) / size * NEAR, (high / 2 - s.y) / size * NEAR, .5]), mid = [0, 1].map(i => to.reduce((t, p) => t + p[i], 0) / to.length), low = -high / 2 / size - 1.2, far = mid[1] - low;
  let best = null;
  for (let n = 0; n < 6 && !(best?.cost < .05); n++) {
    const speed = Math.sqrt(26 * far) * .95, dice = values.map((_, i) => ({ p: [mid[0] + (i - (values.length - 1) / 2) * 1.3 + any(.2), low - random() * .8, 1.5 + random()], v: [any(2), speed * (1 + any(.1)), any(2)], q: unit([any(2), any(2), any(2), any(2)]), w: [-speed * 1.2 + any(5), any(6), any(9)] }));
    const t = simulate(dice, ROLL, random), cost = t.frames.at(-1).reduce((c, d) => c + leaning(d.q), 0); if (!best || cost < best.cost) best = { ...t, cost };
  }
  const { frames } = best, end = frames.at(-1), order = values.map((_, i) => i), rows = [...new Set(to.map(p => p[1].toFixed(2)))].length;
  // Each die goes to a place near it: from left to right, row by row from the top, so that they hardly cross.
  const per = to.filter(p => p[1].toFixed(2) === to[0][1].toFixed(2)).length, high1 = [...order].sort((a, b) => end[b].p[1] - end[a].p[1]), groups = rows > 1 ? [high1.slice(0, per), high1.slice(per)] : [order], which = groups.flatMap(g => g.sort((a, b) => end[a].p[0] - end[b].p[0]));
  const dice = values.map((n, i) => { const e = end[which[i]], names = numbering(e.q, n), from = mul(e.q, names), a = LAID[n], b = mul(HALFWAY, a), goal = n !== 1 && Math.abs(dot(from, b)) > Math.abs(dot(from, a)) ? b : a; return { k: which[i], names, from, goal, to: to[i], p: e.p }; });
  const t0 = performance.now(), slow = ROLL / (frames.length - 1);
  return new Promise(done => {
    const tick = now => {
      if (!holds(mine)) return done(false); const t = Math.max(0, now - t0); let list;
      if (t < ROLL) { const n = Math.min(frames.length - 2, Math.floor(t / slow)), part = Math.min(1, t / slow - n); list = dice.map(d => { const a = frames[n][d.k], b = frames[n + 1][d.k]; return { p: a.p.map((x, i) => x + (b.p[i] - x) * part), q: slerp(a.q, b.q, part), names: d.names }; }); }
      else { const part = smooth(Math.min(1, (t - ROLL) / LINE)); list = dice.map(d => ({ p: d.p.map((x, i) => x + (d.to[i] - x) * part + (i === 2 ? .2 * Math.sin(part * Math.PI) : 0)), q: slerp(d.from, d.goal, part), names: FLAT[0] })); }
      paint(o, list.map(d => ({ side: 0, scale: 1, alpha: 1, ...d })));
      t < ROLL + LINE ? requestAnimationFrame(tick) : done(true);
    }; requestAnimationFrame(tick);
  });
}
export const swept = () => clear();   // takes the thrown dice away, once the page shows its own
