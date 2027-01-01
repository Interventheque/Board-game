// The sentences of the game, the same on the iPad and on the phones. t: what R.table() gives.
import { CARDS, asks } from './rules.js';
import { INK } from './look.js';
const A = { passe: 'une flèche qui saute', tour: 'un demi-tour', plus2: 'un +2', plus4: 'un +4' }, a = v => A[v] ?? `un ${v}`, FEM = ['rouge', 'jaune', 'verte', 'bleue'];
export const ofColour = c => `du ${INK[c].name}`;
// « du bleu ou un 7 »
export const wanted = t => t.due ? a(t.due.v) : `${ofColour(t.colour)}${CARDS[t.top].c === null ? '' : ` ou ${a(CARDS[t.top].v)}`}`;
export const turnSays = t => t.due ? `Pigez ${t.due.n} cartes, ou répondez avec ${a(t.due.v)}.` : t.drawn !== null ? 'Jouez cette carte, ou gardez-la.' : `À vous : ${wanted(t)}.`;
export const refused = (t, id) => t.due ? `Seul ${a(t.due.v)} répond.` : t.drawn !== null ? 'Jouez la carte pigée, ou gardez-la.' : CARDS[id].v === 'plus4' ? `Le +4 se joue seulement sans carte ${FEM[t.colour]}.` : `Il faut ${wanted(t)}.`;
export { asks };
