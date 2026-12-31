// The dice of a table: an iPad lies flat, and each player's dice come in from their own seat. They stay where
// they stop, at their own angle, and are compared there by light alone. The next roll takes them away.
import { simulate, paint, ready, fit, take, holds, clear, numbering, turn, mul, about, cross, slerp, unit, rgb, smooth, COLOURS, GOLD } from './dice.js';

const EYE = [1, 0, 24], WHITE = [1, .98, .92], REST = 140;   // seen from straight above, the same from every seat
const POINTS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
// A die that stops almost flat is laid flat, without turning it.
function lay(q) {
  const up = POINTS.map(a => turn(q, a)).reduce((a, b) => b[2] > a[2] ? b : a), axis = cross(up, [0, 0, 1]), sin = Math.hypot(...axis);
  return sin < 1e-4 ? q : unit(mul(about(axis, Math.atan2(sin, up[2])), q));
}
// One player's throw. Everything in dice, from the middle of the screen: from: where they come in; to: where they
// should stop; rocks: dice already there; keep: circles { x, y, r } to leave free.
export function roll(count, from, to, { random = Math.random, rocks = [], keep = [] } = {}) {
  const any = n => (random() - .5) * n, D = Math.max(3, Math.hypot(to.x - from.x, to.y - from.y)), dir = [(to.x - from.x) / D, (to.y - from.y) / D], across = [-dir[1], dir[0]], ms = 950 + 38 * D;
  let best = null, pace = 1;
  for (let n = 0; n < 12 && !(best?.cost < .6); n++) {
    const speed = Math.sqrt(26 * D) * pace, dice = Array.from({ length: count }, (_, i) => {
      const lane = (i - (count - 1) / 2) * 1.3 + any(.2), back = random() * .8, w = Math.min(26, speed * 1.2) + any(6);
      return { p: [from.x - dir[0] * back + across[0] * lane, from.y - dir[1] * back + across[1] * lane, 1.6 + random()], v: [dir[0] * speed + any(1.6), dir[1] * speed + any(1.6), any(2)], q: unit([any(2), any(2), any(2), any(2)]), w: [-dir[1] * w + any(5), dir[0] * w + any(5), any(9)] };
    });
    const { frames, hits } = simulate(dice, ms, random, rocks), end = frames.at(-1), mean = [0, 1].map(k => end.reduce((t, d) => t + d.p[k], 0) / count);
    const went = (mean[0] - from.x) * dir[0] + (mean[1] - from.y) * dir[1], miss = [to.x - mean[0], to.y - mean[1]], off = Math.hypot(...miss), last = frames.at(-8);
    // What is still missing is spread over the whole way, too little to be seen.
    const at = end.map(d => [d.p[0] + miss[0], d.p[1] + miss[1]]);
    let cost = Math.max(0, off - 1) * 1.5 + end.reduce((t, d, i) => t + (1 - Math.max(...POINTS.map(a => turn(d.q, a)[2]))) * 30 + Math.max(0, d.p[2] - .6) * 5 + 3 * Math.hypot(d.p[0] - last[i].p[0], d.p[1] - last[i].p[1]), 0);
    at.forEach((a, i) => { cost += Math.max(0, Math.hypot(a[0] - to.x, a[1] - to.y) - 1.9) * 1.5; for (const k of keep) cost += Math.max(0, k.r + .75 - Math.hypot(a[0] - k.x, a[1] - k.y)) * 6; for (const k of rocks) cost += Math.max(0, 1.5 - Math.hypot(a[0] - k[0], a[1] - k[1])) * 6; for (const b of at.slice(0, i)) cost += Math.max(0, 1.4 - Math.hypot(a[0] - b[0], a[1] - b[1])) * 5; });
    if (!best || cost < best.cost) best = { frames, hits, miss, cost, ms };
    pace *= Math.max(.6, Math.min(1.6, Math.sqrt(D / Math.max(1, went))));
  }
  return best;
}
// Where the two groups may stop: beside the two provinces, clear of their numbers and of each other, each on its
// own player's side when it can be. home, tokens and panels: rectangles on the screen, as getBoundingClientRect gives them;
// from, to: the places in tokens; count: [attacker's dice, defender's dice]; seats: [{ x, y }, { x, y }] or null.
export function spots({ home, tokens, from, to, panels = [], size, count, seats = [null, null] }) {
  const mid = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 }), own = [mid(tokens[from]), mid(tokens[to])], reach = count.map(n => size * [0, .8, 1.35, 1.75][n]);
  const hits = (r, x, y, w) => Math.max(0, w - Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom))) / size;
  const list = [0, 1].map(k => {
    const all = [], w = reach[k], seat = seats[k], a = own[k], far0 = seat && Math.hypot(seat.x - a.x, seat.y - a.y);
    for (let far = 1.6; far <= 7; far += .6) for (let i = 0; i < 20; i++) {
      const x = a.x + Math.cos(i * Math.PI / 10) * far * size, y = a.y + Math.sin(i * Math.PI / 10) * far * size;
      const out = Math.max(0, home.left + w - x, x + w - home.right) + Math.max(0, home.top + w - y, y + w - home.bottom);
      const cost = far * .6 + out / size * 9 + (seat ? (Math.hypot(seat.x - x, seat.y - y) - far0) / size * .22 : 0) + panels.reduce((t, r) => t + 9 * hits(r, x, y, w), 0) + tokens.reduce((t, r, p) => t + (r ? (p === from || p === to ? 9 : .6) * hits(r, x, y, w) : 0), 0);
      all.push({ x, y, cost });
    }
    return all.sort((a, b) => a.cost - b.cost).slice(0, 60);
  });
  let best = null; const apart = reach[0] + reach[1] + size * .7;
  for (const a of list[0]) for (const b of list[1]) { const cost = a.cost + b.cost + Math.max(0, apart - Math.hypot(a.x - b.x, a.y - b.y)) / size * 9; if (!best || cost < best.cost) best = { cost, a, b }; }
  return [best.a, best.b].map(({ x, y }) => ({ x: x - home.left, y: y - home.top }));
}
// Where a seat touches the edge of the screen: 0 is the bottom, then every eighth of a turn, with the clock.
export function seatPoint(seat, w, h) { const a = seat * Math.PI / 4, at = v => Math.abs(v) < .01 ? 0 : Math.sign(v); return { x: w / 2 * (1 - at(Math.sin(a))), y: h / 2 * (1 + at(Math.cos(a))) }; }
// The point of the edge of the screen that is nearest to a place, for the dice of a robot or of the neutral side.
export function edgeNear({ x, y }, w, h) { return [[x, { x: 0, y }], [w - x, { x: w, y }], [y, { x, y: 0 }], [h - y, { x, y: h }]].reduce((a, b) => b[0] < a[0] ? b : a)[1]; }

// host: the element to cover, with position: relative or absolute; before: the element of the host the dice stay under;
// size: of a die in pixels; hit(force, knock): for the sounds. Gives null when the device cannot draw the dice.
export function diceTable(host, { before = null, size = 46, hit } = {}) {
  if (!ready()) return null;
  let mine = take(), dice = [], running = false, o;
  const colours = COLOURS.map(k => ({ paint: rgb(k.paint), pip: rgb(k.pip) })), wait = ms => new Promise(done => setTimeout(done, ms));
  const measure = () => { const w = host.clientWidth, h = host.clientHeight; o = { host, before, x: w / 2, y: h / 2, wide: w, high: h, size, turn: 0, eye: EYE, colours }; };
  const world = ({ x, y }) => ({ x: (x - o.wide / 2) / size, y: (o.high / 2 - y) / size });
  // Light on a die: ring, its frame; gold, 0 for white; dark, for a die that loses; gone, when it fades.
  const light = (d, goal, ms = 220) => { d.was = look(d, performance.now()); d.goal = { ...d.goal, ...goal }; d.since = performance.now(); d.ms = ms; go(); };
  const look = (d, now) => { const k = smooth(Math.min(1, (now - d.since) / d.ms)); return Object.fromEntries(Object.keys(d.goal).map(x => [x, d.was[x] + (d.goal[x] - d.was[x]) * k])); };
  function place(d, now) {
    const t = now - d.start, { frames, miss, ms } = d.throw, end = frames.at(-1)[d.k];
    if (t >= ms) { const k = smooth(Math.min(1, (t - ms) / REST)), z = end.p[2]; return { p: [end.p[0] + miss[0], end.p[1] + miss[1], z + (.5 - z) * k], q: slerp(end.q, d.flat, k) }; }
    const at = Math.max(0, t) / ms * (frames.length - 1), n = Math.min(frames.length - 2, Math.floor(at)), k = at - n, a = frames[n][d.k], b = frames[n + 1][d.k], part = Math.max(0, t) / ms;
    return { p: a.p.map((x, i) => x + (b.p[i] - x) * k + (i < 2 ? miss[i] * part : 0)), q: slerp(a.q, b.q, k) };
  }
  function tick(now) {
    if (!holds(mine)) { running = false; dice = []; return; }
    dice = dice.filter(d => !(d.goal.gone && now - d.since >= d.ms));
    const list = dice.map(d => { const l = look(d, now); return { ...place(d, now), side: d.colour, names: d.names, yaw: d.yaw, ring: l.ring, tint: WHITE.map((x, i) => x + (GOLD[i] - x) * l.gold), alpha: (1 - .34 * l.dark) * (1 - l.gone), scale: 1 }; });
    paint(o, list);
    if (dice.some(d => now - d.start < d.throw.ms + REST + 40 || now - d.since < d.ms + 40)) return requestAnimationFrame(tick);
    running = false; if (!dice.length) clear(), mine = take();
  }
  function go() { if (!running) { running = true; requestAnimationFrame(tick); } }
  const fade = (ms = 300) => dice.forEach(d => d.goal.gone || light(d, { gone: 1 }, ms));
  return {
    // One player's dice come in. attacker: true or false; values: highest first; side: 0 red, 1 blue, 2 white; from: the point
    // of the edge where the player sits; to: from spots(); keep: rectangles in the host's pixels that must stay free, as the
    // two tokens. The dice of the roll before fade when the same player throws again. Resolves when the dice lie still.
    async roll({ attacker, values, side, from, to, keep = [] }) {
      if (!holds(mine)) { mine = take(); dice = []; }
      measure(); fit(o);
      if (dice.some(d => d.attacker === attacker && !d.goal.gone)) fade();
      const at = world(to), away = Math.hypot(from.x - to.x, from.y - to.y) || 1, start = world({ x: from.x + (from.x - to.x) / away * size * 1.3, y: from.y + (from.y - to.y) / away * size * 1.3 });
      const t = roll(values.length, start, at, { rocks: dice.filter(d => !d.goal.gone).map(d => place(d, 1e12).p), keep: keep.map(r => ({ ...world({ x: r.x + r.width / 2, y: r.y + r.height / 2 }), r: Math.max(r.width, r.height) / 2 / size })) });
      // Which die shows the highest number is left to chance.
      const order = values.map((_, i) => i).sort(() => Math.random() - .5), now = performance.now(), me = mine;
      dice.push(...values.map((n, i) => {
        const flat = lay(t.frames.at(-1)[order[i]].q), names = numbering(flat, n), x = turn(mul(flat, names), Math.abs(turn(mul(flat, names), [1, 0, 0])[2]) > .5 ? [0, 1, 0] : [1, 0, 0]);
        return { attacker, rank: i, value: n, colour: side, throw: t, k: order[i], flat, names, yaw: Math.atan2(x[1], x[0]), start: now, was: { ring: 0, gold: 0, dark: 0, gone: 0 }, goal: { ring: 0, gold: 0, dark: 0, gone: 0 }, since: 0, ms: 1 };
      }));
      go(); let last = -99; for (const h of t.hits) if (h.at - last > 38) { last = h.at; setTimeout(() => holds(me) && hit?.(h.force, !!h.knock), h.at); }
      await wait(t.ms + REST); return holds(me);
    },
    // The highest two light up together, then the winner turns to gold and the other goes dark; then the second pair.
    // each(pair, attackerWins) is called as each pair is settled, to take the army away.
    async compare(each) {
      const live = dice.filter(d => !d.goal.gone), of = side => live.filter(d => d.attacker === side), A = of(true), D = of(false), pairs = Math.min(A.length, D.length), me = mine;
      live.filter(d => d.rank >= pairs).forEach(d => light(d, { dark: .7 }));
      for (let i = 0; i < pairs; i++) {
        const a = A.find(d => d.rank === i), b = D.find(d => d.rank === i), won = a.value > b.value;
        for (const d of [a, b]) light(d, { ring: 1, gold: 0 }); await wait(480); if (!holds(me)) return false;
        light(won ? a : b, { gold: 1 }); light(won ? b : a, { ring: 0, dark: 1 }); each?.(i, won); await wait(i < pairs - 1 ? 560 : 300); if (!holds(me)) return false;
      }
      return true;
    },
    fade, clear() { dice = []; if (holds(mine)) clear(); },
  };
}
