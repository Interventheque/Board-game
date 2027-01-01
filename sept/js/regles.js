// Les règles de Sept, sans affichage. L'état est un objet simple, gardé tel quel sur la tablette.
// Une carte est un nombre de 0 à 12 ou un nom : '+2' … '+10', 'x2', 'gel', 'trois', 'coeur'.
export const BONUS = ['+2', '+4', '+6', '+8', '+10', 'x2'], PRIME = 15, PARTIES = [200, 100], MIN = 3, MAX = 6;
export const tout = () => [0, ...Array.from({ length: 12 }, (_, i) => Array(i + 1).fill(i + 1)).flat(), ...BONUS, ...['gel', 'trois', 'coeur'].flatMap(c => [c, c, c])];
export function melanger(l, hasard = Math.random) { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(hasard() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }
const vide = () => ({ nombres: [], bonus: [], coeur: false, etat: 'jeu' });   // etat : jeu, arret, gel, saute (deux fois le même nombre), sept
export function nouvelle(n, but = 200, premier = 0, hasard = Math.random) {
  return ouvrir({ but, scores: Array(n).fill(0), manche: 0, premier: (premier + n - 1) % n, paquet: melanger(tout(), hasard), defausse: [], mains: [], taches: [], phase: 'manche' });
}
const copie = s => structuredClone(s);
// Une manche commence : chacun reçoit une carte (phase « donne »), puis les tours commencent (phase « jeu »).
function ouvrir(s) { const n = s.scores.length; s.premier = (s.premier + 1) % n; s.manche++; s.mains = Array.from({ length: n }, vide); s.taches = []; s.donnes = 0; s.tour = s.premier; s.phase = 'donne'; return s; }
export const mancheSuivante = s => { if (s.phase !== 'manche') return s; s = copie(s); for (const m of s.mains) s.defausse.push(...m.nombres, ...m.bonus, ...(m.coeur ? ['coeur'] : [])); return ouvrir(s); };

export const actifs = s => s.mains.flatMap((m, j) => m.etat === 'jeu' ? [j] : []);
export const points = m => m.etat === 'saute' ? 0 : m.nombres.reduce((a, b) => a + b, 0) * (m.bonus.includes('x2') ? 2 : 1) + m.bonus.reduce((a, b) => a + (b === 'x2' ? 0 : +b), 0) + (m.etat === 'sept' ? PRIME : 0);
const tache = s => s.taches.at(-1);
// Qui peut recevoir la carte spéciale qui attend. Le cœur : seulement quelqu'un qui n'en a pas.
export const cibles = s => { const t = tache(s); return t?.type !== 'donner' ? [] : actifs(s).filter(j => t.carte !== 'coeur' || !s.mains[j].coeur); };
// Ce que la partie attend : { quoi: 'tirer', j, force } , { quoi: 'donner', j, carte }, { quoi: 'manche' } ou { quoi: 'fin' }.
export function attente(s) {
  if (s.phase === 'manche' || s.phase === 'fin') return { quoi: s.phase };
  const t = tache(s); if (t?.type === 'donner') return { quoi: 'donner', j: t.par, carte: t.carte };
  return t ? { quoi: 'tirer', j: t.j, force: true, reste: t.reste } : { quoi: 'tirer', j: s.tour, force: s.phase === 'donne' || !peutArreter(s, s.tour) };
}
const peutArreter = (s, j) => { const m = s.mains[j]; return m.nombres.length + m.bonus.length > 0 || m.coeur; };

// Tire la carte suivante. evt : { type, j, carte } ; type : nombre, bonus, coeur, special, attend, double (perdu), sauve (le cœur a servi), sept, perdue.
export function tirer(s, hasard = Math.random) {
  const a = attente(s); if (a.quoi !== 'tirer') return { s, evt: null }; s = copie(s);
  let melange = false; if (!s.paquet.length) { s.paquet = melanger(s.defausse, hasard); s.defausse = []; melange = true; }
  const j = a.j, m = s.mains[j], t = tache(s), c = s.paquet.pop(), fait = type => ({ s: avancer(s), evt: { type, j, carte: c, melange } });
  if (c === undefined) { for (const k of actifs(s)) s.mains[k].etat = 'arret'; s.taches = []; return fait('vide'); }
  if (t) t.reste--; else if (s.phase === 'donne') s.donnes++;
  if (typeof c === 'number') {
    if (m.nombres.includes(c)) {
      if (m.coeur) { m.coeur = false; s.defausse.push('coeur', c); return fait('sauve'); }
      m.nombres.push(c); m.etat = 'saute'; return fait('double');
    }
    m.nombres.push(c); if (m.nombres.length === 7) { m.etat = 'sept'; return fait('sept'); }
    return fait('nombre');
  }
  if (BONUS.includes(c)) { m.bonus.push(c); return fait('bonus'); }
  if (c === 'coeur') {
    if (!m.coeur) { m.coeur = true; return fait('coeur'); }
    if (!actifs(s).some(k => !s.mains[k].coeur)) { s.defausse.push(c); return fait('perdue'); }
    s.taches.push({ type: 'donner', carte: c, par: j }); return fait('special');
  }
  if (t) { t.cartes.push(c); return fait('attend'); }   // un gel ou un « trois cartes » tiré pendant « trois cartes » attend la fin
  s.taches.push({ type: 'donner', carte: c, par: j }); return fait('special');
}
// Donne la carte spéciale qui attend au joueur k.
export function donner(s, k) {
  if (!cibles(s).includes(k)) return s; s = copie(s); const { carte } = s.taches.pop(), m = s.mains[k];
  if (carte === 'coeur') m.coeur = true; else s.defausse.push(carte);
  if (carte === 'gel') m.etat = 'gel'; if (carte === 'trois') s.taches.push({ type: 'trois', j: k, reste: 3, cartes: [] });
  return avancer(s);
}
export function arreter(s) { const a = attente(s); if (a.quoi !== 'tirer' || a.force) return s; s = copie(s); s.mains[s.tour].etat = 'arret'; return avancer(s); }

function avancer(s) {
  if (s.mains.some(m => m.etat === 'sept')) { for (const t of s.taches) s.defausse.push(...(t.type === 'donner' ? [t.carte] : t.cartes)); s.taches = []; return compter(s); }
  for (let t; (t = tache(s));) {
    if (t.type === 'donner') { if (cibles(s).length) return s; s.taches.pop(); s.defausse.push(t.carte); continue; }
    if (s.mains[t.j].etat !== 'jeu') { s.taches.pop(); s.defausse.push(...t.cartes); continue; }
    if (t.reste > 0) return s;
    s.taches.pop(); s.taches.push(...t.cartes.reverse().map(carte => ({ type: 'donner', carte, par: t.j })));
  }
  if (!actifs(s).length) return compter(s);
  const n = s.mains.length;
  if (s.phase === 'donne') {
    while (s.donnes < n && s.mains[(s.premier + s.donnes) % n].etat !== 'jeu') s.donnes++;
    if (s.donnes < n) { s.tour = (s.premier + s.donnes) % n; return s; }
    s.phase = 'jeu'; s.tour = (s.premier + n - 1) % n;
  }
  do s.tour = (s.tour + 1) % n; while (s.mains[s.tour].etat !== 'jeu'); return s;
}
// À égalité en tête, une manche de plus.
function compter(s) { s.gains = s.mains.map(points); s.scores = s.scores.map((p, j) => p + s.gains[j]); const haut = Math.max(...s.scores); s.phase = haut >= s.but && s.scores.filter(p => p === haut).length === 1 ? 'fin' : 'manche'; return s; }
export const gagnant = s => s.scores.indexOf(Math.max(...s.scores));
export const valable = s => !!s && Array.isArray(s.mains) && s.mains.length >= MIN && s.mains.length <= MAX && s.scores?.length === s.mains.length && Array.isArray(s.taches) && ['donne', 'jeu', 'manche', 'fin'].includes(s.phase)
  && [...s.paquet, ...s.defausse, ...s.mains.flatMap(m => [...m.nombres, ...m.bonus, ...(m.coeur ? ['coeur'] : [])]), ...s.taches.flatMap(t => t.type === 'donner' ? [t.carte] : t.cartes)].length === 94;
