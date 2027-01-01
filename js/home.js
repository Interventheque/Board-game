// The home page: one card per game, in the order of js/games.js. A card opens the screen that creates a game.
import { ALL } from './games.js';
import { BUTTON } from './fullscreen.js';
import * as offline from './offline.js';
import { keepTrains } from './trains-kept.js';
const $ = id => document.getElementById(id);
$('full').innerHTML = BUTTON;

// Without Internet, the trains open only once their own copy is on this device.
const trainsKept = () => { try { return localStorage.getItem('trains-pret') === 'oui'; } catch { return false; } };
function draw() {
  const closed = g => g.id === 'trains' && navigator.onLine === false && !trainsKept();
  $('games').innerHTML = ALL.map(g => `<a data-game="${g.id}" ${closed(g) ? 'aria-disabled="true"' : `href="${g.page}"`}><img src="${g.picture}" alt=""><span><b>${g.name}</b>${closed(g) ? 'Demande Internet la première fois' : g.text}</span></a>`).join('');
}
draw();
for (const e of ['online', 'offline']) addEventListener(e, draw);
addEventListener('pageshow', e => e.persisted && draw());
// Ready means every game, the trains too. They come second, so the two copies do not share a slow network.
let trains = null, part = 0;
function say() {
  const s = offline.status();
  $('kept').textContent = s !== 'ready' ? offline.line()
    : trains === 'failed' ? 'Tous les jeux sont prêts hors ligne, sauf les trains. Rouvrez cette page avec Internet.'
    : trains === 'ready' ? offline.line() : trains && `Préparation des trains hors ligne : ${Math.round(part * 100)} %. Laissez cette page ouverte.`;
}
offline.init(() => {
  if (offline.status() === 'ready' && !trains) { trains = 'loading'; keepTrains((s, p) => { const fresh = s !== trains; trains = s; part = p; say(); if (fresh) draw(); }); }
  say();
});
