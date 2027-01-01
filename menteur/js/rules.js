// The rules of Menteur, without any display: a bluffing game with five secret dice each.
// A bid { q, f, by } says "there are at least q dice showing f under all the cups". f is 1 to 6; 1 is the star, a joker that counts for every face.
// s: { players, turn, bid, last, phase, result, round, options, n }. A player: { …, dice, shown, had, said }.
//   dice: the secret dice; shown: for each, has it been put in the open?; had: how many dice they had when the round began; said: their last bid of the round
//   phase: 'bid', then 'show' while the dice are on the table, then 'over'.   last: the round of someone's last die, where the star is an ordinary face and the face of the first bid stays
//   options: { exact, reroll }
export const DICE = 5, STAR = 1, MOST = 6;
export function newGame(players, options = {}, first = 0, rnd = Math.random) {
  const s = { players: players.map(p => ({ ...p, dice: Array(DICE).fill(0) })), turn: first, bid: null, last: false, phase: 'bid', result: null, round: 0, options: { exact: !!options.exact, reroll: !!options.reroll }, n: 0 };
  roll(s, rnd); return s;
}
const any = rnd => 1 + Math.floor(rnd() * 6);
function roll(s, rnd) { s.round++; s.n++; s.bid = s.result = null; s.phase = 'bid'; for (const p of s.players) { p.dice = p.dice.map(() => any(rnd)); p.shown = p.dice.map(() => false); p.had = p.dice.length; p.said = null; } }
export const total = s => s.players.reduce((n, p) => n + p.dice.length, 0);
export const playing = s => s.players.flatMap((p, i) => p.dice.length ? [i] : []);
// The fewest dice that may be bid on this face now, or null when the face is closed.
// Higher means more dice or a higher face, and neither ever goes down. Going to the stars halves the number, rounded up; leaving them doubles it, plus one.
export function least(s, f) {
  const b = s.bid, most = total(s); let q;
  if (!b) q = f === STAR && !s.last ? null : 1;
  else if (s.last) q = f === b.f ? b.q + 1 : null;
  else if (f === b.f) q = b.q + 1;
  else if (f === STAR) q = Math.ceil(b.q / 2);
  else if (b.f === STAR) q = b.q * 2 + 1;
  else q = f > b.f ? b.q : null;
  return q !== null && q <= most ? q : null;
}
export const can = (s, q, f) => { const m = s.phase === 'bid' && f >= 1 && f <= 6 ? least(s, f) : null; return m !== null && Number.isInteger(q) && q >= m && q <= total(s); };
export const mayRaise = s => [1, 2, 3, 4, 5, 6].some(f => least(s, f) !== null);
const after = (s, i) => { do i = (i + 1) % s.players.length; while (!s.players[i].dice.length); return i; };
// May the player to move put these dice in the open and roll the others again? At least one of each.
export const mayShow = (s, keep) => s.options.reroll && keep?.length > 0 && keep.every(i => s.players[s.turn].shown[i] === false) && s.players[s.turn].shown.filter(x => !x).length > keep.length;
// keep: with the option, the places of the dice put in the open; the other secret ones are rolled again, after the bid.
export function bid(s, q, f, keep = [], rnd = Math.random) {
  if (!can(s, q, f) || keep.length && !mayShow(s, keep)) return false;
  const p = s.players[s.turn]; s.bid = { q, f, by: s.turn }; p.said = { q, f }; s.n++;
  if (keep.length) { for (const i of keep) p.shown[i] = true; p.dice = p.dice.map((d, i) => p.shown[i] ? d : any(rnd)); }
  s.turn = after(s, s.turn); return true;
}
export const counts = (s, d, f = s.bid?.f) => d === f || d === STAR && !s.last;
export const hits = s => s.players.flatMap((p, who) => p.dice.flatMap((d, i) => counts(s, d) ? [{ who, i }] : []));
function show(s, kind, right, loser, winner) { s.phase = 'show'; s.n++; s.result = { kind, by: s.turn, bid: s.bid, count: hits(s).length, right, loser, winner }; return s.result; }
// "Menteur !": too few dice, the bidder loses one; otherwise the doubter does.
export function doubt(s) {
  if (s.phase !== 'bid' || !s.bid) return null; const lie = hits(s).length < s.bid.q; return show(s, 'doubt', lie, lie ? s.bid.by : s.turn, null);
}
// "Exact !": right, they take back a die they had lost; wrong, they lose one.
export function exact(s) {
  if (s.phase !== 'bid' || !s.bid || !s.options.exact) return null; const yes = hits(s).length === s.bid.q; return show(s, 'exact', yes, yes ? null : s.turn, yes && s.players[s.turn].dice.length < DICE ? s.turn : null);
}
// Takes or gives the die, and begins the next round. Whoever lost it, or called exactly right, bids first; someone who is out leaves it to the next player.
export function next(s, rnd = Math.random) {
  if (s.phase !== 'show') return false; const { loser, winner, by } = s.result; s.last = false;
  if (loser !== null) { const p = s.players[loser]; p.dice.pop(); s.last = p.dice.length === 1; if (!p.dice.length) p.place = playing(s).length + 1; }
  if (winner !== null) s.players[winner].dice.push(0);
  const left = playing(s); if (left.length === 1) { s.phase = 'over'; s.n++; s.winner = left[0]; s.players[left[0]].place = 1; return true; }
  const who = loser ?? by; s.turn = s.players[who].dice.length ? who : after(s, who); roll(s, rnd); return true;
}
export const ranking = s => s.players.map((p, who) => ({ who, place: p.place })).sort((a, b) => a.place - b.place);
