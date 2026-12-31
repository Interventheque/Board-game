// The computer player. It follows fixed rules of thumb, with no outside service.
//   botMove(state) -> the next action for the side whose turn it is
// It only looks at what a person could see: the board and its own cards.
import { REGIONS, PROVINCES } from './map-data.js';
import * as G from './rules.js';
import { hardMove } from './bot-hard.js';

const IN = REGIONS.map((_, r) => PROVINCES.map((_, p) => p).filter(p => PROVINCES[p].region === r));
const regionOf = p => PROVINCES[p].region;

// ---------- chance of taking a province, rolling as many dice as allowed until the end
const ROLLS = {};
for (const a of [1, 2, 3]) for (const d of [1, 2]) {
  const count = {}, total = 6 ** (a + d);
  for (let k = 0; k < total; k++) {
    const f = Array.from({ length: a + d }, (_, i) => Math.floor(k / 6 ** i) % 6);
    const x = f.slice(0, a).sort((p, q) => q - p), y = f.slice(a).sort((p, q) => q - p);
    let lost = 0; const pairs = Math.min(a, d);
    for (let i = 0; i < pairs; i++) if (x[i] <= y[i]) lost++;
    count[lost] = (count[lost] ?? 0) + 1 / total;
  }
  ROLLS[a + '' + d] = Object.entries(count).map(([lost, p]) => [+lost, Math.min(a, d) - lost, p]);
}
const known = new Map();
// { win: probability, left: average attackers left (including the one staying behind) when it wins, rest: average defenders left when it fails }
export function odds(a, d) {
  if (d <= 0) return { win: 1, left: a, rest: 0 };
  if (a <= 1) return { win: 0, left: 0, rest: d };
  if (a > 60 || d > 60) { const k = 60 / Math.max(a, d), o = odds(Math.max(2, Math.round(a * k)), Math.max(1, Math.round(d * k))); return { win: o.win, left: o.left / k, rest: o.rest / k }; }
  const key = a * 100 + d;
  if (!known.has(key)) {
    let win = 0, left = 0, rest = 0;
    for (const [la, ld, p] of ROLLS[Math.min(3, a - 1) + '' + Math.min(2, d)]) { const o = odds(a - la, d - ld); win += p * o.win; left += p * o.win * o.left; rest += p * (1 - o.win) * o.rest; }
    known.set(key, { win, left: win ? left / win : 0, rest: win < 1 ? rest / (1 - win) : 0 });
  }
  return known.get(key);
}

// ---------- reading the board
const total = (s, side) => G.owned(s, side).reduce((t, p) => t + s.armies[p], 0);
const threat = (s, p, me) => G.NEIGHBOURS[p].reduce((t, q) => t + (s.owner[q] !== me && G.isPlaying(s, s.owner[q]) ? s.armies[q] - 1 : 0), 0);

// How much this side wants each region: its bonus, and how close it is to holding it.
export function regionWish(s, me) {
  return REGIONS.map((r, k) => {
    let mine = 0, theirs = 0;
    for (const p of IN[k]) s.owner[p] === me ? mine += 2 + s.armies[p] : theirs += 1 + s.armies[p];
    for (const p of IN[k]) for (const q of G.NEIGHBOURS[p]) if (regionOf(q) !== k && s.owner[q] === me) mine += .4 * s.armies[q];
    return r.bonus / Math.sqrt(IN[k].length) * mine / (mine + theirs);
  });
}
// What taking `to` is worth.
const BACK = 1.5;   // how much this robot wants a region back, for each army of its bonus
function prize(s, me, to, wish) {
  const k = regionOf(to), side = s.owner[to], rest = IN[k].filter(p => p !== to);
  let v = 1 + 2.2 * wish[k];
  if (!s.conquered) v += 2.5;                                                   // earns a card
  if (rest.every(p => s.owner[p] === me)) v += 3 * REGIONS[k].bonus;            // completes a region
  if (s.levels?.[me] !== 'easy' && G.broken(s, me).includes(k)) v += BACK * REGIONS[k].bonus;   // a region it just lost
  if (s.sides[side] !== 'neutral') {
    v += 1.2;
    if (rest.every(p => s.owner[p] === side)) v += 2.5 * REGIONS[k].bonus;      // breaks an enemy region
    const others = [0, 1, 2].filter(o => o !== me && G.isPlaying(s, o));
    if (others.length > 1 && total(s, side) > total(s, others.find(o => o !== side))) v += .8; // lean against the leader
    const left = G.owned(s, side).length; if (left <= 3) v += 14 / left;        // finish a weak player
  }
  return v;
}
function bestAttack(s, extra = 0) {
  const me = s.turn, wish = regionWish(s, me); let best = null;
  // An army is worth less to a large empire, so big stacks do attack each other.
  const cost = Math.min(1, 30 / total(s, me));
  for (const from of G.owned(s, me)) {
    const a = s.armies[from] + extra; if (a < 2) continue;
    for (const to of G.targets(s, from)) {
      const o = odds(a, s.armies[to]), spent = a - o.left;
      // Armies lost, and what is left to face the neighbours afterwards.
      const exposed = Math.max(0, threat(s, to, me) - (s.sides[s.owner[to]] === 'neutral' ? 0 : s.armies[to] - 1) - o.left);
      const score = o.win * prize(s, me, to, wish) - (1 - o.win) * 5 - cost * (.55 * spent + .12 * exposed);
      if (o.win > .55 && (!best || score > best.score)) best = { from, to, score };
    }
  }
  return best;
}
// Where a border province needs help: regions already held come first.
function defend(s, p, me) {
  const k = regionOf(p), held = IN[k].every(q => s.owner[q] === me);
  return (threat(s, p, me) - s.armies[p]) * (held ? 1.6 : .7);
}
const top = (list, score) => list.reduce((b, p) => { const v = score(p); return !b || v > b.v ? { p, v } : b; }, null)?.p;

// ---------- cards
export function chooseCards(s) {
  const hand = s.hands[s.turn];
  if (G.cardGame(s) === 'sets') return G.mustTrade(s) || hand.length >= 4 || s.trades >= 4 ? G.findSet(hand) : null;
  const sum = G.soldiers(hand);
  // Bigger totals pay more per card, so wait unless the trade is already good.
  if (sum < 6 && !(sum >= 4 && total(s, s.turn) < 12)) return null;
  const pick = []; let t = 0;
  for (const c of [...hand].sort((a, b) => G.card(b).soldiers - G.card(a).soldiers)) if (t + G.card(c).soldiers <= 10) { pick.push(c); t += G.card(c).soldiers; }
  return pick;
}

// ---------- one move
// s.levels says how well each robot plays. No level cheats on dice or looks at hidden cards.
export function botMove(s) {
  const level = s.levels?.[s.turn];
  return level === 'hard' ? hardMove(s) : level === 'easy' ? easyMove(s) : normalMove(s);
}
// Chance for the easy robot, drawn from the position, so that the same position always gives the same move.
function chance(s, salt) {
  let h = 2166136261 ^ salt; for (const n of [...s.armies, ...s.owner, s.round, s.reinforcements, s.turn]) h = Math.imul(h ^ n, 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822507); return ((h ^ h >>> 13) >>> 0) / 4294967296;
}
// Easy: it often picks a so-so move, spreads its armies, takes bad odds and forgets to defend.
function easyMove(s) {
  const me = s.turn, front = G.owned(s, me).filter(p => G.targets(s, p).length), any = (list, salt) => list[Math.floor(chance(s, salt) * list.length)];
  const plain = chance(s, 1) > EASY.slip[s.sides.filter(k => k !== 'neutral').length];
  if (s.phase === 'setup') {
    // Almost the same number everywhere, inland as well.
    const list = G.owned(s, s.step.own ? me : s.sides.indexOf('neutral')), least = Math.min(...list.map(p => s.armies[p]));
    return { type: 'place', p: any(list.filter(p => s.armies[p] <= least + 1), 2) };
  }
  if (s.phase === 'reinforce' && s.reinforcements && !G.mustTrade(s)) return plain ? normalMove(s) : { type: 'place', p: any(front, 2), n: Math.ceil(s.reinforcements / 2) };
  if (s.phase === 'attack' && !plain) {
    const list = front.flatMap(from => G.targets(s, from).map(to => ({ from, to }))).filter(m => s.armies[m.from] > 2 && s.armies[m.from] >= s.armies[m.to]);
    return list.length && chance(s, 3) > .4 ? { type: 'attack', ...any(list, 4), all: true } : { type: 'endAttack' };
  }
  if (s.phase === 'fortify' && !plain) return { type: 'endTurn' };
  return normalMove(s);
}
// How often the easy robot makes a so-so move: with one opponent, a few are enough to lose.
const EASY = { slip: { 2: .14, 3: .4 } };
function normalMove(s) {
  const me = s.turn, mine = G.owned(s, me), front = mine.filter(p => G.targets(s, p).length);
  if (s.phase === 'setup') {
    const wish = regionWish(s, me);
    if (s.step.own) return { type: 'place', p: top(front, p => 4 * wish[regionOf(p)] - .5 * s.armies[p] + .25 * Math.min(6, threat(s, p, me)) + .6 * G.targets(s, p).filter(q => regionOf(q) === regionOf(p)).length) };
    // The neutral army goes where it blocks somebody else.
    const wishes = [0, 1, 2].filter(o => o !== me && G.isPlaying(s, o)).map(o => regionWish(s, o));
    return { type: 'place', p: top(G.owned(s, s.sides.indexOf('neutral')), p => Math.max(...wishes.map(w => w[regionOf(p)])) - wish[regionOf(p)] - .15 * s.armies[p]) };
  }
  if (s.phase === 'reinforce') {
    const cards = chooseCards(s);
    if (cards) return { type: 'trade', cards };
    if (!s.reinforcements) return { type: 'endReinforce' };
    const worst = top(front, p => defend(s, p, me)), plan = bestAttack(s, s.reinforcements);
    // Shore up a region we hold if it is in real danger, then put the rest behind the best attack.
    const gap = Math.ceil((threat(s, worst, me) - s.armies[worst]) * .6);
    if (gap > 0 && IN[regionOf(worst)].every(q => s.owner[q] === me)) return { type: 'place', p: worst, n: Math.min(gap, s.reinforcements) };
    return { type: 'place', p: plan ? plan.from : worst, n: s.reinforcements };
  }
  if (s.phase === 'attack') {
    const plan = bestAttack(s);
    return plan && plan.score > .9 ? { type: 'attack', from: plan.from, to: plan.to, all: true } : { type: 'endAttack' };
  }
  if (s.phase === 'occupy') {
    const { from, to, min, max } = s.occupy, a = threat(s, from, me), b = threat(s, to, me);
    const openFrom = G.targets(s, from).length, openTo = G.targets(s, to).length;
    if (!openFrom) return { type: 'occupy', n: max };
    if (!openTo) return { type: 'occupy', n: min };
    const next = q => { const w = regionWish(s, me); return Math.max(...G.targets(s, q).map(t => prize(s, me, t, w))); };
    const share = next(to) >= next(from) ? 1 : a + b ? b / (a + b) : .5;
    const keep = share === 1 ? Math.min(max - min, Math.ceil(a * .25)) : 0;
    return { type: 'occupy', n: Math.max(min, Math.min(max, Math.round(max * share) - keep)) };
  }
  // Fortify: bring the largest idle group to the border that needs it most.
  let best = null;
  for (const from of mine) {
    const spare = s.armies[from] - 1; if (!spare) continue;
    const inner = !G.targets(s, from).length, safe = inner || !threat(s, from, me); if (!safe) continue;
    for (const to of G.reachable(s, from)) {
      if (!G.targets(s, to).length) continue;
      const v = spare * (inner ? 1 : .5) + .4 * defend(s, to, me) + (threat(s, to, me) ? 1 : 0);
      if (threat(s, to, me) >= threat(s, from, me) && (inner || threat(s, to, me)) && (!best || v > best.v)) best = { from, to, n: spare, v };
    }
  }
  return best ? { type: 'fortify', from: best.from, to: best.to, n: best.n } : { type: 'endTurn' };
}
