// Les robots. Ils reçoivent la même vue qu'un joueur assis à leur place (vue() dans regles.js) :
// jamais la main ou les trajets des autres, ni l'ordre du paquet. decider() renvoie un coup.
import * as G from './regles.js';
const { LIAISONS: L, VOISINS, TRAJETS, POINTS, LOCO, GRIS } = G, N = G.VILLES.length, INF = 1e9;

// Ce qui distingue les niveaux.
//   pente : préfère les longues voies, qui rapportent plus par carte. ordre : relie ses trajets ensemble au plus court.
//   garde : pèse ses trajets avant de les garder. rivaux : se dépêche de prendre les passages que les autres approchent.
//   bloque : coupe une ligne adverse quand c'est bon marché et gênant (seuil). extra : reprend des trajets au plus tant de fois.
//   distrait : chance de piger sans regarder ses besoins. impatient : chance de construire à côté de son plan.
export const NIVEAUX = {
  facile: { ordre: false, garde: false, pente: 0, rivaux: 0, bloque: 0, seuil: 0, extra: 0, distrait: .45, impatient: .16, longues: .2, loco: 1.2, grise: 0, soif: .6 },
  moyen: { ordre: true, garde: true, pente: .1, rivaux: 0, bloque: 0, seuil: 0, extra: 1, distrait: .1, impatient: 0, longues: .5, loco: 3.2, grise: 1.5, soif: .62 },
  difficile: { ordre: true, garde: true, pente: .45, rivaux: .6, bloque: .6, seuil: 26, extra: 1, distrait: 0, impatient: 0, longues: .5, loco: 3.5, grise: 1, soif: .8 },
};

// Une longue voie rapporte plus par carte : pente dit combien cela compte dans le choix du chemin.
const long = (i, plan, mes, pente = 0) => mes.has(i) || plan?.has(i) ? 0 : L[i].n + .3 - pente * POINTS[L[i].n];
// Le chemin le moins long entre deux villes, par les voies encore ouvertes à ce joueur.
function chemin(v, j, a, b, mes, plan, sans = -1, pente = 0) {
  const D = new Float64Array(N).fill(INF), P = new Int16Array(N).fill(-1), F = new Uint8Array(N); D[a] = 0;
  for (;;) {
    let u = -1; for (let x = 0; x < N; x++) if (!F[x] && D[x] < INF && (u < 0 || D[x] < D[u])) u = x;
    if (u < 0) return null; if (u === b) break; F[u] = 1;
    for (const [w, i] of VOISINS[u]) { if (i === sans || F[w]) continue; const c = mes.has(i) ? 0 : v && !G.ouverte(v, i, j) ? INF : long(i, plan, mes, pente); if (D[u] + c < D[w]) { D[w] = D[u] + c; P[w] = i; } }
  }
  const out = []; for (let w = b; w !== a;) { const i = P[w]; out.push(i); w = L[i].a === w ? L[i].b : L[i].a; } return out;
}
const RIEN = new Set(), somme = c => c ? c.reduce((t, i) => t + L[i].n, 0) : 30;
export const DETOUR = L.map((l, i) => somme(chemin(null, 0, l.a, l.b, RIEN, null, i)) - l.n);   // ce que coûte la perte de cette voie
const UTILE = L.map(() => 0); for (const t of TRAJETS) for (const i of chemin(null, 0, t.a, t.b, RIEN)) UTILE[i]++;   // combien de trajets du jeu y passent

// Le petit réseau qui relie ces trajets. Laisse tomber ceux qui ne passent plus.
function planifier(v, j, trajets, max, malin, pente = 0) {
  const mes = new Set(v.J[j].voies), base = [...trajets].sort((x, y) => TRAJETS[y].p - TRAJETS[x].p); let mieux = null;
  const ordres = !malin ? [trajets] : [base, [...base].reverse(), ...(base.length > 2 ? [[...base.slice(1), base[0]], [base[1], base[0], ...base.slice(2)]] : [])];
  for (const ordre of ordres) {
    const plan = new Set(), fait = []; let w = 0, val = 0;
    for (const t of ordre) {
      const { a, b, p } = TRAJETS[t], c = chemin(v, j, a, b, mes, malin ? plan : null, -1, pente); if (!c) { val -= p; continue; }
      const neuf = c.filter(i => !mes.has(i) && !plan.has(i)), d = neuf.reduce((x, i) => x + L[i].n, 0);
      if (w + d > max) { val -= p; continue; } neuf.forEach(i => plan.add(i)); w += d; val += p; fait.push(t);
    }
    let pts = 0; for (const i of plan) pts += POINTS[L[i].n];
    const note = val * 2 - w + pente * pts; if (!mieux || note > mieux.note) mieux = { note, plan, w, fait, pts };
  }
  return mieux;
}
function garder(v, j, K, r) {
  const J = v.J[j], min = v.phase === 'choix' ? G.GARDER : 1, offre = J.offre;
  if (!K.garde) { const t = [...offre].sort((a, b) => TRAJETS[a].p - TRAJETS[b].p); return r() < .5 ? t.slice(0, min) : t.slice(-min); }   // les plus courts, ou les plus payants, sans regarder la carte
  const ouverts = J.t.filter(t => !G.reussi(J, t)); let mieux = null;
  for (let m = 1; m < 1 << offre.length; m++) {
    const k = offre.filter((_, i) => m >> i & 1); if (k.length < min) continue;
    const p = planifier(v, j, [...ouverts, ...k], J.w, true, K.pente), note = k.reduce((x, t) => x + (p.fait.includes(t) || G.reussi(J, t) ? TRAJETS[t].p : -TRAJETS[t].p), 0) - K.soif * p.w * (p.w > J.w * .85 ? 1.6 : 1) + K.pente * p.pts;
    if (!mieux || note > mieux.note) mieux = { note, k };
  }
  return mieux.k;
}
// Ce qu'il manque de chaque couleur pour les voies du plan, les plus proches d'abord.
function besoins(v, j, plan) {
  const m = v.J[j].m, tient = Array(8).fill(0), manque = Array(8).fill(0); let gris = 0;
  for (const i of plan) {
    const l = L[i]; let b = null;
    l.c.forEach((c, k) => { if (!G.libre(v, i, k, j)) return; if (c === GRIS) { gris = Math.max(gris, l.n); return; } const d = l.n - m[c]; if (!b || d < b.d) b = { c, d }; });
    if (b) { tient[b.c] = 1; if (b.d > 0) manque[b.c] = Math.max(manque[b.c], 7 - b.d); }
  }
  if (gris) for (let c = 0; c < 8; c++) if (m[c]) manque[c] = Math.max(manque[c], Math.min(3, m[c]) * .8);
  return { tient, manque };
}
function piger(v, K, manque, reste, r) {
  if (r() < K.distrait && v.pioche + v.defausse) return { type: 'piger', k: -1 };
  let b = -1, x = .9; v.table.forEach((c, k) => { if (!G.peutPrendre(v, k)) return; const n = c === LOCO ? (reste > 6 ? K.loco * .76 : K.loco) : manque[c]; if (n > x) { x = n; b = k; } });
  if (b < 0 && !(v.pioche + v.defausse)) b = [0, 1, 2, 3, 4].find(k => G.peutPrendre(v, k)) ?? -2;
  return b === -2 ? null : { type: 'piger', k: b };
}
// La voie payable qui a la meilleure note, avec le paiement qui dérange le moins ses autres projets.
function construire(v, j, liens, tient, note) {
  const J = v.J[j], mes = new Set(J.voies); let b = null;
  for (const i of liens) {
    const l = L[i]; if (mes.has(i) || J.w < l.n) continue;
    l.c.forEach((c, k) => {
      if (!G.libre(v, i, k, j)) return; let p = null;
      for (const q of G.paiements(J.m, i, k)) { const cout = q.l * 3 + (c === GRIS && q.q < 8 && tient ? tient[q.q] * (l.n - q.l) : 0) - (J.m[q.q] ?? 0) * .01; if (!p || cout < p.cout) p = { ...q, cout }; }
      if (!p) return; const x = note(i, p); if (x > 0 && (!b || x > b.x)) b = { x, a: { type: 'construire', i, k, q: p.q, l: p.l } };
    });
  }
  return b?.a ?? null;
}
const toutes = L.map((_, i) => i), bouts = J => new Set(J.voies.flatMap(i => [L[i].a, L[i].b]));

export function decider(v, j, niveau, r, K = NIVEAUX[niveau] ?? NIVEAUX.moyen) {
  const J = v.J[j];
  if (J.offre.length) return { type: 'garder', trajets: garder(v, j, K, r) };
  const autres = v.J.filter((_, k) => k !== j), presse = Math.min(...autres.map(x => x.w)), fini = presse <= 8 || v.fin > 0, cartes = G.total(J.m);
  const encore = J.t.filter(t => !G.reussi(J, t)), P = planifier(v, j, encore, J.w, K.ordre, K.pente), B = besoins(v, j, P.plan);
  const sinon = a => a ?? (v.trajets && !v.pige && cartes > 0 && !(v.pioche + v.defausse) ? { type: 'offre' } : secours(v, j));
  const libreCouleurs = J.m.slice(0, 8).map(x => 1 + x * .5);
  if (v.pige) return sinon(piger(v, K, P.plan.size ? B.manque : libreCouleurs, P.w, r));
  // Un coup à côté du plan, comme un joueur tenté par ce qu'il a déjà en main.
  if (r() < K.impatient) { const a = construire(v, j, toutes, null, i => L[i].n >= 2 ? L[i].n : -1); if (a) return a; }
  // Couper une ligne adverse, seulement si c'est court, payé sans locomotive et vraiment gênant.
  if (K.bloque && v.coups > 3 * v.nb && J.w > 8 && r() < K.bloque) {
    const pres = autres.map(bouts), a = construire(v, j, toutes, B.tient, (i, p) => {
      const l = L[i]; if (l.n > 4 || p.l > 1 || v.nb > 2 && l.c.length > 1 || !pres.some(s => s.has(l.a) || s.has(l.b))) return -1;
      return UTILE[i] * Math.min(6, DETOUR[i]) * (pres.some(s => s.has(l.a) && s.has(l.b)) ? 1.2 : 1) - (P.plan.has(i) ? 0 : l.n * 1.6) - K.seuil;
    }); if (a) return a;
  }
  if (!P.plan.size) {
    const pris = J.t.length - 2;
    if (!fini && K.extra && J.w >= 12 && v.trajets >= 3 && pris < K.extra + 2) return { type: 'offre' };
    const a = construire(v, j, toutes, null, (i, p) => { const n = L[i].n; return n >= 4 || fini || J.w <= 7 || cartes > 14 || n >= 3 && r() < K.longues * .3 ? POINTS[n] + n * .3 - p.l * .4 : -1; });
    return a ?? sinon(piger(v, K, libreCouleurs, J.w, r));
  }
  const reseaux = K.rivaux ? autres.map(bouts) : [];
  const a = construire(v, j, P.plan, B.tient, (i, p) => {
    const l = L[i], dispute = reseaux.filter(s => s.has(l.a) || s.has(l.b)).length;
    return 3 + POINTS[l.n] * .5 + Math.min(8, DETOUR[i]) * (K.ordre ? .5 + dispute * K.rivaux : 0) - p.l * (fini ? .2 : 1.1) - (l.c[0] === GRIS && !fini && !dispute ? K.grise : 0);
  }); if (a) return a;
  if (cartes > 26) { const b = construire(v, j, toutes, B.tient, i => L[i].n); if (b) return b; }
  return sinon(piger(v, K, B.manque, P.w, r));
}
// Quand il n'y a plus rien à piger : une voie, n'importe laquelle, sinon des trajets, sinon passer.
function secours(v, j) { return construire(v, j, toutes, null, i => L[i].n) ?? (v.trajets ? { type: 'offre' } : { type: 'passer' }); }
