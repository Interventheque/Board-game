// Corridor : les règles, sans affichage ni navigateur, pour pouvoir tourner un jour sur un serveur.
// Le plateau a 9 cases de côté. Un mur suit le bord de deux cases.
export const N = 9;
export const MURS = { 2: 10, 3: 7, 4: 5 };                          // par joueur, selon le nombre de joueurs
export const COTES = { 2: [0, 2], 3: [0, 1, 3], 4: [0, 1, 2, 3] };   // 0 bas, 1 gauche, 2 haut, 3 droite (sens horaire)
const M = (N - 1) / 2, PAS = [[-1, 0], [0, 1], [1, 0], [0, -1]];     // haut, droite, bas, gauche
const dedans = (l, c) => l >= 0 && c >= 0 && l < N && c < N;
export const arrive = (cote, l, c) => [l === 0, c === N - 1, l === N - 1, c === 0][cote];

export function nouvelle({ joueurs = 2, premier = 0 } = {}) {
  return { joueurs: COTES[joueurs].map(cote => { const [l, c] = [[N - 1, M], [M, 0], [0, M], [M, N - 1]][cote]; return { cote, l, c, murs: MURS[joueurs] }; }),
    murs: [], tour: premier, coups: 0, gagnant: null };
}
// Un mur { sens, l, c } est centré sur le coin en bas à droite de la case (l, c).
// Sens h : sous les cases (l, c) et (l, c+1). Sens v : à droite des cases (l, c) et (l+1, c).
const cle = (sens, l, c) => (sens === 'h' ? 0 : N * N) + l * N + c;
const bords = m => m.sens === 'h' ? [[m.l, m.c], [m.l, m.c + 1]] : [[m.l, m.c], [m.l + 1, m.c]];
export function fermes(murs) { const f = new Set(); for (const m of murs) for (const [l, c] of bords(m)) f.add(cle(m.sens, l, c)); return f; }
const passe = (f, l, c, d) => dedans(l + PAS[d][0], c + PAS[d][1])
  && !f.has(d === 0 ? cle('h', l - 1, c) : d === 1 ? cle('v', l, c) : d === 2 ? cle('h', l, c) : cle('v', l, c - 1));

// Les cases où le joueur dont c'est le tour peut aller. Un pion voisin se saute tout droit ; si un mur, le bord
// ou un autre pion est juste derrière lui, on passe à côté de lui.
export function destinations(s, j = s.tour, f = fermes(s.murs)) {
  const { l, c } = s.joueurs[j], pris = new Set(s.joueurs.map(p => p.l * N + p.c)), out = new Set();
  for (let d = 0; d < 4; d++) {
    if (!passe(f, l, c, d)) continue;
    const a = l + PAS[d][0], b = c + PAS[d][1];
    if (!pris.has(a * N + b)) { out.add(a * N + b); continue; }
    const libre = e => passe(f, a, b, e) && !pris.has((a + PAS[e][0]) * N + b + PAS[e][1]), ajoute = e => out.add((a + PAS[e][0]) * N + b + PAS[e][1]);
    if (libre(d)) ajoute(d); else for (const e of [(d + 1) % 4, (d + 3) % 4]) if (libre(e)) ajoute(e);
  }
  return [...out].map(k => [Math.floor(k / N), k % N]);
}
// Le plus court chemin d'un joueur jusqu'à son arrivée, sans compter les pions, ou null. L'ordre départage les chemins égaux.
export function chemin(s, j, f = fermes(s.murs), ordre = [0, 1, 2, 3]) {
  const { cote, l, c } = s.joueurs[j], venu = new Map([[l * N + c, -1]]), file = [[l, c]];
  for (const [a, b] of file) {
    if (arrive(cote, a, b)) { const r = []; for (let k = a * N + b; k >= 0; k = venu.get(k)) r.unshift([Math.floor(k / N), k % N]); return r; }
    for (const d of ordre) if (passe(f, a, b, d)) { const x = a + PAS[d][0], y = b + PAS[d][1]; if (!venu.has(x * N + y)) { venu.set(x * N + y, a * N + b); file.push([x, y]); } }
  }
  return null;
}
export const distance = (s, j, f) => (chemin(s, j, f)?.length ?? Infinity) - 1;

// Pourquoi un mur ne peut pas être posé, ou '' s'il peut.
export function refus(s, m) {
  if (s.gagnant !== null) return 'fini';
  if (!['h', 'v'].includes(m.sens) || ![m.l, m.c].every(x => Number.isInteger(x) && x >= 0 && x < N - 1)) return 'dehors';
  if (!s.joueurs[s.tour].murs) return 'plus';
  const f = fermes(s.murs);
  if (bords(m).some(([l, c]) => f.has(cle(m.sens, l, c))) || s.murs.some(x => x.l === m.l && x.c === m.c)) return 'occupe';
  for (const [l, c] of bords(m)) f.add(cle(m.sens, l, c));
  return s.joueurs.every((_, j) => chemin(s, j, f)) ? '' : 'enferme';
}
// Un coup : { type: 'pas', l, c }, { type: 'mur', sens, l, c }, ou { type: 'passe' } quand le pion est coincé entre les autres. Rend la partie d'après, sans changer l'ancienne.
export function jouer(s, coup) {
  if (s.gagnant !== null) throw new Error('fini');
  const t = structuredClone(s), moi = t.joueurs[t.tour];
  if (coup.type === 'pas') {
    if (!destinations(s).some(([l, c]) => l === coup.l && c === coup.c)) throw new Error('pas');
    moi.l = coup.l; moi.c = coup.c; if (arrive(moi.cote, moi.l, moi.c)) t.gagnant = t.tour;
  } else if (coup.type === 'passe') {
    if (destinations(s).length) throw new Error('passe');
  } else {
    const non = refus(s, coup); if (non) throw new Error(non);
    moi.murs--; t.murs.push({ sens: coup.sens, l: coup.l, c: coup.c, par: t.tour });
  }
  t.coups++; if (t.gagnant === null) t.tour = (t.tour + 1) % t.joueurs.length;
  return t;
}
