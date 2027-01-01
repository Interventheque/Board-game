// The screen of Block-S: everyone on one device, with or without robots, and without Internet.
import * as R from './rules.js';
import { botMove } from './bot.js';
import * as glass from '../../js/glass.js';
import { COLOURS, style, count, esc, wide, tall, glassPiece, copy as copied, fill as fillDrawer, forget } from './drawer.js';
import { Table, net, look, slotOf } from './table.js';
import { drag, LIFT } from '../../js/drag.js';
import * as offline from '../../js/offline.js';
import { around, fit, usual, ends, shifted, canSit, ANGLE, SIDES } from '../../js/seats.js';
import { BUTTON as FULL } from '../../js/fullscreen.js';
import { knock, rise, quiet, setSound } from './sound.js';
import { STEPS, level } from '../../js/volume.js';

const $ = id => document.getElementById(id), boardBox = $('board'), held = $('held'), marks = $('marks'), dlg = $('dlg');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, wait = ms => new Promise(ok => setTimeout(ok, ms));
const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }, keep = (key, v) => { try { v === null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(v)); } catch {} };
const SAVED = 'block-s-partie', OPTIONS = 'block-s-options';
const wish = Object.assign({ seats: ['human', 'human', 'human', 'none'], names: ['', '', '', ''], level: 'normal', sound: 100, first: 0, around: true, sides: [null, null, null, null] }, read(OPTIONS)); wish.sound = level(wish.sound); setSound(wish.sound);

let s = null, run = 0;            // run: changes with every game, so that a robot of an old one stops
let C = 0, M = 0, dpr = 1;         // side of a square and width of the frame, in screen pixels
let pick = null;                   // the piece in hand: { piece, cells, x, y, ok, why }, x and y in squares, null while still in the drawer
let note = '', busy = false, fits = new Map();
const u = v => v / dpr, me = () => s.players[s.turn], tint = who => COLOURS[s.players[who].colour].c;
// Whose pieces are in the panel: the player to move, or the next person while a robot plays.
const viewer = () => { const n = s.players.length; for (let k = 0; k < n; k++) { const i = (s.turn + k) % n; if (!s.players[i].bot && !s.players[i].out) return i; } return Math.max(0, s.players.findIndex(p => !p.bot)); };
const human = () => s && !s.over && !busy && !me().bot;

// ---- Drawing
const copy = p => copied(p, dpr);
function paint(cells, who) {
  const x = Math.min(...cells.map(c => c[0])), y = Math.min(...cells.map(c => c[1])), p = glassPiece(cells.map(([a, b]) => [a - x, b - y]), tint(who), C);
  $('pieces').getContext('2d').drawImage(p.canvas, M + x * C - p.pad, M + y * C - p.pad);
}
function measure() {
  dpr = Math.min(3, devicePixelRatio || 1);
  const side = Math.floor(boardBox.clientWidth * dpr), m = Math.round(side * (boardBox.clientWidth < 500 ? .014 : .034));
  C = Math.floor((side - 2 * m) / s.size); M = Math.floor((side - C * s.size) / 2);
  const ground = glass.board(s.size, C, M), g = $('ground'), all = 2 * M + C * s.size;
  for (const c of [g, $('pieces')]) { c.width = c.height = all; c.style.width = c.style.height = u(all) + 'px'; }
  g.getContext('2d').drawImage(ground, 0, 0); marks.setAttribute('viewBox', `0 0 ${boardBox.clientWidth * dpr} ${boardBox.clientWidth * dpr}`);
  for (const m of s.moves) paint(m.cells, m.who);
}
const squares = (cells, name, grow) => cells.map(([x, y]) => `<rect class="${name}" x="${M + x * C - grow}" y="${M + y * C - grow}" width="${C + 2 * grow}" height="${C + 2 * grow}" rx="${grow * 1.5}"/>`).join('');
// The outline of a piece already placed, side by side.
const outline = cells => { const has = new Set(cells.map(String)); return `<path class="last" d="${cells.flatMap(([x, y]) => [[0, -1, 0, 0, 1, 0], [1, 0, 1, 0, 1, 1], [0, 1, 0, 1, 1, 1], [-1, 0, 0, 0, 0, 1]].filter(([a, b]) => !has.has(`${x + a},${y + b}`)).map(([, , a, b, c, d]) => `M${M + (x + a) * C} ${M + (y + b) * C}L${M + (x + c) * C} ${M + (y + d) * C}`)).join('')}" style="stroke-width:${3 * dpr}"/>`; };
function drawMarks(aim = null) {
  let out = '';
  if (s && !s.over) {
    const last = s.moves.slice(-s.players.length + 1).filter(m => m.who !== s.turn); if (!busy) out += last.map(m => outline(m.cells)).join('');
    // The corner of each player, until the first piece is there.
    s.starts.forEach(([x, y], who) => { if (R.fresh(s, who)) out += `<rect class="corner${who === s.turn && human() ? ' beat' : ''}" x="${M + x * C + C * .06}" y="${M + y * C + C * .06}" width="${C * .88}" height="${C * .88}" rx="${C * .1}" fill="${tint(who)}"/>`; });
  }
  if (aim) out += squares(aim, 'aim soft', 0); else if (pick?.ok) out += squares(there(), 'aim', 3 * dpr);
  marks.style.setProperty('--c', tint(s.turn)); marks.innerHTML = out;
}
const there = () => pick.cells.map(([x, y]) => [x + pick.x, y + pick.y]);
function drawHeld() {
  held.hidden = !pick || pick.x === null; if (held.hidden) return;
  const key = `${tint(s.turn)}${pick.cells}${C}`;
  if (held.dataset.key !== key) { const p = glassPiece(pick.cells, tint(s.turn), C, 1), c = copy(p); c.style.left = c.style.top = -u(p.pad) + 'px'; held.replaceChildren(c); held.dataset.key = key; }
  held.style.transform = `translate(${u(M + pick.x * C)}px,${u(M + pick.y * C)}px)`; held.classList.toggle('bad', !pick.ok && !pick.air);
}
function drawDrawer(all = false) {
  if (panels.length === 1) fill(main, viewer(), human());
  else for (const p of panels) if (!p.away && (all || p.who === s.turn)) fill(p, p.who, p.who === s.turn && human());
  publish();
}
function fill({ drawer, angle }, who, active) {
  const p = s.players[who], own = s.over && panels.length === 1 ? [] : p.left, mine = active ? pick : null; drawer.classList.toggle('wait', !active && panels.length === 1);
  fillDrawer(drawer, { own, shape: i => mine?.piece === i ? mine.cells : p.ways?.[i] ?? R.SHAPES[i], colour: tint(who), active, no: new Set(active ? own.filter(i => !fits.get(i)) : []), sel: mine?.piece, out: mine && mine.x !== null, angle, top: Math.min(34, u(C) * 1.05), dpr });
}
const WHY = { out: 'Elle dépasse du plateau.', taken: 'Il y a déjà une pièce ici.', side: 'Jamais côte à côte avec vos pièces.', corner: 'Elle doit toucher un coin d’une de vos pièces.', start: 'Commencez dans votre coin.' };
function words() {
  if (s.over) return 'Partie terminée.';
  const each = panels.length > 1, name = esc(me().name); if (me().bot) return each ? 'Le robot joue…' : `${note}${name} joue…`;
  if (!pick) return each ? 'À vous, touchez une pièce.' : `${note}${name}, à vous. Touchez une pièce.`;
  if (pick.x === null) return R.fresh(s, s.turn) ? 'Glissez-la dans votre coin.' : 'Glissez-la, ou touchez le plateau.';
  return pick.ok ? 'Maintenez-la pour la poser. Touchez-la pour la tourner.' : WHY[pick.why];
}
const MENU = '<button class="menu" data-menu aria-label="Menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.500h16M4 12h16M4 17.500h16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>';
function drawPanel() {
  game.classList.toggle('over', s.over);
  const each = panels.length > 1, look = (p, i) => `chip${i === s.turn && !s.over ? ' on' : ''}${p.out ? ' out' : ''}`, inside = (p, i) => `<i></i><span>${esc(p.name)}</span><b>${each ? count(R.squares(s, i)) : R.squares(s, i)}</b>`;
  if (each) for (const { el, chip, who, away } of panels) { if (away) continue; const p = s.players[who]; el.classList.toggle('on', who === s.turn && !s.over); chip.className = look(p, who); chip.style.cssText = style(p.colour); chip.innerHTML = inside(p, who); }
  else {
    const chips = $('chips'); chips.style.setProperty('--n', s.players.length);
    chips.innerHTML = s.players.map((p, i) => `<div class="${look(p, i)}" style="${style(p.colour)}">${inside(p, i)}</div>`).join('') + `<div class="tools">${FULL}${MENU}</div>`;
  }
  game.style.setProperty('--turn', s.over ? 'transparent' : tint(s.turn)); buttons();
}
// What each panel says. Around a tablet everyone has a line of their own.
function buttons() {
  if (panels.length === 1) { main.say.innerHTML = words(); return; }
  for (const { say, who, away } of panels) { if (away) continue; const text = s.over ? '' : who === s.turn ? words() : idle(who); if (say.innerHTML !== text) say.innerHTML = text; }
  publish();
}
const idle = who => { const p = s.players[who]; return !p.out ? '' : p.left.length ? 'Plus de place pour jouer.' : 'Tout est placé !'; };

// ---- The phones of the people on the long sides, see table.js
let table = null, later2 = 0, alone = 0;
const away = who => panels[who]?.away && !s.players[who].bot, slot = who => slotOf(s.players[who].side);   // the slot stays the same when the picture turns
// What a phone says: its player looks at the phone to choose, then at the board.
function told(who) {
  if (s.over) { const best = R.ranking(s).filter(r => r.rank === 1).map(r => r.who); return best.includes(who) ? best.length > 1 ? 'Égalité, vous gagnez aussi !' : 'Vous gagnez !' : 'Partie terminée.'; }
  if (who !== s.turn) return idle(who); if (!pick) return 'À vous, touchez une pièce.';
  if (pick.x === null) return R.fresh(s, who) ? 'Touchez maintenant votre coin du plateau.' : 'Touchez maintenant le plateau.';
  return pick.ok ? 'Sur le plateau, maintenez la pièce pour la poser.' : WHY[pick.why] ?? '';
}
function publish() {
  if (!table) return; clearTimeout(later2);
  later2 = setTimeout(() => {
    const view = {}; if (!table) return;
    s.players.forEach((p, who) => {
      if (!away(who)) return; const on = who === s.turn && human();
      view[slot(who)] = { n: s.moves.length, name: p.name, colour: p.colour, left: p.left, out: p.out, on, say: told(who), ...on && { no: p.left.filter(i => !fits.get(i)), pick: pick && { i: pick.piece, cells: pick.cells, out: pick.x !== null } } };
    });
    table.tell(view); watch();
  }, 30);
}
const missing = () => s.players.filter((p, who) => away(who) && !p.out && !table?.has(slot(who)));
// Someone whose phone went out cannot play: after a moment, the codes come back.
function watch() {
  const lost = table && !joining && !s.over && !dlg.open && away(s.turn) && !table.has(slot(s.turn));
  if (!lost) { clearTimeout(alone); alone = 0; } else alone ||= setTimeout(() => { alone = 0; if (table && away(s.turn) && !table.has(slot(s.turn)) && !s.over) join(); }, 5000);
}
let joining = false;
// The codes, each in front of the person who scans it.
function join() {
  if (!table || !panels.some((_, who) => away(who))) return; joining = true; dlg.close(); const sheet = $('join'), box = game.getBoundingClientRect(), wait = missing(); sheet.hidden = false;
  const cards = s.players.map((p, who) => {
    if (!away(who)) return ''; const here = table.has(slot(who)), a = panels[who].angle, side = SIDES.find(k => ANGLE[k] === a), up = Math.abs(a) !== 90, w = Math.min(500, up ? box.width * .6 : box.height * .6), h = 222, gap = h / 2 + 18;
    const at = { bas: [box.width / 2, box.height - gap], haut: [box.width / 2, gap], gauche: [gap, box.height / 2], droite: [box.width - gap, box.height / 2] }[side];
    return `<div class="code" style="${style(p.colour)};left:${at[0] - w / 2}px;top:${at[1] - h / 2}px;width:${w}px;height:${h}px;transform:rotate(${a}deg)">${here ? '<div class="done">✓</div>' : table.code(slot(who)) || '<div class="done">…</div>'}<div><b>${esc(p.name)}</b><p>${here ? 'Votre téléphone est prêt.' : 'Visez ce code avec l’appareil photo de votre téléphone.'}</p></div></div>`;
  }).join('');
  const free = !wait.length || !wait.includes(me()) && s.moves.length > 0;
  sheet.innerHTML = `${cards}<div class="middle"><p>${!table.on ? 'Connexion à Internet…' : wait.length ? `On attend ${wait.map(p => esc(p.name)).join(' et ')}.` : 'Tout le monde est là.'}</p>${free ? '<button class="go" data-join="go">Continuer</button>' : ''}<button data-join="pass">On se passe la tablette</button></div>`;
}
function joined() { joining = false; $('join').hidden = true; $('join').innerHTML = ''; draw(); robots(); }
$('join').addEventListener('click', e => { const d = e.target.closest('button')?.dataset.join; if (d === 'go') joined(); if (d === 'pass') { joining = false; $('join').hidden = true; s.table = false; for (const p of s.players) p.side = null; save(); start(); } });
function phoneChanged() {
  if (!table) return; publish(); if (!joining) return watch();
  const waited = $('join').querySelectorAll('svg.qr').length; join(); if (!missing().length && waited) setTimeout(() => { if (joining && !missing().length) joined(); }, 900);
}
function phoneTook(k, piece, n) { const who = s.turn; if (away(who) && slot(who) === k && human() && !joining && !dlg.open && n === s.moves.length && me().left.includes(piece)) touchPiece(piece); else { table.said = ''; publish(); } }

// ---- The panels. When the device is passed around there is one, for the player to move; around a tablet, one per player, always there.
const game = document.querySelector('.game'), main = { el: $('panel'), drawer: $('drawer'), say: $('say'), angle: 0 };
let panels = [main];
const panel = () => panels.length > 1 ? panels[s.turn] : main;
// Lays the screen out again: for a new game, or when its size changes.
function arrange() {
  const turn = screen.orientation?.angle ?? 0, sides = s.players.map(p => shifted(p.side ?? null, turn - (s.angle ??= turn))), sit = canSit(game) && (s.table || [1, 2].includes(sides.filter(Boolean).length));   // the strips hold two people; robots fill what is left
  for (const p of panels) if (p !== main) p.el?.remove();
  game.classList.toggle('around', sit); game.classList.toggle('phones', sit && !!s.table); $('corner').hidden = !sit; boardBox.removeAttribute('style'); panels = [main];
  if (!sit) return;
  main.drawer.replaceChildren(); main.drawer.state = main.say.textContent = '';
  const all = around(game, sides, !!s.table); fit(boardBox, all.board); fit($('corner'), all.tools); $('corner').innerHTML = FULL + MENU;
  panels = all.panels.map((box, who) => {
    if (box.away) return { who, angle: box.angle, away: true };
    const el = document.createElement('section'); el.className = `place${box.w > box.h ? box.w < 560 ? ' flat short' : ' flat' : ''}`; game.append(el);
    el.innerHTML = '<div class="info"><div class="chip"></div><p class="say" aria-live="polite"></p></div><div class="drawer"></div>'; fit(el, box); el.style.setProperty('--c', tint(who));
    const p = { el, who, angle: box.angle, drawer: el.querySelector('.drawer'), say: el.querySelector('.say'), chip: el.querySelector('.chip') }; wire(p); return p;
  });
}
function draw() {
  fits = new Map(); if (human()) { const from = R.openings(s, s.turn); for (const i of me().left) fits.set(i, R.canPlace(s, s.turn, i, from)); }
  drawPanel(); drawDrawer(true); drawMarks(); drawHeld();
}

// ---- The piece in hand
const REACH = 2.3;   // how far, in squares, a piece jumps to a place where it fits
function nearest(x, y, reach = REACH) {
  let best = null, d = reach; for (const p of R.spots(s, s.turn, pick.cells)) { const e = Math.hypot(p.x - x, p.y - y); if (e < d) { d = e; best = p; } } return best;
}
function settle(x, y, reach) {
  x = Math.max(0, Math.min(s.size - wide(pick.cells), x)); y = Math.max(0, Math.min(s.size - tall(pick.cells), y));
  const spot = nearest(x, y, reach); pick.air = false;
  if (spot) { pick.x = spot.x; pick.y = spot.y; pick.ok = true; } else { pick.x = Math.round(x); pick.y = Math.round(y); pick.ok = false; pick.why = R.problem(s, s.turn, there()); }
  held.classList.add('glide'); drawHeld(); drawMarks(); buttons();
}
function choose(piece) { if (pick?.piece !== piece) pick = { piece, cells: me().ways?.[piece] ?? R.SHAPES[piece], x: null, y: null, ok: false }; }
// Every way the piece fits over one square, one place per way: the one nearest to the middle of the board.
function ways(piece, [x, y]) {
  const mid = (s.size - 1) / 2;
  return R.WAYS[piece].flatMap(cells => {
    const list = cells.map(([a, b]) => ({ cells, x: x - a, y: y - b })).filter(p => !R.problem(s, s.turn, cells.map(([a, b]) => [a + p.x, b + p.y]))), far = p => Math.hypot(p.x + wide(cells) / 2 - mid, p.y + tall(cells) / 2 - mid);
    return list.length ? [list.sort((a, b) => far(a) - far(b))[0]] : [];
  });
}
// Puts the piece in hand over a square, turned so that it fits. Again on the same square: the next way.
function over(square) {
  const list = ways(pick.piece, square); if (!list.length) return false;
  const now = list.findIndex(w => String(w.cells) === String(pick.cells)), shown = pick.x !== null && pick.ok && there().some(c => String(c) === String(square)), way = list[now < 0 ? 0 : shown ? (now + 1) % list.length : now];
  pick.cells = way.cells; (me().ways ??= {})[pick.piece] = way.cells; settle(way.x, way.y); drawDrawer(); return true;
}
// The squares where the piece in hand can begin. Not shown: they only help a touch to find its place.
let seen = {};
function points() {
  const key = `${run}:${s.moves.length}:${pick?.piece}`; if (seen.key !== key) { const all = R.openings(s, s.turn); seen = { key, list: pick ? all.filter(o => ways(pick.piece, o).length) : all }; }
  return seen.list;
}
// A touch on the piece: the next quarter turn that fits over the same point, or else a plain quarter turn.
function turnHere(square) {
  const list = square ? ways(pick.piece, square) : []; let cells = pick.cells;
  for (let k = 0; k < 3; k++) { cells = R.turned(cells); const way = String(cells) !== String(pick.cells) && list.find(w => String(w.cells) === String(cells)); if (way) { pick.cells = way.cells; (me().ways ??= {})[pick.piece] = way.cells; settle(way.x, way.y); return drawDrawer(); } }
  change(R.turned); if (pick.ok === false) pick.at = square;   // the next touches come back to the same point
}
function touchedOpening(p) { let best = null, d = 1.3; for (const o of points()) { const e = Math.hypot(o[0] + .5 - p.x, o[1] + .5 - p.y); if (e < d) { d = e; best = o; } } return best; }
function change(how) {
  if (!human() || !pick) return;
  const cells = how(pick.cells), x = pick.x, mx = x + (wide(pick.cells) - wide(cells)) / 2, my = pick.y + (tall(pick.cells) - tall(cells)) / 2;
  pick.cells = cells; (me().ways ??= {})[pick.piece] = cells; if (x !== null) settle(mx, my); else buttons(); drawDrawer();
}
const inBoard = (x, y) => { const b = boardBox.getBoundingClientRect(); return { x: ((x - b.left) * dpr - M) / C, y: ((y - b.top) * dpr - M) / C, over: x > b.left && x < b.right && y > b.top && y < b.bottom }; };
// Where the corner of the piece goes for a finger at x, y. Above the finger, but less and less near the bottom of the screen, where there would be no room left.
function carried(thing, x, y, e) {
  if (thing.grab) { const p = inBoard(x, y); return { x: p.x - thing.grab[0], y: p.y - thing.grab[1], over: p.over }; }
  const turn = panel().angle * Math.PI / 180, ux = Math.round(Math.sin(turn)), uy = -Math.round(Math.cos(turn)), behind = ux ? (ux > 0 ? x : innerWidth - x) : uy < 0 ? innerHeight - y : y;   // ux, uy: away from the player
  const lift = (LIFT[e.pointerType] ?? 0) * Math.min(1, Math.max(0, behind / 170)), p = inBoard(x + ux * lift, y + uy * lift), on = p.over || inBoard(x, y).over, w = wide(pick.cells), h = tall(pick.cells), part = lift > 30 ? .3 : 0;
  return { x: p.x - w / 2 + ux * w * part, y: p.y - h / 2 + uy * h * part, over: on };
}
const hand = {
  move(thing, x, y, e) {
    release(); if (thing.done || !human()) return; if (thing.piece !== undefined && pick?.piece !== thing.piece) { choose(thing.piece); drawDrawer(); } if (!pick) return;
    if (!thing.going) { thing.going = true; held.classList.remove('glide'); panel().drawer?.querySelector(`[data-piece="${pick.piece}"]`)?.classList.add('out'); }
    const p = carried(thing, x, y, e); Object.assign(pick, { x: p.x, y: p.y, ok: false, air: true });
    drawHeld(); drawMarks(p.over ? nearest(p.x, p.y)?.cells ?? [] : []);
  },
  drop(thing, x, y, moved, e) {
    release(); if (thing.done || !human()) return;
    if (!moved) return thing.tap(x, y);
    if (!pick) return; const p = carried(thing, x, y, e); if (!p.over) return back();
    settle(p.x, p.y); if (pick.ok) return;
    // It does not fit this way round: turn it for the nearest point under it, if there is one.
    const gap = ([a, b]) => Math.min(...there().map(([c, d]) => Math.hypot(a - c, b - d))), near = R.openings(s, s.turn).map(o => [gap(o), o]).filter(o => o[0] < 2).sort((a, b) => a[0] - b[0]);
    for (const [, o] of near) if (over(o)) return;
  },
  cancel(thing) { release(); if (pick && thing.going) back(); },
};
function back() { Object.assign(pick, { x: null, y: null, ok: false, air: false }); drawHeld(); drawMarks(); buttons(); drawDrawer(); }
// A piece touched in a drawer: in hand, in the place of the one on the board if there was one. Touched again, it goes back.
function touchPiece(piece) {
  if (pick?.piece !== piece) { const old = pick?.ok ? there() : null; choose(piece); draw(); if (old) { const o = R.openings(s, s.turn).find(a => old.some(c => String(c) === String(a))); if (o) over(o); } }
  else if (pick.x !== null) back(); else { pick = null; draw(); }
}
function wire({ drawer, who }) {
  drag(drawer, { ...hand, pick(e) { const b = e.target.closest('.slot'); if (!human() || !b || (who ?? s.turn) !== s.turn) return null; const piece = +b.dataset.piece; return { piece, tap() { touchPiece(piece); } }; } });
  drawer.addEventListener('contextmenu', e => e.preventDefault());
  drawer.addEventListener('keydown', e => { const b = e.target.closest('.slot'); if (b && (e.key === 'Enter' || e.key === ' ') && human() && (who ?? s.turn) === s.turn) { e.preventDefault(); if (pick?.piece === +b.dataset.piece && pick.ok) return confirm(); choose(+b.dataset.piece); const p = R.spots(s, s.turn, pick.cells)[0]; if (p) settle(p.x, p.y); draw(); } });
}
wire(main);
drag(boardBox, { ...hand, pick(e) {
  if (!human() || e.target.closest('button')) return null;
  if (!pick) return null;
  const p = inBoard(e.clientX, e.clientY), on = pick.x !== null && there().some(([x, y]) => p.x > x - .6 && p.x < x + 1.6 && p.y > y - .6 && p.y < y + 1.6);
  const since = performance.now(), thing = { grab: on ? [p.x - pick.x, p.y - pick.y] : [wide(pick.cells) / 2, tall(pick.cells) / 2], tap() {
    const mine = pick.x !== null && there().find(([x, y]) => p.x > x - .3 && p.x < x + 1.3 && p.y > y - .3 && p.y < y + 1.3), square = mine ? points().find(o => there().some(c => String(c) === String(o))) : touchedOpening(p);
    if (mine) { if (performance.now() - since < TAP) turnHere(pick.ok ? square : pick.at); return; }
    if (square && over(square)) return;
    settle(p.x - wide(pick.cells) / 2, p.y - tall(pick.cells) / 2, 1.5);
  } };
  if (on && pick.ok && there().some(([x, y]) => p.x > x - .3 && p.x < x + 1.3 && p.y > y - .3 && p.y < y + 1.3)) hold(thing, e.clientX, e.clientY);
  return thing;
}, slack: 12 });
boardBox.addEventListener('contextmenu', e => e.preventDefault());
function confirm() { if (!human() || !pick?.ok) return; const { piece } = pick, cells = there(); pick = null; played(piece, cells); }
// Holding the finger on the piece places it. Light spreads inside the piece from the finger; lifting or moving the finger stops it.
const HOLD = 400, TAP = 220;   // a shorter touch than TAP turns the piece
let holding = null;
function hold(thing, x, y) {
  const p = inBoard(x, y), px = u((p.x - pick.x) * C), py = u((p.y - pick.y) * C), side = u(C), w = wide(pick.cells) * side, h = tall(pick.cells) * side;
  const reach = Math.max(...[[0, 0], [w, 0], [0, h], [w, h]].map(([a, b]) => Math.hypot(a - px, b - py))), ring = Math.min(w, h) < 46 || Math.max(w, h) < 90;
  const light = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); light.setAttribute('class', 'light'); light.setAttribute('width', w); light.setAttribute('height', h);
  light.innerHTML = `<clipPath id="shape">${pick.cells.map(([a, b]) => `<rect x="${a * side}" y="${b * side}" width="${side + .5}" height="${side + .5}"/>`).join('')}</clipPath><g clip-path="url(#shape)"><circle cx="${px}" cy="${py}" r="${reach}"/></g>${ring ? `<path class="ring" pathLength="1" d="M${px} ${py - 46}a46 46 0 1 1 -.01 0"/>` : ''}`;
  held.append(light);
  const time = { delay: 70, duration: HOLD - 70, fill: 'both', easing: 'linear' }, c = light.querySelector('circle'); c.style.transformOrigin = `${px}px ${py}px`;
  c.animate([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], time); light.querySelector('.ring')?.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], time);
  rise(); holding = { light, timer: setTimeout(() => { const { light } = holding; holding = null; light.remove(); thing.done = true; confirm(); }, HOLD) };
}
function release() { if (!holding) return; clearTimeout(holding.timer); quiet(); holding.light.remove(); holding = null; }

// ---- The game goes on
const save = () => keep(SAVED, s.over ? null : s);
function played(piece, cells) {
  const who = s.turn, stopped = R.place(s, piece, cells); paint(cells, who); knock(); save();
  // A player who stops by placing the very last piece has nothing left to be told.
  const names = stopped.filter(i => s.players[i].left.length).map(i => esc(s.players[i].name)); note = names.length ? `${names.join(' et ')} ne ${names.length > 1 ? 'peuvent' : 'peut'} plus jouer. ` : '';
  busy = false; draw(); if (s.over) return finish(); robots();
}
async function robots() {
  if (s.over || !me().bot || joining) return;
  const game = run, alone = s.players.every(p => p.bot || p.out); await wait(alone ? 250 : note ? 1300 : 550); if (game !== run || dlg.open || joining) return;
  const m = botMove(s, me().bot), x = Math.min(...m.cells.map(c => c[0])), y = Math.min(...m.cells.map(c => c[1]));
  busy = true;
  if (!calm) {
    // The piece comes from its player's name and lands on the board.
    const p = glassPiece(m.cells.map(([a, b]) => [a - x, b - y]), tint(s.turn), C, 1), c = copy(p), box = boardBox.getBoundingClientRect(), chip = panel().chip ?? $('chips').children[s.turn], from = chip?.getBoundingClientRect() ?? { left: box.left + box.width / 2, top: box.top };
    c.style.cssText += ';position:absolute;z-index:3;left:0;top:0;pointer-events:none'; boardBox.append(c); drawMarks();
    const end = `translate(${u(M + x * C - p.pad)}px,${u(M + y * C - p.pad)}px)`;
    try { await c.animate([{ transform: `translate(${from.left - box.left}px,${from.top - box.top}px) scale(.35)`, transformOrigin: '0 0', opacity: .2 }, { opacity: 1, offset: .3 }, { transform: end, transformOrigin: '0 0', opacity: 1 }], { duration: alone ? 260 : 520, easing: 'cubic-bezier(.3,.1,.2,1)', fill: 'forwards' }).finished; } catch {}
    c.remove(); if (game !== run) return;
  }
  played(m.piece, m.cells);
}
function start() {
  run++; busy = false; pick = null; note = ''; held.hidden = true; dlg.close(); forget(); arrange(); measure(); draw(); awake();
  const phones = panels.some((_, who) => away(who)); joining = false; $('join').hidden = true;
  if (phones) { table ??= new Table(phoneTook, phoneChanged); publish(); if (missing().length) return join(); } else { table?.close(); table = null; }
  robots();
}
// Where each person sits: as chosen, or the usual place for that many people.
const people = () => wish.seats.flatMap((k, j) => k === 'human' ? [j] : []);
// Three or four people each have a side of their own, and those on the long sides use their phone. That takes the Internet.
const crowd = () => people().length > 2, chosen = n => { const l = wish.at?.[n]; return l && !l.every(k => !ends(game).includes(k)) ? l : usual(n, game); };
const sideOf = i => { const all = people(), at = all.indexOf(i); return at < 0 ? null : crowd() ? chosen(all.length)[at] : wish.sides[i] ?? usual(all.length, game)[at]; };
// The next side clockwise. With three or four people, whoever was there changes with them.
function moveSide(i) {
  const all = people(), now = sideOf(i), next = SIDES[(SIDES.indexOf(now) + 1) % 4]; if (!crowd()) { wish.sides[i] = next; return; }
  const list = [...chosen(all.length)], other = list.indexOf(next); list[all.indexOf(i)] = next; if (other >= 0) list[other] = now; (wish.at ??= {})[all.length] = list;
}
function begin() {
  const seats = wish.seats.map((k, i) => ({ k, i })).filter(x => x.k !== 'none'), phones = crowd() && wish.around && net.on && canSit(game);
  s = R.newGame(seats.map(({ k, i }) => ({ name: k === 'bot' ? `Robot ${COLOURS[i].name.toLowerCase()}` : wish.names[i] || `Joueur ${i + 1}`, bot: k === 'bot' ? wish.level : null, colour: i, side: wish.around && (phones || !crowd()) ? sideOf(i) : null })), wish.first % seats.length);
  s.table = phones; s.angle = screen.orientation?.angle ?? 0; wish.first = (wish.first + 1) % 12; keep(OPTIONS, wish); save(); start();   // someone else begins the next time
}

// ---- Dialogs
let locked = false, onPick = null;
function open(html, act, lock = false) { dlg.innerHTML = html; onPick = act; locked = lock; const a = lock || !s ? 0 : panel().angle; dlg.style.cssText = a ? `rotate:${a}deg${a === 180 ? '' : ';width:min(620px,94vh);max-height:94vw'}` : ''; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
dlg.addEventListener('cancel', e => { if (locked) e.preventDefault(); });
dlg.addEventListener('close', () => { if (s && !busy) robots(); });
dlg.addEventListener('click', e => { if (e.target === dlg && !locked) return dlg.close(); const b = e.target.closest('button'); if (b) b.dataset.do === 'close' ? dlg.close() : onPick?.(b.dataset); });
// A small tablet with the place of a player on one side of it.
const place = (side, phone) => `<svg viewBox="0 0 34 34" aria-hidden="true"><rect x="8.500" y="8.500" width="17" height="17" rx="2.500" fill="none" stroke="currentColor" stroke-width="2"/><g transform="rotate(${ANGLE[side]} 17 17)">${phone ? '<rect x="10.500" y="27.600" width="13" height="6" rx="1.500" fill="var(--c)"/>' : '<circle cx="17" cy="30.300" r="3.400" fill="var(--c)"/>'}</g></svg>`;
const HOME = '<a class="button" href="../">← Jeux de société</a>';
const typed = () => dlg.querySelectorAll('[data-name]').forEach(i => { wish.names[i.dataset.name] = i.value.trim(); });
const ask = () => look().then(changed => { if (changed && dlg.open && dlg.querySelector('[data-do=new]') && !dlg.contains(document.activeElement?.closest('input'))) { typed(); setup(); } });
function setup() {
  const many = crowd(), sitting = canSit(game) && (!many || net.on), phone = i => many && !ends(game).includes(sideOf(i)), phones = people().filter(phone).length, sit = sitting && wish.around, old = read(SAVED), count = wish.seats.filter(k => k !== 'none').length, ok = count > 1 && wish.seats.includes('human');
  const seat = (kind, i) => `<div class="seat ${kind}" style="${style(i)}"><i></i>${kind === 'human' ? `<input autocomplete="off" data-name="${i}" maxlength="12" placeholder="Joueur ${i + 1}" aria-label="Nom, ${COLOURS[i].name}" value="${esc(wish.names[i])}">` : `<span>${kind === 'bot' ? `Robot ${COLOURS[i].name.toLowerCase()}` : 'Personne'}</span>`}${sit ? kind === 'human' ? `<button class="side" data-side="${i}" aria-label="Assis : ${sideOf(i)}${phone(i) ? ', avec son téléphone' : ''}. Changer de place">${place(sideOf(i), phone(i))}</button>` : '<span></span>' : ''}<div class="seg" role="group" aria-label="Qui joue ${COLOURS[i].name} ?">${[['human', 'Joueur'], ['bot', 'Robot'], ['none', 'Aucun']].map(([k, t]) => `<button data-seat="${i}" data-kind="${k}" aria-pressed="${kind === k}">${t}</button>`).join('')}</div></div>`;
  open(`<h2>Block-S</h2><div class="stack${sit ? ' sides' : ''}">${old ? '<button data-do="resume">Reprendre la partie en cours</button>' : ''}${wish.seats.map(seat).join('')}${wish.seats.includes('bot') ? `<div class="seg" role="group" aria-label="Niveau des robots">${[['easy', 'Robots faciles'], ['normal', 'Robots normaux']].map(([k, t]) => `<button data-level="${k}" aria-pressed="${wish.level === k}">${t}</button>`).join('')}</div>` : ''}
    ${sitting ? `<div class="seg" role="group" aria-label="Où est la tablette ?">${[[1, !many ? 'Assis autour de la tablette' : phones > 1 ? 'Avec deux téléphones' : 'Avec un téléphone'], [0, 'On se passe la tablette']].map(([k, t]) => `<button data-around="${k}" aria-pressed="${+wish.around === k}">${t}</button>`).join('')}</div>${many && wish.around ? `<p class="fine">${phones > 1 ? 'Les joueurs assis aux longs côtés gardent leurs pièces' : 'Le joueur assis à un long côté garde ses pièces'} sur ${phones > 1 ? 'leur' : 'son'} téléphone.</p>` : ''}` : many && canSit(game) ? '<p class="fine">Sans Internet, on se passe la tablette.</p>' : ''}
    <button class="go" data-do="new" ${ok ? '' : 'disabled'}>${ok ? 'Commencer la partie' : count < 2 ? 'Il faut être au moins deux' : 'Il faut au moins un joueur'}</button></div><div class="row"><button data-do="rules">Règles</button>${HOME}</div><p class="fine" id="kept">${offline.line()}</p>`, d => {
    typed();
    if (d.kind) wish.seats[d.seat] = d.kind; if (d.level) wish.level = d.level; if (d.around) wish.around = d.around === '1'; if (d.side) moveSide(+d.side); keep(OPTIONS, wish);
    if (d.do === 'new') return begin(); if (d.do === 'rules') return rules(setup); if (d.do === 'resume') { s = old; return start(); } setup();
  }, true);
}
function rules(after) {
  const q = (list, c, more = '') => list.map(([x, y]) => `<rect x="${x * 20 + 1}" y="${y * 20 + 1}" width="18" height="18" rx="3" fill="${c}" ${more}/>`).join(''), R0 = COLOURS[0].c, pic = (b, good) => `<svg viewBox="-20 -10 140 100" role="img" aria-label="${good ? 'Permis' : 'Interdit'}">${q([[0, 2], [1, 2], [1, 3]], R0)}${q(b, R0, 'opacity=".72" stroke="#fff" stroke-width="2"')}<text x="112" y="10" text-anchor="end" font-size="20" font-weight="800" fill="${good ? '#157a5b' : '#b3261e'}">${good ? '✓' : '✕'}</text></svg>`;
  open(`<h2>Règles</h2><div class="how"><figure>${pic([[2, 1], [3, 1], [3, 0]], true)}Par un coin : permis</figure><figure>${pic([[2, 2], [3, 2], [3, 1]], false)}Par un côté : interdit</figure></div>
    <p>Chacun a 21 pièces. La première couvre votre point de départ. Ensuite, chaque nouvelle pièce touche une de vos pièces par un coin, jamais par un côté. Elle peut toucher celles des autres comme elle veut.</p>
    <p>Glissez une pièce sur le plateau, ou touchez-la puis touchez une case : elle se tourne pour entrer. Mal placée, elle est pâle et ne se pose pas. Touchez-la pour la tourner, et maintenez le doigt dessus pour la poser : elle se remplit de lumière. Les pièces ne se retournent pas. Les pièces pâles n’ont plus de place.</p>
    <p>Qui ne peut plus jouer s’arrête, et les autres continuent. À la fin, le moins de carrés restants gagne.</p><div class="row"><button class="go" data-do="ok">Compris</button></div>`, () => after ? after() : dlg.close(), !!after);
}
function menu() {
  open(`<h2>Menu</h2><div class="stack"><button class="go" data-do="close">Continuer</button><button data-do="rules">Règles</button>${table ? '<button data-do="phones">Téléphones</button>' : ''}<div class="volume"><b>Sons</b><div class="seg" role="group" aria-label="Volume des sons">${STEPS.map(v => `<button data-do="sound" data-v="${v}" aria-pressed="${wish.sound === v}">${v} %</button>`).join('')}</div></div><button data-do="setup">Nouvelle partie</button>${HOME}</div>`, d => {
    if (d.do === 'rules') return rules(menu); if (d.do === 'phones') return join(); if (d.do === 'setup') return setup(); wish.sound = +d.v; setSound(wish.sound); knock(); keep(OPTIONS, wish); menu();
  });
}
function finish() {
  const list = R.ranking(s), best = list.filter(r => r.rank === 1), names = best.map(r => esc(s.players[r.who].name));
  open(`<h2>${names.length > 1 ? `Égalité : ${names.join(' et ')}` : `${names[0]} gagne !`}</h2><ol class="end">${list.map(r => `<li class="${r.rank === 1 ? 'first' : ''}" style="${style(s.players[r.who].colour)}"><i></i><span>${esc(s.players[r.who].name)}</span><b>${r.left ? `${r.left} carré${r.left > 1 ? 's' : ''}` : 'Tout placé !'}</b></li>`).join('')}</ol><p class="fine">Carrés restants. Le moins gagne.</p>
    <div class="stack" style="margin-top:14px"><button class="go" data-do="again">Rejouer</button></div><div class="row"><button data-do="close">Voir le plateau</button><button data-do="setup">Changer les joueurs</button></div>`, d => d.do === 'again' ? begin() : setup());
}
document.addEventListener('click', e => { if (e.target.closest('[data-menu]')) s.over ? finish() : menu(); });

// The screen stays on during a game.
let lamp = null; async function awake() { try { if (!lamp || lamp.released) lamp = await navigator.wakeLock?.request('screen') ?? null; } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && s) awake(); });
let later = 0; addEventListener('resize', () => { clearTimeout(later); later = setTimeout(() => { if (!s) return; release(); if (pick) Object.assign(pick, { x: null, y: null, ok: false, air: false }); forget(); arrange(); measure(); draw(); if (joining) join(); }, 120); });

offline.init(() => { const p = $('kept'); if (p) p.textContent = offline.line(); });
// Behind the first screen: the board of the last game, or an empty one.
s = read(SAVED) ?? R.newGame([0, 1, 2].map(i => ({ name: `Joueur ${i + 1}`, bot: null, colour: i }))); arrange(); measure(); draw(); setup(); ask(); addEventListener('online', ask); addEventListener('offline', ask);
