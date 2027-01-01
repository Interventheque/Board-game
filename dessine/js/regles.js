// Les règles de Dessine et devine, sans affichage.
// mode « chacun » : celui qui dessine et celui qui devine gagnent un point chacun. À deux, on joue ensemble et on compte les mots trouvés.
// mode « equipes » : on dessine pour son équipe, qui gagne un point par mot trouvé.
import { MOTS, NIVEAUX } from './mots.js';
export const TEMPS = { min: 10, max: 300, pas: 5 };   // en secondes ; 0 : sans limite
export const JOUEURS = { chacun: [2, 3, 4, 5, 6], equipes: [2, 3, 4] }, TOURS = [1, 2, 3, 5];
export const temps = v => v === 0 ? 0 : Math.min(TEMPS.max, Math.max(TEMPS.min, Math.round((Number(v) || 60) / TEMPS.pas) * TEMPS.pas));
export const duree = v => !v ? 'Sans limite' : v < 60 ? `${v} s` : `${Math.floor(v / 60)} min${v % 60 ? ` ${String(v % 60).padStart(2, '0')}` : ''}`;
export const nouvelle = (mode, n, tours, premier = 0) => ({ mode, tours, tour: premier, faits: 0, points: Array(n).fill(0) });
export const ensemble = s => s.mode === 'chacun' && s.points.length === 2;
export const total = s => s.points.length * s.tours, finie = s => s.faits >= total(s), manche = s => Math.floor(s.faits / s.points.length) + 1;
// La fin d'un dessin. qui : celui qui a trouvé, ou null si personne.
export function suite(s, qui) {
  const points = [...s.points];
  if (qui !== null) { points[s.tour]++; if (s.mode === 'chacun' && !ensemble(s) && qui !== s.tour) points[qui]++; }
  return { ...s, points, faits: s.faits + 1, tour: (s.tour + 1) % s.points.length };
}
// À deux, chaque mot trouvé compte une fois pour les deux ensemble.
export const trouves = s => s.points.reduce((a, b) => a + b, 0);
export const gagnants = s => { const m = Math.max(...s.points); return s.points.flatMap((p, j) => p === m ? [j] : []); };
export const valable = s => !!s && JOUEURS[s.mode]?.includes(s.points?.length) && TOURS.includes(s.tours) && s.points.every(Number.isInteger) && s.tour >= 0 && s.tour < s.points.length && Number.isInteger(s.faits) && !finie(s);
// Un mot au hasard. vus : les mots déjà sortis ; quand ils sont tous passés, on recommence. Le nouveau y est ajouté.
export function piocher(niveau, vus = [], hasard = Math.random) {
  const n = NIVEAUX.includes(niveau) ? niveau : NIVEAUX[Math.floor(hasard() * NIVEAUX.length)], sortis = new Set(vus);
  let reste = MOTS[n].filter(m => !sortis.has(m)), garde = vus;
  if (!reste.length) { const ici = new Set(MOTS[n]), dernier = vus.at(-1); garde = vus.filter(m => !ici.has(m)); reste = MOTS[n].filter(m => m !== dernier); }
  const mot = reste[Math.floor(hasard() * reste.length)]; return { mot, vus: [...garde, mot] };
}
