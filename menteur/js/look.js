// What the iPad and the phones draw alike: the dice, the cup and the colours of the players.
// dye and pip are the colours of the dice in js/dice.js; c and on, those of names and frames. Chosen so that they also differ in lightness.
export const COLOURS = [
  { name: 'Rouge', c: '#c6343a', on: '#fff', dye: '#a3161c', pip: '#f4ead6' }, { name: 'Bleu', c: '#3b78d8', on: '#fff', dye: '#1d4fa6', pip: '#f4ead6' }, { name: 'Jaune', c: '#f3bd3a', on: '#2b1f15', dye: '#d99a12', pip: '#2b1f15' },
  { name: 'Vert', c: '#4cc4a6', on: '#0a231e', dye: '#2b9c80', pip: '#0a231e' }, { name: 'Blanc', c: '#efe8d8', on: '#2b1f15', dye: '#cfc4ad', pip: '#2b1f15' }, { name: 'Noir', c: '#33353c', on: '#fff', dye: '#1c1d22', pip: '#f4ead6' }];
export const style = i => `--c:${COLOURS[i].c};--on:${COLOURS[i].on};--k:${i}`;
export const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const NAMES = [null, 'étoile', '2', '3', '4', '5', '6'];
// A die showing n, in the colour k of the player around it, or in the one given.
export const die = (n, cls = '', k) => `<i class="de ${cls}" style="--n:${n}${k === undefined ? '' : `;--k:${k}`}" role="img" aria-label="${NAMES[n]}"></i>`;
// "5 × [die]": a bid, in a sentence or large.
export const number = q => `<b class="q${/^[69]+$/.test(q) ? ' u' : ''}">${q}</b>`;
export const bid = ({ q, f }, k) => `<span class="mise">${number(q)}<span class="x">×</span>${die(f, '', k)}</span>`;
export const cup = '<i class="gobelet"></i>';
