// « Depuis votre dernier tour » : ce que les autres ont fait, une ligne par joueur. La liste vient de la salle (recents dans salle.js).
import { LIAISONS, NOM, LOCO } from './regles.js';
import { badge, echappe } from './dessins.js';
const TEINTE = ['rose', 'bleue', 'verte', 'jaune', 'orange', 'mauve', 'turquoise', 'brune'];
const carte = c => c === null ? 'une carte au hasard' : c === LOCO ? 'une locomotive' : `une carte ${TEINTE[c]}`;
const ACCORD = ['roses', 'bleues', 'vertes', 'jaunes', 'orange', 'mauves', 'turquoise', 'brunes'], payees = ({ i, q, l }) => { if (q === undefined) return ''; const n = LIAISONS[i].n - l, loco = l + (q === LOCO ? n : 0); return ` avec ${[q !== LOCO && n ? `${n} ${n > 1 ? ACCORD[q] : TEINTE[q]}` : '', loco ? `${loco} locomotive${loco > 1 ? 's' : ''}` : ''].filter(Boolean).join(' et ')}`; };
const liste = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0];
// [{ j, texte }] dans l'ordre où ils ont joué.
export function resumer(recents) {
  const J = new Map(); for (const f of recents ?? []) { if (!J.has(f.j)) J.set(f.j, []); J.get(f.j).push(f); }
  return [...J].map(([j, F]) => {
    const voies = F.filter(f => f.t === 'voie').map(f => `${NOM[LIAISONS[f.i].a]} – ${NOM[LIAISONS[f.i].b]} (+${f.pts})${payees(f)}`), c = F.filter(f => f.t === 'pige').map(f => f.c), n = F.filter(f => f.t === 'garde').reduce((t, f) => t + f.n, 0);
    const prises = c.length > 1 && c.every(x => x === null) ? `${c.length} cartes au hasard` : c.length ? liste(c.map(carte)) : '';
    return { j, texte: [voies.length && `a construit ${liste(voies)}`, prises && `a pris ${prises}`, n && `a gardé ${n} trajet${n > 1 ? 's' : ''}`].filter(Boolean).join(', ') };
  });
}
export const nouvelles = (recents, places) => { const R = resumer(recents); return R.length ? `<section class="nouvelles"><h3>Depuis votre dernier tour</h3><ul>${R.map(({ j, texte }) => `<li>${badge(j, 24)}<span><b>${echappe(places[j].nom)}</b> ${texte}.</span></li>`).join('')}</ul></section>` : ''; };
