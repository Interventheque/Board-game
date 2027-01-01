// The rules of Quatre, without any display. A card is a number, its place in CARDS: { c: its colour 0 to 3, or null for a joker, v: what it is }.
// s: { players, version, rules, target, deck, pile, colour, turn, dir, due, drawn, open, last, called, n, over, winner, match }. A player: { …, hand, score }.
//   due: { n, v }     cards the player to move has to take, because of a v    drawn: the card just taken, the only one that may still be played
//   last: { who, said } somebody has just come down to one card; forgotten until they say it or someone else notices
//   open: nobody has moved since the last card was played    called: who said it ahead, with two cards left
//   give: { need, picks } the players who each choose a card for their partner    relay: who made their partner play at once (both in teams)
export const COLOURS = ['rouge', 'jaune', 'vert', 'bleu'], HAND = 7, FORGOT = 2, TARGETS = [0, 200, 500];
// What each kind of card does. A new version can add kinds here and a deck of its own.
export const KINDS = {
  ...Object.fromEntries(Array.from({ length: 10 }, (_, n) => [n, { points: n }])),
  passe: { points: 20, skip: true }, tour: { points: 20, turns: true }, plus2: { points: 20, draw: 2 }, joker: { points: 50, wild: true }, plus4: { points: 50, wild: true, draw: 4, last: true },
  relais: { points: 50, wild: true, mate: true }, equipe2: { points: 50, wild: true, draw: 2, both: true },   // only in teams
};
export const CARDS = [], DECKS = {};
// each: the kinds of every colour and how many of them    wild: the same for the cards without a colour
// marked: of each pair of these numbers, one card has the sign that makes partners trade a card
function deck(name, each, wild, marked = []) { const from = CARDS.length; for (let c = 0; c < 4; c++) for (const [v, n] of each) for (let i = 0; i < n; i++) CARDS.push({ c, v, ...i && marked.includes(v) && { trade: true } }); for (const [v, n] of wild) for (let i = 0; i < n; i++) CARDS.push({ c: null, v }); DECKS[name] = Array.from({ length: CARDS.length - from }, (_, i) => from + i); }
const USUAL = [[0, 1], ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 'passe', 'tour', 'plus2'].map(v => [v, 2])];
deck('classique', USUAL, [['joker', 4], ['plus4', 4]]);
deck('equipes', USUAL, [['joker', 4], ['relais', 4], ['equipe2', 4]], [2, 4, 6, 8]);
// The versions. options: the switches of the version, all on the first time.  always: its own rules.  players: how many it takes, when that is fixed.
export const VERSIONS = {
  classique: { name: 'Classique', deck: 'classique', options: [] },
  maison: { name: 'Règles maison', deck: 'classique', options: ['stack', 'swap', 'jump'] },
  mortelle: { name: 'Mortelle', deck: 'classique', options: [], always: { deadly: true } },   // who cannot play is out
  equipes: { name: 'Équipes', deck: 'equipes', options: [], always: { teams: true }, players: 4 },
};
const shuffle = (list, rnd) => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };
const kind = id => KINDS[CARDS[id].v], order = id => (CARDS[id].c ?? 9) * 200 + id, sort = hand => hand.sort((a, b) => order(a) - order(b));

// rules: { stack, swap, jump }, each true or false.  target: 0 for a single round, else the points that win.
export function newGame(players, { version = 'classique', rules = {}, target = 0, first = 0 } = {}, rnd = Math.random) {
  const s = { players: players.map(p => ({ ...p, hand: [], score: 0 })), version, rules: { ...Object.fromEntries(VERSIONS[version].options.map(o => [o, !!rules[o]])), ...VERSIONS[version].always }, target, first, n: 0, round: 0, match: null };
  return deal(s, rnd);
}
// A new round. It begins on a number, so that everyone can play.
export function deal(s, rnd = Math.random) {
  const d = shuffle([...DECKS[VERSIONS[s.version].deck]], rnd), size = s.players.length; for (const p of s.players) { p.hand = sort(d.splice(-HAND)); p.out = false; }
  const at = d.findLastIndex(id => typeof CARDS[id].v === 'number'), top = d.splice(at, 1)[0];
  return Object.assign(s, { deck: d, pile: [top], colour: CARDS[top].c, turn: (s.first + s.round) % size, dir: 1, due: null, drawn: null, open: false, last: null, called: null, still: 0, relay: null, give: s.rules.teams ? { need: s.players.map((_, i) => i), picks: {} } : null, over: false, winner: null, round: s.round + 1, n: s.n + 1 });
}
const size = s => s.players.length;
// Who still plays: neither out, nor waiting without a card for a partner to go on.
export const active = s => s.players.flatMap((p, i) => p.out || !p.hand.length ? [] : [i]);
export const mate = (s, who) => s.rules.teams ? (who + 2) % 4 : null;
const foes = (s, who) => s.players.map((_, i) => i).filter(i => i !== who && i !== mate(s, who));
// The player some steps further, among those who still play.
export function after(s, who = s.turn, steps = 1) { const in_ = active(s); if (!in_.some(i => i !== who)) return who; let i = who; for (let k = 0; k < steps; k++) do i = (i + s.dir + size(s)) % size(s); while (!in_.includes(i)); return i; }

// What a phone needs to know to answer a touch by itself. The same questions are asked again on the iPad.
export const table = s => ({ top: s.pile.at(-1), colour: s.colour, give: !!s.give, due: s.due, drawn: s.drawn, open: s.open, rules: s.rules });
export function fits(t, hand, id) {
  const { c, v } = CARDS[id], k = KINDS[v];
  if (t.due) return !!t.rules.stack && v === t.due.v; if (t.give) return false;
  if (t.drawn !== null && t.drawn !== id) return false;
  if (k.last) return !hand.some(x => CARDS[x].c === t.colour);   // only without the current colour
  return !!k.wild || c === t.colour || v === CARDS[t.top].v;
}
export const jumps = (t, id) => { const a = CARDS[id], b = CARDS[t.top]; return !!t.rules.jump && t.open && !t.due && !t.give && a.c !== null && a.c === b.c && a.v === b.v; };
// What the player must add before the card can leave: a colour, or the person to swap hands with.
export const asks = (t, hand, id) => KINDS[CARDS[id].v].wild ? 'colour' : t.rules.swap && CARDS[id].v === 7 && hand.length > 1 ? 'other' : null;
export const may = (s, who, id) => !s.over && s.players[who].hand.includes(id) && (who === s.turn && fits(table(s), s.players[who].hand, id) || jumps(table(s), id));
export const canPlay = s => s.players[s.turn].hand.some(id => may(s, s.turn, id));
export const mayAnswer = s => !!s.due && canPlay(s);

function pull(s, who, n, rnd) {
  const got = []; while (got.length < n) { if (!s.deck.length) { if (s.pile.length < 2) break; s.deck = shuffle(s.pile.splice(0, s.pile.length - 1), rnd); } got.push(s.deck.pop()); }
  s.players[who].hand.push(...got); sort(s.players[who].hand); if (got.length) s.still = 0; return got;
}
const pass = (s, steps = 1) => { s.turn = after(s, s.turn, steps); s.drawn = null; s.called = null; s.relay = null; };
// In teams: someone without a card gets half of their partner's, unless the partner has only one. Returns [{ from, to, ids }, …]
function share(s) {
  if (!s.rules.teams) return []; const list = [];
  s.players.forEach((p, to) => { const from = mate(s, to), rest = s.players[from].hand.filter(id => id !== s.drawn); if (p.hand.length || s.players[from].hand.length < 2) return; const k = Math.floor(s.players[from].hand.length / 2), ids = rest.filter((_, i) => Math.floor((i + 1) * k / rest.length) > Math.floor(i * k / rest.length)); s.players[from].hand = s.players[from].hand.filter(id => !ids.includes(id)); p.hand = ids; list.push({ from, to, ids }); });
  return list;
}
// Plays a card. extra: { colour, other }. Returns null when it may not be played, else
// { id, skipped: who loses their turn, turned: the direction has changed, swapped: [a, b], passed: every hand has moved, shared, won }
export function play(s, who, id, { colour, other } = {}, rnd = Math.random) {
  if (!may(s, who, id)) return null;
  const p = s.players[who], k = kind(id), { c, v, trade } = CARDS[id], ask = asks(table(s), p.hand, id), two = active(s).length === 2;
  if (ask === 'colour' && !(colour in COLOURS) || ask === 'other' && !(s.players[other] && other !== who)) return null;
  const r = { id, skipped: null, turned: false, swapped: null, passed: false, shared: [], won: false };
  p.hand.splice(p.hand.indexOf(id), 1); s.pile.push(id); s.colour = k.wild ? +colour : c; s.turn = who; s.drawn = null; s.open = true; s.still = 0; s.n++;
  s.last = p.hand.length === 1 ? { who, said: s.called === who } : null;
  if (k.turns) { s.dir = -s.dir; r.turned = !two; }
  const jump = k.skip || k.turns && two; if (jump) r.skipped = after(s);
  if (k.draw) s.due = { n: (s.due?.n ?? 0) + k.draw, v };
  if (!p.hand.length && !s.players[mate(s, who)]?.hand.length) { if (s.due) { const next = after(s); pull(s, next, s.due.n, rnd); if (k.both) pull(s, mate(s, next), k.draw, rnd); s.due = null; } r.won = true; end(s, who); return r; }
  if (ask === 'other') { const q = s.players[other]; [p.hand, q.hand] = [q.hand, p.hand]; r.swapped = [who, other]; s.last = null; }
  if (s.rules.swap && v === 0) { const hands = s.players.map(x => x.hand); s.players.forEach((_, i) => { s.players[after(s, i)].hand = hands[i]; }); r.passed = true; s.last = null; }
  const pair = trade && p.hand.length && s.players[mate(s, who)].hand.length ? [who, mate(s, who)] : null, done = !p.hand.length; r.shared = share(s);
  if (k.mate) { const m = mate(s, who), on = s.players[m].hand.length > 0 && !(done && r.shared.length === 0 && !s.players[m].hand.length); s.turn = m; if (!on) s.turn = after(s, m); s.drawn = s.called = null; s.relay = on ? who : null; } else pass(s, jump ? 2 : 1);
  if (pair) s.give = { need: pair, picks: {} };
  return r;
}
// A card for the partner. { who, moves }: moves, once everyone has chosen, [{ from, to, id }, …]
export function give(s, who, id) {
  if (s.over || !s.give?.need.includes(who) || who in s.give.picks || !s.players[who].hand.includes(id)) return null;
  s.give.picks[who] = id; if (s.give.need.some(i => !(i in s.give.picks))) return { who, moves: null };
  const moves = s.give.need.map(from => ({ from, to: mate(s, from), id: s.give.picks[from] })); for (const m of moves) { const h = s.players[m.from].hand; h.splice(h.indexOf(m.id), 1); } for (const m of moves) { s.players[m.to].hand.push(m.id); sort(s.players[m.to].hand); }
  s.give = null; s.n++; return { who, moves };
}
// Takes one card, when nothing is due. { got, may }: may, the card can be played at once, or kept with keep().
export function draw(s, rnd = Math.random) {
  if (s.over || s.due || s.give || s.relay !== null || s.rules.deadly || s.drawn !== null) return null;
  const who = s.turn, [id] = pull(s, who, 1, rnd); s.n++; s.open = false; s.last = null; s.called = null;
  if (id === undefined) { if (++s.still >= size(s)) { const left = s.players.map(p => p.out ? Infinity : points(p.hand)); end(s, left.indexOf(Math.min(...left))); } else pass(s); return { who, got: [], may: false, shared: [] }; }
  s.drawn = id; const shared = share(s); if (may(s, who, id)) return { who, got: [id], may: true, shared }; pass(s); return { who, got: [id], may: false, shared };
}
export function keep(s) { if (s.over || s.drawn === null) return false; s.n++; pass(s); return true; }
// Takes the cards that are due and loses the turn. also: the partner, who takes as many.
export function settle(s, rnd = Math.random) {
  if (s.over || !s.due || s.give) return null; const who = s.turn, { n, v } = s.due, got = pull(s, who, n, rnd), m = mate(s, who), also = KINDS[v].both ? { who: m, got: pull(s, m, n, rnd) } : null; s.due = null; s.n++; const shared = share(s); pass(s); return { who, got, also, shared };
}
// When nothing can be done. Deadly: the player is out. In teams, after a relay: whoever asked their partner to play takes two cards.
export const stuck = s => !s.over && !s.due && !s.give && (!!s.rules.deadly || s.relay !== null) && !canPlay(s);
export function giveUp(s, rnd = Math.random) {
  if (!stuck(s)) return null; const who = s.turn; s.n++; s.open = false; s.last = null;
  if (s.relay !== null) { const from = s.relay, got = pull(s, from, FORGOT, rnd), shared = share(s); pass(s); return { who, from, got, shared }; }
  s.players[who].out = true; const left = active(s); if (left.length === 1) end(s, left[0]); else pass(s); return { who, out: true };
}
// One card left: said in time, or ahead with two cards in hand.
export const maySay = (s, who) => !s.over && s.last && !s.last.said && (s.last.who === who || s.last.who === mate(s, who)) ? true : !s.over && who === s.turn && s.called !== who && !s.due && !s.give && s.players[who].hand.length === 2 && canPlay(s);
export function say(s, who) { if (!maySay(s, who)) return false; if (s.last && !s.last.said && (s.last.who === who || s.last.who === mate(s, who))) s.last.said = true; else s.called = who; return true; }
export const mayCatch = (s, by) => !s.over && !!s.last && !s.last.said && s.last.who !== by && s.last.who !== mate(s, by);
export function notice(s, by, rnd = Math.random) { if (!mayCatch(s, by)) return null; const { who } = s.last; s.last = null; s.n++; const got = pull(s, who, FORGOT, rnd); return { who, got, shared: share(s) }; }

export const points = hand => hand.reduce((t, id) => t + kind(id).points, 0);
function end(s, who) {
  s.over = true; s.winner = who; s.last = s.due = s.drawn = s.give = s.relay = null; s.gain = foes(s, who).reduce((t, i) => t + points(s.players[i].hand), 0);
  for (const i of [who, mate(s, who)]) if (i !== null) s.players[i].score += s.gain; if (!s.target || s.players[who].score >= s.target) s.match = who;
}
export const ranking = s => s.players.map((p, who) => ({ who, out: p.out, left: p.hand.length, points: points(p.hand), score: p.score })).sort((a, b) => s.target && b.score - a.score || won(s, b.who) - won(s, a.who) || a.points - b.points);
export const won = (s, who) => who === s.winner || who === mate(s, s.winner);
