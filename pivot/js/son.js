// De vrais enregistrements : deux chocs de bois (« Impact Sounds » de Kenney, CC0) et les notes de piano de 4 en ligne (crédits dans README).
import { gain, level, touched } from '../../js/volume.js';
const FICHIERS = { pose: new URL('../sons/pose.mp3', import.meta.url), tourne: new URL('../sons/tourne.mp3', import.meta.url), gagne: new URL('../../quatre-en-ligne/sons/gagne.mp3', import.meta.url) };
let c = null, sortie = null, actif = 100; const prets = {};
export const regler = v => { actif = level(v); if (sortie) sortie.gain.value = gain(actif); if (actif && touched()) eveiller(); };
function eveiller() {
  const A = window.AudioContext || window.webkitAudioContext; if (!actif || !A) return;
  // « ambient » : la musique de l'auto ou de l'iPad continue, et le mode silencieux est respecté.
  if (!c) { try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {} c = new A(); sortie = c.createGain(); sortie.gain.value = gain(actif); sortie.connect(c.destination); for (const [nom, url] of Object.entries(FICHIERS)) fetch(url).then(r => r.arrayBuffer()).then(b => c.decodeAudioData(b)).then(b => { prets[nom] = b; }).catch(() => {}); }
  if (c.state !== 'running') c.resume().catch(() => {});
}
for (const e of ['pointerup', 'click', 'keydown']) document.addEventListener(e, eveiller, true);
function jouer(nom, fort, ton = 1) { if (!actif || c?.state !== 'running' || !prets[nom]) return; const n = c.createBufferSource(), g = c.createGain(); n.buffer = prets[nom]; n.playbackRate.value = ton; g.gain.value = fort; n.connect(g).connect(sortie); n.start(); }
export const poser = () => jouer('pose', .8, .95 + Math.random() * .1), tourner = () => jouer('tourne', 1, .78 + Math.random() * .06), victoire = () => jouer('gagne', 1);
