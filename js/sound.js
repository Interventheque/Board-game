// Sounds are made here by the browser's synthesizer, except the swords
// and the catapult, which are recordings.
// Browsers only allow sound after a touch, so the first touch turns it on.
import { RECORDINGS } from './recordings.js';
import { musician } from './music.js';
import { gain, level, touched } from './volume.js';

const recorded = {}, lastPick = {};
let ctx = null, out = null, on = 100, noise = null, tunes = null; const buses = {};
const last = {};

// Volumes go from 0 to 100, see volume.js: all the sounds together, then the music and each family.
export function setSound(value) { on = level(value); if (out) { out.gain.value = .8 * gain(on); play(); } if (on && touched()) wake(); }
// The music behind the game: 'rome', 'china' or null for none.
let theme = null, part = 0;
const play = () => band.play(ctx, tunes, on && part ? theme : null);
export function setMusic(map, value = 100) { theme = map; part = value; if (ctx) { tunes.gain.value = gain(part); play(); } }
function wake() {
  if (!on) return;
  const Audio = window.AudioContext || window.webkitAudioContext; if (!Audio) return;
  if (!ctx) {
    // 'ambient': the iPad's own music keeps playing, and its silent mode is respected.
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {}
    ctx = new Audio(); out = connect(ctx); out.gain.value = .8 * gain(on); tunes = bus(part); for (const k in FAMILIES) buses[k] = bus(volumes[k]); loadRecordings(ctx);
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  play();
}
function bus(v) { const g = ctx.createGain(); g.gain.value = gain(v); g.connect(out); return g; }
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
// A bamboo flute: a clear note with a little breath, that starts to tremble once it is held.
function flute(c, to, t, f, length, level = .2) {
  const g = envelope(c, to, t, .05, length + .12, level), shake = c.createOscillator(), depth = c.createGain(); shake.frequency.value = 5.5; shake.connect(depth); shake.start(t); shake.stop(t + length + .2);
  depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(length > .4 ? 22 : 0, t + length * .7);
  for (const [k, part, type] of [[1, 1, 'sine'], [2, .28, 'sine'], [3, .1, 'triangle']]) { const o = c.createOscillator(), p = c.createGain(); o.type = type; o.frequency.setValueAtTime(f * k * .97, t); o.frequency.exponentialRampToValueAtTime(f * k, t + .05); depth.connect(o.detune); p.gain.value = part; o.connect(p); p.connect(g); o.start(t); o.stop(t + length + .2); }
  hiss(c, to, t, { f: f * 2, q: 3, length: length * .8, attack: .03, level: level * .25 });
}
// A plucked string, as on a zither: bright at first, then it rings.
function pluck(c, to, t, f, length = .9, level = .26) {
  for (const [k, part] of [[1, 1], [2, .5], [3, .3], [4, .16], [6, .07]]) tone(c, to, t, { f: f * k * 1.012, end: f * k, length: length / Math.sqrt(k), level: level * part, type: k === 1 ? 'triangle' : 'sine', attack: .003 });
}
const drum = (c, to, t, level = .6, f = 95) => { tone(c, to, t, { f: f * 1.5, end: f * .5, length: .42, level }); hiss(c, to, t, { f: 300, length: .06, level: level * .45 }); };
const gong = (c, to, t, level = .1) => [1, 1.48, 2.03, 2.71, 3.4].forEach((k, i) => tone(c, to, t, { f: 118 * k * 1.03, end: 118 * k, length: 2.2 / (1 + i * .3), level: level / (1 + i * .35), attack: .02 }));
// Notes of a scale of five: do ré mi sol la, 0 being the do of the middle.
const five = n => 261.6 * 2 ** (([0, 2, 4, 7, 9][((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);
// The victory of each of the Three Kingdoms: a flute over the river for Wu, drums and horns for Wei, a zither for Shu, and all of them together for Jin.
const KINGDOMS = [
  (c, to, t) => {
    [[0, 7, .3], [.32, 8, .3], [.64, 10, .62], [1.3, 8, .2], [1.52, 7, .2], [1.74, 5, .5], [2.28, 7, .24], [2.54, 8, .24], [2.8, 10, 1.25]].forEach(([at, n, length]) => flute(c, to, t + at, five(n), length));
    [[0, 0], [.64, 3], [1.3, 2], [1.74, 0], [2.28, 3], [2.8, 0], [2.86, 3], [2.92, 5]].forEach(([at, n]) => pluck(c, to, t + at, five(n), 1, .15)); [0, .64, 1.74, 2.8].forEach(at => drum(c, to, t + at, .4)); gong(c, to, t + 2.8, .07);
  },
  (c, to, t) => {
    [0, .18, .36, .72, .9, 1.08, 1.44, 1.62, 1.8, 1.98, 2.16].forEach((at, i) => drum(c, to, t + at, i % 3 ? .45 : .75, i % 3 ? 120 : 85));
    tune(c, to, t, [[0, five(0), .5], [.72, five(0), .3], [1.08, five(1), .3], [1.44, five(3), .66], [2.16, five(5), 1.5]], .15); tune(c, to, t, [[0, five(-5), .5], [1.44, five(-2), .66], [2.16, five(0), 1.5], [2.16, five(3), 1.5]], .09); gong(c, to, t + 2.16, .13); drum(c, to, t + 2.7, .5); drum(c, to, t + 2.9, .7);
  },
  (c, to, t) => {
    [0, 2, 3, 5, 7, 8, 7, 5, 6, 8, 10].forEach((n, i) => pluck(c, to, t + i * .19, five(n), 1, .24)); [[0, -5], [.76, -2], [1.52, -1], [2.2, -5]].forEach(([at, n]) => pluck(c, to, t + at, five(n), 1.5, .26));
    [5, 7, 8, 10, 12, 13, 15].forEach((n, i) => pluck(c, to, t + 2.2 + i * .07, five(n), 1.5, .17)); [0, 2.2].forEach(at => drum(c, to, t + at, .45)); flute(c, to, t + 2.7, five(10), 1.1, .12); gong(c, to, t + 2.2, .07);
  },
  (c, to, t) => {
    [0, .36, .54, .72, 1.44, 1.8, 1.98, 2.16].forEach((at, i) => drum(c, to, t + at, i % 4 ? .4 : .7)); [0, 3, 5, 7, 8, 10].forEach((n, i) => pluck(c, to, t + .72 + i * .12, five(n), 1, .2));
    [[0, 5, .34], [.36, 6, .34], [.72, 8, .7], [1.44, 7, .34], [1.8, 8, .34], [2.16, 10, 1.5]].forEach(([at, n, length]) => flute(c, to, t + at, five(n), length)); tune(c, to, t, [[0, five(-5), .6], [.72, five(-2), .6], [1.44, five(-4), .6], [2.16, five(0), 1.5], [2.16, five(3), 1.5]], .1); gong(c, to, t + 2.16, .12);
  }];
const band = musician();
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
  victory: [2, (c, to, t, kingdom) => {
    if (KINGDOMS[kingdom]) return KINGDOMS[kingdom](c, to, t);
    tune(c, to, t, [[0, G4, .16], [.18, G4, .08], [.28, G4, .08], [.38, C5, .36], [.76, G4, .16], [.94, C5, .16], [1.12, E5, .36], [1.5, C5, .16], [1.68, E5, .16], [1.86, G5, 1.3]], .13);
    tune(c, to, t, [[.38, C4, .36], [1.12, C4, .36], [1.86, C4, 1.3], [1.86, C5, 1.3], [1.86, E5, 1.3]], .08);
    for (const at of [0, .38, 1.12, 1.86, 2.02, 2.18]) tone(c, to, t + at, { f: 110, end: 48, length: .28, level: .45 });
  }],
};
// The families whose volume is chosen one by one: key: [title, what is heard, an example, the sounds].
export const FAMILIES = {
  combat: ['Combats', 'Épées, pas, bateaux, catapultes', 'sword', ['march', 'sea', 'sword', 'fight', 'creak', 'launch', 'smash', 'crack', 'ignite', 'ram', 'burn']],
  dice: ['Dés', 'Roulements et rebonds', 'dice', ['dice', 'bounce', 'knock']],
  glory: ['Conquêtes et victoire', 'Tambours, cor et fanfare', 'conquest', ['conquest', 'region', 'defeat', 'victory']],
  small: ['Cartes et placement', 'Soldats posés, cartes reçues', 'place', ['place', 'unplace', 'card']],
};
const volumes = Object.fromEntries(Object.keys(FAMILIES).map(k => [k, 100])), FAMILY = Object.fromEntries(Object.entries(FAMILIES).flatMap(([k, f]) => f[3].map(n => [n, k])));
export function setVolumes(kept) { for (const k in volumes) { volumes[k] = level(kept[k]); if (buses[k]) buses[k].gain.value = gain(volumes[k]); } }
export function sound(name, force) {
  if (!on || !volumes[FAMILY[name]] || !ctx || ctx.state !== 'running') return;
  const [wait, make] = SOUNDS[name], t = ctx.currentTime;
  if (t - (last[name] ?? -9) < wait) return;
  last[name] = t; make(ctx, buses[FAMILY[name]], t + .005, force);
  if (!FAMILIES.small[3].includes(name)) band.duck(ctx, name === 'victory' || name === 'defeat' ? 7 : 2.2);   // the music steps back
}
// For checking a sound without speakers.
export async function render(name, seconds = 4, force) { const c = new OfflineAudioContext(1, 44100 * seconds, 44100); await loadRecordings(c); SOUNDS[name][1](c, connect(c), 0, force); return c.startRendering(); }
export async function renderMusic(map, seconds) { const c = new OfflineAudioContext(1, 44100 * seconds, 44100); band.all(c, connect(c), map, seconds); return c.startRendering(); }
