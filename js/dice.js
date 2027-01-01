// Dice thrown on the map: solid cubes that tumble, bounce, knock together and line up in pairs.
// The rules have already rolled. The throw is worked out in full before it is shown, and only then
// are the faces numbered, so that each die stops on the number it must show.
// Without WebGL 2, cast() gives null and the flat dice of the panel are used instead.
const HALF = .5, ROUND = .13, GRAVITY = 42, ROLL = 1000, STEP = 1 / 240;
const UP = 66 * Math.PI / 180, SIN = Math.sin(UP), COS = Math.cos(UP), EYE = [SIN, COS, 17];   // how high the viewer stands, and how far
const LIGHT = [-.5, .42, .76];   // from the upper left, like the map and its pieces

// ---------- turning: quaternions as [w, x, y, z]
export const mul = (a, b) => [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2], a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
export const unit = q => { const n = Math.hypot(...q); return q.map(x => x / n); };
export const about = (axis, angle) => { const n = Math.hypot(...axis), k = Math.sin(angle / 2) / n; return [Math.cos(angle / 2), axis[0] * k, axis[1] * k, axis[2] * k]; };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a.reduce((t, x, i) => t + x * b[i], 0);
export const turn = (q, v) => { const u = [q[1], q[2], q[3]], t = cross(u, v).map(x => 2 * x), c = cross(u, t); return v.map((x, i) => x + q[0] * t[i] + c[i]); };
export const slerp = (a, b, k) => { let d = dot(a, b); const s = d < 0 ? -1 : 1; d = Math.min(1, d * s); const w = Math.acos(d); if (w < 1e-3) return b; const m = Math.sin((1 - k) * w) / Math.sin(w), n = Math.sin(k * w) / Math.sin(w) * s; return a.map((x, i) => x * m + b[i] * n); };
// The 24 ways a cube can lie square on the table, and where each number is on a die: opposite faces add up to 7.
export const FLAT = []; for (const first of [[1, 0, 0, 0], about([1, 0, 0], Math.PI / 2), about([1, 0, 0], Math.PI), about([1, 0, 0], -Math.PI / 2), about([0, 1, 0], Math.PI / 2), about([0, 1, 0], -Math.PI / 2)]) for (let k = 0; k < 4; k++) FLAT.push(mul(about([0, 0, 1], k * Math.PI / 2), first));
export const FACE = [null, [0, 0, 1], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 0, -1]];
// 0 for a die that lies flat, whichever way it faces.
export const leaning = q => 1 - Math.max(...turn([q[0], -q[1], -q[2], -q[3]], [0, 0, 1]).map(Math.abs));
const nearest = q => FLAT.reduce((a, b) => Math.abs(dot(q, b)) > Math.abs(dot(q, a)) ? b : a);
// How to number a die that lies as `flat`, so that n is on top.
export const numbering = (flat, n) => { const top = turn([flat[0], -flat[1], -flat[2], -flat[3]], [0, 0, 1]); return FLAT.reduce((a, b) => dot(turn(b, FACE[n]), top) > dot(turn(a, FACE[n]), top) + .1 ? b : a); };
const CORNERS = [0, 1, 2, 3, 4, 5, 6, 7].map(k => [k & 1 ? 1 : -1, k & 2 ? 1 : -1, k & 4 ? 1 : -1]);

// ---------- the throw
// Moves the dice for a while: { p, v, q, w } each, changed in place. rocks: dice that already lie there and do not move.
// frames: where they are, 120 times a second; hits: the bounces, for the sounds.
export function simulate(dice, ms, random, rocks = []) {
  const any = n => (random() - .5) * n, frames = [], hits = [], steps = Math.round(ms / 1000 / STEP);
  for (let n = 0; n <= steps; n++) {
    if (n % 2 === 0) frames.push(dice.map(d => ({ p: [...d.p], q: [...d.q] })));
    const at = n * STEP * 1000;
    for (const d of dice) {
      d.v[2] -= GRAVITY * STEP;
      for (const c of CORNERS) {
        const r = turn(d.q, c.map(x => x * (HALF - ROUND))), deep = ROUND - d.p[2] - r[2]; if (deep < 0) continue;
        r[2] -= ROUND;
        const spin = cross(d.w, r), v = d.v.map((x, i) => x + spin[i]);
        if (v[2] < 0) {
          const push = m => { const x = cross(r, m); return 1 + 6 * dot(x, x); }, up = [0, 0, 1];
          const j = -(v[2] < -1.2 ? 1.34 : 1) * v[2] / push(up), slide = Math.hypot(v[0], v[1]), kick = [0, 0, j];
          if (slide > 1e-4) { const t = [-v[0] / slide, -v[1] / slide, 0], f = Math.min(.42 * j, slide / push(t)); kick[0] = t[0] * f; kick[1] = t[1] * f; }
          d.v = d.v.map((x, i) => x + kick[i]); const x = cross(r, kick); d.w = d.w.map((y, i) => y + 6 * x[i]);
          if (j > .9) hits.push({ at, force: Math.min(1, j / 5) });
        }
        d.p[2] += deep * .35;
      }
    }
    for (let i = 0; i < dice.length; i++) for (let k = 0; k < i; k++) {
      const a = dice[i], b = dice[k], m = a.p.map((x, y) => x - b.p[y]), far = Math.hypot(...m) || 1; if (far > 1.24) continue;
      const u = m.map(x => x / far), v = dot(a.v, u) - dot(b.v, u), out = (1.24 - far) * .25;
      a.p = a.p.map((x, y) => x + u[y] * out); b.p = b.p.map((x, y) => x - u[y] * out);
      if (v < 0) { const j = -.72 * v; a.v = a.v.map((x, y) => x + u[y] * j); b.v = b.v.map((x, y) => x - u[y] * j); a.w[2] += any(4); b.w[2] += any(4); if (j > .7) hits.push({ at, force: Math.min(1, j / 4), knock: true }); }
    }
    for (const d of dice) for (const at0 of rocks) {
      const m = d.p.map((x, y) => x - at0[y]), far = Math.hypot(...m) || 1; if (far > 1.24) continue;
      const u = m.map(x => x / far), v = dot(d.v, u); d.p = d.p.map((x, y) => x + u[y] * (1.24 - far) * .4);
      if (v < 0) { d.v = d.v.map((x, y) => x - u[y] * v * 1.4); if (v < -.7) hits.push({ at, force: Math.min(1, -v / 5), knock: true }); }
    }
    for (const d of dice) {
      d.p = d.p.map((x, i) => x + d.v[i] * STEP);
      const w = Math.hypot(...d.w); if (w > 1e-4) d.q = unit(mul(about(d.w, w * STEP), d.q));
      d.w = d.w.map(x => x * (1 - 1.1 * STEP));
    }
  }
  return { frames, hits };
}
export function tumble(sides, dir, random) {
  const across = [-dir[1], dir[0]], any = n => (random() - .5) * n;
  const dice = sides.map((side, i) => {
    const s = side ? -1 : 1, lane = (sides.slice(0, i).filter(x => x === side).length - (sides.filter(x => x === side).length - 1) / 2) * 1.35 + any(.3), back = 4.3 + random() * .9;
    const speed = 8.6 + random() * 1.8, w = 9 + random() * 7;
    return { p: [-dir[0] * back * s + across[0] * lane, -dir[1] * back * s + across[1] * lane, 1.5 + random() * .9], v: [dir[0] * speed * s + any(1.2) - across[0] * lane * .8, dir[1] * speed * s + any(1.2) - across[1] * lane * .8, any(1.5)],
      q: unit([any(2), any(2), any(2), any(2)]), w: [-dir[1] * s * w + any(5), dir[0] * s * w + any(5), any(8)] };
  });
  const { frames, hits } = simulate(dice, ROLL, random);
  // A good throw: the dice lie flat, near the middle, and not on top of each other.
  const end = frames.at(-1), tilt = end.map(d => leaning(d.q));
  const cost = tilt.reduce((t, x) => t + x * 30, 0) + end.reduce((t, d) => t + Math.max(0, Math.hypot(d.p[0], d.p[1]) - 1.8) + Math.max(0, d.p[2] - .6) * 4, 0);
  return { frames, hits, cost };
}

// ---------- drawing
const DIE = [`#version 300 es
in vec3 at; in vec3 out3; uniform mat3 lie; uniform vec3 pos; uniform float size; uniform vec4 view; uniform vec3 eye; out vec3 local; out vec3 flatN; out vec3 world;
void main() { local = at; flatN = out3; vec3 w = lie * at * size + pos; world = w;
  float near = w.z * eye.x - w.y * eye.y, s = 1. / (1. - near / eye.z); vec2 p = vec2(w.x, w.y * eye.x + w.z * eye.y) * s;
  p = mat2(view.z, view.w, -view.w, view.z) * p; gl_Position = vec4(p * view.xy, -near * .04, 1.); }`, `#version 300 es
precision highp float; in vec3 local; in vec3 flatN; in vec3 world; uniform mat3 lie; uniform vec3 paint; uniform vec3 pip; uniform vec3 light; uniform vec3 eye; uniform float alpha; out vec4 colour;
float dots(vec2 u, int n, out vec2 away) { float best = 9.; away = vec2(0.); const float g = .235;
  for (int i = 0; i < 7; i++) { bool on = i == 0 ? (n % 2 == 1) : i < 3 ? n > 1 : i < 5 ? n > 3 : n == 6;
    vec2 c = i == 0 ? vec2(0.) : i == 1 ? vec2(-g, g) : i == 2 ? vec2(g, -g) : i == 3 ? vec2(g, g) : i == 4 ? vec2(-g, -g) : i == 5 ? vec2(-g, 0.) : vec2(g, 0.);
    float d = length(u - c); if (on && d < best) { best = d; away = u - c; } } return best; }
void main() { vec3 a = abs(local); vec3 n = normalize(flatN), t1, t2; vec2 u; int k;
  if (a.z > a.x && a.z > a.y) { k = local.z > 0. ? 1 : 6; u = local.xy; t1 = vec3(1, 0, 0); t2 = vec3(0, 1, 0); }
  else if (a.y > a.x) { k = local.y > 0. ? 2 : 5; u = local.xz; t1 = vec3(1, 0, 0); t2 = vec3(0, 0, 1); }
  else { k = local.x > 0. ? 3 : 4; u = local.yz; t1 = vec3(0, 1, 0); t2 = vec3(0, 0, 1); }
  vec2 away; float r = k == 1 ? .115 : .088, d = dots(u, k, away), soft = fwidth(d), in1 = 1. - smoothstep(r - soft, r + soft, d);
  n = normalize(n + in1 * (away.x * t1 + away.y * t2) / r * .75); n = normalize(lie * n);
  vec3 base = mix(paint, pip, in1); base *= base; vec3 look = normalize(vec3(0., -eye.y, eye.x)), h = normalize(light + look);
  float lit = max(0., dot(n, light)), sky = .5 + .5 * n.z, low = smoothstep(-.1, .75, world.z), rim = pow(1. - max(0., dot(n, look)), 4.);
  float shine = pow(max(0., dot(n, h)), 60.) * .55 + pow(max(0., dot(n, h)), 10.) * .10;
  vec3 c = base * (1.55 * lit * vec3(1., .96, .88) + (.18 + .42 * sky) * mix(.55, 1., low) * vec3(.88, .95, 1.06)) + (shine + rim * .16) * (1. - .6 * in1);
  colour = vec4(sqrt(c / (1. + .22 * c)), 1.) * alpha; }`];
// For the games where 1 is a joker, a second program: a star with five points instead of the single dot. The first one stays as it was.
export const STARRED = [DIE[0], DIE[1].replace('void main()', `float starry(vec2 p) { const vec2 a = vec2(.809017, -.587785), b = vec2(-.809017, -.587785); const float r = .33, f = .46; p.x = abs(p.x); p -= 2. * max(dot(a, p), 0.) * a; p -= 2. * max(dot(b, p), 0.) * b; p.x = abs(p.x); p.y -= r;
  vec2 e = f * vec2(-a.y, a.x) - vec2(0., 1.); float h = clamp(dot(p, e) / dot(e, e), 0., r); return length(p - e * h) * sign(p.y * e.x - p.x * e.y); }
void main()`).replace('d = dots(u, k, away), soft =', 'd = dots(u, k, away); if (k == 1) { d = starry(u) + r; away = vec2(0.); } float soft =')];
// On the table: soft shadows, and the gold frame of the dice that win.
const GROUND = [`#version 300 es
in vec2 at; uniform vec4 box; uniform vec4 view; uniform vec3 eye; out vec2 p;
void main() { p = mix(box.xy, box.zw, at); float near = -p.y * eye.y, s = 1. / (1. - near / eye.z); vec2 q = mat2(view.z, view.w, -view.w, view.z) * (vec2(p.x, p.y * eye.x) * s); gl_Position = vec4(q * view.xy, 0., 1.); }`, `#version 300 es
precision highp float; in vec2 p; uniform vec3 edge[8]; uniform float blur; uniform float alpha; uniform int ring; uniform vec2 mid; uniform vec2 yaw; out vec4 colour;
void main() { float a;
  if (ring == 1) { vec2 q = p - mid; q = abs(vec2(q.x * yaw.x + q.y * yaw.y, q.y * yaw.x - q.x * yaw.y)) - .5; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .11; a = (1. - smoothstep(.045, .075, abs(d - .02))) * alpha; colour = vec4(vec3(1., .84, .42) * a, a); }
  else { float d = -9.; for (int i = 0; i < 8; i++) d = max(d, dot(edge[i].xy, p) - edge[i].z); a = (1. - smoothstep(-blur, blur, d)) * alpha; colour = vec4(vec3(.02, .03, .05) * a, a); } }`];
function mesh() {
  const line = [-.5, -.47, -.43, -.4, -.37, 0, .37, .4, .43, .47, .5], points = [], index = [], n = line.length, inner = HALF - ROUND;
  for (let f = 0; f < 6; f++) for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
    const p = [0, 0, 0], s = f % 2 ? -1 : 1, x = f >> 1; p[x] = .5 * s; p[(x + 1) % 3] = line[i] * s; p[(x + 2) % 3] = line[k];
    const c = p.map(v => Math.max(-inner, Math.min(inner, v))), m = p.map((v, y) => v - c[y]), l = Math.hypot(...m); points.push(...c.map((v, y) => v + m[y] / l * ROUND), ...m.map(v => v / l));
    if (i && k) { const o = f * n * n, a = o + i * n + k, b = a - 1, d = a - n, e = d - 1; index.push(e, a, d, e, b, a); }
  }
  return [new Float32Array(points), new Uint16Array(index)];
}
let gl, canvas, die, starred, ground, count, failed = false;
export function fit({ host, before = null, x, y, wide, high }) {
  const dense = Math.min(2, devicePixelRatio || 1, Math.sqrt(3.2e6 / (wide * high))), W = Math.round(wide * dense), H = Math.round(high * dense);
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  canvas.style.cssText = `position:absolute;pointer-events:none;width:${wide}px;height:${high}px;left:${x - wide / 2}px;top:${y - high / 2}px`;
  if (canvas.parentNode !== host) host.insertBefore(canvas, before);
}
function make([v, f]) {
  const p = gl.createProgram(); for (const [type, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); }
  gl.bindAttribLocation(p, 0, 'at'); gl.bindAttribLocation(p, 1, 'out3'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
  return new Proxy({ p }, { get: (o, k) => k in o ? o[k] : o[k] = gl.getUniformLocation(p, k) });
}
// star: for dice with a star. false when the device cannot draw them.
export function ready(star = false) {
  if (failed) return false;
  if (gl && !gl.isContextLost()) return !star || !!(starred ??= make(STARRED) || 0);
  canvas?.remove(); canvas = document.createElement('canvas'); canvas.id = 'dice';
  gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true }); if (!gl) { failed = true; return false; }
  starred = undefined; die = make(DIE); ground = make(GROUND); if (!die || !ground) { failed = true; return false; }
  const [points, index] = mesh(); count = index.length;
  die.shape = gl.createVertexArray(); gl.bindVertexArray(die.shape); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
  ground.shape = gl.createVertexArray(); gl.bindVertexArray(ground.shape); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return !star || ready(true);
}
// The outline of points on the table, as at most 8 edges: normal and distance.
function outline(points) {
  const l = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = s => { const h = []; for (const p of s) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) <= 1e-6) h.pop(); h.push(p); } h.pop(); return h; };
  const hull = [...half(l), ...half(l.reverse())], edges = hull.map((a, i) => { const b = hull[(i + 1) % hull.length], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, m = [(b[1] - a[1]) / n, (a[0] - b[0]) / n]; return [...m, m[0] * a[0] + m[1] * a[1]]; });
  while (edges.length < 8) edges.push(edges[0]); return edges.slice(0, 8).flat();
}
export function paint(o, list, alpha = 1) {
  const [SIN, COS, FAR] = o.eye ?? EYE;
  const c = Math.cos(o.turn), s = Math.sin(o.turn), light = [LIGHT[0] * c + LIGHT[1] * s, LIGHT[1] * c - LIGHT[0] * s, LIGHT[2]], view = [o.size * 2 / o.wide, o.size * 2 / o.high, c, s];
  const common = p => { gl.useProgram(p.p); gl.uniform4f(p.view, ...view); gl.uniform3f(p.eye, SIN, COS, FAR); };
  gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  common(ground); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(ground.shape);
  for (const d of list) {
    const q = CORNERS.map(k => { const r = turn(d.q, k.map(x => x * .47 * d.scale)), z = Math.max(0, r[2] + d.p[2]); return [r[0] + d.p[0] - light[0] / light[2] * z, r[1] + d.p[1] - light[1] / light[2] * z]; });
    const high = Math.max(0, d.p[2] - .5), blur = .07 + high * .16, xs = q.map(p => p[0]), ys = q.map(p => p[1]);
    gl.uniform1i(ground.ring, 0); gl.uniform4f(ground.box, Math.min(...xs) - blur, Math.min(...ys) - blur, Math.max(...xs) + blur, Math.max(...ys) + blur);
    gl.uniform3fv(ground.edge, outline(q)); gl.uniform1f(ground.blur, blur); gl.uniform1f(ground.alpha, .5 / (1 + high * .5) * alpha * d.alpha); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (d.ring) { gl.uniform1i(ground.ring, 1); gl.uniform2f(ground.mid, d.p[0], d.p[1]); gl.uniform2f(ground.yaw, Math.cos(d.yaw ?? 0), Math.sin(d.yaw ?? 0)); gl.uniform4f(ground.box, d.p[0] - 1, d.p[1] - 1, d.p[0] + 1, d.p[1] + 1); gl.uniform1f(ground.alpha, d.ring * alpha); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  }
  const body = o.star ? starred : die; common(body); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.bindVertexArray(die.shape); gl.uniform3f(body.light, ...light.map(x => x / Math.hypot(...light)));
  for (const d of list) {
    const q = mul(d.q, d.names), m = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].flatMap(v => turn(q, v)), k = o.colours[d.side];
    gl.uniformMatrix3fv(body.lie, false, m); gl.uniform3f(body.pos, ...d.p); gl.uniform1f(body.size, d.scale); gl.uniform3f(body.paint, ...k.paint); gl.uniform3f(body.pip, ...k.pip); gl.uniform1f(body.alpha, alpha * d.alpha);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
  }
}

// ---------- one roll
export const rgb = text => [1, 3, 5].map(i => parseInt(text.slice(i, i + 2), 16) / 255);
export const smooth = k => k * k * (3 - 2 * k);
let lying = [], job = 0;
// Only one owner draws at a time: a new throw, or the dice of a table, take the place of the last.
export const take = () => { lying = []; return ++job; }, holds = n => n === job;
export const LINE = 330, FULL = ROLL + LINE;   // the throw, then the lining up
// o: host, x and y: the middle, in the host's pixels (before: the element of the host to stay under); wide, high: the
// room to roll in; size: of a die; turn: which way the pairs face, in radians
// against the clock, 0 for someone at the bottom of the screen; from: { x, y }, the way the attacker's dice come from;
// attack, defend: the numbers, highest first. One of them may be empty: a phone rolls for one player only; colours: two { paint, pip }; quick: only a short tumble on the spot; hit(force, knock).
// Gives { step(ms, of), verdict(against), leave(wait) }.
export function cast(o) {
  if (!ready()) return null;
  const mine = ++job, random = Math.random, sides = [...o.attack.map(() => 0), ...o.defend.map(() => 1)], numbers = [...o.attack, ...o.defend], pairs = Math.max(o.attack.length, o.defend.length);
  o = { turn: 0, size: 46, wide: 600, high: 460, ...o, colours: o.colours.map(k => ({ paint: rgb(k.paint), pip: rgb(k.pip) })) };
  fit(o); const alone = !o.attack.length || !o.defend.length;
  const slot = (side, i) => [(i - (pairs - 1) / 2) * 1.5, alone ? 0 : side ? .84 : -.84, HALF];
  let dice, list, heard = 0, played = 0, other = [];
  if (o.quick && lying.length) {
    dice = sides.map((side, k) => {
      const i = side ? k - o.attack.length : k, old = lying.find(d => d.side === side && d.i === i) ?? { q: FLAT[0], names: FLAT[0] }, q0 = mul(old.q, old.names), flat = FLAT[Math.floor(random() * 24)], names = numbering(flat, numbers[k]);
      return { side, i, q0, q1: mul(flat, names), axis: [random() - .5, random() - .5, .2], high: .9 + random() * .5, wait: random() * .16, p: slot(side, i) };
    });
  } else {
    const a = o.from.x, b = -o.from.y / SIN, x = -(a * Math.cos(o.turn) + b * Math.sin(o.turn)), y = -(b * Math.cos(o.turn) - a * Math.sin(o.turn)), n = Math.hypot(x, y) || 1;
    let best = null; for (let i = 0; i < 8 && !(best?.cost < 1); i++) { const t = tumble(sides, [x / n, y / n], random); if (!best || t.cost < best.cost) best = t; }
    // From left to right the highest first, so that the dice do not cross when they line up.
    const end = best.frames.at(-1), rank = [0, 1].map(side => sides.map((_, k) => k).filter(k => sides[k] === side).sort((i, k) => end[i].p[0] - end[k].p[0]));
    dice = sides.map((side, k) => { const i = rank[side].indexOf(k), flat = nearest(end[k].q); return { side, i, k, flat, names: numbering(flat, (side ? o.defend : o.attack)[i]), end: end[k] }; });
    dice.frames = best.frames; dice.hits = best.hits;
  }
  const full = ms => {
    if (ms < ROLL) {
      const at = Math.max(0, ms) / 1000 / STEP / 2, n = Math.min(dice.frames.length - 2, Math.floor(at)), k = Math.min(1, at - n);
      return dice.map(d => { const a = dice.frames[n][d.k], b = dice.frames[n + 1][d.k]; return { ...d, p: a.p.map((x, i) => x + (b.p[i] - x) * k), q: slerp(a.q, b.q, k) }; });
    }
    const k = smooth(Math.min(1, (ms - ROLL) / LINE));
    return dice.map(d => { const to = slot(d.side, d.i); return { ...d, p: d.end.p.map((x, i) => x + (to[i] - x) * k + (i === 2 ? .22 * Math.sin(k * Math.PI) : 0)), q: slerp(d.end.q, d.flat, k) }; });
  };
  const hop = k => dice.map(d => {
    const e = Math.max(0, Math.min(1, (k - d.wait) / (1 - .16))), up = e < .78 ? 4 * (e / .78) * (1 - e / .78) * d.high : .16 * Math.sin((e - .78) / .22 * Math.PI), r = Math.min(1, e / .78), spin = 2 * Math.PI;
    return { ...d, p: [d.p[0], d.p[1], HALF + up + .2 * Math.sin(r * Math.PI)], q: slerp(mul(about(d.axis, r * spin), d.q0), mul(about(d.axis, (r - 1) * spin), d.q1), smooth(r)), names: FLAT[0] };
  });
  const show = (extra = () => ({}), alpha = 1) => { if (mine === job && !gl.isContextLost()) paint(o, list.map(d => ({ scale: 1, alpha: 1, ring: 0, ...d, ...extra(d) })), alpha); };
  const later = (ms, step, end) => { const t0 = performance.now(), tick = now => { if (mine !== job) return; const k = Math.min(1, (now - t0) / ms); step(k); k < 1 ? requestAnimationFrame(tick) : end?.(); }; requestAnimationFrame(tick); };
  const wins = d => { const a = (o.attack.length ? o.attack : other)[d.i], b = (o.defend.length ? o.defend : other)[d.i]; return a === undefined || b === undefined ? null : (d.side === 0) === (a > b); };
  const judged = k => d => alone && !other.length ? {} : wins(d) === null ? { alpha: 1 - .3 * k } : wins(d) ? { ring: k } : { alpha: 1 - .38 * k, scale: 1 - .16 * k };
  return {
    // ms: how far, of the time given to the roll.
    step(ms, of) {
      if (mine !== job) return;
      if (dice.frames) {
        const t = ms / of * FULL; list = full(t);
        // Sounds go with the bounces. Those that come too close together are heard as one.
        let loud = 0, knock = false; while (heard < dice.hits.length && dice.hits[heard].at <= t) { const h = dice.hits[heard++]; if (h.force > loud) { loud = h.force; knock = !!h.knock; } }
        if (loud && t - played > 38) { played = t; o.hit?.(loud, knock); }
      } else { list = hop(ms / of); if (!heard && ms / of > .78) { heard = 1; o.hit?.(.55, false); } }
      show();
    },
    // against: for a phone, the numbers of the other player, once they are known.
    verdict(against = []) { if (!list) return; other = against; list = dice.frames ? full(FULL) : hop(1); lying = list; later(200, k => show(judged(k))); },
    // The dice already lying in their places, without a throw.
    settle() { if (dice.frames) heard = 1e9; list = dice.frames ? full(FULL) : hop(1); },
    leave(wait = 900) { if (!list) return; later(wait, () => {}, () => later(380, k => show(judged(1), 1 - k), clear)); },
  };
}
// Each player's dice: the body and the pips.
export const COLOURS = [{ paint: '#d3242b', pip: '#fff6e4' }, { paint: '#2a68cc', pip: '#fff6e4' }, { paint: '#f3ecdc', pip: '#33261a' }, { paint: '#1f8a50', pip: '#fff6e4' }];
// The same dice in any box of a page, without the map. A page shows one group of dice at a time.
const inBox = (box, o) => {
  const w = box.clientWidth, h = box.clientHeight, pairs = Math.max(o.attack.length, o.defend.length), rows = o.attack.length && o.defend.length ? 2 : 1;
  return cast({ host: box, x: w / 2, y: h / 2, wide: w, high: h, size: Math.min(72, w / (pairs * 1.5 + .6), h / (rows * 1.7 + .5)), from: { x: 0, y: 1 }, ...o });
};
// One player's dice, thrown from the bottom of the box. values: highest first; side: 0 red, 1 blue, 2 white.
// ms: how long; defending: these are the defender's dice, which win when the numbers are equal; against: the other player's numbers, if they are known already; hit(force, knock): for the sounds.
// Resolves when they lie still, with { verdict(against), leave(wait) }, or with null when the device cannot draw them.
export function throwDice(box, values, side, { ms = FULL, against = [], defending = false, ...more } = {}) {
  const c = inBox(box, { attack: defending ? [] : values, defend: defending ? values : [], colours: [COLOURS[side], COLOURS[side]], ...more }); if (!c) return Promise.resolve(null);
  const mine = job, t0 = performance.now();
  return new Promise(done => { const tick = now => { if (mine !== job) return done(null); const t = Math.min(ms, now - t0); c.step(t, ms); if (t < ms) return requestAnimationFrame(tick); c.verdict(against); done(c); }; requestAnimationFrame(tick); });
}
// The same throw, but the dice roll off the far edge of the box: on a phone at a table, they go on to the iPad.
// Resolves when the last one is gone, with true, or with null as above.
export function sendDice(box, values, side, { ms = 850, hit } = {}) {
  if (!ready()) return Promise.resolve(null);
  const mine = take(), w = box.clientWidth, h = box.clientHeight, size = Math.min(72, w / (values.length * 1.5 + .6)), long = h / size / SIN, random = Math.random, any = n => (random() - .5) * n;
  const o = { host: box, x: w / 2, y: h / 2, wide: w, high: h, size, turn: 0, colours: COLOURS.map(k => ({ paint: rgb(k.paint), pip: rgb(k.pip) })) }; fit(o);
  const speed = (long + 4) / (ms / 1000) * 1.12, dice = values.map((_, i) => ({ p: [(i - (values.length - 1) / 2) * 1.35 + any(.2), -long / 2 - 1 - random() * .7, 1.4 + random() * .8], v: [any(1.2), speed * (1 + any(.12)), any(1.5)], q: unit([any(2), any(2), any(2), any(2)]), w: [-9 - random() * 8, any(5), any(8)] }));
  const { frames, hits } = simulate(dice, ms * 1.5, random), t0 = performance.now(); let heard = 0, played = -99;
  return new Promise(done => { const tick = now => {
    if (mine !== job) return done(null);
    const t = Math.max(0, now - t0), n = Math.min(frames.length - 1, Math.floor(t / 1000 / STEP / 2)), list = frames[n].map(d => ({ ...d, side, names: FLAT[0], scale: 1, alpha: 1 }));
    while (heard < hits.length && hits[heard].at <= t) { const x = hits[heard++]; if (t - played > 38) { played = t; hit?.(x.force, !!x.knock); } }
    paint(o, list); if (n < frames.length - 1 && list.some(d => d.p[1] < long / 2 + 1.6)) return requestAnimationFrame(tick);
    clear(); done(true);
  }; requestAnimationFrame(tick); });
}
// Both players' dice lying in pairs, the winners framed in gold. turn: which way they face, in radians. false when the device cannot draw them.
export function showDice(box, attack, defend, attacker, defender, more = {}) {
  const c = inBox(box, { attack, defend, colours: [COLOURS[attacker], COLOURS[defender]], ...more }); if (!c) return false;
  c.settle(); c.verdict(); return true;
}
export function clear() { job++; lying = []; if (canvas) canvas.style.visibility = 'hidden'; }
