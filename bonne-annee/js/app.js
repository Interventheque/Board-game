// L'écran de La bonne année : l'iPad dit un événement, chacun dit une année à voix haute, puis on touche le plus proche.
import { EVENEMENTS, NIVEAUX, THEMES } from './evenements.js';
import { MOINS, NOMBRES, PLUS, choisis, commence, derniere, exact, gagnants, montrer, nouvelle, passer, suite, toucher, valable } from './regles.js';
import * as son from './son.js';
import { slab } from '../../js/glass.js';
import { STEPS, level } from '../../js/volume.js';
import * as offline from '../../js/offline.js';
import { BUTTON as PLEIN } from '../../js/fullscreen.js';
const $ = id => document.getElementById(id), scene = $('scene'), barre = $('joueurs'), fen = $('fenetre'), CLE = 'bonne-annee';
const COULEURS = ['#e8352c', '#2266cf', '#ffb01f', '#1fa574', '#8a4fd0', '#f0742a', '#ff8fbd', '#74828f'], NOMS = ['Rouge', 'Bleu', 'Jaune', 'Vert', 'Mauve', 'Orange', 'Rose', 'Gris'], SUR = ['#fff', '#fff', '#1b232c', '#fff', '#fff', '#1b232c', '#1b232c', '#fff'];
const TEINTES = { histoire: 0, sciences: 1, cinema: 4, musique: 2, livres: 3, quebec: 1, sport: 5 };
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lire = () => { try { return JSON.parse(localStorage.getItem(CLE)) ?? {}; } catch { return {}; } };
const ancien = lire();
// Le sport n'est pas coché au départ (Jay). Le choix des thèmes reste sur l'appareil.
let voeu = { joueurs: 3, nombre: 10, niveau: 'facile', themes: Object.keys(THEMES).filter(t => t !== 'sport'), noms: [], son: 100, voix: 100, ...ancien.voeu }, servis = ancien.servis ?? [], s = null, noms = [];
voeu.themes = voeu.themes.filter(t => THEMES[t]); voeu.son = level(voeu.son); voeu.voix = level(voeu.voix); son.regler(voeu.son); son.reglerVoix(voeu.voix);
const garder = () => { try { localStorage.setItem(CLE, JSON.stringify({ voeu, servis, partie: s && !fausse ? { s, noms } : undefined })); } catch { /* navigation privée */ } };
if (valable(ancien.partie?.s, EVENEMENTS) && ancien.partie.s.phase !== 'fin') ({ s, noms } = ancien.partie);
let fausse = !s;   // derrière la première fenêtre, une partie qu'on ne joue pas
const nom = j => noms[j] || NOMS[j], teinte = j => `--j:${COULEURS[j]};--sur:${SUR[j]}`, liste = l => l.map(j => esc(nom(j))).join(', ').replace(/, ([^,]*)$/, ' et $1'), des = n => `${n} point${n > 1 ? 's' : ''}`;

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
function ajuster() {   // la phrase aussi grosse que la tuile le permet
  const m = scene.querySelector('.phrase'); if (!m) return; const t = m.closest('.tuile'), H = t.clientHeight * .7, W = t.clientWidth * .86; let a = 18, b = 84;
  while (b - a > 1) { const k = (a + b) / 2; m.style.fontSize = `${k}px`; if (m.scrollWidth <= W && m.offsetHeight <= H) a = k; else b = k; } m.style.fontSize = `${Math.floor(a)}px`;
}
const mesurer = () => { verre(); ajuster(); };

// ---- Ce qu'on voit, selon le moment de la partie
const bouton = (agir, texte, plus = '') => `<button class="gros ${plus}" data-do="${agir}">${texte}</button>`;
const suivant = () => !s.proches.length ? 'Sans point' : derniere(s) ? 'Voir le résultat' : 'Suivant';
function dessiner() {
  const n = s.points.length, p = commence(s), q = s.phase === 'question', t = TEINTES[s.carte.theme];
  barre.classList.toggle('beaucoup', n > 4); barre.innerHTML = s.points.map((x, i) => `<div class="joueur ${q && i === p ? 'on' : ''}" style="${teinte(i)}"><i></i><span>${esc(nom(i))}</span><b aria-label="${des(x)}">${x}</b></div>`).join('');
  scene.className = s.phase; scene.style.cssText = teinte(t);
  if (q) scene.innerHTML = `<div class="haut"><p><b>${esc(nom(p))} répond en premier</b>Chacun dit son année à voix haute.</p><p class="compte"><b>${s.jouees + 1} sur ${s.nombre}</b>${NIVEAUX[s.niveau]}</p></div>
    <div class="tuile" data-verre="${COULEURS[t]}"><div class="texte"><small>${THEMES[s.carte.theme]}</small><h1 class="phrase">${esc(s.carte.texte)}</h1></div></div>
    <div class="boutons">${bouton('passer', 'Autre', 'passe')}${son.parle() && voeu.voix ? bouton('relire', 'Relire', 'passe') : ''}${bouton('montrer', 'Voir l’année')}</div>`;
  else scene.innerHTML = `<div class="titre"><h1>${esc(s.carte.texte)}</h1></div>
    <div class="annee" role="img" aria-label="${s.carte.an}">${[...String(s.carte.an)].map((c, i) => `<div data-verre="${COULEURS[i]}" style="--k:${i};${teinte(i)}"><b>${c}</b></div>`).join('')}</div>
    <div class="titre"><p>Touchez la personne la plus proche, ou plusieurs s’il y a égalité.</p></div>
    <div class="choix">${s.points.map((_, j) => `<button data-do="toucher" data-qui="${j}" data-verre="${COULEURS[j]}" style="${teinte(j)}"><span>${esc(nom(j))}</span></button>`).join('')}</div>
    <div class="boutons"><button class="gros passe pile" data-do="exact">Année exacte : 2 points</button>${bouton('suite', '')}</div>`;
  if (!q) marquer(); mesurer();
}
function marquer() {   // sans tout redessiner : les chiffres ne rejouent pas leur arrivée
  scene.querySelector('.choix').classList.toggle('pris', !!s.proches.length);
  for (const b of scene.querySelectorAll('[data-qui]')) b.setAttribute('aria-pressed', s.proches.includes(+b.dataset.qui));
  scene.querySelector('.pile').setAttribute('aria-pressed', s.pile); scene.querySelector('[data-do=suite]').textContent = suivant();
}

// ---- Jouer
let muet = 0;   // un double toucher ne doit pas agir sur l'écran suivant
const lireCarte = () => { son.glisse(); son.dire(s.carte.texte, 250); if (!calme) scene.querySelector('.tuile')?.animate([{ transform: 'translateX(60px) scale(.96)', opacity: .2 }, { transform: 'none', opacity: 1 }], { duration: 190, easing: 'cubic-bezier(.2,.8,.3,1)' }); };
const AGIR = {
  relire() { son.dire(s.carte.texte); },
  passer() { s = passer(s, EVENEMENTS); dessiner(); lireCarte(); },
  montrer() { s = montrer(s); dessiner(); const an = s.carte.an; son.chiffres(String(an).length); son.dire(an < 1000 ? `L’an ${an}` : String(an), 850); },
  toucher(d) { s = toucher(s, +d.qui); son.pose(); marquer(); },
  exact() { s = exact(s); son.pose(); marquer(); },
  suite() { son.taire(); s = suite(s, EVENEMENTS); if (s.phase === 'fin') { dessiner(); resultat(); } else { dessiner(); lireCarte(); } },
};
scene.addEventListener('click', e => {
  const b = e.target.closest('[data-do]'), a = b?.dataset.do; if (!AGIR[a] || fen.open || performance.now() < muet) return;
  if (!['toucher', 'exact', 'relire'].includes(a)) muet = performance.now() + 450;
  AGIR[a](b.dataset); servis = s.servis; garder();
});
function lancer(premier) {
  fausse = false; s = nouvelle({ joueurs: voeu.joueurs, nombre: voeu.nombre, niveau: voeu.niveau, themes: voeu.themes, premier, servis }, EVENEMENTS); servis = s.servis; garder(); fen.close(); dessiner(); lireCarte();
}
$('outils').innerHTML = `<button type="button" data-menu aria-label="Menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.500h16M4 12h16M4 17.500h16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>${PLEIN}`;
$('outils').addEventListener('click', e => { if (e.target.closest('[data-menu]')) { son.taire(); s.phase === 'fin' ? resultat() : menu(); } });

// ---- Les fenêtres
function ouvrir(html, agir, fermable = true) { fen.innerHTML = html; fen.dataset.fermable = fermable ? 'oui' : ''; fen.onclick = e => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) agir(b.dataset); }; if (!fen.open) { fen.showModal(); fen.scrollTop = 0; } }
fen.addEventListener('cancel', e => { e.preventDefault(); if (fen.dataset.fermable) fen.close(); });
const seg = (cle, l, peut = () => true) => `<div class="seg" role="group">${l.map(([v, t]) => `<button data-do="choix" data-cle="${cle}" data-v="${v}" aria-pressed="${voeu[cle] === v}" ${peut(v) ? '' : 'disabled'}>${t}</button>`).join('')}</div>`;
const pas = STEPS.map(v => [v, `${v} %`]), VOLUME = () => `<div class="volume"><b>Sons</b>${seg('son', pas)}</div>${son.parle() ? `<div class="volume"><b>Voix</b>${seg('voix', pas)}</div>` : ''}`;
const combien = () => choisis(EVENEMENTS, voeu.niveau, voeu.themes).length;
function choix(d) {
  voeu[d.cle] = d.cle === 'niveau' ? d.v : +d.v;
  if (d.cle === 'son') { son.regler(voeu.son); son.pose(); } if (d.cle === 'voix') { son.reglerVoix(voeu.voix); son.dire('La bonne année'); }
  garder();
}
function debut() {
  const reprise = !fausse && s.phase !== 'fin', n = voeu.joueurs, c = combien(); if (c && voeu.nombre > c) voeu.nombre = NOMBRES.findLast(x => x <= c);
  ouvrir(`<h2>La bonne année</h2><div class="stack">${reprise ? '<button class="go" data-do="garder">Reprendre la partie</button>' : ''}
    <div class="ligne"><h3>Niveau</h3>${seg('niveau', Object.entries(NIVEAUX))}</div>
    <div class="ligne haute"><h3>Thèmes</h3><div class="themes">${Object.entries(THEMES).map(([t, x]) => `<button role="checkbox" data-do="theme" data-v="${t}" aria-checked="${voeu.themes.includes(t)}"><i></i>${x}</button>`).join('')}</div></div>
    <div class="ligne"><h3>Nombre</h3>${seg('nombre', NOMBRES.map(v => [v, v]), v => v <= c)}</div>
    <div class="ligne"><h3>Joueurs</h3>${seg('joueurs', Array.from({ length: PLUS - MOINS + 1 }, (_, i) => [MOINS + i, MOINS + i]))}</div>
    <div class="sieges">${Array.from({ length: n }, (_, i) => `<div class="siege" style="${teinte(i)}"><i></i><input data-qui="${i}" autocomplete="off" maxlength="12" placeholder="${NOMS[i]}" aria-label="Nom du joueur ${i + 1}" value="${esc(voeu.noms[i] ?? '')}"></div>`).join('')}</div>
    <p class="fine">${c ? `${c} événements avec ces choix.` : 'Cochez au moins un thème.'}</p>
    <button class="go" data-do="jouer" ${c ? '' : 'disabled'}>${reprise ? 'Nouvelle partie' : 'Commencer'}</button></div>
    <div class="row"><button data-do="regles">Règles</button><a class="button" href="../">← Jeux de société</a></div><p class="fine" id="kept">${offline.line()}</p>`, d => {
    fen.querySelectorAll('input').forEach(i => { voeu.noms[i.dataset.qui] = i.value.trim(); });
    if (d.do === 'choix') { choix(d); debut(); }
    if (d.do === 'theme') { voeu.themes = voeu.themes.includes(d.v) ? voeu.themes.filter(t => t !== d.v) : [...voeu.themes, d.v]; garder(); debut(); }
    if (d.do === 'regles') regles(debut);
    if (d.do === 'garder') fen.close();
    if (d.do === 'jouer') { noms = voeu.noms.slice(0, n); lancer(Math.floor(Math.random() * n)); }
  }, false);
}
const regles = retour => ouvrir('<h2>Règles</h2><ol><li>L’iPad affiche un événement et le lit à voix haute.</li><li>Chacun dit en quelle année c’est arrivé. La personne qui répond en premier change à chaque événement.</li><li>Découvrez l’année, puis touchez la personne la plus proche, avant ou après.</li></ol><p><b>Le plus proche :</b> 1 point. S’il y a égalité, touchez tous les plus proches.</p><p><b>L’année exacte :</b> 2 points. Touchez aussi « Année exacte ».</p><p><b>« Autre »</b> change l’événement, et il ne compte pas.</p><p><b>En auto,</b> la personne qui conduit écoute et répond sans regarder l’écran.</p><div class="row"><button class="go" data-do="ok">Compris</button></div>', () => { fen.scrollTop = 0; retour(); });
const menu = () => ouvrir(`<h2>Menu</h2><div class="stack"><button class="go" data-do="fermer">Continuer</button>${VOLUME()}<button data-do="debut">Nouvelle partie</button><button data-do="regles">Règles</button><a class="button" href="../">← Jeux de société</a></div>`, d => { if (d.do === 'choix') { choix(d); menu(); } else if (d.do === 'debut') debut(); else if (d.do === 'regles') regles(menu); else { fen.close(); dessiner(); } });
function resultat() {
  const g = gagnants(s), rang = s.points.map((p, j) => [p, j]).sort((a, b) => b[0] - a[0]); son.victoire();
  ouvrir(`<h2>${g.length === s.points.length ? 'Égalité parfaite !' : `${liste(g)} ${g.length > 1 ? 'gagnent' : 'gagne'} !`}</h2><table><tbody>${rang.map(([p, j]) => `<tr style="${teinte(j)}"><th><i></i><span>${esc(nom(j))}</span></th><td><b>${p}</b></td></tr>`).join('')}</tbody></table><div class="stack"><button class="go" data-do="encore">Rejouer</button><button data-do="debut">Changer la partie</button><a class="button" href="../">← Jeux de société</a></div>`, d => d.do === 'encore' ? lancer(s.premier + 1) : debut(), false);
}

if (!s) s = nouvelle({ themes: ['cinema'], servis }, EVENEMENTS);
let attente = 0; addEventListener('resize', () => { cancelAnimationFrame(attente); attente = requestAnimationFrame(mesurer); });
dessiner(); document.fonts?.ready.then(mesurer);
debut();
offline.init(() => { const p = $('kept'); if (p) p.textContent = offline.line(); });
