// Les règles, les robots et la salle de « Trains du Canada ».
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../trains/js/regles.js';
import { decider } from '../trains/js/robots.js';
import * as S from '../trains/js/salle.js';

const hasard = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const refuse = (f, code) => assert.throws(f, e => e instanceof G.Interdit && e.code === code);
const garderTout = (s, r) => { s.J.forEach((_, j) => { s = G.jouer(s, j, { type: 'garder', trajets: s.J[j].offre }, r).s; }); return s; };
const debut = (nb = 3, graine = 1) => { const r = hasard(graine); return [garderTout(G.nouvelle(nb, r), r), r]; };
const cartes = s => s.pioche.length + s.defausse.length + s.table.filter(c => c !== null).length + s.J.reduce((t, J) => t + G.total(J.m), 0);
const voie = (a, b) => G.LIAISONS.findIndex(l => [G.NOM[l.a], G.NOM[l.b]].sort().join() === [a, b].sort().join());

test('le réseau : 35 villes reliées, des voies de 1 à 6, des trajets au plus court', () => {
  assert.equal(G.VILLES.length, 35); assert.equal(G.LIAISONS.length, 73); assert.equal(G.TRAJETS.length, 36);
  for (const l of G.LIAISONS) assert.ok(l.n >= 1 && l.n <= 6 && l.c.length <= 2);
  const toutes = G.LIAISONS.map((_, i) => i); for (let v = 1; v < 35; v++) assert.ok(G.relie(toutes, 0, v), G.NOM[v]);
  for (const t of G.TRAJETS) { const D = Array(35).fill(99); D[t.a] = 0; for (let k = 0; k < 35; k++) for (const l of G.LIAISONS) { D[l.b] = Math.min(D[l.b], D[l.a] + l.n); D[l.a] = Math.min(D[l.a], D[l.b] + l.n); } assert.equal(D[t.b], t.p, `${G.NOM[t.a]} – ${G.NOM[t.b]}`); }
});
test('au départ : 110 cartes, 4 trajets chacun, et la partie attend tout le monde', () => {
  for (const nb of [2, 3, 4]) {
    const r = hasard(nb); let s = G.nouvelle(nb, r); assert.equal(cartes(s), 110); assert.equal(s.trajets.length, 36 - 4 * nb); assert.equal(s.J[0].w, 32);
    assert.deepEqual(s.J.map((_, j) => G.total(s.J[(s.premier + j) % nb].m)), G.MAIN.slice(0, nb));
    refuse(() => G.jouer(s, s.tour, { type: 'piger', k: -1 }, r), 'attendre'); refuse(() => G.jouer(s, 0, { type: 'garder', trajets: [s.J[0].offre[0]] }, r), 'tropPeu');
    refuse(() => G.jouer(s, 0, { type: 'garder', trajets: s.J[1].offre }, r), 'tropPeu');   // les trajets d'un autre ne comptent pas
    s = garderTout(s, r); assert.equal(s.phase, 'jeu');
  }
});
test('piger : deux cartes, ou une seule locomotive visible', () => {
  let [s, r] = debut(); const j = s.tour; s.table = [0, G.LOCO, 2, 3, 4];
  refuse(() => G.jouer(s, (j + 1) % 3, { type: 'piger', k: 0 }, r), 'pasTonTour');
  const a = G.jouer(s, j, { type: 'piger', k: 1 }, r).s; assert.notEqual(a.tour, j);
  const b = G.jouer(s, j, { type: 'piger', k: 0 }, r).s; assert.equal(b.tour, j); b.table[1] = G.LOCO;
  refuse(() => G.jouer(b, j, { type: 'piger', k: 1 }, r), 'locoSeconde'); refuse(() => G.jouer(b, j, { type: 'offre' }, r), 'finirPige');
  const c = G.jouer(b, j, { type: 'piger', k: -1 }, r).s; assert.notEqual(c.tour, j); assert.equal(cartes(c), 110);
});
test('trois locomotives visibles sont changées', () => {
  let [s, r] = debut(); s.table = [G.LOCO, G.LOCO, 2, 3, 4]; s.pioche.push(1, 1, 1, 1, 1, G.LOCO);
  const { s: t, ev } = G.jouer(s, s.tour, { type: 'piger', k: 2 }, r); assert.ok(ev.some(e => e.t === 'changees')); assert.ok(t.table.filter(c => c === G.LOCO).length < 3);
});
test('le paquet vide : on remêle la défausse, sinon le tour passe après une carte', () => {
  let [s, r] = debut(); const j = s.tour; s.defausse.push(...s.pioche.splice(0)); const n = s.defausse.length;
  const a = G.jouer(s, j, { type: 'piger', k: -1 }, r).s; assert.equal(a.pioche.length, n - 1); assert.equal(a.defausse.length, 0);
  s.J[0].m[0] += s.defausse.splice(0).length; s.table = [3, null, null, null, G.LOCO];
  refuse(() => G.jouer(s, j, { type: 'piger', k: -1 }, r), 'paquetVide');
  const b = G.jouer(s, j, { type: 'piger', k: 0 }, r).s; assert.notEqual(b.tour, j, 'il ne reste qu’une locomotive : le tour finit');
  b.table = [null, null, null, null, null]; b.trajets = []; b.J[b.tour].m.fill(0); const c = G.jouer(b, b.tour, { type: 'passer' }, r).s; assert.notEqual(c.tour, b.tour);
});
test('construire : la bonne couleur, des locomotives, et les cartes vont à la défausse', () => {
  let [s, r] = debut(); const j = s.tour, i = G.LIAISONS.findIndex(l => l.n === 4 && l.c.length === 1 && l.c[0] >= 0), c = G.LIAISONS[i].c[0]; s.J[j].m.fill(0); s.J[j].m[c] = 3; s.J[j].m[(c + 1) % 8] = 4; s.J[j].m[G.LOCO] = 1;
  refuse(() => G.jouer(s, j, { type: 'construire', i, k: 0, q: c, l: 0 }, r), 'pasCartes'); refuse(() => G.jouer(s, j, { type: 'construire', i, k: 0, q: (c + 1) % 8, l: 0 }, r), 'pasCartes');
  const d = s.defausse.length, a = G.jouer(s, j, { type: 'construire', i, k: 0, q: c, l: 1 }, r).s;
  assert.equal(a.J[j].w, 28); assert.equal(a.J[j].pts, 7); assert.equal(a.voie[i][0], j); assert.equal(a.defausse.length, d + 4); assert.equal(G.total(a.J[j].m), 4);
  a.J[a.tour].m.fill(5); refuse(() => G.jouer(a, a.tour, { type: 'construire', i, k: 0, q: c, l: 0 }, r), 'voiePrise');
});
test('une voie grise se paie avec une seule couleur, et tout en locomotives si on veut', () => {
  const i = G.LIAISONS.findIndex(l => l.n === 2 && l.c[0] === G.GRIS), m = [2, 1, 0, 0, 0, 0, 0, 0, 2];
  assert.deepEqual(G.paiements(m, i, 0), [{ q: 0, l: 0 }, { q: 1, l: 1 }, { q: G.LOCO, l: 2 }]);
  let [s, r] = debut(); const j = s.tour; s.J[j].m = [...m]; const a = G.jouer(s, j, { type: 'construire', i, k: 0, q: G.LOCO, l: 2 }, r).s; assert.equal(a.J[j].m[G.LOCO], 0); assert.equal(a.J[j].m[0], 2);
});
test('les voies doubles : un seul côté à 2, deux joueurs différents à 3 et à 4', () => {
  const i = G.LIAISONS.findIndex(l => l.c.length === 2);
  for (const nb of [2, 3, 4]) { const [s] = debut(nb); s.voie[i][0] = 0; assert.equal(G.libre(s, i, 1, 0), false); assert.equal(G.libre(s, i, 1, 1), nb > 2); }
});
test('nouveaux trajets : 3, en garder au moins 1, et c’est tout le tour', () => {
  let [s, r] = debut(); const j = s.tour, n = s.trajets.length, a = G.jouer(s, j, { type: 'offre' }, r).s; assert.equal(a.J[j].offre.length, 3); assert.equal(a.tour, j);
  refuse(() => G.jouer(a, j, { type: 'piger', k: -1 }, r), 'choisirTrajets'); refuse(() => G.jouer(a, j, { type: 'garder', trajets: [] }, r), 'tropPeu');
  const b = G.jouer(a, j, { type: 'garder', trajets: [a.J[j].offre[1]] }, r).s; assert.equal(b.trajets.length, n - 1); assert.notEqual(b.tour, j);
});
test('le dernier tour : chacun joue encore une fois, aussi la personne qui l’a déclenché', () => {
  for (const nb of [2, 3, 4]) {
    let [s, r] = debut(nb, 5); const j = s.tour, i = G.LIAISONS.findIndex(l => l.n === 2); s.J[j].w = 4; s.J[j].m.fill(4); const suite = [];
    s = G.jouer(s, j, { type: 'construire', i, k: 0, ...G.paiements(s.J[j].m, i, 0)[0] }, r).s; assert.equal(s.fin, nb);
    while (s.phase !== 'fin') { const t = s.tour; if (!s.pige) suite.push(t); s = G.jouer(s, t, { type: 'piger', k: -1 }, r).s; }
    assert.deepEqual(suite, Array.from({ length: nb }, (_, k) => (j + 1 + k) % nb)); refuse(() => G.jouer(s, s.tour, { type: 'piger', k: -1 }, r), 'fini');
  }
});
test('le compte final : trajets, plus longue ligne et égalités', () => {
  const [s] = debut(2); const t = G.TRAJETS.findIndex(x => x.p === 7); for (const J of s.J) { J.t = []; J.voies = []; J.pts = 20; }
  let c = G.compter(s); assert.deepEqual(c.gagnants.sort(), [0, 1]); assert.equal(c.J[0].bonus, 0, 'sans voie, personne n’a la plus longue');
  s.J[0].t = [t]; c = G.compter(s); assert.equal(c.J[0].total, 13); assert.deepEqual(c.gagnants, [1]);
  s.J[0].t = []; s.J[0].voies = [voie('Calgary', 'Regina')]; s.J[1].voies = [voie('Calgary', 'Regina')]; c = G.compter(s); assert.deepEqual(c.J.map(x => x.bonus), [10, 10]);
  const { a, b } = G.TRAJETS[t], chemin = []; // mêmes points : le plus de trajets réussis l'emporte
  s.J[0].voies = G.LIAISONS.map((_, i) => i); s.J[1].voies = s.J[0].voies; s.J[0].t = [t]; s.J[1].t = []; s.J[0].pts = 13; assert.ok(G.relie(s.J[0].voies, a, b)); assert.equal(chemin.length, 0);
  c = G.compter(s); assert.equal(c.J[0].total, c.J[1].total); assert.deepEqual(c.gagnants, [0]);
});
test('la plus longue ligne ne repasse pas sur une voie', () => {
  const A = voie('Calgary', 'Regina'), B = voie('Regina', 'Winnipeg'), C = voie('Saskatoon', 'Regina'); assert.ok(A >= 0 && B >= 0 && C >= 0);
  const n = [A, B, C].map(i => G.LIAISONS[i].n).sort((a, b) => b - a); assert.equal(G.plusLongue([A, B, C]).n, n[0] + n[1]);
});
test('chaque place ne voit que sa main et ses trajets, et l’iPad aucune', () => {
  const r = hasard(8); let s = G.nouvelle(3, r);
  const verifier = () => {
    for (const moi of [-1, 0, 1, 2]) {
      const v = G.vue(s, moi), texte = JSON.stringify(v); assert.equal(typeof v.pioche, 'number'); assert.equal(typeof v.trajets, 'number'); assert.equal(typeof v.defausse, 'number');
      v.J.forEach((J, j) => { for (const k of ['m', 'offre', ...(s.phase === 'fin' ? [] : ['t'])]) assert.equal(k in J, j === moi, `${k} de ${j} vu par ${moi}`); assert.equal(J.nm, G.total(s.J[j].m)); });
      assert.ok(!texte.includes('"pioche":['));
    }
  };
  while (s.phase !== 'fin') {
    verifier(); const j = s.phase === 'choix' ? s.J.findIndex(x => x.offre.length) : s.tour, { s: t, ev } = G.jouer(s, j, decider(G.vue(s, j), j, 'facile', r), r);
    for (const moi of [-1, 0, 1, 2]) for (const e of G.evenements(ev, moi)) { if (e.t === 'pige' && e.k === -1) assert.equal(e.c === null, moi !== j); assert.ok(!('trajets' in e)); }
    s = t;
  }
  verifier();
});
test('des parties complètes entre robots, à 2, 3 et 4, à tous les niveaux', () => {
  for (const nb of [2, 3, 4]) for (const niveau of ['facile', 'moyen', 'difficile']) for (let g = 0; g < 6; g++) {
    const r = hasard(g * 31 + nb); let s = G.nouvelle(nb, r, [24, 32, 40][g % 3]), n = 0;
    while (s.phase !== 'fin') { assert.ok(++n < 1500); const j = s.phase === 'choix' ? s.J.findIndex(x => x.offre.length) : s.tour; s = G.jouer(s, j, decider(G.vue(s, j), j, niveau, r), r).s; assert.equal(cartes(s), 110); }
    assert.ok(s.J.some(J => J.w <= 2)); assert.equal(s.score.ordre.length, nb); s.J.forEach(J => assert.ok(J.w >= 0 && J.m.every(x => x >= 0)));
  }
});
test('le niveau difficile bat le moyen, qui bat le facile', () => {
  const duel = (a, b) => { let v = 0; for (let g = 0; g < 80; g++) { const r = hasard(g + 900), N = g % 2 ? [a, b] : [b, a]; let s = G.nouvelle(2, r); while (s.phase !== 'fin') { const j = s.phase === 'choix' ? s.J.findIndex(x => x.offre.length) : s.tour; s = G.jouer(s, j, decider(G.vue(s, j), j, N[j], r), r).s; } if (N[s.score.ordre[0]] === a) v++; } return v / 80; };
  assert.ok(duel('difficile', 'moyen') > .55); assert.ok(duel('moyen', 'facile') > .52);
});

// ---------- la salle
const salle = (places, niveaux) => { const x = S.creer('ABCDEFGH', { places, niveaux }); while (S.rejoindre(x, 'Jay')); S.asseoir(x, null); return x; };
test('une salle a de 2 à 4 places, dont au moins un joueur', () => {
  assert.equal(S.creer('A', { places: ['joueur', 'robot'] }).places.length, 2); assert.equal(S.creer('A', { places: ['joueur', 'robot', 'joueur', 'robot'] }).places.length, 4);
  for (const mauvais of [['robot', 'robot'], ['joueur'], ['joueur', 'x', 'robot'], Array(5).fill('joueur'), 'joueur']) assert.equal(S.creer('A', { places: mauvais }).places.length, 3);
  const x = S.creer('A', { places: ['joueur', 'joueur', 'joueur', 'joueur'] }), jetons = [0, 1, 2, 3].map(() => S.rejoindre(x, 'B')); assert.equal(S.rejoindre(x, 'C'), null);
  assert.deepEqual(jetons.map(t => S.placeDe(x, t.token)), [0, 1, 2, 3]); assert.equal(S.placeDe(x, x.table), S.TABLE, 'la quatrième place n’est pas l’iPad'); assert.equal(S.placeDe(x, ''), -1);
});
test('les robots choisissent et jouent, et la salle s’arrête à la personne', () => {
  const r = hasard(3), x = salle(['joueur', 'robot', 'robot'], ['facile', 'facile', 'difficile']); S.commencer(x, r); assert.equal(x.etat.phase, 'choix');
  let E = S.coup(x, 0, { type: 'garder', trajets: x.etat.J[0].offre }, r); assert.equal(x.etat.tour, 0);
  for (let n = 0; !S.finie(x) && n < 400; n++) { const s = x.etat; E = S.coup(x, 0, decider(G.vue(s, 0), 0, 'moyen', r), r); assert.ok(S.finie(x) || x.etat.tour === 0); assert.deepEqual(E.map(e => e.seq), E.map((_, k) => E[0].seq + k)); for (const e of E) assert.ok(!('m' in S.etapePour(e, S.TABLE).state.J[0])); }
  assert.ok(S.finie(x)); S.commencer(x, r); assert.equal(x.etat.phase, 'choix');
});
test('l’iPad peut piger pour le joueur, mais ni construire ni choisir des trajets', () => {
  const r = hasard(4), x = salle(['joueur', 'joueur']); S.commencer(x, r); for (const j of [0, 1]) S.coup(x, j, { type: 'garder', trajets: x.etat.J[j].offre }, r); const t = x.etat.tour;
  S.coup(x, S.TABLE, { type: 'piger', k: -1 }, r); assert.equal(x.etat.pige, 1); assert.equal(x.etat.tour, t);
  refuse(() => S.coup(x, S.TABLE, { type: 'construire', i: 0, k: 0, q: 0, l: 0 }, r), 'pasTonTour'); refuse(() => S.coup(x, 1 - t, { type: 'piger', k: -1 }, r), 'pasTonTour');
});
test('un robot remplace un joueur, qui peut revenir', () => {
  const r = hasard(6), x = salle(['joueur', 'joueur']); S.commencer(x, r); for (const j of [0, 1]) S.coup(x, j, { type: 'garder', trajets: x.etat.J[j].offre }, r);
  const t = x.etat.tour; S.relayer(x, t, 'temp', 'moyen', r); assert.equal(x.etat.tour, 1 - t); refuse(() => S.relayer(x, 1 - t, 'temp', 'moyen', r), 'dernierJoueur');
  S.relayer(x, t, null, null, r); assert.equal(x.places[t].relais, null); S.relayer(x, t, 'fin', 'facile', r); refuse(() => S.relayer(x, t, null, null, r), 'attendre');
  const cle = S.billet(x, 1 - t), vieux = x.places[1 - t].jeton, p = S.reprendre(x, cle); assert.equal(p.side, 1 - t); assert.equal(S.placeDe(x, vieux), -1); assert.equal(S.reprendre(x, cle), null);
});
test('deux voies collées : la bulle offre les deux, sans jamais les couvrir', async () => {
  const P = await import('../trains/js/plateau.js'), G = await import('../trains/js/regles.js'), paires = G.LIAISONS.flatMap((l, i) => l.c.length > 1 && l.c[0] !== l.c[1] ? [i] : []); assert.equal(paires.length, 9);
  for (const [W, H] of [[1366, 1024], [1366, 954], [1180, 820], [1080, 740], [1024, 698], [890, 650]]) for (const i of paires) for (let q = 0; q < 4; q++) {
    const g = P.geometrie(W, H), b = P.placeDeux(g, i, q), ou = `${G.NOM[G.LIAISONS[i].a]} ${q} ${W}x${H}`, vus = new Set();
    assert.ok(b.libre, ou); for (const k of [0, 1]) for (const [x, y] of P.cases(i, k)) assert.equal(P.toucheeDeux(g, i, q, ...P.versEcran(g, x, y)), null, ou);
    for (const u of [-70, 70]) { const a = q * Math.PI / 2; vus.add(P.toucheeDeux(g, i, q, b.x + u * Math.cos(a), b.y + u * Math.sin(a))); } assert.deepEqual([...vus].sort(), [0, 1], ou);
  }
  const s = G.nouvelle(2, Math.random), i = paires[0]; s.phase = 'jeu'; assert.ok(P.deuxVoies(s, i)); s.voie[i][0] = 1; assert.ok(!P.deuxVoies(s, i)); assert.ok(!P.deuxVoies(s, 0) || paires.includes(0));
});
