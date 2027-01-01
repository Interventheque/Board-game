// Online play: the link to the server, and the screens to create, join and rejoin
// a game. app.js still draws the board; it receives moves through `ui`:
//   ui.snapshot(state message)   show this position
//   ui.steps()                   new moves are waiting in game.inbox
//   ui.steady()                  the connection is back and nothing changed meanwhile
//   ui.status()                  the connection or the players present changed
//   ui.refused(code)             the server turned a move down
//   ui.leave()                   back to the start screen
//   ui.touch(p), ui.skip(), ui.pace(v)    at a table, on a phone: what the board passes on
//   ui.rolled(seq), ui.judged(seq, k)      at a table: the defender has thrown their dice; the board has compared them
//   ui.aim(choice)               at a table, on the board: what the player to move has chosen
//   ui.shared(side, yes)         a phone asked to play for someone whose own phone is off
//   ui.seat(side, picture)       at a table, on the board: the code that brings a player back, or null once it is used
//   ui.places(done)              ask each player, on the board, where they sit
//   ui.open, ui.close, ui.esc, ui.badge    dialogs, from app.js
import { qr } from './qr.js';
import { W } from './world.js';
export const BOARD = 3;   // the side of the device that shows the map of a table game
const API = new URL('../api/', import.meta.url), KEYS = 'spqr-en-ligne';
let ui = null, game = null, server = false, name = '', third = 'neutral', level = 'normal', crew = { sides: ['human', 'human', 'neutral'], levels: ['normal', 'normal', 'normal'] };
try { const o = JSON.parse(localStorage.getItem('spqr-table')); if (o?.sides?.length === 3 && o?.levels?.length === 3) crew = o; } catch {}

// Keys of the seats this device holds, newest first: [{ code, token }]
const keys = () => { try { const l = JSON.parse(localStorage.getItem(KEYS)); return Array.isArray(l) ? l : []; } catch { return []; } };
const save = (code, token, with1) => store([{ code, token, with: with1 }, ...keys().filter(k => k.code !== code)]);
const store = list => { try { localStorage.setItem(KEYS, JSON.stringify(list.slice(0, 10))); } catch {} };
const forget = code => store(keys().filter(k => k.code !== code));
export const lastCode = () => server && keys()[0]?.code || null;
export const available = () => server;

const address = (extra = '') => location.origin + location.pathname + extra;
const inviteLink = code => address(`?partie=${code}`);
const showCode = code => `${code.slice(0, 4)} ${code.slice(4)}`;
// Accepts a code, an invitation link or a personal link.
export function readLink(text) {
  const place = /place=([A-Z0-9]{8})\.([0-9a-f]{16})/.exec(text); if (place) return { code: place[1], key: place[2] };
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
  used: 'Ce code a déjà servi ou a expiré. Affichez-en un nouveau sur l’iPad de la table : Menu, Joueurs.',
  unknown: 'Cette partie n’existe pas ou n’existe plus. Vérifiez le code.', code: 'Le code a 8 lettres et chiffres. Vous pouvez aussi coller le lien reçu.',
  full: 'Toutes les places sont prises. Si l’une d’elles est la vôtre, ouvrez votre lien personnel : il est dans le Menu de l’appareil où vous avez commencé.',
};

// ---------- the connection
class Game {
  // others: keys of the other seats this phone holds, around a table; held: their sides.
  constructor(code, token, others = []) {
    Object.assign(this, { code, token, others, held: [], side: -1, seats: [], left: [], robots: [], kept: [], table: false, board: true, seq: -1, inbox: [], online: false, waiting: false, closed: false, tries: 0, started: false });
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
    ws.onopen = () => ws.send(this.greeting());
    ws.onmessage = e => { if (ws === this.ws) { clearTimeout(this.pong); if (e.data !== 'pong') this.receive(JSON.parse(e.data)); } };
    ws.onclose = () => { if (ws === this.ws) this.dropped(); };
    this.pong = setTimeout(() => this.dropped(), 10000);
  }
  greeting() { return JSON.stringify({ t: 'bonjour', token: this.token, ...(this.others.length ? { avec: this.others } : {}) }); }
  greet() { save(this.code, this.token, this.others); if (this.online) this.ws.send(this.greeting()); }
  // The phone passes to the next player who shares it.
  handTo(side) { const i = this.held.indexOf(side); if (i < 0 || !this.online) return; this.others.push(this.token); this.token = this.others.splice(i, 1)[0]; this.greet(); }
  hold(token) { if (token !== this.token && !this.others.includes(token)) this.others.push(token); this.greet(); }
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
      this.table = !!m.table; ui.world(m.map);
      const same = this.started && m.seq === this.seq && m.side === this.side; if (m.held) this.held = m.held;
      Object.assign(this, { online: true, tries: 0, waiting: false, side: m.side, seats: m.seats, level: m.level, levels: m.levels });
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
      this.robots = m.robots; this.kept = m.kept ?? []; this.board = m.board !== false; this.told = ''; ui.present?.(); this.left = m.left.map(ms => ms === null ? null : Date.now() + ms);
      clearTimeout(this.soon); const next = Math.min(...this.left.filter(t => t > Date.now()));
      if (next < Infinity) this.soon = setTimeout(() => ui.status(), next - Date.now() + 500);
      return this.started ? ui.status() : undefined;
    }
    if (m.t === 'place') ui.seat(m.side, m.key && qr(address(`?place=${this.code}.${m.key}`)));
    if (m.t === 'refus') { this.waiting = false; ui.refused(m.code); }
    if (m.t === 'partage') { if (m.token) this.hold(m.token); ui.shared(m.side, !!m.token); }
    if (m.t === 'repris') {
      if (m.side === this.side) this.token = this.others.shift(); else { const i = this.held.indexOf(m.side); if (i >= 0) this.others.splice(i, 1); }
      this.greet();
    }
    if (m.t === 'touche') ui.touch(m.p, m.at);
    if (m.t === 'passe') ui.skip();
    if (m.t === 'lance') ui.rolled(m.at);
    if (m.t === 'juge') ui.judged(m.at, m.k);
    if (m.t === 'allure') ui.pace(m.v, m.d);
    if (m.t === 'vise') ui.aim(m);
  }
  isAway(side) { return (this.left[side] ?? null) !== null && !this.inbox.length; }
  canReplace(side) { return this.online && this.isAway(side) && this.left[side] <= Date.now(); }
  replace() { if (this.online && !this.waiting) this.ws.send(JSON.stringify({ t: 'robot', seq: this.seq })); }
  // One move at a time: the server answers before the next one leaves.
  play(action) {
    if (!this.online || this.waiting || this.inbox.length) return false;
    this.waiting = true; this.ws.send(JSON.stringify({ t: 'coup', seq: this.seq, action })); return true;
  }
  // At a table: the board sends touches and the speed of the animations, a phone sends what its player chose.
  send(message) { if (this.online) this.ws.send(JSON.stringify(message)); }
  aim(choice) { const text = JSON.stringify({ t: 'vise', ...choice }); if (this.online && text !== this.told) { this.told = text; this.ws.send(text); } }
  again() { if (this.online) this.ws.send(JSON.stringify({ t: 'revanche' })); }
  leave() {
    this.closed = true; clearTimeout(this.retry); clearTimeout(this.pong); clearTimeout(this.soon); clearInterval(this.beat);
    document.removeEventListener('visibilitychange', this.wake); removeEventListener('online', this.wake);
    const ws = this.ws; this.ws = null; try { ws?.close(); } catch {}
    if (game === this) game = null;
    history.replaceState(null, '', location.pathname);
  }
}
function enter(code, token, others = []) {
  game?.leave(); save(code, token, others);
  history.replaceState(null, '', `?partie=${code}`);
  game = new Game(code, token, others);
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
const tableHelp = 'Posez cet iPad à plat au milieu de la table : il montre seulement la carte. Chaque joueur prend son téléphone, avec ses boutons et ses cartes.';
// Who plays around the table: one person is enough, robots or the Neutres take the other sides.
function showTable() {
  const kinds = { human: 'Joueur', bot: 'Robot', neutral: 'Neutres' }, people = crew.sides.filter(x => x === 'human').length;
  const seg = list => `<div class="seg">${list.map(([data, on, title, off]) => `<button ${data} aria-pressed="${on}" ${off ? 'disabled' : ''}>${title}</button>`).join('')}</div>`;
  ui.open(`<h2>Mode table</h2><p>${tableHelp} Jeu : <b>${W.name}</b>.</p><h3>Qui joue ?</h3><ul class="folk crew">${crew.sides.map((kind, side) => `<li>${ui.badge(side)}<span>${seg(Object.entries(kinds).filter(([k]) => k !== 'neutral' || side === 2).map(([k, title]) => [`data-side="${side}" data-kind="${k}"`, k === kind, title, kind === 'human' && k !== 'human' && people === 1]))}</span>${kind === 'bot' ? seg(Object.entries(LEVELS).map(([k, title]) => [`data-side="${side}" data-level="${k}"`, crew.levels[side] === k, title])) : ''}</li>`).join('')}</ul>
    <p>${people === 1 ? 'Vous jouez seul. Il faut un seul téléphone.' : `${people} joueurs, chacun avec son téléphone.`}</p>
    <div class="row"><button class="gold" data-do="create" style="flex:1">Préparer la table</button></div><div class="row"><button data-do="back">Retour</button></div>`, async (d, b) => {
    if (d.kind) crew.sides[+d.side] = d.kind;
    if (d.level) crew.levels[+d.side] = d.level;
    if (d.kind || d.level) { try { localStorage.setItem('spqr-table', JSON.stringify(crew)); } catch {} return showTable(); }
    if (d.do === 'back') return ui.leave();
    b.disabled = true;
    const r = await call('parties', { ...crew, ...ui.choice(), table: true });
    r.error ? trouble(r.error, showTable) : enter(r.code, r.token);
  }, true);
}
export function showOnline(table = false) {
  if (table) return showTable();
  const typed = document.getElementById('code')?.value ?? '';
  ui.open(`<h2>Jouer en ligne</h2><p>Chacun joue sur son propre appareil. Vos cartes restent secrètes. Jeu : <b>${W.name}</b>.</p>${nameField()}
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
    const r = await call('parties', { name, third, level, ...ui.choice() });
    r.error ? trouble(r.error, () => showOnline()) : enter(r.code, r.token);
  }, true);
}
// Opens a game: straight in with a key, otherwise by taking a free seat.
async function follow({ code, token, key }) {
  if (key) {
    const seat = await call(`parties/${code}/place`, { key }); if (seat.error) return trouble(seat.error);
    // This phone may already hold another seat of the same game: it then plays both.
    const mine = keys().find(k => k.code === code), rest = mine ? [mine.token, ...(mine.with ?? [])].filter(t => t !== seat.token) : [];
    history.replaceState(null, '', location.pathname); return enter(code, seat.token, rest);
  }
  const own = keys().find(k => k.code === code); if (!token && own) return enter(code, own.token, own.with);
  if (token) return enter(code, token);
  const r = await call(`parties/${code}`);
  if (r.error) return trouble(r.error);
  if (r.jeu === 'trains') { location.href = `trains/?partie=${code}`; return; }   // the code of a table of the other game
  if (r.seats.every(x => x.taken)) return trouble('full');
  ui.world(r.map); const hosts = r.seats.filter(x => x.kind === 'human' && x.taken).map(x => ui.esc(x.name));
  ui.open(`<h2>Invitation</h2><p>${r.table ? 'Prenez place à la table. La carte est sur l’iPad, et ce téléphone servira à vos boutons et à vos cartes.' : `${hosts.join(' et ')} vous ${hosts.length > 1 ? 'invitent' : 'invite'} à une partie de ${W.name}.`}</p>${nameField()}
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
const backToLobby = () => { ui.close(); if (game && !game.started) lobby(); };
function lobby() {
  const { code, seats, side } = game;
  const people = seats.map((x, i) => `<li>${ui.badge(i)}<span>${x.taken ? `<b>${x.kind === 'neutral' ? 'Neutres' : ui.esc(x.name)}</b>${x.kind === 'bot' ? ` (robot ${LEVELS[game.levels?.[i] ?? game.level].toLowerCase()})` : i === side ? ' (vous)' : game.held.includes(i) ? ' (sur ce téléphone)' : ''}` : 'Place libre'}</span></li>`).join('');
  if (side === BOARD && seats.every(x => x.taken)) return ui.places(() => game?.send({ t: 'assis' }));
  if (side === BOARD) return ui.open(`<h2>À vos téléphones</h2><div class="table-lobby">${qr(inviteLink(code))}<div><p>${seats.filter(x => x.kind === 'human').length === 1 ? 'Ouvrez l’appareil photo de votre téléphone et visez ce code. La partie commence ensuite.' : 'Chaque joueur ouvre l’appareil photo de son téléphone et vise ce code. La partie commence dès que tout le monde est là.'}</p><p class="code">${showCode(code)}</p><ul class="who">${people}</ul></div></div>
    <div class="row"><button data-do="share">Envoyer l’invitation</button><button data-do="quit">Quitter</button></div>${linkBox}`, (d, b) => d.do === 'share' ? share(inviteLink(code), `Partie de ${W.name}`, b) : quit(d), true);
  // Someone reading the guide goes on reading while the others arrive.
  if (game.table && document.querySelector('#dlg[open] .learn')) return;
  if (game.table) return ui.open(`<h2>Vous êtes à la table</h2><p>${seats.every(x => x.taken) ? 'Regardez l’iPad : chacun y touche sa place.' : 'En attente des autres joueurs.'}</p><ul class="who">${people}</ul>
    <div class="row"><button class="gold" data-do="guide" style="flex:1">Voir comment jouer à la table</button></div><p style="font-size:16px;margin-top:6px">Où toucher, sur l’iPad ou sur votre téléphone. Le guide reste dans le menu.</p>
    <div class="row">${seats.some(x => !x.taken) ? '<button data-do="add">Ajouter un joueur sur ce téléphone</button>' : ''}<button data-do="quit">Quitter</button></div>`, d => d.do === 'guide' ? ui.guide(backToLobby) : d.do === 'add' ? addPlayer() : quit(d), true);
  ui.open(`<h2>En attente des joueurs</h2><p>Envoyez l’invitation. La partie commence dès que tout le monde est là.</p>
    <p class="code">${showCode(code)}</p>
    <div class="row" style="margin-top:8px"><button class="gold" data-do="share" style="flex:1">Envoyer l’invitation</button></div>${linkBox}
    <ul class="who">${people}</ul>
    <div class="row"><button data-do="quit">Quitter</button></div>`, (d, b) => d.do === 'share' ? share(inviteLink(code), `Partie de ${W.name}`, b) : quit(d), true);
}
// Around a table: two players on one phone, for someone who has none.
function addPlayer() {
  const mine = game;
  ui.open(`<h2>Un joueur de plus</h2><p>Vous partagez ce téléphone. À chaque tour, il demande de passer à l’autre joueur, et les cartes restent cachées.</p><h3>Son nom</h3><input type="text" id="me" maxlength="12" autocomplete="off" aria-label="Son nom">
    <div class="row"><button class="gold" data-do="add" style="flex:1">Ajouter</button><button data-do="back">Retour</button></div>`, async (d, b) => {
    if (d.do !== 'add') return lobby();
    const name = document.getElementById('me').value.trim(); b.disabled = true;
    const seat = await call(`parties/${mine.code}/rejoindre`, { name });
    if (game !== mine) return;
    seat.error ? trouble(seat.error, lobby) : mine.hold(seat.token);
  }, true);
}
export function showDevice(back) {
  ui.open(`<h2>Changer d’appareil</h2><p>Ce lien personnel ouvre votre place dans cette partie, avec vos cartes. Gardez-le pour vous.</p><p>Il sert aussi si vous passez de Safari à l’icône de l’écran d’accueil : collez-le dans « Jouer en ligne ».</p>
    <div class="row"><button class="gold" data-do="share">Envoyer ou copier le lien</button><button data-do="back">Retour</button></div>${linkBox}`, (d, b) => d.do === 'share' ? share(address(`#retour=${game.code}.${game.token}`), `Ma place dans ${W.name}`, b) : back());
}

// Looks for a server. On GitHub Pages there is none, and online play stays hidden.
export async function init(hooks) {
  ui = hooks;
  const link = readLink(location.hash) ?? (/partie=|place=/.test(location.search) ? readLink(location.search) : null);
  server = (await call('etat')).online === true;
  if (server && link) { if (link.token) history.replaceState(null, '', location.pathname); follow(link); }
  else if (server) ui.found();
}
