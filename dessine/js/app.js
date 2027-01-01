// L'écran de Dessine et devine : une seule tablette, qu'on se passe. Celui qui la tient voit le mot, le cache, puis dessine pendant que les autres devinent.
import { NIVEAUX } from './mots.js';
import { JOUEURS, TEMPS, TOURS, duree, ensemble, finie, gagnants, manche, nouvelle, piocher, suite, temps, total, trouves, valable } from './regles.js';
import { feuille } from './feuille.js';
import { regler, seconde, termine, trouve } from './son.js';
import { STEPS, level } from '../../js/volume.js';
import { piece } from '../../js/glass.js';
import * as offline from '../../js/offline.js';
import { taps } from '../../js/tap.js';
import { BUTTON as PLEIN } from '../../js/fullscreen.js';
const $ = id => document.getElementById(id), fen = $('fenetre'), pan = $('panneau'), CLE = 'dessine-et-devine';
const COULEURS = ['#e4483d', '#2f7fe0', '#f0b323', '#27a567', '#e5762a', '#8a55d0'], NOMS = ['Rouge', 'Bleu', 'Jaune', 'Vert', 'Orange', 'Mauve'], EQUIPES = ['rouge', 'bleue', 'jaune', 'verte'], SOMBRES = [2];
const ENCRES = [['#1b232c', 'Noir'], ['#7b8794', 'Gris'], ['#8a5a33', 'Brun'], ['#f2b98d', 'Pêche'], ['#e0322b', 'Rouge'], ['#f07f1f', 'Orange'], ['#f7c81e', 'Jaune'], ['#2c9e4b', 'Vert'], ['#45b8ea', 'Bleu pâle'], ['#2160d0', 'Bleu'], ['#8646c8', 'Mauve'], ['#ee6fae', 'Rose']];
const TAILLES = [[3, 'Fin'], [7, 'Moyen'], [14, 'Gros'], [28, 'Très gros']], TITRES = { facile: 'Facile', moyen: 'Moyen', difficile: 'Difficile', melange: 'Mélangé' };
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const lire = () => { try { return JSON.parse(localStorage.getItem(CLE)) ?? {}; } catch { return {}; } };
const garder = () => { try { localStorage.setItem(CLE, JSON.stringify({ voeu, vus, partie: s && { s, noms, reglages } })); } catch { /* navigation privée */ } };

const ancien = lire();
let voeu = { mode: 'chacun', chacun: 3, equipes: 2, temps: 60, tours: 2, niveau: 'facile', noms: [], nomsEquipes: [], son: 100, ...ancien.voeu }; voeu.temps = temps(voeu.temps); voeu.son = level(voeu.son); regler(voeu.son);
let vus = Array.isArray(ancien.vus) ? ancien.vus : [], s = null, noms = [], reglages = { temps: 60, niveau: 'facile' }, mot = '', changes = 0;
if (valable(ancien.partie?.s)) ({ s, noms, reglages } = ancien.partie);
const nomDe = (mode, liste, j) => liste[j] || (mode === 'equipes' ? `Équipe ${EQUIPES[j]}` : NOMS[j]), nom = j => nomDe(s.mode, noms, j), teinte = j => `--c:${COULEURS[j]};--on:${SOMBRES.includes(j) ? '#1b232c' : '#fff'}`;

// ---- Les outils
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const ICONES = { gomme: 'M9 19h11M5.500 15.500 14 7a2 2 0 0 1 2.800 0l2.700 2.700a2 2 0 0 1 0 2.800L13 19H9l-3.500-3.500ZM10 11l5.500 5.500', annuler: 'M8 5 4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11h-4', effacer: 'M4 7h16M9 7V4.500h6V7M6.500 7l1 13h9l1-13M10.500 11v5M13.500 11v5' };
pan.innerHTML = `<div class="outils"><button type="button" data-menu aria-label="Menu">${svg('M4 6.500h16M4 12h16M4 17.500h16')}</button>${PLEIN}</div><div class="qui"><span></span></div><div id="temps" role="timer"></div>
  <div class="couleurs">${ENCRES.map(([c, n]) => `<button type="button" data-encre="${c}" aria-label="${n}"></button>`).join('')}</div>
  <div class="tailles">${TAILLES.map(([t, n]) => `<button type="button" data-taille="${t}" aria-label="${n}"><i style="width:${4 + t * .9}px;height:${4 + t * .9}px"></i></button>`).join('')}</div>
  <div class="actions"><button type="button" data-do="gomme" aria-label="Efface">${svg(ICONES.gomme)}</button><button type="button" data-do="annuler" aria-label="Annuler le dernier trait">${svg(ICONES.annuler)}</button><button type="button" data-do="effacer" aria-label="Tout effacer">${svg(ICONES.effacer)}</button></div>
  <div class="vide"></div><button type="button" id="revoir">Maintenir pour revoir le mot</button><button type="button" id="trouve">Trouvé !</button>`;
pan.querySelectorAll('[data-encre]').forEach(b => { const p = piece([[0, 0]], b.dataset.encre, 88), c = document.createElement('canvas'); c.width = c.height = 88; c.getContext('2d').drawImage(p.canvas, -p.pad, -p.pad); b.style.setProperty('--image', `url(${c.toDataURL()})`); });
const f = feuille($('toile'), $('rond'), () => { pan.querySelector('[data-do=annuler]').disabled = !f?.annulable(); });
let outil = { couleur: ENCRES[0][0], taille: 7, gomme: false };
function choisir(o) {
  outil = { ...outil, ...o }; f.outil(outil); pan.querySelectorAll('[data-encre]').forEach(b => b.setAttribute('aria-pressed', !outil.gomme && b.dataset.encre === outil.couleur));
  pan.querySelectorAll('[data-taille]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.taille === outil.taille)); pan.querySelector('[data-do=gomme]').setAttribute('aria-pressed', outil.gomme);
}
pan.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if ('menu' in d) { pause(); menu(); } else if (d.encre) choisir({ couleur: d.encre, gomme: false }); else if (d.taille) choisir({ taille: +d.taille }); else if (d.do === 'gomme') choisir({ gomme: !outil.gomme }); else if (d.do === 'annuler') f.annuler(); else if (d.do === 'effacer') f.effacer(); else if (b.id === 'trouve' && enCours) { pause(); quiATrouve(false); }
});
// Le mot ne se voit que tant que le doigt reste sur le bouton.
const revoir = $('revoir'), cacher = () => { revoir.textContent = 'Maintenir pour revoir le mot'; revoir.classList.remove('vu'); };
revoir.addEventListener('pointerdown', () => { if (!enCours) return; revoir.textContent = mot; revoir.classList.add('vu'); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) revoir.addEventListener(n, cacher); revoir.addEventListener('contextmenu', e => e.preventDefault());
// Les boutons répondent au doigt et au Pencil, même si la main est posée sur la feuille.
taps(pan); taps(fen, 16);
// Un doigt qui glisse vers le bas ferait sortir Safari du plein écran.
$('jeu').addEventListener('touchmove', e => e.preventDefault(), { passive: false });

// ---- Le temps
let reste = 0, enCours = false, marche = false, avant = 0, derniere = 0;   // enCours : un dessin est commencé ; marche : le temps avance
function afficher() {
  const t = reglages.temps, n = Math.ceil(reste / 1000); $('temps').textContent = t ? `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}` : ''; $('temps').hidden = $('reste').hidden = !t;
  $('reste').firstElementChild.style.transform = `scaleX(${t ? Math.max(0, reste / t / 1000) : 1})`; document.body.classList.toggle('vite', !!t && enCours && n <= 10);
}
function battre(maintenant) {
  if (!marche) return; reste -= Math.max(0, maintenant - avant); avant = maintenant; const n = Math.ceil(reste / 1000);
  if (n !== derniere) { derniere = n; if (n > 0 && n <= 5) seconde(); }
  if (reste <= 0) { reste = 0; afficher(); pause(); termine(); quiATrouve(true); return; } afficher(); requestAnimationFrame(battre);
}
function pause() { marche = false; f.permettre(false); cacher(); }
function reprendre() { fen.close(); if (!enCours) return; f.permettre(true); if (!reglages.temps || marche) return; marche = true; avant = performance.now(); requestAnimationFrame(t => { avant = t; battre(t); }); }
document.addEventListener('visibilitychange', () => { if (document.hidden && enCours && !fen.open) { pause(); menu(); } });

// ---- Les fenêtres
function ouvrir(html, agir, { retour = null, haut = true } = {}) { const y = fen.scrollTop; fen.innerHTML = html; fen.retour = retour; fen.onclick = e => { const b = e.target.closest('[data-do]'); if (b) agir(b.dataset); }; if (!fen.open) fen.showModal(); fen.scrollTop = haut ? 0 : y; }
fen.addEventListener('cancel', e => { e.preventDefault(); fen.retour?.(); });
const seg = (cle, liste) => `<div class="seg" role="group">${liste.map(([v, t]) => `<button data-do="choix" data-cle="${cle}" data-v="${v}" aria-pressed="${String(voeu[cle]) === String(v)}">${t}</button>`).join('')}</div>`, BRUIT = () => `<div class="volume"><b>Sons</b>${seg('son', STEPS.map(v => [v, `${v} %`]))}</div>`;
const choix = d => { voeu[d.cle] = ['mode', 'niveau'].includes(d.cle) ? d.v : +d.v; if (d.cle === 'son') { regler(voeu.son); seconde(); } garder(); };
const ACCUEIL = '<a class="button" href="../">← Jeux de société</a>';
function debut(haut = true) {
  const eq = voeu.mode === 'equipes', cle = eq ? 'nomsEquipes' : 'noms', n = voeu[voeu.mode];
  ouvrir(`<h2>Dessine et devine</h2><div class="stack">${s ? '<button class="go" data-do="reprendre">Reprendre la partie</button>' : ''}
    ${seg('mode', [['chacun', 'Chacun pour soi'], ['equipes', 'En équipes']])}
    <h3>${eq ? 'Équipes' : 'Joueurs'}</h3>${seg(voeu.mode, JOUEURS[voeu.mode].map(v => [v, v]))}
    <div class="sieges">${Array.from({ length: n }, (_, i) => `<div class="siege" style="${teinte(i)}"><i></i><input data-qui="${i}" autocomplete="off" maxlength="14" placeholder="${nomDe(voeu.mode, [], i)}" aria-label="Nom ${i + 1}" value="${esc(voeu[cle][i] ?? '')}"></div>`).join('')}</div>
    ${!eq && n === 2 ? '<p>À deux, vous jouez ensemble : trouvez le plus de mots possible.</p>' : ''}
    <h3>Temps pour dessiner</h3><div class="regle"><button data-do="temps" data-v="-1" aria-label="Moins de temps" ${voeu.temps === TEMPS.min || !voeu.temps ? 'disabled' : ''}>−</button><output>${duree(voeu.temps)}</output><button data-do="temps" data-v="1" aria-label="Plus de temps" ${voeu.temps === TEMPS.max || !voeu.temps ? 'disabled' : ''}>+</button></div>
    ${seg('temps', [[30, '30 s'], [60, '1 min'], [90, '1 min 30'], [120, '2 min'], [0, 'Sans limite']])}
    <h3>Mots</h3>${seg('niveau', Object.entries(TITRES))}
    <h3>Dessins par ${eq ? 'équipe' : 'joueur'}</h3>${seg('tours', TOURS.map(v => [v, v]))}
    <button class="go" data-do="jouer">${s ? 'Nouvelle partie' : 'Commencer'}</button></div>
    <div class="row"><button data-do="regles">Règles</button>${ACCUEIL}</div><p class="fine" id="kept">${offline.line()}</p>`, d => {
    fen.querySelectorAll('input').forEach(i => { voeu[cle][i.dataset.qui] = i.value.trim(); });
    if (d.do === 'choix') { choix(d); debut(false); }
    if (d.do === 'temps') { voeu.temps = temps(voeu.temps + d.v * TEMPS.pas); garder(); debut(false); }
    if (d.do === 'regles') regles(debut);
    if (d.do === 'reprendre') enCours ? reprendre() : passer();
    if (d.do === 'jouer') { noms = [...voeu[cle]].slice(0, n); reglages = { temps: voeu.temps, niveau: voeu.niveau }; s = nouvelle(voeu.mode, n, voeu.tours, Math.floor(Math.random() * n)); passer(); }
  }, { haut });
}
const regles = retour => ouvrir('<h2>Règles</h2><ul><li>Prenez la tablette, regardez votre mot en secret, puis dessinez-le au doigt ou à l’Apple Pencil. Pas de lettres ni de chiffres.</li><li>Les autres disent à voix haute ce qu’ils voient. Dès que quelqu’un a le mot, touchez « Trouvé ! ».</li><li>Chacun pour soi : un point pour celui qui a deviné, un point pour celui qui a dessiné.</li><li>En équipes : seule votre équipe devine, et elle gagne le point.</li><li>À deux : vous jouez ensemble et vous comptez les mots trouvés.</li></ul><div class="row"><button class="go" data-do="ok">Compris</button></div>', () => retour(), { retour });
const menu = () => ouvrir(`<h2>${enCours ? 'Pause' : 'Menu'}</h2><div class="stack"><button class="go" data-do="ok">Continuer</button>${BRUIT()}<button data-do="debut">Nouvelle partie</button><button data-do="regles">Règles</button>${ACCUEIL}</div>`, d => { if (d.do === 'choix') { choix(d); menu(); } else if (d.do === 'debut') debut(); else if (d.do === 'regles') regles(menu); else reprendre(); }, { retour: reprendre });
const pts = p => `${p} point${p > 1 ? 's' : ''}`;
const scores = (ordre = s.points.map((p, j) => [p, j])) => ensemble(s) ? `<div class="score"><span>Mots trouvés ensemble</span><b>${trouves(s)} sur ${s.faits}</b></div>` : `<div class="scores ${s.points.length > 3 ? 'deux' : ''}">${ordre.map(([p, j]) => `<div class="score" style="${teinte(j)}"><i></i><span>${esc(nom(j))}</span><b>${pts(p)}</b></div>`).join('')}</div>`;

// ---- Un tour : passer la tablette, voir le mot, dessiner, dire qui a trouvé
function passer() {
  enCours = marche = false; f.permettre(false); f.vider(); cacher(); garder(); reste = reglages.temps * 1000; changes = 0; mot = '';
  document.body.style.cssText = teinte(s.tour); pan.querySelector('.qui span').textContent = nom(s.tour); afficher();
  ouvrir(`<div class="stack centre"><p>Dessin ${s.faits + 1} sur ${total(s)}${s.tours > 1 ? ` · tour ${manche(s)}` : ''}</p><h2>${s.mode === 'equipes' ? 'C’est à' : 'Passez la tablette à'} ${esc(s.mode === 'equipes' && !noms[s.tour] ? `l’équipe ${EQUIPES[s.tour]}` : nom(s.tour))}</h2><p>${s.mode === 'equipes' ? 'Choisissez qui dessine. ' : ''}Les autres ne regardent pas l’écran.</p><button class="nom" style="${teinte(s.tour)}" data-do="voir">Voir mon mot</button>${s.faits ? scores() : ''}<button data-do="menu">Menu</button></div>`, d => d.do === 'voir' ? montrer() : debut());
}
function montrer(nouveau = true) {
  if (nouveau) { ({ mot, vus } = piocher(reglages.niveau, vus)); garder(); }
  ouvrir(`<div class="stack centre"><p>Votre mot secret</p><div class="mot">${esc(mot)}</div><button class="go" data-do="dessiner">Cacher le mot et dessiner</button><button data-do="autre" ${changes ? 'disabled' : ''}>Un autre mot (une fois)</button></div>`, d => { if (d.do === 'autre') { changes++; montrer(); } else { enCours = true; derniere = reglages.temps; choisir({ couleur: ENCRES[0][0], taille: 7, gomme: false }); afficher(); reprendre(); } });
}
// Le dessin en petit dans la fenêtre : une copie directe, car une image en « data: » restait vide dans le moteur de Safari.
const DESSIN = '<canvas class="dessin" role="img" aria-label="Le dessin"></canvas>', copier = () => { const t = $('toile'), c = fen.querySelector('.dessin'); c.width = t.width; c.height = t.height; c.getContext('2d').drawImage(t, 0, 0); };
// fini : le temps est écoulé
function quiATrouve(fini) {
  const chacun = s.mode === 'chacun' && !ensemble(s), autres = s.points.map((_, j) => j).filter(j => j !== s.tour);
  const boutons = chacun ? `<p>${fini ? 'Quelqu’un a trouvé juste à temps ?' : 'Qui a trouvé ?'}</p><div class="noms">${autres.map(j => `<button class="nom" style="${teinte(j)}" data-do="qui" data-v="${j}">${esc(nom(j))}</button>`).join('')}</div>` : `<button class="${fini ? '' : 'go'}" data-do="qui" data-v="${s.tour}">${fini ? 'Trouvé juste à temps' : 'Oui, le mot est trouvé'}</button>`;
  ouvrir(`<div class="stack centre"><h2>${fini ? 'Temps écoulé !' : 'Trouvé !'}</h2>${DESSIN}${fini ? `<p>C’était : <b>${esc(mot)}</b></p>` : ''}${boutons}${fini ? '<button class="go" data-do="personne">Personne n’a trouvé</button>' : `<div class="row"><button data-do="continuer">Continuer à dessiner</button><button data-do="personne">On abandonne ce mot</button></div>`}</div>`, d => d.do === 'continuer' ? reprendre() : resultat(d.do === 'qui' ? +d.v : null), { retour: fini ? null : reprendre }); copier();
}
function resultat(qui) {
  const dessine = s.tour, bravo = qui === null ? 'Ce sera pour la prochaine fois.' : s.mode === 'equipes' ? `Un point pour ${noms[dessine] ? esc(nom(dessine)) : `l’équipe ${EQUIPES[dessine]}`}.` : ensemble(s) ? 'Un mot de plus !' : `Un point pour ${esc(nom(qui))} et un pour ${esc(nom(dessine))}.`;
  enCours = false; s = suite(s, qui); document.body.classList.remove('vite'); if (qui !== null) trouve(); const termine = finie(s); garder();
  ouvrir(`<div class="stack centre"><h2>${esc(mot)}</h2>${DESSIN}<p>${bravo}</p>${scores()}<button class="go" data-do="suite">${termine ? 'Voir le résultat' : 'Au suivant'}</button></div>`, () => termine ? fin() : passer()); copier();
}
function fin() {
  const g = gagnants(s), n = trouves(s), ordre = s.points.map((p, j) => [p, j]).sort((a, b) => b[0] - a[0]), der = s;
  const titre = ensemble(s) ? n ? `${n} mot${n > 1 ? 's' : ''} trouvé${n > 1 ? 's' : ''} sur ${s.faits} !` : 'Aucun mot trouvé cette fois' : g.length === 1 ? `${esc(nom(g[0]))} gagne !` : g.length === s.points.length ? 'Égalité !' : `Égalité : ${g.map(j => esc(nom(j))).join(' et ')}`;
  ouvrir(`<div class="stack"><h2>${titre}</h2>${ensemble(s) ? '' : scores(ordre)}<button class="go" data-do="encore">Rejouer</button><button data-do="debut">Changer la partie</button>${ACCUEIL}</div>`, d => { if (d.do === 'encore') { s = nouvelle(der.mode, der.points.length, der.tours, der.tour); passer(); } else { s = null; garder(); debut(); } });
}

choisir({}); f.permettre(false); document.body.style.cssText = teinte(0); pan.querySelector('.qui span').textContent = 'Dessine et devine'; reste = reglages.temps * 1000; afficher(); debut();
offline.init(() => { const p = $('kept'); if (p) p.textContent = offline.line(); });
