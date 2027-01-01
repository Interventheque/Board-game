// Two sounds, mixed from recordings of real glass by tools/block-s-sounds.py: light touches that rise while a piece is held, and the piece landing.
// Browsers only allow sound after a touch.
import { gain, level, touched } from '../../js/volume.js';
const FILES = { hold: new URL('../sounds/hold.wav', import.meta.url), place: new URL('../sounds/place.wav', import.meta.url) };
let ctx = null, out = null, on = 100, rising = null; const ready = {};
export const setSound = v => { on = level(v); if (!on) quiet(); if (out) out.gain.value = gain(on); if (on && touched()) wake(); };
function wake() {
  const Audio = window.AudioContext || window.webkitAudioContext; if (!on || !Audio) return;
  if (!ctx) {
    // 'ambient': the music of the car or the iPad keeps playing, and the silent mode is respected.
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {}
    ctx = new Audio(); out = ctx.createGain(); out.gain.value = gain(on); out.connect(ctx.destination);
    for (const [name, url] of Object.entries(FILES)) fetch(url).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).then(b => { ready[name] = b; }).catch(() => {});
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
for (const e of ['pointerup', 'click', 'keydown']) document.addEventListener(e, wake, true);
function play(name, rate = 1) {
  if (!on || ctx?.state !== 'running' || !ready[name]) return null;
  const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = ready[name]; n.playbackRate.value = rate; n.connect(g).connect(out); n.start(); return { n, g };
}
// While the finger holds a piece. quiet() stops it at once, without a click.
export function rise() { quiet(); rising = play('hold'); }
export function quiet() { if (!rising) return; const { n, g } = rising, t = ctx.currentTime; rising = null; g.gain.setValueAtTime(1, t); g.gain.linearRampToValueAtTime(0, t + .04); n.stop(t + .05); }
export function knock() { rising = null; play('place', .97 + Math.random() * .06); }   // the last touch rings on under the landing
