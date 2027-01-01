// Fait jouer les robots de « Trains du Canada » entre eux : node tools/trains-tournoi.mjs [parties] [w=wagons] [places...]
//   node tools/trains-tournoi.mjs 400 w=24 difficile moyen facile
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import * as G from '../trains/js/regles.js'; import { decider, NIVEAUX } from '../trains/js/robots.js';
const hasard = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export function partie(niveaux, graine, w) {
  const r = hasard(graine); let s = G.nouvelle(niveaux.length, r, w), n = 0;
  while (s.phase !== 'fin' && ++n < 4000) { const j = s.phase === 'choix' ? s.J.findIndex(x => x.offre.length) : s.tour, k = niveaux[j]; s = G.jouer(s, j, decider(G.vue(s, j), j, typeof k === 'string' ? k : '', r, typeof k === 'string' ? undefined : k), r).s; }
  if (s.phase !== 'fin') throw Error('sans fin ' + graine); return s;
}
export function lot(niveaux, n, g0, w) {
  const R = niveaux.map(() => ({ v: 0, pts: 0, ok: 0, t: 0 })), tours = []; let t = 0, coups = 0;
  for (let k = 0; k < n; k++) {
    const rot = k % niveaux.length, t0 = performance.now(), s = partie(niveaux.map((_, i) => niveaux[(i + rot) % niveaux.length]), g0 + k, w); t += performance.now() - t0; coups += s.coups; tours.push(s.coups / s.nb);
    s.score.J.forEach((x, j) => { const q = R[(j + rot) % niveaux.length]; q.pts += x.total; q.ok += x.ok; q.t += x.t.length; if (s.score.gagnants.includes(j)) q.v += 1 / s.score.gagnants.length; });
  }
  return { R, tours, t, coups, n };
}
if (!isMainThread && Array.isArray(workerData)) parentPort.postMessage(lot(...workerData));
else if (isMainThread && process.argv[1]?.endsWith('trains-tournoi.mjs')) {
  const n = +(process.argv[2] ?? 400), q = process.argv.slice(3).filter(x => !x.startsWith('w=')), w = +(process.argv.find(x => x.startsWith('w='))?.slice(2) ?? 32);
  for (const niv of q.length ? [q] : [['difficile', 'moyen', 'moyen'], ['moyen', 'facile', 'facile'], ['difficile', 'facile', 'facile'], ['difficile', 'moyen', 'facile'], ['difficile', 'moyen'], ['moyen', 'facile'], ['difficile', 'moyen', 'moyen', 'moyen'], ['moyen', 'moyen', 'moyen'], ['moyen', 'moyen', 'moyen', 'moyen']]) {
    const A = await Promise.all([0, 1, 2, 3].map(k => new Promise((ok, no) => { const W = new Worker(new URL(import.meta.url), { workerData: [niv, Math.ceil(n / 4), 1e6 * k + 7, w] }); W.on('message', ok); W.on('error', no); })));
    const N = A.reduce((x, a) => x + a.n, 0), T = A.flatMap(a => a.tours).sort((a, b) => a - b);
    console.log(niv.map((k, i) => { const s = f => A.reduce((x, a) => x + a.R[i][f], 0); return `${k} ${(100 * s('v') / N).toFixed(0)} % (${(s('pts') / N).toFixed(0)} pts, ${(100 * s('ok') / s('t')).toFixed(0)} % de ${(s('t') / N).toFixed(1)} trajets)`; }).join(' | '), '; tours', T[T.length >> 1], '; ms par coup', (A.reduce((x, a) => x + a.t, 0) / A.reduce((x, a) => x + a.coups, 0)).toFixed(2));
  }
}
