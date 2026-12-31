import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../js/rules.js';
import { botMove, odds } from '../js/bot.js';

const seeded = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// A plain opponent: piles armies on a border and attacks whenever it has more.
function simple(s, rng) {
  const me = s.turn, mine = G.owned(s, me), front = mine.filter(p => G.targets(s, p).length), any = l => l[Math.floor(rng() * l.length)];
  if (s.phase === 'setup') return { type: 'place', p: s.step.own ? any(front) : any(G.owned(s, 2)) };
  if (s.phase === 'reinforce') {
    const hand = s.hands[me], cards = G.cardGame(s) === 'sets' ? G.findSet(hand) : G.soldiers(hand) >= 5 ? hand : null;
    return cards ? { type: 'trade', cards } : s.reinforcements ? { type: 'place', p: any(front), n: s.reinforcements } : { type: 'endReinforce' };
  }
  if (s.phase === 'occupy') return { type: 'occupy', n: s.occupy.max };
  if (s.phase === 'attack') {
    const o = front.flatMap(from => G.targets(s, from).map(to => ({ from, to }))).filter(m => s.armies[m.from] > s.armies[m.to] + 1 && s.armies[m.from] > 3);
    return o.length ? { type: 'attack', ...any(o), all: true } : { type: 'endAttack' };
  }
  const from = mine.find(p => s.armies[p] > 1 && !G.targets(s, p).length), to = from === undefined ? undefined : G.reachable(s, from).find(p => G.targets(s, p).length);
  return to === undefined ? { type: 'endTurn' } : { type: 'fortify', from, to, n: s.armies[from] - 1 };
}
function game(seed, options, brains) {
  const rng = seeded(seed); let s = G.play(G.newGame(rng, options), { type: 'deal' }, rng).state, steps = 0;
  while (s.phase !== 'over') { assert.ok(++steps < 15000, `game ${seed} does not finish`); s = G.play(s, brains[s.turn](s, rng), rng).state; }
  return s;
}
const N = +process.env.GAMES || 60, bot = s => botMove(s);

test('odds match known values', () => {
  assert.ok(Math.abs(odds(2, 1).win - 15 / 36) < 1e-9); assert.ok(Math.abs(odds(4, 1).win - .9163) < .001); assert.equal(odds(1, 3).win, 0);
});
for (const cards of ['soldiers', 'sets']) {
  test(`one bot against a simple player, ${cards}`, () => {
    let won = 0, rounds = 0;
    for (let i = 0; i < N; i++) { const me = i % 2, s = game(i, { cards, sides: ['bot', 'bot', 'neutral'] }, me ? [simple, bot] : [bot, simple]); won += s.winner === me; rounds += s.round; }
    console.log(cards, 'duel: bot wins', won, 'of', N, 'turns', rounds / N); assert.ok(won > N * .6);
  });
  test(`one bot against two simple players, ${cards}`, () => {
    let won = 0, rounds = 0;
    for (let i = 0; i < N; i++) { const b = [simple, simple, simple], me = i % 3; b[me] = bot; const s = game(i, { cards, sides: ['bot', 'bot', 'bot'] }, b); won += s.winner === me; rounds += s.round; }
    console.log(cards, 'three: bot wins', won, 'of', N, 'turns', rounds / N); assert.ok(won > N * .4);
  });
  test(`only bots always finish, ${cards}`, () => {
    const wins = [0, 0, 0]; let rounds = 0, longest = 0;
    for (let i = 0; i < N; i++) for (const third of ['neutral', 'bot']) { const s = game(i, { cards, sides: ['bot', 'bot', third] }, [bot, bot, bot]); if (third === 'bot') wins[s.winner]++; rounds += s.round; longest = Math.max(longest, s.round); }
    console.log(cards, 'bots only: wins', wins.join('/'), 'turns', rounds / N / 2, 'longest', longest);
  });
}
