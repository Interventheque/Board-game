// The robot of Douze. It only looks at what its player could see: its own cards, the shared piles and the top card of the others.
import { JOKER, TOP, can, needs } from './rules.js';
const me = s => s.players[s.turn], next = s => s.players[(s.turn + 1) % s.players.length];
// The cards that bring a pile up to the top card of the stock: rows first, then the hand, jokers last. null when it cannot be done.
function way(s, pile) {
  const p = me(s), goal = p.stock.at(-1); let at = needs(s, pile); const rows = p.rows.map(r => [...r]), hand = p.hand.map((c, i) => ({ c, i })), steps = []; let jokers = 0;
  if (goal === JOKER) return { steps, jokers };
  while (at !== goal) {
    if (at > TOP || at > goal) return null;
    const r = rows.findIndex(l => l.at(-1) === at), h = hand.findIndex(x => x.c === at);
    if (r >= 0) { rows[r].pop(); steps.push({ k: 'row', i: r }); } else if (h >= 0) steps.push({ k: 'hand', i: hand.splice(h, 1)[0].i });
    else { const j = hand.findIndex(x => x.c === JOKER), q = rows.findIndex(l => l.at(-1) === JOKER); if (j < 0 && q < 0) return null; jokers++; if (q >= 0) { rows[q].pop(); steps.push({ k: 'row', i: q }); } else steps.push({ k: 'hand', i: hand.splice(j, 1)[0].i }); }
    at++;
  }
  return { steps, jokers };
}
// { from, pile } to play, { i, row } to end the turn, or { pass: true }
export function botMove(s, level = 'normal') {
  const p = me(s), piles = [0, 1, 2, 3], easy = level === 'easy' && Math.random() < .6,   // the easy one looks ahead only now and then
    stock = { k: 'stock' };
  // Does the next player's top card fit once this pile has one card more? Then better not help.
  const helps = pile => { const t = next(s).stock.at(-1); return t !== JOKER && needs(s, pile) + 1 === t; };
  const ready = piles.filter(i => can(s, stock, i)); if (ready.length) return { from: stock, pile: ready.find(i => !helps(i)) ?? ready[0] };
  if (!easy) {
    const best = piles.map(pile => ({ pile, w: way(s, pile) })).filter(x => x.w).sort((a, b) => a.w.jokers - b.w.jokers || a.w.steps.length - b.w.steps.length)[0];
    if (best) return { from: best.w.steps[0], pile: best.pile };
  }
  for (const c of p.hand.map((c, i) => ({ c, i })).filter(x => x.c !== JOKER)) for (const pile of piles) if (can(s, { k: 'hand', i: c.i }, pile) && (easy || !helps(pile))) return { from: { k: 'hand', i: c.i }, pile };
  if (!p.hand.length) return { pass: true };
  // To end the turn: on the same number, else on the number just above, else on a free place, else where it hides the least useful card.
  const score = (c, r) => { const t = p.rows[r].at(-1); return (c === JOKER ? -100 : c) + (t === c ? 40 : t === c + 1 ? 30 : t === undefined ? 20 : t === JOKER ? -50 : t > c ? 8 : 0); };
  let best = null; p.hand.forEach((c, i) => p.rows.forEach((_, row) => { const v = easy ? (c === JOKER ? -1 : 0) + Math.random() : score(c, row); if (!best || v > best.v) best = { v, i, row }; }));
  return { i: best.i, row: best.row };
}
