// Le téléphone d'un joueur : sa main, ses trajets secrets et ses boutons. Lui seul les reçoit du serveur.
import * as G from './regles.js';
import { RESEAU } from './reseau.js';
import { nomCarte, motVoie } from './plateau.js';
import { offered, enter } from '../../js/fullscreen.js';
import { montrerGuide } from './guide.js';
import { badge, petitSymbole, petiteIcone, echappe, COUL, ENCRE, OR } from './dessins.js';
import { nouvelles } from './nouvelles.js';
import { ouvrir, fermer, ouverte, montrerRegles, MESSAGES, FERMER } from './aide.js';
import { eveille, appeler, ENNUIS } from './liaison.js';
import { Inclinaison, CRANS } from './inclinaison.js';
import { teindre, TEINTES, REPOS } from './teinte.js';

const NOMS = ['rose', 'bleu', 'vert', 'jaune', 'orange', 'mauve', 'turquoise', 'brun', 'locomotive'], V = G.VILLES.map(k => RESEAU.villes[k]), ACCORD = ['roses', 'bleues', 'vertes', 'jaunes', 'orange', 'mauves', 'turquoise', 'brunes', 'locomotives'], SEUL = ['rose', 'bleue', 'verte', 'jaune', 'orange', 'mauve', 'turquoise', 'brune', 'locomotive'];
export const quelles = (c, n) => n > 1 ? `${n} ${c === G.LOCO ? 'locomotives' : 'cartes ' + ACCORD[c]}` : c === G.LOCO ? '1 locomotive' : `1 carte ${SEUL[c]}`;
const pts = n => `${n} point${n > 1 ? 's' : ''}`;
// Une petite carte du Canada avec les deux villes d'un trajet, et au besoin les voies déjà construites.
function petite(trajets, voies = []) {
  const p = i => [V[i].x, V[i].y];
  return `<svg class="mini" viewBox="0 45 1366 950" aria-hidden="true"><image href="img/mini.webp" x="0" y="45" width="1366" height="950" preserveAspectRatio="none"/>${voies.map(i => { const l = G.LIAISONS[i], [x, y] = [p(l.a), p(l.b)]; return `<path d="M${x}L${y}" stroke="#2b1d16" stroke-width="26"/><path d="M${x}L${y}" stroke="${OR}" stroke-width="13"/>`; }).join('')}${[trajets].flat().map(t => { const [A, B] = [p(G.TRAJETS[t].a), p(G.TRAJETS[t].b)]; return `<path d="M${A}L${B}" stroke="#7a2030" stroke-width="22" stroke-dasharray="44 30" fill="none"/>${[A, B].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="38" fill="#fff" stroke="#7a2030" stroke-width="24"/>`).join('')}`; }).join('')}</svg>`;
}

const RELACHE = ['pointerup', 'pointercancel', 'touchend', 'touchcancel', 'blur', 'pagehide'], TENIR = '<button class="tenir">Maintenir pour voir ma main</button>';
// Une vibration courte à votre tour, sur les téléphones qui savent vibrer (Android). Le téléphone ne fait aucun son.
const vibre = () => { try { return localStorage.getItem('trains-vibre') !== 'non'; } catch { return true; } };
// À côté du menu, seulement quand l'appareil peut passer en plein écran et n'y est pas.
export const boutonPlein = () => offered() ? `<button data-a="plein" aria-label="Plein écran">${petiteIcone('plein')}</button>` : '';
export class Telephone {
  constructor(racine, quitter) {
    Object.assign(this, { racine, quitter, v: null, moi: -1, places: [], voie: null, carte: null, trajets: false, garde: new Set(), tenu: null, message: '', enLigne: false, envoi: false, pigees: [], offreVue: false });
    this.penche = new Inclinaison(() => this.incline());
    racine.innerHTML = ''; racine.className = 'telephone';   // « Connexion… » s'en va : les parties de l'écran s'ajoutent, elles ne remplacent rien
    racine.onclick = e => { const b = e.target.closest('[data-a]'); if (b?.dataset.a !== 'incliner' && this.penche.etat === 'demander' && this.penche.permis && this.penche.actif) this.penche.permission(); if (b && !b.disabled) this.action(b.dataset); };
    // Le secret (main et trajets) se voit quand on relève le téléphone, ou le doigt posé sur le bouton. Tout le reste le recache.
    racine.addEventListener('pointerdown', e => { const b = e.target.closest('.tenir'); if (b) this.montrerSecret(b); }); racine.addEventListener('contextmenu', e => e.preventDefault()); racine.addEventListener('touchstart', e => { if (e.target.closest('.tenir')) e.preventDefault(); }, { passive: false });   // pas de menu, de sélection ni de vibration sous le doigt
    this.lache = () => this.cacherSecret(); this.veille = () => { this.cacherSecret(); this.penche.cacher(); if (this.offreVue && document.visibilityState === 'hidden') { this.offreVue = false; this.dessiner(); } };
    for (const n of RELACHE) addEventListener(n, this.lache); document.addEventListener('visibilitychange', this.veille);
    addEventListener('pointerdown', this.leve = () => eveille(), { passive: true });
  }
  pleinChange() { if (this.moi >= 0) this.dessiner(); }
  detruire() { clearTimeout(this.attenteFin); this.penche.detruire(); for (const n of RELACHE) removeEventListener(n, this.lache); document.removeEventListener('visibilitychange', this.veille); removeEventListener('pointerdown', this.leve); }
  montrerSecret(b) {
    this.cacherSecret(); const J = this.j; if (!J?.t) return; const e = this.tenu = document.createElement('div'), reste = J.t.filter(t => !G.reussi(J, t));
    e.className = 'secret'; e.innerHTML = (this.recues ? this.prises(true) : '') + this.main() + this.mesTrajets(this.voie && this.paiements().length ? this.voie.i : -1) + (reste.length ? petite(reste, J.voies) : '');
    const p = this.racine.querySelector('.pied'), cote = p?.offsetLeft > 99; e.style.bottom = (cote || !p ? 0 : this.racine.clientHeight - p.offsetTop) + 'px'; if (cote) e.style.right = this.racine.clientWidth - p.offsetLeft + 'px'; this.racine.append(e);
  }
  cacherSecret() { this.tenu?.remove(); this.tenu = null; }
  // La main et les trajets sont-ils à l'écran ? En solo, oui : personne d'autre ne regarde.
  get voit() { return !!this.solo || this.penche.voit; }
  incline() { if (this.v) this.dessiner(); }
  get j() { return this.v?.J[this.moi]; }
  get aMoi() { return this.v?.phase === 'jeu' && this.v.tour === this.moi && !this.places[this.moi]?.relais; }

  recevoir(m) {
    if (m.t === 'etat') {
      const avant = this.moi === m.side ? this.v : null; this.moi = m.side; this.offreVue = false; this.places = m.seats; this.code = m.code; this.v = m.state; this.devoile = !!m.devoile; this.patienter(); this.recents = m.recents ?? []; this.envoi = false; this.voie = this.carte = null; this.trajets = false; if (!avant || avant.phase === 'fin') { this.garde = new Set(); this.pigees = []; this.recues = false; }
      if (this.v && ouverte() && this.attente) { this.attente = false; fermer(); }
      const t = this.touchee; this.touchee = null; if (t && this.aMoi) this.touche(t);
      if (m.retour) this.dire('Un robot a joué pendant votre absence.'); return this.dessiner();
    }
    if (m.t === 'coups') {
      const avant = this.aMoi; for (const e of m.steps) { for (const x of e.ev) this.raconter(x); this.v = e.state; }
      this.recents = m.steps.at(-1).recents ?? []; if (m.steps.some(e => e.par === this.moi)) this.envoi = false;
      this.voie = this.carte = null; this.trajets = false; if (!this.j.offre.length) this.garde = new Set();
      if (!this.aMoi) this.pioche = false; else { this.recues = false; if (!avant) this.pigees = []; }
      if (this.aMoi && !avant) { if (ouverte()) fermer(); if (vibre()) navigator.vibrate?.(80); }
      this.patienter(); return this.dessiner();
    }
    if (m.t === 'devoile') { this.devoile = true; if (vibre()) navigator.vibrate?.(80); return this.dessiner(); }
    if (m.t === 'presents') { const seul = m.table === false; if (seul !== !!this.sansTable) { this.sansTable = seul; if (this.v?.phase === 'fin') this.dessiner(); } this.places = m.seats; if (!this.v || this.places[this.moi]?.relais !== this.relais) { this.relais = this.places[this.moi]?.relais; this.dessiner(); } return; }
    if (m.t === 'lache') { const nom = this.places[m.side]?.nom; return this.dire(`${nom} a repris son propre téléphone.`); }
    if (m.t === 'partage') { this.liaison.ajouter({ side: m.side, token: m.jeton }); fermer(); return this.dire(`Ce téléphone joue aussi pour ${this.places[m.side].nom}.`); }
    if (m.t === 'touche') { if (this.passage() !== null) { this.touchee = m; return; } return this.touche(m); }
    if (m.t === 'refus') { this.envoi = false; this.dire(MESSAGES[m.code] ?? 'Ce coup n’est pas possible.'); }
  }
  // Le gagnant se dévoile d'abord sur l'iPad. S'il est parti ou si c'est très long, un bouton montre le résultat quand même.
  get revele() { return this.devoile || this.force; }
  patienter() { if (this.v?.phase !== 'fin') { this.force = this.tard = false; clearTimeout(this.attenteFin); this.attenteFin = null; } else if (!this.devoile) { this.attenteFin ??= setTimeout(() => { this.tard = true; this.dessiner(); }, 300000); this.attenteFin.unref?.(); } }
  connexion(oui) { this.enLigne = oui; this.envoi = false; this.dessiner(); }
  // ---------- un téléphone pour plusieurs joueurs
  get tient() { return this.liaison?.avec?.map(x => x.side) ?? []; }
  // La place à qui passer le téléphone maintenant, ou null : c'est son tour, ou elle doit choisir ses trajets.
  passage() {
    const v = this.v, T = this.tient; if (!v || !T.length) return null;
    if (v.phase === 'choix') return this.j.offre.length ? null : T.find(k => v.J[k].no) ?? null;
    return v.phase === 'jeu' && T.includes(v.tour) && !this.places[v.tour].relais ? v.tour : null;
  }
  ajouterJoueur() {
    ouvrir(`<h2>Un joueur de plus</h2><p>Vous partagez ce téléphone. À chaque tour, il demande de passer à l’autre joueur, et les mains restent cachées.</p><form class="nom"><label for="nom2">Son nom</label><input id="nom2" maxlength="12" autocomplete="off"></form><div class="rang"><button class="or" data-m="oui">Ajouter</button><button data-a="fermer">Retour</button></div>`, async (d, b) => {
      b.disabled = true; const r = await appeler(`parties/${this.code}/rejoindre`, { name: document.getElementById('nom2').value.trim() }); fermer();
      r.error ? this.dire(ENNUIS[r.error] ?? ENNUIS.network) : this.liaison.ajouter({ side: r.side, token: r.token });
    });
  }
  partager() {
    const autres = this.places.map((p, j) => j).filter(j => this.places[j].genre === 'joueur' && j !== this.moi && !this.tient.includes(j) && this.places[j].relais !== 'fin');
    ouvrir(`<h2>Partager ce téléphone</h2><p>Un joueur n’a plus de téléphone ? Il peut continuer sur le vôtre. À chaque tour, le jeu demande de passer le téléphone, et les mains restent cachées. S’il rouvre la partie sur son téléphone, il y reprend sa place.</p><div class="rang">${autres.map(j => `<button data-avec="${j}">Jouer aussi avec ${echappe(this.places[j].nom)}</button>`).join('') || '<p>Personne d’autre n’a besoin de ce téléphone.</p>'}<button class="or" data-a="fermer">Retour</button></div>`, d => { if (d.avec) this.liaison.dire({ t: 'partage', side: +d.avec }); });
  }
  // Ce qui vient de se passer. Les cartes qu'on a prises se revoient avec la main.
  raconter(x) {
    const qui = x.j === undefined ? '' : x.j === this.moi ? 'Vous' : this.places[x.j]?.nom, tu = x.j === this.moi;
    if (tu && ['pige', 'voie', 'garde'].includes(x.t)) { const c = { c: x.c, vue: x.k >= 0 }; this.pigees = x.t !== 'pige' ? [] : this.v?.pige ? [...this.pigees, c] : [c]; this.recues = x.t === 'pige'; }
    if (x.t === 'debut') this.dire(x.j === this.moi ? 'Vous commencez !' : `${qui} commence !`, 4000);
    if (x.t === 'dernier') this.dire('Dernier tour !', 5000);
  }
  // Un endroit touché sur l'iPad pendant mon tour.
  touche(m) {
    if (!this.aMoi || this.j.offre.length) return; if (ouverte()) fermer();
    this.voie = this.carte = null; this.trajets = this.pioche = false;
    if (m.carte === -2) this.trajets = !this.v.pige; else if (m.carte !== null) this.carte = m.carte; else if (m.i >= 0 && !this.v.pige) this.voie = { i: m.i, k: m.k, p: 0 };
    this.dessiner();
  }
  dire(t, ms = 3200) { this.message = t; this.dessiner(); clearTimeout(this.fin); this.fin = setTimeout(() => { this.message = ''; this.dessiner(); }, ms); }
  jouer(a) { if (this.envoi) return; this.envoi = true; if (!this.liaison.jouer(a)) { this.envoi = false; return this.dire('Connexion perdue, on réessaie…'); } setTimeout(() => { this.envoi = false; }, 2500); if (a.type === 'garder') { this.offreVue = false; this.dessiner(); } }
  retour() { this.pioche = false; this.voie = this.carte = null; this.trajets = false; this.liaison.dire({ t: 'vise', i: -1, carte: null }); this.dessiner(); }

  action(d) {
    const a = d.a;
    if (a === 'menu') return this.menu();
    if (a === 'plein') return enter();
    if (a === 'ajouter') return this.ajouterJoueur();
    if (a === 'passe') { this.liaison.changer(this.passage()); return; }
    if (a === 'forcer') { this.force = true; return this.dessiner(); }
    if (a === 'retour') return this.retour();
    if (a === 'continuer') { this.recues = false; return this.dessiner(); }
    if (a === 'piger') { this.pioche = true; return this.dessiner(); }
    if (a === 'prendre') return this.jouer({ type: 'piger', k: +d.k });
    if (a === 'incliner') return this.penche.permission();
    if (a === 'offre') { this.trajets = true; return this.dessiner(); }
    if (a === 'offreOui') return this.jouer({ type: 'offre' });
    if (a === 'passer') return this.jouer({ type: 'passer' });
    if (a === 'paiement') { this.voie.p = +d.n; return this.dessiner(); }
    if (a === 'cote') { this.voie = { i: this.voie.i, k: 1 - this.voie.k, p: 0 }; this.liaison.dire({ t: 'vise', i: this.voie.i, k: this.voie.k, carte: null }); return this.dessiner(); }
    if (a === 'construire') { const p = this.paiements()[this.voie.p], { n } = G.LIAISONS[this.voie.i]; if (!p || this.envoi) return; this.jouer({ type: 'construire', i: this.voie.i, k: this.voie.k, q: p.q, l: p.l }); if (!this.solo) this.lancer(n, p); return; }
    if (a === 'cocher') { const t = +d.t; this.garde.has(t) ? this.garde.delete(t) : this.garde.add(t); return this.dessiner(); }
    if (a === 'voirOffre') { this.offreVue = true; return this.dessiner(); }
    if (a === 'garder') return this.jouer({ type: 'garder', trajets: [...this.garde] });
    if (a === 'encore') return this.liaison.dire({ t: 'revanche' });
    if (a === 'reprendre') return this.liaison.dire({ t: 'relais', comment: null });
    if (a === 'regles') return montrerRegles();
    if (a === 'guide') return montrerGuide('table');
    if (a === 'quitter') return this.quitter();
  }
  // Les cartes payées sortent par le haut du téléphone, pendant qu'elles arrivent sur l'iPad.
  lancer(n, { q, l }) {
    const e = document.createElement('div'), L = [...Array(n - l).fill(q), ...Array(l).fill(G.LOCO)]; e.className = 'lancer'; e.innerHTML = L.map((c, k) => `<img src="img/carte-${nomCarte(c)}.webp" alt="" style="--n:${k - (L.length - 1) / 2};--d:${k * 55}ms">`).join('');
    this.racine.append(e); setTimeout(() => e.remove(), 1100);
  }
  // Par défaut, le paiement qui garde les locomotives, puis les couleurs qu'on a en plus grand nombre.
  paiements() { const { i, k } = this.voie; return G.libre(this.v, i, k, this.moi) && this.j.w >= G.LIAISONS[i].n ? G.paiements(this.j.m, i, k) : []; }

  // ---------- écrans
  dessiner() {
    if (!this.code) return; this.cacherSecret();
    const e = this.racine, passe = this.passage(), mien = passe !== null || !this.v || this.v.phase !== 'jeu' || this.aMoi; document.body.dataset.joueur = passe ?? this.moi; document.body.classList.toggle('tour', mien); document.body.classList.add('tel'); teindre(...mien ? TEINTES[passe ?? this.moi] ?? REPOS : REPOS);
    const [milieu, bas] = this.contenu(), P = this.parties ??= ['tete', 'milieu', 'pied', 'mot'].map(c => { const d = document.createElement('div'); d.className = c; if (c === 'mot') d.setAttribute('role', 'status'); e.append(d); return d; });
    // Seules les parties qui changent sont récrites : un bouton qu'on est en train de toucher reste en place.
    [this.entete(), milieu, bas, this.message || !this.enLigne ? `<p class="bandeau">${this.enLigne ? echappe(this.message) : 'Connexion perdue, on réessaie…'}</p>` : ''].forEach((h, k) => { if (P[k].ecrit !== h) { P[k].ecrit = h; P[k].innerHTML = h; } P[k].hidden = !h; });
    const cle = [this.v?.tour, !!this.voie, this.v?.phase, passe, this.voit].join(); if (cle !== this.cle) P[1].scrollTop = 0; this.cle = cle;
    // Téléphone couché : la vue dit où va chaque partie (feuille de style, tout à la fin).
    const vue = this.vue(); for (const c of ['v-main', 'v-piger', 'v-voie']) e.classList.toggle(c, c === vue); e.classList.toggle('sans-pied', !bas); e.classList.toggle('deux-boutons', offered());
  }
  // Quel écran est montré : la main au complet, les cartes à prendre, la voie à construire, ou un écran simple.
  vue() {
    const v = this.v, J = this.j; if (!v || v.phase !== 'jeu' || this.recues && !this.aMoi && this.pigees.length || this.passage() !== null || this.places[this.moi]?.relais || J.offre.length) return '';
    if (!this.aMoi) return 'v-main'; if (this.voie) return 'v-voie'; if (this.trajets || this.carte !== null) return '';
    return v.pige || this.pioche ? 'v-piger' : 'v-main';
  }
  entete() {
    return `<header>${badge(this.moi, 40)}<b>${echappe(this.places[this.moi]?.nom ?? '')}</b>${boutonPlein()}<button data-a="menu" aria-label="Menu">${petiteIcone('menu')}</button></header>`;
  }
  compteurs() { const J = this.j; return `<div class="compteurs"><span><b>${J.pts}</b> point${J.pts > 1 ? 's' : ''}</span><span><b>${J.w}</b> wagon${J.w > 1 ? 's' : ''}</span><span><b>${G.total(J.m)}</b> cartes</span></div>`; }
  main(choisie = -1, pleines = false) {
    const m = this.j.m, neuves = c => this.pigees.filter(x => x.c === c).length;
    return `<div class="main">${m.map((n, c) => pleines && !n ? '' : `<div class="tas ${n ? '' : 'vide'} ${c === choisie ? 'choisi' : ''}" data-c="${nomCarte(c)}" data-n="${Math.min(n, 4)}" style="--c:${COUL[nomCarte(c)]};--e:${ENCRE[nomCarte(c)]}" aria-label="${n ? quelles(c, n) : quelles(c, 1).replace('1', 'aucune')}"><img src="img/wagon-${nomCarte(c)}.webp" alt=""><span>${petitSymbole(nomCarte(c), 19)}<b>${n}</b></span>${neuves(c) ? `<i class="plus">+${neuves(c)}</i>` : ''}</div>`).join('')}</div>`;
  }
  // plus : la voie qu'on regarde. Les trajets qu'elle réussirait sont marqués.
  mesTrajets(plus = -1) {
    const J = this.j, avec = plus < 0 ? J : { voies: [...J.voies, plus] }, T = J.t.map(t => ({ t, ok: G.reussi(J, t), va: plus >= 0 && !G.reussi(J, t) && G.reussi(avec, t) })).sort((a, b) => a.ok - b.ok || G.TRAJETS[b.t].p - G.TRAJETS[a.t].p);
    return `<h3>Vos trajets secrets <small>${T.filter(x => x.ok).length} sur ${T.length} réussi${T.filter(x => x.ok).length > 1 ? 's' : ''}</small></h3><div class="trajets">${T.map(({ t, ok, va }) => `<button class="trajet ${va ? 'va' : ''} ${this.vu === t ? 'vu' : ''} ${ok ? 'ok' : this.v.phase === 'fin' ? 'rate' : ''}" data-a="trajet" data-t="${t}"><i>${G.TRAJETS[t].p}</i><b>${G.NOM[G.TRAJETS[t].a]} – ${G.NOM[G.TRAJETS[t].b]}${va ? '<small>Réussi avec cette voie</small>' : ''}</b><u>${ok ? petiteIcone('ok', 18) : this.v.phase === 'fin' ? '✕' : ''}</u></button>`).join('')}</div>`;
  }
  contenu() {
    const v = this.v, J = this.j;
    if (!v) return this.salon();
    // Les cartes qu'on vient de prendre restent à l'écran jusqu'à « Continuer ». Sur l'iPad, le tour est déjà passé au suivant.
    if (this.recues && !this.solo && v.phase === 'jeu' && !this.aMoi && this.pigees.length) return [`<div class="centre haut"><h1>${this.pigees.length > 1 ? 'Vos deux cartes' : 'Votre carte'}</h1>${this.prises()}</div>${this.voit ? this.main() : ''}`, `<button class="or" data-a="continuer">Continuer</button>${this.tenir()}`];
    const k = this.passage(); if (k !== null) return [`<div class="centre">${badge(k, 84)}<h1>Passez le téléphone à ${echappe(this.places[k].nom)}</h1><p>${echappe(this.places[k].nom)}, touchez le bouton quand vous l’avez en main.</p></div>`, `<button class="or" data-a="passe">C’est moi, ${echappe(this.places[k].nom)}</button>`];
    if (v.phase === 'fin') return this.resultat();
    if (this.places[this.moi]?.relais) return [`<div class="centre"><h1>Un robot joue à votre place</h1>${this.places[this.moi].relais === 'temp' ? '<p>Vous pouvez reprendre quand vous voulez.</p>' : ''}</div>`, this.places[this.moi].relais === 'temp' ? '<button class="or" data-a="reprendre">Reprendre ma place</button>' : ''];
    if (J.offre.length && !this.envoi && (v.phase === 'choix' || this.aMoi)) {
      // Le téléphone est souvent posé à plat : les trajets attendent qu'on le prenne en main.
      if (!this.voit && !this.offreVue) return [`<div class="centre"><h1>Vos trajets secrets sont arrivés</h1><p>${this.penche.marche ? 'Relevez le téléphone vers vous pour les voir.' : 'Prenez le téléphone et tenez-le vers vous, à l’abri des autres.'}</p>${this.eventail(0, J.offre.length)}</div>${this.inviter()}`, `<button class="${this.penche.marche ? '' : 'or'}" data-a="voirOffre">${this.penche.marche ? 'Les voir sans relever' : 'Voir mes trajets'}</button>`];
      return this.offre();
    }
    if (v.phase === 'choix' || J.offre.length) return [`<div class="centre"><h1>C’est noté</h1><p>La partie commence quand tout le monde a choisi ses trajets.</p></div>${this.cachees()}${this.inviter()}`, this.envoi || this.voit ? '' : TENIR];
    if (!this.aMoi) return this.attendreTour();
    if (this.voie) return this.confirmer();
    if (this.trajets) return [`<div class="centre"><h1>Prendre de nouveaux trajets ?</h1><p>Vous en recevez 3 et vous en gardez au moins 1. C’est votre tour au complet, et un trajet raté enlève ses points à la fin.</p></div>`, '<button class="or" data-a="offreOui">Voir 3 trajets</button><button data-a="retour">Retour</button>'];
    if (this.carte !== null) { const c = this.carte < 0 ? -1 : v.table[this.carte]; if (c !== null && c !== undefined) return [`${this.compteurs()}<h1>${c < 0 ? 'Prendre la carte du dessus ?' : `Prendre ${c === G.LOCO ? 'la locomotive' : 'la carte ' + SEUL[c]} ?`}</h1><img class="grande" src="img/carte-${c < 0 ? 'dos' : nomCarte(c)}.webp" alt="">${c === G.LOCO ? '<p class="note">Une locomotive visible compte pour 2 cartes.</p>' : ''}${this.cachees(c, false)}`, `<button class="or" data-a="prendre" data-k="${this.carte}">Prendre</button><button data-a="retour">Retour</button>`]; }
    if ((v.pige || this.pioche) && !this.solo) return this.piger();
    const fini = v.fin > 0 ? '<p class="note">C’est votre dernier tour.</p>' : '', passer = this.peutPasser();
    return [`${this.compteurs()}<h1>À vous de jouer${v.fin > 0 ? '<small> : dernier tour</small>' : ''}</h1><p class="sous">Touchez une carte ou une voie sur l’iPad.</p>${fini}${this.cachees()}${nouvelles(this.recents, this.places)}`,
      (passer ? '<button class="or" data-a="passer">Passer mon tour</button>' : `<button class="or" data-a="piger">Piger deux cartes<small>visibles ou au hasard</small></button><button data-a="offre" ${v.trajets ? '' : 'disabled'}>Nouveaux trajets<small>${v.trajets ? '3 au choix' : 'il n’y en a plus'}</small></button>`) + this.tenir()];
  }
  // La main et les trajets, ou le dos des cartes quand ils sont cachés. Le nombre de cartes de chacun est déjà sur l'iPad.
  cachees(choisie = -1, trajets = true) { return this.voit ? this.main(choisie) + (trajets && !this.solo ? this.mesTrajets() : '') : this.solo ? '' : this.eventail(Math.min(10, this.j.nm), trajets ? Math.min(6, this.j.nt) : 0) + `<p class="sous">${this.penche.marche ? 'Relevez le téléphone pour voir votre main.' : ''}</p>`; }
  eventail(n, T) { const dos = (k, nom) => `<img src="img/carte-${nom}.webp" alt="" style="--n:${k}">`; return (n ? `<div class="dos">${Array.from({ length: n }, (_, k) => dos(k - (n - 1) / 2, 'dos')).join('')}</div>` : '') + (T ? `<div class="dos petits">${Array.from({ length: T }, (_, k) => dos(k - (T - 1) / 2, 'dos-trajet')).join('')}</div>` : ''); }
  tenir() { return this.voit ? '' : TENIR; }
  // La permission de l'iPhone, demandée une fois sur un bouton clair.
  inviter() { return this.penche.etat === 'demander' && this.penche.actif && !this.penche.permis ? '<div class="incliner"><b>Relevez pour voir, à plat pour cacher</b><p>Pour cacher vos cartes quand le téléphone est sur la table, le jeu doit sentir son inclinaison. L’iPhone va vous demander la permission.</p><button class="or" data-a="incliner">Activer l’inclinaison</button></div>' : ''; }
  reglerInclinaison() {
    const p = this.penche, { montre } = CRANS[p.cran], dire = { absent: 'Cet appareil n’a pas de capteur d’inclinaison. Gardez le doigt sur le bouton pour voir votre main.', refuse: 'L’iPhone a noté un refus. Pour changer d’avis, fermez complètement Safari ou l’app, rouvrez la partie, puis touchez « Activer l’inclinaison ».', demander: 'L’iPhone va vous demander la permission de lire l’inclinaison.', attente: 'On attend le capteur. Bougez un peu le téléphone.' }[p.etat], rayon = (a, l) => `${(20 + l * Math.cos(a * Math.PI / 180)).toFixed(1)} ${(128 - l * Math.sin(a * Math.PI / 180)).toFixed(1)}`;
    p.suivre = null; ouvrir(`<h2>Inclinaison</h2><p>Relevé vers vous, le téléphone montre votre main et vos trajets. À plat, il les cache.</p><div class="bascules"><button class="bascule" role="switch" aria-checked="${p.actif}" data-i="actif"><span><b>Relever pour voir</b>${p.actif ? 'Activé' : 'Désactivé : gardez le doigt sur le bouton'}</span><i></i></button></div>${p.actif ? `${p.etat === 'demander' ? '<button class="or plein" data-i="permission">Activer l’inclinaison</button>' : ''}${dire ? `<p class="note">${dire}</p>` : `<svg class="angle" viewBox="0 0 190 140"><path d="M20 128H180" stroke="#8d7558" stroke-width="5" stroke-linecap="round"/><path d="M20 128L${rayon(montre, 120)}" stroke="#b3232c" stroke-width="2.5" stroke-dasharray="5 6"/><g id="aiguille"><path d="M20 124H128" stroke="#2b1d16" stroke-width="9" stroke-linecap="round"/></g></svg><p class="note" id="angle">&nbsp;</p>`}<h3>La main se montre quand le téléphone est</h3><div class="seg">${CRANS.map((c, k) => `<button data-i="cran" data-k="${k}" aria-pressed="${k === p.cran}">${c.nom}</button>`).join('')}</div>` : ''}${FERMER}`, d => {
      if (d.i === 'actif') p.regler('actif', !p.actif); else if (d.i === 'cran') p.regler('cran', +d.k); else if (d.i === 'permission') return p.permission().then(() => ouverte() && this.reglerInclinaison()); else return; this.reglerInclinaison();
    });
    const A = document.getElementById('aiguille'), mot = document.getElementById('angle'); if (A) p.suivre = (a, oui) => { if (!ouverte()) { p.suivre = null; return; } A.setAttribute('transform', `rotate(${-a.toFixed(1)} 20 128)`); mot.textContent = `${Math.round(a)}°, ${oui ? 'main visible' : 'main cachée'}`; };
  }
  peutPasser() { const v = this.v; return G.peutPasser({ ...v, trajets: { length: v.trajets }, pioche: { length: v.pioche }, defausse: { length: v.defausse }, J: v.J.map((x, j) => j === this.moi ? x : { ...x, offre: [] }) }, this.moi); }
  salon() {
    const libres = this.places.some(x => !x.prise);
    return [`<div class="centre"><h1>Vous êtes à la table</h1><p>${libres ? 'On attend les autres joueurs.' : 'Regardez l’iPad : chacun y touche sa place.'}</p><ul class="gens">${this.places.map((x, j) => `<li>${badge(j)}<b>${x.prise ? echappe(x.nom) : 'Place libre'}</b>${x.genre === 'robot' ? ` robot ${x.niveau}` : j === this.moi ? ' (vous)' : this.tient.includes(j) ? ' (sur ce téléphone)' : ''}</li>`).join('')}</ul></div>${this.inviter()}`, `<button class="${this.inviter() ? '' : 'or'}" data-a="guide">Voir comment jouer</button>${libres ? '<button data-a="ajouter">Ajouter un joueur sur ce téléphone</button>' : ''}<button data-a="quitter">Quitter</button>`];
  }
  offre() {
    const debut = this.v.phase === 'choix', min = debut ? G.GARDER : 1, n = [...this.garde].filter(t => this.j.offre.includes(t)).length;
    return [`<h1>${debut ? 'Choisissez vos trajets' : 'Vos nouveaux trajets'}</h1><p class="sous">Gardez au moins ${min} trajet${min > 1 ? 's' : ''} sur ${this.j.offre.length}. Un trajet raté enlève ses points à la fin.</p>${this.solo ? '' : '<p class="note">Tenez le téléphone vers vous : ils sont secrets.</p>'}${this.main(-1, true)}<div class="offre ${this.j.offre.length > 3 ? 'serre' : ''}">${this.j.offre.map(t => { const { a, b, p } = G.TRAJETS[t], oui = this.garde.has(t); return `<button class="billet" data-a="cocher" data-t="${t}" aria-pressed="${oui}">${petite(t, this.j.voies)}<span><b>${G.NOM[a]}</b><b>${G.NOM[b]}</b><em>${p}<small> points</small></em></span><u>${oui ? petiteIcone('ok', 20) : ''}</u></button>`; }).join('')}</div>`,
      `<button class="or" data-a="garder" ${n < min ? 'disabled' : ''}>${n < min ? `Encore ${min - n} à choisir` : `Garder ${n > 1 ? `ces ${n} trajets` : 'ce trajet'}`}</button>`];
  }
  confirmer() {
    const { i, k, p } = this.voie, l = G.LIAISONS[i], J = this.j, c = l.c[k], P = this.paiements(), choix = P[p], apres = [...J.voies, i], double = l.c.length > 1 && l.c[0] !== l.c[1] && G.libre(this.v, i, 1 - k, this.moi);
    const reussit = !this.voit ? [] : J.t.filter(t => !G.reussi(J, t) && G.relie(apres, G.TRAJETS[t].a, G.TRAJETS[t].b)), nom = c < 0 ? 'gris' : nomCarte(c);
    const manque = () => { if (J.w < l.n) return `Il vous reste ${J.w} wagon${J.w > 1 ? 's' : ''}, il en faut ${l.n}.`; const t = c < 0 ? Math.max(...J.m.slice(0, 8)) : J.m[c], x = l.n - t - J.m[G.LOCO]; return `Il vous manque ${x} carte${x > 1 ? 's' : ''}${c < 0 ? ' d’une même couleur' : ' ' + (x > 1 ? ACCORD : SEUL)[c]}${J.m[G.LOCO] ? ', même avec vos locomotives' : ' ou des locomotives'}.`; };
    return [`<h1>${choix ? c < 0 ? 'Construire cette voie ?' : `Construire la voie ${SEUL[c]} ?` : 'Pas encore assez'}</h1><div class="voie"><b>${G.NOM[l.a]} – ${G.NOM[l.b]}</b><div class="cases">${Array(l.n).fill(`<i style="background:${COUL[nom]}">${c < 0 ? '' : petitSymbole(nom, 18)}</i>`).join('')}</div><span>${c < 0 ? 'Voie grise : une seule couleur, au choix' : `Voie ${SEUL[c]} : ${motVoie(i)}`}</span></div>
      ${choix ? `${!this.voit ? `<p class="note">Vos cartes sont choisies pour vous. ${this.penche.marche ? 'Relevez le téléphone' : 'Maintenez le bouton'} pour les voir.</p>` : `<h3>Vous payez avec</h3><div class="paie">${P.map((x, n) => `<button data-a="paiement" data-n="${n}" aria-pressed="${n === p}">${Array(l.n - x.l).fill(petitSymbole(nomCarte(x.q), 24)).join('')}${Array(x.l).fill(petitSymbole('locomotive', 24)).join('')}<span>${[l.n - x.l ? quelles(x.q, l.n - x.l) : '', x.l ? quelles(G.LOCO, x.l) : ''].filter(Boolean).join(' et ')}</span></button>`).join('')}</div>`}
      <div class="bilan"><span>Points<b>${J.pts} → <em>${J.pts + G.POINTS[l.n]}</em></b></span><span>Wagons<b>${J.w} → <em>${J.w - l.n}</em></b></span></div>${this.bareme(l.n)}${reussit.map(t => `<p class="reussit">${petiteIcone('trajet')}<span>Réussit votre trajet<b>${G.NOM[G.TRAJETS[t].a]} – ${G.NOM[G.TRAJETS[t].b]}, ${pts(G.TRAJETS[t].p)}</b></span></p>`).join('')}` : `<p class="note">${this.voit ? manque() : J.w < l.n ? manque() : 'Il vous manque des cartes pour cette voie.'}</p>${this.cachees(c, false)}`}`,
      `${choix ? `<button class="or" data-a="construire">Construire<small>${pts(G.POINTS[l.n])}</small></button>` : ''}<button data-a="retour">Retour</button>${double ? `<button data-a="cote">${l.c[1 - k] < 0 ? 'L’autre côté (gris)' : `Prendre plutôt la ${SEUL[l.c[1 - k]]}`}</button>` : ''}${this.tenir()}`];
  }
  // Les cartes prises, en grand, avec leur nom. Une carte du paquet reste de dos tant que la main est cachée : on la voit en relevant le téléphone.
  prises(voit = this.voit) {
    const L = this.pigees.map(x => ({ c: x.c, oui: voit || x.vue })), cachee = L.some(x => !x.oui);
    return `<div class="prises n${L.length}">${L.map(({ c, oui }) => `<figure><img src="img/carte-${oui ? nomCarte(c) : 'dos'}.webp" alt=""><figcaption>${oui ? `<small>Vous avez pigé</small><b>${NOMS[c]}</b>` : '<small>Vous avez pigé</small><b>une carte au hasard</b>'}</figcaption></figure>`).join('')}</div>${cachee ? `<p class="note">${this.penche.marche ? 'Relevez le téléphone pour la voir.' : 'Maintenez le bouton pour la voir.'}</p>` : ''}`;
  }
  // Le barème : ce que vaut une voie, selon sa longueur. n : la longueur de celle qu'on regarde.
  bareme(n) { return `<table class="bareme" aria-label="Points selon le nombre de wagons"><tr><th>Wagons</th>${[1, 2, 3, 4, 5, 6].map(x => `<td class="${x === n ? 'ici' : ''}">${x}</td>`).join('')}</tr><tr><th>Points</th>${[1, 2, 3, 4, 5, 6].map(x => `<td class="${x === n ? 'ici' : ''}">${G.POINTS[x]}</td>`).join('')}</tr></table>`; }
  attendreTour() {
    const v = this.v, qui = this.places[v.tour];
    return [`${this.compteurs()}<div class="autre ${this.voit ? 'petit' : ''}">${badge(v.tour, this.voit ? 34 : 64)}<h1>C’est à ${echappe(qui.nom)}</h1>${this.voit ? '' : '<p>Votre main et vos trajets sont cachés.</p>'}</div>${this.cachees()}${nouvelles(this.recents, this.places)}`, this.tenir()];
  }
  // L'écran pour prendre ses cartes. Il reste ouvert jusqu'à la deuxième, même si la première a été prise sur l'iPad.
  piger() {
    const v = this.v, prise = v.pige ? this.pigees.at(-1) : undefined;
    return [`<h1>${v.pige ? 'Prenez votre deuxième carte' : 'Prenez une carte'}</h1>${prise !== undefined ? this.prises() : ''}<div class="table-cartes ${v.pige ? 'serre' : ''}">${v.table.map((c, k) => c === null ? '<i></i>' : `<button data-a="prendre" data-k="${k}" ${G.peutPrendre(v, k) ? '' : 'disabled'} aria-label="${quelles(c, 1)}"><img src="img/carte-${nomCarte(c)}.webp" alt=""></button>`).join('')}<button data-a="prendre" data-k="-1" ${v.pioche + v.defausse ? '' : 'disabled'} aria-label="Au hasard"><img src="img/carte-dos.webp" alt=""></button></div><p class="sous">${v.pige && v.table.includes(G.LOCO) ? 'Une locomotive visible compte pour 2 cartes : pas en deuxième.' : 'Le dos vert, c’est une carte au hasard.'}${!v.pige && v.table.includes(G.LOCO) ? ' Une locomotive visible compte pour 2 cartes.' : ''}</p>${this.cachees(-1, false)}`, `${v.pige ? '' : '<button data-a="retour">Retour</button>'}${this.tenir()}`];
  }
  resultat() {
    if (!this.revele) return [`<div class="centre"><h1>On compte les points</h1><p>${this.solo ? 'Regardez la carte : le gagnant est dévoilé à la fin.' : 'Regardez l’iPad : le gagnant est dévoilé à la fin.'}</p><p class="note">Un toucher sur la carte passe à la suite. Deux touchers rapides passent tout.</p></div>`, !this.solo && (this.sansTable || this.tard) ? '<button data-a="forcer">Voir le résultat ici</button>' : ''];
    const { J, ordre, gagnants } = this.v.score, x = J[this.moi], gagne = gagnants.includes(this.moi), signe = n => n > 0 ? '+' + n : n < 0 ? '−' + -n : '0', somme = oui => x.t.filter(y => y.ok === oui).reduce((t, { k }) => t + G.TRAJETS[k].p, 0);
    return [`<div class="centre">${badge(ordre[0], 64)}<h1>${gagne ? gagnants.length > 1 ? 'Victoire partagée !' : 'Victoire !' : `${echappe(this.places[ordre[0]].nom)} gagne`}</h1></div><ul class="rangs">${ordre.map(j => `<li class="${j === this.moi ? 'moi' : ''}">${badge(j)}<b>${echappe(this.places[j].nom)}</b><em>${J[j].total}</em></li>`).join('')}</ul><div class="bilan trois"><span>Voies<b>${x.voies}</b></span><span>Trajets réussis<b>${signe(somme(true))}</b></span><span>Trajets ratés<b>${signe(-somme(false))}</b></span><span>Longue ligne<b>${x.longue}${x.bonus ? ' <em>+10</em>' : ''}</b></span></div>${this.mesTrajets()}`, `<button class="or" data-a="encore">${this.solo ? 'Rejouer' : 'Rejouer ensemble'}</button><button data-a="quitter">Quitter</button>`];
  }
  menu() {
    const joue = this.v && this.v.phase !== 'fin';
    ouvrir(`<h2>Menu</h2><p>Partie ${this.code}. Vous pouvez fermer et revenir : votre place est gardée.</p><div class="rang"><button data-m="guide">Voir comment jouer</button><button data-m="regles">Règles</button>${navigator.vibrate ? `<button data-m="vibre" aria-pressed="${vibre()}">Vibrer à mon tour : ${vibre() ? 'oui' : 'non'}</button>` : ''}<button data-m="incline">Inclinaison : ${this.penche.marche ? 'activée' : 'réglages'}</button>${joue ? '<button data-m="partager">Partager ce téléphone</button>' : ''}${joue ? '<button data-m="robot">Laisser un robot finir</button>' : ''}<button data-m="quitter">Quitter</button><button class="or" data-a="fermer">Retour au jeu</button></div>`, d => {
      if (d.m === 'regles') return montrerRegles(); if (d.m === 'guide') return montrerGuide('table'); if (d.m === 'vibre') { const oui = !vibre(); try { localStorage.setItem('trains-vibre', oui ? 'oui' : 'non'); } catch {} if (oui) navigator.vibrate(80); return this.menu(); } if (d.m === 'incline') return this.reglerInclinaison(); if (d.m === 'partager') return this.partager(); if (d.m === 'quitter') { fermer(); return this.quitter(); }
      if (d.m === 'robot') ouvrir('<h2>Laisser un robot finir ?</h2><p>Il garde votre main et vos trajets jusqu’à la fin de la partie. Vous ne pourrez pas reprendre votre place.</p><div class="rang"><button data-m="oui">Oui, un robot finit</button><button class="or" data-a="fermer">Non</button></div>', () => { this.liaison.dire({ t: 'relais', comment: 'fin' }); fermer(); });
    });
  }
}
