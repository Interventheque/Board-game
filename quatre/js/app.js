// The iPad's screen of Quatre. Two ways to play: each player's hand on their phone (douze/js/table.js, phone.js), or without phones, the iPad going from one to the next.
// There is a single pile, so a card that is touched goes to it at once. Touching the deck takes a card.
import * as R from './rules.js';
import { botMove, botJump, botGive, SAYS, SEES } from './bot.js';
import { NAME, CALL, INK, esc, card, reverse, shape, label } from './look.js';
import { turnSays, refused } from './words.js';
import { Table, net, look, slotOf } from '../../douze/js/table.js';
import { lands, setSound } from '../../douze/js/sound.js';
import { stage as sized, places, middle, passing, fan } from './layout.js';
import * as offline from '../../js/offline.js';
import { SIDES, ANGLE, shifted, canSit } from '../../js/seats.js';
import { BUTTON as FULL } from '../../js/fullscreen.js';
import { taps } from '../../js/tap.js';
import { STEPS, level } from '../../js/volume.js';

const $ = id => document.getElementById(id), game = $('game'), board = $('stage'), dlg = $('dlg'), sheet = $('join');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, wait = ms => new Promise(ok => setTimeout(ok, ms));
const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }, keep = (key, v) => { try { v === null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(v)); } catch {} };
const SAVED = 'quatre-partie', OPTIONS = 'quatre-options';
const wish = Object.assign({ seats: ['human', 'human', 'human', 'none'], names: ['', '', '', ''], level: 'normal', version: 'classique', rules: { stack: true, swap: true, jump: true }, target: 0, phones: true, sound: 100, shapes: false, first: 0, at: {} }, read(OPTIONS)); wish.sound = level(wish.sound); setSound(wish.sound);
const marks = () => document.documentElement.classList.toggle('shapes', wish.shapes); marks();   // the shapes of the colours on the cards

let s = null, run = 0;             // run: changes with every game, so that what an old one had started stops
let busy = false, asked = null;    // asked: the card that waits for a colour or for a person, { id, k: 'colour' | 'other' }
// While cards are on their way, what the screen shows instead of the game: { turn, hands, top, tint, fresh: { who, ids } }
let show = null;
let viewer = null;                 // without phones and with several people: who has looked at their hand
let late = false;                  // has the player with one card had time to say so? The others may then notice.
let queue = [];                    // touches made while a card was still moving, answered right after
const people = () => s.players.filter(p => !p.bot).length, bot = who => s.players[who].bot, human = () => !!s && !s.over && !bot(s.turn);
const turning = () => show?.turn ?? s.turn;
// In teams, those who still have to choose a card for their partner.
const choosing = () => s.give && !show ? s.give.need.filter(i => !(i in s.give.picks)) : [], acting = who => s.give ? choosing().includes(who) : who === s.turn;
const name = who => s.players[who].name;
// Without phones, the big place is for the player to move; one person alone keeps it all the time.
const front = () => people() === 1 ? s.players.findIndex(p => !p.bot) : choosing().find(i => !bot(i)) ?? turning();
const open_ = () => people() === 1 || viewer === front();     // may the hand be shown on the iPad?
const handOf = who => { const h = show?.hands?.[who] ?? s.players[who].hand; return show?.fresh?.who === who && !(plan?.pass && who === plan.who) ? h.filter(id => !show.fresh.ids.includes(id)) : h; };

// ---- Drawing. Each part is written again only when it has changed, so that the places can slide.
let plan = null, parts = new Map();
const put = (key, at, html, cls = '', css = '') => {
  let p = parts.get(key); if (!p) { p = { el: document.createElement('div') }; board.append(p.el); parts.set(key, p); } p.used = true;
  const style = `left:${at.x}px;top:${at.y}px;${at.w ? `width:${at.w}px;` : ''}${at.h ? `height:${at.h}px;` : ''}transform:translate(-50%,-50%) rotate(${at.angle ?? 0}deg) scale(${at.scale ?? 1});${css}`;
  if (p.style !== style) p.el.style.cssText = p.style = style; if (p.cls !== cls) p.el.className = `at ${p.cls = cls}`; if (p.html !== html) p.el.innerHTML = p.html = html; return p.el;
};
const button = (t, text, { cls = '', i = 0, name = '' } = {}) => `<button type="button" data-t="${t}" data-i="${i}" class="${cls}"${name ? ` aria-label="${name}"` : ''}>${text}</button>`;
const tools = { full: FULL.replace('<button', '<button class="tool"'), menu: button('menu', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.500h16M4 12h16M4 17.500h16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>', { cls: 'tool', name: 'Menu' }) };
const info = (p, n) => `<div class="info"><span class="name">${esc(p.name)}</span><div class="left"><b>${n}</b><small>carte${n > 1 ? 's' : ''}${s.target ? `<br>${p.score} points` : ''}</small></div></div>`;
// A hand seen from behind. Beyond what the place can hold, the cards come closer together.
const SPOT = { w: 74, x: 196, wide: 388 }, MINI = { w: 50, wide: 136 };
const backs = (n, { w, wide }) => { const step = n > 1 ? Math.min(w * .5, (wide - w) / (n - 1)) : 0; return `<div class="backs" style="width:${wide}px;height:${w * 1.4}px">${Array.from({ length: n }, (_, i) => `<div style="left:${i * step}px">${reverse(w)}</div>`).join('')}</div>`; };
const ARROW = '<path d="M14 128C44 92 44 48 20 16M18 46 18 13 50 20" fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>';
// Around the two piles, which way the game goes. The drawing is the arrow of the right side, going up.
function ring(m) {
  if (s.players.length < 3) return; const { x, y, w, h } = m.ring, way = s.dir > 0 ? -1 : 1, k = m.side ? Math.min(1.15, h / 160) : 1;
  const arrow = (i, at, sx, sy) => put(`arrow${i}`, at, `<svg viewBox="0 0 64 142" aria-hidden="true">${ARROW}</svg>`, 'arrow').firstChild.style.transform = `scale(${sx},${sy})`;
  if (m.side) { arrow(0, { x: x + w / 2 - 24, y, scale: k }, 1, way); arrow(1, { x: x - w / 2 + 24, y, scale: k }, -1, -way); } else { arrow(0, { x, y: y - h / 2 + 30, angle: -90 }, 1, way); arrow(1, { x, y: y + h / 2 - 30, angle: 90 }, 1, way); }
}
function draw() {
  if (!s) return; const { k, W, H } = sized(game.clientWidth, game.clientHeight); Object.assign(board.style, { width: `${W}px`, height: `${H}px`, transform: `scale(${k})` });
  for (const p of parts.values()) p.used = false;
  const at = s.over || s.give && !show ? -1 : turning(), on = who => !s.over && (s.give && !show ? choosing().includes(who) : who === at); let mid, toolAt;
  if (s.phones) {
    const sides = seats(), spots = places(W, H, sides, at); mid = middle(W, H, sides); plan = { W, H, k, spots, mid };
    s.players.forEach((p, who) => { const n = handOf(who).length; put(`spot${who}`, spots[who], `${info(p, n)}${p.out ? '<p class="gone">Hors jeu</p>' : backs(n, SPOT)}`, `spot${on(who) ? ' on' : ''}${p.out ? ' out' : ''}`); });
    toolAt = [{ x: 36, y: H - 36 }, { x: W - 36, y: H - 36 }];
  } else {
    const who = front(), others = s.players.map((_, i) => (who + 1 + i) % s.players.length).filter(i => i !== who), l = passing(W, H, others.length), p = s.players[who]; plan = { W, H, k, pass: l, who, others }; mid = l.mid; toolAt = l.tools;
    others.forEach((o, n) => { const q = s.players[o], c = handOf(o).length; put(`mini${o}`, l.minis[n], `${info(q, c)}${q.out ? '<p class="gone">Hors jeu</p>' : backs(c, MINI)}${o === R.mate(s, who) ? '<em>Partenaire</em>' : ''}`, `mini${on(o) ? ' on' : ''}${q.out ? ' out' : ''}`); });
    const hand = handOf(who), faces = !p.bot && open_(), f = plan.fan = fan(hand.length, l.hand.w, l.hand.h, 184), fresh = show?.fresh?.who === who ? show.fresh.ids : [], mine = on(who) && !bot(who), chosen = s.give?.picks[who];
    put('who', l.who, `${info(p, hand.length)}<p class="say">${!p.bot && faces && !show ? esc(told(who)) : ''}</p><div class="acts">${acts(who, faces)}</div>`, `who${mine ? ' on' : ''}`);
    hand.forEach((id, i) => put(`c${faces ? id : `b${i}`}`, { x: l.hand.x + f.at[i].x, y: l.hand.y + f.at[i].y, w: f.w, h: f.w * 1.4 }, faces ? button('hand', card(id, f.w), { i: id, name: label(id) }) : reverse(f.w), `hand${fresh.includes(id) ? ' hid' : ''}${(s.drawn === id && who === s.turn || chosen === id) && !show ? ' up' : ''}`, `z-index:${i + 1}`));
    if (mine && !faces && !show) put('see', { x: W / 2, y: l.hand.y }, button('see', `<small>Passez l’iPad à ${esc(p.name)}</small>Voir mes cartes`, { cls: 'see' }), '', 'z-index:60');
    if (asked && mine) put('ask', l.hand, asked.k === 'colour' ? `<div class="colours">${INK.map((x, c) => button('colour', `${shape(c)}${x.name}`, { i: c, cls: 'colour', name: x.name })).join('')}</div>` : `<p>Échanger votre main avec :</p><div class="others">${s.players.map((q, i) => i === who ? '' : button('other', `${esc(q.name)}<small>${q.hand.length} carte${q.hand.length > 1 ? 's' : ''}</small>`, { i })).join('')}</div>`, 'ask', 'z-index:61');
  }
  const top = show?.top ?? s.pile.at(-1), tint = show?.tint ?? s.colour, c = mid.w, due = !show && s.due;
  ring(mid);
  put('deck', { ...mid.deck, w: c, h: c * 1.4 }, button('deck', `${s.deck.length > 1 ? `<div class="under">${reverse(c)}</div>` : ''}${s.deck.length ? reverse(c) : '<span class="free"></span>'}`, { name: 'Piger' }) + (due ? `<span class="due">+${s.due.n}</span>` : ''), 'deck');
  put('tint', { ...mid.pile, w: c + 30, h: c * 1.4 + 30 }, '', 'tint', `--c:${INK[tint].c};border-radius:${c * .075 + 15}px`);
  put('pile', { ...mid.pile, w: c, h: c * 1.4 }, card(top, c, R.CARDS[top].c === null ? tint : undefined), 'pile');
  put('menu', toolAt[0], tools.menu, '', 'z-index:3'); put('full', toolAt[1], tools.full, '', 'z-index:3');
  for (const [key, p] of parts) if (!p.used) { p.el.remove(); parts.delete(key); }
}
// The buttons beside the name, without phones: keep the card just taken, say the word, or notice that somebody forgot it.
function acts(who, faces) {
  const list = [], find = f => people() === 1 ? f(s, who) && !bot(who) ? who : -1 : s.players.findIndex((p, i) => !p.bot && f(s, i));
  if (asked && faces) return button('back', 'Retour');
  if (!bot(who) && faces && !show && who === s.turn && s.drawn !== null) list.push(button('keep', 'Garder'));
  const own = find(R.maySay), by = late ? find(R.mayCatch) : -1;
  if (own >= 0 && (faces || s.last)) list.push(button('say', CALL, { cls: 'call', i: own })); if (by >= 0) list.push(button('catch', `${esc(name(s.last.who))} a oublié !`, { cls: 'call', i: by }));
  return list.join('');
}
// The side of each player now: people do not move when the iPad turns its picture.
const seats = () => { const turn = screen.orientation?.angle ?? 0; s.angle ??= turn; return s.players.map(p => shifted(p.side, turn - s.angle)); };
// A word in front of a player.
function word(who, text, ms = 1700) {
  let at; if (plan.spots) { const p = plan.spots[who], a = p.angle * Math.PI / 180, d = 78 * p.scale + 28; at = { x: p.x + Math.sin(a) * d, y: p.y - Math.cos(a) * d, angle: p.angle }; } else if (who === plan.who) at = { x: plan.W / 2, y: plan.pass.who.y - 52, angle: 0 }; else { const m = plan.pass.minis[plan.others.indexOf(who)]; at = { x: m.x, y: m.y + 70, angle: 0 }; }
  board.querySelector(`.word[data-who="${who}"]`)?.remove(); const el = document.createElement('div'); el.className = 'at word'; el.dataset.who = who; el.setAttribute('role', 'status'); el.style.cssText = `left:${at.x}px;top:${at.y}px;transform:translate(-50%,-50%) rotate(${at.angle}deg)`; el.textContent = text; board.append(el); setTimeout(() => el.remove(), ms);
}

// ---- Cards on their way. The sound begins with the movement, and its loudest moment falls when the card touches the table.
const FLY = 210;
const pileAt = () => ({ ...(plan.mid ?? plan.pass.mid).pile, w: (plan.mid ?? plan.pass.mid).w, angle: 0 }), deckAt = () => ({ ...(plan.mid ?? plan.pass.mid).deck, w: (plan.mid ?? plan.pass.mid).w, angle: 0 });
// Where a player's cards are: the middle of their place, or one card of the hand that lies open at the bottom.
function handAt(who, id) {
  if (plan.spots) { const { x, y, angle, scale } = plan.spots[who], a = angle * Math.PI / 180, d = 92 * scale; return { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, angle, w: SPOT.w * scale }; }
  if (who !== plan.who) { const m = plan.pass.minis[plan.others.indexOf(who)]; return { x: m.x + 46, y: m.y, angle: 0, w: MINI.w }; }
  const h = plan.pass.hand, i = handOf(who).indexOf(id), p = plan.fan.at[i] ?? { x: 0, y: 0 }; return { x: h.x + p.x, y: h.y + p.y, angle: 0, w: plan.fan.w || 120 };
}
// first: the face it shows when it leaves, if it is turned over on the way.
async function fly(a, b, face, { first, delay = 0, time = FLY, quiet = false } = {}) {
  if (!quiet) lands(delay + time); if (calm) return wait(delay + time);
  const el = document.createElement('div'); el.className = 'fly'; el.style.cssText = `left:${b.x - b.w / 2}px;top:${b.y - b.w * .7}px;width:${b.w}px;height:${b.w * 1.4}px`; el.innerHTML = first ? `<div>${first(b.w)}</div><div>${face(b.w)}</div>` : face(b.w); board.append(el);
  const turn = ((a.angle - b.angle + 540) % 360) - 180, o = { duration: time, delay, fill: 'both', easing: 'cubic-bezier(.45,.05,.55,.95)' };
  if (first) { const [x, y] = el.children; x.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)', offset: .55 }, { transform: 'scaleX(0)' }], { ...o, easing: 'linear' }); y.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(0)', offset: .55 }, { transform: 'scaleX(1)' }], { ...o, easing: 'linear' }); }
  const m = el.animate([{ transform: `translate(${a.x - b.x}px,${a.y - b.y}px) rotate(${b.angle + turn}deg) scale(${a.w / b.w})` }, { transform: `translate(0px,0px) rotate(${b.angle}deg) scale(1)` }], o);
  try { await Promise.race([m.finished, wait(delay + time + 400)]); } catch {} return el;
}
const gone = els => els.forEach(el => el?.remove?.());
// Cards already in a hand of the game come to it on the screen. On a phone they appear while they leave the iPad.
async function deal(who, ids, g, turn) {
  if (!ids.length) return; show = { turn, fresh: { who, ids } }; draw(); setTimeout(publish, 150);
  const here = plan.pass && who === plan.who, faces = here && !bot(who) && open_(), gap = ids.length > 4 ? 55 : 90;
  const els = await Promise.all(ids.map((id, k) => fly(deckAt(), handAt(who, id), w => faces ? card(id, w) : reverse(w), { first: faces && reverse, delay: k * gap }).then(el => { if (here) return el; el?.remove?.(); })));
  if (g !== run) return gone(els); show = { turn }; draw(); gone(els);
}
// Whole hands move between players: [[from, to], …]
async function trade(moves) { const time = 430; gone(await Promise.all(moves.map(([a, b], i) => fly({ ...handAt(a), w: 74 }, { ...handAt(b), w: 74 }, reverse, { time, quiet: i > 0 })))); }

// In teams: half of the partner's cards, for someone who has none left.
async function shares(list, g, turn) { for (const { from, to, ids } of list) { if (g !== run) return; show = { turn, hands: s.players.map((p, i) => i === from ? [...p.hand, ...ids] : i === to ? [] : p.hand) }; draw(); word(to, `Reçoit ${ids.length} carte${ids.length > 1 ? 's' : ''}`); await trade([[from, to]]); if (g === run) { show = { turn }; draw(); } } }

// ---- The game goes on
const save = () => keep(SAVED, s.over && s.match !== null ? null : s);
let lateAfter = 0;
function alone() { late = false; clearTimeout(lateAfter); if (!s.last || s.last.said) return; const g = run, n = s.n; lateAfter = setTimeout(() => { if (g !== run || n !== s.n && !s.last) return; late = true; if (!show) draw(); publish(); }, 1300); }
async function play(who, id, extra) {
  const g = run; if (!R.may(s, who, id)) return refuse(who, id); const ask = R.asks(R.table(s), s.players[who].hand, id);
  if (ask === 'colour' && extra.colour === undefined || ask === 'other' && extra.other === undefined) { if (!s.phones) { asked = { id, k: ask }; draw(); } return; }
  const a = handAt(who, id), face = plan.pass && who === plan.who && !bot(who) && open_(), hands = s.players.map(p => p.hand.filter(x => x !== id)), before = { top: s.pile.at(-1), tint: s.colour }, jumped = who !== s.turn;
  const r = R.play(s, who, id, extra); if (!r) return refuse(who, id); busy = true; asked = null; save();
  show = { turn: who, hands, ...before }; draw(); publish();
  const el = await fly(a, pileAt(), w => card(id, w), { first: !s.phones && !face && reverse }); if (g !== run) return el?.remove?.();
  show = { turn: who, hands }; draw(); el?.remove?.(); alone(); if (s.last?.said) word(who, CALL); else if (jumped) word(who, 'La même carte !');
  if (r.skipped !== null && !r.won) { word(r.skipped, 'Passe son tour'); await wait(430); if (g !== run) return; }
  if (r.swapped) { word(who, `Échange avec ${s.players[r.swapped[1]].name}`); await trade([r.swapped, [...r.swapped].reverse()]); if (g !== run) return; }
  if (r.passed) { await trade(s.players.map((_, i) => [i, R.after(s, i)])); if (g !== run) return; }
  await shares(r.shared, g, who); if (g !== run) return;
  if (s.over) { busy = false; show = null; draw(); publish(); await wait(700); if (g === run) finish(); return; }
  begins(g);
}
// The next player's turn. Cards that are due come by themselves, unless the player can answer.
async function begins(g) {
  show = null; asked = null; if (people() > 1 && viewer !== front()) viewer = null;
  if (s.due && !s.give && !R.mayAnswer(s)) { draw(); publish(); word(s.turn, `Pige ${s.due.n}`); if (R.KINDS[s.due.v].both) word(R.mate(s, s.turn), `Pige ${s.due.n}`); await wait(560); if (g !== run) return; return take(); } done();
}
async function take() { const g = run, who = s.turn, r = R.settle(s); if (!r) return; busy = true; asked = null; save(); await deal(who, r.got, g, who); if (g === run && r.also) await deal(r.also.who, r.also.got, g, who); if (g === run) await shares(r.shared, g, who); if (g !== run) return; await wait(220); if (g === run) begins(g); }
async function pull() {
  const g = run, r = R.draw(s); if (!r) return; busy = true; asked = null; late = false; save(); await deal(r.who, r.got, g, r.who); if (g === run) await shares(r.shared, g, r.who); if (g !== run) return;
  if (s.over) { busy = false; show = null; draw(); publish(); return finish(); }
  if (r.may) return done(); await wait(260); if (g === run) begins(g);
}
async function caught(by) { const g = run, r = R.notice(s, by); if (!r) return; busy = true; late = false; save(); word(r.who, `Oublié ! Pige ${R.FORGOT}`, 2200); await deal(r.who, r.got, g, s.turn); if (g === run) await shares(r.shared, g, s.turn); if (g === run) done(); }
// Nothing can be played where something must be: out of the game, or in teams, two cards for whoever asked their partner to play.
async function fails() {
  const g = run, r = R.giveUp(s); if (!r) return; busy = true; late = false; save(); word(r.who, r.out ? 'Aucune carte ne va !' : 'Ne peut pas jouer', 2400); show = { turn: r.who }; draw(); publish(); await wait(r.out ? 1100 : 500); if (g !== run) return;
  if (s.over) { busy = false; show = null; draw(); publish(); await wait(900); if (g === run) finish(); return; }
  if (!r.out) { await deal(r.from, r.got, g, r.who); if (g === run) await shares(r.shared, g, r.who); if (g !== run) return; } begins(g);
}
// A card chosen for the partner. They all move together once everyone has chosen.
async function gave(who, id) {
  const g = run, hands = s.players.map(p => p.hand), r = R.give(s, who, id); if (!r) return; save();
  if (!r.moves) { if (people() > 1 && viewer === who) viewer = null; draw(); publish(); return robots(); }
  busy = true; show = { turn: s.turn, hands: hands.map(h => h.filter(x => !r.moves.some(m => m.id === x))) }; draw(); await trade(r.moves.map(m => [m.from, m.to])); if (g === run) begins(g);
}
function says(who) { if (!R.say(s, who)) return; save(); if (s.last?.said) { late = false; word(s.last.who, CALL); } draw(); publish(); }
function done() { busy = false; show = null; draw(); publish(); while (queue.length && !busy) doing(...queue.shift()); if (!busy) robots(); }
function refuse(who, id) {
  if (table && !bot(who) && s.phones) table.repeat(key(who)); if (!plan.pass || bot(who)) return;
  if (id === null) return word(who, 'Jouez la carte pigée, ou gardez-la.'); word(who, who === s.turn ? refused(R.table(s), id) : `C’est à ${s.players[s.turn].name}.`, 2200); parts.get(`c${id}`)?.el.firstChild.animate([0, -7, 7, -4, 4, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 300 });
}
// Everything a person can do, from a phone or from the iPad: { play, colour?, other? }, { draw }, { keep }, { say } or { catch }
function doing(who, m) {
  if (!s || s.over || joining || dlg.open || bot(who)) return; if (m.say) return says(who);
  if (busy) { if (queue.length < 4 && (m.play !== undefined || m.give !== undefined || m.catch || who === s.turn)) queue.push([who, m]); return; }
  if (m.catch) return late && caught(who); if (m.give !== undefined) return gave(who, m.give); if (s.give) return; if (m.play !== undefined) return play(who, m.play, m); if (who !== s.turn) return;
  if (m.draw) { if (s.due) return take(); if (s.rules.deadly || s.relay !== null) return word(who, 'Ici, on ne pige pas.'); if (s.drawn === null) return pull(); return refuse(who, null); }
  if (m.keep && R.keep(s)) { save(); begins(run); }
}
// The robots: their turn, and what they may do out of turn. Every change of the game draws new plans; the old ones are dropped.
let plans = 0;
function robots() {
  if (!s || s.over || busy || joining || dlg.open) return; const g = run, mine = ++plans, then = (ms, f) => setTimeout(() => { if (g === run && mine === plans && !busy && !joining && !dlg.open && !s.over) f(); }, ms), rnd = Math.random;
  const all = s.players.map((p, i) => i).filter(bot), lv = i => s.players[i].bot, forgot = s.last && !s.last.said;
  if (s.give) { for (const i of choosing()) if (bot(i)) then(500 + rnd() * 700, () => gave(i, botGive(s, i))); return; }
  if (R.stuck(s) && (bot(s.turn) || s.phones || open_())) return then(bot(s.turn) ? 1000 : 2400, fails); if (!all.length) return;
  if (forgot && bot(s.last.who) && rnd() < SAYS[lv(s.last.who)]) then(350 + rnd() * 500, () => says(s.last.who));
  if (forgot) { const by = all.find(i => R.mayCatch(s, i) && rnd() < SEES[lv(i)]); if (by !== undefined) then(2500 + rnd() * 700, () => caught(by)); }
  for (const i of all) { const m = s.rules.jump && botJump(s, i, lv(i)); if (m) then(750 + rnd() * 900, () => play(i, m.play, m)); }
  // With one card left and nothing said, or when the same card may still come, the robot leaves the others some time.
  if (bot(s.turn)) then(forgot ? 3600 : s.rules.jump && s.open ? 1500 : 800, () => { const m = botMove(s, lv(s.turn)); m.play !== undefined ? play(s.turn, m.play, m) : m.take ? take() : m.keep ? (R.keep(s), save(), begins(g)) : pull(); });
}

// ---- Touches
function act(t, i) {
  if (t === 'menu') return s.over ? finish() : menu(); if (!s || s.over || joining) return;
  if (t === 'see') { viewer = front(); draw(); return robots(); }
  if (t === 'back') { asked = null; return draw(); } if (t === 'say') return doing(i, { say: 1 }); if (t === 'catch') return doing(i, { catch: 1 });
  const who = s.phones ? s.turn : plan.who; if (!s.phones && !open_()) return;
  if (t === 'deck') { if (asked) { asked = null; return draw(); } if (!s.phones && !acting(who)) return word(who, `C’est à ${s.players[s.turn].name}.`); if (s.give) return; return doing(s.turn, { draw: 1 }); }
  if (t === 'keep') return doing(who, { keep: 1 }); if (t === 'hand') { asked = null; return doing(who, s.give ? { give: i } : { play: i }); }
  if (asked && (t === 'colour' || t === 'other')) doing(who, { play: asked.id, [t]: i });
}
board.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) act(b.dataset.t, +b.dataset.i); else if (asked && !e.target.closest('.ask')) { asked = null; draw(); } });
for (const el of [board, sheet]) taps(el); taps(dlg, 12);
game.addEventListener('touchmove', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });   // a finger sliding down would make Safari leave the full screen
document.addEventListener('contextmenu', e => { if (!e.target.closest('input')) e.preventDefault(); });

// ---- The phones, see douze/js/table.js. Each one receives its own hand only.
let table = null, joining = false, missed = 0;
const away = who => s.phones && !bot(who), key = who => slotOf(s.players[who].side);   // the key stays the same when the picture turns
function told(who) {
  if (s.over) return R.won(s, who) ? 'Vous gagnez !' : s.rules.teams ? `${winners()} gagnent.` : `${name(s.winner)} gagne.`;
  if (s.players[who].out) return 'Aucune carte n’allait : vous êtes hors jeu.';
  if (s.give && !show) return choosing().includes(who) ? `Choisissez une carte pour ${name(R.mate(s, who))}.` : who in s.give.picks ? `On attend ${both(choosing().map(name))}.` : 'L’autre équipe s’échange une carte.';
  if (!show && who === s.turn && R.stuck(s)) return s.rules.deadly ? 'Aucune de vos cartes ne va…' : `Aucune carte ne va : ${name(s.relay)} pige ${R.FORGOT}.`;
  if (s.rules.teams && !s.players[who].hand.length) return `Plus de cartes ! ${name(R.mate(s, who))} joue pour vous deux.`;
  return show || who !== s.turn ? `C’est à ${s.players[turning()].name}.` : turnSays(R.table(s));
}
function publish() {
  if (!table || !s) return; const views = {};
  s.players.forEach((p, who) => {
    if (!away(who)) return; const on = !s.over && acting(who) && !show && !R.stuck(s), forgot = late && R.mayCatch(s, who) ? s.players[s.last.who].name : null;
    views[key(who)] = { n: s.n, shapes: wish.shapes, name: p.name, draw: on && !s.give && !s.rules.deadly && s.relay === null, picked: s.give?.picks[who] ?? null, hand: show?.hands?.[who] ?? p.hand, on, t: R.table(s), call: R.maySay(s, who), forgot, over: s.over, say: told(who), ...s.rules.swap && { others: s.players.flatMap((q, i) => i === who ? [] : [[i, q.name, q.hand.length]]) } };
  });
  table.tell(views); watch();
}
function took(side, _, __, m) { const who = s?.players.findIndex((p, i) => away(i) && key(i) === side); if (who === undefined || who < 0) return; doing(who, m); if (!busy) table.repeat(side); }
const both = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0];
const winners = () => both(s.players.filter((_, i) => R.won(s, i)).map(p => p.name));
const missing = () => s.players.filter((p, who) => away(who) && !table?.has(key(who)));
// Someone whose phone went out cannot play: after a moment, the codes come back.
function watch() {
  const lost = () => table && !joining && !s.over && !dlg.open && (s.give ? choosing() : [s.turn]).some(i => away(i) && !table.has(key(i)));
  if (!lost()) { clearTimeout(missed); missed = 0; } else missed ||= setTimeout(() => { missed = 0; if (lost()) join(); }, 5000);
}
// The codes, each in front of the person who scans it.
function join() {
  if (!table || !s.phones) return; joining = true; dlg.close(); sheet.hidden = false; const box = { width: game.clientWidth, height: game.clientHeight }, late = missing(), sides = seats();
  const codes = s.players.map((p, who) => {
    if (!away(who)) return ''; const here = table.has(key(who)), side = sides[who], a = ANGLE[side], up = Math.abs(a) !== 90, w = Math.min(500, up ? box.width * .6 : box.height * .6), h = 222, gap = h / 2 + 14;
    const at = { bas: [box.width / 2, box.height - gap], haut: [box.width / 2, gap], gauche: [gap, box.height / 2], droite: [box.width - gap, box.height / 2] }[side];
    return `<div class="code" style="--c:#f2f6fa;--on:#1b232c;left:${at[0] - w / 2}px;top:${at[1] - h / 2}px;width:${w}px;height:${h}px;transform:rotate(${a}deg)">${here ? '<div class="done">✓</div>' : table.code(key(who)) || '<div class="done">…</div>'}<div><b>${esc(p.name)}</b><p>${here ? 'Votre téléphone est prêt.' : 'Visez ce code avec l’appareil photo de votre téléphone.'}</p></div></div>`;
  }).join('');
  sheet.innerHTML = `${codes}<div class="middle"><p>${!table.on ? 'Connexion à Internet…' : late.length ? `On attend ${both(late.map(p => esc(p.name)))}.` : 'Tout le monde est là.'}</p>${!late.length ? '<button class="go" data-join="go">Continuer</button>' : ''}<button data-join="pass">Jouer sans téléphone</button></div>`;
}
function joined() { joining = false; sheet.hidden = true; sheet.innerHTML = ''; draw(); publish(); s.fresh ? opening() : goesOn(); }
sheet.addEventListener('click', e => { const d = e.target.closest('button')?.dataset.join; if (d === 'go') joined(); if (d === 'pass') { s.phones = false; s.rules.jump &&= people() === 1; save(); start(); } });
function phoneChanged() {
  if (!table || !s) return; publish(); if (!joining) return; const waited = sheet.querySelectorAll('svg.qr').length; join();
  if (!missing().length && waited) setTimeout(() => { if (joining && !missing().length) joined(); }, 900);
}

// ---- A new round, or a game that goes on
// Each player's seven cards come in one packet.
async function opening() {
  const g = run, hands = s.players.map(() => []), n = s.players.length; s.fresh = false; save(); busy = true; show = { hands }; draw(); publish(); await wait(350);
  for (let k = 0; k < n && g === run; k++) { const who = (s.turn + k) % n, a = { ...handAt(who), w: 74 }; const el = await fly(deckAt(), plan.pass && who === plan.who ? { ...a, w: 120 } : a, reverse, { time: 240 }); if (g !== run) return el?.remove?.(); hands[who] = s.players[who].hand; draw(); publish(); el?.remove?.(); }
  if (g === run) begins(g);
}
// Cards that were due when the game was closed still come.
const goesOn = () => { alone(); begins(run); };
function start() {
  run++; busy = false; asked = show = null; queue = []; viewer = null; late = false; joining = false; sheet.hidden = true; sheet.innerHTML = ''; gone([...board.querySelectorAll('.fly, .word')]); dlg.close(); draw(); awake();
  if (s.phones) { table ??= new Table(took, phoneChanged, { room: 'quatre-salle', page: new URL('../', import.meta.url).href }); publish(); if (missing().length) return join(); } else { table?.close(); table = null; }
  s.fresh ? opening() : goesOn();
}
const sitting = () => wish.seats.flatMap((k, j) => k === 'none' ? [] : [j]), USUAL = { 2: ['bas', 'haut'], 3: ['bas', 'gauche', 'droite'], 4: SIDES };
const sidesOf = () => { const n = sitting().length; return wish.at[n] ?? USUAL[n] ?? SIDES; }, sideOf = i => sidesOf()[sitting().indexOf(i)];
// The next side clockwise. Whoever was there changes with them.
function moveSide(i) { const all = sitting(), list = [...sidesOf()], at = all.indexOf(i), to = SIDES[(SIDES.indexOf(list[at]) + 1) % 4], other = list.indexOf(to); if (other >= 0) list[other] = list[at]; list[at] = to; wish.at[all.length] = list; }
const crowd = () => wish.seats.filter(k => k === 'human').length > 1, mayPhone = () => crowd() && net.on && canSit(game), withPhones = () => mayPhone() && wish.phones;
// To put a card down out of turn, one must see one's own hand all the time.
const jumping = () => !crowd() || withPhones();
function begin() {
  const phones = withPhones(); let list = sitting().map(i => ({ name: wish.seats[i] === 'bot' ? `Robot ${i + 1}` : wish.names[i] || `Joueur ${i + 1}`, bot: wish.seats[i] === 'bot' ? wish.level : null, side: phones ? sideOf(i) : null }));
  if (phones) list.sort((a, b) => SIDES.indexOf(a.side) - SIDES.indexOf(b.side));   // the turn goes around the table
  s = R.newGame(list, { version: wish.version, rules: { ...wish.rules, jump: wish.rules.jump && jumping() }, target: wish.target, first: wish.first % list.length }); Object.assign(s, { phones, fresh: true, angle: screen.orientation?.angle ?? 0 }); wish.first = (wish.first + 1) % 12; keep(OPTIONS, wish); save(); start();   // someone else begins the next time
}
function nextRound() { R.deal(s); s.fresh = true; save(); start(); }

// ---- Dialogs
let locked = false, onPick = null;
function open(html, then, lock = false) { dlg.innerHTML = html; onPick = then; locked = lock; const a = lock || !s?.phones || s.over || bot(s.turn) ? 0 : plan.spots?.[s.turn]?.angle ?? 0; dlg.style.cssText = a ? `rotate:${a}deg${a === 180 ? '' : ';width:min(620px,94vh);max-height:94vw'}` : ''; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
dlg.addEventListener('cancel', e => { if (locked) e.preventDefault(); });
dlg.addEventListener('close', () => { if (s) { watch(); robots(); } });
dlg.addEventListener('click', e => { if (e.target === dlg && !locked) return dlg.close(); const b = e.target.closest('button'); if (b) b.dataset.do === 'close' ? dlg.close() : onPick?.(b.dataset); });
const place = side => `<svg viewBox="0 0 34 34" aria-hidden="true"><rect x="8.500" y="8.500" width="17" height="17" rx="2.500" fill="none" stroke="currentColor" stroke-width="2"/><g transform="rotate(${ANGLE[side]} 17 17)"><circle cx="17" cy="30.300" r="3.400" fill="currentColor"/></g></svg>`;
const HOME = '<a class="button" href="../">← Jeux de société</a>', seg = (label, list) => `<div class="seg" role="group" aria-label="${label}">${list.map(([data, text, on]) => `<button ${data} aria-pressed="${!!on}">${text}</button>`).join('')}</div>`;
const typed = () => dlg.querySelectorAll('[data-name]').forEach(i => { wish.names[i.dataset.name] = i.value.trim(); });
// The answer of the server may come while a name is being typed: the menu is then drawn again once the name is done.
let known = false;
const ask = () => look().then(changed => { const first = !known; known = true; if (!(changed || first) || !dlg.open || !dlg.querySelector('[data-do=new]')) return; const again = () => { if (dlg.open && dlg.querySelector('[data-do=new]')) { typed(); setup(); } }, field = document.activeElement?.closest('#dlg input'); field ? field.addEventListener('blur', () => setTimeout(again, 250), { once: true }) : again(); });
const SHAPES = on => `<div class="switches"><button data-shapes="1" aria-pressed="${!!on}"><i></i>Symboles pour distinguer les couleurs</button></div>`, mark = () => { wish.shapes = !wish.shapes; marks(); keep(OPTIONS, wish); publish(); };
const SWITCHES = { stack: 'Répondre à un +2 par un +2, à un +4 par un +4', swap: 'Le 7 échange deux mains, le 0 les fait toutes tourner', jump: 'Poser la même carte sans attendre son tour' };
function setup() {
  const old = read(SAVED), v = R.VERSIONS[wish.version], count = sitting().length, full = !v.players || count === v.players, ok = count > 1 && full && wish.seats.includes('human'), phones = withPhones(), called = i => esc(wish.seats[i] === 'bot' ? `Robot ${i + 1}` : wish.names[i] || `Joueur ${i + 1}`);
  const table = phones ? sitting().sort((a, b) => SIDES.indexOf(sideOf(a)) - SIDES.indexOf(sideOf(b))) : sitting();   // partners face each other
  const seat = (kind, i) => `<div class="seat ${kind}">${kind === 'human' ? `<input autocomplete="off" data-name="${i}" maxlength="12" placeholder="Joueur ${i + 1}" aria-label="Nom, joueur ${i + 1}" value="${esc(wish.names[i])}">` : `<span>${kind === 'bot' ? `Robot ${i + 1}` : 'Personne'}</span>`}${phones ? kind !== 'none' ? `<button class="side" data-side="${i}" aria-label="Place : ${sideOf(i)}. Changer de place">${place(sideOf(i))}</button>` : '<span></span>' : ''}${seg(`Qui joue à la place ${i + 1} ?`, [['human', 'Joueur'], ['bot', 'Robot'], ['none', 'Aucun']].map(([k, t]) => [`data-seat="${i}" data-kind="${k}"`, t, kind === k]))}</div>`;
  open(`<h2 tabindex="-1" autofocus>${NAME}</h2><div class="stack${phones ? ' sides' : ''}">${old ? '<button data-do="resume">Reprendre la partie en cours</button>' : ''}
    ${seg('Version', Object.entries(R.VERSIONS).map(([id, x]) => [`data-version="${id}"`, x.name, wish.version === id]))}
    ${v.options.length ? `<div class="switches">${v.options.filter(o => o !== 'jump' || jumping()).map(o => `<button data-rule="${o}" aria-pressed="${!!wish.rules[o]}"><i></i>${SWITCHES[o]}</button>`).join('')}</div>` : ''}
    ${wish.seats.map(seat).join('')}${wish.seats.includes('bot') ? seg('Niveau des robots', [['data-level="easy"', 'Robots faciles', wish.level === 'easy'], ['data-level="normal"', 'Robots normaux', wish.level === 'normal']]) : ''}
    ${v.players && full ? `<p class="fine" style="margin:0">${called(table[0])} et ${called(table[2])} jouent contre ${called(table[1])} et ${called(table[3])}.</p>` : ''}
    ${seg('Durée', R.TARGETS.map(n => [`data-target="${n}"`, n ? `${n} points` : 'Une manche', wish.target === n]))}
    ${mayPhone() ? seg('Où sont les mains ?', [['data-phones="1"', 'Main sur les téléphones', wish.phones], ['data-phones="0"', 'Sans téléphone', !wish.phones]]) : ''}${crowd() && !phones && known ? `<p class="fine" style="margin:0">${net.on ? 'On' : 'Sans Internet, on'} se passe l’iPad. Votre main se voit seulement à votre tour.</p>` : ''}
    ${SHAPES(wish.shapes)}
    <button class="go" data-do="new" ${ok ? '' : 'disabled'}>${ok ? 'Commencer la partie' : count < 2 ? 'Il faut être au moins deux' : !full ? 'Il faut être quatre, avec des robots au besoin' : 'Il faut au moins un joueur'}</button></div><div class="row"><button data-do="rules">Règles</button>${HOME}</div><p class="fine" id="kept">${offline.line()}</p>`, d => {
    typed();
    if (d.shapes) mark(); if (d.kind) wish.seats[d.seat] = d.kind; if (d.level) wish.level = d.level; if (d.version) { wish.version = d.version; if (R.VERSIONS[d.version].players === 4) wish.seats = wish.seats.map(k => k === 'none' ? 'bot' : k); } if (d.rule) wish.rules[d.rule] = !wish.rules[d.rule]; if (d.target) wish.target = +d.target; if (d.phones) wish.phones = d.phones === '1'; if (d.side) moveSide(+d.side); keep(OPTIONS, wish);
    if (d.do === 'new') return begin(); if (d.do === 'rules') return rules(setup); if (d.do === 'resume') { s = old; return s.over ? nextRound() : start(); } const at = dlg.scrollTop; setup(); dlg.scrollTop = at;
  }, true);
}
function rules(after) {
  const live = after !== setup && s, v = live ? s.version : wish.version, house = live ? s.rules : v === 'maison' ? wish.rules : {}, deadly = v === 'mortelle', teams = v === 'equipes';
  const sample = (c, v, trade) => card(R.CARDS.findIndex(x => x.c === c && x.v === v && !!x.trade === !!trade), 44), line = (c, v, text, trade) => `<li>${sample(c, v, trade)}<span>${text}</span></li>`;
  open(`<h2>Règles</h2><p>${teams ? 'Vous jouez à deux, face à face. Videz vos deux mains avant l’autre équipe.' : 'Posez toutes vos cartes avant les autres.'} À votre tour, touchez une carte de la même couleur, du même nombre ou du même signe que celle de la pile.</p><p>${deadly ? 'Si vous n’avez aucune carte à jouer, vous êtes hors jeu. La dernière personne en jeu gagne aussi.' : 'Si vous ne pouvez pas, ou si vous préférez, touchez le paquet pour piger une carte. Vous pouvez la jouer tout de suite ou la garder.'}</p><ul class="signs">
    ${line(3, 'passe', 'La personne suivante passe son tour.')}${line(1, 'tour', `Le jeu repart dans l’autre sens.${teams ? '' : ' À deux, vous rejouez.'}`)}${line(2, 'plus2', 'La personne suivante pige 2 cartes et passe son tour.')}${line(null, 'joker', 'Le joker va sur n’importe quelle carte. Vous choisissez la couleur.')}${teams ? line(null, 'relais', `Vous choisissez la couleur, et c’est à votre partenaire de jouer. Si aucune de ses cartes ne va, vous en pigez ${R.FORGOT}.`) + line(null, 'equipe2', 'Vous choisissez la couleur. La personne suivante et son ou sa partenaire pigent 2 cartes chacun, et la personne suivante passe son tour.') + line(3, 4, 'Ce signe, sur certains nombres : vous et votre partenaire vous échangez une carte.', true) : line(null, 'plus4', 'Vous choisissez la couleur, et la personne suivante pige 4 cartes. Seulement si vous n’avez pas la couleur demandée.')}
    ${house.swap ? line(0, 7, 'Vous échangez votre main avec la personne de votre choix.') + line(2, 0, 'Toutes les mains passent à la personne suivante.') : ''}</ul>
    ${house.stack ? '<p>On peut répondre à un +2 par un +2, et à un +4 par un +4. La personne suivante pige le total.</p>' : ''}${house.jump ? '<p>Si vous avez exactement la carte de la pile, même nombre et même couleur, posez-la sans attendre votre tour. Le jeu continue après vous.</p>' : ''}${teams ? '<p>Au début, chacun donne une carte à son ou sa partenaire. Si vous n’avez plus de cartes, vous recevez la moitié des siennes, sauf s’il ne lui en reste qu’une.</p>' : ''}
    <p>Quand il vous reste une carte, touchez « ${CALL} ».${teams ? ' Votre partenaire peut le faire pour vous.' : ''} Si quelqu’un voit que c’est oublié, vous pigez ${R.FORGOT} cartes.</p><p>En points, ${teams ? 'l’équipe' : 'la personne'} qui gagne la manche reçoit ce que les autres ont en main : la valeur des nombres, 20 par signe, 50 par joker.</p><div class="row"><button class="go" data-do="ok">Compris</button></div>`, () => after ? after() : dlg.close(), !!after);
}
function menu() {
  open(`<h2>Menu</h2><div class="stack"><button class="go" data-do="close">Continuer</button><button data-do="rules">Règles</button>${table ? '<button data-do="phones">Téléphones</button>' : ''}<div class="volume"><b>Sons</b>${seg('Volume des sons', STEPS.map(v => [`data-do="sound" data-v="${v}"`, `${v} %`, wish.sound === v]))}</div>${SHAPES(wish.shapes)}<button data-do="setup">Nouvelle partie</button>${HOME}</div>`, d => {
    if (d.do === 'rules') return rules(menu); if (d.do === 'phones') return join(); if (d.do === 'setup') return setup(); if (d.shapes) { mark(); return menu(); } wish.sound = +d.v; setSound(wish.sound); lands(0); keep(OPTIONS, wish); menu();
  });
}
function finish() {
  const end = s.match !== null, two = !!s.rules.teams, who_ = esc(two ? winners() : name(s.winner));
  open(`<h2>${who_} ${two ? 'gagnent' : 'gagne'} ${s.target && !end ? 'la manche' : ''}!</h2><ol class="end">${R.ranking(s).map(({ who, out, left, points, score }) => `<li class="${R.won(s, who) ? 'first' : ''}"><span>${esc(s.players[who].name)}</span><small>${out ? 'hors jeu, ' : ''}${left ? `${left} carte${left > 1 ? 's' : ''}${s.target ? `, ${points} points` : ''}` : 'plus de cartes !'}</small>${s.target ? `<b>${score}</b>` : ''}</li>`).join('')}</ol>${s.target ? `<p class="fine">${end ? `Partie en ${s.target} points.` : `${who_} ${two ? 'reçoivent' : 'reçoit'} ${s.gain} points. Il en faut ${s.target}.`}</p>` : ''}
    <div class="stack" style="margin-top:14px"><button class="go" data-do="again">${end ? 'Rejouer' : 'Manche suivante'}</button></div><div class="row"><button data-do="close">Voir la table</button><button data-do="setup">Changer la partie</button></div>`, d => d.do === 'again' ? end ? begin() : nextRound() : setup());
}

// The screen stays on during a game. Without phones, a hand is hidden again when the iPad is put aside.
let lamp = null; async function awake() { try { if (!lamp || lamp.released) lamp = await navigator.wakeLock?.request('screen') ?? null; } catch {} }
document.addEventListener('visibilitychange', () => { if (!s) return; if (!document.hidden) return awake(); if (!s.phones && people() > 1) { viewer = null; asked = null; draw(); } });
let later = 0; addEventListener('resize', () => { clearTimeout(later); later = setTimeout(() => { if (!s) return; draw(); if (joining) join(); }, 120); });

offline.init(() => { const p = $('kept'); if (p) p.textContent = offline.line(); });
// Behind the first screen: the table of the last game, hands hidden, or an empty one.
s = read(SAVED) ?? Object.assign(R.newGame([0, 1, 2].map(i => ({ name: wish.names[i] || `Joueur ${i + 1}`, bot: null }))), { phones: false }); draw(); setup(); ask(); addEventListener('online', ask); addEventListener('offline', ask);
