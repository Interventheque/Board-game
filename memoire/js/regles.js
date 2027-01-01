// Les règles de Mémoire, sans affichage. Une partie : { cartes, prises, ouvertes, tour, points, essais }.
//   cartes    le numéro d'image de chaque place        prises    -1, ou le joueur qui a gagné cette carte
//   ouvertes  les places retournées (0 à 2)            essais    le nombre de fois où deux cartes ont été retournées
export const TAILLES = [16, 24, 36, 48], IMAGES = 24;
export function melanger(liste, hasard = Math.random) { const l = [...liste]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(hasard() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }
export function nouvelle(nombre, joueurs, premier = 0, hasard = Math.random) {
  const images = melanger([...Array(IMAGES).keys()], hasard).slice(0, nombre / 2);
  return { cartes: melanger([...images, ...images], hasard), prises: Array(nombre).fill(-1), ouvertes: [], tour: premier, points: Array(joueurs).fill(0), essais: 0 };
}
export const peut = (s, i) => s.ouvertes.length < 2 && s.prises[i] === -1 && !s.ouvertes.includes(i);
export const tourner = (s, i) => peut(s, i) ? { ...s, ouvertes: [...s.ouvertes, i], essais: s.essais + (s.ouvertes.length === 1 ? 1 : 0) } : s;
export const paire = s => s.ouvertes.length === 2 && s.cartes[s.ouvertes[0]] === s.cartes[s.ouvertes[1]];
// Après deux cartes : une paire va à celui qui l'a trouvée, et il rejoue. Sinon elles se cachent, et c'est au suivant.
export function suite(s) {
  if (s.ouvertes.length < 2) return s;
  if (!paire(s)) return { ...s, ouvertes: [], tour: (s.tour + 1) % s.points.length };
  return { ...s, ouvertes: [], prises: s.prises.map((p, i) => s.ouvertes.includes(i) ? s.tour : p), points: s.points.map((p, j) => p + (j === s.tour ? 1 : 0)) };
}
export const finie = s => s.prises.every(p => p !== -1);
export const gagnants = s => { const m = Math.max(...s.points); return s.points.flatMap((p, j) => p === m ? [j] : []); };
// Une partie gardée sur l'appareil n'est reprise que si elle est entière.
export const valable = s => !!s && TAILLES.includes(s.cartes?.length) && s.prises?.length === s.cartes.length && s.points?.length >= 1 && s.points.length <= 4 && s.tour < s.points.length && Array.isArray(s.ouvertes);
