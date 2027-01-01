// Les bruits : de vrais enregistrements mixés (../sons, faits par tools/bataille-navale/sons.py), et les vagues de Conquête, fabriquées ici.
// Le navigateur ne permet le son qu'après un premier toucher ; les fichiers se préparent à ce moment-là.
import { gain, level, touched } from '../../js/volume.js';
const FICHIERS = ['canon', 'missile', 'explosion0', 'explosion1', 'naufrage', 'plouf'], pistes = {};
let c = null, sortie = null, actif = 50, bruit = null, tour = 0;
// Ces enregistrements sont bien plus forts que les bruits des autres jeux : ici, 100 % laisse passer le tiers du signal.
const FORCE = .35, force = v => FORCE * gain(v);
export const regler = v => { actif = level(v, 50); if (sortie) sortie.gain.value = force(actif); if (actif && touched()) eveiller(); };
function eveiller() {
  const A = window.AudioContext || window.webkitAudioContext; if (!actif || !A) return;
  if (!c) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {}   // la musique de l'iPad continue
    c = new A(); sortie = c.createGain(); sortie.gain.value = force(actif); const limite = c.createDynamicsCompressor(); limite.threshold.value = -10; limite.ratio.value = 6; limite.attack.value = .002; sortie.connect(limite); limite.connect(c.destination);
    bruit = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = bruit.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    for (const n of FICHIERS) fetch(`sons/${n}.mp3`).then(r => r.arrayBuffer()).then(b => new Promise((ok, non) => c.decodeAudioData(b, ok, non))).then(b => { pistes[n] = b; }).catch(() => {});
  }
  if (c.state !== 'running') c.resume().catch(() => {});
}
for (const e of ['pointerup', 'click', 'keydown']) document.addEventListener(e, eveiller, true);
document.addEventListener('visibilitychange', () => { if (c) (document.hidden ? c.suspend() : c.resume()).catch(() => {}); });
function piste(nom, fort = 1, vitesse = 1, dans = 0) { const b = pistes[nom]; if (!b) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = vitesse; g.gain.value = fort; s.connect(g).connect(sortie); s.start(c.currentTime + dans); }
const varie = () => .95 + Math.random() * .1;
// Le son « sea » de js/sound.js, celui des navires de Conquête : deux vagues l'une après l'autre.
function vagues(fort = 1, dans = 0) {
  for (let i = 0; i < 2; i++) { const t = c.currentTime + dans + i * .34, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = bruit; s.loop = true; f.type = 'bandpass'; f.Q.value = .7; f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(1300, t + .36);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.64 * fort, t + .12); g.gain.exponentialRampToValueAtTime(.0001, t + .36); s.connect(f).connect(g).connect(sortie); s.start(t, Math.random() * .5); s.stop(t + .38); }
}
// combien : la durée du vol pour le missile, la force pour l'explosion.
const BRUITS = {
  vagues: () => vagues(),
  canon: () => piste('canon', .85, varie()),
  missile: duree => { const v = Math.max(.75, Math.min(1.7, 1.2 / duree)); piste('missile', .8, v, Math.max(0, duree - 1.2 / v)); },   // le plus fort tombe à l'arrivée
  boum: force => piste(`explosion${tour++ % 2}`, Math.min(1, .95 * force), varie()),
  naufrage: () => piste('naufrage', 1),
  plouf: () => { piste('plouf', .9, varie()); vagues(.7, .45); },
};
export const jouer = (nom, combien) => { if (actif && c?.state === 'running') BRUITS[nom]?.(combien ?? 1); };
