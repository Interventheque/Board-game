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
// w and h: size on the map. x and y: where the base is in the picture. half: half the width of the base.
const PIECES = {
  soldat: { w: 32, h: 40, x: .441, y: .824, half: 6 },
  bateau: { w: 46, h: 36.8, x: .464, y: .6875 },
  catapulte: { w: 41, h: 32.8, x: .457, y: .798 },
};
const draw = (kind, name) => { const { w, h, x, y } = PIECES[kind]; return `<image href="${name}" x="${-x * w}" y="${-y * h}" width="${w}" height="${h}"/>`; };
const pieceOf = (kind, side, left) => draw(kind, picture(kind, side, left));
// The catapult: at rest, arm pulled back, arm going up, arm against the bar.
const POSES = [1, 2, 3, 4];
const loose = name => new URL(`../img/${name}.webp`, import.meta.url).href;
if (typeof Image !== 'undefined') {
  for (const kind of ['soldat', 'bateau', ...POSES.map(n => 'catapulte' + n)]) for (const side of [0, 1, 2]) for (const left of [false, true]) new Image().src = picture(kind, side, left);
  for (const name of ['pierre', 'roue', 'planche', 'bras']) new Image().src = loose(name);
}

// An army of 10 or more attacks by land with a catapult, from its own province.
export const bySea = (from, to) => SEA.some(([a, b]) => a === from && b === to || a === to && b === from);
export const usesCatapult = (from, to, armies) => armies >= 10 && !bySea(from, to);

// A free spot beside the attacker's token: away from other tokens, the panels and the edges.
function catapultSpot(from, to) {
  const A = PROVINCES[from], B = PROVINCES[to], m = document.getElementById('map').getScreenCTM(), left = B.x < A.x;
  const panels = ['hud', 'act'].map(id => document.getElementById(id)).filter(n => !n.hidden).map(n => n.getBoundingClientRect()).map(b => ({ l: (b.left - m.e) / m.a, r: (b.right - m.e) / m.a, t: (b.top - m.f) / m.d, b: (b.bottom - m.f) / m.d }));
  const covers = (x, y, b) => Math.max(0, Math.min(x + 15, b.r) - Math.max(x - 15, b.l)) * Math.max(0, Math.min(y + 5, b.b) - Math.max(y - 25, b.t));
  let best = null;
  for (const dx of [-23, 23, -16, 16, 0]) for (const dy of [9, 2, 16, -9, 34]) {
    if (Math.abs(dx) < 23 && dy !== -9 && dy !== 34) continue;
    const x = A.x + dx, y = A.y + dy; let cost = (dx < 0) === left && dx ? 25 : 0;
    PROVINCES.forEach((p, i) => { cost += covers(x, y, { l: p.x - 8, r: p.x + 8, t: p.y - 8, b: p.y + 8 }) * (i === from || i === to ? 12 : 1); });
    for (const b of panels) cost += covers(x, y, b) * 8;
    cost += (Math.max(0, 1 - (x - 15)) + Math.max(0, x + 15 - 370) + Math.max(0, 16 - (y - 25)) + Math.max(0, y + 5 - 292)) * 60 + Math.abs(dy - 9) * 2;
    if (!best || cost < best.cost) best = { x, y, cost };
  }
  return { ...best, left };
}

// The way from one province to the next. Sea routes follow the dashed line.
// at(k) runs from 0, the start, to 1, where the piece stops to fight: beside the
// defender's token, never on top of it.
function wayBetween(from, to, kind) {
  const { half, h } = PIECES[kind];
  const A = PROVINCES[from], B = PROVINCES[to], sea = SEA.findIndex(([a, b]) => a === from && b === to || a === to && b === from), left = B.x < A.x;
  const path = add('fx', 'path', { fill: 'none', stroke: '#ffd75e', 'stroke-width': 1.5, 'stroke-linecap': 'round' });
  if (sea >= 0) {
    path.setAttribute('d', document.getElementById('r' + sea).getAttribute('d'));
    const forward = SEA[sea][0] === from, n = path.getTotalLength(), stop = Math.max(.45, Math.min(.8, 1 - 22 / n));
    return { path, sea: true, left, stop, at: k => path.getPointAtLength(n * (forward ? k * stop : 1 - k * stop)), forward, n };
  }
  const end = { x: B.x + (left ? 1 : -1) * (9 + half), y: B.y + 9 };
  // Keep the helmet out from under the top panel.
  const m = document.getElementById('map').getScreenCTM(), hud = document.getElementById('hud').getBoundingClientRect(), top = new DOMPoint(end.x + half, end.y - h * .83).matrixTransform(m);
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

// A piece of something broken, thrown from (x, y): it flies, falls and fades.
function scatter(run, x, y, pieces, aside = true) {
  const all = pieces.map(({ image, w, h = w, vx, vy, turn, floor = 8 }) => ({ n: add('fx', 'g', {}, `<image href="${loose(image)}" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}"/>`), vx, vy, turn, floor }));
  return run(720, k => all.forEach(({ n, vx, vy, turn, floor }) => {
    const t = k * 1.15, fall = vy * t + 46 * t * t, down = fall > floor && vy + 92 * t > 0;
    n.setAttribute('transform', `translate(${x + vx * t} ${y + (down ? floor : fall)}) rotate(${turn * t})`); n.setAttribute('opacity', 1 - Math.max(0, (k - .65) / .35));
  }), aside).then(ok => { all.forEach(({ n }) => n.remove()); return ok; });
}
function dust(run, x, y, size, colour = '#d9c7a3') {
  const puffs = Array.from({ length: 7 }, (_, i) => { const a = i / 7 * Math.PI * 2 + Math.random(); return { a, r: size * (.35 + Math.random() * .3), n: add('fx', 'circle', { fill: colour }) }; });
  run(620, k => puffs.forEach(({ a, r, n }) => { const e = ease(k); n.setAttribute('cx', x + Math.cos(a) * size * e); n.setAttribute('cy', y + Math.sin(a) * size * .6 * e - 3 * e); n.setAttribute('r', r * (.4 + e)); n.setAttribute('opacity', .6 * (1 - k)); }), true)
    .then(() => puffs.forEach(({ n }) => n.remove()));
}
function catapult(from, to, side, run, show) {
  const { x, y, left } = catapultSpot(from, to), B = PROVINCES[to], flip = left ? -1 : 1, random = (a, b) => a + Math.random() * (b - a);
  const body = add('fx', 'g', { opacity: 0 }, POSES.map(n => draw('catapulte', picture('catapulte' + n, side, left))).join(''));
  const pose = n => [...body.children].forEach((c, i) => c.setAttribute('visibility', i === n ? 'visible' : 'hidden'));
  const put = (dx = 0, turn = 0) => body.setAttribute('transform', `translate(${x + dx} ${y}) rotate(${turn})`);
  pose(0); put();
  return {
    enter: rolling => { if (rolling) show.sound('march'); return run(rolling ? 520 : 160, k => { const e = ease(k); put(-flip * (rolling ? 16 : 0) * (1 - e), Math.sin(k * 30) * (1 - k)); body.setAttribute('opacity', Math.min(1, k * 3)); }); },
    // The arm comes back, springs up, and the stone flies in an arc to the defender's token.
    async shoot(ms, spin) {
      const x0 = x + flip * .9, y0 = y - 20.3, far = Math.hypot(B.x - x0, B.y - y0), high = Math.max(20, far * .42);
      let stone = null, shade = null;
      if (ms > 500) show.sound('creak');
      const ok = await run(ms, k => {
        spin(k);
        if (k < .36) { pose(k < .1 ? 0 : 1); return put(0, -flip * 1.5 * k); }
        if (k < .42) { pose(2); return; }
        if (!stone) {
          pose(3); show.sound('launch');
          shade = add('fx', 'ellipse', { rx: 3, ry: 1.3, fill: '#000', opacity: .3 }); stone = add('fx', 'g', {}, `<image href="${loose('pierre')}" x="-4" y="-4" width="8" height="8"/>`);
        }
        const f = Math.min(1, (k - .42) / .56), px = x0 + (B.x - x0) * f, py = y0 + (B.y - y0) * f, up = 4 * high * f * (1 - f);
        put(Math.sin(f * 20) * .6 * (1 - f), flip * 2 * (1 - f));
        stone.setAttribute('transform', `translate(${px} ${py - up}) scale(${1 + up / high * .55}) rotate(${flip * f * 300})`);
        shade.setAttribute('cx', px); shade.setAttribute('cy', y + (B.y + 5 - y) * f);
      });
      stone?.remove(); shade?.remove(); return ok;
    },
    // hurt: the defender lost armies. Then the token cracks as well.
    burst(hurt) {
      show.sound('smash'); put();
      dust(run, B.x, B.y, hurt ? 15 : 10);
      scatter(run, B.x, B.y, Array.from({ length: hurt ? 11 : 7 }, () => { const a = random(-Math.PI, 0), v = random(14, 34); return { image: 'pierre', w: random(1.8, 4.6), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 6, turn: random(-500, 500), floor: random(5, 12) }; }));
      show.shake(to);
      if (!hurt) return;
      // Jagged lines from the point of impact, some of them forked, inside the token.
      const cracks = add('fx', 'path', { d: Array.from({ length: 6 }, (_, i) => {
        const a = i * 1.047 + random(-.25, .25), at = (r, b) => `${(B.x + Math.cos(a + b) * r).toFixed(1)} ${(B.y + Math.sin(a + b) * r).toFixed(1)}`, bend = at(4.2, random(-.3, .3));
        return `M${at(0, 0)}L${at(2.2, random(-.6, .6))}L${bend}L${at(random(6, 7.4), random(-.15, .15))}${i % 2 ? `M${bend}L${at(6.6, .55)}` : ''}`;
      }).join(''), fill: 'none', stroke: '#160c07', 'stroke-width': .55, 'stroke-linejoin': 'round' });
      run(700, k => cracks.setAttribute('opacity', 1 - Math.max(0, (k - .4) / .6)), true).then(() => cracks.remove());
    },
    async collapse() {
      show.sound('crack');
      if (!await run(180, k => put(Math.sin(k * 40) * 1.2, Math.sin(k * 25) * 3))) { body.remove(); return false; }
      dust(run, x, y - 6, 17); run(260, k => { put(0, flip * 14 * k); body.setAttribute('opacity', 1 - k); }, true).then(() => body.remove());
      const wood = (image, w, h, vx, vy, turn) => ({ image, w, h, vx: vx * flip, vy, turn, floor: random(4, 10) });
      return scatter(run, x, y - 8, [wood('roue', 8.5, 8.5, -26, -16, -420), wood('roue', 8.5, 8.5, 27, -13, 460), wood('bras', 17, 17, -13, -34, -260), ...Array.from({ length: 6 }, () => wood('planche', random(7, 11), random(3.5, 5.5), random(-28, 28), random(-34, -10), random(-400, 400))), wood('pierre', 5, 5, -7, -10, 100)], false);
    },
    leave() { run(320, k => body.setAttribute('opacity', 1 - k), true).then(() => body.remove()); },
  };
}

// battle: the event from rules.js. show: { pace(), shake(p), sound(name), colour(side), dice(roll, final), count(p, n), loss(p, n), gone(p), march }
// Resolves to false when the scene was cancelled.
export async function playBattle(battle, attacker, armies, show) {
  const me = ++current; hurry = false;
  const { from, to } = battle, colour = show.colour(attacker);
  // aside: dust and debris, which finish by themselves and never hold up the scene.
  const run = (ms, step = () => {}, aside = false) => new Promise(done => {
    let last = performance.now(), t = 0;
    const tick = now => {
      if (me !== current && !aside) return done(false);
      t += (now - last) / Math.max(.01, show.pace()); last = now;
      const k = hurry ? 1 : Math.min(1, t / ms); step(k);
      k < 1 ? requestAnimationFrame(tick) : done(true);
    };
    requestAnimationFrame(tick);
  });
  let way = null, troop = null, kind = 'bateau';
  // k: how far along the way; into: how far from there into the conquered province.
  const place = (k, into = 0, step = k) => {
    const q = way.at(k), B = PROVINCES[to], x = q.x + (B.x - q.x) * into, y = q.y + (B.y + 6 - q.y) * into;
    // The soldier hops, the ship rocks.
    const beat = Math.sin(step * Math.PI * 4), lift = way.sea ? 0 : Math.abs(beat) * 3.2, tilt = way.sea ? Math.sin(k * 14) * 4 : beat * 4;
    troop.setAttribute('transform', `translate(${x} ${y - lift}) rotate(${tilt})`);
  };
  // 1. The march
  const march = async ms => {
    if (!bySea(from, to)) kind = 'soldat';
    way = wayBetween(from, to, kind); show.sound(way.sea ? 'sea' : 'march');
    const at = way.forward ? 1 : -1;
    way.path.setAttribute('stroke-dasharray', way.n);
    troop = add('fx', 'g', {}, pieceOf(kind, attacker, way.left));
    return run(ms, k => { const e = k < .5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2; place(e, 0, k); way.path.setAttribute('stroke-dashoffset', at * way.n * (1 - e * way.stop)); });
  };
  let a = armies[from], d = armies[to], machine = usesCatapult(from, to, a) ? catapult(from, to, attacker, run, show) : null;
  if (machine ? !await machine.enter(show.march) : show.march && !await march(900)) return false;
  // 2. The dice
  const rolls = battle.history;
  for (const [i, roll] of rolls.entries()) {
    const last = i === rolls.length - 1;
    show.sound('dice');
    let face = -1; const spin = ms => k => { const f = Math.floor(k * ms / 65); if (f !== face && k < 1) { face = f; show.dice(roll, true); } };
    const result = () => {
      show.dice(roll, false); a -= roll.lostA; d -= roll.lostD;
      if (roll.lostA) { show.count(from, a); show.loss(from, roll.lostA); }
      if (roll.lostD) { if (d > 0) show.count(to, d); show.loss(to, roll.lostD); }
    };
    if (machine) {
      // The stone lands as the dice stop.
      const ms = rolls.length > 1 ? Math.max(300, Math.min(950, 5200 / rolls.length)) : 1150;
      if (!await machine.shoot(ms, spin(ms))) return false;
      result(); machine.burst(roll.lostD > 0); if (!d) show.gone(to);
      if (!await run(last ? 620 : ms * .3)) return false;
      if (a < 10) {
        // Too few men left to work it: the catapult breaks and the soldiers go on foot.
        if (!await machine.collapse()) return false;
        machine = null;
        if (!last && !await march(rolls.length > 6 ? 600 : 900)) return false;
      }
      continue;
    }
    const each = rolls.length > 1 ? Math.max(170, Math.min(520, 2200 / rolls.length)) : 750, tumble = rolls.length > 1 ? Math.min(180, each * .45) : 480;
    if (!await run(tumble, spin(tumble))) return false;
    result(); show.sound(rolls.length > 1 ? 'sword' : 'fight');
    if (!await run(last ? Math.max(each, 520) : each - tumble)) return false;
  }
  machine?.leave();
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
