// The robots: every move is scored by simple counts, without any outside service.
import { moves, openings } from './rules.js';
const middle = s => (s.size - 1) / 2;
export function botMove(s, level = 'normal', random = Math.random) {
  const who = s.turn, all = moves(s, who); if (!all.length) return null;
  // Big pieces first: a small piece is only looked at when it is nearly as good as the big ones.
  const big = Math.max(...all.map(m => m.cells.length)), list = all.filter(m => m.cells.length === big);
  if (level === 'easy') return list[Math.floor(random() * list.length)];
  const me = who + 1, c = middle(s), early = s.players[who].left.length > 13;
  const rivals = s.players.map((_, i) => i).filter(i => i !== who && !s.players[i].out), before = rivals.map(i => new Set(openings(s, i).map(([x, y]) => y * s.size + x)));
  const after = { ...s, board: s.board.slice(), players: s.players.map((p, i) => i === who ? { ...p, left: p.left.slice(1) } : p) };
  let best = null, top = -Infinity;
  for (const m of list) {
    for (const [x, y] of m.cells) after.board[y * s.size + x] = me;
    const mine = openings(after, who).length;
    for (const [x, y] of m.cells) after.board[y * s.size + x] = 0;
    const blocked = before.reduce((n, set) => n + m.cells.filter(([x, y]) => set.has(y * s.size + x)).length, 0);
    const near = Math.min(...m.cells.map(([x, y]) => Math.hypot(x - c, y - c)));
    const score = mine + blocked * 1.6 - near * (early ? 1.1 : .1) + random() * 1.5;
    if (score > top) { top = score; best = m; }
  }
  return best;
}
