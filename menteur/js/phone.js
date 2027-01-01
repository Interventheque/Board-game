// A player's phone, sideways or upright: only their own dice, which the others must not see. The game itself stays on the iPad.
import { Link, TABLE } from '../../js/link.js';
import { BUTTON as FULL } from '../../js/fullscreen.js';
import { die, bid, style, esc } from './look.js';
import { throwDice, swept } from './throw.js';
const [code, key] = new URLSearchParams(location.search).get('tel').split('.'), game = document.getElementById('game');
document.documentElement.classList.add('on-phone');
game.innerHTML = `<div class="tel"><div class="info"><b class="name" hidden></b><p class="say" aria-live="polite"></p></div><div class="lot"></div><p class="note"></p><div class="full">${FULL}</div></div>`;
const tel = game.firstChild, [name, say, lot, note] = ['.name', '.say', '.lot', '.note'].map(q => tel.querySelector(q));
let view = null, here = null, gone = false, keep = null, rolled = null, rolling = 0, shown = '';   // keep: the dice just touched, until the iPad has answered; rolled: the throw this phone has shown
// Where the dice go: one row, or three and two when the phone is upright.
function spots(n) {
  const W = lot.clientWidth, H = lot.clientHeight, one = W > H * 1.35, rows = one || n < 4 ? [n] : [3, n - 3], g = 14, most = Math.max(...rows), w = Math.floor(Math.max(40, Math.min(150, (W - g * (most + 1)) / most, (H - g * (rows.length + 1)) / rows.length)));
  return rows.flatMap((m, r) => Array.from({ length: m }, (_, i) => ({ x: W / 2 + (i - (m - 1) / 2) * (w + g), y: H / 2 + (r - (rows.length - 1) / 2) * (w + g), w })));
}
function draw() {
  const v = view, trouble = gone ? 'Ce code ne marche plus. Visez celui que montre l’iPad.' : !link.on ? 'Connexion…' : here && !here.includes(TABLE) ? 'L’iPad n’est pas connecté.' : !v ? 'Attendez le début de la partie.' : '';
  const on = !!v?.on && !trouble; tel.classList.toggle('on', on); name.hidden = !v; say.textContent = trouble || v.say; if (!v) { lot.replaceChildren(); return; }
  tel.style.cssText = style(v.colour); name.innerHTML = esc(v.name);
  const may = on && v.may && !rolling, held = keep ?? v.keep ?? [], at = spots(v.dice.length), some = held.length > 0, good = i => v.good?.includes(i);
  const html = v.dice.map((n, i) => `<button type="button" data-i="${i}" ${may && !v.shown[i] ? '' : 'disabled'} class="${v.shown[i] ? 'open ' : ''}${held.includes(i) ? 'sel ' : ''}${good(i) && !rolling ? 'good' : ''}" style="left:${at[i].x - at[i].w / 2}px;top:${at[i].y - at[i].w / 2}px;--d:${at[i].w}px${rolling && !v.shown[i] ? ';visibility:hidden' : ''}">${die(n)}</button>`).join('');
  if (html !== shown) { for (const b of lot.querySelectorAll('button')) b.remove(); lot.insertAdjacentHTML('beforeend', shown = html); }
  const hid = v.shown.filter(x => !x).length, much = n => n > 1 ? `${n} dés` : 'un dé';
  note.innerHTML = trouble || rolling ? '' : may && some ? `Vous montrez ${much(held.length)}. ${hid - held.length > 1 ? `Les ${hid - held.length} autres seront relancés` : 'L’autre sera relancé'} quand vous miserez.`
    : `${v.bid ? `<span class="has">${bid(v.bid, v.by)} ${v.bid.q > 1 ? 'demandés' : 'demandé'}, ${v.all === undefined ? `vous en avez ${v.have}` : `il y en a ${v.all}`}</span>` : ''}${may ? '<span class="try">Touchez des dés pour les montrer et relancer les autres.</span>' : ''}`;
}
async function roll(v) {
  const mine = ++rolling, at = spots(v.dice.length), which = v.dice.flatMap((_, i) => v.shown[i] ? [] : [i]); draw();
  await throwDice(lot, which.map(i => v.dice[i]), which.map(i => at[i]), v.colour); if (mine !== rolling) return; rolling = 0; draw(); swept();
}
const link = new Link(code, key, m => {
  if (m.t === 'inconnu') gone = true; if (m.t === 'ici') here = m.here;
  if (m.t === 'dis' && m.side === TABLE) { view = m.m; keep = null; if (view.roll !== rolled) { const first = rolled === null; rolled = view.roll; if (!first && view.dice.length) return roll(view); } }
  draw();
}, on => { keep = null; if (on) link.say({ hello: 1 }); draw(); });
lot.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled || !view?.may || !link.on) return; const i = +b.dataset.i, now = keep ?? view.keep ?? [], next = now.includes(i) ? now.filter(x => x !== i) : [...now, i];
  if (next.length >= view.shown.filter(x => !x).length) { note.textContent = 'Gardez au moins un dé à relancer.'; return; }
  keep = next; link.say({ keep, roll: view.roll }); draw();
});
document.addEventListener('contextmenu', e => e.preventDefault());
let later = 0; addEventListener('resize', () => { clearTimeout(later); later = setTimeout(() => { if (rolling) { rolling = 0; swept(); } draw(); }, 120); });
// The phone stays lit during the game.
let lamp = null; async function awake() { try { if (!document.hidden && (!lamp || lamp.released)) lamp = await navigator.wakeLock?.request('screen') ?? null; } catch {} }
document.addEventListener('visibilitychange', awake); document.addEventListener('click', awake); awake(); draw();
