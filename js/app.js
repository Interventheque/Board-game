// Display and touch controls for one shared screen. Every move goes through
// play() in rules.js; this file never changes the game state itself.
import { REGIONS, PROVINCES, SEA } from './map-data.js';
import { SHAPES } from './map-shapes.js';
import * as G from './rules.js';

const $ = id => document.getElementById(id);
const SAVE = 'spqr-partie-1', TINT = ['#a3181d', '#1a4a94', '#ece4d2'], EDGE = ['#fff3d6', '#fff3d6', '#33261a'];
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const many = (n, one, more = one + 's') => `${n} ${n > 1 ? more : one}`;
const armies = n => many(n, 'armée');
const random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
const name = p => PROVINCES[p].name;

let s = null, names = ['Rouge', 'Bleu'];
let from = null, to = null, amount = 1, step = 1, battle = null, note = '';
const who = side => s.sides[side] === 'neutral' ? 'Neutres' : names[side];

const PROBLEMS = {
  notYours: 'Cette province n’est pas à vous.', placeNeutral: 'Il reste à placer l’armée neutre : touchez un losange.',
  placeOwn: 'L’armée neutre est déjà placée. Touchez une de vos provinces.', mustTrade: 'Vous avez 5 cartes ou plus : échangez d’abord une série.',
  armiesLeft: 'Placez d’abord toutes vos armées.', needTwo: 'Il faut au moins 2 armées pour attaquer.', badTarget: 'Cette province n’est pas voisine.',
  notConnected: 'Vos provinces ne sont pas reliées.', badNumber: 'Il ne reste plus d’armées à placer.',
};
const PHASES = { setup: 'Placement', reinforce: 'Renforts', attack: 'Attaque', occupy: 'Conquête', fortify: 'Fortification', over: 'Victoire' };

// ---------- playing a move
function save() { try { localStorage.setItem(SAVE, JSON.stringify({ s, names })); } catch {} }
function load() {
  try { const d = JSON.parse(localStorage.getItem(SAVE)); if (d?.s?.version === 1 && d.s.phase !== 'over') return d; } catch {}
  return null;
}
function move(action) {
  let result;
  try { result = G.play(s, action, random); } catch (e) {
    if (!(e instanceof G.RuleError)) throw e;
    note = PROBLEMS[e.code] ?? 'Ce coup n’est pas permis.'; draw(); return false;
  }
  const before = s; s = result.state; note = ''; save();
  if (s.turn !== before.turn || s.phase !== before.phase && s.phase !== 'occupy' && before.phase !== 'occupy') from = to = battle = null;
  let turn = null, drew = null, won = null;
  for (const e of result.events) {
    if (e.type === 'battle') { battle = e; onBattle(e); }
    if (e.type === 'turn') turn = e;
    if (e.type === 'card') drew = e.player;
    if (e.type === 'win') won = e.player;
    if (e.type === 'traded') note = `+${armies(e.value)}${e.extra !== null ? `, et 2 de plus en ${name(e.extra)}` : ''}.`;
    if (e.type === 'eliminated') note = `${who(e.player)} n’a plus de province.`;
  }
  if (s.phase === 'over') { from = to = battle = null; note = ''; }
  if (s.phase === 'occupy') amount = s.occupy.max;
  draw();
  s.armies.forEach((n, p) => n !== before.armies[p] && bump(p));
  if (won !== null) showWin(); else if (turn) showTurn(turn, drew);
  return true;
}
function onBattle(b) {
  if (b.conquered) { from = b.to; to = null; if (s.phase === 'occupy') from = b.from; }
  else if (s.armies[b.from] < 2) { to = null; }
  if (b.lostA) lossMark(b.from, b.lostA);
  if (b.lostD) lossMark(b.to, b.lostD);
}

// ---------- map
const map = $('map');
const token = (side, n) => {
  const a = `fill="url(#g${side})" stroke="${EDGE[side]}" stroke-width="1.1"`;
  const shape = side === 0 ? `<circle r="7.6" ${a}/>` : side === 1 ? `<rect x="-7" y="-7" width="14" height="14" rx="2" ${a}/>` : `<path d="M0-9.8L9.8 0 0 9.8-9.8 0Z" ${a}/>`;
  return shape + (n === undefined ? '' : `<text y="3.1" fill="${EDGE[side]}">${n}</text>`);
};
const badge = side => `<svg viewBox="-10.6 -10.6 21.2 21.2" aria-hidden="true">${token(side)}</svg>`;
function buildMap() {
  const grad = TINT.map((c, i) => `<radialGradient id="g${i}" cx=".35" cy=".28" r=".95"><stop offset="0" stop-color="${['#dd4a43', '#4a86d8', '#ffffff'][i]}"/><stop offset=".55" stop-color="${c}"/><stop offset="1" stop-color="${['#6d0c10', '#0d2a5c', '#c3b696'][i]}"/></radialGradient>`).join('');
  const label = (p, i) => { const up = p.name === 'Magna Graecia'; return `<text class="nm" id="n${i}" x="${p.x + (up ? 9 : 0)}" y="${up ? p.y - 9.4 : p.y + 14.4}">${p.name}</text>`; };
  map.innerHTML = `<defs>${grad}</defs><image href="img/map.jpg" width="380" height="300" preserveAspectRatio="none"/>
    <text class="sea-name" x="205" y="222">MARE NOSTRUM</text><text class="sea-name" x="316" y="141" style="font-size:5.4px">PONTVS EVXINVS</text>
    <text class="sea-name" transform="translate(15 92) rotate(-80)" style="font-size:6px">OCEANVS</text>
    <text class="sea-name wild" x="92" y="272">SAHARA</text><text class="sea-name wild" x="262" y="78" style="font-size:6px">SARMATIA</text>`
    + PROVINCES.map((p, i) => `<path class="p" id="p${i}" data-p="${i}" d="${SHAPES[i]}"/>`).join('')
    + SEA.map(([a, b], i) => {
      const A = PROVINCES[a], B = PROVINCES[b], d = Math.hypot(B.x - A.x, B.y - A.y), k = 9 / d;
      const x1 = A.x + (B.x - A.x) * k, y1 = A.y + (B.y - A.y) * k, x2 = B.x - (B.x - A.x) * k, y2 = B.y - (B.y - A.y) * k;
      return `<path class="route" id="r${i}" d="M${x1} ${y1}Q${(x1 + x2) / 2 + (y2 - y1) * .13} ${(y1 + y2) / 2 - (x2 - x1) * .13} ${x2} ${y2}"/>`;
    }).join('')
    + PROVINCES.map(label).join('') + PROVINCES.map((p, i) => `<g class="t" id="t${i}" transform="translate(${p.x} ${p.y})"></g>`).join('') + '<g id="fx"></g>';
}
function bump(p) { const t = $('t' + p); t.classList.remove('bump'); void t.getBoundingClientRect(); t.classList.add('bump'); }
function lossMark(p, n) {
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.setAttribute('transform', `translate(${PROVINCES[p].x + 9} ${PROVINCES[p].y - 6})`); g.innerHTML = `<text class="loss">−${n}</text>`;
  $('fx').append(g); setTimeout(() => g.remove(), 1300);
}
const choices = () => from === null ? [] : s.phase === 'attack' ? (s.armies[from] > 1 ? G.targets(s, from) : [])
  : s.phase === 'fortify' ? (s.armies[from] > 1 ? G.reachable(s, from) : []) : [];

map.addEventListener('click', e => {
  if (!s || s.phase === 'over') return;
  const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(map.getScreenCTM().inverse());
  const near = PROVINCES.map((p, i) => [Math.hypot(p.x - q.x, p.y - q.y), i]).sort((a, b) => a[0] - b[0])[0];
  tap(near[0] < 10 ? near[1] : e.target.dataset?.p === undefined ? null : +e.target.dataset.p);
});
function tap(p) {
  note = '';
  if (s.phase === 'occupy') return;
  if (p === null) { from = to = battle = null; return draw(); }
  if (s.phase === 'setup') return move({ type: 'place', p });
  if (s.phase === 'reinforce') return move({ type: 'place', p, n: Math.max(1, Math.min(step, s.reinforcements)) });
  if (from !== null && choices().includes(p)) { to = p; battle = null; amount = s.armies[from] - 1; return draw(); }
  if (p === from) { from = to = battle = null; return draw(); }
  if (s.owner[p] === s.turn) {
    battle = null; from = p; to = null;
    if (s.armies[p] < 2) note = s.phase === 'attack' ? PROBLEMS.needTwo : 'Il faut laisser au moins une armée ici.';
    else if (!choices().length) note = s.phase === 'attack' ? 'Aucun ennemi à côté de cette province.' : 'Cette province n’est reliée à aucune autre des vôtres.';
    return draw();
  }
  note = from === null ? 'Choisissez d’abord une de vos provinces.' : s.phase === 'attack' ? PROBLEMS.badTarget : PROBLEMS.notConnected;
  draw();
}

// ---------- panels
function message() {
  if (note) return note;
  const f = from !== null && name(from);
  switch (s.phase) {
    case 'setup': {
      const parts = []; if (s.step.own) parts.push(`${armies(s.step.own)} sur vos provinces`); if (s.step.neutral) parts.push('1 armée neutre sur un losange');
      return `Placez ${parts.join(' et ')}. Reste ${s.pool[s.turn]} à vous.`;
    }
    case 'reinforce': return s.hands[s.turn].length >= 5 ? PROBLEMS.mustTrade : s.reinforcements ? `Encore ${armies(s.reinforcements)} à placer. Touchez vos provinces.` : 'Tout est placé. Passez à l’attaque.';
    case 'attack': return from === null ? 'Touchez la province qui attaque.' : to === null ? `${f} : touchez la cible.` : `${f} attaque ${name(to)}. Choisissez vos dés.`;
    case 'occupy': return `${name(s.occupy.to)} est conquise ! Combien d’armées avancent ?`;
    case 'fortify': return from === null ? 'Un dernier déplacement ? Touchez la province de départ.' : to === null ? `${f} : touchez la province d’arrivée.` : `De ${f} vers ${name(to)}.`;
    default: return `${who(s.winner)} domine le monde romain.`;
  }
}
const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
const die = (n, side) => `<svg class="die" viewBox="0 0 34 34" role="img" aria-label="${n}"><rect width="34" height="34" rx="7" fill="${TINT[side]}"/>${PIPS[n].map(k => `<circle cx="${8.5 + (k - 1) % 3 * 8.5}" cy="${8.5 + Math.floor((k - 1) / 3) * 8.5}" r="3" fill="${EDGE[side]}"/>`).join('')}</svg>`;
function diceRow() {
  if (!battle) return '';
  const b = battle, loss = [b.lostA && `${who(s.turn)} perd ${b.lostA}`, b.lostD && `${s.sides[b.defender] === 'neutral' ? 'les Neutres perdent' : who(b.defender) + ' perd'} ${b.lostD}`].filter(Boolean).join(', ').replace(/^l/, 'L');
  const roller = s.sides[b.defender] === 'neutral' ? names[1 - s.turn] + ' lance pour les Neutres. ' : '';
  return `<div class="dice roll">${b.attack.map(n => die(n, s.turn)).join('')}<span class="gap"></span>${b.defend.map(n => die(n, b.defender)).join('')}<p>${b.rolls > 1 ? `${b.rolls} lancers. ` : esc(roller)}${esc(loss)}.</p></div>`;
}
const amountRow = (min, max) => `<div class="amount"><button data-add="-1" aria-label="Moins">−</button><input id="amt" type="range" min="${min}" max="${max}" value="${amount}" aria-label="Nombre d’armées"><button data-add="1" aria-label="Plus">+</button><output id="out">${amount}</output><button class="gold" data-go="ok" style="padding:0 14px;font-size:17px">Valider</button></div>`;
function actPanel() {
  if (s.phase === 'reinforce' && s.reinforcements > 1 && s.hands[s.turn].length < 5) {
    const opt = [1, 5, 999].filter(n => n !== 5 || s.reinforcements > 5);
    return `<h3>Armées par toucher</h3><div class="row">${opt.map(n => `<button data-step="${n}" class="${n === step ? 'gold' : ''}">${n === 999 ? 'Toutes' : n}</button>`).join('')}</div>`;
  }
  if (s.phase === 'occupy') return diceRow() + amountRow(s.occupy.min, s.occupy.max);
  if (s.phase === 'fortify' && to !== null) return `<h3>${name(from)} vers ${name(to)}</h3>` + amountRow(1, s.armies[from] - 1);
  if (s.phase === 'attack' && to !== null) {
    const most = Math.min(3, s.armies[from] - 1);
    return `<h3>${name(from)} (${s.armies[from]}) contre ${name(to)} (${s.armies[to]})</h3><div class="row">${[1, 2, 3].map(n => `<button data-dice="${n}" class="${n === most ? 'gold' : ''}" ${n > most ? 'disabled' : ''}>${many(n, 'dé')}</button>`).join('')}<button data-dice="all" class="all">Jusqu’au bout</button></div>` + diceRow();
  }
  return s.phase === 'attack' ? diceRow() : '';
}
function draw() {
  if (!s) return;
  const hits = choices(), focus = s.phase === 'occupy' ? [s.occupy.from, s.occupy.to] : from === null ? [] : to === null ? [from, ...hits] : [from, to];
  map.classList.toggle('dimmed', focus.length > 0);
  PROVINCES.forEach((_, i) => {
    $('p' + i).setAttribute('class', 'p' + (i === focus[0] ? ' sel' : focus.includes(i) ? ' hit' : ''));
    const t = $('t' + i), key = `${s.owner[i]}/${s.armies[i]}`;
    if (t.dataset.key !== key) { t.dataset.key = key; t.innerHTML = `<g>${token(s.owner[i], s.armies[i])}</g>`; }
    t.classList.toggle('on', focus.includes(i)); $('n' + i).classList.toggle('on', focus.includes(i));
  });
  SEA.forEach(([a, b], i) => $('r' + i).classList.toggle('on', focus.length > 0 && (a === focus[0] && focus.includes(b) || b === focus[0] && focus.includes(a))));
  $('scores').innerHTML = [0, 1, 2].map(side => {
    const mine = G.owned(s, side);
    return `<div class="score${side === s.turn ? ' on' : ''}">${badge(side)}<span><b>${esc(who(side))}</b>${mine.length} prov. · ${mine.reduce((t, p) => t + s.armies[p], 0)} arm.</span></div>`;
  }).join('');
  $('phase').textContent = `${who(s.phase === 'over' ? s.winner : s.turn)} · ${PHASES[s.phase]}`;
  $('msg').textContent = message();
  const m = $('main'), hand = s.hands[s.turn].length;
  m.textContent = { setup: 'Placement rapide', reinforce: hand >= 5 ? 'Échanger des cartes' : 'Passer à l’attaque', attack: 'Finir les attaques', occupy: 'Valider', fortify: 'Finir le tour', over: 'Nouvelle partie' }[s.phase];
  m.className = s.phase === 'setup' || s.phase === 'reinforce' && s.reinforcements && hand < 5 ? '' : 'gold';
  m.hidden = s.phase === 'occupy';
  m.disabled = s.phase === 'reinforce' && s.reinforcements > 0 && hand < 5;
  $('undo').hidden = s.phase !== 'setup' && s.phase !== 'reinforce'; $('undo').disabled = !s.placed.length;
  $('cards').hidden = s.phase === 'setup'; $('cards').textContent = `Cartes (${hand})`;
  $('regions').innerHTML = REGIONS.map((r, k) => `<div class="reg" style="--c:${r.color}"><span>${r.name}</span><b>+${r.bonus}</b><i>${PROVINCES.map((p, i) => p.region === k ? s.owner[i] : null).filter(o => o !== null).sort().map(o => `<span style="background:${TINT[o]}"></span>`).join('')}</i></div>`).join('');
  const html = actPanel(); $('act').hidden = !html; if (html) $('act').innerHTML = html;
}
$('act').addEventListener('input', e => { if (e.target.id === 'amt') { amount = +e.target.value; $('out').textContent = amount; } });
$('act').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.step) { step = +d.step; draw(); }
  if (d.add) { const i = $('amt'); amount = Math.max(+i.min, Math.min(+i.max, amount + +d.add)); i.value = amount; $('out').textContent = amount; }
  if (d.go) confirmAmount();
  if (d.dice) move({ type: 'attack', from, to, ...(d.dice === 'all' ? { all: true } : { dice: +d.dice }) });
});
function confirmAmount() {
  if (s.phase === 'occupy') { const o = s.occupy; if (move({ type: 'occupy', n: amount }) && s.phase === 'attack') { battle = null; from = s.armies[o.to] > 1 && G.targets(s, o.to).length ? o.to : s.armies[o.from] > 1 && G.targets(s, o.from).length ? o.from : null; draw(); } }
  else move({ type: 'fortify', from, to, n: amount });
}
$('main').onclick = () => {
  if (s.phase === 'setup') move({ type: 'autoSetup' });
  else if (s.phase === 'reinforce') s.hands[s.turn].length >= 5 ? showCards() : move({ type: 'endReinforce' });
  else if (s.phase === 'attack') move({ type: 'endAttack' });
  else if (s.phase === 'occupy') confirmAmount();
  else if (s.phase === 'fortify') move({ type: 'endTurn' });
  else showStart();
};
$('undo').onclick = () => move({ type: 'undo' });
$('cards').onclick = () => showCards();
$('menu').onclick = () => showMenu();

// ---------- dialogs
const dlg = $('dlg');
let onPick = null, locked = false;
function open(html, pick, mustAnswer = false) {
  dlg.innerHTML = html; onPick = pick; locked = mustAnswer;
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}
dlg.addEventListener('cancel', e => { if (locked) e.preventDefault(); });
dlg.addEventListener('click', e => {
  if (e.target === dlg && !locked) return dlg.close();
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.do === 'close') return dlg.close();
  onPick?.(b.dataset, b);
});

function showStart() {
  const old = load();
  open(`<div class="hero"><h1>SPQR</h1></div><h2>La conquête du monde romain</h2><p>Deux joueurs, un iPad. Éliminez l’autre joueur pour gagner. Les Neutres ne font que se défendre.</p>
    <div class="names"><label>Rouge<input type="text" id="n-red" maxlength="12" value="${esc(names[0])}"></label><label>Bleu<input type="text" id="n-blue" maxlength="12" value="${esc(names[1])}"></label></div>
    <div class="row">${old ? '<button class="gold" data-do="resume">Reprendre la partie</button>' : ''}<button class="${old ? '' : 'gold'}" data-do="new">Nouvelle partie</button><button data-do="rules">Règles</button></div>`, d => {
    if (d.do === 'rules') return showRules(showStart);
    names = ['n-red', 'n-blue'].map((id, i) => $(id).value.trim() || ['Rouge', 'Bleu'][i]);
    if (d.do === 'resume') s = old.s; else s = G.newGame(random);
    from = to = battle = null; note = ''; save(); dlg.close(); draw();
  }, true);
}
function showTurn(e, drew) {
  const i = e.income;
  open(`<h2>Au tour de ${esc(who(e.player))}</h2>${s.round > 1 ? `<p>Passez l’iPad à ${esc(who(e.player))}.${drew !== null ? ` ${esc(who(drew))} a gagné une carte.` : ''}</p>` : ''}
    <table class="sum"><tr><td>${i.provinces} provinces</td><td>+${i.base}</td></tr>${i.regions.map(r => `<tr><td>${REGIONS[r].name} entière</td><td>+${REGIONS[r].bonus}</td></tr>`).join('')}<tr><td>Renforts</td><td>${i.total}</td></tr></table>
    ${s.hands[e.player].length >= 5 ? '<p>Vous avez 5 cartes ou plus : il faudra échanger une série.</p>' : ''}
    <div class="row"><button class="gold" data-do="close">Commencer</button></div>`, null, true);
}
const ICONS = ['Légionnaire', 'Cavalier', 'Catapulte', 'Joker'];
const ICON = [
  '<path d="M7 27V15a11 11 0 0 1 22 0v12h-6v-9h-3v11h-4V18h-3v9z"/><path d="M4 9C8 1 28 1 32 9l-3 2C24 5 12 5 7 11z"/>',
  '<path d="M9 31c0-8 5-9 5-13l-6 3-3-4 7-9 4-2 1-4 4 4c7 2 10 9 9 25z"/>',
  '<path d="M3 26h28v3H3zM8 26l9-13 9 13h-4l-5-8-5 8z"/><path d="M14 17 27 5l2 2-13 12z"/><circle cx="29" cy="6" r="4"/><circle cx="9" cy="30" r="3"/><circle cx="26" cy="30" r="3"/>',
  '<path d="m18 2 4.5 10.500 11.500 1-8.700 7.500 2.700 11L18 26l-10 6 2.700-11L2 13.500l11.500-1z"/>'];
function face(id, on) {
  const c = G.card(id), icon = `<svg viewBox="0 0 36 34" fill="#6f171b" aria-hidden="true">${ICON[c.symbol]}</svg>`;
  let art = '';
  if (c.province >= 0) {
    const b = $('p' + c.province).getBBox(), pad = 3;
    art = `<svg viewBox="${b.x - pad} ${b.y - pad} ${b.width + 2 * pad} ${b.height + 2 * pad}" aria-hidden="true"><path d="${SHAPES[c.province]}" fill="${REGIONS[PROVINCES[c.province].region].color}" stroke="#2b1a12" stroke-width="1"/></svg>`;
  } else art = '<svg viewBox="0 0 60 30" aria-hidden="true"><text x="30" y="21" text-anchor="middle" font-family="Cinzel,serif" font-weight="700" font-size="17" fill="#6f171b">SPQR</text></svg>';
  return `<button class="card" data-card="${id}" aria-pressed="${on}">${art}${icon}<span>${c.province >= 0 ? name(c.province) : ''}<br>${ICONS[c.symbol]}</span></button>`;
}
function showCards(shown = false, chosen = [], bonus = null) {
  const hand = s.hands[s.turn], can = s.phase === 'reinforce', ok = G.isSet(chosen);
  const mine = ok && !s.cardBonusUsed ? chosen.map(c => G.card(c).province).filter(p => p >= 0 && s.owner[p] === s.turn) : [];
  if (!mine.includes(bonus)) bonus = mine[0] ?? null;
  open(`<h2>Cartes de ${esc(who(s.turn))}</h2>
    <p>${!hand.length ? 'Aucune carte. Conquérez au moins une province pendant votre tour pour en gagner une.' : !shown ? 'Vérifiez que l’autre joueur ne regarde pas.' : `Une série : trois symboles identiques ou trois différents. La prochaine vaut ${armies(G.setValue(s.trades))}.`}</p>
    ${hand.length ? `<div class="hand">${hand.map(id => shown ? face(id, chosen.includes(id)) : '<button class="card back" data-do="show" aria-label="Carte cachée">SPQR</button>').join('')}</div>` : ''}
    ${mine.length > 1 ? `<h3>2 armées de plus en</h3><div class="row pick" style="margin-top:6px">${mine.map(p => `<button data-bonus="${p}" aria-pressed="${p === bonus}">${name(p)}</button>`).join('')}</div>` : ''}
    <div class="row">${hand.length && !shown ? '<button class="gold" data-do="show">Retourner mes cartes</button>' : ''}${shown && can ? `<button class="gold" data-do="trade" ${ok ? '' : 'disabled'}>Échanger contre ${armies(G.setValue(s.trades))}</button>${G.findSet(hand) ? '<button data-do="find">Trouver une série</button>' : ''}` : ''}<button data-do="close">Fermer</button></div>
    ${shown && !can ? '<p style="margin-top:12px">Les échanges se font au début du tour, pendant les renforts.</p>' : ''}`, d => {
    if (d.do === 'show') showCards(true);
    else if (d.do === 'find') showCards(true, G.findSet(hand));
    else if (d.bonus) showCards(true, chosen, +d.bonus);
    else if (d.card && can) { const id = +d.card; showCards(true, chosen.includes(id) ? chosen.filter(c => c !== id) : [...chosen, id].slice(-3), bonus); }
    else if (d.do === 'trade') { dlg.close(); move({ type: 'trade', cards: chosen, bonus }); }
  });
}
function showMenu() {
  const full = document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen, on = document.fullscreenElement || document.webkitFullscreenElement;
  open(`<h2>Menu</h2><p>La partie est enregistrée sur cet iPad après chaque coup.</p><div class="row">${full ? `<button data-do="full">${on ? 'Quitter le plein écran' : 'Plein écran'}</button>` : ''}<button data-do="regions">Régions</button><button data-do="rules">Règles</button><button data-do="new">Nouvelle partie</button><button class="gold" data-do="close">Retour au jeu</button></div>`, d => {
    if (d.do === 'full') {
      try { const r = on ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : full.call(document.documentElement); r?.catch?.(() => {}); } catch {}
      dlg.close();
    }
    if (d.do === 'rules') showRules(showMenu);
    if (d.do === 'regions') open(`<h2>Régions</h2><p>Une région entière rapporte des renforts à chaque tour.</p><table class="sum">${REGIONS.map((r, k) => `<tr><td style="font-size:18px;font-weight:500;color:inherit;border-bottom:1px solid #d3bd8c"><b>${r.name}</b><br>${PROVINCES.filter(p => p.region === k).map(p => p.name).join(', ')}</td><td style="font-size:20px;border-bottom:1px solid #d3bd8c">+${r.bonus}</td></tr>`).join('')}</table><div class="row"><button class="gold" data-do="close">Fermer</button></div>`);
    if (d.do === 'new') open('<h2>Nouvelle partie ?</h2><p>La partie en cours sera effacée quand vous commencerez la nouvelle.</p><div class="row"><button class="gold" data-do="go">Oui</button><button data-do="close">Non, continuer</button></div>', x => x.do === 'go' && showStart());
  });
}
function showRules(back) {
  open(`<h2>Règles</h2>
    <h3>But</h3><p>Prendre toutes les provinces de l’autre joueur. Il n’est pas nécessaire d’éliminer les Neutres.</p>
    <h3>Placement</h3><p>Les 33 provinces sont distribuées au hasard, 11 par camp, et chaque camp a 31 armées. À tour de rôle, placez 2 armées à vous et 1 neutre. « Placement rapide » place tout le reste au hasard.</p>
    <h3>1. Renforts</h3><p>Vous recevez une armée par groupe de 3 provinces (au moins 3), plus le bonus de chaque région que vous tenez en entier, plus vos séries de cartes.</p>
    <h3>2. Attaque</h3><p>Depuis une province d’au moins 2 armées, attaquez une province voisine ou reliée par une route maritime. L’attaquant lance jusqu’à 3 dés, le défenseur jusqu’à 2. On compare les plus hauts dés par paires, et le défenseur gagne les égalités. Après une conquête, avancez au moins autant d’armées que de dés lancés. Quand vous attaquez les Neutres, l’autre joueur lance pour eux.</p>
    <h3>3. Fortification</h3><p>Un seul déplacement entre deux de vos provinces reliées, puis votre tour se termine.</p>
    <h3>Cartes</h3><p>Si vous avez conquis au moins une province, vous gagnez une carte à la fin du tour. Trois symboles identiques, trois différents, ou deux cartes et un joker forment une série. Les séries valent 4, 6, 8, 10, 12, 15, puis 5 de plus à chaque fois, tous joueurs confondus. Si une carte de la série montre une de vos provinces, elle reçoit 2 armées de plus, une fois par tour. Avec 5 cartes ou plus, l’échange est obligatoire.</p>
    <p style="margin-top:16px;font-size:14px">Carte : côtes de Natural Earth, relief des Terrain Tiles de Mapzen (AWS), d’après SRTM, GMTED2010 et ETOPO1.</p>
    <div class="row"><button class="gold" data-do="back">Retour</button></div>`, d => d.do === 'back' && back());
}
function showWin() {
  open(`<div class="hero"><h1>SPQR</h1></div><h2>Victoire de ${esc(who(s.winner))} !</h2><p>${esc(who(s.winner))} contrôle ${many(G.owned(s, s.winner).length, 'province')} après ${many(s.round, 'tour')} de jeu.</p><div class="row"><button class="gold" data-do="new">Nouvelle partie</button><button data-do="close">Voir la carte</button></div>`, d => d.do === 'new' && showStart());
}

buildMap();
const kept = load(); if (kept) names = kept.names;
s = kept ? kept.s : G.newGame(random); draw();
showStart();
