// L'écran de Pivot : deux joueurs sur une seule tablette, ou contre un robot.
// Le doigt glisse sur le plateau et la bille se pose quand il se lève ; puis une flèche, ou le doigt, fait tourner un quart.
import { N, TOURNE, case_, jouer, nouvelle, permis, rejouer, reculer } from './regles.js';
import { choisir } from './robot.js';
import { poser, regler, tourner, victoire } from './son.js';
import { STEPS, level } from '../../js/volume.js';
import * as offline from '../../js/offline.js';
import { ICON } from '../../js/fullscreen.js';
const $ = id => document.getElementById(id), jeu = $('jeu'), table = $('table'), fen = $('fenetre'), CLE = 'pivot', COULEURS = ['#cf4a35', '#3a78b8'], SOMBRES = ['#8f2a1c', '#21507f'], TAILLE = 760, MARGE = 62;
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), calme = matchMedia('(prefers-reduced-motion: reduce)').matches, attendre = ms => new Promise(ok => setTimeout(ok, ms));
const lire = () => { try { return JSON.parse(localStorage.getItem(CLE)) ?? {}; } catch { return {}; } };
const garder = () => { try { localStorage.setItem(CLE, JSON.stringify({ voeu, partie: s && { premier: s.premier, coups: s.coups, gens, points } })); } catch { /* navigation privée */ } };

const ancien = lire();
// place : 'cote' (du même côté, tout est à l'endroit) ou 'face' (chacun de son bord).
let voeu = { robot: false, niveau: 'normal', place: 'cote', noms: ['', ''], son: 100, ...ancien.voeu }; voeu.son = level(voeu.son); regler(voeu.son);
let gens = [], points = [0, 0], s = null, angle = 0, tenu = null, occupe = false, tour = 0, minuterie = 0;   // tour : change quand une partie en remplace une autre
try { if (ancien.partie) { s = rejouer(ancien.partie.premier, ancien.partie.coups); ({ gens, points } = ancien.partie); } } catch { s = null; }
const nom = i => gens[i].robot ? 'Robot' : gens[i].nom || ['Rouge', 'Bleu'][i], humain = () => s && s.gagnant === null && !occupe && !gens[s.tour].robot, face = () => voeu.place === 'face' && !gens.some(g => g.robot);

table.innerHTML = `${[0, 1, 2, 3].map(q => `<div class="quart" style="--x:${q & 1};--y:${q >> 1}"><div class="bois" style="background-image:url(${new URL(`../img/quart-${q}.webp`, import.meta.url).pathname})"></div><div class="relief"></div><div class="relief apres"></div><div class="billes"></div></div>`).join('')}<div id="fleches" hidden></div>`;
const quarts = [...table.querySelectorAll('.quart')];
// Une flèche le long de chaque bord libre d'un quart : elle montre où va ce bord.
$('fleches').innerHTML = [0, 1, 2, 3].flatMap(q => [0, 1].map(sens => {
  const x = q & 1, y = q >> 1, haut = (x === y) === !sens;   // haut : la flèche est sur le bord du haut ou du bas, sinon sur un côté
  const r = haut ? [MARGE + x * 326, y ? TAILLE - MARGE : 0, 310, MARGE] : [x ? TAILLE - MARGE : 0, MARGE + y * 326, MARGE, 310], a = haut ? (y ? 180 : 0) + (sens ? 180 : 0) : (x ? 90 : -90) + (sens ? 180 : 0);
  return `<button data-t="${q * 2 + sens}" aria-label="Tourner le quart ${['en haut à gauche', 'en haut à droite', 'en bas à gauche', 'en bas à droite'][q]}, ${sens ? 'vers la gauche' : 'vers la droite'}" style="left:calc(var(--u)*${r[0]});top:calc(var(--u)*${r[1]});width:calc(var(--u)*${r[2]});height:calc(var(--u)*${r[3]})"><svg viewBox="0 0 132 50" style="transform:rotate(${a}deg)" aria-hidden="true"><rect x="2" y="2" width="128" height="46" rx="23"/><path d="M34 25H98M82 11l16 14-16 14"/></svg></button>`;
})).join('');

// Face à face, tout l'écran est bâti comme une tablette debout, comme dans Corridor : le plateau ne bouge jamais.
function ranger() {
  const { clientWidth: L, clientHeight: H } = document.querySelector('main'), couche = L > H, f = face(), cote = couche && !f, long = Math.max(L, H), court = Math.min(L, H), b = Math.min(court - 8, long - 2 * (long < 950 ? 150 : 170));
  lacher(); angle = f && couche ? -90 : 0; jeu.className = `${f ? 'face' : ''} ${cote ? 'cote' : ''} ${court < 560 ? 'petit' : ''}`;
  Object.assign(jeu.style, { width: `${cote ? long : court}px`, height: `${cote ? court : long}px`, transform: `translate(-50%, -50%) rotate(${angle}deg)` });
  jeu.style.setProperty('--cote', `${b}px`); jeu.style.setProperty('--u', `${b / TAILLE}px`); dessiner();
}
function consigne(i) {
  if (s.gagnant === 'nul') return s.ligne.length ? 'Égalité, vous avez cinq billes tous les deux !' : 'Égalité, le plateau est plein.';
  if (s.gagnant !== null) return s.gagnant !== i ? '' : gens[i].robot ? 'Le robot gagne.' : 'Bravo, tu gagnes !';
  if (s.tour !== i) return ''; if (gens[i].robot) return s.phase === 'poser' ? 'Le robot réfléchit…' : 'Le robot tourne un quart.';
  if (s.phase === 'tourner') return 'Maintenant, tourne un quart : touche une flèche, ou fais-le tourner du doigt.';
  return tenu?.type === 'bille' ? tenu.k === null ? 'Glisse-la sur un creux libre.' : 'Lève le doigt pour poser ta bille.' : 'À toi ! Pose une bille.';
}
const bille = (qui, l, c, plus = '', i = 0) => `<div class="bille b${qui} ${plus}" style="--l:${l};--c:${c};--i:${i}"></div>`;
function dessiner() {
  if (!s) return; const fini = s.gagnant !== null && !occupe, ligne = [...s.ligne].sort((a, b) => a % N - b % N || a - b); jeu.classList.toggle('fini', fini && ligne.length > 0);
  quarts.forEach((e, q) => {
    const k = [...Array(9).keys()].map(p => case_(q, p)); e.lastChild.innerHTML = k.map((x, p) => s.cases[x] === null ? '' : bille(s.cases[x], Math.floor(p / 3), p % 3, `${ligne.includes(x) ? 'bonne' : ''} ${x === s.derniere && !fini ? 'derniere' : ''}`, ligne.indexOf(x))).join(''); pencher(q, 0);
  });
  $('fleches').hidden = !(humain() && s.phase === 'tourner' && !tenu); $('fleches').style.setProperty('--c', COULEURS[s.tour]);
  for (const i of [0, 1]) {
    const e = $(`espace${i}`), la = s.gagnant === null ? s.tour === i : s.gagnant === i, seul = gens.some(g => g.robot);
    if (!e.firstChild) { e.style.cssText = `--c:${COULEURS[i]};--s:${SOMBRES[i]}`; e.innerHTML = `<div class="mots"><h2><i class="b${i}"></i><u></u><b></b></h2><p></p></div><button class="agir" type="button"></button>`; }
    e.classList.toggle('tour', la); e.querySelector('u').textContent = nom(i); const b = e.querySelector('b'); b.textContent = points[i]; b.setAttribute('aria-label', `${points[i]} parties gagnées`);
    const t = occupe && s.gagnant !== null ? '' : consigne(i), dit = e.querySelector('p'); if (dit.textContent !== t) dit.textContent = t;
    // Celui qui vient de jouer peut se reprendre ; à la fin, les deux peuvent relancer.
    const peut = s.phase === 'tourner' ? s.tour === i : seul ? s.tour === i && s.coups.length > 3 : s.tour !== i && s.coups.length > 0, a = e.querySelector('.agir');
    a.disabled = occupe || gens[i].robot || !(s.gagnant !== null || peut); a.textContent = s.gagnant !== null ? 'Rejouer' : 'Annuler'; a.dataset.do = s.gagnant !== null ? 'encore' : 'annuler'; a.classList.toggle('fort', s.gagnant !== null);
  }
}
// ---- Un quart penché de t degrés : il se soulève, s'écarte un peu, et la lumière reste en haut à gauche.
const penche = [0, 0, 0, 0];
function pencher(q, t) {
  penche[q] = t; const e = quarts[q], [bois, relief, apres, billes] = e.children, p = Math.abs(Math.sin(t * Math.PI / 90)) ** .7 || 0, x = (q & 1 ? 1 : -1) * 20 * p, y = (q > 1 ? 1 : -1) * 20 * p, u = table.clientWidth / TAILLE;
  e.style.transform = t ? `translate(${x * u}px, ${y * u}px) scale(${1 + .02 * p})` : ''; e.classList.toggle('leve', t !== 0); bois.style.transform = `rotate(${s.angles[q] + t}deg)`;
  const part = Math.min(1, Math.abs(t) / 90); relief.style.transform = billes.style.transform = `rotate(${t}deg)`; apres.style.transform = `rotate(${t - Math.sign(t) * 90}deg)`; relief.style.opacity = 1 - part; apres.style.opacity = part;
  for (const b of billes.children) b.style.transform = t ? `rotate(${-t}deg)` : '';
}
function animer(q, a, duree = 420) {
  const de = penche[q], T = calme ? 0 : Math.max(120, duree * Math.abs(a - de) / 90); if (!T) { pencher(q, a); return Promise.resolve(); }
  return new Promise(ok => { const t0 = performance.now(), pas = t => { const p = Math.min(1, Math.max(0, (t - t0) / T)), d = p < .5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2; pencher(q, de + (a - de) * d); if (p < 1) requestAnimationFrame(pas); else ok(); }; requestAnimationFrame(pas); });
}
// ---- Jouer
function compter() { if (s.gagnant === 0 || s.gagnant === 1) points[s.gagnant]++; garder(); }
async function coup(x) {
  if (occupe || !permis(s, x)) return; const moi = tour; lacher(); occupe = true;
  if (x < TOURNE) {
    s = jouer(s, x); compter(); dessiner(); const e = table.querySelector('.derniere'); if (e && !calme) { e.animate([{ transform: 'scale(1.14)' }, { transform: 'scale(1)' }], { duration: 110, easing: 'ease-in' }); await attendre(100); } poser();
  } else {
    // Le coup est gardé tout de suite : fermer la page pendant l'animation ne le perd pas.
    const suite = jouer(s, x); $('fleches').hidden = true; try { localStorage.setItem(CLE, JSON.stringify({ voeu, partie: { premier: suite.premier, coups: suite.coups, gens, points: points.map((p, i) => p + (suite.gagnant === i ? 1 : 0)) } })); } catch { /* navigation privée */ }
    await animer((x - TOURNE) >> 1, x & 1 ? -90 : 90); if (moi !== tour) return; s = suite; compter(); tourner();
  }
  if (moi !== tour) return; occupe = false; dessiner(); if (s.ligne.length) victoire(); robot();
}
let plan = [];   // ce que le robot joue pendant son tour
function robot() {
  clearTimeout(minuterie); if (!s || occupe || s.gagnant !== null || !gens[s.tour].robot || fen.open) return;
  minuterie = setTimeout(() => { if (!s || occupe || fen.open || s.gagnant !== null || !gens[s.tour].robot) return; if (!plan.length || !permis(s, plan[0])) plan = [...choisir(s, gens[s.tour].niveau)]; coup(plan.shift()); }, s.phase === 'poser' ? 450 : 750);
}
async function annuler() {
  if (occupe || s.gagnant !== null || !s.coups.length) return; lacher(); plan = []; const n = s.phase === 'poser' && gens.some(g => g.robot) ? 4 : 1, x = s.coups.at(-1), moi = tour; if (s.coups.length < n) return;
  if (n === 1 && x >= TOURNE) { occupe = true; $('fleches').hidden = true; await animer((x - TOURNE) >> 1, x & 1 ? 90 : -90); if (moi !== tour) return; occupe = false; }
  s = reculer(s, n); garder(); dessiner(); robot();
}
function encore() { tour++; clearTimeout(minuterie); plan = []; occupe = false; s = nouvelle(1 - s.premier); garder(); dessiner(); robot(); }   // l'autre joueur commence
// ---- Le doigt
const ici = e => { const r = table.getBoundingClientRect(), k = table.clientWidth / TAILLE, a = -angle * Math.PI / 180, x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; return [(x * Math.cos(a) - y * Math.sin(a)) / k + TAILLE / 2, (x * Math.sin(a) + y * Math.cos(a)) / k + TAILLE / 2]; };
const milieu = q => [MARGE + 155 + (q & 1) * 326, MARGE + 155 + (q >> 1) * 326], droit = a => ((a + 540) % 360) - 180;
function lacher() { if (tenu?.type === 'quart' && !occupe) pencher(tenu.q, 0); $('tenue')?.remove(); tenu = null; }
function viser(x, y) {   // le creux libre sous le doigt
  const ou = v => { const i = v < TAILLE / 2 ? 0 : 1, d = v - MARGE - i * 326; return d < -14 || d > 324 ? -1 : i * 3 + Math.max(0, Math.min(2, Math.floor(d / 100 - .05))); }, c = ou(x), l = ou(y), k = c < 0 || l < 0 || s.cases[l * N + c] !== null ? null : l * N + c;
  if (k === tenu.k && tenu.vu) return; tenu.k = k; tenu.vu = true; let e = $('tenue'); if (k === null) e?.remove(); else { if (!e) { e = document.createElement('div'); e.id = 'tenue'; e.className = `bille b${s.tour}`; table.append(e); } const o = v => `calc(var(--u) * ${MARGE + 7 + Math.floor(v / 3) * 326 + v % 3 * 100})`; e.style.left = o(c); e.style.top = o(l); }
  dessiner();
}
table.addEventListener('pointerdown', e => {
  if (!humain() || tenu || e.button || e.target.closest('button')) return; e.preventDefault(); const [x, y] = ici(e);
  if (s.phase === 'poser') { tenu = { id: e.pointerId, type: 'bille', k: null }; return viser(x, y); }
  const q = (y > TAILLE / 2 ? 2 : 0) + (x > TAILLE / 2 ? 1 : 0), [mx, my] = milieu(q); tenu = { id: e.pointerId, type: 'quart', q, x, y, a: Math.atan2(y - my, x - mx), t: 0, pres: Math.hypot(x - mx, y - my) < 45 };
});
addEventListener('pointermove', e => {
  if (tenu?.id !== e.pointerId) return; const [x, y] = ici(e); if (tenu.type === 'bille') return viser(x, y);
  const [mx, my] = milieu(tenu.q); if (!tenu.bouge && Math.hypot(x - tenu.x, y - tenu.y) < 8) return; if (!tenu.bouge) { tenu.bouge = true; $('fleches').hidden = true; }
  // Parti du centre, le doigt n'a pas d'angle : il fait tourner en allant à droite ou à gauche.
  if (tenu.pres) tenu.t = (x - tenu.x) * .55; else { const a = Math.atan2(y - my, x - mx); tenu.t += droit((a - tenu.a) * 180 / Math.PI); tenu.a = a; }
  pencher(tenu.q, Math.max(-90, Math.min(90, tenu.t)) || .01);
});
addEventListener('pointerup', async e => {
  if (tenu?.id !== e.pointerId) return; const [x, y] = ici(e); if (tenu.type === 'bille') { viser(x, y); const k = tenu.k; lacher(); if (k !== null) coup(k); else dessiner(); return; }
  const { q, t, bouge } = tenu, moi = tour; tenu = null; if (!bouge) return; if (Math.abs(t) > 28) return coup(TOURNE + q * 2 + (t < 0 ? 1 : 0)); occupe = true; await animer(q, 0); if (moi !== tour) return; occupe = false; dessiner();
});
addEventListener('pointercancel', e => { if (tenu?.id === e.pointerId) { lacher(); dessiner(); } });
jeu.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'menu') menu(); if (b.dataset.t && humain()) coup(TOURNE + +b.dataset.t); if (b.dataset.do === 'annuler') annuler(); if (b.dataset.do === 'encore') encore(); });
// Un doigt qui glisse vers le bas ferait sortir Safari du plein écran.
jeu.addEventListener('touchmove', e => e.preventDefault(), { passive: false });

// ---- Les fenêtres
function ouvrir(html, agir, fermable = true) { clearTimeout(minuterie); lacher(); fen.innerHTML = html; fen.dataset.fermable = fermable ? 'oui' : ''; fen.onclick = e => { const b = e.target.closest('[data-do]'); if (b) agir(b.dataset); }; if (!fen.open) fen.showModal(); fen.scrollTop = 0; }
const fermer = () => { fen.close(); dessiner(); robot(); }; fen.addEventListener('cancel', e => { e.preventDefault(); if (fen.dataset.fermable) fermer(); });
const rangs = (cle, liste) => `<div class="rang">${liste.map(([v, t]) => `<button data-do="choix" data-cle="${cle}" data-v="${v}" aria-pressed="${String(voeu[cle]) === v}">${t}</button>`).join('')}</div>`, BRUIT = () => `<p class="etiq">Sons</p>${rangs('son', STEPS.map(v => [String(v), `${v} %`]))}`;
const choix = d => { voeu[d.cle] = d.cle === 'son' ? +d.v : ['true', 'false'].includes(d.v) ? d.v === 'true' : d.v; if (d.cle === 'son') { regler(voeu.son); poser(); } garder(); }, BAS = '<a class="lien" href="../">← Jeux de société</a>';
function debut() {
  const reprise = s && s.gagnant === null && s.coups.length > 0;
  ouvrir(`<h2>Pivot</h2>${reprise ? '<button class="gros" data-do="reprendre">Reprendre la partie</button>' : ''}
    ${rangs('robot', [['false', 'À deux'], ['true', 'Contre un robot']])}
    ${(voeu.robot ? [0] : [0, 1]).map(i => `<div class="siege" style="--c:${COULEURS[i]}"><input data-qui="${i}" autocomplete="off" maxlength="12" placeholder="${['Rouge', 'Bleu'][i]}" aria-label="Nom du joueur ${i + 1}" value="${esc(voeu.noms[i])}"></div>`).join('')}
    ${voeu.robot ? rangs('niveau', [['facile', 'Facile'], ['normal', 'Normal'], ['difficile', 'Difficile']]) : rangs('place', [['cote', 'Du même côté'], ['face', 'Face à face']])}
    <button class="gros" data-do="jouer">${reprise ? 'Nouvelle partie' : 'Commencer'}</button>
    <div class="rang"><button data-do="regles">Règles</button>${BAS}</div><p class="fin" id="kept">${offline.line()}</p>`, d => {
    fen.querySelectorAll('input').forEach(i => { voeu.noms[i.dataset.qui] = i.value.trim(); });
    if (d.do === 'choix') { choix(d); debut(); }
    if (d.do === 'regles') regles(debut);
    if (d.do === 'reprendre') { ranger(); fermer(); }
    if (d.do === 'jouer') { gens = [{ nom: voeu.noms[0] }, { nom: voeu.noms[1], robot: voeu.robot, niveau: voeu.niveau }]; points = [0, 0]; tour++; occupe = false; plan = []; s = nouvelle(Math.floor(Math.random() * 2)); garder(); ranger(); fermer(); }
  }, false);
}
const regles = retour => ouvrir(`<h2>Règles</h2><ul><li>Alignez cinq de vos billes : couchées, debout ou en diagonale.</li><li>À votre tour, posez une bille dans un creux libre, puis faites tourner un des quatre quarts du plateau, d’un quart de tour.</li><li>Cinq billes alignées dès la pose : la partie est gagnée, sans tourner.</li><li>Attention, un quart qui tourne peut aussi aligner les billes de l’autre ! Si les deux ont cinq billes, ou si le plateau est plein, c’est égalité.</li></ul><p>Pour tourner, touchez une flèche au bord du plateau, ou faites tourner le quart avec le doigt.</p><button class="gros" data-do="ok">Compris</button>`, retour);
const menu = () => ouvrir(`<h2>Menu</h2><button class="gros" data-do="fermer">Continuer</button>${BRUIT()}<div class="rang"><button data-do="debut">Nouvelle partie</button><button data-do="regles">Règles</button></div>${BAS}`, d => { if (d.do === 'choix') { choix(d); menu(); } else if (d.do === 'debut') debut(); else if (d.do === 'regles') regles(menu); else fermer(); });

$('plein').innerHTML = ICON;
// Derrière la première fenêtre, un plateau vide.
if (!s) { gens = [{}, {}]; s = nouvelle(); }
addEventListener('resize', ranger); ranger(); debut();
offline.init(() => { const p = $('kept'); if (p) p.textContent = offline.line(); });
