// One online game: seats, whose move it is, and what each player may see.
// No network or storage code here, so the tests can run it directly.
// A room is plain JSON. worker.js stores it and passes messages along.
import * as G from '../js/rules.js';
import { MAPS, mapId, mapOf } from '../js/maps.js';
import { botMove } from '../js/bot.js';
import { blank, record } from '../js/stats.js';
import { add, forget } from '../js/news.js';

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // no I, L, O, 0, 1
export const CODE = new RegExp(`^[${LETTERS}]{8}$`);
export const random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
export const newCode = () => Array.from({ length: 8 }, () => LETTERS[Math.floor(random() * LETTERS.length)]).join('');
const newToken = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
const cleanName = (name, plain) => (typeof name === 'string' ? name.replace(/\s+/g, ' ').trim().slice(0, 12) : '') || plain;

// third: who plays the third side, 'neutral', 'bot' or 'human'. The first two are always people.
// fourth: 'bot' or 'human' for a game with four sides, where nobody is neutral.
// level: how well the robot plays, 'easy' or 'normal'. Around a table a robot may also be 'hard' (see levels).
// table: the map lies on the table on a device of its own, the board, which holds no seat. It never plays:
// it passes on where people touch it, and sees no cards. sides, levels: around a table each side is chosen, so one
// person can play alone against robots. The third of three sides alone may be neutral, and at least one side is a person.
// The board comes after the seats: side 3 with three of them, 4 with four.
export const boardOf = room => room.seats.length;
// map: which map the room plays on, see js/maps.js.
export function createRoom(code, { third, fourth, cards, level, table, sides: asked, levels, map } = {}) {
  let sides = ['human', 'human', ['bot', 'human'].includes(third) ? third : 'neutral'];
  if (['bot', 'human'].includes(fourth)) sides = ['human', 'human', third === 'bot' ? 'bot' : 'human', fourth];
  if (table === true && Array.isArray(asked) && [3, 4].includes(asked.length) && asked.includes('human') && asked.every((kind, side) => kind === 'human' || kind === 'bot' || kind === 'neutral' && side === 2 && asked.length === 3)) sides = [...asked];
  return {
    version: 1, code, map: mapId(map), level: level === 'easy' ? 'easy' : 'normal', levels: sides.map((kind, side) => table === true && kind === 'bot' && levels?.[side] === 'hard' ? 'hard' : (levels?.[side] ?? level) === 'easy' ? 'easy' : 'normal'), cards: cards === 'sets' ? 'sets' : 'soldiers',
    seats: sides.map((kind, side) => ({ kind, name: mapOf({ map })[kind === 'bot' ? 'robots' : 'plain'][side], token: null, quick: false, robot: false })),
    seq: 0, state: null, stats: null, news: [], board: table === true ? newToken() : null, placed: false,
    gone: sides.map(() => null),   // since when each player is away; robot: a robot plays for them meanwhile
  };
}
// Takes the first free seat. Returns null when there is none.
export function join(room, name) {
  const side = room.seats.findIndex(x => x.kind === 'human' && !x.token);
  if (side < 0) return null;
  Object.assign(room.seats[side], { name: cleanName(name, mapOf(room).plain[side]), token: newToken() });
  return { side, token: room.seats[side].token };
}
export const sideOf = (room, token) => typeof token !== 'string' || !token ? -1 : token === room.board ? boardOf(room) : room.seats.findIndex(x => x.token === token);
export const ready = room => room.seats.every(x => x.kind !== 'human' || x.token);
export const seats = room => room.seats.map(({ kind, name, token }) => ({ kind, name, taken: kind !== 'human' || !!token }));
const alive = s => s.sides.some((kind, side) => kind === 'human' && s.owner.includes(side));
export const finished = room => !!room.state && room.state.phase !== 'deal' && (room.state.phase === 'over' || !alive(room.state));

// The hard robot computes for up to a fifth of a second. Should the server be cut off while it thinks, see worker.js, it goes on as a normal one.
export const thinks = room => !!room?.levels?.includes('hard') && !finished(room);
export function soften(room) {
  const ease = list => list?.map(l => l === 'hard' ? 'normal' : l);
  room.levels = ease(room.levels); if (room.state) room.state = { ...room.state, levels: ease(room.state.levels) };
}

// A code shown on the board brings a player back to their own seat, from any phone. It works once, for 15 minutes.
export function ticket(room, side) {
  if (room.seats[side]?.kind !== 'human' || !room.seats[side].token) return null;
  const key = newToken().slice(0, 16); (room.tickets ??= {})[side] = { key, until: Date.now() + 9e5 }; return key;
}
export function redeem(room, key) {
  const side = room.seats.findIndex((_, k) => typeof key === 'string' && key && room.tickets?.[k]?.key === key && room.tickets[k].until > Date.now());
  if (side < 0) return null;
  delete room.tickets[side]; return { side, token: room.seats[side].token };
}

// What one side may know: its own cards, and only how many the others hold.
export function view(s, side) {
  const hide = list => list.map(() => null);
  return { ...s, hands: s.hands.map((hand, i) => i === side ? hand : hide(hand)), deck: hide(s.deck), discard: hide(s.discard) };
}
export const snapshot = (room, side) => ({
  t: 'etat', code: room.code, map: mapId(room.map), level: room.level, levels: room.levels, side, table: !!room.board, seats: seats(room), seq: room.seq,
  state: room.state && view(room.state, side), stats: room.stats, news: room.news,
});
export const stepFor = (step, side) => ({ ...step, state: view(step.state, side) });

// Empties the map for a new game. deal() is separate so that players see the empty map first.
export function start(room, rng = random) {
  room.state = G.newGame(rng, { map: room.map, sides: room.seats.map(x => x.kind), cards: room.cards, levels: room.levels ?? room.seats.map(() => room.level) });   // a game made before levels per side has only one
  room.stats = blank(); room.news = []; room.seq++;
  for (const x of room.seats) { x.quick = x.robot = false; x.kept = null; }
}
// Players who share a phone place all their armies at once, so that the phone is passed only once for each.
export const share = (room, sides) => { if (room.state && ['deal', 'setup'].includes(room.state.phase) && sides.some(k => !room.state.whole?.includes(k))) room.state = G.placeWhole(room.state, sides); };
export const deal = (room, rng = random) => [apply(room, { type: 'deal' }, rng), ...advance(room, rng)];

function apply(room, action, rng) {
  const before = room.state, { state, events } = G.play(before, action, rng), by = before.turn;
  for (const e of events) {
    record(room.stats, e, by, before.round);
    add(room.news, e, by, state.sides);
  }
  // A player reads what happened during their turn, so forget it afterwards.
  if (state.turn !== by) room.news = forget(room.news, by);
  room.state = state; room.seq++;
  return { seq: room.seq, by, type: action.type, auto: action.all === true, state, events };
}
const pick = (list, rng) => list[Math.floor(rng() * list.length)];
// Plays for the robots, and for players who asked for a quick setup, until a person has to decide.
// `side`: an absent player whose turn is played at least once. Otherwise robots stop filling in
// when no real player is left, so that nobody comes back to a finished game.
function advance(room, rng, side = -1) {
  const steps = [], began = room.state.turn;
  const filled = s => s.turn === side || room.seats.some((x, k) => s.sides[k] === 'human' && !x.robot && s.owner.includes(k));
  while (!finished(room)) {
    const s = room.state, seat = room.seats[s.turn];
    if (side >= 0 && s.turn !== began) side = -1;
    if (seat.kind === 'bot' || seat.robot && filled(s)) steps.push(apply(room, botMove(s), rng));
    else if (s.phase === 'setup' && seat.quick) steps.push(apply(room, { type: 'place', p: pick(G.owned(s, s.step.own ? s.turn : s.sides.indexOf('neutral')), rng) }, rng));
    else break;
  }
  return steps;
}
// Copies only the known fields, so nothing else reaches the rules or the other players.
function clean(a) {
  const out = { type: a?.type };
  for (const k of ['p', 'n', 'from', 'to', 'dice', 'bonus', 'floor', 'keep']) if (Number.isInteger(a?.[k])) out[k] = a[k];
  if (a?.all === true) out.all = true;
  if (Array.isArray(a?.cards)) out.cards = a.cards.slice(0, 40);
  return out;
}
// What a phone shows on the board: the provinces chosen, the armies about to move, the path of a campaign.
export function aim(m) {
  const whole = x => Number.isInteger(x) ? x : null, land = x => Number.isInteger(x) && MAPS.rome.PROVINCES[x] ? x : null, plan = m.plan;
  return { t: 'vise', at: whole(m.at), from: land(m.from), to: land(m.to), amount: whole(m.amount) ?? 1, given: m.given === true,
    plan: plan && Array.isArray(plan.path) ? { start: land(plan.start) ?? 0, path: plan.path.slice(0, 33).map(p => land(p) ?? 0), taken: whole(plan.taken) ?? 0, running: plan.running === true } : null };
}
// Around a table the board gives a player's seat to a robot, at any time, and the robot goes on from there.
// how: 'temp', until the player or the board takes the seat back; 'perm', until the end; anything else gives it back.
export function relieve(room, side, how, level, rng = random) {
  const seat = room.seats[side], s = room.state, lives = k => s?.sides[k] === 'human' && s.owner.includes(k);
  if (!s || finished(room) || !seat || !lives(side) || seat.kept === 'perm') throw new G.RuleError('wrongPhase');
  if (how !== 'temp' && how !== 'perm') { seat.robot = false; seat.kept = null; return []; }
  if (!room.seats.some((x, k) => k !== side && lives(k) && !x.robot)) throw new G.RuleError('wrongPhase');
  seat.robot = true; seat.kept = how;
  room.state = { ...s, levels: room.seats.map((_, k) => k === side ? level === 'easy' ? 'easy' : 'normal' : s.levels?.[k] ?? room.level) };
  return s.turn === side ? advance(room, rng, side) : [];
}
// Around a table a player may give up at any time, from their own phone.
export function surrender(room, side, rng = random) {
  const s = room.state, seat = room.seats[side];
  if (!s || finished(room) || s.sides[side] !== 'human' || seat.kept === 'perm') throw new G.RuleError('wrongPhase');
  const step = apply(room, { type: 'surrender', side }, rng);
  seat.robot = seat.quick = false; seat.kept = null; room.news = forget(room.news, side);
  return [step, ...advance(room, rng)];
}
// A robot plays for an absent player, from where they stopped, until they come back.
export function replace(room, rng = random) {
  if (!room.state || finished(room) || room.seats[room.state.turn].kind !== 'human') throw new G.RuleError('wrongPhase');
  const side = room.state.turn; room.seats[side].robot = true;
  return advance(room, rng, side);
}
// A move asked by one player. Returns the steps to show, or throws RuleError.
export function act(room, side, action, rng = random) {
  const s = room.state, a = clean(action);
  if (!s || finished(room)) throw new G.RuleError('wrongPhase');
  if (s.turn !== side || room.seats[side].robot) throw new G.RuleError('notYourTurn');
  if (a.type === 'autoSetup') {   // online, it only places this player's own armies
    if (s.phase !== 'setup') throw new G.RuleError('wrongPhase');
    room.seats[side].quick = true;
    return advance(room, rng);
  }
  return [apply(room, a, rng), ...advance(room, rng)];
}
