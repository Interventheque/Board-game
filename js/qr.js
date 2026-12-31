// A small QR code for the invitation of a table game: bytes, correction level L, versions 1 to 5
// (up to 106 characters). Returns an SVG, or '' when the text is too long.
const DATA = [19, 34, 55, 80, 108], CHECK = [7, 10, 15, 20, 26];
const EXP = [], LOG = [];
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x = x << 1 ^ (x > 127 ? 285 : 0); }
const times = (a, b) => a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0;
function correction(data, n) {
  let g = [1];
  for (let i = 0; i < n; i++) { const next = [...g, 0]; g.forEach((c, k) => { next[k + 1] ^= times(c, EXP[i]); }); g = next; }
  const rest = [...data, ...Array(n).fill(0)];
  for (let i = 0; i < data.length; i++) { const f = rest[i]; if (f) g.forEach((c, k) => { rest[i + k] ^= times(c, f); }); }
  return rest.slice(data.length);
}
export function modules(text) {
  const bytes = [...new TextEncoder().encode(text)], v = DATA.findIndex(n => bytes.length <= n - 2);
  if (v < 0) return null;
  const bits = []; const put = (value, n) => { for (let i = n - 1; i >= 0; i--) bits.push(value >> i & 1); };
  put(4, 4); put(bytes.length, 8); bytes.forEach(b => put(b, 8)); put(0, Math.min(4, DATA[v] * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let i = 0; data.length < DATA[v]; i++) data.push(i % 2 ? 17 : 236);
  const stream = [...data, ...correction(data, CHECK[v])].flatMap(b => Array.from({ length: 8 }, (_, i) => b >> 7 - i & 1));
  const size = 21 + v * 4, grid = Array.from({ length: size }, () => Array(size).fill(null));
  const square = (cx, cy, r, dark) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (grid[cy + y]?.[cx + x] !== undefined) grid[cy + y][cx + x] = dark(Math.max(Math.abs(x), Math.abs(y))) ? 1 : 0; };
  for (const [x, y] of [[3, 3], [size - 4, 3], [3, size - 4]]) square(x, y, 4, d => d !== 2 && d !== 4);
  if (v) square(size - 7, size - 7, 2, d => d !== 1);
  for (let i = 8; i < size - 8; i++) grid[6][i] = grid[i][6] = 1 - i % 2;
  // Level L with mask 0, as the standard writes them, twice.
  const format = [1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 0, 0, 1, 0, 0];
  const first = [[0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8], [7, 8], [8, 8], [8, 7], [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0]];
  format.forEach((b, i) => { const [x, y] = first[i]; grid[y][x] = b; if (i < 7) grid[size - 1 - i][8] = b; else grid[8][size - 15 + i] = b; });
  grid[size - 8][8] = 1;
  let n = 0;
  for (let right = size - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right--;
    for (let k = 0; k < size; k++) for (const x of [right, right - 1]) { const y = up ? size - 1 - k : k; if (grid[y][x] === null) grid[y][x] = (stream[n++] ?? 0) ^ ((x + y) % 2 ? 0 : 1); }
  }
  return grid;
}
export function qr(text) {
  const grid = modules(text); if (!grid) return '';
  const path = grid.flatMap((row, y) => row.map((on, x) => on ? `M${x} ${y}h1v1h-1z` : '')).join('');
  return `<svg class="qr" viewBox="-4 -4 ${grid.length + 8} ${grid.length + 8}" role="img" aria-label="Code QR de l’invitation" shape-rendering="crispEdges"><path fill="#fff" d="M-4-4h${grid.length + 8}v${grid.length + 8}h-${grid.length + 8}z"/><path d="${path}"/></svg>`;
}
