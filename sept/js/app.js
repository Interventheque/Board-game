// L'écran de Siete (le dossier, les adresses et les parties gardées portent encore le premier nom, sept) : de 3 à 6 personnes ou robots autour d'une seule tablette. On touche le paquet pour tirer, sa rangée pour arrêter.
import { MAX, MIN, PARTIES, PRIME, actifs, arreter, attente, cibles, donner, gagnant, mancheSuivante, nouvelle, points, tirer, valable } from './regles.js';
import { cible, continuer } from './robot.js';
import { bords, dansRangee, places } from './places.js';
import { CLAQUE, carte as bruit, casse, regler, sept as piano } from './son.js';
import { ICONS, back, number, special } from '../../js/cards.js';
import { STEPS, level } from '../../js/volume.js';
import * as offline from '../../js/offline.js';
import { BUTTON as PLEIN } from '../../js/fullscreen.js';
const $ = id => document.getElementById(id), jeu = $('jeu'), rangees = $('rangees'), tapis = $('cartes'), paquet = $('paquet'), milieu = $('milieu'), fen = $('fenetre'), CLE = 'sept';
const ROBOTS = ['Léo', 'Mia', 'Tom', 'Zoé', 'Max', 'Eva'], OR = '#a8730a', NOMS = { gel: 'Gel', trois: 'Trois cartes', coeur: 'Cœur' };
const COTES = { bas: 'En bas', gauche: 'À gauche', haut: 'En haut', droite: 'À droite' };
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), calme = matchMedia('(prefers-reduced-motion: reduce)').matches, attendre = ms => new Promise(ok => setTimeout(ok, ms));
const lire = () => { try { return JSON.parse(localStorage.getItem(CLE)) ?? {}; } catch { return {}; } };
const garder = () => { try { localStorage.setItem(CLE, JSON.stringify({ voeu, partie: s && !fausse && { s, gens, premier } })); } catch { /* navigation privée */ } };

// voeu : les choix de la dernière fois. gens : qui est à chaque place, { nom, robot }. tours : combien de fois l'aide complète a été montrée.
const ancien = lire();
let voeu = { n: 4, robots: [false, true, true, true, true, true], noms: ['', '', '', '', '', ''], but: 200, son: 100, tours: 0, ...ancien.voeu }; voeu.son = level(voeu.son); regler(voeu.son);
let s = null, gens = [], premier = 0, partie = 0, occupe = false, attendu = false;   // partie : change à chaque nouvelle partie, pour arrêter les animations de l'ancienne ; attendu : le jeu attend un doigt
if (valable(ancien.partie?.s) && ancien.partie.gens?.length === ancien.partie.s.scores.length) { ({ s, gens, premier } = ancien.partie); if (s.phase === 'fin') s = null; }

// ---- Les cartes sur la table. Chacune a une pose { x, y, a, k } : son centre, son angle et sa grandeur.
let pl = null, vedette = null, scores = [], dits = [], choix = [];   // vedette : la rangée en grand ; choix : les rangées qu'on peut toucher
let vue = { nombres: [], bonus: [], coeur: [], defausse: null, jeu: null, attente: [] }, vues = [];   // vues : les mains comme on les voit ; une carte ne compte qu'une fois posée, pour ne rien dévoiler d'avance
const face = c => typeof c === 'number' ? number(c, { w: pl.D }) : c === 'coeur' ? special(ICONS.heart, '#c22a44', { w: pl.D, k: 'seul' }) : c === 'gel' ? special(ICONS.freeze, '#1878b4', { w: pl.D }, NOMS.gel) : c === 'trois' ? special(ICONS.three, '#6a3a9c', { w: pl.D }, NOMS.trois) : special(`<b${c === '+10' ? ' class="long"' : ''}>${c === 'x2' ? '×2' : c}</b>`, OR, { w: pl.D });
const transforme = p => `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%) rotate(${p.a}deg) scale(${p.k.toFixed(3)})`;
function creer(c, p) { const el = document.createElement('div'); el.className = 'pose'; el.innerHTML = `<div class="corps">${face(c)}</div>`; tapis.append(el); const e = { c, el, p }; poser(e, p); return e; }
function poser(e, p) { e.p = p; e.el.getAnimations().forEach(a => a.cancel()); e.el.style.transform = transforme(p); }
function aller(e, p, duree = 320, { delai = 0, doux = 'cubic-bezier(.3,.1,.2,1)' } = {}) {
  const de = e.p; if (calme || !duree) { poser(e, p); return attendre(40); } if (de.x === p.x && de.y === p.y && de.a === p.a && de.k === p.k) return Promise.resolve();
  e.p = p; e.el.style.transform = transforme(p); let a = p.a; while (a - de.a > 180) a -= 360; while (a - de.a < -180) a += 360;
  return e.el.animate([{ transform: transforme(de) }, { transform: transforme({ ...p, a }) }], { duration: duree, delay: delai, easing: doux, fill: 'backwards' }).finished.catch(() => {});
}
const tourne = (r, p) => { const t = r.a * Math.PI / 180, c = Math.round(Math.cos(t)), d = Math.round(Math.sin(t)); return { x: r.x + p.x * c - p.y * d, y: r.y + p.x * d + p.y * c, a: r.a, k: p.k * pl.w / pl.D }; };
// Le cœur d'abord, puis les bonus : même rangée, au-dessus des nombres.
const petites = j => [...(vue.coeur[j] ? [vue.coeur[j]] : []), ...vue.bonus[j], ...vue.attente.filter(e => e.j === j)];
const poseNombre = (j, i) => tourne(pl.t[j], dansRangee(pl.t[j], pl.w, 'nombre', i, 1)), poseBonus = (j, i, n) => tourne(pl.t[j], dansRangee(pl.t[j], pl.w, 'bonus', i, n));
const aplat = (m, k = 1) => ({ ...m, a: 0, k });
function toutes(f) { s.mains.forEach((_, j) => { vue.nombres[j].forEach((e, i) => f(e, poseNombre(j, i), j)); const l = petites(j); l.forEach((e, i) => f(e, poseBonus(j, i, l.length), j)); }); if (vue.defausse) f(vue.defausse, aplat(pl.defausse)); if (vue.jeu) f(vue.jeu, aplat(pl.jeu)); }
function habiller() {   // ce qui dépend de la rangée : petite ou grande, éteinte ou non
  vues.forEach((m, j) => { const l = vue.nombres[j], perdu = m.etat === 'saute', double = perdu ? m.nombres.at(-1) : null; l.forEach((e, i) => { e.el.classList.toggle('mini', j !== vedette); e.el.classList.toggle('dessous', j !== vedette && i < l.length - 1); e.el.firstChild.firstChild.classList.toggle('dim', perdu && e.c !== double); e.el.firstChild.firstChild.classList.toggle('twin', perdu && e.c === double || !!e.twin); e.el.style.zIndex = 10 + i; }); petites(j).forEach((e, i) => { e.el.style.zIndex = 20 + i; e.el.firstChild.firstChild.classList.toggle('dim', perdu); }); });
}
function mesurer() { pl = places(jeu.clientWidth, jeu.clientHeight, s.scores.length, vedette, { solo: gens.every((g, j) => g.robot || bords(s.scores.length)[j] === 'bas') }); }
// Change la rangée en vedette : tout glisse à sa nouvelle place.
function cadrer(j = vedette, duree = 340) {
  vedette = j; const avant = pl?.D; mesurer(); if (avant !== pl.D) for (const el of tapis.querySelectorAll('.card')) el.style.setProperty('--w', `${pl.D}px`);
  jeu.style.setProperty('--w', `${pl.w}px`); jeu.style.setProperty('--glisse', `${calme ? 0 : duree}ms`);
  const faits = []; toutes((e, p) => faits.push(aller(e, p, duree))); habiller(); panneaux(); centre(); return Promise.all(faits);
}
// ---- Les rangées : le nom, les points et un mot
const nom = j => gens[j].nom;
function etiquette(m) { return { arret: ['arret', 'Arrêt'], gel: ['gel', 'Gel'], saute: ['saute', 'Double'], sept: ['sept', 'Sept !'] }[m.etat] ?? ['', `${m.nombres.length}/7`]; }
function panneaux() {
  if (rangees.children.length !== s.scores.length) rangees.innerHTML = s.scores.map((_, j) => `<button type="button" class="rangee" data-j="${j}"></button>`).join('');
  vues.forEach((m, j) => {
    const r = pl.t[j], b = rangees.children[j], [cl, mot] = etiquette(m), p = points(m), n = petites(j).length, dit = dits[j] ?? '', peut = choix.includes(j);
    b.className = `rangee ${r.grande ? 'grande' : ''} ${m.etat} ${peut ? 'peut' : ''}`;
    b.style.cssText = `width:${r.L}px;height:${r.T}px;transform:translate(${r.x}px,${r.y}px) translate(-50%,-50%) rotate(${r.a}deg)`;
    const html = `<span class="tete"><span class="qui"><b>${esc(nom(j))}</b><small>${scores[j]} point${scores[j] > 1 ? 's' : ''}</small></span><span class="etat ${cl}">${mot}</span><span class="vide" style="--n:${n}"></span>${r.grande ? `<span class="dit">${dit}</span>` : ''}<b class="compte">${m.nombres.length + n || m.etat !== 'jeu' ? p ? `+${p}` : '0' : ''}</b></span>`;
    if (b.dataset.html !== html) { b.innerHTML = html; b.dataset.html = html; }
    b.setAttribute('aria-label', `${nom(j)}, ${scores[j]} points, ${mot}, ${p} points dans la manche. ${dit.replace(/<[^>]+>/g, ' ')}`);
  });
}
const dire = (j, mot) => { dits = []; dits[j] = mot; panneaux(); };
let epais = -1;
function centre() {   // le paquet et son épaisseur ; le mot entre deux manches
  const n = s.paquet.length, l = Math.ceil(n / 9), D = pl.D, h = l * 1.5;
  paquet.style.cssText = `width:${D}px;height:${1.4 * D}px;transform:translate(${pl.paquet.x}px,${pl.paquet.y}px) translate(-50%,-50%)`;
  if (epais !== `${l} ${D}`) { epais = `${l} ${D}`; paquet.innerHTML = n ? back('sept', { w: D }) : ''; if (n) { const c = paquet.firstChild; c.style.transform = `translateY(${-h}px)`; c.style.boxShadow = [...Array.from({ length: l }, (_, i) => `0 ${(i + 1) * 1.5}px 0 ${i % 2 ? '#a99d82' : '#e9dfc9'}`), `0 ${h + D * .04}px ${D * .05}px #000a`, `${D * .03}px ${h + D * .09}px ${D * .16}px #0009`].join(','); } }
  const a = attente(s), pret = attendu && !occupe && (a.quoi === 'manche' || a.quoi === 'tirer'); paquet.classList.toggle('pret', pret); paquet.disabled = !pret;
  paquet.setAttribute('aria-label', a.quoi === 'manche' ? 'Paquet : commencer la manche' : 'Paquet : tirer une carte');
  const entre = attendu && a.quoi === 'manche', qui = (s.premier + 1) % s.scores.length; milieu.hidden = !entre;
  if (entre) { const r = pl.t[qui]; milieu.innerHTML = `<b>Manche ${s.manche + 1}</b><span>Touchez le paquet</span>`; milieu.style.cssText = `width:${1.25 * D}px;transform:translate(${pl.jeu.x}px,${pl.jeu.y}px) translate(-50%,-50%) rotate(${gens[qui].robot ? 0 : r.a}deg)`; }
  const o = $('outils'); o.classList.toggle('couche', !pl.couche); o.style.transform = `translate(${pl.outils.x}px,${pl.outils.y}px) translate(-50%,-50%)`;
}
function dresser() {   // toute la table d'un coup, à partir de l'état gardé
  tapis.querySelectorAll('.pose').forEach(e => e.remove()); vue = { nombres: s.mains.map(() => []), bonus: s.mains.map(() => []), coeur: s.mains.map(() => null), defausse: null, jeu: null, attente: [] };
  scores = [...s.scores]; vues = s.mains; dits = []; choix = []; vedette = null; epais = -1; mesurer(); const ici = aplat(pl.jeu);
  s.mains.forEach((m, j) => { vue.nombres[j] = m.nombres.map(c => creer(c, ici)); vue.bonus[j] = m.bonus.map(c => creer(c, ici)); if (m.coeur) vue.coeur[j] = creer('coeur', ici); });
  for (const t of s.taches) for (const c of t.type === 'donner' ? [t.carte] : t.cartes) vue.attente.push(Object.assign(creer(c, ici), { j: t.type === 'donner' ? t.par : t.j }));
  if (s.defausse.length) vue.defausse = creer(s.defausse.at(-1), aplat(pl.defausse)); cadrer(null, 0);
}
// ---- Les mouvements
// Une carte se retourne du paquet vers le milieu. Le bruit part avec elle, et elle se pose au moment du claquement.
function retourner(c) {
  const de = aplat(pl.paquet), e = creer(c, aplat(pl.jeu)); e.el.style.zIndex = 60; if (calme) { bruit(); return attendre(80).then(() => e); }
  const dos = document.createElement('div'); dos.className = 'dos'; dos.innerHTML = back('sept', { w: pl.D }); const corps = e.el.firstChild; corps.append(dos);
  const retard = bruit(), T = { duration: CLAQUE, delay: retard, fill: 'backwards' }, debout = .5, sens = pl.couche ? 'rotateY' : 'rotateX', s1 = pl.couche ? -1 : 1, z = pl.D * .5, pose = (a, h) => `perspective(${pl.D * 7}px) translateZ(${h}px) ${sens}(${a * s1}deg)`;
  e.el.animate([{ transform: transforme(de) }, { transform: transforme(e.p) }], { ...T, easing: 'linear' });
  // L'image change quand la carte est debout, donc invisible. Pas de « preserve-3d » : le moteur de Safari y perdait les cartes.
  dos.animate([{ opacity: 1 }, { opacity: 1, offset: debout }, { opacity: 0, offset: debout }, { opacity: 0 }], T);
  return corps.animate([{ transform: pose(0, 0) }, { transform: pose(90, z), offset: debout }, { transform: pose(-90, z), offset: debout }, { transform: pose(0, 0) }], T).finished.catch(() => {}).then(() => { dos.remove(); corps.animate([{ transform: 'none' }, { transform: 'scale(.97)' }, { transform: 'none' }], { duration: 110, easing: 'ease-out' }); return e; });
}
async function defausser(e, duree = 300) { e.el.style.zIndex = 55; e.el.classList.remove('mini', 'dessous'); e.el.firstChild.firstChild.classList.remove('dim', 'twin'); const avant = vue.defausse; vue.defausse = e; await aller(e, aplat(pl.defausse), duree); e.el.style.zIndex = 5; avant?.el.remove(); }
const pause = async ms => { await attendre(calme ? ms * .8 : ms); while (fen.open) await attendre(120); };
const rythme = () => actifs(s).some(j => !gens[j].robot) ? 1 : .6;   // quand il ne reste que des robots, ils jouent plus vite

async function tirerCarte() {
  const moi = partie, a = attente(s), force3 = a.reste; occupe = true; attendu = false; choix = [];
  const r = tirer(s), { type, j, carte: c, melange } = r.evt; if (!gens[j].robot && !a.force) voeu.tours++; s = r.s; garder(); centre(); dits = []; panneaux();
  if (melange && vue.defausse) { const d = vue.defausse; vue.defausse = null; aller(d, aplat(pl.paquet), 260).then(() => d.el.remove()); await attendre(300); }
  if (type === 'vide') { occupe = false; return suivre(); }
  const e = await retourner(c); if (moi !== partie) return; vue.jeu = e;
  await pause((typeof c === 'number' || type === 'attend' ? 190 : 420) * (force3 ? 1.5 : 1)); if (moi !== partie) return; vue.jeu = null;
  const place = () => { const l = petites(j), k = l.indexOf(e); l.forEach((x, i) => { if (x !== e) aller(x, poseBonus(j, i, l.length), 260); }); return poseBonus(j, k, l.length); };
  if (type === 'perdue') { dire(j, 'Tout le monde a déjà un cœur'); await defausser(e); await pause(500); }
  else if (type === 'special') { vue.jeu = e; }
  else if (type === 'attend') { e.j = j; vue.attente.push(e); habiller(); await aller(e, place(), 300); }
  else if (type === 'bonus' || type === 'coeur') { if (type === 'coeur') vue.coeur[j] = e; else vue.bonus[j].push(e); habiller(); await aller(e, place(), 300); vues = s.mains; }
  else {
    vue.nombres[j].push(e); const rang = vue.nombres[j].length - 1; e.el.style.zIndex = 60; if (j !== vedette) e.el.classList.add('mini'); await aller(e, poseNombre(j, rang), 300); if (moi !== partie) return; vues = s.mains;
    if (type === 'sauve') await sauver(j, e); else habiller();
    if (type === 'double') { dire(j, `Deux fois le ${c}`); vibrer(j); await pause(1300); }
    if (type === 'sept') { dire(j, `Sept nombres : +${PRIME}`); piano(); feter(j); await pause(1900); }
  }
  if (moi !== partie) return; panneaux(); await pause(force3 ? 260 : 140); if (moi !== partie) return; occupe = false; suivre();
}
async function sauver(j, e) {   // le cœur casse, puis les deux cartes partent
  const moi = partie, coeur = vue.coeur[j], jumelle = vue.nombres[j].find(x => x.c === e.c); jumelle.twin = e.twin = true; habiller(); dire(j, 'Le cœur vous sauve'); await pause(480); if (moi !== partie) return;
  const g = coeur.el.firstChild; g.insertAdjacentHTML('beforeend', g.innerHTML); casse(); coeur.el.style.zIndex = 70;
  if (!calme) { const [a, b] = g.children, D = pl.D; a.style.clipPath = 'polygon(0 0,56% 0,42% 30%,58% 55%,44% 78%,52% 100%,0 100%)'; b.style.clipPath = 'polygon(100% 0,56% 0,42% 30%,58% 55%,44% 78%,52% 100%,100% 100%)'; Object.assign(b.style, { position: 'absolute', inset: 0 });
    await Promise.all([[a, -1], [b, 1]].map(([m, k]) => m.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${k * D * .12}px, ${D * -.06}px) rotate(${k * 6}deg) scale(1.25)`, opacity: 1, offset: .25 }, { transform: `translate(${k * D * .5}px, ${D * .9}px) rotate(${k * 50}deg)`, opacity: 0 }], { duration: 760, easing: 'cubic-bezier(.3,.2,.7,1)', fill: 'forwards' }).finished.catch(() => {}))); }
  coeur.el.remove(); vue.coeur[j] = null; jumelle.twin = e.twin = false; vue.nombres[j].pop(); if (moi !== partie) return; habiller(); petites(j).forEach((x, i, l) => aller(x, poseBonus(j, i, l.length), 260)); await defausser(e); await pause(350);
}
const vibrer = j => calme || rangees.children[j].animate([0, -5, 5, -3, 3, 0].map(x => ({ translate: `${x}px 0` })), { duration: 300 });
function feter(j) { if (calme) return; vue.nombres[j].forEach((e, i) => e.el.firstChild.animate([{ transform: 'none' }, { transform: 'translateY(-16%) scale(1.06)' }, { transform: 'none' }], { duration: 420, delay: i * 90, easing: 'ease-in-out' })); }
async function donnerCarte(k) {
  const moi = partie, { carte: c } = attente(s), e = vue.jeu; occupe = true; attendu = false; choix = []; dits = []; vue.jeu = null; s = donner(s, k); garder();
  e.el.style.zIndex = 60; cadrer(k); const delai = bruit();
  if (c === 'coeur') { vue.coeur[k] = e; const l = petites(k); l.forEach((x, i) => aller(x, poseBonus(k, i, l.length), 340, { delai })); vues = s.mains; await pause(700); if (moi !== partie) return; habiller(); panneaux(); }
  else {
    dire(k, c === 'gel' ? `Gel : ${points(s.mains[k])} point${points(s.mains[k]) > 1 ? 's' : ''} de côté` : 'Trois cartes !'); const r = pl.t[k]; await aller(e, { x: r.x, y: r.y, a: r.a, k: .95 }, 360, { delai }); if (moi !== partie) return; vues = s.mains; panneaux();
    if (c === 'gel') rangees.children[k].classList.add('givre'); await pause(620); if (moi !== partie) return; await defausser(e); await pause(c === 'gel' ? 350 : 150);
  }
  if (moi !== partie) return; occupe = false; suivre();
}
async function arreterRangee() { const moi = partie, j = s.tour; occupe = true; attendu = false; const p = points(s.mains[j]); s = arreter(s); vues = s.mains; garder(); dire(j, `Arrêt avec ${p} point${p > 1 ? 's' : ''}`); centre(); await pause(750 * rythme()); if (moi !== partie) return; occupe = false; suivre(); }
async function commencerManche() {
  const moi = partie; occupe = true; attendu = false; const l = [...vue.nombres.flat(), ...vue.bonus.flat(), ...vue.coeur.filter(Boolean), ...vue.attente]; s = mancheSuivante(s); vues = s.mains; garder();
  vue = { nombres: s.mains.map(() => []), bonus: s.mains.map(() => []), coeur: s.mains.map(() => null), defausse: vue.defausse, jeu: null, attente: [] }; dits = []; cadrer(null);
  if (l.length) { const delai = bruit(), haut = l.at(-1); await Promise.all(l.map(e => { e.el.style.zIndex = 50; e.el.classList.remove('mini', 'dessous'); e.el.firstChild.firstChild.classList.remove('dim', 'twin'); return aller(e, aplat(pl.defausse), 380, { delai }); })); l.forEach(e => e !== haut && e.el.remove()); vue.defausse?.el.remove(); vue.defausse = haut; haut.el.style.zIndex = 5; }
  await pause(200); if (moi !== partie) return; occupe = false; suivre();
}
// ---- Le fil de la partie : ce que le jeu attend, et de qui
async function suivre() {
  const moi = partie, a = attente(s); vues = s.mains; choix = []; occupe = true;
  if (vue.attente.length && !s.taches.length) { const l = vue.attente; vue.attente = []; for (const e of l) await defausser(e, 220); if (moi !== partie) return; }
  if (a.quoi === 'manche' || a.quoi === 'fin') {
    if (s.manche && scores.join() !== s.scores.join()) { await cadrer(null); await pause(700); if (moi !== partie) return; await compter(); if (moi !== partie) return; }
    else await cadrer(null);
    if (a.quoi === 'fin') { await pause(900); if (moi === partie) fin(); return; }
    occupe = false; attendu = true; centre(); return;
  }
  const { j } = a, robot = gens[j].robot;
  if (a.quoi === 'donner') {
    if (!vue.jeu) { const k = vue.attente.findIndex(e => e.c === a.carte); vue.jeu = k >= 0 ? vue.attente.splice(k, 1)[0] : creer(a.carte, aplat(pl.jeu)); vue.jeu.el.style.zIndex = 60; }
    const l = cibles(s), seul = l.length === 1; choix = l; dits = []; dits[j] = seul ? { gel: 'Le gel est pour vous', trois: 'Les trois cartes sont pour vous', coeur: `Le cœur va à ${esc(nom(l[0]))}` }[a.carte] : robot ? { gel: 'Donne le gel à…', trois: 'Donne trois cartes à…', coeur: 'Donne le cœur à…' }[a.carte] : { gel: 'Touchez qui reçoit le gel, vous y compris', trois: 'Touchez qui tire trois cartes, vous y compris', coeur: 'Un cœur de trop : touchez qui le reçoit' }[a.carte];
    if (seul && l[0] !== j && a.carte !== 'coeur') dits[j] = `Pour ${esc(nom(l[0]))}`;
    await cadrer(j); if (moi !== partie) return;
    if (robot || seul) { await pause(robot ? 900 * rythme() : 1000); if (moi !== partie) return; return donnerCarte(seul ? l[0] : cible(s, j, a.carte)); }
    occupe = false; attendu = true; return;
  }
  // La première carte de chacun, et les trois cartes, se tirent toutes seules.
  if (s.phase === 'donne' && !a.reste) { if (vedette !== null) await cadrer(null); if (moi !== partie) return; return tirerCarte(); }
  dits = []; if (a.reste) dits[j] = `Encore ${a.reste} carte${a.reste > 1 ? 's' : ''}`; else if (!robot) dits[j] = a.force ? 'Touchez le paquet' : voeu.tours < 8 ? 'Paquet : une autre carte<br>Votre rangée : arrêter' : 'À vous';
  await cadrer(j); if (moi !== partie) return;
  if (a.reste) { await pause(200); if (moi === partie) tirerCarte(); return; }
  if (robot) { await pause(520 * rythme()); if (moi !== partie) return; return a.force || continuer(s, j) ? tirerCarte() : arreterRangee(); }
  occupe = false; attendu = true; centre();
}
async function compter() {   // les points de la manche montent dans le total
  const de = [...scores], t0 = performance.now(), duree = calme ? 1 : 700, moi = partie;
  for (let t = 0; t < 1;) { await new Promise(requestAnimationFrame); if (moi !== partie) return; t = Math.min(1, (performance.now() - t0) / duree); scores = de.map((p, j) => Math.round(p + (s.scores[j] - p) * t)); panneaux(); }
}
paquet.addEventListener('click', () => { if (occupe || !attendu || fen.open) return; const a = attente(s); if (a.quoi === 'manche') commencerManche(); else if (a.quoi === 'tirer') tirerCarte(); });
rangees.addEventListener('click', e => {
  const b = e.target.closest('.rangee'); if (!b || occupe || !attendu || fen.open) return; const k = +b.dataset.j, a = attente(s);
  if (a.quoi === 'donner') { if (cibles(s).includes(k)) donnerCarte(k); } else if (a.quoi === 'tirer' && !a.force && a.j === k) arreterRangee();
});
$('outils').innerHTML = `<button type="button" data-menu aria-label="Menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.500h16M4 12h16M4 17.500h16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>${PLEIN}`;
$('outils').addEventListener('click', e => { if (e.target.closest('[data-menu]')) s.phase === 'fin' ? fin() : menu(); });
// Un doigt qui glisse vers le bas ferait sortir Safari du plein écran.
jeu.addEventListener('touchmove', e => e.preventDefault(), { passive: false });

// ---- Les fenêtres
function ouvrir(html, agir, fermable = true) { const haut = fen.open && fen.dataset.titre === html.slice(0, 20) ? fen.scrollTop : 0; fen.dataset.titre = html.slice(0, 20); fen.innerHTML = html; fen.dataset.fermable = fermable ? 'oui' : ''; fen.onclick = e => { const b = e.target.closest('[data-do]'); if (b) agir(b.dataset); }; if (!fen.open) fen.showModal(); fen.scrollTop = haut; }
fen.addEventListener('cancel', e => { e.preventDefault(); if (fen.dataset.fermable) fen.close(); });
const seg = (cle, liste) => `<div class="seg" role="group">${liste.map(([v, t]) => `<button data-do="choix" data-cle="${cle}" data-v="${v}" aria-pressed="${voeu[cle] === v}">${t}</button>`).join('')}</div>`, BRUIT = () => `<div class="volume"><b>Sons</b>${seg('son', STEPS.map(v => [v, `${v} %`]))}</div>`;
const choisir = d => { voeu[d.cle] = +d.v; if (d.cle === 'son') { regler(voeu.son); bruit(); } garder(); };
let fausse = !s;   // derrière la première fenêtre, des cartes qu'on ne joue pas
function robotsDe(n) { const pris = new Set(voeu.noms.slice(0, n).filter((t, i) => t && !voeu.robots[i])), libres = ROBOTS.filter(r => !pris.has(r)); let k = 0; return Array.from({ length: n }, (_, i) => voeu.robots[i] ? libres[k++ % libres.length] : ''); }
function debut() {
  const reprise = !fausse && s.phase !== 'fin', n = voeu.n, b = bords(n, innerWidth >= innerHeight), rb = robotsDe(n);
  const cote = i => { const deux = b.filter(x => x === b[i]).length === 2, second = b.indexOf(b[i]) !== i; return COTES[b[i]] + (!deux ? '' : b[i] === 'bas' ? second ? ', à gauche' : ', à droite' : b[i] === 'haut' ? second ? ', à droite' : ', à gauche' : (b[i] === 'gauche') !== second ? ', en bas' : ', en haut'); };
  ouvrir(`<h2>Siete</h2><div class="stack">${reprise ? '<button class="go" data-do="reprendre">Reprendre la partie</button>' : ''}
    <h3>Autour de la tablette</h3>${seg('n', Array.from({ length: MAX - MIN + 1 }, (_, i) => [i + MIN, i + MIN]))}
    <div class="sieges">${Array.from({ length: n }, (_, i) => `<div class="siege"><small>${cote(i)}</small>${voeu.robots[i] ? `<span>${rb[i]}</span>` : `<input data-qui="${i}" autocomplete="off" maxlength="10" placeholder="Joueur ${i + 1}" aria-label="Nom, ${cote(i)}" value="${esc(voeu.noms[i] ?? '')}">`}<div class="seg" role="group" aria-label="${cote(i)}">${[[0, 'Personne'], [1, 'Robot']].map(([v, t]) => `<button data-do="siege" data-i="${i}" data-v="${v}" aria-pressed="${!!voeu.robots[i] === !!v}">${t}</button>`).join('')}</div></div>`).join('')}</div>
    <h3>Partie</h3>${seg('but', PARTIES.map((p, i) => [p, `${i ? 'Rapide' : 'Normale'} : ${p} points`]))}
    <button class="go" data-do="jouer">${reprise ? 'Nouvelle partie' : 'Commencer'}</button></div>
    <div class="row"><button data-do="regles">Règles</button><a class="button" href="../">← Jeux de société</a></div><p class="fine" id="kept">${offline.line()}</p>`, d => {
    fen.querySelectorAll('input').forEach(i => { voeu.noms[i.dataset.qui] = i.value.trim(); });
    if (d.do === 'choix') { choisir(d); if (voeu.robots.slice(0, voeu.n).every(Boolean)) voeu.robots[0] = false; debut(); }
    if (d.do === 'siege') { voeu.robots[d.i] = d.v === '1'; if (voeu.robots.slice(0, voeu.n).every(Boolean)) voeu.robots[+d.i ? 0 : 1] = false; garder(); debut(); }   // il faut au moins une personne
    if (d.do === 'regles') regles(debut);
    if (d.do === 'reprendre') fen.close();
    if (d.do === 'jouer') { const noms = robotsDe(voeu.n); gens = noms.map((r, i) => voeu.robots[i] ? { nom: r, robot: true } : { nom: voeu.noms[i] || `Joueur ${i + 1}`, robot: false }); premier = Math.floor(Math.random() * voeu.n); lancer(); }
  }, false);
}
function lancer() { partie++; fausse = false; s = nouvelle(gens.length, voeu.but, premier); scores = s.scores.slice(); fen.close(); garder(); dresser(); occupe = false; suivre(); }
const regles = retour => ouvrir(`<h2>Règles</h2><ul><li><b>Le but :</b> retourner des nombres différents. Le premier à ${voeu.but} points gagne.</li><li><b>À votre tour :</b> touchez le paquet pour une autre carte, ou votre rangée pour arrêter et garder vos points.</li><li><b>Deux fois le même nombre :</b> vous perdez tous les points de la manche.</li><li><b>Plus un nombre est haut, plus il revient :</b> un seul 1, deux 2, et jusqu’à douze 12.</li><li><b>Sept nombres différents :</b> ${PRIME} points de plus, et la manche finit pour tout le monde.</li></ul>
  <h3>Les cartes spéciales</h3><ul class="speciales"><li style="--c:${OR}"><i>×2</i><span>Double vos nombres. Les cartes de +2 à +10 s’ajoutent ensuite.</span></li><li style="--c:#c22a44"><i>${ICONS.heart}</i><span><b>Cœur :</b> il vous sauve d’un double, une fois.</span></li><li style="--c:#1878b4"><i>${ICONS.freeze}</i><span><b>Gel :</b> donnez-le à quelqu’un, vous y compris. Cette personne arrête et garde ses points.</span></li><li style="--c:#6a3a9c"><i>${ICONS.three}</i><span><b>Trois cartes :</b> la personne choisie tire trois cartes de suite.</span></li></ul><div class="row"><button class="go" data-do="ok">Compris</button></div>`, retour);
const menu = () => ouvrir(`<h2>Menu</h2><div class="stack"><button class="go" data-do="fermer">Continuer</button>${BRUIT()}<button data-do="debut">Nouvelle partie</button><button data-do="regles">Règles</button><a class="button" href="../">← Jeux de société</a></div>`, d => { if (d.do === 'choix') { choisir(d); menu(); } else if (d.do === 'debut') debut(); else if (d.do === 'regles') regles(menu); else fen.close(); });
function fin() {
  const ordre = s.scores.map((p, j) => [p, j]).sort((a, b) => b[0] - a[0]);
  ouvrir(`<h2>${esc(nom(gagnant(s)))} gagne !</h2><div class="stack">${ordre.map(([p, j], i) => `<div class="score ${i ? '' : 'premier'}"><i>${i + 1}</i><span>${esc(nom(j))}</span><b>${p} points</b></div>`).join('')}<button class="go" data-do="encore">Rejouer</button><button data-do="debut">Changer la partie</button><a class="button" href="../">← Jeux de société</a></div>`, d => { if (d.do === 'encore') { premier = (premier + 1) % gens.length; lancer(); } else debut(); }, false);
}

if (!s) { gens = robotsDe(4).map((r, i) => ({ nom: r || voeu.noms[i] || `Joueur ${i + 1}`, robot: i > 0 })); s = nouvelle(4); }
addEventListener('resize', () => { if (s) cadrer(vedette, 0); });
(document.fonts?.ready ?? Promise.resolve()).then(() => { dresser(); debut(); if (!fausse) suivreApres(); });
// La partie gardée reprend quand la fenêtre se ferme.
function suivreApres() { const moi = partie; const attends = () => { if (moi !== partie) return; if (fen.open) return setTimeout(attends, 120); suivre(); }; attends(); }
offline.init(() => { const p = $('kept'); if (p) p.textContent = offline.line(); });
