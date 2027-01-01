// What happened since each player's last turn. Used on one iPad and by the server.
// A list of conquests { p, side, by, unread }: `by` took province p from `side`, and `unread` names
// the players who have not had a turn since. Everything else is worked out from it.
import { mapOf } from './maps.js';
import { regionsHeld, sidesOf } from './rules.js';

export function add(news, event, by, sides) {
  if (event.type !== 'battle' || !event.conquered) return;
  const unread = sides.map((_, side) => side).filter(side => side !== by && sides[side] === 'human');
  if (unread.length) news.push({ p: event.to, side: event.defender, by, unread });
}
// This player's turn is over: what came before it is old.
export const forget = (news, side) => news.map(n => ({ ...n, unread: n.unread.filter(o => o !== side) })).filter(n => n.unread.length);

// lost:    [{ by, list }]        provinces this player no longer holds, and who took them
// taken:   [{ by, side, list }]  what others took from each other
// regions: [{ side, r, won }]    region bonuses that changed hands, this player's first
// gone:    sides without any province left
// Only the difference counts: a province taken and won back is left out.
export function digest(news, s, me) {
  const mine = news.filter(n => n.unread.includes(me)), before = [...s.owner], lost = [], taken = [];
  for (const n of [...mine].reverse()) before[n.p] = n.side;
  const put = (list, key, p) => { const at = list.find(x => x.by === key.by && x.side === key.side); at ? at.list.push(p) : list.push({ ...key, list: [p] }); };
  for (const p of new Set(mine.map(n => n.p))) {
    if (before[p] === s.owner[p]) continue;
    const all = mine.filter(n => n.p === p), last = all.at(-1);
    if (before[p] === me) put(lost, { by: all.findLast(n => n.side === me).by }, p);
    if (last.side !== me) put(taken, { by: last.by, side: last.side }, p);
  }
  const then = { ...s, owner: before }, sides = [me, ...sidesOf(s).filter(o => o !== me)].filter(o => s.sides[o] !== 'neutral');
  const regions = sides.flatMap(side => { const a = regionsHeld(then, side), b = regionsHeld(s, side); return mapOf(s).REGIONS.map((_, r) => r).filter(r => a.includes(r) !== b.includes(r)).map(r => ({ side, r, won: b.includes(r) })); });
  return { lost, taken, regions, gone: sides.filter(o => before.includes(o) && !s.owner.includes(o)) };
}
