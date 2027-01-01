// Les chocs : des enregistrements de vrai bois, tels quels (« Impact Sounds » de Kenney, CC0). Plus le choc est fort, plus on l'entend.
import { gain, level, touched } from '../../js/volume.js';
const NOMS = ['clac-0', 'clac-1', 'clac-2', 'poteau', 'trou', 'fosse', 'frotte'], VARIANTES = { clac: 3 };
let c = null, sortie = null, actif = 100, dernier = 0; const prets = {};
export const regler = v => { actif = level(v); if (!actif) frotter(0); if (sortie) sortie.gain.value = gain(actif); if (actif && touched()) eveiller(); };
function eveiller() {
  const A = window.AudioContext || window.webkitAudioContext; if (!actif || !A) return;
  if (!c) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {}   // la musique de l'auto continue
    c = new A(); sortie = c.createGain(); sortie.gain.value = gain(actif); sortie.connect(c.destination);
    for (const n of NOMS) fetch(new URL(`../sons/${n}.${n === 'frotte' ? 'wav' : 'mp3'}`, import.meta.url)).then(r => r.arrayBuffer()).then(b => c.decodeAudioData(b)).then(b => { prets[n] = b; }).catch(() => {});
  }
  if (c.state !== 'running') c.resume().catch(() => {});
}
for (const e of ['pointerdown', 'pointerup', 'click', 'keydown']) document.addEventListener(e, eveiller, true);
export function choc(nom, force) {
  if (!actif || c?.state !== 'running') return; const t = c.currentTime, v = nom === 'trou' ? .9 : Math.min(1, (force / 1000) ** 1.1); if (v < .02 || nom !== 'trou' && t - dernier < .012) return; dernier = t;
  const b = prets[VARIANTES[nom] ? `${nom}-${Math.floor(Math.random() * VARIANTES[nom])}` : nom]; if (!b) return;
  const n = c.createBufferSource(), g = c.createGain(); n.buffer = b; n.playbackRate.value = .95 + Math.random() * .1; g.gain.value = v; n.connect(g).connect(sortie); n.start();
}
// Le bois qui frotte pendant que les jetons glissent. v : leur vitesse ; à zéro, le bruit s'éteint. Plus c'est vite, plus c'est fort et aigu.
let glisse = null;
export function frotter(v) {
  if (!glisse) {
    if (v <= 0 || !actif || c?.state !== 'running' || !prets.frotte) return;
    const n = c.createBufferSource(), g = c.createGain(); n.buffer = prets.frotte; n.loop = true; g.gain.value = 0; n.connect(g).connect(sortie); n.start(0, Math.random() * n.buffer.duration); glisse = { n, g };
  }
  const t = c.currentTime, { n, g } = glisse; g.gain.setTargetAtTime(v > 0 ? .55 * Math.min(1, v / 1500) ** .8 : 0, t, .018); n.playbackRate.setTargetAtTime(.75 + Math.min(1, v / 2200) * .5, t, .03);
  if (v <= 0) { n.stop(t + .12); glisse = null; }
}
document.addEventListener('visibilitychange', () => document.hidden && frotter(0));
