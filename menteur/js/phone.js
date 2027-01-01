// A player's phone, sideways or upright: their own dice, which the others must not see, and their bid when it is their turn. The game itself stays on the iPad.
import { Link, TABLE } from '../../js/link.js';
import { BUTTON as FULL } from '../../js/fullscreen.js';
import { taps } from '../../js/tap.js';
import { die, bid, style, esc } from './look.js';
import { throwDice, swept } from './throw.js';
const [code, key] = new URLSearchParams(location.search).get('tel').split('.'), game = document.getElementById('game');
document.documentElement.classList.add('on-phone');
game.innerHTML = `<div class="tel"><div class="info"><b class="name" hidden></b><p class="say" aria-live="polite"></p></div><div class="lot"></div><p class="note"></p><div class="play" hidden></div><div class="full">${FULL}</div></div>`;
const tel = game.firstChild, [name, say, lot, note, play] = ['.name', '.say', '.lot', '.note', '.play'].map(q => tel.querySelector(q));
let view = null, here = null, gone = false, rolled = null, rolling = 0, shown = '', panel = '';   // rolled: the throw this phone has shown
let pick = null, keep = [], raising = false, sent = null, turn = null;   // the bid being made, the dice to put in the open, whether the player has chosen to raise, and the turn already played, until the iPad has answered
const mine = () => !!view?.on && !gone && link.on && (!here || here.includes(TABLE)) && !rolling && sent !== view.n;
// Where the dice go: one row, or three and two when there is more height.
function spots(n) {
  const W = lot.clientWidth, H = lot.clientHeight, one = W > H * 1.35, rows = one || n < 4 ? [n] : [3, n - 3], g = 14, most = Math.max(...rows), w = Math.floor(Math.max(40, Math.min(150, (W - g * (most + 1)) / most, (H - g * (rows.length + 1)) / rows.length)));
  return rows.flatMap((m, r) => Array.from({ length: m }, (_, i) => ({ x: W / 2 + (i - (m - 1) / 2) * (w + g), y: H / 2 + (r - (rows.length - 1) / 2) * (w + g), w })));
}
const much = n => n > 1 ? `${n} dés` : 'un dé', hidden = v => v.shown.filter(x => !x).length;
const faces = v => [2, 3, 4, 5, 6, 1].filter(f => v.least[f - 1] !== null), second = v => raising && faces(v).length > 0 || !v.bid;
// First: raise, or doubt. Then, to raise: only the numbers that may be bid, and how many.
function controls(v) {
  const l = faces(v), on = (d, text, cls, more = '') => `<button type="button" class="${cls}" data-do="${d}" ${more}>${text}</button>`;
  if (!second(v)) return `<div class="acts">${l.length ? on('raise', 'Miser plus haut', 'go') : ''}${on('doubt', 'Menteur !', 'liar')}${v.exact ? on('exact', 'Exact !', 'exact') : ''}</div>`;
  return `<div class="faces n${l.length}">${l.map(f => `<button type="button" data-f="${f}" aria-pressed="${pick?.f === f}" aria-label="${f === 1 ? 'Étoile' : f}, dès ${v.least[f - 1]}">${die(f)}<small>dès ${v.least[f - 1]}</small></button>`).join('')}</div>
    <div class="count">${pick ? `${on('less', '−', '', `aria-label="Un dé de moins" ${pick.q > v.least[pick.f - 1] ? '' : 'disabled'}`)}${bid(pick)}${on('more', '+', '', `aria-label="Un dé de plus" ${pick.q < v.most ? '' : 'disabled'}`)}` : '<span>Touchez un dé.</span>'}</div>
    <div class="acts">${v.bid ? on('back', 'Retour', 'back') : ''}${on('bid', keep.length ? 'Miser et relancer' : 'Miser', 'go', pick ? '' : 'disabled')}</div>`;
}
function draw() {
  const v = view, trouble = gone ? 'Ce code ne marche plus. Visez celui que montre l’iPad.' : !link.on ? 'Connexion…' : here && !here.includes(TABLE) ? 'L’iPad n’est pas connecté.' : !v ? 'Attendez le début de la partie.' : '';
  const on = mine(), two = on && second(v); tel.classList.toggle('on', on); tel.classList.toggle('two', two); name.hidden = !v; if (!v) { say.textContent = trouble; lot.replaceChildren(); note.textContent = ''; play.hidden = true; return; }
  tel.style.cssText = style(v.colour); name.innerHTML = esc(v.name);
  const has = v.bid ? `<span class="has">${v.from ? `<span>${v.from === v.name ? 'Votre mise' : esc(v.from)} :</span>` : ''}${bid(v.bid, v.by)}<span>${v.all === undefined ? `Vous en avez ${v.have}.` : `Il y en a ${v.all}.`}</span></span>` : '';
  say.innerHTML = trouble || (two && has ? has : esc(v.say));
  const html1 = on ? controls(v) : ''; play.hidden = !on; if (html1 !== panel) play.innerHTML = panel = html1;
  const may = on && v.may, good = i => v.good?.includes(i);
  note.innerHTML = trouble || rolling ? '' : may && keep.length ? `Vous montrez ${much(keep.length)}, et vous ${hidden(v) - keep.length > 1 ? `relancez les ${hidden(v) - keep.length} autres` : 'relancez l’autre'}.`
    : `${two ? '' : has}${v.last && !two ? '<span class="try">Dernier dé : sans joker, et on garde le même chiffre.</span>' : two && may ? '<span class="try">Pour relancer, touchez les dés à montrer.</span>' : ''}`; note.hidden = two && !note.innerHTML;
  const at = spots(v.dice.length);   // measured last, once the rest has its height
  const html = v.dice.map((n, i) => `<button type="button" data-i="${i}" ${may && !v.shown[i] ? '' : 'disabled'} class="${v.shown[i] ? 'open ' : ''}${may && keep.includes(i) ? 'sel ' : ''}${good(i) && !rolling ? 'good' : ''}" style="left:${at[i].x - at[i].w / 2}px;top:${at[i].y - at[i].w / 2}px;--d:${at[i].w}px${rolling && !v.shown[i] ? ';visibility:hidden' : ''}">${die(n)}</button>`).join('');
  if (html !== shown) { for (const b of lot.querySelectorAll('button')) b.remove(); lot.insertAdjacentHTML('beforeend', shown = html); }
}
async function roll(v) {
  const now = ++rolling; draw(); const at = spots(v.dice.length), which = v.dice.flatMap((_, i) => v.shown[i] ? [] : [i]);
  await throwDice(lot, which.map(i => v.dice[i]), which.map(i => at[i]), v.colour); if (now !== rolling) return; rolling = 0; swept(); draw();
}
const link = new Link(code, key, m => {
  if (m.t === 'inconnu') gone = true; if (m.t === 'ici') here = m.here;
  if (m.t === 'dis' && m.side === TABLE) { view = m.m; sent = null; if (turn !== view.n) { turn = view.n; pick = null; keep = []; raising = false; } if (view.roll !== rolled) { const first = rolled === null; rolled = view.roll; if (!first && view.dice.length) return roll(view); } }
  draw();
}, on => { sent = null; if (on) link.say({ hello: 1 }); draw(); });
const tell = m => { link.say({ n: view.n, ...m }); sent = view.n; draw(); };
lot.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled || !mine() || !view.may) return; const i = +b.dataset.i, next = keep.includes(i) ? keep.filter(x => x !== i) : [...keep, i];
  if (next.length >= hidden(view)) { note.textContent = 'Gardez au moins un dé à relancer.'; return; } keep = next; raising = true; draw();
});
play.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled || !mine()) return; const d = b.dataset, f = +d.f;
  if (f) { pick = { f, q: pick?.f === f ? pick.q : view.least[f - 1] }; return draw(); }
  if (d.do === 'raise' || d.do === 'back') { raising = d.do === 'raise'; pick = null; if (!raising) keep = []; return draw(); }
  if (d.do === 'less' || d.do === 'more') { const q = pick.q + (d.do === 'more' ? 1 : -1); if (q >= view.least[pick.f - 1] && q <= view.most) pick = { ...pick, q }; return draw(); }
  if (d.do === 'bid' && pick) return tell({ ...pick, keep }); if (d.do === 'doubt') return tell({ doubt: 1 }); if (d.do === 'exact') return tell({ exact: 1 });
});
taps(tel); document.addEventListener('contextmenu', e => e.preventDefault());
let later = 0; addEventListener('resize', () => { clearTimeout(later); later = setTimeout(() => { if (rolling) { rolling = 0; swept(); } draw(); }, 120); });
// The phone stays lit during the game.
let lamp = null; async function awake() { try { if (!document.hidden && (!lamp || lamp.released)) lamp = await navigator.wakeLock?.request('screen') ?? null; } catch {} }
document.addEventListener('visibilitychange', awake); document.addEventListener('click', awake); awake(); draw();
