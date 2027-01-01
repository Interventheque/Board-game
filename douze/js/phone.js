// A player's phone, sideways or upright: only the hand, which the others must not see. The game itself stays on the iPad.
import { Link, TABLE } from '../../js/link.js';
import { BUTTON as FULL } from '../../js/fullscreen.js';
import { card, style, esc } from './look.js';
const [code, key] = new URLSearchParams(location.search).get('tel').split('.'), game = document.getElementById('game');
document.documentElement.classList.add('on-phone');
game.innerHTML = `<div class="tel"><div class="info"><b class="name" hidden></b><p class="say" aria-live="polite"></p></div><div class="hand"></div><div class="full">${FULL}</div></div>`;
const tel = game.firstChild, name = tel.querySelector('.name'), say = tel.querySelector('.say'), hand = tel.querySelector('.hand');
let view = null, here = null, gone = false, sel, shown = '', had = 0;   // sel: the card just touched, until the iPad has answered
function size() {   // the largest cards that fit: one row sideways, three and two upright
  const wide = innerWidth > innerHeight, n = wide ? 5 : 3, W = hand.clientWidth, H = hand.clientHeight, gap = 10;
  return Math.floor(Math.max(50, Math.min((W - gap * (n - 1)) / n, wide ? (H - 24) / 1.4 : (H - gap - 60) / 2 / 1.4, 190)));
}
function draw() {
  const v = view, trouble = gone ? 'Ce code ne marche plus. Visez celui que montre l’iPad.' : !link.on ? 'Connexion…' : here && !here.includes(TABLE) ? 'L’iPad n’est pas connecté.' : !v ? 'Attendez le début de la partie.' : '';
  const on = !!v?.on && !trouble; tel.classList.toggle('on', on); name.hidden = !v; say.textContent = trouble || v.say; if (!v) return hand.replaceChildren();
  tel.style.cssText = style(v.colour); name.innerHTML = esc(v.name); const w = size(), now = JSON.stringify([v.hand, w]);
  if (now !== shown) {
    hand.innerHTML = v.hand.map((c, i) => `<button type="button" data-i="${i}" aria-label="${c || 'Joker'}">${card(c, w)}</button>`).join('');
    // The cards just drawn come in from the iPad's side.
    if (v.hand.length > had && shown) [...hand.children].slice(had).forEach((b, k) => b.animate([{ transform: 'translateY(-60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, delay: k * 50, fill: 'backwards', easing: 'ease-out' }));
    shown = now; had = v.hand.length;
  }
  const held = sel === undefined ? v.pick : sel; [...hand.children].forEach((b, i) => { b.classList.toggle('sel', on && i === held); b.disabled = !on; });
}
const link = new Link(code, key, m => {
  if (m.t === 'inconnu') gone = true; if (m.t === 'ici') here = m.here;
  if (m.t === 'dis' && m.side === TABLE) { view = m.m; sel = undefined; }
  draw();
}, on => { sel = undefined; if (on) link.say({ hello: 1 }); draw(); });
hand.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !view?.on || !link.on) return; const i = +b.dataset.i; sel = view.pick === i ? null : i; link.say({ take: i, card: view.hand[i] }); draw(); });
document.addEventListener('contextmenu', e => e.preventDefault());
let later = 0; addEventListener('resize', () => { clearTimeout(later); later = setTimeout(draw, 120); });
// The phone stays lit during the game.
let lamp = null; async function awake() { try { if (!document.hidden && (!lamp || lamp.released)) lamp = await navigator.wakeLock?.request('screen') ?? null; } catch {} }
document.addEventListener('visibilitychange', awake); document.addEventListener('click', awake); awake(); draw();
