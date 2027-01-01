// One sound, always the same: a real card put down. Its loudest moment, found when it loads, falls exactly when the card touches the table.
import { gain, level, touched } from '../../js/volume.js';
let c = null, out = null, volume = 100, kept = null;
export const setSound = v => { volume = level(v); if (out) out.gain.value = gain(volume); if (volume && touched()) wake(); };
function peak(b) { const d = b.getChannelData(0), step = Math.round(b.sampleRate / 200); let most = 0, at = 0; for (let i = 0; i < d.length; i += step) { let e = 0; for (let j = i; j < Math.min(i + step, d.length); j++) e += d[j] * d[j]; if (e > most) { most = e; at = i; } } return at / b.sampleRate; }
function wake() {
  const A = window.AudioContext || window.webkitAudioContext; if (!volume || !A) return;
  // "ambient": the music of the car or of the iPad goes on, and the silent mode is respected.
  if (!c) { try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {} c = new A(); out = c.createGain(); out.gain.value = gain(volume); out.connect(c.destination); fetch(new URL('../sons/carte.mp3', import.meta.url)).then(r => r.arrayBuffer()).then(b => c.decodeAudioData(b)).then(b => { kept = { b, peak: peak(b) }; }).catch(() => {}); }
  if (c.state !== 'running') c.resume().catch(() => {});
}
for (const e of ['pointerup', 'click', 'keydown']) document.addEventListener(e, wake, true);
// ms: when the card lands, from now.
export function lands(ms) {
  if (!volume || c?.state !== 'running' || !kept) return;
  const n = c.createBufferSource(), g = c.createGain(), d = ms / 1000 - kept.peak - (c.outputLatency || c.baseLatency || 0); n.buffer = kept.b; g.gain.value = 2.2; n.connect(g).connect(out);
  n.start(c.currentTime + Math.max(0, d), Math.max(0, -d));
}
