// The cloud browser has no WebGL. This stands in for it in the bench: it takes the same calls as js/dice.js makes, and draws the dice with the same sums, in plain JavaScript. Slow, for still pictures only.
const star = (x, y) => { const a = [.809017, -.587785], b = [-.809017, -.587785], r = .33, f = .46; x = Math.abs(x); let d = 2 * Math.max(a[0] * x + a[1] * y, 0); x -= d * a[0]; y -= d * a[1]; d = 2 * Math.max(b[0] * x + b[1] * y, 0); x -= d * b[0]; y -= d * b[1]; x = Math.abs(x); y -= r; const e = [-f * a[1], f * a[0] - 1], h = Math.max(0, Math.min(r, (x * e[0] + y * e[1]) / (e[0] ** 2 + e[1] ** 2))); return Math.hypot(x - e[0] * h, y - e[1] * h) * Math.sign(y * e[0] - x * e[1]); };
const g = .235, PIPS = [[0, 0], [-g, g], [g, -g], [g, g], [-g, -g], [-g, 0], [g, 0]], on = (i, n) => i === 0 ? n % 2 === 1 : i < 3 ? n > 1 : i < 5 ? n > 3 : n === 6;
export function fakeGL(canvas) {
  const c = canvas.getContext('2d'), u = {}, bufs = []; let program, bound = {}, depth, W, H, pixels;
  const gl = { calls: 0, ARRAY_BUFFER: 1, ELEMENT_ARRAY_BUFFER: 2, LINK_STATUS: 1, isContextLost: () => false, createProgram: () => ({ text: '' }), createShader: () => ({}), shaderSource: (s, t) => { s.text = t; }, attachShader: (p, s) => { p.text += s.text; }, getProgramParameter: () => true, getUniformLocation: (p, k) => k,
    useProgram: p => { program = p; }, createBuffer: () => ({}), bindBuffer: (t, b) => { bound[t] = b; }, bufferData: (t, d) => { bound[t].d = d; bufs.push(d); },
    clear: () => { W = canvas.width; H = canvas.height; c.clearRect(0, 0, W, H); depth = new Float32Array(W * H).fill(1e9); pixels = c.createImageData(W, H); }, drawArrays() {},
    drawElements(_, count) {
      const P = bufs[0], I = bufs[1], m = u.lie, lie = v => [0, 1, 2].map(i => m[i] * v[0] + m[3 + i] * v[1] + m[6 + i] * v[2]), starred = program.text.includes('starry'), [vx, vy, cs, sn] = u.view, eye = u.eye;
      const V = []; for (let i = 0; i < P.length; i += 6) { const l = [P[i], P[i + 1], P[i + 2]], w = lie(l).map((x, k) => x * u.size + u.pos[k]), near = w[2] * eye[0] - w[1] * eye[1], s = 1 / (1 - near / eye[2]), x = w[0] * s, y = (w[1] * eye[0] + w[2] * eye[1]) * s, X = (cs * x - sn * y) * vx, Y = (sn * x + cs * y) * vy; V.push({ l, n: [P[i + 3], P[i + 4], P[i + 5]], x: (X + 1) / 2 * W, y: (1 - Y) / 2 * H, z: -near * .04 }); }
      for (let t = 0; t < count; t += 3) {
        const [a, b, d] = [V[I[t]], V[I[t + 1]], V[I[t + 2]]], area = (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x); if (area >= 0) continue;
        for (let y = Math.max(0, Math.floor(Math.min(a.y, b.y, d.y))); y <= Math.min(H - 1, Math.max(a.y, b.y, d.y)); y++) for (let x = Math.max(0, Math.floor(Math.min(a.x, b.x, d.x))); x <= Math.min(W - 1, Math.max(a.x, b.x, d.x)); x++) {
          const q = x + .5, r = y + .5, k1 = ((q - a.x) * (d.y - a.y) - (r - a.y) * (d.x - a.x)) / area, k2 = ((b.x - a.x) * (r - a.y) - (b.y - a.y) * (q - a.x)) / area, k0 = 1 - k1 - k2; if (k0 < 0 || k1 < 0 || k2 < 0) continue;
          const z = a.z * k0 + b.z * k1 + d.z * k2, at = y * W + x; if (z >= depth[at]) continue; depth[at] = z;
          const l = a.l.map((_, i) => a.l[i] * k0 + b.l[i] * k1 + d.l[i] * k2), n = lie(a.n.map((_, i) => a.n[i] * k0 + b.n[i] * k1 + d.n[i] * k2)), s = l.map(Math.abs);
          let k, p; if (s[2] > s[0] && s[2] > s[1]) { k = l[2] > 0 ? 1 : 6; p = [l[0], l[1]]; } else if (s[1] > s[0]) { k = l[1] > 0 ? 2 : 5; p = [l[0], l[2]]; } else { k = l[0] > 0 ? 3 : 4; p = [l[1], l[2]]; }
          const pip = starred && k === 1 ? star(...p) < 0 : PIPS.some((c, i) => on(i, k) && Math.hypot(p[0] - c[0], p[1] - c[1]) < (k === 1 ? .115 : .088));
          const lit = Math.max(0, n.reduce((t, x, i) => t + x * u.light[i], 0)), sky = .5 + .5 * n[2]; [0, 1, 2].forEach(i => { const c = (pip ? u.pip : u.paint)[i] ** 2 * (1.55 * lit + .18 + .42 * sky); pixels.data[at * 4 + i] = 255 * Math.sqrt(c / (1 + .22 * c)); }); pixels.data[at * 4 + 3] = 255;
        }
      }
      c.putImageData(pixels, 0, 0);
    } };
  return new Proxy(gl, { get: (o, k) => k in o ? o[k] : /^uniform/.test(k) ? (name, ...v) => { u[name] = /v$/.test(k) ? v.at(-1) : v.length > 1 ? v : v[0]; } : () => ({}) });
}
