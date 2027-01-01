// The same address opens the game on the iPad, or a player's hand on a phone that has scanned a code.
import '../../js/fullscreen.js';
import(new URLSearchParams(location.search).has('tel') ? './phone.js' : './app.js');
