// Les bruits, fabriqués par le navigateur, qui ne les permet qu'après un premier toucher.
let c = null, actif = true, bruit = null;
export const regler = v => { actif = v; };
function eveiller() { const A = window.AudioContext || window.webkitAudioContext; if (!actif || !A) return;
  if (!c) { try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {} c = new A(); bruit = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = bruit.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  if (c.state !== 'running') c.resume().catch(() => {}); }
for (const e of ['pointerup', 'click', 'keydown']) document.addEventListener(e, eveiller, true);
// Un souffle filtré : la fréquence glisse de f0 à f1, le volume monte en « att » puis s'éteint en « long ».
function souffle(type, f0, f1, fort, att, long, q = .7, dans = 0) { const t = c.currentTime + dans, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = bruit; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + long); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(fort, t + att); g.gain.exponentialRampToValueAtTime(.0005, t + long); s.connect(f).connect(g).connect(c.destination); s.start(t, Math.random()); s.stop(t + long); }
function coup(f0, f1, fort, long) { const t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + long); g.gain.setValueAtTime(fort, t); g.gain.exponentialRampToValueAtTime(.0005, t + long); o.connect(g).connect(c.destination); o.start(t); o.stop(t + long); }
const BRUITS = {
  canon() { coup(150, 42, .55, .28); souffle('lowpass', 1800, 160, .4, .004, .4); souffle('bandpass', 2600, 700, .05, .25, .9, 5, .15); },
  plouf() { coup(190, 70, .25, .16); souffle('bandpass', 700, 2300, .5, .03, .5, .8); souffle('highpass', 2400, 3800, .16, .12, 1.1, .5, .12); },
  boum() { coup(110, 28, .8, .7); souffle('lowpass', 2600, 90, .75, .004, 1.1); souffle('lowpass', 420, 60, .4, .08, 1.9, .7, .1); },
  avion() { const t = c.currentTime, g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.13, t + .9); g.gain.linearRampToValueAtTime(.0001, t + 2.1); f.connect(g).connect(c.destination); for (const h of [88, 91]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(h * 1.12, t); o.frequency.linearRampToValueAtTime(h * .86, t + 2.1); o.connect(f); o.start(t); o.stop(t + 2.1); } },
};
export const jouer = nom => { if (actif && c?.state === 'running') BRUITS[nom]?.(); };
