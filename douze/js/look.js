// What the iPad and the phones draw alike: the cards and the colours of the players.
import { number, back, special } from '../../js/cards.js';
import { JOKER } from './rules.js';
export const COLOURS = [{ name: 'Rouge', c: '#e4483d', on: '#fff' }, { name: 'Bleu', c: '#3f83de', on: '#fff' }, { name: 'Jaune', c: '#f5ab1c', on: '#1b232c' }, { name: 'Vert', c: '#2bb28b', on: '#10241d' }];
export const style = i => `--c:${COLOURS[i].c};--on:${COLOURS[i].on}`;
export const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const star = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="m12 2 3 6.600 7.200.8-5.300 4.900 1.500 7.100L12 17.800l-6.400 3.600 1.500-7.100L1.800 9.400 9 8.600z"/></svg>';
// as: the number a joker stands for, once on a shared pile.
export const card = (c, w, as) => c !== JOKER ? number(c, { w }) : as ? special(`${as}`, '#5a4630', { w, k: 'joker' }) : special(star, '#5a4630', { w, k: 'joker' }, 'Joker');
export const reverse = w => back('douze', { w });
