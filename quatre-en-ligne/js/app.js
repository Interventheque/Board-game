// L'écran de 4 en ligne : deux joueurs sur une seule tablette, ou contre un robot.
// Le doigt glisse au-dessus des colonnes et le jeton tombe quand il se lève ; hors de la grille, rien n'est joué.
import { H, L, jouer, nouvelle, rangee, rejouer, reculer } from './regles.js';
import { choisir } from './robot.js';
import { COULEURS, grille, jeton, mesures } from './dessin.js';
import { regler, toc, victoire } from './son.js';
import { STEPS, level } from '../../js/volume.js';
import * as offline from '../../js/offline.js';
import { BUTTON as PLEIN } from '../../js/fullscreen.js';
const $ = id => document.getElementById(id), jeu = $('jeu'), plateau = $('plateau'), jetons = $('jetons'), fen = $('fenetre'), CLE = 'quatre-en-ligne', NS = 'http://www.w3.org/2000/svg';
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), calme = matchMedia('(prefers-reduced-motion: reduce)').matches, attendre = ms => new Promise(ok => setTimeout(ok, ms));
const lire = () => { try { return JSON.parse(localStorage.getItem(CLE)) ?? {}; } catch { return {}; } };
const garder = () => { try { localStorage.setItem(CLE, JSON.stringify({ voeu, partie: s && { premier: s.premier, coups: s.coups, gens, points } })); } catch { /* navigation privée */ } };

const ancien = lire();
// place : 'cote' (du même côté, tout est à l'endroit) ou 'face' (face à face, la grille se voit de côté, pareil pour les deux).
let voeu = { robot: false, niveau: 'normal', place: 'cote', noms: ['', ''], son: 100, ...ancien.voeu }; voeu.son = level(voeu.son); regler(voeu.son);
let gens = [], points = [0, 0], s = null, m = null, k = 1, angle = 0, tenu = null, occupe = false, tour = 0, minuterie = 0;   // k : pixels de l'écran par pixel css
try { if (ancien.partie) { s = rejouer(ancien.partie.premier, ancien.partie.coups); ({ gens, points } = ancien.partie); } } catch { s = null; }
const nom = i => gens[i].robot ? 'Robot' : gens[i].nom || ['Rouge', 'Bleu'][i], humain = () => s && s.gagnant === null && !occupe && !gens[s.tour].robot, face = () => voeu.place === 'face' && !voeu.robot;

// ---- Les places
const pose = (e, x, y, w, h, a) => { e.style.cssText = `position:absolute;left:${x - w / 2}px;top:${y - h / 2}px;width:${w}px;height:${h}px;transform:rotate(${a}deg)`; };
function ranger() {
  const W = jeu.clientWidth, T = jeu.clientHeight, couche = W >= T, long = Math.max(W, T), court = Math.min(W, T), f = face(), S = Math.floor(Math.min(court, long - 2 * (court < 560 ? 110 : 150))), bande = (long - S) / 2;
  lacher(); angle = f && !couche ? 90 : 0; pose(plateau, W / 2, T / 2, S, S, angle); k = Math.min(3, devicePixelRatio || 1); m = mesures(Math.round(S * k)); grille(m, $('dos'), $('face')); $('marques').setAttribute('viewBox', `0 0 ${m.S} ${m.S}`);
  for (const i of [0, 1]) {
    const e = $(`place${i}`), b = couche ? i : 1 - i, x = b ? long - bande / 2 : bande / 2, coin = b ? 0 : 54, l = bande, h = court - coin, y = coin + h / 2;   // le menu a le début de la première bande
    const a = !f ? 0 : couche ? b ? -90 : 90 : b ? 0 : 180, tourne = Math.abs(a) === 90, w0 = couche ? l : h, h0 = couche ? h : l, w = tourne ? h0 : w0, t = tourne ? w0 : h0, plat = w > t, petit = court < 560;
    pose(e, couche ? x : y, couche ? y : x, w, t, a); e.className = `place ${plat ? 'flat' : ''} ${petit ? 'petit' : ''}`; e.style.setProperty('--c', COULEURS[i]); e.style.setProperty('--on', '#fff');
    const col = plat ? 7 : 3, rang = 21 / col, large = plat ? w - Math.min(300, w * .48) - 40 : w - 30, libre = plat ? t - 30 : t - 260, j = Math.floor(Math.min(large / col, libre / rang, 52)), image = jeton(i, Math.round(j * k / .88)).canvas;
    e.style.setProperty('--col', col); e.style.setProperty('--j', `${j}px`); e.style.setProperty('--image', `url(${image.toDataURL()})`);
    e.innerHTML = `<div class="info"><div class="chip"><i></i><span></span><b></b></div><p class="say"></p><button class="agir" type="button"></button></div>${j < 15 ? '' : `<div class="drawer">${'<i></i>'.repeat(21)}</div>`}`;
  }
  const o = $('outils'); o.style.cssText = couche ? 'left:6px;top:4px' : `left:4px;top:${bande / 2 - 49}px;flex-direction:column`;
  if (!o.firstChild) o.innerHTML = `<button type="button" data-menu aria-label="Menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.500h16M4 12h16M4 17.500h16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>${PLEIN}`;
  jetons.replaceChildren(); if (s) { const c = []; s.coups.forEach((x, n) => { const r = c[x] = (c[x] ?? -1) + 1; ajouter((s.premier + n) % 2, x, r, r * L + x); }); } dessiner();
}
// ---- Le dessin
const ou = (c, r) => [m.M + (c + .5) * m.C, r === H ? m.C * .47 : m.haut + (H - r - .5) * m.C];   // le centre d'une case, en pixels de l'écran
function ajouter(qui, c, r, n, leve = 0) {
  const p = jeton(qui, m.C, leve), e = document.createElement('canvas'), [x, y] = ou(c, r), w = p.canvas.width; e.width = e.height = w; e.getContext('2d').drawImage(p.canvas, 0, 0);
  e.style.cssText = `left:${(x - w / 2) / k}px;top:${(y - w / 2) / k}px;width:${w / k}px`; if (n !== undefined) e.dataset.n = n; jetons.append(e); return e;
}
const DESSUS = H;   // la rangée au-dessus de la grille
function mots(i) {
  if (s.gagnant === 'nul') return 'Égalité, la grille est pleine.'; if (s.gagnant !== null) return s.gagnant === i ? gens[i].robot ? 'Le robot gagne.' : 'Bravo, vous gagnez !' : '';
  if (s.tour !== i) return ''; return gens[i].robot ? 'Le robot réfléchit…' : tenu ? tenu.c === null ? 'Glissez-le au-dessus d’une colonne.' : rangee(s, tenu.c) < 0 ? 'Cette colonne est pleine.' : 'Levez le doigt pour le laisser tomber.' : 'À vous, touchez une colonne.';
}
function dessiner() {
  if (!s || !m) return; const fini = s.gagnant !== null, dernier = s.coups.length ? 1 - s.tour : -1; jeu.classList.toggle('fini', fini && s.ligne.length > 0 && !occupe);
  for (const i of [0, 1]) {
    const e = $(`place${i}`), la = !fini && s.tour === i, chip = e.querySelector('.chip'), b = e.querySelector('.agir'); e.classList.toggle('on', la || s.gagnant === i); chip.classList.toggle('on', la || s.gagnant === i);
    chip.children[1].textContent = nom(i); chip.children[2].textContent = points[i]; chip.children[2].setAttribute('aria-label', `${points[i]} parties gagnées`); const t = occupe && fini ? '' : mots(i), dit = e.querySelector('.say'); if (dit.textContent !== t) dit.textContent = t;
    // Celui qui vient de jouer peut reprendre son jeton ; à la fin, les deux peuvent relancer.
    const seul = gens.some(g => g.robot), peut = seul ? !gens[i].robot && s.tour === i && s.coups.length > 1 : dernier === i; b.disabled = occupe || gens[i].robot || !(fini || peut);
    b.textContent = fini ? 'Rejouer' : 'Annuler'; b.dataset.do = fini ? 'encore' : 'annuler'; b.classList.toggle('fort', fini);
    const pris = s.coups.filter((_, n) => (s.premier + n) % 2 === i).length + (tenu && la ? 1 : 0); [...e.querySelectorAll('.drawer i')].forEach((x, n) => x.classList.toggle('pris', n < pris));
  }
  let html = ''; const r = m.C * .425, trait = m.C * .05;
  if (s.ligne.length && !occupe) { html = [...s.ligne].sort((a, b) => a % L - b % L || a - b).map((n, i) => { const [x, y] = ou(n % L, Math.floor(n / L)); return `<circle class="gagne" style="animation-delay:${i * .13}s" cx="${x}" cy="${y}" r="${r}" stroke-width="${trait * 1.6}"/>`; }).join(''); }
  else {
    if (s.coups.length && !occupe && !fini) { const c = s.coups.at(-1), [x, y] = ou(c, s.coups.filter(v => v === c).length - 1); html += `<circle cx="${x}" cy="${y}" r="${r}" stroke-width="${trait * .8}"/>`; }
    if (tenu?.c != null) { const l = rangee(s, tenu.c); if (l >= 0) { const [x, y] = ou(tenu.c, l); html += `<circle class="ou" style="--c:${COULEURS[s.tour]}" cx="${x}" cy="${y}" r="${r}" stroke-width="${trait}"/>`; } }
  }
  $('marques').innerHTML = html; for (const e of jetons.children) e.classList.toggle('bon', s.ligne.includes(+e.dataset.n));
}
// ---- Jouer
async function tomber(c) {
  const qui = s.tour, r = rangee(s, c), moi = tour; if (r < 0) return; lacher(); occupe = true; s = jouer(s, c); if (s.gagnant === 0 || s.gagnant === 1) points[s.gagnant]++; garder();
  const e = ajouter(qui, c, r, r * L + c), h = (H - r) * m.C / k, T = calme ? 0 : 205 * Math.sqrt(H - r);
  if (T) {   // une vraie chute : de plus en plus vite, puis deux petits rebonds
    const b = h * .07, d = h * .012, tb = T * .53, td = T * .22, tout = T + tb + td, y = v => `translateY(${-v}px)`, bas = 'cubic-bezier(.33,0,.67,.33)', monte = 'cubic-bezier(.33,.67,.67,1)';
    e.animate([{ offset: 0, transform: y(h), easing: bas }, { offset: T / tout, transform: y(0), easing: monte }, { offset: (T + tb / 2) / tout, transform: y(b), easing: bas }, { offset: (T + tb) / tout, transform: y(0), easing: monte }, { offset: (T + tb + td / 2) / tout, transform: y(d), easing: bas }, { offset: 1, transform: y(0) }], tout);
    dessiner(); setTimeout(() => toc(1), T); setTimeout(() => toc(.3), T + tb); await attendre(tout);
  } else toc(1);
  if (moi !== tour) return; occupe = false; dessiner(); if (s.ligne.length) victoire(); robot();   // chaque note allume un jeton de la ligne
}
function robot() {
  clearTimeout(minuterie); if (!s || occupe || s.gagnant !== null || !gens[s.tour].robot || fen.open) return;
  minuterie = setTimeout(() => { if (s && !occupe && !fen.open && s.gagnant === null && gens[s.tour].robot) tomber(choisir(s, gens[s.tour].niveau)); }, 450);
}
function annuler() { if (occupe) return; const n = gens.some(g => g.robot) ? 2 : 1; if (s.coups.length < n || s.gagnant !== null) return; lacher(); s = reculer(s, n); garder(); ranger(); robot(); }
// La grille s'ouvre par le bas, puis la partie suivante commence. L'autre joueur commence.
async function encore(premier = 1 - s.premier) {
  const moi = ++tour; clearTimeout(minuterie); lacher(); const reste = [...jetons.children]; s = nouvelle(premier); occupe = true; garder(); dessiner();
  if (reste.length && !calme) { reste.forEach(e => e.animate([{ transform: 'none' }, { transform: `translateY(${m.S / k}px)` }], { duration: 480, delay: parseFloat(e.style.left) * .12, easing: 'cubic-bezier(.4,0,.9,.5)', fill: 'forwards' })); for (let i = 0; i < 4; i++) setTimeout(() => toc(.5), 260 + i * 70); await attendre(620); }
  if (moi !== tour) return; jetons.replaceChildren(); occupe = false; dessiner(); robot();
}
// ---- Le doigt
function colonne(e) {   // la colonne sous le doigt, ou null hors de la grille
  const r = plateau.getBoundingClientRect(), a = -angle * Math.PI / 180, x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, S = m.S / k, X = x * Math.cos(a) - y * Math.sin(a) + S / 2, Y = x * Math.sin(a) + y * Math.cos(a) + S / 2;
  return X < 0 || Y < 0 || X > S || Y > S ? null : Math.max(0, Math.min(L - 1, Math.floor((X * k - m.M) / m.C)));
}
function lacher() { tenu?.e?.remove(); tenu = null; }
function viser(e) {
  const c = colonne(e); if (c === tenu.c && tenu.vu) return; tenu.c = c; tenu.vu = true;
  if (c === null) { tenu.e?.remove(); tenu.e = null; } else if (!tenu.e) { tenu.e = ajouter(s.tour, c, DESSUS); tenu.e.classList.add('tenu'); } else tenu.e.style.left = `${(ou(c, 0)[0] - tenu.e.width / 2) / k}px`;
  dessiner();
}
jeu.addEventListener('pointerdown', e => { if (!humain() || tenu || e.button || !(e.target.closest('#plateau') || e.target.closest(`#place${s.tour} .drawer`))) return; e.preventDefault(); tenu = { id: e.pointerId, c: null }; viser(e); });
addEventListener('pointermove', e => { if (tenu?.id === e.pointerId) viser(e); });
addEventListener('pointerup', e => { if (tenu?.id !== e.pointerId) return; viser(e); const c = tenu.c; lacher(); if (c !== null && rangee(s, c) >= 0) tomber(c); else dessiner(); });
addEventListener('pointercancel', e => { if (tenu?.id === e.pointerId) { lacher(); dessiner(); } });
addEventListener('keydown', e => { if (!fen.open && humain() && e.key >= '1' && e.key <= '7') tomber(e.key - 1); });
jeu.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if ('menu' in b.dataset) menu(); if (b.dataset.do === 'annuler') annuler(); if (b.dataset.do === 'encore') encore(); });
// Un doigt qui glisse vers le bas ferait sortir Safari du plein écran.
jeu.addEventListener('touchmove', e => e.preventDefault(), { passive: false });

// ---- Les fenêtres
function ouvrir(html, agir, fermable = true) { clearTimeout(minuterie); lacher(); fen.innerHTML = html; fen.dataset.fermable = fermable ? 'oui' : ''; fen.onclick = e => { const b = e.target.closest('[data-do]'); if (b) agir(b.dataset); }; if (!fen.open) fen.showModal(); fen.scrollTop = 0; }
const fermer = () => { fen.close(); dessiner(); robot(); }; fen.addEventListener('cancel', e => { e.preventDefault(); if (fen.dataset.fermable) fermer(); });
const seg = (cle, liste) => `<div class="seg" role="group">${liste.map(([v, t]) => `<button data-do="choix" data-cle="${cle}" data-v="${v}" aria-pressed="${String(voeu[cle]) === v}">${t}</button>`).join('')}</div>`, BRUIT = () => `<div class="volume"><b>Sons</b>${seg('son', STEPS.map(v => [String(v), `${v} %`]))}</div>`;
const choix = d => { voeu[d.cle] = d.cle === 'son' ? +d.v : ['true', 'false'].includes(d.v) ? d.v === 'true' : d.v; if (d.cle === 'son') { regler(voeu.son); toc(); } garder(); };
function debut() {
  const reprise = s && s.gagnant === null && s.coups.length > 0;
  ouvrir(`<h2>4 en ligne</h2><div class="stack">${reprise ? '<button class="go" data-do="reprendre">Reprendre la partie</button>' : ''}
    ${seg('robot', [['false', 'À deux'], ['true', 'Contre un robot']])}
    ${(voeu.robot ? [0] : [0, 1]).map(i => `<div class="siege" style="--c:${COULEURS[i]}"><i></i><input data-qui="${i}" autocomplete="off" maxlength="12" placeholder="${['Rouge', 'Bleu'][i]}" aria-label="Nom du joueur ${i + 1}" value="${esc(voeu.noms[i])}"></div>`).join('')}
    ${voeu.robot ? seg('niveau', [['facile', 'Facile'], ['normal', 'Normal'], ['difficile', 'Difficile']]) : seg('place', [['cote', 'Du même côté'], ['face', 'Face à face']])}
    <button class="go" data-do="jouer">${reprise ? 'Nouvelle partie' : 'Commencer'}</button></div>
    <div class="row"><button data-do="regles">Règles</button><a class="button" href="../">← Jeux de société</a></div><p class="fine" id="kept">${offline.line()}</p>`, d => {
    fen.querySelectorAll('input').forEach(i => { voeu.noms[i.dataset.qui] = i.value.trim(); });
    if (d.do === 'choix') { choix(d); debut(); }
    if (d.do === 'regles') regles(debut);
    if (d.do === 'reprendre') { voeu.robot = gens.some(g => g.robot); fermer(); ranger(); }
    if (d.do === 'jouer') { gens = [{ nom: voeu.noms[0] }, { nom: voeu.noms[1], robot: voeu.robot, niveau: voeu.niveau }]; points = [0, 0]; tour++; occupe = false; s = nouvelle(Math.floor(Math.random() * 2)); garder(); ranger(); fermer(); }
  }, false);
}
const regles = retour => ouvrir(`<h2>Règles</h2><ul><li>Alignez quatre de vos jetons : couchés, debout ou en diagonale.</li><li>Chacun son tour, laissez tomber un jeton dans une colonne. Il se pose sur ceux qui y sont déjà.</li><li>Si la grille est pleine sans ligne de quatre, c’est égalité.</li></ul><p>Touchez une colonne, ou glissez le doigt pour choisir : le jeton tombe quand vous levez le doigt. Pour changer d’idée, sortez de la grille avant de le lever.</p><div class="row"><button class="go" data-do="ok">Compris</button></div>`, retour);
const menu = () => ouvrir(`<h2>Menu</h2><div class="stack"><button class="go" data-do="fermer">Continuer</button>${BRUIT()}<button data-do="debut">Nouvelle partie</button><button data-do="regles">Règles</button><a class="button" href="../">← Jeux de société</a></div>`, d => { if (d.do === 'choix') { choix(d); menu(); } else if (d.do === 'debut') debut(); else if (d.do === 'regles') regles(menu); else fermer(); });

// Derrière la première fenêtre, une grille vide.
if (!s) { gens = [{}, {}]; s = nouvelle(); }
addEventListener('resize', ranger); ranger(); debut();
offline.init(() => { const p = $('kept'); if (p) p.textContent = offline.line(); });
