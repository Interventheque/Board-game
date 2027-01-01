// Les couleurs, les symboles des voies et les petites icônes, en SVG. Tout est dessiné pour ce jeu.
export const COUL = { rose: '#fda8d0', bleu: '#2f78e0', vert: '#118049', jaune: '#f2dc3c', orange: '#f08a34', mauve: '#6a41ad', turquoise: '#3a9ba6', brun: '#653518', gris: '#aaa69b', locomotive: '#3b4870' };
export const ENCRE = { rose: '#7a1f4e', bleu: '#fff', vert: '#fff', jaune: '#5f4204', orange: '#fff', mauve: '#fff', turquoise: '#fff', brun: '#ffe9c4', gris: '#fff', locomotive: '#ffd98a' };
// Les joueurs : rouge, noir, blanc, puis fuchsia pour la quatrième place. Aucune de ces couleurs n'est celle d'une voie.
export const JOUEUR = ['#e8001f', '#17181d', '#ffffff', '#dd1fd0'], SUR = ['#fff', '#fff', '#1b1c20', '#fff'], FOND = [['#f5203a', '#a80016'], ['#3b3d46', '#121317'], ['#ffffff', '#d9dadd'], ['#ee3fe0', '#9c0f94']];
export const OR = '#f0c65a';
const SYMBOLES = {
 "rose": "<path d=\"M12.00 1.10 14.82 8.72 22.94 9.05 16.57 14.08 18.76 21.90 12.00 17.40 5.24 21.90 7.43 14.08 1.06 9.05 9.18 8.72z\"/>",
 "bleu": "<path d=\"M12 1.50C12 1.50 4.20 11.20 4.20 15.70a7.80 7.30 0 0 0 15.60 0C19.80 11.20 12 1.50 12 1.50z\"/>",
 "vert": "<path d=\"M12 .8 18.20 8.60H15.40L20.60 16.20H14V23H10V16.20H3.40L8.60 8.60H5.80z\"/>",
 "jaune": "<path d=\"M11 23V10h2v13z\"/><ellipse cx=\"8.4\" cy=\"7.0\" rx=\"2.30\" ry=\"3.50\" transform=\"rotate(-32 8.4 7.0)\"/><ellipse cx=\"15.6\" cy=\"7.0\" rx=\"2.30\" ry=\"3.50\" transform=\"rotate(32 15.6 7.0)\"/><ellipse cx=\"8.4\" cy=\"11.6\" rx=\"2.30\" ry=\"3.50\" transform=\"rotate(-32 8.4 11.6)\"/><ellipse cx=\"15.6\" cy=\"11.6\" rx=\"2.30\" ry=\"3.50\" transform=\"rotate(32 15.6 11.6)\"/><ellipse cx=\"8.4\" cy=\"16.2\" rx=\"2.30\" ry=\"3.50\" transform=\"rotate(-32 8.4 16.2)\"/><ellipse cx=\"15.6\" cy=\"16.2\" rx=\"2.30\" ry=\"3.50\" transform=\"rotate(32 15.6 16.2)\"/><ellipse cx=\"12\" cy=\"3.70\" rx=\"2.20\" ry=\"3.50\"/>",
 "orange": "<path d=\"M12 1.2 14 5.2 16.6 3.9 15.9 9 18.6 6.6 19.3 8.4 22.6 7.8 21.2 11 23 12.2 18.4 15.8 19 17.6 12.9 16.8 13 22.8H11L11.10 16.8 5 17.6 5.60 15.8 1 12.20 2.80 11 1.40 7.80 4.70 8.40 5.40 6.60 8.10 9 7.40 3.90 10 5.20Z\"/>",
 "mauve": "<circle cx=\"12.00\" cy=\"6.00\" r=\"4.70\"/><circle cx=\"17.71\" cy=\"10.15\" r=\"4.70\"/><circle cx=\"15.53\" cy=\"16.85\" r=\"4.70\"/><circle cx=\"8.47\" cy=\"16.85\" r=\"4.70\"/><circle cx=\"6.29\" cy=\"10.15\" r=\"4.70\"/><circle cx=\"12\" cy=\"12\" r=\"3.20\" fill=\"#0004\"/>",
 "turquoise": "<g transform=\"rotate(0 12 12)\"><path d=\"M12 .8V23.20M8.60 3.20 12 6.40 15.40 3.20M8.60 20.80 12 17.60 15.40 20.80\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.30\" stroke-linecap=\"round\"/></g><g transform=\"rotate(60 12 12)\"><path d=\"M12 .8V23.20M8.60 3.20 12 6.40 15.40 3.20M8.60 20.80 12 17.60 15.40 20.80\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.30\" stroke-linecap=\"round\"/></g><g transform=\"rotate(120 12 12)\"><path d=\"M12 .8V23.20M8.60 3.20 12 6.40 15.40 3.20M8.60 20.80 12 17.60 15.40 20.80\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.30\" stroke-linecap=\"round\"/></g>",
 "brun": "<path d=\"M12 .8 21.50 12 12 23.20 2.50 12z\"/>",
 "gris": "",
 "locomotive": "<path d=\"M3 5h6v3h7V4h4v4l1.50 2v6H23v2h-2a3 3 0 0 1-6 0h-2a3 3 0 0 1-6 0H1v-2h2z\"/>"
};
export const symbole = (c, x, y, taille, angle = 0, encre = ENCRE[c]) => `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${taille / 24}) translate(-12 -12)" color="${encre}" fill="${encre}">${SYMBOLES[c].replaceAll('currentColor', encre)}</g>`;
export const petitSymbole = (c, taille = 20) => `<svg viewBox="-12 -12 24 24" width="${taille}" height="${taille}" aria-hidden="true"><circle r="11.5" fill="${COUL[c]}"/>${symbole(c, 0, 0, 17)}</svg>`;
// Un petit train à la couleur du joueur, sans symbole.
const TRAIN = '<path d="M-10 -7.5h8.2v1.8h-1v4.2h4.3v-4h-1.2v-2h5v2h-1.2v4h1.800a3.2 3.2 0 0 1 3.2 3.200v2.600h-18.200v-10h-.9z"/><path d="M9.3 1l2.6 4h-2.600z"/><circle cx="-6" cy="5.6" r="2.9"/><circle cx="0" cy="5.6" r="2.9"/><circle cx="6" cy="5.6" r="2.9"/>';
export const marque = (j, x, y, r) => `<g transform="translate(${x} ${y})"><circle r="${r}" fill="${j === 2 ? '#2a2c33' : '#fff'}" stroke="${OR}" stroke-width="2"/><g transform="scale(${r / 15})" fill="${JOUEUR[j]}">${TRAIN}</g></g>`;
export const badge = (j, t = 30) => `<svg class="badge" viewBox="-17 -17 34 34" width="${t}" height="${t}" aria-hidden="true">${marque(j, 0, 0, 15)}</svg>`;
const ICONES = {
  wagon: '<path d="M2 6h20v9H2zM4 17a2.4 2.4 0 1 0 5 0zM15 17a2.4 2.4 0 1 0 5 0z"/>',
  cartes: '<path d="M3 6l11-3 4 14-11 3z" opacity=".6"/><rect x="8" y="5" width="13" height="16" rx="2"/>',
  trajet: '<path d="M5 19C8 8 14 18 18 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-dasharray="4 2.5"/><circle cx="5" cy="19" r="3.4"/><circle cx="19" cy="5" r="3.4"/>',
  oeil: '<path d="M1 12Q12 1 23 12Q12 23 1 12z"/><circle cx="12" cy="12" r="4" fill="#0e3634"/>',
  cache: '<path d="M1 12Q12 1 23 12Q12 23 1 12z" opacity=".55"/><path d="M3 21 21 3" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
  ok: '<path d="M4 13l5 5L20 6" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>',
  menu: '<path d="M4 6.500h16M4 12h16M4 17.500h16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
  plein: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  tourner: '<path d="M20 11a8 8 0 1 0-2.3 6.200M20 4.500V11h-6.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
};
export const icone = (n, x, y, t, c) => `<g transform="translate(${x - t / 2} ${y - t / 2}) scale(${t / 24})" fill="${c}" color="${c}">${ICONES[n].replaceAll('currentColor', c)}</g>`;
export const petiteIcone = (n, t = 22) => `<svg viewBox="0 0 24 24" width="${t}" height="${t}" aria-hidden="true" fill="currentColor">${ICONES[n]}</svg>`;
export const echappe = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
