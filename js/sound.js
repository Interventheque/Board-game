// Sounds are made here by the browser's synthesizer, except the swords
// and the catapult, which are recordings.
// Browsers only allow sound after a touch, so the first touch turns it on.
import { RECORDINGS } from './recordings.js';

const recorded = {}, lastPick = {};
let ctx = null, out = null, on = true, noise = null;
const last = {};

export function setSound(value) { on = value; if (out) out.gain.value = on ? .8 : 0; }
function wake() {
  if (!on) return;
  const Audio = window.AudioContext || window.webkitAudioContext; if (!Audio) return;
  if (!ctx) {
    // 'ambient': the iPad's own music keeps playing, and its silent mode is respected.
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {}
    ctx = new Audio(); out = connect(ctx); loadRecordings(ctx);
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
if (typeof document !== 'undefined') {
  for (const e of ['pointerup', 'click', 'keydown']) document.addEventListener(e, wake, true);
  document.addEventListener('visibilitychange', () => { if (ctx) (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {}); });
}
function connect(c) {
  const gain = c.createGain(), limit = c.createDynamicsCompressor(); gain.gain.value = .8; gain.connect(limit); limit.connect(c.destination);
  noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return gain;
}

// Each recording starts at its first loud sample, so that the blow lands on time.
async function loadRecordings(c) {
  await Promise.all(Object.entries(RECORDINGS).map(async ([name, list]) => {
    const all = await Promise.all(list.map(async text => {
      try {
        const buffer = await c.decodeAudioData(Uint8Array.from(atob(text), x => x.charCodeAt(0)).buffer), d = buffer.getChannelData(0);
        let i = 0; while (i < d.length && Math.abs(d[i]) < .1) i++;
        return { buffer, start: Math.max(0, i / buffer.sampleRate - .004) };
      } catch { return null; }
    }));
    recorded[name] = all.filter(Boolean);
  }));
}
// Plays one of the recordings of that name, never the same one twice in a row, a little higher or lower each time.
function recording(c, to, t, name, level) {
  const list = recorded[name]; if (!list?.length) return;
  let k; do k = Math.floor(Math.random() * list.length); while (list.length > 1 && k === lastPick[name]);
  lastPick[name] = k;
  const n = c.createBufferSource(), g = c.createGain(); n.buffer = list[k].buffer; n.playbackRate.value = .9 + Math.random() * .14;
  g.gain.value = level; n.connect(g); g.connect(to); n.start(t, list[k].start);
}

// ---------- building blocks: all times in seconds
function envelope(c, to, t, attack, length, level) {
  const g = c.createGain(); g.connect(to);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(level, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + length);
  return g;
}
function tone(c, to, t, { f, end = f, type = 'sine', length = .1, level = .3, attack = .002 }) {
  const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(end, t + length);
  o.connect(envelope(c, to, t, attack, length, level)); o.start(t); o.stop(t + length + .02);
}
function hiss(c, to, t, { f, end = f, type = 'bandpass', q = 1, length = .1, level = .3, attack = .002 }) {
  const n = c.createBufferSource(), filter = c.createBiquadFilter(); n.buffer = noise; n.loop = true;
  filter.type = type; filter.Q.value = q; filter.frequency.setValueAtTime(f, t); filter.frequency.exponentialRampToValueAtTime(end, t + length);
  n.connect(filter); filter.connect(envelope(c, to, t, attack, length, level)); n.start(t, Math.random() * .5); n.stop(t + length + .02);
}
// A brass note: two saws, slightly out of tune, that brighten as the note begins.
function brass(c, to, t, f, length, level = .16) {
  const filter = c.createBiquadFilter(), g = c.createGain(); filter.type = 'lowpass'; filter.Q.value = 1.2; filter.connect(g); g.connect(to);
  filter.frequency.setValueAtTime(f * 1.2, t); filter.frequency.linearRampToValueAtTime(f * 5, t + .06); filter.frequency.linearRampToValueAtTime(f * 3, t + length);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + .03); g.gain.setValueAtTime(level * .85, t + Math.max(.04, length - .07)); g.gain.linearRampToValueAtTime(0, t + length);
  for (const cents of [-6, 6]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = cents; o.connect(filter); o.start(t); o.stop(t + length + .02); }
}
const tune = (c, to, t, notes, level) => notes.forEach(([at, f, length]) => brass(c, to, t + at, f, length, level));
const C4 = 261.6, G4 = 392, C5 = 523.3, E5 = 659.3, G5 = 784, vary = (f, k = .1) => f * (1 - k + Math.random() * 2 * k);

// name: [shortest wait between two, how to play it]
export const SOUNDS = {
  place: [.05, (c, to, t) => { tone(c, to, t, { f: vary(420), end: 210, length: .11, level: .7 }); hiss(c, to, t, { f: 1800, length: .03, level: .7 }); }],
  // The same knock played backwards: it swells and rises instead of falling away.
  unplace: [.05, (c, to, t) => { tone(c, to, t, { f: 210, end: 440, length: .13, attack: .11, level: .7 }); hiss(c, to, t + .085, { f: 1800, length: .035, attack: .03, level: .6 }); }],
  dice: [.11, (c, to, t) => { for (let i = 0; i < 6; i++) { const at = t + i * .055 + Math.random() * .025, level = 1.8 * (1 - i * .11); hiss(c, to, at, { f: vary(2600, .25), q: 5, length: .035, level }); tone(c, to, at, { f: vary(900, .2), end: 500, length: .03, level: level * .25, type: 'triangle' }); } }],
  // One die against the table, and one die against another. force: 0 to 1.
  bounce: [.03, (c, to, t, force = .6) => { const f = vary(620, .25); hiss(c, to, t, { f: vary(2100, .3), q: 2.5, length: .022 + .02 * force, level: 1.5 * force }); tone(c, to, t, { f, end: f * .62, length: .05, level: .5 * force, type: 'triangle' }); tone(c, to, t, { f: 170, end: 95, length: .06, level: .4 * force }); }],
  knock: [.03, (c, to, t, force = .6) => { const f = vary(2300, .2); hiss(c, to, t, { f: vary(4200, .2), q: 4, length: .018, level: 1.5 * force }); tone(c, to, t, { f, end: f * .85, length: .035, level: .3 * force, type: 'triangle' }); }],
  march: [.4, (c, to, t) => { for (let i = 0; i < 4; i++) { const at = t + i * .225; tone(c, to, at, { f: 115, end: 55, length: .14, level: .55 }); hiss(c, to, at, { f: 500, length: .06, level: .18 }); } }],
  sea: [.4, (c, to, t) => { for (let i = 0; i < 2; i++) hiss(c, to, t + i * .34, { f: 500, end: 1300, q: .7, length: .36, attack: .12, level: .8 }); tone(c, to, t, { f: 150, end: 120, length: .3, level: .07, type: 'sawtooth', attack: .08 }); }],
  // One blow, for each roll of a long battle; an exchange of blows, for a single roll.
  sword: [.13, (c, to, t) => recording(c, to, t, 'clash', .5 + Math.random() * .2)],
  fight: [.4, (c, to, t) => [[0, .5], [.17, .42], [.31, .55], [.56, .75]].forEach(([at, level]) => recording(c, to, t + at + Math.random() * .03, 'clash', level))],
  // The catapult: the arm is pulled back, it throws, the stone shatters, and at last the machine breaks.
  creak: [.3, (c, to, t) => recording(c, to, t, 'creak', .35)],
  launch: [.12, (c, to, t) => recording(c, to, t, 'launch', .7)],
  smash: [.12, (c, to, t) => recording(c, to, t, 'smash', .95)],
  crack: [.5, (c, to, t) => recording(c, to, t, 'crack', .95)],
  // The siege galley: its pot of fire breaks and burns, and at last its own tower does.
  ignite: [.12, (c, to, t) => recording(c, to, t, 'ignite', .95)],
  // A ship's ram against the shore: wood and water.
  ram: [.2, (c, to, t) => recording(c, to, t, 'ram', .8)],
  burn: [.5, (c, to, t) => recording(c, to, t, 'burn', .95)],
  card: [.2, (c, to, t) => hiss(c, to, t, { f: 900, end: 4200, q: 1.1, length: .24, attack: .1, level: .8 })],
  // Three steps that do not sound alike: two drum beats for a province, a short horn call for a
  // whole region, and the full fanfare for the end of the game only.
  conquest: [.5, (c, to, t) => [[0, .42], [.13, .6]].forEach(([at, level]) => { tone(c, to, t + at, { f: 150, end: 62, length: .24, level }); hiss(c, to, t + at, { f: 420, length: .05, level: level * .35 }); })],
  region: [.9, (c, to, t) => {
    for (const at of [0, .42]) tone(c, to, t + at, { f: 120, end: 52, length: .3, level: .4 });
    tune(c, to, t, [[0, G4, .38], [0, C4, .38], [.42, C5, .75], [.42, G4, .75]], .1);
  }],
  defeat: [1, (c, to, t) => tune(c, to, t, [[0, C5, .3], [.32, G4, .3], [.64, C4 * 1.189, .3], [.96, C4, .9]], .12)],
  victory: [2, (c, to, t) => {
    tune(c, to, t, [[0, G4, .16], [.18, G4, .08], [.28, G4, .08], [.38, C5, .36], [.76, G4, .16], [.94, C5, .16], [1.12, E5, .36], [1.5, C5, .16], [1.68, E5, .16], [1.86, G5, 1.3]], .13);
    tune(c, to, t, [[.38, C4, .36], [1.12, C4, .36], [1.86, C4, 1.3], [1.86, C5, 1.3], [1.86, E5, 1.3]], .08);
    for (const at of [0, .38, 1.12, 1.86, 2.02, 2.18]) tone(c, to, t + at, { f: 110, end: 48, length: .28, level: .45 });
  }],
};
// The families a player can turn off one by one: key: [title, what is heard, an example, the sounds].
export const FAMILIES = {
  combat: ['Combats', 'Épées, pas, bateaux, catapultes', 'sword', ['march', 'sea', 'sword', 'fight', 'creak', 'launch', 'smash', 'crack', 'ignite', 'ram', 'burn']],
  dice: ['Dés', 'Roulements et rebonds', 'dice', ['dice', 'bounce', 'knock']],
  glory: ['Conquêtes et victoire', 'Tambours, cor et fanfare', 'conquest', ['conquest', 'region', 'defeat', 'victory']],
  small: ['Cartes et placement', 'Soldats posés, cartes reçues', 'place', ['place', 'unplace', 'card']],
};
let silent = new Set();
export function setMuted(keys) { silent = new Set(keys.flatMap(k => FAMILIES[k]?.[3] ?? [])); }
export function sound(name, force) {
  if (!on || silent.has(name) || !ctx || ctx.state !== 'running') return;
  const [wait, make] = SOUNDS[name], t = ctx.currentTime;
  if (t - (last[name] ?? -9) < wait) return;
  last[name] = t; make(ctx, out, t + .005, force);
}
// For checking a sound without speakers.
export async function render(name, seconds = 4) { const c = new OfflineAudioContext(1, 44100 * seconds, 44100); await loadRecordings(c); SOUNDS[name][1](c, connect(c), 0); return c.startRendering(); }
