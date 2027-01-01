// L'écran de Mémoire : de 1 à 4 joueurs autour d'une seule tablette. Le contour de l'écran a la couleur de celui qui joue.
import { TAILLES, finie, gagnants, nouvelle, paire, peut, suite, tourner, valable } from './regles.js';
import { carte as bruit, glisser, melanger as bruitPaquet, regler } from './son.js';
import { STEPS, level } from '../../js/volume.js';
import * as offline from '../../js/offline.js';
import { BUTTON as PLEIN } from '../../js/fullscreen.js';
const $ = id => document.getElementById(id), table = $('table'), barre = $('joueurs'), fen = $('fenetre'), CLE = 'memoire';
const COULEURS = ['#e4483d', '#2f7fe0', '#f0b323', '#27a567'], NOMS = ['Rouge', 'Bleu', 'Jaune', 'Vert'];
const IMAGES = ['César', 'Locomotive', 'Porte-avions', 'Dés', 'Wagon de bois', 'Montagne', 'Cléopâtre', 'Pot de feu', 'Navire romain', 'Wagon rose', 'Catapulte', 'Avion', 'Pompée', 'Roue', 'Wagon jaune', 'Feuille d’érable', 'Jonque', 'Sous-marin', 'Crassus', 'Wagon orange', 'Soldat', 'Chasse-neige', 'Wagon de charbon', 'Wagon mauve'];
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), calme = matchMedia('(prefers-reduced-motion: reduce)').matches, attendre = ms => new Promise(ok => setTimeout(ok, ms));
const lire = () => { try { return JSON.parse(localStorage.getItem(CLE)) ?? {}; } catch { return {}; } };
const garder = () => { try { localStorage.setItem(CLE, JSON.stringify({ voeu, records, partie: s && { s, noms, premier } })); } catch { /* navigation privée */ } };

const ancien = lire();
let voeu = { joueurs: 2, cartes: 24, noms: ['', '', '', ''], son: 100, ...ancien.voeu }, records = ancien.records ?? {}; voeu.son = level(voeu.son); regler(voeu.son);
let s = null, noms = ['', ''], premier = 0, occupe = false, tour = 0, cote = 0;   // tour : change à chaque nouvelle partie, pour arrêter les animations de l'ancienne
if (valable(ancien.partie?.s)) { ({ s, noms, premier } = ancien.partie); s = s.ouvertes.length === 2 ? suite(s) : s; if (finie(s)) s = null; }
const nom = j => noms[j] || NOMS[j], seul = () => s.points.length === 1;

// ---- Les places : la disposition qui donne les plus grandes cartes
function ranger() {
  const W = table.clientWidth, H = table.clientHeight, n = s.cartes.length; let m = { c: 0 };
  for (let col = 2; col <= n / 2; col++) if (n % col === 0) { const ran = n / col, c = Math.min(W / (col + (col + 1) * .09), H / (ran + (ran + 1) * .09), 210); if (c > m.c) m = { c, col, ran }; }
  cote = Math.floor(m.c); const e = cote * .09, x0 = (W - m.col * cote - (m.col - 1) * e) / 2, y0 = (H - m.ran * cote - (m.ran - 1) * e) / 2; table.style.setProperty('--c', `${cote}px`);
  [...table.children].forEach((b, i) => { b.style.left = `${x0 + i % m.col * (cote + e)}px`; b.style.top = `${y0 + Math.floor(i / m.col) * (cote + e)}px`; });
}
const pose = (a, z = 0) => `perspective(${cote * 6}px) translateZ(${z}px) rotateY(${a}deg)`;
function etaler() {
  table.innerHTML = s.cartes.map((n, i) => `<button type="button" class="carte" data-i="${i}"><span class="ombre"></span><span class="corps"><span class="dos"></span><span class="face"><img src="img/${n}.webp" alt="" draggable="false"></span></span></button>`).join('');
  ranger(); s.cartes.forEach((_, i) => montrer(i)); dessiner();
}
const corps = i => table.children[i].querySelector('.corps');
function montrer(i) {
  const b = table.children[i], vue = s.ouvertes.includes(i), prise = s.prises[i] !== -1; b.classList.toggle('prise', prise); b.classList.toggle('vue', vue); b.disabled = prise;
  b.setAttribute('aria-label', prise ? `Place ${i + 1}, vide` : vue ? `Carte ${i + 1}, ${IMAGES[s.cartes[i]]}` : `Carte ${i + 1}, cachée`);
}
function dessiner() {
  document.body.style.setProperty('--tour', COULEURS[s.tour]);
  const html = s.points.map((p, j) => `<div class="joueur ${j === s.tour && !finie(s) ? 'on' : ''}" style="--j:${COULEURS[j]}" data-j="${j}"><i></i><span>${esc(nom(j))}</span>${seul() ? `<small>${s.essais} essai${s.essais > 1 ? 's' : ''}</small>` : ''}<b aria-label="${p} paires">${p}</b></div>`).join('');
  if (barre.innerHTML !== html) barre.innerHTML = html;
}
// ---- Les mouvements
const DUREE = 460;   // du toucher jusqu'à ce que la carte retombe sur la table
function retourner(i, vers, son = true) {
  const e = corps(i), b = table.children[i], [dos, face] = e.children, sens = vers ? 1 : -1, demi = .48; if (son) bruit(calme ? 60 : DUREE); if (calme) return attendre(80);
  b.classList.add('leve'); const z = cote * .55, T = { duration: DUREE };
  b.querySelector('.ombre').animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${cote * .05}px, ${cote * .14}px) scale(.94)`, opacity: .5, offset: .45 }, { transform: 'none', opacity: 1 }], { ...T, easing: 'ease-in-out' });
  // L'image change quand la carte est debout, donc invisible. Pas de « preserve-3d » : le moteur de Safari y perdait les cartes.
  for (const [x, o] of [[dos, vers ? 1 : 0], [face, vers ? 0 : 1]]) x.animate([{ opacity: o }, { opacity: o, offset: demi }, { opacity: 1 - o, offset: demi }, { opacity: 1 - o }], T);
  // Elle se lève, pivote, puis tombe de plus en plus vite et s'écrase à peine en touchant la table.
  const a = e.animate([{ transform: pose(0), easing: 'cubic-bezier(.3,0,.8,.8)' }, { transform: pose(90 * sens, z), offset: demi }, { transform: pose(-90 * sens, z), offset: demi, easing: 'cubic-bezier(.3,.2,.8,.7)' }, { transform: pose(0) }], T);
  return a.finished.catch(() => {}).then(() => { b.classList.remove('leve'); e.animate([{ transform: 'none' }, { transform: 'scale(.965)' }, { transform: 'none' }], { duration: 130, easing: 'ease-out' }); });
}
function ramasser(places, j) {   // la paire glisse jusqu'au joueur
  glisser(); const but = barre.querySelector(`[data-j="${j}"]`).getBoundingClientRect();
  return Promise.all(places.map((i, k) => {
    const b = table.children[i], r = b.getBoundingClientRect(), x = but.left + but.width / 2 - r.left - r.width / 2, y = but.top + but.height / 2 - r.top - r.height / 2; b.classList.add('leve');
    return calme ? attendre(80) : b.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(1.1)', opacity: 1, offset: .22, easing: 'cubic-bezier(.5,0,.6,1)' }, { transform: `translate(${x}px, ${y}px) scale(.25) rotate(${k ? 14 : -14}deg)`, opacity: 1, offset: .94 }, { transform: `translate(${x}px, ${y}px) scale(.2)`, opacity: 0 }], { duration: 720, delay: k * 70, fill: 'both' }).finished.catch(() => {});
  }));
}
function distribuer() {
  if (calme) return attendre(50); bruitPaquet(); const r = table.getBoundingClientRect(), n = s.cartes.length;
  return Promise.all([...table.children].map((b, i) => { const x = r.width / 2 - b.offsetLeft - cote / 2, y = r.height / 2 - b.offsetTop - cote / 2; return b.animate([{ transform: `translate(${x}px, ${y}px) rotate(${(i * 47) % 60 - 30}deg) scale(.8)`, opacity: 0 }, { opacity: 1, offset: .2 }, { transform: 'none', opacity: 1 }], { duration: 480, delay: i * 900 / n, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards' }).finished.catch(() => {}); }));
}
// ---- Jouer
async function toucher(i) {
  if (occupe || fen.open || !s || !peut(s, i)) return;
  const moi = tour; s = tourner(s, i); const places = s.ouvertes; garder();
  if (places.length === 1) { retourner(i, 180); montrer(i); return; }   // la deuxième peut être touchée pendant que la première tourne
  occupe = true; const t = retourner(i, 180); montrer(i); await t; if (moi !== tour) return;
  const j = s.tour, bon = paire(s); await attendre(bon ? 380 : 1150); if (moi !== tour) return;
  if (bon) { places.forEach(k => table.children[k].classList.add('bon')); await attendre(260); if (moi !== tour) return; await ramasser(places, j); }
  // Les deux se cachent ensemble, avec un seul bruit.
  else { await Promise.all(places.map((k, q) => { const t = retourner(k, 0, q === 0); table.children[k].classList.remove('vue'); return t; })); }
  if (moi !== tour) return; s = suite(s); garder(); places.forEach(montrer); dessiner(); occupe = false;
  if (bon) barre.querySelector(`[data-j="${j}"] b`).animate([{ scale: 1 }, { scale: 1.5 }, { scale: 1 }], 320);
  if (finie(s)) { await attendre(450); if (moi === tour) fin(); }
}
function commencer() { tour++; occupe = true; const moi = tour; garder(); etaler(); distribuer().then(() => { if (moi === tour) occupe = false; }); }
function encore() { premier = (premier + 1) % s.points.length; s = nouvelle(s.cartes.length, s.points.length, premier); fen.close(); commencer(); }
table.addEventListener('click', e => { const b = e.target.closest('.carte'); if (b) toucher(+b.dataset.i); });
$('outils').innerHTML = `<button type="button" data-menu aria-label="Menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.500h16M4 12h16M4 17.500h16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>${PLEIN}`;
$('outils').addEventListener('click', e => { if (e.target.closest('[data-menu]')) finie(s) ? fin() : menu(); });
// Un doigt qui glisse vers le bas ferait sortir Safari du plein écran.
$('jeu').addEventListener('touchmove', e => e.preventDefault(), { passive: false });

// ---- Les fenêtres
function ouvrir(html, agir, fermable = true) { fen.innerHTML = html; fen.dataset.fermable = fermable ? 'oui' : ''; fen.onclick = e => { const b = e.target.closest('[data-do]'); if (b) agir(b.dataset); }; if (!fen.open) fen.showModal(); fen.scrollTop = 0; }
fen.addEventListener('cancel', e => { e.preventDefault(); if (fen.dataset.fermable) fen.close(); });
const seg = (cle, liste) => `<div class="seg" role="group">${liste.map(([v, t]) => `<button data-do="choix" data-cle="${cle}" data-v="${v}" aria-pressed="${voeu[cle] === v}">${t}</button>`).join('')}</div>`, BRUIT = () => `<div class="volume"><b>Sons</b>${seg('son', STEPS.map(v => [v, `${v} %`]))}</div>`;
const choix = d => { voeu[d.cle] = +d.v; if (d.cle === 'son') { regler(voeu.son); glisser(); } garder(); };
let fausse = !s;   // derrière la première fenêtre, des cartes qu'on ne joue pas
function debut() {
  const reprise = !fausse && !finie(s) && s.essais + s.ouvertes.length > 0;
  ouvrir(`<h2>Mémoire</h2><div class="stack">${reprise ? '<button class="go" data-do="reprendre">Reprendre la partie</button>' : ''}
    <h3>Joueurs</h3>${seg('joueurs', [1, 2, 3, 4].map(n => [n, n]))}
    <div class="sieges">${Array.from({ length: voeu.joueurs }, (_, i) => `<div class="siege" style="--j:${COULEURS[i]}"><i></i><input data-qui="${i}" autocomplete="off" maxlength="12" placeholder="${NOMS[i]}" aria-label="Nom du joueur ${i + 1}" value="${esc(voeu.noms[i] ?? '')}"></div>`).join('')}</div>
    <h3>Nombre de cartes</h3>${seg('cartes', TAILLES.map(n => [n, n]))}
    <button class="go" data-do="jouer">${reprise ? 'Nouvelle partie' : 'Commencer'}</button></div>
    <div class="row"><button data-do="regles">Règles</button><a class="button" href="../">← Jeux de société</a></div><p class="fine" id="kept">${offline.line()}</p>`, d => {
    fen.querySelectorAll('input').forEach(i => { voeu.noms[i.dataset.qui] = i.value.trim(); });
    if (d.do === 'choix') { choix(d); debut(); }
    if (d.do === 'regles') regles(debut);
    if (d.do === 'reprendre') fen.close();
    if (d.do === 'jouer') { noms = voeu.noms.slice(0, voeu.joueurs); premier = Math.floor(Math.random() * voeu.joueurs); s = nouvelle(voeu.cartes, voeu.joueurs, premier); fausse = false; fen.close(); commencer(); }
  }, false);
}
const regles = retour => ouvrir('<h2>Règles</h2><ul><li>Chacun son tour, retournez deux cartes. Le contour de l’écran a la couleur de celui qui joue.</li><li>Si elles sont pareilles, vous gagnez la paire et vous rejouez.</li><li>Sinon, elles se cachent et c’est au joueur suivant. Retenez où elles sont.</li><li>Quand il n’y a plus de cartes, celui qui a le plus de paires gagne.</li><li>Seul : trouvez toutes les paires avec le moins d’essais possible.</li></ul><div class="row"><button class="go" data-do="ok">Compris</button></div>', retour);
const menu = () => ouvrir(`<h2>Menu</h2><div class="stack"><button class="go" data-do="fermer">Continuer</button>${BRUIT()}<button data-do="debut">Nouvelle partie</button><button data-do="regles">Règles</button><a class="button" href="../">← Jeux de société</a></div>`, d => { if (d.do === 'choix') { choix(d); menu(); } else if (d.do === 'debut') debut(); else if (d.do === 'regles') regles(menu); else fen.close(); });
function fin() {
  const g = gagnants(s), n = s.cartes.length; let titre, texte = '';
  if (seul()) { const r = records[n], neuf = !r || s.essais < r; if (neuf) { records[n] = s.essais; garder(); } titre = 'Bravo !'; texte = `<p>Toutes les paires en ${s.essais} essais. ${neuf ? r ? `Nouveau record, l’ancien était ${r}.` : 'C’est votre premier record.' : `Record avec ${n} cartes : ${r}.`}</p>`; }
  else titre = g.length === 1 ? `${esc(nom(g[0]))} gagne !` : g.length === s.points.length ? 'Égalité !' : `Égalité : ${g.map(j => esc(nom(j))).join(' et ')}`;
  const ordre = s.points.map((p, j) => [p, j]).sort((a, b) => b[0] - a[0]);
  ouvrir(`<h2>${titre}</h2>${texte}<div class="stack">${seul() ? '' : ordre.map(([p, j]) => `<div class="score" style="--j:${COULEURS[j]}"><i></i><span>${esc(nom(j))}</span><b>${p} paire${p > 1 ? 's' : ''}</b></div>`).join('')}<button class="go" data-do="encore">Rejouer</button><button data-do="debut">Changer la partie</button><a class="button" href="../">← Jeux de société</a></div>`, d => d.do === 'encore' ? encore() : debut(), false);
}

if (!s) s = nouvelle(24, 2);
for (let i = 0; i < 24; i++) new Image().src = `img/${i}.webp`;   // les images sont prêtes avant la première carte
addEventListener('resize', ranger);
etaler(); debut();
offline.init(() => { const p = $('kept'); if (p) p.textContent = offline.line(); });
