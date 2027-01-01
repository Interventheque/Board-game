import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../quatre/js/rules.js';
import { botMove, botJump, botGive } from '../quatre/js/bot.js';
const seeded = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const size = s => R.DECKS[R.VERSIONS[s.version].deck].length, all = s => [...s.deck, ...s.pile, ...s.players.flatMap(p => p.hand)];
const id = (c, v, nth = 0) => R.CARDS.map((x, i) => [x, i]).filter(([x]) => x.c === c && x.v === v)[nth][1];
// A game whose hands and top card are chosen.
function game(hands, top, o = {}) { const s = R.newGame(hands.map(() => ({})), { version: o.rules ? 'maison' : 'classique', ...o }, seeded(1)); hands.forEach((h, i) => { s.players[i].hand = [...h]; }); s.pile = [top]; s.colour = R.CARDS[top].c; s.turn = 0; const used = new Set([top, ...hands.flat()]); s.deck = R.DECKS.classique.filter(x => !used.has(x)); return s; }
const [ROUGE, JAUNE, VERT, BLEU] = [0, 1, 2, 3], J = (n = 0) => id(null, 'joker', n), F = (n = 0) => id(null, 'plus4', n);

test('the deck: 108 cards, as in the classic game', () => {
  const d = R.DECKS.classique.map(i => R.CARDS[i]); assert.equal(d.length, 108);
  for (let c = 0; c < 4; c++) { assert.equal(d.filter(x => x.c === c).length, 25); assert.equal(d.filter(x => x.c === c && x.v === 0).length, 1); for (const v of [1, 9, 'passe', 'tour', 'plus2']) assert.equal(d.filter(x => x.c === c && x.v === v).length, 2); }
  assert.equal(d.filter(x => x.v === 'joker').length, 4); assert.equal(d.filter(x => x.v === 'plus4').length, 4);
});
test('seven cards each, and the round begins on a number', () => { for (let i = 0; i < 60; i++) { const s = R.newGame([{}, {}, {}], {}, seeded(i)); assert.deepEqual(s.players.map(p => p.hand.length), [7, 7, 7]); assert.equal(typeof R.CARDS[s.pile[0]].v, 'number'); assert.equal(new Set(all(s)).size, 108); } });
test('colour, number or symbol; the joker on anything; the +4 only without the current colour', () => {
  const s = game([[id(ROUGE, 3), id(BLEU, 5), id(VERT, 8), J(), F()], [1], [2]], id(ROUGE, 5)), h = s.players[0].hand;
  assert.deepEqual(h.map(x => R.may(s, 0, x)), [true, true, false, true, false]); s.players[0].hand = h.slice(1); assert.ok(R.may(s, 0, F())); assert.ok(!R.may(s, 1, 1));
  assert.equal(R.play(s, 0, J()), null, 'a joker needs a colour'); assert.ok(R.play(s, 0, J(), { colour: VERT })); assert.equal(s.colour, VERT); assert.equal(s.turn, 1);
});
test('a card drawn may be played at once, or kept; another may not', () => {
  const s = game([[id(ROUGE, 3), id(BLEU, 1)], [id(VERT, 1), id(VERT, 2)]], id(ROUGE, 5)); s.deck.push(id(ROUGE, 9)); const r = R.draw(s); assert.ok(r.may); assert.equal(s.turn, 0); assert.ok(!R.may(s, 0, id(ROUGE, 3))); assert.ok(R.may(s, 0, id(ROUGE, 9))); assert.ok(R.keep(s)); assert.equal(s.turn, 1);
  s.deck.push(id(BLEU, 8)); assert.equal(R.draw(s).may, false); assert.equal(s.turn, 0);
});
test('skip, turn around and draw two, with three players and with two', () => {
  let s = game([[id(ROUGE, 'passe'), 1, 2], [id(ROUGE, 1), id(ROUGE, 2)], [id(ROUGE, 'tour'), id(BLEU, 1), id(BLEU, 2)]], id(ROUGE, 5)); assert.equal(R.play(s, 0, id(ROUGE, 'passe')).skipped, 1); assert.equal(s.turn, 2);
  assert.ok(R.play(s, 2, id(ROUGE, 'tour')).turned); assert.equal(s.turn, 1); R.play(s, 1, id(ROUGE, 1)); assert.equal(s.turn, 0);
  s = game([[id(ROUGE, 'tour'), id(ROUGE, 'plus2'), id(ROUGE, 1), id(ROUGE, 2)], [id(BLEU, 1), id(BLEU, 2)]], id(ROUGE, 5)); assert.equal(R.play(s, 0, id(ROUGE, 'tour')).skipped, 1); assert.equal(s.turn, 0);
  R.play(s, 0, id(ROUGE, 'plus2')); assert.ok(!R.mayAnswer(s)); assert.deepEqual([s.turn, s.due.n], [1, 2]); assert.equal(R.settle(s).got.length, 2); assert.equal(s.turn, 0); assert.equal(s.players[1].hand.length, 4);
});
test('the classic game refuses a +2 in answer to a +2; the house rule adds them up', () => {
  const hands = [[id(ROUGE, 'plus2'), 1, 2], [id(BLEU, 'plus2'), id(BLEU, 1), id(BLEU, 2), F()], [id(VERT, 1), id(VERT, 2)]]; let s = game(hands, id(ROUGE, 5)); R.play(s, 0, id(ROUGE, 'plus2')); assert.ok(!R.may(s, 1, id(BLEU, 'plus2')));
  s = game(hands, id(ROUGE, 5), { rules: { stack: true } }); R.play(s, 0, id(ROUGE, 'plus2')); assert.ok(R.mayAnswer(s)); assert.ok(!R.may(s, 1, F()), 'a +4 does not answer a +2'); R.play(s, 1, id(BLEU, 'plus2')); assert.equal(s.due.n, 4); assert.equal(R.settle(s).who, 2); assert.equal(s.players[2].hand.length, 6); assert.equal(s.turn, 0);
});
test('house rule: 7 swaps two hands, 0 passes them all along', () => {
  let s = game([[id(ROUGE, 7), id(BLEU, 1), id(BLEU, 2)], [id(VERT, 1), id(VERT, 2), id(VERT, 3)], [id(JAUNE, 1)]], id(ROUGE, 5), { rules: { swap: true } });
  assert.equal(R.play(s, 0, id(ROUGE, 7)), null); R.play(s, 0, id(ROUGE, 7), { other: 2 }); assert.deepEqual(s.players.map(p => p.hand.length), [1, 3, 2]); assert.equal(s.last, null);
  s = game([[id(ROUGE, 0), id(BLEU, 1), id(BLEU, 2)], [id(VERT, 1)], [id(JAUNE, 1), id(JAUNE, 2), id(JAUNE, 3)]], id(ROUGE, 5), { rules: { swap: true } }); assert.ok(R.play(s, 0, id(ROUGE, 0)).passed); assert.deepEqual(s.players.map(p => p.hand.length), [3, 2, 1]);
  s = game([[id(ROUGE, 7)], [1]], id(ROUGE, 5), { rules: { swap: true } }); assert.ok(R.play(s, 0, id(ROUGE, 7)).won, 'the last card wins, without a swap');
});
test('house rule: the same card out of turn, until somebody moves', () => {
  const hands = [[id(ROUGE, 3), id(BLEU, 1), id(BLEU, 2)], [id(ROUGE, 8), id(VERT, 2), id(VERT, 3)], [id(ROUGE, 3, 1), id(JAUNE, 2), id(JAUNE, 3)]]; let s = game(hands, id(ROUGE, 5)); R.play(s, 0, id(ROUGE, 3)); assert.ok(!R.may(s, 2, id(ROUGE, 3, 1)));
  s = game(hands, id(ROUGE, 5), { rules: { jump: true } }); R.play(s, 0, id(ROUGE, 3)); assert.ok(R.play(s, 2, id(ROUGE, 3, 1))); assert.equal(s.turn, 0);
  s = game(hands, id(ROUGE, 5), { rules: { jump: true } }); R.play(s, 0, id(ROUGE, 3)); s.deck.push(id(ROUGE, 9)); R.draw(s); assert.ok(!R.may(s, 2, id(ROUGE, 3, 1)));
});
test('one card left: said in time, said ahead, or forgotten', () => {
  const hands = [[id(ROUGE, 3), id(BLEU, 1)], [id(ROUGE, 8), id(VERT, 2)]]; let s = game(hands, id(ROUGE, 5)); R.play(s, 0, id(ROUGE, 3)); assert.ok(R.mayCatch(s, 1)); assert.ok(R.say(s, 0)); assert.ok(!R.mayCatch(s, 1));
  s = game(hands, id(ROUGE, 5)); assert.ok(R.say(s, 0)); R.play(s, 0, id(ROUGE, 3)); assert.ok(s.last.said);
  s = game(hands, id(ROUGE, 5)); R.play(s, 0, id(ROUGE, 3)); assert.equal(R.notice(s, 0), null); assert.equal(R.notice(s, 1).who, 0); assert.equal(s.players[0].hand.length, 3);
  s = game(hands, id(ROUGE, 5)); R.play(s, 0, id(ROUGE, 3)); R.play(s, 1, id(ROUGE, 8)); assert.ok(!R.mayCatch(s, 1) && s.last.who === 1, 'too late once the next player has moved');
});
test('points: the round winner takes what the others hold, and a last +2 still counts', () => {
  const s = game([[id(ROUGE, 'plus2')], [id(VERT, 9), J()]], id(ROUGE, 5), { target: 500 }); s.deck = [id(VERT, 1), id(VERT, 2)]; R.play(s, 0, id(ROUGE, 'plus2')); assert.ok(s.over); assert.equal(s.gain, 62); assert.equal(s.match, null); R.deal(s, seeded(4)); assert.equal(s.players[0].score, 62); assert.equal(s.players[1].hand.length, 7); assert.ok(!s.over);
});
function whole(seed, players, o) {
  const rnd = seeded(seed), s = R.newGame(players.map(l => ({ l })), { ...o, first: seed % players.length }, rnd); let moves = 0, rounds = 1; s.stats = { jumps: 0, stacks: 0, most: 0 };
  while (s.match === null) {
    assert.ok(moves++ < 20000); if (s.over) { R.deal(s, rnd); rounds++; continue; }
    const j = s.players.map((p, i) => botJump(s, i, p.l, rnd)).findIndex(Boolean); if (j >= 0) { const m = botJump(s, j, 'normal', rnd); assert.ok(R.play(s, j, m.play, m, rnd)); s.stats.jumps++; continue; }
    if (s.give) { const who = s.give.need.find(i => !(i in s.give.picks)); assert.ok(R.give(s, who, botGive(s, who, rnd))); continue; }
    const m = botMove(s, s.players[s.turn].l, rnd); if (m.play !== undefined) { if (s.due) s.stats.stacks++; assert.ok(R.play(s, s.turn, m.play, m, rnd), JSON.stringify(m)); } else if (m.draw) assert.ok(R.draw(s, rnd)); else if (m.keep) assert.ok(R.keep(s)); else if (m.giveUp) { const r = R.giveUp(s, rnd); assert.ok(r); s.stats.gaveUp = (s.stats.gaveUp ?? 0) + 1; } else assert.ok(R.settle(s, rnd));
    s.stats.most = Math.max(s.stats.most, ...s.players.map(p => p.hand.length)); assert.equal(new Set(all(s)).size, size(s)); if (!s.over) assert.ok(R.active(s).includes(s.turn), `${s.version}: the player to move plays`);
  }
  return Object.assign(s, { moves, rounds });
}
test('robots finish whole games in both versions, no card is lost, and the normal one is the better', () => {
  for (const [version, rules] of [['classique', {}], ['maison', { stack: true, swap: true, jump: true }]]) {
    let won = 0, moves = 0, most = 0, jumps = 0, stacks = 0; const games = 300;
    for (let g = 0; g < games; g++) { const s = whole(g, ['normal', 'easy', 'easy'], { version, rules }); won += s.winner === 0; moves += s.moves; most = Math.max(most, s.stats.most); jumps += s.stats.jumps; stacks += s.stats.stacks; }
    assert.ok(won > games * .38, `${version} ${won}`); console.log(version, 'normal wins', won, 'of', games, 'against two easy · moves', Math.round(moves / games), '· largest hand', most, '· out of turn', jumps, '· stacked', stacks);
  }
  const s = whole(5, ['normal', 'normal', 'normal', 'normal'], { version: 'classique', target: 500 }); assert.ok(s.players[s.match].score >= 500 && s.rounds > 1);
});

const M = v => id(null, v), T = (c, v) => R.CARDS.findIndex(x => x.c === c && x.v === v && x.trade);
test('deadly: no card to play and you are out; the last one left wins; a +2 still gives cards', () => {
  const s = game([[id(ROUGE, 3), id(ROUGE, 4)], [id(BLEU, 1), id(BLEU, 2)], [id(VERT, 9), id(ROUGE, 9)]], id(ROUGE, 5), { version: 'mortelle', rules: undefined }); s.version = 'mortelle'; s.rules = { deadly: true };
  assert.equal(R.draw(s), null); assert.ok(!R.stuck(s)); R.play(s, 0, id(ROUGE, 3)); assert.ok(R.stuck(s)); assert.ok(R.giveUp(s).out); assert.ok(s.players[1].out); assert.equal(s.turn, 2); R.play(s, 2, id(ROUGE, 9)); assert.equal(s.turn, 0, 'who is out is passed over'); R.play(s, 0, id(ROUGE, 4)); assert.ok(s.over); assert.equal(s.winner, 0);
  const u = game([[id(ROUGE, 'plus2'), id(ROUGE, 4)], [id(BLEU, 1)], [id(VERT, 9)]], id(ROUGE, 5)); u.rules = { deadly: true }; R.play(u, 0, id(ROUGE, 'plus2')); assert.equal(R.settle(u).got.length, 2); assert.equal(u.turn, 2); R.giveUp(u); assert.equal(u.turn, 0); R.play(u, 0, id(ROUGE, 4)); assert.ok(u.over);
  const w = game([[id(BLEU, 2), id(BLEU, 4)], [id(ROUGE, 1)]], id(ROUGE, 5)); w.rules = { deadly: true }; R.giveUp(w); assert.ok(w.over); assert.equal(w.winner, 1);
});
// Four players, 0 and 2 against 1 and 3.
const teams = (hands, top) => { const s = game(hands, top); s.version = 'equipes'; s.rules = { teams: true }; const used = new Set([top, ...hands.flat()]); s.deck = R.DECKS.equipes.filter(x => !used.has(x)); return s; };
test('teams: a deck of 112, and everyone first gives a card to their partner', () => {
  const d = R.DECKS.equipes.map(i => R.CARDS[i]); assert.equal(d.length, 112); assert.equal(d.filter(x => x.trade).length, 16);
  const s = R.newGame([{}, {}, {}, {}], { version: 'equipes' }, seeded(3)), first = s.players.map(p => p.hand[0]); assert.ok(!s.players[s.turn].hand.some(x => R.may(s, s.turn, x))); first.forEach((x, i) => { const r = R.give(s, i, x); assert.equal(!!r.moves, i === 3); }); assert.ok(s.players[2].hand.includes(first[0]) && s.players[1].hand.includes(first[3])); assert.equal(s.give, null);
});
test('teams: an empty hand gets half of the partner’s cards, and the team wins when both are empty', () => {
  const R5 = id(ROUGE, 5), a = [id(BLEU, 1), id(BLEU, 2), id(BLEU, 3), id(BLEU, 7), id(BLEU, 9)]; let s = teams([[id(ROUGE, 1)], [1, 2], a, [3, 4]].map((h, i) => i % 2 ? [id(VERT, i), id(VERT, i + 4)] : h), R5), r = R.play(s, 0, id(ROUGE, 1)); assert.ok(!s.over); assert.deepEqual([s.players[0].hand.length, s.players[2].hand.length, r.shared[0].to], [2, 3, 0]);
  s = teams([[id(ROUGE, 1)], [id(ROUGE, 2), id(VERT, 5)], [id(ROUGE, 3)], [id(VERT, 3), id(VERT, 4)]], R5); R.play(s, 0, id(ROUGE, 1)); assert.ok(!s.over); R.play(s, 1, id(ROUGE, 2)); assert.equal(s.turn, 2); s.deck.push(id(JAUNE, 8)); assert.equal(R.draw(s).shared.length, 1); assert.ok(R.active(s).includes(0), 'back in the game'); 
  s = teams([[id(ROUGE, 1)], [id(ROUGE, 2), id(VERT, 5)], [id(ROUGE, 3)], [id(VERT, 3), id(VERT, 4)]], R5); R.play(s, 0, id(ROUGE, 1)); R.play(s, 1, id(ROUGE, 2)); R.play(s, 2, id(ROUGE, 3)); assert.ok(s.over && R.won(s, 0) && R.won(s, 2) && !R.won(s, 1)); assert.equal(s.gain, 12);
});
test('teams: the sign to trade a card, the relay to the partner, and two cards for the whole other team', () => {
  const R5 = id(ROUGE, 5), fill = [id(VERT, 1), id(VERT, 3)]; let s = teams([[T(ROUGE, 4), id(BLEU, 1), id(BLEU, 2)], fill, [id(JAUNE, 1), id(JAUNE, 3)], [id(VERT, 5), id(VERT, 7)]], R5); R.play(s, 0, T(ROUGE, 4)); assert.deepEqual(s.give.need, [0, 2]); assert.equal(R.draw(s), null); R.give(s, 2, id(JAUNE, 1)); assert.ok(R.give(s, 0, id(BLEU, 2)).moves); assert.ok(s.players[2].hand.includes(id(BLEU, 2))); assert.equal(s.turn, 1);
  s = teams([[M('relais'), id(BLEU, 1), id(BLEU, 2)], fill, [id(JAUNE, 1), id(JAUNE, 3)], [id(VERT, 5), id(VERT, 7)]], R5); R.play(s, 0, M('relais'), { colour: JAUNE }); assert.equal(s.turn, 2); assert.ok(!R.stuck(s)); assert.equal(R.draw(s), null); R.play(s, 2, id(JAUNE, 1)); assert.equal(s.turn, 3);
  s = teams([[M('relais'), id(BLEU, 1), id(BLEU, 2)], fill, [id(JAUNE, 1), id(JAUNE, 3)], [id(VERT, 5), id(VERT, 7)]], R5); R.play(s, 0, M('relais'), { colour: BLEU }); assert.ok(R.stuck(s)); const g = R.giveUp(s); assert.equal(g.from, 0); assert.equal(s.players[0].hand.length, 4); assert.equal(s.turn, 3);
  s = teams([[M('equipe2'), id(BLEU, 1), id(BLEU, 2)], fill, [id(JAUNE, 1), id(JAUNE, 3)], [id(VERT, 5), id(VERT, 7)]], R5); R.play(s, 0, M('equipe2'), { colour: BLEU }); const r = R.settle(s); assert.equal(r.also.who, 3); assert.deepEqual(s.players.map(p => p.hand.length), [2, 4, 2, 4]); assert.equal(s.turn, 2);
  s = teams([[id(ROUGE, 1), id(ROUGE, 2)], fill, [id(JAUNE, 1)], [id(VERT, 5)]], R5); R.play(s, 0, id(ROUGE, 1)); assert.ok(R.maySay(s, 2), 'the partner may say it too'); assert.ok(!R.mayCatch(s, 2) && R.mayCatch(s, 1));
});
test('robots finish whole deadly and team games', () => {
  for (const [version, n] of [['mortelle', 3], ['mortelle', 4], ['mortelle', 2], ['equipes', 4]]) {
    let moves = 0, out = 0, empty = 0, won = 0; const games = 300; for (let g = 0; g < games; g++) { const s = whole(g, Array.from({ length: n }, (_, i) => version === 'equipes' ? i % 2 ? 'easy' : 'normal' : i ? 'easy' : 'normal'), { version }); moves += s.moves; out += s.stats.gaveUp ?? 0; empty += !s.players[s.winner].hand.length; won += R.won(s, 0); }
    console.log(version, n, '· moves', Math.round(moves / games), '· given up', (out / games).toFixed(1), '· won with an empty hand', empty, '· normal wins', won, 'of', games);
  }
  const s = whole(5, ['normal', 'normal', 'normal', 'normal'], { version: 'equipes', target: 500 }); assert.equal(s.players[0].score, s.players[2].score); assert.ok(s.players[s.match].score >= 500);
});

// The screen of the iPad and of the phones: nothing covers anything else.
import { stage, places, middle, passing, fan, LONG, DEEP, MINI, SHOWN, ROW } from '../quatre/js/layout.js';
const SCREENS = [[1194, 834], [834, 1194], [1024, 768], [768, 1024], [1366, 1024], [1024, 1366], [1180, 820], [1133, 744], [744, 1133]], PHONES = [[390, 844], [430, 932], [844, 390]];
const box = ({ x, y }, w, h, name) => ({ name, l: x - w / 2, r: x + w / 2, t: y - h / 2, b: y + h / 2 });
function clear(list, W, H, note) { list.forEach((a, i) => { assert.ok(a.l >= 0 && a.t >= 0 && a.r <= W && a.b <= H, `${note}: ${a.name} leaves the screen ${JSON.stringify([a, W, H])}`); for (const b of list.slice(i + 1)) assert.ok(a.r <= b.l + .01 || b.r <= a.l + .01 || a.b <= b.t + .01 || b.b <= a.t + .01, `${note}: ${a.name} on ${b.name}`); }); }
test('with phones, the places, the two piles and the menu never overlap', () => {
  for (const [w, h] of SCREENS) for (const sides of [['bas', 'haut'], ['gauche', 'droite'], ['bas', 'gauche'], ['bas', 'gauche', 'droite'], ['bas', 'gauche', 'haut'], ['bas', 'gauche', 'haut', 'droite']]) for (let turn = -1; turn < sides.length; turn++) {
    const { W, H } = stage(w, h), m = middle(W, H, sides); assert.ok(m.w >= 145, `${w}x${h} ${sides}: ${m.w}`);
    clear([...places(W, H, sides, turn).map((p, i) => Math.abs(p.angle) === 90 ? box(p, DEEP * p.scale, LONG * p.scale, sides[i]) : box(p, LONG * p.scale, DEEP * p.scale, sides[i])), box(m.ring, m.ring.w, m.ring.h, 'middle'), box({ x: 36, y: H - 36 }, 52, 52, 'menu'), box({ x: W - 36, y: H - 36 }, 52, 52, 'full')], W, H, `${w}x${h} ${sides} ${turn}`);
  }
});
test('without phones, neither', () => {
  for (const [w, h] of [...SCREENS, ...PHONES]) for (const others of [1, 2, 3]) { const { W, H } = stage(w, h), l = passing(W, H, others); assert.ok(l.mid.w > 110, `${w}x${h} ${l.mid.w}`); clear([...l.minis.map((m, i) => box(m, ...MINI, `mini ${i}`)), box(l.mid.ring, l.mid.ring.w, l.mid.ring.h + 30, 'middle'), box(l.who, l.who.w, l.who.h, 'who'), box(l.hand, l.hand.w, l.hand.h, 'hand')], W, H, `${w}x${h} ${others}`); }
});
test('a hand of any size fits, and every card keeps a side to touch', () => {
  for (const [name, W, H, least] of [['iPad sideways', 1130, 314, 40], ['iPad upright', 780, 540, 40], ['phone sideways', 816, 290, 36], ['phone upright', 362, 560, 36]]) for (let n = 1; n <= 30; n++) {
    const f = fan(n, W, H); for (const p of f.at) assert.ok(Math.abs(p.x) + f.w / 2 <= W / 2 + .01 && Math.abs(p.y) + f.w * .7 <= H / 2 + .01, `${name} ${n}`);
    f.at.forEach((p, i) => f.at.slice(i + 1).forEach(q => assert.ok(q.x - p.x >= f.w * SHOWN - .01 || Math.abs(q.y - p.y) >= 1.4 * f.w * ROW - .01, `${name} ${n}`))); if (n <= 20) assert.ok(f.w * SHOWN >= least, `${name} ${n}: ${f.w}`); if (n === 7) assert.ok(f.w > 120, `${name}: ${f.w}`);
  }
});
