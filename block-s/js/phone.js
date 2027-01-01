// The phone of a player sitting on a long side of the iPad: the same panel as the iPad shows to the others. The game itself stays on the iPad.
import { SHAPES } from './rules.js';
import { fill, style, count, esc, COLOURS, forget } from './drawer.js';
import { Link, TABLE } from '../../js/link.js';
import { BUTTON as FULL } from '../../js/fullscreen.js';
const [code, key] = new URLSearchParams(location.search).get('tel').split('.');
document.querySelector('.game').innerHTML = `<section class="place flat phone"><div class="info"><div class="chip" hidden></div><p class="say" aria-live="polite"></p><div class="tools corner">${FULL}</div></div><div class="drawer"></div></section>`;
document.documentElement.classList.add('on-phone');
const place = document.querySelector('.place'), chip = place.querySelector('.chip'), say = place.querySelector('.say'), drawer = place.querySelector('.drawer');
let view = null, here = null, gone = false, sel;   // sel: the piece just touched, until the iPad has answered
function draw() {
  const v = view?.[link.side], trouble = gone ? 'Ce code ne marche plus. Visez celui que montre l’iPad.' : !link.on ? 'Connexion…' : here && !here.includes(TABLE) ? 'L’iPad n’est pas connecté.' : !v ? 'Attendez le début de la partie.' : '';
  const on = !!v?.on && !trouble; place.classList.toggle('on', on); chip.hidden = !v; say.innerHTML = trouble || v.say;
  if (!v) { drawer.replaceChildren(); drawer.state = ''; return; }
  place.style.cssText = style(v.colour); chip.className = `chip${on ? ' on' : ''}${v.out ? ' out' : ''}`; chip.innerHTML = `<i></i><span>${esc(v.name)}</span><b>${count(v.left.reduce((n, i) => n + SHAPES[i].length, 0))}</b>`;
  const held = sel === undefined ? v.pick?.i : sel ?? undefined;
  fill(drawer, { own: v.left, shape: i => v.pick?.i === i ? v.pick.cells : SHAPES[i], colour: COLOURS[v.colour].c, active: on, no: new Set(v.no ?? []), sel: held, out: held === v.pick?.i && v.pick?.out, top: 40, dpr: Math.min(3, devicePixelRatio || 1) });
}
const link = new Link(code, key, m => {
  if (m.t === 'inconnu') gone = true; if (m.t === 'ici') here = m.here;
  if (m.t === 'dis' && m.side === TABLE) { view = m.m; sel = undefined; }
  draw();
}, () => { sel = undefined; draw(); });
drawer.addEventListener('click', e => {
  const b = e.target.closest('.slot'), v = view?.[link.side]; if (!b || !v?.on || !link.on) return;
  const i = +b.dataset.piece; sel = v.pick?.i !== i ? i : v.pick.out ? undefined : null; link.say({ take: i, n: v.n }); draw();
});
document.addEventListener('contextmenu', e => e.preventDefault());
let later = 0; addEventListener('resize', () => { clearTimeout(later); later = setTimeout(() => { forget(); drawer.state = ''; draw(); }, 120); });
// The phone stays lit during the game.
let lamp = null; async function awake() { try { if (!document.hidden && (!lamp || lamp.released)) lamp = await navigator.wakeLock?.request('screen') ?? null; } catch {} }
document.addEventListener('visibilitychange', awake); document.addEventListener('click', awake); awake(); draw();
