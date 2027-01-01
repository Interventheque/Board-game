// L'écran de Bataille navale : deux joueurs sur une seule tablette, ou contre un robot.
// On se passe la tablette seulement pour placer les flottes. Ensuite l'écran ne montre que les tirs, les feux et les navires coulés.
import { N, NAVIRES, NOMS, cases, coule, libre, melanger, nouvelle, permis, proche, tirer, vue } from './regles.js';
import { viser } from './robot.js';
import { effets } from './effets.js';
import * as son from './son.js';
import { STEPS, level } from '../../js/volume.js';
import * as offline from '../../js/offline.js';
import { ICON } from '../../js/fullscreen.js';
const $ = id => document.getElementById(id), jeu = $('jeu'), fen = $('fenetre'), CLE = 'bataille-navale', COULEURS = ['var(--rouge)', 'var(--bleu)'];
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), dodo = ms => new Promise(r => setTimeout(r, ms));
const lire = () => { try { return JSON.parse(localStorage.getItem(CLE)) ?? {}; } catch { return {}; } };
const garder = () => { try { localStorage.setItem(CLE, JSON.stringify({ voeu, partie: s && s.gagnant === null ? { s, gens } : null })); } catch { /* navigation privée */ } };
const trait = d => `<svg class="trait" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const MELANGER = trait('M3 7h3.500c2 0 3.200 1 4.300 2.700l2.400 4.600c1.100 1.700 2.300 2.700 4.300 2.700H21M3 17h3.500c2 0 3.200-1 4.300-2.700M13.200 9.700C14.300 8 15.500 7 17.500 7H21M18 4l3 3-3 3M18 14l3 3-3 3');

const ancien = lire();
let voeu = { robot: false, niveau: 'normal', son: 50, noms: ['', ''], ...ancien.voeu };
let s = ancien.partie?.s ?? null, gens = ancien.partie?.gens ?? [];
// ecran : '', 'placer', 'passer' ou 'combat'. manche change à chaque partie : un tir commencé avant ne continue pas après.
let ecran = '', manche = 0, qui = 0, flottes = [], premier = Math.floor(Math.random() * 2), u = 40, fx = null, occupe = false, minuterie = 0;
voeu.son = level(voeu.son, 50); son.regler(voeu.son);
const nom = i => gens[i]?.robot ? 'Robot' : gens[i]?.nom || ['Rouge', 'Bleu'][i];
const humain = () => s && s.gagnant === null && !gens[s.tour].robot, seul = () => gens.some(g => g.robot);
const dire = t => { $('annonce').textContent = t; };

const navire = (x, suite = '-', classe = '') => `<div class="navire ${x.v ? 'v' : ''} ${classe}" data-n="${x.n}" style="--long:${NAVIRES[x.n]};left:${x.c * u}px;top:${x.l * u}px"><img src="img/${x.n}${suite}${x.v ? 'v' : 'h'}.webp" alt=""></div>`;
const case_ = k => `left:${k % N * u}px;top:${Math.floor(k / N) * u}px`;

// ---------- Les tailles
function mesurer() {
  const L = jeu.clientWidth, H = jeu.clientHeight, debout = H > L; jeu.className = `${debout ? 'debout' : ''} ${Math.min(L, H) < 560 ? 'petit' : ''}`; return { L, H, debout, petit: Math.min(L, H) < 560 };
}
function montrer() { if (ecran === 'placer') placer(); else if (ecran === 'passer') passer(); else if (ecran === 'combat') combat(); else { mesurer(); jeu.innerHTML = ''; jeu.style.removeProperty('--c'); } }

// ---------- Placer sa flotte
function placer() {
  const { L, H, debout, petit } = mesurer(); u = Math.floor(debout ? Math.min((L - 24) / N, (H - (petit ? 190 : 260)) / N) : Math.min((H - (petit ? 24 : 100)) / N, (L - (petit ? 300 : 440)) / N));
  jeu.style.setProperty('--c', COULEURS[qui]);
  jeu.innerHTML = `<section id="placer"><div class="mer" id="mienne" style="--u:${u}px;--c:${COULEURS[qui]}"></div><div class="mots"><button id="menu" aria-label="Menu">${trait('M4 6.500h16M4 12h16M4 17.500h16')}</button><h1>${esc(nom(qui))}, place ta flotte</h1><p>Glisse un navire.<br>Touche-le pour le tourner.</p><div class="actions"><button class="blanc" id="melanger" aria-label="Placer au hasard" title="Placer au hasard">${MELANGER}</button><button class="blanc" id="termine">J’ai terminé</button></div></div></section>`;
  poser(); $('melanger').onclick = () => { flottes[qui] = melanger(); poser(); son.jouer('vagues'); }; $('termine').onclick = termine; $('menu').onclick = menu; $('mienne').onpointerdown = saisir;
}
const poser = () => { $('mienne').innerHTML = flottes[qui].map(x => navire(x)).join(''); };
function saisir(e) {
  const mer = $('mienne'), r = mer.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, k = Math.floor(y / u) * N + Math.floor(x / u), f = flottes[qui], b = f.find(n => cases(n).includes(k)); if (!b || mer.dataset.pris) return;
  e.preventDefault(); mer.dataset.pris = '1'; mer.setPointerCapture(e.pointerId); const el = mer.querySelector(`[data-n=${b.n}]`); let bouge = false, but = b;
  const suivre = ev => { if (ev.pointerId !== e.pointerId) return; const dx = ev.clientX - e.clientX, dy = ev.clientY - e.clientY; if (!bouge && Math.hypot(dx, dy) < 9) return;
    if (!bouge) { bouge = true; son.jouer('vagues'); el.classList.add('pris'); mer.insertAdjacentHTML('afterbegin', '<i id="ici"></i>'); }
    el.style.left = `${b.c * u + dx}px`; el.style.top = `${b.l * u + dy}px`; but = plusProche(f, { ...b, l: b.l + dy / u, c: b.c + dx / u });
    const g = NAVIRES[b.n]; $('ici').style.cssText = `${case_(but.l * N + but.c)};width:${(but.v ? 1 : g) * u}px;height:${(but.v ? g : 1) * u}px`; };
  const fin = ev => { if (ev.pointerId !== e.pointerId) return; for (const t of ['pointermove', 'pointerup', 'pointercancel']) mer.removeEventListener(t, t === 'pointermove' ? suivre : fin); delete mer.dataset.pris;
    if (ev.type === 'pointercancel') but = b; else if (!bouge) { but = tourner(f, b, k); son.jouer('vagues'); }
    flottes[qui] = f.map(n => n.n === b.n ? but : n); poser(); };
  mer.addEventListener('pointermove', suivre); mer.addEventListener('pointerup', fin); mer.addEventListener('pointercancel', fin);
}
// Le navire garde son sens tant qu'une place existe : il y en a toujours une, la sienne.
const plusProche = (f, x) => proche(f, x);
// Il tourne autour de la case touchée, puis glisse vers la place libre la plus proche si la nouvelle est prise.
function tourner(f, b, k) { const i = b.v ? Math.floor(k / N) - b.l : k % N - b.c, x = { ...b, v: !b.v, l: b.v ? b.l + i : b.l - i, c: b.v ? b.c - i : b.c + i }; return libre(f, x) ? x : proche(f, x); }
function termine() {
  if (qui === 0 && !gens[1].robot) { qui = 1; ecran = 'passer'; return montrer(); }
  if (gens[1].robot) flottes[1] = melanger();
  s = nouvelle(flottes, premier); premier = 1 - premier; ecran = 'combat'; garder(); montrer(); suite();
}
function passer() { mesurer(); jeu.style.setProperty('--c', COULEURS[1]); jeu.innerHTML = `<section id="passer"><h1>Passe l’iPad à ${esc(nom(1))}</h1><button id="moi">Je suis ${esc(nom(1))}</button></section>`; $('moi').onclick = () => { ecran = 'placer'; montrer(); }; }

// ---------- Le combat. La mer de Rouge à gauche (ou en bas), celle de Bleu à droite (ou en haut).
let places = [];   // le coin de chaque mer, en pixels dans la scène
function combat() {
  const { L, H, debout, petit } = mesurer(); let f;
  if (debout) { const bas = petit ? 62 : 74, haut = petit ? 48 : 66, trou = petit ? 14 : 24; u = Math.floor(Math.min((L - 20) / N, (H - bas - haut - trou) / (2 * N))); const m = N * u, x = (L - m) / 2, y = haut + (H - bas - haut - trou - 2 * m) / 2;
    places = [[x, y + m + trou], [x, y]]; const large = Math.min(m, L - 150), g = petit ? L - large - 14 : x; f = [[g, y + 2 * m + trou + 8, large, 40], [x, y - 48, m, 40]]; }
  else { const bande = petit ? 42 : 64, marge = Math.max(12, L * .024); u = Math.floor(Math.min((L - 3 * marge) / (2 * N), (H - 2 * bande) / N)); const m = N * u, x = (L - 2 * m) / 3, y = (H - m) / 2;
    places = [[x, y], [2 * x + m, y]]; f = [[x, y - 9 - 40, m, 40], [2 * x + m, y + m + 9, m, 40]]; }
  const k = i => Math.min(28, f[i][2] / 20);
  jeu.innerHTML = `<section id="combat" style="--u:${u}px"><div id="scene">${[0, 1].map(j => `<div class="flotte ${j ? 'tete' : ''}" id="flotte${j}" style="left:${f[j][0]}px;top:${f[j][1]}px;width:${f[j][2]}px;height:${f[j][3]}px;--k:${k(j)}px"></div><div class="mer" id="mer${j}" role="application" aria-label="Mer de ${esc(nom(j))}" style="left:${places[j][0]}px;top:${places[j][1]}px;--c:${COULEURS[j]}"></div>`).join('')}<canvas id="toile"></canvas></div>
    <div id="outils" style="left:${debout ? (petit ? 10 : 20) : Math.max(10, places[0][0])}px;bottom:${petit && !debout ? 2 : Math.max(8, petit ? 8 : 18)}px"><button id="menu" aria-label="Menu">${trait('M4 6.500h16M4 12h16M4 17.500h16')}</button><button data-full aria-label="Plein écran">${ICON}</button></div></section>`;
  if (petit && !debout) for (const b of document.querySelectorAll('#outils button')) b.style.cssText = 'width:40px;height:38px;min-height:38px;padding:8px';
  fx = effets($('toile'), 'img/', son.jouer); fx.tailler(); $('menu').onclick = () => s.gagnant === null ? menu() : finir();
  for (const j of [0, 1]) $(`mer${j}`).onpointerdown = e => pointer(e, j);
  dessiner();
}
const centre = (j, k) => ({ x: places[j][0] + (k % N + .5) * u, y: places[j][1] + (Math.floor(k / N) + .5) * u });
// neuf : la case du dernier tir, pour que sa marque et l'épave n'apparaissent qu'après le plouf ou l'explosion.
function dessiner(neuf = null) {
  const feux = [], tour = s.gagnant === null ? s.tour : s.gagnant; jeu.style.setProperty('--c', COULEURS[tour]);
  for (const j of [0, 1]) { const v = vue(s, j), voir = seul() && gens[1 - j].robot || s.gagnant !== null, m = $(`mer${j}`);
    m.classList.toggle('cible', s.gagnant === null && s.tour !== j);
    m.innerHTML = s.flottes[j].map(x => coule(s, j, x) ? navire(x, '-brule-', neuf !== null && j !== dernier && cases(x).includes(neuf) ? 'neuf' : '') : voir ? navire(x) : '').join('')
      + v.mer.map((x, k) => x === 'eau' ? `<i class="eau ${k === neuf && j !== dernier ? 'neuf' : ''}" style="${case_(k)}"></i>` : '').join('');
    v.mer.forEach((x, k) => { if (x === 'touche' || x === 'coule') feux.push({ ...centre(j, k), u: u * 1.25, petit: x === 'coule' }); });
    $(`flotte${j}`).innerHTML = Object.entries(NAVIRES).map(([n, long]) => `<img data-n="${n}" src="img/${n}${v.reste.includes(n) ? '-h' : '-fond'}.webp" alt="${NOMS[n]}${v.reste.includes(n) ? '' : ', coulé'}" style="--long:${long}">`).join('');
  }
  fx.feux(feux);
  if (humain() && !s.tirs[1 - s.tour].length) $(`mer${1 - s.tour}`).insertAdjacentHTML('beforeend', `<p class="aide">${esc(nom(s.tour))}, glisse ton doigt ici<br>et lâche pour tirer.</p>`);
}
let dernier = 0;   // qui a tiré en dernier

// Viser : le doigt glisse, la rangée et la colonne s'allument, et le tir part quand on lâche. Sortir de la mer annule.
function mire(j, k, non = false) { const m = $(`mer${j}`); m.querySelectorAll('.bande, .rond, .aide').forEach(e => e.remove()); m.classList.toggle('vise-non', non); if (k === null) return;
  m.insertAdjacentHTML('beforeend', `<i class="bande" style="left:0;width:100%;height:${u}px;top:${Math.floor(k / N) * u}px"></i><i class="bande" style="top:0;height:100%;width:${u}px;left:${k % N * u}px"></i><i class="rond" style="${case_(k)}"></i>`); }
let vise = false;
function pointer(e, j) {
  if (!humain() || occupe || vise || j === s.tour) return; const m = $(`mer${j}`), r = m.getBoundingClientRect(); e.preventDefault(); vise = true; m.setPointerCapture(e.pointerId); let k = null;
  const suivre = ev => { if (ev.pointerId !== e.pointerId) return; const c = Math.floor((ev.clientX - r.left) / u), l = Math.floor((ev.clientY - r.top) / u), q = c >= 0 && l >= 0 && c < N && l < N ? l * N + c : null; if (q !== k || ev === e) { k = q; mire(j, k, k !== null && !permis(s, k)); } };
  const fin = ev => { if (ev.pointerId !== e.pointerId) return; m.removeEventListener('pointermove', suivre); m.removeEventListener('pointerup', fin); m.removeEventListener('pointercancel', fin); vise = false;
    if (ev.type === 'pointerup' && k !== null && permis(s, k) && m.isConnected && !fen.open) feu(k); else if (m.isConnected) mire(j, null); };
  m.addEventListener('pointermove', suivre); m.addEventListener('pointerup', fin); m.addEventListener('pointercancel', fin); suivre(e);
}
// L'obus part d'un navire de la petite rangée, jamais du vrai : sa place reste secrète.
function bouche(j) { const flot = [...$(`flotte${j}`).children].filter((_, i) => vue(s, j).reste.includes(Object.keys(NAVIRES)[i])), r = flot[Math.floor(Math.random() * flot.length)].getBoundingClientRect(), o = $('scene').getBoundingClientRect(); return { x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height / 2 }; }
async function feu(k) {
  if (occupe || !permis(s, k)) return; occupe = true; const m = manche, j = 1 - s.tour, de = bouche(s.tour); mire(j, k); dernier = s.tour;
  // Le coup compte dès maintenant : fermer le jeu pendant le vol de l'obus ne le rejoue pas.
  const avant = s, { s: apres, issue, navire: perdu } = tirer(avant, k), qui_ = nom(avant.tour); s = apres; garder(); s = avant;
  await fx.tirer({ de, a: centre(j, k), u }); if (m !== manche) return;
  s = apres; mire(j, null); dessiner(k); if (s.gagnant === null) marquer(avant.tour);   // la mer visée reste claire pendant l'explosion
  if (issue === 'eau') fx.plouf(centre(j, k), u); else { fx.boum(centre(j, k), u); if (perdu) fx.naufrage(cases(perdu).map(x => centre(j, x)), u); }
  dire(`${qui_} : ${issue === 'eau' ? 'à l’eau' : issue === 'touche' ? 'touché' : `${NOMS[perdu.n]} coulé`}.`);
  await dodo(issue === 'eau' ? 1050 : issue === 'touche' ? 1250 : 2300); if (m !== manche) return;
  occupe = false; if (s.gagnant !== null) return finir(); if (ecran === 'combat') { marquer(s.tour); suite(); }
}
function marquer(tour) { jeu.style.setProperty('--c', COULEURS[tour]); for (const j of [0, 1]) $(`mer${j}`).classList.toggle('cible', j !== tour); }
function suite() {
  clearTimeout(minuterie); if (ecran !== 'combat' || !s || s.gagnant !== null || humain() || occupe || fen.open) return; const m = manche;
  minuterie = setTimeout(async () => { if (fen.open || occupe) return; const j = 1 - s.tour, k = viser(vue(s, j), gens[s.tour].niveau); mire(j, k); await dodo(450); if (m === manche && !fen.open && !occupe) feu(k); else if (m === manche && ecran === 'combat' && !occupe) mire(j, null); }, 550);
}

// ---------- Les fenêtres
function ouvrir(html, agir, fermable = true) { clearTimeout(minuterie); fen.innerHTML = html; fen.dataset.fermable = fermable ? 'oui' : ''; fen.onclick = e => { const b = e.target.closest('[data-do]'); if (b) agir(b.dataset); }; if (!fen.open) fen.showModal(); fen.scrollTop = 0; }
const fermer = () => { fen.close(); suite(); };
fen.addEventListener('cancel', e => { e.preventDefault(); if (fen.dataset.fermable) fermer(); });
const NIVEAUX = [['facile', 'Facile'], ['normal', 'Normal'], ['difficile', 'Difficile']], RETOUR = '<a class="lien" href="../">← Jeux de société</a>';
const noter = () => fen.querySelectorAll('input').forEach(i => { voeu.noms[i.dataset.qui] = i.value.trim(); });
function debut() {
  const reprise = s && s.gagnant === null, choix = (cle, liste) => `<div class="rang">${liste.map(([v, t]) => `<button data-do="choix" data-cle="${cle}" data-v="${v}" aria-pressed="${String(voeu[cle]) === v}">${t}</button>`).join('')}</div>`;
  ouvrir(`<h2>Bataille navale</h2>${reprise ? '<button class="gros blanc" data-do="reprendre">Reprendre la partie</button>' : ''}
    ${choix('robot', [['false', 'À deux'], ['true', 'Contre un robot']])}
    ${(voeu.robot ? [0] : [0, 1]).map(i => `<div class="siege" style="--c:${COULEURS[i]}"><input data-qui="${i}" maxlength="12" placeholder="${['Rouge', 'Bleu'][i]}" aria-label="Nom du joueur ${i + 1}" value="${esc(voeu.noms[i])}"></div>`).join('')}
    ${voeu.robot ? choix('niveau', NIVEAUX) : ''}
    <button class="gros ${reprise ? '' : 'blanc'}" data-do="jouer">${reprise ? 'Nouvelle partie' : 'Commencer'}</button>
    <div class="rang"><button data-do="regles">Règles</button>${RETOUR}</div><p class="fin" id="kept">${offline.line()}</p>`, d => {
    noter();
    if (d.do === 'reprendre') { if (ecran !== 'combat') { ecran = 'combat'; montrer(); } return fermer(); }
    if (d.do === 'regles') return regles(debut);
    if (d.do === 'choix') voeu[d.cle] = d.cle === 'robot' ? d.v === 'true' : d.v;
    if (d.do === 'jouer') return commencer();
    garder(); debut();
  }, false);
}
function commencer() { manche++; occupe = vise = false; gens = [{ nom: voeu.noms[0] }, { nom: voeu.noms[1], robot: voeu.robot, niveau: voeu.niveau }]; flottes = [melanger(), melanger()]; s = null; qui = 0; ecran = 'placer'; garder(); montrer(); fen.close(); }
const regles = retour => ouvrir(`<h2>Règles</h2><p>Coule les cinq navires de l’autre avant qu’il coule les tiens.</p><ul>
  <li>Place ta flotte en secret. Glisse un navire pour le déplacer, touche-le pour le tourner.</li>
  <li>Chacun tire une fois, à tour de rôle. Glisse ton doigt sur la mer de l’autre et lâche pour tirer. Pour annuler, sors de la mer avant de lâcher.</li>
  <li>Un rond blanc : à l’eau. Un feu : touché.</li>
  <li>Quand toutes les cases d’un navire sont touchées, il coule et tout le monde le voit.</li></ul>
  <p>${Object.entries(NOMS).map(([n, t]) => `${t}, ${NAVIRES[n]} cases`).join('. ')}.</p><button class="gros blanc" data-do="ok">Compris</button>`, retour);
const menu = () => ouvrir(`<h2>Menu</h2><button class="gros blanc" data-do="fermer">Continuer</button><div class="rang"><button data-do="debut">Nouvelle partie</button></div><p class="etiq">Sons</p><div class="rang" role="group" aria-label="Volume des sons">${STEPS.map(v => `<button data-do="son" data-v="${v}" aria-pressed="${voeu.son === v}">${v} %</button>`).join('')}</div><div class="rang"><button data-do="regles">Règles</button>${RETOUR}</div>`, d => {
  if (d.do === 'son') { voeu.son = +d.v; son.regler(voeu.son); son.jouer('canon'); garder(); return menu(); }
  if (d.do === 'debut') debut(); else if (d.do === 'regles') regles(menu); else fermer(); });
function finir() { const t = s.tirs[1 - s.gagnant], but = s.flottes[1 - s.gagnant].flatMap(cases).length;
  ouvrir(`<h2>${gens[s.gagnant].robot ? 'Le robot' : esc(nom(s.gagnant))} gagne !</h2><p>Toute la flotte est coulée en ${t.length} tirs, dont ${but} au but.</p><button class="gros blanc" data-do="encore">Rejouer</button><div class="rang"><button data-do="debut">Changer la partie</button><button data-do="voir">Voir la mer</button></div>`, d => d.do === 'encore' ? commencer() : d.do === 'debut' ? debut() : fermer()); }

jeu.addEventListener('touchmove', e => e.preventDefault(), { passive: false });   // un doigt qui descend ferait sortir Safari du plein écran
addEventListener('resize', () => { vise = false; montrer(); });
montrer(); debut();
offline.init(() => { const p = $('kept'); if (p) p.textContent = offline.line(); });
