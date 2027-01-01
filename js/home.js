// The home page: one card per game, in the order of js/games.js. A card opens the screen that creates a game.
import { ALL } from './games.js';
import { BUTTON } from './fullscreen.js';
import * as offline from './offline.js';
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
offline.init(() => { $('kept').textContent = offline.line(); });
