// Les règles de La bonne année, sans affichage. Les années sont dites à voix haute : les joueurs touchent ensuite le plus proche.
//   phase     question (on dit son année), montre (l'année est découverte), fin
//   carte     l'événement      proches  les plus proches, plusieurs en cas d'égalité      pile  vrai si c'est l'année exacte : 2 points au lieu de 1
//   servis    les textes déjà vus, d'une partie à l'autre
export const MOINS = 2, PLUS = 8, NOMBRES = [5, 10, 15];
export const choisis = (tous, niveau, themes) => tous.filter(e => e.niveau === niveau && themes.includes(e.theme));
function tirer(s, tous, hasard) {
  const bons = choisis(tous, s.niveau, s.themes); let { servis } = s, libres = bons.filter(e => !servis.includes(e.texte));
  // Tout a été vu : on recommence la pile, sans redonner un événement de cette partie.
  if (!libres.length) { const t = new Set(bons.map(e => e.texte)); servis = servis.filter(x => !t.has(x) || s.vus.includes(x)); libres = bons.filter(e => !servis.includes(e.texte)); if (!libres.length) { servis = servis.filter(x => !t.has(x)); libres = bons.filter(e => e.texte !== s.carte?.texte); } }
  const carte = libres[Math.floor(hasard() * libres.length)];
  return { ...s, servis: [...servis, carte.texte], vus: [...s.vus, carte.texte], carte, proches: [], pile: false, phase: 'question' };
}
export const nouvelle = ({ joueurs = 3, nombre = 10, niveau = 'facile', themes, premier = 0, servis = [] }, tous, hasard = Math.random) => tirer({ points: Array(joueurs).fill(0), nombre, niveau, themes, premier: premier % joueurs, jouees: 0, servis, vus: [] }, tous, hasard);
// Celui qui parle en premier change à chaque événement : entendre les autres aide.
export const commence = s => (s.premier + s.jouees) % s.points.length;
export const passer = (s, tous, hasard = Math.random) => s.phase === 'question' ? tirer(s, tous, hasard) : s;
export const montrer = s => s.phase === 'question' ? { ...s, phase: 'montre' } : s;
export const toucher = (s, j) => s.phase !== 'montre' ? s : { ...s, proches: s.proches.includes(j) ? s.proches.filter(x => x !== j) : [...s.proches, j] };
export const exact = s => s.phase === 'montre' ? { ...s, pile: !s.pile } : s;
export const derniere = s => s.jouees + 1 >= s.nombre;
export function suite(s, tous, hasard = Math.random) {
  if (s.phase !== 'montre') return s;
  const t = { ...s, points: s.points.map((p, j) => p + (s.proches.includes(j) ? s.pile ? 2 : 1 : 0)), jouees: s.jouees + 1 };
  return derniere(s) ? { ...t, phase: 'fin' } : tirer(t, tous, hasard);
}
export const gagnants = s => s.points.map((_, j) => j).filter(j => s.points[j] === Math.max(...s.points));
export const valable = (s, tous) => !!s && ['question', 'montre', 'fin'].includes(s.phase) && Array.isArray(s.points) && s.points.length >= MOINS && s.points.length <= PLUS && [s.servis, s.vus, s.proches, s.themes].every(Array.isArray) && tous.some(e => e.texte === s.carte?.texte) && choisis(tous, s.niveau, s.themes).length >= s.nombre && s.jouees <= s.nombre && s.premier < s.points.length;
