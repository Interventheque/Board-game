import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../js/rules.js';
import { PROVINCES } from '../js/map-data.js';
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
// Levels: each one clearly beats the one below, and leaves the state alone.
const at = level => s => { const before = JSON.stringify(s), a = botMove({ ...s, levels: [level, level, level] }); assert.equal(JSON.stringify(s), before); return a; };
for (const [strong, weak] of [['normal', 'easy'], ['hard', 'normal']]) test(`${strong} beats ${weak}`, () => {
  let won = 0; const n = 2 * N;
  for (let i = 0; i < n; i++) { const me = i % 2, b = [at(weak), at(weak), at(weak)]; b[me] = at(strong); won += game(500 + i, { sides: ['bot', 'bot', 'neutral'] }, b).winner === me; }
  console.log(strong, 'against', weak, 'wins', won, 'of', n); assert.ok(won > n * .55);
});
test('three robots of different levels finish, in both card games', () => {
  for (const cards of ['soldiers', 'sets']) for (let i = 0; i < 10; i++) game(i, { cards, sides: ['bot', 'bot', 'bot'], levels: ['easy', 'normal', 'hard'] }, [bot, bot, bot]);
});
test('on the Three Kingdoms map robots finish too, and each level beats the one below', () => {
  for (const cards of ['soldiers', 'sets']) for (let i = 0; i < 10; i++) assert.equal(game(i, { map: i % 2 ? 'china' : 'china-2', cards, sides: ['bot', 'bot', i % 4 > 1 ? 'neutral' : 'bot'], levels: ['easy', 'normal', 'hard'] }, [bot, bot, bot]).map, i % 2 ? 'china' : 'china-2');
  for (const [strong, weak] of [['normal', 'easy'], ['hard', 'normal']]) {
    let won = 0; const n = 2 * N;
    for (let i = 0; i < n; i++) { const me = i % 2, b = [at(weak), at(weak), at(weak)]; b[me] = at(strong); won += game(700 + i, { map: 'china', sides: ['bot', 'bot', 'neutral'] }, b).winner === me; }
    console.log('china', strong, 'against', weak, 'wins', won, 'of', n); assert.ok(won > n * .55);
  }
});
test('hard and easy do not look at hidden cards', () => {
  const rng = seeded(4); let s = G.play(G.newGame(rng, { sides: ['bot', 'bot', 'bot'], levels: ['hard', 'easy', 'hard'] }), { type: 'deal' }, rng).state;
  for (let i = 0; i < 600 && s.phase !== 'over'; i++) {
    const seen = { ...s, deck: s.deck.map(() => null), hands: s.hands.map((h, k) => k === s.turn ? h : h.map(() => null)) }, a = botMove(s);
    assert.deepEqual(botMove(seen), a); s = G.play(s, a, rng).state;
  }
});
// A region that was broken since the robot's last turn. guard: armies on each of the two provinces taken from it.
function broken(level, guard, seed) {
  const rng = seeded(seed), IN = r => PROVINCES.map((_, p) => p).filter(p => PROVINCES[p].region === r), r = seed % 7, theirs = (r + 3) % 7;
  let s = G.play(G.newGame(rng, { sides: ['bot', 'human', 'bot'], levels: [level] }), { type: 'deal' }, rng).state, tries = 0;
  Object.assign(s, { phase: 'reinforce', round: 6, turn: 0, pool: [0, 0, 0], armies: s.owner.map(() => 1 + Math.floor(rng() * 4)), held: [[r], [theirs], []] });
  for (const p of IN(r)) { s.owner[p] = 0; s.armies[p] = 3; } for (const p of IN(theirs)) { s.owner[p] = 1; s.armies[p] = 2; }
  const taken = IN(r).slice(0, 2); for (const p of taken) { s.owner[p] = 1; s.armies[p] = guard; }
  assert.deepEqual(G.broken(s, 0), [r]); s.reinforcements = Math.max(4, G.income(s, 0).total);
  while (s.turn === 0 && s.phase !== 'over') { const a = botMove(s); tries += taken.includes(a.to) && a.type === 'attack'; s = G.play(s, a, rng).state; }
  return { back: IN(r).every(p => s.owner[p] === 0), tries };
}
test('a robot takes back a region that was just broken, the better the more, but never at any price', () => {
  const back = Object.fromEntries(['easy', 'normal', 'hard'].map(level => [level, Array.from({ length: 70 }, (_, i) => broken(level, 2, i)).filter(x => x.back).length]));
  console.log('region taken back, of 70:', back); assert.ok(back.easy < back.normal && back.normal < back.hard);
  for (const level of ['normal', 'hard']) for (let i = 0; i < 35; i++) assert.equal(broken(level, 20, i).tries, 0);
});
test('the hard robot puts neutral armies in front of a stack that gathers', () => {
  let near = 0, all = 0;
  for (let i = 0; i < 60; i++) {
    const rng = seeded(900 + i); let s = G.play(G.newGame(rng, { sides: ['human', 'bot', 'neutral'], levels: [null, 'hard', null] }), { type: 'deal' }, rng).state;
    // The person piles everything up in one province with a neutral one beside it.
    const at = G.owned(s, 0).find(p => G.neighbours(s)[p].some(q => s.owner[q] === 2));
    while (s.phase === 'setup') {
      const least = G.owned(s, 2).reduce((a, b) => s.armies[a] <= s.armies[b] ? a : b), robot = s.turn === 1 && !s.step.own;
      const a = s.turn === 0 ? { type: 'place', p: s.step.own ? at : least } : botMove(s, rng);
      if (robot) { all++; near += G.neighbours(s)[at].includes(a.p); }
      s = G.play(s, a, rng).state;
    }
  }
  assert.ok(near / all > .75, `${near} of ${all}`);
});

test('four robots of every level finish their games on each map', () => {
  for (const map of ['rome', 'china', 'china-2']) {
    const rng = seeded(21); let s = G.newGame(rng, { map, sides: ['bot', 'bot', 'bot', 'bot'], levels: ['easy', 'normal', 'hard', 'normal'] }); s = G.play(s, { type: 'deal' }, rng).state;
    for (let n = 0; s.phase !== 'over'; n++) { assert.ok(n < 20000, map); s = G.play(s, botMove(s), rng).state; }
    assert.ok(s.winner >= 0 && s.winner < 4);
  }
});
