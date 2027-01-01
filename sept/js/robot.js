// Le robot compte les cartes posées sur la table, comme une personne attentive. Il ne regarde jamais l'ordre du paquet.
import { PRIME, actifs, cibles, points, tout } from './regles.js';
function chances(s, j) {   // le risque de doubler, et ce qu'une bonne carte rapporte en moyenne
  const reste = tout(), ote = c => { const i = reste.indexOf(c); if (i >= 0) reste.splice(i, 1); };
  for (const m of s.mains) { m.nombres.forEach(ote); m.bonus.forEach(ote); if (m.coeur) ote('coeur'); } s.defausse.forEach(ote);
  const m = s.mains[j], fois = m.bonus.includes('x2') ? 2 : 1, n = reste.length || 1, mauvaises = reste.filter(c => m.nombres.includes(c)).length;
  const gain = reste.reduce((a, c) => a + (typeof c === 'number' ? m.nombres.includes(c) ? 0 : c * fois + (m.nombres.length === 6 ? PRIME : 0) : c[0] === '+' ? +c : c === 'x2' ? m.nombres.reduce((x, y) => x + y, 0) : 0), 0) / n;
  return { risque: mauvaises / n, gain };
}
export function continuer(s, j) {
  const m = s.mains[j], p = points(m); if (m.coeur || !m.nombres.length) return true;
  const total = s.scores[j] + p, autre = Math.max(...s.mains.map((x, k) => k === j ? 0 : s.scores[k] + (x.etat === 'jeu' ? 0 : points(x))));
  if (total >= s.but && total > autre) return false;
  const { risque, gain } = chances(s, j), presse = autre >= s.but && total <= autre;   // un autre a déjà gagné : il faut tenter
  return presse || gain > risque * p;
}
export function cible(s, j, carte) {
  const l = cibles(s), autres = l.filter(k => k !== j), total = k => s.scores[k] + points(s.mains[k]), max = (l, f) => l.reduce((a, b) => f(b) > f(a) ? b : a), moi = l.includes(j);
  if (!autres.length) return l[0];
  if (carte === 'coeur') return max(autres, k => -total(k));
  if (carte === 'gel') return max(autres, total);
  return moi && s.mains[j].nombres.length <= 2 ? j : max(autres, k => s.mains[k].nombres.length * 10 - (s.mains[k].coeur ? 40 : 0) + total(k) / 50);
}
