// L'écran de Longueur d'onde : une tablette qu'on se passe. Une ligne de cases comme le plateau de Block-S, une cible en verre, une aiguille qu'on glisse.
import { PAIRES } from './paires.js';
import { BUTS, CARTES, CASES, autre, cacher, finie, gains, nouvelle, parier, placer, suite, valable, valeur, valider, voir } from './regles.js';
import * as son from './son.js';
import { piece, slab } from '../../js/glass.js';
import { STEPS, level } from '../../js/volume.js';
import * as offline from '../../js/offline.js';
import { BUTTON as PLEIN } from '../../js/fullscreen.js';
const $ = id => document.getElementById(id), scene = $('scene'), barre = $('joueurs'), fen = $('fenetre'), CLE = 'longueur-d-onde';
const COULEURS = ['#e8352c', '#2266cf'], EQUIPES = ['Équipe rouge', 'Équipe bleue'], CIBLE = { 4: '#1fa574', 3: '#ffb01f', 2: '#f0742a' };
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), des = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const lire = () => { try { return JSON.parse(localStorage.getItem(CLE)) ?? {}; } catch { return {}; } };
const ancien = lire();
let voeu = { equipes: 0, cartes: 7, but: 10, noms: [], son: 100, ...ancien.voeu }, records = ancien.records ?? {}, servis = ancien.servis ?? [], s = null, noms = [], record = false; voeu.son = level(voeu.son); son.regler(voeu.son);
const garder = () => { try { localStorage.setItem(CLE, JSON.stringify({ voeu, records, servis, partie: s && !fausse && { s, noms } })); } catch { /* navigation privée */ } };
// Une partie reprise ne montre jamais la cible d'elle-même : on repasse par « Passez la tablette ».
if (valable(ancien.partie?.s) && ancien.partie.s.phase !== 'fin') { ({ s, noms } = ancien.partie); if (s.phase === 'indice') s = { ...s, phase: 'pret' }; }
let fausse = !s;   // derrière la première fenêtre, une partie qu'on ne joue pas
const nom = j => noms[j] || EQUIPES[j], teinte = j => `--j:${COULEURS[j]};--sur:#fff`;

// ---- Le plateau
const dpr = () => Math.min(devicePixelRatio || 1, 2), toile = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const faits = new Map(), faire = (cle, f) => { if (!faits.has(cle)) { if (faits.size > 20) faits.clear(); faits.set(cle, f()); } return faits.get(cle); };
function poser({ canvas, pad }, x, y) { const d = dpr(), t = toile(canvas.width, canvas.height); t.getContext('2d').drawImage(canvas, 0, 0); t.style.cssText = `left:${x - pad / d}px;top:${y - pad / d}px;width:${canvas.width / d}px;height:${canvas.height / d}px`; return t; }
function grille(C, n) {
  const m = Math.max(5, Math.round(C * .22)), w = CASES * C, h = n * C, c = toile(w + 2 * m, h + 2 * m), g = c.getContext('2d'), e = Math.max(1, Math.round(C / 38)), t = Math.max(2, Math.round(C / 26)), a = t >> 1;
  const bord = g.createLinearGradient(0, 0, c.width, c.height); bord.addColorStop(0, '#4a5866'); bord.addColorStop(1, '#232d37'); g.fillStyle = bord; g.beginPath(); g.roundRect(0, 0, c.width, c.height, m); g.fill(); g.fillStyle = '#0d1319'; g.fillRect(m - e, m - e, w + 2 * e, h + 2 * e); g.fillStyle = '#fbfcfd'; g.fillRect(m, m, w, h);
  for (let y = 0; y < n; y++) for (let x = 0; x < CASES; x++) { const X = m + x * C + a, Y = m + y * C + a, k = C - t; g.fillStyle = x === 12 ? '#d3dae1' : '#e6eaee'; g.fillRect(X, Y, k, k); g.fillStyle = '#a9b3bd'; g.fillRect(X, Y, k, e); g.fillRect(X, Y, e, k); g.fillStyle = '#fff'; g.fillRect(X, Y + k - e, k, e); g.fillRect(X + k - e, Y, e, k); }
  const o = g.createLinearGradient(0, m, 0, m + 12 * e); o.addColorStop(0, '#1b232c70'); o.addColorStop(1, '#1b232c00'); g.fillStyle = o; g.fillRect(m, m, w, 12 * e); return { canvas: c, pad: m };
}
let cote = 0;   // le côté d'une case à l'écran
function plateau() {
  const l = $('ligne'); if (!l) return; const d = dpr(), W = l.clientWidth, H = l.clientHeight, C = Math.floor((W - 20) / (CASES + .5) * d), c = C / d, n = Math.max(3, Math.min(Math.floor((H - 34) / c) - 1, c < 24 ? 14 : 8)), p = $('plateau'), cache = s.phase === 'deviner' || s.phase === 'cote';
  cote = c; p.style.width = `${CASES * c}px`; p.style.height = `${n * c}px`; p.replaceChildren(poser(faire(`g ${C} ${n}`, () => grille(C, n)), 0, 0));
  if (!cache) for (let k = -2; k <= 2; k++) { const x = s.cible + k, v = valeur(s.cible, x); if (x < 0 || x >= CASES) continue; const z = document.createElement('div'); z.className = 'zone'; z.style.cssText = `--k:${Math.abs(k)};left:${x * c}px;width:${c}px;height:${n * c}px;font-size:${Math.max(12, c * .62)}px`; z.append(poser(faire(`z ${C} ${n} ${v}`, () => piece(Array.from({ length: n }, (_, y) => [0, y]), CIBLE[v], C)), 0, 0), Object.assign(document.createElement('b'), { textContent: v })); p.append(z); }
  if (s.phase !== 'indice') {
    const w = Math.max(8, c * .36), h = n * c + Math.max(20, c * .7), coul = s.equipes ? COULEURS[s.tour] : COULEURS[0], a = document.createElement('div');
    a.className = `aiguille ${s.aiguille === null ? 'attend' : ''}`; a.id = 'aiguille'; a.append(poser(faire(`a ${C} ${n} ${coul}`, () => slab(Math.round(w * d), Math.round(h * d), coul, Math.max(30, c) * d, { radius: w * d * .45, lift: .25, spot: 0 })), -w / 2, -(h - n * c) / 2)); p.append(a); bouger();
  }
}
const bouger = () => { const a = $('aiguille'); if (a) { a.style.transform = `translateX(${((s.aiguille ?? 12) + .5) * cote}px)`; a.classList.toggle('attend', s.aiguille === null); } };
let doigt = null;
const viser = e => { const r = $('plateau').getBoundingClientRect(), k = Math.floor((e.clientX - r.left) / cote), t = placer(s, k); if (t.aiguille !== s.aiguille) { s = t; bouger(); const b = scene.querySelector('[data-do=valider]'); if (b) b.disabled = false; } };
scene.addEventListener('pointerdown', e => { if (s.phase !== 'deviner' || doigt !== null || !e.target.closest('#plateau')) return; doigt = e.pointerId; $('plateau').setPointerCapture(doigt); viser(e); });
scene.addEventListener('pointermove', e => { if (e.pointerId === doigt) viser(e); });
for (const t of ['pointerup', 'pointercancel']) scene.addEventListener(t, e => { if (e.pointerId !== doigt) return; doigt = null; son.pose(); garder(); });
document.addEventListener('keydown', e => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!k || fen.open || s.phase !== 'deviner') return; s = placer(s, (s.aiguille ?? 12) + k); bouger(); scene.querySelector('[data-do=valider]').disabled = false; garder(); });

function verre() {
  for (const e of scene.querySelectorAll('[data-verre]')) { const w = e.offsetWidth, h = e.offsetHeight, c = e.dataset.verre; if (!w || !h) continue; const d = Math.min(dpr(), Math.sqrt(900000 / (w * h))), r = faire(`v ${w} ${h} ${c}`, () => slab(Math.round(w * d), Math.round(h * d), c, 76 * d * Math.min(1.6, Math.max(.8, h / 130)), { radius: Math.min(26, h * .2) * d, spot: 0 })); e.querySelector(':scope > canvas')?.remove(); const t = toile(r.canvas.width, r.canvas.height); t.getContext('2d').drawImage(r.canvas, 0, 0); t.style.cssText = `left:${-r.pad / d}px;top:${-r.pad / d}px;width:${r.canvas.width / d}px;height:${r.canvas.height / d}px`; e.prepend(t); }
}
const mesurer = () => { verre(); plateau(); };

// ---- Ce qu'on voit, selon le moment de la partie
const FLECHE = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d < 0 ? 'M21 12H4M11 5l-7 7 7 7' : 'M3 12h17M13 5l7 7-7 7'}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function dessiner() {
  const E = s.equipes, j = s.tour, [a, b] = s.carte.map(esc), actif = s.phase === 'cote' ? 1 - j : j;
  barre.innerHTML = E ? s.points.map((p, i) => `<div class="joueur ${i === actif ? 'on' : ''}" style="${teinte(i)}"><i></i><span>${esc(nom(i))}</span><b aria-label="${des(p, 'point')}">${p}</b></div>`).join('') : `<div class="joueur"><span>Carte ${Math.min(s.but, s.jouees + (s.phase === 'montre' ? 0 : 1))} sur ${s.but}</span></div><div class="joueur"><span>Points</span><b>${s.points[0]}</b></div>`;
  scene.className = s.phase; scene.style.cssText = teinte(E ? j : 1);
  const ligne = (titre, texte, boutons) => `<div class="dit"><h1>${titre}</h1><p>${texte}</p></div><div class="bouts"><div>${FLECHE(-1)}${a}</div><div>${b}${FLECHE(1)}</div></div><div id="ligne"><div id="plateau"></div></div><div class="boutons">${boutons}</div>`;
  if (s.phase === 'pret') scene.innerHTML = `<div class="tuile" data-verre="${COULEURS[E ? j : 1]}"><div class="annonce"><small>${E ? 'Passez la tablette' : 'Une nouvelle carte'}</small><h1>${E ? esc(nom(j)) : 'Passez la tablette'}</h1><p>Une seule personne regarde la cible, puis donne un indice. Changez de personne à chaque carte.</p></div></div><p class="info">${E ? `La première équipe à ${s.but} points gagne` : 'Les autres ne regardent pas'}</p><div class="boutons"><button class="gros" data-do="voir">Voir la cible</button></div>`;
  if (s.phase === 'indice') scene.innerHTML = ligne('Trouvez un indice qui tombe sur la cible', 'Dites-le à voix haute, sans nombre et sans les mots de la carte.', '<button class="gros passe" data-do="autre">Autre carte</button><button class="gros" data-do="cacher">Cacher la cible</button>');
  if (s.phase === 'deviner') scene.innerHTML = ligne(E ? `${esc(nom(j))}, où est la cible ?` : 'Où est la cible ?', 'Parlez-en, puis glissez l’aiguille. La personne qui a donné l’indice se tait.', `<button class="gros" data-do="valider" ${s.aiguille === null ? 'disabled' : ''}>${E ? 'C’est notre choix' : 'Découvrir la cible'}</button>`);
  if (s.phase === 'cote') scene.innerHTML = ligne(`${esc(nom(1 - j))}, de quel côté est la cible ?`, 'Un point si vous avez raison, sauf si l’aiguille est en plein milieu.', `<button class="gros" data-do="parier" data-c="-1">${FLECHE(-1)} À gauche</button><button class="gros" data-do="parier" data-c="1">À droite ${FLECHE(1)}</button>`);
  if (s.phase === 'montre') { const [g, v] = gains(s); scene.innerHTML = ligne(['À côté !', '', 'Pas loin ! 2 points', 'Tout près ! 3 points', 'En plein milieu ! 4 points'][g], E ? (v ? `${esc(nom(1 - j))} : le bon côté, 1 point.` : `${esc(nom(1 - j))} : pas de point.`) : `${des(s.points[0], 'point')} en ${des(s.jouees, 'carte')}.`, `<button class="gros" data-do="suite">${finie(s) ? 'Voir le résultat' : 'Carte suivante'}</button>`); }
  mesurer();
}

// ---- Jouer. Après chaque écran, un court silence : un deuxième toucher ne doit pas agir sur le bouton suivant.
let muet = 0;
const AGIR = {
  voir() { s = voir(s); }, autre() { s = autre(s, PAIRES); son.glisse(); }, cacher() { s = cacher(s); son.glisse(); }, valider() { s = valider(s); decouvrir(); }, parier(d) { s = parier(s, +d.c); decouvrir(); },
  suite() { s = suite(s, PAIRES); if (s.phase === 'fin') { record = !s.equipes && s.points[0] > (records[s.but] ?? 0); if (record) records[s.but] = s.points[0]; resultat(); } },
};
const decouvrir = () => { if (s.phase === 'montre') { const [a, b] = gains(s); son.glisse(); son.points(a + b); } };
scene.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b || b.disabled || fen.open || performance.now() < muet) return; muet = performance.now() + 450; AGIR[b.dataset.do](b.dataset); servis = s.servis; garder(); if (s.phase !== 'fin') dessiner(); });
function lancer(premier) { fausse = false; s = nouvelle({ equipes: !!voeu.equipes, but: voeu.equipes ? voeu.but : voeu.cartes, premier, servis }, PAIRES); servis = s.servis; garder(); fen.close(); dessiner(); }
$('outils').innerHTML = `<button type="button" data-menu aria-label="Menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.500h16M4 12h16M4 17.500h16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>${PLEIN}`;
$('outils').addEventListener('click', e => { if (e.target.closest('[data-menu]')) s.phase === 'fin' ? resultat() : menu(); });

// ---- Les fenêtres
function ouvrir(html, agir, fermable = true) { fen.innerHTML = html; fen.dataset.fermable = fermable ? 'oui' : ''; fen.onclick = e => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) agir(b.dataset); }; if (!fen.open) { fen.showModal(); fen.scrollTop = 0; } }
fen.addEventListener('cancel', e => { e.preventDefault(); if (fen.dataset.fermable) fen.close(); });
const seg = (cle, liste) => `<div class="seg" role="group">${liste.map(([v, t]) => `<button data-do="choix" data-cle="${cle}" data-v="${v}" aria-pressed="${voeu[cle] === v}">${t}</button>`).join('')}</div>`, VOLUME = () => `<div class="volume"><b>Sons</b>${seg('son', STEPS.map(v => [v, `${v} %`]))}</div>`;
const choix = d => { voeu[d.cle] = +d.v; if (d.cle === 'son') { son.regler(voeu.son); son.pose(); } garder(); };
function debut() {
  const reprise = !fausse && s.phase !== 'fin', E = voeu.equipes, r = records[voeu.cartes];
  ouvrir(`<h2>Longueur d’onde</h2><div class="stack">${reprise ? '<button class="go" data-do="garder">Reprendre la partie</button>' : ''}
    <div class="ligne"><h3>Jouer</h3>${seg('equipes', [[0, 'Tous ensemble'], [1, 'Deux équipes']])}</div>
    ${E ? `<div class="ligne"><h3>Jusqu’à</h3>${seg('but', BUTS.map(v => [v, `${v} points`]))}</div><div class="sieges">${EQUIPES.map((n, i) => `<div class="siege" style="${teinte(i)}"><i></i><input data-qui="${i}" autocomplete="off" maxlength="12" placeholder="${n}" aria-label="Nom de l’équipe ${i + 1}" value="${esc(voeu.noms[i] ?? '')}"></div>`).join('')}</div>` : `<div class="ligne"><h3>Cartes</h3>${seg('cartes', CARTES.map(v => [v, v]))}</div>`}
    <p class="fine">${E ? 'Au moins deux personnes par équipe.' : `À partir de deux personnes, toutes dans la même équipe.${r ? ` Votre record : ${r} sur ${voeu.cartes * 4}.` : ''}`}</p>
    <button class="go" data-do="jouer">${reprise ? 'Nouvelle partie' : 'Commencer'}</button></div>
    <div class="row"><button data-do="regles">Règles</button><a class="button" href="../">← Jeux de société</a></div><p class="fine" id="kept">${offline.line()}</p>`, d => {
    fen.querySelectorAll('input').forEach(i => { voeu.noms[i.dataset.qui] = i.value.trim(); });
    if (d.do === 'choix') { choix(d); debut(); }
    if (d.do === 'regles') regles(debut);
    if (d.do === 'garder') fen.close();
    if (d.do === 'jouer') { noms = [...voeu.noms]; lancer(Math.floor(Math.random() * 2)); }
  }, false);
}
const regles = retour => ouvrir('<h2>Règles</h2><ol><li>La ligne va d’un mot à son contraire, par exemple de « Froid » à « Chaud ». Une seule personne voit où est la cible.</li><li>Elle donne un indice qui tombe à cet endroit. Pour une cible presque au milieu : « un café oublié ».</li><li>Elle cache la cible. Les autres en parlent et glissent l’aiguille.</li><li>On découvre la cible : 4 points en plein milieu, 3 juste à côté, 2 au bord.</li></ol><p><b>Tous ensemble :</b> faites le plus de points possible avec vos cartes.</p><p><b>Deux équipes :</b> une équipe joue la carte, puis l’autre dit si la cible est à gauche ou à droite de l’aiguille. Un point si elle a raison, sauf si l’aiguille est en plein milieu.</p><p><b>En auto,</b> la personne qui conduit devine en parlant, sans regarder l’écran : lisez-lui les deux mots.</p><div class="row"><button class="go" data-do="ok">Compris</button></div>', () => { fen.scrollTop = 0; retour(); });
const menu = () => ouvrir(`<h2>Menu</h2><div class="stack"><button class="go" data-do="fermer">Continuer</button>${VOLUME()}<button data-do="debut">Nouvelle partie</button><button data-do="regles">Règles</button><a class="button" href="../">← Jeux de société</a></div>`, d => { if (d.do === 'choix') { choix(d); menu(); } else if (d.do === 'debut') debut(); else if (d.do === 'regles') regles(menu); else fen.close(); });
function resultat() {
  const [a, b] = s.points, max = s.but * 4, part = a / max, mot = part >= .8 ? 'Vous lisez dans les pensées !' : part >= .6 ? 'Sur la même longueur d’onde !' : part >= .35 ? 'Vous vous comprenez bien.' : 'Encore un peu de friture sur la ligne.';
  son.victoire();
  ouvrir(`${s.equipes ? `<h2>${esc(nom(a > b ? 0 : 1))} gagne !</h2><p>${esc(nom(0))} : ${des(a, 'point')}. ${esc(nom(1))} : ${des(b, 'point')}.</p>` : `<h2>${a} points sur ${max}</h2><p>${mot}${record ? ' C’est votre nouveau record.' : records[s.but] ? ` Votre record : ${records[s.but]}.` : ''}</p>`}<div class="stack" style="margin-top:18px"><button class="go" data-do="encore">Rejouer</button><button data-do="debut">Changer la partie</button><a class="button" href="../">← Jeux de société</a></div>`, d => d.do === 'encore' ? lancer(1 - s.premier) : debut(), false);
}

if (!s) s = nouvelle({ servis }, PAIRES);
let attente = 0; addEventListener('resize', () => { cancelAnimationFrame(attente); attente = requestAnimationFrame(mesurer); });
dessiner(); document.fonts?.ready.then(mesurer);
debut();
offline.init(() => { const p = $('kept'); if (p) p.textContent = offline.line(); });
