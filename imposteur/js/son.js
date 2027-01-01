// De vrais enregistrements déjà dans les autres jeux : une carte qui glisse quand la tablette change de mains, un jeton posé quand on choisit, deux chocs de bois pour une élimination, le piano à la fin. Jamais un son différent selon le mot.
import { gain, level, touched } from '../../js/volume.js';
const FICHIERS = { jeton: new URL('../../block-s/sounds/place.wav', import.meta.url), glisse: new URL('../../memoire/sons/glisse.mp3', import.meta.url), bois: new URL('../../pivot/sons/pose.mp3', import.meta.url), gagne: new URL('../../quatre-en-ligne/sons/gagne.mp3', import.meta.url) };
let c = null, sortie = null, actif = 100; const prets = {};
export const regler = v => { actif = level(v); if (sortie) sortie.gain.value = gain(actif); if (actif && touched()) eveiller(); };
function eveiller() {
  const A = window.AudioContext || window.webkitAudioContext; if (!actif || !A) return;
  // « ambient » : la musique de l'auto ou de l'iPad continue, et le mode silencieux est respecté.
  if (!c) { try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {} c = new A(); sortie = c.createGain(); sortie.gain.value = gain(actif); sortie.connect(c.destination); for (const [nom, url] of Object.entries(FICHIERS)) fetch(url).then(r => r.arrayBuffer()).then(b => c.decodeAudioData(b)).then(b => { prets[nom] = b; }).catch(() => {}); }
  if (c.state !== 'running') c.resume().catch(() => {});
}
for (const e of ['pointerup', 'click', 'keydown']) document.addEventListener(e, eveiller, true);
function jouer(nom, fort, dans = 0) { if (!actif || c?.state !== 'running' || !prets[nom]) return; const n = c.createBufferSource(), g = c.createGain(); n.buffer = prets[nom]; g.gain.value = fort; n.connect(g).connect(sortie); n.start(c.currentTime + dans); }
export const passe = () => jouer('glisse', 1.6), choisit = () => jouer('jeton', 1), sort = () => { jouer('bois', 1.8); jouer('bois', 1.8, .22); }, victoire = () => jouer('gagne', 1);
