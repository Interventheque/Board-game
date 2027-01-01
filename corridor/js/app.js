// L'écran de Corridor : une seule tablette, avec ou sans robots. Rien n'est joué avant le grand bouton.
import { MURS, N, destinations, jouer, nouvelle, refus } from './regles.js';
import { choisir } from './robot.js';
import { BORD, CASE, COULEURS, JOINT, PAS, SOMBRES, TAILLE, centre, defs, essai, fond, mur, pion, point } from './plateau.js';
const $ = id => document.getElementById(id), svg = $('plateau'), fen = $('fenetre'), CLE = 'corridor';
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const lire = () => { try { return JSON.parse(localStorage.getItem(CLE)) ?? {}; } catch { return {}; } };
const garder = () => { try { localStorage.setItem(CLE, JSON.stringify({ voeu, partie: s && s.gagnant === null ? { s, gens } : null })); } catch { /* navigation privée */ } };

const ancien = lire();
let voeu = ancien.voeu ?? { joueurs: 2, gens: [0, 1, 2, 3].map(() => ({ nom: '', robot: false, niveau: 'normal' })) };
let s = ancien.partie?.s ?? null, gens = ancien.partie?.gens ?? [];
let prevu = null, sens = 'h', minuterie = 0;
const nomDe = (g, i) => g.robot ? `Robot ${i + 1}` : g.nom || `Joueur ${i + 1}`;
const nom = i => nomDe(gens[i], i), humain = () => s && s.gagnant === null && !gens[s.tour].robot;
const REFUS = { occupe: 'Il y a déjà un mur ici.', enferme: 'Ce mur enfermerait quelqu’un. Il faut toujours laisser un chemin.', plus: 'Tu n’as plus de murs.', dehors: 'Le mur ne va pas ici.' };

svg.setAttribute('viewBox', `0 0 ${TAILLE} ${TAILLE}`);
svg.innerHTML = `${defs}<g id="fond"></g><g id="points"></g><g id="murs"></g><g id="pions"></g><g id="essai"></g>`;

function dessiner() {
  if (!s) return;
  const j = s.joueurs[s.tour], non = prevu?.type === 'mur' ? refus(s, prevu) : '', bloque = humain() && !destinations(s).length;
  $('fond').innerHTML = fond(s);
  $('murs').innerHTML = s.murs.map(m => mur(m, m.par)).join('');
  $('points').innerHTML = humain() ? destinations(s).map(([l, c]) => point(l, c, s.tour)).join('') : '';
  // Les pions restent les mêmes éléments, pour glisser d'une case à l'autre.
  const pions = $('pions'); if (pions.childElementCount !== s.joueurs.length) pions.innerHTML = s.joueurs.map((p, i) => pion(p.l, p.c, i)).join('');
  s.joueurs.forEach((p, i) => { const ici = i === s.tour && prevu?.type === 'pas' ? prevu : p, [x, y] = centre(ici.l, ici.c); pions.children[i].style.transform = `translate(${x}px, ${y}px)`; });
  $('essai').innerHTML = prevu?.type === 'mur' ? essai(prevu, s.tour, !non) : '';
  $('joueurs').innerHTML = s.joueurs.map((p, i) => `<div class="${i === s.tour ? 'tour' : ''}" style="--c:${COULEURS[i]};--s:${SOMBRES[i]}"><i></i><u>${esc(nom(i))}</u><b>${p.murs}<span> mur${p.murs > 1 ? 's' : ''}</span></b></div>`).join('');
  $('message').textContent = s.gagnant !== null ? `${nom(s.gagnant)} gagne !` : !humain() ? `${nom(s.tour)} réfléchit…`
    : non ? REFUS[non] : prevu ? (prevu.type === 'mur' ? 'Le mur va ici. Touche Poser.' : 'Le pion va ici. Touche Avancer.')
      : bloque ? 'Ton pion est coincé. Pose un mur ou passe ton tour.' : j.murs ? `${nom(s.tour)}, touche un point pour avancer, ou pose un mur.` : `${nom(s.tour)}, touche un point pour avancer.`;
  $('reserve').className = humain() && j.murs ? '' : 'vide';
  $('reserve').innerHTML = `<svg viewBox="0 0 200 24" aria-hidden="true"><rect width="200" height="24" rx="8" fill="${COULEURS[s.tour]}"/><rect x="6" y="5" width="188" height="5" rx="2" fill="#fff" opacity=".5"/></svg><span>${j.murs ? `Glisse un mur (${j.murs})` : 'Plus de murs'}</span>`;
  $('tourner').disabled = prevu?.type !== 'mur';
  $('valider').textContent = prevu?.type === 'mur' ? 'Poser' : prevu?.type === 'pas' ? 'Avancer' : bloque ? 'Passer' : 'Jouer';
  $('valider').disabled = !humain() || (prevu ? !!non : !bloque);
}
function joue(coup) { s = jouer(s, coup); prevu = null; garder(); dessiner(); if (s.gagnant !== null) setTimeout(finir, 700); else robot(); }
function robot() {
  clearTimeout(minuterie); if (!s || s.gagnant !== null || humain() || fen.open) return;
  minuterie = setTimeout(() => { if (!fen.open && s && !humain() && s.gagnant === null) joue(choisir(s, gens[s.tour].niveau)); }, 850);
}

// Le doigt. Un toucher sur un point avance le pion ; ailleurs, il place un mur sur le croisement le plus proche.
const ici = e => { const r = svg.getBoundingClientRect(), k = Math.min(r.width, r.height) / TAILLE; return [(e.clientX - r.left - (r.width - TAILLE * k) / 2) / k, (e.clientY - r.top - (r.height - TAILLE * k) / 2) / k]; };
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
// Depuis la réserve, le mur flotte un peu au-dessus du doigt, pour rester visible.
$('reserve').addEventListener('pointerdown', e => { if (!humain() || !s.joueurs[s.tour].murs || prise) return; e.preventDefault(); const [x, y] = ici(e); prise = { id: e.pointerId, dx: 0, dy: e.pointerType === 'mouse' ? 0 : -60, x, y, reserve: true }; $('reserve').setPointerCapture(e.pointerId); });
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
$('valider').onclick = () => { if (!humain()) return; if (!prevu) { if (!destinations(s).length) joue({ type: 'passe' }); } else if (prevu.type !== 'mur' || !refus(s, prevu)) joue(prevu); };

// Les fenêtres.
function ouvrir(html, agir, fermable = true) { clearTimeout(minuterie); fen.innerHTML = html; fen.dataset.fermable = fermable ? 'oui' : ''; fen.onclick = e => { const b = e.target.closest('[data-do]'); if (b) agir(b.dataset); }; if (!fen.open) fen.showModal(); fen.scrollTop = 0; }
const fermer = () => { fen.close(); dessiner(); robot(); };
fen.addEventListener('cancel', e => { e.preventDefault(); if (fen.dataset.fermable) fermer(); });
const NIVEAUX = { facile: 'Facile', normal: 'Normal', difficile: 'Difficile' };
const noter = () => fen.querySelectorAll('input').forEach(i => { voeu.gens[i.dataset.qui].nom = i.value.trim(); });
function debut() {
  const reprise = s && s.gagnant === null, oui = x => `aria-pressed="${x}"`, tous = voeu.gens.slice(0, voeu.joueurs).every(g => g.robot);
  ouvrir(`<h2>Corridor</h2>${reprise ? '<button class="gros" data-do="reprendre">Reprendre la partie</button>' : ''}
    <div class="rang" role="group" aria-label="Nombre de joueurs">${[2, 3, 4].map(n => `<button data-do="nombre" data-n="${n}" ${oui(voeu.joueurs === n)}>${n} joueurs</button>`).join('')}</div>
    ${voeu.gens.slice(0, voeu.joueurs).map((g, i) => `<div class="siege" style="--c:${COULEURS[i]}">${g.robot ? `<span>${nomDe(g, i)}</span>` : `<input data-qui="${i}" maxlength="12" placeholder="Joueur ${i + 1}" aria-label="Nom du joueur ${i + 1}" value="${esc(g.nom)}">`}
      <div class="rang"><button data-do="humain" data-i="${i}" ${oui(!g.robot)}>Joueur</button><button data-do="robot" data-i="${i}" ${oui(g.robot)}>Robot</button></div>
      ${g.robot ? `<div class="rang niveaux">${Object.entries(NIVEAUX).map(([k, t]) => `<button data-do="niveau" data-i="${i}" data-k="${k}" ${oui(g.niveau === k)}>${t}</button>`).join('')}</div>` : ''}</div>`).join('')}
    <button class="gros" data-do="jouer" ${tous ? 'disabled' : ''}>${tous ? 'Il faut au moins un joueur' : reprise ? 'Nouvelle partie' : 'Commencer'}</button>
    <div class="rang"><button data-do="regles">Règles</button><a class="lien" href="../">Autres jeux</a></div>`, d => {
    noter(); const g = voeu.gens[d.i];
    if (d.do === 'reprendre') return fermer();
    if (d.do === 'regles') return regles(debut);
    if (d.do === 'nombre') voeu.joueurs = +d.n; if (d.do === 'humain') g.robot = false; if (d.do === 'robot') g.robot = true; if (d.do === 'niveau') g.niveau = d.k;
    if (d.do === 'jouer') return commencer();
    garder(); debut();
  }, false);
}
function commencer() { gens = structuredClone(voeu.gens.slice(0, voeu.joueurs)); s = nouvelle({ joueurs: voeu.joueurs, premier: Math.floor(Math.random() * voeu.joueurs) }); prevu = null; sens = 'h'; $('pions').innerHTML = ''; garder(); fermer(); }
const regles = retour => ouvrir(`<h2>Règles</h2><p>Sois le premier à atteindre le bord de ta couleur, en face de toi.</p><ul>
  <li>À ton tour, fais une seule chose : avance ton pion d’une case, ou pose un mur.</li>
  <li>Un mur barre le passage entre deux paires de cases. Il reste en place jusqu’à la fin.</li>
  <li>Tu peux allonger le chemin de quelqu’un, mais il doit toujours lui en rester un.</li>
  <li>Un pion te bloque ? Saute par-dessus. S’il y a un mur ou un autre pion derrière lui, passe à côté.</li>
  <li>Chacun a ${MURS[2]} murs à 2 joueurs, ${MURS[3]} à 3 et ${MURS[4]} à 4.</li></ul>
  <p>Touche un point pour avancer. Glisse un mur pour le placer, touche-le pour le tourner. Rien n’est joué avant le grand bouton.</p><button class="gros" data-do="ok">Compris</button>`, retour);
const menu = () => ouvrir(`<h2>Menu</h2><button class="gros" data-do="fermer">Continuer</button><button data-do="debut" style="width:100%">Nouvelle partie</button><div class="rang"><button data-do="regles">Règles</button><a class="lien" href="../">Autres jeux</a></div>`, d => d.do === 'debut' ? debut() : d.do === 'regles' ? regles(menu) : fermer());
const finir = () => ouvrir(`<h2>${esc(nom(s.gagnant))} gagne !</h2><p>${s.murs.length} murs posés en ${s.coups} coups.</p><button class="gros" data-do="encore">Rejouer</button><div class="rang"><button data-do="debut">Changer les joueurs</button><button data-do="voir">Voir le plateau</button></div>`, d => d.do === 'encore' ? commencer() : d.do === 'debut' ? debut() : fermer());
$('menu').onclick = () => s && s.gagnant !== null ? finir() : menu();
dessiner(); debut();
