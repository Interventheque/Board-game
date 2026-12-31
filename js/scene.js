// Battle animations: the march, the dice, and the winner's colour spreading.
// They only show what the rules have already decided.
import { PROVINCES, SEA } from './map-data.js';
import { SHAPES } from './map-shapes.js';

const NS = 'http://www.w3.org/2000/svg';
const ease = k => 1 - (1 - k) ** 3;
let current = 0, hurry = false;

let flight = null;
export const cancel = () => { current++; flight?.cancel(); document.querySelectorAll('#fx > *, #spill > *').forEach(n => n.remove()); };
export const skip = () => { hurry = true; flight?.finish(); };

function add(layer, tag, attrs, inner = '') {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  n.innerHTML = inner; document.getElementById(layer).append(n); return n;
}
const LEGIONARY = c => `<ellipse cx="0" cy="4.700" rx="2.600" ry=".8" fill="#000" opacity=".3"/><path d="M-1.300 1.500h2.600L1.700 4.500H.5L.1 2.600-.4 4.500h-1.200z" fill="#4a2d1a"/><path d="M-1.600-1.800h3.200l.5 3.700h-4.200z" fill="${c}" stroke="#2b1a12" stroke-width=".3"/><circle cy="-3" r="1.250" fill="#e2b48c" stroke="#2b1a12" stroke-width=".3"/><path d="M-1.500-3a1.500 1.500 0 0 1 3 0z" fill="#d8a93a" stroke="#2b1a12" stroke-width=".3"/><path d="M-1.300-4.400Q0-6.300 1.500-4.200L.9-4Q0-4.900-.9-4z" fill="${c}" stroke="#2b1a12" stroke-width=".25"/><path d="M2.500-5.200V4.300" stroke="#2b1a12" stroke-width=".45"/><path d="M2.500-6.600l.6 1.700H1.900z" fill="#f3ead2" stroke="#2b1a12" stroke-width=".2"/><rect x=".2" y="-1.500" width="2.300" height="3.700" rx=".6" fill="${c}" stroke="#f0c65a" stroke-width=".45"/>`;
const GALLEY = c => `<path d="M-9 3.400Q0 6.400 9 3.200" stroke="#e8f6f4" stroke-width=".8" fill="none" opacity=".8"/><path d="M-6 2l-1.700 3M-3.500 2.600l-1.600 3M-1 2.900l-1.500 3M1.500 2.800L0 5.800M4 2.400L2.600 5.200" stroke="#e9d3a0" stroke-width=".55"/><path d="M-9.200-2.200Q-9.500.2-7.500 1.600-6 3.600 0 3.600T8 1.300L10.500.7 8 0Q0 1.300-6.500 0q-1.600-.8-1.300-2.700z" fill="#7a4a24" stroke="#2b1a12" stroke-width=".4"/><path d="M0 .8V-9.500" stroke="#2b1a12" stroke-width=".6"/><path d="M-4.500-8.600H4.500Q6-4.500 4.300-1.300H-4.300Q-2.800-4.500-4.500-8.600z" fill="${c}" stroke="#fff3d6" stroke-width=".6"/><path d="M-3.700-4.900H5" stroke="#fff3d6" stroke-width=".5" opacity=".7"/>`;

// The way from one province to the next. Sea routes follow the dashed line.
function wayBetween(from, to) {
  const A = PROVINCES[from], B = PROVINCES[to], sea = SEA.findIndex(([a, b]) => a === from && b === to || a === to && b === from);
  const path = add('fx', 'path', { fill: 'none', stroke: '#ffd75e', 'stroke-width': 1.5, 'stroke-linecap': 'round', 'marker-end': '' });
  if (sea >= 0) {
    path.setAttribute('d', document.getElementById('r' + sea).getAttribute('d'));
    const forward = SEA[sea][0] === from, n = path.getTotalLength();
    return { path, sea: true, at: k => path.getPointAtLength(n * (forward ? k : 1 - k)), forward, n };
  }
  const d = Math.hypot(B.x - A.x, B.y - A.y), u = [(B.x - A.x) / d, (B.y - A.y) / d], bend = d * .1;
  path.setAttribute('d', `M${A.x + u[0] * 8} ${A.y + u[1] * 8}Q${(A.x + B.x) / 2 + u[1] * bend} ${(A.y + B.y) / 2 - u[0] * bend} ${B.x - u[0] * 10} ${B.y - u[1] * 10}`);
  const n = path.getTotalLength();
  return { path, sea: false, at: k => path.getPointAtLength(n * k), forward: true, n };
}
// Where the winner enters: the point of the target's outline nearest to the attacker.
function entry(from, to) {
  const outline = document.getElementById('p' + to), A = PROVINCES[from], n = outline.getTotalLength();
  let best = null;
  for (let i = 0; i < 90; i++) { const q = outline.getPointAtLength(n * i / 90), d = Math.hypot(q.x - A.x, q.y - A.y); if (!best || d < best.d) best = { x: q.x, y: q.y, d }; }
  return best;
}

// A drawn card, face down, appears over the map and joins the player's pack.
export async function playCard(pack, pace) {
  flight?.finish();
  const card = document.createElement('div'), end = pack.getBoundingClientRect(), box = document.getElementById('map').getBoundingClientRect();
  card.className = 'drawn'; card.textContent = 'SPQR'; document.getElementById('game').append(card);
  const w = card.offsetWidth, h = card.offsetHeight, x = box.left + box.width / 2 - w / 2, y = Math.min(innerHeight, box.bottom) / 2 - h / 2 + 40;
  const at = (dx, dy, scale, turn) => `translate(${dx}px, ${dy}px) scale(${scale}) rotate(${turn}deg)`;
  const X = end.left + end.width / 2 - w / 2, Y = end.top + end.height / 2 - h / 2;
  const mine = flight = card.animate([
    { transform: at(x, y + 50, .5, -10), opacity: 0, easing: 'ease-out' },
    { transform: at(x, y, 1, 0), opacity: 1, offset: .25 },
    { transform: at(x, y, 1, 0), opacity: 1, offset: .45, easing: 'ease-in-out' },
    { transform: at(X, Y, .22, 8), opacity: 1, offset: .95 },
    { transform: at(X, Y, .15, 8), opacity: 0 },
  ], { duration: Math.max(1, 1300 * pace()), fill: 'both' });
  try { await mine.finished; } catch {}
  if (flight === mine) flight = null;
  card.remove();
}

// battle: the event from rules.js. show: { pace(), sound(name), colour(side), dice(roll, final), count(p, n), loss(p, n), gone(p), march }
// Resolves to false when the scene was cancelled.
export async function playBattle(battle, attacker, armies, show) {
  const me = ++current; hurry = false;
  const { from, to } = battle, colour = show.colour(attacker);
  const run = (ms, step = () => {}) => new Promise(done => {
    let last = performance.now(), t = 0;
    const tick = now => {
      if (me !== current) return done(false);
      t += (now - last) / Math.max(.01, show.pace()); last = now;
      const k = hurry ? 1 : Math.min(1, t / ms); step(k);
      k < 1 ? requestAnimationFrame(tick) : done(true);
    };
    requestAnimationFrame(tick);
  });
  let way = null, troop = null;
  const size = sea => sea ? 1.3 : 1.5;
  const place = k => {
    const q = way.at(k), r = way.at(Math.max(0, k - .04)), flip = q.x < r.x - .01 || (k === 0 && PROVINCES[to].x < PROVINCES[from].x) ? -1 : 1;
    troop.setAttribute('transform', `translate(${q.x} ${q.y}) scale(${flip * size(way.sea)} ${size(way.sea)})`);
    if (way.sea) troop.firstChild.setAttribute('transform', `rotate(${Math.sin(k * 14) * 4})`);
    else [...troop.children].forEach((g, i) => g.setAttribute('transform', `translate(${[-4.8, 4.6, 0][i]} ${[-1.4, -1, 2][i] - Math.abs(Math.sin(k * 16 + i * 1.3)) * 1.1})`));
  };
  // 1. The march
  if (show.march) {
    way = wayBetween(from, to); show.sound(way.sea ? 'sea' : 'march');
    const at = way.forward ? 1 : -1;
    way.path.setAttribute('stroke-dasharray', way.n);
    troop = add('fx', 'g', {}, way.sea ? `<g>${GALLEY(colour)}</g>` : [0, 1, 2].map(() => `<g>${LEGIONARY(colour)}</g>`).join(''));
    if (!await run(700, k => { const e = k < .5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2; place(e * .8); way.path.setAttribute('stroke-dashoffset', at * way.n * (1 - e * .8)); })) return false;
  }
  // 2. The dice
  let a = armies[from], d = armies[to];
  const rolls = battle.history, each = rolls.length > 1 ? Math.max(170, Math.min(520, 2200 / rolls.length)) : 750;
  for (const [i, roll] of rolls.entries()) {
    const tumble = rolls.length > 1 ? Math.min(180, each * .45) : 480; let face = -1;
    show.sound('dice');
    if (!await run(tumble, k => { const f = Math.floor(k * tumble / 65); if (f !== face && k < 1) { face = f; show.dice(roll, true); } })) return false;
    show.dice(roll, false); show.sound('sword');
    a -= roll.lostA; d -= roll.lostD;
    if (roll.lostA) { show.count(from, a); show.loss(from, roll.lostA); }
    if (roll.lostD) { if (d > 0) show.count(to, d); show.loss(to, roll.lostD); }
    if (!await run(i === rolls.length - 1 ? Math.max(each, 520) : each - tumble)) return false;
  }
  // 3. The conquest, or the retreat
  if (battle.conquered) {
    show.gone(to); show.sound('conquest');
    const q = entry(from, to), b = document.getElementById('p' + to).getBBox();
    const far = Math.max(...[[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]].map(c => Math.hypot(c[0] - q.x, c[1] - q.y)));
    const spill = add('spill', 'g', {}, `<clipPath id="spillclip"><path d="${SHAPES[to]}"/></clipPath><g clip-path="url(#spillclip)"><circle cx="${q.x}" cy="${q.y}" r="0" fill="${colour}" fill-opacity=".82"/><circle cx="${q.x}" cy="${q.y}" r="0" fill="none" stroke="#fff3d6" stroke-width="1.6" stroke-opacity=".8"/></g>`);
    const rings = spill.querySelectorAll('circle');
    if (!await run(620, k => { const r = far * ease(k); rings.forEach(c => c.setAttribute('r', r)); if (troop) { place(.8 + .2 * Math.min(1, k * 1.6)); troop.setAttribute('opacity', 1 - Math.max(0, (k - .55) / .45)); way.path.setAttribute('opacity', 1 - k); } })) return false;
    troop?.remove(); way?.path.remove();
    // The colour fades while the game goes on.
    const fade = performance.now(), ms = Math.max(1, 550 * show.pace());
    const dim = now => { const k = Math.min(1, (now - fade) / ms); spill.setAttribute('opacity', 1 - k); k < 1 && spill.isConnected ? requestAnimationFrame(dim) : spill.remove(); };
    requestAnimationFrame(dim);
  } else if (troop) {
    if (!await run(300, k => { troop.setAttribute('opacity', 1 - k); way.path.setAttribute('opacity', 1 - k); place(.8 - .25 * k); })) return false;
    troop.remove(); way.path.remove();
  }
  return me === current;
}
