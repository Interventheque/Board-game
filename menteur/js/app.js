// The iPad's screen of Menteur. Two ways to play: each player's dice on their phone (table.js, phone.js), or without phones, the iPad going from one to the next.
// With phones, the player to move bids on their phone, and the middle of the iPad only shows the last bid, turned toward them. Without phones, the middle first asks whether to raise or to doubt, then for the number.
// The dice never show on the iPad before they are counted, except to their owner without phones.
import * as R from './rules.js';
import { botMove } from './bot.js';
import { COLOURS, style, esc, die, bid as shape, number, cup } from './look.js';
import { Table, net, look } from './table.js';
import { stage as sized, places, middle, passing, corner, seats as around, moved, angleOf, TRAY } from './layout.js';
import { shake, clack, won, setSound, SHAKE, STROKE } from './sound.js';
import { throwDice, swept } from './throw.js';
import * as offline from '../../js/offline.js';
import { canSit } from '../../js/seats.js';
import { BUTTON as FULL } from '../../js/fullscreen.js';
import { taps } from '../../js/tap.js';
import { STEPS, level } from '../../js/volume.js';

const $ = id => document.getElementById(id), game = $('game'), board = $('stage'), dlg = $('dlg'), sheet = $('join');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, wait = ms => new Promise(ok => setTimeout(ok, ms));
const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }, store = (key, v) => { try { v === null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(v)); } catch {} };
const SAVED = 'menteur-partie', OPTIONS = 'menteur-options', NONE = ['none', 'none', 'none'];
const wish = Object.assign({ seats: ['human', 'human', 'human', ...NONE], names: Array(6).fill(''), level: 'normal', exact: false, reroll: false, phones: true, sound: 100, first: 0, at: {} }, read(OPTIONS)); wish.sound = level(wish.sound); setSound(wish.sound);

let s = null, run = 0;              // run: changes with every game, so that what an old one had started stops
let busy = false, pick = null;      // pick: the bid being made, { f, q }
let raising = false;                // without phones: the player has chosen to raise, and makes their bid
let keep = [];                      // without phones, with the option: the places of the dice the player to move will show
let seen = false;                   // without phones and with several people: has the player looked at their dice?
let count = null;                   // while the dice are on the table: { up, n, told }: cups lifted, dice counted so far, verdict given
let rolling = false, check = false; // check: the player looks at the dice they have just rolled again, before the iPad goes on
let facing = 0;                     // the player the square in the middle faces
const me = () => s.players[s.turn], alive = p => p.dice.length > 0, people = () => s.players.filter(p => !p.bot).length, living = () => s.players.some(p => !p.bot && alive(p));
const human = () => !!s && s.phase === 'bid' && !me().bot, hands = () => people() > 1 && !s.phones;   // hands: the iPad goes from hand to hand
// Without phones, whose dice are at the bottom: the player to move, or the next person. One person alone keeps the place.
function front() { const l = s.players, solo = l.findIndex(p => !p.bot); if (people() < 2) return Math.max(0, solo); const from = s.turn; for (let i = 0; i < l.length; i++) { const w = (from + i) % l.length; if (!l[w].bot && (alive(l[w]) || !living())) return w; } return Math.max(0, solo); }
const open_ = () => people() < 2 || seen || s.phase !== 'bid';

// ---- Drawing. Each part is written again only when it has changed, so that the places can slide.
let plan = null, parts = new Map();
const put = (key, at, html, cls = '', css = '') => {
  let p = parts.get(key); if (!p) { p = { el: document.createElement('div') }; board.append(p.el); parts.set(key, p); } p.used = true;
  const look = `left:${at.x}px;top:${at.y}px;${at.w ? `width:${at.w}px;` : ''}${at.h ? `height:${at.h}px;` : ''}transform:translate(-50%,-50%) rotate(${at.angle ?? 0}deg) scale(${at.scale ?? 1});${css}`;
  if (p.look !== look) p.el.style.cssText = p.look = look; if (p.cls !== cls) p.el.className = `at ${p.cls = cls}`; if (p.html !== html) p.el.innerHTML = p.html = html; return p.el;
};
const tools = { full: FULL.replace('<button', '<button class="tool"'), menu: '<button type="button" class="tool" data-t="menu" aria-label="Menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.500h16M4 12h16M4 17.500h16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>' };
const dice = n => n > 1 ? `${n} dés` : n ? '1 dé' : 'aucun dé', name = who => `<b class="name" style="${style(s.players[who].colour)}">${esc(s.players[who].name)}</b>`;
// The dice counted so far, in the order of the table, from the one who bid.
const counted = () => { const by = s.bid.by, n = s.players.length; return R.hits(s).sort((a, b) => (a.who - by + n) % n - (b.who - by + n) % n || a.i - b.i); };
const ringed = (who, i) => count && counted().slice(0, count.n).some(h => h.who === who && h.i === i), losing = who => count?.told && s.result.loser === who, gaining = who => count?.told && s.result.winner === who;
const left = (p, who) => `<div class="left">${Array.from({ length: R.DICE }, (_, i) => `<i class="${i < p.dice.length ? losing(who) && i === p.dice.length - 1 ? 'lost' : 'has' : gaining(who) && i === p.dice.length ? 'new' : ''}"></i>`).join('')}</div>`;
const open = (p, who) => p.dice.map((d, i) => die(d, `${ringed(who, i) ? 'hit' : count?.told ? 'dim' : ''}${losing(who) && i === p.dice.length - 1 ? ' goes' : ''}`)).join('');
function place(p, who) {
  const said = p.said && `<div class="said">${shape(p.said, p.colour)}</div>`, shown = p.dice.flatMap((d, i) => p.shown?.[i] ? [die(d)] : []).join('');
  const table = !alive(p) ? '<div class="out">Plus de dés</div>' : count?.up ? `<div class="open up">${open(p, who)}</div>` : `<div class="word">${said || ''}${shown ? `<div class="shown">${shown}</div>` : ''}</div>${cup}`;
  return `<div class="info"><span class="name">${esc(p.name)}</span>${left(p, who)}</div>${table}`;
}
// The middle.
const tell = () => s.last ? '<p class="tell last">Dernier dé : sans joker, et on garde le même chiffre.</p>' : `<p class="tell">${R.total(s)} dés en jeu${s.round === 1 && !s.phones ? '. L’étoile compte pour tous les chiffres.' : ''}</p>`;
const bidOf = () => `<div class="head small"><span>Mise de</span>${name(s.bid.by)}${shape(s.bid, s.players[s.bid.by].colour)}</div>`;
function square() {
  if (s.phase === 'over') return `<div class="head">${name(s.winner)}<span>gagne la partie !</span></div>`;
  if (s.phase === 'show') {
    const r = s.result, c = count ?? { n: 0 };
    if (!c.up) return `<div class="head">${name(r.by)}<span>dit</span></div><div class="shout">${r.kind === 'exact' ? 'Exact !' : 'Menteur !'}</div>${bidOf()}`;
    return `${bidOf()}<div class="tally"><span>Il y en a</span>${number(c.n)}</div>${c.told ? `<p class="verdict">${verdict()}</p><button type="button" class="go" data-t="next">${ending() ? 'Voir le résultat' : 'Manche suivante'}</button>` : ''}`;
  }
  if (check) return `<div class="ask">Regardez vos nouveaux dés, puis cachez-les.</div><button type="button" class="go" data-t="hide" ${rolling ? 'disabled' : ''}>Cacher mes dés</button>`;
  const b = s.bid, p = me(), mine = human() && !s.phones && open_() && !busy;
  if (mine && (raising || !b)) return bidding(p, b);
  const now = b ? `<div class="head"><span>Mise de</span>${name(b.by)}</div><div class="big">${shape(b, s.players[b.by].colour)}</div>` : `<div class="head start">${name(s.turn)}<span>commence</span></div>`;
  return `${now}${tell()}${mine ? `<div class="acts">${R.mayRaise(s) ? '<button type="button" class="go" data-t="raise">Miser plus haut</button>' : ''}<button type="button" class="liar" data-t="doubt">Menteur !</button>${s.options.exact ? '<button type="button" class="exact" data-t="exact">Exact !</button>' : ''}</div>` : ''}`;
}
// The second moment, without phones: the number, then how many.
function bidding(p, b) {
  const faces = [2, 3, 4, 5, 6, R.STAR].filter(f => R.least(s, f) !== null).map(f => `<button type="button" data-t="face" data-i="${f}" aria-pressed="${pick?.f === f}" aria-label="${f === R.STAR ? 'Étoile' : f}, dès ${R.least(s, f)}">${die(f, '', p.colour)}<small>dès ${R.least(s, f)}</small></button>`).join('');
  const m = pick && R.least(s, pick.f), rest = p.shown.filter(x => !x).length - keep.length;
  return `${b ? bidOf() : `<div class="ask">Combien de dés du même chiffre y a-t-il en tout ?</div>${tell()}`}<div class="faces">${faces}</div>
    <div class="count">${pick ? `<button type="button" data-t="less" aria-label="Un dé de moins" ${pick.q > m ? '' : 'disabled'}>−</button>${shape(pick, p.colour)}<button type="button" data-t="more" aria-label="Un dé de plus" ${pick.q < R.total(s) ? '' : 'disabled'}>+</button>` : '<span>Touchez un dé, puis choisissez combien.</span>'}</div>
    <div class="acts">${b ? '<button type="button" class="back" data-t="back">Retour</button>' : ''}<button type="button" class="go" data-t="bid" ${pick ? '' : 'disabled'}>${keep.length ? `Miser et relancer ${dice(rest)}` : 'Miser'}</button></div>`;
}
const ending = () => { const r = s.result; return r.loser !== null && s.players[r.loser].dice.length === 1 && R.playing(s).length === 2; };
function verdict() {
  const r = s.result, l = s.players, n = esc(l[r.loser ?? r.by].name), many = r.count > 1 ? `Il y en a ${r.count}` : r.count ? 'Il n’y en a qu’un' : 'Il n’y en a aucun', gone = r.loser !== null && l[r.loser].dice.length === 1, one = r.loser !== null && l[r.loser].dice.length === 2;
  const first = r.kind === 'exact' ? r.right ? `Pile le bon nombre ! ${n} ${r.winner === null ? 'a déjà ses cinq dés' : 'reprend un dé'}.` : `${many}, pas ${r.bid.q}.` : r.right ? 'La mise était trop haute.' : 'La mise était bonne.';
  return `${first}${r.loser === null ? '' : ` ${n} perd ${gone ? 'son dernier dé et quitte la partie' : 'un dé'}.`}${one ? ` Il lui en reste un seul : à la prochaine manche, l’étoile n’est plus un joker.` : ''}`;
}
// The dice of the person holding the iPad.
const SLOT = 86, STEP = 96, FIRST = 142;
const traySpots = n => Array.from({ length: n }, (_, i) => FIRST + (TRAY[0] - FIRST) / 2 + (i - (n - 1) / 2) * STEP);
function tray(who) {
  const p = s.players[who], mine = human() && who === s.turn, faces = open_() && !(hands() && s.phase === 'bid' && !mine), info = `<div class="info"><span class="name">${esc(p.name)}</span>${left(p, who)}</div>`;
  if (!alive(p)) return `${info}<div class="out">Plus de dés</div>`;
  if (!faces) return `${info}${mine && !busy ? `<button type="button" class="see" data-t="see"><small>Passez l’iPad à ${esc(p.name)}</small>Voir mes dés</button>` : `<div class="under">${cup}</div>`}`;
  const at = traySpots(p.dice.length), may = mine && s.options.reroll && p.shown.filter(x => !x).length > 1 && !busy, b = s.phase === 'bid' ? s.bid : null;
  return `${info}${p.dice.map((d, i) => `<button type="button" data-t="keep" data-i="${i}" ${may && !p.shown[i] ? '' : 'disabled'} class="mine${p.shown[i] ? ' open' : ''}${keep.includes(i) && mine ? ' sel' : ''}${(rolling || s.fresh) && !p.shown[i] ? ' hid' : ''}${s.phase === 'show' ? ringed(who, i) ? ' good' : count?.told ? ' dim' : '' : b && !rolling && R.counts(s, d) ? ' good' : ''}${losing(who) && i === p.dice.length - 1 ? ' goes' : ''}" style="left:${at[i] - SLOT / 2}px">${die(d)}</button>`).join('')}`;
}
function trayNote(who) {
  const p = s.players[who]; if (!human() || who !== s.turn || !open_() || !alive(p) || busy) return '';
  if (s.options.reroll && p.shown.filter(x => !x).length > 1) return keep.length ? 'Ces dés seront montrés, et les autres relancés.' : 'Pour relancer, touchez les dés à montrer.';
  return '';
}
function draw() {
  if (!s) return; const { k, W, H } = sized(game.clientWidth, game.clientHeight); Object.assign(board.style, { width: `${W}px`, height: `${H}px`, transform: `scale(${k})` });
  for (const p of parts.values()) p.used = false; board.dataset.mode = s.phones ? 'phones' : 'pass'; board.classList.toggle('told', !!count?.told);
  const at = s.phase === 'bid' ? s.turn : s.phase === 'show' ? s.result.by : s.winner; let mid, toolAt, angle = 0;
  if (s.phones) {
    const list = seats(), spots = places(W, H, list, at); mid = middle(W, H, list); angle = turned(list); plan = { W, H, k, spots, mid, angle };
    s.players.forEach((p, who) => put(`spot${who}`, spots[who], place(p, who), `spot${who === at ? ' on' : ''}${alive(p) ? '' : ' gone'}`, style(p.colour))); toolAt = corner(W, H);
  } else {
    const who = front(), others = s.players.map((_, i) => (who + 1 + i) % s.players.length).filter(i => i !== who), l = passing(W, H, others.length); mid = l.mid; toolAt = l.tools; plan = { W, H, k, mid, angle, who, others, minis: l.minis, tray: l.tray };
    others.forEach((o, n) => put(`spot${o}`, l.minis[n], place(s.players[o], o), `spot mini${o === at ? ' on' : ''}${alive(s.players[o]) ? '' : ' gone'}`, style(s.players[o].colour)));
    const note = trayNote(who); put('tray', { ...l.tray, w: TRAY[0], h: TRAY[1] }, `${tray(who)}${note ? `<p class="hint">${note}</p>` : ''}`, `tray${who === at ? ' on' : ''}`, style(s.players[who].colour));
  }
  put('square', { ...mid, angle }, square(), `square ${s.phase}`, style(s.players[s.phase === 'bid' ? s.turn : facing].colour));
  put('full', toolAt[1], tools.full); put('menu', toolAt[0], tools.menu);
  for (const [key, p] of parts) if (!p.used) { p.el.remove(); parts.delete(key); }
}
// The seat of each player now: people do not move when the iPad turns its picture.
const seats = () => { const turn = screen.orientation?.angle ?? 0; s.angle ??= turn; return s.players.map(p => moved(p.seat, turn - s.angle)); };
// The square faces the person to move. While a robot plays, it stays where it was.
function turned(list) {
  const r = s.phase === 'show' && s.result, to = s.phase === 'bid' ? s.turn : r ? count?.told && r.loser !== null && !s.players[r.loser].bot ? r.loser : r.by : s.winner ?? facing;
  if (to !== undefined && !s.players[to].bot) facing = to; else if (!s.players[facing] || s.players[facing].bot) facing = Math.max(0, s.players.findIndex(p => !p.bot)); return angleOf(list[facing]);
}

// ---- Movements
const cupOf = who => parts.get(`spot${who}`)?.el.querySelector('.gobelet') ?? (who === plan.who ? parts.get('tray')?.el.querySelector('.gobelet') : null);
// A cup is shaken, then comes down, on the beat of the recording.
const TIME = SHAKE + 130;
function rattle(el) {
  if (!el || calm) return; const n = Math.round(SHAKE / STROKE), o = [{ transform: 'none', offset: 0 }];
  for (let i = 1; i < n; i++) o.push({ transform: `translate(${i % 2 ? 9 : -9}px,${i % 2 ? -7 : 5}px) rotate(${i % 2 ? 11 : -11}deg) scale(1.13)`, offset: i * STROKE / TIME });
  o.push({ transform: 'scale(.95)', offset: SHAKE / TIME }, { transform: 'none', offset: 1 }); el.animate(o, { duration: TIME, easing: 'linear' });
}
// Rolls the dice of these players: the cups on the iPad, the phones, and the dice of the person holding the iPad.
async function rollAll(who, g) {
  const tray = !s.phones && who.includes(plan.who) && open_() && alive(s.players[plan.who]); rolling = tray; draw();
  const late = shake(); if (late) await wait(late); if (g !== run) return; s.fresh = false; publish(); for (const w of who) rattle(cupOf(w));
  const done = [wait(TIME + 60)];
  if (tray) { const p = s.players[plan.who], n = p.dice.length, at = traySpots(n), l = p.dice.flatMap((_, i) => p.shown[i] ? [] : [i]), { x, y } = plan.tray, high = 250, box = $('throw'), top = plan.H - high; box.style.cssText = `left:0;top:${top}px;width:${plan.W}px;height:${high}px`; done.push(throwDice(box, l.map(i => p.dice[i]), l.map(i => ({ x: x - TRAY[0] / 2 + at[i], y: y - top, w: SLOT })), p.colour)); }
  await Promise.all(done); if (g !== run) return; rolling = false; draw(); if (tray) swept();
}
const pop = el => el?.animate([{ transform: 'scale(.6)', opacity: .3 }, { transform: 'scale(1.12)', opacity: 1, offset: .6 }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });

// ---- The game goes on
const save = () => store(SAVED, s.phase === 'over' ? null : s);
// A new round: every cup is shaken.
async function begins() {
  const g = run; busy = true; pick = null; keep = []; count = null; raising = seen = check = false; draw(); await wait(120); if (g !== run) return;
  await rollAll(R.playing(s), g); if (g !== run) return; save(); done();
}
function done() { busy = false; draw(); publish(); robots(); }
async function play(q, f, l = []) {
  const g = run, who = s.turn, p = me(); if (busy || !R.can(s, q, f)) return; if (!R.bid(s, q, f, l)) return; busy = true; pick = null; keep = []; raising = false; save();
  if (l.length) {
    const look = hands() && !p.bot; if (look) { s.turn = who; check = true; }   // the iPad stays with this player until they have seen their new dice
    draw(); pop(parts.get('square').el.querySelector('.big .mise')); await rollAll([who], g); if (g !== run) return;
    if (look) { await new Promise(ok => { seenIt = ok; }); if (g !== run) return; check = false; s.turn = nextOf(who); }
  }
  seen = false; draw(); pop(parts.get('square').el.querySelector('.big .mise')); pop(parts.get(`spot${who}`)?.el.querySelector('.said')); publish(); await wait(380); if (g !== run) return; done();
}
let seenIt = null; const nextOf = who => { do who = (who + 1) % s.players.length; while (!alive(s.players[who])); return who; };
// The cups are lifted, and the dice that count are counted one by one.
async function reveal(how) {
  const g = run; if (busy || !how(s)) return; busy = true; pick = null; keep = []; raising = false; count = { up: false, n: 0, told: false }; save(); draw(); publish(); pop(parts.get('square').el.querySelector('.shout')); await wait(1150); if (g !== run) return;
  count.up = true; draw(); await wait(750); if (g !== run) return; const all = counted();
  for (let i = 0; i < all.length; i++) { const late = clack(); if (late) await wait(late); if (g !== run) return; count.n = i + 1; draw(); hop(all[i]); pop(parts.get('square').el.querySelector('.tally .q')); await wait(Math.max(190, 400 - i * 22)); if (g !== run) return; }
  await wait(450); if (g !== run) return; count.told = true; draw(); busy = false; publish(); auto();
}
const hop = ({ who, i }) => (parts.get(`spot${who}`)?.el.querySelectorAll('.open .de')[i] ?? (who === plan.who ? parts.get('tray').el.querySelectorAll('.mine .de')[i] : null))?.animate([{ transform: 'none' }, { transform: 'translateY(-9px) scale(1.16)', offset: .4 }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
// Nobody is left to press the button: the robots finish their game by themselves.
async function auto() { if (living() || s.phase !== 'show') return; const g = run, n = s.n; await wait(1900); while (dlg.open || joining) await wait(400); if (g === run && n === s.n) goOn(); }
function goOn() { if (busy || s.phase !== 'show' || !count?.told) return; R.next(s); s.fresh = s.phase === 'bid'; save(); if (s.phase === 'over') { count = null; draw(); publish(); won(); return setTimeout(finish, 700); } begins(); }
async function robots() {
  if (!s || s.phase !== 'bid' || !me().bot || busy || joining || dlg.open) return; const g = run, n = s.n;
  await wait(living() ? 1500 : 650); if (g !== run || n !== s.n || busy || dlg.open || joining) return;
  const m = botMove(s, me().bot); m.doubt ? reveal(R.doubt) : m.exact ? reveal(R.exact) : play(m.q, m.f, m.keep);
}

// ---- Touches
function act(t, i) {
  if (t === 'menu') return s.phase === 'over' ? finish() : menu(); if (joining) return;
  if (t === 'hide') return seenIt?.(); if (t === 'next') return goOn(); if (busy || !human()) return;
  if (t === 'see') { seen = true; draw(); return lift(); } if (s.phones || !open_()) return;
  if (t === 'raise' || t === 'back') { raising = t === 'raise'; pick = null; draw(); return; }
  if (t === 'face') { const m = R.least(s, i); if (m === null) return; pick = { f: i, q: pick?.f === i ? pick.q : m }; draw(); return pop(parts.get('square').el.querySelector('.count .mise')); }
  if ((t === 'less' || t === 'more') && pick) { const q = pick.q + (t === 'more' ? 1 : -1); if (R.can(s, q, pick.f)) { pick.q = q; draw(); } return; }
  if (t === 'bid' && pick) return play(pick.q, pick.f, R.mayShow(s, keep) ? keep : []);
  if (t === 'doubt') return reveal(R.doubt); if (t === 'exact') return reveal(R.exact);
  if (t === 'keep') { const l = keep.includes(i) ? keep.filter(x => x !== i) : [...keep, i]; if (!l.length || R.mayShow(s, l)) { keep = l; raising = true; draw(); } }
}
const lift = () => parts.get('tray').el.querySelectorAll('.mine').forEach((b, i) => b.animate([{ opacity: 0, transform: 'scale(.7)' }, { opacity: 1, transform: 'none' }], { duration: 200, delay: i * 35, fill: 'backwards', easing: 'ease-out' }));
board.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b && !b.disabled) act(b.dataset.t, +b.dataset.i); });
for (const el of [board, sheet]) taps(el); taps(dlg, 12);
game.addEventListener('touchmove', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });   // a finger sliding down would make Safari leave the full screen
document.addEventListener('contextmenu', e => { if (!e.target.closest('input')) e.preventDefault(); });

// ---- The phones, see table.js
let table = null, joining = false, alone = 0;
const away = who => s.phones && !s.players[who].bot, slot = who => s.players[who].slot, nameOf = who => s.players[who].name;
function told(who) {
  if (s.phase === 'over') return s.winner === who ? 'Vous gagnez !' : `${nameOf(s.winner)} gagne.`;
  if (s.phase === 'show') { if (!count?.told) return `${s.result.by === who ? 'Vous dites' : `${nameOf(s.result.by)} dit`} : « ${s.result.kind === 'exact' ? 'Exact' : 'Menteur'} ! »`; return s.result.loser === who ? 'Vous perdez un dé.' : s.result.winner === who ? 'Vous reprenez un dé.' : s.result.loser === null ? `${nameOf(s.result.by)} avait raison.` : `${nameOf(s.result.loser)} perd un dé.`; }
  if (!alive(s.players[who])) return 'Vous n’avez plus de dés.';
  if (who !== s.turn) return `C’est à ${nameOf(s.turn)} de jouer.`;
  return s.bid ? 'À vous ! Misez plus haut, ou doutez.' : 'À vous ! Faites la première mise.';
}
const rolls = p => `${s.round}.${p.shown.filter(Boolean).length}`;
function publish() {
  if (!table || !s) return; const views = {};
  s.players.forEach((p, who) => {
    if (!away(who)) return; if (s.fresh) { views[slot(who)] = { n: s.n, name: p.name, colour: p.colour, dice: [], shown: [], roll: `${s.round}.`, on: false, say: alive(p) ? 'La manche commence.' : told(who) }; return; }
    const on = human() && who === s.turn && !busy && !joining, b = s.phase === 'over' ? null : s.bid, good = b ? p.dice.flatMap((d, i) => R.counts(s, d) ? [i] : []) : [];
    views[slot(who)] = { n: s.n, name: p.name, colour: p.colour, dice: p.dice, shown: p.shown, roll: rolls(p), on, say: told(who), good, ...b && alive(p) && { bid: { q: b.q, f: b.f }, by: s.players[b.by].colour, from: nameOf(b.by), have: good.length, ...count?.told && { all: s.result.count } }, ...on && { least: [1, 2, 3, 4, 5, 6].map(f => R.least(s, f)), most: R.total(s), exact: s.options.exact, ...s.options.reroll && p.shown.filter(x => !x).length > 1 && { may: true } }, ...s.last && { last: true } };
  });
  table.tell(views); watch();
}
// A phone plays for its player: a bid, with the dice to show, "Menteur !" or "Exact !". What was touched just before the table changed is refused, and the phone is told again.
function heard(from, m) {
  const who = s.players.findIndex(p => p.slot === from && !p.bot), l = Array.isArray(m.keep) ? m.keep : [];
  if (who !== s.turn || !human() || busy || joining || dlg.open || m.n !== s.n) return table.repeat(from);
  if (m.doubt && s.bid) return reveal(R.doubt); if (m.exact && s.bid && s.options.exact) return reveal(R.exact);
  if (R.can(s, m.q, m.f) && (!l.length || R.mayShow(s, l))) return play(m.q, m.f, l); table.repeat(from);
}
const both = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0];
const missing = () => s.players.filter((p, who) => away(who) && alive(p) && !table?.has(slot(who)));
// Someone whose phone went out cannot see their dice: after a moment, the codes come back.
function watch() {
  const lost = () => table && !joining && s.phase === 'bid' && !dlg.open && away(s.turn) && !table.has(slot(s.turn));
  if (!lost()) { clearTimeout(alone); alone = 0; } else alone ||= setTimeout(() => { alone = 0; if (lost()) join(); }, 5000);
}
// The codes, each in front of the person who scans it.
function join() {
  if (!table || !s.phones) return; joining = true; dlg.close(); sheet.hidden = false; const late = missing(), list = seats(), many = list.length > 4, { k, W, H } = sized(game.clientWidth, game.clientHeight), spots = places(W, H, list, -1);
  const codes = s.players.map((p, who) => {
    if (!away(who) || !alive(p)) return ''; const here = table.has(slot(who)), { x, y, angle } = spots[who], up = Math.abs(angle) !== 90, size = many ? .78 : 1, w = Math.min(500, (up ? game.clientWidth : game.clientHeight) * (many ? .52 : .6)), h = 222, gap = h * size / 2 + 12, X = x * k, Y = y * k;
    const at = angle === 0 ? [X, game.clientHeight - gap] : angle === 180 ? [X, gap] : angle === 90 ? [gap, Y] : [game.clientWidth - gap, Y];
    return `<div class="code" style="${style(p.colour)};left:${at[0] - w / 2}px;top:${at[1] - h / 2}px;width:${w}px;height:${h}px;transform:rotate(${angle}deg) scale(${size})">${here ? '<div class="done">✓</div>' : table.code(slot(who)) || '<div class="done">…</div>'}<div><b>${esc(p.name)}</b><p>${here ? 'Votre téléphone est prêt.' : 'Visez ce code avec l’appareil photo de votre téléphone.'}</p></div></div>`;
  }).join('');
  sheet.innerHTML = `${codes}<div class="middle"><p>${!table.on ? 'Connexion à Internet…' : late.length ? `On attend ${both(late.map(p => esc(p.name)))}.` : 'Tout le monde est là.'}</p>${!late.length ? '<button class="go" data-join="go">Continuer</button>' : ''}<button data-join="pass">Jouer sans téléphone</button></div>`;
}
function joined() { joining = false; sheet.hidden = true; sheet.innerHTML = ''; draw(); publish(); s.fresh ? begins() : count?.told ? auto() : robots(); }
sheet.addEventListener('click', e => { const d = e.target.closest('button')?.dataset.join; if (d === 'go') joined(); if (d === 'pass') { s.phones = false; save(); start(); } });
function phoneChanged() {
  if (!table || !s) return; publish(); if (!joining) return; const waited = sheet.querySelectorAll('svg.qr').length; join();
  if (!missing().length && waited) setTimeout(() => { if (joining && !missing().length) joined(); }, 900);
}

// ---- A new game, or one that goes on
function start() {
  run++; busy = false; pick = null; keep = []; raising = seen = check = rolling = false; joining = false; sheet.hidden = true; sheet.innerHTML = ''; count = s.phase === 'show' ? { up: true, n: s.result.count, told: true } : null; facing = Math.max(0, s.players.findIndex(p => !p.bot));
  dlg.close(); draw(); awake();
  if (s.phones) { table ??= new Table(heard, phoneChanged); publish(); if (missing().length) return join(); } else { table?.close(); table = null; }
  s.fresh ? begins() : count ? auto() : robots();
}
const wide = () => game.clientWidth >= game.clientHeight, sitting = () => wish.seats.flatMap((k, j) => k === 'none' ? [] : [j]);
// Where each player sits, as places in the list of seats: what was chosen, or the usual places.
const USUAL = { 2: [0, 2], 3: [0, 1, 3], 4: [0, 1, 2, 3], 5: [0, 1, 2, 3, 5], 6: [0, 1, 2, 3, 4, 5] }, sideList = () => { const n = sitting().length; return wish.at[n] ?? USUAL[n] ?? [0]; }, seatOf = i => sideList()[sitting().indexOf(i)];
// The next seat clockwise. Whoever was there changes with them.
function moveSeat(i) { const all = sitting(), n = around(all.length, true).length, list = [...sideList()], at = all.indexOf(i), to = (list[at] + 1) % n, other = list.indexOf(to); if (other >= 0) list[other] = list[at]; list[at] = to; wish.at[all.length] = list; }
const crowd = () => wish.seats.filter(k => k === 'human').length > 1, mayPhone = () => crowd() && net.on && canSit(game), withPhones = () => mayPhone() && wish.phones;
function begin() {
  const phones = withPhones(), spots = around(sitting().length, wide()); let list = sitting().map(i => ({ name: wish.seats[i] === 'bot' ? `Robot ${COLOURS[i].name.toLowerCase()}` : wish.names[i] || `Joueur ${i + 1}`, bot: wish.seats[i] === 'bot' ? wish.level : null, colour: i, ...phones && { slot: seatOf(i), seat: spots[seatOf(i)] } }));
  if (phones) list.sort((a, b) => a.slot - b.slot);   // the turn goes around the table
  s = R.newGame(list, { exact: wish.exact, reroll: wish.reroll }, wish.first % list.length); Object.assign(s, { phones, fresh: true, angle: screen.orientation?.angle ?? 0 }); wish.first = (wish.first + 1) % 60; store(OPTIONS, wish); save(); start();   // someone else begins the next time
}

// ---- Dialogs
let locked = false, onPick = null;
function dialog(html, then, lock = false, cls = '') { dlg.innerHTML = html; dlg.className = cls; onPick = then; locked = lock; const a = lock || !s?.phones ? 0 : plan?.angle ?? 0; dlg.style.cssText = a ? `rotate:${a}deg${a === 180 ? '' : ';width:min(620px,94vh);max-height:94vw'}` : ''; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
dlg.addEventListener('cancel', e => { if (locked) e.preventDefault(); });
dlg.addEventListener('close', () => { if (s) { watch(); robots(); } });
dlg.addEventListener('click', e => { if (e.target === dlg && !locked) return dlg.close(); const b = e.target.closest('button'); if (b) b.dataset.do === 'close' ? dlg.close() : onPick?.(b.dataset); });
const chair = seat => `<svg viewBox="0 0 34 34" aria-hidden="true"><rect x="8.500" y="8.500" width="17" height="17" rx="2.500" fill="none" stroke="currentColor" stroke-width="2"/><g transform="rotate(${angleOf(seat)} 17 17)"><circle cx="${17 + (/1/.test(seat) ? 5.5 : /2/.test(seat) ? -5.5 : 0)}" cy="30.300" r="3.400" fill="var(--c)" stroke="#0005"/></g></svg>`;
const HOME = '<a class="button" href="../">← Jeux de société</a>', seg = (label, list) => `<div class="seg" role="group" aria-label="${label}">${list.map(([data, text, on]) => `<button ${data} aria-pressed="${!!on}">${text}</button>`).join('')}</div>`;
const typed = () => dlg.querySelectorAll('[data-name]').forEach(i => { wish.names[i.dataset.name] = i.value.trim(); });
// The answer of the server may come while a name is being typed: the menu is then drawn again once the name is done.
let known = false;
const ask = () => look().then(changed => { const first = !known; known = true; if (!(changed || first) || !dlg.open || !dlg.querySelector('[data-do=new]')) return; const again = () => { if (dlg.open && dlg.querySelector('[data-do=new]')) { typed(); setup(); } }, field = document.activeElement?.closest('#dlg input'); field ? field.addEventListener('blur', () => setTimeout(again, 250), { once: true }) : again(); });
function setup() {
  const old = read(SAVED), n = sitting().length, ok = n > 1 && wish.seats.includes('human'), phones = withPhones(), spots = around(n, wide());
  const seat = (kind, i) => `<div class="seat ${kind}" style="${style(i)}">${die(5)}${kind === 'human' ? `<input autocomplete="off" data-name="${i}" maxlength="12" placeholder="Joueur ${i + 1}" aria-label="Nom, ${COLOURS[i].name}" value="${esc(wish.names[i])}">` : `<span>${kind === 'bot' ? `Robot ${COLOURS[i].name.toLowerCase()}` : 'Personne'}</span>`}${phones ? kind !== 'none' ? `<button class="side" data-side="${i}" aria-label="Changer de place">${chair(spots[seatOf(i)])}</button>` : '<span></span>' : ''}${seg(`Qui joue ${COLOURS[i].name} ?`, [['human', 'Joueur'], ['bot', 'Robot'], ['none', 'Aucun']].map(([k, t]) => [`data-seat="${i}" data-kind="${k}"`, t, kind === k]))}</div>`;
  const option = (key, title, text) => `<div class="option"><div><b>${title}</b><small>${text}</small></div>${seg(title, [[`data-opt="${key}" data-v="0"`, 'Non', !wish[key]], [`data-opt="${key}" data-v="1"`, 'Oui', wish[key]]])}</div>`;
  dialog(`<h2 tabindex="-1" autofocus>Menteur</h2><div class="cols"><div class="stack${phones ? ' sides' : ''}">${wish.seats.map(seat).join('')}</div><div class="stack">${old ? '<button data-do="resume">Reprendre la partie en cours</button>' : ''}
    ${wish.seats.includes('bot') ? seg('Niveau des robots', [['data-level="easy"', 'Robots faciles', wish.level === 'easy'], ['data-level="normal"', 'Robots normaux', wish.level === 'normal']]) : ''}
    ${option('exact', 'Dire « Exact ! »', 'Si la mise est pile le bon nombre, vous reprenez un dé perdu.')}${option('reroll', 'Montrer et relancer', 'En misant, montrez des dés et relancez les autres.')}
    ${mayPhone() ? seg('Où sont les dés ?', [['data-phones="1"', 'Dés sur les téléphones', wish.phones], ['data-phones="0"', 'Sans téléphone', !wish.phones]]) : ''}${crowd() && !phones && known ? `<p class="fine" style="margin:0">${net.on ? 'On' : 'Sans Internet, on'} se passe l’iPad. Vos dés se voient seulement à votre tour.</p>` : ''}
    <button class="go" data-do="new" ${ok ? '' : 'disabled'}>${ok ? 'Commencer la partie' : n < 2 ? 'Il faut être au moins deux' : 'Il faut au moins un joueur'}</button><div class="row" style="margin:0"><button data-do="rules">Règles</button>${HOME}</div><p class="fine" id="kept" style="margin:0">${offline.line()}</p></div></div>`, d => {
    typed();
    if (d.kind) wish.seats[d.seat] = d.kind; if (d.level) wish.level = d.level; if (d.opt) wish[d.opt] = d.v === '1'; if (d.phones) wish.phones = d.phones === '1'; if (d.side) moveSeat(+d.side); store(OPTIONS, wish);
    if (d.do === 'new') return begin(); if (d.do === 'rules') return rules(setup); if (d.do === 'resume') { s = old; return start(); } setup();
  }, true, 'large');
}
function rules(after) {
  const d = (l, k) => l.map(n => die(n, '', k)).join('');
  dialog(`<h2>Règles</h2><p>Chacun cache cinq dés. À tour de rôle, on mise sur le nombre de dés d’un même chiffre sous <b>tous</b> les gobelets. Qui n’a plus de dés quitte la partie, et la dernière personne gagne.</p>
    <div class="example"><p>Vous avez ${d([4, 4, 1, 2, 6], 1)}</p><p>L’étoile compte pour tous les chiffres : vous avez donc trois ${d([4], 1)}. À trois joueurs, miser ${shape({ q: 5, f: 4 }, 1)} est raisonnable.</p></div>
    <ul class="how"><li><b>Miser plus haut :</b> plus de dés, ou un chiffre plus grand. Aucun des deux ne redescend. Le jeu montre les mises permises.</li>
    <li><b>« Menteur ! » :</b> vous ne croyez pas la dernière mise. On lève les gobelets et on compte. S’il en manque, la personne qui a misé perd un dé. Sinon, c’est vous. Qui perd un dé commence la manche suivante.</li>
    <li><b>Miser des étoiles ${d([1], 1)} :</b> il en faut la moitié moins. Pour revenir à un chiffre, il en faut le double, plus un. On ne commence pas une manche par des étoiles.</li>
    <li><b>Dernier dé :</b> quand quelqu’un tombe à un seul dé, la manche suivante se joue sans joker, et tout le monde garde le chiffre de la première mise.</li></ul>
    <h3>Les deux options</h3><ul class="how"><li><b>« Exact ! » :</b> à votre tour, dites que la dernière mise est pile le bon nombre. Si c’est vrai, vous reprenez un dé. Sinon, vous en perdez un.</li>
    <li><b>Montrer et relancer :</b> en misant, montrez à tous un ou plusieurs dés et relancez les autres en secret.</li></ul><div class="row"><button class="go" data-do="ok">Compris</button></div>`, () => after ? after() : dlg.close(), !!after);
}
function menu() {
  dialog(`<h2>Menu</h2><div class="stack"><button class="go" data-do="close">Continuer</button><button data-do="rules">Règles</button>${table ? '<button data-do="phones">Téléphones</button>' : ''}<div class="volume"><b>Sons</b>${seg('Volume des sons', STEPS.map(v => [`data-do="sound" data-v="${v}"`, `${v} %`, wish.sound === v]))}</div><button data-do="setup">Nouvelle partie</button>${HOME}</div>`, d => {
    if (d.do === 'rules') return rules(menu); if (d.do === 'phones') return join(); if (d.do === 'setup') return setup(); wish.sound = +d.v; setSound(wish.sound); clack(); store(OPTIONS, wish); menu();
  });
}
function finish() {
  const l = R.ranking(s);
  dialog(`<h2>${esc(nameOf(s.winner))} gagne !</h2><ol class="end">${l.map(({ who, place }) => `<li class="${who === s.winner ? 'first' : ''}" style="${style(s.players[who].colour)}">${die(who === s.winner ? 1 : 5)}<span>${esc(nameOf(who))}</span><b>${place === 1 ? `${dice(s.players[who].dice.length)} encore` : `${place}e`}</b></li>`).join('')}</ol><p class="fine">${s.round} manches</p>
    <div class="stack" style="margin-top:14px"><button class="go" data-do="again">Rejouer</button></div><div class="row"><button data-do="close">Voir la table</button><button data-do="setup">Changer la partie</button></div>`, d => d.do === 'again' ? begin() : setup());
}

// The screen stays on during a game. Without phones, the dice are hidden again when the iPad is put aside.
let lamp = null; async function awake() { try { if (!lamp || lamp.released) lamp = await navigator.wakeLock?.request('screen') ?? null; } catch {} }
document.addEventListener('visibilitychange', () => { if (!s) return; if (!document.hidden) return awake(); if (hands() && !check) { raising = seen = false; pick = null; keep = []; draw(); } });
let later = 0; addEventListener('resize', () => { clearTimeout(later); later = setTimeout(() => { if (!s) return; if (rolling) { rolling = false; swept(); } draw(); if (joining) join(); }, 120); });

board.insertAdjacentHTML('beforeend', '<div id="throw"></div>');
offline.init(() => { const p = $('kept'); if (p) p.textContent = offline.line(); });
// Behind the first screen: the table of the last game, dice hidden, or an empty one.
s = read(SAVED) ?? Object.assign(R.newGame([0, 1, 2].map(i => ({ name: wish.names[i] || `Joueur ${i + 1}`, bot: null, colour: i }))), { phones: false }); if (s.phase === 'show') count = { up: true, n: s.result.count, told: true }; if (s.phones) s.phones = canSit(game); draw(); setup(); ask(); addEventListener('online', ask); addEventListener('offline', ask);
