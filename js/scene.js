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
// The pieces: pictures made by tools/figurines.py, one per player and direction
// (d to the right, g to the left), so that the light always comes from the same side.
// Each stands on the point (0, 0).
const picture = (kind, side, left) => new URL(`../img/${kind}-${side}${left ? 'g' : 'd'}.webp`, import.meta.url).href;
const SOLDIER = 32, SHIP = 46;
// Forces look bigger as they grow: from 5 armies, then from 10. Each piece is
// [x, y, size], from the back row to the front.
const TROOPS = [
  { from: 10, half: 15, men: [[-4, -12, .8], [4, -12, .8], [-8.5, -6, .8], [0, -6, .8], [8.5, -6, .8], [-4.5, 1, .84], [4.5, 1, .84]] },
  { from: 5, half: 10, men: [[-5, -5, .86], [5, -5, .86], [0, 1.5, .9]] },
  { from: 0, half: 6, men: [[0, 0, 1]] },
];
const FLEETS = [
  { from: 10, half: 30, men: [[-7, -13, .72], [-15, 8, .78], [9, 0, 1.12]] },
  { from: 5, half: 26, men: [[-9, -9, .74], [5, 3, 1]] },
  { from: 0, half: 22, men: [[0, 0, 1]] },
];
const soldierOf = (side, left, scale) => `<image transform="scale(${scale})" href="${picture('soldat', side, left)}" x="${-.441 * SOLDIER}" y="${-1.03 * SOLDIER}" width="${SOLDIER}" height="${1.25 * SOLDIER}"/>`;
const shipOf = (side, left, scale) => `<image transform="scale(${scale})" href="${picture('bateau', side, left)}" x="${-.464 * SHIP}" y="${-.55 * SHIP}" width="${SHIP}" height="${.8 * SHIP}"/>`;
if (typeof Image !== 'undefined') for (const kind of ['soldat', 'bateau']) for (const side of [0, 1, 2]) for (const left of [false, true]) new Image().src = picture(kind, side, left);

// The way from one province to the next. Sea routes follow the dashed line.
// at(k) runs from 0, the start, to 1, where the piece stops to fight: beside the
// defender's token, never on top of it.
function wayBetween(from, to, half) {
  const A = PROVINCES[from], B = PROVINCES[to], sea = SEA.findIndex(([a, b]) => a === from && b === to || a === to && b === from), left = B.x < A.x;
  const path = add('fx', 'path', { fill: 'none', stroke: '#ffd75e', 'stroke-width': 1.5, 'stroke-linecap': 'round' });
  if (sea >= 0) {
    path.setAttribute('d', document.getElementById('r' + sea).getAttribute('d'));
    const forward = SEA[sea][0] === from, n = path.getTotalLength(), stop = Math.max(.45, Math.min(.8, 1 - half / n));
    return { path, sea: true, left, stop, at: k => path.getPointAtLength(n * (forward ? k * stop : 1 - k * stop)), forward, n };
  }
  const end = { x: B.x + (left ? 1 : -1) * (9 + half), y: B.y + 9 };
  // Keep the helmet out from under the top panel.
  const m = document.getElementById('map').getScreenCTM(), hud = document.getElementById('hud').getBoundingClientRect(), top = new DOMPoint(end.x + half, end.y - 33).matrixTransform(m);
  if (top.x > hud.left && top.x < hud.right && top.y > hud.top && top.y < hud.bottom) end.y += Math.min(16, (hud.bottom - top.y) / m.d);
  const d = Math.hypot(end.x - A.x, end.y - A.y) || 1, u = [(end.x - A.x) / d, (end.y - A.y) / d], bend = d * .1, off = Math.min(8, d / 2);
  path.setAttribute('d', `M${A.x + u[0] * off} ${A.y + u[1] * off}Q${(A.x + end.x) / 2 + u[1] * bend} ${(A.y + end.y) / 2 - u[0] * bend} ${end.x} ${end.y}`);
  const n = path.getTotalLength();
  return { path, sea: false, left, stop: 1, at: k => path.getPointAtLength(n * k), forward: true, n };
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
  // k: how far along the way; into: how far from there into the conquered province.
  const bySea = SEA.some(([a, b]) => a === from && b === to || a === to && b === from), army = (bySea ? FLEETS : TROOPS).find(t => armies[from] >= t.from);
  const place = (k, into = 0, step = k) => {
    const q = way.at(k), B = PROVINCES[to], x = q.x + (B.x - q.x) * into, y = q.y + (B.y + 6 - q.y) * into;
    troop.setAttribute('transform', `translate(${x} ${y})`);
    // The men step almost together: each row a little after the one in front.
    army.men.forEach(([dx, dy], i) => {
      if (way.sea) return troop.children[i].setAttribute('transform', `translate(${way.left ? -dx : dx} ${dy}) rotate(${Math.sin(k * 14 - i) * 4})`);
      const swing = Math.sin(Math.max(0, Math.min(1, step * 1.06 - (army.men.length - 1 - i) * .008)) * Math.PI * 4);
      troop.children[i].setAttribute('transform', `translate(${way.left ? -dx : dx} ${dy - Math.abs(swing) * 3.2}) rotate(${swing * 4})`);
    });
  };
  // 1. The march
  if (show.march) {
    way = wayBetween(from, to, army.half); show.sound(way.sea ? 'sea' : 'march');
    const at = way.forward ? 1 : -1;
    way.path.setAttribute('stroke-dasharray', way.n);
    troop = add('fx', 'g', {}, army.men.map(([, , size]) => `<g>${(way.sea ? shipOf : soldierOf)(attacker, way.left, size)}</g>`).join(''));
    if (!await run(900, k => { const e = k < .5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2; place(e, 0, k); way.path.setAttribute('stroke-dashoffset', at * way.n * (1 - e * way.stop)); })) return false;
  }
  // 2. The dice
  let a = armies[from], d = armies[to];
  const rolls = battle.history, each = rolls.length > 1 ? Math.max(170, Math.min(520, 2200 / rolls.length)) : 750;
  for (const [i, roll] of rolls.entries()) {
    const tumble = rolls.length > 1 ? Math.min(180, each * .45) : 480; let face = -1;
    show.sound('dice');
    if (!await run(tumble, k => { const f = Math.floor(k * tumble / 65); if (f !== face && k < 1) { face = f; show.dice(roll, true); } })) return false;
    show.dice(roll, false); show.sound(rolls.length > 1 ? 'sword' : 'fight');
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
    if (!await run(620, k => { const r = far * ease(k); rings.forEach(c => c.setAttribute('r', r)); if (troop) { place(1, Math.min(1, k * 1.6)); troop.setAttribute('opacity', 1 - Math.max(0, (k - .55) / .45)); way.path.setAttribute('opacity', 1 - k); } })) return false;
    troop?.remove(); way?.path.remove();
    // The colour fades while the game goes on.
    const fade = performance.now(), ms = Math.max(1, 550 * show.pace());
    const dim = now => { const k = Math.min(1, (now - fade) / ms); spill.setAttribute('opacity', 1 - k); k < 1 && spill.isConnected ? requestAnimationFrame(dim) : spill.remove(); };
    requestAnimationFrame(dim);
  } else if (troop) {
    if (!await run(300, k => { troop.setAttribute('opacity', 1 - k); way.path.setAttribute('opacity', 1 - k); place(1 - .3 * k); })) return false;
    troop.remove(); way.path.remove();
  }
  return me === current;
}
