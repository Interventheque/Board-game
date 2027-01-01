// Zooming and moving the map: two buttons, two fingers, one finger once it is larger, or the wheel.
// At 1 the map is exactly the normal view. Below 1 it shows the lands around, always centred.
let BASE = { x: -14, y: 14, w: 386, h: 280 }, PAINTED = { x: -190, y: -56, w: 760, h: 420 };
const STEPS = [.7, 1, 1.4, 2, 2.8], MOST = STEPS.at(-1), SLOP = 10, MARGIN = 45;
// Around a table there is no panel and nothing beside the provinces: a closer view, that keeps every number and name.
let TABLE = { x: 2, y: 27, w: 366, h: 268 };
const center = b => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 }), clamp = (v, a, b) => a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v));

let middle = center(BASE), map = null, bar = null, view = { z: 1, ...middle }, motion = () => 1, frame = 0, moved = false;
const fingers = new Map();
// At a table the whole map may be turned by quarters, always around its middle; quarter counts them.
let quarter = 0, locked = false;
const base = () => { const b = locked ? TABLE : BASE; return quarter % 2 ? { w: b.h, h: b.w } : b; };
// Everyone around a table needs the whole map, so there its size never changes.
export const lock = on => { if (on === locked) return; locked = on; middle = center(on ? TABLE : BASE); fingers.clear(); moved = false; put({ z: 1, ...middle }); };
// Another map: its normal view, and its view around a table.
export function fitTo(view, table) { BASE = view; TABLE = table; middle = center(locked ? TABLE : BASE); put({ z: 1, ...middle }); }
export const flip = turns => { quarter = turns; if (map) put(view); return middle; };   // the point it turns around
const seenAt = p => { let x = p.x - middle.x, y = p.y - middle.y; for (let k = 0; k < quarter; k++) [x, y] = [-y, x]; return { x: x + middle.x, y: y + middle.y }; };

// Map units shown at 1 on this screen: the normal view, and what is beside it.
function shown() { const r = map.getBoundingClientRect(), b = base(), k = Math.min(r.width / b.w, r.height / b.h) || 1; return { w: r.width / k, h: r.height / k, k, r }; }
function fit(v) {
  const { w, h } = shown(), least = Math.max(STEPS[0], w / PAINTED.w, h / PAINTED.h), z = clamp(v.z, Math.min(1, least), MOST);
  if (Math.abs(z - 1) < 1e-3 || z < 1) return { z, ...middle };
  // Larger: to the edges of the normal view, and a little further so that nothing stays under a panel.
  const room = (size, half) => Math.max(0, size / 2 + MARGIN - half);
  const a = room(BASE.w, w / z / 2), b = room(BASE.h, h / z / 2);
  return { z, x: clamp(v.x, middle.x - a, middle.x + a), y: clamp(v.y, middle.y - b, middle.y + b) };
}
function put(v) {
  view = fit(v); const w = base().w / view.z, h = base().h / view.z;
  map.setAttribute('viewBox', `${view.x - w / 2} ${view.y - h / 2} ${w} ${h}`);
  map.classList.toggle('zoomed', view.z > 1);
  bar.querySelector('[data-zoom=in]').disabled = view.z >= MOST - .01; bar.querySelector('[data-zoom=out]').disabled = fit({ ...view, z: view.z * .98 }).z >= view.z - .001;
  bar.querySelector('[data-zoom=normal]').hidden = view.z === 1;
}
function glide(v, ms = 220) {
  cancelAnimationFrame(frame); const a = view, b = fit(v), t0 = performance.now(), time = ms * (motion() ? 1 : 0);
  return new Promise(done => {
    const tick = now => { const k = time ? Math.min(1, (now - t0) / time) : 1, e = 1 - (1 - k) ** 3; put(k < 1 ? { z: a.z + (b.z - a.z) * e, x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e } : b); k < 1 ? frame = requestAnimationFrame(tick) : done(); };
    tick(t0);
  });
}
// The same point of the map stays under the same point of the screen.
const under = (v, x, y) => { const { k, r } = shown(); return { x: v.x + (x - r.left - r.width / 2) / k / v.z, y: v.y + (y - r.top - r.height / 2) / k / v.z }; };
function around(v, z, p, x, y) { const { k, r } = shown(); return { z, x: p.x - (x - r.left - r.width / 2) / k / z, y: p.y - (y - r.top - r.height / 2) / k / z }; }
const near = z => Math.abs(z - 1) < .07 ? 1 : z;

// A hand resting on the screen touches much more of it than a fingertip.
export const isPalm = e => e.pointerType === 'touch' && Math.max(e.width, e.height) > 75;
// After a drag or a pinch, the tap that ends it must not choose a province.
export const wasMoved = () => moved;
// Brings points of the map into sight when it is enlarged.
export function reveal(points) {
  if (!map || view.z <= 1 || !points.length) return Promise.resolve();
  points = points.map(seenAt);
  const { w, h, r, k } = shown(), hud = document.getElementById('hud').getBoundingClientRect(), half = [w / view.z / 2 - 14, h / view.z / 2 - 16];
  const seen = p => { const x = r.left + r.width / 2 + (p.x - view.x) * view.z * k, y = r.top + r.height / 2 + (p.y - view.y) * view.z * k; return Math.abs(p.x - view.x) < half[0] && Math.abs(p.y - view.y) < half[1] && !(x > hud.left - 12 && x < hud.right + 12 && y > hud.top && y < hud.bottom + 24); };
  if (points.every(seen)) return Promise.resolve();
  return glide({ z: view.z, x: points.reduce((t, p) => t + p.x, 0) / points.length, y: points.reduce((t, p) => t + p.y, 0) / points.length - h / view.z * .08 }, 260);
}

export function start(svg, buttons, speed) {
  map = svg; bar = buttons; motion = speed; put(view);
  bar.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.zoom === 'normal') return glide({ z: 1, ...middle });
    const more = b.dataset.zoom === 'in'; glide({ ...view, z: more ? STEPS.find(z => z > view.z + .01) ?? MOST : STEPS.findLast(z => z < view.z - .01) ?? STEPS[0] });
  });
  let grab = null;   // what the fingers hold: { p, z, gap, at }
  const hold = () => {
    const f = [...fingers.values()], x = f.reduce((t, q) => t + q.x, 0) / f.length, y = f.reduce((t, q) => t + q.y, 0) / f.length;
    grab = f.length ? { p: under(view, x, y), z: view.z, gap: f.length > 1 ? Math.hypot(f[0].x - f[1].x, f[0].y - f[1].y) : 0, x, y } : null;
  };
  map.addEventListener('pointerdown', e => {
    if (e.button || locked) return;
    if (!fingers.size) moved = false;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); cancelAnimationFrame(frame);
    if (fingers.size > 1) moved = true;
    hold();
  });
  let next = null;
  addEventListener('pointermove', e => {
    if (!fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const f = [...fingers.values()], x = f.reduce((t, q) => t + q.x, 0) / f.length, y = f.reduce((t, q) => t + q.y, 0) / f.length;
    if (f.length === 1 && !moved) { if (Math.hypot(x - grab.x, y - grab.y) < SLOP) return; moved = true; hold(); return; }
    if (f.length === 1 && view.z <= 1) return;
    const z = f.length > 1 && grab.gap > 5 ? clamp(grab.z * Math.hypot(f[0].x - f[1].x, f[0].y - f[1].y) / grab.gap, STEPS[0], MOST) : view.z;
    const v = around(view, z, grab.p, x, y);
    if (!next) requestAnimationFrame(() => { const n = next; next = null; put(n); });
    next = v;
  });
  const lift = e => { if (!fingers.delete(e.pointerId)) return; if (next) { put(next); next = view; } hold(); if (!fingers.size && near(view.z) === 1 && view.z !== 1) glide({ z: 1, ...middle }, 120); };
  addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
  map.addEventListener('wheel', e => {
    e.preventDefault(); if (locked) return; cancelAnimationFrame(frame);
    const z = clamp(view.z * Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey ? .012 : .004)), STEPS[0], MOST); put(around(view, z, under(view, e.clientX, e.clientY), e.clientX, e.clientY));
  }, { passive: false });
  addEventListener('resize', () => put(view));
}
