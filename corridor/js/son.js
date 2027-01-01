// De vrais bruits de bois : une latte qui glisse pendant qu'on maintient le doigt, puis un choc quand elle est posée (tools/corridor/sons.py).
// Les navigateurs ne permettent le son qu'après un toucher.
import { gain, level, touched } from '../../js/volume.js';
const SONS = Object.fromEntries(['glisse', 'pose', 'pas', 'tourne'].map(n => [n, new URL(`../sons/${n}.mp3`, import.meta.url)]));
let c = null, sortie = null, actif = 100, tenu = null; const prets = {};
export const regler = v => { actif = level(v); if (!actif) taire(); if (sortie) sortie.gain.value = gain(actif); if (actif && touched()) eveiller(); };
function eveiller() {
  const A = window.AudioContext || window.webkitAudioContext; if (!actif || !A) return;
  if (!c) {
    // « ambient » : la musique de l'auto ou de l'iPad continue, et le mode silencieux est respecté.
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {}
    c = new A(); sortie = c.createGain(); sortie.gain.value = gain(actif); sortie.connect(c.destination);
    for (const [nom, url] of Object.entries(SONS)) fetch(url).then(r => r.arrayBuffer()).then(b => c.decodeAudioData(b)).then(b => { prets[nom] = b; }).catch(() => {});
  }
  if (c.state !== 'running') c.resume().catch(() => {});
}
for (const e of ['pointerup', 'click', 'keydown']) document.addEventListener(e, eveiller, true);
function jouer(nom, ton = 1) {
  if (!actif || c?.state !== 'running' || !prets[nom]) return null;
  const n = c.createBufferSource(), g = c.createGain(); n.buffer = prets[nom]; n.playbackRate.value = ton; n.connect(g).connect(sortie); n.start(); return { n, g };
}
// Pendant que le doigt maintient la pièce. taire() l'arrête aussitôt, sans claquement.
export function glisser() { taire(); tenu = jouer('glisse'); }
export function taire() { if (!tenu) return; const { n, g } = tenu, t = c.currentTime; tenu = null; g.gain.setValueAtTime(1, t); g.gain.linearRampToValueAtTime(0, t + .04); n.stop(t + .05); }
const varie = () => .96 + Math.random() * .08;
export const poser = () => { tenu = null; jouer('pose', varie()); }, avancer = () => { tenu = null; jouer('pas', varie()); }, tourner = () => jouer('tourne', varie());
