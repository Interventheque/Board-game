// Le bruit d'un jeton : l'enregistrement d'un vrai jeton de plastique, le même que dans Block-S (crédits dans README).
const FICHIER = new URL('../../block-s/sounds/place.wav', import.meta.url);
let c = null, actif = true, jeton = null;
export const regler = v => { actif = v; };
function eveiller() {
  const A = window.AudioContext || window.webkitAudioContext; if (!actif || !A) return;
  // « ambient » : la musique de l'auto ou de l'iPad continue, et le mode silencieux est respecté.
  if (!c) { try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {} c = new A(); fetch(FICHIER).then(r => r.arrayBuffer()).then(b => c.decodeAudioData(b)).then(b => { jeton = b; }).catch(() => {}); }
  if (c.state !== 'running') c.resume().catch(() => {});
}
for (const e of ['pointerup', 'click', 'keydown']) document.addEventListener(e, eveiller, true);
export function toc(fort = 1) { if (!actif || c?.state !== 'running' || !jeton) return; const n = c.createBufferSource(), g = c.createGain(); n.buffer = jeton; n.playbackRate.value = .95 + Math.random() * .1; g.gain.value = fort; n.connect(g).connect(c.destination); n.start(); }
