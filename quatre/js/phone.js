// A player's phone, sideways or upright: the hand, which the others must not see. The game itself stays on the iPad.
// A card that is touched goes to the pile of the iPad at once; a joker first asks for its colour.
import { Link, TABLE } from '../../js/link.js';
import { BUTTON as FULL } from '../../js/fullscreen.js';
import { fits, jumps } from './rules.js';
import { CALL, INK, card, shape, esc, label } from './look.js';
import { asks, refused } from './words.js';
import { fan } from './layout.js';
const [code, key] = new URLSearchParams(location.search).get('tel').split('.'), game = document.getElementById('game');
document.documentElement.classList.add('on-phone');
game.innerHTML = `<div class="tel"><div class="info"><b class="name" hidden></b><p class="say" aria-live="polite"></p></div><div class="hand"></div><div class="acts"></div><div class="full">${FULL}</div></div>`;
const tel = game.firstChild, name = tel.querySelector('.name'), say = tel.querySelector('.say'), hand = tel.querySelector('.hand'), acts = tel.querySelector('.acts');
let view = null, here = null, gone = false, sent = null, asked = null, hint = '', quiet = 0, old = [], shown = '';   // sent: the card on its way to the iPad, until the iPad has answered
function draw() {
  const v = view, trouble = gone ? 'Ce code ne marche plus. Visez celui que montre l’iPad.' : !link.on ? 'Connexion…' : here && !here.includes(TABLE) ? 'L’iPad n’est pas connecté.' : !v ? 'Attendez le début de la partie.' : '';
  const on = !!v?.on && !trouble && sent === null; document.documentElement.classList.toggle('shapes', !!v?.shapes); tel.classList.toggle('on', on); tel.classList.toggle('still', !on && !((v?.t.rules.jump || v?.t.give) && !trouble)); name.hidden = !v; say.textContent = trouble || hint || v.say; if (!v) return;
  name.innerHTML = esc(v.name); if (asked && !on && asked.k === 'colour') asked = null;
  acts.innerHTML = trouble || v.over ? '' : asked ? '<button type="button" data-do="back">Retour</button>' : `${v.draw && on ? v.t.drawn !== null ? '<button type="button" data-do="keep">Garder</button>' : `<button type="button" data-do="draw">Piger${v.t.due ? ` ${v.t.due.n}` : ''}</button>` : ''}${v.call ? `<button type="button" class="call" data-do="say">${CALL}</button>` : ''}${v.forgot ? `<button type="button" class="call" data-do="catch">${esc(v.forgot)} a oublié !</button>` : ''}`;
  const list = v.hand.filter(id => id !== sent), W = hand.clientWidth, H = hand.clientHeight, f = fan(list.length, W, H - 16, 200), now = JSON.stringify([list, W, H, asked, v.t.drawn, v.picked, on]); if (now === shown) return; shown = now;
  const added = old.length ? list.filter(id => !old.includes(id)) : []; old = list;
  hand.innerHTML = list.map((id, i) => `<button type="button" data-id="${id}" aria-label="${label(id)}" class="${asked?.id === id || v.picked === id || on && v.t.drawn === id ? 'up' : ''}" style="left:${W / 2 + f.at[i].x - f.w / 2}px;top:${H / 2 + 6 + f.at[i].y - f.w * .7}px;z-index:${i + 1}">${card(id, f.w)}</button>`).join('')
    + (!asked ? '' : asked.k === 'colour' ? `<div class="ask"><div class="colours">${INK.map((x, c) => `<button type="button" class="colour" data-colour="${c}" aria-label="${x.name}">${shape(c)}${x.name}</button>`).join('')}</div></div>` : `<div class="ask"><p>Échanger votre main avec :</p><div class="others">${v.others.map(([i, n, k]) => `<button type="button" data-other="${i}">${esc(n)}<small>${k} carte${k > 1 ? 's' : ''}</small></button>`).join('')}</div></div>`);
  // The cards just taken come in from the iPad's side.
  added.forEach((id, k) => hand.querySelector(`[data-id="${id}"]`).animate([{ transform: 'translateY(-70px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, delay: k * 50, fill: 'backwards', easing: 'ease-out' }));
}
const link = new Link(code, key, m => {
  if (m.t === 'inconnu') gone = true; if (m.t === 'ici') here = m.here;
  if (m.t === 'dis' && m.side === TABLE) { view = m.m; sent = null; hint = ''; if (asked && !view.hand.includes(asked.id)) asked = null; }
  draw();
}, on => { sent = null; if (on) link.say({ hello: 1 }); draw(); });
const tell = m => link.say({ take: 0, ...m });
function no(text, el) { hint = text; clearTimeout(quiet); quiet = setTimeout(() => { hint = ''; draw(); }, 2600); draw(); el?.firstChild.animate([0, -7, 7, -4, 4, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 300 }); }
function touch(id, el) {
  const v = view; if (sent !== null) return; asked = null; if (v.over) return;
  if (v.t.give) return v.on ? go({ give: id }) : null;
  if (!(v.on && fits(v.t, v.hand, id)) && !jumps(v.t, id)) return no(v.on ? refused(v.t, id) : 'Ce n’est pas encore votre tour.', el);
  const k = asks(v.t, v.hand, id); if (k) { asked = { id, k }; hint = k === 'colour' ? 'Choisissez la couleur.' : ''; return draw(); }
  go({ play: id });
}
function go(m) { sent = m.play; asked = null; hint = ''; tell(m); draw(); setTimeout(() => { if (sent === m.play) { sent = null; draw(); } }, 4000); }
tel.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!view || !link.on) return;
  if (!b) { if (asked) { asked = null; hint = ''; draw(); } return; } const d = b.dataset;
  if (d.do === 'back') { asked = null; hint = ''; return draw(); } if (d.do) { asked = null; b.disabled = true; return tell({ [d.do]: 1 }); }
  if (asked && d.colour) return go({ play: asked.id, colour: +d.colour }); if (asked && d.other) return go({ play: asked.id, other: +d.other });
  if (d.id) touch(+d.id, b);
});
document.addEventListener('contextmenu', e => e.preventDefault());
let later = 0; addEventListener('resize', () => { clearTimeout(later); later = setTimeout(draw, 120); });
// The phone stays lit during the game.
let lamp = null; async function awake() { try { if (!document.hidden && (!lamp || lamp.released)) lamp = await navigator.wakeLock?.request('screen') ?? null; } catch {} }
document.addEventListener('visibilitychange', awake); document.addEventListener('click', awake); awake(); draw();
