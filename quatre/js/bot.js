// The robots of Quatre. They look at their own hand, at the pile and at how many cards the others hold, as a person would.
import { CARDS, KINDS, asks, jumps, may, mate, table, after } from './rules.js';
const count = (hand, c) => hand.filter(id => CARDS[id].c === c).length;
// The colour it holds most of.
const best = (hand, rnd) => { const n = [0, 1, 2, 3].map(c => count(hand, c) + rnd() * .5); return n.indexOf(Math.max(...n)); };
const fewest = (s, who) => s.players.map((p, i) => ({ i, n: i === who ? 99 : p.hand.length })).sort((a, b) => a.n - b.n)[0].i;
function extra(s, who, id, easy, rnd) {
  const { hand } = s.players[who], rest = hand.filter(x => x !== id), ask = asks(table(s), hand, id);
  return ask === 'colour' ? { colour: easy ? Math.floor(rnd() * 4) : best(rest, rnd) } : ask === 'other' ? { other: fewest(s, who) } : {};
}
function worth(s, who, id) {
  const { hand } = s.players[who], rest = hand.filter(x => x !== id), { c, v } = CARDS[id], k = KINDS[v], near = s.players[after(s, who)].hand.length, danger = Math.min(...s.players.filter((p, i) => i !== who && i !== mate(s, who) && !p.out && p.hand.length).map(p => p.hand.length)) <= 2;
  let w = k.points / 4 + (c === null ? 0 : 2 * count(rest, c)); if (rest.length === 0) return 1e4;
  if (k.wild) w += s.rules.deadly ? -40 : danger || rest.length < 3 ? 4 : -22;   // the jokers are kept for the end
  if (near <= 2 && (k.draw || k.skip || k.turns)) w += 20; else if (k.draw || k.skip) w += 2;
  if (s.rules.swap && v === 7) w += 5 * (rest.length - s.players[fewest(s, who)].hand.length);
  if (s.rules.swap && v === 0) w += 5 * (rest.length - s.players[after(s, who, -1)].hand.length);
  return w;
}
// { play, colour?, other? }, { draw }, { keep }, { take } or { giveUp }
export function botMove(s, level = 'normal', rnd = Math.random) {
  const who = s.turn, { hand } = s.players[who], easy = level === 'easy', list = hand.filter(id => may(s, who, id));
  if (!list.length) return s.due ? { take: true } : s.rules.deadly || s.relay !== null ? { giveUp: true } : s.drawn !== null ? { keep: true } : { draw: true };
  const id = easy ? list[Math.floor(rnd() * list.length)] : list.map(id => ({ id, w: worth(s, who, id) })).sort((a, b) => b.w - a.w)[0].id;
  return { play: id, ...extra(s, who, id, easy, rnd) };
}
// A robot that holds the same card as the one on top may put it down out of turn.
export function botJump(s, who, level = 'normal', rnd = Math.random) {
  const id = s.turn === who ? undefined : s.players[who].hand.find(id => jumps(table(s), id)); if (id === undefined || level === 'easy' && rnd() < .5) return null;
  return { play: id, ...extra(s, who, id, false, rnd) };
}
// The card for the partner: from the colour it holds least of, never a joker when it has something else.
export function botGive(s, who, rnd = Math.random) { const { hand } = s.players[who]; return [...hand].sort((a, b) => (CARDS[a].c === null) - (CARDS[b].c === null) || count(hand, CARDS[a].c) - count(hand, CARDS[b].c) || KINDS[CARDS[b].v].points - KINDS[CARDS[a].v].points || rnd() - .5)[0]; }
export const SAYS = { easy: .65, normal: .93 }, SEES = { easy: .35, normal: .75 };   // how often they say it, and how often they notice that another forgot
