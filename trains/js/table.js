// L'iPad à plat sur la table : la carte, les trains et les cartes à piger. Il ne reçoit aucune main et aucun trajet.
import * as G from './regles.js';
import * as P from './plateau.js';
import { dessiner, planche } from './wagons.js';
import { badge, echappe, JOUEUR } from './dessins.js';
import { jouerSon, reveiller, sonActif, reglerSon } from './sons.js';
import { ouvrir, fermer, ouverte, montrerRegles, MESSAGES, FERMER } from './aide.js';
import { adresse, eveille } from './liaison.js';
import { qr } from '../../js/qr.js';

const attendre = ms => new Promise(ok => setTimeout(ok, ms)), NIVEAU = { facile: 'facile', moyen: 'moyen', difficile: 'difficile' };
let vite = false; try { vite = localStorage.getItem('trains-vite') === 'oui'; } catch {}

export class Table {
  constructor(racine, quitter) {
    Object.assign(this, { racine, quitter, v: null, places: [], cotes: null, absents: [], choix: null, carte: null, avis: '', mot: '', quart: 0, fixe: null, file: [], occupe: false, presse: false, coups: 0, enLigne: false });
    racine.className = 'table';
    racine.innerHTML = '<div class="plan"><svg class="fond"></svg><svg class="bas"></svg><canvas></canvas><svg class="haut"></svg><div class="vol"></div><div class="sieges" hidden></div></div>';
    const $ = s => racine.querySelector(s); Object.assign(this, { plan: $('.plan'), fond: $('.fond'), bas: $('.bas'), toile: $('canvas'), haut: $('.haut'), vol: $('.vol'), sieges: $('.sieges') });
    this.ctx = this.toile.getContext('2d');
    this.taille = () => { this.mesurer(); this.tout(); }; addEventListener('resize', this.taille);
    let bas = null;
    this.plan.addEventListener('pointerdown', e => { reveiller(); eveille(); bas = e.isPrimary && !(e.pointerType === 'touch' && Math.max(e.width, e.height) > 80) ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; });
    this.plan.addEventListener('pointerup', e => { if (!bas || Math.hypot(e.clientX - bas.x, e.clientY - bas.y) > 16 || performance.now() - bas.t > 800 || e.target.closest('.sieges')) return; bas = null; this.toucher(...this.point(e)); });
    this.mesurer();
  }
  detruire() { removeEventListener('resize', this.taille); this.mort = true; }
  mesurer() {
    const [W, H] = this.cadre();
    this.g = P.geometrie(W, H); const s = this.plan.style; s.width = W + 'px'; s.height = H + 'px'; s.transform = this.debout ? `translateX(${innerWidth}px) rotate(90deg)` : '';
    for (const x of [this.fond, this.bas, this.haut]) { x.setAttribute('viewBox', `0 0 ${W} ${H}`); x.setAttribute('width', W); x.setAttribute('height', H); }
    this.zoom = Math.min(2, devicePixelRatio || 1); this.toile.width = W * this.zoom; this.toile.height = H * this.zoom; this.toile.style.width = W + 'px'; this.toile.style.height = H + 'px';
    const g = this.g; this.fond.innerHTML = `<g transform="scale(${g.k}) translate(${-g.X0} ${-g.Y0})"><image x="-150" y="-30" width="1670" height="1084" href="img/fond.webp" preserveAspectRatio="none"/></g>`;
  }
  // La place de la carte : tout l'écran, tournée quand l'iPad est debout.
  cadre() { const w = innerWidth, h = innerHeight; this.debout = h > w; return this.debout ? [h, w] : [w, h]; }
  point(e) { const [x, y] = [e.clientX, e.clientY]; return this.debout ? [y, innerWidth - x] : [x, y]; }

  // ---------- messages du serveur
  recevoir(m) {
    if (m.t === 'etat') {
      this.places = m.seats; this.cotes = m.cotes ?? this.cotes; this.file = []; this.coups = m.seq; this.choix = this.carte = null; this.code = m.code;
      if (!m.state) return this.salon();
      const debut = !this.v; this.v = m.state; this.sieges.hidden = true; if (ouverte() && this.attente) { this.attente = false; fermer(); }
      if (this.v.phase !== 'fin') this.montree = false;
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
  tout() { if (!this.v) { this.bas.innerHTML = P.voies(null, this.g, 0); this.haut.innerHTML = P.gares(this.g, 0); return; } this.bas.innerHTML = P.voies(this.v, this.g, this.quart, this.choix); this.trains(); this.dessus(); }
  trains(pose) { dessiner(this.ctx, this.v, this.g, this.quart, this.zoom, pose); }
  dessus() {
    const v = this.v, p = v.phase === 'jeu' ? this.places[v.tour] : null, moi = this.personne(v.tour);
    const mot = this.mot || (v.phase === 'choix' ? '' : !p ? '' : !moi ? '' : this.absents[v.tour] ? 'Téléphone absent : touche ici' : v.pige ? 'Encore une carte' : v.J[v.tour].no ? 'Choisis tes trajets sur ton téléphone' : this.carte !== null ? 'Touche-la encore pour la prendre' : this.choix ? '' : this.coups < 60 && v.coups < v.nb * 3 ? 'À toi : touche une carte ou une voie' : 'À toi');
    const villes = this.choix ? [G.LIAISONS[this.choix[0]].a, G.LIAISONS[this.choix[0]].b] : [];
    this.haut.innerHTML = P.gares(this.g, this.quart, villes) + P.interfaceTable(v, this.places, this.g, { cotes: this.cotes, quart: this.quart, choix: this.choix, carte: this.carte, bulle: this.choix && [P.motVoie(this.choix[0]), 'À confirmer sur le téléphone'], avisHaut: !this.avis, avis: this.avis || (v.phase === 'choix' ? 'Choisissez vos trajets sur vos téléphones' : ''), mot, absents: this.absents });
  }
  dire(t, ms = 2200) { this.mot = t; this.dessus(); clearTimeout(this.motFin); this.motFin = setTimeout(() => { this.mot = ''; if (this.v && !this.mort) this.dessus(); }, ms); }
  async annoncer(t, ms = 2300) { this.avis = t; this.dessus(); await attendre(ms * (vite ? .6 : 1)); this.avis = ''; }

  // ---------- les coups, un à la fois, assez lentement pour les suivre
  async derouler() {
    if (this.occupe) return; this.occupe = true;
    while (this.file.length && !this.mort) { const e = this.file.shift(); try { await this.montrer(e); } catch (x) { console.error(x); } this.v = e.state; this.coups = e.seq; this.choix = this.carte = null; this.orienter(); this.tout(); }
    this.occupe = this.presse = false;
    if (this.v?.phase === 'fin' && !this.montree) this.resultat();
  }
  allure() { return (this.presse || this.file.length > 14 ? .25 : 1) * (vite ? .5 : 1); }
  async montrer(e) {
    const a = this.allure(), D = P.disposition(this.g, this.cotes.includes(2)); this.mot = '';
    if (e.robot) await attendre(420 * a);
    for (const x of e.ev) {
      if (x.t === 'pige') {
        const de = x.k < 0 ? D.paquet : D.cartes[x.k]; jouerSon('carte');
        if (x.k >= 0) { this.v = { ...this.v, table: this.v.table.map((c, k) => k === x.k ? null : c) }; this.carte = null; this.dessus(); }
        await this.voler(x.k < 0 ? 'dos' : P.nomCarte(x.c), de, x.j, 480 * a);
      } else if (x.t === 'voie') {
        this.choix = null; const voie = this.v.voie.map((z, i) => i === x.i ? z.map((w, k) => k === x.k ? x.j : w) : z); this.v = { ...this.v, voie };
        await planche(x.j, this.quart).fin; this.bas.innerHTML = P.voies(this.v, this.g, this.quart); this.dessus(); await this.poser(x.i, x.k, x.n, a); this.points(x, a);
      } else if (x.t === 'garde' && this.v.phase === 'jeu') { jouerSon('trajet'); await this.voler('dos-trajet', D.trajets, x.j, 520 * a); }
      else if (x.t === 'debut') jouerSon('sifflet');
      else if (x.t === 'changees') await this.annoncer('Trois locomotives : on change les cartes', 1700);
      else if (x.t === 'dernier') { jouerSon('cloche'); await this.annoncer(`Dernier tour : il reste ${e.state.J[x.j].w} wagon${e.state.J[x.j].w > 1 ? 's' : ''} à ${this.places[x.j].nom}`, 3000); }
    }
  }
  // Où va une carte prise par ce joueur.
  cible(j) { return P.disposition(this.g, this.cotes.includes(2)).cotes[this.cotes[j]]; }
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
  points(x, a) {
    const c = P.cases(x.i, x.k), m = c[c.length >> 1], [px, py] = P.versEcran(this.g, m[0], m[1]), d = document.createElement('b'); d.textContent = '+' + x.pts; d.style.left = px + 'px'; d.style.top = py + 'px'; d.style.setProperty('--tour', this.quart * 90 + 'deg'); this.vol.append(d); setTimeout(() => d.remove(), 1500);
  }

  // ---------- toucher
  toucher(x, y) {
    if (ouverte() || !this.v) return;
    const dans = (r, m = 5) => x > r.x - m && x < r.x + r.w + m && y > r.y - m && y < r.y + r.h + m, v = this.v, D = P.disposition(this.g, this.cotes.includes(2));
    if (dans(D.menu)) return this.menu();
    if (dans(D.tourner)) { this.fixe = ((this.fixe ?? this.quart) + 1) % 4; this.orienter(); this.tout(); return this.dire('Les noms restent tournés comme ça. Menu : suivre le joueur', 2800); }
    if (this.occupe || this.file.length) { this.presse = true; return; }
    if (v.phase === 'fin') return this.resultat();
    const j = this.places.findIndex((_, k) => { const c = D.cotes[this.cotes[k]], t = c.r % 180 !== 0; return Math.abs(x - c.x) < (t ? 62 : D.pl / 2) && Math.abs(y - c.y) < (t ? D.pl / 2 : 62); });
    if (j >= 0) return this.absents[j] || this.places[j].relais ? this.joueurs() : undefined;
    this.agir(x, y, v, D, dans);
  }
  // Le joueur dont c'est le tour touche une carte, le paquet, les trajets ou une voie.
  agir(x, y, v, D, dans) {
    if (v.phase !== 'jeu' || !this.personne(v.tour) || !this.enLigne) return;
    if (v.J[v.tour].no) return this.dire('Choisis d’abord tes trajets');
    const k = D.cartes.findIndex(r => dans(r)), paquet = dans(D.paquet);
    if (k >= 0 || paquet) {
      const q = paquet ? -1 : k; if (paquet ? !(v.pioche + v.defausse) : v.table[k] === null) return;
      if (!paquet && !G.peutPrendre(v, k)) return this.dire(MESSAGES.locoSeconde);
      if (this.carte === q) { this.carte = null; this.liaison.jouer({ type: 'piger', k: q }); return; }
      this.carte = q; this.choix = null; jouerSon('choix'); this.tout(); this.liaison.dire({ t: 'touche', i: -1, carte: q }); return;
    }
    if (v.pige) return this.dire('Prends ta deuxième carte');
    if (dans(D.trajets)) { if (!v.trajets) return this.dire(MESSAGES.plusTrajets); this.choix = this.carte = null; this.tout(); if (!this.solo) this.dire('Confirme sur ton téléphone'); return this.liaison.dire({ t: 'touche', i: -1, carte: -2 }); }
    const c = P.voieProche(...P.versCarte(this.g, x, y), this.solo ? 24 : 17); this.carte = null;
    if (!c) { if (this.choix) { this.choix = null; this.tout(); this.liaison.dire({ t: 'touche', i: -1 }); } else this.dessus(); return; }
    let [i, kk] = c; if (!G.libre(v, i, kk, v.tour)) { const autre = v.voie[i].findIndex((_, z) => G.libre(v, i, z, v.tour)); if (autre < 0) { this.choix = null; this.tout(); return this.dire(v.voie[i].every(z => z >= 0) ? 'Cette voie est déjà prise' : 'L’autre côté est fermé pour toi'); } kk = autre; }
    if (v.J[v.tour].w < G.LIAISONS[i].n) return this.dire(MESSAGES.pasWagons);
    this.choix = [i, kk]; jouerSon('choix'); this.tout(); this.liaison.dire({ t: 'touche', i, k: kk });
  }

  // ---------- avant la partie
  salon() {
    this.v = null; this.tout(); this.attente = true; const P1 = this.places, url = adresse(`?partie=${this.code}`), nb = P1.filter(x => x.genre === 'joueur').length;
    if (P1.every(x => x.prise)) { fermer(); return this.demanderPlaces(); }
    ouvrir(`<h2>À vos téléphones</h2><div class="salon">${qr(url)}<div><p>${nb === 1 ? 'Ouvre l’appareil photo de ton téléphone et vise ce code.' : 'Chaque joueur ouvre l’appareil photo de son téléphone et vise ce code.'}</p><p class="code">${this.code.slice(0, 4)} ${this.code.slice(4)}</p><ul class="gens">${P1.map((x, j) => `<li>${badge(j)}<b>${x.prise ? echappe(x.nom) : 'Place libre'}</b>${x.genre === 'robot' ? ` robot ${NIVEAU[x.niveau]}` : ''}</li>`).join('')}</ul></div></div>
      <div class="rang"><button data-a="partager">Envoyer le lien</button><button data-a="quitter">Quitter</button></div>`, async (d, b) => {
      if (d.a === 'quitter') return this.quitter();
      if (navigator.share) { try { await navigator.share({ title: 'Trains du Canada', url }); } catch {} } else { try { await navigator.clipboard.writeText(url); b.textContent = 'Lien copié'; } catch { b.textContent = url; } }
    }, { verrouille: true });
  }
  demanderPlaces(fini) {
    const gens = this.places.map((_, j) => j).filter(j => this.places[j].genre === 'joueur'), pris = [];
    const montrer = () => {
      const j = gens[pris.length]; this.sieges.hidden = false;
      this.sieges.innerHTML = `<div class="demande">${badge(j, 58)}<b>${echappe(this.places[j].nom)}</b><p>Touche ta place autour de l’iPad.</p></div>` + [0, 1, 2, 3].map(c => { const q = pris.indexOf(c); return `<button data-cote="${c}" class="cote c${c}" style="--j:${JOUEUR[j]}" ${q < 0 ? '' : 'disabled'} aria-label="${['En bas', 'À gauche', 'En haut', 'À droite'][c]}">${q < 0 ? `<span style="color:${j === 2 ? '#1c1d21' : '#fff'}">Ici</span>` : badge(gens[q], 50)}</button>`; }).join('');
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
    ouvrir(`<h2>Menu</h2><p>${this.solo ? 'La partie est gardée sur cet iPad : tu peux fermer et revenir plus tard.' : `Table ${this.code}. La partie est gardée : vous pouvez fermer et revenir plus tard.`}</p><div class="rang grille">${this.solo ? '' : '<button data-a="joueurs">Joueurs</button><button data-a="places">Changer les places</button>'}<button data-a="regles">Règles</button>${this.solo ? '' : `<button data-a="suivre" aria-pressed="${this.fixe === null}">Les noms suivent le joueur : ${this.fixe === null ? 'oui' : 'non'}</button>`}<button data-a="vite">Animations : ${vite ? 'rapides' : 'normales'}</button><button data-a="son">Son : ${sonActif() ? 'oui' : 'non'}</button>${plein && !matchMedia('(display-mode: standalone)').matches ? '<button data-a="plein">Plein écran</button>' : ''}<button data-a="quitter">${this.solo ? 'Quitter' : 'Quitter la table'}</button><button class="or" data-a="fermer">Retour au jeu</button></div>`, d => {
      if (d.a === 'joueurs') return this.joueurs(); if (d.a === 'regles') return montrerRegles(this.solo);
      if (d.a === 'places') { fermer(); return this.demanderPlaces(); }
      if (d.a === 'suivre') { this.fixe = this.fixe === null ? this.quart : null; this.orienter(); this.tout(); return this.menu(); }
      if (d.a === 'vite') { vite = !vite; try { localStorage.setItem('trains-vite', vite ? 'oui' : 'non'); } catch {} return this.menu(); }
      if (d.a === 'son') { reglerSon(!sonActif()); return this.menu(); }
      if (d.a === 'plein') { fermer(); try { document.fullscreenElement ? document.exitFullscreen() : plein.call(document.documentElement); } catch {} return; }
      if (d.a === 'quitter' && this.solo) { fermer(); return this.quitter(); }
      if (d.a === 'quitter') ouvrir('<h2>Quitter la table ?</h2><p>La partie reste ouverte pendant 30 jours. Le bouton « Reprendre la table » la ramène sur cet iPad.</p><div class="rang"><button data-a="oui">Quitter</button><button class="or" data-a="fermer">Rester</button></div>', () => this.quitter());
    });
  }
  joueurs() {
    ouvrir(`<h2>Joueurs</h2><ul class="gens large">${this.places.map((p, j) => `<li>${badge(j)}<span><b>${echappe(p.nom)}</b> ${p.genre === 'robot' ? `robot ${NIVEAU[p.niveau]}` : p.relais === 'fin' ? 'remplacé par un robot' : p.relais ? 'un robot joue en attendant' : this.absents[j] ? 'téléphone absent' : 'à la table'}</span>${p.genre === 'joueur' && p.relais !== 'fin' ? `<span class="boutons"><button data-code="${j}">Code pour revenir</button>${this.v && this.v.phase !== 'fin' ? p.relais ? `<button data-rendre="${j}">Rendre la place</button>` : `<button data-robot="${j}">Mettre un robot</button>` : ''}</span>` : ''}</li>`).join('')}</ul><p>Le code ramène un joueur à sa place, depuis n’importe quel téléphone.</p>${FERMER}`, d => {
      if (d.code) { this.codePour = +d.code; return this.liaison.dire({ t: 'place', side: +d.code }); }
      if (d.rendre) { this.liaison.dire({ t: 'relais', side: +d.rendre, comment: null }); return fermer(); }
      if (d.robot) { const j = +d.robot; ouvrir(`<h2>Un robot pour ${echappe(this.places[j].nom)}</h2><p>Il joue avec sa main et ses trajets. ${echappe(this.places[j].nom)} reprend sa place en rouvrant le jeu sur son téléphone.</p><div class="rang">${Object.keys(NIVEAU).map(n => `<button data-n="${n}">Robot ${n}</button>`).join('')}<button class="or" data-a="fermer">Annuler</button></div>`, x => { this.liaison.dire({ t: 'relais', side: j, comment: 'temp', niveau: x.n }); fermer(); }); }
    });
  }
  codeRetour(j, cle) { this.codePour = j; ouvrir(`<h2>${echappe(this.places[j].nom)}, vise ce code</h2><div class="salon">${qr(adresse(`?place=${this.code}.${cle}`))}<div><p>Ton téléphone retrouve ta main et tes trajets. Le code sert une seule fois, pendant 15 minutes.</p></div></div>${FERMER}`); }

  // ---------- la fin
  resultat() {
    this.montree = true; const { J, ordre, gagnants } = this.v.score, nom = j => echappe(this.places[j].nom), signe = n => n > 0 ? '+' + n : n < 0 ? '−' + -n : '0'; jouerSon('fin');
    ouvrir(`<div class="fin">${gagnants.map(j => badge(j, 74)).join('')}<h2>${this.solo && gagnants.length === 1 ? gagnants[0] ? `${nom(gagnants[0])} gagne` : 'Tu gagnes !' : gagnants.length > 1 ? `Victoire partagée : ${gagnants.map(nom).join(' et ')}` : `Victoire ${/^[aeiouyhàâéèêëîïôûœ]/i.test(this.places[gagnants[0]].nom) ? 'd’' : 'de '}${nom(gagnants[0])} !`}</h2></div>
      <table class="score"><tr><th></th><th>Voies</th><th>Trajets</th><th>Plus longue ligne</th><th>Total</th></tr>${ordre.map(j => `<tr class="${gagnants.includes(j) ? 'un' : ''}"><th>${badge(j)} ${nom(j)}</th><td>${J[j].voies}</td><td>${signe(J[j].trajets)}</td><td>${J[j].longue} wagons${J[j].bonus ? ' <b>+10</b>' : ''}</td><td class="total">${J[j].total}</td></tr>`).join('')}</table>
      <div class="trajets">${ordre.map(j => `<div><h3>${badge(j, 24)} ${nom(j)}</h3><ul>${J[j].t.slice().sort((a, b) => b.ok - a.ok).map(({ k, ok }) => `<li class="${ok ? 'oui' : 'non'}"><b>${ok ? '+' : '−'}${G.TRAJETS[k].p}</b> ${G.NOM[G.TRAJETS[k].a]} – ${G.NOM[G.TRAJETS[k].b]}</li>`).join('')}</ul></div>`).join('')}</div>
      <div class="rang"><button class="or" data-a="encore">${this.solo ? 'Rejouer' : 'Rejouer ensemble'}</button><button data-a="fermer">Voir la carte</button><button data-a="quitter">Quitter</button></div>`, d => {
      if (d.a === 'encore') { fermer(); this.liaison.dire({ t: 'revanche' }); } if (d.a === 'quitter') this.quitter();
    }, { classe: 'grand' });
  }
}
