// Les sons, calculés sur place : carte, wagon posé, sifflet à vapeur, petite fanfare. Seul l'iPad en joue.
// La musique est jouée par l'orchestre de Conquête (js/music.js), sur un air écrit pour ce jeu. Elle est éteinte au départ.
import { musician, TUNES } from '../../js/music.js';
const lire = k => { try { return localStorage.getItem(k); } catch { return null; } }, noter = (k, x) => { try { localStorage.setItem(k, x); } catch {} };
let ctx = null, sortie = null, actif = lire('trains-son') !== 'non', musique = lire('trains-musique') === 'oui', ecran = false, muettes = new Set((lire('trains-sons-muets') ?? '').split(',').filter(Boolean));
// Les familles qu'on peut éteindre une à une : [titre, ce qu'on entend, un exemple, les sons].
export const FAMILLES = {
  cartes: ['Cartes', 'Cartes prises, choix touchés', 'carte', ['carte', 'choix']],
  trains: ['Trains', 'Wagons posés, sifflet, locomotive qui avance', 'sifflet', ['wagon', 'sifflet', 'roule']],
  annonces: ['Annonces', 'Trajets, dernier tour, victoire', 'trajet', ['trajet', 'cloche', 'fin']],
};
const mes = l => l.join(' ').trim().split(/\s+/).map(x => { const [n, d] = x.split(':'); return [n === '-' ? null : +n, +d]; });
// « Le train du soir » : une valse lente en ré, guitare et flûte, composée pour ce jeu.
TUNES.trains = {
  note: n => 293.7 * 2 ** (([0, 2, 4, 5, 7, 9, 11][((n % 7) + 7) % 7] + 12 * Math.floor(n / 7)) / 12), beat: .56, bar: 3, half: 2, octave: 7, rest: .3, echo: .5,
  string: { soft: .26, ring: 2.8, pick: .24, open: 2600 }, flute: { parts: [.2, .07, .02, .01], level: .048, shake: 9 },
  parts: {
    A: mes(['4:1.5 5:.5 4:1', '3:1 5:2', '4:1.5 3:.5 2:1', '1:3', '2:1.5 3:.5 4:1', '7:2 5:1', '5:1 4:1 3:1', '4:2 -:1']),
    Z: mes(['4:1.5 5:.5 4:1', '3:1 5:2', '4:1.5 3:.5 2:1', '1:3', '2:1.5 3:.5 4:1', '7:2 5:1', '4:1 3:1 1:1', '0:2 -:1']),
    B: mes(['7:1 8:1 9:1', '9:2 7:1', '8:1 6:1 4:1', '5:2 -:1', '5:1 7:1 5:1', '4:2 2:1', '3:1 2:1 1:1', '0:2 -:1']),
  },
  roots: { I: [-7, -4, -7, -3], A: [-7, -4, -7, -3, -7, -9, -4, -3], Z: [-7, -4, -7, -3, -7, -9, -3, -7], B: [-4, -7, -3, -9, -4, -7, -3, -7] },
  strum: [0, 4, 7, 9, 7, 4],
  form: [['I'], ['A', 'A', 'flute'], ['Z', 'Z', 'flute'], ['B', 'B', 'flute'], ['I'], ['A', 'A', 'strings'], ['Z', 'Z', 'strings'], ['B', 'B', 'flute'], ['Z', 'Z', 'flute'], ['I']],
};
const orchestre = musician(), air = () => { if (ctx) orchestre.play(ctx, sortie, actif && musique && ecran ? 'trains' : null); };
export const sonActif = () => actif, musiqueActive = () => musique, familleActive = k => !muettes.has(k);
export function reglerSon(oui) { actif = oui; noter('trains-son', oui ? 'oui' : 'non'); air(); }
export function reglerMusique(oui) { musique = oui; noter('trains-musique', oui ? 'oui' : 'non'); air(); }
export function reglerFamille(k, oui) { oui ? muettes.delete(k) : muettes.add(k); noter('trains-sons-muets', [...muettes].join()); if (oui) jouerSon(FAMILLES[k][2]); }
// La musique joue seulement pendant une partie, sur l'iPad.
export function enPartie(oui) { ecran = oui; air(); }
export function reveiller() {
  try {
    if (!ctx) { try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {} ctx = new (window.AudioContext ?? window.webkitAudioContext)(); sortie = ctx.createGain(); sortie.connect(ctx.destination); }
    if (ctx.state !== 'running') ctx.resume().then(air).catch(() => {}); else air();
  } catch {}
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (ctx) (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {}); });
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
  roule: () => souffle(0, .09, { f: 620, q: 1.2, fort: .16 }),
  sifflet: () => { for (const f of [440, 554, 659]) { note(f, 0, .34, { type: 'triangle', fort: .045, attaque: .05 }); note(f, .4, .75, { type: 'triangle', fort: .05, vers: f * .97, attaque: .06 }); } souffle(0, 1, { f: 2600, fort: .05 }); },
  trajet: () => [523, 659, 784].forEach((f, i) => note(f, i * .07, .22, { type: 'triangle', fort: .07 })),
  cloche: () => [0, .28, .56].forEach(t => { note(880, t, .6, { fort: .1 }); note(1760, t, .35, { fort: .04 }); }),
  fin: () => [[392, 0], [523, .16], [659, .32], [784, .48], [659, .7], [784, .84], [1047, 1.02]].forEach(([f, t], i) => { note(f, t, i === 6 ? 1.2 : .3, { type: 'triangle', fort: .11 }); note(f / 2, t, i === 6 ? 1.2 : .3, { fort: .07 }); }),
};
const FAMILLE = Object.fromEntries(Object.entries(FAMILLES).flatMap(([k, [, , , l]]) => l.map(n => [n, k])));
export function jouerSon(n) {
  if (!actif || muettes.has(FAMILLE[n]) || !ctx || ctx.state !== 'running') return;
  try { SONS[n]?.(); if (FAMILLE[n] === 'annonces' || n === 'sifflet') orchestre.duck(ctx, n === 'fin' ? 5 : 2); } catch {}   // la musique recule un peu
}
