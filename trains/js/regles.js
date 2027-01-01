// Les règles de « Trains du Canada », sans affichage ni réseau. Une partie est du JSON simple.
// jouer() vérifie chaque coup et renvoie une nouvelle partie avec ce qui s'est passé.
// Ce fichier sert au serveur, aux robots et aux écrans : tous jouent donc avec les mêmes règles.
import { RESEAU } from './reseau.js';

export const POINTS = { 1: 1, 2: 2, 3: 4, 4: 7, 5: 10, 6: 15 };
export const COULEURS = RESEAU.couleurs, LOCO = 8, GRIS = -1;
export const BONUS = 10, MAIN = [4, 5, 5, 6];   // le premier joueur reçoit une carte de moins
export const DEPART = 4, GARDER = 2, OFFRE = 3;
// La durée d'une partie, c'est le nombre de wagons de chacun au départ. minutes : à 2, 3 et 4 sur la table, à 25 secondes
// par tour; solo : les robots jouent en quelques secondes. Le nombre de tours vient de tools/trains-tournoi.mjs.
export const DUREES = { courte: { w: 24, minutes: { 2: 20, 3: 25, 4: 30 }, solo: { 2: 10, 3: 15, 4: 15 } }, normale: { w: 32, minutes: { 2: 25, 3: 35, 4: 45 }, solo: { 2: 15, 3: 15, 4: 20 } }, longue: { w: 40, minutes: { 2: 30, 3: 45, 4: 55 }, solo: { 2: 20, 3: 20, 4: 25 } } };
export class Interdit extends Error { constructor(code) { super(code); this.code = code; } }
const non = code => { throw new Interdit(code); };

// Le réseau, avec des numéros à la place des codes de ville.
export const VILLES = Object.keys(RESEAU.villes);
const id = Object.fromEntries(VILLES.map((k, i) => [k, i]));
export const NOM = VILLES.map(k => RESEAU.villes[k].nom);
export const LIAISONS = RESEAU.liaisons.map(l => ({ a: id[l.a], b: id[l.b], n: l.n, c: l.voies.map(v => COULEURS.indexOf(v)) }));
export const VOISINS = VILLES.map(() => []);
LIAISONS.forEach((l, i) => { VOISINS[l.a].push([l.b, i]); VOISINS[l.b].push([l.a, i]); });
export const TRAJETS = RESEAU.trajets.map(([a, b, p]) => ({ a: id[a], b: id[b], p }));

const melange = (t, r) => { for (let i = t.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [t[i], t[j]] = [t[j], t[i]]; } return t; };
export const total = m => m.reduce((a, b) => a + b, 0);

// phase : 'choix' (chacun garde ses premiers trajets), 'jeu', puis 'fin'.
// pige : combien de cartes le joueur dont c'est le tour a déjà prises. fin : tours qui restent, ou -1.
export function nouvelle(nb, r, wagons = DUREES.normale.w) {
  const pioche = [];
  for (let c = 0; c < 8; c++) for (let k = 0; k < 12; k++) pioche.push(c);
  for (let k = 0; k < 14; k++) pioche.push(LOCO);
  melange(pioche, r);
  const s = { v: 1, nb, phase: 'choix', premier: 0, tour: 0, coups: 0, pige: 0, pioche, defausse: [], table: [], trajets: melange(TRAJETS.map((_, i) => i), r), voie: LIAISONS.map(l => l.c.map(() => -1)), fin: -1, J: [], score: null };
  s.premier = s.tour = Math.floor(r() * nb);
  for (let j = 0; j < nb; j++) {
    const m = Array(9).fill(0), rang = (j - s.premier + nb) % nb;
    for (let k = 0; k < MAIN[rang]; k++) m[pioche.pop()]++;
    s.J.push({ m, w: wagons, pts: 0, voies: [], t: [], offre: s.trajets.splice(0, DEPART) });
  }
  remplir(s, r, []);
  return s;
}
const refaire = (s, r, ev) => { if (!s.pioche.length && s.defausse.length) { s.pioche = melange(s.defausse.splice(0), r); ev.push({ t: 'melange' }); } };
// Cinq cartes visibles. Trois locomotives parmi elles : on les change toutes.
function remplir(s, r, ev) {
  for (let essai = 0; essai < 6; essai++) {
    for (let k = 0; k < 5; k++) if (s.table[k] === undefined || s.table[k] === null) {
      refaire(s, r, ev);
      s.table[k] = s.pioche.length ? s.pioche.pop() : null;
    }
    if (s.table.filter(c => c === LOCO).length < 3 || s.pioche.length + s.defausse.length < 5) return;
    s.defausse.push(...s.table.filter(c => c !== null)); s.table = [null, null, null, null, null]; ev.push({ t: 'changees' });
  }
}
// Une voie double : à 2 joueurs, un seul côté sert; à 3 ou 4, les deux, à deux joueurs différents.
export const libre = (s, i, k, j) => { const v = s.voie[i]; if (v[k] !== -1) return false; if (v.length === 1) return true; const w = v[1 - k]; return w < 0 || s.nb > 2 && w !== j; };
export const ouverte = (s, i, j) => s.voie[i].some((_, k) => libre(s, i, k, j));
// Toutes les façons de payer une voie, de la moins chère en locomotives à la plus chère.
export function paiements(main, i, k) {
  const { n, c } = LIAISONS[i], out = [];
  for (let q = 0; q < 8; q++) {
    if (c[k] !== GRIS && q !== c[k] || !main[q]) continue;
    const u = Math.min(main[q], n), l = n - u;
    if (l <= main[LOCO]) out.push({ q, l });
  }
  if (main[LOCO] >= n) out.push({ q: c[k] === GRIS ? LOCO : c[k], l: n });
  return out.sort((x, y) => x.l - y.l || main[y.q] - main[x.q]);
}
export const peutPrendre = (s, k) => s.table[k] !== null && s.table[k] !== undefined && !(s.pige && s.table[k] === LOCO);
export const peutPiger = s => s.pioche.length + s.defausse.length > 0;
const plusRien = s => !peutPiger(s) && ![0, 1, 2, 3, 4].some(k => peutPrendre(s, k));
// Les voies que ce joueur peut construire tout de suite : [liaison, côté].
export const possibles = (s, j) => LIAISONS.flatMap((l, i) => s.J[j].w < l.n ? [] : l.c.flatMap((_, k) => libre(s, i, k, j) && paiements(s.J[j].m, i, k).length ? [[i, k]] : []));
export const peutPasser = (s, j) => s.phase === 'jeu' && s.tour === j && !s.pige && !s.J[j].offre.length && plusRien(s) && !s.trajets.length && !possibles(s, j).length;

// Un coup : { type: 'garder', trajets }, { type: 'piger', k } (k de 0 à 4, ou -1 pour le paquet),
// { type: 'construire', i, k, q, l } (q : couleur, l : locomotives), { type: 'offre' } ou { type: 'passer' }.
export function jouer(avant, j, a, r) {
  const s = structuredClone(avant), J = s.J[j], ev = [];
  if (s.phase === 'fin' || !J) non('fini');
  if (a.type === 'garder') {
    if (!J.offre.length) non('pasOffre');
    const garde = [...new Set(Array.isArray(a.trajets) ? a.trajets : [])].filter(t => J.offre.includes(t));
    if (garde.length < (s.phase === 'choix' ? GARDER : 1)) non('tropPeu');
    J.t.push(...garde); s.trajets.push(...J.offre.filter(t => !garde.includes(t))); J.offre = [];
    ev.push({ t: 'garde', j, n: garde.length });
    if (s.phase === 'choix') { if (s.J.every(x => !x.offre.length)) { s.phase = 'jeu'; ev.push({ t: 'debut', j: s.tour }); } } else suivant(s, ev);
    return { s, ev };
  }
  if (s.phase !== 'jeu') non('attendre');
  if (s.tour !== j) non('pasTonTour');
  if (J.offre.length) non('choisirTrajets');
  if (a.type === 'piger') {
    if (a.k === -1) {
      if (!peutPiger(s)) non('paquetVide');
      refaire(s, r, ev); const c = s.pioche.pop(); J.m[c]++; s.pige++; ev.push({ t: 'pige', j, k: -1, c });
      refaire(s, r, ev);
    } else {
      if (!Number.isInteger(a.k) || !peutPrendre(s, a.k)) non(s.pige && s.table[a.k] === LOCO ? 'locoSeconde' : 'pasCarte');
      const c = s.table[a.k]; J.m[c]++; s.table[a.k] = null; s.pige += c === LOCO ? 2 : 1; ev.push({ t: 'pige', j, k: a.k, c });
    }
    remplir(s, r, ev);
    if (s.pige >= 2 || plusRien(s)) suivant(s, ev);
    return { s, ev };
  }
  if (s.pige) non('finirPige');
  if (a.type === 'construire') {
    const l = LIAISONS[a.i]; if (!l || !Number.isInteger(a.k) || l.c[a.k] === undefined) non('pasVoie');
    if (!libre(s, a.i, a.k, j)) non('voiePrise');
    if (J.w < l.n) non('pasWagons');
    if (!paiements(J.m, a.i, a.k).some(p => p.q === a.q && p.l === a.l)) {
      // On peut aussi payer avec plus de locomotives qu'il n'en faut.
      const u = l.n - a.l; if (!(Number.isInteger(a.l) && a.l >= 0 && a.l <= J.m[LOCO] && u > 0 && Number.isInteger(a.q) && a.q >= 0 && a.q < 8 && (l.c[a.k] === GRIS || l.c[a.k] === a.q) && J.m[a.q] >= u)) non('pasCartes');
    }
    const u = l.n - a.l; if (u) J.m[a.q] -= u; J.m[LOCO] -= a.l;
    for (let x = 0; x < u; x++) s.defausse.push(a.q); for (let x = 0; x < a.l; x++) s.defausse.push(LOCO);
    s.voie[a.i][a.k] = j; J.w -= l.n; J.pts += POINTS[l.n]; J.voies.push(a.i);
    ev.push({ t: 'voie', j, i: a.i, k: a.k, n: l.n, pts: POINTS[l.n], q: a.q, l: a.l });   // q et l : les cartes payées, que toute la table voit
    remplir(s, r, ev); suivant(s, ev);
    return { s, ev };
  }
  if (a.type === 'offre') {
    if (!s.trajets.length) non('plusTrajets');
    J.offre = s.trajets.splice(0, OFFRE); ev.push({ t: 'offre', j, n: J.offre.length });
    return { s, ev };
  }
  if (a.type === 'passer') { if (!peutPasser(s, j)) non('pasPasser'); ev.push({ t: 'passe', j }); suivant(s, ev); return { s, ev }; }
  non('inconnu');
}
// Quand il reste 2 wagons ou moins à quelqu'un, chacun joue encore une fois, cette personne aussi.
function suivant(s, ev) {
  s.coups++; s.pige = 0;
  if (s.fin < 0 && s.J[s.tour].w <= 2) { s.fin = s.nb; ev.push({ t: 'dernier', j: s.tour }); } else if (s.fin > 0) s.fin--;
  if (s.fin === 0) { s.phase = 'fin'; s.score = compter(s); ev.push({ t: 'fin' }); return; }
  s.tour = (s.tour + 1) % s.nb;
}
export function relie(voies, a, b) {
  const vu = new Set([a]), q = [a], mes = new Set(voies);
  while (q.length) { const u = q.pop(); if (u === b) return true; for (const [v, i] of VOISINS[u]) if (mes.has(i) && !vu.has(v)) { vu.add(v); q.push(v); } }
  return false;
}
export const reussi = (J, t) => relie(J.voies, TRAJETS[t].a, TRAJETS[t].b);
// La plus longue ligne continue, sans repasser sur la même voie. voies : les liaisons qui la composent.
export function plusLongue(voies) {
  const inc = new Map(); voies.forEach((i, k) => { const l = LIAISONS[i]; for (const [u, v] of [[l.a, l.b], [l.b, l.a]]) { if (!inc.has(u)) inc.set(u, []); inc.get(u).push([v, k, l.n]); } });
  let n = 0, mieux = [], pas = 0; const pris = Array(voies.length).fill(false), chemin = [], tout = voies.reduce((t, i) => t + LIAISONS[i].n, 0);
  const aller = (u, d) => { if (d > n) { n = d; mieux = [...chemin]; } if (n === tout || ++pas > 4e5) return; for (const [v, k, x] of inc.get(u)) if (!pris[k]) { pris[k] = true; chemin.push(voies[k]); aller(v, d + x); chemin.pop(); pris[k] = false; } };
  for (const u of inc.keys()) aller(u, 0);
  return { n, voies: mieux };
}
// Le total final. À égalité : le plus de trajets réussis, puis la plus longue ligne, sinon victoire partagée.
export function compter(s) {
  const L = s.J.map(J => plusLongue(J.voies)), max = Math.max(...L.map(x => x.n));
  const J = s.J.map((x, j) => {
    const t = x.t.map(k => ({ k, ok: reussi(x, k) })), trajets = t.reduce((a, { k, ok }) => a + (ok ? 1 : -1) * TRAJETS[k].p, 0), bonus = max > 0 && L[j].n === max ? BONUS : 0;
    return { voies: x.pts, trajets, t, ok: t.filter(y => y.ok).length, longue: L[j].n, ligne: L[j].voies, bonus, total: x.pts + trajets + bonus };
  });
  const rang = (a, b) => b.total - a.total || b.ok - a.ok || b.longue - a.longue, ordre = J.map((_, j) => j).sort((a, b) => rang(J[a], J[b]));
  return { J, ordre, gagnants: ordre.filter(j => rang(J[j], J[ordre[0]]) === 0) };
}
// Ce qu'une place a le droit de savoir : ses cartes et ses trajets, et seulement combien en ont les autres.
// moi : une place, ou -1 pour l'iPad de la table, qui ne voit aucune main.
export function vue(s, moi) {
  const fini = s.phase === 'fin';
  return {
    v: 1, moi, nb: s.nb, phase: s.phase, premier: s.premier, tour: s.tour, coups: s.coups, pige: s.pige, table: s.table, pioche: s.pioche.length, defausse: s.defausse.length,
    trajets: s.trajets.length, voie: s.voie, fin: s.fin, score: s.score,
    J: s.J.map((x, j) => ({ w: x.w, pts: x.pts, voies: x.voies, nm: total(x.m), nt: x.t.length, no: x.offre.length, ...(j === moi ? { m: x.m, t: x.t, offre: x.offre } : {}), ...(fini ? { t: x.t } : {}) })),
  };
}
// Ce qui s'est passé, vu d'une place : une carte prise dans le paquet reste secrète.
export const evenements = (ev, moi) => ev.map(e => e.t === 'pige' && e.k === -1 && e.j !== moi ? { ...e, c: null } : e);
