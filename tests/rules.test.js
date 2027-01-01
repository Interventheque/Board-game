import test from 'node:test';
import assert from 'node:assert/strict';
import { REGIONS, PROVINCES, LAND, SEA } from '../js/map-data.js';
import { SHAPES } from '../js/map-shapes.js';
import * as G from '../js/rules.js';
import { MAPS } from '../js/maps.js';
import { setWorld, W } from '../js/world.js';

const seeded = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const dice = (...faces) => () => (faces.shift() - .5) / 6;
const id = name => PROVINCES.findIndex(p => p.name === name);
const sum = l => l.reduce((a, b) => a + b, 0);
const fails = (s, a, code) => assert.throws(() => G.play(s, a), e => e.code === code);
const dealt = (seed, options) => G.play(G.newGame(seeded(seed), options), { type: 'deal' }, seeded(seed + 99)).state;
const board = (extra = {}) => ({ ...G.play(dealt(1, { cards: 'sets' }), { type: 'autoSetup' }, seeded(2)).state, turn: 0, ...extra });
// Everything Blue except the named provinces, which are Red.
const map = (red, extra) => { const s = board(extra); s.owner = PROVINCES.map((p, i) => red.includes(p.name) ? 0 : 1); s.armies = PROVINCES.map(() => 3); return s; };

test('board: 33 provinces, 42 land borders, 11 sea routes, all connected', () => {
  assert.deepEqual([PROVINCES.length, SHAPES.length, LAND.length, SEA.length, sum(REGIONS.map(r => r.bonus))], [33, 33, 42, 11, 22]);
  assert.equal(G.reachable({ owner: PROVINCES.map(() => 0) }, 0).length, 32);
});
test('every map: 33 provinces in one piece, its drawings, 22 armies of bonuses, and a place for each machine', () => {
  for (const id of Object.keys(MAPS)) {
    const m = MAPS[id]; setWorld(id);
    assert.deepEqual([m.PROVINCES.length, W.SHAPES.length, W.REGION_SHAPES.length, W.signs.length, sum(m.REGIONS.map(r => r.bonus))], [33, 33, m.REGIONS.length, m.REGIONS.length, 22], id);
    assert.equal(G.reachable({ map: id, owner: Array(33).fill(0) }, 0).length, 32, id);
    for (const [a, b] of [...m.LAND, ...m.SEA]) for (const way of [`${a}-${b}`, `${b}-${a}`]) assert.ok(W.PLACES[way], `${id} ${way}`);
    for (const a of [45, 90, 135, 180, 225, 270, 315]) assert.equal(W.TURNED[a].length, 33);
    const names = m.PROVINCES.map(p => p.name), { goal, region, war, move } = W.lesson, { me, foe, friend, next } = W.guide;
    for (const n of [...Object.keys(goal[1]), ...Object.keys(region.mine), ...Object.keys(region.foe), ...war.path, war.friend, ...Object.keys(move.armies), ...move.path, me, foe, friend, next, ...Object.keys(W.labels)]) assert.ok(names.includes(n), n);
    const near = (a, b) => m.NEIGHBOURS[names.indexOf(a)].includes(names.indexOf(b));
    for (let i = 1; i < 4; i++) assert.ok(near(war.path[i - 1], war.path[i]), `${id} lesson ${i}`);
    assert.ok(near(me, foe) && near(foe, next) && near(me, friend)); assert.deepEqual(Object.keys(region.mine).sort(), m.IN[region.r].map(p => names[p]).sort());
  }
});
test('a game without a map is Roman, and the borders are those of its own map', () => {
  assert.equal(G.newGame(seeded(1)).map, 'rome'); assert.equal(G.newGame(seeded(1), { map: 'constructor' }).map, 'rome'); assert.equal(G.newGame(seeded(1), { map: 'china' }).map, 'china');
  assert.equal(G.newGame(seeded(1), { map: 'china-2' }).map, 'china-2'); assert.deepEqual(MAPS['china-2'].NEIGHBOURS, MAPS.china.NEIGHBOURS);
  const old = dealt(1); delete old.map; assert.deepEqual(G.neighbours(old), MAPS.rome.NEIGHBOURS);
  const of = (id, name) => MAPS[id].PROVINCES.findIndex(p => p.name === name), s = { ...board(), map: 'china', phase: 'attack', owner: Array(33).fill(0), armies: Array(33).fill(5) }, [han, chang, jiang, wu] = ['Hanzhong', 'Chang\'an', 'Jiangling', 'Wuling'].map(n => of('china', n));
  s.owner[chang] = s.owner[wu] = 1;
  fails(s, { type: 'attack', from: han, to: chang, dice: 1 }, 'badTarget');                                  // the Qinling mountains
  assert.equal(G.play(s, { type: 'attack', from: jiang, to: wu, dice: 1 }).events[0].type, 'battle');        // a passage over the Yangtze
});
test('setup: 11 provinces and 31 armies each, two own and one neutral per turn', () => {
  let s = dealt(5); const first = s.turn; let turns = 0;
  for (const o of [0, 1, 2]) assert.equal(G.owned(s, o).length, 11);
  while (s.phase === 'setup') {
    const me = s.turn, mine = G.owned(s, me)[0];
    fails(s, { type: 'place', p: G.owned(s, 1 - me)[0] }, 'notYours');
    s = G.play(s, { type: 'place', p: mine }).state; s = G.play(s, { type: 'place', p: mine }).state;
    fails(s, { type: 'place', p: mine }, 'placeNeutral');
    s = G.play(s, { type: 'place', p: G.owned(s, 2)[0] }).state; turns++;
  }
  assert.equal(turns, 20); assert.equal(s.turn, first); assert.equal(s.phase, 'reinforce');
  for (const o of [0, 1, 2]) assert.equal(sum(G.owned(s, o).map(p => s.armies[p])), 31);
  assert.equal(s.reinforcements, 3 + sum(G.regionsHeld(s, first).map(r => REGIONS[r].bonus)));
});
test('quick setup also gives 31 each, even after some manual placements', () => {
  let s = dealt(8); s = G.play(s, { type: 'place', p: G.owned(s, s.turn)[0] }).state;
  s = G.play(s, { type: 'autoSetup' }, seeded(1)).state;
  for (const o of [0, 1, 2]) assert.equal(sum(G.owned(s, o).map(p => s.armies[p])), 31);
});
test('income: a third of provinces, at least 3, plus regions', () => {
  assert.equal(G.income(map(['Roma']), 0).total, 3);
  assert.equal(G.income(map(['Gallaecia', 'Lusitania', 'Baetica', 'Tarraconensis']), 0).total, 5);
  assert.equal(G.income(map([]), 1).total, 11 + 22);
});
test('dice: highest pairs, defender wins ties', () => {
  const s = map(['Roma'], { phase: 'attack' }); s.armies[id('Roma')] = 5;
  const go = (d, ...f) => G.play(s, { type: 'attack', from: id('Roma'), to: id('Cisalpina'), dice: d }, dice(...f)).events[0];
  let b = go(3, 6, 1, 5, 5, 5); assert.deepEqual([b.attack, b.lostA, b.lostD], [[6, 5, 1], 1, 1]);
  b = go(3, 4, 4, 4, 4, 4); assert.deepEqual([b.lostA, b.lostD], [2, 0]);
  assert.deepEqual(b.history, [{ attack: [4, 4, 4], defend: [4, 4], lostA: 2, lostD: 0 }]);
  b = go(1, 6, 5, 2); assert.deepEqual([b.lostA, b.lostD], [0, 1]);
});
test('attack: limits', () => {
  const s = map(['Roma'], { phase: 'attack' }), from = id('Roma');
  fails(s, { type: 'attack', from, to: id('Cisalpina'), dice: 3 }, 'badDice');
  fails(s, { type: 'attack', from, to: id('Pannonia'), dice: 1 }, 'badTarget');
  s.armies[from] = 1; fails(s, { type: 'attack', from, to: id('Cisalpina'), dice: 1 }, 'needTwo');
});
test('conquest: move at least the dice rolled, one card for the first conquest of the turn', () => {
  let s = map(['Roma'], { phase: 'attack' }); const from = id('Roma'), to = id('Cisalpina');
  s.armies[from] = 8; s.armies[to] = 1;
  s = G.play(s, { type: 'attack', from, to, dice: 3 }, dice(6, 6, 6, 1)).state;
  assert.deepEqual(s.occupy, { from, to, min: 3, max: 7 }); assert.equal(s.hands[0].length, 1);
  fails(s, { type: 'occupy', n: 2 }, 'badNumber'); fails(s, { type: 'occupy', n: 8 }, 'badNumber'); fails(s, { type: 'endAttack' }, 'wrongPhase');
  s = G.play(s, { type: 'occupy', n: 5 }).state;
  assert.deepEqual([s.armies[from], s.armies[to], s.owner[to], s.phase], [3, 5, 0, 'attack']);
  const next = id('Narbonensis'); s.armies[next] = 1;
  s = G.play(s, { type: 'attack', from: to, to: next, dice: 3 }, dice(6, 6, 6, 1)).state; s = G.play(s, { type: 'occupy', n: 3 }).state;
  s = G.play(G.play(s, { type: 'endAttack' }).state, { type: 'endTurn' }).state;
  assert.deepEqual([s.hands[0].length, s.hands[1].length, s.turn], [1, 0, 1]);
});
test('fortify: any connected province, one move, leaves one army', () => {
  const s = map(['Roma', 'Cisalpina', 'Raetia', 'Judaea'], { phase: 'fortify' }), from = id('Roma');
  fails(s, { type: 'fortify', from, to: id('Judaea'), n: 1 }, 'notConnected'); fails(s, { type: 'fortify', from, to: id('Raetia'), n: 3 }, 'badNumber');
  const r = G.play(s, { type: 'fortify', from, to: id('Raetia'), n: 2 }).state;
  assert.deepEqual([r.armies[from], r.armies[id('Raetia')], r.turn, r.phase, r.hands[0].length], [1, 5, 1, 'reinforce', 0]);
});
test('cards: sets, values, +2 armies once per turn, forced trade at 5', () => {
  assert.ok(G.isSet([0, 3, 6]) && G.isSet([0, 1, 2]) && G.isSet([0, 3, 33]) && G.isSet([0, 33, 34]));
  assert.ok(!G.isSet([0, 3, 1]) && !G.isSet([0, 0, 0]) && !G.isSet([0, 1]));
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map(G.setValue), [4, 6, 8, 10, 12, 15, 20, 25]);
  let s = map(PROVINCES.slice(0, 9).map(p => p.name), { phase: 'reinforce', reinforcements: 3 }); s.hands[0] = [0, 3, 6, 1, 4, 7];
  fails(s, { type: 'place', p: 0 }, 'mustTrade'); fails(s, { type: 'trade', cards: [0, 3, 9] }, 'badSet');
  s = G.play(s, { type: 'trade', cards: [0, 3, 6], bonus: 3 }).state;
  assert.deepEqual([s.armies[3], s.armies[0], s.reinforcements, s.hands[0].length], [5, 3, 7, 3]);
  s = G.play(s, { type: 'trade', cards: [1, 4, 7] }).state;
  assert.deepEqual([s.armies[1], s.reinforcements], [3, 13]);
  fails(s, { type: 'endReinforce' }, 'armiesLeft');
});
test('placements can be taken back', () => {
  let s = map(['Roma'], { reinforcements: 3 }); s = G.play(s, { type: 'place', p: id('Roma'), n: 2 }).state;
  s = G.play(s, { type: 'undo' }).state; assert.deepEqual([s.armies[id('Roma')], s.reinforcements], [3, 3]);
  fails(s, { type: 'undo' }, 'nothingToUndo');
});
test('win: taking the last enemy province, neutral may remain', () => {
  let s = map(['Roma'], { phase: 'attack' }); s.owner = s.owner.map((o, i) => i === id('Roma') ? 0 : i === id('Cisalpina') ? 1 : 2);
  s.armies[id('Roma')] = 9; s.armies[id('Cisalpina')] = 1;
  s = G.play(s, { type: 'attack', from: id('Roma'), to: id('Cisalpina'), dice: 3 }, dice(6, 6, 6, 1)).state;
  assert.deepEqual([s.phase, s.winner], ['over', 0]);
});
test('three players: 28 armies each, one per turn; cards of an eliminated player', () => {
  const three = ['human', 'bot', 'human'];
  let s = dealt(3, { sides: three }), turns = 0;
  while (s.phase === 'setup') { s = G.play(s, { type: 'place', p: G.owned(s, s.turn)[0] }).state; turns++; }
  assert.equal(turns, 51);
  for (const o of [0, 1, 2]) assert.equal(sum(G.owned(s, o).map(p => s.armies[p])), 28);
  s = map(['Roma'], { phase: 'attack', sides: three }); s.owner = s.owner.map((o, i) => i === id('Roma') ? 0 : i === id('Cisalpina') ? 1 : 2);
  s.armies[id('Roma')] = 9; s.armies[id('Cisalpina')] = 1; s.hands = [[0, 3, 6], [1, 4, 7], [2]]; s.deck = s.deck.filter(c => ![0, 3, 6, 1, 4, 7, 2].includes(c));
  s = G.play(s, { type: 'attack', from: id('Roma'), to: id('Cisalpina'), dice: 3 }, dice(6, 6, 6, 1)).state;
  s = G.play(s, { type: 'occupy', n: 4 }).state;
  assert.deepEqual([s.phase, s.hands[0].length, s.hands[1].length, s.winner], ['reinforce', 7, 0, null]);
  fails(s, { type: 'endReinforce' }, 'mustTrade');
  s = G.play(s, { type: 'trade', cards: [0, 3, 6] }).state; s = G.play(s, { type: 'place', p: id('Roma'), n: s.reinforcements }).state;
  s = G.play(G.play(G.play(s, { type: 'endReinforce' }).state, { type: 'endAttack' }).state, { type: 'endTurn' }).state;
  assert.deepEqual([s.turn, s.hands[0].length], [2, 4]);
});
test('start: empty map, then 11 provinces dealt to each side', () => {
  const s = G.newGame(seeded(4));
  assert.ok(s.owner.every(o => o === G.NOBODY) && s.armies.every(n => n === 0));
  fails(s, { type: 'place', p: 0 }, 'wrongPhase');
  const d = G.play(s, { type: 'deal' }).state;
  assert.deepEqual([d.phase, d.turn, ...[0, 1, 2].map(o => G.owned(d, o).length)], ['setup', s.turn, 11, 11, 11]);
  assert.ok(d.armies.every(n => n === 1));
});
test('soldier cards: any cards by total, table from 2 to 10, never forced', () => {
  const s = map(['Roma'], { cards: 'soldiers', reinforcements: 3 }); // cards 2, 5, 8... show two soldiers
  assert.deepEqual([[0], [2], [0, 2], [2, 5], [2, 5, 0], [2, 5, 8, 11, 14], [2, 5, 8, 11, 14, 0]].map(c => G.tradeValue(s, c)), [0, 2, 4, 7, 10, 30, 30]);
  s.hands[0] = [0, 1, 2, 5, 8, 11];
  fails(s, { type: 'trade', cards: [0] }, 'badSet'); fails(s, { type: 'trade', cards: [2, 2] }, 'badSet'); fails(s, { type: 'trade', cards: [3, 2] }, 'badSet');
  assert.equal(G.play(s, { type: 'place', p: id('Roma') }).state.reinforcements, 2);
  const r = G.play(s, { type: 'trade', cards: [0, 2, 5] }).state;
  assert.deepEqual([r.reinforcements, r.hands[0], r.armies], [13, [1, 8, 11], s.armies]);
  assert.equal(G.newGame(seeded(1)).deck.length, 33);
});
const two = G.CLASSIC, three = ['human', 'human', 'human'];
for (const options of [{ sides: two, cards: 'sets' }, { sides: two, cards: 'soldiers' }, { sides: three, cards: 'sets' }, { sides: three, cards: 'soldiers' }]) test('200 full games finish with legal counts: ' + JSON.stringify(options), () => {
  let rounds = 0, reshuffles = 0;
  for (let g = 0; g < 200; g++) {
    const rng = seeded(g); let s = G.play(G.play(G.newGame(rng, options), { type: 'deal' }, rng).state, { type: 'autoSetup' }, rng).state, steps = 0;
    const act = a => { s = G.play(s, a, rng).state; };
    while (s.phase !== 'over') {
      assert.ok(++steps < 20000, 'game does not finish');
      const me = s.turn, mine = G.owned(s, me);
      assert.ok(s.armies.every((n, p) => n >= 1 || s.occupy?.to === p)); assert.equal(s.hands.flat().length + s.deck.length + s.discard.length, options.cards === 'sets' ? 35 : 33);
      if (s.phase === 'reinforce') {
        const all = s.hands[me], set = options.cards === 'sets' ? G.findSet(all) : G.soldiers(all) >= 5 ? all : null; if (set) { act({ type: 'trade', cards: set }); continue; }
        const front = mine.filter(p => G.targets(s, p).length); if (s.reinforcements) act({ type: 'place', p: front[Math.floor(rng() * front.length)], n: s.reinforcements });
        act({ type: 'endReinforce' });
      } else if (s.phase === 'occupy') act({ type: 'occupy', n: s.occupy.max });
      else if (s.phase === 'attack') {
        const o = mine.filter(p => s.armies[p] > 3).flatMap(from => G.targets(s, from).map(to => ({ from, to }))).filter(m => s.armies[m.from] > s.armies[m.to] + 1);
        if (o.length) act({ type: 'attack', ...o[Math.floor(rng() * o.length)], all: true }); else act({ type: 'endAttack' });
      } else {
        const from = mine.filter(p => s.armies[p] > 1 && !G.targets(s, p).length)[0], to = from !== undefined && G.reachable(s, from).find(p => G.targets(s, p).length);
        if (to !== undefined && to !== false) act({ type: 'fortify', from, to, n: s.armies[from] - 1 }); else act({ type: 'endTurn' });
      }
    }
    rounds += s.round;
  }
  console.log('average turns per game', rounds / 200);
});
test('who begins: the highest die, and only those who tie for it roll again', () => {
  const roll = (...faces) => () => (faces.shift() - .5) / 6;
  assert.deepEqual(G.rollOff([0, 1], roll(2, 5)), { first: 1, rolls: [[[0, 2], [1, 5]]] });
  assert.deepEqual(G.rollOff([0, 1, 2], roll(6, 3, 6, 4, 1)), { first: 0, rolls: [[[0, 6], [1, 3], [2, 6]], [[0, 4], [2, 1]]] });
  const s = G.newGame(seeded(3)); assert.equal(Math.max(...s.opening.at(-1).map(r => r[1])), s.opening.at(-1).find(r => r[0] === s.turn)[1]);
  const wins = [0, 0, 0]; for (let i = 0; i < 3000; i++) wins[G.rollOff([0, 1, 2], seeded(i)).first]++;
  for (const n of wins) assert.ok(Math.abs(n - 1000) < 120, wins.join());
});
test('an attack to the end stops when fewer armies than the floor are left', () => {
  const s = map(['Roma']); const R = id('Roma'), C = id('Cisalpina'); s.phase = 'attack'; s.armies[R] = 12; s.armies[C] = 40;
  for (let i = 0; i < 30; i++) {
    const { state } = G.play(s, { type: 'attack', from: R, to: C, all: true, floor: 6 }, seeded(i));
    assert.ok([4, 5].includes(state.armies[R]) && state.armies[C] > 0, String(state.armies[R]));
  }
  fails(s, { type: 'attack', from: R, to: C, all: true, floor: 'x' }, 'badNumber');
});
test('keep: an all-out attack never leaves fewer armies than asked', () => {
  let stopped = 0;
  for (let i = 0; i < 300; i++) {
    const s = G.play(G.newGame(), { type: 'deal' }).state, to = G.targets(s, 0).find(p => s.owner[p] !== s.owner[0]);
    if (to === undefined) continue;
    Object.assign(s, { phase: 'attack', turn: s.owner[0] }); s.armies[0] = 12; s.armies[to] = 9;
    const { state, events } = G.play(s, { type: 'attack', from: 0, to, all: true, keep: 5 });
    const left = 12 - events[0].lostA; assert.ok(left >= 5); if (!events[0].conquered) { stopped++; assert.ok(left <= 6); }
  }
  assert.ok(stopped > 20);
  const s = G.play(G.newGame(), { type: 'deal' }).state, from = s.owner.findIndex((o, p) => G.targets(s, p).length); Object.assign(s, { phase: 'attack', turn: s.owner[from] }); s.armies[from] = 5;
  assert.throws(() => G.play(s, { type: 'attack', from, to: G.targets(s, from)[0], all: true, keep: 5 }), e => e.code === 'badKeep');
});
test('back: from the last move to the attacks, and to the armies placed while nobody was attacked', () => {
  let s = G.play(G.play(G.newGame(), { type: 'deal' }).state, { type: 'autoSetup' }).state; const p = s.owner.findIndex((o, i) => o === s.turn && G.targets(s, i).length), n = s.reinforcements;
  fails(s, { type: 'back' }, 'wrongPhase');
  const go = a => { s = G.play(s, a).state; };
  go({ type: 'place', p, n }); go({ type: 'endReinforce' }); go({ type: 'endAttack' }); go({ type: 'back' }); assert.equal(s.phase, 'attack');
  go({ type: 'back' }); assert.equal(s.phase, 'reinforce'); go({ type: 'undo' }); assert.equal(s.reinforcements, n);
  go({ type: 'place', p, n }); go({ type: 'endReinforce' }); s.armies[p] = 5; s.armies[G.targets(s, p)[0]] = 9; go({ type: 'attack', from: p, to: G.targets(s, p)[0], dice: 1 });
  fails(s, { type: 'back' }, 'wrongPhase');
});

// ---------- four sides
const FOUR = ['human', 'human', 'human', 'human'];
test('four sides: 24 armies each, the last to play gets the province left over, one army at a time', () => {
  for (const map of ['rome', 'china']) for (const seed of [1, 2, 3, 4, 5]) {
    let s = dealt(seed, { sides: FOUR, map }); const first = s.turn, last = (first + 3) % 4, order = [];
    assert.deepEqual(s.sides.map((_, o) => G.owned(s, o).length), [0, 1, 2, 3].map(o => o === last ? 9 : 8));
    while (s.phase === 'setup') { order.push(s.turn); assert.deepEqual(s.step, { own: 1, neutral: 0 }); s = G.play(s, { type: 'place', p: G.owned(s, s.turn)[0] }).state; }
    assert.deepEqual(order.slice(0, 5), [0, 1, 2, 3, 4].map(k => (first + k) % 4));
    assert.equal(s.turn, first); assert.equal(s.phase, 'reinforce'); assert.equal(order.length, 63);
    for (const o of [0, 1, 2, 3]) assert.equal(sum(G.owned(s, o).map(p => s.armies[p])), 24);
  }
  assert.throws(() => G.newGame(seeded(1), { sides: [...FOUR, 'bot'] }), e => e.code === 'badSides');
});
test('four sides: the turn skips those who are out, and giving up leaves three, then two, then a winner', () => {
  let s = G.play(dealt(3, { sides: FOUR }), { type: 'autoSetup' }, seeded(4)).state; const end = () => { s = G.play({ ...s, phase: 'fortify' }, { type: 'endTurn' }).state; };
  s = { ...s, turn: 0, owner: s.owner.map(o => o === 1 ? 2 : o) }; end(); assert.equal(s.turn, 2); end(); assert.equal(s.turn, 3); end(); assert.equal(s.turn, 0);
  s = G.play(s, { type: 'surrender', side: 0 }).state; assert.equal(s.turn, 2);
  const r = G.play(s, { type: 'surrender', side: 3 }); assert.deepEqual([r.state.phase, r.state.winner], ['over', 2]);
});
