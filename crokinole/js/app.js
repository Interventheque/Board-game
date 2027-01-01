// L'écran du crokinole : tout le monde sur une seule tablette, ou contre un robot. Les jetons sont peints sur un canevas, à chaque image.
import { DT, JETON, L15, L5, QUART, TAILLE, depart, ecart, libre, pas } from './physique.js';
import { PAR_JOUEUR, adversaires, apres, camp, compter, nouvelle, points, suivante, valeur } from './regles.js';
import { lancer, reflechir } from './robot.js';
import { lacher, saisir, suivre } from './geste.js';
import * as son from './son.js';
import { STEPS, level } from '../../js/volume.js';
import * as offline from '../../js/offline.js';
import { ICON } from '../../js/fullscreen.js';
const $ = id => document.getElementById(id), fen = $('fenetre'), table = $('table'), toile = $('jetons'), ctx = toile.getContext('2d'), CLE = 'crokinole';
const COULEURS = ['#e0503a', '#4a90d0'], SOMBRES = ['#8f2a1c', '#21507f'], BASES = ['Rouge', 'Bleu'];
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const lire = () => { try { return JSON.parse(localStorage.getItem(CLE)) ?? {}; } catch { return {}; } };
const garder = () => { try { localStorage.setItem(CLE, JSON.stringify({ voeu, partie: s && s.gagnant === null ? { s, gens } : null })); } catch { /* navigation privée */ } };

const ancien = lire();
// mode : '2', '4' (deux équipes) ou 'robot'. place : 'face' (chacun de son bord) ou 'cote' (tous du même bord).
let voeu = { mode: '2', niveau: 'normal', place: 'face', but: 50, force: 1, sons: 100, lances: 0, noms: ['', '', '', ''], ...ancien.voeu };
let s = ancien.partie?.s ?? null, gens = ancien.partie?.gens ?? [];
voeu.sons = level(voeu.sons); son.regler(voeu.sons);
// phase : 'pret' (on attend le doigt), 'robot', 'roule', 'verdict', 'compte', 'fini'.
let phase = 'fini', rond = null, scene = [], geste = null, robot = null, message = '', angle = 0, k = 1, dpr = 1;
const contreRobot = () => gens.some(g => g.robot), face = () => voeu.place === 'face' && !contreRobot();
// Vers où chacun est assis, en angle autour du plateau. Du même côté, tout le monde lance du bas.
const assis = i => gens[i]?.robot ? -Math.PI / 2 : !face() ? Math.PI / 2 : s.joueurs === 4 ? [1, 2, -1, 0][i] * Math.PI / 2 : [1, -1][i] * Math.PI / 2;
const nom = i => gens[i].robot ? 'Robot' : gens[i].nom || (s.joueurs === 4 ? `${BASES[camp(i)]} ${i < 2 ? 1 : 2}` : BASES[i]);
const equipe = c => s.joueurs === 4 ? gens[c].nom && gens[c + 2].nom ? `${gens[c].nom} et ${gens[c + 2].nom}` : `Les ${BASES[c].toLowerCase()}s` : nom(c);

// --- Les images des jetons ---
const IMAGES = Object.fromEntries(['jeton-0', 'jeton-1', 'lustre'].map(n => { const i = new Image(); i.onload = () => vivre(); i.src = new URL(`../img/${n}.webp`, import.meta.url); return [n, i]; }));
const ombre = document.createElement('canvas'); { ombre.width = ombre.height = 128; const c = ombre.getContext('2d'), g = c.createRadialGradient(64, 64, 30, 64, 64, 62); g.addColorStop(0, '#1a0b04b8'); g.addColorStop(.45, '#1a0b0460'); g.addColorStop(1, '#1a0b0400'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }
// Un jeton : e.taille et e.alpha servent aux animations ; e.noir l'assombrit quand il est tombé.
function peindre(p) {
  const t = p.taille ?? 1, al = p.alpha ?? 1, noir = p.noir ?? 0; if (al <= 0) return; const L = 48 * t;
  if (!noir) { ctx.globalAlpha = al; ctx.drawImage(ombre, p.x - 30 * t + 3, p.y - 30 * t + 5, 60 * t, 60 * t); }
  ctx.globalAlpha = al; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.drawImage(IMAGES[`jeton-${p.camp}`], -L / 2, -L / 2, L, L); ctx.restore(); ctx.drawImage(IMAGES.lustre, p.x - L / 2, p.y - L / 2, L, L);
  if (noir) { ctx.globalAlpha = al * noir; ctx.fillStyle = '#150a05'; ctx.beginPath(); ctx.arc(p.x, p.y, JETON * t, 0, 7); ctx.fill(); }
}
const textes = [];   // { x, y, t, c, taille, alpha, monte }
function ecrire(e) { ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, e.alpha)); ctx.translate(e.x, e.y); ctx.rotate(e.tourne ?? 0); ctx.scale(e.taille, e.taille); ctx.font = `800 ${e.gros}px "Alegreya Sans", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = e.gros * .24; ctx.strokeStyle = SOMBRES[e.c]; ctx.strokeText(e.t, 0, 2); ctx.fillStyle = '#fff'; ctx.fillText(e.t, 0, 2); ctx.restore(); }
function image() {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, toile.width, toile.height); const z = toile.width / TAILLE; ctx.setTransform(z, 0, 0, z, toile.width / 2, toile.height / 2);
  for (const p of scene) if (p.etat !== 'jeu') peindre(p); for (const p of scene) if (p.etat === 'jeu') peindre(p); if (rond) peindre(rond); for (const e of textes) ecrire(e); ctx.globalAlpha = 1;
}

// --- Le temps : une seule boucle, qui s'arrête quand plus rien ne bouge ---
let boucle = 0, avant = 0, reste = 0; const anims = new Set();
const doux = t => 1 - (1 - t) ** 3, elan = t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2, rebond = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
// f reçoit de 0 à 1 pendant « duree » ms. La promesse se tient à la fin.
const anime = (duree, f, retard = 0) => new Promise(fin => { anims.add({ t: -retard, duree, f, fin }); vivre(); });
const attendre = ms => anime(ms, () => {});
function vivre() { if (!boucle) { avant = performance.now(); boucle = requestAnimationFrame(tourner); } }
function tourner(t) {
  const dt = Math.min(50, Math.max(0, t - avant)); avant = t;
  if (phase === 'roule') { reste += dt / 1000; while (reste >= DT) { reste -= DT; if (!pas(scene, raconter)) { reste = 0; phase = 'verdict'; verdict(); break; } }
    son.frotter(phase === 'roule' ? Math.hypot(...scene.map(p => p.bouge && p.etat === 'jeu' ? Math.hypot(p.vx, p.vy) : 0)) : 0); }
  if (phase === 'robot' && robot && !fen.open) { const fin = performance.now() + 4; while (robot && performance.now() < fin) { const r = robot.next(); if (r.done) { robot = null; lancerRobot(r.value); } } }
  for (const a of [...anims]) { a.t += dt; if (a.t < 0) continue; a.f(Math.min(1, a.t / a.duree)); if (a.t >= a.duree) { anims.delete(a); a.fin(); } }
  image(); boucle = phase === 'roule' || phase === 'robot' && robot && !fen.open || anims.size || geste ? requestAnimationFrame(tourner) : 0;
}
// Les bruits, et la chute dans le trou ou dans la fosse.
function raconter(quoi, f, x, y) {
  son.choc(quoi, quoi === 'fosse' ? f * .8 : f); if (quoi !== 'trou') return;
  const p = scene.find(p => p.etat === 'trou' && !p.tombe); if (!p) return; p.tombe = true;
  anime(190, t => { const d = doux(t); p.x = x * (1 - d); p.y = y * (1 - d); p.taille = 1 - .1 * d; p.noir = .42 * d; }); anime(450, t => { p.alpha = 1 - t; }, 900); monter('20', 0, -46, p.camp, 54);
}
function monter(t, x, y, c, gros) { const e = { t, x, y, c, gros, taille: 0, alpha: 1, tourne: face() && !dansBas() ? Math.PI / 2 + assis(s.tour) + Math.PI : 0 }; if (e.tourne) { const a = e.tourne; [e.x, e.y] = [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; } textes.push(e); anime(260, u => { e.taille = rebond(u); }); anime(400, u => { e.alpha = 1 - u; }, 1000).then(() => textes.splice(textes.indexOf(e), 1)); }
const dansBas = () => Math.abs(ecart(assis(s.tour), Math.PI / 2)) < .1;

// --- Le déroulement ---
let partie = 0;   // change à chaque nouvelle partie : une animation de l'ancienne ne touche plus à rien
function debutTour() {
  phase = gens[s.tour].robot ? 'robot' : 'pret'; robot = null; geste = null; scene = s.jetons.map(p => ({ ...p })); const a = libre(s.jetons, assis(s.tour), assis(s.tour)), ici = partie, [x, y] = depart(a);
  rond = { camp: camp(s.tour), x, y, a: Math.random() * 6, etat: 'jeu', angle: a, alpha: 0 }; const r = rond;
  // Le jeton arrive du bord et se pose sur la ligne.
  anime(280, t => { r.alpha = Math.min(1, t * 2); r.taille = 1.25 - .25 * doux(t); if (!geste && phase !== 'roule') { const m = 1 + .2 * (1 - doux(t)); [r.x, r.y] = depart(r.angle); r.x *= m; r.y *= m; } });
  if (phase === 'robot') attendre(350).then(() => { if (ici === partie && phase === 'robot' && rond === r) { robot = reflechir(s, assis(s.tour), gens[s.tour].niveau); vivre(); } });
  garder(); ecran();
}
async function lancerRobot(coup) {
  const r = rond, ici = partie, a0 = r.angle, da = ecart(coup.a, a0), ok = () => ici === partie && rond === r;
  await anime(250 + 420 * Math.abs(da), t => { if (!ok()) return; r.angle = a0 + da * elan(t); [r.x, r.y] = depart(r.angle); });
  const [x, y] = depart(coup.a); await anime(260, t => { if (!ok()) return; const d = 13 * doux(t); r.x = x - Math.cos(coup.cap) * d; r.y = y - Math.sin(coup.cap) * d; }); await anime(55, t => { if (!ok()) return; const d = 13 * (1 - t); r.x = x - Math.cos(coup.cap) * d; r.y = y - Math.sin(coup.cap) * d; });
  if (ok()) partir(coup);
}
function partir(coup) {
  const p = lancer(camp(s.tour), coup); p.x = rond.x; p.y = rond.y; p.a = rond.a; p.w = (Math.random() - .5) * 4; scene = [p, ...s.jetons.map(q => ({ ...q }))]; rond = null; geste = null; reste = 0; phase = 'roule'; message = '';
  if (!gens[s.tour].robot && voeu.lances < 4) voeu.lances++; ecran(); vivre();
}
async function verdict() {
  const ici = partie, qui = s.tour, { faute, sortis, s: t } = apres(s, scene), autre = BASES[1 - camp(qui)].toLowerCase();
  message = faute === 'adverse' ? `Il fallait toucher un jeton ${autre}.` : faute === 'coeur' ? 'Le jeton devait finir dans le cercle du centre.' : ''; message &&= `${nom(qui)} : raté. ${message}`;
  // Les jetons qui sortent s'effacent, après un instant pour qu'on voie lesquels.
  const partent = sortis.filter(p => p.etat !== 'trou'); if (faute) ecran();
  if (partent.length) await anime(340, u => { for (const p of partent) { p.alpha = 1 - u; p.taille = (p.etat === 'fosse' ? 1 : 1 + .25 * u); } }, faute ? 520 : 120);
  if (ici !== partie) return; s = t; if (s.fini) return compte(); debutTour();
}
// La fin de la manche : chaque jeton montre sa valeur, puis le bilan.
async function compte() {
  const ici = partie; phase = 'compte'; rond = null; scene = s.jetons.map(p => ({ ...p })); garder(); ecran(); await attendre(450);
  const ordre = [...scene].sort((p, q) => p.camp - q.camp || valeur(q) - valeur(p)), vus = [];
  for (const p of ordre) { if (ici !== partie) return; const e = { t: valeur(p), x: p.x, y: p.y, c: p.camp, gros: 27, taille: 0, alpha: 1 }; textes.push(e); vus.push(e); son.choc('clac', 260); anime(240, u => { e.taille = rebond(u); }); await attendre(130); }
  await attendre(900); await anime(200, u => { for (const e of vus) e.alpha = 1 - u; }); for (const e of vus) if (textes.includes(e)) textes.splice(textes.indexOf(e), 1); if (ici !== partie) return;
  const r = compter(s); s = r.s; phase = 'fini'; if (s.gagnant === null) { const fait = s; s = suivante(s); garder(); s = fait; } else garder(); ecran(); bilan(r);
}

// --- Les espaces des joueurs ---
function ranger() {
  const { clientWidth: L, clientHeight: H } = document.querySelector('main'), couche = L > H, jeu = $('jeu'), f = s ? face() : voeu.place === 'face' && voeu.mode !== 'robot';
  angle = f && couche ? -90 : 0; const cote = couche && !f, long = Math.max(L, H), court = Math.min(L, H), b = Math.floor(Math.min(court - 8, long - 2 * (long < 950 ? 128 : 142)));
  jeu.className = `${f ? 'face' : ''} ${cote ? 'cote' : ''} ${court < 560 ? 'petit' : ''}`;
  Object.assign(jeu.style, { width: `${cote ? long : court}px`, height: `${cote ? court : long}px`, transform: `translate(-50%, -50%) rotate(${angle}deg)` }); jeu.style.setProperty('--cote', `${b}px`);
  k = b / TAILLE; dpr = Math.min(2, devicePixelRatio || 1); const px = Math.round(b * dpr); if (toile.width !== px) toile.width = toile.height = px; ecran(); vivre();
}
const ronds = (i, n = PAR_JOUEUR[s.joueurs]) => `<div class="reste" role="img" aria-label="${s.reste[i]} jetons à lancer">${Array.from({ length: n }, (_, j) => `<i class="${j >= s.reste[i] - (i === s.tour && phase === 'roule' ? 1 : 0) ? 'pris' : ''}"></i>`).join('')}</div>`;
function consigne(i) {
  if (phase === 'compte' || phase === 'fini') return 'On compte les points.'; if (message) return message; if (i !== s.tour) return gens[s.tour].robot ? 'Le robot vise…' : `C’est le tour de ${nom(s.tour)}.`; if (phase !== 'pret') return gens[i].robot ? 'Le robot vise…' : '';
  return adversaires(s, camp(i)) ? `À toi ! Touche un jeton ${BASES[1 - camp(i)].toLowerCase()}.` : 'À toi ! Vise le centre.';
}
function ecran() {
  if (!s) return; const quatre = s.joueurs === 4, f = face(), enJeu = phase !== 'fini' && phase !== 'compte';
  // Qui lit chaque espace : à quatre face à face, les deux du même camp sont aux bouts ; les deux autres ont un coin du plateau.
  const qui = [0, 1].map(e => !quatre ? e : f ? e * 2 : camp(s.tour) === e ? s.tour : (s.tour + 1) % 4);
  const pts = `<div class="pointage">${s.but ? '<i></i><small>Total</small><small>Manche</small>' : ''}${[0, 1].map(c => `<i style="background:${COULEURS[c]}"></i><b>${s.but ? s.total[c] : points(s, c)}</b><span>${s.but ? `+ ${phase === 'fini' ? 0 : points(s, c)}` : 'points'}</span>`).join('')}</div>`;
  qui.forEach((i, e) => { const el = $(`espace${e}`), tour = enJeu && i === s.tour; el.className = `espace ${tour ? 'tour' : ''}`; el.style.cssText = `--c:${COULEURS[camp(i)]};--s:${SOMBRES[camp(i)]}`; el.innerHTML = `<div class="mots"><h2><i></i><u>${esc(nom(i))}</u></h2><p ${tour ? 'aria-live="polite"' : ''}>${esc(consigne(i))}</p>${ronds(i)}</div>${pts}`; });
  for (const i of [1, 3]) { const el = $(`coin${i}`), la = quatre && f; el.className = `coin ${la && enJeu && i === s.tour ? 'tour' : ''}`; el.style.cssText = `--c:${COULEURS[1]};--s:${SOMBRES[1]}`; el.innerHTML = la ? `<u>${esc(nom(i))}</u>${ronds(i)}` : ''; }
  guider();
}
// La ligne de départ s'allume devant la personne qui joue, et une flèche montre le geste les premières fois.
function guider() {
  const pret = phase === 'pret' && rond, f = $('fleche'); $('guide').style.display = pret ? '' : 'none'; f.hidden = !pret || voeu.lances >= 4 || !!geste; if (!pret) return;
  const m = assis(s.tour), p = t => `${(L5 * Math.cos(m + t)).toFixed(1)} ${(L5 * Math.sin(m + t)).toFixed(1)}`; f.style.transform = `rotate(${rond.angle * 180 / Math.PI - 90}deg)`;
  $('guide').innerHTML = `<path stroke="${COULEURS[camp(s.tour)]}" d="M${p(-QUART + .02)}A${L5} ${L5} 0 0 1 ${p(QUART - .02)}"/>`;
}

// --- Le doigt ---
const ici = e => { const r = table.getBoundingClientRect(), a = -angle * Math.PI / 180, x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; return [(x * Math.cos(a) - y * Math.sin(a)) / k, (x * Math.sin(a) + y * Math.cos(a)) / k]; };
const gain = () => Math.min(1, k / .8) * voeu.force;   // sur un petit écran, le doigt traverse plus d'unités : la force reste celle du geste
const placer = () => { if (!geste || !rond) return; rond.angle = geste.a; rond.x = geste.x; rond.y = geste.y; };
table.addEventListener('pointerdown', e => {
  if (phase !== 'pret' || geste || e.button > 0 || fen.open) return; const [x, y] = ici(e), g = saisir(x, y, e.timeStamp, rond.angle, assis(s.tour), s.jetons); if (!g) return;
  // Un toucher ailleurs sur la ligne y fait glisser le jeton.
  g.id = e.pointerId; geste = g; const r = rond, x0 = r.x, y0 = r.y; if (Math.hypot(g.x - x0, g.y - y0) > 8) { const a0 = r.angle, da = ecart(g.a, a0); anime(120, t => { if (rond === r && !g.bouge) { r.angle = a0 + da * doux(t); [r.x, r.y] = depart(r.angle); } }); } else placer();
  try { table.setPointerCapture(e.pointerId); } catch {} guider(); vivre();
});
table.addEventListener('pointermove', e => {
  if (e.pointerId !== geste?.id) return; const tous = e.getCoalescedEvents?.() ?? []; geste.bouge = true;
  for (const m of tous.length ? tous : [e]) { const c = suivre(geste, ...ici(m), m.timeStamp || e.timeStamp, gain()); if (c) { placer(); return partir({ a: geste.a, ...c }); } } placer();
});
addEventListener('pointerup', e => { if (e.pointerId !== geste?.id) return; const g = geste, c = lacher(g, ...ici(e), e.timeStamp, gain()); placer(); if (c) return partir({ a: g.a, ...c }); reposer(g); });
addEventListener('pointercancel', e => { if (e.pointerId === geste?.id) reposer(geste); });
// Trop doux pour partir : le jeton revient sur la ligne.
function reposer(g) { geste = null; const r = rond; if (!r) return; const [x, y] = depart(g.a), x0 = r.x, y0 = r.y; r.angle = g.a; if (g.bouge) anime(180, t => { if (rond === r && !geste) { r.x = x0 + (x - x0) * doux(t); r.y = y0 + (y - y0) * doux(t); } }); guider(); }
$('jeu').addEventListener('touchmove', e => e.preventDefault(), { passive: false });

// --- Les fenêtres ---
function ouvrir(html, agir, fermable = true) { fen.innerHTML = html; fen.dataset.fermable = fermable ? 'oui' : ''; fen.onclick = e => { const b = e.target.closest('[data-do]'); if (b) agir(b.dataset); }; if (!fen.open) fen.showModal(); fen.scrollTop = 0; }
const fermer = () => { fen.close(); vivre(); };
fen.addEventListener('cancel', e => { e.preventDefault(); if (fen.dataset.fermable) fermer(); });
const noter = () => fen.querySelectorAll('input').forEach(i => { voeu.noms[i.dataset.qui] = i.value.trim(); });
const choix = (cle, liste) => `<div class="rang">${liste.map(([v, t]) => `<button data-do="choix" data-cle="${cle}" data-v="${v}" aria-pressed="${String(voeu[cle]) === String(v)}">${t}</button>`).join('')}</div>`;
const choisi = d => { voeu[d.cle] = ['but', 'force', 'sons'].includes(d.cle) ? +d.v : d.v; if (d.cle === 'sons') { son.regler(voeu.sons); son.choc('clac', 1000); } garder(); };
function debut() {
  const reprise = s && s.gagnant === null, places = voeu.mode === '4' ? [0, 1, 2, 3] : voeu.mode === '2' ? [0, 1] : [0];
  ouvrir(`<h2>Crokinole</h2>${reprise ? '<button class="gros" data-do="reprendre">Reprendre la partie</button>' : ''}
    ${choix('mode', [['2', 'À deux'], ['4', 'À quatre'], ['robot', 'Contre un robot']])}
    <div class="sieges">${places.map(i => `<div class="siege" style="--c:${COULEURS[i % 2]}"><input data-qui="${i}" maxlength="12" placeholder="${BASES[i % 2]}${voeu.mode === '4' ? ` ${i < 2 ? 1 : 2}` : ''}" aria-label="Nom du joueur ${i + 1}" value="${esc(voeu.noms[i])}"></div>`).join('')}</div>
    ${voeu.mode === 'robot' ? choix('niveau', [['facile', 'Facile'], ['normal', 'Normal'], ['difficile', 'Difficile']]) : choix('place', [['face', voeu.mode === '4' ? 'Autour de la tablette' : 'Face à face'], ['cote', 'Du même côté']])}
    ${choix('but', [[0, 'Une manche'], [50, 'Jusqu’à 50'], [100, 'Jusqu’à 100']])}
    <button class="gros" data-do="jouer">${reprise ? 'Nouvelle partie' : 'Commencer'}</button>
    <div class="rang"><button data-do="regles">Règles</button><a class="lien" href="../">← Jeux de société</a></div><p class="fin" id="kept">${offline.line()}</p>`, d => {
    noter(); if (d.do === 'reprendre') return reprendre(); if (d.do === 'regles') return regles(debut); if (d.do === 'jouer') return commencer(); choisi(d); debut();
  }, false);
}
function table0() { partie++; son.frotter(0); anims.clear(); textes.length = 0; message = ''; robot = null; geste = null; }
function commencer(premier = Math.floor(Math.random() * 2)) { gens = (voeu.mode === '4' ? [0, 1, 2, 3] : [0, 1]).map(i => ({ nom: voeu.noms[i], ...(voeu.mode === 'robot' && i === 1 ? { nom: '', robot: true, niveau: voeu.niveau } : {}) })); s = nouvelle({ joueurs: gens.length, but: voeu.but, premier }); table0(); fermer(); debutTour(); ranger(); }
// La partie gardée reprend au début du coup. Si le tour était déjà lancé derrière la fenêtre, il continue.
function reprendre() { fermer(); if (phase === 'fini') { table0(); ranger(); if (s.fini) compte(); else debutTour(); } }
const regles = retour => ouvrir(`<h2>Règles</h2><p>Lance tes jetons vers le centre, et chasse ceux de l’autre.</p><ul>
  <li>Glisse le jeton le long de la ligne pour le placer. Pousse-le d’un coup de doigt vers le centre pour le lancer : plus tu vas vite, plus il va loin.</li>
  <li>S’il y a un jeton de l’autre couleur sur le plateau, tu dois en toucher un, directement ou avec un autre de tes jetons. Sinon, ton jeton est retiré, avec ceux de ta couleur qu’il a touchés.</li>
  <li>S’il n’y en a pas, ton jeton doit finir dans le cercle du centre, ou toucher sa ligne.</li>
  <li>Dans le trou, un jeton vaut 20 points tout de suite. À la fin de la manche, les autres valent 15, 10 ou 5. Sur une ligne, c’est la plus petite valeur qui compte.</li>
  <li>Un jeton qui touche la ligne du bord est retiré.</li>
  <li>La personne qui a le plus de points gagne la différence. L’autre commence la manche suivante.</li>
  <li>Chacun a ${PAR_JOUEUR[2]} jetons. À quatre, on joue en deux équipes, avec ${PAR_JOUEUR[4]} jetons chacun.</li></ul><button class="gros" data-do="ok">Compris</button>`, retour);
const menu = () => ouvrir(`<h2>Menu</h2><button class="gros" data-do="fermer">Continuer</button><p class="etiq">Force des lancers</p>${choix('force', [[.8, 'Douce'], [1, 'Normale'], [1.25, 'Forte']])}<p class="etiq">Sons</p>${choix('sons', STEPS.map(v => [v, `${v} %`]))}<button data-do="debut" style="width:100%">Nouvelle partie</button><div class="rang"><button data-do="regles">Règles</button><a class="lien" href="../">← Jeux de société</a></div>`, d => { if (d.do === 'debut') return debut(); if (d.do === 'regles') return regles(menu); if (d.do === 'choix') { choisi(d); return menu(); } fermer(); });
let dernier = null;
function bilan(r) {
  dernier = r; const g = r.ecart > 0 ? 0 : 1, fin = s.gagnant !== null;
  const titre = fin ? s.gagnant === 2 ? 'Égalité !' : `${esc(equipe(s.gagnant))} ${s.joueurs === 4 ? 'gagnent' : 'gagne'} !` : r.ecart ? `${esc(equipe(g))} : + ${Math.abs(r.ecart)}` : 'Manche égale';
  ouvrir(`<h2>${titre}</h2><div class="bilan">${[0, 1].map(c => `<div style="--s:${SOMBRES[c]}">${esc(equipe(c))}<b>${s.but ? s.total[c] : r.points[c]}</b><small>${s.but ? `${r.points[c]} dans cette manche` : 'points'}${s.vingts[c] ? `, ${s.vingts[c]} dans le trou` : ''}</small></div>`).join('')}</div>${s.but && !fin ? `<p>Il faut ${s.but} points pour gagner.</p>` : ''}
    <button class="gros" data-do="${fin ? 'encore' : 'suite'}">${fin ? 'Rejouer' : 'Manche suivante'}</button><div class="rang"><button data-do="debut">Changer la partie</button><button data-do="voir">Voir le plateau</button></div>`, d => {
    if (d.do === 'suite') { s = suivante(s); table0(); fermer(); debutTour(); } else if (d.do === 'encore') commencer((s.premier + 1) % 2); else if (d.do === 'debut') debut(); else fermer(); }, false);
}
$('menu').onclick = () => phase === 'fini' && dernier?.s === s ? bilan(dernier) : s ? menu() : debut();
$('plein').innerHTML = ICON;
addEventListener('resize', ranger); document.fonts?.load('800 30px "Alegreya Sans"').catch(() => {}); ranger(); debut();
offline.init(() => { const p = $('kept'); if (p) p.textContent = offline.line(); });
if (['localhost', '127.0.0.1'].includes(location.hostname)) globalThis.essai = { etat: () => ({ phase, s, rond, scene }), mettre: t => { s = { ...s, ...t }; table0(); debutTour(); } };   // pour les essais sur un ordinateur
