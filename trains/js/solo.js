// Le mode solo : la carte de l'iPad de la table, avec la main et les trajets du joueur à côté au lieu d'un téléphone.
import * as G from './regles.js';
import * as P from './plateau.js';
import { Table } from './table.js';
import { Telephone, boutonPlein } from './telephone.js';
import { resumer } from './nouvelles.js';
import * as R from './parcours.js';
import { badge, petiteIcone, echappe } from './dessins.js';
import { MESSAGES, ouverte } from './aide.js';
import { jouerSon } from './sons.js';
import { teindre } from './teinte.js';

const pareil = new WeakMap(), mettre = (e, html) => { if (pareil.get(e) === html) return false; pareil.set(e, html); e.innerHTML = html; return true; };   // ne touche à l'écran que s'il change

export class Solo extends Table {
  constructor(racine, quitter) {
    super(racine, quitter); racine.classList.add('solo'); teindre('#26241f', '#171613'); this.enLigne = true; this.fixe = 0; this.recents = [];
    const p = document.createElement('div'); racine.append(p); this.panneau = new Panneau(p, this);
  }
  get solo() { return true; }
  detruire() { super.detruire(); this.panneau.detruire(); }
  // La carte en haut à gauche, la main sous elle, les robots et les trajets à droite; iPad debout : les trois, de haut en bas.
  cadre() {
    const w = innerWidth, h = innerHeight, haut = h > w, k = 1336 / 1024, cote = haut ? 0 : Math.round(Math.min(290, Math.max(250, w * .2))), W = w - cote;
    const main = Math.round(haut ? Math.max(120, Math.min(170, h * .12)) : Math.max(118, Math.min(200, h - W / k))), H = haut ? Math.round(Math.min(W / k, h - main - 330)) : h - main;
    this.debout = false; this.racine.classList.toggle('haut', haut); for (const [n, x] of Object.entries({ W, H, M: main })) this.racine.style.setProperty('--' + n, x + 'px'); return [W, H];
  }
  recevoir(m) {
    if (m.t === 'touche') return this.panneau.touche(m);
    if (m.t === 'refus') return this.dire(MESSAGES[m.code] ?? 'Ce coup n’est pas possible.');
    if (m.t === 'etat') { this.panneau.raz(); this.panneau.vu = null; this.panneau.pigees = []; this.recents = m.recents ?? []; m.cotes = m.seats.map(() => 0); }
    super.recevoir(m);
  }
  async derouler() { await super.derouler(); if (!this.occupe && this.v && !this.mort) this.dessus(); }
  async montrer(e) { this.recents = e.recents ?? []; for (const x of e.ev) if (!x.j && ['pige', 'voie', 'garde'].includes(x.t)) this.panneau.pigees = x.t !== 'pige' ? [] : [...this.v.pige ? this.panneau.pigees : [], { c: x.c, vue: true }]; const avant = this.v.J[0]; await super.montrer(e);
    // Votre trajet vient d'être complété : on le tamponne tout de suite.
    if (e.ev.some(x => x.t === 'voie' && !x.j)) for (const k of e.state.J[0].t) if (!G.reussi(avant, k) && G.reussi(e.state.J[0], k) && !this.mort) { const ms = 1500 * this.allure(), oter = this.juger(0, G.TRAJETS[k], true, ms); await this.pause(ms); oter(); } }
  cible(j, nom) {
    const e = this.racine.querySelector(j ? `[data-robot="${j}"]` : nom === 'dos-trajet' ? '.milieu' : `.tas[data-c="${nom}"]`) ?? this.racine.querySelector('.bande'), r = e.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: 0 };
  }
  dessus() {
    const v = this.v, p = this.panneau, L = p ? p.montrees() : [], l = this.choix && G.LIAISONS[this.choix[0]], cote = this.racine.classList.contains('haut') ? 'en bas' : 'à droite';
    if (this.trajet) L.push(this.trajet);
    this.haut.innerHTML = P.lignes(this.g, L) + P.gares(this.g, 0, l ? [l.a, l.b] : L.filter(x => x.plein).flatMap(x => [x.a, x.b])) + P.interfaceTable(v, [], this.g, { solo: true, cotes: [], quart: 0, choix: this.choix, carte: this.carte, bulle: l && [P.motVoie(this.choix[0]), `À confirmer ${cote}`], avis: this.avis || this.note, avisHaut: !this.avis, mot: this.mot || (this.carte !== null && v.tour === 0 ? 'Touchez-la encore pour la prendre' : '') });
    this.placer(); p?.dessiner();
  }
  toucher(x, y) {
    const v = this.v, dans = (r, m = 5) => x > r.x - m && x < r.x + r.w + m && y > r.y - m && y < r.y + r.h + m; if (!v || ouverte()) return;
    if (this.occupe || this.file.length) return this.passer();
    if (v.phase === 'choix') return this.dire('Choisissez d’abord vos trajets'); if (v.phase === 'fin') return this.resultat();
    if (this.toucherBulle(x, y)) return;
    const l = R.touchee(this.g, this.pos, x, y); if (l >= 0) { const J = v.J[l]; return this.dire(`${l ? this.places[l].nom : 'Vous'} : ${J.pts} point${J.pts > 1 ? 's' : ''}, ${J.w} wagon${J.w > 1 ? 's' : ''}`); }
    this.agir(x, y, v, P.disposition(this.g, false), dans);
  }
  resultat(fete) { super.resultat(fete); this.liaison.dire({ t: 'vu' }); this.dessus(); }
}

// Ce que montrerait le téléphone, réparti autour de la carte. Il lit la même partie que l'écran, au même moment.
class Panneau extends Telephone {
  constructor(racine, solo) {
    super(racine, () => solo.quitter()); racine.className = 'telephone panneau'; this.solo = solo; this.moi = 0; this.vu = null; this.enLigne = true;
    racine.innerHTML = '<aside class="cote-solo"><header></header><ul class="robots"></ul><div class="milieu"></div><div class="pied"></div></aside><div class="bande"></div>';
    for (const k of ['header', '.robots', '.milieu', '.pied', '.bande']) this['e_' + k.replace('.', '')] = racine.querySelector(k);
  }
  get liaison() { return this.solo.liaison; }
  get v() { return this.solo?.v; } set v(_) {}
  get places() { return this.solo?.places ?? []; } set places(_) {}
  get revele() { return this.solo.montree; }
  get occupe() { const s = this.solo; return s.occupe || s.file.length > 0; }
  raz() { this.voie = this.carte = null; this.trajets = false; this.garde = new Set(); }
  dire(t) { this.solo.dire(t); }
  jouer(a) { if (this.occupe || this.solo.mort) return; const avant = [this.voie, this.carte, this.trajets, this.garde]; this.raz(); if (!this.liaison.jouer(a)) { [this.voie, this.carte, this.trajets, this.garde] = avant; this.dessiner(); } }
  menu() { this.solo.menu(); }
  action(d) {
    if (this.occupe && d.a !== 'menu' && d.a !== 'plein' && d.a !== 'trajet') return;
    if (d.a === 'trajet') { this.vu = this.vu === +d.t ? null : +d.t; jouerSon('touche'); return this.solo.dessus(); }
    super.action(d); if (d.a === 'cocher') this.solo.dessus(); if (d.a === 'cote') this.solo.dessus();
  }
  // Les trajets à tracer sur la carte : ceux qu'on choisit, ou celui qu'on vient de toucher.
  montrees() {
    const J = this.j, t = (k, plein) => ({ a: G.TRAJETS[k].a, b: G.TRAJETS[k].b, p: G.TRAJETS[k].p, plein }); if (!J) return [];
    if (J.offre.length && !this.occupe) return J.offre.map(k => t(k, this.garde.has(k))).sort((a, b) => a.plein - b.plein);
    return this.vu !== null && J.t.includes(this.vu) ? [t(this.vu, true)] : [];
  }
  compteurs() { return ''; }
  main() { return ''; }
  dessiner() {
    const s = this.solo, v = this.v, faits = Object.fromEntries(resumer(s.recents).map(x => [x.j, x.texte])); if (!v || !this.e_bande) return; const J = this.j, mien = this.aMoi || v.phase === 'choix', pts = j => v.phase === 'fin' ? s.pos[j] : v.J[j].pts;
    document.body.dataset.joueur = 0; document.body.classList.toggle('tour', mien);
    mettre(this.e_header, `<b>${v.fin > 0 ? 'Dernier tour' : 'Solo'}</b>${boutonPlein()}<button data-a="menu" aria-label="Menu">${petiteIcone('menu')}</button>`);
    const longue = j => s.longue?.[j] ? `<p class="longue">Plus longue ligne : ${s.longue[j]}</p>` : '';
    mettre(this.e_robots, v.J.map((x, j) => j ? `<li data-robot="${j}" class="${v.phase === 'jeu' && v.tour === j || s.compteDe === j ? 'actif' : ''}">${badge(j, 38)}<div><p><b>${echappe(this.places[j].nom)}</b><em>${pts(j)}</em></p><p class="chiffres">${[['wagon', x.w], ['cartes', x.nm], ['trajet', x.nt]].map(([n, z]) => `<span>${petiteIcone(n, 15)}${z}</span>`).join('')}<small>${this.places[j].niveau}</small></p></div>${longue(j)}<p class="fait">${faits[j] ? faits[j].replace(/^./, c => c.toUpperCase()) + '.' : ''}</p></li>` : '').join(''));
    const c = this.voie ? G.LIAISONS[this.voie.i].c[this.voie.k] : this.carte >= 0 && this.carte !== null ? v.table[this.carte] : -1;
    mettre(this.e_bande, `<div class="moi">${badge(0, 46)}<p><b>${pts(0)}</b> point${pts(0) > 1 ? 's' : ''}</p><p><b>${J.w}</b> wagon${J.w > 1 ? 's' : ''}</p>${longue(0)}</div>${super.main(c)}`);
    // Pendant que mon coup se joue sur la carte, le panneau attend sans bouger.
    const fige = this.occupe && mien; this.e_milieu.parentNode.classList.toggle('fige', fige); if (fige) return;
    const [milieu, pied] = this.contenu(); mettre(this.e_milieu, milieu); this.e_pied.hidden = !pied; mettre(this.e_pied, pied);
    const cle = [v.phase, v.tour, !!this.voie, J.offre.length > 0].join(); if (cle !== this.cle) this.e_milieu.scrollTop = 0; this.cle = cle;
  }
  contenu() {
    const v = this.v, J = this.j;
    if (v.phase === 'fin' || J.offre.length && (v.phase === 'choix' || this.aMoi) || this.aMoi && (this.voie || this.trajets || this.carte !== null)) return super.contenu();
    if (v.phase === 'choix') return [`<h1>C’est noté</h1>${this.mesTrajets()}`, ''];
    const aide = v.coups < v.nb * 2 ? '<p class="note">Touchez un trajet pour le voir sur la carte.</p>' : '';
    if (!this.aMoi) return [`<h1>C’est à ${echappe(this.places[v.tour].nom)}</h1><p class="sous">${v.coups < v.nb ? 'Touchez la carte pour aller plus vite.' : '&nbsp;'}</p>${this.pigees.length ? this.prises() : ''}${this.mesTrajets()}${aide}`, ''];
    const passer = this.peutPasser();
    const prise = v.pige && this.pigees.length ? this.prises() : '';
    return [`<h1>${v.pige ? 'Prenez votre deuxième carte' : 'À vous de jouer'}</h1>${prise}<p class="sous">${v.pige ? 'Touchez une des cartes en haut.' : 'Touchez une carte à prendre ou une voie à construire.'}</p>${v.fin > 0 ? '<p class="note">C’est votre dernier tour.</p>' : ''}${this.mesTrajets()}${aide}`,
      passer ? '<button class="or" data-a="passer">Passer mon tour</button>' : v.pige ? '' : `<button data-a="offre" ${v.trajets ? '' : 'disabled'}>Nouveaux trajets<small>${v.trajets ? '3 au choix' : 'il n’y en a plus'}</small></button>`];
  }
}
