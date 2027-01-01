// « Voir comment jouer » : des images du vrai plateau qui montrent où toucher, sur l'iPad et sur le téléphone. Les numéros donnent l'ordre.
import * as G from './regles.js';
import * as P from './plateau.js';
import { pieces } from './wagons.js';
import { badge, COUL, ENCRE, OR, petitSymbole } from './dessins.js';
import { ouvrir, fermer, montrerRegles } from './aide.js';

const g = { k: 1, X0: 0, Y0: 0, W: 1366, H: 1024, modele: '11' }, JAUNE = '#ffd447', ville = n => G.NOM.indexOf(n), voie = (a, b) => G.LIAISONS.findIndex(l => [l.a, l.b].includes(ville(a)) && [l.a, l.b].includes(ville(b)));
const ZONE = [262, 425, 420, 315], VOIE = voie('Saskatoon', 'Winnipeg'), DEJA = [[voie('Calgary', 'Saskatoon'), 0, 0], [voie('Regina', 'Bismarck'), 0, 1]];   // l'ouest des Prairies
const etat = faites => ({ voie: G.LIAISONS.map((l, i) => l.c.map((_, k) => faites.find(f => f[0] === i && f[1] === k)?.[2] ?? -1)) });
const doigt = (n, x, y) => `<g transform="translate(${x} ${y})"><circle r="17" fill="none" stroke="${JAUNE}" stroke-width="2.5" opacity=".75"/><circle r="12" fill="${JAUNE}" stroke="#3a0c0e" stroke-width="1.8"/><text y="5.5" text-anchor="middle" font-size="16" font-weight="900" fill="#3b0b0d">${n}</text></g>`;
const mot = (x, y, t, s = 9, c = '#fbf1d9', w = 800) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${s}" font-weight="${w}" fill="${c}">${t}</text>`;
const bouton = (y, t, { or = false, x = 8, w = 84, h = 19, s = 9 } = {}) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="${or ? OR : '#0005'}" stroke="${or ? '#fff0c2' : '#c99a3c'}" stroke-width=".9"/>${mot(x + w / 2, y + h / 2 + 3.2, t, s, or ? '#3b0b0d' : '#fbf1d9')}`;
const cadre = (x, y, w, h, oui, nom, dedans) => `<g${oui ? '' : ' opacity=".45"'}><rect x="${x - 6}" y="${y - 6}" width="${w + 12}" height="${h + 12}" rx="12" fill="#0d0b0a" stroke="${oui ? OR : '#77706a'}" stroke-width="${oui ? 3 : 1.4}"/>${dedans}</g>${mot(x + w / 2, y + h + 22, nom, 13, oui ? '#7a2030' : '#8f8577', 900)}`;
// Un coin de la carte, avec les cartes à prendre en haut.
function carte(x, y, w, h, { faites = DEJA, choix = null, leve = -1, trajet = null } = {}) {
  const v = etat(faites), [zx, zy, zw, zh] = ZONE, k = w / zw, cw = 27, ch = 19, cx = x + w / 2 - 3.5 * 30, T = ['jaune', 'bleu', 'vert', 'rose', 'locomotive'];
  const trains = faites.flatMap(([i, q, j]) => pieces(i, q, j)).sort((a, b) => a.y - b.y).map(p => `<g transform="translate(${p.x} ${p.y}) rotate(${p.tour})"><svg x="${-p.grand / 2}" y="${-p.grand / 2}" width="${p.grand}" height="${p.grand}" viewBox="${p.n % 12 * 144} ${Math.floor(p.n / 12) * 144} 144 144"><image width="1728" height="1152" href="img/trains-${p.j}-0.webp"/></svg></g>`).join('');
  return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${zx} ${zy} ${zw} ${h / k}" preserveAspectRatio="none"><image x="-150" y="-30" width="1670" height="1084" href="img/fond.webp" preserveAspectRatio="none"/>${P.voies(v, g, 0, choix)}${trains}${trajet ? P.lignes(g, [trajet]) : ''}${P.gares(g, 0)}</svg>
    <rect x="${cx - 6}" y="${y + 5}" width="${7 * 30 + 12}" height="${ch + 10}" rx="6" fill="#17514f" stroke="${OR}"/>${[...T, 'dos', 'dos-trajet'].map((n, q) => `${q === leve ? `<rect x="${cx + q * 30 - 2.5}" y="${y + 11.5}" width="${cw + 5}" height="${ch + 5}" rx="4" fill="${JAUNE}"/>` : ''}<image x="${cx + q * 30}" y="${y + 10 + (q === leve ? 4 : 0)}" width="${cw}" height="${ch}" href="img/carte-${n}.webp"/>`).join('')}`;
}
const main = (x, y, w, n = [2, 0, 0, 3, 1, 4, 0, 1, 1]) => n.map((q, c) => { const nom = P.nomCarte(c), l = w / 9; return `<g opacity="${q ? 1 : .35}"><rect x="${x + c * l + 1}" y="${y}" width="${l - 2}" height="26" rx="3" fill="${COUL[nom]}" stroke="#fffaf0" stroke-width=".8"/>${mot(x + c * l + l / 2, y + 18, q, 12, ENCRE[nom], 900)}</g>`; }).join('');
const billet = (y, t, p, oui) => `<rect x="8" y="${y}" width="84" height="20" rx="4" fill="#fffaf0" stroke="${oui ? JAUNE : 'none'}" stroke-width="2"/><rect x="8" y="${y}" width="17" height="20" rx="4" fill="#7a2030"/>${mot(16.5, y + 14, p, 10, '#fff', 900)}<text x="29" y="${y + 13.5}" font-size="7.6" font-weight="800" fill="#2b1d16">${t}</text>`;
const point = (i, k) => { const c = P.cases(i, k), m = c[c.length >> 1]; return m; };
// Les deux appareils. allume : 'ipad', 'tel' ou 'deux'. Sur la carte, les doigts sont en points de la carte.
function scene(allume, o, ecran, surCarte = [], surTel = [], haut = []) {
  const [X, Y, L, H] = [14, 16, 250, 187], k = L / ZONE[2], sur = ([n, x, y]) => doigt(n, X + (x - ZONE[0]) * k, Y + (y - ZONE[1]) * k), cx = X + L / 2 - 105;
  const tel = `<svg x="296" y="10" width="106" height="199" viewBox="0 0 100 188"><rect width="100" height="188" rx="8" fill="${allume === 'ipad' ? '#4b0d11' : '#8a1d22'}"/>${ecran}</svg>`;
  return `<svg class="lecon" viewBox="0 0 416 238" role="img" aria-label="${allume === 'ipad' ? 'Touchez l’iPad' : allume === 'tel' ? 'Touchez votre téléphone' : 'L’iPad et votre téléphone'}">${cadre(X, Y, L, H, allume !== 'tel', 'iPad', carte(X, Y, L, H, o))}${cadre(296, 10, 106, 199, allume !== 'ipad', 'Votre téléphone', tel)}${surCarte.map(sur).join('')}${haut.map(([n, q, dy = 0]) => doigt(n, cx + q * 30 + 13, Y + 21 + dy)).join('')}${surTel.map(([n, x, y]) => doigt(n, 296 + x * 1.06, 10 + y * 1.06)).join('')}</svg>`;
}
// Le solo : la carte, la main sous elle, les trajets à droite.
function seul(o, cote, surCarte = [], surCote = [], haut = []) {
  const [X, Y, L, H] = [14, 12, 290, 172], k = L / ZONE[2], sur = ([n, x, y]) => doigt(n, X + (x - ZONE[0]) * k, Y + (y - ZONE[1]) * k), cx = X + L / 2 - 105;
  return `<svg class="lecon" viewBox="0 0 416 238" role="img" aria-label="Touchez l’iPad">${cadre(X, Y, 388, 206, true, '', `${carte(X, Y, L, H, o)}<rect x="${X}" y="${Y + H}" width="${L}" height="34" fill="#8a1d22"/>${main(X + 4, Y + H + 4, L - 8)}<svg x="${X + L}" y="${Y}" width="98" height="206" viewBox="0 0 100 210"><rect width="100" height="210" fill="#1f1d19"/>${cote}</svg>`)}${surCarte.map(sur).join('')}${haut.map(([n, q]) => doigt(n, cx + q * 30 + 13, Y + 21)).join('')}${surCote.map(([n, x, y]) => doigt(n, X + L + x * .98, Y + y * .98)).join('')}</svg>`;
}
const but = t => mot(50, 30, t, 10.5, OR, 900), CHOISI = [VOIE, 0], FAIT = [...DEJA, [VOIE, 0, 0]], [vx, vy] = point(VOIE, 0);
const TRAJETS = billet(44, 'Calgary – Regina', 4, true) + billet(70, 'Vancouver – Toronto', 18, true) + billet(96, 'Halifax – Québec', 4, false) + billet(122, 'Seattle – Chicago', 16, false);
const confirmer = y => `<rect x="8" y="${y}" width="84" height="46" rx="5" fill="#fffaf0"/>${mot(50, y + 12, 'Saskatoon – Winnipeg', 7.8, '#2b1d16', 900)}${[0, 1, 2, 3].map(q => `<rect x="${17 + q * 17}" y="${y + 18}" width="15" height="8" rx="2" fill="${COUL.mauve}"/>`).join('')}${mot(50, y + 39, '4 wagons, 7 points', 7.6, '#6a4b32', 800)}`;
const FIN_TEXTE = ['Quand il reste 2 wagons ou moins à quelqu’un, chacun joue un dernier tour.', 'À la fin, un trajet réussi donne ses points, et un trajet raté les enlève. La plus longue ligne donne 10 points de plus. L’iPad compte tout, un trajet à la fois, puis dévoile le gagnant.'];
// Le même téléphone, à plat puis relevé, vu de côté.
function incline() {
  const tel = (x, a, oui) => `<g transform="translate(${x} 176) rotate(${-a})"><rect x="0" y="-11" width="112" height="11" rx="5" fill="#0d0b0a"/><rect x="6" y="-13.5" width="100" height="3.5" rx="1.7" fill="${oui ? OR : '#77706a'}"/></g>`, cartes = (x, y, noms) => noms.map((n, k) => `<image x="${x + k * 27}" y="${y}" width="42" height="29" href="img/carte-${n}.webp"/>`).join('');
  return `<svg class="lecon" viewBox="0 0 416 238" role="img" aria-label="Relevé on voit sa main, à plat on la cache"><path d="M14 178H402" stroke="#8d7558" stroke-width="6" stroke-linecap="round"/>${cartes(44, 104, ['dos', 'dos', 'dos'])}${tel(44, 0, false)}${mot(100, 208, 'À plat : caché', 15, '#7a2030', 900)}${cartes(190, 46, ['jaune', 'mauve', 'bleu', 'locomotive'])}${tel(262, 58, true)}<path d="M330 172A68 68 0 0 0 301 116" fill="none" stroke="#7a2030" stroke-width="2.5" stroke-dasharray="5 5"/>${mot(308, 208, 'Relevé : vous voyez', 15, '#7a2030', 900)}</svg>`;
}
function points() {
  const un = (n, x, y) => `<g transform="translate(${x} ${y})">${Array.from({ length: n }, (_, q) => `<rect x="${q * 24}" y="-8" width="22" height="15" rx="3" fill="${COUL.mauve}" stroke="#fffaf0"/>`).join('')}<path d="M${n * 24 + 6} 0h12m-5 -5l5 5l-5 5" fill="none" stroke="#7a2030" stroke-width="2.6" stroke-linecap="round"/><text x="${n * 24 + 27}" y="7" font-size="21" font-weight="900" fill="#7a2030">${G.POINTS[n]}<tspan font-size="13" font-weight="700"> point${n > 1 ? 's' : ''}</tspan></text></g>`;
  return `<svg class="lecon" viewBox="0 0 416 150" role="img" aria-label="Les points selon la longueur de la voie">${[1, 2, 3].map(n => un(n, 8, 28 + (n - 1) * 44)).join('')}${[4, 5, 6].map(n => un(n, 186, 28 + (n - 4) * 44)).join('')}</svg>`;
}
const LES_POINTS = () => ['Les points', points(), '<b>Plus une voie est longue, plus chaque wagon rapporte.</b> Votre locomotive avance d’autant autour de l’iPad.', 'La plus longue ligne continue donne 10 points à la fin. L’iPad montre qui la tient.'];
const PAGES = {
  table: () => [
    ['L’iPad et votre téléphone', scene('deux', {}, but('À vous de jouer') + main(4, 46, 92) + bouton(92, 'Piger deux cartes', { or: true, h: 24 }) + bouton(122, 'Nouveaux trajets', { h: 24 }) + bouton(156, 'Maintenir pour voir', { h: 20, s: 8 })), '<b>L’iPad est la carte.</b> Tout le monde y voit les voies, les trains et les cartes à prendre.', '<b>Votre téléphone est votre main.</b> Il s’allume à votre couleur quand c’est à vous.'],
    ['Au départ : vos trajets secrets', scene('tel', {}, but('Choisissez vos trajets') + TRAJETS + bouton(158, 'Garder ces 2 trajets', { or: true, h: 22, s: 8.4 }), [], [[1, 84, 54], [2, 90, 176]]), '<b>1.</b> Relevez le téléphone vers vous et touchez au moins 2 trajets sur 4. <b>2.</b> Gardez-les.', 'Un trajet réussi donne ses points à la fin. Un trajet raté les enlève.'],
    ['Votre main reste secrète', incline(), '<b>Téléphone relevé vers vous :</b> vous voyez vos cartes et vos trajets. <b>À plat sur la table :</b> tout se cache. Le téléphone se tient debout ou couché, par exemple appuyé sur un livre.', 'Si l’inclinaison ne marche pas, gardez le doigt sur « Maintenir pour voir ma main ». Le réglage est dans le menu du téléphone.'],
    ['Votre tour : piger deux cartes', scene('deux', { leve: 1 }, but('Prenez une carte') + ['jaune', 'bleu', 'vert', 'rose', 'locomotive', 'dos'].map((n, q) => `<image x="${8 + q % 3 * 29}" y="${44 + Math.floor(q / 3) * 24}" width="26" height="18" href="img/carte-${n}.webp"/>`).join('') + main(4, 104, 92) + bouton(156, 'Maintenir pour voir', { h: 20, s: 8 }), [], [['ou', 50, 53]], [[1, 1]]), '<b>Sur l’iPad :</b> touchez une carte, puis touchez-la encore pour la prendre. Le dos vert, c’est une carte au hasard.', '<b>Ou sur le téléphone :</b> « Piger deux cartes ». Une locomotive visible compte pour 2 cartes.'],
    ['Votre tour : construire une voie', scene('deux', { choix: CHOISI }, but('Construire cette voie ?') + confirmer(42) + bouton(98, '4 cartes mauves', { h: 22 }) + bouton(150, 'Construire', { or: true, h: 26 }), [[1, vx, vy]], [[2, 90, 170]]), '<b>1.</b> Sur l’iPad, touchez la voie. <b>2.</b> Sur le téléphone, vérifiez les cartes et touchez « Construire ».', 'Il faut autant de cartes de la couleur que de cases. Une locomotive remplace n’importe quelle carte.'],
    LES_POINTS(),
    ['La fin de la partie', scene('ipad', { faites: FAIT, trajet: { a: ville('Calgary'), b: ville('Winnipeg'), p: 7, plein: true } }, but('Trajet réussi') + `<svg x="35" y="60" width="30" height="30" viewBox="0 0 24 24" color="${OR}"><path d="M4 13l5 5L20 6" fill="none" stroke="${OR}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`), ...FIN_TEXTE],
  ],
  solo: () => [
    ['Tout est sur l’iPad', seul({}, but('À vous de jouer') + billet(48, 'Calgary – Regina', 4) + billet(74, 'Vancouver – Toronto', 18) + bouton(170, 'Nouveaux trajets', { h: 24 })), 'Votre main est sous la carte. Les robots et vos trajets sont à côté.', 'Touchez un trajet pour le voir sur la carte.'],
    ['Au départ : vos trajets', seul({}, but('Choisissez vos trajets') + TRAJETS + bouton(172, 'Garder ces 2 trajets', { or: true, h: 24, s: 8.4 }), [], [[1, 84, 54], [2, 90, 192]]), '<b>1.</b> Touchez au moins 2 trajets sur 4. La carte montre les villes à relier. <b>2.</b> Gardez-les.', 'Un trajet réussi donne ses points à la fin. Un trajet raté les enlève.'],
    ['Votre tour : prendre deux cartes', seul({ leve: 1 }, but('À vous de jouer') + billet(48, 'Calgary – Regina', 4) + billet(74, 'Vancouver – Toronto', 18), [], [], [[1, 1]]), '<b>1.</b> Touchez une carte, puis touchez-la encore pour la prendre. Prenez ensuite la deuxième.', 'Le dos vert, c’est une carte au hasard. Une locomotive visible compte pour 2 cartes.'],
    ['Votre tour : construire une voie', seul({ choix: CHOISI }, but('Construire ?') + confirmer(42) + bouton(98, '4 cartes mauves', { h: 22 }) + bouton(168, 'Construire', { or: true, h: 28 }), [[1, vx, vy]], [[2, 90, 190]]), '<b>1.</b> Touchez la voie sur la carte. <b>2.</b> Vérifiez les cartes et touchez « Construire ».', 'Il faut autant de cartes de la couleur que de cases. Une locomotive remplace n’importe quelle carte.'],
    LES_POINTS(),
    ['La fin de la partie', seul({ faites: FAIT, trajet: { a: ville('Calgary'), b: ville('Winnipeg'), p: 7, plein: true } }, but('Trajet réussi') + billet(48, 'Calgary – Winnipeg', 7, true)), ...FIN_TEXTE],
  ],
};
export function montrerGuide(quoi, apres = null, n = 0) {
  const L = PAGES[quoi](), [titre, image, ...texte] = L[n], fin = n === L.length - 1, quitter = () => { fermer(); apres?.(); };
  ouvrir(`<h2>${titre}</h2>${image}${texte.map(t => `<p>${t}</p>`).join('')}<div class="rang">${n ? '<button data-g="-1">Retour</button>' : ''}<button class="or" data-g="1">${fin ? 'Compris' : `Suite (${n + 1} de ${L.length})`}</button>${fin ? '<button data-g="regles">Toutes les règles</button>' : '<button data-g="0">Fermer</button>'}</div>`, d => {
    if (d.g === 'regles') return montrerRegles(quoi === 'solo'); if (d.g === '0' || d.g === '1' && fin) return quitter(); if (d.g) montrerGuide(quoi, apres, n + +d.g);
  }, { verrouille: !!apres });
}
