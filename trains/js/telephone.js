// Le téléphone d'un joueur : sa main, ses trajets secrets et ses boutons. Lui seul les reçoit du serveur.
import * as G from './regles.js';
import { RESEAU } from './reseau.js';
import { nomCarte, motVoie } from './plateau.js';
import { badge, petitSymbole, petiteIcone, echappe, COUL, ENCRE, OR } from './dessins.js';
import { ouvrir, fermer, ouverte, montrerRegles, MESSAGES, FERMER } from './aide.js';
import { eveille } from './liaison.js';

const V = G.VILLES.map(k => RESEAU.villes[k]), ACCORD = ['roses', 'bleues', 'vertes', 'jaunes', 'orange', 'mauves', 'turquoise', 'brunes', 'locomotives'], SEUL = ['rose', 'bleue', 'verte', 'jaune', 'orange', 'mauve', 'turquoise', 'brune', 'locomotive'];
export const quelles = (c, n) => n > 1 ? `${n} ${c === G.LOCO ? 'locomotives' : 'cartes ' + ACCORD[c]}` : c === G.LOCO ? '1 locomotive' : `1 carte ${SEUL[c]}`;
let toujours = false; try { toujours = localStorage.getItem('trains-main') === 'visible'; } catch {}
const pts = n => `${n} point${n > 1 ? 's' : ''}`;
// Une petite carte du Canada avec les deux villes d'un trajet, et au besoin les voies déjà construites.
function petite(t, voies = []) {
  const p = i => [V[i].x, V[i].y], { a, b } = G.TRAJETS[t], [A, B] = [p(a), p(b)];
  return `<svg class="mini" viewBox="0 45 1366 950" aria-hidden="true"><image href="img/mini.webp" x="0" y="45" width="1366" height="950" preserveAspectRatio="none"/>${voies.map(i => { const l = G.LIAISONS[i], [x, y] = [p(l.a), p(l.b)]; return `<path d="M${x}L${y}" stroke="#2b1d16" stroke-width="26"/><path d="M${x}L${y}" stroke="${OR}" stroke-width="13"/>`; }).join('')}<path d="M${A}L${B}" stroke="#7a2030" stroke-width="22" stroke-dasharray="44 30" fill="none"/>${[A, B].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="38" fill="#fff" stroke="#7a2030" stroke-width="24"/>`).join('')}</svg>`;
}

export class Telephone {
  constructor(racine, quitter) {
    Object.assign(this, { racine, quitter, v: null, moi: -1, places: [], voie: null, carte: null, trajets: false, garde: new Set(), tenu: false, message: '', enLigne: false, envoi: false, dernier: '', sur: 0 });
    racine.className = 'telephone';
    racine.onclick = e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) this.action(b.dataset); };
    const tenir = oui => e => { if (oui ? e.target.closest('.tenir') : this.tenu) { this.tenu = oui; this.dessiner(); } };
    racine.addEventListener('pointerdown', tenir(true)); addEventListener('pointerup', this.lache = tenir(false)); addEventListener('pointercancel', this.lache); racine.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('pointerdown', this.leve = () => eveille(), { passive: true });
  }
  detruire() { removeEventListener('pointerup', this.lache); removeEventListener('pointercancel', this.lache); removeEventListener('pointerdown', this.leve); }
  get j() { return this.v?.J[this.moi]; }
  get aMoi() { return this.v?.phase === 'jeu' && this.v.tour === this.moi && !this.places[this.moi]?.relais; }

  recevoir(m) {
    if (m.t === 'etat') {
      const avant = this.v; this.moi = m.side; this.places = m.seats; this.code = m.code; this.v = m.state; this.envoi = false; this.voie = this.carte = null; this.trajets = false; if (!avant || avant.phase === 'fin') { this.garde = new Set(); this.dernier = ''; }
      if (this.v && ouverte() && this.attente) { this.attente = false; fermer(); }
      if (m.retour) this.dire('Un robot a joué pendant ton absence.'); return this.dessiner();
    }
    if (m.t === 'coups') {
      const avant = this.aMoi; for (const e of m.steps) for (const x of e.ev) this.raconter(x);
      this.v = m.steps.at(-1).state; if (m.steps.some(e => e.par === this.moi)) this.envoi = false;
      this.voie = this.carte = null; this.trajets = false; if (!this.j.offre.length) this.garde = new Set();
      if (this.aMoi && !avant) { if (ouverte()) fermer(); navigator.vibrate?.(80); }
      return this.dessiner();
    }
    if (m.t === 'presents') { this.places = m.seats; if (!this.v || this.places[this.moi]?.relais !== this.relais) { this.relais = this.places[this.moi]?.relais; this.dessiner(); } return; }
    if (m.t === 'touche') return this.touche(m);
    if (m.t === 'refus') { this.envoi = false; this.dire(MESSAGES[m.code] ?? 'Ce coup n’est pas possible.'); }
  }
  connexion(oui) { this.enLigne = oui; this.envoi = false; this.dessiner(); }
  // Ce que les autres viennent de faire, en une phrase. Une carte du paquet reste secrète.
  raconter(x) {
    const qui = x.j === undefined ? '' : x.j === this.moi ? 'Tu' : this.places[x.j]?.nom, tu = x.j === this.moi;
    if (x.t === 'pige') this.dernier = tu ? `Tu as pigé ${quelles(x.c, 1)}.` : `${qui} a pigé ${x.c === null || x.k < 0 ? 'dans le paquet' : quelles(x.c, 1)}.`;
    if (x.t === 'voie') { const l = G.LIAISONS[x.i]; this.dernier = `${qui} ${tu ? 'as' : 'a'} construit ${G.NOM[l.a]} – ${G.NOM[l.b]}.`; }
    if (x.t === 'garde' && this.v?.phase === 'jeu') this.dernier = `${qui} ${tu ? 'as' : 'a'} gardé ${x.n} trajet${x.n > 1 ? 's' : ''}.`;
    if (x.t === 'dernier') this.dire('Dernier tour !', 5000);
  }
  // Un endroit touché sur l'iPad pendant mon tour.
  touche(m) {
    if (!this.aMoi || this.j.offre.length) return; if (ouverte()) fermer();
    this.voie = this.carte = null; this.trajets = false;
    if (m.carte === -2) this.trajets = !this.v.pige; else if (m.carte !== null) this.carte = m.carte; else if (m.i >= 0 && !this.v.pige) this.voie = { i: m.i, k: m.k, p: 0 };
    this.dessiner();
  }
  dire(t, ms = 3200) { this.message = t; this.dessiner(); clearTimeout(this.fin); this.fin = setTimeout(() => { this.message = ''; this.dessiner(); }, ms); }
  jouer(a) { if (this.envoi) return; if (!this.liaison.jouer(a)) return this.dire('Connexion perdue, on réessaie…'); this.envoi = true; setTimeout(() => { this.envoi = false; }, 2500); }
  retour() { this.voie = this.carte = null; this.trajets = false; this.liaison.dire({ t: 'vise', i: -1, carte: null }); this.dessiner(); }

  action(d) {
    const a = d.a;
    if (a === 'menu') return this.menu();
    if (a === 'oeil') { toujours = !toujours; try { localStorage.setItem('trains-main', toujours ? 'visible' : 'cachee'); } catch {} return this.dessiner(); }
    if (a === 'retour') return this.retour();
    if (a === 'piger') return this.choisirCarte();
    if (a === 'prendre') return this.jouer({ type: 'piger', k: +d.k });
    if (a === 'offre') { this.trajets = true; return this.dessiner(); }
    if (a === 'offreOui') return this.jouer({ type: 'offre' });
    if (a === 'passer') return this.jouer({ type: 'passer' });
    if (a === 'paiement') { this.voie.p = +d.n; return this.dessiner(); }
    if (a === 'cote') { this.voie = { i: this.voie.i, k: 1 - this.voie.k, p: 0 }; this.liaison.dire({ t: 'vise', i: this.voie.i, k: this.voie.k, carte: null }); return this.dessiner(); }
    if (a === 'construire') { const p = this.paiements()[this.voie.p]; return p && this.jouer({ type: 'construire', i: this.voie.i, k: this.voie.k, q: p.q, l: p.l }); }
    if (a === 'cocher') { const t = +d.t; this.garde.has(t) ? this.garde.delete(t) : this.garde.add(t); return this.dessiner(); }
    if (a === 'garder') return this.jouer({ type: 'garder', trajets: [...this.garde] });
    if (a === 'trajet') { const t = +d.t, { a: x, b: y, p } = G.TRAJETS[t]; return ouvrir(`<h2>${G.NOM[x]} – ${G.NOM[y]}</h2>${petite(t, this.j.voies)}<p>${G.reussi(this.j, t) ? `Trajet réussi : +${p} à la fin.` : `Vaut ${pts(p)}. Tes voies sont en doré.`}</p>${FERMER}`); }
    if (a === 'encore') return this.liaison.dire({ t: 'revanche' });
    if (a === 'reprendre') return this.liaison.dire({ t: 'relais', comment: null });
    if (a === 'regles') return montrerRegles();
    if (a === 'quitter') return this.quitter();
  }
  // Par défaut, le paiement qui garde les locomotives, puis les couleurs qu'on a en plus grand nombre.
  paiements() { const { i, k } = this.voie; return G.libre(this.v, i, k, this.moi) && this.j.w >= G.LIAISONS[i].n ? G.paiements(this.j.m, i, k) : []; }

  // ---------- écrans
  dessiner() {
    if (!this.code) return;
    const e = this.racine, haut = e.querySelector('.milieu')?.scrollTop ?? 0; document.body.dataset.joueur = this.moi; document.body.classList.toggle('tour', !this.v || this.v.phase !== 'jeu' || this.aMoi);
    const [milieu, bas] = this.contenu();
    e.innerHTML = `${this.entete()}<div class="milieu">${milieu}</div>${bas ? `<div class="pied">${bas}</div>` : ''}${this.message || !this.enLigne ? `<p class="bandeau" role="status">${this.enLigne ? echappe(this.message) : 'Connexion perdue, on réessaie…'}</p>` : ''}`;
    const cle = (this.v?.tour ?? '') + (this.voie ? 'v' : '') + (this.v?.phase ?? ''); if (cle === this.cle) e.querySelector('.milieu').scrollTop = haut; this.cle = cle;
  }
  entete() {
    const nom = this.places[this.moi]?.nom ?? '', jeu = this.v?.phase === 'jeu';
    return `<header>${badge(this.moi, 40)}<b>${echappe(nom)}</b>${jeu ? `<button data-a="oeil" aria-pressed="${toujours}" aria-label="${toujours ? 'Cacher ma main entre mes tours' : 'Garder ma main visible'}">${petiteIcone(toujours ? 'oeil' : 'cache')}</button>` : ''}<button data-a="menu" aria-label="Menu">${petiteIcone('menu')}</button></header>`;
  }
  compteurs() { const J = this.j; return `<div class="compteurs"><span><b>${J.pts}</b> point${J.pts > 1 ? 's' : ''}</span><span><b>${J.w}</b> wagon${J.w > 1 ? 's' : ''}</span><span><b>${G.total(J.m)}</b> cartes</span></div>`; }
  main(choisie = -1, pleines = false) {
    const m = this.j.m;
    return `<div class="main">${m.map((n, c) => pleines && !n ? '' : `<div class="tas ${n ? '' : 'vide'} ${c === choisie ? 'choisi' : ''}" data-c="${nomCarte(c)}" style="--c:${COUL[nomCarte(c)]};--e:${ENCRE[nomCarte(c)]}" aria-label="${n ? quelles(c, n) : quelles(c, 1).replace('1', 'aucune')}"><img src="img/wagon-${nomCarte(c)}.webp" alt=""><span>${petitSymbole(nomCarte(c), 19)}<b>${n}</b></span></div>`).join('')}</div>`;
  }
  mesTrajets() {
    const J = this.j, T = J.t.map(t => ({ t, ok: G.reussi(J, t) })).sort((a, b) => a.ok - b.ok || G.TRAJETS[b.t].p - G.TRAJETS[a.t].p);
    return `<h3>Mes trajets secrets <small>${T.filter(x => x.ok).length} sur ${T.length} réussi${T.filter(x => x.ok).length > 1 ? 's' : ''}</small></h3><div class="trajets">${T.map(({ t, ok }) => `<button class="trajet ${this.vu === t ? 'vu' : ''} ${ok ? 'ok' : this.v.phase === 'fin' ? 'rate' : ''}" data-a="trajet" data-t="${t}"><i>${G.TRAJETS[t].p}</i><b>${G.NOM[G.TRAJETS[t].a]} – ${G.NOM[G.TRAJETS[t].b]}</b><u>${ok ? petiteIcone('ok', 18) : this.v.phase === 'fin' ? '✕' : ''}</u></button>`).join('')}</div>`;
  }
  contenu() {
    const v = this.v, J = this.j;
    if (!v) return this.salon();
    if (v.phase === 'fin') return this.resultat();
    if (this.places[this.moi]?.relais) return [`<div class="centre"><h1>Un robot joue à ta place</h1>${this.places[this.moi].relais === 'temp' ? '<p>Tu peux reprendre quand tu veux.</p>' : ''}</div>`, this.places[this.moi].relais === 'temp' ? '<button class="or" data-a="reprendre">Reprendre ma place</button>' : ''];
    if (J.offre.length && (v.phase === 'choix' || this.aMoi)) return this.offre();
    if (v.phase === 'choix') return [`<div class="centre"><h1>C’est noté</h1><p>La partie commence quand tout le monde a choisi ses trajets.</p></div>${this.mesTrajets()}`, ''];
    if (!this.aMoi) return this.attendreTour();
    if (this.voie) return this.confirmer();
    if (this.trajets) return [`<div class="centre"><h1>Prendre de nouveaux trajets ?</h1><p>Tu en reçois 3 et tu en gardes au moins 1. C’est ton tour au complet, et un trajet raté enlève ses points à la fin.</p></div>`, '<button class="or" data-a="offreOui">Voir 3 trajets</button><button data-a="retour">Retour</button>'];
    if (this.carte !== null) { const c = this.carte < 0 ? -1 : v.table[this.carte]; if (c !== null && c !== undefined) return [`${this.compteurs()}<h1>${c < 0 ? 'Prendre la carte du dessus ?' : `Prendre ${c === G.LOCO ? 'la locomotive' : 'la carte ' + SEUL[c]} ?`}</h1><img class="grande" src="img/carte-${c < 0 ? 'dos' : nomCarte(c)}.webp" alt="">${c === G.LOCO ? '<p class="note">Une locomotive visible compte pour 2 cartes.</p>' : ''}${this.main(c)}`, `<button class="or" data-a="prendre" data-k="${this.carte}">Prendre</button><button data-a="retour">Retour</button>`]; }
    const fini = v.fin > 0 ? '<p class="note">C’est ton dernier tour.</p>' : '', passer = this.peutPasser();
    return [`${this.compteurs()}<h1>${v.pige ? 'Encore une carte' : 'À toi de jouer'}</h1><p class="sous">${v.pige ? 'Touche une carte sur l’iPad, ou prends-la d’ici.' : 'Touche une carte ou une voie sur l’iPad.'}</p>${fini}${this.main()}${this.mesTrajets()}`,
      passer ? '<button class="or" data-a="passer">Passer mon tour</button>' : `<button class="or" data-a="piger">${v.pige ? 'Prendre la deuxième' : 'Piger une carte'}<small>visible ou au hasard</small></button>${v.pige ? '' : `<button data-a="offre" ${v.trajets ? '' : 'disabled'}>Nouveaux trajets<small>${v.trajets ? '3 au choix' : 'il n’y en a plus'}</small></button>`}`];
  }
  peutPasser() { const v = this.v; return G.peutPasser({ ...v, trajets: { length: v.trajets }, pioche: { length: v.pioche }, defausse: { length: v.defausse }, J: v.J.map((x, j) => j === this.moi ? x : { ...x, offre: [] }) }, this.moi); }
  salon() {
    const libres = this.places.some(x => !x.prise);
    return [`<div class="centre"><h1>Tu es à la table</h1><p>${libres ? 'On attend les autres joueurs.' : 'Regarde l’iPad : chacun y touche sa place.'}</p><ul class="gens">${this.places.map((x, j) => `<li>${badge(j)}<b>${x.prise ? echappe(x.nom) : 'Place libre'}</b>${x.genre === 'robot' ? ` robot ${x.niveau}` : j === this.moi ? ' (toi)' : ''}</li>`).join('')}</ul></div>`, '<button data-a="regles">Lire les règles</button><button data-a="quitter">Quitter</button>'];
  }
  offre() {
    const debut = this.v.phase === 'choix', min = debut ? G.GARDER : 1, n = [...this.garde].filter(t => this.j.offre.includes(t)).length;
    return [`<h1>${debut ? 'Choisis tes trajets' : 'Tes nouveaux trajets'}</h1><p class="sous">Garde au moins ${min} trajet${min > 1 ? 's' : ''} sur ${this.j.offre.length}. Un trajet raté enlève ses points à la fin.</p>${debut ? this.main(-1, true) : ''}<div class="offre ${this.j.offre.length > 3 ? 'serre' : ''}">${this.j.offre.map(t => { const { a, b, p } = G.TRAJETS[t], oui = this.garde.has(t); return `<button class="billet" data-a="cocher" data-t="${t}" aria-pressed="${oui}">${petite(t, this.j.voies)}<span><b>${G.NOM[a]}</b><b>${G.NOM[b]}</b><em>${p}<small> points</small></em></span><u>${oui ? petiteIcone('ok', 20) : ''}</u></button>`; }).join('')}</div>`,
      `<button class="or" data-a="garder" ${n < min ? 'disabled' : ''}>${n < min ? `Encore ${min - n} à choisir` : `Garder ${n > 1 ? `ces ${n} trajets` : 'ce trajet'}`}</button>`];
  }
  confirmer() {
    const { i, k, p } = this.voie, l = G.LIAISONS[i], J = this.j, c = l.c[k], P = this.paiements(), choix = P[p], apres = [...J.voies, i], double = l.c.length > 1 && l.c[0] !== l.c[1] && G.libre(this.v, i, 1 - k, this.moi);
    const reussit = J.t.filter(t => !G.reussi(J, t) && G.relie(apres, G.TRAJETS[t].a, G.TRAJETS[t].b)), nom = c < 0 ? 'gris' : nomCarte(c);
    const manque = () => { if (J.w < l.n) return `Il te reste ${J.w} wagon${J.w > 1 ? 's' : ''}, il en faut ${l.n}.`; const t = c < 0 ? Math.max(...J.m.slice(0, 8)) : J.m[c], x = l.n - t - J.m[G.LOCO]; return `Il te manque ${x} carte${x > 1 ? 's' : ''}${c < 0 ? ' d’une même couleur' : ' ' + (x > 1 ? ACCORD : SEUL)[c]}${J.m[G.LOCO] ? ', même avec tes locomotives' : ' ou des locomotives'}.`; };
    return [`<h1>${choix ? 'Construire cette voie ?' : 'Pas encore assez'}</h1><div class="voie"><b>${G.NOM[l.a]} – ${G.NOM[l.b]}</b><div class="cases">${Array(l.n).fill(`<i style="background:${COUL[nom]}">${c < 0 ? '' : petitSymbole(nom, 18)}</i>`).join('')}</div><span>${c < 0 ? 'Voie grise : une seule couleur, au choix' : `Voie ${SEUL[c]} : ${motVoie(i)}`}</span></div>
      ${choix ? `<h3>Tu paies avec</h3><div class="paie">${P.map((x, n) => `<button data-a="paiement" data-n="${n}" aria-pressed="${n === p}">${Array(l.n - x.l).fill(petitSymbole(nomCarte(x.q), 24)).join('')}${Array(x.l).fill(petitSymbole('locomotive', 24)).join('')}<span>${[l.n - x.l ? quelles(x.q, l.n - x.l) : '', x.l ? quelles(G.LOCO, x.l) : ''].filter(Boolean).join(' et ')}</span></button>`).join('')}</div>
      <div class="bilan"><span>Points<b>${J.pts} → <em>${J.pts + G.POINTS[l.n]}</em></b></span><span>Wagons<b>${J.w} → <em>${J.w - l.n}</em></b></span></div>${reussit.map(t => `<p class="reussit">${petiteIcone('trajet')}<span>Réussit ton trajet<b>${G.NOM[G.TRAJETS[t].a]} – ${G.NOM[G.TRAJETS[t].b]}, ${pts(G.TRAJETS[t].p)}</b></span></p>`).join('')}` : `<p class="note">${manque()}</p>${this.main(c)}`}`,
      `${choix ? `<button class="or" data-a="construire">Construire<small>${pts(G.POINTS[l.n])}</small></button>` : ''}<button data-a="retour">Retour</button>${double ? `<button data-a="cote">L’autre côté (${l.c[1 - k] < 0 ? 'gris' : SEUL[l.c[1 - k]]})</button>` : ''}`];
  }
  attendreTour() {
    const v = this.v, vu = toujours || this.tenu, qui = this.places[v.tour], n = Math.min(10, this.j.nm), robot = qui.genre === 'robot' || qui.relais;
    return [`${this.compteurs()}<div class="autre">${badge(v.tour, 64)}<h1>C’est à ${echappe(qui.nom)}</h1><p>${vu ? echappe(this.dernier) || '&nbsp;' : robot ? 'Regarde l’iPad.' : 'Ta main et tes trajets sont cachés.'}</p></div>${vu ? this.main() + this.mesTrajets() : `<div class="dos">${Array.from({ length: n }, (_, k) => `<img src="img/carte-dos.webp" alt="" style="--n:${k - (n - 1) / 2}">`).join('')}</div><div class="dos petits">${Array.from({ length: Math.min(6, this.j.nt) }, (_, k) => `<img src="img/carte-dos-trajet.webp" alt="" style="--n:${k - (Math.min(6, this.j.nt) - 1) / 2}">`).join('')}</div><p class="dernier">${echappe(this.dernier)}</p>`}`, toujours ? '' : '<button class="tenir">Maintenir pour voir ma main</button>'];
  }
  choisirCarte() {
    const v = this.v;
    ouvrir(`<h2>Quelle carte ?</h2><div class="table-cartes">${v.table.map((c, k) => c === null ? '<i></i>' : `<button data-k="${k}" ${G.peutPrendre(v, k) ? '' : 'disabled'} aria-label="${quelles(c, 1)}"><img src="img/carte-${nomCarte(c)}.webp" alt=""></button>`).join('')}<button data-k="-1" ${v.pioche + v.defausse ? '' : 'disabled'} aria-label="Au hasard"><img src="img/carte-dos.webp" alt=""></button></div><p>Le dos vert, c’est une carte au hasard. Une locomotive visible compte pour 2 cartes.</p><div class="rang"><button data-a="fermer">Retour</button></div>`, d => { if (d.k === undefined) return; fermer(); this.jouer({ type: 'piger', k: +d.k }); });
  }
  resultat() {
    const { J, ordre, gagnants } = this.v.score, x = J[this.moi], gagne = gagnants.includes(this.moi), signe = n => n > 0 ? '+' + n : n < 0 ? '−' + -n : '0';
    return [`<div class="centre">${badge(ordre[0], 64)}<h1>${gagne ? gagnants.length > 1 ? 'Victoire partagée !' : 'Victoire !' : `${echappe(this.places[ordre[0]].nom)} gagne`}</h1></div><ul class="rangs">${ordre.map(j => `<li class="${j === this.moi ? 'moi' : ''}">${badge(j)}<b>${echappe(this.places[j].nom)}</b><em>${J[j].total}</em></li>`).join('')}</ul><div class="bilan trois"><span>Voies<b>${x.voies}</b></span><span>Trajets<b>${signe(x.trajets)}</b></span><span>Longue ligne<b>${x.longue}${x.bonus ? ' <em>+10</em>' : ''}</b></span></div>${this.mesTrajets()}`, `<button class="or" data-a="encore">${this.solo ? 'Rejouer' : 'Rejouer ensemble'}</button><button data-a="quitter">Quitter</button>`];
  }
  menu() {
    const joue = this.v && this.v.phase !== 'fin';
    ouvrir(`<h2>Menu</h2><p>Partie ${this.code}. Tu peux fermer et revenir : ta place est gardée.</p><div class="rang"><button data-m="regles">Règles</button>${joue ? '<button data-m="robot">Laisser un robot finir</button>' : ''}<button data-m="quitter">Quitter</button><button class="or" data-a="fermer">Retour au jeu</button></div>`, d => {
      if (d.m === 'regles') return montrerRegles(); if (d.m === 'quitter') { fermer(); return this.quitter(); }
      if (d.m === 'robot') ouvrir('<h2>Laisser un robot finir ?</h2><p>Il garde ta main et tes trajets jusqu’à la fin de la partie. Tu ne pourras pas reprendre ta place.</p><div class="rang"><button data-m="oui">Oui, un robot finit</button><button class="or" data-a="fermer">Non</button></div>', () => { this.liaison.dire({ t: 'relais', comment: 'fin' }); fermer(); });
    });
  }
}
