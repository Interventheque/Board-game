// Battle animations: the march, the dice, and the winner's colour spreading.
// They only show what the rules have already decided.
import { W, PROVINCES, SEA, SHAPES, PLACES } from './world.js';

const NS = 'http://www.w3.org/2000/svg';
const ease = k => 1 - (1 - k) ** 3;
let current = 0, hurry = false;
let kept = null;   // in a campaign, the soldier or the catapult that waits in the field for the next attack

let flight = null;
// The end of a campaign: the piece that was waiting goes away.
export function release() {
  const node = kept?.node; kept = null;
  node?.animate([{ opacity: 1 }, { opacity: 0 }], 350).finished.catch(() => {}).then(() => node.remove());
}
export const cancel = () => { current++; kept = null; flight?.cancel(); document.querySelectorAll('#fx > *, #spill > *').forEach(n => n.remove()); };
export const skip = () => { hurry = true; flight?.finish(); };

function add(layer, tag, attrs, inner = '') {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  n.innerHTML = inner; document.getElementById(layer).append(n); return n;
}
// The pieces: sheets made by tools/rome and tools/dynastie, one per player, so that the light always
// comes from the same side. Eight columns, one for each direction, counted from the east
// against the clock; one row for each pose. Each piece stands on the point (0, 0).
const file = name => new URL(`../img/${name}.webp`, import.meta.url).href, sheet = (kind, side) => new URL(`../${W.folder}${kind}-${side}.webp`, import.meta.url).href;
// Rows of the soldier: standing, two steps, then with the spear over the shield: drawn back, on its way, at full reach.
// Rows of the ship: at rest, then the four times of a stroke of the oars.
const STEPS = [1, 0, 2, 0], READY = 3, THRUST = 4, REACH = 5;
const spec = kind => W.pieces[kind];   // sizes, see world.js
const TILT = 24 * Math.PI / 180;
// Which of the eight pictures looks from one point to another.
const facing = (from, to) => (Math.round(Math.atan2(from.y - to.y, to.x - from.x) / (Math.PI / 4)) + 8) % 8;
function piece(kind, side) {
  const { w, h, cx, cz, span, rows, size } = spec(kind), high = size * h / w;
  const x = -(.5 - cx / span) * size, y = -(high / 2 + cz * Math.cos(TILT) / span * size);
  const g = add('fx', 'g', {}, `<svg x="${x}" y="${y}" width="${size}" height="${high}"><image href="${sheet(kind, side)}" width="${w * 8}" height="${h * rows}"/></svg>`);
  g.look = (way, pose = 0) => g.firstChild.setAttribute('viewBox', `${way * w} ${pose * h} ${w} ${h}`);
  return g;
}
// Fetches the pictures of this map before they are needed.
export function prepare() {
  for (const kind of Object.keys(W.pieces)) for (const side of W.colours.keys()) new Image().src = sheet(kind, side);
  for (const name of ['pierre', 'roue', 'planche', 'bras', 'pot', 'flamme']) new Image().src = file(name);
}

// An army of 10 or more attacks with a machine: a catapult by land, a siege galley by sea.
export const bySea = (from, to) => SEA.some(([a, b]) => a === from && b === to || a === to && b === from);
// A passage over a river: the soldier crosses it by boat and fights on foot. The normal ship fights only on the open sea.
const byRiver = (from, to) => (W.rivers ?? []).some(i => SEA[i].includes(from) && SEA[i].includes(to)), afloat = (from, to) => bySea(from, to) && !byRiver(from, to);
export const machineFor = (from, to, armies) => armies < 10 ? '' : bySea(from, to) ? 'galere' : 'catapulte';

// From the middle of a ship to its ram, on the map.
function bowOf(way, scale = 1) { const { bow, size, span } = spec('bateau'), a = way * Math.PI / 4, r = bow * size / span * scale; return { x: Math.cos(a) * r, y: -Math.sin(a) * r * Math.sin(TILT) }; }
// How much of a province's token a piece at (x, y) would cover. boxes: [half width, height, depth], at full size.
const covers = (boxes, x, y, scale, p, r = 8.6) => boxes.reduce((sum, [w, up, down]) => sum
  + Math.max(0, Math.min(x + w * scale, p.x + r) - Math.max(x - w * scale, p.x - r)) * Math.max(0, Math.min(y + down * scale, p.y + r) - Math.max(y - up * scale, p.y - r)), 0);
const MAN = [[8, 31, 3]], SHIP = [0, 1, 2, 3].map(d => [[[18, 14, 8, 14][d], 9, 4], [[10, 8, 5, 8][d], 28, 0]]);
// The way from one province to the next. Sea routes follow the dashed line.
// at(k) runs from 0, the attacker's token, to 1, where the piece stops to fight: next to the
// defender's token, where it hides neither of the two numbers. Between close tokens it is smaller.
// start: where a piece that is already on its way goes on from.
function wayBetween(from, to, kind, start) {
  const A = PROVINCES[from], B = PROVINCES[to], sea = SEA.findIndex(([a, b]) => a === from && b === to || a === to && b === from), begin = start ?? { x: A.x, y: A.y + 5 };
  const path = add('fx', 'path', { fill: 'none' }), point = document.getElementById('map').createSVGPoint();
  const inside = (p, x, y) => { point.x = x; point.y = y; return document.getElementById('p' + p).isPointInFill(point); };
  const river = sea >= 0 && byRiver(from, to);
  const drawn = (d, scale) => { path.setAttribute('d', d); const n = path.getTotalLength(); const at = k => path.getPointAtLength(n * k); return { path, sea: sea >= 0 && !river, wet: river && wetPart(at), scale, n, at }; };
  if (sea >= 0 && !river) {
    path.setAttribute('d', document.getElementById('r' + sea).getAttribute('d'));
    const forward = SEA[sea][0] === from, n = path.getTotalLength(), on = k => path.getPointAtLength(n * (forward ? k : 1 - k));
    // The ship stops where its ram touches the shore it attacks.
    let best = null;
    for (let scale = 1; scale > .5; scale -= .08) {
      let stop = Math.max(.45, Math.min(.8, 1 - 22 / n));
      for (let k = .08; k < .92; k += .01) { const q = on(k), bow = bowOf(facing(q, B), scale); if (inside(to, q.x + bow.x, q.y + bow.y)) { stop = k; break; } }
      const q = on(stop), hull = SHIP[facing(q, B) % 4], cost = 4 * (covers(hull, q.x, q.y, scale, A) + covers(hull, q.x, q.y, scale, B)) + 150 * (1 - scale);
      if (!best || cost < best.cost) best = { cost, scale, stop };
    }
    const points = Array.from({ length: 13 }, (_, i) => on(best.stop * i / 12)).map(q => `${q.x} ${q.y}`);
    return drawn(start ? `M${begin.x} ${begin.y}L${points[12]}` : `M${begin.x} ${begin.y}L${points.join('L')}`, best.scale);
  }
  const m = document.getElementById('map').getScreenCTM(), hud = document.getElementById('hud').getBoundingClientRect(), near = A.x < B.x ? -1 : 1;
  let end = null;
  for (let scale = 1; scale > .55; scale -= .1) for (const side of [near, -near]) for (const dy of [9, 6, 12, 3, 16, 0, -4]) {
    const x = B.x + side * (10.5 + 8.5 * scale), y = B.y + dy, top = new DOMPoint(x, y - 31 * scale).matrixTransform(m);
    let cost = 150 * (1 - scale) + Math.abs(dy - 9) + (side === near ? 0 : 8) + (inside(to, x, y) || inside(from, x, y) ? 0 : 14);
    if (top.x > hud.left - 8 && top.x < hud.right + 8 && top.y < hud.bottom && top.y > hud.top) cost += 5 * (hud.bottom - top.y) / m.d;
    PROVINCES.forEach((p, i) => { cost += covers(MAN, x, y, scale, p) * (i === from || i === to ? 4 : .5); });
    if (!end || cost < end.cost) end = { x, y, scale, cost };
  }
  if (river && !start) {
    // Along the dashed line, then to the place of the fight.
    path.setAttribute('d', document.getElementById('r' + sea).getAttribute('d'));
    const forward = SEA[sea][0] === from, n = path.getTotalLength(), most = Math.max(.5, 1 - 16 / n);
    const points = Array.from({ length: 9 }, (_, i) => { const k = (i + 1) / 10, q = path.getPointAtLength(n * most * (forward ? k : 1 / most - k)), w = k ** 3; return `${q.x + (end.x - q.x) * w} ${q.y + (end.y - q.y) * w}`; });
    return drawn(`M${begin.x} ${begin.y}L${points.join('L')}L${end.x} ${end.y}`, end.scale);
  }
  const d = Math.hypot(end.x - begin.x, end.y - begin.y) || 1, u = [(end.x - begin.x) / d, (end.y - begin.y) / d], bend = d * .1;
  return drawn(`M${begin.x} ${begin.y}Q${(begin.x + end.x) / 2 + u[1] * bend} ${(begin.y + end.y) / 2 - u[0] * bend} ${end.x} ${end.y}`, end.scale);
}
// The part of a way that is on the water, from its first to its last wet point.
function wetPart(at) {
  const lands = [...document.querySelectorAll('#map .p')], point = document.getElementById('map').createSVGPoint(), wet = [];
  for (let k = 0; k <= 1; k += .02) { const q = at(k); point.x = q.x; point.y = q.y; if (!lands.some(n => n.isPointInFill(point))) wet.push(k); }
  return wet.length ? [wet[0] - .05, wet.at(-1) + .05] : null;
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
  card.className = 'drawn'; card.textContent = W.mark; document.getElementById('game').append(card);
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
  const all = pieces.map(({ image, w, h = w, vx, vy, turn, floor = 8 }) => ({ n: add('fx', 'g', {}, `<image href="${file(image)}" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}"/>`), vx, vy, turn, floor }));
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
// Where two blades meet: a flash and short bright lines.
function sparks(run, x, y) {
  const lines = Array.from({ length: 9 }, (_, i) => { const a = i / 9 * Math.PI * 2 + Math.random() * .6; return { a, r: 4 + Math.random() * 6, n: add('fx', 'line', { stroke: i % 3 ? '#ffd24a' : '#fff', 'stroke-width': .8, 'stroke-linecap': 'round' }) }; });
  const flash = add('fx', 'circle', { cx: x, cy: y, fill: '#fff6cf' });
  run(240, k => {
    const e = ease(k); flash.setAttribute('r', 3.4 * (1 - k)); flash.setAttribute('opacity', 1 - k);
    for (const { a, r, n } of lines) { for (const [i, q] of [[1, r * e * .45], [2, r * e]]) { n.setAttribute('x' + i, x + Math.cos(a) * q); n.setAttribute('y' + i, y + Math.sin(a) * q + 3 * k * k); } n.setAttribute('opacity', 1 - k * k); }
  }, true).then(() => { flash.remove(); lines.forEach(({ n }) => n.remove()); });
}
// The ram hits the shore: a spray of water and a ring of foam. force from 0 to 1.
function splash(run, x, y, force) {
  const ring = add('fx', 'ellipse', { cx: x, cy: y, fill: 'none', stroke: '#eaf7fb' });
  const drops = Array.from({ length: Math.round(10 + 14 * force) }, (_, i) => { const a = Math.PI * (1.08 + .84 * Math.random()), v = (22 + 26 * Math.random()) * (.6 + .4 * force); return { vx: Math.cos(a) * v * .75, vy: Math.sin(a) * v, n: add('fx', 'circle', { r: .6 + Math.random() * 1.7, fill: i % 3 ? '#eaf7fb' : '#9fd3e4' }) }; });
  run(620, k => {
    const t = k * .95; ring.setAttribute('rx', 3 + 13 * ease(k) * (.6 + .4 * force)); ring.setAttribute('ry', 1.4 + 6 * ease(k) * (.6 + .4 * force)); ring.setAttribute('stroke-width', 1.8 * (1 - k)); ring.setAttribute('opacity', 1 - k);
    for (const { vx, vy, n } of drops) { n.setAttribute('cx', x + vx * t); n.setAttribute('cy', y + Math.min(3, vy * t + 50 * t * t)); n.setAttribute('opacity', 1 - Math.max(0, (k - .55) / .45)); }
  }, true).then(() => { ring.remove(); drops.forEach(({ n }) => n.remove()); });
}
// A patch of foam left behind the ship, under it.
function foam(run, troop, x, y) {
  const n = add('fx', 'ellipse', { cx: x, cy: y, fill: '#eaf7fb' }); troop.before(n);
  run(800, k => { n.setAttribute('rx', 2 + 5 * k); n.setAttribute('ry', 1 + 2 * k); n.setAttribute('opacity', .5 * (1 - k)); }, true).then(() => n.remove());
}
// Flames that flicker and go out, one spot { x, y, size } each, with smoke above them.
function flames(run, spots, ms) {
  const smoke = spots.map(() => add('fx', 'circle', { fill: '#2b2522', opacity: 0 }));
  const fires = spots.map(({ size }) => add('fx', 'g', {}, `<image href="${file('flamme')}" x="${-size * .5}" y="${-size * .88}" width="${size}" height="${size}"/>`));
  run(ms, k => spots.forEach(({ x, y, size }, i) => {
    const t = Math.max(0, Math.min(1, k * 1.25 - i / spots.length * .25)), high = Math.min(1, t * 5) * (1 - Math.max(0, (t - .5) / .5));
    fires[i].setAttribute('transform', `translate(${x} ${y}) scale(${(high * (.9 + .12 * Math.sin(k * 47 + i))).toFixed(3)} ${(high * (1 + .2 * Math.sin(k * 61 + i * 2))).toFixed(3)})`);
    smoke[i].setAttribute('cx', x + 5 * t + Math.sin(i * 2) * 2); smoke[i].setAttribute('cy', y - size * .7 - 15 * t); smoke[i].setAttribute('r', size * (.16 + .34 * t)); smoke[i].setAttribute('opacity', .42 * Math.min(1, t * 4) * (1 - t));
  }), true).then(() => [...fires, ...smoke].forEach(n => n.remove()));
}
// The catapult on land or the siege galley at sea. PLACES says where it stands.
function siege(kind, from, to, side, run, show) {
  const naval = kind === 'galere', [x, y, scale] = PLACES[`${from}-${to}`], B = PROVINCES[to], spot = { x, y, scale }, random = (a, b) => a + Math.random() * (b - a);
  const way = facing(spot, B), angle = way * Math.PI / 4, ux = Math.cos(angle), uy = -Math.sin(angle) * Math.sin(TILT), flip = ux < -.1 ? -1 : 1;
  const { reach, height, size, span } = spec(kind), unit = size / span * scale, up = height * Math.cos(TILT) * unit;
  const body = piece(kind, side); body.setAttribute('opacity', 0);
  // back: pushed away from the target. turn: rocking, in degrees.
  const put = (back = 0, turn = 0, dx = 0, at = spot, size = scale) => body.setAttribute('transform', `translate(${at.x - ux * back + dx} ${at.y - uy * back}) rotate(${turn}) scale(${size})`);
  body.look(way); put();
  return {
    spot, node: body,
    stand() { body.look(way, 3); body.setAttribute('opacity', 1); },
    // It comes out of the attacker's token, growing, and goes to its place.
    // origin: the place where a catapult already stood; it rolls over from there.
    async enter(rolling, origin) {
      const A = PROVINCES[from], start = origin ?? { x: A.x, y: A.y + 5, scale: .12 }, far = Math.hypot(x - start.x, y - start.y);
      if (!rolling && !origin) { const ok = await run(160, k => body.setAttribute('opacity', k)); put(); return ok; }
      show.sound(naval ? 'sea' : 'march'); body.look(far > 4 ? facing(start, spot) : way);
      const ok = await run(Math.max(600, Math.min(1300, far * 17)), k => {
        const e = k < .5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2, jolt = Math.sin(k * (naval ? 11 : Math.max(20, far * .9))), size = start.scale + (scale - start.scale) * Math.min(1, e * (origin ? 1 : 1.5));
        body.setAttribute('opacity', origin ? 1 : Math.min(1, k * 6));
        put(0, jolt * (naval ? 2.5 : 1.6) * (1 - k * .5), 0, { x: start.x + (x - start.x) * e, y: start.y + (y - start.y) * e - (naval ? 0 : Math.abs(jolt) * .7) }, size);
      });
      body.look(way); put(); return ok;
    },
    // The arm comes back, springs up, and the stone or the pot of fire flies in an arc to the defender's token.
    async shoot(ms, spin) {
      const from = { x: x + ux * reach * unit, y: y + uy * reach * unit - up }, far = Math.hypot(B.x - from.x, B.y - from.y), high = Math.max(20, far * .42), big = naval ? 11 : 8;
      let shot = null, shade = null, trail = [];
      if (ms > 500) show.sound('creak');
      const ok = await run(ms, k => {
        spin(k);
        if (k < .36) { body.look(way, k < .1 ? 0 : 1); return put(0, -flip * 1.5 * k); }
        if (k < .42) return body.look(way, 2);
        if (!shot) {
          body.look(way, 3); show.sound('launch');
          shade = add('fx', 'ellipse', { rx: 3, ry: 1.3, fill: '#000', opacity: .3 });
          if (naval) trail = Array.from({ length: 6 }, (_, i) => add('fx', 'circle', { r: 2.7 - i * .36, fill: ['#ffe27a', '#ffc13d', '#ff9a26', '#f0701c', '#a8492a', '#57423a'][i], opacity: 0 }));
          shot = add('fx', 'g', {}, `<image href="${file(naval ? 'pot' : 'pierre')}" x="${-big / 2}" y="${-big / 2}" width="${big}" height="${big}"/>`);
        }
        const f = Math.min(1, (k - .42) / .56), at = f => ({ x: from.x + (B.x - from.x) * f, y: from.y + (B.y - from.y) * f - 4 * high * f * (1 - f) }), q = at(f), lift = 4 * f * (1 - f);
        put(1.6 * Math.sin(Math.min(1, f * 3) * Math.PI), Math.sin(f * 20) * (naval ? 1.4 : .6) * (1 - f));
        shot.setAttribute('transform', `translate(${q.x} ${q.y}) scale(${1 + lift * .55}) rotate(${flip * f * (naval ? 40 : 300)})`);
        trail.forEach((n, i) => { const b = f - .04 - (i + 1) * .045; if (b > 0) { const p = at(b); n.setAttribute('cx', p.x); n.setAttribute('cy', p.y); n.setAttribute('opacity', .85 - i * .12); } });
        shade.setAttribute('cx', q.x); shade.setAttribute('cy', y + (B.y + 5 - y) * f);
      });
      for (const n of [shot, shade, ...trail]) n?.remove();
      return ok;
    },
    // hurt: the defender lost armies. Then rubble falls around the token, or it burns.
    burst(hurt) {
      show.sound(naval ? 'ignite' : 'smash'); put(); show.shake(to);
      const shards = (image, n, small, large) => scatter(run, B.x, B.y, Array.from({ length: n }, () => { const a = random(-Math.PI, 0), v = random(14, 34); return { image, w: random(small, large), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 6, turn: random(-500, 500), floor: random(5, 12) }; }));
      if (naval) {
        dust(run, B.x, B.y, hurt ? 13 : 9, '#ffb03a'); shards('flamme', hurt ? 7 : 4, 2.5, 5);
        return flames(run, (hurt ? [[-5, 4, 11], [5, 5, 11], [0, 1, 14], [-1, 7, 9]] : [[-4, 6, 8], [5, 7, 7]]).map(([dx, dy, size]) => ({ x: B.x + dx, y: B.y + dy, size })), hurt ? 1150 : 700);
      }
      dust(run, B.x, B.y, hurt ? 15 : 10); shards('pierre', hurt ? 5 : 7, 1.8, hurt ? 3 : 4.6);
      if (!hurt) return;
      // The stone breaks up: its pieces fly out of the dust, land in a ring around the token and lie there a moment.
      const rubble = Array.from({ length: 16 }, (_, i) => {
        const a = (i + random(-.3, .3)) / 16 * Math.PI * 2, w = random(2, 5) * (Math.sin(a) > .6 ? .7 : 1), turn = random(0, 360);
        return { x: Math.cos(a) * random(12, 15.5), y: .5 + Math.sin(a) * random(9.8, 11.3), high: random(5, 12), turn, late: random(0, .08), n: add('fx', 'g', { opacity: 0 }, `<ellipse cx="${w * .18}" cy="${w * .36}" rx="${w * .55}" ry="${w * .2}" opacity=".35"/><image href="${file('pierre')}" x="${-w / 2}" y="${-w / 2}" width="${w}" height="${w}" transform="rotate(${turn})"/>`) };
      }).sort((a, b) => a.y - b.y);
      for (const s of rubble) s.n.parentNode.append(s.n);
      run(1700, k => rubble.forEach(s => {
        const f = Math.max(0, Math.min(1, (k - s.late) / .2));
        s.n.setAttribute('transform', `translate(${B.x + s.x * f} ${B.y + s.y * f - 4 * s.high * f * (1 - f)})`); s.n.setAttribute('opacity', f ? 1 - Math.max(0, (k - .7) / .3) : 0);
      }), true).then(() => rubble.forEach(s => s.n.remove()));
    },
    async collapse() {
      show.sound(naval ? 'burn' : 'crack');
      const wood = (image, w, vx, vy, turn, h = w) => ({ image, w: w * scale, h: h * scale, vx: vx * flip, vy, turn, floor: random(4, 10) });
      const planks = n => Array.from({ length: n }, () => wood('planche', random(7, 11), random(-28, 28), random(-34, -10), random(-400, 400), random(3.5, 5.5)));
      if (naval) {
        // The tower burns and falls apart. The ship under it is still afloat, and goes on as the normal one.
        const cx = x + ux * 5 * unit, cy = y + uy * 5 * unit - 9 * unit;
        flames(run, [[-5, 3, 12], [4, 2, 13], [0, -3, 16], [-2, 6, 10], [6, 6, 9]].map(([dx, dy, size]) => ({ x: cx + dx * scale, y: cy + dy * scale, size: size * scale })), 1300);
        if (!await run(520, k => put(0, Math.sin(k * 22) * 2.2))) { body.remove(); return false; }
        dust(run, cx, cy, 14, '#5a4a42'); run(300, k => body.setAttribute('opacity', 1 - k), true).then(() => body.remove());
        scatter(run, cx, cy, [wood('bras', 13, -13, -34, -260), ...planks(8), wood('flamme', 5, 14, -26, 200), wood('flamme', 4, -18, -22, -200)]);
        return run(120);
      }
      if (!await run(180, k => put(0, Math.sin(k * 25) * 3, Math.sin(k * 40) * 1.2))) { body.remove(); return false; }
      dust(run, x, y - 6, 17 * scale); run(260, k => { put(0, flip * 14 * k); body.setAttribute('opacity', 1 - k); }, true).then(() => body.remove());
      return scatter(run, x, y - 8 * scale, [wood('roue', 8.5, -26, -16, -420), wood('roue', 8.5, 27, -13, 460), wood('bras', 17, -13, -34, -260), ...planks(6), wood('pierre', 5, -7, -10, 100)], false);
    },
    leave() { run(320, k => body.setAttribute('opacity', 1 - k), true).then(() => body.remove()); },
  };
}

// battle: the event from rules.js. show: { pace(), shake(p), sound(name), colour(side), dice(roll, final), count(p, n), loss(p, n), gone(p), march }
// Resolves to false when the scene was cancelled.
// The room a piece takes where it stops to fight, in the units of the map, so that nothing is laid on it.
export function standing(from, to, armies) {
  const kind = machineFor(from, to, armies);
  if (kind) { const [x, y, scale] = PLACES[`${from}-${to}`]; return { x: x - 19 * scale, y: y - 24 * scale, width: 38 * scale, height: 34 * scale }; }
  const way = wayBetween(from, to, afloat(from, to) ? 'bateau' : 'soldat'), { x, y } = way.at(1), k = way.scale; way.path.remove();
  return way.sea ? { x: x - 17 * k, y: y - 20 * k, width: 34 * k, height: 28 * k } : { x: x - 11 * k, y: y - 31 * k, width: 22 * k, height: 35 * k };
}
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
  let way = null, troop = null;
  const B = PROVINCES[to];
  // k: how far along the way; into: how far from there into the conquered province.
  const place = (k, into = 0, step = k) => {
    const q = way.at(k), x = q.x + (B.x - q.x) * into, y = q.y + (B.y + 6 - q.y) * into;
    // The soldier hops, the ship rocks.
    const beat = Math.sin(step * Math.PI * 6), lift = way.sea ? 0 : Math.abs(beat) * 2.2, tilt = way.sea ? Math.sin(step * 17) * 4 : beat * 3;
    // Coming out of the token it grows; a piece already in the field keeps its size.
    const size = begin + (way.scale - begin) * Math.min(1, step * 3);
    troop.setAttribute('transform', `translate(${x} ${y - lift}) rotate(${tilt}) scale(${size})`);
  };
  // 1. The march
  let looks = 0, wake = 0, begin = .12;
  const row = t => 1 + Math.floor(t / 105) % 4;
  const march = async (ms, start) => {
    const kind = afloat(from, to) ? 'bateau' : 'soldat';
    way = wayBetween(from, to, kind, start); begin = start?.scale ?? .12; show.sound(way.sea ? 'sea' : 'march');
    troop = piece(kind, attacker); const boat = way.wet ? piece('bateau', attacker) : null, small = .62; let on = false;
    const done = await run(ms * (way.wet ? Math.max(1.35, Math.min(2, way.n / 45)) : 1), k => {
      const e = k < .5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2; place(e, 0, k);
      const now = way.at(e);
      // It looks where it goes, and at the end it turns to the token it attacks.
      if (k < 1) {
        const near = Math.min(e, .9); looks = facing(way.at(near), way.at(near + .1));
        troop.look(looks, way.sea ? row(k * ms) : STEPS[Math.floor(k * 12) % 4]);
        if (way.sea && k * ms - wake > 55 && k > .25 && k < .93) { wake = k * ms; const b = bowOf(looks, way.scale); foam(run, troop, now.x - b.x * .8 + Math.random() * 3 - 1.5, now.y - b.y * .8 + Math.random() * 2); }
      } else ready();
      troop.setAttribute('opacity', start ? 1 : Math.min(1, k * 8));
      if (!boat) return;
      const wet = e > way.wet[0] && e < way.wet[1] && k < 1; if (wet && !on) show.sound('sea'); on = wet;
      troop.setAttribute('visibility', wet ? 'hidden' : 'visible'); boat.setAttribute('visibility', wet ? 'visible' : 'hidden');
      if (wet) { boat.look(looks, row(k * ms * 1.5)); boat.setAttribute('transform', `translate(${now.x} ${now.y + 2}) rotate(${Math.sin(k * 17) * 3}) scale(${small})`); }
    });
    boat?.remove(); return done;
  };
  const ready = () => { looks = facing(way.at(1), { x: B.x, y: B.y + (way.sea ? 0 : 5) }); troop.look(looks, way.sea ? 0 : READY); };
  // The fight at the end of the way. hits: when each blow lands, in milliseconds. hurt: at the end the attacker is thrown back.
  let ago = 1e6;   // since the last blow, from one part of the fight to the next
  const fight = (ms, hits, step = () => {}, hurt = false) => {
    let next = 0;
    const q = way.at(1), angle = looks * Math.PI / 4, ux = Math.cos(angle), uy = -Math.sin(angle) * Math.sin(TILT), side = ux < -.1 ? -1 : 1, bow = bowOf(looks, way.scale), start = hits[0] ?? ms;
    const put = (ahead, turn, lift = 0) => troop.setAttribute('transform', `translate(${q.x + ux * ahead} ${q.y + uy * ahead - lift}) rotate(${turn * side}) scale(${way.scale})`);
    return run(ms, k => {
      step(k); const t = k * ms;
      while (next < hits.length && t >= hits[next]) {
        next++; show.shake(to);
        if (way.sea) { show.sound('ram'); splash(run, q.x + bow.x, q.y + bow.y, Math.min(1, start / 400)); } else { show.sound('sword'); sparks(run, B.x - side * 7, B.y - 5 + Math.random() * 3); }
      }
      const since = next ? t - hits[next - 1] : ago + t; if (k === 1) ago = since;
      if (way.sea) {
        // It backs away, then rows hard at the shore and shudders on it.
        if (next < hits.length) { const w = t / start, back = Math.min(11, start / 38); put(w < .5 ? -back * Math.sin(w * Math.PI) : -back * (1 - ((w - .5) * 2) ** 2), w < .5 ? 0 : -2.5 * w); troop.look(looks, row(w < .5 ? 1e6 - t : t * 1.6)); }
        else { const s = since, calm = Math.exp(-s / 170); put(-2.5 * (1 - calm), Math.sin(s / 45) * 5 * calm + Math.sin(s / 300) * 1.2, 1.5 * calm); troop.look(looks, 0); }
        return;
      }
      const until = next < hits.length ? hits[next] - t : 1e3, thrown = hurt && next === hits.length ? Math.max(0, Math.min(1, (since - 110) / 260)) : 0;
      // The whole body goes behind the spear, then draws back for the next thrust.
      if (since < 110) { troop.look(looks, REACH); put(4.2 * (1 - since / 260), 3); }
      else if (since < 150 || until < 55) { troop.look(looks, THRUST); put(until < 55 ? 2.4 * (1 - until / 55) : 2, 1); }
      else { const w = Math.sin(Math.min(1, until / 260) * Math.PI); troop.look(looks, READY); put(-2.6 * w - 5 * Math.sin(thrown * Math.PI), -4 * w - 13 * Math.sin(thrown * Math.PI), 2 * Math.sin(thrown * Math.PI)); }
    });
  };
  // The next roll of the same attack: the piece is there again, without the march.
  const appear = () => {
    const kind = afloat(from, to) ? 'bateau' : 'soldat'; way = wayBetween(from, to, kind); troop = piece(kind, attacker); place(1); ready();
    return run(130, k => troop.setAttribute('opacity', k));
  };
  // Longer attacks around a table: every throw lands on the board first, then the blow falls. The first is thrown during the march.
  const opening = show.roll?.(battle.history[0], 0, battle.history.length, armies[from], false);
  let a = armies[from], d = armies[to], kind = machineFor(from, to, a), machine = null, start;
  // In a campaign the piece of the last attack goes on from where it is, unless the way now leads over water.
  const last = kept;
  if (last && (kind ? bySea : afloat)(from, to)) release();
  else if (last) {
    kept = null; start = last.spot; last.node.remove();
    if (last.machine && !kind) {
      const old = siege('catapulte', last.from, last.to, attacker, run, show); old.stand();
      if (!await old.collapse()) return false;
    }
  }
  if (kind) machine = siege(kind, from, to, attacker, run, show);
  if (machine ? !await machine.enter(show.march, start) : !await (show.march || start ? march(afloat(from, to) ? 1100 : 900, start) : appear())) return false;
  // Around a table the piece waits there until the players' dice have been thrown and compared.
  if (show.gate) { await show.gate; if (me !== current) return false; hurry = false; }
  // 2. The dice
  const rolls = battle.history;
  for (const [i, roll] of rolls.entries()) {
    const last = i === rolls.length - 1;
    if (show.roll) { await (i ? show.roll(roll, i, rolls.length, a, hurry) : opening); if (me !== current) return false; }
    show.sound('dice');
    let face = -1; const spin = ms => k => { const f = Math.floor(k * ms / 65); if (f !== face && k < 1) { face = f; show.dice(roll, true); } };
    const result = () => {
      show.dice(roll, false); a -= roll.lostA; d -= roll.lostD;
      if (roll.lostA) { show.count(from, a); show.loss(from, roll.lostA); }
      if (roll.lostD) { if (d > 0) show.count(to, d); show.loss(to, roll.lostD); }
    };
    if (machine) {
      // The stone lands as the dice stop.
      const ms = rolls.length > 1 ? Math.max(300, Math.min(950, 5200 / rolls.length)) : show.gate || show.roll ? 850 : 1150;
      if (!await machine.shoot(ms, spin(ms))) return false;
      result(); machine.burst(roll.lostD > 0); if (!d) show.gone(to);
      if (!await run(last ? 620 : ms * .3)) return false;
      if (a < 10) {
        // Too few men left to work it: the catapult breaks and the soldiers go on foot, or the normal ship goes on.
        if (!await machine.collapse()) return false;
        const { spot } = machine; machine = null;
        if (!last && !await march(rolls.length > 6 ? 600 : 900, spot)) return false;
      }
      continue;
    }
    const each = rolls.length > 1 ? Math.max(170, Math.min(520, 2200 / rolls.length)) : 750, tumble = rolls.length > 1 ? Math.min(180, each * .45) : show.gate || show.roll ? 240 : 480;
    // One blow lands as the dice stop. A single roll is a longer exchange. When the rolls go fast, a ship rams every second time.
    const single = rolls.length === 1, blow = !way.sea || each > 300 || i % 2 === 0 || last;
    if (!await fight(tumble, blow ? [tumble] : [], spin(tumble))) return false;
    result(); if (way.sea) show.sound(single ? 'fight' : 'sword');
    if (!await fight(last ? Math.max(each, single ? 900 : 520) : each - tumble, single && !way.sea ? [170, 330, 570] : [], undefined, last && roll.lostA > 0)) return false;
  }
  const stays = battle.conquered && show.keep && !(machine ? bySea : afloat)(from, to);
  if (!stays) machine?.leave();
  // 3. The conquest, or the retreat
  if (battle.conquered) {
    show.gone(to); if (show.province) show.sound('conquest');
    const q = entry(from, to), b = document.getElementById('p' + to).getBBox();
    const far = Math.max(...[[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]].map(c => Math.hypot(c[0] - q.x, c[1] - q.y)));
    const spill = add('spill', 'g', {}, `<clipPath id="spillclip"><path d="${SHAPES[to]}"/></clipPath><g clip-path="url(#spillclip)"><circle cx="${q.x}" cy="${q.y}" r="0" fill="${colour}" fill-opacity=".82"/><circle cx="${q.x}" cy="${q.y}" r="0" fill="none" stroke="#fff3d6" stroke-width="1.6" stroke-opacity=".8"/></g>`);
    const rings = spill.querySelectorAll('circle');
    if (!await run(620, k => { const r = far * ease(k); rings.forEach(c => c.setAttribute('r', r)); if (troop && stays) { if (k > .1) troop.look(looks, 0); } else if (troop) { place(1, Math.min(1, k * 1.6) * (way.sea ? .12 : 1)); troop.setAttribute('opacity', 1 - Math.max(0, (k - .55) / .45)); } })) return false;
    if (stays) kept = machine ? { node: machine.node, spot: machine.spot, machine: true, from, to } : { node: troop, spot: { x: way.at(1).x, y: way.at(1).y, scale: way.scale } };
    else troop?.remove();
    way?.path.remove();
    // The colour fades while the game goes on.
    const fade = performance.now(), ms = Math.max(1, 550 * show.pace());
    const dim = now => { const k = Math.min(1, (now - fade) / ms); spill.setAttribute('opacity', 1 - k); k < 1 && spill.isConnected ? requestAnimationFrame(dim) : spill.remove(); };
    requestAnimationFrame(dim);
  } else if (troop) {
    if (!await run(300, k => { troop.setAttribute('opacity', 1 - k); place(1 - .3 * k); })) return false;
    troop.remove(); way.path.remove();
  }
  return me === current;
}
