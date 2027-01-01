// Deux vrais enregistrements : un jeton de plastique, le même que dans Block-S, et quatre notes de piano pour la victoire (crédits dans README).
import { gain, level, touched } from '../../js/volume.js';
const FICHIERS = { jeton: new URL('../../block-s/sounds/place.wav', import.meta.url), gagne: new URL('../sons/gagne.mp3', import.meta.url) };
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
export const toc = (fort = 1) => jouer('jeton', fort, .95 + Math.random() * .1), victoire = () => jouer('gagne', 1);
