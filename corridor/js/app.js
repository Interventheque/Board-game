// L'écran de Corridor : deux joueurs sur une seule tablette, ou contre un robot. Rien n'est joué avant le crochet.
import { MURS, N, destinations, jouer, nouvelle, refus } from './regles.js';
import { choisir } from './robot.js';
import * as offline from '../../js/offline.js';
import { ICON } from '../../js/fullscreen.js';
import { BORD, CASE, COULEURS, JOINT, PAS, SOMBRES, TAILLE, centre, defs, essai, fond, latte, mur, pion, point } from './plateau.js';
const $ = id => document.getElementById(id), svg = $('plateau'), fen = $('fenetre'), CLE = 'corridor';
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const lire = () => { try { return JSON.parse(localStorage.getItem(CLE)) ?? {}; } catch { return {}; } };
const garder = () => { try { localStorage.setItem(CLE, JSON.stringify({ voeu, partie: s && s.gagnant === null ? { s, gens } : null })); } catch { /* navigation privée */ } };

const ancien = lire();
// robot : le joueur 2 est un robot. place : 'face' (chacun de son bord) ou 'cote' (du même bord, tout est à l'endroit).
let voeu = { robot: false, niveau: 'normal', place: 'face', noms: ['', ''], ...ancien.voeu };
let s = ancien.partie?.s ?? null, gens = ancien.partie?.gens ?? [];
let prevu = null, sens = 'h', minuterie = 0, angle = 0;
const nom = i => gens[i].robot ? 'Robot' : gens[i].nom || ['Rouge', 'Bleu'][i], humain = () => s && s.gagnant === null && !gens[s.tour].robot;
const face = () => voeu.place === 'face' && !gens.some(g => g.robot);
const REFUS = { occupe: 'Il y a déjà un mur ici.', enferme: 'Ce mur ne laisserait plus de chemin.', plus: 'Tu n’as plus de murs.', dehors: 'Le mur ne va pas ici.' };

svg.setAttribute('viewBox', `0 0 ${TAILLE} ${TAILLE}`);
svg.innerHTML = `${defs}<g id="fond"></g><g id="points"></g><g id="murs"></g><g id="eclat"></g><g id="pions"></g><g id="essai"></g>`;

// Face à face, tout l'écran est bâti comme une tablette debout : sur une tablette couchée, il est tourné d'un quart.
// Le plateau garde donc la même place du début à la fin, et chacun lit son espace à l'endroit.
function ranger() {
  const { clientWidth: L, clientHeight: H } = document.querySelector('main'), couche = L > H, jeu = $('jeu'), f = face();
  angle = f && couche ? -90 : 0; const cote = couche && !f, long = Math.max(L, H), court = Math.min(L, H), b = Math.min(court, long - 2 * (long < 950 ? 150 : 170));
  jeu.className = `${f ? 'face' : ''} ${cote ? 'cote' : ''} ${court < 560 ? 'petit' : ''}`;
  Object.assign(jeu.style, { width: `${cote ? long : court}px`, height: `${cote ? court : long}px`, transform: `translate(-50%, -50%) rotate(${angle}deg)` });
  jeu.style.setProperty('--cote', `${b}px`); jeu.style.setProperty('--u', `${b / TAILLE}px`); dessiner();
}
function consigne(i) {
  if (s.gagnant !== null) return s.gagnant === i ? 'Bravo, tu gagnes !' : `${nom(s.gagnant)} gagne.`;
  if (gens[i].robot) return s.tour === i ? 'Le robot réfléchit…' : ''; if (s.tour !== i) return `C’est le tour de ${nom(s.tour)}.`;
  const non = prevu?.type === 'mur' ? refus(s, prevu) : ''; if (non) return REFUS[non];
  if (prevu) return prevu.type === 'mur' ? 'Touche le crochet pour poser le mur.' : 'Touche le crochet pour avancer.';
  if (!destinations(s).length) return 'Ton pion est coincé. Pose un mur ou passe ton tour.';
  return s.joueurs[i].murs ? 'À toi ! Touche un point pour avancer, ou glisse un de tes murs.' : 'À toi ! Touche un point pour avancer.';
}
function dessiner() {
  if (!s) return;
  const non = prevu?.type === 'mur' ? refus(s, prevu) : '', coince = humain() && !destinations(s).length, cote = $('jeu').classList.contains('cote');
  $('fond').innerHTML = fond(s);
  $('murs').innerHTML = s.murs.map(m => mur(m)).join('');
  $('points').innerHTML = humain() ? destinations(s).map(([l, c]) => point(l, c, s.tour)).join('') : '';
  // Les pions restent les mêmes éléments, pour glisser d'une case à l'autre.
  const pions = $('pions'); if (pions.childElementCount !== s.joueurs.length) pions.innerHTML = s.joueurs.map((p, i) => pion(p.l, p.c, i)).join('');
  s.joueurs.forEach((p, i) => { const ici = i === s.tour && prevu?.type === 'pas' ? prevu : p, [x, y] = centre(ici.l, ici.c); pions.children[i].style.transform = `translate(${x}px, ${y}px)`; });
  $('essai').innerHTML = prevu?.type === 'mur' ? essai(prevu, s.tour, !non) : '';
  s.joueurs.forEach((p, i) => {
    const e = $(`espace${i}`), tour = i === s.tour && s.gagnant === null, reste = p.murs - (tour && prevu?.type === 'mur' ? 1 : 0);
    e.className = `espace ${tour ? 'tour' : ''}`; e.style.cssText = `--c:${COULEURS[i]};--s:${SOMBRES[i]}`;
    const un = cote ? `<svg viewBox="0 0 174 20">${latte(COULEURS[i])}</svg>` : `<svg viewBox="0 0 20 174"><g transform="translate(20 0) rotate(90)">${latte(COULEURS[i])}</g></svg>`;
    // Les lattes restent les mêmes éléments : Safari perd le doigt quand ce qu'il touche est remplacé pendant le geste.
    const forme = `${cote}`; if (e.dataset.forme !== forme) { e.dataset.forme = forme; e.innerHTML = `<div class="mots"></div><div class="murs" role="img">${un.repeat(MURS[2])}</div>`; }
    e.firstChild.innerHTML = `<h2><i></i><u>${esc(nom(i))}</u></h2><p ${tour ? 'aria-live="polite"' : ''}>${esc(consigne(i))}</p>${tour && coince && !prevu ? '<button data-passe>Passer</button>' : ''}`;
    e.lastChild.setAttribute('aria-label', `${p.murs} murs`); [...e.lastChild.children].forEach((x, k) => x.classList.toggle('pris', k >= reste));
  });
  const b = $('boutons'); b.hidden = !prevu; if (!prevu) return;
  // Les boutons ronds se placent à côté du coup prévu, vers le milieu du plateau, sans le cacher.
  const [x, y] = prevu.type === 'mur' ? coin(prevu) : centre(prevu.l, prevu.c), haut = y > TAILLE / 2, u = $('table').clientWidth / TAILLE, large = prevu.type === 'mur' ? 75 : 35;
  const loin = (prevu.type === 'mur' && prevu.sens === 'v' ? 87 : prevu.type === 'mur' ? 10 : 39) * u + 42;
  b.style.left = `${Math.max(large, Math.min(TAILLE * u - large, x * u))}px`; b.style.top = `${y * u + (haut ? -loin : loin)}px`;
  b.className = face() && s.tour === 1 ? 'envers' : ''; $('tourner').hidden = prevu.type !== 'mur'; $('valider').disabled = !!non;
}
// Les murs posés sont tous pareils, car ils bloquent tout le monde. Le dernier s'allume un instant à la couleur de qui l'a mis.
function joue(coup) { const qui = s.tour; s = jouer(s, coup); $('eclat').innerHTML = coup.type === 'mur' ? mur(coup, COULEURS[qui]) : ''; prevu = null; garder(); dessiner(); if (s.gagnant !== null) setTimeout(finir, 700); else robot(); }
function robot() {
  clearTimeout(minuterie); if (!s || s.gagnant !== null || humain() || fen.open) return;
  minuterie = setTimeout(() => { if (!fen.open && s && !humain() && s.gagnant === null) joue(choisir(s, gens[s.tour].niveau)); }, 850);
}

// Le doigt. Un toucher sur un point avance le pion ; ailleurs, il place un mur sur le croisement le plus proche.
const ici = e => { const r = svg.getBoundingClientRect(), k = $('table').clientWidth / TAILLE, a = -angle * Math.PI / 180, x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
  return [(x * Math.cos(a) - y * Math.sin(a)) / k + TAILLE / 2, (x * Math.sin(a) + y * Math.cos(a)) / k + TAILLE / 2]; };
const borne = x => Math.max(0, Math.min(N - 2, Math.round(x)));
const coin = m => [BORD + m.c * PAS + CASE + JOINT / 2, BORD + m.l * PAS + CASE + JOINT / 2];   // le centre du mur
const placer = (x, y) => { const c = borne((x - BORD - CASE - JOINT / 2) / PAS), l = borne((y - BORD - CASE - JOINT / 2) / PAS); if (prevu?.type === 'mur' && prevu.l === l && prevu.c === c && prevu.sens === sens) return; prevu = { type: 'mur', sens, l, c }; dessiner(); };
let prise = null;   // { dx, dy, x, y, bouge, mien }
svg.addEventListener('pointerdown', e => {
  if (!humain() || prise) return; const [x, y] = ici(e); svg.setPointerCapture(e.pointerId);
  const m = prevu?.type === 'mur' ? coin(prevu) : null, mien = m && Math.abs(x - m[0]) < (sens === 'h' ? 105 : 42) && Math.abs(y - m[1]) < (sens === 'h' ? 42 : 105);
  if (mien) { prise = { id: e.pointerId, dx: m[0] - x, dy: m[1] - y, x, y, mien }; return; }
  const l = Math.floor((y - BORD + JOINT / 2) / PAS), c = Math.floor((x - BORD + JOINT / 2) / PAS), dx = (x - BORD) - c * PAS, dy = (y - BORD) - l * PAS;
  if (destinations(s).some(d => d[0] === l && d[1] === c) && dx > 8 && dy > 8 && dx < CASE - 8 && dy < CASE - 8) { prevu = { type: 'pas', l, c }; return dessiner(); }
  if (!s.joueurs[s.tour].murs) return;
  // Un doigt posé entre deux cases montre aussi dans quel sens va le mur.
  const bordX = Math.min(Math.abs(dx - CASE - JOINT / 2), Math.abs(dx + JOINT / 2)), bordY = Math.min(Math.abs(dy - CASE - JOINT / 2), Math.abs(dy + JOINT / 2)); if (Math.abs(bordX - bordY) > 14) sens = bordX < bordY ? 'v' : 'h';
  prise = { id: e.pointerId, dx: 0, dy: 0, x, y }; placer(x, y);
});
// Depuis son espace, le mur flotte un peu au-delà du doigt, vu par la personne qui joue, pour rester visible.
$('jeu').addEventListener('pointerdown', e => { const i = [0, 1].find(k => e.target.closest(`#espace${k} .murs`)); if (i === undefined || !humain() || s.tour !== i || !s.joueurs[i].murs || prise) return;
  e.preventDefault(); const [x, y] = ici(e); prise = { id: e.pointerId, dx: 0, dy: e.pointerType === 'mouse' ? 0 : face() && i === 1 ? 60 : -60, x, y, reserve: true }; });
addEventListener('pointermove', e => {
  if (!prise || e.pointerId !== prise.id || !humain()) return; const [x, y] = ici(e); if (Math.hypot(x - prise.x, y - prise.y) > 16) prise.bouge = true;
  if (prise.bouge && (!prise.reserve || x > 0 && y + prise.dy > 0 && x < TAILLE && y + prise.dy < TAILLE)) placer(x + prise.dx, y + prise.dy);
});
addEventListener('pointerup', e => { if (e.pointerId !== prise?.id) return; const p = prise; prise = null;
  if (!p.bouge && p.mien) tourner();   // toucher le mur le tourne
  else if (!p.bouge && p.reserve) { const moi = s.joueurs[s.tour]; placer(...centre(moi.l, moi.c)); } });
addEventListener('pointercancel', () => { prise = null; });
function tourner() { if (prevu?.type !== 'mur') return; sens = sens === 'h' ? 'v' : 'h'; prevu = { ...prevu, sens }; dessiner(); }
$('tourner').onclick = tourner;
$('valider').onclick = () => { if (humain() && prevu && (prevu.type !== 'mur' || !refus(s, prevu))) joue(prevu); };
$('jeu').addEventListener('click', e => { if (e.target.closest('[data-passe]') && humain()) joue({ type: 'passe' }); });

// Les fenêtres.
function ouvrir(html, agir, fermable = true) { clearTimeout(minuterie); fen.innerHTML = html; fen.dataset.fermable = fermable ? 'oui' : ''; fen.onclick = e => { const b = e.target.closest('[data-do]'); if (b) agir(b.dataset); }; if (!fen.open) fen.showModal(); fen.scrollTop = 0; }
const fermer = () => { fen.close(); dessiner(); robot(); };
fen.addEventListener('cancel', e => { e.preventDefault(); if (fen.dataset.fermable) fermer(); });
const NIVEAUX = { facile: 'Facile', normal: 'Normal', difficile: 'Difficile' };
const noter = () => fen.querySelectorAll('input').forEach(i => { voeu.noms[i.dataset.qui] = i.value.trim(); });
function debut() {
  const reprise = s && s.gagnant === null, choix = (cle, liste) => `<div class="rang">${liste.map(([v, t]) => `<button data-do="choix" data-cle="${cle}" data-v="${v}" aria-pressed="${String(voeu[cle]) === v}">${t}</button>`).join('')}</div>`;
  ouvrir(`<h2>Corridor</h2>${reprise ? '<button class="gros" data-do="reprendre">Reprendre la partie</button>' : ''}
    ${choix('robot', [['false', 'À deux'], ['true', 'Contre un robot']])}
    ${(voeu.robot ? [0] : [0, 1]).map(i => `<div class="siege" style="--c:${COULEURS[i]}"><input data-qui="${i}" maxlength="12" placeholder="${['Rouge', 'Bleu'][i]}" aria-label="Nom du joueur ${i + 1}" value="${esc(voeu.noms[i])}"></div>`).join('')}
    ${voeu.robot ? choix('niveau', Object.entries(NIVEAUX)) : choix('place', [['face', 'Face à face'], ['cote', 'Du même côté']])}
    <button class="gros" data-do="jouer">${reprise ? 'Nouvelle partie' : 'Commencer'}</button>
    <div class="rang"><button data-do="regles">Règles</button><a class="lien" href="../">← Jeux de société</a></div><p class="fin" id="kept">${offline.line()}</p>`, d => {
    noter();
    if (d.do === 'reprendre') return fermer();
    if (d.do === 'regles') return regles(debut);
    if (d.do === 'choix') voeu[d.cle] = d.cle === 'robot' ? d.v === 'true' : d.v;
    if (d.do === 'jouer') return commencer();
    garder(); debut();
  }, false);
}
function commencer() { gens = [{ nom: voeu.noms[0] }, { nom: voeu.noms[1], robot: voeu.robot, niveau: voeu.niveau }]; s = nouvelle({ premier: Math.floor(Math.random() * 2) }); prevu = null; sens = 'h'; $('pions').innerHTML = $('eclat').innerHTML = ''; garder(); ranger(); fermer(); }
const regles = retour => ouvrir(`<h2>Règles</h2><p>Sois le premier à atteindre le bord de ta couleur, en face de toi.</p><ul>
  <li>À ton tour, fais une seule chose : avance ton pion d’une case, ou pose un mur.</li>
  <li>Un mur bloque les deux joueurs, peu importe qui l’a posé. Il ferme deux cases de large et reste là jusqu’à la fin.</li>
  <li>Tu peux allonger le chemin de quelqu’un, mais il doit toujours lui en rester un.</li>
  <li>Un pion te bloque ? Saute par-dessus. S’il y a un mur ou un autre pion derrière lui, passe à côté.</li>
  <li>Chacun a ${MURS[2]} murs.</li></ul>
  <p>Touche un point pour avancer. Glisse un mur pour le placer, touche-le pour le tourner. Rien n’est joué avant le crochet.</p><button class="gros" data-do="ok">Compris</button>`, retour);
const menu = () => ouvrir(`<h2>Menu</h2><button class="gros" data-do="fermer">Continuer</button><button data-do="debut" style="width:100%">Nouvelle partie</button><div class="rang"><button data-do="regles">Règles</button><a class="lien" href="../">← Jeux de société</a></div>`, d => d.do === 'debut' ? debut() : d.do === 'regles' ? regles(menu) : fermer());
const finir = () => ouvrir(`<h2>${esc(nom(s.gagnant))} gagne !</h2><p>${s.murs.length} murs posés en ${s.coups} coups.</p><button class="gros" data-do="encore">Rejouer</button><div class="rang"><button data-do="debut">Changer la partie</button><button data-do="voir">Voir le plateau</button></div>`, d => d.do === 'encore' ? commencer() : d.do === 'debut' ? debut() : fermer());
$('menu').onclick = () => s && s.gagnant !== null ? finir() : menu();
$('plein').innerHTML = ICON;
// Un doigt qui glisse vers le bas ferait sortir Safari du plein écran.
$('jeu').addEventListener('touchmove', e => e.preventDefault(), { passive: false });
addEventListener('resize', ranger); ranger(); debut();
offline.init(() => { const p = $('kept'); if (p) p.textContent = offline.line(); });
