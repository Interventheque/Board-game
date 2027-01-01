// Coloured glass pieces and a pale board, drawn by the browser pixel by pixel: nothing to sculpt or download.
// Sizes are in real screen pixels (css pixels × devicePixelRatio).
const L = (v => v.map(a => a / Math.hypot(...v)))([-.5, -.62, .72]), H = (v => v.map(a => a / Math.hypot(...v)))([L[0], L[1], L[2] + 1]);
const TO = Uint8ClampedArray.from({ length: 4097 }, (_, i) => Math.round(255 * (i / 4096) ** (1 / 2.2)));
const byte = v => TO[v <= 0 ? 0 : v >= 1 ? 4096 : v * 4096 | 0], rgb = hex => [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
const sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

// dist(x, y): how far inside the piece, negative outside. joint(x, y): a groove between two squares. C: the size of the light on each square.
function body(w, h, colour, u, C, dist, joint, spot = 1) {
  const canvas = sheet(w, h), g = canvas.getContext('2d'), image = g.createImageData(w, h), out = image.data, col = rgb(colour), pale = col.map(c => c ** .6), R = 17 * u;
  const height = (x, y) => { const d = dist(x, y); if (d <= 0) return 0; const t = Math.min(1, (d + .6) / R); return R * .8 * Math.sqrt(1 - (1 - t) ** 2) - joint(x, y, d); };
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    const px = x + .5, py = y + .5, d = dist(px, py); if (d <= -.5) continue;
    const gx = (height(px + 1, py) - height(px - 1, py)) / 2, gy = (height(px, py + 1) - height(px, py - 1)) / 2, k = 1 / Math.sqrt(gx * gx + gy * gy + 1);
    const nx = -gx * k, ny = -gy * k, light = Math.max(0, nx * L[0] + ny * L[1] + k * L[2]) / L[2], s = Math.max(0, nx * H[0] + ny * H[1] + k * H[2]) ** 60;
    const fx = px % C / C, fy = py % C / C, glow = (.72 + .62 * ((fx + fy) / 2) ** 1.6) * (.45 + .55 * light) - .25 * Math.exp(-Math.max(d, 0) / (7 * u));
    const far = Math.max(0, -(nx * L[0] + ny * L[1])) * .9, shine = .55 * s + .5 * s ** 5 + .3 * spot * Math.exp(-(((fx - .27) / .13) ** 2) - ((fy - .22) / .055) ** 2);
    for (let c = 0; c < 3; c++) out[i + c] = byte(col[c] * glow + pale[c] * far + shine);
    out[i + 3] = 255 * Math.min(1, d + .5);
  }
  g.putImageData(image, 0, 0); return canvas;
}
// Adds the shadow. lift: 0 on the board, 1 held above it.
function shaded(canvas, colour, u, lift) {
  const pad = Math.ceil((12 + 30 * lift) * u), all = sheet(canvas.width + 2 * pad, canvas.height + 2 * pad), g = all.getContext('2d'), dark = rgb(colour).map(c => Math.round(255 * c ** (1 / 2.2) * .38));
  g.shadowColor = `rgba(${dark},${lift ? .5 : .7})`; g.shadowBlur = (8 + 22 * lift) * u; g.shadowOffsetX = (4 + 9 * lift) * u; g.shadowOffsetY = (5 + 12 * lift) * u;
  g.drawImage(canvas, pad, pad); return { canvas: all, pad };
}
// A piece made of squares [[x, y], …] of side C. Draw the canvas `pad` pixels up and left of its first square.
export function piece(cells, colour, C, lift = 0) {
  const u = C / 76, gap = 1.6 * u, r = 8 * u, has = new Set(cells.map(([x, y]) => x + ',' + y)), W = 1 + Math.max(...cells.map(c => c[0])), T = 1 + Math.max(...cells.map(c => c[1]));
  const grid = Array.from({ length: T + 2 }, (_, y) => Array.from({ length: W + 2 }, (_, x) => has.has(`${x - 1},${y - 1}`))), is = (x, y) => grid[y + 1]?.[x + 1] ?? false;
  const dist = (x, y) => {
    const cx = Math.floor(x / C), cy = Math.floor(y / C); if (!is(cx, cy)) return -9;
    const a = x - cx * C, b = y - cy * C, sx = a < C / 2 ? -1 : 1, sy = b < C / 2 ? -1 : 1, p = Math.min(a, C - a), q = Math.min(b, C - b), openX = !is(cx + sx, cy), openY = !is(cx, cy + sy);
    if (openX && openY) return p - gap < r && q - gap < r ? r - Math.hypot(r - p + gap, r - q + gap) : Math.min(p, q) - gap;
    let d = openX ? p - gap : openY ? q - gap : is(cx + sx, cy + sy) ? C : Math.hypot(p, q) - gap;
    if (!is(cx - sx, cy)) d = Math.min(d, C - p - gap); if (!is(cx, cy - sy)) d = Math.min(d, C - q - gap); return d;
  };
  const joint = (x, y, d) => {
    const cx = Math.floor(x / C), cy = Math.floor(y / C), a = x - cx * C, b = y - cy * C, p = Math.min(a, C - a), q = Math.min(b, C - b), deep = 3.4 * u * Math.min(1, d / (11 * u));
    return (is(cx + (a < C / 2 ? -1 : 1), cy) && p < 9 * u ? deep * Math.exp(-((p / (2.6 * u)) ** 2)) : 0) + (is(cx, cy + (b < C / 2 ? -1 : 1)) && q < 9 * u ? deep * Math.exp(-((q / (2.6 * u)) ** 2)) : 0);
  };
  return shaded(body(W * C, T * C, colour, u, C, dist, joint), colour, u, lift);
}
// A single bar or tile of any size with rounded corners. C: the side of a square of the board, which sets the scale of the light. spot: 0 without the patch of light, for a tile with text.
export function slab(w, h, colour, C, { radius = 8 * C / 76, lift = 0, spot = 1 } = {}) {
  const u = C / 76, dist = (x, y) => { const p = Math.min(x, w - x), q = Math.min(y, h - y); return p < radius && q < radius ? radius - Math.hypot(radius - p, radius - q) : Math.min(p, q); };
  return shaded(body(w, h, colour, u, Math.max(w, h), dist, () => 0, spot), colour, u, lift);
}
// The board: size × size hollow squares of side C inside a frame of width M. gap: the wall between squares, for a game that plays in the grooves.
export function board(size, C, M, { gap = Math.max(2, Math.round(C / 26)), cell = '#e6eaee', ridge = '#fbfcfd', frame = '#28323d' } = {}) {
  const S = size * C + 2 * M, canvas = sheet(S, S), g = canvas.getContext('2d'), e = Math.max(1, Math.round(C / 38));
  const edge = g.createLinearGradient(0, 0, S, S); edge.addColorStop(0, '#3a4653'); edge.addColorStop(.5, frame); edge.addColorStop(1, '#1d252e');
  g.fillStyle = edge; g.fillRect(0, 0, S, S); g.fillStyle = '#ffffff24'; g.fillRect(0, 0, S, e); g.fillRect(0, 0, e, S);
  g.fillStyle = '#0d1319'; g.fillRect(M - 2 * e, M - 2 * e, S - 2 * M + 4 * e, S - 2 * M + 4 * e); g.fillStyle = ridge; g.fillRect(M, M, S - 2 * M, S - 2 * M);
  const a = Math.floor(gap / 2), side = C - gap;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const X = M + x * C + a, Y = M + y * C + a;
    g.fillStyle = cell; g.fillRect(X, Y, side, side); g.fillStyle = '#a9b3bd'; g.fillRect(X, Y, side, e); g.fillRect(X, Y, e, side); g.fillStyle = '#c9d0d7'; g.fillRect(X + e, Y + e, side - e, e); g.fillRect(X + e, Y + e, e, side - e); g.fillStyle = '#fff'; g.fillRect(X, Y + side - e, side, e); g.fillRect(X + side - e, Y, e, side);
  }
  for (const [x, y, w, h, X, Y] of [[M, M, S - 2 * M, 14 * e, 0, 1], [M, M, 14 * e, S - 2 * M, 1, 0]]) { const s = g.createLinearGradient(x, y, x + X * w, y + Y * h); s.addColorStop(0, '#1b232c70'); s.addColorStop(1, '#1b232c00'); g.fillStyle = s; g.fillRect(x, y, w, h); }
  return canvas;
}
// A round token of diameter D, with a groove inside its rim.
export function disc(D, colour, C, lift = 0) {
  const u = C / 76, r = D / 2, dist = (x, y) => r - Math.hypot(x - r, y - r);
  return shaded(body(D, D, colour, u, D, dist, (x, y, d) => 2.6 * u * Math.exp(-(((d - r * .42) / (2.4 * u)) ** 2))), colour, u, lift);
}
