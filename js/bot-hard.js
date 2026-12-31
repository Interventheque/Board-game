// The hard robot. It values a whole position, imagines chains of conquests with their average
// losses, and plays the first step of the best chain. Then it looks again after the real dice.
// Like the others, it sees only the board and its own cards.
import { REGIONS, PROVINCES } from './map-data.js';
import * as G from './rules.js';
import { odds, chooseCards, regionWish } from './bot.js';

const REGION = PROVINCES.map(p => p.region), IN = REGIONS.map((_, r) => PROVINCES.map((_, p) => p).filter(p => REGION[p] === r));
const AROUND = IN.map((list, r) => [...new Set(list.flatMap(p => G.NEIGHBOURS[p]))].filter(p => REGION[p] !== r));
export const T = { horizon: 3.5, risk: .75, provRisk: .5, inner: .65, card: 2.5, gain: .012, nodes: 700, deep: 9, growth: .6, block: 1.4, rival: .3, aim: 2, mass: .1, watch: .1, hope: 1, regain: 1, grudge: .5, read: 1.5, gate: 3, wall: .3, far: .5, self: .5 };

// A region that was just broken comes first. If taking it back is too risky, a region of whoever broke it is the next best thing.
const weight = (s, me, o, r) => o === me ? 1 + (s.memory.lost.includes(r) ? T.regain : 0) : 1 + (s.memory.by.has(o) ? T.grudge : 0);

// ---------- what a position is worth: the strength of this side against the others
function value(s, me, card) {
  const strength = [0, 0, 0], provinces = [0, 0, 0], lead = [0, 0, 0];
  for (let p = 0; p < PROVINCES.length; p++) { strength[s.owner[p]] += s.armies[p]; provinces[s.owner[p]]++; }
  const playing = o => s.sides[o] !== 'neutral' && provinces[o] > 0;
  for (const o of [0, 1, 2]) lead[o] = playing(o) ? Math.max(3, provinces[o] / 3) : 0;
  // The strongest stack that could strike each province in the next turn, with some new armies.
  const danger = p => { let most = 0; const o = s.owner[p]; for (const q of G.NEIGHBOURS[p]) if (s.owner[q] !== o && playing(s.owner[q])) most = Math.max(most, s.armies[q] + (s.owner[q] === me ? 0 : lead[s.owner[q]] * T.growth)); return most > 1 ? odds(Math.round(most), s.armies[p]).win : 0; };
  const risk = s.owner.map((o, p) => playing(o) ? danger(p) : 0), worth = [0, 0, 0];
  for (const o of [0, 1, 2]) if (playing(o)) {
    let gain = 0, safe = 0;
    s.owner.forEach((x, p) => { if (x === o) safe += (1 - T.provRisk * risk[p]) / 3; });
    gain = Math.max(3 - .6 * (safe < 3 ? 1 : 0) + safe * .2, safe);
    for (let r = 0; r < REGIONS.length; r++) if (IN[r].every(p => s.owner[p] === o)) gain += REGIONS[r].bonus * weight(s, me, o, r) * (1 - T.risk * Math.max(...IN[r].map(p => risk[p])));
    let army = 0;
    s.owner.forEach((x, p) => { if (x === o) army += G.NEIGHBOURS[p].some(q => s.owner[q] !== o) ? s.armies[p] : 1 + (s.armies[p] - 1) * T.inner; });
    worth[o] = army + T.horizon * gain + (s.hands[o].length + (o === me && card ? 1 : 0)) * T.card;
  }
  // The region each side seems to be after: where its armies gather, and how close it is to holding it.
  // It counts for a part of its bonus, so this robot breaks the plans of others and drops a hopeless one of its own.
  if (T.hope) for (const o of [0, 1, 2]) if (worth[o]) worth[o] += T.hope * Math.max(...aimed(s, o));
  const others = worth.reduce((t, w, o) => o === me ? t : t + w, 0);
  if (!others) return 50;
  return worth[me] ? Math.log(worth[me] / others) : -50;
}

// For each region, the part of its bonus this side can hope for: provinces held, and its share of the armies in and around it.
function aimed(s, o) {
  return REGIONS.map((r, k) => {
    let held = 0, mine = 0, all = 0;
    for (const p of IN[k]) { all += s.armies[p]; if (s.owner[p] === o) { held++; mine += s.armies[p]; } }
    for (const p of AROUND[k]) if (s.owner[p] === o) { all += .5 * s.armies[p]; mine += .5 * s.armies[p]; }
    return held === IN[k].length ? 0 : r.bonus * (held / IN[k].length) * (mine / all);
  });
}

// ---------- chains of conquests starting from one province
// Returns { value, to }: the average value of the best chain, and its first target (null: stay).
function chain(s, me, from, budget) {
  const card = s.conquered, seen = budget;
  const walk = (at, depth, conquered) => {
    const stay = value(s, me, conquered && !card); let best = { value: stay, to: null };
    if (depth >= T.deep || s.armies[at] < 3 || seen.left <= 0) return best;
    const list = G.NEIGHBOURS[at].filter(q => s.owner[q] !== me).map(q => ({ q, o: odds(Math.round(s.armies[at]), s.armies[q]) })).filter(x => x.o.win > .35)
      .sort((a, b) => b.o.win * (s.sides[s.owner[b.q]] === 'neutral' ? .8 : 1) - a.o.win * (s.sides[s.owner[a.q]] === 'neutral' ? .8 : 1)).slice(0, depth < 2 ? 6 : 3);
    for (const { q, o } of list) {
      if (seen.left-- <= 0) break;
      const a = s.armies[at], d = s.armies[q], side = s.owner[q];
      s.armies[at] = 1; s.armies[q] = Math.max(1, Math.round(o.left) - 1); s.owner[q] = me;
      const good = walk(q, depth + 1, true).value;
      s.owner[q] = side; let bad = 0;
      if (o.win < .995) { s.armies[q] = Math.max(1, Math.round(o.rest)); bad = value(s, me, conquered && !card); }
      s.armies[at] = a; s.armies[q] = d;
      const v = o.win * good + (1 - o.win) * bad;
      if (v > best.value) best = { value: v, to: q };
    }
    return best;
  };
  return walk(from, 0, false);
}
// What this side remembers of its last turn: the regions broken since, and who holds their provinces now.
function memory(s, me) {
  const lost = G.broken(s, me);
  return { lost, by: new Set(lost.flatMap(r => IN[r].map(p => s.owner[p]).filter(o => o !== me))) };
}
const copy = s => ({ memory: memory(s, s.turn), sides: s.sides, owner: [...s.owner], armies: [...s.armies], hands: s.hands, conquered: s.conquered });
const front = (s, me) => G.owned(s, me).filter(p => G.targets(s, p).length);

// ---------- one move
export function hardMove(s) {
  const me = s.turn, w = copy(s);
  if (s.phase === 'setup') return setup(s, me);
  if (s.phase === 'reinforce') {
    const cards = chooseCards(s); if (cards) return { type: 'trade', cards };
    if (!s.reinforcements) return { type: 'endReinforce' };
    // Everything on one province, then the best chain from there or from the others.
    const n = s.reinforcements, places = front(s, me); let best = null;
    for (const p of places) {
      w.armies[p] += n; const v = chain(w, me, p, { left: T.nodes }).value; w.armies[p] -= n;
      if (!best || v > best.v) best = { p, v };
    }
    return { type: 'place', p: best.p, n };
  }
  if (s.phase === 'attack') {
    const now = value(w, me, false); let best = null;
    for (const from of front(s, me)) {
      if (s.armies[from] < 2) continue;
      const c = chain(w, me, from, { left: T.nodes });
      if (c.to !== null && (!best || c.value > best.value)) best = { ...c, from };
    }
    return best && best.value > now + T.gain ? { type: 'attack', from: best.from, to: best.to, all: true } : { type: 'endAttack' };
  }
  if (s.phase === 'occupy') {
    const { from, to, min, max } = s.occupy, all = s.armies[from]; let best = null;
    for (const n of new Set([max, min, Math.max(min, Math.round(max * .75)), Math.max(min, Math.round(max / 2))])) {
      w.armies[from] = all - n; w.armies[to] = n;
      const v = Math.max(chain(w, me, to, { left: T.nodes }).value, chain(w, me, from, { left: T.nodes }).value);
      if (!best || v > best.v + 1e-9) best = { n, v };
    }
    return { type: 'occupy', n: best.n };
  }
  let best = { v: value(w, me, false) + .002, move: { type: 'endTurn' } };
  for (const from of G.owned(s, me)) {
    const spare = s.armies[from] - 1; if (!spare) continue;
    for (const to of G.reachable(s, from)) if (G.targets(s, to).length) for (const n of new Set([spare, Math.ceil(spare / 2)])) {
      w.armies[from] -= n; w.armies[to] += n; const v = value(w, me, false); w.armies[from] += n; w.armies[to] -= n;
      if (v > best.v) best = { v, move: { type: 'fortify', from, to, n } };
    }
  }
  return best.move;
}
// The start: pick one or two regions, mass the armies at their entry points, and answer where the
// others gather. Neutral armies go in the way of the others' best region.
function setup(s, me) {
  const wish = regionWish(s, me), top = (list, score) => list.reduce((b, p) => { const v = score(p); return !b || v > b.v ? { p, v } : b; }, null).p;
  const others = [0, 1, 2].filter(o => o !== me && G.isPlaying(s, o)), theirs = others.map(o => regionWish(s, o));
  if (!s.step.own) return { type: 'place', p: top(G.owned(s, s.sides.indexOf('neutral')), neutralWall(s, me, others[0], wish, theirs[0])) };
  const aims = wish.map((w, r) => [w - T.rival * Math.max(...theirs.map(x => x[r])), r]).sort((a, b) => b[0] - a[0]).slice(0, 2).map(x => x[1]);
  return { type: 'place', p: top(front(s, me), p => {
    const near = r => REGION[p] === r ? 1 : G.targets(s, p).some(q => REGION[q] === r) ? .6 : 0;
    const enemies = G.targets(s, p).reduce((t, q) => t + (others.includes(s.owner[q]) ? s.armies[q] : 0), 0);
    return T.aim * (near(aims[0]) + .5 * near(aims[1])) + 5 * wish[REGION[p]] + T.mass * Math.min(8, s.armies[p]) + .8 * G.targets(s, p).filter(q => aims.includes(REGION[q])).length + T.watch * Math.min(8, enemies);
  }) };
}

// Where a neutral army hurts the other side most. Read again at every placement, so the wall follows a change of plan.
function neutralWall(s, me, foe, wish, theirs) {
  // The region it is after: what it held from the deal, and above all where it has been gathering armies since.
  const extra = (o, r) => IN[r].concat(AROUND[r]).reduce((t, p) => t + (s.owner[p] === o ? s.armies[p] - 1 : 0) * (REGION[p] === r ? 1 : .7), 0);
  const total = o => Math.max(6, G.owned(s, o).reduce((t, p) => t + s.armies[p] - 1, 0));
  const plan = REGIONS.map((_, r) => theirs[r] + T.read * extra(foe, r) / total(foe) * theirs[r]), target = plan.indexOf(Math.max(...plan));
  const stack = (o, p) => Math.max(0, ...G.NEIGHBOURS[p].map(q => s.owner[q] === o ? s.armies[q] - 1 : 0));
  const neutral = G.owned(s, s.sides.indexOf('neutral')), big = Math.max(...G.owned(s, foe).map(p => s.armies[p] - 1)), gathered = big > total(foe) / 3;
  // Once armies gather in one place, only a wall right in front of them counts. Before that: inside the target,
  // or beside it when no neutral province is inside.
  const front = p => stack(foe, p) === big, near = gathered && neutral.some(front), inside = neutral.some(p => REGION[p] === target);
  const way = p => near ? +front(p) * (REGION[p] === target || !neutral.some(q => front(q) && REGION[q] === target) ? 1 : T.far)
    : REGION[p] === target ? 1 : !inside && AROUND[target].includes(p) ? T.far : 0;
  return p => {
    const w = way(p);
    return plan[REGION[p]] + w * (T.gate * stack(foe, p) / total(foe) + T.wall * Math.min(10, s.armies[p]) / 5) - (w ? 0 : .15 * s.armies[p])
      - T.block * wish[REGION[p]] - T.self * stack(me, p) / total(me);
  };
}
