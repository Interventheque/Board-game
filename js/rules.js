// The rules of the game. No display code here: the same file can run in the
// browser and, later, on the server for the online version.
//
//   newGame(rng, sides)        -> state
//   play(state, action, rng)   -> { state, events }   (throws RuleError)
//
// The state is plain JSON. `rng` returns a number in [0, 1), like Math.random.
import { REGIONS, PROVINCES, LAND, SEA } from './map-data.js';

// There are always three sides, 0 Red, 1 Blue and 2. Each is 'human', 'bot' or
// 'neutral'. A neutral side only defends. The rules treat humans and bots alike.
export const CLASSIC = ['human', 'human', 'neutral'];
// Starting armies per side: classic Risk's 40 (two players) and 35 (three
// players) on 42 territories, scaled to 33 provinces.
const STARTING_ARMIES = { 2: 31, 3: 28 };
export const WILD = -1;
export const SYMBOLS = 3; // 0 legionary, 1 horseman, 2 catapult, 3 wild
const N = PROVINCES.length;

export const NEIGHBOURS = PROVINCES.map(() => []);
for (const [a, b] of [...LAND, ...SEA]) { NEIGHBOURS[a].push(b); NEIGHBOURS[b].push(a); }

export class RuleError extends Error {
  constructor(code) { super(code); this.code = code; }
}
const need = (ok, code) => { if (!ok) throw new RuleError(code); };
const die = rng => 1 + Math.floor(rng() * 6);
function shuffle(list, rng) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// Cards 0-32 show a province; 33 and 34 are wild.
export const card = id => id < N
  ? { id, province: id, symbol: id % 3 }
  : { id, province: WILD, symbol: SYMBOLS };

export function isSet(ids) {
  if (ids.length !== 3 || new Set(ids).size !== 3) return false;
  const s = ids.map(id => card(id).symbol);
  return s.includes(SYMBOLS) || new Set(s).size !== 2;
}
export function findSet(hand) {
  for (let a = 0; a < hand.length; a++)
    for (let b = a + 1; b < hand.length; b++)
      for (let c = b + 1; c < hand.length; c++)
        if (isSet([hand[a], hand[b], hand[c]])) return [hand[a], hand[b], hand[c]];
  return null;
}
// 4, 6, 8, 10, 12, 15, then 5 more each time.
export const setValue = traded => [4, 6, 8, 10, 12][traded] ?? 15 + 5 * (traded - 5);

export const owned = (s, player) => PROVINCES.map((_, p) => p).filter(p => s.owner[p] === player);
export const regionsHeld = (s, player) => REGIONS.map((_, r) => r)
  .filter(r => PROVINCES.every((p, i) => p.region !== r || s.owner[i] === player));
export function income(s, player) {
  const provinces = owned(s, player).length, regions = regionsHeld(s, player);
  const base = Math.max(3, Math.floor(provinces / 3));
  return { provinces, base, regions, total: regions.reduce((t, r) => t + REGIONS[r].bonus, base) };
}
export const isPlaying = (s, side) => s.sides[side] !== 'neutral' && s.owner.includes(side);
const nextSide = s => [1, 2].map(k => (s.turn + k) % 3).find(side => isPlaying(s, side));
const setupStep = s => s.sides.includes('neutral') ? { own: 2, neutral: 1 } : { own: 1, neutral: 0 };
// Provinces that armies can walk to through the player's own land and sea routes.
export function reachable(s, from) {
  const seen = new Set([from]), todo = [from];
  while (todo.length) for (const q of NEIGHBOURS[todo.pop()])
    if (!seen.has(q) && s.owner[q] === s.owner[from]) { seen.add(q); todo.push(q); }
  seen.delete(from);
  return [...seen];
}
export const targets = (s, from) => NEIGHBOURS[from].filter(q => s.owner[q] !== s.owner[from]);

export function newGame(rng = Math.random, sides = CLASSIC) {
  const owner = shuffle(PROVINCES.map((_, i) => i % 3), rng);
  const players = [0, 1, 2].filter(side => sides[side] !== 'neutral');
  need(players.length >= 2, 'badSides');
  const spare = STARTING_ARMIES[players.length] - N / 3;
  return {
    version: 1, sides: [...sides], phase: 'setup', turn: players[Math.floor(rng() * players.length)], round: 0,
    owner, armies: owner.map(() => 1),
    pool: [spare, spare, spare],            // armies still to place during setup
    step: setupStep({ sides }),             // left to place in this setup turn
    placed: [],                             // placements that can be taken back
    reinforcements: 0, cardBonusUsed: false,
    hands: [[], [], []], deck: shuffle([...Array(N + 2).keys()], rng), discard: [], trades: 0,
    conquered: false, spoils: false, occupy: null, winner: null,
  };
}

function startTurn(s, events) {
  const got = income(s, s.turn);
  Object.assign(s, { phase: 'reinforce', reinforcements: got.total, placed: [], conquered: false, cardBonusUsed: false, round: s.round + 1 });
  events.push({ type: 'turn', player: s.turn, income: got });
}
function endTurn(s, rng, events) {
  if (s.conquered) {
    if (!s.deck.length) s.deck = shuffle(s.discard.splice(0), rng);
    if (s.deck.length) { s.hands[s.turn].push(s.deck.pop()); events.push({ type: 'card', player: s.turn }); }
  }
  s.turn = nextSide(s);
  startTurn(s, events);
}
function nextSetup(s, events) {
  if (s.step.own || s.step.neutral) return;
  s.turn = nextSide(s); s.placed = [];
  if (s.pool[s.turn]) s.step = setupStep(s);
  else startTurn(s, events);
}
function rollOnce(s, from, to, dice, rng) {
  const roll = n => Array.from({ length: n }, () => die(rng)).sort((a, b) => b - a);
  const attack = roll(dice), defend = roll(Math.min(2, s.armies[to]));
  let lostA = 0, lostD = 0;
  for (let i = 0; i < Math.min(attack.length, defend.length); i++) attack[i] > defend[i] ? lostD++ : lostA++;
  s.armies[from] -= lostA; s.armies[to] -= lostD;
  return { attack, defend, lostA, lostD };
}
function moveIn(s, n) {
  const { from, to } = s.occupy;
  s.armies[from] -= n; s.armies[to] += n; s.occupy = null; s.phase = 'attack';
  // Cards taken from an eliminated player: with 6 or more, trade down to 4 at once.
  if (s.spoils && s.hands[s.turn].length >= 6) Object.assign(s, { phase: 'reinforce', placed: [] });
  s.spoils = false;
}

const ACTIONS = {
  // Setup: two armies of your own and one neutral army per turn, in any order.
  // Reinforce: `n` armies on one of your provinces.
  place(s, { p, n = 1 }, rng, events) {
    need(Number.isInteger(p) && p >= 0 && p < N, 'badProvince');
    need(Number.isInteger(n) && n > 0, 'badNumber');
    if (s.phase === 'setup') {
      need(n === 1, 'badNumber');
      const kind = s.owner[p] === s.turn ? 'own' : 'neutral';
      need(s.owner[p] === s.turn || s.sides[s.owner[p]] === 'neutral', 'notYours');
      need(s.step[kind] > 0, kind === 'own' ? 'placeNeutral' : 'placeOwn');
      s.step[kind]--; s.pool[s.owner[p]]--; s.armies[p]++; s.placed.push([p, 1]);
      events.push({ type: 'placed', p, n: 1 });
      return nextSetup(s, events);
    }
    need(s.phase === 'reinforce', 'wrongPhase');
    need(s.owner[p] === s.turn, 'notYours');
    need(s.hands[s.turn].length < 5, 'mustTrade');
    need(n <= s.reinforcements, 'badNumber');
    s.reinforcements -= n; s.armies[p] += n; s.placed.push([p, n]);
    events.push({ type: 'placed', p, n });
  },
  undo(s) {
    need(s.phase === 'setup' || s.phase === 'reinforce', 'wrongPhase');
    need(s.placed.length, 'nothingToUndo');
    const [p, n] = s.placed.pop();
    s.armies[p] -= n;
    if (s.phase === 'reinforce') s.reinforcements += n;
    else { s.pool[s.owner[p]]++; s.step[s.owner[p] === s.turn ? 'own' : 'neutral']++; }
  },
  // Place everything that is left at random, for a quick start.
  autoSetup(s, _, rng, events) {
    need(s.phase === 'setup', 'wrongPhase');
    for (let side = 0; side < 3; side++) {
      const mine = owned(s, side);
      while (s.pool[side] > 0) { s.armies[mine[Math.floor(rng() * mine.length)]]++; s.pool[side]--; }
    }
    s.step = { own: 0, neutral: 0 };
    // The player who placed first also plays first.
    startTurn(s, events);
  },
  // `bonus`: which province shown on the cards receives the 2 extra armies.
  trade(s, { cards, bonus }, rng, events) {
    need(s.phase === 'reinforce', 'wrongPhase');
    const hand = s.hands[s.turn];
    need(Array.isArray(cards) && cards.every(c => hand.includes(c)) && isSet(cards), 'badSet');
    const value = setValue(s.trades++);
    const mine = cards.map(c => card(c).province).filter(p => p !== WILD && s.owner[p] === s.turn);
    let extra = null;
    if (mine.length && !s.cardBonusUsed) {
      extra = mine.includes(bonus) ? bonus : mine[0];
      s.armies[extra] += 2; s.cardBonusUsed = true;
    }
    s.hands[s.turn] = hand.filter(c => !cards.includes(c));
    s.discard.push(...cards); s.reinforcements += value;
    events.push({ type: 'traded', player: s.turn, value, extra });
  },
  endReinforce(s) {
    need(s.phase === 'reinforce', 'wrongPhase');
    need(s.hands[s.turn].length < 5, 'mustTrade');
    need(s.reinforcements === 0, 'armiesLeft');
    s.phase = 'attack'; s.placed = [];
  },
  // `all`: keep rolling with the most dice until the province falls or one army is left.
  attack(s, { from, to, dice, all = false }, rng, events) {
    need(s.phase === 'attack', 'wrongPhase');
    need(s.owner[from] === s.turn, 'notYours');
    need(NEIGHBOURS[from].includes(to) && s.owner[to] !== s.turn, 'badTarget');
    need(s.armies[from] >= 2, 'needTwo');
    const most = () => Math.min(3, s.armies[from] - 1);
    if (all) dice = most();
    need(Number.isInteger(dice) && dice >= 1 && dice <= most(), 'badDice');
    const defender = s.owner[to];
    const battle = { type: 'battle', from, to, defender, rolls: 0, lostA: 0, lostD: 0, conquered: false };
    do {
      if (all) dice = most();
      const r = rollOnce(s, from, to, dice, rng);
      Object.assign(battle, { attack: r.attack, defend: r.defend, rolls: battle.rolls + 1, lostA: battle.lostA + r.lostA, lostD: battle.lostD + r.lostD });
    } while (all && s.armies[to] > 0 && s.armies[from] > 1);
    events.push(battle);
    if (s.armies[to] > 0) return;
    battle.conquered = true; s.conquered = true; s.owner[to] = s.turn;
    s.occupy = { from, to, min: dice, max: s.armies[from] - 1 };
    s.phase = 'occupy';
    if (s.sides[defender] !== 'neutral' && !s.owner.includes(defender)) {
      s.hands[s.turn].push(...s.hands[defender].splice(0)); s.spoils = true;
      events.push({ type: 'eliminated', player: defender, by: s.turn });
    }
    if (nextSide(s) === undefined) {
      s.spoils = false;
      moveIn(s, s.occupy.min); s.phase = 'over'; s.winner = s.turn;
      events.push({ type: 'win', player: s.turn });
    } else if (s.occupy.min === s.occupy.max) moveIn(s, s.occupy.min);
  },
  occupy(s, { n }) {
    need(s.phase === 'occupy', 'wrongPhase');
    need(Number.isInteger(n) && n >= s.occupy.min && n <= s.occupy.max, 'badNumber');
    moveIn(s, n);
  },
  endAttack(s) {
    need(s.phase === 'attack', 'wrongPhase');
    s.phase = 'fortify';
  },
  fortify(s, { from, to, n }, rng, events) {
    need(s.phase === 'fortify', 'wrongPhase');
    need(s.owner[from] === s.turn, 'notYours');
    need(reachable(s, from).includes(to), 'notConnected');
    need(Number.isInteger(n) && n >= 1 && n < s.armies[from], 'badNumber');
    s.armies[from] -= n; s.armies[to] += n;
    events.push({ type: 'moved', from, to, n });
    endTurn(s, rng, events);
  },
  endTurn(s, _, rng, events) {
    need(s.phase === 'fortify', 'wrongPhase');
    endTurn(s, rng, events);
  },
};

export function play(state, action, rng = Math.random) {
  need(Object.hasOwn(ACTIONS, action?.type), 'unknownAction');
  const next = structuredClone(state), events = [];
  ACTIONS[action.type](next, action, rng, events);
  return { state: next, events };
}
