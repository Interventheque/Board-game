// Display and touch controls for one shared screen. Every move goes through
// play() in rules.js; this file never changes the game state itself.
import { setWorld, look as lookOf, W, REGIONS, PROVINCES, SEA, SHAPES, REGION_SHAPES, TURNED, SIGNS, TABLE_SIGNS, TINT, EDGE, PLAIN, ROBOTS, labelAt } from './world.js';
import { MAPS, mapId, gameOf } from './maps.js';
import * as G from './rules.js';
import { botMove } from './bot.js';
import * as scene from './scene.js';
import { sound, setSound, setMusic, setVolumes, FAMILIES } from './sound.js';
import { STEPS, level } from './volume.js';
import { blank, record, luck } from './stats.js';
import { add, forget, digest } from './news.js';
import { learn, offer, seen } from './tutorial.js';
import { tableGuide } from './table-guide.js';
import './no-zoom.js';
import * as zoom from './zoom.js';
import * as online from './online.js';
import * as offline from './offline.js';
import { throwDice } from './flat-dice.js';
import { sendDice } from './dice.js';
import { diceTable, spots, seatPoint, edgeNear } from './dice-table.js';

const $ = id => document.getElementById(id);
const SAVE = 'spqr-partie-1';
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const many = (n, one, more = one + 's') => `${n} ${n > 1 ? more : one}`;
const armies = n => many(n, 'armée');
const random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
const name = p => PROVINCES[p].name;

// A campaign: start, path (provinces to take, in order), leave (armies left behind in each), floor (stop with fewer), running, stopping.
let plan = null, planTimer = 0;
let held = null, lookAt = null;   // who held each region at the last drawing; region being looked at
let s = null, hidden = new Set(), wish = { map: 'rome', cards: 'soldiers', sides: G.CLASSIC, levels: ['normal', 'normal', 'normal', 'normal'] }, typed = ['', '', '', ''], names = [...MAPS.rome.plain];
let stats = blank();   // counts for the victory screen
let botTimer = 0, fast = false, news = [];   // news: conquests since each player's last turn, see news.js
let calm = 0;   // until then the main button ignores a second tap: the step has just changed
let keep = 1;   // "Jusqu'au bout": armies to keep in the attacking province
let from = null, to = null, amount = 1, step = 1, battle = null, note = '';
const COLOURS = ['rouge', 'bleu', 'blanc', 'vert'];
const sides = () => G.sidesOf(s);
const isBot = side => s.sides[side] === 'bot';
// Online, `net` is the connection and this device plays only one side. See online.js.
let net = null;
const away = side => isBot(side) || !!net && (side !== net.side || !!net.robots[side]);   // played by a robot or on another device
const auto = side => isBot(side) || !!net?.robots[side];   // a robot, or one filling in for an absent player
// At a table, one device shows only the map, and each player holds a phone. See the table section below.
const isBoard = () => !!net?.isBoard, isPhone = () => !!net?.table && net.side >= 0 && !isBoard();
const me = () => net && !isBoard() ? net.side : s.turn;
const beaten = () => net && !isBoard() ? !here(s.winner) : isBot(s.winner) && people().length === 1;
const pace = side => motion * (net?.inbox.length > 6 || fast && away(side) ? .3 : 1);
const people = () => sides().filter(side => s.sides[side] === 'human');
const who = side => s.sides[side] === 'neutral' ? 'Neutres' : names[side];

const PROBLEMS = {
  badKeep: 'Pas assez d’armées pour en garder autant.', badSet: 'Ces cartes ne s’échangent pas.',
  notYours: 'Cette province n’est pas à vous.', placeNeutral: 'Il reste l’armée neutre à placer.',
  placeOwn: 'Touchez une de vos provinces.', mustTrade: 'Échangez d’abord vos cartes.',
  armiesLeft: 'Placez d’abord toutes vos armées.', needTwo: 'Il faut au moins 2 armées ici.', badTarget: 'Cette province n’est pas voisine.',
  notConnected: 'Ces provinces ne sont pas reliées.', badNumber: 'Il ne reste plus d’armées à placer.', notYourTurn: 'Ce n’est pas votre tour.',
};
const SIGN = ['ronds rouges', 'carrés bleus', 'losanges blancs', 'pentagones verts'];
const PHASES = { deal: 'Distribution', setup: 'Placement', reinforce: 'Renforts', attack: 'Attaque', occupy: 'Conquête', fortify: 'Fortification', over: 'Victoire' };

// ---------- settings: animation speed, 0 turns them off
const SPEEDS = [[1, 'Normales'], [.5, 'Rapides'], [0, 'Coupées']], OPTIONS = 'spqr-reglages';
let motion = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1, loud = 100, music = 0, volumes = Object.fromEntries(Object.keys(FAMILIES).map(k => [k, 100])), busy = false, marched = '', inAir = null;
try { const o = JSON.parse(localStorage.getItem(OPTIONS)); motion = o?.motion ?? motion; loud = level(o?.loud); music = o?.music === true ? 100 : level(o?.music, 0);
  for (const k in FAMILIES) volumes[k] = level(o?.volumes?.[k] ?? !o?.muted?.includes(k)); } catch {}   // muted: how it was kept when a family was only on or off
setVolumes(volumes);
// halt: a campaign stops by itself when few armies are left. Off unless someone asks for it: on the iPad of the table for everyone (tableHalt), then on each phone for its own player.
let halt = false, tableHalt = false;
try { const o = JSON.parse(localStorage.getItem(OPTIONS)); halt = o?.halt === true; tableHalt = o?.tableHalt === true; } catch {}
const lowest = n => halt ? Math.max(2, Math.min(5, n - 1)) : 2;
function setHalt(on) { halt = on; if (plan && !plan.running) { plan.floor = lowest(s.armies[plan.start]); draw(false); } keepOptions(); }
const sendPace = () => net.send({ t: 'allure', v: motion, d: defence, c: halt });
const keepOptions = () => { try { localStorage.setItem(OPTIONS, JSON.stringify({ motion: isPhone() ? ownMotion : motion, loud, music, volumes, wish, typed, places, quarter, turning, defence, hints, taught, halt, tableHalt })); } catch {} };
function setLoud(value) {
  loud = value; setSound(isPhone() ? 0 : loud);   // around a table, only the board is heard
}
const setBusy = on => { busy = on; document.body.classList.toggle('busy', on); };
function stopScene() { opening = ''; duel = heard = ruled = defendNow = null; felt?.clear(); clearTimeout(planTimer); plan = trail = null; scene.cancel(); setBusy(false); marched = ''; }

// ---------- playing a move
function save(state = s) { if (net) return; try { localStorage.setItem(SAVE, JSON.stringify({ s: state, names, news, stats })); } catch {} }
function load() {
  try { const d = JSON.parse(localStorage.getItem(SAVE)); if (d?.s?.version === 1 && d.s.phase !== 'over') { d.s.map = mapId(d.s.map); d.names = MAPS[d.s.map].plain.map((name, i) => !d.names[i] || d.names[i] === ['Rouge', 'Bleu', 'Blanc'][i] ? name : d.names[i]); return d; } } catch {}
  return null;
}
function move(action) {
  if (busy) return false;
  lookAt = null;
  let result;
  try { result = G.play(s, action, random); } catch (e) {
    if (!(e instanceof G.RuleError)) throw e;
    note = PROBLEMS[e.code] ?? 'Ce coup n’est pas permis.'; draw(); return false;
  }
  // Online the server plays the move, and the result comes back in the inbox.
  if (net) { if (!net.play(action) && action.type === 'place' && later.length < 40) later.push(action); return false; }
  return show(result, action.type);
}
// Only the greatest event of a move is heard: the end of the game, then a whole region, then a province.
let greatest = '';
function greatestOf({ state, events }) {
  const gone = events.filter(e => e.type === 'eliminated').map(e => e.player);
  if (state.phase === 'over' || (net ? gone.includes(net.side) : gone.some(p => s.sides[p] === 'human') && !people().some(p => state.owner.includes(p)))) return 'end';
  return G.regionsHeld(state, s.turn).length > G.regionsHeld(s, s.turn).length ? 'region' : 'province';
}
function show(result, type) {
  greatest = greatestOf(result);
  const fight = result.events.find(e => e.type === 'battle');
  for (const e of result.events) record(stats, e, s.turn, s.round);
  if (type === 'undo') sound('unplace');
  const hands = !!fight && byHand(fight, result.auto);
  if (!fight || !motion && !hands) { settle(result, fight); if (fight) zoom.reveal([fight.from, fight.to].map(p => PROVINCES[p])); return true; }
  // The move is already saved; the screen catches up when the scene ends.
  save(result.state); setBusy(true); note = `${name(fight.from)} attaque ${name(fight.to)}.`; battle = null; from = fight.from; to = fight.to; draw();
  const pair = `${s.turn}/${fight.from}/${fight.to}/${scene.machineFor(fight.from, fight.to, s.armies[fight.from])}`, attacker = s.turn;
  const now = s, before = s.armies; field = {};
  trail = fight.conquered && !plan && carriesOn(result.state, fight.to) ? fight.to : null;
  // The piece walks up while the dice are thrown, and strikes once they are compared.
  const gate = hands ? throwBoth(fight) : null;
  (hands ? motion ? Promise.resolve() : gate : zoom.reveal([fight.from, fight.to].map(p => PROVINCES[p]))).then(() => s === now && busy && (motion ? scene.playBattle(fight, attacker, before, {
    keep: trail !== null || !!plan?.running && plan.path.at(-1) !== fight.to && !plan.stopping,
    gate, roll: net?.table && !hands ? (...a) => throwLong(fight, ...a) : null, pace: () => pace(attacker) * (plan?.running ? .7 : 1), colour: side => TINT[side], march: marched !== pair,
    dice: (roll, rolling) => { if (isBoard() && felt) return; $('act').hidden = false; $('act').innerHTML = `<h3>${name(fight.from)} contre ${name(fight.to)}</h3>` + diceRow({ ...fight, ...roll, rolls: 1 }, rolling && !net?.table, !!net?.table);
      if (isPhone() && !rolling) { battle = { ...fight, ...roll, rolls: 1, conquered: false }; draw(false); } },
    count: (p, n) => { showToken(p, s.owner[p], n); bump(p); if (isPhone()) { field[p] = n; drawPhone(); } }, loss: lossMark, sound: n => { if (n !== 'dice' || !net?.table) sound(n); }, shake, province: greatest === 'province', gone: p => $('t' + p).classList.add('gone'),
  }) : true)).then(done => { felt?.fade(); field = {}; if (!done) return; marched = pair; setBusy(false); settle(result); });
  return true;
}
// The first conquest of a turn earns a card. It flies into the pack without holding up the game.
async function joinPack(player) {
  if (!motion) return;
  const pack = isBoard() ? edgeOf(player) : isPhone() ? $('hold') : away(player) ? $('scores').children[player] : $('cards');
  if (isPhone() && !here(player)) return;
  inAir = player; draw(false); sound('card');
  await scene.playCard(pack, () => pace(player));
  inAir = null; draw(false);
  if (s.turn === player && !isBoard()) (away(player) ? $('scores').children[player] : pack).animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }], 280);
}
function settle(result, fight) {
  const before = s, moving = isMove(); s = result.state; note = ''; if (before.phase === 'setup' && s.phase === 'reinforce') news = [];
  if (s.turn !== before.turn && before.phase !== 'setup' && isPhone() && before.turn === net.side && hints && !taught.includes(net.side)) {
    taught = [...taught, net.side]; if ([net.side, ...net.held].every(side => taught.includes(side))) { hints = false; taught = []; }
    keepOptions();
  }
  if (s.turn !== before.turn) { marched = ''; keep = 1; ghost = null; }
  if (s.turn !== before.turn || s.phase !== before.phase && s.phase !== 'occupy' && before.phase !== 'occupy' && !(moving && s.phase === 'fortify')) from = to = battle = null;   // the tokens keep showing a last move while it is played
  if (s.phase === 'reinforce' && !s.reinforcements && before.reinforcements) { settled = performance.now(); extra = null; }
  if (s.phase !== before.phase || s.turn !== before.turn) { stepSince = shownSeq; ghost = null; }
  if (s.phase !== before.phase || s.turn !== before.turn) calm = performance.now() + 700;
  let turn = null, drew = null, won = null, out = false, known = false;   // known: the board already showed this army
  if (s.turn !== before.turn || s.phase !== before.phase) ahead = new Map();
  for (const e of result.events) {
    if (e.type === 'battle') { battle = e; onBattle(e, e === fight, scene.machineFor(e.from, e.to, before.armies[e.from])); add(news, e, before.turn, s.sides); }
    if (e.type === 'turn') turn = e;
    if (e.type === 'card') drew = e.player;
    if (e.type === 'win') won = e.player;
    if (e.type === 'placed') { const n = (ahead.get(e.p) ?? 0) - e.n; if (n >= 0) known = true; else sound('place'); n > 0 ? ahead.set(e.p, n) : ahead.delete(e.p); }
    if (e.type === 'traded') note = `+${armies(e.value)}${e.extra !== null ? `, et 2 en ${name(e.extra)}` : ''}.`;
    if (e.type === 'eliminated' && s.sides[e.player] === 'human' && !people().some(side => s.owner.includes(side))) out = true;
    if (e.type === 'eliminated') note = `${who(e.player)} n’a plus de province.`;
    if (e.type === 'surrendered') {
      note = `${names[e.player]} se rend. Ses armées deviennent des Neutres.`; if (s.phase !== 'over' && !people().some(side => s.owner.includes(side))) out = true;
      if (isBoard()) { notice = note; clearTimeout(noticeTimer); noticeTimer = setTimeout(() => { notice = ''; if (net) draw(false); }, 7000); }
    }
  }
  if (s.turn !== before.turn) news = forget(news, before.turn);
  if (s.phase === 'over') { from = to = battle = null; note = ''; }
  if (s.phase === 'occupy') amount = isBot(s.turn) ? botMove(s).n : away(s.turn) ? s.occupy.min : s.occupy.max;
  draw();
  save();
  if (isBoard() && (before.phase === 'fortify' || before.phase === 'occupy') && s.armies.some((n, p) => n !== before.armies[p])) sound('place');
  if (!known) s.armies.forEach((n, p) => n !== before.armies[p] && bump(p));
  if (drew !== null && won === null) joinPack(drew);
  if (won !== null) { showWin(); sound(beaten() ? 'defeat' : 'victory', W.kingdoms && s.winner); } else if (out || net && result.events.some(e => e.type === 'eliminated' && e.player === net.side)) showOut(); else if (turn && !away(turn.player) && !isPhone()) showTurn(turn);
  if (plan && s.turn !== before.turn) { plan = null; scene.release(); draw(); }
  if (plan?.running) planTimer = setTimeout(goOn, motion ? 120 * motion : 550);
}
// ---------- a campaign: the attacks of a chosen way, one after the other, each an ordinary move
const planEnd = (way = plan) => way.path.at(-1) ?? way.start;
const planNext = (way = plan) => way.running ? [] : G.targets({ ...s, owner: s.owner.map((o, p) => way.path.includes(p) ? s.turn : o) }, planEnd(way));
function planCampaign() {
  const first = to; plan = { start: from, path: first === null ? [] : [first], leave: 1, floor: lowest(s.armies[from]), running: false, stopping: false };
  to = battle = null; note = ''; draw();
}
// With a target chosen, touching a province beyond it goes on from there: the way becomes a campaign by itself.
// A province beside both goes on too; touching the last one again starts it all.
const beyond = () => s.phase === 'attack' && !plan && from !== null && to !== null && s.armies[from] > 2 && s.owner[to] !== s.turn ? planNext({ start: from, path: [to] }) : [];
// Such a way with a single province left is an ordinary attack again.
function shorten() {
  if (!plan.bySteps || plan.path.length > 1) return;
  from = plan.start; to = plan.path[0] ?? null; plan = null;
}
function planTap(p) {
  if (p === null) return;
  const i = plan.path.indexOf(p);
  if (i >= 0 && i === plan.path.length - 1) return launch();   // the last province touched once more, a double tap too: go
  if (i >= 0) plan.path.length = i + 1;           // an earlier one: the way ends there again
  else if (p === plan.start) plan.path = [];
  else if (planNext().includes(p)) plan.path.push(p);
  else note = s.owner[p] === s.turn ? 'Cette province est déjà à vous.' : `${name(p)} ne touche pas à ${name(planEnd())}.`;
  shorten(); draw();
}
function launch() { if (!busy && plan.path.length) { plan.running = true; plan.taken = 0; note = ''; goOn(); } }
function goOn() {
  if (!plan?.running || busy) return;
  const stop = text => { plan = null; scene.release(); note = text; draw(); };
  if (s.phase === 'occupy') {
    const o = s.occupy, n = Math.max(o.min, Math.min(o.max, s.armies[o.from] - plan.leave));
    plan.path.shift(); plan.start = o.to; plan.taken++;
    move({ type: 'occupy', n }); return;
  }
  const taken = `${many(plan.taken, 'province')} ${plan.taken > 1 ? 'conquises' : 'conquise'}.`, here = s.armies[plan.start];
  if (!plan.path.length) { from = s.phase === 'attack' && here > 1 && G.targets(s, plan.start).length ? plan.start : null; to = null; given = true; return stop(`Campagne réussie : ${taken}`); }
  from = plan.start; to = null;
  if (s.phase !== 'attack') { from = null; return stop(`Campagne arrêtée : il faut échanger des cartes. ${taken}`); }
  if (plan.stopping) return stop(`Campagne arrêtée. ${taken}`);
  if (here < plan.floor || here < 2) { if (here < 2) from = null; return stop(`Campagne arrêtée : il reste ${armies(here)} en ${name(plan.start)}. ${taken}`); }
  to = plan.path[0];
  move({ type: 'attack', from, to, all: true, floor: plan.floor });
}
function drawPlan(way) {
  const layer = $('plan'); if (!way) { layer.innerHTML = ''; $('stops').innerHTML = ''; return; }
  const stops = [way.start, ...way.path];
  layer.innerHTML = stops.slice(1).map((p, i) => {
    const A = PROVINCES[stops[i]], B = PROVINCES[p], d = Math.hypot(B.x - A.x, B.y - A.y), u = [(B.x - A.x) / d, (B.y - A.y) / d], bend = d * .12, c = [(A.x + B.x) / 2 + u[1] * bend, (A.y + B.y) / 2 - u[0] * bend];
    const v = (() => { const n = Math.hypot(B.x - c[0], B.y - c[1]); return [(B.x - c[0]) / n, (B.y - c[1]) / n]; })(), tip = [B.x - v[0] * 9.5, B.y - v[1] * 9.5], base = [tip[0] - v[0] * 5.5, tip[1] - v[1] * 5.5];
    const line = `M${A.x} ${A.y}Q${c} ${base}`, head = `M${tip}L${base[0] - v[1] * 3.6} ${base[1] + v[0] * 3.6}L${base[0] + v[1] * 3.6} ${base[1] - v[0] * 3.6}Z`;
    return `<path d="${line}" class="edge"/><path d="${head}" class="edge"/><path d="${line}" class="line"/><path d="${head}" class="head"/>`;
  }).join('');
  $('stops').innerHTML = way.plain ? '' : way.path.map((p, i) => `<g transform="${beside(p, 8.5, -8.5)}"><circle r="4.6"/><text y="2.3">${i + 1 + (way.taken ?? 0)}</text></g>`).join('');
}
// ---------- computer players: one move at a time, slowly enough to follow
// A robot decides one attack at a time. When the next one starts from the province it just took, its piece
// stays on the map and goes on, as in a campaign. trail: the province where that piece waits.
let trail = null;
function carriesOn(state, at) {
  if (net) { const next = net.inbox.filter(x => x.type !== 'occupy')[0]?.events.find(e => e.type === 'battle'); return next?.from === at; }
  if (!isBot(state.turn) || state.turn !== s.turn) return false;
  const after = state.phase === 'occupy' ? G.play(state, botMove(state)).state : state;
  if (after.phase !== 'attack') return false;
  const next = botMove(after); return next.type === 'attack' && next.from === at;
}
// The piece that waits leaves when the next move is not the one it waited for.
function endTrail(type, start) { if (trail !== null && type !== 'occupy' && !(type === 'attack' && start === trail)) { trail = null; scene.release(); } }
function wakeBot() {
  clearTimeout(botTimer);
  if (net) return nextStep();
  if (!s || busy || dlg.open || hidden.size || s.phase === 'over' || s.phase === 'deal' || !isBot(s.turn)) return;
  botTimer = setTimeout(playBot, fast ? 90 : thinking());
}
const thinking = () => trail !== null ? 220 : ({ setup: 260, reinforce: 800, attack: battle ? (motion ? 650 : 1100) : 650, occupy: 700, fortify: 650 })[s.phase] ?? 0;
// ---------- online: show the moves that came from the server, one at a time
let later = [];   // armies tapped while the server was answering
function nextStep() {
  if (busy || dlg.open || hidden.size || opening) return;
  // A quick setup sends dozens of placements at once: show one in four, or slow devices fall behind.
  for (let n = 0; n < 3 && net.inbox.length > 6 && net.inbox[0].type === 'place' && net.inbox[1].type === 'place'; n++) net.inbox.shift();
  const step = net.inbox[0], from1 = net;
  if (!step) { if (handOver()) return; if (later.length && net.online && !net.waiting) { const a = later.shift(); if (!away(s.turn)) move(a); else later = []; } return; }
  const mine = step.by === net.side, robot = auto(step.by), hurry = fast || net.inbox.length > 40 || s.phase === 'setup' && net.inbox.length > 4;
  const go = () => {
    if (net !== from1 || net.inbox[0] !== step) return;
    net.inbox.shift(); shownSeq = step.seq;
    if (step.type === 'deal') return showDeal(() => show(step, step.type));
    const won = s.phase === 'occupy' && mine ? s.occupy : null, asked = stepSince, wants = next; next = [];
    show(step, step.type);
    if (won && s.phase === 'attack' && !plan) attackFrom(won);
    if (ending) return goToEnd();
    if (early.length && !(s.phase === 'reinforce' && s.reinforcements)) { const list = early; early = []; for (const p of list) touch(p, shownSeq); }
    // Touches that answered a question count for what follows it. The board may still show the question when the next ones are made.
    if (!plan && !away(s.turn) && (won && s.phase === 'attack' || wants.length)) {
      stepSince = asked;
      for (const p of wants) if (p !== from || to !== null) tap(p);
    }
  };
  const fight = step.events.find(e => e.type === 'battle'); endTrail(fight ? 'attack' : step.type, fight?.from);
  if (fight && !mine && (from !== fight.from || to !== fight.to)) {
    botTimer = setTimeout(() => {
      battle = null; from = fight.from; to = fight.to; note = `${name(from)} attaque ${name(to)}.`; draw(false);
      botTimer = setTimeout(go, hurry ? 60 : motion ? 200 : 850);
    }, robot && !hurry ? thinking() : 0);
  } else botTimer = setTimeout(go, mine ? 0 : hurry ? s.phase === 'setup' ? 25 : 60 : robot ? thinking() : 120);
}
const NET = {
  open, esc, guide: done => tableGuide(ui, done, { rules: () => learn(ui, done) }), close: () => dlg.close(), badge: side => badge(side), choice: () => ({ cards: wish.cards, map: wish.map }), colours: COLOURS,
  world: useWorld,
  enter(game) { stopScene(); if (isPhone()) motion = ownMotion; net = game; ghost = aimed = null; later = []; step = 1; clearTimeout(botTimer); },
  found: () => { if (dlg.open && dlg.querySelector('.players')) { keepNames(); showStart(); } },
  leave() { if (isPhone()) motion = ownMotion; net = null; ghost = aimed = null; $('seats').hidden = true; later = []; stopScene(); const old = load(); s = old?.s ?? G.newGame(random, { map: wish.map }); if (old) names = old.names; fresh(); draw(); showStart(); },
  steps: () => { if (isPhone() && dlg.open && !locked && net.inbox.some(x => x.events.some(e => e.type === 'battle' && here(e.defender)))) dlg.close(); nextStep(); },
  shared(side, yes) { open(yes ? `<h2>Téléphone partagé</h2><p>${esc(who(side))} joue maintenant aussi sur ce téléphone. Il vous dira quand le lui passer.</p><div class="row"><button class="gold" data-do="close">Compris</button></div>`
    : `<h2>Pas encore</h2><p>Le téléphone de ${esc(who(side))} semble encore connecté. Fermez le jeu dessus, ou réessayez dans une minute.</p><div class="row"><button class="gold" data-do="close">Fermer</button></div>`); },
  seat: (side, picture) => picture ? showSeat(side, picture) : dlg.open && dlg.querySelector(`.seat[data-side="${side}"]`) && dlg.close(),
  places: done => { dlg.close(); askPlaces(done); },
  present: () => { if (s && net.robots[net.side] && plan) { endPlan(); plan = null; } if (isBoard()) sendPace(); },
  touch, skip: () => scene.skip(), rolled: at => { if (at === shownSeq) heard?.(); }, judged: (at, k = 0) => { verdict = { at, k }; ruled?.(); },
  pace: (v, d, c) => { if (!isPhone()) return; motion = v; defence = d ?? 5; if (c !== tableHalt) { tableHalt = c; setHalt(c); } },
  aim: m => { aimed = m; aimAt = m.at; allAtOnce = m.amount > 1; if (!m.plan && performance.now() - touched < 450) { clearTimeout(aimLater); aimLater = setTimeout(() => net && draw(false), 460); return; } if (net.started && !busy) draw(false); },
  waiting: () => !!s && away(s.turn) && !isBot(s.turn) && s.phase !== 'over',
  status: () => { if (net?.started && !busy) draw(); },
  // A campaign whose move got lost on the way would wait for ever, so it ends here.
  steady() { if (!busy && !net.inbox.length && endPlan()) note = 'Campagne arrêtée : la connexion a été coupée.'; NET.status(); },
  refused(code) { later = []; ending = null; endPlan(); note = PROBLEMS[code] ?? 'Ce coup n’est pas permis.'; draw(); },
  snapshot(m) {
    stopScene(); fresh(); later = []; next = []; early = []; ending = null; fast = false; shownSeq = m.seq; ahead = new Map(); aimAt = -1; stepSince = 0; ghost = null; $('seats').hidden = true;
    s = m.state; choosing = false; useWorld(); names = m.seats.map(x => x.name); stats = m.stats; news = m.news ?? [];
    if (dlg.open) dlg.close();
    // Someone who arrives just after the deal still sees the dice and the deal.
    const seen = net.dealt; net.dealt = true;   // the phone passed to another player has already shown the deal
    if (!seen && s.phase === 'setup' && s.armies.every(n => n === 1)) {
      net.inbox.unshift({ seq: m.seq, by: s.turn, type: 'deal', state: s, events: [] });
      s = { ...s, phase: 'deal', owner: s.owner.map(() => G.NOBODY), armies: s.armies.map(() => 0) };
    }
    if (m.back) note = 'Un robot a joué pendant votre absence.';
    draw(); if (s.phase === 'deal') showFirst();
    if (s.phase === 'over') showWin();
    else if (s.phase !== 'deal' && !isBoard() && !s.owner.includes(net.side)) showOut();
    else if (s.phase === 'reinforce' && !away(s.turn) && !isPhone() && !s.placed.length) showTurn({ player: s.turn, income: G.income(s, s.turn) });
  },
};
function endPlan() {
  if (!plan?.running) return false;
  clearTimeout(planTimer); plan = null; from = to = null; scene.release(); return true;
}
function fresh() { trail = held = lookAt = null; from = to = battle = null; note = ''; hidden = new Set(); }
function playBot() {
  const a = botMove(s); endTrail(a.type, a.from);
  // Show who attacks whom before the dice are rolled.
  if (a.type === 'attack' && (from !== a.from || to !== a.to)) {
    battle = null; from = a.from; to = a.to; note = `${name(a.from)} attaque ${name(a.to)}.`; draw(false);
    botTimer = setTimeout(() => move(a), fast ? 60 : motion ? 200 : 850); return;
  }
  if (a.type === 'fortify') note = '';
  move(a);
}
function onBattle(b, marks, machine) {
  if (b.conquered) { from = b.to; to = null; if (s.phase === 'occupy') from = b.from; }
  else if (s.armies[b.from] < 2) { to = null; }
  if (!marks) return;
  sound('dice'); sound({ catapulte: 'smash', galere: 'ignite' }[machine] ?? 'fight'); if (b.conquered && greatest === 'province') sound('conquest');
  if (b.lostA) lossMark(b.from, b.lostA);
  if (b.lostD) lossMark(b.to, b.lostD);
}

// ---------- map
const map = $('map');
const token = (side, n) => {
  const a = `fill="url(#g${side})" stroke="${W.rim ?? EDGE[side]}" stroke-width="1.1"`;
  const shape = side === 0 ? `<circle r="7.6" ${a}/>` : side === 1 ? `<rect x="-7" y="-7" width="14" height="14" rx="2" ${a}/>` : side === 2 ? `<path d="M0-9.8L9.8 0 0 9.8-9.8 0Z" ${a}/>` : `<path d="M0-9.700 9.400-2.700 6.200 7.900H-6.200L-9.400-2.700Z" stroke-linejoin="round" ${a}/>`;
  return shape + (n === undefined ? '' : `<text y="3.1" fill="${EDGE[side]}">${n}</text>`);
};
const badge = side => `<svg viewBox="-10.6 -10.6 21.2 21.2" aria-hidden="true">${token(side)}</svg>`;
// The music of the map while a game is open; around a table, only the board plays it.
const playMusic = () => setMusic(music && !choosing && !isPhone() && s ? gameOf(s.map) : null, music);
// The browser tab: the platform while one chooses, then the game being played.
let choosing = true;
function tab() {
  const L = lookOf(s?.map ?? 'rome'), icon = document.querySelector('link[rel=icon]'), to = choosing ? 'img/tab.png' : L.folder + 'icon.png';
  document.title = choosing ? 'Jeux de société' : L.name;
  if (icon.getAttribute('href') !== to) icon.setAttribute('href', to);
  playMusic();
}
// The screen follows the map of the game shown: its board, its colours and its words.
function useWorld(id = s.map) {
  document.body.dataset.map = gameOf(id); tab();
  if (!setWorld(id)) return;
  document.querySelector('.spqr').textContent = W.title;
  held = lookAt = facing = null; buildMap(); scene.prepare(); zoom.fitTo(W.view, W.table);
}
function buildMap() {
  const F = W.folder, grad = W.colours.map(([light, c, dark], i) => `<radialGradient id="g${i}" cx=".35" cy=".28" r=".95"><stop offset="0" stop-color="${light}"/><stop offset=".55" stop-color="${c}"/><stop offset="1" stop-color="${dark}"/></radialGradient>`).join('');
  const label = (p, i) => `<text class="nm" id="n${i}" transform="translate(${p.x + labelAt(p)[0]} ${p.y + labelAt(p)[1]})">${p.name}</text>`;
  map.setAttribute('aria-label', W.aria);
  map.innerHTML = `<defs>${grad}</defs><g id="world"><image href="${F}around.jpg" x="-190" y="-56" width="760" height="420" preserveAspectRatio="none"/><g class="beyond"><image href="${F}around.jpg" x="-190" y="-56" width="760" height="420" preserveAspectRatio="none" transform="matrix(1 0 0 -1.6 0 -145.6)"/><image href="${F}around.jpg" x="-190" y="-56" width="760" height="420" preserveAspectRatio="none" transform="matrix(1 0 0 -1.6 0 946.4)"/></g><image href="${W.relief}" x="-50" width="500" height="300" preserveAspectRatio="none"/>${W.under}`
    + REGIONS.map((_, k) => `<path class="hold" id="h${k}" d="${REGION_SHAPES[k]}"/>`).join('')
    + PROVINCES.map((p, i) => `<path class="p" id="p${i}" data-p="${i}" d="${SHAPES[i]}"/>`).join('')
    + `<g id="spill" pointer-events="none"></g><g pointer-events="none">${W.over}</g>`
    + SEA.map(([a, b], i) => {
      const A = PROVINCES[a], B = PROVINCES[b], d = Math.hypot(B.x - A.x, B.y - A.y), k = 9 / d;
      const x1 = A.x + (B.x - A.x) * k, y1 = A.y + (B.y - A.y) * k, x2 = B.x - (B.x - A.x) * k, y2 = B.y - (B.y - A.y) * k;
      return `<path class="route" id="r${i}" d="M${x1} ${y1}Q${(x1 + x2) / 2 + (y2 - y1) * .13} ${(y1 + y2) / 2 - (x2 - x1) * .13} ${x2} ${y2}"/>`;
    }).join('')
    + REGIONS.map((r, k) => `<g class="shield" id="s${k}" transform="translate(${SIGNS[k]}) scale(${W.signSize})"><g>${W.sign(r)}</g></g>`).join('')
    + '<g id="plan" pointer-events="none"></g>' + PROVINCES.map(label).join('') + PROVINCES.map((p, i) => `<g class="t" id="t${i}" transform="translate(${p.x} ${p.y})"></g>`).join('') + '<g id="stops" pointer-events="none"></g><g id="fx" pointer-events="none"></g></g>';
}
function showToken(p, side, n) {
  const t = $('t' + p), key = `${side}/${n}`;
  if (t.dataset.key === key) return;
  t.dataset.key = key; t.innerHTML = `<g>${side < 0 ? '<circle r="5.5" class="free"/>' : token(side, n)}</g>`;
}
function bump(p) { const t = $('t' + p); t.classList.remove('bump'); void t.getBoundingClientRect(); t.classList.add('bump'); }
function shake(p) { $('t' + p).firstChild.animate([0, -2.2, 2, -1.5, 1, 0].map((x, i) => ({ transform: `translate(${x}px, ${i % 2 ? .8 : 0}px)` })), 380 * motion); }
function lossMark(p, n) {
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.setAttribute('transform', beside(p, 9, -6)); g.innerHTML = `<text class="loss">−${n}</text>`;
  $('fx').append(g); setTimeout(() => g.remove(), 1300);
}
// Around a table, attacks and the last move share one step: a province of one's own, then an enemy to attack or
// another province of one's own to move to. given: the game chose `from` after a conquest, nobody touched it yet.
let given = false;
const isMove = () => !!net?.table && s.phase === 'attack' && from !== null && to !== null && s.owner[to] === s.turn;
// What touching p chooses in that step, [from, to], or null when it means nothing.
function chosen(p) {
  const reach = (a, list) => a !== null && s.armies[a] > 1 && list(s, a).includes(p);
  if (s.owner[p] !== s.turn) return isMove() && reach(to, G.targets) ? [to, p] : reach(from, G.targets) ? [from, p] : null;
  if (p === from) return given ? [p, null] : [null, null];
  return !given && p !== to && (to === null || isMove()) && reach(from, G.reachable) ? [from, p] : [p, null];
}
const choices = () => from === null ? [] : s.phase === 'attack' ? (s.armies[from] > 1 ? G.targets(s, from) : [])
  : s.phase === 'fortify' ? (s.armies[from] > 1 ? G.reachable(s, from) : []) : [];

// Around a table hands rest on the screen: there, only a short touch of a fingertip counts.
let pressed = 0, holding = null;
map.addEventListener('pointerdown', e => { pressed = zoom.isPalm(e) ? -1e6 : performance.now(); hold(e); });
// Holding a fingertip on a province goes on placing armies there. A hand that rests touches in several places: that stops it.
const down = new Set();
function release() { clearTimeout(holding?.timer); holding = null; }
function hold(e) {
  if (e.isPrimary) down.clear();
  down.add(e.pointerId); release();
  if (!isBoard() || down.size > 1 || zoom.isPalm(e) || busy || !s || s.phase !== 'reinforce' || isBot(s.turn) || hidden.size) return;
  const p = provinceAt(e), me = holding = { x: e.clientX, y: e.clientY, n: 0 }; if (p === null || s.owner[p] !== s.turn) return release();
  const again = () => {
    if (holding !== me || !isBoard() || s.phase !== 'reinforce') return;
    const before = ahead.get(p) ?? 0; foresee(p); if ((ahead.get(p) ?? 0) === before) return;   // nothing left, or the phone is not ready
    me.n++; net.send({ t: 'touche', p, at: shownSeq }); me.timer = setTimeout(again, Math.max(70, 190 - me.n * 12));
  };
  me.timer = setTimeout(again, 420);
}
map.addEventListener('pointermove', e => { if (holding && (zoom.isPalm(e) || Math.hypot(e.clientX - holding.x, e.clientY - holding.y) > 14)) release(); });
let lastAt = -1e4, lastOn = null;   // the last touch on the board
let heldOn = false;   // the click that ends a long touch places nothing more
for (const end of ['pointerup', 'pointercancel']) addEventListener(end, e => { down.delete(e.pointerId); if (holding) { heldOn = holding.n > 0; release(); setTimeout(() => { heldOn = false; }, 60); } }, true);
map.addEventListener('contextmenu', e => { if (isBoard()) e.preventDefault(); });
function provinceAt(e) {
  const q = new DOMPoint(e.clientX, e.clientY).matrixTransform($('world').getScreenCTM().inverse());
  const near = PROVINCES.map((p, i) => [Math.hypot(p.x - q.x, p.y - q.y), i]).sort((a, b) => a[0] - b[0])[0];
  return near[0] < 10 ? near[1] : e.target.dataset?.p === undefined ? null : +e.target.dataset.p;
}
let clicked = -1e6;
map.addEventListener('click', e => {
  const since = performance.now() - clicked; clicked = performance.now(); if (since < 70) return;   // a finger that trembles, not a double tap
  if (heldOn || zoom.wasMoved() || isBoard() && performance.now() - pressed > 700) return;
  if (busy) { if (isBoard()) net.send({ t: 'passe' }); return scene.skip(); }
  if (!s || s.phase === 'over' || s.phase === 'deal' || hidden.size) return;
  const q = new DOMPoint(e.clientX, e.clientY).matrixTransform($('world').getScreenCTM().inverse());
  const shield = (isBoard() ? TABLE_SIGNS : SIGNS).findIndex(([x, y]) => Math.abs(q.x - x) < (W.signBox?.[0] ?? 13) && Math.abs(q.y - y) < (W.signBox?.[1] ?? 11.5));
  if (shield >= 0) return look(shield);
  if (lookAt !== null) { lookAt = null; note = ''; if (isBoard()) draw(false); }
  const p = provinceAt(e);
  if (isBoard()) {
    // A double touch attacks at once, however quick. Only a finger that bounces on the glass counts once.
    const now = performance.now(), bounce = p === lastOn && now - lastAt < 80; lastOn = p; lastAt = now;
    if (bounce && s.phase !== 'setup' && s.phase !== 'reinforce') return;
  }
  if (isBoard()) { if (!isBot(s.turn)) { net.send({ t: 'touche', p, at: shownSeq }); foresee(p); } } else tap(p);
});
// The board shows a touch at once, before the phone and the server have answered, and puts itself right if they disagree.
let ahead = new Map(), aheadTimer = 0, touched = -1e4, aimLater = 0, aimAt = -1, allAtOnce = false;   // ahead: armies placed by touch and not yet confirmed
function foresee(p) {
  // Not before that player's phone has said it is ready: a shared phone may still have to be passed.
  if (aimAt < stepSince || net.inbox.some(x => x.type !== 'place' || x.by !== s.turn) || waitingFor()) return;
  if (s.phase === 'setup' || s.phase === 'reinforce') {
    if (p === null) return;
    const mine = s.owner[p] === s.turn, sent = [...ahead].reduce((t, [q, n]) => t + (s.owner[q] === s.owner[p] ? n : 0), 0);
    const left = (s.phase === 'reinforce' ? mine && !G.mustTrade(s) ? s.reinforcements : 0 : mine ? s.step.own : s.sides[s.owner[p]] === 'neutral' ? s.step.neutral : 0) - sent;
    if (left <= 0) return;
    ahead.set(p, (ahead.get(p) ?? 0) + (s.phase === 'reinforce' && allAtOnce ? left : 1));
    showToken(p, s.owner[p], shown(p)); bump(p); sound('place');
    clearTimeout(aheadTimer); aheadTimer = setTimeout(() => { if (ahead.size) { ahead = new Map(); if (net) draw(false); } }, 4000);
  } else if ((s.phase === 'attack' || s.phase === 'fortify') && !ghost) {
    if (s.phase === 'attack' && p !== null) {
      const c = p === to && s.owner[p] !== s.turn || beyond().includes(p) ? null : chosen(p); if (!c) return;
      touched = performance.now(); battle = null; given = false; [from, to] = c; if (to !== null) amount = s.armies[from] - 1;
      return draw(false);
    }
    touched = performance.now(); battle = null;
    if (p !== null && from !== null && choices().includes(p)) { to = p; amount = s.armies[from] - 1; }
    else if (p !== null && p !== from && s.owner[p] === s.turn) { from = p; to = null; }
    else if (p === null || p === from) from = to = null;
    draw(false);
  }
}
// Touching a shield lights up the region and what is missing to hold it.
const viewer = () => net && !isBoard() ? net.side : isBot(s.turn) ? people()[0] : s.turn;
const listed = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0];
function look(k) {
  if (lookAt === k) { lookAt = null; note = ''; return draw(); }
  lookAt = k;
  const missing = PROVINCES.map((_, i) => i).filter(i => PROVINCES[i].region === k && s.owner[i] !== viewer());
  note = missing.length ? `${REGIONS[k].name} rapporte +${REGIONS[k].bonus} par tour. Il vous manque ${listed(missing.map(name))}.` : `${REGIONS[k].name} est à vous : +${REGIONS[k].bonus} à chaque tour.`;
  draw();
}
function tap(p) {
  if (away(s.turn)) return draw();
  note = '';
  if (s.phase === 'occupy' || plan?.running) return;
  if (plan) return planTap(p);
  if (p === null) { from = to = battle = null; return draw(); }
  if (s.phase === 'setup') return move({ type: 'place', p });
  if (s.phase === 'reinforce') return move({ type: 'place', p, n: Math.max(1, Math.min(step, s.reinforcements)) });
  if (isPhone() && s.phase === 'attack') return tapStep(p);
  if (p === to && s.phase === 'attack') return move({ type: 'attack', from, to, dice: diceNow() });   // the target once more, a double tap too: attack
  if (beyond().includes(p)) { planCampaign(); plan.bySteps = true; return planTap(p); }
  if (from !== null && choices().includes(p)) { to = p; battle = null; amount = s.armies[from] - 1; return draw(); }
  if (p === from) { from = to = battle = null; return draw(); }
  if (s.owner[p] === s.turn) {
    battle = null; from = p; to = null;
    if (s.armies[p] < 2) note = s.phase === 'attack' ? PROBLEMS.needTwo : 'Laissez au moins une armée ici.';
    else if (!choices().length) note = s.phase === 'attack' ? 'Aucun ennemi à côté.' : 'Cette province est isolée.';
    return draw();
  }
  note = from === null ? 'Choisissez une de vos provinces.' : s.phase === 'attack' ? PROBLEMS.badTarget : PROBLEMS.notConnected;
  draw();
}

// The same, around a table. Touching the chosen enemy once more throws the dice, with no button for it on the phone.
function tapStep(p) {
  if (p === to && s.owner[p] !== s.turn) return move({ type: 'attack', from, to, dice: diceNow() });
  if (beyond().includes(p)) { planCampaign(); plan.bySteps = true; return planTap(p); }
  const c = chosen(p);
  if (!c) { note = from === null ? 'Choisissez une de vos provinces.' : PROBLEMS.badTarget; return draw(); }
  [from, to] = c; given = false; battle = null;
  if (to !== null) amount = s.armies[from] - 1;
  else if (from !== null && s.armies[from] < 2) note = PROBLEMS.needTwo;
  draw();
}
// Ending the turn goes through the steps left by itself, with the last move if one is chosen.
let ending = null;
function finish() { ending = isMove() ? { from, to, n: amount } : {}; goToEnd(); }
function goToEnd() {
  if (!ending || away(s.turn)) { ending = null; return; }
  const { from, to, n } = ending;
  if (s.phase === 'reinforce' && !s.reinforcements) return move({ type: 'endReinforce' });
  if (s.phase === 'attack') return move({ type: 'endAttack' });
  ending = null;
  if (s.phase === 'fortify') move(to === undefined ? { type: 'endTurn' } : { type: 'fortify', from, to, n });
}

// ---------- around a table
// The board shows the map alone and sends every touch to the phone of the player to move. That phone
// decides, exactly as if its own map had been touched, and tells the board what is now chosen.
let shownSeq = -1, aimed = null, ghost = null;   // shownSeq: number of the position shown; aimed: a choice just received; ghost: the campaign path to draw
let ownMotion = motion;   // a phone follows the speed of the board, and takes its own back afterwards
// Where each side sits: 0 is the bottom of the board, then every eighth of a turn, with the clock. quarter: quarter turns of the map, with the clock.
let places = [2, 6, 0, 4], quarter = 0, defence = 5, turning = true;   // turning: the labels face the player to move, otherwise they stay straight with the map
try { const o = JSON.parse(localStorage.getItem(OPTIONS)); if (o?.places?.length >= 3 && new Set(o.places).size === o.places.length && o.places.every(k => k >= 0 && k < 8)) places = [...o.places, ...[4, 2, 6, 0].filter(k => !o.places.includes(k))].slice(0, 4); quarter = [1, 2, 3].includes(o?.quarter) ? o.quarter : 0; turning = o?.turning !== false; if ([5, 3, 0].includes(o?.defence)) defence = o.defence; } catch {}
const SPOT = [[50, 100], [0, 100], [0, 50], [0, 0], [50, 0], [100, 0], [100, 50], [100, 100]];   // in % of the screen
let facing = null, lastPlayer = 0, dressed = '', notice = '', noticeTimer = 0;   // notice: news shown on the board for a few seconds
const edgeOf = side => { const [x, y] = isBot(side) ? [50, 50] : SPOT[places[side]]; return { getBoundingClientRect: () => ({ left: innerWidth * x / 100, top: innerHeight * y / 100, width: 0, height: 0 }) }; };
// A small mark beside a token, as the reader of the labels sees it.
function beside(p, dx, dy) { return facing === null ? `translate(${PROVINCES[p].x + dx} ${PROVINCES[p].y + dy})` : `translate(${PROVINCES[p].x} ${PROVINCES[p].y}) rotate(${facing}) translate(${dx} ${dy})`; }
// Turns every number, name and shield toward the last person who had to play, the shorter way round.
function turnLabels() {
  if (!isBoard()) {
    if (facing === null) return;
    facing = null; map.querySelectorAll('.t, .nm, .shield').forEach(n => { n.style.transform = ''; });
    $('world').removeAttribute('transform'); zoom.flip(0); return;
  }
  if (s.sides[s.turn] === 'human' && !net.robots[s.turn] && s.phase !== 'over') lastPlayer = s.turn;
  if (s.sides[lastPlayer] !== 'human') lastPlayer = 0;
  const want = turning ? places[lastPlayer] * 45 - quarter * 90 : 0, now = facing ?? want, next = now + ((want - now) % 360 + 540) % 360 - 180;
  if (facing === next) return;
  facing = next;
  const names = TURNED[(next % 360 + 360) % 360];
  PROVINCES.forEach((p, i) => {
    const [dx, dy, k] = names?.[i] ?? [...labelAt(p), 1], here = `translate(${p.x}px, ${p.y}px) rotate(${next}deg)`;
    $('t' + i).style.transform = here; $('n' + i).style.transform = `${here} translate(${dx}px, ${dy}px) scale(${k})`;
  });
  TABLE_SIGNS.forEach(([x, y], k) => { $('s' + k).style.transform = `translate(${x}px, ${y}px) rotate(${next}deg) scale(${W.signSize})`; });
}
function turnMap() {
  quarter = (quarter + 1) % 4; keepOptions(); layMap();
  if (motion) map.animate([{ opacity: 0 }, { opacity: 1 }], 450 * motion);
}
function layMap() {
  const c = zoom.flip(quarter); felt?.clear(); felt = null; quarter ? $('world').setAttribute('transform', `rotate(${quarter * 90} ${c.x} ${c.y})`) : $('world').removeAttribute('transform');
  document.body.dataset.quarter = quarter; map.classList.add('still'); turnLabels(); void map.getBoundingClientRect(); map.classList.remove('still'); if (net?.started) draw(false);
}
// Asks each player in turn to touch where they sit.
function askPlaces(done) {
  const box = $('seats'), names = side => esc(net.seats[side]?.name ?? PLAIN[side]), players = [...net.seats.keys()].filter(side => net.seats[side].kind === 'human'), chosen = [];
  const show = () => {
    const side = players[chosen.length];
    box.innerHTML = `<div class="ask">${badge(side)}<b>${names(side)}</b><p>Touchez votre place<br>autour de l’iPad.</p></div>` + SPOT.map(([x, y], k) => {
      const taken = chosen.indexOf(k);
      return `<button data-place="${k}" style="left:${x}%;top:${y}%;--turn:${k * 45}deg;--side:${TINT[side]}" aria-label="Place ${k + 1}"${taken < 0 ? '' : ' disabled'}>${taken < 0 ? '' : badge(players[taken])}</button>`;
    }).join('');
  };
  box.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    chosen.push(+b.dataset.place); sound('place');
    if (chosen.length < players.length) return show();
    const spare = [0, 1, 2, 3, 4, 5, 6, 7].filter(k => !chosen.includes(k));
    places = [0, 1, 2, 3].map(side => players.includes(side) ? chosen[players.indexOf(side)] : spare.shift());
    box.hidden = true; keepOptions(); turnLabels(); done?.();
  };
  show(); box.hidden = false;
}
// A phone shared by two players goes from one to the other, with nobody's cards in sight.
function handOver() {
  if (!isPhone() || busy || !net.online || s.phase === 'over' || s.phase === 'deal' || s.turn === net.side || !net.held.includes(s.turn) || net.robots[s.turn]) return false;
  const side = s.turn;
  open(`<div class="pass">${badge(side)}<h2>Passez le téléphone à ${esc(who(side))}</h2><p>${esc(who(side))}, touchez le bouton quand vous l’avez en main.</p><div class="row"><button class="gold" data-do="mine" style="flex:1">C’est moi, ${esc(who(side))}</button></div></div>`, () => { if (net?.online) net.handTo(side); }, true);
  return true;
}
// Someone's battery is dead: they go on playing on this phone.
function showShare() {
  const others = people().filter(side => side !== net.side && !net.held.includes(side) && s.owner.includes(side));
  open(`<h2>Partager ce téléphone</h2><p>Si un joueur n’a plus de téléphone, il peut continuer sur le vôtre. Ses cartes restent cachées pendant votre tour. S’il rouvre le jeu sur son téléphone, il y reprend sa place.</p>
    <div class="row">${others.map(side => `<button data-with="${side}">Jouer aussi avec ${esc(who(side))}</button>`).join('')}<button data-do="back">Retour</button></div>`, d => d.with ? net.send({ t: 'partage', side: +d.with }) : showMenu());
}
// A touch on the board, received by the phone of the player to move.
let stepSince = 0;   // the position where this step of the turn began: a touch made on an older map says nothing about it
let extra = null, early = [];   // extra: the touch too many on the province placed last; early: touches made before the last army is confirmed
let next = [], settled = 0;   // next: provinces touched while the phone asks something that the touch answers; settled: when the last army was placed
function touch(p, seen) {
  if (ending || seen < stepSince || !isPhone() || !net.started || busy || away(s.turn) || hidden.size || s.phase === 'over' || s.phase === 'deal') return;
  if (dlg.open) { if (locked) return; dlg.close(); }
  if (p !== null && !PROVINCES[p]) return;
  // Going on with the next attack answers the question: the armies shown advance, all of them unless the player chose fewer.
  // The province they come from leaves it open, as with none left there it could not attack again.
  if (s.phase === 'occupy' && !plan) {
    if (p === null || p === s.occupy.from && !next.length && !net.waiting) return;
    next.push(p); move({ type: 'occupy', n: amount }); return;
  }
  // The last armies are on their way to the server: what is touched meanwhile is already about the attack.
  if (s.phase === 'reinforce' && s.reinforcements && !G.mustTrade(s) && later.length + (net.waiting ? 1 : 0) >= s.reinforcements) { if (early.length < 8) early.push(p); return; }
  // Everything is placed: touching a province that can attack goes on to the attacks. "Revenir aux renforts" undoes it.
  if (s.phase === 'reinforce' && !s.reinforcements && !G.mustTrade(s) && p !== null) {
    if (next.length || net.waiting) { next.push(p); return; }
    // One touch too many while placing is not an attack.
    if (p === s.placed.at(-1)?.[0] && performance.now() - settled < 900) { settled = performance.now(); extra = p; return; }
    // Unless an enemy beside it comes next: then it was the province that attacks.
    if (extra !== null && extra === s.placed.at(-1)?.[0] && s.armies[extra] > 1 && G.targets(s, extra).includes(p)) { next.push(extra, p); extra = null; move({ type: 'endReinforce' }); return; }
    if (s.owner[p] === s.turn && s.armies[p] > 1 && (G.targets(s, p).length || G.reachable(s, p).length)) { next.push(p); move({ type: 'endReinforce' }); return; }
    note = s.owner[p] !== s.turn ? 'Choisissez une de vos provinces.' : s.armies[p] < 2 ? PROBLEMS.needTwo : 'Cette province est isolée.'; return draw();
  }
  // "Un dernier déplacement ?": choosing a province and then an enemy beside it can only mean one more attack.
  if (s.phase === 'fortify' && p !== null) {
    if (next.length || net.waiting) { next.push(p); return; }
    if (from !== null && s.armies[from] > 1 && G.targets(s, from).includes(p)) { next.push(from, p); move({ type: 'back' }); return; }
  }
  tap(p);
}
const sendAim = () => { if (isPhone() && !busy && !away(s.turn)) net.aim({ at: shownSeq, from, to, given, amount: s.phase === 'reinforce' ? step : s.phase === 'setup' ? 1 : amount, plan: plan && { start: plan.start, path: plan.path, taken: plan.taken ?? 0, running: plan.running } }); };
// The one switch between the three looks: the ordinary screen, the board, a phone.
function dress() {
  const role = net?.started ? isBoard() ? 'board' : isPhone() ? 'phone' : '' : '';
  if (role !== dressed) {
    dressed = role; document.body.classList.remove('board', 'phone'); if (role) document.body.classList.add(role);
    $('tools').hidden = role !== 'board'; zoom.lock(role === 'board'); setSound(role === 'phone' ? 0 : loud); if (role !== 'phone') cover();
    if (role === 'board') layMap(); else { zoom.flip(0); $('say').hidden = true; }
    stayAwake();
  }
  turnLabels(); if (role) document.body.style.setProperty('--side', FRAME[role === 'phone' ? net.side : s.phase === 'over' ? s.winner : s.turn]);
  if (role === 'board') {
    // Messages and dice lie where the map is empty, facing the player to move.
    const land = new DOMPoint(...W.clear).matrixTransform($('world').getScreenCTM());
    for (const [k, v] of [['--x', `${land.x}px`], ['--y', `${land.y}px`], ['--turn', `${facing + quarter * 90}deg`]]) document.body.style.setProperty(k, v);
    const text = !net.online ? 'Connexion perdue. Nouvel essai…' : lookAt !== null ? note : waitingFor() ? `Le téléphone de ${who(s.turn)} n’est pas connecté.` : notice;
    const lost = text && net.online && lookAt === null && waitingFor(), key = `${text}/${lost}`;
    $('say').hidden = !text; if ($('say').dataset.key !== key) { $('say').dataset.key = key; $('say').textContent = text; if (lost) $('say').insertAdjacentHTML('beforeend', '<button id="back1">Afficher le code QR</button>'); }
  }
  if (role === 'phone') drawPhone(); else { $('hold').hidden = $('pad').hidden = true; drawnPad = ''; }
}
// ---------- a phone: one sentence, one big button and at most two small ones for each step
let more = false, wanted = 0, drawnPad = '';   // more: "Autres choix" is open; wanted: number of dice chosen there, 0 for the most
let duel = null;   // dice thrown on the phones: { fight, a, d: 'wait', 'roll' or 'done' for each side }
const here = side => side === net.side || net.held.includes(side);
const mostDice = () => Math.min(3, s.armies[from] - 1), diceNow = () => wanted ? Math.min(wanted, mostDice()) : mostDice();
const small = (...list) => `<div class="small">${list.filter(Boolean).map(([data, title, on]) => `<button ${data}${on === undefined ? '' : ` aria-pressed="${on}"`}>${title}</button>`).join('')}</div>`;
const large = (data, title, off) => `<button class="large gold" ${data} ${off ? 'disabled' : ''}>${title}</button>`;
const count1 = (data, value) => `<div class="count1"><button data-${data}="-1" aria-label="Moins">−</button><b>${value}</b><button data-${data}="1" aria-label="Plus">+</button></div>`;
// Choosing how many armies go: slide a finger, or touch − and +. The iPad shows both numbers change.
const limits = () => s.occupy ? [s.occupy.min, s.occupy.max] : [1, from === null ? 1 : s.armies[from] - 1];
const along = (v, [lo, hi] = limits()) => `calc(32px + (100% - 64px) * ${hi > lo ? (v - lo) / (hi - lo) : 1})`;
function slider() {
  const [lo, hi] = limits();
  return `<div class="pick"><button data-more="-1" aria-label="Moins" ${amount > lo ? '' : 'disabled'}>−</button><div class="slide" role="slider" tabindex="0" aria-label="Nombre d’armées" aria-valuemin="${lo}" aria-valuemax="${hi}" aria-valuenow="${amount}"><i class="rail"></i><i class="fill" style="width:${along(amount)}"></i>${hi - lo < 16 ? Array.from({ length: hi - lo + 1 }, (_, k) => `<i class="tick" style="left:${along(lo + k)}"></i>`).join('') : ''}<b style="left:${along(amount)}">${amount}</b></div><button data-more="1" aria-label="Plus" ${amount < hi ? '' : 'disabled'}>+</button></div>`;
}
const goText = () => s.phase === 'occupy' ? `Avancer avec ${amount}` : `Déplacer ${amount} et finir`;
let sliding = null;   // the slider under the finger: it is not drawn again before the finger leaves it
function slideTo(x) {
  const { box, width, left } = sliding, [lo, hi] = limits(), v = lo + Math.round(Math.max(0, Math.min(1, (x - left - 32) / (width - 64))) * (hi - lo));
  if (v === amount) return;
  amount = v; const knob = box.querySelector('b'), go = $('pad').querySelector('.large');
  knob.textContent = v; knob.style.left = box.querySelector('.fill').style.width = along(v); box.setAttribute('aria-valuenow', v);
  if (go) go.textContent = goText();
  sendAim();
}
$('pad').addEventListener('pointerdown', e => {
  const box = e.target.closest('.slide'); if (!box || busy || e.button || net?.waiting) return;
  const r = box.getBoundingClientRect(); sliding = { box, left: r.left, width: r.width, id: e.pointerId, seq: shownSeq };
  try { box.setPointerCapture(e.pointerId); } catch {}
  slideTo(e.clientX);
});
$('pad').addEventListener('pointermove', e => { if (sliding?.id === e.pointerId && sliding.seq === shownSeq) slideTo(e.clientX); });
for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) $('pad').addEventListener(end, e => { if (sliding?.id === e.pointerId) { sliding = null; draw(false); } });
$('pad').addEventListener('keydown', e => {
  const by = e.target.closest('.slide') && { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (!by || busy) return;
  e.preventDefault(); const [lo, hi] = limits(); amount = Math.max(lo, Math.min(hi, amount + by)); draw(false); $('pad').querySelector('.slide')?.focus();
});
const big = p => `<div><svg viewBox="-10.6 -10.6 21.2 21.2" aria-hidden="true" class="tok">${token(s.owner[p], shown(p))}</svg><b>${name(p)}</b></div>`;
const versus = (a, b, cancel) => `<div class="versus">${big(a)}<span><svg viewBox="0 0 60 24" aria-hidden="true"><path d="M2 12H44" stroke="#ffd24a" stroke-width="5" stroke-linecap="round"/><path d="M58 12 42 2v20z" fill="#ffd24a"/></svg>${cancel ? '<button data-pad="cancel" aria-label="Annuler">×</button>' : ''}</span>${b === null ? '<div class="none"><i>?</i><b>&nbsp;</b></div>' : big(b)}</div>`;
// Both throws under each other, highest against highest.
function throws(b) {
  const line = (list, side, won) => `<div>${list.map((n, i) => `<i class="${won(i) === null ? 'idle' : won(i) ? 'wins' : 'lose'}" style="background:${TINT[side]};color:${EDGE[side]}">${n}</i>`).join('')}</div>`;
  const A = b.attack, D = b.defend, wins = i => A[i] === undefined || D[i] === undefined ? null : A[i] > D[i];
  return `<div class="throws">${line(A, b.by ?? s.turn, wins)}${line(D, b.defender, i => wins(i) === null ? null : !wins(i))}</div>`;
}
function lossText(b) {
  const you = side => here(side) && !net.held.length, one = (side, n) => !n ? '' : you(side) ? `Vous perdez ${n}` : side === s.turn || s.sides[side] !== 'neutral' ? `${esc(who(side))} perd ${n}` : `Les Neutres perdent ${n}`;
  return [one(s.turn, b.lostA), one(b.defender, b.lostD)].filter(Boolean).join(', ');
}
const wideTitle = t => `<h2 class="wide">${t}</h2>`;   // a title that only a phone held sideways has room for
// What the phone shows now: { body, foot, hit }.
function padView() {
  const mine = !away(s.turn), me = net.side;
  if (s.phase === 'over') return { body: `<h2>${esc(who(s.winner))} domine ${W.realm}</h2>`, foot: large('data-pad="next"', 'Résumé') };
  if (s.phase === 'deal' || hidden.size) return { body: `<h2>${opening === 'roll' ? 'Qui commence ?' : here(s.turn) && !net.held.length ? 'Vous commencez !' : `${esc(who(s.turn))} commence !`}</h2><p>Regardez la carte.</p>` };
  if (duel) {
    const { fight, a, d } = duel, D = fight.defender, roll = (list, side) => `<div class="roll" data-throw="${list}" data-side="${side}"></div>`;
    if (here(D) && a !== 'mine') {
      if (d === 'wait') return { hit: true, body: `<h2 class="call">${net.held.length ? `${esc(who(D))}, défendez` : 'Défendez'} ${name(fight.to)} !</h2>${versus(fight.from, fight.to)}<p>Les dés partent seuls après ${defence} secondes.</p>`, foot: large('data-pad="defend"', `Lancer ${fight.defend.length > 1 ? `mes ${fight.defend.length} dés` : 'mon dé'}`) };
      return { hit: true, body: `<h2>Vous défendez ${name(fight.to)}</h2>${roll(fight.defend, D)}<p>&nbsp;</p>` };
    }
    if (mine) return { body: `<h2>Vous attaquez ${name(fight.to)}</h2>${roll(fight.attack, s.turn)}<p>${s.sides[D] === 'neutral' ? '&nbsp;' : a === 'mine' ? '&nbsp;' : `${esc(who(D))} lance ${fight.defend.length > 1 ? 'les siens' : 'le sien'}…`}</p>` };
  }
  if (s.quit?.includes(me)) return { body: `<h2>Vous avez déposé les armes</h2><p>${busy ? '&nbsp;' : esc(message())}</p>` };
  // The board gave this seat to a robot, for a while or until the end.
  if (net.kept[me] && s.owner.includes(me)) return net.kept[me] === 'temp'
    ? { body: `<h2>Un robot joue pour vous</h2><p>${busy ? '&nbsp;' : esc(message())}</p>`, foot: large('data-pad="mine"', 'Reprendre ma place') }
    : { body: `<h2>Un robot a pris votre place</h2><p>Il joue jusqu’à la fin de la partie.</p>` };
  const hurt = battle ? battle.defender === me || net.held.includes(battle.defender) : busy && to !== null && here(s.owner[to]);
  if (!mine) {
    if (waitingFor()) return { body: `<h2>${esc(who(s.turn))} n’est pas en ligne</h2><p>Son téléphone est peut-être verrouillé. Un robot peut prendre sa place : menu de l’iPad, Joueurs.</p>` };
    if (hurt && battle) return { hit: true, body: `<h2>${battle.conquered ? `${name(battle.to)} est perdue` : lossText(battle)}</h2>${throws(battle)}<p>${battle.rolls > 1 ? `${battle.rolls} lancers. ` : ''}${battle.conquered ? `${lossText(battle)}.` : busy ? '' : `Il en reste ${shown(battle.to)} en ${name(battle.to)}.`}</p>` };
    if (hurt) return { hit: true, body: `<h2 class="call">${esc(who(s.turn))} vous attaque</h2>${versus(from, to)}` };
    const doing = busy && from !== null && to !== null ? `${name(from)} attaque ${name(to)}.` : esc(message());
    return { body: `<h2>Au tour de ${esc(who(s.turn))}</h2><p>${doing}</p>`, foot: s.phase !== 'setup' && s.owner.includes(me) ? small(['data-pad="news"', 'Depuis votre dernier tour']) : '' };
  }
  if (ending) return { body: '<h2>Fin de votre tour</h2>' };
  const say = note && !busy ? `<p class="note">${esc(note)}</p>` : '';
  if (s.phase === 'setup') {
    const { own, neutral } = s.step, n = own || neutral;
    return { body: `${wideTitle('Placement du début')}<div class="num">${n}</div><h2>${own ? `${own > 1 ? 'armées' : 'armée'} à placer${neutral ? `,<br>et ${neutral} neutre${neutral > 1 ? 's' : ''}` : ''}` : `${neutral > 1 ? 'armées neutres' : 'armée neutre'}<br>à placer`}</h2>${say || `<p class="do">${own ? 'Touchez vos provinces sur la carte.' : 'Touchez une province neutre.'}</p>${s.step.own < s.pool[s.turn] ? `<p>Reste ${s.pool[s.turn]}.</p>` : ''}`}`,
      foot: small([`data-pad="undo" ${s.placed.length ? '' : 'disabled'}`, 'Annuler'], ['data-pad="next"', 'Placement rapide']) };
  }
  if (s.phase === 'reinforce') {
    if (G.mustTrade(s)) return { body: `<h2>Échangez d’abord vos cartes</h2>${say || '<p>Vous en avez 5 ou plus.</p>'}`, foot: large('data-pad="next"', 'Échanger des cartes') };
    const n = s.reinforcements, undo = [`data-pad="undo" ${s.placed.length ? '' : 'disabled'}`, 'Annuler'];
    return { body: n ? `${wideTitle('Vos renforts')}<div class="num">${n}</div><h2>${n > 1 ? 'armées' : 'armée'} à placer</h2>${say || `<p class="do">${n > 1 ? 'Touchez vos provinces sur la carte. Gardez le doigt pour en placer plusieurs.' : 'Touchez une de vos provinces sur la carte.'}</p>`}` : `<h2>Tout est placé</h2>${say || '<p class="do">Touchez une de vos provinces sur la carte.</p>'}`,
      foot: n ? small(undo) : small(undo, ['data-pad="next"', 'Finir mon tour']) };
  }
  if (plan) {
    const stops = [plan.start, ...plan.path], list = `<ol class="stops">${stops.map((p, i) => `<li>${i ? `<i>${i + (plan.taken ?? 0)}</i>` : badge(s.turn)}<b>${name(p)}</b><span>${armies(field[p] ?? shown(p))}</span></li>`).join('')}</ol>`;
    if (plan.running) return { body: `<h2>Campagne en cours</h2>${list}${battle ? throws(battle) : ''}`, foot: large('data-pad="next"', plan.stopping ? 'Arrêt après ce combat…' : 'Arrêter la campagne', plan.stopping) };
    if (more) return { body: `<h2>La campagne</h2><p>Armées à laisser dans chaque province</p>${count1('leave', plan.leave)}${halt ? `<p>Arrêter s’il en reste moins de</p>${count1('floor', plan.floor < 3 ? 'Jamais' : plan.floor)}` : ''}`, foot: '<button class="link" data-pad="more">Retour</button>' };
    return { body: `<h2>Votre campagne</h2>${list}${say || `<p class="do">${plan.path.length ? `Touchez encore ${name(planEnd())} pour tout lancer, ou la province suivante.` : 'Touchez la première cible sur la carte.'}</p>`}`,
      foot: small([`data-back="1" ${plan.path.length ? '' : 'disabled'}`, 'Effacer la dernière'], ['data-drop="1"', 'Annuler']) + '<button class="link" data-pad="more">Autres choix</button>' };   // the double touch on the iPad starts it
  }
  if (busy && from !== null && to !== null) return { body: `${wideTitle(`Attaque de ${name(to)}`)}${versus(from, to)}${battle ? throws(battle) : ''}` };
  if (s.phase === 'occupy') {
    return { low: true, body: `<h2 class="call">${name(s.occupy.to)} est à vous !</h2>${slider()}`, foot: large('data-pad="go"', goText()) };
  }
  if (s.phase === 'attack') {
    const last = battle ? `<p class="last">${lossText(battle)}.</p>${throws(battle)}` : '', end = G.canGoBack(s) && !battle ? small(['data-pad="back"', 'Revenir aux renforts'], ['data-pad="next"', 'Finir mon tour']) : large('data-pad="next"', 'Finir mon tour');   // not the big button before the first attack
    if (from === null) return { body: `<h2>À vous de jouer</h2>${last}${say || '<p class="do">Touchez une de vos provinces sur la carte.</p>'}`, foot: end };
    if (to === null) return { body: `${wideTitle('Quelle cible ?')}${versus(from, null, true)}${last}${say || '<p class="do">Touchez un ennemi pour l’attaquer, ou une de vos provinces pour y déplacer des armées.</p>'}`, foot: end };
    if (isMove()) return { low: true, body: `<h2>Dernier déplacement</h2>${slider()}`, foot: large('data-pad="next"', goText()) + '<button class="link" data-pad="cancel">Annuler</button>' };
    if (more) return { body: `${wideTitle('Autres choix')}<p>Nombre de dés par attaque</p><div class="small">${[1, 2, 3].map(n => `<button data-want="${n}" aria-pressed="${n === diceNow()}" ${n > mostDice() ? 'disabled' : ''}>${n}</button>`).join('')}</div><p>« Jusqu’au bout », en gardant au moins</p>${count1('keep', keeping())}`, foot: '<button class="link" data-pad="more">Retour</button>' };
    // The double touch on the iPad attacks once or starts a campaign: the phone only offers what it does not do.
    const fewer = diceNow() < mostDice();
    return { body: `${wideTitle(`Attaquer ${name(to)}`)}${versus(from, to, true)}${last}${say || (battle && !fewer ? '' : `<p class="do">Touchez encore ${name(to)} pour attaquer${fewer ? ` avec ${many(diceNow(), 'dé')}` : ''}${beyond().length && !battle ? ', ou la province suivante pour enchaîner' : ''}.</p>`)}`, foot: '<button class="large" data-dice="all">Jusqu’au bout</button><button class="link" data-pad="more">Autres choix</button>' };
  }
  const finish = large('data-pad="next"', 'Finir mon tour'), again = G.canGoBack(s) ? small(['data-pad="back"', 'Revenir aux attaques']) : '';
  if (from === null) return { body: `<h2>Un dernier déplacement ?</h2>${say || '<p class="do">Touchez la province de départ, puis celle d’arrivée.</p>'}`, foot: again + finish };
  if (to === null) return { body: `${wideTitle('Dernier déplacement')}${versus(from, null, true)}${say || '<p class="do">Touchez la province d’arrivée.</p>'}`, foot: again + finish };
  return { low: true, body: `<h2>Dernier déplacement</h2>${slider()}`, foot: large('data-pad="next"', goText()) + '<button class="link" data-pad="cancel">Annuler</button>' };
}
// During a player's first turn the phone says where the next touch goes: on the iPad, or on one of its own buttons.
let hints = true, taught = [];   // taught: the sides of this phone that have played a whole turn
try { const o = JSON.parse(localStorage.getItem(OPTIONS)); hints = o?.hints !== false; if (Array.isArray(o?.taught)) taught = o.taught; } catch {}
function hintNow() {
  if (!hints || taught.includes(net.side) || away(s.turn) || busy || duel || more || hidden.size || s.phase === 'over' || s.phase === 'deal') return null;
  if (s.phase === 'setup') return ['ipad', s.step.own ? 'Touchez une de vos provinces sur l’iPad : elle reçoit une armée.' : 'Touchez une province des Neutres sur l’iPad : elle reçoit une armée.'];
  if (s.phase === 'reinforce') return G.mustTrade(s) ? ['phone', 'Touchez « Échanger des cartes », ici.']
    : s.reinforcements ? ['ipad', `Touchez une de vos provinces sur l’iPad : elle reçoit une armée.${s.reinforcements > 1 ? ' Gardez le doigt dessus pour en placer plusieurs.' : ''}`]
    : ['ipad', 'Touchez une de vos provinces sur l’iPad, pour attaquer ou déplacer des armées.'];
  if (plan) return plan.running ? null : plan.path.length ? ['ipad', `Touchez encore ${name(planEnd())} sur l’iPad pour tout lancer, ou ajoutez la province suivante.`] : ['ipad', 'Touchez sur l’iPad les provinces à prendre, dans l’ordre.'];
  if (s.phase === 'occupy') return ['phone', 'Glissez le rond doré, puis touchez « Avancer ». Ou touchez la prochaine province sur l’iPad.'];
  if (s.phase === 'attack') return from === null ? ['ipad', 'Touchez sur l’iPad une de vos provinces d’au moins 2 armées. Pour arrêter : « Finir mon tour », ici.']
    : to === null ? ['ipad', 'Touchez sur l’iPad un ennemi voisin pour l’attaquer, ou une autre de vos provinces pour y déplacer des armées.']
    : isMove() ? ['phone', 'Glissez le rond doré pour choisir le nombre, puis touchez « Déplacer et finir ».']
    : ['ipad', `Touchez encore ${name(to)} sur l’iPad pour attaquer${beyond().length ? ', ou la province suivante pour enchaîner' : ''}.`];
  return from === null ? ['phone', 'Rien à déplacer ? Touchez « Finir mon tour », ici. Sinon, touchez sur l’iPad la province de départ.']
    : to === null ? ['ipad', 'Touchez sur l’iPad la province d’arrivée.'] : ['phone', 'Choisissez le nombre, puis touchez « Déplacer et finir », ici.'];
}
const HINT_ICON = { ipad: '<rect x="3" y="8" width="34" height="25" rx="3.500"/><path d="M8 13h24v15H8z" class="glass"/>', phone: '<rect x="11" y="3" width="18" height="34" rx="3.500"/><path d="M14 8h12v23H14z" class="glass"/>' };
const hintBox = h => h ? `<div class="where" data-on="${h[0]}"><svg viewBox="0 0 40 40" aria-hidden="true">${HINT_ICON[h[0]]}</svg><span>${h[1]}</span><button data-pad="hints" aria-label="Ne plus afficher les indices">×</button></div>` : '';
function drawPhone() {
  if (s.phase !== 'attack' || to === null && !plan) more = false;
  if (to === null || s.phase !== 'attack') wanted = 0;
  const v = padView(), hint = hintNow(), mine = !away(s.turn), early = s.phase === 'deal' || s.phase === 'setup' || s.phase === 'over' || hidden.size > 0;
  document.body.classList.toggle('lit', s.phase !== 'over' && (mine || !!v.hit)); document.body.dataset.side = net.side;
  const lost = !net.online ? 'Connexion perdue. Nouvel essai…' : !net.board ? 'L’iPad de la carte n’est pas connecté.' : '';
  const html = `<header><button data-pad="scores" aria-label="Voir les scores">${badge(net.side)}<b>${esc(names[net.side])}</b></button><button data-pad="menu" aria-label="Menu">${$('menu').innerHTML}</button></header>${lost ? `<p class="lost">${lost}</p>` : ''}<div class="mid${hint ? ' told' : ''}${v.low ? ' low' : ''}">${v.body}${hintBox(hint)}</div>${v.foot ? `<div class="foot${hint?.[0] === 'phone' ? ' here' : ''}">${v.foot}</div>` : ''}`;
  // Written again only when something changed, so that a button never vanishes under a finger.
  if (sliding && (sliding.seq !== shownSeq || !v.low)) sliding = null;
  if (html !== drawnPad && !sliding) {
    drawnPad = html; $('pad').innerHTML = html;
    const box = $('pad').querySelector('[data-throw]');
    if (box) { const values = box.dataset.throw.split(',').map(Number), side = +box.dataset.side, key = `${shownSeq}/${side}`, first = thrown !== key; thrown = key; sendOff(box, values, side, first); }
  }
  $('pad').hidden = false;
  const hand = s.hands[net.side], n = hand.length - (inAir === net.side ? 1 : 0);
  $('hold').hidden = early || !n; $('hold').querySelector('.pack').innerHTML = '<i></i>'.repeat(Math.min(n, 12)); $('hold').querySelector('.pack').setAttribute('aria-label', many(n, 'carte'));
  $('trade').hidden = !mine || s.phase !== 'reinforce' || G.mustTrade(s) || (G.cardGame(s) === 'sets' ? !G.findSet(hand) : G.soldiers(hand) < 2);
  if (!n) cover();
}
let thrown = '', field = {};   // field: the armies left during a fight, before the move is settled
// The dice roll off the top of the phone toward the iPad, then the phone keeps the plain numbers.
// Around a table only the iPad is heard, except for these dice while they are on the phone.
async function fly(values, side) {
  if (loud) { setSound(loud); setTimeout(() => setSound(isPhone() ? 0 : loud), 1200); }
  const sky = document.createElement('div'); sky.className = 'sky'; document.body.append(sky);   // they leave by the real top edge of the phone
  const gone = performance.now() + HANDOVER - 40;
  try { return await sendDice(sky, values, side, { hit: (...a) => { if (performance.now() < gone) clatter(...a); } }); } catch { return null; } finally { sky.remove(); }
}
async function sendOff(box, values, side, first) {
  const numbers = () => { if (box.isConnected) box.innerHTML = values.map(n => `<b style="background:${TINT[side]};color:${EDGE[side]}">${n}</b>`).join(''); };
  if (!first || !motion) return numbers();
  const gone = await fly(values, side);
  if (!gone && box.isConnected) { sound('dice'); await throwDice(box, values, side, { ms: 1000 }); await pause(500); }
  numbers();
}
$('pad').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset, act = d.pad;
  if (act === 'scores') return showScores();
  if (act === 'menu') return showMenu();
  if (act === 'news') return open(`${report(net.side)}<div class="row"><button class="gold" data-do="close">Fermer</button></div>`);
  if (act === 'defend') return defend();
  if (act === 'mine') return net.send({ t: 'relaie', side: net.side });
  if (act === 'next') return $('main').onclick();
  if (busy) return;
  if (act === 'undo') return $('undo').onclick();
  if (act === 'back') return $('back').onclick();
  if (act === 'hints') { hints = false; keepOptions(); return draw(); }
  if (act === 'more') { more = !more; return draw(); }
  if (act === 'cancel') { from = to = battle = null; note = ''; return draw(); }
  if (act === 'go') return confirmAmount();
  if (d.more) { const [lo, hi] = limits(); amount = Math.max(lo, Math.min(hi, amount + +d.more)); return draw(); }
  if (d.want) { wanted = +d.want; return draw(); }
  onAct(d);
});
function showScores() {
  open(`<h2>Les scores</h2><table class="recap"><thead><tr><td></td>${sides().map(side => `<th scope="col">${badge(side)}${esc(who(side))}</th>`).join('')}</tr></thead><tbody>${[
    ['Provinces', side => G.owned(s, side).length], ['Armées', side => G.owned(s, side).reduce((t, p) => t + s.armies[p], 0)],
    ['Prochains renforts', side => G.isPlaying(s, side) ? `+${G.income(s, side).total}` : '–'], ['Cartes', side => s.sides[side] === 'neutral' ? '–' : s.hands[side].length],
  ].map(([title, cell]) => `<tr><th scope="row">${title}</th>${sides().map(side => `<td>${cell(side)}</td>`).join('')}</tr>`).join('')}</tbody></table><div class="row"><button class="gold" data-do="close">Fermer</button></div>`);
}
// One roll between two people: each throws on their own phone, and the fight waits for both.
// The server has already drawn the numbers. Longer attacks roll by themselves.
const pause = ms => new Promise(done => setTimeout(done, ms));
let heard = null;   // called when the defender has thrown
const byHand = (fight, auto) => !!net?.table && fight.rolls === 1 && !auto && s.sides[s.turn] === 'human' && !net.robots[s.turn];
async function throwBoth(fight) {
  const D = fight.defender, now = s, person = s.sides[D] === 'human' && !net.robots[D] && !net.isAway(D), both = isPhone() && here(D) && here(s.turn);
  const stage = (a, d) => { if (s !== now || !busy) return false; duel = { fight, a, d }; draw(false); return true; };
  let mark; const threw = new Promise(done => { mark = done; }); heard = mark;
  const late = defence * 1000 + 2500;   // the defender's phone does not answer: the dice go anyway
  stage(both ? 'mine' : 'roll', defence ? 'wait' : 'roll');
  if (isBoard()) {
    const roll = !person ? pause(400) : defence ? Promise.race([threw, pause(late)]) : Promise.resolve();
    await rollOnBoard(fight, roll, s.armies[fight.from], { person, flown: true }); net.send({ t: 'juge', at: shownSeq, k: 0 });
  } else {
    const first = pause(1000);
    if (person && here(D) && defence) {
      if (both) { await first; if (!stage('done', 'wait')) return; }
      defendNow = () => { defendNow = null; net.send({ t: 'lance', at: shownSeq }); stage('done', 'roll'); mark(); };
      const go = defendNow; setTimeout(() => { if (defendNow === go) go(); }, defence * 1000);
    }
    // The phones wait until the iPad has shown who wins. Without it, they go on by themselves.
    await Promise.race([judgedUpTo(0), net.board ? pause(16000) : Promise.all([first, person && defence ? Promise.race([threw, pause(late)]).then(() => pause(1300)) : null])]);
  }
  heard = defendNow = null; if (duel?.fight === fight) duel = null;
}
// verdict: the last throw compared on the iPad, k counting from 0 in one attack; felt: the dice lying on the iPad.
let ruled = null, felt = null, verdict = { at: -1, k: -1 };
const judgedUpTo = k => new Promise(done => { const at = shownSeq, look = () => { if (verdict.at > at || verdict.at === at && verdict.k >= k) done(); else ruled = look; }; look(); });
// 'Jusqu'au bout' and campaigns: the first throw leaves the attacker's phone, the next ones come straight onto the iPad, faster.
async function throwLong(fight, roll, i, n, left, skipped) {
  if (skipped) { if (isBoard()) { felt?.fade(); net.send({ t: 'juge', at: shownSeq, k: i }); } return; }
  const opening = i === 0 && s.sides[s.turn] === 'human' && !net.robots[s.turn] && !plan?.taken;
  if (isBoard()) {
    const fast = opening ? 1.2 : n < 3 ? 1.8 : n < 7 ? 2.3 : 2.9;
    await rollOnBoard({ ...fight, ...roll }, pause(opening ? 640 : 0), left, { fast, still: 100, flown: opening });
    return net.send({ t: 'juge', at: shownSeq, k: i });
  }
  if (opening && here(s.turn)) fly(roll.attack, s.turn);
  return net.board ? Promise.race([judgedUpTo(i), pause(5000)]) : pause(500);
}
const clatter = (force, knock) => sound(knock ? 'knock' : 'bounce', force);
// The dice leave the phones and come in on the iPad from each player's seat. They stay where they stop.
// The sound follows the dice: on the phone until they leave it, then here. HANDOVER keeps the two apart, so nobody hears an echo.
const HANDOVER = 760;
async function rollOnBoard(fight, defended, left, { person = false, fast = 1, still, flown = false } = {}) {
  const host = $('game'), box = host.getBoundingClientRect(), now = s, m = $('world').getScreenCTM(), size = Math.round(Math.max(34, Math.hypot(m.a, m.b) * 13.2));   // as large as the map allows
    felt ??= diceTable(host, { before: $('say'), size, hit: clatter });
  if (!felt || !motion) { await defended; return pause(motion ? 1300 / fast : 0); }
  const tokens = PROVINCES.map((_, p) => $('t' + p).getBoundingClientRect()), D = fight.defender, w = box.width, h = box.height;
  const flat = r => ({ x: r.left - box.left, y: r.top - box.top, width: r.width, height: r.height }), rim = p => { const r = flat(tokens[p]); return edgeNear({ x: r.x + r.width / 2, y: r.y + r.height / 2 }, w, h); };
  const ends = [s.turn, D].map((side, k) => s.sides[side] === 'human' ? seatPoint(places[side], w, h) : rim(k ? fight.to : fight.from)), at = scene.standing(fight.from, fight.to, left);
  const corners = [[at.x, at.y], [at.x + at.width, at.y + at.height]].map(q => new DOMPoint(...q).matrixTransform(m)), piece = new DOMRect(Math.min(corners[0].x, corners[1].x), Math.min(corners[0].y, corners[1].y), Math.abs(corners[1].x - corners[0].x), Math.abs(corners[1].y - corners[0].y));
  const keep = [tokens[fight.from], tokens[fight.to], piece].map(flat);   // no die may lie on the two numbers or on the piece that fights
  const margin = 12 + size * .7, home = { left: box.left + margin, right: box.right - margin, top: box.top + margin, bottom: box.bottom - margin };
  const stops = spots({ home, tokens, from: fight.from, to: fight.to, panels: [$('tools').getBoundingClientRect(), piece], size, count: [fight.attack.length, fight.defend.length], seats: ends.map(p => ({ x: p.x + box.left, y: p.y + box.top })) }).map(p => ({ x: p.x + margin, y: p.y + margin }));
  const one = async (k, wait) => { await wait; if (s !== now) return; await felt.roll({ fast, attacker: !k, values: k ? fight.defend : fight.attack, side: k ? D : s.turn, from: ends[k], to: stops[k], keep }); };
  await Promise.all([one(0, flown ? pause(HANDOVER) : null), one(1, defended.then(() => pause(person ? HANDOVER : flown ? 300 : 90)))]);
  if (s === now) await new Promise(gold => felt.compare(gold, still).then(gold));
}
let defendNow = null;
const defend = () => defendNow?.();
// The cards show only while the button is held, and never once the phone is put away.
function uncover() { if (!isPhone() || $('peek').disabled) return; const hand = $('hand'); hand.innerHTML = s.hands[net.side].map(id => face1(id)).join(''); hand.hidden = false; $('peek').classList.add('held'); }
function cover() { const hand = $('hand'); if (!hand.hidden) { hand.hidden = true; hand.innerHTML = ''; } $('peek').classList.remove('held'); }
const face1 = id => face(id, false).replace('<button', '<div').replace(/<\/button>$/, '</div>');
{
  const peek = $('peek');
  peek.addEventListener('pointerdown', e => { if (e.button) return; try { peek.setPointerCapture(e.pointerId); } catch {} uncover(); });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) peek.addEventListener(end, cover);
  // Without this, an iPhone answers a long press by selecting text or opening its own menu.
  peek.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  peek.addEventListener('contextmenu', e => e.preventDefault());
  peek.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); uncover(); } });
  peek.addEventListener('keyup', cover);
  const away1 = () => { cover(); if (isPhone() && dlg.open && dlg.querySelector('.hand')) dlg.close(); };
  addEventListener('blur', away1); addEventListener('pagehide', away1);
  document.addEventListener('visibilitychange', () => { if (document.hidden) away1(); else stayAwake(); });
  $('trade').onclick = () => { if (!busy) showCards(); };
  addEventListener('resize', () => { if (isBoard() && !busy) { felt?.clear(); felt = null; draw(false); } }); $('turn').onclick = turnMap; $('menu2').onclick = () => showMenu();
}
// Screens around a table must not go to sleep in the middle of a game.
let lamp = null;
async function stayAwake() {
  try {
    if (!dressed) { lamp?.release(); lamp = null; }
    else if (!document.hidden && (!lamp || lamp.released)) lamp = await navigator.wakeLock?.request('screen') ?? null;
  } catch {}
}

// ---------- panels
// The absent player that everyone is waiting for.
const waitingFor = () => !!net && !busy && away(s.turn) && !isBot(s.turn) && s.phase !== 'over' && s.phase !== 'deal' && net.isAway(s.turn);
function message() {
  if (note) return note;
  const f = from !== null && name(from);
  if (plan) return plan.running ? (plan.path.length ? `Campagne vers ${name(plan.path.at(-1))}.` : 'Campagne.') : plan.path.length ? 'Touchez encore pour tout lancer.' : 'Touchez la première cible.';
  if (hidden.size) return 'Distribution au hasard…';
  if (net && !net.online) return 'Connexion perdue. Nouvel essai…';
  if (waitingFor()) return `${who(s.turn)} n’est pas en ligne.`;
  if (away(s.turn) && s.phase !== 'over' && s.phase !== 'deal') return `${who(s.turn)}${net?.robots[s.turn] ? ' (robot)' : ''} ${{ setup: 'place ses armées', reinforce: s.reinforcements ? `place ${armies(s.reinforcements)}` : 'a tout placé', attack: 'cherche une attaque', occupy: `prend ${s.occupy && name(s.occupy.to)}`, fortify: 'déplace ses armées' }[s.phase]}.`;
  switch (s.phase) {
    case 'deal': return 'Distribuez les provinces.';
    case 'setup': {
      const parts = []; if (s.step.own) parts.push(armies(s.step.own)); if (s.step.neutral) parts.push(s.step.own ? many(s.step.neutral, 'neutre') : s.step.neutral > 1 ? `${s.step.neutral} armées neutres` : '1 armée neutre');
      return `Placez ${parts.join(' et ')}. Reste ${s.pool[s.turn]}.`;
    }
    case 'reinforce': return G.mustTrade(s) ? PROBLEMS.mustTrade : s.reinforcements ? `Encore ${armies(s.reinforcements)} à placer.` : 'Tout est placé.';
    case 'attack': return from === null ? 'Touchez la province qui attaque.' : to === null ? `${f} : touchez la cible.` : battle ? `${f} attaque ${name(to)}.` : 'Touchez encore pour attaquer.';
    case 'occupy': return `${name(s.occupy.to)} est conquise !`;
    case 'fortify': return from === null ? 'Un déplacement ? Touchez le départ.' : to === null ? `${f} : touchez l’arrivée.` : `De ${f} vers ${name(to)}.`;
    default: return `${who(s.winner)} domine ${W.realm}.`;
  }
}
const FRAME = ['#e0474a', '#4a86d8', '#ece4d2', '#2f9a5f'];
const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
const die = (n, side) => `<svg class="die" viewBox="0 0 34 34" role="img" aria-label="${n}"><rect width="34" height="34" rx="7" fill="${TINT[side]}"/>${PIPS[n].map(k => `<circle cx="${8.5 + (k - 1) % 3 * 8.5}" cy="${8.5 + Math.floor((k - 1) / 3) * 8.5}" r="3" fill="${EDGE[side]}"/>`).join('')}</svg>`;
// Dice in pairs, highest against highest. The losing die of each pair is faded.
function diceRow(b = battle, rolling = false, known = false) {   // known: the attacker's dice already lie still
  if (!b) return '';
  const any = n => 1 + Math.floor(random() * 6), A = rolling && !known ? b.attack.map(any) : b.attack, D = rolling ? b.defend.map(any) : b.defend, spin = () => rolling ? ` style="transform:rotate(${Math.round(random() * 50 - 25)}deg)"` : '';
  const pairs = A.map((n, i) => {
    const m = D[i], wins = n > m, cls = lose => rolling || m === undefined ? '' : lose ? ' class="lose"' : ' class="wins"';
    return `<span class="pair${m === undefined ? ' alone' : ''}"><i${cls(!wins)}${spin()}>${die(n, s.turn)}</i>${m === undefined ? '' : `<b>${rolling ? '' : wins ? '›' : '‹'}</b><i${cls(wins)}${spin()}>${die(m, b.defender)}</i>`}</span>`;
  }).join('') + D.slice(A.length).map(m => `<span class="pair alone"><i${spin()}>${die(m, b.defender)}</i></span>`).join('');
  if (rolling) return `<div class="dice">${pairs}</div>`;
  const tie = b.rolls === 1 && A.some((n, i) => n === D[i]) ? ' Égalité : le défenseur gagne.' : '';
  const loss = [b.lostA && `${who(s.turn)} perd ${b.lostA}`, b.lostD && `${s.sides[b.defender] === 'neutral' ? 'les Neutres perdent' : who(b.defender) + ' perd'} ${b.lostD}`].filter(Boolean).join(', ').replace(/^l/, 'L');
  const other = sides().find(o => o !== s.turn && s.sides[o] === 'human');
  const roller = !net && s.sides[b.defender] === 'neutral' && other !== undefined ? names[other] + ' lance pour les Neutres. ' : '';
  return `<div class="dice">${pairs}<p>${b.rolls > 1 ? `${b.rolls} lancers. ` : esc(roller)}${esc(loss)}.${tie}</p></div>`;
}
const amountRow = (min, max) => `<div class="amount"><button data-add="-1" aria-label="Moins">−</button><input id="amt" type="range" min="${min}" max="${max}" value="${amount}" aria-label="Nombre d’armées"><button data-add="1" aria-label="Plus">+</button><output id="out">${amount}</output><button class="gold" data-go="ok" style="padding:0 14px;font-size:17px">Valider</button></div>`;
const counter = (key, label, value, text) => `<div class="count"><span>${label}</span><button data-${key}="-1" aria-label="Moins">−</button><output>${text ?? value}</output><button data-${key}="1" aria-label="Plus">+</button></div>`;
const keeping = () => Math.max(1, Math.min(keep, G.mostKept(s, from, to)));
const campaign = () => s.armies[from] > 2 ? '<button data-plan="1">Campagne</button>' : '';
function actPanel() {
  if (plan && !plan.running) return `<h3>Campagne depuis ${name(plan.start)} (${s.armies[plan.start]})</h3>`
    + counter('leave', 'Laisser dans chaque province', plan.leave) + (halt ? counter('floor', 'Arrêter s’il en reste moins de', plan.floor, plan.floor < 3 ? 'Jamais' : undefined) : '')
    + `<div class="row"><button data-back="1" ${plan.path.length ? '' : 'disabled'}>Effacer la dernière</button><button data-drop="1">Annuler</button></div>`;
  if (busy && from !== null) return `<h3>${name(from)} contre ${name(to)}</h3><div class="dice"></div>`;
  if (away(s.turn) && s.phase !== 'over') return diceRow();
  if (s.phase === 'reinforce' && s.reinforcements > 1 && !G.mustTrade(s)) {
    const opt = [1, 5, 999].filter(n => n !== 5 || s.reinforcements > 5);
    return `<h3>Armées par toucher</h3><div class="row">${opt.map(n => `<button data-step="${n}" class="${n === step ? 'gold' : ''}">${n === 999 ? 'Toutes' : n}</button>`).join('')}</div>`;
  }
  if (s.phase === 'occupy' && plan) return diceRow();
  if (s.phase === 'occupy') return diceRow() + amountRow(s.occupy.min, s.occupy.max);
  if (s.phase === 'fortify' && to !== null) return `<h3>${name(from)} vers ${name(to)}</h3>` + amountRow(1, s.armies[from] - 1) + '<div class="row"><button data-drop="1">Annuler le déplacement</button></div>';
  if (s.phase === 'attack' && to !== null) {
    const most = Math.min(3, s.armies[from] - 1);
    return `<h3>${name(from)} (${s.armies[from]}) contre ${name(to)} (${s.armies[to]})</h3><div class="row">${[1, 2, 3].map(n => `<button data-dice="${n}" class="${n === most ? 'gold' : ''}" ${n > most ? 'disabled' : ''}>${many(n, 'dé')}</button>`).join('')}<button data-dice="all" class="all">Jusqu’au bout</button>${campaign()}</div>${G.mostKept(s, from, to) > 1 ? counter('keep', 'Jusqu’au bout : garder au moins', keeping()) : ''}` + diceRow();
  }
  if (s.phase === 'attack' && !plan && from !== null && campaign() && G.targets(s, from).length) return `<h3>${name(from)} (${s.armies[from]})</h3>${diceRow()}<div class="row">${campaign()}</div>`;
  return s.phase === 'attack' ? diceRow() : '';
}
const LAND_ICON = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4.500 6 2.500 10 4.500 14 2.500V11.500L10 13.500 6 11.500 2 13.500z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M6 2.500v9M10 4.500v9" stroke="currentColor" stroke-width="1.3"/></svg>';
const ARMY_ICON = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 14V8.500a5 5 0 0 1 10 0V14h-3V9.800H8.700V13H7.300V9.800H6V14z" fill="currentColor"/><path d="M2.600 5.200C4 .7 12 .7 13.400 5.200 10.500 3.300 5.500 3.300 2.600 5.200z" fill="currentColor"/></svg>';
const CARD_ICON = '<svg class="pack" viewBox="0 0 14 19" aria-hidden="true"><rect x=".8" y=".8" width="12.4" height="17.4" rx="2" fill="#a3181d" stroke="#f0c65a" stroke-width="1.6"/><path d="M7 5.500 10 9.500 7 13.500 4 9.500z" fill="#f0c65a"/></svg>';
// While choosing how many armies advance or move, both tokens show the result.
const transfer = () => s.occupy ?? ((s.phase === 'fortify' || isMove()) && to !== null && (!away(s.turn) || isBoard()) ? { from, to } : null);
function shown(p) { const o = transfer(); return s.armies[p] + (ahead.get(p) ?? 0) + (p === o?.to ? amount : p === o?.from ? -amount : 0); }
let slid = null;   // the transfer already shown on the board
function draw(wake = true) {
  if (!s) return;
  useWorld();
  if (aimed && isBoard() && !busy && aimed.at <= shownSeq && (aimed.plan || performance.now() - touched >= 450)) {
    if (aimed.at === shownSeq) {
      const key = o => o && `${shownSeq}/${o.from}/${o.to}`, was = key(transfer());
      ({ from, to, given, plan: ghost } = aimed); const o = transfer();
      // The armies go from one number to the other while the finger slides on the phone, with a small sound here.
      if (o) { if (was === key(o) && slid === was && aimed.amount !== amount) { sound(aimed.amount > amount ? 'place' : 'unplace'); bump(o.from); bump(o.to); } slid = key(o); amount = aimed.amount; }
    }
    aimed = null;
  }
  const way = plan ?? (busy && !ghost?.running ? null : ghost);
  if (way && !way.running) { from = way.start; to = null; }
  const hits = way ? planNext(way) : choices(), focus = way && lookAt === null ? [way.start, ...way.path, ...hits] : lookAt !== null ? PROVINCES.map((_, i) => i).filter(i => PROVINCES[i].region === lookAt) : s.phase === 'occupy' ? [s.occupy.from, s.occupy.to] : from === null ? [] : to === null ? [from, ...hits] : [from, to, ...(!busy && (!away(s.turn) || isBoard() && !isBot(s.turn)) ? beyond() : [])];
  const near = isBoard() && !way && lookAt === null && s.phase === 'attack' && !isBot(s.turn) && from !== null && !given && (to === null || isMove()) && s.armies[from] > 1 ? G.reachable(s, from) : [];   // where its armies can go
  map.classList.toggle('dimmed', focus.length > 0);
  PROVINCES.forEach((_, i) => {
    $('p' + i).setAttribute('class', 'p' + (!focus.includes(i) ? near.includes(i) ? ' near' : '' : lookAt !== null ? s.owner[i] === viewer() ? ' lit' : ' hit' : i === focus[0] ? ' sel' : way?.path.includes(i) ? ' hit chosen' : ' hit'));
    const t = $('t' + i), side = hidden.has(i) ? G.NOBODY : s.owner[i];
    showToken(i, side, shown(i)); t.classList.remove('gone');
    t.classList.toggle('can', !hidden.size && (!away(s.turn) || isBoard() && !isBot(s.turn)) && (s.phase === 'setup' ? (side === s.turn ? s.step.own > 0 : s.sides[side] === 'neutral' && s.step.neutral > 0) : s.phase === 'reinforce' && side === s.turn && s.reinforcements > 0));
    for (const n of [t, $('n' + i)]) n.classList.toggle('on', focus.includes(i) || near.includes(i));
  });
  SEA.forEach(([a, b], i) => $('r' + i).classList.toggle('on', lookAt === null && focus.length > 0 && (a === focus[0] && focus.includes(b) || b === focus[0] && focus.includes(a))));
  $('scores').className = s.sides.length > 3 ? 'four' : '';
  $('scores').innerHTML = sides().map(side => {
    const mine = G.owned(s, side).filter(p => !hidden.has(p));
    const total = mine.reduce((t, p) => t + s.armies[p], 0);
    const next = s.phase !== 'deal' && s.phase !== 'over' && !hidden.size && G.isPlaying(s, side) ? `<em>+${G.income(s, side).total}</em>` : '';
    // How many cards each player holds, never which ones: at a table everyone sees that too.
    const pack = next ? s.hands[side].length - (inAir === side ? 1 : 0) : 0, cards = pack ? `${CARD_ICON}<i aria-label="${many(pack, 'carte')}">${pack}</i>` : '';
    return `<button class="score${side === s.turn ? ' on' : ''}" data-side="${side}" ${next ? '' : 'disabled'}>${badge(side)}<span><b><u>${esc(who(side))}</u>${next}</b><span class="has">${LAND_ICON}<i aria-label="${many(mine.length, 'province')}">${mine.length}</i>${ARMY_ICON}<i aria-label="${armies(total)}">${total}</i>${cards}</span></span></button>`;
  }).join('');
  // The three steps of a turn, the current one lit. Before and after the game, a title instead.
  const at = ['reinforce', 'attack', 'fortify'].indexOf(s.phase === 'occupy' ? 'attack' : s.phase), side = s.phase === 'over' ? s.winner : s.turn;
  $('steps').innerHTML = at < 0 ? `<h2>${esc(who(side))} · ${PHASES[s.phase]}</h2>` : `<ol>${['reinforce', 'attack', 'fortify'].map((p, i) => `<li class="${i < at ? 'done' : i === at ? 'on' : ''}"${i === at ? ' aria-current="step"' : ''}>${PHASES[p]}</li>`).join('')}</ol>`;
  $('hud').style.setProperty('--side', FRAME[side]); document.body.style.setProperty('--band', TINT[side]);
  $('msg').textContent = message();
  const m = $('main'), hand = s.hands[me()].length - (inAir === me() ? 1 : 0), forced = G.mustTrade(s), early = s.phase === 'deal' || s.phase === 'setup', bot = away(s.turn) && s.phase !== 'over' && s.phase !== 'deal';
  m.textContent = { deal: 'Distribuer les provinces', setup: 'Placement rapide', reinforce: forced ? 'Échanger des cartes' : 'Passer à l’attaque', attack: 'Passer au déplacement', occupy: 'Valider', fortify: to !== null ? 'Déplacer et finir' : 'Finir le tour', over: net ? 'Résumé' : 'Nouvelle partie' }[s.phase];
  m.className = s.phase === 'setup' || s.phase === 'reinforce' && s.reinforcements && !forced ? '' : 'gold';
  if (bot) { m.textContent = fast ? 'Ralentir' : 'Accélérer'; m.className = ''; }
  const offer = waitingFor() && net.canReplace(s.turn);
  if (offer) { m.textContent = 'Laisser un robot jouer'; m.className = 'gold'; }
  m.hidden = bot ? !offer && !auto(s.turn) : s.phase === 'occupy' || !!net && s.phase === 'deal';
  m.disabled = hidden.size > 0 || !bot && s.phase === 'reinforce' && s.reinforcements > 0 && !forced;
  $('back').hidden = bot || !!plan || !G.canGoBack(s); $('back').setAttribute('aria-label', s.phase === 'fortify' ? 'Revenir aux attaques' : 'Revenir aux renforts');
  $('undo').hidden = bot || s.phase !== 'setup' && s.phase !== 'reinforce'; $('undo').disabled = !s.placed.length;
  $('cards').hidden = early || bot && !net || !!net && s.phase === 'over'; $('cards').setAttribute('aria-label', s.phase === 'over' ? 'Résumé' : `Cartes (${hand})`); $('cards').lastChild.textContent = s.phase === 'over' ? 'Résumé' : hand;
  if (plan) {
    m.textContent = !plan.running ? 'Lancer la campagne' : plan.stopping ? 'Arrêt après ce combat…' : 'Arrêter la campagne';
    m.className = 'gold'; m.hidden = false; m.disabled = plan.running ? plan.stopping : !plan.path.length; $('cards').hidden = true;
  }
  drawPlan(way ?? (isBoard() && !busy && s.phase === 'attack' && to !== null ? { start: from, path: [to], plain: true } : null));
  drawRegions();
  const html = isBoard() && felt && battle ? '' : actPanel(); $('act').hidden = !html; if (html) $('act').innerHTML = html;
  dress(); sendAim();
  if (html && !dressed) stepAside(plan && !plan.running ? [planEnd(), ...hits] : [from, to, ...(to === null ? hits : [])].filter(p => p !== null));
  if (wake) wakeBot();
}
// The lower panel moves to the other corner when it would hide a province that matters now.
function stepAside(provinces) {
  const act = $('act'), hides = () => { const b = act.getBoundingClientRect(); return provinces.filter(p => { const t = $('t' + p).getBoundingClientRect(); return t.left < b.right + 6 && t.right > b.left - 6 && t.bottom > b.top - 6 && t.top < b.bottom; }).length; };
  act.classList.remove('right'); const left = hides(); if (!left) return;
  act.classList.add('right'); if (hides() >= left) act.classList.remove('right');
}
function preview() {
  $('out').textContent = amount; sendAim(); const o = transfer();
  if (o) for (const p of [o.from, o.to]) showToken(p, s.turn, shown(p));
}
$('act').addEventListener('input', e => { if (e.target.id === 'amt') { amount = +e.target.value; preview(); } });
$('act').addEventListener('click', e => {
  const b = e.target.closest('button'); if (b && !busy) onAct(b.dataset);
});
function onAct(d) {
  if (d.step) { step = +d.step; draw(); }
  if (d.add) { const i = $('amt'); amount = Math.max(+i.min, Math.min(+i.max, amount + +d.add)); i.value = amount; preview(); }
  if (d.go) confirmAmount();
  if (d.drop) { plan = null; from = to = null; draw(); }
  if (d.plan) planCampaign();
  if (d.back) { plan.path.pop(); note = ''; shorten(); draw(); }
  if (d.leave) { plan.leave = Math.max(1, Math.min(20, plan.leave + +d.leave)); draw(); }
  if (d.keep) { keep = Math.max(1, Math.min(G.mostKept(s, from, to), keeping() + +d.keep)); draw(); }
  if (d.floor) { plan.floor = Math.max(2, Math.min(s.armies[plan.start], plan.floor + +d.floor)); draw(); }
  if (d.dice) move({ type: 'attack', from, to, ...(d.dice === 'all' ? { all: true, keep: keeping() } : { dice: +d.dice }) });
}
function confirmAmount() {
  if (s.phase === 'occupy') { const o = s.occupy; if (move({ type: 'occupy', n: amount }) && s.phase === 'attack') attackFrom(o); }
  else move({ type: 'fortify', from, to, n: amount });
}
// After a conquest, get ready to attack from there, or else from the same place again.
function attackFrom(o) {
  given = true; battle = null; from = s.armies[o.to] > 1 && G.targets(s, o.to).length ? o.to : s.armies[o.from] > 1 && G.targets(s, o.from).length ? o.from : null; draw();
}
// Who holds each region: the shield and the outline take that player's colour.
function drawRegions() {
  const now = REGIONS.map((_, k) => { const o = s.owner[PROVINCES.findIndex(p => p.region === k)]; return !hidden.size && o >= 0 && s.sides[o] !== 'neutral' && G.regionsHeld(s, o).includes(k) ? o : null; });
  now.forEach((o, k) => {
    const line = $('h' + k), shield = $('s' + k), fresh = held && held[k] !== o && o !== null;
    line.style.stroke = o === null ? 'none' : TINT[o]; shield.classList.toggle('held', o !== null);
    shield.dataset.side = o ?? '';
    const body = shield.querySelector('.body'); if (body) { body.style.fill = o === null ? '' : `url(#g${o})`; shield.querySelector('.rb').style.fill = o === null ? '' : EDGE[o]; }
    if (o === null) { line.classList.remove('glow'); shield.classList.remove('glow'); }
    if (fresh && greatest !== 'end') sound('region');
    if (fresh && motion) for (const n of [line, shield]) { n.classList.remove('glow'); void n.getBoundingClientRect(); n.classList.add('glow'); }
  });
  held = now;
}
function incomeTable(i) {
  return `<table class="sum"><tr><td>${i.provinces} provinces</td><td>+${i.base}</td></tr>${i.regions.map(r => `<tr><td>${REGIONS[r].name} entière</td><td>+${REGIONS[r].bonus}</td></tr>`).join('')}<tr><td>Renforts</td><td>${i.total}</td></tr></table>`;
}
$('scores').onclick = e => {
  const b = e.target.closest('button'); if (!b || busy) return; const side = +b.dataset.side;
  open(`<h2>Prochains renforts de ${esc(who(side))}</h2><p>Une armée par groupe de 3 provinces, au moins 3, plus les régions entières. Les cartes s’ajoutent à ce total.</p>${incomeTable(G.income(s, side))}<div class="row"><button class="gold" data-do="close">Fermer</button></div>`);
};
$('main').onclick = () => {
  if (plan?.running && net && !net.online) { plan = null; scene.release(); return draw(); }
  if (plan?.running) { plan.stopping = true; $('main').textContent = 'Arrêt après ce combat…'; $('main').disabled = true; return; }
  if (plan) return launch();
  if (waitingFor()) return net.canReplace(s.turn) && net.replace();
  if (away(s.turn) && s.phase !== 'over' && s.phase !== 'deal') { fast = !fast; if (busy) { $('main').textContent = fast ? 'Ralentir' : 'Accélérer'; return; } return draw(); }
  if (busy || performance.now() < calm) return;
  if (s.phase === 'deal') deal();
  else if (s.phase === 'setup') move({ type: 'autoSetup' });
  else if (s.phase === 'reinforce') G.mustTrade(s) ? showCards() : isPhone() ? finish() : move({ type: 'endReinforce' });
  else if (s.phase === 'attack' && isPhone()) finish();
  else if (s.phase === 'attack') move({ type: 'endAttack' });
  else if (s.phase === 'occupy') confirmAmount();
  // A move that shows on the tokens counts: ending the turn makes it.
  else if (s.phase === 'fortify') to !== null ? confirmAmount() : move({ type: 'endTurn' });
  else net ? showWin() : showStart();
};
// The rules deal everything at once; the display turns the provinces over one by one.
const deal = () => showDeal(() => move({ type: 'deal' }));
function showDeal(play) {
  const free = G.owned(s, G.NOBODY); hidden = new Set(free);
  if (!play()) { hidden = new Set(); return; }
  const order = sides().map(side => free.filter(p => s.owner[p] === side)), queue = [];
  while (order.some(l => l.length)) order.forEach(l => l.length && queue.push(l.splice(Math.floor(random() * l.length), 1)[0]));
  const game = s.owner;
  const timer = setInterval(() => {
    if (s.owner !== game) { clearInterval(timer); return; }
    const p = queue.shift(); hidden.delete(p); if (!queue.length) clearInterval(timer);
    draw(); bump(p); sound('place');
  }, 110);
}
$('back').onclick = () => { if (!busy) { from = to = battle = null; move({ type: 'back' }); } };
$('undo').onclick = () => !busy && move({ type: 'undo' });
$('cards').onclick = () => { if (!busy) s.phase === 'over' ? showWin() : showCards(); };
$('menu').onclick = () => showMenu();

// ---------- dialogs
const dlg = $('dlg');
let onPick = null, locked = false;
function open(html, pick, mustAnswer = false) {
  dlg.innerHTML = html; onPick = pick; locked = mustAnswer;
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}
dlg.addEventListener('close', () => wakeBot());
dlg.addEventListener('cancel', e => { if (locked) e.preventDefault(); });
dlg.addEventListener('click', e => {
  if (e.target === dlg && !locked) return dlg.close();
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.do === 'close') return dlg.close();
  onPick?.(b.dataset, b);
});

const LEVEL = { easy: 'Facile', normal: 'Normal', hard: 'Difficile' };
const ui = { open, token, die };
const KIND = { human: 'Joueur', bot: 'Robot', neutral: 'Neutres' };
const keepNames = () => dlg.querySelectorAll('[data-name]').forEach(i => { typed[i.dataset.name] = i.value.trim(); });
let options = false;   // the card rules, folded away
function showStart() {
  // Leaving in the middle of an animation: its move is already saved.
  if (busy) { stopScene(); s = load()?.s ?? s; from = to = battle = null; draw(); }
  const old = load();
  choosing = true;
  if (!old && s.map !== wish.map) { names = [...MAPS[wish.map].plain]; s = G.newGame(random, { map: wish.map }); draw(); }   // the board behind this screen follows the chosen game
  useWorld(wish.map);
  const pick = (value, title, text) => `<button data-cards="${value}" aria-pressed="${wish.cards === value}"><b>${title}</b><span>${text}</span></button>`;
  const seg = (list, label) => `<div class="seg" role="group" aria-label="${label}">${list.map(([data, on, title]) => `<button ${data} aria-pressed="${on}">${title}</button>`).join('')}</div>`;
  const four = wish.sides.length > 3;
  const player = side => {
    const kind = wish.sides[side], kinds = side === 2 && !four ? ['human', 'bot', 'neutral'] : ['human', 'bot'];
    return `<div class="player side${side}"><div class="stand"><i></i>${side === 3 ? '<button data-fourth="0" aria-label="Retirer le 4e joueur">×</button>' : ''}</div><div class="who">${
      kind === 'human' ? `<input type="text" data-name="${side}" maxlength="12" placeholder="${PLAIN[side]}" aria-label="Nom du joueur ${COLOURS[side]}" value="${esc(typed[side])}">` : `<b>${kind === 'bot' ? ROBOTS[side] : 'Neutres'}</b>`}${
      seg(kinds.map(k => [`data-seat="${side}" data-kind="${k}"`, kind === k, KIND[k]]), `Qui joue ${COLOURS[side]} ?`)}${
      kind === 'bot' ? seg(Object.entries(LEVEL).map(([k, title]) => [`data-robot="${side}" data-level="${k}"`, wish.levels[side] === k, title]), `Niveau de ${ROBOTS[side]}`) : `<span>${kind === 'human' ? W.kingdoms ? `Royaume de ${PLAIN[side]}` : `Camp ${COLOURS[side]}` : 'Ne font que se défendre'}</span>`}</div></div>`;
  };
  const north = (id, title, text) => `<button data-north="${id}" aria-pressed="${wish.map === id}"><b>${title}</b><span>${text}</span></button>`;
  const rivals = old ? G.sidesOf(old.s).filter(k => old.s.sides[k] !== 'neutral').map(k => esc(old.names[k])) : [];
  const noOne = !wish.sides.includes('human');
  const board = id => `<button data-map="${id}" aria-pressed="${gameOf(wish.map) === id}"><i></i><b>${lookOf(id).name}</b><span>${lookOf(id).where} · 33 provinces</span></button>`;
  open(`${old ? `<button class="resume" data-do="resume"><b>Reprendre la partie en cours</b><span>${old.s.phase === 'setup' || old.s.phase === 'deal' ? 'Placement' : `Tour ${old.s.round}`} · ${lookOf(old.s.map).name} · ${rivals.length === 2 ? rivals.join(' contre ') : listed(rivals)}</span></button>` : ''}
    <a class="home" href="./">← Jeux de société</a><h2 class="name">Conquête <small>Nouvelle partie</small></h2><div class="maps" role="group" aria-label="Carte">${Object.keys(MAPS).filter(id => gameOf(id) === id).map(board).join('')}</div><div class="players${four ? ' four' : ''}">${wish.sides.map((_, side) => player(side)).join('')}${four ? '' : '<button class="fourth" data-fourth="1"><b>+</b><span>4e joueur</span></button>'}</div>
    <div class="starts"><button class="gold start" data-do="new" ${noOne ? 'disabled' : ''}>${noOne ? 'Il faut au moins un joueur' : 'Commencer la partie'}${noOne || !online.available() && !online.unreachable() ? '' : '<small>Tout le monde sur cet appareil</small>'}</button>${
      online.available() && !noOne ? `<button class="gold start" data-do="table">Commencer en mode table<small>La carte ici, un téléphone par joueur</small></button>` : online.unreachable() && !noOne ? '<button class="gold start" disabled>Commencer en mode table<small>Demande Internet</small></button>' : ''}</div>${
      online.unreachable() ? '<p class="fine">Pas de connexion. La partie sur cet appareil se joue quand même, avec ou sans robots.</p>' : ''}
    <div class="more">${online.available() ? '<button data-do="online">Jouer en ligne</button>' : online.unreachable() ? '<button disabled>Jouer en ligne</button>' : ''}<button data-do="learn">Apprendre à jouer</button><button data-do="rules">Règles</button><button data-do="options" aria-expanded="${options}">Options</button></div>
    ${options && gameOf(wish.map) === 'china' ? `<h3>Le Nord de la Chine</h3><div class="opts">${north('china', 'Une grande région', 'Hebei : 8 provinces, +5')}${north('china-2', 'Deux régions', 'Youzhou +2 et Jizhou +3, 4 provinces chacune')}</div>` : ''}
    ${options ? `<h3>Valeur des cartes</h3><div class="opts">${pick('soldiers', '1 ou 2 soldats', 'On échange le total de soldats')}${pick('sets', 'Séries de 1993', 'Trois symboles pareils ou différents')}</div>` : ''}
    ${online.lastCode() ? `<div class="row"><button data-do="rejoin" style="flex:1">Revenir à la partie en ligne ${online.lastCode()}</button></div>` : ''}
    <p class="fine" id="kept">${offline.line()}</p>`, d => {
    keepNames();
    const at = dlg.scrollTop;
    if (d.map || d.north || d.fourth || d.cards || d.seat || d.level || d.do === 'options') {
      if (d.map && gameOf(wish.map) !== d.map) wish.map = d.map === 'china' ? wish.north ?? d.map : d.map;
      if (d.north) wish.map = wish.north = d.north;
      if (d.cards) wish.cards = d.cards;
      // With four sides nobody is neutral.
      if (d.fourth) wish.sides = d.fourth === '1' ? [...wish.sides.map(k => k === 'neutral' ? 'human' : k), 'human'] : wish.sides.slice(0, 3);
      if (d.seat) wish.sides = wish.sides.map((k, i) => i === +d.seat ? d.kind : k);
      if (d.level) wish.levels = wish.levels.map((l, i) => i === +d.robot ? d.level : l);
      if (d.do === 'options') options = !options;
      keepOptions(); showStart(); dlg.scrollTop = d.do === 'options' ? dlg.scrollHeight : at; return;
    }
    keepOptions();
    if (d.do === 'learn') return learn(ui, showStart);
    if (d.do === 'rules') return showRules(showStart);
    if (d.do === 'online') return online.showOnline();
    if (d.do === 'table') return online.startTable(wish);
    if (d.do === 'rejoin') return online.resume();
    choosing = false; stopScene(); held = lookAt = null; from = to = battle = null; note = ''; hidden = new Set(); fast = false; news = []; keep = 1;
    if (d.do === 'resume') { s = old.s; names = old.names; news = old.news ?? []; stats = old.stats ?? blank(s.round); dlg.close(); return draw(); }
    names = wish.sides.map((k, i) => k === 'bot' ? ROBOTS[i] : typed[i] || PLAIN[i]);
    s = G.newGame(random, wish); stats = blank(); save(); draw(); showFirst();
  }, true);
}
// Everyone rolls a die to see who begins. The rules have already decided; this shows it.
// Around a table the map shows who begins and the deal; the phones only wait as long, with one still line.
let opening = '';   // 'roll' while the dice decide, then 'known' until the provinces are dealt
function waitFirst() {
  const game = s, rolls = s.opening.length; opening = 'roll'; draw();
  const after = (ms, step) => setTimeout(() => { if (s === game && net) step(); }, ms);
  after(rolls * 975 * motion + (rolls - 1) * (motion ? 1500 * motion : 900), () => { opening = 'known'; draw(); after(2200, () => { opening = ''; wakeBot(); }); });
}
function showFirst() {
  if (isPhone()) return waitFirst();
  const game = s, players = s.opening[0].map(r => r[0]), any = () => 1 + Math.floor(random() * 6);
  open(`<h2>Qui commence ?</h2><p>Chacun lance un dé. Le plus haut commence.</p>
    <div class="first">${players.map(side => `<div data-side="${side}"><b>${esc(who(side))}</b><i></i></div>`).join('')}</div>
    <p class="verdict" aria-live="polite"></p>
    <div class="row"><button class="gold" data-do="go" style="visibility:hidden">Continuer</button></div>`, () => net ? dlg.close() : showWho(), true);
  const cell = side => dlg.querySelector(`.first [data-side="${side}"]`), verdict = dlg.querySelector('.verdict'), here = () => s === game && verdict.isConnected && dlg.open;
  const put = (side, n, turn = 0) => { const i = cell(side).querySelector('i'); i.innerHTML = die(n, side); i.style.transform = `rotate(${turn}deg)`; };
  const wait = ms => new Promise(done => setTimeout(done, ms));
  (async () => {
    for (const [n, roll] of game.opening.entries()) {
      const top = Math.max(...roll.map(r => r[1])), best = roll.filter(r => r[1] === top).map(r => r[0]);
      for (const side of players) cell(side).className = roll.some(r => r[0] === side) ? '' : 'out';
      if (motion) for (let i = 0; i < 13; i++) {
        if (!here()) return;
        if (i % 4 === 0) sound('dice');
        for (const [side] of roll) put(side, any(), Math.round(random() * 60 - 30));
        await wait(75 * motion);
      }
      if (!here()) return;
      for (const [side, value] of roll) { put(side, value); cell(side).className = best.includes(side) ? 'best' : 'out'; }
      if (n < game.opening.length - 1) {
        verdict.textContent = `Égalité entre ${best.map(who).join(' et ').replace(/ et (?=.* et )/, ', ')}. On relance !`;
        await wait(motion ? 1500 * motion : 900);
        if (!here()) return;
        verdict.textContent = '';
      }
    }
    verdict.innerHTML = `<strong>${esc(who(game.turn))} commence !</strong>`; sound('conquest');
    if (net?.table) return setTimeout(() => here() && dlg.close(), 2200);
    dlg.querySelector('[data-do=go]').style.visibility = '';
  })();
}
function showWho() {
  const line = (side, text) => `<li>${badge(side)}<span><b>${esc(who(side))}</b>${isBot(side) ? ` (robot ${LEVEL[s.levels?.[side] ?? 'normal'].toLowerCase()})` : ''} : ${text}</span></li>`;
  open(`<h2>La carte est vide</h2><p>Chaque camp a son symbole. Le chiffre dedans est le nombre d’armées.</p>
    <ul class="who">${sides().map(side => line(side, `les ${SIGN[side]}${s.sides[side] === 'neutral' ? '. Personne ne les joue, ils ne font que se défendre.' : ''}`)).join('')}</ul>
    <h3>1. Distribuer les provinces</h3><p>Chaque camp reçoit ${s.sides.length > 3 ? `8 provinces au hasard, avec 1 armée sur chacune. ${esc(who((s.turn + 3) % 4))}, qui joue en dernier, en reçoit une de plus` : '11 provinces au hasard, avec 1 armée sur chacune'}.</p>
    <h3>2. Placer vos armées</h3><p>${s.sides[2] === 'neutral' ? 'Chaque joueur en a encore 20. À tour de rôle, placez-en 2 où vous voulez chez vous, et 1 chez les Neutres.' : `Chaque joueur en a encore ${s.pool[s.turn]}${s.sides.length > 3 ? `, sauf ${esc(who((s.turn + 3) % 4))} qui en a ${s.pool[s.turn] - 1}` : ''}. À tour de rôle, placez-en 1 où vous voulez chez vous.`}</p>
    <h3>3. Jouer</h3><p>${esc(who(s.turn))} commence.</p>
    <div class="row"><button class="gold" data-do="go">Distribuer les provinces</button></div>`, () => { dlg.close(); deal(); }, true);
}
// What the others did since this player's last turn, the most important first.
function report(me) {
  const d = digest(news, s, me), lines = [], add = (side, html, bad = false) => lines.push(`<li${bad ? ' class="bad"' : ''}>${badge(side)}<span>${html}</span></li>`);
  const some = list => { const all = list.map(name); return listed(all.length > 6 ? [...all.slice(0, 5), `${all.length - 5} autres`] : all); };
  for (const { by, list } of d.lost) add(by, `${esc(who(by))} vous a pris <b>${some(list)}</b>.`, true);
  for (const { side, r, won } of d.regions) {
    const bonus = `${won ? '+' : '−'}${REGIONS[r].bonus} par tour`;
    side === me ? add(me, `Vous ne tenez plus ${REGIONS[r].name} : <b>${bonus}</b>.`, true) : add(side, `${esc(who(side))} ${won ? 'tient maintenant toute la région' : 'ne tient plus'} ${REGIONS[r].name} : <b>${bonus}</b>.`);
  }
  for (const side of d.gone) add(side, `<b>${esc(who(side))} est éliminé.</b>`);
  for (const by of new Set(d.taken.map(t => t.by))) add(by, `${esc(who(by))} a pris ${listed(d.taken.filter(t => t.by === by).map(t => `${some(t.list)} ${s.sides[t.side] === 'neutral' ? 'aux Neutres' : `à ${esc(who(t.side))}`}`))}.`);
  return `<h3>Depuis votre dernier tour</h3>${lines.length ? `<ul class="who news">${lines.join('')}</ul>` : '<p>Aucune province n’a changé de mains.</p>'}`;
}
function showTurn(e) {
  const i = e.income, several = people().filter(side => s.owner.includes(side)).length > 1;
  open(`<h2>Au tour de ${esc(who(e.player))}</h2>${s.round > 1 ? `${several && !net ? `<p>Passez l’iPad à ${esc(who(e.player))}.</p>` : ''}${report(e.player)}<h3>Vos renforts</h3>` : ''}
    ${incomeTable(i)}
    ${G.mustTrade(s) ? '<p>Vous avez 5 cartes ou plus : il faudra échanger une série.</p>' : ''}
    <div class="row"><button class="gold" data-do="close">Commencer</button></div>`, null, true);
}
const ICON = [
  '<path d="M7 27V15a11 11 0 0 1 22 0v12h-6v-9h-3v11h-4V18h-3v9z"/><path d="M4 9C8 1 28 1 32 9l-3 2C24 5 12 5 7 11z"/>',
  '<path d="M9 31c0-8 5-9 5-13l-6 3-3-4 7-9 4-2 1-4 4 4c7 2 10 9 9 25z"/>',
  '<path d="M3 26h28v3H3zM8 26l9-13 9 13h-4l-5-8-5 8z"/><path d="M14 17 27 5l2 2-13 12z"/><circle cx="29" cy="6" r="4"/><circle cx="9" cy="30" r="3"/><circle cx="26" cy="30" r="3"/>',
  '<path d="m18 2 4.5 10.5 11.5 1-8.7 7.5 2.7 11L18 26l-10 6 2.7-11L2 13.500l11.5-1z"/>'];
const SOLDIER = '<path d="M13 5C13 1 25 1 25 5l-2 1h-8zM14 7h10v5l-3 3h-4l-3-3zM11 17h16l1 12h-4l-1 13h-3V31h-2v11h-3l-1-13h-4z"/><path d="M4 18h10v14c0 3-5 5-5 5s-5-2-5-5z" stroke="#fffaf0" stroke-width="1.4"/><path d="M30 3l2 5h-1.200v34h-1.600V8H28z"/>';
const HALBERD = '<path d="M14 5l5-5 5 5zM12 6h14v3H12zM14 10h10v3l-3 3h-4l-3-3zM11 17h16l3 14h-6l-1 11h-3V32h-2v10h-3l-1-11H8z"/><circle cx="10" cy="25" r="7.500" stroke="#fffaf0" stroke-width="1.4"/><circle cx="10" cy="25" r="2.200" fill="#fffaf0"/><path d="M30.500 0l2 5-1 3c3 0 4 2 4 5-1-1.500-2.500-2-4-2v31h-1.800V5z"/>';
function face(id, on) {
  const c = G.card(id), sets = G.cardGame(s) === 'sets';
  const icon = sets ? `<svg viewBox="0 0 36 34" fill="var(--wine)" aria-hidden="true">${ICON[c.symbol]}</svg>`
    : `<svg viewBox="0 0 ${c.soldiers * 36} 44" fill="var(--wine)" aria-hidden="true">${W.plum ? HALBERD : SOLDIER}${c.soldiers > 1 ? `<g transform="translate(36 0)">${W.plum ? HALBERD : SOLDIER}</g>` : ''}</svg>`;
  let art = `<svg viewBox="0 0 60 30" aria-hidden="true"><text x="30" y="21" text-anchor="middle" font-family="Cinzel,serif" font-weight="700" font-size="17" fill="var(--wine)">${W.mark}</text></svg>`;
  if (c.province >= 0) {
    const b = $('p' + c.province).getBBox(), pad = 3;
    art = `<svg viewBox="${b.x - pad} ${b.y - pad} ${b.width + 2 * pad} ${b.height + 2 * pad}" aria-hidden="true"><path d="${SHAPES[c.province]}" fill="${REGIONS[PROVINCES[c.province].region].color}" stroke="#2b1a12" stroke-width="1"/></svg>`;
  }
  return `<button class="card" data-card="${id}" aria-pressed="${on}">${art}${icon}<span>${c.province >= 0 ? name(c.province) : ''}<br>${sets ? W.symbols[c.symbol] : many(c.soldiers, 'soldat')}</span></button>`;
}
function showCards(chosen = [], bonus = null) {
  const hand = s.hands[me()], sets = G.cardGame(s) === 'sets', can = s.phase === 'reinforce' && !away(s.turn), value = G.tradeValue(s, chosen), total = G.soldiers(chosen);
  const mine = sets && value && !s.cardBonusUsed ? chosen.map(c => G.card(c).province).filter(p => p >= 0 && s.owner[p] === me()) : [];
  if (!mine.includes(bonus)) bonus = mine[0] ?? null;
  const intro = !hand.length ? 'Aucune carte. Conquérez au moins une province pendant votre tour pour en gagner une.'
    : sets ? `Une série : trois symboles identiques ou trois différents. La prochaine vaut ${armies(G.setValue(s.trades))}.` : 'Choisissez les cartes à échanger. Plus le total de soldats est grand, plus il rapporte.';
  const table = !sets ? `<table class="rate"><tr><th>Soldats</th>${Object.keys(G.SOLDIER_TABLE).map(n => `<td class="${+n === Math.min(10, total) ? 'on' : ''}">${n}</td>`).join('')}</tr><tr><th>Armées</th>${Object.entries(G.SOLDIER_TABLE).map(([n, v]) => `<td class="${+n === Math.min(10, total) ? 'on' : ''}">${v}</td>`).join('')}</tr></table>` : '';
  const trade = value ? `Échanger contre ${armies(value)}` : sets ? 'Choisissez 3 cartes' : total ? 'Il faut au moins 2 soldats' : 'Choisissez des cartes';
  open(`<h2>Cartes de ${esc(who(me()))}</h2><p>${intro}</p>
    ${hand.length ? `<div class="hand">${hand.map(id => face(id, chosen.includes(id))).join('')}</div>` : ''}${table}
    ${!sets && total > 10 ? '<p style="margin-top:10px">Au-delà de 10 soldats, vous ne gagnez rien de plus. Gardez une carte.</p>' : ''}
    ${mine.length > 1 ? `<h3>2 armées de plus en</h3><div class="row pick" style="margin-top:6px">${mine.map(p => `<button data-bonus="${p}" aria-pressed="${p === bonus}">${name(p)}</button>`).join('')}</div>` : ''}
    <div class="row">${hand.length && can ? `<button class="gold" data-do="trade" ${value ? '' : 'disabled'}>${trade}</button>${sets ? G.findSet(hand) ? '<button data-do="find">Trouver une série</button>' : '' : '<button data-do="all">Tout choisir</button>'}` : ''}<button data-do="close">Fermer</button></div>
    ${hand.length && !can ? '<p style="margin-top:12px">Les échanges se font au début du tour, pendant les renforts.</p>' : ''}`, d => {
    if (d.do === 'find') showCards(G.findSet(hand));
    else if (d.do === 'all') showCards([...hand]);
    else if (d.bonus) showCards(chosen, +d.bonus);
    else if (d.card && can) { const id = +d.card, more = [...chosen, id]; showCards(chosen.includes(id) ? chosen.filter(c => c !== id) : sets ? more.slice(-3) : more, bonus); }
    else if (d.do === 'trade') { dlg.close(); move({ type: 'trade', cards: chosen, bonus }); }
  });
}
// The whole screen. Opened from the Home Screen icon the game already has it, and an iPhone's Safari does not offer it.
const canFill = document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen, filled = () => document.fullscreenElement || document.webkitFullscreenElement;
const fill = () => { try { const r = filled() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : canFill.call(document.documentElement); r?.catch?.(() => {}); } catch {} };
const offerFull = () => { $('wide').hidden = !canFill || !!filled() || navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches; };
$('wide').onclick = fill; offerFull();
for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, offerFull);
// The menu: a few pages, each with one kind of thing, so that nothing has to be searched for.
let page = 'partie';
function showMenu() {
  const full = canFill, on = filled(), phone = isPhone();
  const go = (act, title, text) => `<button class="line" data-do="${act}"><span><b>${title}</b>${text}</span></button>`;
  const flip = (data, on, title, text) => `<button class="line" role="switch" ${data} aria-checked="${!!on}"><span><b>${title}</b>${text}</span></button>`;
  const choose = (key, list, now, title, text) => `<div class="line"><span><b>${title}</b>${text}</span><div class="seg" role="group" aria-label="${title}">${list.map(([v, name]) => `<button data-${key}="${v}" aria-pressed="${v === now}">${name}</button>`).join('')}</div></div>`;
  const volume = (key, now, title, text) => choose(key, STEPS.map(v => [v, `${v} %`]), now, title, text);
  const hush = volume('loud', loud, phone ? 'Son des dés' : 'Tous les sons', phone ? 'Sur ce téléphone' : 'Règle tout d’un coup');
  const prudent = flip(`data-halt="${halt ? 0 : 1}"`, halt, 'Arrêt automatique des campagnes', isBoard() ? 'Pour toute la table, quand il reste peu d’armées' : phone ? 'Pour vos campagnes, quand il reste peu d’armées' : 'Quand il reste peu d’armées');
  const pages = {
    partie: ['Partie', go('regions', 'Régions et bonus', 'Les provinces de chaque région et ce qu’elle rapporte') + go('rules', 'Règles', 'Le tour, les combats et les cartes') + go('learn', 'Apprendre à jouer', 'La leçon en images')
      + (net?.table && !isBoard() ? go('guide', 'Guide du mode table', 'Où toucher, sur l’iPad et sur le téléphone') : '')
      + (phone || isBoard() ? '' : prudent)
      + (phone ? go('share', 'Partager ce téléphone', 'Jouer aussi pour un autre joueur') + (canQuit().length ? go('surrender', 'Se rendre', 'Vos armées deviennent des Neutres') : '') : '')
      + (net ? go('device', 'Changer d’appareil', 'Continuer cette partie ailleurs') + go('quit', 'Quitter la partie', 'Revenir à l’écran de départ') : go('new', 'Nouvelle partie', 'Choisir la carte, les joueurs et les options') + go('home', 'Autres jeux', 'Retour à l’accueil, la partie reste enregistrée'))],
    ...(isBoard() ? { table: ['Table', go('players', 'Joueurs', 'Qui est là, et les robots') + go('places', 'Changer les places', 'Qui est assis de quel côté') + go('guide', 'Guide du mode table', 'Où toucher, sur l’iPad et sur le téléphone')
      + choose('defence', [[5, '5 s'], [3, '3 s'], [0, 'Seuls']], defence, 'Dés du défenseur', 'Le temps pour les lancer avant qu’ils partent seuls')
      + prudent + flip(`data-turning="${turning ? 0 : 1}"`, turning, 'Tourner les noms', 'Vers le joueur dont c’est le tour')] } : {}),
    ...(phone ? { aide: ['Réglages', hush + flip(`data-hints="${hints ? 0 : 1}"`, hints, 'Indices : où toucher', 'Pendant un tour, le téléphone dit quoi toucher et sur quel appareil') + prudent] } : {
      son: ['Son', hush + (loud ? volume('music', music, 'Musique', W.tune) + Object.entries(FAMILIES).map(([k, [title, text]]) => volume(`family="${k}" data-volume`, volumes[k], title, text)).join('') : '')],
      vue: ['Affichage', choose('speed', SPEEDS, motion, 'Animations', 'Pendant une attaque, touchez la carte pour passer') + (full ? flip('data-do="full"', on, 'Plein écran', 'Cache les barres du navigateur') : '')],
    }),
  };
  if (!pages[page]) page = 'partie';
  const where = isBoard() ? `Mode table, partie ${net.code}, enregistrée` : net ? `Partie en ligne ${net.code}, enregistrée. Vous jouez ${esc(names[net.side])}` : 'Partie enregistrée après chaque coup';
  open(`<div class="menu"><h2>Menu <small>${where}</small></h2><div class="tabs" role="tablist">${Object.entries(pages).map(([k, [title]]) => `<button role="tab" data-page="${k}" aria-selected="${k === page}">${title}</button>`).join('')}</div>
    <div class="lines" role="tabpanel">${pages[page][1]}</div><button class="gold" data-do="close">Retour au jeu</button></div>`, d => {
    if (d.page) { page = d.page; return showMenu(); }
    const at = dlg.scrollTop, again = () => { keepOptions(); showMenu(); dlg.scrollTop = at; };
    if (d.loud) { setLoud(+d.loud); if (!phone) sound('place'); return again(); }
    if (d.music) { music = +d.music; playMusic(); return again(); }
    if (d.family) { volumes[d.family] = +d.volume; setVolumes(volumes); sound(FAMILIES[d.family][2]); return again(); }   // heard at once
    if (d.defence) { defence = +d.defence; keepOptions(); sendPace(); return showMenu(); }
    if (d.turning) { turning = d.turning === '1'; keepOptions(); turnLabels(); draw(false); return showMenu(); }
    if (d.speed) { motion = +d.speed; keepOptions(); if (isBoard()) sendPace(); return showMenu(); }
    if (d.halt) { setHalt(d.halt === '1'); if (isBoard()) sendPace(); return showMenu(); }
    if (d.do === 'full') {
      fill();
      dlg.close();
    }
    if (d.do === 'home') { location.href = './'; return; }
    if (d.do === 'share') return showShare();
    if (d.hints) { hints = d.hints === '1'; taught = []; keepOptions(); draw(false); return showMenu(); }
    if (d.do === 'surrender') return showSurrender();
    if (d.do === 'players') return showPlayers();
    if (d.do === 'places') { dlg.close(); askPlaces(() => draw()); }
    if (d.do === 'device') online.showDevice(showMenu);
    if (d.do === 'quit') quitOnline();
    if (d.do === 'rules') showRules(showMenu);
    if (d.do === 'guide') tableGuide(ui, showMenu, { closes: true });
    if (d.do === 'learn') learn(ui, showMenu);
    if (d.do === 'regions') open(`<h2>Régions</h2><p>Une région entière rapporte des renforts à chaque tour.</p><table class="sum">${REGIONS.map((r, k) => `<tr><td style="font-size:18px;font-weight:500;color:inherit;border-bottom:1px solid #d3bd8c"><b>${r.name}</b><br>${PROVINCES.filter(p => p.region === k).map(p => p.name).join(', ')}</td><td style="font-size:20px;border-bottom:1px solid #d3bd8c">+${r.bonus}</td></tr>`).join('')}</table><div class="row"><button class="gold" data-do="close">Fermer</button></div>`);
    if (d.do === 'new') open('<h2>Nouvelle partie ?</h2><p>La partie en cours sera effacée quand vous commencerez la nouvelle.</p><div class="row"><button class="gold" data-do="go">Oui</button><button data-do="close">Non, continuer</button></div>', x => x.do === 'go' && showStart());
  });
}
// The players on this phone who may still give up.
const canQuit = () => s.phase === 'deal' || s.phase === 'over' || hidden.size ? [] : [net.side, ...net.held].sort().filter(side => s.sides[side] === 'human' && G.isPlaying(s, side) && net.kept[side] !== 'perm');
function showSurrender(side = canQuit().length === 1 ? canQuit()[0] : null) {
  if (side === null) return open(`<h2>Qui se rend ?</h2><div class="row">${canQuit().map(k => `<button data-side="${k}">${badge(k)}&nbsp;${esc(who(k))}</button>`).join('')}<button data-do="back">Retour</button></div>`, d => d.side ? showSurrender(+d.side) : showMenu());
  const others = sides().filter(k => k !== side && G.isPlaying(s, k)), on = others.some(k => s.sides[k] === 'human');
  open(`<h2>${esc(who(side))}, vous rendre&nbsp;?</h2><p>${others.length === 1 ? `${esc(who(others[0]))} gagne la partie.` : `Vos armées restent sur la carte et deviennent des Neutres : elles ne font que se défendre. ${on ? `${esc(others.map(who).join(' et '))} continuent la partie.` : 'Il ne reste que des robots, donc la partie s’arrête.'}`} Vous ne pourrez pas revenir en arrière.</p>
    <div class="row"><button class="gold" data-do="close">Continuer à jouer</button><button data-do="yes">Se rendre</button></div>`, d => { if (d.do === 'yes') { dlg.close(); net.send({ t: 'rend', side }); } });
}
// Around a table, the board can give a player's seat to a robot at any time, and give it back.
function showPlayers() {
  const active = people().filter(side => s.owner.includes(side)), free = active.filter(side => !net.robots[side]);
  const state = side => !net.robots[side] ? net.isAway(side) ? 'Pas connecté' : 'Joue' : `Robot ${LEVEL[s.levels?.[side] ?? 'normal'].toLowerCase()}, ${net.kept[side] === 'perm' ? 'jusqu’à la fin' : 'pour le moment'}`;
  open(`<h2>Joueurs</h2><ul class="folk">${active.map(side => `<li>${badge(side)}<span><b>${esc(who(side))}</b>${state(side)}</span>${net.kept[side] === 'perm' ? '' : net.robots[side] ? `<button data-give="${side}">Rendre la place</button>` : `<button data-code="${side}">Code QR</button><button data-swap="${side}" ${free.length < 2 ? 'disabled' : ''}>Remplacer par un robot</button>`}</li>`).join('')}</ul>
    ${free.length < 2 ? '<p>Il faut garder au moins un joueur.</p>' : ''}<div class="row"><button data-do="back">Retour</button></div>`, d => {
    if (d.give) { net.send({ t: 'relaie', side: +d.give }); return dlg.close(); }
    if (d.code) return net.send({ t: 'place', side: +d.code });
    d.swap ? showSwap(+d.swap) : showMenu();
  });
}
// The code of one seat: any phone that reads it takes that player's place back, with their armies and cards.
function showSeat(side, picture) {
  open(`<h2>${esc(who(side))}, reprenez votre place</h2><div class="table-lobby seat" data-side="${side}">${picture}<div><p>Visez ce code avec l’appareil photo de votre téléphone. Vos armées et vos cartes reviennent aussitôt.</p><p>Le code sert une seule fois.</p></div></div><div class="row"><button data-do="close">Fermer</button></div>`);
}
$('say').addEventListener('click', e => { if (e.target.closest('button') && s) net?.send({ t: 'place', side: s.turn }); });
function showSwap(side, level = 'normal') {
  open(`<h2>Remplacer ${esc(who(side))}</h2><p>Le robot reprend ses armées et ses cartes là où elles sont, même au milieu d’un tour.</p><h3>Niveau du robot</h3><div class="seg">${['easy', 'normal'].map(k => `<button data-level="${k}" aria-pressed="${k === level}">${LEVEL[k]}</button>`).join('')}</div>
    <div class="opts swap"><button data-how="temp"><span><b>Temporairement</b>${esc(who(side))} peut reprendre sa place à tout moment, sur son téléphone ou ici.</span></button><button data-how="perm"><span><b>Définitivement</b>Le robot joue jusqu’à la fin de la partie.</span></button></div><div class="row"><button data-do="back">Annuler</button></div>`, d => {
    if (d.level) return showSwap(side, d.level);
    if (d.how) { net.send({ t: 'relaie', side, how: d.how, level }); return dlg.close(); }
    showPlayers();
  });
}
function showRules(back) {
  open(`<h2>Règles</h2>
    <h3>But</h3><p>Éliminer tous les autres joueurs en prenant leurs provinces. Il n’est pas nécessaire d’éliminer les Neutres.</p>
    <h3>Début de partie</h3><p>Chacun lance un dé et le plus haut commence. Les 33 provinces sont distribuées au hasard, 11 par camp, ou 8 à quatre, et le dernier à jouer en reçoit une de plus. À deux joueurs avec les Neutres, chaque camp a 31 armées : à tour de rôle, placez 2 armées à vous et 1 neutre. À trois, chacun a 28 armées, à quatre 24, et en place 1 à la fois. « Placement rapide » place tout le reste au hasard.</p>
    <h3>1. Renforts</h3><p>Vous recevez une armée par groupe de 3 provinces (au moins 3), plus le bonus de chaque région que vous tenez en entier, plus vos cartes échangées. ${W.kingdoms ? "Le bonus écrit dans une région prend" : "L’écusson d’une région prend"} votre couleur quand son bonus est actif.</p>
    <h3>2. Attaque</h3><p>Depuis une province d’au moins 2 armées, attaquez une province voisine ou reliée par ${W.routes}.${W.walls} L’attaquant lance jusqu’à 3 dés, le défenseur jusqu’à 2. On compare les plus hauts dés par paires, et le défenseur gagne les égalités. Après une conquête, avancez au moins autant d’armées que de dés lancés. Quand vous attaquez les Neutres, un autre joueur lance pour eux. Qui élimine un joueur prend ses cartes. « Jusqu’au bout » relance les dés jusqu’à la conquête. Avec « garder au moins 5 », l’attaque s’arrête avant un lancer qui pourrait vous laisser moins de 5 armées. « Campagne » enchaîne les attaques : touchez les provinces à conquérir dans l’ordre, choisissez combien d’armées laisser derrière, puis lancez.</p>
    <h3>3. Fortification</h3><p>Un seul déplacement entre deux de vos provinces reliées, puis votre tour se termine.</p>
    <h3>Cartes</h3><p>Dès votre première conquête du tour, vous gagnez une carte. C’est une seule carte par tour. Les échanges se font pendant les renforts.</p>
    <p><b>1 ou 2 soldats :</b> échangez autant de cartes que vous voulez. Ce n’est jamais obligatoire. Le total de soldats donne les armées : ${Object.entries(G.SOLDIER_TABLE).map(([n, v]) => `${n} pour ${v}`).join(', ')}.</p>
    <p><b>Séries de 1993 :</b> trois symboles identiques, trois différents, ou deux cartes et un joker. Les séries valent 4, 6, 8, 10, 12, 15, puis 5 de plus à chaque fois, tous joueurs confondus. Si une carte montre une de vos provinces, elle reçoit 2 armées de plus, une fois par tour. Avec 5 cartes ou plus, l’échange est obligatoire.</p>
    <h3>Robots</h3><p>Le niveau se choisit pour chaque robot. Facile répartit ses armées au hasard et se trompe parfois. Normal vise les bonnes régions et attaque quand il a l’avantage. Difficile prépare plusieurs conquêtes d’avance, protège ses régions et gêne la région que vous visez. Aucun ne voit vos cartes ni ne change les dés.</p>
    <p style="margin-top:16px;font-size:14px">Carte : côtes de Natural Earth, relief des Terrain Tiles de Mapzen (AWS), d’après SRTM, GMTED2010 et ETOPO1.</p>
    <div class="row"><button class="gold" data-do="back">Retour</button></div>`, d => d.do === 'back' && back());
}
const quitOnline = () => { net.leave(); NET.leave(); };
function showOut() {
  sound('defeat');
  if (net) {
    const on = people().some(side => s.owner.includes(side));
    return open(`<h2>${isBoard() ? 'Partie terminée' : 'Défaite'}</h2><p>${isBoard() ? '' : s.quit?.includes(net.side) ? 'Vous avez déposé les armes. ' : 'Vous n’avez plus de province. '}${on ? 'Vous pouvez regarder la suite.' : sides().filter(side => G.isPlaying(s, side)).length > 1 ? 'Les robots ont gagné.' : 'Le robot a gagné.'}</p><div class="row">${on ? '' : '<button class="gold" data-do="again">Rejouer ensemble</button>'}<button data-do="close">Voir la carte</button><button data-do="quit">Quitter</button></div>`, d => d.do === 'again' ? net.again() : d.do === 'quit' && quitOnline());
  }
  open(`<h2>Défaite</h2><p>Vous n’avez plus de province. Les robots continuent sans vous.</p><div class="row"><button class="gold" data-do="new">Nouvelle partie</button><button data-do="watch">Regarder la fin</button></div>`, d => {
    if (d.do === 'new') return showStart();
    fast = true; dlg.close(); draw();
  }, true);
}
// Golden laurel: the wreath and the falling leaves use the same leaf.
const LEAF = 'M0 0Q4.5-5.5 14 0 4.5 5.5 0 0z';
const leafAt = (x, y, turn, size = 1, fill = 'url(#gold)') => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(0)}) scale(${size})"><path d="${LEAF}" fill="${fill}" stroke="#6b470b" stroke-width=".8"/><path d="M1 0H11" stroke="#8a5f12" stroke-width=".7"/></g>`;
const GOLD = '<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0b0"/><stop offset=".45" stop-color="#e9b93f"/><stop offset="1" stop-color="#a87418"/></linearGradient>';
const LAUREL = (() => {
  const half = Array.from({ length: 12 }, (_, i) => {
    const a = Math.PI / 2 - .2 - i * .215, d = a * 180 / Math.PI, at = r => [Math.cos(a) * r, Math.sin(a) * r], size = 1.12 - i * .03;
    return leafAt(...at(41), d - 50, size) + leafAt(...at(38), d - 132, size) + (i % 3 === 1 ? `<circle cx="${at(47)[0].toFixed(1)}" cy="${at(47)[1].toFixed(1)}" r="2.2" fill="#c9363a" stroke="#5a0d10" stroke-width=".7"/>` : '');
  }).join('');
  return `<circle r="39.5" fill="none" stroke="#8a5f12" stroke-width="1.8" stroke-dasharray="218 30" transform="rotate(-68)"/>${half}<g transform="scale(-1 1)">${half}</g>
    <g fill="#a3181d" stroke="#5a0d10" stroke-width=".8" stroke-linejoin="round"><path d="M-2 40-19 60l7-.5 3 6.500L3 43zM2 40 19 60l-7-.5-3 6.500L-3 43z"/><path d="M0 41Q-11 32-14 40T0 41Q11 32 14 40T0 41z"/><circle cy="40.5" r="3.2" fill="url(#gold)"/></g>`;
})();
// On the Chinese map: a wreath of plum blossom, and its petals fall.
const PETAL = 'M0 0C5-6 12-5 14 0 12 5 5 6 0 0z';
const blossom = (x, y, size) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${size})">${[0, 72, 144, 216, 288].map(a => `<path d="M0 0C-6-4-5-11 0-10.500 5-11 6-4 0 0z" transform="rotate(${a + x * 7 | 0})" fill="#f7a9bf" stroke="#a33a5e" stroke-width=".8"/>`).join('')}<circle r="2.6" fill="#ffd970" stroke="#a33a5e" stroke-width=".7"/></g>`;
const PLUM = (() => {
  const half = Array.from({ length: 9 }, (_, i) => { const a = Math.PI / 2 - .25 - i * .285, r = i % 2 ? 44 : 37; return blossom(Math.cos(a) * r, Math.sin(a) * r, i % 2 ? .62 : .82 - i * .02); }).join('');
  return `<circle r="40" fill="none" stroke="#5b3326" stroke-width="3" stroke-dasharray="218 33.3" transform="rotate(-66)"/>${half}<g transform="scale(-1 1)">${half}</g><g fill="var(--wine)" stroke="#4a1029" stroke-width=".8" stroke-linejoin="round"><path d="M-2 40-19 60l7-.5 3 6.500L3 43zM2 40 19 60l-7-.5-3 6.500L-3 43z"/><path d="M0 41Q-11 32-14 40T0 41Q11 32 14 40T0 41z"/><circle cy="40.5" r="3.2" fill="url(#gold)"/></g>`;
})();
function showWin() {
  const w = s.winner, shown = sides().filter(side => s.sides[side] !== 'neutral' || s.quit?.includes(side));
  const row = (title, cell, help = '') => `<tr><th scope="row">${title}${help && `<small>${help}</small>`}</th>${shown.map(side => `<td class="${side === w ? 'w' : ''}">${cell(side)}</td>`).join('')}</tr>`;
  const dice = side => { const l = luck(stats, side); return l.average === null ? '–' : `${l.average.toFixed(2).replace('.', ',')}<small>${['malchance', 'normale', 'chance'][l.sign + 1]}</small>`; };
  // Around a table the leaves and the wreath are for the map; a phone gives the result, still.
  const petals = motion && !isPhone() ? Array.from({ length: 22 }, (_, i) => `<i style="left:${(i * 37 + 5) % 100}%;animation-delay:${(i * .43 % 4).toFixed(2)}s;animation-duration:${(3.8 + i % 5 * .5).toFixed(1)}s"><svg viewBox="-1 -6 16 12">${W.plum ? `<path d="${PETAL}" fill="#f7a9bf" stroke="#c75f82" stroke-width=".7"/>` : leafAt(0, 0, 0)}</svg></i>`).join('') : '';
  open(`<div class="triumph">${petals}${isPhone() ? '' : `<svg class="wreath" viewBox="-60 -56 120 124" aria-hidden="true"><defs>${GOLD}</defs>${W.plum ? PLUM : LAUREL}<g transform="scale(2.3)">${token(w)}</g></svg>`}<h2>${beaten() ? 'Défaite' : isPhone() && here(w) && !net.held.length ? 'Victoire !' : `Victoire de ${esc(who(w))} !`}</h2><p>${beaten() ? `${esc(who(w))} domine` : s.quit?.length && new Set(s.owner).size > 1 ? 'Le dernier adversaire s’est rendu' : W.won} après ${many(s.round, 'tour')} de jeu.</p></div><div class="meander"></div>
    <table class="recap"><thead><tr><td></td>${shown.map(side => `<th scope="col" class="${side === w ? 'w' : ''}">${badge(side)}${esc(names[side])}</th>`).join('')}</tr></thead><tbody>
    ${row('Provinces conquises', side => stats.conquests[side])}
    ${row('Batailles gagnées', side => `${stats.wins[side]}<small>sur ${stats.fights[side]}</small>`, 'en attaque et en défense')}
    ${row('Armées détruites', side => stats.killed[side])}
    ${row('Armées perdues', side => stats.lost[side])}
    ${row('Moyenne aux dés', dice, 'un dé normal fait 3,5')}</tbody></table>
    ${stats.since > 1 ? `<p style="font-size:15px;margin-top:10px">Compté depuis le tour ${stats.since}.</p>` : ''}
    <div class="row"><button class="gold" data-do="new">${net ? 'Rejouer ensemble' : 'Nouvelle partie'}</button>${net ? '<button data-do="quit">Quitter</button>' : ''}<button data-do="close">${isPhone() ? 'Fermer' : 'Voir la carte'}</button></div>`, d => d.do === 'quit' ? quitOnline() : d.do === 'new' && (net ? net.again() : showStart()));
}

setLoud(loud); zoom.start(map, $('zoom'), () => motion);
const kept = load(); if (kept) { names = kept.names; wish.sides = kept.s.sides ?? wish.sides; typed = names.map((n, i) => wish.sides[i] === 'human' && n !== MAPS[kept.s.map].plain[i] ? n : ''); }
if (kept) wish.map = kept.s.map;
if (kept?.s.cards) wish.cards = kept.s.cards;
if (kept?.s.levels) wish.levels = wish.levels.map((l, i) => kept.s.levels[i] ?? l);
// The last choices made on this screen, even after a game is over.
try { const o = JSON.parse(localStorage.getItem(OPTIONS)); if ([3, 4].includes(o?.wish?.sides?.length) && o.wish.levels?.length >= 3) wish = { ...wish, cards: 'soldiers', ...o.wish, levels: wish.levels.map((l, i) => o.wish.levels[i] ?? l) }; if (o?.typed?.length >= 3) typed = typed.map((t, i) => String(o.typed[i] ?? t)); } catch {}
s = kept ? kept.s : G.newGame(random, { map: wish.map }); draw();
// An invitation link goes straight to its game.
const invited = /(partie|retour)=/.test(location.hash + location.search);
kept || seen() || invited ? showStart() : offer(ui, showStart);
online.init(NET);
// A phone that only joins someone's table does not need the whole game: it is kept at an ordinary opening.
if (!invited && !/place=/.test(location.search)) offline.init(() => { const p = $('kept'); if (p) p.textContent = offline.line(); });
