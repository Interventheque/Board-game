// L'iPad à plat sur la table : la carte, les trains et les cartes à piger. Il ne reçoit aucune main et aucun trajet.
import * as G from './regles.js';
import * as P from './plateau.js';
import { dessiner, planche } from './wagons.js';
import { badge, echappe, JOUEUR } from './dessins.js';
import * as R from './parcours.js';
import { jouerSon, reveiller, sonActif, reglerSon, musiqueActive, reglerMusique, familleActive, reglerFamille, FAMILLES, enPartie } from './sons.js';
import { montrerGuide } from './guide.js';
import { teindre } from './teinte.js';
import { ouvrir, fermer, ouverte, montrerRegles, MESSAGES, FERMER } from './aide.js';
import { adresse, eveille } from './liaison.js';
import { qr } from '../../js/qr.js';

const attendre = ms => new Promise(ok => setTimeout(ok, ms)), NIVEAU = { facile: 'facile', moyen: 'moyen', difficile: 'difficile' };
let vite = false; try { vite = localStorage.getItem('trains-vite') === 'oui'; } catch {}

export class Table {
  constructor(racine, quitter) {
    Object.assign(this, { racine, quitter, v: null, places: [], cotes: null, absents: [], choix: null, carte: null, avis: '', mot: '', quart: 0, fixe: null, file: [], occupe: false, presse: false, coups: 0, enLigne: false, pos: [], roule: new Map(), ouvert: -1 });
    racine.className = 'table'; teindre('#fbf3df');
    racine.innerHTML = '<div class="plan"><svg class="fond"></svg><svg class="bas"></svg><canvas></canvas><svg class="haut"></svg><svg class="locos"></svg><div class="vol"></div><div class="sieges" hidden></div></div>';
    const $ = s => racine.querySelector(s); Object.assign(this, { plan: $('.plan'), fond: $('.fond'), bas: $('.bas'), toile: $('canvas'), haut: $('.haut'), locos: $('.locos'), vol: $('.vol'), sieges: $('.sieges') });
    this.ctx = this.toile.getContext('2d');
    this.taille = () => { this.mesurer(); this.tout(); }; addEventListener('resize', this.taille);
    let bas = null;
    this.plan.addEventListener('pointerdown', e => { reveiller(); eveille(); bas = e.isPrimary && !(e.pointerType === 'touch' && Math.max(e.width, e.height) > 80) ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; });
    this.plan.addEventListener('pointerup', e => { if (!bas || Math.hypot(e.clientX - bas.x, e.clientY - bas.y) > 16 || performance.now() - bas.t > 800 || e.target.closest('.sieges')) return; bas = null; this.toucher(...this.point(e)); });
    this.mesurer();
  }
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
      const debut = !this.v; this.v = m.state; enPartie(true); this.sieges.hidden = true; if (ouverte() && this.attente) { this.attente = false; fermer(); }
      if (this.v.phase !== 'fin') this.montree = false; this.pos = this.v.J.map((x, j) => this.v.score ? this.v.score.J[j].total : x.pts); this.ligne = null; this.mesurerLignes();
      this.orienter(); this.tout(); if (debut) jouerSon('sifflet'); if (this.v.phase === 'fin') this.resultat(); return;
    }
    if (m.t === 'coups') { this.file.push(...m.steps); return this.derouler(); }
    if (m.t === 'presents') { this.absents = m.absents; this.places = m.seats; if (this.v) this.dessus(); return; }
    if (m.t === 'vise') { if (this.occupe) return; this.choix = m.i >= 0 ? [m.i, m.k] : null; this.carte = m.carte; this.tout(); return; }
    if (m.t === 'place') { if (m.key) this.codeRetour(m.side, m.key); else if (ouverte() && this.codePour === m.side) fermer(); return; }
    if (m.t === 'refus') return this.dire(MESSAGES[m.code] ?? 'Ce coup n’est pas possible.');
  }
  connexion(oui) { this.enLigne = oui; if (this.v) { this.avis = oui ? '' : 'Connexion perdue, on réessaie…'; this.dessus(); } }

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
    this.haut.innerHTML = (this.trajet ? P.lignes(this.g, [this.trajet]) : '') + P.gares(this.g, this.quart, this.trajet ? [this.trajet.a, this.trajet.b] : villes) + P.interfaceTable(v, this.places, this.g, { cotes: this.cotes, quart: this.quart, choix: this.choix, carte: this.carte, bulle: this.choix && [P.motVoie(this.choix[0]), 'À confirmer sur le téléphone'], avisHaut: !this.avis, avis: this.avis || this.note || (v.phase === 'choix' ? 'Choisissez vos trajets sur vos téléphones' : ''), mot, absents: this.absents, ouvert: this.ouvert, longue: this.longue }); this.placer();
  }
  dire(t, ms = 2200) { this.mot = t; this.dessus(); clearTimeout(this.motFin); this.motFin = setTimeout(() => { this.mot = ''; if (this.v && !this.mort) this.dessus(); }, ms); }
  async annoncer(t, ms = 2300) { this.avis = t; this.dessus(); await attendre(ms * (vite ? .6 : 1)); this.avis = ''; }

  // ---------- les coups, un à la fois, assez lentement pour les suivre
  async derouler() {
    if (this.occupe) return; this.occupe = true;
    while (this.file.length && !this.mort) { const e = this.file.shift(); try { await this.montrer(e); } catch (x) { console.error(x); } this.v = e.state; this.coups = e.seq; this.choix = this.carte = null; this.orienter(); this.tout(); }
    this.occupe = this.presse = false;
    if (this.v?.phase === 'fin' && !this.montree && !this.mort) { this.montree = true; await this.finale(); if (!this.mort) this.resultat(); }
  }
  allure() { return (this.presse || this.file.length > 14 ? .25 : 1) * (vite ? .5 : 1); }
  async montrer(e) {
    const a = this.allure(), D = P.disposition(this.g, this.cotes.includes(2)); this.mot = ''; if (e.ev.some(x => x.t === 'voie')) this.ramasser();
    if (e.robot) await attendre(420 * a);
    for (const x of e.ev) {
      if (x.t === 'pige') {
        const de = x.k < 0 ? D.paquet : D.cartes[x.k]; jouerSon('carte');
        if (x.k >= 0) { this.v = { ...this.v, table: this.v.table.map((c, k) => k === x.k ? null : c) }; this.carte = null; this.dessus(); }
        await this.voler(x.k < 0 ? 'dos' : P.nomCarte(x.c), de, x.j, 480 * a);
      } else if (x.t === 'voie') {
        this.choix = null; const voie = this.v.voie.map((z, i) => i === x.i ? z.map((w, k) => k === x.k ? x.j : w) : z); this.v = { ...this.v, voie };
        await planche(x.j, this.quart).fin; this.bas.innerHTML = P.voies(this.v, this.g, this.quart); this.dessus(); this.lancer(x, a); await attendre(260 * a); await this.poser(x.i, x.k, x.n, a); this.points(x, a); this.mesurerLignes(x); this.rouler(x.j, (this.pos[x.j] ?? 0) + x.pts, a);   // elle roule pendant que la suite se joue
      } else if (x.t === 'garde' && this.v.phase === 'jeu') { jouerSon('trajet'); await this.voler('dos-trajet', D.trajets, x.j, 520 * a); }
      else if (x.t === 'debut') await this.commencer(x.j);
      else if (x.t === 'changees') await this.annoncer('Trois locomotives : on change les cartes', 1700);
      else if (x.t === 'dernier') { jouerSon('cloche'); await this.annoncer(`Dernier tour : il reste ${e.state.J[x.j].w} wagon${e.state.J[x.j].w > 1 ? 's' : ''} à ${this.places[x.j].nom}`, 3000); }
    }
  }
  // Où va une carte prise par ce joueur.
  cible(j) { return P.disposition(this.g, this.cotes.includes(2)).cotes[this.cotes[j]]; }
  // « X commence ! » en grand, tourné vers ce joueur.
  async commencer(j) {
    const e = document.createElement('div'), moi = this.solo && !j; e.className = 'commence'; e.innerHTML = `<div>${badge(j, 110)}<b>${moi ? 'Vous commencez !' : `${echappe(this.places[j].nom)} commence !`}</b></div>`; e.style.setProperty('--tour', this.quartDe(j) * 90 + 'deg');
    this.plan.append(e); jouerSon('sifflet'); await attendre(2300 * (vite ? .6 : 1)); e.remove();
  }
  quartDe(j) { return this.fixe ?? (this.personne(j) ? this.cotes[j] : this.quart); }
  async voler(nom, de, j, ms) {
    const a = this.cible(j, nom), im = new Image(); im.src = `img/carte-${nom}.webp`;
    Object.assign(im.style, { left: de.x + 'px', top: de.y + 'px', width: de.w + 'px', height: de.h + 'px' }); this.vol.append(im);
    const dx = a.x - de.x - de.w / 2, dy = a.y - de.y - de.h / 2;
    try { await im.animate([{ transform: 'none' }, { transform: `translate(${dx * .5}px, ${dy * .5 + 30}px) scale(1.5) rotate(${a.r / 2}deg)`, offset: .5 }, { transform: `translate(${dx}px, ${dy}px) scale(.45) rotate(${a.r}deg)`, opacity: .4 }], { duration: ms, easing: 'ease-in-out' }).finished; } catch {}
    im.remove();
  }
  poser(i, k, n, a) {
    return new Promise(ok => {
      const t0 = performance.now(), pas = 150 * a; let sons = 0;
      const tic = t => { const x = (t - t0) / pas; while (sons < n && x > sons + .8) { sons++; jouerSon('wagon'); } if (this.mort) return ok(); this.trains({ i, k, t: x }); x < n + .1 ? requestAnimationFrame(tic) : (jouerSon(n > 3 ? 'sifflet' : 'choix'), ok()); };
      requestAnimationFrame(tic);
    });
  }
  // Les cartes payées, lancées sur la table depuis la place du joueur, puis ramassées vers le paquet. Elles tombent là où elles ne cachent
  // ni la voie, ni ses villes, ni la locomotive qui avance.
  lancer({ i, k, j, n, q, l, pts }, a) {
    if (q === undefined) return; const g = this.g, L = G.LIAISONS[i], noms = [...Array(n - l).fill(q), ...Array(l).fill(G.LOCO)].map(P.nomCarte), cw = Math.round(86 * Math.max(.8, g.k)), ch = Math.round(cw * .7), pas = Math.min(cw * .52, 250 / n), large = cw + pas * (n - 1);
    const de = this.cible(j), garde = [...P.cases(i, k).map(c => P.versEcran(g, c[0], c[1])), ...[L.a, L.b].map(c => P.ville(g, c)), ...[0, .5, 1].map(f => { const p = R.place(g, this.pos[j] + pts * f); return [p.x, p.y]; })];
    const ecart = ([x, y]) => Math.min(...garde.map(([u, w]) => Math.hypot(Math.max(0, Math.abs(u - x) - large / 2), Math.max(0, Math.abs(w - y) - ch / 2)))), Z = P.LIBRES.map(([x, y]) => P.versEcran(g, x, y)).filter(([x, y]) => x > large / 2 + 30 && x < g.W - large / 2 - 30 && y < g.H - 70), loin = Z.filter(z => ecart(z) > 46);
    const [zx, zy] = (loin.length ? loin : Z).reduce((m, z) => { const note = loin.length ? -Math.hypot(z[0] - de.x, z[1] - de.y) : ecart(z); return !m || note > m.note ? { z, note } : m; }, null).z, tour = this.quart * 90, ang = tour * Math.PI / 180, calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lot = { E: [], fini: false }; lot.E = noms.map((nom, s) => {
      const im = new Image(), u = (s - (n - 1) / 2) * pas, d = ((i * 7 + s * 13) % 9 - 4) * 1.6, v = ((i * 5 + s * 11) % 7 - 3) * 2.2, x = zx + u * Math.cos(ang) - v * Math.sin(ang), y = zy + u * Math.sin(ang) + v * Math.cos(ang), r = tour + d * 1.4 + (s - (n - 1) / 2) * 3;
      im.className = 'lancee'; im.src = `img/carte-${nom}.webp`; Object.assign(im.style, { width: cw + 'px', height: ch + 'px', left: -cw / 2 + 'px', top: -ch / 2 + 'px' }); const la = `translate(${x}px, ${y}px) rotate(${r}deg)`; im.style.transform = la; this.vol.append(im);
      if (!calme) im.animate([{ transform: `translate(${de.x}px, ${de.y}px) rotate(${r - 160}deg) scale(.5)`, opacity: 0 }, { opacity: 1, offset: .25 }, { transform: la, opacity: 1 }], { duration: 420 * a, delay: s * 55 * a, easing: 'cubic-bezier(.15,.75,.35,1)', fill: 'backwards' }); return { im, la };
    });
    jouerSon('carte'); lot.fin = setTimeout(() => this.ramasser(lot), (1900 + n * 55) * a); this.lot = lot;
  }
  ramasser(lot = this.lot) {
    if (!lot || lot.fini) return; lot.fini = true; clearTimeout(lot.fin); const r = P.disposition(this.g, !this.solo && this.cotes.includes(2)).paquet, calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const { im, la } of lot.E) { if (calme) { im.remove(); continue; } im.animate([{ transform: la }, { transform: `translate(${r.x + r.w / 2}px, ${r.y + r.h / 2}px) rotate(0deg) scale(.5)`, opacity: .2 }], { duration: 380, easing: 'ease-in' }).finished.catch(() => {}).then(() => im.remove()); }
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
  rouler(j, vers, a = 1) {
    const avant = this.roule.get(j); if (avant) { avant.vers = vers; return avant.fini; }
    const de = this.pos[j]; if (de === vers) return Promise.resolve(); if (matchMedia('(prefers-reduced-motion: reduce)').matches) { this.pos[j] = vers; this.placer(); return attendre(500 * a); }
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.innerHTML = R.locomotive(j, R.place(this.g, de, 0, true), { actif: true }); const e = s.firstChild, r = { e, vers };
    r.fini = new Promise(ok => {
      let p = de, t0 = performance.now(), fumee = t0, sons = Math.round(de); this.roule.set(j, r); this.placer(); const tourne = e.querySelector('.tourne'), image = e.querySelector('svg'), total = Math.min(1600, 420 + Math.abs(vers - de) * 80) * Math.max(a, .4);
      const tic = t => {
        const x = Math.min(1, Math.max(0, (t - t0) / total)), y = x < .5 ? 2 * x * x : 1 - 2 * (1 - x) ** 2; p = de + (r.vers - de) * y; const q = R.place(this.g, p, 0, true), h = R.pose(q);
        e.setAttribute('transform', h.place); tourne.setAttribute('transform', h.tour); if (image) image.setAttribute('viewBox', `${h.x} ${j * 144} 144 144`);
        if (Math.round(p) !== sons) { sons = Math.round(p); jouerSon('roule'); } if (t - fumee > 130 && x < .92) { fumee = t; this.fumer(q); }
        if (x < 1 && !this.mort) return requestAnimationFrame(tic); this.pos[j] = r.vers; this.roule.delete(j); if (!this.mort) this.placer(); ok();
      }; requestAnimationFrame(tic);
    }); return r.fini;
  }
  fumer(q) { if (this.vol.childElementCount > 24) return; const i = document.createElement('i'); i.className = 'fumee'; i.style.left = q.x + 'px'; i.style.top = q.y + 'px'; this.vol.append(i); setTimeout(() => i.remove(), 900); }
  // Toucher une locomotive ou une étiquette ouvre le billet de ce joueur un moment, devant sa place.
  ouvrirBillet(j) { jouerSon('choix'); this.ouvert = this.ouvert === j ? -1 : j; this.dessus(); clearTimeout(this.ferme); this.ferme = setTimeout(() => { this.ouvert = -1; if (this.v && !this.mort) this.dessus(); }, 5000); }
  // À la fin : chaque trajet se montre sur la carte, et la locomotive avance ou recule d'autant. Un toucher passe plus vite.
  async finale() {
    const S = this.v.score, v = this.v, pas = ms => attendre(ms * (this.presse ? .12 : 1) * (vite ? .5 : 1)); this.occupe = true; this.presse = false; this.pos = v.J.map(x => x.pts); this.placer(); await pas(700);
    for (const j of [...S.ordre].reverse()) for (const { k, ok } of S.J[j].t.slice().sort((a, b) => a.ok - b.ok)) {
      if (this.mort || this.presse === 2) break; const { a, b, p } = G.TRAJETS[k]; this.trajet = { a, b, p, plein: true }; this.avis = `${this.places[j].nom} : ${G.NOM[a]} – ${G.NOM[b]}, ${ok ? 'réussi, +' : 'raté, −'}${p}`; this.dessus(); jouerSon(ok ? 'trajet' : 'choix');
      await Promise.all([this.rouler(j, this.pos[j] + (ok ? p : -p), this.presse ? .2 : 1), pas(1500)]);
    }
    this.trajet = null; const egaux = S.J.filter(x => x.bonus).length;
    for (const j of S.ordre) if (S.J[j].bonus && !this.mort) {
      this.ligne = S.J[j].ligne.map(i => [i, v.voie[i].indexOf(j)]); this.avis = `${egaux > 1 ? 'Égalité, le bonus va aussi à' : 'Plus longue ligne :'} ${this.places[j].nom}, ${S.J[j].longue} wagons, +${S.J[j].bonus}`; this.tout(); jouerSon('trajet'); await Promise.all([this.rouler(j, this.pos[j] + S.J[j].bonus), pas(2300)]);
    }
    this.ligne = null; this.avis = ''; this.tout(); this.pos = S.J.map(x => x.total); this.occupe = this.presse = false; if (!this.mort) this.dessus();
  }

  // ---------- toucher
  toucher(x, y) {
    if (ouverte() || !this.v) return;
    const dans = (r, m = 5) => x > r.x - m && x < r.x + r.w + m && y > r.y - m && y < r.y + r.h + m, v = this.v, D = P.disposition(this.g, this.cotes.includes(2));
    if (dans(D.menu)) return this.menu();
    if (dans(D.tourner)) { this.fixe = ((this.fixe ?? this.quart) + 1) % 4; this.orienter(); this.tout(); return this.dire('Les noms restent tournés comme ça. Menu : suivre le joueur', 2800); }
    if (this.occupe || this.file.length) { this.presse = true; return; }
    if (v.phase === 'fin') return this.resultat();
    const l = R.touchee(this.g, this.pos, x, y); if (l >= 0) return this.ouvrirBillet(l);
    const j = this.places.findIndex((_, k) => { const c = D.cotes[this.cotes[k]], t = c.r % 180 !== 0; return Math.abs(x - c.x) < (t ? 62 : D.pl / 2) && Math.abs(y - c.y) < (t ? D.pl / 2 : 62); });
    if (j >= 0) return this.absents[j] || this.places[j].relais ? this.joueurs() : this.ouvrirBillet(j);
    this.agir(x, y, v, D, dans);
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
      this.carte = q; this.choix = null; jouerSon('choix'); this.tout(); this.liaison.dire({ t: 'touche', i: -1, carte: q }); return;
    }
    if (v.pige) return this.dire('Prenez votre deuxième carte');
    if (dans(D.trajets)) { if (!v.trajets) return this.dire(MESSAGES.plusTrajets); this.choix = this.carte = null; this.tout(); if (!this.solo) this.dire('Confirmez sur votre téléphone'); return this.liaison.dire({ t: 'touche', i: -1, carte: -2 }); }
    const c = P.voieProche(...P.versCarte(this.g, x, y), this.solo ? 24 : 17); this.carte = null;
    if (!c) { if (this.choix) { this.choix = null; this.tout(); this.liaison.dire({ t: 'touche', i: -1 }); } else this.dessus(); return; }
    let [i, kk] = c; if (!G.libre(v, i, kk, v.tour)) { const autre = v.voie[i].findIndex((_, z) => G.libre(v, i, z, v.tour)); if (autre < 0) { this.choix = null; this.tout(); return this.dire(v.voie[i].every(z => z >= 0) ? 'Cette voie est déjà prise' : 'L’autre côté est fermé pour vous'); } kk = autre; }
    if (v.J[v.tour].w < G.LIAISONS[i].n) return this.dire(MESSAGES.pasWagons);
    this.choix = [i, kk]; jouerSon('choix'); this.tout(); this.liaison.dire({ t: 'touche', i, k: kk });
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
      const b = e.target.closest('button'); if (!b) return; reveiller(); jouerSon('choix'); pris.push(+b.dataset.cote); if (pris.length < gens.length) return montrer();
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
    const oui = sonActif(), ligne = (k, t, texte, x) => `<button class="bascule" role="switch" data-s="${k}" aria-checked="${x}"><span><b>${t}</b>${texte}</span><i></i></button>`;
    ouvrir(`<h2>Sons et musique</h2><div class="bascules">${ligne('tout', 'Tous les sons', 'Un seul bouton pour le silence', oui)}${oui ? ligne('musique', 'Musique', 'Une valse lente, guitare et flûte', musiqueActive()) + Object.entries(FAMILLES).map(([k, [t, texte]]) => ligne(k, t, texte, familleActive(k))).join('') : ''}</div>${FERMER}`, d => {
      if (!d.s) return; reveiller(); if (d.s === 'tout') reglerSon(!sonActif()); else if (d.s === 'musique') reglerMusique(!musiqueActive()); else reglerFamille(d.s, !familleActive(d.s)); this.sons();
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
  resultat() {
    this.montree = true; const { J, ordre, gagnants } = this.v.score, nom = j => echappe(this.places[j].nom), signe = n => n > 0 ? '+' + n : n < 0 ? '−' + -n : '0', somme = (j, oui) => J[j].t.filter(x => x.ok === oui).reduce((t, { k }) => t + G.TRAJETS[k].p, 0); jouerSon('fin');
    ouvrir(`<div class="fin">${gagnants.map(j => badge(j, 74)).join('')}<h2>${this.solo && gagnants.length === 1 ? gagnants[0] ? `${nom(gagnants[0])} gagne` : 'Vous gagnez !' : gagnants.length > 1 ? `Victoire partagée : ${gagnants.map(nom).join(' et ')}` : `Victoire ${/^[aeiouyhàâéèêëîïôûœ]/i.test(this.places[gagnants[0]].nom) ? 'd’' : 'de '}${nom(gagnants[0])} !`}</h2></div>
      <table class="score"><tr><th></th><th>Voies</th><th>Trajets réussis</th><th>Trajets ratés</th><th>Plus longue ligne</th><th>Total</th></tr>${ordre.map(j => `<tr class="${gagnants.includes(j) ? 'un' : ''}"><th>${badge(j)} ${nom(j)}</th><td>${J[j].voies}</td><td>${signe(somme(j, true))}</td><td>${signe(-somme(j, false))}</td><td>${J[j].longue} wagons${J[j].bonus ? ' <b>+10</b>' : ''}</td><td class="total">${J[j].total}</td></tr>`).join('')}</table>
      <div class="trajets">${ordre.map(j => `<div><h3>${badge(j, 24)} ${nom(j)}</h3><ul>${J[j].t.slice().sort((a, b) => b.ok - a.ok).map(({ k, ok }) => `<li class="${ok ? 'oui' : 'non'}"><b>${ok ? '+' : '−'}${G.TRAJETS[k].p}</b> ${G.NOM[G.TRAJETS[k].a]} – ${G.NOM[G.TRAJETS[k].b]}</li>`).join('')}</ul></div>`).join('')}</div>
      <div class="rang"><button class="or" data-a="encore">${this.solo ? 'Rejouer' : 'Rejouer ensemble'}</button><button data-a="fermer">Voir la carte</button><button data-a="quitter">Quitter</button></div>`, d => {
      if (d.a === 'encore') { fermer(); this.liaison.dire({ t: 'revanche' }); } if (d.a === 'quitter') this.quitter();
    }, { classe: 'grand' });
  }
}
