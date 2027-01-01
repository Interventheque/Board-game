// The rules of Quatre, without any display. A card is a number, its place in CARDS: { c: its colour 0 to 3, or null for a joker, v: what it is }.
// s: { players, version, rules, target, deck, pile, colour, turn, dir, due, drawn, open, last, called, n, over, winner, match }. A player: { …, hand, score }.
//   due: { n, v }     cards the player to move has to take, because of a v    drawn: the card just taken, the only one that may still be played
//   last: { who, said } somebody has just come down to one card; forgotten until they say it or someone else notices
//   open: nobody has moved since the last card was played    called: who said it ahead, with two cards left
export const COLOURS = ['rouge', 'jaune', 'vert', 'bleu'], HAND = 7, FORGOT = 2, TARGETS = [0, 200, 500];
// What each kind of card does. A new version can add kinds here and a deck of its own.
export const KINDS = {
  ...Object.fromEntries(Array.from({ length: 10 }, (_, n) => [n, { points: n }])),
  passe: { points: 20, skip: true }, tour: { points: 20, turns: true }, plus2: { points: 20, draw: 2 }, joker: { points: 50, wild: true }, plus4: { points: 50, wild: true, draw: 4, last: true },
};
export const CARDS = [], DECKS = {};
// each: the kinds of every colour and how many of them    wild: the same for the cards without a colour
function deck(name, each, wild) { const from = CARDS.length; for (let c = 0; c < 4; c++) for (const [v, n] of each) for (let i = 0; i < n; i++) CARDS.push({ c, v }); for (const [v, n] of wild) for (let i = 0; i < n; i++) CARDS.push({ c: null, v }); DECKS[name] = Array.from({ length: CARDS.length - from }, (_, i) => from + i); }
deck('classique', [[0, 1], ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 'passe', 'tour', 'plus2'].map(v => [v, 2])], [['joker', 4], ['plus4', 4]]);
// The versions. options: the switches of the version, all on the first time.
export const VERSIONS = {
  classique: { name: 'Classique', deck: 'classique', options: [] },
  maison: { name: 'Règles maison', deck: 'classique', options: ['stack', 'swap', 'jump'] },
};
const shuffle = (list, rnd) => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };
const kind = id => KINDS[CARDS[id].v], order = id => (CARDS[id].c ?? 9) * 200 + id, sort = hand => hand.sort((a, b) => order(a) - order(b));

// rules: { stack, swap, jump }, each true or false.  target: 0 for a single round, else the points that win.
export function newGame(players, { version = 'classique', rules = {}, target = 0, first = 0 } = {}, rnd = Math.random) {
  const s = { players: players.map(p => ({ ...p, hand: [], score: 0 })), version, rules: Object.fromEntries(VERSIONS[version].options.map(o => [o, !!rules[o]])), target, first, n: 0, round: 0, match: null };
  return deal(s, rnd);
}
// A new round. It begins on a number, so that everyone can play.
export function deal(s, rnd = Math.random) {
  const d = shuffle([...DECKS[VERSIONS[s.version].deck]], rnd), size = s.players.length; for (const p of s.players) p.hand = sort(d.splice(-HAND));
  const at = d.findLastIndex(id => typeof CARDS[id].v === 'number'), top = d.splice(at, 1)[0];
  return Object.assign(s, { deck: d, pile: [top], colour: CARDS[top].c, turn: (s.first + s.round) % size, dir: 1, due: null, drawn: null, open: false, last: null, called: null, still: 0, over: false, winner: null, round: s.round + 1, n: s.n + 1 });
}
const size = s => s.players.length;
export const after = (s, who = s.turn, steps = 1) => ((who + s.dir * steps) % size(s) + size(s)) % size(s);

// What a phone needs to know to answer a touch by itself. The same questions are asked again on the iPad.
export const table = s => ({ top: s.pile.at(-1), colour: s.colour, due: s.due, drawn: s.drawn, open: s.open, rules: s.rules });
export function fits(t, hand, id) {
  const { c, v } = CARDS[id], k = KINDS[v];
  if (t.due) return !!t.rules.stack && v === t.due.v;
  if (t.drawn !== null && t.drawn !== id) return false;
  if (k.last) return !hand.some(x => CARDS[x].c === t.colour);   // only without the current colour
  return !!k.wild || c === t.colour || v === CARDS[t.top].v;
}
export const jumps = (t, id) => { const a = CARDS[id], b = CARDS[t.top]; return !!t.rules.jump && t.open && !t.due && a.c !== null && a.c === b.c && a.v === b.v; };
// What the player must add before the card can leave: a colour, or the person to swap hands with.
export const asks = (t, hand, id) => KINDS[CARDS[id].v].wild ? 'colour' : t.rules.swap && CARDS[id].v === 7 && hand.length > 1 ? 'other' : null;
export const may = (s, who, id) => !s.over && s.players[who].hand.includes(id) && (who === s.turn ? fits(table(s), s.players[who].hand, id) : false) || !s.over && s.players[who].hand.includes(id) && jumps(table(s), id);
export const canPlay = s => s.players[s.turn].hand.some(id => may(s, s.turn, id));
export const mayAnswer = s => !!s.due && canPlay(s);

function pull(s, who, n, rnd) {
  const got = []; while (got.length < n) { if (!s.deck.length) { if (s.pile.length < 2) break; s.deck = shuffle(s.pile.splice(0, s.pile.length - 1), rnd); } got.push(s.deck.pop()); }
  s.players[who].hand.push(...got); sort(s.players[who].hand); if (got.length) s.still = 0; return got;
}
const pass = (s, steps = 1) => { s.turn = after(s, s.turn, steps); s.drawn = null; s.called = null; };
// Plays a card. extra: { colour, other }. Returns null when it may not be played, else
// { id, skipped: who loses their turn, turned: the direction has changed, swapped: [a, b], passed: every hand has moved, won }
export function play(s, who, id, { colour, other } = {}, rnd = Math.random) {
  if (!may(s, who, id)) return null;
  const p = s.players[who], k = kind(id), { c, v } = CARDS[id], ask = asks(table(s), p.hand, id), two = size(s) === 2;
  if (ask === 'colour' && !(colour in COLOURS) || ask === 'other' && !(s.players[other] && other !== who)) return null;
  const r = { id, skipped: null, turned: false, swapped: null, passed: false, won: false };
  p.hand.splice(p.hand.indexOf(id), 1); s.pile.push(id); s.colour = k.wild ? +colour : c; s.turn = who; s.open = true; s.still = 0; s.n++;
  s.last = p.hand.length === 1 ? { who, said: s.called === who } : null;
  if (k.turns) { s.dir = -s.dir; r.turned = !two; }
  const jump = k.skip || k.turns && two; if (jump) r.skipped = after(s);
  if (k.draw) s.due = { n: (s.due?.n ?? 0) + k.draw, v };
  if (!p.hand.length) { if (s.due) { pull(s, after(s), s.due.n, rnd); s.due = null; } r.won = true; end(s, who); return r; }
  if (ask === 'other') { const q = s.players[other]; [p.hand, q.hand] = [q.hand, p.hand]; r.swapped = [who, other]; s.last = null; }
  if (s.rules.swap && v === 0) { const hands = s.players.map(x => x.hand); s.players.forEach((_, i) => { s.players[after(s, i)].hand = hands[i]; }); r.passed = true; s.last = null; }
  pass(s, jump ? 2 : 1); return r;
}
// Takes one card, when nothing is due. { got, may }: may, the card can be played at once, or kept with keep().
export function draw(s, rnd = Math.random) {
  if (s.over || s.due || s.drawn !== null) return null;
  const who = s.turn, [id] = pull(s, who, 1, rnd); s.n++; s.open = false; s.last = null; s.called = null;
  if (id === undefined) { if (++s.still >= size(s)) { const left = s.players.map(p => points(p.hand)); end(s, left.indexOf(Math.min(...left))); } else pass(s); return { who, got: [], may: false }; }
  s.drawn = id; if (may(s, who, id)) return { who, got: [id], may: true }; pass(s); return { who, got: [id], may: false };
}
export function keep(s) { if (s.over || s.drawn === null) return false; s.n++; pass(s); return true; }
// Takes the cards that are due and loses the turn.
export function settle(s, rnd = Math.random) { if (s.over || !s.due) return null; const who = s.turn, got = pull(s, who, s.due.n, rnd); s.due = null; s.n++; pass(s); return { who, got }; }
// One card left: said in time, or ahead with two cards in hand.
export const maySay = (s, who) => !s.over && (s.last ? s.last.who === who && !s.last.said : false) || !s.over && who === s.turn && s.called !== who && !s.due && s.players[who].hand.length === 2 && canPlay(s);
export function say(s, who) { if (!maySay(s, who)) return false; if (s.last?.who === who) s.last.said = true; else s.called = who; return true; }
export const mayCatch = (s, by) => !s.over && !!s.last && !s.last.said && s.last.who !== by;
export function notice(s, by, rnd = Math.random) { if (!mayCatch(s, by)) return null; const { who } = s.last; s.last = null; s.n++; return { who, got: pull(s, who, FORGOT, rnd) }; }

export const points = hand => hand.reduce((t, id) => t + kind(id).points, 0);
function end(s, who) {
  s.over = true; s.winner = who; s.last = s.due = s.drawn = null; s.gain = s.players.reduce((t, p, i) => t + (i === who ? 0 : points(p.hand)), 0);
  s.players[who].score += s.gain; if (!s.target || s.players[who].score >= s.target) s.match = who;
}
export const ranking = s => s.players.map((p, who) => ({ who, left: p.hand.length, points: points(p.hand), score: p.score })).sort((a, b) => s.target ? b.score - a.score || a.points - b.points : (b.who === s.winner) - (a.who === s.winner) || a.points - b.points);
