// Online play: the link to the server, and the screens to create, join and rejoin
// a game. app.js still draws the board; it receives moves through `ui`:
//   ui.snapshot(state message)   show this position
//   ui.steps()                   new moves are waiting in game.inbox
//   ui.steady()                  the connection is back and nothing changed meanwhile
//   ui.status()                  the connection or the players present changed
//   ui.refused(code)             the server turned a move down
//   ui.leave()                   back to the start screen
//   ui.open, ui.close, ui.esc, ui.badge    dialogs, from app.js
const API = new URL('../api/', import.meta.url), KEYS = 'spqr-en-ligne';
let ui = null, game = null, server = false, name = '', third = 'neutral', level = 'normal';

// Keys of the seats this device holds, newest first: [{ code, token }]
const keys = () => { try { const l = JSON.parse(localStorage.getItem(KEYS)); return Array.isArray(l) ? l : []; } catch { return []; } };
const store = list => { try { localStorage.setItem(KEYS, JSON.stringify(list.slice(0, 10))); } catch {} };
const forget = code => store(keys().filter(k => k.code !== code));
const remember = (code, token) => store([{ code, token }, ...keys().filter(k => k.code !== code)]);
export const lastCode = () => server && keys()[0]?.code || null;
export const available = () => server;

const address = (extra = '') => location.origin + location.pathname + extra;
const inviteLink = code => address(`?partie=${code}`);
const showCode = code => `${code.slice(0, 4)} ${code.slice(4)}`;
// Accepts a code, an invitation link or a personal link.
export function readLink(text) {
  const own = /retour=([A-Z0-9]{8})\.([0-9a-f]{32})/.exec(text); if (own) return { code: own[1], token: own[2] };
  const code = (/partie=([A-Za-z0-9]{8})/.exec(text)?.[1] ?? text.replace(/[\s-]/g, '')).toUpperCase();
  return /^[A-Z0-9]{8}$/.test(code) ? { code } : null;
}
async function call(path, data) {
  try {
    const r = await fetch(new URL(path, API), data ? { method: 'POST', body: JSON.stringify(data) } : {});
    return await r.json();
  } catch { return { error: 'network' }; }
}
const TROUBLE = {
  network: 'Le serveur ne répond pas. Vérifiez la connexion Internet et réessayez.', busy: 'Le serveur n’a pas pu créer la partie. Réessayez.',
  unknown: 'Cette partie n’existe pas ou n’existe plus. Vérifiez le code.', code: 'Le code a 8 lettres et chiffres. Vous pouvez aussi coller le lien reçu.',
  full: 'Toutes les places sont prises. Si l’une d’elles est la vôtre, ouvrez votre lien personnel : il est dans le Menu de l’appareil où vous avez commencé.',
};

// ---------- the connection
class Game {
  constructor(code, token) {
    Object.assign(this, { code, token, side: -1, seats: [], left: [], robots: [], seq: -1, inbox: [], online: false, waiting: false, closed: false, tries: 0, started: false });
    this.wake = () => document.visibilityState === 'visible' && this.check();
    document.addEventListener('visibilitychange', this.wake); addEventListener('online', this.wake);
    // While someone else has to play, also ask whether they are still there.
    this.beat = setInterval(() => { this.wake(); if (this.online && this.started && document.visibilityState === 'visible' && ui.waiting()) this.ws?.send('{"t":"qui"}'); }, 25000);
    this.connect();
  }
  connect() {
    clearTimeout(this.retry); clearTimeout(this.pong);
    const url = new URL(`parties/${this.code}/ws`, API); url.protocol = url.protocol.replace('http', 'ws');
    const ws = this.ws = new WebSocket(url);
    ws.onopen = () => ws.send(JSON.stringify({ t: 'bonjour', token: this.token }));
    ws.onmessage = e => { if (ws === this.ws) { clearTimeout(this.pong); if (e.data !== 'pong') this.receive(JSON.parse(e.data)); } };
    ws.onclose = () => { if (ws === this.ws) this.dropped(); };
    this.pong = setTimeout(() => this.dropped(), 10000);
  }
  dropped() {
    clearTimeout(this.pong); clearTimeout(this.retry);
    const old = this.ws; this.ws = null; try { old?.close(); } catch {}
    if (this.closed) return;
    this.online = this.waiting = false;
    this.retry = setTimeout(() => this.connect(), Math.min(15000, 1000 * 2 ** this.tries++));
    ui.status();
  }
  // An iPad that slept may hold a dead connection without knowing it.
  check() {
    if (this.closed) return;
    if (!this.ws) { this.tries = 0; return this.connect(); }
    if (this.ws.readyState !== WebSocket.OPEN) return;
    clearTimeout(this.pong); this.ws.send('ping'); this.pong = setTimeout(() => { this.tries = 0; this.dropped(); }, 5000);
  }
  receive(m) {
    if (m.t === 'inconnu') { this.leave(); forget(this.code); ui.leave(); return trouble('unknown'); }
    if (m.t === 'etat') {
      const same = this.started && m.seq === this.seq;
      Object.assign(this, { online: true, tries: 0, waiting: false, side: m.side, seats: m.seats, level: m.level });
      if (!m.state) return lobby();
      if (same) return ui.steady();
      this.seq = m.seq; this.inbox = []; this.started = true;
      return ui.snapshot(m);
    }
    if (m.t === 'coups') {
      this.waiting = false; this.seq = m.steps.at(-1).seq; this.inbox.push(...m.steps);
      return ui.steps();
    }
    if (m.t === 'presents') {
      this.robots = m.robots; this.left = m.left.map(ms => ms === null ? null : Date.now() + ms);
      clearTimeout(this.soon); const next = Math.min(...this.left.filter(t => t > Date.now()));
      if (next < Infinity) this.soon = setTimeout(() => ui.status(), next - Date.now() + 500);
      return this.started ? ui.status() : undefined;
    }
    if (m.t === 'refus') { this.waiting = false; ui.refused(m.code); }
  }
  isAway(side) { return (this.left[side] ?? null) !== null && !this.inbox.length; }
  canReplace(side) { return this.online && this.isAway(side) && this.left[side] <= Date.now(); }
  replace() { if (this.online && !this.waiting) this.ws.send(JSON.stringify({ t: 'robot', seq: this.seq })); }
  // One move at a time: the server answers before the next one leaves.
  play(action) {
    if (!this.online || this.waiting || this.inbox.length) return false;
    this.waiting = true; this.ws.send(JSON.stringify({ t: 'coup', seq: this.seq, action })); return true;
  }
  again() { if (this.online) this.ws.send(JSON.stringify({ t: 'revanche' })); }
  leave() {
    this.closed = true; clearTimeout(this.retry); clearTimeout(this.pong); clearTimeout(this.soon); clearInterval(this.beat);
    document.removeEventListener('visibilitychange', this.wake); removeEventListener('online', this.wake);
    const ws = this.ws; this.ws = null; try { ws?.close(); } catch {}
    if (game === this) game = null;
    history.replaceState(null, '', location.pathname);
  }
}
function enter(code, token) {
  game?.leave(); remember(code, token);
  history.replaceState(null, '', `?partie=${code}`);
  game = new Game(code, token);
  ui.enter(game);
  ui.open('<h2>Partie en ligne</h2><p>Connexion…</p><div class="row"><button data-do="quit">Quitter</button></div>', quit, true);
}
const quit = d => { if (d.do === 'quit') { game?.leave(); ui.leave(); } };

// ---------- screens
function trouble(code, back = showOnline) {
  ui.open(`<h2>Partie en ligne</h2><p>${TROUBLE[code] ?? TROUBLE.network}</p><div class="row"><button class="gold" data-do="back">Retour</button></div>`, () => back(), true);
}
const nameField = () => `<h3>Votre nom</h3><input type="text" id="me" maxlength="12" autocomplete="off" aria-label="Votre nom" value="${ui.esc(name)}">`;
const readName = () => { name = document.getElementById('me')?.value.trim() ?? name; };
const LEVELS = { easy: 'Facile', normal: 'Normal' };
const THIRD = { human: ['Joueur', 'Trois joueurs, chacun sur son appareil.'], bot: ['Robot', 'Deux joueurs contre un robot.'], neutral: ['Neutres', 'Deux joueurs. Les Neutres ne font que se défendre.'] };
export function showOnline() {
  const typed = document.getElementById('code')?.value ?? '';
  ui.open(`<h2>Jouer en ligne</h2><p>Chacun joue sur son propre appareil. Vos cartes restent secrètes.</p>${nameField()}
    <h3>Troisième camp</h3><div class="seg">${Object.entries(THIRD).map(([k, [title]]) => `<button data-third="${k}" aria-pressed="${k === third}">${title}</button>`).join('')}</div><p style="font-size:16px;margin-top:6px">${THIRD[third][1]}</p>
    ${third === 'bot' ? `<h3>Niveau du robot</h3><div class="seg">${Object.entries(LEVELS).map(([k, title]) => `<button data-level="${k}" aria-pressed="${k === level}">${title}</button>`).join('')}</div>` : ''}
    <div class="row"><button class="gold" data-do="create" style="flex:1">Créer une partie</button></div>
    <h3>Vous avez reçu un code ou un lien ?</h3><div class="join"><input type="text" id="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Code de la partie" aria-label="Code ou lien de la partie" value="${ui.esc(typed)}"><button data-do="join">Rejoindre</button></div>
    <div class="row"><button data-do="back">Retour</button></div>`, async (d, b) => {
    readName();
    if (d.third) { third = d.third; return showOnline(); }
    if (d.level) { level = d.level; return showOnline(); }
    if (d.do === 'back') return ui.leave();
    if (d.do === 'join') { const link = readLink(document.getElementById('code').value); return link ? follow(link) : trouble('code'); }
    b.disabled = true;
    const r = await call('parties', { name, third, level, cards: ui.cards() });
    r.error ? trouble(r.error) : enter(r.code, r.token);
  }, true);
}
// Opens a game: straight in with a key, otherwise by taking a free seat.
async function follow({ code, token = keys().find(k => k.code === code)?.token }) {
  if (token) return enter(code, token);
  const r = await call(`parties/${code}`);
  if (r.error) return trouble(r.error);
  if (r.seats.every(x => x.taken)) return trouble('full');
  const hosts = r.seats.filter(x => x.kind === 'human' && x.taken).map(x => ui.esc(x.name));
  ui.open(`<h2>Invitation</h2><p>${hosts.join(' et ')} vous ${hosts.length > 1 ? 'invitent' : 'invite'} à une partie de SPQR.</p>${nameField()}
    <div class="row"><button class="gold" data-do="join" style="flex:1">Rejoindre la partie</button><button data-do="back">Retour</button></div>`, async (d, b) => {
    readName();
    if (d.do !== 'join') { history.replaceState(null, '', location.pathname); return ui.leave(); }
    b.disabled = true;
    const seat = await call(`parties/${code}/rejoindre`, { name });
    seat.error ? trouble(seat.error) : enter(code, seat.token);
  }, true);
}
export const resume = () => follow(keys()[0]);

// Shares with the iPad's own sheet when there is one, and copies otherwise.
async function share(url, title, button) {
  if (navigator.share) { try { await navigator.share({ title, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); button.textContent = 'Lien copié'; }
  catch { const i = document.getElementById('link'); i.hidden = false; i.value = url; i.focus(); i.select(); }
}
const linkBox = '<input type="text" id="link" readonly hidden aria-label="Lien à copier" style="margin-top:12px">';
function lobby() {
  const { code, seats, side } = game;
  ui.open(`<h2>En attente des joueurs</h2><p>Envoyez l’invitation. La partie commence dès que tout le monde est là.</p>
    <p class="code">${showCode(code)}</p>
    <div class="row" style="margin-top:8px"><button class="gold" data-do="share" style="flex:1">Envoyer l’invitation</button></div>${linkBox}
    <ul class="who">${seats.map((x, i) => `<li>${ui.badge(i)}<span>${x.taken ? `<b>${x.kind === 'neutral' ? 'Neutres' : ui.esc(x.name)}</b>${x.kind === 'bot' ? ` (robot ${LEVELS[game.level].toLowerCase()})` : i === side ? ' (vous)' : ''}` : 'Place libre'}</span></li>`).join('')}</ul>
    <div class="row"><button data-do="quit">Quitter</button></div>`, (d, b) => d.do === 'share' ? share(inviteLink(code), 'Partie de SPQR', b) : quit(d), true);
}
export function showDevice(back) {
  ui.open(`<h2>Changer d’appareil</h2><p>Ce lien personnel ouvre votre place dans cette partie, avec vos cartes. Gardez-le pour vous.</p><p>Il sert aussi si vous passez de Safari à l’icône de l’écran d’accueil : collez-le dans « Jouer en ligne ».</p>
    <div class="row"><button class="gold" data-do="share">Envoyer ou copier le lien</button><button data-do="back">Retour</button></div>${linkBox}`, (d, b) => d.do === 'share' ? share(address(`#retour=${game.code}.${game.token}`), 'Ma place dans SPQR', b) : back());
}

// Looks for a server. On GitHub Pages there is none, and online play stays hidden.
export async function init(hooks) {
  ui = hooks;
  const link = readLink(location.hash) ?? (location.search.includes('partie=') ? readLink(location.search) : null);
  server = (await call('etat')).online === true;
  if (server && link) { if (link.token) history.replaceState(null, '', location.pathname); follow(link); }
  else if (server) ui.found();
}
