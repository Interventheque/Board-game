// De vrais enregistrements déjà dans les autres jeux : une carte qui glisse, un petit choc de bois par chiffre de l'année, un jeton pour le plus proche, le piano à la fin.
// La voix est celle de l'appareil : elle marche sans Internet, et rien n'est envoyé.
import { gain, level, touched } from '../../js/volume.js';
const FICHIERS = { jeton: new URL('../../block-s/sounds/place.wav', import.meta.url), glisse: new URL('../../memoire/sons/glisse.mp3', import.meta.url), clac: new URL('../../crokinole/sons/clac-0.mp3', import.meta.url), gagne: new URL('../../quatre-en-ligne/sons/gagne.mp3', import.meta.url) };
let c = null, sortie = null, actif = 100, fort = 100; const prets = {};
export const regler = v => { actif = level(v); if (sortie) sortie.gain.value = gain(actif); if (actif && touched()) eveiller(); };
function eveiller() {
  const A = window.AudioContext || window.webkitAudioContext; if (!actif || !A) return;
  // « ambient » : la musique de l'auto ou de l'iPad continue, et le mode silencieux est respecté.
  if (!c) { try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {} c = new A(); sortie = c.createGain(); sortie.gain.value = gain(actif); sortie.connect(c.destination); for (const [nom, url] of Object.entries(FICHIERS)) fetch(url).then(r => r.arrayBuffer()).then(b => c.decodeAudioData(b)).then(b => { prets[nom] = b; }).catch(() => {}); }
  if (c.state !== 'running') c.resume().catch(() => {});
}
for (const e of ['pointerup', 'click', 'keydown']) document.addEventListener(e, eveiller, true);
function jouer(nom, f, dans = 0) { if (!actif || c?.state !== 'running' || !prets[nom]) return; const n = c.createBufferSource(), g = c.createGain(); n.buffer = prets[nom]; g.gain.value = f; n.connect(g).connect(sortie); n.start(c.currentTime + dans); }
export const pose = () => jouer('jeton', .8), glisse = () => jouer('glisse', 1.6), chiffres = n => { for (let i = 0; i < n; i++) jouer('clac', .7, .1 + i * .16); }, victoire = () => jouer('gagne', 1);

const V = window.speechSynthesis; let phrase = null, attente = 0;   // phrase : gardée ici, sinon Safari peut l'oublier avant la fin
export const parle = () => !!V && typeof SpeechSynthesisUtterance === 'function';
export const reglerVoix = v => { fort = level(v); if (!fort) taire(); };
export function taire() { clearTimeout(attente); if (parle()) V.cancel(); }
function voix() {   // le français du Canada d'abord, puis un autre français installé
  const l = V.getVoices().filter(v => /^fr/i.test(v.lang)), note = v => (/^fr[-_]CA/i.test(v.lang) ? 4 : /^fr[-_]FR/i.test(v.lang) ? 2 : 0) + (v.localService ? 8 : 0) + (v.default ? 1 : 0);
  return l.sort((a, b) => note(b) - note(a))[0];
}
export function dire(texte, dans = 0) {
  if (!parle()) return; taire(); if (!fort) return;
  const parler = () => { const v = voix(); phrase = new SpeechSynthesisUtterance(texte); phrase.lang = v?.lang ?? 'fr-CA'; if (v) phrase.voice = v; phrase.volume = gain(fort); phrase.rate = .95; V.speak(phrase); };
  if (dans) attente = setTimeout(parler, dans); else parler();
}
if (parle()) V.getVoices();
addEventListener('pagehide', taire); document.addEventListener('visibilitychange', () => { if (document.hidden) taire(); });
