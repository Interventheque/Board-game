// "Apprendre à jouer": five short screens, each with a small piece of the real map.
import { REGIONS, PROVINCES } from './map-data.js';
import { SHAPES } from './map-shapes.js';

const SEEN = 'spqr-tutoriel';
export const seen = () => { try { return !!localStorage.getItem(SEEN); } catch { return true; } };
export const markSeen = () => { try { localStorage.setItem(SEEN, '1'); } catch {} };

const id = name => PROVINCES.findIndex(p => p.name === name);
// A window on the map. armies: { province: [side, number] }. lit: outlined in gold. aim: outlined in white.
export function view(token, box, armies, { lit = [], aim = [], over = '' } = {}, place = 'class="lesson"') {
  const at = Object.entries(armies).map(([name, [side, n]]) => { const p = PROVINCES[id(name)]; const up = name === 'Magna Graecia'; return `<text class="nm" x="${p.x + (up ? 9 : 0)}" y="${up ? p.y - 9.4 : p.y + 14.4}">${name}</text><g class="t" transform="translate(${p.x} ${p.y})">${token(side, n)}</g>`; }).join('');
  const line = (names, colour) => names.map(name => `<path d="${SHAPES[id(name)]}" fill="none" stroke="${colour}" stroke-width="2.4" stroke-linejoin="round"/>`).join('');
  return `<svg ${place} viewBox="${box}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><image href="img/relief.jpg" x="-50" width="500" height="300" preserveAspectRatio="none"/>${SHAPES.map(d => `<path class="p" d="${d}"/>`).join('')}${line(lit, '#ffd75e')}${line(aim, '#fff')}${over}${at}</svg>`;
}
export const arrow = (a, b, bend = 8) => {
  const A = PROVINCES[id(a)], B = PROVINCES[id(b)], d = Math.hypot(B.x - A.x, B.y - A.y), u = [(B.x - A.x) / d, (B.y - A.y) / d];
  const from = [A.x + u[0] * 10, A.y + u[1] * 10], tip = [B.x - u[0] * 11, B.y - u[1] * 11], base = [tip[0] - u[0] * 5, tip[1] - u[1] * 5], c = [(from[0] + base[0]) / 2 + u[1] * bend, (from[1] + base[1]) / 2 - u[0] * bend];
  const line = `M${from}Q${c} ${base}`, head = `M${tip}L${base[0] - u[1] * 3.4} ${base[1] + u[0] * 3.4}L${base[0] + u[1] * 3.4} ${base[1] - u[0] * 3.4}Z`;
  return `<g stroke-linecap="round" stroke-linejoin="round"><path d="${line}" fill="none" stroke="#3a0c0e" stroke-width="4.4"/><path d="${head}" fill="#3a0c0e" stroke="#3a0c0e" stroke-width="2.4"/><path d="${line}" fill="none" stroke="#ffd24a" stroke-width="2.2"/><path d="${head}" fill="#ffd24a"/></g>`;
};
const shield = (x, y, r, side) => `<g class="shield held" transform="translate(${x} ${y})"><path class="body" style="fill:url(#g${side})" d="M-12.5-9.500H12.500V1Q12.5 8 0 11.5-12.5 8-12.5 1z"/><path d="M-11.7-8.700H11.700V-2H-11.700z" fill="${REGIONS[r].color}"/><text class="rn" y="-3.5">${REGIONS[r].name}</text><text class="rb" y="6.4" style="fill:#fff3d6">+${REGIONS[r].bonus}</text></g>`;

function screens({ token, die }) {
  const spain = { Gallaecia: [0, 2], Lusitania: [0, 1], Baetica: [0, 3], Tarraconensis: [0, 5] };
  const dice = (list, side) => list.map(n => die(n, side)).join('');
  return [
    ['Le but : conquérir le monde romain', view(token, '40 62 190 77', { Belgica: [0, 4], Raetia: [1, 3], Cisalpina: [2, 2], Aquitania: [0, 2], Pannonia: [1, 5] }),
      'Chaque camp a sa couleur et sa forme : <b>ronds rouges, carrés bleus, losanges blancs</b>. Le chiffre est le nombre d’armées dans la province.',
      'Prenez les provinces des autres joueurs jusqu’au dernier. À votre tour, vous faites trois choses : <b>renforts, attaque, fortification</b>.'],
    ['1. Les renforts', view(token, '-30 139 186 75', { ...spain, Narbonensis: [1, 3] }, { lit: Object.keys(spain), over: shield(8, 163, 1, 0) }),
      'Vous recevez <b>1 armée par groupe de 3 provinces</b>, et au moins 3. Touchez vos provinces pour les placer.',
      'Une région entière donne un <b>bonus à chaque tour</b>. Son écusson prend alors votre couleur : ici, Hispania rapporte 2 armées de plus.'],
    ['2. L’attaque', view(token, '55 104 150 61', { Narbonensis: [0, 7], Cisalpina: [1, 3], Aquitania: [0, 2], Roma: [1, 2] }, { lit: ['Narbonensis'], aim: ['Cisalpina'], over: arrow('Narbonensis', 'Cisalpina') }) + `<div class="dice">${dice([6, 4, 2], 0)}<b>contre</b>${dice([5, 4], 1)}</div>`,
      'Touchez votre province, puis une voisine. Il faut au moins 2 armées. Les pointillés sur la mer relient aussi des provinces.',
      'On compare le plus haut dé de chacun, puis le deuxième. <b>À égalité, le défenseur gagne.</b> Ici, chacun perd une armée.'],
    ['Attaquer plus vite', view(token, '60 107 160 65', { Narbonensis: [0, 12], Cisalpina: [1, 3], Roma: [1, 2], 'Magna Graecia': [2, 1] }, { lit: ['Narbonensis'], over: arrow('Narbonensis', 'Cisalpina') + arrow('Cisalpina', 'Roma', 5) + arrow('Roma', 'Magna Graecia', 5) }),
      '<b>Jusqu’au bout</b> relance les dés jusqu’à la conquête. « Garder au moins » arrête l’attaque avant de vider votre province.',
      '<b>Campagne</b> enchaîne plusieurs conquêtes : touchez les provinces dans l’ordre, puis lancez. À partir de <b>10 armées</b>, une catapulte ou une galère attaque pour vous. Les dés restent les mêmes.'],
    ['3. La fortification et les cartes', view(token, '-30 139 186 75', { Lusitania: [0, 6], Baetica: [0, 1], Tarraconensis: [0, 2], Gallaecia: [0, 1], Narbonensis: [1, 5] }, { lit: ['Lusitania', 'Tarraconensis'], over: arrow('Lusitania', 'Tarraconensis') }),
      'À la fin du tour, faites <b>un seul déplacement</b> entre deux de vos provinces reliées, pour protéger vos frontières.',
      'Votre première conquête du tour donne <b>une carte</b>. Échangez vos cartes contre des armées pendant les renforts. Plus vous attendez, plus elles rapportent.'],
  ];
}
// ui: { open, token, die }. done() is called when the player leaves.
export function learn(ui, done) { markSeen(); pages(ui, screens(ui), done); }
// locked: only the buttons close it. extra: [title, action], one more button on the last screen.
export function pages(ui, all, done, { locked = true, extra } = {}, at = 0) {
  const go = k => pages(ui, all, done, { locked, extra }, k), [title, picture, ...text] = all[at], end = at === all.length - 1;
  ui.open(`<div class="learn"><h2>${title}</h2>${picture}${text.map(t => `<p>${t}</p>`).join('')}${end && extra ? `<button data-do="extra">${extra[0]}</button>` : ''}</div>
    <div class="row steps">${at ? '<button data-do="before">Précédent</button>' : '<button data-do="stop">Passer</button>'}<span role="img" aria-label="Écran ${at + 1} sur ${all.length}">${all.map((_, i) => `<i class="${i === at ? 'on' : ''}"></i>`).join('')}</span><button class="gold" data-do="${end ? 'stop' : 'next'}">${end ? 'Terminé' : 'Suivant'}</button></div>`,
  d => d.do === 'next' ? go(at + 1) : d.do === 'before' ? go(at - 1) : d.do === 'extra' ? extra[1]() : d.do === 'stop' && done(), locked);
}
// Offered once, the first time the game is opened.
export function offer(ui, done) {
  markSeen();
  ui.open(`<div class="hero"><h1>SPQR</h1></div><h2>Bienvenue !</h2><p>C’est votre première partie ? Cinq petits écrans montrent comment jouer. Vous pourrez les revoir dans le menu.</p>
    <div class="row"><button class="gold" data-do="learn" style="flex:1 1 0">Apprendre à jouer</button><button data-do="skip" style="flex:1 1 0">Je connais déjà</button></div>`, d => d.do === 'learn' ? learn(ui, done) : done(), true);
}
