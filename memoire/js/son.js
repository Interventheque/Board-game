// Les bruits de cartes de Trains du Canada : une carte qu'on retourne (trois versions), qui glisse, le paquet mélangé.
// Chaque enregistrement est calé sur son moment le plus fort, trouvé au chargement : c'est lui qui tombe quand la carte touche la table.
import { gain, level, touched } from '../../js/volume.js';
const FICHIERS = ['tourne-0', 'tourne-1', 'tourne-2', 'glisse', 'melange'];
let c = null, sortie = null, actif = 100, dernier = -1, fond = null; const prets = {};
export const regler = v => { actif = level(v); if (!actif) fond?.stop(); if (sortie) sortie.gain.value = gain(actif); if (actif && touched()) eveiller(); };
function sommet(b) { const d = b.getChannelData(0), pas = Math.round(b.sampleRate / 200); let fort = 0, ou = 0; for (let i = 0; i < d.length; i += pas) { let e = 0; for (let j = i; j < Math.min(i + pas, d.length); j++) e += d[j] * d[j]; if (e > fort) { fort = e; ou = i; } } return ou / b.sampleRate; }
function eveiller() {
  const A = window.AudioContext || window.webkitAudioContext; if (!actif || !A) return;
  // « ambient » : la musique de l'auto ou de l'iPad continue, et le mode silencieux est respecté.
  if (!c) { try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {} c = new A(); sortie = c.createGain(); sortie.gain.value = gain(actif); sortie.connect(c.destination); for (const nom of FICHIERS) fetch(new URL(`../sons/${nom}.mp3`, import.meta.url)).then(r => r.arrayBuffer()).then(b => c.decodeAudioData(b)).then(b => { prets[nom] = { b, sommet: sommet(b) }; }).catch(() => {}); }
  if (c.state !== 'running') c.resume().catch(() => {});
}
for (const e of ['pointerup', 'click', 'keydown']) document.addEventListener(e, eveiller, true);
// dans : le moment, en ms, où le bruit doit être le plus fort.
function jouer(nom, fort, dans = null) {
  const s = prets[nom]; if (!actif || c?.state !== 'running' || !s) return null;
  const n = c.createBufferSource(), g = c.createGain(), d = dans === null ? 0 : dans / 1000 - s.sommet - (c.outputLatency || c.baseLatency || 0); n.buffer = s.b; g.gain.value = fort; n.connect(g).connect(sortie);
  n.start(c.currentTime + Math.max(0, d), Math.max(0, -d)); return n;
}
export function carte(dans, fort = 1) { let k = Math.floor(Math.random() * 2); if (k >= dernier && dernier >= 0) k++; dernier = k; jouer(`tourne-${k}`, fort * 2.2, dans); }
export const glisser = () => jouer('glisse', 2), melanger = () => { fond = jouer('melange', 1.8); };
