// Une table de « Trains du Canada » : les places, à qui de jouer, et ce que chaque appareil peut savoir.
// Ni réseau ni stockage ici : le serveur s'en sert pour le mode table, l'iPad pour le mode solo (local.js), et les tests aussi. Une salle est du JSON simple.
import * as G from './regles.js';
import { decider, NIVEAUX } from './robots.js';

export const random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;

// L'iPad de la table n'a pas de place. Les places vont de 0 à 3, et Conquête donne déjà 3 à son iPad : ici, c'est 9.
export const TABLE = 9;
export const ROBOTS = ['Rocheuse', 'Érable', 'Boréale', 'Banquise'], SANS_NOM = ['Rouge', 'Noir', 'Blanc', 'Fuchsia'];
const jeton = (n = 16) => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
const propre = (nom, sinon) => (typeof nom === 'string' ? nom.replace(/\s+/g, ' ').trim().slice(0, 12) : '') || sinon;
const niveau = x => Object.hasOwn(NIVEAUX, x ?? '') ? x : 'moyen';

// places : de 2 à 4 « joueur » ou « robot », dont au moins un joueur. niveaux : celui de chaque robot. duree : courte, normale ou longue.
export function creer(code, { places, niveaux, duree } = {}) {
  let P = Array.isArray(places) && places.length >= 2 && places.length <= 4 && places.every(x => x === 'joueur' || x === 'robot') && places.includes('joueur') ? places : ['joueur', 'joueur', 'joueur'];
  return {
    jeu: 'trains', version: 1, code, table: jeton(), assis: false, cotes: null, seq: 0, etat: null, duree: Object.hasOwn(G.DUREES, duree ?? '') ? duree : 'normale',
    places: P.map((genre, j) => ({ genre, nom: genre === 'robot' ? ROBOTS[j] : SANS_NOM[j], jeton: null, niveau: niveau(niveaux?.[j]), relais: null })),
    parti: P.map(() => null),   // depuis quand chaque joueur est absent
  };
}
export const places = salle => salle.places.map(({ genre, nom, jeton, niveau, relais }) => ({ genre, nom, prise: genre === 'robot' || !!jeton, niveau, relais }));
export function rejoindre(salle, nom) {
  const j = salle.places.findIndex(x => x.genre === 'joueur' && !x.jeton); if (j < 0) return null;
  Object.assign(salle.places[j], { nom: propre(nom, SANS_NOM[j]), jeton: jeton() });
  return { side: j, token: salle.places[j].jeton };
}
export const placeDe = (salle, t) => typeof t !== 'string' || !t ? -1 : t === salle.table ? TABLE : salle.places.findIndex(x => x.jeton === t);
export const complete = salle => salle.places.every(x => x.genre === 'robot' || x.jeton);

// Un code affiché sur l'iPad ramène un joueur à sa place, depuis n'importe quel téléphone. Il sert une fois, pendant 15 minutes.
export function billet(salle, j) {
  if (!salle.places[j]?.jeton) return null;
  const cle = jeton(8); (salle.billets ??= {})[j] = { cle, fin: Date.now() + 9e5 }; return cle;
}
export function reprendre(salle, cle) {
  const j = salle.places.findIndex((_, k) => typeof cle === 'string' && cle && salle.billets?.[k]?.cle === cle && salle.billets[k].fin > Date.now());
  if (j < 0) return null;
  delete salle.billets[j]; salle.places[j].jeton = jeton();   // l'ancien téléphone perd la place
  return { side: j, token: salle.places[j].jeton };
}
// Un téléphone qui a déjà une place en tient une autre, pour un joueur dont le téléphone est absent.
export const partager = (salle, j) => salle.places[j]?.genre === 'joueur' && salle.places[j].jeton && (salle.parti[j] || salle.places[j].relais === 'temp') ? salle.places[j].jeton : null;
// Le côté de la table de chaque place : 0 bas, 1 gauche, 2 haut, 3 droite.
export function asseoir(salle, cotes) {
  const n = salle.places.length, bon = Array.isArray(cotes) && cotes.length === n && cotes.every(c => Number.isInteger(c) && c >= 0 && c < 4) && new Set(cotes).size === n;
  salle.cotes = bon ? cotes : [0, 1, 3, 2].slice(0, n); salle.assis = true;
}

const moi = side => side === TABLE ? -1 : side;
export const instantane = (salle, side) => ({ t: 'etat', jeu: 'trains', code: salle.code, side, table: true, seats: places(salle), cotes: salle.cotes, seq: salle.seq, recents: salle.recents?.[side] ?? [], devoile: !!salle.devoile, state: salle.etat && G.vue(salle.etat, moi(side)) });
export const etapePour = (e, side) => ({ seq: e.seq, par: e.par, robot: e.robot, ev: G.evenements(e.ev, moi(side)), recents: e.recents?.[side] ?? [], state: G.vue(e.etat, moi(side)) });

export const finie = salle => salle.etat?.phase === 'fin';
export function commencer(salle, r = random) {
  salle.etat = G.nouvelle(salle.places.length, r, G.DUREES[salle.duree]?.w); salle.seq++; salle.devoile = false; salle.recents = salle.places.map(() => []);
  for (const p of salle.places) p.relais = null;
  return avancer(salle, r);
}
// Ce que les autres ont fait depuis le dernier tour de chaque place. Une carte prise dans le paquet reste secrète (c : null).
function noter(salle, j, s, ev) {
  if (salle.etat.phase !== 'jeu' || !salle.recents) return;
  const faits = ev.flatMap(e => e.t === 'pige' ? [{ t: 'pige', j, c: e.k < 0 ? null : e.c }] : e.t === 'voie' ? [{ t: 'voie', j, i: e.i, pts: e.pts, q: e.q, l: e.l }] : e.t === 'garde' ? [{ t: 'garde', j, n: e.n }] : []);
  salle.recents.forEach((l, k) => { if (k !== j) l.push(...faits); });
  if (s.tour !== j || s.phase === 'fin') salle.recents[j] = [];   // son tour est fini : ce qui précède est vu
}
function appliquer(salle, j, coup, r, robot = false) {
  const { s, ev } = G.jouer(salle.etat, j, coup, r);
  noter(salle, j, s, ev); salle.etat = s; salle.seq++;
  return { seq: salle.seq, par: j, robot, ev, etat: s, recents: salle.recents?.map(l => [...l]) };
}
const parRobot = (salle, j) => salle.places[j].genre === 'robot' || !!salle.places[j].relais;
// Joue pour les robots jusqu'à ce qu'une personne ait quelque chose à décider.
// S'il ne reste que des robots, la partie attend : personne ne revient devant une partie finie sans lui.
export function avancer(salle, r = random, max = 400) {
  const E = [];
  for (let n = 0; n < max && salle.etat && !finie(salle) && salle.places.some((_, j) => !parRobot(salle, j)); n++) {
    const s = salle.etat, j = s.phase === 'choix' ? s.J.findIndex((x, k) => x.offre.length && parRobot(salle, k)) : s.tour;
    if (j < 0 || !parRobot(salle, j)) break;
    E.push(appliquer(salle, j, decider(G.vue(s, j), j, salle.places[j].niveau, r), r, true));
  }
  return E;
}
// Ne garde que les champs connus d'un coup.
function net(a) {
  const out = { type: typeof a?.type === 'string' ? a.type : '' };
  for (const k of ['i', 'k', 'q', 'l']) if (Number.isInteger(a?.[k])) out[k] = a[k];
  if (Array.isArray(a?.trajets)) out.trajets = a.trajets.filter(Number.isInteger).slice(0, 4);
  return out;
}
// Un coup demandé par un appareil. L'iPad peut seulement piger, pour le joueur dont c'est le tour. seul : sans la réponse des robots.
export function coup(salle, side, action, r = random, seul = false) {
  const s = salle.etat, a = net(action); if (!s || finie(salle)) throw new G.Interdit('attendre');
  const j = side === TABLE && a.type === 'piger' ? s.tour : side;
  if (!salle.places[j] || parRobot(salle, j)) throw new G.Interdit('pasTonTour');
  return [appliquer(salle, j, a, r), ...(seul ? [] : avancer(salle, r))];
}
// Un robot prend la place d'un joueur : 'temp' jusqu'à son retour, 'fin' pour le reste de la partie, null la lui rend.
export function relayer(salle, j, comment, niv, r = random) {
  const p = salle.places[j]; if (!salle.etat || finie(salle) || p?.genre !== 'joueur' || p.relais === 'fin') throw new G.Interdit('attendre');
  if (comment !== 'temp' && comment !== 'fin') { p.relais = null; return []; }
  if (!salle.places.some((_, k) => k !== j && !parRobot(salle, k))) throw new G.Interdit('dernierJoueur');
  p.relais = comment; p.niveau = niveau(niv);
  return avancer(salle, r);
}
