// Les sons, calculés sur place : carte, wagon posé, sifflet à vapeur, petite fanfare. Seul l'iPad en joue.
let ctx = null, actif = true;
try { actif = localStorage.getItem('trains-son') !== 'non'; } catch {}
export const sonActif = () => actif;
export function reglerSon(oui) { actif = oui; try { localStorage.setItem('trains-son', oui ? 'oui' : 'non'); } catch {} }
export function reveiller() { try { ctx ??= new (window.AudioContext ?? window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch {} }
function note(f, quand, duree, { type = 'sine', fort = .12, vers = f, attaque = .01 } = {}) {
  const t = ctx.currentTime + quand, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(vers, t + duree);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(fort, t + attaque); g.gain.exponentialRampToValueAtTime(.0004, t + duree); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + duree + .05);
}
function souffle(quand, duree, { f = 2000, q = .8, fort = .2 } = {}) {
  const t = ctx.currentTime + quand, n = Math.ceil(ctx.sampleRate * duree), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = ctx.createBufferSource(), p = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; p.type = 'bandpass'; p.frequency.value = f; p.Q.value = q; g.gain.value = fort; s.connect(p).connect(g).connect(ctx.destination); s.start(t);
}
const SONS = {
  carte: () => souffle(0, .13, { f: 3200, fort: .35 }),
  choix: () => note(620, 0, .09, { type: 'triangle', fort: .07 }),
  wagon: () => { souffle(0, .07, { f: 900, q: 2, fort: .5 }); note(190, 0, .11, { type: 'triangle', fort: .2, vers: 120 }); },
  sifflet: () => { for (const f of [440, 554, 659]) { note(f, 0, .34, { type: 'triangle', fort: .045, attaque: .05 }); note(f, .4, .75, { type: 'triangle', fort: .05, vers: f * .97, attaque: .06 }); } souffle(0, 1, { f: 2600, fort: .05 }); },
  trajet: () => [523, 659, 784].forEach((f, i) => note(f, i * .07, .22, { type: 'triangle', fort: .07 })),
  cloche: () => [0, .28, .56].forEach(t => { note(880, t, .6, { fort: .1 }); note(1760, t, .35, { fort: .04 }); }),
  fin: () => [[392, 0], [523, .16], [659, .32], [784, .48], [659, .7], [784, .84], [1047, 1.02]].forEach(([f, t], i) => { note(f, t, i === 6 ? 1.2 : .3, { type: 'triangle', fort: .11 }); note(f / 2, t, i === 6 ? 1.2 : .3, { fort: .07 }); }),
};
export function jouerSon(n) { if (!actif || !ctx || ctx.state !== 'running') return; try { SONS[n]?.(); } catch {} }
