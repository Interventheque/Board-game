// The iPad's screen of Doce (its folder, addresses and saved games keep the first name, douze). Two ways to play: each player's hand on their phone (table.js, phone.js), or without phones, the iPad going from one to the next.
// Touch a card, then a shared pile. A card of the hand put on one of your own rows ends the turn.
import * as R from './rules.js';
import { botMove } from './bot.js';
import { COLOURS, style, esc, card, reverse } from './look.js';
import { Table, net, look, slotOf } from './table.js';
import { stage as sized, places, middle, passing, DEEPER } from './layout.js';
import { lands, setSound } from './sound.js';
import * as offline from '../../js/offline.js';
import { SIDES, ANGLE, shifted, canSit } from '../../js/seats.js';
import { BUTTON as FULL } from '../../js/fullscreen.js';
import { taps } from '../../js/tap.js';
import { STEPS, level } from '../../js/volume.js';

const $ = id => document.getElementById(id), game = $('game'), board = $('stage'), dlg = $('dlg'), sheet = $('join');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, wait = ms => new Promise(ok => setTimeout(ok, ms));
const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }, keep = (key, v) => { try { v === null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(v)); } catch {} };
const SAVED = 'douze-partie', OPTIONS = 'douze-options';
const wish = Object.assign({ seats: ['human', 'human', 'human', 'none'], names: ['', '', '', ''], level: 'normal', goal: 20, phones: true, sound: 100, first: 0, at: {} }, read(OPTIONS)); wish.sound = level(wish.sound); setSound(wish.sound);

let s = null, run = 0;             // run: changes with every game, so that what an old one had started stops
let busy = false, pick = null;     // pick: the card touched, { k: 'hand' | 'stock' | 'row', i }
let show = null;                   // while a card is on its way: what the screen shows of the piles, and who is still to move
let seen = false;                  // without phones and with several people: has the player looked at their hand?
let queue = [];                    // touches made while a card was still moving, answered right after
const me = () => s.players[s.turn], people = () => s.players.filter(p => !p.bot).length, human = () => !!s && !s.over && !me().bot;
const open_ = () => people() === 1 || seen;     // may the hand be shown on the iPad?
// Without phones, the big place is for the player to move; one person alone keeps it all the time.
const front = () => people() === 1 ? s.players.findIndex(p => !p.bot) : show?.turn ?? s.turn;

// ---- Drawing. Each part is written again only when it has changed, so that the places can slide.
let plan = null, parts = new Map();
const put = (key, at, html, cls = '', css = '') => {
  let p = parts.get(key); if (!p) { p = { el: document.createElement('div') }; board.append(p.el); parts.set(key, p); } p.used = true;
  const look = `left:${at.x}px;top:${at.y}px;${at.w ? `width:${at.w}px;` : ''}${at.h ? `height:${at.h}px;` : ''}transform:translate(-50%,-50%) rotate(${at.angle ?? 0}deg) scale(${at.scale ?? 1});${css}`;
  if (p.look !== look) p.el.style.cssText = p.look = look; if (p.cls !== cls) p.el.className = `at ${p.cls = cls}`; if (p.html !== html) p.el.innerHTML = p.html = html; return p.el;
};
const slot = (w, inside, { t, i = 0, cls = '', label, css = '' } = {}) => `<${t ? `button type="button" data-t="${t}" data-i="${i}" aria-label="${label}"` : 'div'} class="slot ${cls}" style="--w:${w}px;${css}">${inside}</${t ? 'button' : 'div'}>`;
const NAMES = c => c === R.JOKER ? 'Joker' : c;
const chosen = (k, i = 0) => pick?.k === k && (k === 'stock' || pick.i === i);
function stock(p, w, mine) {
  const top = p.stock.at(-1), hid = show?.hid === 'stock' && mine;
  return slot(w, `${p.stock.length > 1 ? `<div class="card back" style="--w:${w}px;left:${-w * .05}px;top:${w * .04}px"></div>` : ''}${top === undefined ? '' : card(top, w)}`, { t: mine && 'stock', cls: `stock${top === undefined ? ' empty' : ''}${mine && chosen('stock') ? ' picked' : ''}`, label: `Pile à vider, ${NAMES(top)}` });
}
// deep: also shows the cards under the top one, two at most.
function row(p, i, w, mine, deep) {
  const last = show?.row === i && p === s.players[turning()], all = p.rows[i], l = all.slice(deep ? -3 : last ? -2 : -1);
  return slot(w, l.length ? l.map((c, k) => `<div style="position:absolute;left:0;top:${deep ? k * DEEPER : 0}px" ${last && k === l.length - 1 ? 'class="hid"' : ''}>${card(c, w)}</div>`).join('') : '<span class="free"></span>', { t: mine && 'row', i, cls: mine && chosen('row', i) ? 'picked' : '', label: l.length ? `Votre rangée ${i + 1}, ${NAMES(all.at(-1))}` : `Votre rangée ${i + 1}, vide`, css: deep && l.length > 1 ? `top:${-(l.length - 1) * DEEPER / 2}px` : '' });
}
const info = p => `<span class="name">${esc(p.name)}</span><div class="left"><b>${p.stock.length}</b><small>${p.stock.length > 1 ? 'cartes à vider' : 'carte à vider'}</small></div>`;
const tools = { full: FULL.replace('<button', '<button class="tool"'), menu: '<button type="button" class="tool" data-t="menu" aria-label="Menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.500h16M4 12h16M4 17.500h16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>' };
const turning = () => show?.turn ?? s.turn;
function draw() {
  if (!s) return; const { k, W, H } = sized(game.clientWidth, game.clientHeight); Object.assign(board.style, { width: `${W}px`, height: `${H}px`, transform: `scale(${k})` });
  for (const p of parts.values()) p.used = false; board.dataset.mode = s.phones ? 'phones' : 'pass';
  const at = turning(), sides = s.phones ? seats() : null; let mid, toolAt;
  if (s.phones) {
    const spots = places(W, H, sides, s.over ? -1 : at); mid = middle(W, H, sides); plan = { W, H, k, spots, mid };
    s.players.forEach((p, who) => { const mine = who === at && !s.over; put(`spot${who}`, spots[who], `<div class="info">${info(p)}</div>${stock(p, 90, mine)}${p.rows.map((_, i) => row(p, i, 90, mine, mine)).join('')}`, `spot${mine ? ' on' : ''}`, style(p.colour)); });
    toolAt = W > H ? [{ x: 36, y: H - 36 }, { x: 96, y: H - 36 }] : [{ x: 34, y: H - 36 }, { x: 34, y: H - 96 }];
    if (!sides.includes('bas')) toolAt = [{ x: 36, y: H - 36 }, { x: 96, y: H - 36 }];
  } else {
    const who = front(), others = s.players.map((_, i) => (who + 1 + i) % s.players.length).filter(i => i !== who), l = passing(W, H, others.length), p = s.players[who], mine = who === at && !s.over; plan = { W, H, k, pass: l, who, others }; mid = l.piles; toolAt = l.tools;
    others.forEach((o, n) => { const q = s.players[o]; put(`mini${o}`, l.minis[n], `<div class="info">${info(q).replace('cartes à vider', 'à vider').replace('carte à vider', 'à vider')}</div><div class="cards">${stock(q, 58, false)}${q.rows.map((_, i) => row(q, i, 52, false, false)).join('')}</div>`, `mini${o === at && !s.over ? ' on' : ''}`, style(q.colour)); });
    put('who', l.who, info(p), `who${l.wide ? '' : ' flat'}`, style(p.colour)); put('stock', l.own.stock, stock(p, l.own.w, mine)); l.own.rows.forEach((a, i) => put(`row${i}`, a, row(p, i, l.own.w, mine, true)));
    const faces = !p.bot && open_(), fresh = who === at ? show?.fresh ?? 0 : 0; l.hand.at(p.hand.length).forEach((a, i) => put(`hand${i}`, a, slot(l.hand.w, faces ? card(p.hand[i], l.hand.w) : reverse(l.hand.w), { t: mine && faces && 'hand', i, label: NAMES(p.hand[i]) }), `hand${mine && chosen('hand', i) ? ' picked' : ''}${i >= p.hand.length - fresh ? ' hid' : ''}`));
    if (mine && !p.bot && !faces && !show) put('see', { x: W / 2, y: l.hand.y }, `<button type="button" class="see" data-t="see"><small>Passez l’iPad à ${esc(p.name)}</small>Voir mes cartes</button>`, '', 'z-index:4');
  }
  const piles = show?.piles ?? s.piles;
  put('deck', mid.deck, slot(mid.w, s.deck.length ? `${s.deck.length > 1 ? `<div class="card back" style="--w:${mid.w}px;left:${-mid.w * .04}px;top:${mid.w * .035}px"></div>` : ''}${reverse(mid.w)}` : '<span class="free"></span>'));
  mid.piles.forEach((a, i) => {
    const l = piles[i], hid = show?.pile === i, as = n => card(l[n - 1], mid.w, n), n = l.length, under = hid ? n > 1 ? as(n - 1) : '' : '';
    put(`pile${i}`, a, slot(mid.w, `${n > (hid ? 1 : 0) ? '' : `<span class="free">${hid ? '' : 1}</span>`}${under}${n ? `<div class="${hid ? 'hid' : ''}" style="position:absolute;left:0;top:0">${as(n)}</div>` : ''}`, { t: 'pile', i, label: n ? `Pile commune ${i + 1}, ${n}` : `Pile commune ${i + 1}, vide` }));
  });
  const stuck = human() && !busy && !me().hand.length && R.mayPass(s); if (stuck) put('pass', { x: W / 2, y: mid.deck.y }, '<button type="button" class="see" data-t="pass">Je passe mon tour</button>', '', 'z-index:4');
  put('full', toolAt[1], tools.full); put('menu', toolAt[0], tools.menu);
  for (const [key, p] of parts) if (!p.used) { p.el.remove(); parts.delete(key); }
}
// The side of each player now: people do not move when the iPad turns its picture.
const seats = () => { const turn = screen.orientation?.angle ?? 0; s.angle ??= turn; return s.players.map(p => shifted(p.side, turn - s.angle)); };
// A word for the player to move, in front of them.
let hush = 0;
function toast(text) {
  const spot = plan.spots?.[s.turn], a = (spot?.angle ?? 0) * Math.PI / 180, at = spot ? { x: spot.x + Math.sin(a) * 124, y: spot.y - Math.cos(a) * 124, angle: spot.angle } : { x: plan.W / 2, y: plan.pass.piles.deck.y + plan.pass.piles.w * .7 + 14, angle: 0 };
  $('toast')?.remove(); board.insertAdjacentHTML('beforeend', `<div id="toast" class="at" role="status" style="left:${at.x}px;top:${at.y}px;transform:translate(-50%,-50%) rotate(${at.angle}deg)">${text}</div>`); clearTimeout(hush); hush = setTimeout(() => $('toast')?.remove(), 2200);
}

// ---- Cards on their way. The sound begins with the movement, and its loudest moment falls when the card touches the table.
const FLY = 210;   // the recording lasts about as long, from its first rustle to the card touching the table
// Where a thing is, in the space of the stage.
function where(el) { const b = board.getBoundingClientRect(), r = el.getBoundingClientRect(), angle = plan.spots?.[+(el.closest('.spot') ? [...parts].find(([, p]) => p.el === el.closest('.spot'))[0].slice(4) : -1)]?.angle ?? 0; return { x: (r.left + r.width / 2 - b.left) / plan.k, y: (r.top + r.height / 2 - b.top) / plan.k, w: (Math.abs(angle) === 90 ? r.height : r.width) / plan.k, angle }; }
// A hand that is on a phone, or a robot's: its cards come from the player's edge of the iPad.
function edge(who) {
  if (plan.spots) { const { x, y, angle } = plan.spots[who], a = angle * Math.PI / 180; return { x: x - Math.sin(a) * 175, y: y + Math.cos(a) * 175, angle, w: 90 }; }
  const n = plan.others.indexOf(who), m = plan.pass.minis[n]; return { x: m.x, y: m.y, angle: 0, w: 52 };
}
// first: the face it shows when it leaves, if it is turned over on the way.
async function fly(a, b, face, { first, delay = 0, time = FLY } = {}) {
  lands(delay + time); if (calm) return wait(delay + time);
  const el = document.createElement('div'); el.className = 'fly'; el.style.cssText = `left:${b.x - b.w / 2}px;top:${b.y - b.w * .7}px;width:${b.w}px;height:${b.w * 1.4}px`; el.innerHTML = first ? `<div>${first(b.w)}</div><div>${face(b.w)}</div>` : face(b.w); board.append(el);
  const turn = ((a.angle - b.angle + 540) % 360) - 180, o = { duration: time, delay, fill: 'both', easing: 'cubic-bezier(.45,.05,.55,.95)' };
  // A card that is turned over changes its face when it stands on its edge.
  if (first) { const [x, y] = el.children; x.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)', offset: .55 }, { transform: 'scaleX(0)' }], { ...o, easing: 'linear' }); y.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(0)', offset: .55 }, { transform: 'scaleX(1)' }], { ...o, easing: 'linear' }); }
  const m = el.animate([{ transform: `translate(${a.x - b.x}px,${a.y - b.y}px) rotate(${b.angle + turn}deg) scale(${a.w / b.w})` }, { transform: `translate(0px,0px) rotate(${b.angle}deg) scale(1)` }], o);
  try { await Promise.race([m.finished, wait(delay + time + 400)]); } catch {} return el;
}
const source = (who, from) => {
  if (from.k === 'hand' && (s.phones || who !== plan.who)) return edge(who);
  if (!s.phones && who !== plan.who) { const el = parts.get(`mini${who}`).el.querySelectorAll('.slot')[from.k === 'stock' ? 0 : from.i + 1]; return where(el); }
  const el = s.phones ? parts.get(`spot${who}`).el.querySelector(from.k === 'stock' ? '.stock .card:last-child' : `[data-t=row][data-i="${from.i}"] > :last-child`) : from.k === 'hand' ? parts.get(`hand${from.i}`).el.firstChild : from.k === 'stock' ? parts.get('stock').el.querySelector('.card:last-child') : parts.get(`row${from.i}`).el.querySelector('.slot > :last-child');
  return where(el.classList.contains('card') || el.classList.contains('slot') ? el : el.firstElementChild);
};
// Deals n cards to the player to move, from the deck. On a phone they appear while they leave the iPad.
async function deal(n, g) {
  if (!n) return; const who = s.turn, from = { ...plan.pass?.piles.deck ?? plan.mid.deck, w: plan.pass?.piles.w ?? plan.mid.w, angle: 0 }, here = plan.pass && who === plan.who, faces = here && !me().bot && open_(), first = me().hand.length - n;
  if (here) { show = { ...show, fresh: n }; draw(); } setTimeout(publish, 150);
  const to = k => here ? { ...plan.pass.hand.at(me().hand.length)[first + k], w: plan.pass.hand.w, angle: 0 } : edge(who), gone = [];
  await Promise.all(Array.from({ length: n }, (_, k) => fly(from, to(k), w => faces ? card(me().hand[first + k], w) : reverse(w), { first: faces && reverse, delay: k * 90 }).then(el => { if (here) gone.push(el); else el?.remove?.(); })));
  if (g !== run) return gone.forEach(el => el?.remove?.()); show = null; draw(); gone.forEach(el => el?.remove?.());
}

// ---- The game goes on
const save = () => keep(SAVED, s.over ? null : s);
async function play(from, pile) {
  const g = run, who = s.turn, c = R.cardAt(s, from); if (busy || !R.can(s, from, pile)) return; busy = true; pick = null;
  const a = source(who, from), turned = me().bot && from.k === 'hand' && !s.phones && who === plan.who && reverse, piles = s.piles.map(l => [...l]), r = R.play(s, from, pile), as = piles[pile].push(r.card); save();
  const hand = r.drawn; show = { piles, pile, turn: who, fresh: hand }; draw(); publish();
  const b = where(parts.get(`pile${pile}`).el.querySelector('.hid')), el = await fly(a, b, w => card(c, w, as), { first: turned }); if (g !== run) return el?.remove?.();
  show = { piles, turn: who, fresh: hand }; draw(); el?.remove?.();
  if (r.full) { await wait(420); if (g !== run) return; await clear(pile, piles); if (g !== run) return; }
  show = hand ? { fresh: hand, turn: who } : null; draw();
  if (s.over) { busy = false; publish(); await wait(500); if (g === run) finish(); return; }
  await deal(hand, g); if (g !== run) return; done();
}
// A pile that has reached twelve goes back beside the deck, to be shuffled later.
async function clear(pile, piles) {
  const a = where(parts.get(`pile${pile}`).el.firstChild), d = plan.pass?.piles.deck ?? plan.mid.deck, top = piles[pile].at(-1); piles[pile] = []; draw();
  const el = await fly(a, { ...d, w: a.w, angle: 0 }, reverse, { first: w => card(top, w, R.TOP), time: 320 }); el?.remove?.();
}
async function discard(i, to) {
  const g = run, who = s.turn, c = me().hand[i]; if (busy) return; busy = true; pick = null; const a = source(who, { k: 'hand', i });
  if (!R.discard(s, i, to)) { busy = false; return; } s.due = true; save();
  show = { turn: who, row: to }; draw(); publish();
  const holder = s.phones ? parts.get(`spot${who}`).el.querySelector(`[data-t=row][data-i="${to}"] .hid`) : who === plan.who ? parts.get(`row${to}`).el.querySelector('.hid') : parts.get(`mini${who}`).el.querySelectorAll('.slot')[to + 1];
  const el = await fly(a, where(holder.firstElementChild?.classList.contains('card') ? holder.firstElementChild : holder), w => card(c, w), { first: s.players[who].bot && !s.phones && who === plan.who && reverse }); if (g !== run) return el?.remove?.();
  show = { turn: who }; draw(); el?.remove?.(); await wait(380); if (g !== run) return; begins(g);
}
// The turn of the next player: their place grows, then they fill their hand.
async function begins(g) { busy = true; queue = []; seen = false; show = null; $('toast')?.remove(); let n = 0; if (s.due) { n = R.draw(s); s.due = false; save(); } if (n && plan.pass) show = { fresh: n }; draw(); await wait(s.phones ? 290 : 60); if (g !== run) return; await deal(n, g); if (g !== run) return; done(); }
function done() { busy = false; show = null; draw(); publish(); while (queue.length && human() && !busy) act(...queue.shift()); robots(); }
async function robots() {
  if (!s || s.over || !me().bot || busy || joining || dlg.open) return; const g = run, n = s.n, all = people() === 0;
  await wait(all ? 200 : 620); if (g !== run || n !== s.n || busy || dlg.open || joining || s.over || !me().bot) return;
  const m = botMove(s, me().bot); if (m.pass) return skip();
  // The card it takes from the table is shown before it leaves.
  if (m.from && m.from.k !== 'hand') { pick = m.from; draw(); await wait(all ? 80 : 260); if (g !== run || n !== s.n || busy || dlg.open || joining) { pick = null; return; } }
  m.from ? play(m.from, m.pile) : discard(m.i, m.row);
}
function skip() { if (busy || !R.pass(s)) return; pick = null; s.due = !s.over; save(); if (s.over) { draw(); publish(); return finish(); } begins(run); }

// ---- Touches
function act(t, i) {
  if (t === 'menu') return s.over ? finish() : menu();
  if (!human() || joining) return; if (t === 'see') { seen = true; queue = []; draw(); return; } if (t === 'pass') return skip();
  if (!s.phones && !open_()) return;
  if (busy) { if (queue.length < 3) queue.push([t, i]); return; }
  const from = { k: t, i };
  if (t === 'pile') {
    if (!pick) return toast(s.phones ? 'Touchez d’abord une de vos cartes.' : 'Touchez d’abord une carte.');
    if (R.can(s, pick, i)) return play(pick, i); return refuse(i);
  }
  if (t === 'row' && pick?.k === 'hand') return discard(pick.i, i);
  if (t === 'row' && !me().rows[i].length) { return toast('Prenez une carte de votre main pour la poser ici.'); }
  pick = chosen(t, i) ? null : from; draw(); publish();
}
function refuse(i) {
  const need = R.needs(s, i); toast(need === 1 ? 'Cette pile commence par un 1.' : `Cette pile attend un ${need}.`);
  parts.get(`pile${i}`).el.firstChild.animate([0, -8, 8, -5, 5, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 300 });
}
board.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) act(b.dataset.t, +b.dataset.i); });
for (const el of [board, sheet]) taps(el); taps(dlg, 12);
game.addEventListener('touchmove', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });   // a finger sliding down would make Safari leave the full screen
document.addEventListener('contextmenu', e => { if (!e.target.closest('input')) e.preventDefault(); });

// ---- The phones, see table.js
let table = null, joining = false, alone = 0;
const away = who => s.phones && !s.players[who].bot, key = who => slotOf(s.players[who].side);   // the key stays the same when the picture turns
function told(who) {
  if (s.over) return s.winner === who ? 'Vous gagnez !' : `${s.players[s.winner].name} gagne.`;
  if (who !== turning()) return `C’est à ${s.players[turning()].name} de jouer.`;
  if (who !== s.turn) return 'Votre tour est fini.';
  if (pick?.k === 'hand') return 'Touchez une pile sur l’iPad. Sur une de vos rangées, votre tour finit.';
  return 'Touchez une carte, puis une pile sur l’iPad.';
}
function publish() {
  if (!table || !s) return; const views = {};
  s.players.forEach((p, who) => { if (!away(who)) return; const on = human() && who === s.turn && who === turning(); views[key(who)] = { n: s.n, name: p.name, colour: p.colour, hand: p.hand, on, say: told(who), ...on && pick?.k === 'hand' && { pick: pick.i } }; });
  table.tell(views); watch();
}
// The phone says which card it means: a touch made just before the hand changed is refused, and the phone shows its hand again.
function took(side, i, c) {
  if (!human() || !away(s.turn) || key(s.turn) !== side || joining || dlg.open || c === undefined || me().hand[i] !== c) { table.repeat(side); return; }
  pick = chosen('hand', i) ? null : { k: 'hand', i }; draw(); publish();
}
const both = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0];
const missing = () => s.players.filter((p, who) => away(who) && !table?.has(key(who)));
// Someone whose phone went out cannot play: after a moment, the codes come back.
function watch() {
  const lost = () => table && !joining && !s.over && !dlg.open && away(s.turn) && !table.has(key(s.turn));
  if (!lost()) { clearTimeout(alone); alone = 0; } else alone ||= setTimeout(() => { alone = 0; if (lost()) join(); }, 5000);
}
// The codes, each in front of the person who scans it.
function join() {
  if (!table || !s.phones) return; joining = true; dlg.close(); sheet.hidden = false; const box = { width: game.clientWidth, height: game.clientHeight }, late = missing(), sides = seats();
  const codes = s.players.map((p, who) => {
    if (!away(who)) return ''; const here = table.has(key(who)), side = sides[who], a = ANGLE[side], up = Math.abs(a) !== 90, w = Math.min(500, up ? box.width * .6 : box.height * .6), h = 222, gap = h / 2 + 14;
    const at = { bas: [box.width / 2, box.height - gap], haut: [box.width / 2, gap], gauche: [gap, box.height / 2], droite: [box.width - gap, box.height / 2] }[side];
    return `<div class="code" style="${style(p.colour)};left:${at[0] - w / 2}px;top:${at[1] - h / 2}px;width:${w}px;height:${h}px;transform:rotate(${a}deg)">${here ? '<div class="done">✓</div>' : table.code(key(who)) || '<div class="done">…</div>'}<div><b>${esc(p.name)}</b><p>${here ? 'Votre téléphone est prêt.' : 'Visez ce code avec l’appareil photo de votre téléphone.'}</p></div></div>`;
  }).join('');
  sheet.innerHTML = `${codes}<div class="middle"><p>${!table.on ? 'Connexion à Internet…' : late.length ? `On attend ${both(late.map(p => esc(p.name)))}.` : 'Tout le monde est là.'}</p>${!late.length ? '<button class="go" data-join="go">Continuer</button>' : ''}<button data-join="pass">Jouer sans téléphone</button></div>`;
}
function joined() { joining = false; sheet.hidden = true; sheet.innerHTML = ''; draw(); publish(); s.fresh ? opening() : robots(); }
sheet.addEventListener('click', e => { const d = e.target.closest('button')?.dataset.join; if (d === 'go') joined(); if (d === 'pass') { s.phones = false; save(); start(); } });
function phoneChanged() {
  if (!table || !s) return; publish(); if (!joining) return; const waited = sheet.querySelectorAll('svg.qr').length; join();
  if (!missing().length && waited) setTimeout(() => { if (joining && !missing().length) joined(); }, 900);
}

// ---- A new game, or one that goes on
// The first hand is dealt on the screen once everyone is there.
function opening() { const g = run, n = me().hand.length; s.fresh = false; save(); busy = true; show = { fresh: n }; draw(); wait(350).then(() => g === run && deal(n, g)).then(() => g === run && done()); }
function start() {
  run++; busy = false; pick = show = null; queue = []; seen = false; joining = false; sheet.hidden = true; sheet.innerHTML = ''; for (const el of board.querySelectorAll('.fly, #toast')) el.remove();
  if (s.due) { R.draw(s); s.due = false; } dlg.close(); draw(); awake();
  if (s.phones) { table ??= new Table(took, phoneChanged); publish(); if (missing().length) return join(); } else { table?.close(); table = null; }
  s.fresh ? opening() : robots();
}
const sitting = () => wish.seats.flatMap((k, j) => k === 'none' ? [] : [j]), USUAL = { 2: ['bas', 'haut'], 3: ['bas', 'gauche', 'droite'], 4: SIDES };
const sidesOf = () => { const n = sitting().length; return wish.at[n] ?? USUAL[n] ?? SIDES; }, sideOf = i => sidesOf()[sitting().indexOf(i)];
// The next side clockwise. Whoever was there changes with them.
function moveSide(i) { const all = sitting(), list = [...sidesOf()], at = all.indexOf(i), to = SIDES[(SIDES.indexOf(list[at]) + 1) % 4], other = list.indexOf(to); if (other >= 0) list[other] = list[at]; list[at] = to; wish.at[all.length] = list; }
const crowd = () => wish.seats.filter(k => k === 'human').length > 1, mayPhone = () => crowd() && net.on && canSit(game), withPhones = () => mayPhone() && wish.phones;
function begin() {
  const phones = withPhones(); let list = sitting().map(i => ({ name: wish.seats[i] === 'bot' ? `Robot ${COLOURS[i].name.toLowerCase()}` : wish.names[i] || `Joueur ${i + 1}`, bot: wish.seats[i] === 'bot' ? wish.level : null, colour: i, side: phones ? sideOf(i) : null }));
  if (phones) list.sort((a, b) => SIDES.indexOf(a.side) - SIDES.indexOf(b.side));   // the turn goes around the table
  s = R.newGame(list, wish.goal, wish.first % list.length); Object.assign(s, { phones, fresh: true, angle: screen.orientation?.angle ?? 0 }); wish.first = (wish.first + 1) % 12; keep(OPTIONS, wish); save(); start();   // someone else begins the next time
}

// ---- Dialogs
let locked = false, onPick = null;
function open(html, then, lock = false) { dlg.innerHTML = html; onPick = then; locked = lock; const a = lock || !s?.phones || me().bot ? 0 : plan.spots?.[s.turn]?.angle ?? 0; dlg.style.cssText = a ? `rotate:${a}deg${a === 180 ? '' : ';width:min(620px,94vh);max-height:94vw'}` : ''; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
dlg.addEventListener('cancel', e => { if (locked) e.preventDefault(); });
dlg.addEventListener('close', () => { if (s) { watch(); robots(); } });
dlg.addEventListener('click', e => { if (e.target === dlg && !locked) return dlg.close(); const b = e.target.closest('button'); if (b) b.dataset.do === 'close' ? dlg.close() : onPick?.(b.dataset); });
const place = side => `<svg viewBox="0 0 34 34" aria-hidden="true"><rect x="8.500" y="8.500" width="17" height="17" rx="2.500" fill="none" stroke="currentColor" stroke-width="2"/><g transform="rotate(${ANGLE[side]} 17 17)"><circle cx="17" cy="30.300" r="3.400" fill="var(--c)"/></g></svg>`;
const HOME = '<a class="button" href="../">← Jeux de société</a>', seg = (label, list) => `<div class="seg" role="group" aria-label="${label}">${list.map(([data, text, on]) => `<button ${data} aria-pressed="${!!on}">${text}</button>`).join('')}</div>`;
const typed = () => dlg.querySelectorAll('[data-name]').forEach(i => { wish.names[i.dataset.name] = i.value.trim(); });
// The answer of the server may come while a name is being typed: the menu is then drawn again once the name is done.
let known = false;
const ask = () => look().then(changed => { const first = !known; known = true; if (!(changed || first) || !dlg.open || !dlg.querySelector('[data-do=new]')) return; const again = () => { if (dlg.open && dlg.querySelector('[data-do=new]')) { typed(); setup(); } }, field = document.activeElement?.closest('#dlg input'); field ? field.addEventListener('blur', () => setTimeout(again, 250), { once: true }) : again(); });
function setup() {
  const old = read(SAVED), count = sitting().length, ok = count > 1 && wish.seats.includes('human'), phones = withPhones();
  const seat = (kind, i) => `<div class="seat ${kind}" style="${style(i)}"><i></i>${kind === 'human' ? `<input autocomplete="off" data-name="${i}" maxlength="12" placeholder="Joueur ${i + 1}" aria-label="Nom, ${COLOURS[i].name}" value="${esc(wish.names[i])}">` : `<span>${kind === 'bot' ? `Robot ${COLOURS[i].name.toLowerCase()}` : 'Personne'}</span>`}${phones ? kind !== 'none' ? `<button class="side" data-side="${i}" aria-label="Place : ${sideOf(i)}. Changer de place">${place(sideOf(i))}</button>` : '<span></span>' : ''}${seg(`Qui joue ${COLOURS[i].name} ?`, [['human', 'Joueur'], ['bot', 'Robot'], ['none', 'Aucun']].map(([k, t]) => [`data-seat="${i}" data-kind="${k}"`, t, kind === k]))}</div>`;
  open(`<h2 tabindex="-1" autofocus>Doce</h2><div class="stack${phones ? ' sides' : ''}">${old ? '<button data-do="resume">Reprendre la partie en cours</button>' : ''}${wish.seats.map(seat).join('')}${wish.seats.includes('bot') ? seg('Niveau des robots', [['data-level="easy"', 'Robots faciles', wish.level === 'easy'], ['data-level="normal"', 'Robots normaux', wish.level === 'normal']]) : ''}
    <div class="lined"><b>Cartes à vider</b>${seg('Cartes à vider', R.GOALS.map(n => [`data-goal="${n}"`, n, wish.goal === n]))}</div>
    ${mayPhone() ? seg('Où sont les mains ?', [['data-phones="1"', 'Main sur les téléphones', wish.phones], ['data-phones="0"', 'Sans téléphone', !wish.phones]]) : ''}${crowd() && !phones && known ? `<p class="fine" style="margin:0">${net.on ? 'On' : 'Sans Internet, on'} se passe l’iPad. Votre main se voit seulement à votre tour.</p>` : ''}
    <button class="go" data-do="new" ${ok ? '' : 'disabled'}>${ok ? 'Commencer la partie' : count < 2 ? 'Il faut être au moins deux' : 'Il faut au moins un joueur'}</button></div><div class="row"><button data-do="rules">Règles</button>${HOME}</div><p class="fine" id="kept">${offline.line()}</p>`, d => {
    typed();
    if (d.kind) wish.seats[d.seat] = d.kind; if (d.level) wish.level = d.level; if (d.goal) wish.goal = +d.goal; if (d.phones) wish.phones = d.phones === '1'; if (d.side) moveSide(+d.side); keep(OPTIONS, wish);
    if (d.do === 'new') return begin(); if (d.do === 'rules') return rules(setup); if (d.do === 'resume') { s = old; return start(); } setup();
  }, true);
}
function rules(after) {
  open(`<h2>Règles</h2><p>Videz votre pile avant les autres. Elle a un bord doré, et seule sa carte du dessus se voit.</p><ul class="how" style="margin-top:12px">
    <li>Les quatre piles communes montent de 1 à 12. Tout le monde y joue. Une pile arrivée à 12 s’en va.</li>
    <li>À votre tour, votre main remonte à cinq cartes. Jouez-en autant que vous voulez, de votre main, de votre pile à vider ou du dessus de vos quatre rangées.</li>
    <li>Le joker remplace n’importe quel nombre.</li>
    <li>Si vous videz votre main, vous reprenez cinq cartes et vous continuez.</li>
    <li>Pour finir votre tour, posez une carte de votre main sur une de vos quatre rangées.</li></ul>
    <p style="margin-top:12px">Touchez une carte, puis une pile. Avec les téléphones, votre main est sur votre téléphone, debout ou couché.</p><div class="row"><button class="go" data-do="ok">Compris</button></div>`, () => after ? after() : dlg.close(), !!after);
}
function menu() {
  open(`<h2>Menu</h2><div class="stack"><button class="go" data-do="close">Continuer</button><button data-do="rules">Règles</button>${table ? '<button data-do="phones">Téléphones</button>' : ''}<div class="volume"><b>Sons</b>${seg('Volume des sons', STEPS.map(v => [`data-do="sound" data-v="${v}"`, `${v} %`, wish.sound === v]))}</div><button data-do="setup">Nouvelle partie</button>${HOME}</div>`, d => {
    if (d.do === 'rules') return rules(menu); if (d.do === 'phones') return join(); if (d.do === 'setup') return setup(); wish.sound = +d.v; setSound(wish.sound); lands(0); keep(OPTIONS, wish); menu();
  });
}
function finish() {
  open(`<h2>${esc(s.players[s.winner].name)} gagne !</h2><ol class="end">${R.ranking(s).map(({ who, left }) => `<li class="${who === s.winner ? 'first' : ''}" style="${style(s.players[who].colour)}"><i></i><span>${esc(s.players[who].name)}</span><b>${left ? `${left} carte${left > 1 ? 's' : ''}` : 'Pile vide !'}</b></li>`).join('')}</ol><p class="fine">Cartes qui restaient à vider.</p>
    <div class="stack" style="margin-top:14px"><button class="go" data-do="again">Rejouer</button></div><div class="row"><button data-do="close">Voir la table</button><button data-do="setup">Changer la partie</button></div>`, d => d.do === 'again' ? begin() : setup());
}

// The screen stays on during a game. Without phones, a hand is hidden again when the iPad is put aside.
let lamp = null; async function awake() { try { if (!lamp || lamp.released) lamp = await navigator.wakeLock?.request('screen') ?? null; } catch {} }
document.addEventListener('visibilitychange', () => { if (!s) return; if (!document.hidden) return awake(); if (!s.phones && people() > 1) { seen = false; pick = null; draw(); } });
let later = 0; addEventListener('resize', () => { clearTimeout(later); later = setTimeout(() => { if (!s) return; draw(); if (joining) join(); }, 120); });

offline.init(() => { const p = $('kept'); if (p) p.textContent = offline.line(); });
// Behind the first screen: the table of the last game, hands hidden, or an empty one.
s = read(SAVED) ?? Object.assign(R.newGame([0, 1, 2].map(i => ({ name: wish.names[i] || `Joueur ${i + 1}`, bot: null, colour: i })), wish.goal), { phones: false }); draw(); setup(); ask(); addEventListener('online', ask); addEventListener('offline', ask);
