// L'écran de Corridor : deux joueurs sur une seule tablette, ou contre un robot. On joue comme dans Block-S : toucher pour placer ou tourner, maintenir pour confirmer.
import { MURS, N, destinations, jouer, nouvelle, refus } from './regles.js';
import { choisir } from './robot.js';
import * as offline from '../../js/offline.js';
import { ICON } from '../../js/fullscreen.js';
import { STEPS, level } from '../../js/volume.js';
import * as son from './son.js';
import { BORD, CASE, COULEURS, EPAIS, JOINT, LONG, PAS, SOMBRES, TAILLE, boite, centre, defs, fond, jeton, latte, mur, pion, tenu } from './plateau.js';
const $ = id => document.getElementById(id), svg = $('plateau'), fen = $('fenetre'), CLE = 'corridor';
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const lire = () => { try { return JSON.parse(localStorage.getItem(CLE)) ?? {}; } catch { return {}; } };
const garder = () => { try { localStorage.setItem(CLE, JSON.stringify({ voeu, partie: s && s.gagnant === null ? { s, gens } : null })); } catch { /* navigation privée */ } };

const ancien = lire();
// robot : le joueur 2 est un robot. place : 'face' (chacun de son bord) ou 'cote' (du même bord, tout est à l'endroit).
let voeu = { robot: false, niveau: 'normal', place: 'face', noms: ['', ''], ...ancien.voeu }; voeu.son = level(voeu.son); son.regler(voeu.son);
let s = ancien.partie?.s ?? null, gens = ancien.partie?.gens ?? [];
// main : ce que tient le joueur, son pion ou un de ses murs. prevu : le coup placé sur le plateau, permis ou non, pas encore joué.
let main = 'pion', prevu = null, sens = 'h', minuterie = 0, angle = 0;
const permis = () => !!prevu && (prevu.type === 'mur' ? !refus(s, prevu) : destinations(s).some(([l, c]) => l === prevu.l && c === prevu.c));
const nom = i => gens[i].robot ? 'Robot' : gens[i].nom || ['Rouge', 'Bleu'][i], humain = () => s && s.gagnant === null && !gens[s.tour].robot;
const face = () => voeu.place === 'face' && !gens.some(g => g.robot);
const REFUS = { occupe: 'Il y a déjà un mur ici.', enferme: 'Ce mur ne laisserait plus de chemin.', plus: 'Tu n’as plus de murs.', dehors: 'Le mur ne va pas ici.' };

svg.setAttribute('viewBox', `0 0 ${TAILLE} ${TAILLE}`);
svg.innerHTML = `${defs}<g id="fond"></g><g id="murs"></g><g id="eclat"></g><g id="pions"></g><g id="visee"></g><g id="main"></g>`;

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
  if (prevu) {
    if (prevu.type === 'mur') return REFUS[refus(s, prevu)] ?? 'Maintiens le mur pour le poser. Touche-le pour le tourner.';
    return permis() ? 'Maintiens ton pion pour avancer.' : 'Ton pion ne peut pas aller là.';
  }
  if (main === 'mur') return 'Touche l’endroit où tu veux ton mur, ou glisse-le.';
  if (!destinations(s).length) return 'Ton pion est coincé. Pose un mur ou passe ton tour.';
  return s.joueurs[i].murs ? 'À toi ! Touche la case où avancer, ou prends un mur.' : 'À toi ! Touche la case où avancer.';
}
function dessiner() {
  if (!s) return;
  const coince = humain() && !destinations(s).length, cote = $('jeu').classList.contains('cote');
  $('fond').innerHTML = fond(s);
  $('murs').innerHTML = s.murs.map(m => mur(m)).join('');
  // Les pions restent les mêmes éléments, pour glisser d'une case à l'autre.
  const pions = $('pions'); if (pions.childElementCount !== s.joueurs.length) pions.innerHTML = s.joueurs.map((p, i) => pion(p.l, p.c, i)).join('');
  s.joueurs.forEach((p, i) => { const [x, y] = centre(p.l, p.c); pions.children[i].style.transform = `translate(${x}px, ${y}px)`; pions.children[i].classList.toggle('parti', i === s.tour && prevu?.type === 'pas'); });
  montrer();
  s.joueurs.forEach((p, i) => {
    const e = $(`espace${i}`), tour = i === s.tour && s.gagnant === null, reste = p.murs - (tour && prevu?.type === 'mur' ? 1 : 0);
    e.className = `espace ${tour ? 'tour' : ''}`; e.style.cssText = `--c:${COULEURS[i]};--s:${SOMBRES[i]}`;
    const un = cote ? `<svg viewBox="0 0 174 20">${latte(COULEURS[i])}</svg>` : `<svg viewBox="0 0 20 174"><g transform="translate(20 0) rotate(90)">${latte(COULEURS[i])}</g></svg>`;
    // Les lattes restent les mêmes éléments : Safari perd le doigt quand ce qu'il touche est remplacé pendant le geste.
    const forme = `${cote}`; if (e.dataset.forme !== forme) { e.dataset.forme = forme; e.innerHTML = `<div class="mots"></div><div class="murs" role="img">${un.repeat(MURS[2])}</div>`; }
    e.firstChild.innerHTML = `<h2><i></i><u>${esc(nom(i))}</u></h2><p ${tour ? 'aria-live="polite"' : ''}>${esc(consigne(i))}</p>${tour && coince && !prevu ? '<button data-passe>Passer</button>' : ''}`;
    e.lastChild.setAttribute('aria-label', `${p.murs} murs`); [...e.lastChild.children].forEach((x, k) => { x.classList.toggle('pris', k >= reste); x.classList.toggle('choisi', tour && main === 'mur' && !prevu && k === reste - 1); });
  });
}
// Le coup en main : à sa place, ou sous le doigt (flotte) avec la place où il ira, si elle est permise.
function montrer(flotte = null, but = null) {
  const g = $('main'), v = $('visee'); g.style.display = prevu || flotte ? '' : 'none'; v.innerHTML = '';
  if (!prevu && !flotte) return;
  const quoi = flotte ? main : prevu.type === 'mur' ? 'mur' : 'pion', forme = `${quoi}${quoi === 'mur' ? sens : ''}${s.tour}`;
  if (g.dataset.forme !== forme) { g.dataset.forme = forme; g.innerHTML = quoi === 'mur' ? tenu(sens, s.tour) : jeton(s.tour); }
  const [x, y] = flotte ?? (quoi === 'mur' ? coin(prevu) : centre(prevu.l, prevu.c)), bon = flotte ? but : permis() && prevu;
  g.style.transform = `translate(${x}px, ${y}px)`; g.setAttribute('class', `${flotte ? '' : 'glisse'} ${flotte || bon ? '' : 'non'}`);
  if (bon) { const [a, b, w, h] = quoi === 'mur' ? boite({ ...bon, sens }) : (([a, b]) => [a - CASE / 2, b - CASE / 2, CASE, CASE])(centre(bon.l, bon.c)); v.innerHTML = `<rect x="${a - 3}" y="${b - 3}" width="${w + 6}" height="${h + 6}" rx="10"/>`; }
}
// Les murs posés sont tous pareils, car ils bloquent tout le monde. Le dernier s'allume un instant à la couleur de qui l'a mis.
function joue(coup) { const qui = s.tour; s = jouer(s, coup); $('eclat').innerHTML = coup.type === 'mur' ? mur(coup, COULEURS[qui]) : ''; prevu = null; main = 'pion'; coup.type === 'mur' ? son.poser() : coup.type === 'pas' && son.avancer(); garder(); dessiner(); if (s.gagnant !== null) setTimeout(finir, 700); else robot(); }
function robot() {
  clearTimeout(minuterie); if (!s || s.gagnant !== null || humain() || fen.open) return;
  minuterie = setTimeout(() => { if (!fen.open && s && !humain() && s.gagnant === null) joue(choisir(s, gens[s.tour].niveau)); }, 850);
}

// Le doigt, comme dans Block-S : on touche la pièce, puis le plateau, ou on la glisse. Toucher un mur le tourne. Maintenir la pièce la joue.
const ici = e => { const r = svg.getBoundingClientRect(), k = $('table').clientWidth / TAILLE, a = -angle * Math.PI / 180, x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
  return [(x * Math.cos(a) - y * Math.sin(a)) / k + TAILLE / 2, (x * Math.sin(a) + y * Math.cos(a)) / k + TAILLE / 2]; };
const borne = x => Math.max(0, Math.min(N - 2, Math.round(x)));
const coin = m => [BORD + m.c * PAS + CASE + JOINT / 2, BORD + m.l * PAS + CASE + JOINT / 2];   // le centre du mur
const MAINTIEN = 400, BREF = 220;   // un toucher plus court que BREF tourne le mur
let prise = null, tient = null;
// Le bon endroit le plus proche du point, en unités du plateau, ou null s'il n'y en a pas à portée.
function proche(x, y) {
  let mieux = null, d = main === 'mur' ? PAS * 1.1 : PAS * .8;
  const voir = (m, [a, b]) => { const e = Math.hypot(a - x, b - y); if (e < d) { d = e; mieux = m; } };
  if (main === 'pion') for (const [l, c] of destinations(s)) voir({ type: 'pas', l, c }, centre(l, c));
  else for (let l = 0; l < N - 1; l++) for (let c = 0; c < N - 1; c++) { const m = { type: 'mur', sens, l, c }, p = coin(m); if (Math.hypot(p[0] - x, p[1] - y) < d && !refus(s, m)) voir(m, p); }
  return mieux;
}
// Place la pièce en main. Un endroit interdit reste possible à regarder : elle y est pâle.
function placer(x, y) {
  const c = z => Math.max(0, Math.min(N - 1, Math.floor((z - BORD + JOINT / 2) / PAS)));
  prevu = proche(x, y) ?? (main === 'mur' ? { type: 'mur', sens, l: borne((y - BORD - CASE - JOINT / 2) / PAS), c: borne((x - BORD - CASE - JOINT / 2) / PAS) } : { type: 'pas', l: c(y), c: c(x) });
  const moi = s.joueurs[s.tour]; if (prevu.type === 'pas' && prevu.l === moi.l && prevu.c === moi.c) prevu = null;   // revenu chez lui
  dessiner();
}
const dansPlateau = (x, y) => x > 0 && y > 0 && x < TAILLE && y < TAILLE;
const dessus = (x, y) => { if (!prevu) return false; const [a, b] = prevu.type === 'mur' ? coin(prevu) : centre(prevu.l, prevu.c), long = LONG / 2 + 14, large = Math.max(EPAIS / 2 + 24, 0);
  return prevu.type === 'pas' ? Math.hypot(x - a, y - b) < 50 : Math.abs(x - a) < (prevu.sens === 'h' ? long : large) && Math.abs(y - b) < (prevu.sens === 'h' ? large : long); };
// La lumière part du doigt et remplit la pièce. Lever ou bouger le doigt l'arrête.
function maintenir(x, y) {
  const g = $('main'), [a, b] = prevu.type === 'mur' ? coin(prevu) : centre(prevu.l, prevu.c), px = x - a, py = y - b, k = $('table').clientWidth / TAILLE, R = 46 / k, l = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  const [w, h] = prevu.type === 'pas' ? [58, 58] : sens === 'h' ? [LONG, EPAIS] : [EPAIS, LONG], loin = Math.hypot(Math.abs(px) + w / 2, Math.abs(py) + h / 2);
  l.setAttribute('class', 'lumiere');
  l.innerHTML = `<clipPath id="plein-main"><rect x="${-w / 2}" y="${-h / 2 - (prevu.type === 'pas' ? 4 : 0)}" width="${w}" height="${h}" rx="${prevu.type === 'pas' ? 29 : 6}"/></clipPath><g clip-path="url(#plein-main)"><circle cx="${px}" cy="${py}" r="0"/></g><path class="anneau" pathLength="1" d="M${px} ${py - R}a${R} ${R} 0 1 1 -.01 0"/>`;
  g.append(l); const rond = l.querySelector('circle'), anneau = l.querySelector('.anneau'), debut = performance.now(); son.glisser();
  const pas = () => { if (tient?.l !== l) return; const t = Math.max(0, Math.min(1, (performance.now() - debut - 70) / (MAINTIEN - 70))); rond.setAttribute('r', loin * t); anneau.style.strokeDashoffset = 1 - t; tient.image = requestAnimationFrame(pas); };
  tient = { l, minuterie: setTimeout(() => { const coup = prevu; finMaintien(false); if (prise) prise.fait = true; if (humain() && permis()) joue(coup); }, MAINTIEN) }; pas();
}
function finMaintien(couper = true) { if (!tient) return; clearTimeout(tient.minuterie); cancelAnimationFrame(tient.image); tient.l.remove(); tient = null; if (couper) son.taire(); }
function tourner() { sens = sens === 'h' ? 'v' : 'h'; prevu = { ...prevu, sens }; son.tourner(); dessiner(); }

$('table').addEventListener('pointerdown', e => {
  if (!humain() || prise || e.button > 0) return; const [x, y] = ici(e), moi = s.joueurs[s.tour], [a, b] = centre(moi.l, moi.c); try { $('table').setPointerCapture(e.pointerId); } catch {}
  prise = { id: e.pointerId, x, y, dx: 0, dy: 0, quand: performance.now() };
  if (dessus(x, y)) { const [p, q] = prevu.type === 'mur' ? coin(prevu) : centre(prevu.l, prevu.c); Object.assign(prise, { mien: true, dx: p - x, dy: q - y }); if (permis()) maintenir(x, y); }
  else if (Math.hypot(x - a, y - b) < 46) Object.assign(prise, { chez: true, dx: a - x, dy: b - y });   // son pion, là où il est
});
// Depuis son espace, le mur flotte un peu au-delà du doigt, vu par la personne qui joue, pour rester visible.
$('jeu').addEventListener('pointerdown', e => { const i = [0, 1].find(k => e.target.closest(`#espace${k} .murs`)); if (i === undefined || !humain() || s.tour !== i || !s.joueurs[i].murs || prise || e.button > 0) return;
  e.preventDefault(); const [x, y] = ici(e); prise = { id: e.pointerId, dx: 0, dy: e.pointerType === 'mouse' ? 0 : face() && i === 1 ? 60 : -60, x, y, reserve: true }; });
addEventListener('pointermove', e => {
  if (!prise || e.pointerId !== prise.id || prise.fait || !humain()) return; const [x, y] = ici(e);
  if (!prise.bouge) {
    if (Math.hypot(x - prise.x, y - prise.y) * $('table').clientWidth / TAILLE < 12) return;
    finMaintien(); prise.bouge = true; if (prise.reserve) main = 'mur'; if (prise.chez) main = 'pion'; prise.avant = prevu; prevu = null; dessiner(); if (main === 'pion') $('pions').children[s.tour].classList.add('parti');
  }
  const a = x + prise.dx, b = y + prise.dy; montrer([a, b], dansPlateau(a, b) ? proche(a, b) : null);
});
addEventListener('pointerup', e => {
  if (e.pointerId !== prise?.id) return; const p = prise; prise = null; finMaintien(); if (p.fait || !humain()) return; const [x, y] = ici(e), a = x + p.dx, b = y + p.dy;
  if (p.bouge) { if (dansPlateau(a, b)) placer(a, b); else { main = 'pion'; dessiner(); } return; }
  if (p.reserve) { main = main === 'mur' && !prevu ? 'pion' : 'mur'; prevu = null; return dessiner(); }   // prendre un mur, ou le rendre
  if (p.mien) { if (prevu.type === 'mur' && performance.now() - p.quand < BREF) tourner(); return; }
  if (p.chez) { main = 'pion'; prevu = null; return dessiner(); }
  placer(x, y);
});
addEventListener('pointercancel', e => { if (e.pointerId !== prise?.id) return; const p = prise; prise = null; finMaintien(); if (p.bouge) prevu = p.avant; if (!prevu) main = 'pion'; dessiner(); });
$('jeu').addEventListener('contextmenu', e => e.preventDefault());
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
function commencer() { gens = [{ nom: voeu.noms[0] }, { nom: voeu.noms[1], robot: voeu.robot, niveau: voeu.niveau }]; s = nouvelle({ premier: Math.floor(Math.random() * 2) }); prevu = null; sens = 'h'; $('pions').innerHTML = $('eclat').innerHTML = ''; main = 'pion'; garder(); ranger(); fermer(); }
const regles = retour => ouvrir(`<h2>Règles</h2><p>Sois le premier à atteindre le bord de ta couleur, en face de toi.</p><ul>
  <li>À ton tour, fais une seule chose : avance ton pion d’une case, ou pose un mur.</li>
  <li>Un mur bloque les deux joueurs, peu importe qui l’a posé. Il ferme deux cases de large et reste là jusqu’à la fin.</li>
  <li>Tu peux allonger le chemin de quelqu’un, mais il doit toujours lui en rester un.</li>
  <li>Un pion te bloque ? Saute par-dessus. S’il y a un mur ou un autre pion derrière lui, passe à côté.</li>
  <li>Chacun a ${MURS[2]} murs.</li></ul>
  <p>Touche la case où tu veux avancer, puis maintiens ton doigt sur ton pion. Pour un mur, touche-le dans ton espace, puis touche le plateau, ou glisse-le. Touche-le encore pour le tourner, et maintiens ton doigt dessus pour le poser. Un endroit interdit se voit en pâle.</p><button class="gros" data-do="ok">Compris</button>`, retour);
const bruits = () => `<p class="etiq">Sons</p><div class="rang sons" role="group" aria-label="Volume des sons">${STEPS.map(v => `<button data-do="son" data-v="${v}" aria-pressed="${voeu.son === v}">${v} %</button>`).join('')}</div>`;
const menu = () => ouvrir(`<h2>Menu</h2><button class="gros" data-do="fermer">Continuer</button><button data-do="debut" style="width:100%">Nouvelle partie</button>${bruits()}<div class="rang"><button data-do="regles">Règles</button><a class="lien" href="../">← Jeux de société</a></div>`, d => d.do === 'son' ? (voeu.son = +d.v, son.regler(voeu.son), son.poser(), garder(), menu()) : d.do === 'debut' ? debut() : d.do === 'regles' ? regles(menu) : fermer());
const finir = () => ouvrir(`<h2>${esc(nom(s.gagnant))} gagne !</h2><p>${s.murs.length} murs posés en ${s.coups} coups.</p><button class="gros" data-do="encore">Rejouer</button><div class="rang"><button data-do="debut">Changer la partie</button><button data-do="voir">Voir le plateau</button></div>`, d => d.do === 'encore' ? commencer() : d.do === 'debut' ? debut() : fermer());
$('menu').onclick = () => s && s.gagnant !== null ? finir() : menu();
$('plein').innerHTML = ICON;
// Un doigt qui glisse vers le bas ferait sortir Safari du plein écran.
$('jeu').addEventListener('touchmove', e => e.preventDefault(), { passive: false });
addEventListener('resize', ranger); ranger(); debut();
offline.init(() => { const p = $('kept'); if (p) p.textContent = offline.line(); });
