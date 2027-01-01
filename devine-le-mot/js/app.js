// L'écran de Devine le mot : une tablette qu'on se passe. Une grande tuile de verre (js/glass.js) montre le mot, dans la couleur de l'équipe qui joue.
import { mots } from './mots.js';
import { MOINS, NOMBRES, PLUS, TEMPS, combien, commencer, corriger, devineurs, entrer, finTemps, gagnants, mot, nouvelle, passer, suivant, tirer, totaux, trouver, trouves, valable, valider } from './regles.js';
import * as son from './son.js';
import { slab } from '../../js/glass.js';
import { STEPS, level } from '../../js/volume.js';
import * as offline from '../../js/offline.js';
import { BUTTON as PLEIN } from '../../js/fullscreen.js';
const $ = id => document.getElementById(id), scene = $('scene'), barre = $('joueurs'), fen = $('fenetre'), CLE = 'devine-le-mot';
const COULEURS = ['#e8352c', '#2266cf', '#ffb01f', '#1fa574', '#8a4fd0', '#f0742a'], NOMS = ['Rouge', 'Bleu', 'Jaune', 'Vert', 'Mauve', 'Orange'], EQUIPES = ['Équipe rouge', 'Équipe bleue', 'Équipe jaune', 'Équipe verte'], SUR = ['#fff', '#fff', '#1b232c', '#fff', '#fff', '#1b232c'];
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), calme = matchMedia('(prefers-reduced-motion: reduce)').matches, des = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const lire = () => { try { return JSON.parse(localStorage.getItem(CLE)) ?? {}; } catch { return {}; } };
const ancien = lire();
let voeu = { manches: 3, mime: 0, mots: 30, temps: 30, niveau: 'melange', equipes: 1, nEquipes: 2, nSeuls: 3, conduit: -1, noms: [], son: 100, ...ancien.voeu }, servis = ancien.servis ?? []; voeu.son = level(voeu.son); son.regler(voeu.son);
let s = null, noms = [], premier = 0, duree = 30, reste = 0, fin = 0, pause = false, dite = 0;   // reste : les ms qui restent quand le temps est arrêté ; fin : l'heure où il finit quand il coule
const garder = () => { try { localStorage.setItem(CLE, JSON.stringify({ voeu, servis, partie: s && { s, noms, premier, duree, reste: coule() ? fin - performance.now() : reste } })); } catch { /* navigation privée */ } };
const coule = () => s?.phase === 'parle' && !pause;
if (valable(ancien.partie?.s) && ancien.partie.s.phase !== 'fin') { ({ s, noms, premier, duree, reste } = ancien.partie); pause = true; }
const nom = j => noms[j] || (s.equipes ? EQUIPES[j] : NOMS[j]), teinte = j => `--j:${COULEURS[j]};--sur:${SUR[j]}`;

const MANCHES = [['Parlez librement', 'Décrivez le mot sans le dire, ni un mot de la même famille.'], ['Un seul mot', 'Donnez un seul mot comme indice, puis attendez.'], null];
const manche = k => k < 2 ? MANCHES[k] : s.mime ? ['Des mimes', 'Mimez le mot, sans parler et sans faire de bruit.'] : ['Des bruits', 'Faites deviner le mot avec des bruits, sans dire un mot.'];

// ---- Le verre : un dessin derrière chaque élément qui porte data-verre="couleur"
const faits = new Map();
function verre() {
  for (const e of scene.querySelectorAll('[data-verre]')) {
    const w = e.offsetWidth, h = e.offsetHeight, c = e.dataset.verre; if (!w || !h) continue;
    const k = Math.min(devicePixelRatio || 1, 2, Math.sqrt(900000 / (w * h))), cle = `${c} ${w} ${h}`; let f = faits.get(cle);
    if (!f) { const r = slab(Math.round(w * k), Math.round(h * k), c, 76 * k * Math.min(1.6, Math.max(.8, h / 130)), { radius: Math.min(26, h * .2) * k, spot: 0 }); f = { toile: r.canvas, pad: r.pad / k, w: r.canvas.width / k, h: r.canvas.height / k }; if (faits.size > 24) faits.clear(); faits.set(cle, f); }
    let t = e.querySelector(':scope > canvas'); if (t?.dataset.cle === cle) continue;
    t?.remove(); t = Object.assign(document.createElement('canvas'), { width: f.toile.width, height: f.toile.height }); t.dataset.cle = cle; t.getContext('2d').drawImage(f.toile, 0, 0); t.style.cssText = `left:${-f.pad}px;top:${-f.pad}px;width:${f.w}px;height:${f.h}px`; e.prepend(t);
  }
}
function ajuster() {   // le mot aussi gros que la tuile le permet, sans jamais le couper
  const m = scene.querySelector('.mot'); if (!m) return; const t = m.parentElement, W = t.clientWidth * .88, H = t.clientHeight * .8; let a = 24, b = 190;
  while (b - a > 1) { const k = (a + b) / 2; m.style.fontSize = `${k}px`; if (m.scrollWidth <= W && m.offsetHeight <= H) a = k; else b = k; } m.style.fontSize = `${Math.floor(a)}px`;
}
const mesurer = () => { verre(); ajuster(); };

// ---- Ce qu'on voit, selon le moment de la partie
function dessiner() {
  const t = totaux(s), j = s.tour; document.body.style.setProperty('--tour', COULEURS[j]); barre.classList.toggle('serre', combien(s) > 3);
  barre.innerHTML = t.map((p, i) => `<div class="joueur ${i === j && s.phase !== 'manche' && s.phase !== 'fin' ? 'on' : ''}" style="${teinte(i)}"><i></i><span>${esc(nom(i))}</span><b aria-label="${des(p, 'point')}">${p}</b></div>`).join('');
  const [titre, regle] = manche(s.manche), quoi = s.manches === 1 ? 'Partie rapide' : `Manche ${s.manche + 1} sur 3`;
  scene.className = s.phase; scene.style.cssText = teinte(j);
  if (s.phase === 'pret') scene.innerHTML = `<div class="tuile" data-verre="${COULEURS[j]}"><div class="annonce"><small>Passez la tablette</small><h1>${esc(nom(j))}</h1><p><b>${titre}.</b> ${regle}</p></div></div>
    <p class="info">${quoi} · ${s.pile.length > 1 ? `${s.pile.length} mots à trouver` : 'le dernier mot à trouver'} · ${duree} secondes</p><div class="boutons"><button class="gros" data-do="partir">Voir le premier mot</button></div>`;
  if (s.phase === 'parle') scene.innerHTML = `<div class="haut"><p><b>${titre}</b><span id="compte"></span></p><div id="temps" role="timer"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"/><circle id="arc" cx="50" cy="50" r="44" pathLength="1"/></svg><b></b></div></div>
    <div class="tuile" data-verre="${COULEURS[j]}"><span class="mot"></span></div><div class="boutons">${pause ? '<button class="gros" data-do="reprendre">Reprendre</button>' : `<button class="gros passe" data-do="passer">Passer</button>${s.equipes ? `<button class="gros oui" data-do="trouver" data-qui="${j}">Trouvé !</button>` : `<div class="qui"><small>Trouvé par</small><div>${devineurs(s).map(i => `<button class="gros" style="${teinte(i)}" data-verre="${COULEURS[i]}" data-do="trouver" data-qui="${i}"><span>${esc(nom(i))}</span></button>`).join('')}</div></div>`}`}</div>`;
  if (s.phase === 'bilan') { const n = trouves(s).length; scene.innerHTML = `<div class="carte"><h1>${!s.pile.length ? 'Tous les mots sont trouvés !' : reste > 0 ? 'Presque fini !' : 'Temps écoulé !'}</h1><p>${n ? `${des(n, 'mot')} ${n > 1 ? 'trouvés' : 'trouvé'}.` : 'Aucun mot trouvé.'} Une erreur ? Touchez le mot pour le corriger.</p>
    <div class="mots">${s.vus.map(v => `<button data-do="corriger" data-m="${v.m}" class="${v.qui === null ? '' : 'bon'}" ${v.qui === null ? '' : `style="${teinte(v.qui)}"`}>${v.qui === null ? '✕' : '✓'} ${esc(s.mots[v.m])}${v.qui !== null && !s.equipes ? `<small>${esc(nom(v.qui))}</small>` : ''}</button>`).join('')}</div></div><div class="boutons"><button class="gros" data-do="valider">${s.pile.length ? `Ensuite : ${esc(nom(suivant(s)))}` : s.manche + 1 === s.manches ? 'Voir le résultat' : 'Fin de la manche'}</button></div>`; }
  if (s.phase === 'manche') scene.innerHTML = `<div class="carte"><h1>Manche ${s.manche} terminée</h1>${tableau()}<hr><h2>Manche ${s.manche + 1} : ${titre.toLowerCase()}</h2><p>Les mêmes ${s.mots.length} mots reviennent. ${regle}</p>${s.manche === 2 ? `<div class="seg" role="group">${TROIS.map(([v, x]) => `<button data-do="mime" data-v="${v}" aria-pressed="${+s.mime === v}">${x}</button>`).join('')}</div>` : ''}</div><div class="boutons"><button class="gros" data-do="entrer">Commencer la manche ${s.manche + 1}</button></div>`;
  if (s.phase === 'parle') montrer(); mesurer();
}
const TROIS = [[0, 'Bruits'], [1, 'Mimes']];
function montrer() {
  const m = scene.querySelector('.mot'); m.textContent = pause ? 'Pause' : mot(s); const n = trouves(s).length; $('compte').textContent = `${n} ${n > 1 ? 'trouvés' : 'trouvé'} · ${s.pile.length} à trouver`;
  const p = scene.querySelector('.passe'); if (p) p.disabled = s.pile.length < 2; ajuster(); horloge();
}
const tableau = () => { const t = totaux(s), dit = s.manches === 1 ? 1 : s.phase === 'fin' ? 3 : s.manche; return `<table><thead><tr><th></th>${dit > 1 ? Array.from({ length: dit }, (_, k) => `<th>M${k + 1}</th>`).join('') : ''}<th>Points</th></tr></thead><tbody>${t.map((p, j) => [p, j]).sort((a, b) => b[0] - a[0]).map(([p, j]) => `<tr style="${teinte(j)}"><th><i></i><span>${esc(nom(j))}</span></th>${dit > 1 ? s.points.slice(0, dit).map(l => `<td>${l[j]}</td>`).join('') : ''}<td><b>${p}</b></td></tr>`).join('')}</tbody></table>`; };

// ---- Le temps
function horloge() {
  const t = scene.querySelector('#temps'); if (!t) return; const r = Math.max(0, pause ? reste : fin - performance.now()), n = Math.ceil(r / 1000);
  t.querySelector('b').textContent = n; $('arc').style.strokeDashoffset = 1 - r / (duree * 1000); t.classList.toggle('vite', n <= 5);
  if (!pause && n <= 5 && n > 0 && n !== dite) { dite = n; son.seconde(); }
}
setInterval(() => { if (!coule()) return; horloge(); if (performance.now() >= fin) { reste = 0; s = finTemps(s); son.termine(); bloquer(); garder(); dessiner(); } }, 100);
function couler() { pause = false; dite = 0; fin = performance.now() + reste; }
function arreter() { if (!coule()) return; reste = Math.max(0, fin - performance.now()); pause = true; garder(); dessiner(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) arreter(); });
// Un doigt qui visait « Trouvé » juste à la fin ne doit pas toucher le bilan qui vient d'apparaître.
let muet = 0; const bloquer = () => { muet = performance.now() + 600; };

// ---- Jouer
const animer = vers => { const t = scene.querySelector('.tuile'); if (!calme) t?.animate([{ transform: `translateX(${vers * 60}px) scale(.96)`, opacity: .2 }, { transform: 'none', opacity: 1 }], { duration: 190, easing: 'cubic-bezier(.2,.8,.3,1)' }); };
const AGIR = {
  partir() { s = commencer(s); reste = duree * 1000; couler(); dessiner(); animer(1); },
  reprendre() { couler(); dessiner(); },
  passer() { const t = passer(s); if (t === s) return; s = t; son.passe(); montrer(); animer(1); },
  trouver(d) { s = trouver(s, +d.qui); son.trouve(); if (s.phase === 'bilan') { reste = Math.max(1, fin - performance.now()); bloquer(); dessiner(); } else { montrer(); animer(1); } },
  corriger(d) { s = corriger(s, +d.m); dessiner(); },
  valider() { s = valider(s); pause = false; if (s.phase === 'fin') resultat(); else dessiner(); },
  entrer() { s = entrer(s); dessiner(); },
  mime(d) { s = { ...s, mime: d.v === '1' }; voeu.mime = +d.v; dessiner(); },
};
scene.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b || b.disabled || fen.open || performance.now() < muet) return; AGIR[b.dataset.do](b.dataset); garder(); });
function lancer() {
  const t = tirer(mots(voeu.niveau), voeu.mots, servis), nombre = voeu.equipes ? voeu.nEquipes : voeu.nSeuls; servis = t.servis; duree = voeu.temps; pause = false; reste = 0;
  s = nouvelle({ mots: t.mots, manches: voeu.manches, mime: !!voeu.mime, equipes: !!voeu.equipes, nombre, conduit: voeu.conduit < nombre ? voeu.conduit : -1, premier }); garder(); fen.close(); dessiner();
}
$('outils').innerHTML = `<button type="button" data-menu aria-label="Menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.500h16M4 12h16M4 17.500h16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>${PLEIN}`;
$('outils').addEventListener('click', e => { if (e.target.closest('[data-menu]')) { arreter(); s.phase === 'fin' ? resultat() : menu(); } });

// ---- Les fenêtres
function ouvrir(html, agir, fermable = true) { fen.innerHTML = html; fen.dataset.fermable = fermable ? 'oui' : ''; fen.onclick = e => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) agir(b.dataset); }; if (!fen.open) { fen.showModal(); fen.scrollTop = 0; } }
fen.addEventListener('cancel', e => { e.preventDefault(); if (fen.dataset.fermable) fen.close(); });
const seg = (cle, liste) => `<div class="seg" role="group">${liste.map(([v, t]) => `<button data-do="choix" data-cle="${cle}" data-v="${v}" aria-pressed="${voeu[cle] === v}">${t}</button>`).join('')}</div>`, VOLUME = () => `<div class="volume"><b>Sons</b>${seg('son', STEPS.map(v => [v, `${v} %`]))}</div>`;
const choix = d => { voeu[d.cle] = d.cle === 'niveau' ? d.v : +d.v; if (d.cle === 'son') { son.regler(voeu.son); son.trouve(); } garder(); };
let fausse = !s;   // derrière la première fenêtre, une partie qu'on ne joue pas
const ROUE = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.500"/><path d="M3.500 10.500 9.500 11.500M20.500 10.500 14.500 11.500M12 14.500V21"/></g></svg>';
function debut() {
  const reprise = !fausse && s.phase !== 'fin', E = voeu.equipes, cle = E ? 'nEquipes' : 'nSeuls', quoi = E ? 'equipes' : 'seuls', n = voeu[cle], suite = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => [a + i, a + i]);
  ouvrir(`<h2>Devine le mot</h2><div class="stack">${reprise ? '<button class="go" data-do="garder">Reprendre la partie</button>' : ''}
    <div class="ligne"><h3>Partie</h3>${seg('manches', [[3, '3 manches'], [1, 'Rapide, manche 1']])}</div>
    ${voeu.manches === 3 ? `<div class="ligne"><h3>3e manche</h3>${seg('mime', TROIS)}</div>` : ''}
    <div class="ligne"><h3>Mots</h3>${seg('mots', NOMBRES.map(v => [v, v]))}</div>
    <div class="ligne"><h3>Difficulté</h3>${seg('niveau', [['facile', 'Facile'], ['moyen', 'Moyen'], ['difficile', 'Difficile'], ['melange', 'Mélangé']])}</div>
    <div class="ligne"><h3>Temps</h3>${seg('temps', TEMPS.map(v => [v, `${v} s`]))}</div>
    <div class="ligne"><h3>Jouer</h3>${seg('equipes', [[1, 'En équipes'], [0, 'Chacun pour soi']])}</div>
    <div class="ligne"><h3>${E ? 'Équipes' : 'Joueurs'}</h3>${seg(cle, suite(MOINS[quoi], PLUS[quoi]))}</div>
    <div class="sieges ${E ? '' : 'seuls'}">${Array.from({ length: n }, (_, i) => `<div class="siege" style="${teinte(i)}"><i></i><input data-qui="${i}" autocomplete="off" maxlength="12" placeholder="${E ? EQUIPES[i] : NOMS[i]}" aria-label="Nom ${E ? 'de l’équipe' : 'du joueur'} ${i + 1}" value="${esc(voeu.noms[i] ?? '')}">${E ? '' : `<button data-do="conduit" data-v="${i}" aria-pressed="${voeu.conduit === i}" aria-label="${NOMS[i]} conduit">${ROUE}</button>`}</div>`).join('')}</div>
    ${E ? '' : '<p class="fine">Celui qui parle et celui qui trouve gagnent un point chacun. Touchez le volant de la personne qui conduit : elle devine, mais ne tient jamais la tablette.</p>'}
    <button class="go" data-do="jouer">${reprise ? 'Nouvelle partie' : 'Commencer'}</button></div>
    <div class="row"><button data-do="regles">Règles</button><a class="button" href="../">← Jeux de société</a></div><p class="fine" id="kept">${offline.line()}</p>`, d => {
    fen.querySelectorAll('input').forEach(i => { voeu.noms[i.dataset.qui] = i.value.trim(); });
    if (d.do === 'choix') { choix(d); debut(); }
    if (d.do === 'conduit') { voeu.conduit = voeu.conduit === +d.v ? -1 : +d.v; garder(); debut(); }
    if (d.do === 'regles') regles(debut);
    if (d.do === 'garder') fen.close();
    if (d.do === 'jouer') { noms = voeu.noms.slice(0, n); premier = Math.floor(Math.random() * n); fausse = false; lancer(); }
  }, false);
}
const regles = retour => ouvrir('<h2>Règles</h2><ul><li>Une personne tient la tablette et fait deviner les mots qu’elle voit, avant la fin du temps. Chaque mot trouvé vaut un point.</li><li>« Passer » remet le mot dans le paquet. Il reviendra plus tard.</li><li>Ensuite, la tablette passe à l’équipe suivante. Dans une équipe, changez de personne à chaque fois.</li><li>La manche finit quand tous les mots sont trouvés. Les mêmes mots reviennent à chaque manche, alors retenez-les :</li></ul><ol><li><b>Parlez librement,</b> sans dire le mot.</li><li><b>Un seul mot</b> comme indice.</li><li><b>Des bruits ou des mimes,</b> sans parler.</li></ol><p>La partie rapide a seulement la manche 1. Chacun pour soi : tout le monde devine, et celui qui parle et celui qui trouve gagnent un point chacun.</p><p><b>En auto,</b> la personne qui conduit devine et donne des indices sans regarder l’écran ni tenir la tablette. Choisissez les bruits plutôt que les mimes.</p><div class="row"><button class="go" data-do="ok">Compris</button></div>', () => { fen.scrollTop = 0; retour(); });
const menu = () => ouvrir(`<h2>Menu</h2><div class="stack"><button class="go" data-do="fermer">Continuer</button>${VOLUME()}<button data-do="debut">Nouvelle partie</button><button data-do="regles">Règles</button><a class="button" href="../">← Jeux de société</a></div>`, d => { if (d.do === 'choix') { choix(d); menu(); } else if (d.do === 'debut') debut(); else if (d.do === 'regles') regles(menu); else fen.close(); });
function resultat() {
  const g = gagnants(s), titre = g.length === 1 ? `${esc(nom(g[0]))} gagne !` : `Égalité : ${g.map(j => esc(nom(j))).join(' et ')}`; son.victoire();
  ouvrir(`<h2>${titre}</h2>${tableau()}<div class="stack"><button class="go" data-do="encore">Rejouer avec d’autres mots</button><button data-do="debut">Changer la partie</button><a class="button" href="../">← Jeux de société</a></div>`, d => { if (d.do === 'encore') { premier = (premier + 1) % combien(s); lancer(); } else debut(); }, false);
}

if (!s) s = nouvelle({ mots: mots('facile').slice(0, 30) });
let attente = 0; addEventListener('resize', () => { cancelAnimationFrame(attente); attente = requestAnimationFrame(mesurer); });
dessiner(); document.fonts?.ready.then(mesurer);
debut();
offline.init(() => { const p = $('kept'); if (p) p.textContent = offline.line(); });
