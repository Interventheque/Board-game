// Les sons : de vrais bruits de cartes, de bois et de vapeur (enregistres.js). S'ils manquent, des sons calculés les remplacent. Seul l'iPad en joue.
// La musique est jouée par l'orchestre de Conquête (js/music.js), sur un air écrit pour ce jeu. Elle est éteinte au départ.
import { musician, TUNES } from '../../js/music.js';
import { gain, level } from '../../js/volume.js';
const lire = k => { try { return localStorage.getItem(k); } catch { return null; } }, noter = (k, x) => { try { localStorage.setItem(k, x); } catch {} };
let ctx = null, sortie = null, ecran = false;
// Les volumes, de 0 à 100 (js/volume.js). Avant, chaque son était seulement allumé ou éteint : « oui », « non » et trains-sons-muets.
const garde = (k, d) => { const x = lire(k); return x === 'oui' ? 100 : x === 'non' ? 0 : level(x === null ? null : +x, d); };
let son = garde('trains-son', 100), musique = garde('trains-musique', 0);
// Les familles dont on règle le volume une à une : [titre, ce qu'on entend, un exemple, les sons].
export const FAMILLES = {
  cartes: ['Cartes', 'Cartes prises, lancées ou mélangées', 'glisse', ['glisse', 'tourne', 'eventail', 'melange', 'touche']],
  trains: ['Trains', 'Wagons de bois, sifflet, vapeur', 'toc', ['toc', 'tchou', 'sifflet', 'accroche']],
  annonces: ['Annonces', 'Cloche à votre tour, coup de tampon, victoire', 'tour', ['tour', 'cloche', 'tampon', 'froisse', 'pluie']],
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
const orchestre = musician(), air = () => { if (ctx) orchestre.play(ctx, sortie, son && musique && ecran ? 'trains' : null); };
const volumes = (() => { let v = null; try { v = JSON.parse(lire('trains-volumes')); } catch {} const m = (lire('trains-sons-muets') ?? '').split(','); return Object.fromEntries(Object.keys(FAMILLES).map(k => [k, level(v?.[k] ?? !m.includes(k))])); })();
const fondu = () => { if (sortie) sortie.gain.value = gain(son) * gain(musique); air(); };
export const volumeSon = () => son, volumeMusique = () => musique, volumeFamille = k => volumes[k];
export function reglerSon(v) { son = v; noter('trains-son', v); fondu(); jouerSon('glisse'); }
export function reglerMusique(v) { musique = v; noter('trains-musique', v); fondu(); }
export function reglerFamille(k, v) { volumes[k] = v; noter('trains-volumes', JSON.stringify(volumes)); jouerSon(FAMILLES[k][2]); }
// La musique joue seulement pendant une partie, sur l'iPad.
export function enPartie(oui) { ecran = oui; air(); }
export function reveiller() {
  try {
    if (!ctx) { try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {} ctx = new (window.AudioContext ?? window.webkitAudioContext)(); sortie = ctx.createGain(); sortie.gain.value = gain(son) * gain(musique); sortie.connect(ctx.destination); charger(); }
    if (ctx.state !== 'running') ctx.resume().then(air).catch(() => {}); else air();
  } catch {}
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (ctx) (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {}); });
function note(f, quand, duree, { type = 'sine', fort = .12, vers = f, attaque = .01 } = {}) {
  const t = ctx.currentTime + quand, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(vers, t + duree);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(fort * volume, t + attaque); g.gain.exponentialRampToValueAtTime(.0004 * volume, t + duree); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + duree + .05);
}
function souffle(quand, duree, { f = 2000, q = .8, fort = .2 } = {}) {
  const t = ctx.currentTime + quand, n = Math.ceil(ctx.sampleRate * duree), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = ctx.createBufferSource(), p = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; p.type = 'bandpass'; p.frequency.value = f; p.Q.value = q; g.gain.value = fort * volume; s.connect(p).connect(g).connect(ctx.destination); s.start(t);
}
// Les sons de secours, calculés sur place.
const toc = () => { souffle(0, .07, { f: 900, q: 2, fort: .5 }); note(190, 0, .11, { type: 'triangle', fort: .2, vers: 120 }); }, papier = () => souffle(0, .13, { f: 3200, fort: .35 }), ting = t => { note(880, t, .6, { fort: .07 }); note(1760, t, .35, { fort: .03 }); };
const SECOURS = {
  glisse: papier, tourne: papier, eventail: papier, melange: () => [0, .1, .2, .3, .4].forEach(t => souffle(t, .12, { f: 2800, fort: .2 })), touche: () => note(620, 0, .06, { type: 'triangle', fort: .05 }),
  toc, accroche: toc, tchou: () => [0, .15, .3, .45].forEach(t => souffle(t, .12, { f: 620, q: 1.2, fort: .16 })), tampon: toc, froisse: () => [0, .08, .17].forEach(t => souffle(t, .09, { f: 4200, fort: .2 })), pluie: papier,
  sifflet: () => { for (const f of [440, 554, 659]) { note(f, 0, .34, { type: 'triangle', fort: .045, attaque: .05 }); note(f, .4, .75, { type: 'triangle', fort: .05, vers: f * .97, attaque: .06 }); } souffle(0, 1, { f: 2600, fort: .05 }); },
  tour: () => ting(0), cloche: () => { ting(0); ting(.28); },
};
// Les enregistrements : deux à cinq versions des sons fréquents, jamais deux fois la même de suite, à peine plus haut ou plus bas chaque fois.
let table = null, voix = []; const tampons = new Map(), dernier = {}, VOIX = 3;
async function charger() {
  try {
    table = ctx.createDynamicsCompressor(); table.threshold.value = -9; table.ratio.value = 8; table.attack.value = .002; const g = ctx.createGain(); g.gain.value = 1.7; g.connect(table).connect(ctx.destination); table.entree = g;
    const { ENREGISTRES } = await import('./enregistres.js');
    for (const [n, l] of Object.entries(ENREGISTRES)) { const B = []; for (const x of l) { const o = Uint8Array.from(atob(x), c => c.charCodeAt(0)); B.push(await new Promise((ok, non) => ctx.decodeAudioData(o.buffer, ok, non))); } tampons.set(n, B); }
  } catch {}   // un vieux navigateur garde les sons calculés
}
function enregistre(n, { fort = 1, rapide = 1 } = {}) {
  const B = tampons.get(n); if (!B) return false; const t = ctx.currentTime; voix = voix.filter(x => x > t); if (voix.length >= VOIX && FAMILLE[n] !== 'annonces' && n !== 'sifflet') return true;   // jamais plus de trois à la fois
  let k = Math.floor(Math.random() * B.length); if (B.length > 1 && k === dernier[n]) k = (k + 1) % B.length; dernier[n] = k;
  const s = ctx.createBufferSource(), g = ctx.createGain(), net = FAMILLE[n] === 'annonces' || n === 'sifflet'; s.buffer = B[k]; s.playbackRate.value = rapide * (net ? 1 : .96 + Math.random() * .08); g.gain.value = volume * fort * (net ? 1 : .85 + Math.random() * .2); s.connect(g).connect(table.entree); s.start(); voix.push(t + Math.min(B[k].duration, .5)); return true;
}
const FAMILLE = Object.fromEntries(Object.entries(FAMILLES).flatMap(([k, [, , , l]]) => l.map(n => [n, k])));
let volume = 1;   // celui du son qu'on joue
export function jouerSon(n, o) {
  volume = gain(son) * gain(volumes[FAMILLE[n]]); if (!volume || !ctx || ctx.state !== 'running') return;
  try { if (!enregistre(n, o)) SECOURS[n]?.(); if (['cloche', 'sifflet'].includes(n)) orchestre.duck(ctx, 2); } catch {}   // la musique recule un peu
}
