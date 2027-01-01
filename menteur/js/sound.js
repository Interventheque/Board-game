// The sounds of Menteur, real recordings (see tools/menteur/sons.py): dice shaken in a cup that comes down, always the same, and a die for each one that is counted.
import { gain, level, touched } from '../../js/volume.js';
export const SHAKE = 660, STROKE = 110;   // in the recording, the cup comes down after SHAKE ms; a stroke every STROKE ms
const FILES = { dice: '../sons/des.mp3', clack: '../sons/clac.mp3', win: '../../quatre-en-ligne/sons/gagne.mp3' }, raw = {}, kept = {};
for (const [k, f] of Object.entries(FILES)) raw[k] = fetch(new URL(f, import.meta.url)).then(r => r.arrayBuffer()).catch(() => null);   // ready at the first touch
let c = null, out = null, volume = 100;
export const setSound = v => { volume = level(v); if (out) out.gain.value = gain(volume); if (volume && touched()) wake(); };
const start = b => { const d = b.getChannelData(0); let top = 0; for (const v of d) if (Math.abs(v) > top) top = Math.abs(v); return Math.max(0, d.findIndex(v => Math.abs(v) > top * .06) / b.sampleRate - .001); };   // the silence that MP3 adds
function wake() {
  const A = window.AudioContext || window.webkitAudioContext; if (!volume || !A) return;
  // "ambient": the music of the car or of the iPad goes on, and the silent mode is respected.
  if (!c) { try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {} c = new A(); out = c.createGain(); out.gain.value = gain(volume); out.connect(c.destination); for (const k in FILES) raw[k].then(b => c.decodeAudioData(b)).then(b => { kept[k] = { b, from: start(b) }; }).catch(() => {}); }
  if (c.state !== 'running') c.resume().catch(() => {});
}
for (const e of ['pointerup', 'click', 'keydown']) document.addEventListener(e, wake, true);
// Starts at once. Gives how long, in ms, before the ear hears it: the animation waits that long, so that both begin together.
function play(k, loud) {
  const s = kept[k]; if (!volume || c?.state !== 'running' || !s) return 0;
  const n = c.createBufferSource(), g = c.createGain(); n.buffer = s.b; g.gain.value = loud; n.connect(g).connect(out); n.start(0, s.from); return Math.min(250, (c.outputLatency || c.baseLatency || 0) * 1000);
}
export const shake = () => play('dice', 1), clack = () => play('clack', .9), won = () => play('win', .8);
