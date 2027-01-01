// Les sons de Sept, tous de vrais enregistrements (crédits dans README) : une carte qu'on retourne, toujours la même et à la même force,
// le verre qui casse quand un cœur sert, et le piano de 4 en ligne pour sept cartes.
import { gain, level, touched } from '../../js/volume.js';
const FICHIERS = { carte: new URL('../../memoire/sons/tourne.mp3', import.meta.url), casse: new URL('../sons/casse.mp3', import.meta.url), sept: new URL('../../quatre-en-ligne/sons/gagne.mp3', import.meta.url) };
// Le claquement de la carte arrive toujours ce nombre de ms après le début du bruit (mesuré dans l'enregistrement) : la carte retombe à ce moment-là.
export const CLAQUE = 155;
let c = null, sortie = null, actif = 100; const prets = {}, octets = {};
for (const [nom, url] of Object.entries(FICHIERS)) octets[nom] = fetch(url).then(r => r.arrayBuffer()).catch(() => null);   // déjà là au premier toucher
export const regler = v => { actif = level(v); if (sortie) sortie.gain.value = gain(actif); if (actif && touched()) eveiller(); };
// Le silence du début et le moment le plus fort, trouvés au chargement.
function reperes(b) { const d = b.getChannelData(0), pas = Math.round(b.sampleRate / 200), l = []; for (let i = 0; i < d.length; i += pas) { let e = 0; for (let j = i; j < Math.min(i + pas, d.length); j++) e += d[j] * d[j]; l.push(e); } const haut = Math.max(...l); return { debut: l.findIndex(e => e > haut / 400) * pas / b.sampleRate, sommet: l.indexOf(haut) * pas / b.sampleRate }; }
function eveiller() {
  const A = window.AudioContext || window.webkitAudioContext; if (!actif || !A) return;
  // « ambient » : la musique de l'auto ou de l'iPad continue, et le mode silencieux est respecté.
  if (!c) { try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {} c = new A(); sortie = c.createGain(); sortie.gain.value = gain(actif); sortie.connect(c.destination); for (const nom in FICHIERS) octets[nom].then(b => c.decodeAudioData(b)).then(b => { prets[nom] = { b, ...reperes(b) }; }).catch(() => {}); }
  if (c.state !== 'running') c.resume().catch(() => {});
}
for (const e of ['pointerup', 'click', 'keydown']) document.addEventListener(e, eveiller, true);
// Part tout de suite, sans le silence du début. Rend le retard, en ms, avant que l'oreille l'entende : l'animation attend ce retard pour partir en même temps.
function jouer(nom, fort) {
  const s = prets[nom]; if (!actif || c?.state !== 'running' || !s) return 0;
  const n = c.createBufferSource(), g = c.createGain(); n.buffer = s.b; g.gain.value = fort; n.connect(g).connect(sortie);
  n.start(0, nom === 'carte' ? Math.max(0, s.sommet - CLAQUE / 1000) : s.debut); return Math.min(250, (c.outputLatency || c.baseLatency || 0) * 1000);
}
export const carte = () => jouer('carte', 2.2), casse = () => jouer('casse', 1), sept = () => jouer('sept', .8);
