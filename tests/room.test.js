import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../server/room.js';
import * as G from '../js/rules.js';
import { botMove } from '../js/bot.js';

const seeded = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function open(third, seed = 1, cards) {
  const rng = seeded(seed), room = R.createRoom('ABCDEFGH', { third, cards }), players = [];
  while (!R.ready(room)) players.push(R.join(room, 'J' + players.length));
  R.start(room, rng); return { room, players, rng, steps: R.deal(room, rng) };
}
const code = c => e => e instanceof G.RuleError && e.code === c;

test('seats fill in order, then the room is full', () => {
  const room = R.createRoom('ABCDEFGH', { third: 'human' });
  assert.deepEqual([0, 1, 2].map(() => R.join(room, '').side), [0, 1, 2]);
  assert.equal(R.join(room, 'x'), null);
  assert.equal(R.sideOf(room, room.seats[1].token), 1);
  for (const bad of [null, undefined, '', 'x', {}]) assert.equal(R.sideOf(room, bad), -1);
  const two = R.createRoom('ABCDEFGH', {}); R.join(two, 'A');
  assert.equal(R.sideOf(two, null), -1, 'an empty seat has no key');
});

test('a player only sees their own cards, and never the deck or a key', () => {
  const { room, players } = open('neutral');
  room.state.hands = [[1, 2], [3], []];
  const seen = R.snapshot(room, 0), text = JSON.stringify(seen);
  assert.deepEqual(seen.state.hands, [[1, 2], [null], []]);
  assert.ok(seen.state.deck.length > 0 && seen.state.deck.every(c => c === null));
  for (const p of players) assert.ok(!text.includes(p.token));
  assert.deepEqual(R.stepFor({ state: room.state }, 1).state.hands, [[null, null], [3], []]);
});

test('only the player whose turn it is can move', () => {
  const { room, rng } = open('neutral'), turn = room.state.turn, before = JSON.stringify(room);
  const p = G.owned(room.state, turn)[0];
  assert.throws(() => R.act(room, 1 - turn, { type: 'place', p }, rng), code('notYourTurn'));
  assert.throws(() => R.act(room, turn, { type: 'place', p: String(p) }, rng), code('badProvince'));
  for (const bad of [null, 5, {}, { type: 'constructor' }, { type: 'deal' }]) assert.throws(() => R.act(room, turn, bad, rng), G.RuleError);
  assert.equal(JSON.stringify(room), before, 'a refused move changes nothing');
});

test('quick setup places only that player’s armies', () => {
  const { room, rng } = open('neutral'), me = room.state.turn, other = 1 - me;
  R.act(room, me, { type: 'autoSetup' }, rng);
  assert.equal(room.state.turn, other); assert.equal(room.state.phase, 'setup');
  const left = room.state.pool[other]; assert.equal(left, 20);
  R.act(room, other, { type: 'autoSetup' }, rng);
  assert.equal(room.state.phase, 'reinforce'); assert.equal(room.state.turn, me);
  assert.deepEqual([0, 1, 2].map(k => G.owned(room.state, k).reduce((t, p) => t + room.state.armies[p], 0)), [31, 31, 31]);
});

for (const [third, cards] of [['neutral', 'soldiers'], ['bot', 'soldiers'], ['human', 'sets']]) test(`whole games with ${third} and ${cards}`, () => {
  for (let seed = 1; seed <= 6; seed++) {
    const { room, rng, steps } = open(third, seed, cards); let seq = steps.at(-1).seq, turns = 0;
    while (!R.finished(room)) {
      assert.ok(++turns < 20000); assert.equal(room.state.sides[room.state.turn], 'human', 'robots play by themselves');
      const done = R.act(room, room.state.turn, botMove(room.state), rng);
      for (const x of done) assert.equal(x.seq, ++seq);
      assert.equal(seq, room.seq);
    }
    R.start(room, rng); R.deal(room, rng); assert.ok(!R.finished(room), 'a rematch starts afresh');
  }
});

test('a robot fills in for an absent player, one turn at a time when nobody is left', () => {
  const { room, rng } = open('human', 3); const quick = () => R.act(room, room.state.turn, { type: 'autoSetup' }, rng);
  quick(); quick(); quick(); assert.equal(room.state.phase, 'reinforce');
  const absent = room.state.turn, round = room.state.round, steps = R.replace(room, rng);
  assert.ok(steps.length && steps.every(x => x.by === absent)); assert.equal(room.state.round, round + 1);
  // It keeps playing on its own while a real player is still there.
  while (room.state.turn !== absent && !room.seats[room.state.turn].robot && !R.finished(room)) {
    const done = R.act(room, room.state.turn, botMove(room.state), rng);
    if (done.some(x => x.by === absent)) break;
  }
  assert.notEqual(room.state.turn, absent);
  // Everyone away: each request plays a single turn.
  for (const x of room.seats) x.robot = true;
  const before = room.state.round; R.replace(room, rng); assert.ok(R.finished(room) || room.state.round === before + 1);
});

test('the robot plays at the chosen level, never the hard one', () => {
  for (const [asked, got] of [['easy', 'easy'], ['normal', 'normal'], ['hard', 'normal'], [undefined, 'normal']]) {
    const room = R.createRoom('ABCDEFGH', { third: 'bot', level: asked }); R.join(room, 'a'); R.join(room, 'b'); R.start(room);
    assert.deepEqual(room.state.levels, [null, null, got]);
  }
});

test('around a table the board has a key, holds no seat, cannot play and sees no cards', () => {
  const room = R.createRoom('ABCDEFGH', { third: 'neutral', table: true });
  assert.equal(R.sideOf(room, room.board), R.boardOf(room));
  assert.deepEqual([R.join(room, 'A').side, R.join(room, 'B').side], [0, 1]);
  R.start(room, seeded(1)); R.deal(room, seeded(2));
  room.state.hands = [[1, 2], [3], []];
  const seen = R.snapshot(room, R.boardOf(room));
  assert.deepEqual(seen.state.hands, [[null, null], [null], []]);
  assert.ok(!JSON.stringify(seen).includes(room.board) && !JSON.stringify(seen).includes(room.seats[0].token));
  assert.throws(() => R.act(room, R.boardOf(room), { type: 'place', p: 0 }), code('notYourTurn'));
  assert.equal(R.sideOf(R.createRoom('ABCDEFGH', {}), null), -1, 'an ordinary game has no board');
});

test('what a phone shows on the board keeps only known fields and real provinces', () => {
  assert.deepEqual(R.aim({ at: 4, from: 2, to: 99, amount: 3, text: '<b>', plan: { start: 2, path: [5, 'x', -1], running: 1 } }),
    { t: 'vise', at: 4, from: 2, to: null, amount: 3, given: false, plan: { start: 2, path: [5, 0, 0], taken: 0, running: false } });
  assert.equal(R.aim({}).plan, null);
});

test('around a table a robot takes a seat at any time, for a while or until the end', () => {
  const { room, rng } = open('human', 3);
  while (room.state.phase !== 'reinforce') { const s = room.state; R.act(room, s.turn, botMove(s), rng); }
  const side = room.state.turn, other = (side + 1) % 3;
  R.act(room, side, { type: 'place', p: G.owned(room.state, side)[0], n: 1 }, rng);
  const steps = R.relieve(room, side, 'temp', 'easy', rng);
  assert.ok(steps.length && steps.every(x => x.by === side), 'it finishes the turn that had begun');
  assert.equal(room.state.turn, other); assert.equal(room.state.levels[side], 'easy');
  assert.deepEqual(R.relieve(room, side, null), []);
  assert.equal(room.seats[side].robot, false);
  R.relieve(room, side, 'perm', 'normal', rng);
  assert.throws(() => R.relieve(room, side, null), code('wrongPhase'), 'for good means for good');
  R.relieve(room, (side + 2) % 3, 'temp', 'normal', rng);
  assert.throws(() => R.relieve(room, other, 'temp', 'normal', rng), code('wrongPhase'), 'one person stays');
});

test('around a table one person can play alone against robots of different levels', () => {
  const room = R.createRoom('ABCDEFGH', { table: true, sides: ['bot', 'human', 'bot'], levels: ['easy', 'normal', 'normal'] }), rng = seeded(5);
  assert.equal(R.ready(room), false); assert.equal(R.join(room, 'Jo').side, 1); assert.equal(R.ready(room), true);
  R.start(room, rng); R.deal(room, rng);
  assert.deepEqual([room.state.levels[0], room.state.levels[2]], ['easy', 'normal']);
  let turns = 0;
  while (!R.finished(room) && turns++ < 3000) { assert.equal(room.state.turn, 1, 'robots never keep the person waiting'); R.act(room, 1, botMove(room.state), rng); }
  assert.ok(R.finished(room));
  for (const sides of [['bot', 'bot', 'bot'], ['neutral', 'human', 'bot'], ['human', 'x', 'bot'], ['human']]) assert.deepEqual(R.createRoom('ABCDEFGH', { table: true, sides }).seats.map(x => x.kind), ['human', 'human', 'neutral']);
  assert.deepEqual(R.createRoom('ABCDEFGH', { sides: ['human', 'bot', 'bot'] }).seats.map(x => x.kind), ['human', 'human', 'neutral'], 'only around a table');
});

test('players who share a phone place all their armies in one turn each, and the first to place plays first', () => {
  for (const third of ['neutral', 'human']) for (const shared of [[0, 1], [0, 1, 2]]) {
    if (third === 'neutral' && shared.length === 3) continue;
    const rng = seeded(7), room = R.createRoom('ABCDEFGH', { third, table: true }); while (!R.ready(room)) R.join(room, 'x');
    R.start(room, rng); R.share(room, shared); const first = room.state.turn; R.deal(room, rng);
    let changes = 0, before = first, n = 0;
    while (room.state.phase === 'setup' && n++ < 200) { const s = room.state; R.act(room, s.turn, botMove(s), rng); if (room.state.turn !== before) { if (shared.includes(before) && shared.includes(room.state.turn)) changes++; before = room.state.turn; } }
    assert.equal(room.state.phase, 'reinforce'); assert.deepEqual(room.state.pool, [0, 0, 0]); assert.equal(room.state.turn, first);
    if (shared.length === 3 || third === 'neutral') assert.ok(changes <= shared.length, `the phone is passed ${changes} times`);
    const sum = side => G.owned(room.state, side).reduce((t, p) => t + room.state.armies[p], 0); assert.equal(sum(0), sum(1)); assert.equal(sum(1), sum(2));
  }
});

test('a code from the board gives one seat back, once', () => {
  const { room } = open('neutral'), key = R.ticket(room, 1);
  assert.equal(R.redeem(room, 'x'), null); assert.equal(R.redeem(room, undefined), null);
  assert.deepEqual(R.redeem(room, key), { side: 1, token: room.seats[1].token });
  assert.equal(R.redeem(room, key), null); assert.equal(R.ticket(room, 2), null, 'the neutral side has no seat');
  assert.ok(!JSON.stringify(R.snapshot(room, 0)).includes(R.ticket(room, 0)));
});

test('a player gives up at any point: their armies stay as Neutres, and the last side left wins', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const rng = seeded(seed), third = ['human', 'bot', 'neutral'][seed % 3], room = R.createRoom('ABCDEFGH', { third, table: true }); while (!R.ready(room)) R.join(room, 'x');
    R.start(room, rng); if (seed % 2) R.share(room, [0, 1]); assert.throws(() => R.surrender(room, 0, rng)); R.deal(room, rng);
    for (let n = 0; n < seed * 5 && !R.finished(room); n++) R.act(room, room.state.turn, botMove(room.state), rng);
    if (R.finished(room)) continue;
    const s = room.state, side = seed % 4 < 2 ? s.turn : 1 - Math.min(1, s.turn); if (s.sides[side] !== 'human' || !s.owner.includes(side)) continue;
    const others = [0, 1, 2].filter(k => k !== side && G.isPlaying(s, k)), land = G.owned(s, side).length;
    const steps = R.surrender(room, side, rng), after = steps[0].state;
    assert.equal(G.owned(after, side).length, land); assert.equal(after.sides[side], 'neutral'); assert.equal(after.hands[side].length, 0); assert.equal(after.pool[side] * (s.phase === 'setup'), 0);
    if (after.phase !== 'occupy') assert.ok(after.armies.every(n => n > 0), 'no empty province');
    assert.deepEqual([...after.hands.flat(), ...after.deck, ...after.discard].sort((a, b) => a - b), [...Array(33).keys()]);
    assert.throws(() => R.surrender(room, side, rng));
    if (others.length === 1) { assert.equal(after.phase, 'over'); assert.equal(after.winner, others[0]); assert.ok(R.finished(room)); continue; }
    assert.notEqual(after.turn, side);
    for (let n = 0; n < 4000 && !R.finished(room); n++) { assert.notEqual(room.state.turn, side); R.act(room, room.state.turn, botMove(room.state), rng); }
    assert.ok(R.finished(room), 'the others finish the game');
  }
});

test('a room plays on the map it was made for, and an older room is Roman', () => {
  const rng = seeded(3), room = R.createRoom('ABCDEFGH', { third: 'bot', map: 'china' });
  assert.deepEqual(room.seats.map(x => x.name), ['Wu', 'Wei', 'Liu Bei']); R.join(room, ''); R.join(room, 'Jay'); assert.deepEqual(room.seats.map(x => x.name), ['Wu', 'Jay', 'Liu Bei']);
  R.start(room, rng); R.deal(room, rng); assert.equal(room.state.map, 'china'); assert.equal(R.snapshot(room, 0).map, 'china');
  const two = R.createRoom('ABCDEFGH', { third: 'bot', map: 'china-2' }); assert.equal(two.map, 'china-2'); assert.equal(two.seats[2].name, 'Liu Bei');
  const old = R.createRoom('ABCDEFGH', { third: 'bot', map: '__proto__' }); assert.equal(old.map, 'rome'); delete old.map;
  R.join(old, 'A'); R.join(old, 'B'); R.start(old, rng); assert.equal(old.state.map, 'rome'); assert.equal(R.snapshot(old, 0).map, 'rome');
});

test('on the Roman map, a player without a name is called after the leader of the side', () => {
  const room = R.createRoom('ABCDEFGH', { third: 'human' }); R.join(room, ''); R.join(room, 'Jay'); R.join(room, ' ');
  assert.deepEqual(room.seats.map(x => x.name), ['César', 'Jay', 'Crassus']);
});

test('around a table a robot may be hard, and only a robot', () => {
  const room = R.createRoom('ABCDEFGH', { table: true, sides: ['human', 'bot', 'bot'], levels: ['hard', 'easy', 'hard'], map: 'china' });
  assert.deepEqual(room.levels, ['normal', 'easy', 'hard']); assert.ok(R.thinks(room));
  const rng = seeded(7); R.join(room, 'Jay'); R.start(room, rng); R.deal(room, rng); assert.deepEqual(room.state.levels, [null, 'easy', 'hard']);
  R.soften(room); assert.deepEqual([room.levels, room.state.levels], [['normal', 'easy', 'normal'], [null, 'easy', 'normal']]); assert.ok(!R.thinks(room));
});

test('four sides: online and around a table, where the board comes after the four seats', () => {
  const online = R.createRoom('ABCDEFGH', { third: 'neutral', fourth: 'bot' });
  assert.deepEqual(online.seats.map(x => x.kind), ['human', 'human', 'human', 'bot']);
  assert.equal(R.createRoom('ABCDEFGH', { fourth: 'neutral' }).seats.length, 3);
  const made = sides => R.createRoom('ABCDEFGH', { table: true, sides }).seats.map(x => x.kind);
  assert.deepEqual(made(['human', 'bot', 'human', 'human']), ['human', 'bot', 'human', 'human']);
  assert.deepEqual(made(['human', 'human', 'neutral', 'human']), ['human', 'human', 'neutral'], 'nobody is neutral with four sides');
  const room = R.createRoom('ABCDEFGH', { table: true, sides: ['human', 'human', 'human', 'human'] }), seats = ['A', 'B', 'C', 'D'].map(n => R.join(room, n));
  assert.equal(R.sideOf(room, room.board), 4); assert.equal(R.sideOf(room, seats[3].token), 3); assert.equal(R.join(room, 'E'), null); assert.ok(R.ready(room));
  R.start(room); R.deal(room); const seen = R.snapshot(room, 4); assert.equal(seen.seats.length, 4); assert.equal(room.gone.length, 4);
  const key = R.ticket(room, 3); assert.deepEqual(R.redeem(room, key), { side: 3, token: seats[3].token });
});
