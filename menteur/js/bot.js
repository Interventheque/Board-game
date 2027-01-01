// The robot of Menteur. It only knows what its player could know: its own dice, those in the open, and the bids.
import { STAR, DICE, least, total, mayShow } from './rules.js';
const choose = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; };
const exactly = (n, k, p) => k < 0 || k > n ? 0 : choose(n, k) * p ** k * (1 - p) ** (n - k);
export const atLeast = (n, k, p) => { if (k <= 0) return 1; let t = 0; for (let i = k; i <= n; i++) t += exactly(n, i, p); return Math.min(1, t); };
// What the player to move knows: how many dice count for each face, how many stay hidden, and the chance that one of those counts.
function knows(s, easy) {
  const me = s.turn, mine = s.players[me].dice, open = s.players.flatMap((p, i) => i === me ? [] : p.dice.filter((_, k) => p.shown[k]));
  const hidden = total(s) - mine.length - open.length, sure = f => [...mine, ...open].filter(d => d === f || d === STAR && !s.last).length;
  // A player who bids on a face probably has some of it: each such bid counts for a little.
  const told = f => easy ? 0 : s.players.reduce((t, p, i) => t + (i !== me && p.said?.f === f && p.dice.length ? .45 : 0), 0);
  const p = f => s.last || f === STAR ? 1 / 6 : 1 / 3;
  return { hidden, chance: (q, f) => { const k = q - sure(f), t = told(f), a = atLeast(hidden, k, p(f)); return t ? a + (atLeast(hidden, k - 1, p(f)) - a) * Math.min(.85, t) : a; }, just: (q, f) => exactly(hidden, q - sure(f), p(f)) };
}
// { q, f, keep } to bid, { doubt: true } or { exact: true }
export function botMove(s, level = 'normal', rnd = Math.random) {
  const easy = level === 'easy', k = knows(s, easy), me = s.players[s.turn], noise = easy ? .22 : .07, off = () => (rnd() - .5) * 2 * noise, most = total(s);
  const list = []; for (let f = 1; f <= 6; f++) { const m = least(s, f); if (m === null) continue; for (let q = m; q <= Math.min(most, m + 2); q++) list.push({ q, f }); }
  const own = f => me.dice.filter(d => d === f || d === STAR && !s.last).length;
  // A bid is good when it is likely to hold, but not so low that it says nothing. Now and then it bluffs on a face it does not have.
  const bluff = rnd() < (easy ? .12 : .16), score = ({ q, f }) => { const c = k.chance(q, f); return c + off() + (s.bid ? .03 : .11) * Math.min(q, 6) * (c > .55 ? 1 : 0) + (bluff ? own(f) ? 0 : .12 : .05 * own(f)) - (f === STAR ? .06 : 0); };
  const best = list.map(b => ({ ...b, v: score(b), c: k.chance(b.q, b.f) })).sort((a, b) => b.v - a.v)[0];
  if (s.bid) {
    const truth = k.chance(s.bid.q, s.bid.f) + off();
    if (s.options.exact && me.dice.length < DICE && k.just(s.bid.q, s.bid.f) + off() > .42 && truth < .8) return { exact: true };
    // A bid that is false is not lost yet: the next player may raise it instead of doubting.
    if (!best || 1 - truth > best.c + (1 - best.c) * (easy ? .28 : .42)) return { doubt: true };
  }
  const { q, f } = best, hid = me.dice.flatMap((d, i) => me.shown[i] ? [] : [i]), good = hid.filter(i => me.dice[i] === f || me.dice[i] === STAR && !s.last);
  // With the option: put the good dice in the open and try the others again, when the bid needs help.
  const keep = s.options.reroll && best.c < (easy ? .4 : .62) && mayShow(s, good) && hid.length - good.length > 1 ? good : [];
  return { q, f, keep };
}
