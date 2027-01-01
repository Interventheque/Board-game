// The rules of Block-S, without any display. Every player has the 21 shapes of one to five squares.
// A new piece touches one of the player's own pieces by a corner, and never by a side. The fewest squares left wins.
const DRAWN = ['#', '##', '###', '##/#.', '####', '###/#..', '###/.#.', '##/##', '##./.##', '#####', '####/#...', '####/.#..', '##../.###', '###/##.', '###/#.#', '###/#../#..', '###/.#./.#.', '##./.##/..#', '##./.#./.##', '.##/##./.#.', '.#./###/.#.'];
export const SHAPES = DRAWN.map(s => s.split('/').flatMap((row, y) => [...row].flatMap((c, x) => c === '#' ? [[x, y]] : [])));
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]], CORNERS = [[1, 1], [-1, 1], [1, -1], [-1, -1]];

const tidy = cells => { const x0 = Math.min(...cells.map(c => c[0])), y0 = Math.min(...cells.map(c => c[1])); return cells.map(([x, y]) => [x - x0, y - y0]).sort((a, b) => a[1] - b[1] || a[0] - b[0]); };
// A quarter turn to the right, and the mirror. Both take and give tidy squares.
export const turned = cells => tidy(cells.map(([x, y]) => [-y, x]));
export const flipped = cells => tidy(cells.map(([x, y]) => [-x, y]));
// All the different ways to hold each shape.
export const WAYS = SHAPES.map(cells => {
  const seen = new Map(); let c = tidy(cells);
  for (let f = 0; f < 2; f++) { for (let r = 0; r < 4; r++) { seen.set(String(c), c); c = turned(c); } c = flipped(c); }
  return [...seen.values()];
});

// Everyone starts in a corner, clockwise. Fewer players, smaller board. Checked with robots: the empty corner favours nobody.
export const BOARDS = {
  2: { size: 14, starts: [[0, 13], [13, 0]] },
  3: { size: 17, starts: [[0, 16], [0, 0], [16, 0]] },
  4: { size: 20, starts: [[0, 19], [0, 0], [19, 0], [19, 19]] },
};

// players: [{ name, bot: null | 'easy' | 'normal', colour }], in the order of play.
export function newGame(players, first = 0) {
  const { size, starts } = BOARDS[players.length];
  return { version: 1, size, starts, board: Array(size * size).fill(0), turn: first, first, over: false, moves: [],
    players: players.map(p => ({ ...p, left: SHAPES.map((_, i) => i), out: false })) };
}
const at = (s, x, y) => x < 0 || y < 0 || x >= s.size || y >= s.size ? -1 : s.board[y * s.size + x];
export const fresh = (s, who) => s.players[who].left.length === SHAPES.length;
export const squares = (s, who) => s.players[who].left.reduce((n, i) => n + SHAPES[i].length, 0);

// Why squares cannot be taken: 'out' of the board, 'taken', 'side' against one's own piece, 'start' or 'corner' missing. '' when they can.
export function problem(s, who, cells) {
  const me = who + 1; let joined = false, side = false, taken = false;
  const first = fresh(s, who), [sx, sy] = s.starts[who];
  for (const [x, y] of cells) {
    const here = at(s, x, y); if (here < 0) return 'out'; if (here) taken = true;
    if (SIDES.some(([a, b]) => at(s, x + a, y + b) === me)) side = true;
    if (first ? x === sx && y === sy : CORNERS.some(([a, b]) => at(s, x + a, y + b) === me)) joined = true;
  }
  return taken ? 'taken' : side ? 'side' : joined ? '' : first ? 'start' : 'corner';
}
// The free squares where a new piece of this player can begin.
export function openings(s, who) {
  const me = who + 1; if (fresh(s, who)) return [s.starts[who]];
  const list = [];
  for (let y = 0; y < s.size; y++) for (let x = 0; x < s.size; x++)
    if (at(s, x, y) === 0 && CORNERS.some(([a, b]) => at(s, x + a, y + b) === me) && !SIDES.some(([a, b]) => at(s, x + a, y + b) === me)) list.push([x, y]);
  return list;
}
// Every place of one piece held one way. Each one covers an opening, so only those are tried.
export function spots(s, who, cells, from = openings(s, who)) {
  const seen = new Set(), list = [];
  for (const [ox, oy] of from) for (const [cx, cy] of cells) {
    const x = ox - cx, y = oy - cy, key = x * 64 + y; if (seen.has(key)) continue; seen.add(key);
    const there = cells.map(([a, b]) => [a + x, b + y]); if (!problem(s, who, there)) list.push({ x, y, cells: there });
  }
  return list;
}
export const canPlace = (s, who, piece, from) => WAYS[piece].some(w => spots(s, who, w, from).length);
export const moves = (s, who) => { const from = openings(s, who); return s.players[who].left.flatMap(piece => WAYS[piece].flatMap(w => spots(s, who, w, from).map(p => ({ piece, cells: p.cells })))); };
const stuck = (s, who) => { const from = openings(s, who); return !s.players[who].left.some(i => canPlace(s, who, i, from)); };

const sameShape = (piece, cells) => { const key = String(tidy(cells)); return WAYS[piece].some(w => String(w) === key); };
// Places a piece and gives the turn to the next player who can still play. Returns the players who have just been stopped.
export function place(s, piece, cells) {
  const who = s.turn, p = s.players[who];
  if (s.over || !p.left.includes(piece) || !sameShape(piece, cells) || problem(s, who, cells)) throw new Error('not allowed');
  for (const [x, y] of cells) s.board[y * s.size + x] = who + 1;
  p.left = p.left.filter(i => i !== piece); s.moves.push({ who, piece, cells });
  const stopped = [];
  for (let k = 1; k <= s.players.length; k++) {
    const next = (who + k) % s.players.length, q = s.players[next]; if (q.out) continue;
    // Free squares only become fewer and the player adds none: once stopped, a player is stopped for good.
    if (stuck(s, next)) { q.out = true; stopped.push(next); continue; }
    s.turn = next; return stopped;
  }
  s.over = true; return stopped;
}
// From the best to the last, with the same rank for the same number of squares left.
export function ranking(s) {
  const list = s.players.map((_, who) => ({ who, left: squares(s, who) })).sort((a, b) => a.left - b.left);
  return list.map(r => ({ ...r, rank: 1 + list.filter(o => o.left < r.left).length }));
}
