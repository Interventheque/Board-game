// Les règles de L’imposteur, sans affichage. Une partie :
//   paire     [le mot de presque tous, le mot de l'imposteur]     roles   un par joueur : innocent, imposteur ou sans (sans mot)
//   dehors    les joueurs éliminés, dans l'ordre                  points  un par joueur, gardés d'une partie à l'autre
//   tour      distribue : celui qui regarde son mot               premier celui qui donne le premier indice
//   phase     distribue, parle, vote, elimine (on montre le rôle), devine (le sans-mot écrit le mot), fin
//   bilan     à la fin : { camp, gagnants }, camp = innocents, imposteurs ou sans
export const MOINS = 3, PLUS = 8;
// Les innocents doivent rester plus nombreux que les autres.
export const permis = (n, imposteurs, sans) => imposteurs >= 1 && 2 * (imposteurs + sans) < n;
export function melanger(liste, hasard = Math.random) { const l = [...liste]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(hasard() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }
const auHasard = (l, hasard) => l[Math.floor(hasard() * l.length)];
// Tire une paire qui n'a pas servi, et décide lequel des deux mots va à l'imposteur. servis : les numéros déjà joués.
export function tirer(paires, servis = [], hasard = Math.random) {
  const vus = new Set(servis); let libres = paires.map((_, i) => i).filter(i => !vus.has(i)); if (!libres.length) { servis = servis.slice(-1); libres = paires.map((_, i) => i).filter(i => i !== servis[0]); }
  const i = auHasard(libres, hasard), [a, b] = paires[i]; return { paire: hasard() < .5 ? [a, b] : [b, a], servis: [...servis, i] };
}
export function nouvelle({ paire, nombre = 4, imposteurs = 1, sans = 0, points }, hasard = Math.random) {
  const roles = melanger(Array.from({ length: nombre }, (_, i) => i < imposteurs ? 'imposteur' : i < imposteurs + sans ? 'sans' : 'innocent'), hasard);
  return ouvreur({ paire, roles, dehors: [], points: points?.length === nombre ? points : Array(nombre).fill(0), tour: 0, premier: 0, phase: 'distribue', bilan: null }, hasard);
}
export const combien = s => s.roles.length;
export const restants = s => s.roles.map((_, j) => j).filter(j => !s.dehors.includes(j));
export const mot = (s, j) => s.roles[j] === 'sans' ? null : s.paire[s.roles[j] === 'imposteur' ? 1 : 0];
// Le sans-mot n'ouvre jamais le tour : il n'aurait rien entendu.
const ouvreur = (s, hasard) => ({ ...s, premier: auHasard(restants(s).filter(j => s.roles[j] !== 'sans'), hasard) });
export const ordre = s => { const r = restants(s), i = r.indexOf(s.premier); return [...r.slice(i), ...r.slice(0, i)]; };
export const vu = s => s.phase !== 'distribue' ? s : s.tour + 1 < combien(s) ? { ...s, tour: s.tour + 1 } : { ...s, phase: 'parle' };
export const voter = s => s.phase === 'parle' ? { ...s, phase: 'vote' } : s;
export const reparler = s => s.phase === 'vote' ? { ...s, phase: 'parle' } : s;
export const dernier = s => s.dehors.at(-1);
export function eliminer(s, j) { return s.phase === 'vote' && restants(s).includes(j) ? { ...s, dehors: [...s.dehors, j], phase: s.roles[j] === 'sans' ? 'devine' : 'elimine' } : s; }
// Le même mot, sans regarder les accents, les majuscules, l'article, le pluriel, ni une faute de frappe dans un mot assez long.
const simple = t => String(t).toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, "'").trim().replace(/^(?:(?:les?|la|une?|des|du)\s+|l')/, '').replace(/[^a-z0-9]/g, '').replace(/[sx]$/, '');
function ecart(a, b) { let l = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(l[j] + 1, n[j - 1] + 1, l[j - 1] + (a[i - 1] !== b[j - 1])); l = n; } return l[b.length]; }
export function pareil(essai, [bon, autre]) { const e = simple(essai), b = simple(bon); return !!e && (e === b || (b.length > 5 && e !== simple(autre) && ecart(e, b) === 1)); }
const finir = (s, camp, gagnants) => ({ ...s, phase: 'fin', bilan: { camp, gagnants }, points: s.points.map((p, j) => p + (gagnants.includes(j) ? camp === 'innocents' ? 1 : 2 : 0)) });
export const deviner = (s, essai) => s.phase !== 'devine' ? s : pareil(essai, s.paire) ? finir(s, 'sans', [dernier(s)]) : { ...s, phase: 'elimine' };
// Après une élimination : plus personne à trouver, ou un seul innocent qui reste, sinon un autre tour d'indices.
export function continuer(s, hasard = Math.random) {
  if (s.phase !== 'elimine') return s; const r = restants(s), caches = r.filter(j => s.roles[j] !== 'innocent');
  if (!caches.length) return finir(s, 'innocents', s.roles.flatMap((x, j) => x === 'innocent' ? [j] : []));
  if (r.length - caches.length <= 1) return finir(s, caches.every(j => s.roles[j] === 'sans') ? 'sans' : 'imposteurs', caches);
  return ouvreur({ ...s, phase: 'parle' }, hasard);
}
// Une partie gardée sur l'appareil n'est reprise que si elle est entière.
export const valable = s => { const n = s?.roles?.length; return n >= MOINS && n <= PLUS && s.paire?.length === 2 && Array.isArray(s.dehors) && s.dehors.every(j => j < n) && s.points?.length === n && s.tour < n && s.premier < n && ['distribue', 'parle', 'vote', 'elimine', 'devine', 'fin'].includes(s.phase); };
