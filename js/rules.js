// The rules of the game. No display code here: the same file can run in the
// browser and, later, on the server for the online version.
//
//   newGame(rng, options)      -> state     (see newGame below)
//   play(state, action, rng)   -> { state, events }   (throws RuleError)
//
// The state is plain JSON. `rng` returns a number in [0, 1), like Math.random.
import { MAPS, mapId, mapOf } from './maps.js';

// There are three sides, 0 Red, 1 Blue and 2, or four. Each is 'human', 'bot' or
// 'neutral'. A neutral side only defends. The rules treat humans and bots alike.
export const NOBODY = -1;
export const CLASSIC = ['human', 'human', 'neutral'];
// Starting armies per side: classic Risk's 40 (two players), 35 (three)
// and 30 (four) on 42 territories, scaled to 33 provinces.
const STARTING_ARMIES = { 2: 31, 3: 28, 4: 24 };
// The sides of a game, in the order they play: 0, 1, 2, and 3 when there are four.
export const sidesOf = s => s.sides.map((_, side) => side);
const after = s => s.sides.map((_, k) => (s.turn + k + 1) % s.sides.length);   // from the next side round to this one
export const WILD = -1;
export const SYMBOLS = 3; // 0 legionary, 1 horseman, 2 catapult, 3 wild
const N = MAPS.rome.PROVINCES.length;   // the same on every map

// For each province, those it can attack.
export const neighbours = s => mapOf(s).NEIGHBOURS;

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

// Two kinds of card game, chosen when a game starts:
//   'soldiers' - each card shows 1 or 2 soldiers; trade any cards by their total.
//   'sets'     - the 1993 rules: sets of three symbols, with rising values.
// Cards 0-32 show a province; 33 and 34 are wild and exist only in 'sets'.
export const cardGame = s => s.cards ?? 'sets';
export const card = id => id < N
  ? { id, province: id, symbol: id % 3, soldiers: id % 3 === 2 ? 2 : 1 }
  : { id, province: WILD, symbol: SYMBOLS, soldiers: 0 };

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

// Armies for a total of 2 to 10 soldiers. More than 10 still gives 30.
export const SOLDIER_TABLE = { 2: 2, 3: 4, 4: 7, 5: 10, 6: 13, 7: 17, 8: 21, 9: 25, 10: 30 };
export const soldiers = ids => ids.reduce((t, id) => t + card(id).soldiers, 0);
export const tradeValue = (s, ids) => cardGame(s) === 'sets'
  ? (isSet(ids) ? setValue(s.trades) : 0)
  : SOLDIER_TABLE[Math.min(10, soldiers(ids))] ?? 0;
export const mustTrade = s => cardGame(s) === 'sets' && s.hands[s.turn].length >= 5;

export const owned = (s, player) => s.owner.map((_, p) => p).filter(p => s.owner[p] === player);
export const regionsHeld = (s, player) => mapOf(s).IN.map((_, r) => r).filter(r => mapOf(s).IN[r].every(p => s.owner[p] === player));
export function income(s, player) {
  const provinces = owned(s, player).length, regions = regionsHeld(s, player);
  const base = Math.max(3, Math.floor(provinces / 3));
  return { provinces, base, regions, total: regions.reduce((t, r) => t + mapOf(s).REGIONS[r].bonus, base) };
}
// Regions this side held at the end of its last turn and has lost since.
export const broken = (s, side) => (s.held?.[side] ?? []).filter(r => !regionsHeld(s, side).includes(r));
export const isPlaying = (s, side) => s.sides[side] !== 'neutral' && s.owner.includes(side);
const nextSide = s => after(s).slice(0, -1).find(side => isPlaying(s, side));
// whole: sides that place all their armies in one turn, because they share a phone and would pass it at every army.
const setupStep = s => {
  const neutral = s.sides.indexOf('neutral');
  if (s.whole?.includes(s.turn)) return { own: s.pool[s.turn], neutral: neutral < 0 ? 0 : Math.min(s.pool[neutral], Math.ceil(s.pool[s.turn] / 2)) };
  return neutral < 0 || s.quit?.length ? { own: 1, neutral: 0 } : { own: 2, neutral: 1 };
};
export function placeWhole(s, sides) {
  const next = { ...s, first: s.first ?? s.turn, whole: [...new Set([...(s.whole ?? []), ...sides])] };
  return s.phase === 'setup' && sides.includes(s.turn) && !s.whole?.includes(s.turn) ? { ...next, step: setupStep(next) } : next;
}
// Provinces that armies can walk to through the player's own land and sea routes.
export function reachable(s, from) {
  const seen = new Set([from]), todo = [from];
  while (todo.length) for (const q of neighbours(s)[todo.pop()])
    if (!seen.has(q) && s.owner[q] === s.owner[from]) { seen.add(q); todo.push(q); }
  seen.delete(from);
  return [...seen];
}
export const canGoBack = s => s.phase === 'fortify' || s.phase === 'attack' && s.placed.length > 0;
// The largest number of armies sure to be left in `from` after one more roll against `to`.
export const mostKept = (s, from, to) => s.armies[from] - Math.min(2, s.armies[to], s.armies[from] - 1);
export const targets = (s, from) => neighbours(s)[from].filter(q => s.owner[q] !== s.owner[from]);

// Options:
//   sides  who plays each side, see CLASSIC; three or four of them
//   cards  'soldiers' or 'sets'
//   map    'rome' or 'china', see maps.js
//   levels how well each robot plays: 'easy', 'normal' or 'hard'. Only bot.js reads it.
// The map starts empty. The first action is 'deal'.
// Who begins: everyone rolls one die and the highest wins; those who tie for it roll again.
export function rollOff(players, rng) {
  const rolls = [];
  for (let left = players; left.length > 1;) {
    const roll = left.map(side => [side, die(rng)]), top = Math.max(...roll.map(r => r[1]));
    rolls.push(roll); left = roll.filter(r => r[1] === top).map(r => r[0]);
    if (left.length === 1) return { first: left[0], rolls };
  }
  return { first: players[0], rolls };
}
export function newGame(rng = Math.random, { sides = CLASSIC, cards = 'soldiers', levels = [], map } = {}) {
  need(sides.length === 3 || sides.length === 4, 'badSides');
  const players = sidesOf({ sides }).filter(side => sides[side] !== 'neutral');
  need(players.length >= 2, 'badSides');
  const spare = STARTING_ARMIES[players.length] - Math.floor(N / sides.length), each = value => sides.map(() => value), none = () => sides.map(() => []);
  const { first, rolls } = rollOff(players, rng);
  return {
    version: 1, map: mapId(map), sides: [...sides], cards, levels: sides.map((kind, i) => kind === 'bot' ? levels[i] ?? 'normal' : null), phase: 'deal', turn: first, first, round: 0, opening: rolls,
    owner: Array(N).fill(NOBODY), armies: Array(N).fill(0),
    held: none(),                           // regions of each side at the end of its last turn
    pool: each(spare),                      // armies still to place during setup
    step: setupStep({ sides }),             // left to place in this setup turn
    placed: [],                             // placements that can be taken back
    reinforcements: 0, cardBonusUsed: false,
    hands: none(), deck: shuffle([...Array(cards === 'sets' ? N + 2 : N).keys()], rng), discard: [], trades: 0,
    conquered: false, spoils: false, occupy: null, winner: null,
  };
}

function startTurn(s, events) {
  const got = income(s, s.turn);
  Object.assign(s, { phase: 'reinforce', reinforcements: got.total, placed: [], conquered: false, cardBonusUsed: false, round: s.round + 1 });
  events.push({ type: 'turn', player: s.turn, income: got });
}
// One card per turn, as soon as the first province falls.
function drawCard(s, rng, events) {
  if (!s.deck.length) s.deck = shuffle(s.discard.splice(0), rng);
  if (s.deck.length) { s.hands[s.turn].push(s.deck.pop()); events.push({ type: 'card', player: s.turn }); }
}
function endTurn(s, events) {
  (s.held ??= s.sides.map(() => []))[s.turn] = regionsHeld(s, s.turn);
  s.turn = nextSide(s);
  startTurn(s, events);
}
function nextSetup(s, events) {
  if (s.step.own || s.step.neutral) return;
  s.placed = [];
  const next = after(s).find(side => isPlaying(s, side) && s.pool[side] > 0);
  s.turn = next ?? (isPlaying(s, s.first) ? s.first : nextSide(s));
  if (next !== undefined) s.step = setupStep(s);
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
  if (s.spoils && cardGame(s) === 'sets' && s.hands[s.turn].length >= 6) Object.assign(s, { phase: 'reinforce', placed: [] });
  s.spoils = false;
}

const ACTIONS = {
  // Give the same number of provinces to each side at random, with one army on each. With four sides one is left over:
  // it goes to the last to play, who then has one army less to place.
  deal(s, _, rng) {
    need(s.phase === 'deal', 'wrongPhase');
    const n = s.sides.length, left = N % n;
    s.owner = shuffle(s.owner.map((_, p) => p < N - left ? p % n : (s.turn + n - 1 - (N - 1 - p)) % n), rng);
    s.armies = s.owner.map(() => 1);
    if (left) s.pool = s.pool.map((spare, side) => spare - (owned(s, side).length - Math.floor(N / n)));
    s.phase = 'setup'; s.step = setupStep(s);
  },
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
    need(!mustTrade(s), 'mustTrade');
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
    for (const side of sidesOf(s)) {
      const mine = owned(s, side);
      while (s.pool[side] > 0) { s.armies[mine[Math.floor(rng() * mine.length)]]++; s.pool[side]--; }
    }
    s.step = { own: 0, neutral: 0 };
    // The player who placed first also plays first.
    startTurn(s, events);
  },
  // `bonus` ('sets' only): which province shown on the cards receives the 2 extra armies.
  trade(s, { cards, bonus }, rng, events) {
    need(s.phase === 'reinforce', 'wrongPhase');
    const hand = s.hands[s.turn];
    need(Array.isArray(cards) && new Set(cards).size === cards.length && cards.every(c => hand.includes(c)), 'badSet');
    const value = tradeValue(s, cards);
    need(value > 0, 'badSet');
    s.trades++;
    const mine = cards.map(c => card(c).province).filter(p => p !== WILD && s.owner[p] === s.turn);
    let extra = null;
    if (cardGame(s) === 'sets' && mine.length && !s.cardBonusUsed) {
      extra = mine.includes(bonus) ? bonus : mine[0];
      s.armies[extra] += 2; s.cardBonusUsed = true;
    }
    s.hands[s.turn] = hand.filter(c => !cards.includes(c));
    s.discard.push(...cards); s.reinforcements += value;
    events.push({ type: 'traded', player: s.turn, value, extra });
  },
  endReinforce(s) {
    need(s.phase === 'reinforce', 'wrongPhase');
    need(!mustTrade(s), 'mustTrade');
    need(s.reinforcements === 0, 'armiesLeft');
    s.phase = 'attack';   // s.placed stays until the first attack, for `back`
  },
  // Return to the step before: from the last move to the attacks, or from the attacks to the
  // armies just placed as long as nobody has been attacked.
  back(s) {
    need(canGoBack(s), 'wrongPhase');
    s.phase = s.phase === 'fortify' ? 'attack' : 'reinforce';
  },
  // all: roll on until one side is done. floor: with all, stop as soon as fewer armies than this are left in the attacking province.
  // keep: with all, stop before a roll that could leave fewer armies than this in the attacking province.
  attack(s, { from, to, dice, all = false, floor = 2, keep = 1 }, rng, events) {
    need(s.phase === 'attack', 'wrongPhase');
    need(s.owner[from] === s.turn, 'notYours');
    need(neighbours(s)[from].includes(to) && s.owner[to] !== s.turn, 'badTarget');
    need(s.armies[from] >= 2, 'needTwo');
    const most = () => Math.min(3, s.armies[from] - 1);
    need(Number.isInteger(floor) && Number.isInteger(keep), 'badNumber');
    if (all) { dice = most(); need(keep <= mostKept(s, from, to), 'badKeep'); }
    need(Number.isInteger(dice) && dice >= 1 && dice <= most(), 'badDice');
    const defender = s.owner[to]; s.placed = [];
    const battle = { type: 'battle', from, to, defender, rolls: 0, lostA: 0, lostD: 0, conquered: false, history: [] };
    do {
      if (all) dice = most();
      const r = rollOnce(s, from, to, dice, rng);
      battle.history.push(r);
      Object.assign(battle, { attack: r.attack, defend: r.defend, rolls: battle.rolls + 1, lostA: battle.lostA + r.lostA, lostD: battle.lostD + r.lostD });
    } while (all && s.armies[to] > 0 && s.armies[from] >= Math.max(2, floor) && keep <= mostKept(s, from, to));
    events.push(battle);
    if (s.armies[to] > 0) return;
    battle.conquered = true; s.owner[to] = s.turn;
    if (!s.conquered && nextSide(s) !== undefined) drawCard(s, rng, events);
    s.conquered = true;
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
    endTurn(s, events);
  },
  endTurn(s, _, rng, events) {
    need(s.phase === 'fortify', 'wrongPhase');
    endTurn(s, events);
  },
  // One side gives up, on anybody's turn. Its armies stay where they are and only defend, like the Neutres.
  // The last side still playing wins.
  surrender(s, { side }, rng, events) {
    need(s.phase !== 'deal' && s.phase !== 'over' && isPlaying(s, side), 'wrongPhase');
    const mine = s.turn === side, left = sidesOf(s).filter(k => k !== side && isPlaying(s, k));
    if (s.occupy && (mine || left.length === 1)) moveIn(s, s.occupy.min);
    for (const land = owned(s, side); s.phase === 'setup' && s.pool[side] > 0; s.pool[side]--) s.armies[land[Math.floor(rng() * land.length)]]++;
    s.sides[side] = 'neutral'; (s.quit ??= []).push(side);
    s.discard.push(...s.hands[side].splice(0)); if (s.held) s.held[side] = [];
    events.push({ type: 'surrendered', player: side });
    if (left.length === 1) {
      Object.assign(s, { phase: 'over', winner: left[0], turn: left[0], spoils: false });
      events.push({ type: 'win', player: left[0] });
    } else if (mine && s.phase === 'setup') { s.step = { own: 0, neutral: 0 }; nextSetup(s, events); }
    else if (mine) { s.spoils = false; s.turn = nextSide(s); startTurn(s, events); }
  },
};

export function play(state, action, rng = Math.random) {
  need(Object.hasOwn(ACTIONS, action?.type), 'unknownAction');
  const next = structuredClone(state), events = [];
  ACTIONS[action.type](next, action, rng, events);
  return { state: next, events };
}
