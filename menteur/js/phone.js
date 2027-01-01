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
let pick = null, keep = [], sent = null, turn = null;   // the bid being made, the dice to put in the open, and the turn already played, until the iPad has answered
const mine = () => !!view?.on && !gone && link.on && (!here || here.includes(TABLE)) && !rolling && sent !== view.n;
// Where the dice go: one row, or three and two when there is more height.
function spots(n) {
  const W = lot.clientWidth, H = lot.clientHeight, one = W > H * 1.35, rows = one || n < 4 ? [n] : [3, n - 3], g = 14, most = Math.max(...rows), w = Math.floor(Math.max(40, Math.min(150, (W - g * (most + 1)) / most, (H - g * (rows.length + 1)) / rows.length)));
  return rows.flatMap((m, r) => Array.from({ length: m }, (_, i) => ({ x: W / 2 + (i - (m - 1) / 2) * (w + g), y: H / 2 + (r - (rows.length - 1) / 2) * (w + g), w })));
}
const much = n => n > 1 ? `${n} dés` : 'un dé', hidden = v => v.shown.filter(x => !x).length;
function controls(v) {
  const faces = [2, 3, 4, 5, 6, 1].map(f => { const m = v.least[f - 1]; return `<button type="button" data-f="${f}" aria-pressed="${pick?.f === f}" ${m === null ? 'disabled' : ''} aria-label="${f === 1 ? 'Étoile' : f}${m ? `, dès ${m}` : ''}">${die(f)}<small>${m === null ? '–' : `dès ${m}`}</small></button>`; }).join(''), raise = v.least.some(m => m !== null);
  return `<div class="faces">${faces}</div><div class="count">${pick ? `<button type="button" data-do="less" aria-label="Un dé de moins" ${pick.q > v.least[pick.f - 1] ? '' : 'disabled'}>−</button>${bid(pick)}<button type="button" data-do="more" aria-label="Un dé de plus" ${pick.q < v.most ? '' : 'disabled'}>+</button>` : `<span>${raise ? v.bid ? 'Pour miser, touchez un dé.' : 'Touchez un dé, puis choisissez combien.' : 'On ne peut pas miser plus haut.'}</span>`}</div>
    <div class="acts">${raise ? `<button type="button" class="go" data-do="bid" ${pick ? '' : 'disabled'}>${keep.length ? 'Miser et relancer' : 'Miser'}</button>` : ''}${v.bid ? `<button type="button" class="liar" data-do="doubt">Menteur !</button>${v.exact ? '<button type="button" class="exact" data-do="exact">Exact !</button>' : ''}` : ''}</div>`;
}
function draw() {
  const v = view, trouble = gone ? 'Ce code ne marche plus. Visez celui que montre l’iPad.' : !link.on ? 'Connexion…' : here && !here.includes(TABLE) ? 'L’iPad n’est pas connecté.' : !v ? 'Attendez le début de la partie.' : '';
  const on = mine(); tel.classList.toggle('on', on); name.hidden = !v; say.textContent = trouble || v.say; if (!v) { lot.replaceChildren(); note.textContent = ''; play.hidden = true; return; }
  tel.style.cssText = style(v.colour); name.innerHTML = esc(v.name);
  const html1 = on ? controls(v) : ''; play.hidden = !on; if (html1 !== panel) play.innerHTML = panel = html1;
  const may = on && v.may, good = i => v.good?.includes(i);
  const has = v.bid ? `<span class="has">${v.from ? `<span>${v.from === v.name ? 'Votre mise' : esc(v.from)} :</span>` : ''}${bid(v.bid, v.by)}<span>${v.all === undefined ? `Vous en avez ${v.have}.` : `Il y en a ${v.all}.`}</span></span>` : '';
  note.innerHTML = trouble || rolling ? '' : may && keep.length ? `Vous montrez ${much(keep.length)}, et vous ${hidden(v) - keep.length > 1 ? `relancez les ${hidden(v) - keep.length} autres` : 'relancez l’autre'}.`
    : `${has}${v.last ? '<span class="try">Dernier dé : sans joker, et on garde le même chiffre.</span>' : may ? '<span class="try">Pour relancer, touchez les dés à montrer.</span>' : v.first && (on || !v.bid) ? '<span class="try">L’étoile compte pour tous les chiffres.</span>' : ''}`;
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
  if (m.t === 'dis' && m.side === TABLE) { view = m.m; sent = null; if (turn !== view.n) { turn = view.n; pick = null; keep = []; } if (view.roll !== rolled) { const first = rolled === null; rolled = view.roll; if (!first && view.dice.length) return roll(view); } }
  draw();
}, on => { sent = null; if (on) link.say({ hello: 1 }); draw(); });
const tell = m => { link.say({ n: view.n, ...m }); sent = view.n; draw(); };
lot.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled || !mine() || !view.may) return; const i = +b.dataset.i, next = keep.includes(i) ? keep.filter(x => x !== i) : [...keep, i];
  if (next.length >= hidden(view)) { note.textContent = 'Gardez au moins un dé à relancer.'; return; } keep = next; draw();
});
play.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled || !mine()) return; const d = b.dataset, f = +d.f;
  if (f) { pick = { f, q: pick?.f === f ? pick.q : view.least[f - 1] }; return draw(); }
  if (d.do === 'less' || d.do === 'more') { const q = pick.q + (d.do === 'more' ? 1 : -1); if (q >= view.least[pick.f - 1] && q <= view.most) pick = { ...pick, q }; return draw(); }
  if (d.do === 'bid' && pick) return tell({ ...pick, keep }); if (d.do === 'doubt') return tell({ doubt: 1 }); if (d.do === 'exact') return tell({ exact: 1 });
});
taps(tel); document.addEventListener('contextmenu', e => e.preventDefault());
let later = 0; addEventListener('resize', () => { clearTimeout(later); later = setTimeout(() => { if (rolling) { rolling = 0; swept(); } draw(); }, 120); });
// The phone stays lit during the game.
let lamp = null; async function awake() { try { if (!document.hidden && (!lamp || lamp.released)) lamp = await navigator.wakeLock?.request('screen') ?? null; } catch {} }
document.addEventListener('visibilitychange', awake); document.addEventListener('click', awake); awake(); draw();
