// L'écran de L’imposteur : une tablette qu'on se passe une fois, pour voir son mot en secret. Ensuite, tout se dit à voix haute.
import { PAIRES } from './mots.js';
import { MOINS, PLUS, combien, continuer, dernier, deviner, eliminer, mot, nouvelle, ordre, permis, reparler, restants, tirer, valable, voter, vu } from './regles.js';
import * as son from './son.js';
import { slab } from '../../js/glass.js';
import { STEPS, level } from '../../js/volume.js';
import * as offline from '../../js/offline.js';
import { BUTTON as PLEIN } from '../../js/fullscreen.js';
const $ = id => document.getElementById(id), scene = $('scene'), barre = $('joueurs'), fen = $('fenetre'), CLE = 'imposteur';
const COULEURS = ['#e8352c', '#2266cf', '#ffb01f', '#1fa574', '#8a4fd0', '#f0742a', '#ff8fbd', '#74828f'], NOMS = ['Rouge', 'Bleu', 'Jaune', 'Vert', 'Mauve', 'Orange', 'Rose', 'Gris'], SUR = ['#fff', '#fff', '#1b232c', '#fff', '#fff', '#1b232c', '#1b232c', '#fff'];
const ROLES = { innocent: 'Innocent', imposteur: 'Imposteur', sans: 'Sans mot' };
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lire = () => { try { return JSON.parse(localStorage.getItem(CLE)) ?? {}; } catch { return {}; } };
const ancien = lire();
let voeu = { nombre: 4, imposteurs: 1, sans: 0, sait: 0, noms: [], son: 100, ...ancien.voeu }, servis = ancien.servis ?? []; voeu.son = level(voeu.son); son.regler(voeu.son);
let s = null, noms = [], sait = false, regarde = false, revoir = -1, choisi = -1, rate = '';   // regarde : le mot du tour a été vu ; revoir : celui qui revoit son mot ; choisi : celui que le groupe désigne ; rate : le mot manqué par le sans-mot
const garder = () => { try { localStorage.setItem(CLE, JSON.stringify({ voeu, servis, partie: s && !fausse ? { s, noms, sait } : undefined })); } catch { /* navigation privée */ } };
if (valable(ancien.partie?.s) && ancien.partie.s.phase !== 'fin') ({ s, noms, sait } = ancien.partie);
let fausse = !s;   // derrière la première fenêtre, une partie qu'on ne joue pas
const nom = j => noms[j] || NOMS[j], teinte = j => `--j:${COULEURS[j]};--sur:${SUR[j]}`, liste = l => l.map(j => esc(nom(j))).join(', ').replace(/, ([^,]*)$/, ' et $1');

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
  const m = scene.querySelector('.mot'); if (!m) return; const t = m.closest('.tuile'), H = (t.clientHeight - (m.previousElementSibling?.offsetHeight ?? 0)) * .74, W = t.clientWidth * .88; let a = 20, b = 170;
  while (b - a > 1) { const k = (a + b) / 2; m.style.fontSize = `${k}px`; if (m.scrollWidth <= W && m.offsetHeight <= H) a = k; else b = k; } m.style.fontSize = `${Math.floor(a)}px`;
}
const mesurer = () => { verre(); ajuster(); };

// ---- Ce qu'on voit, selon le moment de la partie
const bouton = (agir, texte, plus = '') => `<button class="gros ${plus}" data-do="${agir}">${texte}</button>`;
const tuiles = (agir, l) => `<div class="choix ${choisi >= 0 ? 'pris' : ''}">${l.map(j => `<button data-do="${agir}" data-qui="${j}" data-verre="${COULEURS[j]}" style="${teinte(j)}" aria-pressed="${choisi === j}"><span>${esc(nom(j))}</span></button>`).join('')}</div>`;
function dessiner() {
  const actif = revoir >= 0 ? revoir : s.phase === 'distribue' ? s.tour : ['elimine', 'devine'].includes(s.phase) ? dernier(s) : -1, n = combien(s), j = Math.max(0, actif);
  barre.classList.toggle('beaucoup', n > 4); barre.innerHTML = s.points.map((p, i) => `<div class="joueur ${i === actif ? 'on' : ''} ${s.dehors.includes(i) && i !== actif ? 'dehors' : ''}" style="${teinte(i)}"><i></i><span>${esc(nom(i))}</span><b aria-label="${p} point${p > 1 ? 's' : ''}">${p}</b></div>`).join('');
  scene.className = s.phase; scene.style.cssText = teinte(j);
  if (revoir === -2) scene.innerHTML = `<div class="titre"><h1>Qui veut revoir son mot ?</h1></div>${tuiles('quiRevoit', restants(s))}<div class="boutons">${bouton('retour', 'Retour')}</div>`;
  else if (revoir >= 0 || s.phase === 'distribue') {
    const suite = revoir >= 0 ? 'Retour' : s.tour + 1 < n ? `Passer à ${esc(nom(s.tour + 1))}` : 'Tout le monde a vu';
    scene.innerHTML = `<div class="tuile" data-verre="${COULEURS[j]}"><div class="annonce"></div></div><div class="boutons">${bouton('', 'Maintenir pour voir', 'tenir')}${bouton(revoir >= 0 ? 'retour' : 'suivant', suite)}</div>`;
    montrer(false);
  } else if (s.phase === 'parle') scene.innerHTML = `<div class="carte"><h1>${esc(nom(s.premier))} commence</h1><p>Chacun dit un mot lié au sien, dans cet ordre. Pas trop précis : l’imposteur écoute.</p><div class="ordre">${ordre(s).map(i => `<span style="${teinte(i)}">${esc(nom(i))}</span>`).join('')}</div><p>Faites un tour ou plusieurs, puis votez.</p></div><div class="boutons">${bouton('montrerRevoir', 'Revoir un mot', 'passe')}${bouton('voter', 'Voter')}</div>`;
  else if (s.phase === 'vote') scene.innerHTML = `<div class="titre"><h1>Qui est l’imposteur ?</h1><p>À trois, tout le monde pointe quelqu’un. Touchez la personne la plus pointée. Égalité ? Faites un autre tour d’indices.</p></div>${tuiles('choisir', restants(s))}<div class="boutons">${bouton('reparler', 'Autre tour', 'passe')}<button class="gros" data-do="eliminer" ${choisi < 0 ? 'disabled' : ''}>${choisi < 0 ? 'Éliminer' : `Éliminer ${esc(nom(choisi))}`}</button></div>`;
  else if (s.phase === 'devine') scene.innerHTML = `<div class="carte"><h1>${esc(nom(j))} n’avait pas de mot !</h1><p>Dernière chance : écrivez le mot des innocents. S’il est bon, ${esc(nom(j))} gagne la partie.</p><form><input id="essai" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="32" aria-label="Le mot des innocents"><button>Vérifier</button></form></div>`;
  else if (s.phase === 'elimine') { const r = s.roles[j]; scene.innerHTML = `<div class="tuile" data-verre="${COULEURS[j]}"><div class="annonce"><small>${rate ? `« ${esc(rate)} » n’est pas le mot` : 'Éliminé du jeu'}</small><h1>${esc(nom(j))}</h1><p><b>${{ imposteur: 'C’était l’imposteur !', innocent: 'Ce n’était pas l’imposteur.', sans: 'C’était la personne sans mot.' }[r]}</b></p></div></div><div class="boutons">${bouton('continuer', 'Continuer')}</div>`; }
  else if (s.phase === 'fin') scene.innerHTML = `<div class="carte"><h1>Partie terminée</h1></div><div class="boutons">${bouton('resultat', 'Voir le résultat')}</div>`;
  mesurer();
}
// Le mot n'est à l'écran que pendant que le doigt reste posé.
function montrer(oui) {
  const a = scene.querySelector('.annonce, .secret'); if (!a) return; const j = revoir >= 0 ? revoir : s.tour, m = mot(s, j), sien = scene.querySelector('.tenir'), suite = scene.querySelector('.gros:not(.tenir)');
  a.className = oui ? 'secret' : 'annonce';
  a.innerHTML = !oui ? `<small>${regarde ? 'Le mot est caché' : 'Passez la tablette à'}</small><h1>${esc(nom(j))}</h1><p>${regarde ? 'Gardez-le en tête et ne le dites pas.' : 'Vérifiez que personne d’autre ne regarde.'}</p>`
    : m === null ? '<small>Écoutez les autres et faites semblant.</small><span class="mot">Aucun mot</span>' : `<small>${sait && s.roles[j] === 'imposteur' ? 'Vous êtes l’imposteur ! Les autres ont un mot proche de celui-ci :' : 'Votre mot'}</small><span class="mot">${esc(m)}</span>`;
  sien.classList.toggle('tenu', oui); suite.disabled = oui || !regarde && revoir < 0; if (oui) ajuster();
}
let doigt = null;
const tenir = e => { if (fen.open || doigt !== null || performance.now() < muet || !e.target.closest('.tenir')) return; doigt = e.pointerId ?? 'touche'; try { e.target.closest('.tenir').setPointerCapture(e.pointerId); } catch {} regarde = true; montrer(true); };
const lacher = () => { if (doigt === null) return; doigt = null; montrer(false); };
scene.addEventListener('pointerdown', tenir); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (e.pointerId === doigt) lacher(); });
addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && e.target.closest?.('.tenir')) { e.preventDefault(); if (!e.repeat) tenir(e); } }); addEventListener('keyup', lacher); addEventListener('blur', lacher); addEventListener('contextmenu', e => { if (!e.target.closest('input')) e.preventDefault(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) lacher(); });

// ---- Jouer
let muet = 0;   // un double toucher ne doit pas agir sur l'écran suivant
const animer = () => { const t = scene.querySelector('.tuile'); if (!calme) t?.animate([{ transform: 'translateX(60px) scale(.96)', opacity: .2 }, { transform: 'none', opacity: 1 }], { duration: 190, easing: 'cubic-bezier(.2,.8,.3,1)' }); };
const AGIR = {
  suivant() { if (!regarde) return; s = vu(s); regarde = false; son.passe(); },
  montrerRevoir() { revoir = -2; choisi = -1; },
  quiRevoit(d) { revoir = +d.qui; regarde = false; },
  retour() { revoir = -1; regarde = false; },
  voter() { s = voter(s); choisi = -1; },
  reparler() { s = reparler(s); choisi = -1; },
  choisir(d) { choisi = choisi === +d.qui ? -1 : +d.qui; son.choisit(); },
  eliminer() { s = eliminer(s, choisi); choisi = -1; rate = ''; son.sort(); },
  continuer() { s = continuer(s); },
  resultat() {},
};
scene.addEventListener('click', e => {
  const b = e.target.closest('[data-do]'), f = b && AGIR[b.dataset.do]; if (!f || b.disabled || fen.open || doigt !== null || performance.now() < muet) return;
  f(b.dataset); if (b.dataset.do !== 'choisir') muet = performance.now() + 350; garder(); dessiner(); if (['suivant', 'eliminer', 'quiRevoit'].includes(b.dataset.do)) animer(); if (s.phase === 'fin') resultat();
});
scene.addEventListener('submit', e => { e.preventDefault(); const t = $('essai').value.trim(); if (!t) return; $('essai').blur(); s = deviner(s, t); rate = t; muet = performance.now() + 350; garder(); dessiner(); if (s.phase === 'fin') resultat(); else son.sort(); });
function lancer(points) {
  const t = tirer(PAIRES, servis); servis = t.servis; regarde = false; revoir = choisi = -1; rate = ''; fausse = false;
  s = nouvelle({ paire: t.paire, nombre: voeu.nombre, imposteurs: voeu.imposteurs, sans: voeu.sans, points }); sait = !!voeu.sait; garder(); fen.close(); dessiner();
}
$('outils').innerHTML = `<button type="button" data-menu aria-label="Menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.500h16M4 12h16M4 17.500h16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>${PLEIN}`;
$('outils').addEventListener('click', e => { if (e.target.closest('[data-menu]')) { lacher(); s.phase === 'fin' ? resultat() : menu(); } });

// ---- Les fenêtres
function ouvrir(html, agir, fermable = true) { fen.innerHTML = html; fen.dataset.fermable = fermable ? 'oui' : ''; fen.onclick = e => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) agir(b.dataset); }; if (!fen.open) { fen.showModal(); fen.scrollTop = 0; } }
fen.addEventListener('cancel', e => { e.preventDefault(); if (fen.dataset.fermable) fen.close(); });
const seg = (cle, l, peut = () => true) => `<div class="seg" role="group">${l.map(([v, t]) => `<button data-do="choix" data-cle="${cle}" data-v="${v}" aria-pressed="${voeu[cle] === v}" ${peut(v) ? '' : 'disabled'}>${t}</button>`).join('')}</div>`, VOLUME = () => `<div class="volume"><b>Sons</b>${seg('son', STEPS.map(v => [v, `${v} %`]))}</div>`;
const choix = d => { voeu[d.cle] = +d.v; if (d.cle === 'son') { son.regler(voeu.son); son.choisit(); } if (!permis(voeu.nombre, voeu.imposteurs, voeu.sans)) voeu.sans = 0; if (!permis(voeu.nombre, voeu.imposteurs, 0)) voeu.imposteurs = 1; garder(); };
function debut() {
  const reprise = !fausse && s.phase !== 'fin', n = voeu.nombre;
  ouvrir(`<h2>L’imposteur</h2><div class="stack">${reprise ? '<button class="go" data-do="garder">Reprendre la partie</button>' : ''}
    <div class="ligne"><h3>Joueurs</h3>${seg('nombre', Array.from({ length: PLUS - MOINS + 1 }, (_, i) => [MOINS + i, MOINS + i]))}</div>
    <div class="sieges">${Array.from({ length: n }, (_, i) => `<div class="siege" style="${teinte(i)}"><i></i><input data-qui="${i}" autocomplete="off" maxlength="12" placeholder="${NOMS[i]}" aria-label="Nom du joueur ${i + 1}" value="${esc(voeu.noms[i] ?? '')}"></div>`).join('')}</div>
    <div class="ligne"><h3>Imposteurs</h3>${seg('imposteurs', [[1, '1'], [2, '2, dès 5 joueurs']], v => permis(n, v, 0))}</div>
    <div class="ligne"><h3>L’imposteur</h3>${seg('sait', [[0, 'Ne le sait pas'], [1, 'Sait que c’est lui']])}</div>
    <div class="ligne"><h3>Sans mot</h3>${seg('sans', [[0, 'Non'], [1, `1 joueur, dès ${voeu.imposteurs === 2 ? 7 : 5}`]], v => !v || permis(n, voeu.imposteurs, 1))}</div>
    <p class="fine">La personne sans mot doit faire semblant. En auto, la personne qui conduit regarde son mot seulement avant de partir ou à l’arrêt.</p>
    <button class="go" data-do="jouer">${reprise ? 'Nouvelle partie' : 'Commencer'}</button></div>
    <div class="row"><button data-do="regles">Règles</button><a class="button" href="../">← Jeux de société</a></div><p class="fine" id="kept">${offline.line()}</p>`, d => {
    fen.querySelectorAll('input').forEach(i => { voeu.noms[i.dataset.qui] = i.value.trim(); });
    if (d.do === 'choix') { choix(d); debut(); }
    if (d.do === 'regles') regles(debut);
    if (d.do === 'garder') fen.close();
    if (d.do === 'jouer') { noms = voeu.noms.slice(0, n); lancer(); }
  }, false);
}
const regles = retour => ouvrir('<h2>Règles</h2><ol><li><b>Voir son mot.</b> Passez-vous la tablette une fois. Presque tout le monde a le même mot. L’imposteur a un mot proche, et il ne le sait pas, sauf si vous avez choisi la variante où il le sait.</li><li><b>Donner un indice.</b> Chacun dit un mot lié au sien, sans dire son mot. Trop précis, vous aidez l’imposteur. Trop vague, on vous soupçonne.</li><li><b>Voter.</b> La personne la plus pointée est éliminée, et son rôle est montré. S’il reste un imposteur, on recommence.</li></ol><p><b>Les innocents gagnent</b> quand tous les imposteurs sont éliminés, et la personne sans mot aussi : 1 point chacun, même pour ceux qui sont éliminés.</p><p><b>L’imposteur gagne</b> quand il reste un seul innocent : 2 points.</p><p><b>La personne sans mot</b> gagne aussi en restant jusqu’à la fin. Si elle est éliminée, elle peut encore gagner seule en écrivant le mot des innocents : 2 points.</p><div class="row"><button class="go" data-do="ok">Compris</button></div>', () => { fen.scrollTop = 0; retour(); });
const menu = () => ouvrir(`<h2>Menu</h2><div class="stack"><button class="go" data-do="fermer">Continuer</button>${VOLUME()}<button data-do="debut">Nouvelle partie</button><button data-do="regles">Règles</button><a class="button" href="../">← Jeux de société</a></div>`, d => { if (d.do === 'choix') { choix(d); menu(); } else if (d.do === 'debut') debut(); else if (d.do === 'regles') regles(menu); else fen.close(); });
function resultat() {
  const { camp, gagnants: g } = s.bilan, titre = camp === 'innocents' ? 'Les innocents gagnent !' : `${liste(g)} ${g.length > 1 ? 'gagnent' : 'gagne'} !`; son.victoire();
  ouvrir(`<h2>${titre}</h2><div class="deux"><p>Innocents<b>${esc(s.paire[0])}</b></p><p>Imposteur${s.roles.filter(r => r === 'imposteur').length > 1 ? 's' : ''}<b>${esc(s.paire[1])}</b></p></div><table><thead><tr><th></th><th>Rôle</th><th>Points</th></tr></thead><tbody>${s.roles.map((r, j) => `<tr style="${teinte(j)}"><th><i></i><span>${esc(nom(j))}</span></th><td class="role">${ROLES[r]}</td><td><b>${s.points[j]}</b></td></tr>`).join('')}</tbody></table><div class="stack"><button class="go" data-do="encore">Rejouer avec un autre mot</button><button data-do="debut">Changer la partie</button><a class="button" href="../">← Jeux de société</a></div>`, d => { if (d.do === 'encore') lancer(s.points); else debut(); }, false);
}

if (!s) s = nouvelle({ paire: PAIRES[0] });
let attente = 0; addEventListener('resize', () => { cancelAnimationFrame(attente); attente = requestAnimationFrame(mesurer); });
dessiner(); document.fonts?.ready.then(mesurer);
debut();
offline.init(() => { const p = $('kept'); if (p) p.textContent = offline.line(); });
