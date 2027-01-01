// "Guide du mode table": what to touch at each step, on the iPad or on the phone. Each picture shows both
// devices: the one to touch is lit, and the numbers give the order of the touches.
import { view, arrow, pages } from './tutorial.js';
import { W, PROVINCES } from './world.js';

const GOLD = '#ffd24a';
const tap = (n, x, y) => `<g transform="translate(${x} ${y})"><circle r="15" fill="none" stroke="${GOLD}" stroke-width="2" opacity=".7"/><circle r="10.5" fill="${GOLD}" stroke="#3a0c0e" stroke-width="1.6"/><text y="4.6" text-anchor="middle" style="font:800 13px 'Alegreya Sans',Optima,sans-serif" fill="#3b0b0d">${n}</text></g>`;
const label = (x, y, text, size = 9, fill = '#fbf1d9', weight = 700) => `<text x="${x}" y="${y}" text-anchor="middle" style="font:${weight} ${size}px 'Alegreya Sans',Optima,sans-serif" fill="${fill}">${text}</text>`;
const key = (y, text, { gold = false, x = 9, w = 82, h = 17 } = {}) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${gold ? GOLD : '#5a1216'}" stroke="${gold ? '#fff0b8' : '#c79a3f'}" stroke-width=".8"/>${label(x + w / 2, y + h / 2 + 3, text, w < 60 ? 6.6 : 8.4, gold ? '#3b0b0d' : '#fbf1d9', 800)}`;
const slide = n => `<rect x="10" y="93" width="80" height="12" rx="6" fill="#26060a" stroke="#c79a3f"/><circle cx="62" cy="99" r="12" fill="${GOLD}" stroke="#fff3d6" stroke-width="1.5"/>${label(62, 103.5, n, 13, '#3b0b0d', 800)}`;
const cards = `<g transform="translate(9 146)">${[0, 12, 24].map(x => `<rect x="${x}" width="17" height="23" rx="2.5" fill="#7d1b20" stroke="${GOLD}"/>`).join('')}</g>`;
const frame = (x, y, w, h, on, name, inside) => `<g${on ? '' : ' opacity=".42"'}><rect x="${x - 5}" y="${y - 5}" width="${w + 10}" height="${h + 10}" rx="11" fill="#0d0b0a" stroke="${on ? GOLD : '#77706a'}" stroke-width="${on ? 3 : 1.4}"/>${inside}</g>${label(x + w / 2, y + h + 20, name, 12, on ? GOLD : '#a79f94', 800)}`;

// lit: 'ipad', 'phone' or 'both'. taps on the iPad are in the units of the picture, 0 to 220 by 0 to 165; on the phone, 0 to 100 by 0 to 180.
function scene(token, { lit, map, armies, marks = {}, screen, onMap = [], onPhone = [] }) {
  const phone = `<svg x="262" y="10" width="100" height="180" viewBox="0 0 100 180"><rect width="100" height="180" rx="7" fill="${lit === 'ipad' ? '#4b0d11' : '#6d161b'}"/><circle cx="14" cy="13" r="5" fill="#a3181d" stroke="#fff3d6" stroke-width="1.2"/><path d="M80 10h11M80 13.500h11M80 17h11" stroke="#fbf1d9" stroke-width="1.5"/>${screen}</svg>`;
  return `<svg class="lesson devices" viewBox="0 0 372 220" role="img" aria-label="${lit === 'ipad' ? 'Touchez l’iPad' : lit === 'phone' ? 'Touchez votre téléphone' : 'L’iPad et votre téléphone'}">${frame(12, 18, 220, 165, lit !== 'phone', 'iPad', view(token, map, armies, marks, 'x="12" y="18" width="220" height="165"'))}${frame(262, 10, 100, 180, lit !== 'ipad', 'Votre téléphone', phone)}${onMap.map(([n, x, y]) => tap(n, 12 + x, 18 + y)).join('')}${onPhone.map(([n, x, y]) => tap(n, 262 + x, 10 + y)).join('')}</svg>`;
}

export function tablePages({ token }) {
  const { box: [X, Y, WIDE, HIGH], me, foe, friend, next, beyond } = W.guide, box = `${X} ${Y} ${WIDE} ${HIGH}`, near = { [me]: [0, 7], [foe]: [1, 3], [friend]: [0, 2], [next]: [1, 2] };
  // A finger on a province: just above its number, or `dx`, `dy` from it.
  const on = (n, name, [dx, dy] = [-2, -28]) => { const p = PROVINCES.find(p => p.name === name), k = 220 / WIDE; return [n, (p.x - X) * k + dx, (p.y - Y) * k + dy]; };
  const big = (n, text) => `<text x="50" y="68" text-anchor="middle" style="font:700 38px Cinzel,Georgia,serif" fill="${GOLD}">${n}</text>${label(50, 84, text, 10)}`;
  const title = (a, b = '') => label(50, 56, a, 11, GOLD, 800) + (b ? label(50, 70, b, 9) : '');
  const duel = (a, b) => `<g class="t" transform="translate(27 66) scale(1.25)">${token(0, a)}</g><path d="M42 66h12" stroke="${GOLD}" stroke-width="3"/><path d="M60 66l-7-4.500v9z" fill="${GOLD}"/><g class="t" transform="translate(74 66) scale(1.25)">${token(1, b)}</g>`;
  return [
    ['L’iPad et votre téléphone', scene(token, { lit: 'both', map: box, armies: near, screen: title('À vous de jouer', 'Vos boutons sont ici') + key(100, 'Attaquer', { gold: true, h: 24 }) + cards }),
      '<b>L’iPad est la carte.</b> C’est là que vous touchez les provinces, pour tous vos choix.',
      '<b>Votre téléphone est votre main.</b> Il a vos boutons, vos dés et vos cartes. Il s’allume à votre couleur quand c’est à vous.'],
    ['Votre tour : les renforts', scene(token, { lit: 'ipad', map: box, armies: near, marks: { lit: [me, friend] }, screen: big(3, 'armées à placer') + key(136, 'Annuler', { h: 20 }), onMap: [on(1, me)] }),
      '<b>1.</b> Sur l’iPad, touchez vos provinces. Chaque toucher y place une armée. Gardez le doigt sur une province pour en placer plusieurs.',
      'Le téléphone compte celles qui restent, et « Annuler » reprend la dernière. Une fois tout placé, vous attaquez tout de suite.'],
    ['Votre tour : attaquer', scene(token, { lit: 'ipad', map: box, armies: near, marks: { lit: [me], aim: [foe], over: arrow(me, foe) }, screen: duel(7, 3) + key(112, 'Jusqu’au bout') + key(136, 'Attaquer', { gold: true, h: 24 }), onMap: [on(1, me), on('2·3', foe)] }),
      '<b>1.</b> Sur l’iPad, touchez votre province. Il faut au moins 2 armées. <b>2.</b> Touchez une province ennemie voisine. <b>3.</b> Touchez-la encore pour lancer les dés.',
      '« Attaquer », sur le téléphone, fait la même chose. « Jusqu’au bout » relance jusqu’à la conquête. <b>Quand on vous attaque</b>, votre téléphone s’allume : touchez « Lancer mes dés ».'],
    ['Votre tour : attaquer plusieurs fois', scene(token, { lit: 'ipad', map: box, armies: near, marks: { lit: [me], aim: [foe, next], over: arrow(me, foe) + arrow(foe, next) }, screen: title('Votre campagne', `${foe}, ${next}`) + key(136, 'Lancer la campagne', { gold: true, h: 24 }), onMap: [on(1, me), on(2, foe), on('3·4', next, beyond)] }),
      '<b>1.</b> Touchez votre province, <b>2.</b> et <b>3.</b> puis les ennemis à prendre, dans l’ordre. <b>4.</b> Touchez encore le dernier pour tout lancer.',
      'Les attaques s’enchaînent toutes seules. « Arrêter la campagne », sur le téléphone, les arrête.'],
    ['Après une conquête', scene(token, { lit: 'both', map: box, armies: { ...near, [me]: [0, 2], [foe]: [0, 5] }, marks: { lit: [foe], aim: [next] }, screen: title(`${foe} est à vous !`) + slide(5) + key(136, 'Avancer avec 5', { gold: true, h: 24 }), onMap: [on('ou', next, beyond)], onPhone: [['ou', 50, 168]] }),
      'Sur votre téléphone, glissez le rond doré pour choisir combien d’armées avancent. Les deux nombres changent sur l’iPad. Touchez ensuite « Avancer ».',
      '<b>Plus rapide :</b> touchez tout de suite la prochaine province sur l’iPad. Les armées avancent, et l’attaque suivante est déjà choisie.'],
    ['Votre tour : finir', scene(token, { lit: 'both', map: box, armies: { ...near, [friend]: [0, 2], [me]: [0, 11] }, marks: { lit: [friend, me], over: arrow(friend, me, 5) }, screen: title('Dernier déplacement') + slide(4) + key(136, 'Déplacer 4 et finir', { gold: true, h: 24 }), onMap: [on(1, friend), on(2, me)], onPhone: [[3, 50, 168]] }),
      'Vous pouvez finir par un seul déplacement. <b>1.</b> et <b>2.</b> Sur l’iPad, touchez la province de départ, puis celle d’arrivée.',
      '<b>3.</b> Sur le téléphone, glissez le rond doré pour choisir le nombre, puis touchez « Déplacer et finir ». Rien à déplacer ? Touchez « Finir mon tour ».'],
    ['Vos cartes', scene(token, { lit: 'phone', map: box, armies: near, screen: label(50, 46, '3 armées à placer', 10, GOLD, 800) + `<path d="M9 62H91" stroke="#fff" opacity=".25"/>` + `<g transform="translate(20 -72)">${cards}</g>` + key(104, 'Maintenir pour voir', { h: 22 }) + key(134, 'Échanger', { gold: true, h: 22 }), onPhone: [[1, 88, 98]] }),
      'Vos cartes restent cachées. <b>1.</b> Gardez le doigt sur « Maintenir pour voir » pour les regarder à l’abri des autres.',
      'Pendant vos renforts, « Échanger » apparaît quand vos cartes valent des armées. Le menu <b>☰</b> du téléphone garde ce guide, les règles et « Se rendre ».'],
  ];
}
// open: a touch on the map or outside closes it. rules: opens the general lessons from the last screen.
export const tableGuide = (ui, done, { closes = false, rules } = {}) => pages(ui, tablePages(ui), done, { locked: !closes, extra: rules && ['Apprendre les règles', rules] });
