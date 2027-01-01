// One sound, made by the browser: a piece of glass set down on the board. Browsers only allow it after a touch.
let ctx = null, on = true;
export const setSound = v => { on = v; };
function wake() {
  const Audio = window.AudioContext || window.webkitAudioContext; if (!on || !Audio) return;
  // 'ambient': the music of the car or the iPad keeps playing, and the silent mode is respected.
  if (!ctx) { try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {} ctx = new Audio(); }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
for (const e of ['pointerup', 'click', 'keydown']) document.addEventListener(e, wake, true);
export function knock() {
  if (!on || ctx?.state !== 'running') return;
  const t = ctx.currentTime, tune = .96 + Math.random() * .08;
  for (const [f, level, long] of [[170, .5, .09], [1480, .16, .16], [2630, .09, .22], [4210, .04, .12]]) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * tune; g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(.0005, t + long); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + long);
  }
}
