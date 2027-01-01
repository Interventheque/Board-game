// L'iPad à plat sur la table : la carte, les trains et les cartes à piger. Il ne reçoit aucune main et aucun trajet.
import * as G from './regles.js';
import * as P from './plateau.js';
import { dessiner, planche, CHUTE, POSE } from './wagons.js';
import { badge, echappe, JOUEUR } from './dessins.js';
import * as R from './parcours.js';
import { jouerSon, reveiller, volumeSon, reglerSon, volumeMusique, reglerMusique, volumeFamille, reglerFamille, FAMILLES, enPartie } from './sons.js';
import { STEPS } from '../../js/volume.js';
import { montrerGuide } from './guide.js';
import { teindre } from './teinte.js';
import { ouvrir, fermer, ouverte, montrerRegles, MESSAGES, FERMER } from './aide.js';
import { adresse, eveille } from './liaison.js';
import { qr } from '../../js/qr.js';
import { offered, enter } from '../../js/fullscreen.js';

const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches, NIVEAU = { facile: 'facile', moyen: 'moyen', difficile: 'difficile' };
// Un seul rythme pour tout : TEMPS est le temps d'un wagon. Une carte en prend trois, une annonce une douzaine.
const TEMPS = 165;
let vite = false; try { vite = localStorage.getItem('trains-vite') === 'oui'; } catch {}

export class Table {
  constructor(racine, quitter) {
    Object.assign(this, { racine, quitter, v: null, places: [], cotes: null, absents: [], choix: null, carte: null, avis: '', mot: '', quart: 0, fixe: null, file: [], occupe: false, presse: false, coups: 0, enLigne: false, pos: [], roule: new Map(), ouvert: -1, compte: null, compteDe: -1, sauts: new Set() });
    racine.className = 'table'; teindre('#fbf3df');
    racine.innerHTML = '<div class="plan"><svg class="fond"></svg><svg class="bas"></svg><canvas></canvas><svg class="haut"></svg><svg class="locos"></svg><div class="vol"></div><div class="sieges" hidden></div></div>';
    const $ = s => racine.querySelector(s); Object.assign(this, { plan: $('.plan'), fond: $('.fond'), bas: $('.bas'), toile: $('canvas'), haut: $('.haut'), locos: $('.locos'), vol: $('.vol'), sieges: $('.sieges') });
    this.ctx = this.toile.getContext('2d');
    this.taille = () => { this.mesurer(); this.tout(); }; addEventListener('resize', this.taille);
    let bas = null;
    this.plan.addEventListener('pointerdown', e => { reveiller(); eveille(); bas = e.isPrimary && !(e.pointerType === 'touch' && Math.max(e.width, e.height) > 80) ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; });
    this.plan.addEventListener('pointerup', e => { if (!bas || Math.hypot(e.clientX - bas.x, e.clientY - bas.y) > 16 || performance.now() - bas.t > 800 || e.target.closest('.sieges')) return; bas = null; this.toucher(...this.point(e)); });
    // Plein écran : Safari le permet seulement pendant un vrai clic, qui suit le toucher.
    this.plan.addEventListener('click', e => { if (!this.solo && this.v && !ouverte() && offered() && this.dansPlein(...this.point(e))) enter(); });
    this.mesurer();
  }
  dansPlein(x, y) { const r = P.disposition(this.g, false).plein; return x > r.x - 3 && x < r.x + r.w + 3 && y > r.y - 5 && y < r.y + r.h + 5; }
  pleinChange() { if (this.v && !this.mort) this.dessus(); }
  detruire() { removeEventListener('resize', this.taille); this.mort = true; enPartie(false); }
  mesurer() {
    const [W, H] = this.cadre();
    this.g = P.geometrie(W, H); const s = this.plan.style; s.width = W + 'px'; s.height = H + 'px'; s.transform = this.debout ? `translateX(${innerWidth}px) rotate(90deg)` : '';
    for (const x of [this.fond, this.bas, this.haut, this.locos]) { x.setAttribute('viewBox', `0 0 ${W} ${H}`); x.setAttribute('width', W); x.setAttribute('height', H); }
    this.zoom = Math.min(2, devicePixelRatio || 1); this.toile.width = W * this.zoom; this.toile.height = H * this.zoom; this.toile.style.width = W + 'px'; this.toile.style.height = H + 'px';
    const g = this.g; this.fond.innerHTML = `<g transform="scale(${g.k}) translate(${-g.X0} ${-g.Y0})"><image x="-150" y="-30" width="1670" height="1084" href="img/fond.webp" preserveAspectRatio="none"/></g>${P.bareme(g)}${R.voie(g)}`;
  }
  // La place de la carte : tout l'écran, tournée quand l'iPad est debout.
  cadre() { const w = innerWidth, h = innerHeight; this.debout = h > w; return this.debout ? [h, w] : [w, h]; }
  point(e) { const [x, y] = [e.clientX, e.clientY]; return this.debout ? [y, innerWidth - x] : [x, y]; }

  // ---------- messages du serveur
  recevoir(m) {
    if (m.t === 'etat') {
      this.places = m.seats; this.cotes = m.cotes ?? this.cotes; this.file = []; this.coups = m.seq; this.choix = this.carte = null; this.code = m.code;
      if (!m.state) return this.salon();
      // Une reconnexion pendant le calcul des points, ou après : l'écran continue où il était.
      if (m.state.phase === 'fin' && (this.compte || this.montree)) { if (this.montree && !m.devoile) this.liaison.dire({ t: 'devoile' }); return; }
      this.arreterCompte(); const debut = !this.v; this.v = m.state; enPartie(true); this.sieges.hidden = true; if (ouverte() && this.attente) { this.attente = false; fermer(); }
      if (this.v.phase !== 'fin') this.montree = false; this.pos = this.v.J.map((x, j) => this.v.score && m.devoile ? this.v.score.J[j].total : x.pts); this.ligne = null; this.mesurerLignes();
      this.orienter(); this.tout(); this.sonne = this.v.phase === 'jeu' ? this.v.tour : -1; if (this.v.phase === 'fin') { if (m.devoile) this.resultat(); else if (!this.occupe) this.compter(); } else if (debut && !this.v.coups) this.distribuer(); return;
    }
    if (m.t === 'coups') { this.file.push(...m.steps); return this.derouler(); }
    if (m.t === 'presents') { this.absents = m.absents; this.places = m.seats; if (this.v) this.dessus(); return; }
    if (m.t === 'vise') { if (this.occupe) return; this.choix = m.i >= 0 ? [m.i, m.k] : null; this.carte = m.carte; this.tout(); return; }
    if (m.t === 'place') { if (m.key) this.codeRetour(m.side, m.key); else if (ouverte() && this.codePour === m.side) fermer(); return; }
    if (m.t === 'refus') return this.dire(MESSAGES[m.code] ?? 'Ce coup n’est pas possible.');
  }
  connexion(oui) { this.enLigne = oui; if (this.v && !this.compte) { this.avis = oui ? '' : 'Connexion perdue, on réessaie…'; this.dessus(); } }

  // ---------- dessin
  personne(j) { const p = this.places[j]; return p?.genre === 'joueur' && !p.relais; }
  orienter() {
    const v = this.v; if (this.fixe !== null) { this.quart = this.fixe; } else if (v.phase === 'jeu' && this.personne(v.tour)) this.quart = this.cotes[v.tour];
    for (let j = 0; j < v.nb; j++) { const im = planche(j, this.quart); if (!im.prete && !im.suivie) { im.suivie = true; im.fin.then(() => this.v && !this.mort && this.trains()); } }
  }
  tout() { if (!this.v) { this.bas.innerHTML = P.voies(null, this.g, 0); this.haut.innerHTML = P.gares(this.g, 0); return; } this.bas.innerHTML = (this.ligne ? P.eclairer(this.g, this.ligne) : '') + P.voies(this.v, this.g, this.quart, this.choix); this.trains(); this.dessus(); }
  trains(pose) { dessiner(this.ctx, this.v, this.g, this.quart, this.zoom, pose); }
  dessus() {
    const v = this.v, p = v.phase === 'jeu' ? this.places[v.tour] : null, moi = this.personne(v.tour);
    const mot = this.mot || (v.phase === 'choix' ? '' : !p ? '' : !moi ? '' : this.absents[v.tour] ? 'Téléphone absent : touchez ici' : v.pige ? 'Encore une carte' : v.J[v.tour].no ? 'Choisissez vos trajets sur votre téléphone' : this.carte !== null ? 'Touchez-la encore pour la prendre' : this.choix ? '' : this.coups < 60 && v.coups < v.nb * 3 ? 'À vous : touchez une carte ou une voie' : 'À vous');
    const villes = this.choix ? [G.LIAISONS[this.choix[0]].a, G.LIAISONS[this.choix[0]].b] : [];
    this.haut.innerHTML = (this.trajet ? P.lignes(this.g, [this.trajet]) : '') + P.gares(this.g, this.quart, this.trajet ? [this.trajet.a, this.trajet.b] : villes) + P.interfaceTable(v, this.places, this.g, { cotes: this.cotes, quart: this.quart, choix: this.choix, carte: this.carte, bulle: this.choix && [P.motVoie(this.choix[0]), 'À confirmer sur le téléphone'], avisHaut: !this.avis, avis: this.avis || this.note || (v.phase === 'choix' ? 'Choisissez vos trajets sur vos téléphones' : ''), mot, absents: this.absents, ouvert: this.ouvert, longue: this.longue, compte: this.compteDe, pts: v.phase === 'fin' ? this.pos : null, plein: offered() }); this.placer();
  }
  dire(t, ms = 2200) { this.mot = t; this.dessus(); clearTimeout(this.motFin); this.motFin = setTimeout(() => { this.mot = ''; if (this.v && !this.mort) this.dessus(); }, ms); }
  async annoncer(t, ms = TEMPS * 14) { this.avis = t; this.dessus(); await this.pause(ms * (vite ? .6 : 1)); this.avis = ''; }
  // Attendre et animer, en laissant un toucher passer à la suite.
  pause(ms) { return new Promise(ok => { const fin = () => { clearTimeout(t); this.sauts.delete(fin); ok(); }, t = setTimeout(fin, ms); this.sauts.add(fin); }); }
  async animer(e, cles, o) { let x; try { x = e.animate(cles, o); } catch { return; } const fin = () => { try { x.finish(); } catch {} }; this.sauts.add(fin); try { await x.finished; } catch {} this.sauts.delete(fin); }
  passer() { const t = performance.now(); this.presse = this.compte && t - (this.tape ?? -1e4) < 500 ? 2 : true; this.tape = t; for (const f of [...this.sauts]) f(); }   // à la fin, deux touchers de suite passent tout

  // ---------- les coups, un à la fois, assez lentement pour les suivre
  async derouler() {
    if (this.occupe) return; this.occupe = true;
    while (this.file.length && !this.mort) { const e = this.file.shift(); try { await this.montrer(e); } catch (x) { console.error(x); } if (e.seq < this.coups) continue; this.v = e.state; this.coups = e.seq; this.choix = this.carte = null; this.orienter(); this.tout(); }
    this.occupe = this.presse = false; if (this.v?.phase === 'jeu' && !this.mort) { if (this.sonne !== this.v.tour && this.personne(this.v.tour) && this.v.fin !== this.v.nb) jouerSon('tour'); this.sonne = this.v.tour; }
    if (this.v?.phase === 'fin' && !this.montree && !this.mort) await this.compter();
  }
  allure() { return (this.presse || this.file.length > 14 ? .25 : 1) * (vite ? .5 : 1); }
  async montrer(e) {
    const a = this.allure(), D = P.disposition(this.g, this.cotes.includes(2)); this.mot = ''; if (e.ev.some(x => x.t === 'voie')) this.ramasser();
    if (e.robot) await this.pause(TEMPS * 2.5 * a);
    for (const x of e.ev) {
      if (x.t === 'pige') {
        const de = x.k < 0 ? D.paquet : D.cartes[x.k], mienne = this.solo && !x.j; jouerSon('glisse');
        if (x.k >= 0) { this.v = { ...this.v, table: this.v.table.map((c, k) => k === x.k ? null : c) }; this.carte = null; this.dessus(); }
        // Du paquet, la carte part à l'envers et se retourne seulement devant la personne seule. Une carte visible se retourne en entrant dans la main.
        const vol = this.voler(x.k < 0 ? 'dos' : P.nomCarte(x.c), de, x.j, TEMPS * 3.2 * a, { puis: x.k < 0 ? mienne ? P.nomCarte(x.c) : null : mienne ? null : 'dos' });
        if (x.k >= 0 && !e.ev.some(y => y.t === 'changees') && e.state.table[x.k] !== null) { await this.pause(TEMPS * 1.4 * a); await Promise.all([vol, this.servir(x.k, e.state.table[x.k], a)]); } else await vol;
      } else if (x.t === 'voie') {
        this.choix = null; const voie = this.v.voie.map((z, i) => i === x.i ? z.map((w, k) => k === x.k ? x.j : w) : z); this.v = { ...this.v, voie };
        await planche(x.j, this.quart).fin; this.bas.innerHTML = P.voies(this.v, this.g, this.quart); this.dessus(); this.lancer(x, a); await this.pause(TEMPS * 1.6 * a); await this.poser(x.i, x.k, x.n, a); this.points(x, a); this.mesurerLignes(x); this.rouler(x.j, (this.pos[x.j] ?? 0) + x.pts, a);   // elle roule pendant que la suite se joue
      } else if (x.t === 'garde' && this.v.phase === 'jeu') { jouerSon('tourne'); await this.voler('dos-trajet', D.trajets, x.j, TEMPS * 3.2 * a); }
      else if (x.t === 'debut') await this.commencer(x.j);
      else if (x.t === 'changees') { await this.annoncer('Trois locomotives : on change les cartes', TEMPS * 9 * Math.max(a, .5)); await this.etaler(e.state.table, a); }
      else if (x.t === 'melange') jouerSon('melange');
      else if (x.t === 'dernier') { const w = e.state.J[x.j].w, moi = this.solo && !x.j, nom = echappe(this.places[x.j].nom); jouerSon('cloche'); await this.affiche(x.j, 'Dernier tour !', `${w ? `Il ${moi ? 'vous ' : ''}reste ${w} wagon${w > 1 ? 's' : ''}${moi ? '' : ` à ${nom}`}` : `${moi ? 'Vous n’avez' : `${nom} n’a`} plus de wagons`}. Chacun joue encore une fois${moi ? ', vous aussi' : ''}.`, this.quart, TEMPS * 19); }
    }
  }
  // Où va une carte prise par ce joueur.
  cible(j) { return P.disposition(this.g, this.cotes.includes(2)).cotes[this.cotes[j]]; }
  // « X commence ! » en grand, tourné vers ce joueur.
  async commencer(j) { jouerSon('sifflet'); await this.affiche(j, this.solo && !j ? 'Vous commencez !' : `${echappe(this.places[j].nom)} commence !`, '', this.quartDe(j), TEMPS * 14); }
  async affiche(j, titre, sous, quart, ms) {
    const e = document.createElement('div'); e.className = 'commence'; e.innerHTML = `<div>${badge(j, 110)}<b>${titre}</b>${sous ? `<p>${sous}</p>` : ''}</div>`; e.style.setProperty('--tour', quart * 90 + 'deg');
    this.plan.append(e); await this.pause(ms * (vite ? .6 : 1)); if (!calme()) await this.animer(e, [{ opacity: 1 }, { opacity: 0 }], { duration: TEMPS }); e.remove();
  }
  quartDe(j) { return this.fixe ?? (this.personne(j) ? this.cotes[j] : this.quart); }
  // Une carte à deux faces, posée sur la table.
  volante(nom, autre, r) {
    const e = document.createElement('div'); e.className = 'volante'; Object.assign(e.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
    for (const [n, c] of [[nom, 'dessus'], [autre, 'dessous']]) if (n) { const im = new Image(); im.src = `img/carte-${n}.webp`; im.className = c; e.append(im); } this.vol.append(e); return e;
  }
  // Une carte glisse jusque chez un joueur. puis : ce qu'elle montre en se retournant en chemin.
  async voler(nom, de, j, ms, { puis = null } = {}) {
    if (calme()) return this.pause(ms * .5); const a = this.cible(j, puis && puis !== 'dos' ? puis : nom), e = this.volante(nom, puis, de), dx = a.x - de.x - de.w / 2, dy = a.y - de.y - de.h / 2, f = puis ? 180 : 0;
    const pas = (x, y, r, s, tour) => `translate(${x}px, ${y}px) rotate(${r}deg) scale(${s}) perspective(900px) rotateY(${tour}deg)`;
    await this.animer(e, [{ transform: pas(0, 0, 0, 1, 0) }, { transform: pas(dx * .08, dy * .08 + 10, a.r * .1, 1.14, 0), offset: .18 }, { transform: pas(dx * .62, dy * .62 + 12, a.r * .7, 1.2, f * .55), offset: .6 }, { transform: pas(dx * .93, dy * .93, a.r, .72, f), opacity: 1, offset: .88 }, { transform: pas(dx, dy, a.r, .5, f), opacity: 0 }], { duration: ms, easing: 'cubic-bezier(.35,.05,.35,1)' }); e.remove();
  }
  // Une nouvelle carte sort du paquet et se retourne à sa place dans la rangée.
  async servir(k, c, a, delai = 0) {
    const D = P.disposition(this.g, !this.solo && this.cotes.includes(2)), de = D.paquet, r = D.cartes[k], mettre = () => { this.v = { ...this.v, table: this.v.table.map((x, q) => q === k ? c : x) }; if (!this.mort) this.dessus(); }; if (calme()) return mettre();
    const e = this.volante('dos', P.nomCarte(c), de), dx = r.x - de.x, dy = r.y - de.y, pas = (q, s, tour) => `translate(${dx * q}px, ${dy * q + (s - 1) * 60}px) scale(${s}) perspective(900px) rotateY(${tour}deg)`; if (delai) e.style.opacity = 0;
    if (delai) { await this.pause(delai * a); e.style.opacity = 1; } jouerSon('tourne', { fort: delai || k ? .7 : .9 });
    await this.animer(e, [{ transform: pas(0, 1, 0) }, { transform: pas(.35, 1.13, 0), offset: .35 }, { transform: pas(.85, 1.1, 130), offset: .75 }, { transform: pas(1, 1, 180) }], { duration: TEMPS * 2.6 * a, easing: 'cubic-bezier(.3,.1,.3,1)' }); mettre(); e.remove();
  }
  async etaler(cartes, a) { this.v = { ...this.v, table: cartes.map(() => null) }; this.dessus(); jouerSon('melange'); await Promise.all(cartes.map((c, k) => c === null ? 0 : this.servir(k, c, a, k * TEMPS * .8))); }
  // Au départ, on mélange et on étale les cinq cartes.
  async distribuer() { if (this.occupe) return; this.occupe = true; const v = this.v; try { await this.etaler(v.table, this.allure()); } catch (x) { console.error(x); } this.v = v; this.occupe = this.presse = false; if (!this.mort) { this.tout(); this.derouler(); } }
  poser(i, k, n, a) {
    if (calme()) { this.trains(); jouerSon('toc'); return this.pause(TEMPS * 2 * a); }
    return new Promise(ok => {
      const t0 = performance.now(), pas = TEMPS * a; let sons = 0, saut = false; const passe = () => { saut = true; }; this.sauts.add(passe);
      const tic = t => {
        const x = saut ? n + 2 : (t - t0) / pas; if (sons < n && x > sons + CHUTE) { sons = saut ? n : sons + 1; jouerSon('toc', { rapide: sons === 1 ? .9 : 1 }); } if (this.mort) return ok(); this.trains({ i, k, t: x });
        if (x < n - 1 + POSE) return requestAnimationFrame(tic); this.sauts.delete(passe); if (n > 3) jouerSon('accroche', { fort: .7 }); ok();
      }; requestAnimationFrame(tic);
    });
  }
  // L'endroit libre de la carte le plus près de ce joueur, qui ne cache aucun des points gardés.
  libre(garde, l, h, de, zones = P.LIBRES) {
    const g = this.g, [large, haut] = this.quart % 2 ? [h, l] : [l, h], ecart = ([x, y]) => Math.min(...garde.map(([u, w]) => Math.hypot(Math.max(0, Math.abs(u - x) - large / 2), Math.max(0, Math.abs(w - y) - haut / 2)))), Z = zones.map(([x, y]) => P.versEcran(g, x, y)).filter(([x, y]) => x > large / 2 + 30 && x < g.W - large / 2 - 30 && y > haut / 2 + 30 && y < g.H - haut / 2 - 30), loin = Z.filter(z => ecart(z) > 46);
    return (loin.length ? loin : Z.length ? Z : zones.map(([x, y]) => P.versEcran(g, x, y))).reduce((m, z) => { const note = loin.length ? -Math.hypot(z[0] - de.x, z[1] - de.y) : ecart(z); return !m || note > m.note ? { z, note } : m; }, null).z;
  }
  // Les cartes payées, lancées sur la table depuis la place du joueur, puis ramassées vers le paquet. Elles tombent là où elles ne cachent
  // ni la voie, ni ses villes, ni la locomotive qui avance.
  lancer({ i, k, j, n, q, l, pts }, a) {
    if (q === undefined) return; const g = this.g, L = G.LIAISONS[i], noms = [...Array(n - l).fill(q), ...Array(l).fill(G.LOCO)].map(P.nomCarte), cw = Math.round(86 * Math.max(.8, g.k)), ch = Math.round(cw * .7), pas = Math.min(cw * .52, 250 / n), large = cw + pas * (n - 1);
    const de = this.cible(j), garde = [...P.cases(i, k).map(c => P.versEcran(g, c[0], c[1])), ...[L.a, L.b].map(c => P.ville(g, c)), ...[0, .5, 1].map(f => { const p = R.place(g, this.pos[j] + pts * f); return [p.x, p.y]; })];
    const [zx, zy] = this.libre(garde, large, ch, de), tour = this.quart * 90, ang = tour * Math.PI / 180, doux = calme();
    const lot = { E: [], fini: false }; lot.E = noms.map((nom, s) => {
      const im = new Image(), u = (s - (n - 1) / 2) * pas, d = ((i * 7 + s * 13) % 9 - 4) * 1.6, v = ((i * 5 + s * 11) % 7 - 3) * 2.2, x = zx + u * Math.cos(ang) - v * Math.sin(ang), y = zy + u * Math.sin(ang) + v * Math.cos(ang), r = tour + d * 1.4 + (s - (n - 1) / 2) * 3;
      im.className = 'lancee'; im.src = `img/carte-${nom}.webp`; Object.assign(im.style, { width: cw + 'px', height: ch + 'px', left: -cw / 2 + 'px', top: -ch / 2 + 'px' }); const la = `translate(${x}px, ${y}px) rotate(${r}deg)`; im.style.transform = la; this.vol.append(im);
      if (!doux) im.animate([{ transform: `translate(${de.x}px, ${de.y}px) rotate(${r - 160}deg) scale(.5)`, opacity: 0 }, { opacity: 1, offset: .25 }, { transform: la, opacity: 1 }], { duration: TEMPS * 2.6 * a, delay: s * TEMPS * .35 * a, easing: 'cubic-bezier(.15,.75,.35,1)', fill: 'backwards' }); return { im, la };
    });
    jouerSon('eventail'); lot.fin = setTimeout(() => this.ramasser(lot), (TEMPS * (10 + n * 1.35)) * a); this.lot = lot;
  }
  ramasser(lot = this.lot) {
    if (!lot || lot.fini) return; lot.fini = true; clearTimeout(lot.fin); const r = P.disposition(this.g, !this.solo && this.cotes.includes(2)).paquet, doux = calme();
    for (const { im, la } of lot.E) { if (doux) { im.remove(); continue; } im.animate([{ transform: la }, { transform: `translate(${r.x + r.w / 2}px, ${r.y + r.h / 2}px) rotate(0deg) scale(.5)`, opacity: .2 }], { duration: TEMPS * 2.3, easing: 'ease-in' }).finished.catch(() => {}).then(() => im.remove()); }
  }
  points(x, a) {
    const c = P.cases(x.i, x.k), m = c[c.length >> 1], [px, py] = P.versEcran(this.g, m[0], m[1]), d = document.createElement('b'); d.textContent = '+' + x.pts; d.style.setProperty('--j', JOUEUR[x.j]); d.style.setProperty('--trait', x.j === 2 ? '#2b1d16' : '#fff'); d.style.left = px + 'px'; d.style.top = py + 'px'; d.style.setProperty('--tour', this.quart * 90 + 'deg'); this.vol.append(d); setTimeout(() => d.remove(), 1500);
  }

  // ---------- la plus longue ligne : qui la tient, et combien de wagons. x : la voie qu'on vient de construire.
  mesurerLignes(x = null) {
    const avant = this.longue ?? [], L = this.v.J.map((J, j) => G.plusLongue(x && x.j === j && !J.voies.includes(x.i) ? [...J.voies, x.i] : J.voies).n), max = Math.max(...L); this.longue = L.map(n => n === max && max >= 5 ? n : 0);
    if (!x || this.v.phase !== 'jeu' || !this.longue[x.j] || avant[x.j]) return; const seul = this.longue.filter(Boolean).length === 1, nom = this.solo && !x.j ? 'Vous' : this.places[x.j].nom;
    this.signaler(seul ? `${nom} ${nom === 'Vous' ? 'prenez' : 'prend'} la plus longue ligne : ${max} wagons` : `${nom} ${nom === 'Vous' ? 'égalez' : 'égale'} la plus longue ligne : ${max} wagons`);
  }
  // Un court message en haut, sans arrêter le jeu.
  signaler(t, ms = 2600) { this.note = t; this.dessus(); clearTimeout(this.noteFin); this.noteFin = setTimeout(() => { this.note = ''; if (this.v && !this.mort) this.dessus(); }, ms); }

  // ---------- le parcours des points
  placer() { const v = this.v; this.locos.innerHTML = R.locomotives(this.g, this.pos, v.phase === 'jeu' ? v.tour : -1, { sauf: [...this.roule.keys()] }); for (const r of this.roule.values()) this.locos.append(r.e); }
  // Une locomotive roule case par case jusqu'à ses nouveaux points. Rien n'attend après elle, sauf à la fin de la partie.
  rouler(j, vers, a = 1, son = true) {
    const avant = this.roule.get(j); if (avant) { avant.vers = vers; return avant.fini; }
    const de = this.pos[j]; if (de === vers) return Promise.resolve(); if (calme()) { this.pos[j] = vers; this.placer(); return this.pause(TEMPS * 3 * a); } if (son) jouerSon('tchou', { fort: .8 });
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.innerHTML = R.locomotive(j, R.place(this.g, de, 0, true), { actif: true }); const e = s.firstChild, r = { e, vers };
    r.fini = new Promise(ok => {
      let p = de, t0 = performance.now(), fumee = t0; this.roule.set(j, r); this.placer(); const tourne = e.querySelector('.tourne'), image = e.querySelector('svg'), total = Math.min(1600, 420 + Math.abs(vers - de) * 80) * Math.max(a, .4);
      const tic = t => {
        const x = Math.min(1, Math.max(0, (t - t0) / total)), y = x < .5 ? 2 * x * x : 1 - 2 * (1 - x) ** 2; p = de + (r.vers - de) * y; const q = R.place(this.g, p, 0, true), h = R.pose(q);
        e.setAttribute('transform', h.place); tourne.setAttribute('transform', h.tour); if (image) image.setAttribute('viewBox', `${h.x} ${j * 144} 144 144`);
        if (t - fumee > 130 && x < .92) { fumee = t; this.fumer(q); }
        if (x < 1 && !this.mort) return requestAnimationFrame(tic); this.pos[j] = r.vers; this.roule.delete(j); if (!this.mort) this.placer(); ok();
      }; requestAnimationFrame(tic);
    }); return r.fini;
  }
  fumer(q) { if (this.vol.childElementCount > 24) return; const i = document.createElement('i'); i.className = 'fumee'; i.style.left = q.x + 'px'; i.style.top = q.y + 'px'; this.vol.append(i); setTimeout(() => i.remove(), 900); }
  // Toucher une locomotive ou une étiquette ouvre le billet de ce joueur un moment, devant sa place.
  ouvrirBillet(j) { jouerSon('touche'); this.ouvert = this.ouvert === j ? -1 : j; this.dessus(); clearTimeout(this.ferme); this.ferme = setTimeout(() => { this.ouvert = -1; if (this.v && !this.mort) this.dessus(); }, 5000); }
  // Un trajet jugé : son billet se pose près du joueur, puis reçoit le coup de tampon, ou se froisse.
  juger(j, { a, b, p }, ok, ms, lent = 0) {
    const g = this.g, A = P.ville(g, a), B = P.ville(g, b), e = document.createElement('div'), [x, y] = this.libre([A, B, [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]], 290, 116, this.solo ? { x: g.W / 2, y: 0 } : this.cible(j), [[735, 250], [600, 890], [1140, 905], [470, 850], [1140, 850]]), t = calme() ? 0 : lent || Math.min(1, ms / (TEMPS * 8));
    e.className = `verdict ${ok ? 'oui' : 'non'}`; e.innerHTML = `<small>${this.solo && !j ? 'Votre trajet' : echappe(this.places[j].nom)}</small><strong>${G.NOM[a]} – ${G.NOM[b]}</strong><em>${ok ? '+' : '−'}${p}</em><i>${ok ? 'Réussi' : 'Raté'}</i>`;
    for (const [n, v] of Object.entries({ '--j': JOUEUR[j], '--tour': this.quart * 90 + 'deg', '--t': t })) e.style.setProperty(n, v); e.style.left = x + 'px'; e.style.top = y + 'px'; this.vol.append(e);
    const coup = setTimeout(() => jouerSon(ok ? 'tampon' : 'froisse'), TEMPS * 3.1 * t); return () => { clearTimeout(coup); if (calme()) return e.remove(); const x2 = e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: TEMPS, fill: 'forwards' }); x2.finished.catch(() => {}).then(() => e.remove()); };
  }
  // À la fin, comme autour d'une vraie table : les trajets secrets, joueur par joueur dans l'ordre des places, puis la plus longue ligne, puis le gagnant.
  // Rien ne l'annonce avant. Un toucher passe à la suite, deux de suite passent tout. « Animations : rapides » n'y change rien : tout le monde regarde.
  async compter() {
    const moi = this.compte = {}, arret = () => this.mort || this.compte !== moi, S = this.v.score, v = this.v; this.occupe = true; this.presse = false; this.trajet = null; this.note = '';
    const nom = j => this.solo && !j ? 'vous' : this.places[j].nom, saut = () => arret() || this.presse === 2, etape = async (mot, t) => { if (saut()) return; this.presse = false; this.avis = mot; this.dessus(); await this.pause(TEMPS * t); if (!arret()) this.avis = ''; };
    clearTimeout(this.ferme); clearTimeout(this.noteFin); this.ouvert = -1; await Promise.all([...this.roule.values()].map(r => r.fini)); if (arret()) return; this.pos = v.J.map(x => x.pts);
    await etape('On compte les points !', 15);
    for (let j = 0; j < v.nb && !saut(); j++) {
      this.compteDe = j; await etape(`Les trajets secrets : ${nom(j)}`, 12);
      for (const { k, ok } of S.J[j].t) {
        if (saut()) break; this.presse = false; const { a, b, p } = G.TRAJETS[k]; this.trajet = { a, b, p, plein: true }; this.note = `Les trajets secrets : ${nom(j)}`; this.dessus();
        const oter = this.juger(j, { a, b, p }, ok, 0, 2.6); await this.pause(TEMPS * 11); if (arret()) { oter(); return; }
        const r = this.rouler(j, this.pos[j] + (ok ? p : -p), this.presse ? .2 : 1, false); if (!this.presse) await r; if (!arret()) this.dessus(); if (!this.presse) await this.pause(TEMPS * 9); oter(); await r; if (arret()) return;
      }
      this.trajet = null; this.note = '';
    }
    if (arret()) return; this.compteDe = -1; const L = S.J.map((_, j) => j).filter(j => S.J[j].bonus);
    if (L.length) await etape(`La plus longue ligne : +${S.J[L[0]].bonus} points`, 15);
    for (const j of L) {
      if (saut()) break; this.compteDe = j; this.ligne = S.J[j].ligne.map(i => [i, v.voie[i].indexOf(j)]); this.avis = `${L.length > 1 ? 'Égalité' : 'Plus longue ligne'} : ${nom(j)}, ${S.J[j].longue} wagons, +${S.J[j].bonus}`; this.tout(); jouerSon('tampon'); this.presse = false;
      await this.pause(TEMPS * 9); if (arret()) return; const r = this.rouler(j, this.pos[j] + S.J[j].bonus, this.presse ? .2 : 1); if (!this.presse) await r; if (!arret()) this.dessus(); if (!this.presse) await this.pause(TEMPS * 14); await r; if (arret()) return;
    }
    this.compteDe = -1; this.ligne = null; this.avis = ''; this.pos = S.J.map(x => x.total); this.tout();
    await etape('Tous les points sont comptés', 13); if (arret()) return;
    this.presse = false; await etape('Et le gagnant est…', 17); if (arret()) return;
    this.compte = null; this.occupe = this.presse = false; this.dessus(); this.resultat(true);
  }
  // Une nouvelle partie commence pendant le calcul : il s'arrête là.
  arreterCompte() { if (!this.compte) return; this.compte = null; this.compteDe = -1; this.occupe = this.presse = false; this.trajet = null; this.note = this.avis = ''; for (const f of [...this.sauts]) f(); }
  // La victoire : quelques confettis de papier aux couleurs du gagnant et du jeu, une seule fois.
  feter(j) {
    if (calme()) return; const e = document.createElement('div'), C = [JOUEUR[j], '#f6ecd6', '#d9a63a', '#7a2030', '#17514f']; e.className = 'confettis';
    e.innerHTML = [...Array(42)].map((_, q) => `<i style="left:${(q * 37 + 11) % 100}%;background:${C[q % 5]};--x:${(q * 53) % 90 - 45}px;--r:${(q * 97) % 540 - 270}deg;animation-delay:${(q * 29) % 90 / 100}s;animation-duration:${2.3 + (q * 17) % 12 / 10}s;width:${7 + q % 4 * 2}px;height:${10 + q % 3 * 4}px"></i>`).join(''); document.getElementById('dlg').append(e); setTimeout(() => e.remove(), 4600);
  }

  // ---------- toucher
  toucher(x, y) {
    if (ouverte() || !this.v) return;
    const dans = (r, m = 5) => x > r.x - m && x < r.x + r.w + m && y > r.y - m && y < r.y + r.h + m, v = this.v, D = P.disposition(this.g, this.cotes.includes(2));
    if (dans(D.menu)) return this.menu();
    if (offered() && this.dansPlein(x, y)) return;   // le clic s'en occupe
    if (dans(offered() ? D.tournerCourt : D.tourner, offered() ? 3 : 5)) { this.fixe = ((this.fixe ?? this.quart) + 1) % 4; this.orienter(); this.tout(); return this.dire('Les noms restent tournés comme ça. Menu : suivre le joueur', 2800); }
    if (this.occupe || this.file.length) return this.passer();
    if (v.phase === 'fin') return this.resultat();
    if (this.toucherBulle(x, y)) return;
    const l = R.touchee(this.g, this.pos, x, y); if (l >= 0) return this.ouvrirBillet(l);
    const j = this.places.findIndex((_, k) => { const c = D.cotes[this.cotes[k]], t = c.r % 180 !== 0; return Math.abs(x - c.x) < (t ? 62 : D.pl / 2) && Math.abs(y - c.y) < (t ? D.pl / 2 : 62); });
    if (j >= 0) return this.absents[j] || this.places[j].relais ? this.joueurs() : this.ouvrirBillet(j);
    this.agir(x, y, v, D, dans);
  }
  // Dans la bulle des deux voies collées : prendre l'autre voie. Le reste de la bulle cache la carte et ne fait rien.
  toucherBulle(x, y) {
    const [i, k] = this.choix ?? [-1], v = this.v; if (i < 0 || !this.personne(v.tour) || !this.enLigne || !P.deuxVoies(v, i)) return false;
    const z = P.toucheeDeux(this.g, i, this.quart, x, y); if (z === null) return false;
    if (z >= 0 && z !== k) { this.choix = [i, z]; jouerSon('touche'); this.tout(); this.liaison.dire({ t: 'touche', i, k: z }); }
    return true;
  }
  // Le joueur dont c'est le tour touche une carte, le paquet, les trajets ou une voie.
  agir(x, y, v, D, dans) {
    if (v.phase !== 'jeu' || !this.personne(v.tour) || !this.enLigne) return;
    if (v.J[v.tour].no) return this.dire('Choisissez d’abord vos trajets');
    const k = D.cartes.findIndex(r => dans(r)), paquet = dans(D.paquet);
    if (k >= 0 || paquet) {
      const q = paquet ? -1 : k; if (paquet ? !(v.pioche + v.defausse) : v.table[k] === null) return;
      if (!paquet && !G.peutPrendre(v, k)) return this.dire(MESSAGES.locoSeconde);
      if (this.carte === q) { this.carte = null; this.liaison.jouer({ type: 'piger', k: q }); return; }
      this.carte = q; this.choix = null; jouerSon('touche'); this.tout(); this.liaison.dire({ t: 'touche', i: -1, carte: q }); return;
    }
    if (v.pige) return this.dire('Prenez votre deuxième carte');
    if (dans(D.trajets)) { if (!v.trajets) return this.dire(MESSAGES.plusTrajets); this.choix = this.carte = null; this.tout(); if (!this.solo) this.dire('Confirmez sur votre téléphone'); return this.liaison.dire({ t: 'touche', i: -1, carte: -2 }); }
    const c = P.voieProche(...P.versCarte(this.g, x, y), this.solo ? 24 : 17); this.carte = null;
    if (!c) { if (this.choix) { this.choix = null; this.tout(); this.liaison.dire({ t: 'touche', i: -1 }); } else this.dessus(); return; }
    let [i, kk] = c; if (!G.libre(v, i, kk, v.tour)) { const autre = v.voie[i].findIndex((_, z) => G.libre(v, i, z, v.tour)); if (autre < 0) { this.choix = null; this.tout(); return this.dire(v.voie[i].every(z => z >= 0) ? 'Cette voie est déjà prise' : 'L’autre côté est fermé pour vous'); } kk = autre; }
    if (v.J[v.tour].w < G.LIAISONS[i].n) return this.dire(MESSAGES.pasWagons);
    this.choix = [i, kk]; jouerSon('touche'); this.tout(); this.liaison.dire({ t: 'touche', i, k: kk });
  }

  // ---------- avant la partie
  salon() {
    this.v = null; this.tout(); this.attente = true; const P1 = this.places, url = adresse(`?partie=${this.code}`), nb = P1.filter(x => x.genre === 'joueur').length;
    if (P1.every(x => x.prise)) { fermer(); return this.demanderPlaces(); }
    ouvrir(`<h2>À vos téléphones</h2><div class="salon">${qr(url)}<div><p>${nb === 1 ? 'Ouvrez l’appareil photo de votre téléphone et visez ce code.' : 'Chaque joueur ouvre l’appareil photo de son téléphone et vise ce code.'}</p><p class="code">${this.code.slice(0, 4)} ${this.code.slice(4)}</p><ul class="gens">${P1.map((x, j) => `<li>${badge(j)}<b>${x.prise ? echappe(x.nom) : 'Place libre'}</b>${x.genre === 'robot' ? ` robot ${NIVEAU[x.niveau]}` : ''}</li>`).join('')}</ul></div></div>
      <p class="note">Quelqu’un n’a pas de téléphone ? Il peut jouer sur celui d’un autre : « Ajouter un joueur sur ce téléphone ».</p><div class="rang"><button class="or" data-a="guide">Voir comment jouer</button><button data-a="partager">Envoyer le lien</button><button data-a="quitter">Quitter</button></div>`, async (d, b) => {
      if (d.a === 'quitter') return this.quitter();
      if (d.a === 'guide') return montrerGuide('table', () => this.salon());
      if (navigator.share) { try { await navigator.share({ title: 'Trains du Canada', url }); } catch {} } else { try { await navigator.clipboard.writeText(url); b.textContent = 'Lien copié'; } catch { b.textContent = url; } }
    }, { verrouille: true });
  }
  demanderPlaces(fini) {
    const gens = this.places.map((_, j) => j).filter(j => this.places[j].genre === 'joueur'), pris = [];
    const montrer = () => {
      const j = gens[pris.length]; this.sieges.hidden = false;
      this.sieges.innerHTML = `<div class="demande">${badge(j, 58)}<b>${echappe(this.places[j].nom)}</b><p>Touchez votre place autour de l’iPad.</p></div>` + [0, 1, 2, 3].map(c => { const q = pris.indexOf(c); return `<button data-cote="${c}" class="cote c${c}" style="--j:${JOUEUR[j]}" ${q < 0 ? '' : 'disabled'} aria-label="${['En bas', 'À gauche', 'En haut', 'À droite'][c]}">${q < 0 ? `<span style="color:${j === 2 ? '#1c1d21' : '#fff'}">Ici</span>` : badge(gens[q], 50)}</button>`; }).join('');
    };
    this.sieges.onclick = e => {
      const b = e.target.closest('button'); if (!b) return; reveiller(); jouerSon('touche'); pris.push(+b.dataset.cote); if (pris.length < gens.length) return montrer();
      const reste = [2, 1, 3, 0].filter(c => !pris.includes(c)); if (pris.length + this.places.length - gens.length < 4) reste.sort((a, b2) => (a === 2) - (b2 === 2));   // le haut en dernier : la rangée de cartes y est
      this.cotes = this.places.map((_, j) => gens.includes(j) ? pris[gens.indexOf(j)] : reste.shift());
      this.sieges.hidden = true; this.liaison.dire({ t: 'assis', cotes: this.cotes }); if (this.v) { this.orienter(); this.tout(); } fini?.();
    };
    montrer();
  }

  // ---------- menus
  menu() {
    const plein = document.documentElement.requestFullscreen ?? document.documentElement.webkitRequestFullscreen;
    ouvrir(`<h2>Menu</h2><p>${this.solo ? 'La partie est gardée sur cet iPad : vous pouvez fermer et revenir plus tard.' : `Table ${this.code}. La partie est gardée : vous pouvez fermer et revenir plus tard.`}</p><div class="rang grille">${this.solo ? '' : '<button data-a="joueurs">Joueurs</button><button data-a="places">Changer les places</button>'}<button data-a="guide">Voir comment jouer</button><button data-a="regles">Règles</button>${this.solo ? '' : `<button data-a="suivre" aria-pressed="${this.fixe === null}">Les noms suivent le joueur : ${this.fixe === null ? 'oui' : 'non'}</button>`}<button data-a="vite">Animations : ${vite ? 'rapides' : 'normales'}</button><button data-a="sons">Sons et musique</button>${plein && !matchMedia('(display-mode: standalone)').matches ? '<button data-a="plein">Plein écran</button>' : ''}<button data-a="quitter">${this.solo ? 'Quitter' : 'Quitter la table'}</button><button class="or" data-a="fermer">Retour au jeu</button></div>`, d => {
      if (d.a === 'joueurs') return this.joueurs(); if (d.a === 'regles') return montrerRegles(this.solo);
      if (d.a === 'places') { fermer(); return this.demanderPlaces(); }
      if (d.a === 'suivre') { this.fixe = this.fixe === null ? this.quart : null; this.orienter(); this.tout(); return this.menu(); }
      if (d.a === 'vite') { vite = !vite; try { localStorage.setItem('trains-vite', vite ? 'oui' : 'non'); } catch {} return this.menu(); }
      if (d.a === 'sons') return this.sons();
      if (d.a === 'guide') return montrerGuide(this.solo ? 'solo' : 'table');
      if (d.a === 'plein') { fermer(); try { document.fullscreenElement ? document.exitFullscreen() : plein.call(document.documentElement); } catch {} return; }
      if (d.a === 'quitter' && this.solo) { fermer(); return this.quitter(); }
      if (d.a === 'quitter') ouvrir('<h2>Quitter la table ?</h2><p>La partie reste ouverte pendant 30 jours. Le bouton « Reprendre la table » la ramène sur cet iPad.</p><div class="rang"><button data-a="oui">Quitter</button><button class="or" data-a="fermer">Rester</button></div>', () => this.quitter());
    });
  }
  sons() {
    const oui = volumeSon(), ligne = (k, t, texte, x) => `<div class="bascule volume"><span><b>${t}</b>${texte}</span><div class="seg" role="group" aria-label="${t}">${STEPS.map(v => `<button data-s="${k}" data-v="${v}" aria-pressed="${v === x}">${v} %</button>`).join('')}</div></div>`;
    ouvrir(`<h2>Sons et musique</h2><div class="bascules">${ligne('tout', 'Tous les sons', 'Règle tout d’un coup', oui)}${oui ? ligne('musique', 'Musique', 'Une valse lente, guitare et flûte', volumeMusique()) + Object.entries(FAMILLES).map(([k, [t, texte]]) => ligne(k, t, texte, volumeFamille(k))).join('') : ''}</div>${FERMER}`, d => {
      if (!d.s) return; reveiller(); const v = +d.v; if (d.s === 'tout') reglerSon(v); else if (d.s === 'musique') reglerMusique(v); else reglerFamille(d.s, v); this.sons();
    });
  }
  joueurs() {
    ouvrir(`<h2>Joueurs</h2><ul class="gens large">${this.places.map((p, j) => `<li>${badge(j)}<span><b>${echappe(p.nom)}</b> ${p.genre === 'robot' ? `robot ${NIVEAU[p.niveau]}` : p.relais === 'fin' ? 'remplacé par un robot' : p.relais ? 'un robot joue en attendant' : this.absents[j] ? 'téléphone absent' : 'à la table'}</span>${p.genre === 'joueur' && p.relais !== 'fin' ? `<span class="boutons"><button data-code="${j}">Code pour revenir</button>${this.v && this.v.phase !== 'fin' ? p.relais ? `<button data-rendre="${j}">Rendre la place</button>` : `<button data-robot="${j}">Mettre un robot</button>` : ''}</span>` : ''}</li>`).join('')}</ul><p>Le code ramène un joueur à sa place, depuis n’importe quel téléphone.</p>${FERMER}`, d => {
      if (d.code) { this.codePour = +d.code; return this.liaison.dire({ t: 'place', side: +d.code }); }
      if (d.rendre) { this.liaison.dire({ t: 'relais', side: +d.rendre, comment: null }); return fermer(); }
      if (d.robot) { const j = +d.robot; ouvrir(`<h2>Un robot pour ${echappe(this.places[j].nom)}</h2><p>Il joue avec sa main et ses trajets. ${echappe(this.places[j].nom)} reprend sa place en rouvrant le jeu sur son téléphone.</p><div class="rang">${Object.keys(NIVEAU).map(n => `<button data-n="${n}">Robot ${n}</button>`).join('')}<button class="or" data-a="fermer">Annuler</button></div>`, x => { this.liaison.dire({ t: 'relais', side: j, comment: 'temp', niveau: x.n }); fermer(); }); }
    });
  }
  codeRetour(j, cle) { this.codePour = j; ouvrir(`<h2>${echappe(this.places[j].nom)}, visez ce code</h2><div class="salon">${qr(adresse(`?place=${this.code}.${cle}`))}<div><p>Votre téléphone retrouve votre main et vos trajets. Le code sert une seule fois, pendant 15 minutes.</p></div></div>${FERMER}`); }

  // ---------- la fin
  resultat(fete = false) {
    this.montree = true; if (fete) { this.liaison.dire({ t: 'devoile' }); jouerSon('sifflet'); setTimeout(() => jouerSon('pluie'), 900); } const { J, ordre, gagnants } = this.v.score, nom = j => echappe(this.places[j].nom), signe = n => n > 0 ? '+' + n : n < 0 ? '−' + -n : '0', somme = (j, oui) => J[j].t.filter(x => x.ok === oui).reduce((t, { k }) => t + G.TRAJETS[k].p, 0);
    ouvrir(`<div class="fin">${gagnants.map(j => badge(j, 74)).join('')}<h2>${this.solo && gagnants.length === 1 ? gagnants[0] ? `${nom(gagnants[0])} gagne` : 'Vous gagnez !' : gagnants.length > 1 ? `Victoire partagée : ${gagnants.map(nom).join(' et ')}` : `Victoire ${/^[aeiouyhàâéèêëîïôûœ]/i.test(this.places[gagnants[0]].nom) ? 'd’' : 'de '}${nom(gagnants[0])} !`}</h2></div>
      <table class="score"><tr><th></th><th>Voies</th><th>Trajets réussis</th><th>Trajets ratés</th><th>Plus longue ligne</th><th>Total</th></tr>${ordre.map(j => `<tr class="${gagnants.includes(j) ? 'un' : ''}"><th>${badge(j)} ${nom(j)}</th><td>${J[j].voies}</td><td>${signe(somme(j, true))}</td><td>${signe(-somme(j, false))}</td><td>${J[j].longue} wagons${J[j].bonus ? ' <b>+10</b>' : ''}</td><td class="total">${J[j].total}</td></tr>`).join('')}</table>
      <div class="trajets">${ordre.map(j => `<div><h3>${badge(j, 24)} ${nom(j)}</h3><ul>${J[j].t.slice().sort((a, b) => b.ok - a.ok).map(({ k, ok }) => `<li class="${ok ? 'oui' : 'non'}"><b>${ok ? '+' : '−'}${G.TRAJETS[k].p}</b> ${G.NOM[G.TRAJETS[k].a]} – ${G.NOM[G.TRAJETS[k].b]}</li>`).join('')}</ul></div>`).join('')}</div>
      <div class="rang"><button class="or" data-a="encore">${this.solo ? 'Rejouer' : 'Rejouer ensemble'}</button><button data-a="fermer">Voir la carte</button><button data-a="quitter">Quitter</button></div>`, d => {
      if (d.a === 'encore') { fermer(); this.liaison.dire({ t: 'revanche' }); } if (d.a === 'quitter') this.quitter();
    }, { classe: 'grand' }); if (fete) this.feter(gagnants[0]);
  }
}
