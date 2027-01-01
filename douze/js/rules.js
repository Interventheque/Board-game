// The rules of Douze, without any display. A card is a number from 1 to 12, or 0 for a joker.
// s: { players, piles, deck, aside, turn, n, goal, over, winner }. A player: { …, stock, hand, rows }, the last card of each list being on top.
// piles: the four shared piles, which everyone builds from 1 to 12; the number a pile shows is how many cards it has.
export const JOKER = 0, HAND = 5, TOP = 12, GOALS = [10, 20, 30];
const shuffle = (list, rnd) => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };
export const cards = () => [...Array(18).fill(JOKER), ...Array.from({ length: 144 }, (_, i) => i % TOP + 1)];
export function newGame(players, goal = 20, first = 0, rnd = Math.random) {
  const deck = shuffle(cards(), rnd);
  const s = { players: players.map(p => ({ ...p, stock: deck.splice(0, goal), hand: [], rows: [[], [], [], []] })), piles: [[], [], [], []], deck, aside: [], turn: first, n: 0, goal, passes: 0, over: false, winner: null };
  draw(s, rnd); return s;
}
// Fills the hand of the player to move. Returns how many cards came.
export function draw(s, rnd = Math.random) {
  const { hand } = s.players[s.turn]; let got = 0;
  while (hand.length < HAND) { if (!s.deck.length) { if (!s.aside.length) break; s.deck = shuffle(s.aside, rnd); s.aside = []; } hand.push(s.deck.pop()); got++; }
  return got;
}
// from: { k: 'hand', i }, { k: 'stock' } or { k: 'row', i }
const list = (s, from) => { const p = s.players[s.turn]; return from.k === 'hand' ? p.hand : from.k === 'stock' ? p.stock : p.rows[from.i]; };
export const cardAt = (s, from) => { const l = list(s, from); return from.k === 'hand' ? l[from.i] : l?.at(-1); };
export const needs = (s, pile) => s.piles[pile].length + 1;
export const can = (s, from, pile) => { const c = cardAt(s, from); return !s.over && c !== undefined && (c === JOKER || c === needs(s, pile)); };
// Plays a card on a shared pile. { card, full, drawn }: full, the pile reached 12 and was taken away; drawn, cards taken because the hand was empty.
export function play(s, from, pile, rnd = Math.random) {
  if (!can(s, from, pile)) return null;
  const l = list(s, from), card = l.splice(from.k === 'hand' ? from.i : -1, 1)[0], p = s.players[s.turn]; s.n++; s.passes = 0;
  s.piles[pile].push(card); const full = s.piles[pile].length === TOP; if (full) s.aside.push(...s.piles[pile].splice(0));
  if (!p.stock.length) { s.over = true; s.winner = s.turn; return { card, full, drawn: 0 }; }
  return { card, full, drawn: p.hand.length ? 0 : draw(s, rnd) };
}
function next(s) { s.n++; s.turn = (s.turn + 1) % s.players.length; }
// Puts a card of the hand on one of the player's own rows: the turn is over. The next player's hand is filled by draw().
export function discard(s, i, row) {
  const p = s.players[s.turn]; if (s.over || p.hand[i] === undefined || !p.rows[row]) return false;
  p.rows[row].push(p.hand.splice(i, 1)[0]); s.passes = 0; next(s); return true;
}
// Only when every card is out and the hand is empty. If nobody can go on, the fewest cards left wins.
export const mayPass = s => !s.over && !s.players[s.turn].hand.length;
export function pass(s) {
  if (!mayPass(s)) return false; if (++s.passes >= s.players.length) { s.over = true; const left = s.players.map(p => p.stock.length); s.winner = left.indexOf(Math.min(...left)); return true; }
  next(s); return true;
}
export const ranking = s => s.players.map((p, who) => ({ who, left: p.stock.length })).sort((a, b) => (b.who === s.winner) - (a.who === s.winner) || a.left - b.left);
