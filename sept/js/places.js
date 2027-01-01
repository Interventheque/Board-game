// Où va chaque rangée autour de la tablette, sans affichage. Seule la rangée en vedette est grande; les autres se resserrent.
// Tout se mesure en largeurs de carte (w). Une rangée : { bord, x, y, a, L, T, grande } ; x, y : son centre ; a : vers qui elle est tournée, en degrés.
export const GRAND = { L: 7.9, T: 2.32, carte: 1, pas: 1.1, tete: .62, bonus: .42, pasBonus: .47 };
export const PETIT = { L: 3.7, T: 1.76, carte: .74, pas: .36, tete: .46, bonus: .3, pasBonus: .33 };
export const BORD = .14, PAQUET = 1.2;   // la marge dans une rangée ; la grandeur des cartes du milieu
const ANGLES = { bas: 0, gauche: 90, haut: 180, droite: -90 };
// Les places, dans le sens des aiguilles d'une montre à partir du bas. À 5 ou 6, deux personnes partagent chaque long côté.
export function bords(n, couche = true) {
  if (n === 3) return ['bas', 'gauche', 'droite']; if (n === 4) return ['bas', 'gauche', 'haut', 'droite'];
  return (couche ? ['bas', 'bas', 'gauche', 'haut', 'haut', 'droite'] : ['bas', 'gauche', 'gauche', 'haut', 'droite', 'droite']).slice(0, n);
}
export function places(W, H, n, vedette = null, { marge = 8, solo = false } = {}) {
  const couche = W >= H, long = Math.max(W, H), court = Math.min(W, H), b = bords(n, couche);
  const w = Math.floor(Math.min((court - 2 * marge) / GRAND.L, (long - 3 * marge) / (GRAND.L + PETIT.L), (court - 4 * marge) / (2 * GRAND.T + 1.4 * PAQUET), 170));
  const t = b.map((bord, j) => { const k = j === vedette ? GRAND : PETIT; return { bord, grande: j === vedette, L: k.L * w, T: k.T * w, a: bord === 'haut' && solo ? 0 : ANGLES[bord] }; });
  const epais = bord => Math.max(0, ...t.filter(r => r.bord === bord).map(r => r.T + marge)), couches = r => r.bord === 'bas' || r.bord === 'haut';
  const maitre = vedette === null ? couche : couches(t[vedette]);   // ces deux bords-là ont les coins
  for (const bord of Object.keys(ANGLES)) {
    const l = t.filter(r => r.bord === bord); if (!l.length) continue;
    const h = couches(l[0]), plein = h ? W : H, lo = h === maitre ? marge : epais(h ? 'gauche' : 'haut') + marge, hi = plein - (h === maitre ? marge : epais(h ? 'droite' : 'bas') + marge);
    // Le long du bord, de gauche à droite ou de haut en bas : en bas et à gauche, le sens des aiguilles va à reculons.
    const rang = bord === 'bas' || bord === 'gauche' ? [...l].reverse() : l, c = rang.map((r, i) => { const v = plein * (rang.length === 1 ? .5 : i ? .74 : .26); return Math.min(Math.max(v, lo + r.L / 2), hi - r.L / 2); });
    if (rang.length === 2) { const d = (rang[0].L + rang[1].L) / 2 + marge - (c[1] - c[0]); if (d > 0) { if (rang[0].grande) c[1] += d; else if (rang[1].grande) c[0] -= d; else { c[0] -= d / 2; c[1] += d / 2; } const trop = Math.max(0, c[1] + rang[1].L / 2 - hi), peu = Math.max(0, lo - c[0] + rang[0].L / 2); c[0] += peu - trop; c[1] += peu - trop; } }
    rang.forEach((r, i) => { const e = marge + r.T / 2; if (h) { r.x = c[i]; r.y = bord === 'bas' ? H - e : e; } else { r.y = c[i]; r.x = bord === 'gauche' ? e : W - e; } });
  }
  // Au milieu, le long du grand côté : la défausse, la carte en jeu, le paquet. Ils ne bougent jamais.
  const D = PAQUET * w, e = D * (couche ? 1.28 : 1.56), m = i => couche ? { x: W / 2 + i * e, y: H / 2 } : { x: W / 2, y: H / 2 + i * e }, r = long / 2 - GRAND.T * w - 2 * marge;
  return { w, D, t, defausse: m(-1), jeu: m(0), paquet: m(1), outils: couche ? { x: W / 2 - r + 25, y: H / 2 } : { x: W / 2, y: H / 2 - r + 25 }, couche };
}
// La place d'une carte dans sa rangée, avant de tourner celle-ci. i : son rang ; n : combien de cartes de cette sorte.
export function dansRangee(r, w, sorte, i, n) {
  const k = r.grande ? GRAND : PETIT, x0 = -r.L / 2 + BORD * w, y0 = -r.T / 2 + .1 * w;
  if (sorte === 'nombre') return { x: x0 + k.carte * w / 2 + i * k.pas * w, y: r.T / 2 - .12 * w - 1.4 * k.carte * w / 2, k: k.carte };
  const debut = x0 + (r.grande ? 2 : 1.5) * w, fin = r.L / 2 - (r.grande ? 2.6 : .78) * w, pas = Math.min(k.pasBonus * w, (fin - debut - k.bonus * w) / Math.max(1, n - 1));
  return { x: debut + k.bonus * w / 2 + i * pas, y: y0 + k.tete * w / 2 - .01 * w, k: k.bonus };
}
