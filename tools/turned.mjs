// Finds where each province name goes when the labels of the map face another side of the table,
// and writes js/turned.js or js/china/turned.js. Run it again when the map, a name or a shield moves:
//   node tools/turned.mjs rome|china|china-2
import { writeFileSync } from 'node:fs';
import { setWorld, W, PROVINCES, TABLE_SIGNS as SHIELD } from '../js/world.js';

const id = ['china', 'china-2'].includes(process.argv[2]) ? process.argv[2] : 'rome', map = id === 'rome' ? id : 'china'; setWorld(id);
const file = { rome: '../js/turned.js', china: '../js/china/turned.js', 'china-2': '../js/china/turned-2.js' }[id];

// Width of each name at 5.5 units, measured in the browser with getComputedTextLength().
const WIDTH = { china: [11.7,13.3,20.7,14.9,18.4,17.7,5.4,13.2,15.6,19.4,16.4,21.1,18.9,17.3,20.2,14.7,14.6,12.1,23.3,23.2,20,6,16.8,23.2,20.5,18.6,16.4,22.1,16.9,14,19.4,13.4,16.6],
  rome: [21.4, 16.4, 28.2, 22.2, 28.3, 20.5, 20.7, 16.8, 30.8, 20.6, 13, 32.9, 13.6, 18.9, 14.7, 21.4, 21, 12.6, 16, 24.5, 16.3, 16.7, 11.8, 16.2, 25.9, 11.4, 15.7, 26.2, 19.7, 11.7, 26.2, 21.7, 21] }[map];
const { x, y, w, h } = W.table, EDGE = [x, y, x + w, y + h];
const N = PROVINCES.length;
// Everything turns together, so the search happens as the reader sees it: there, names, tokens and
// shields all stand upright, and only the edges of the screen are at an angle.
const turn = ({ x, y }, a) => { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); return { x: x * c - y * s, y: x * s + y * c }; };
const box = (p, i, { x, y, k }) => { const w = WIDTH[i] * k / 2 + .6; return [p.x + x - w, p.y + y - 4.5 * k, p.x + x + w, p.y + y + 1.7 * k]; };
const common = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
// How deep a name goes into a token: the widest one is the white diamond, the square has the corners.
function onToken(b, p) {
  const dx = Math.max(b[0] - p.x, 0, p.x - b[2]), dy = Math.max(b[1] - p.y, 0, p.y - b[3]);
  return Math.max(0, 10.7 - dx - dy, Math.min(7.8 - dx, 7.8 - dy));
}
const shieldBox = map === 'china' ? s => [s.x - 11.5, s.y - 5.2, s.x + 11.5, s.y + 6.4] : s => [s.x - 11, s.y - 8.5, s.x + 11, s.y + 10.2];
const outside = (b, a) => [[0, 1], [2, 1], [0, 3], [2, 3]].reduce((t, [i, j]) => { const q = turn({ x: b[i], y: b[j] }, a); return t + Math.max(0, EDGE[0] + 2 - q.x) + Math.max(0, EDGE[1] + 2 - q.y) + Math.max(0, q.x - EDGE[2] + 2) + Math.max(0, q.y - EDGE[3] + 2); }, 0);
function alone(i, a, c, b, tokens, shields) {
  let cost = 40 * outside(b, a);
  for (const p of tokens) cost += 90 * onToken(b, p);
  for (const s of shields) cost += 60 * common(b, shieldBox(s));
  return cost + (c.y > 0 ? Math.abs(c.y - 14.4) * 1.2 : 26 + Math.abs(c.y + 11) * 1.2) + Math.abs(c.x) * .9 + (1 - c.k) * 130;
}
const free = [];
for (const k of [1, .92, .85, .78]) for (let x = -19; x <= 19; x += 1) for (const y of [13.6, 14.4, 15.2, 16, 17, 18.5, 20, -9.4, -10.4, -11.4, -13]) free.push({ x, y, k });

function solve(a, tokens, shields) {
  const own = tokens.map((p, i) => free.map(c => { const b = box(p, i, c); return { ...c, b, cost: alone(i, a, c, b, tokens, shields) }; }).sort((p, q) => p.cost - q.cost).slice(0, 700));
  let best = null, seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let run = 0; run < 12; run++) {
    const at = own.map(l => l[run ? Math.floor(rnd() * 6) : 0]);
    for (let pass = 0; pass < 14; pass++) {
      let moved = false;
      for (let n = 0; n < N; n++) {
        const i = run ? Math.floor(rnd() * N) : n; let win = at[i], low = Infinity;
        for (const c of own[i]) { if (c.cost >= low) break; let cost = c.cost; for (let j = 0; j < N && cost < low; j++) if (j !== i) cost += 60 * common(c.b, at[j].b); if (cost < low) { low = cost; win = c; } }
        if (win !== at[i]) { at[i] = win; moved = true; }
      }
      if (!moved && !run) break;
    }
    let total = 0; at.forEach((c, i) => { total += c.cost; for (let j = 0; j < i; j++) total += 60 * common(c.b, at[j].b); });
    if (!best || total < best.total) best = { total, at };
  }
  return best.at;
}
const lines = [45, 90, 135, 180, 225, 270, 315].map(a => {
  const tokens = PROVINCES.map(p => turn(p, -a)), shields = SHIELD.map(([x, y]) => turn({ x, y }, -a)), at = solve(a, tokens, shields), bad = [];
  at.forEach((c, i) => {
    tokens.forEach((p, j) => onToken(c.b, p) > .05 && bad.push(`${PROVINCES[i].name} on the token of ${PROVINCES[j].name}`));
    at.forEach((d, j) => j < i && common(c.b, d.b) > .05 && bad.push(`${PROVINCES[i].name} on ${PROVINCES[j].name}`));
    shields.forEach((s, k) => common(c.b, shieldBox(s)) > .05 && bad.push(`${PROVINCES[i].name} on shield ${k}`));
    if (outside(c.b, a) > .05) bad.push(`${PROVINCES[i].name} at the edge`);
  });
  console.log(a, bad.length ? bad.join('; ') : 'nothing overlaps', '| above:', at.filter(c => c.y < 0).length, 'smaller:', at.filter(c => c.k < 1).length, 'shifted:', at.filter(c => Math.abs(c.x) > 4).length);
  return `  ${a}: ${JSON.stringify(at.map(c => [c.x, c.y, c.k]))},`;
});
writeFileSync(new URL(file, import.meta.url), `// Made by tools/turned.mjs. For each side of the table, where each name goes around its token,
// as its reader sees it: [right, down, size]. The angle is how far the label is turned.\nexport const TURNED = {\n${lines.join('\n')}\n};\n`);
