// The map on the screen: its provinces, drawings, colours and words. setWorld() changes them all at
// once, and everyone who imports them sees the new ones. The rules never read this file: they find
// the map of a game in its state (maps.js).
import { MAPS, mapId } from './maps.js';
import * as romeShapes from './map-shapes.js';
import { PLACES as romePlaces } from './places.js';
import { TURNED as romeTurned } from './turned.js';
import * as chinaShapes from './china/map-shapes.js';
import { PLACES as chinaPlaces } from './china/places.js';
import { TURNED as chinaTurned } from './china/turned.js';
import { YOUZHOU_SHAPE, JIZHOU_SHAPE } from './china/two-norths.js';
import { TURNED as northsTurned } from './china/turned-2.js';

const sea = (x, y, text, more = '', kind = '') => `<text class="sea-name${kind}" x="${x}" y="${y}"${more}>${text}</text>`;

// colours: of the sides, the fourth one optional, for the tokens: light, main, dark, then the edge and the number. Change them here.
// view, table: what one sees of the board, alone on an iPad and around a table. clear: where messages lie around a table. signs: the bonuses of the regions,
// in free space. labels: names that do not go under their token. pieces: see scene.js.
const LOOKS = {
  rome: {
    ...romeShapes, PLACES: romePlaces, TURNED: romeTurned,
    title: 'SPQR', tune: 'Lyre, flûte et tambour, tout bas', name: 'Conquête SPQR', mark: 'SPQR', realm: 'le monde romain', won: 'Le monde romain est conquis', where: 'Le monde romain', aria: 'Carte du monde romain', folder: 'img/',
    colours: [['#dd4a43', '#a3181d', '#6d0c10', '#fff3d6'], ['#4a86d8', '#1a4a94', '#0d2a5c', '#fff3d6'], ['#ffffff', '#ece4d2', '#c3b696', '#33261a'], ['#3fae6c', '#12703c', '#073f20', '#fff3d6']],
    view: { x: -14, y: 14, w: 386, h: 280 }, table: { x: 2, y: 27, w: 366, h: 268 }, clear: [300, 73],
    signs: [[27, 97], [-2, 163], [164.5, 175], [295, 136], [208, 208], [360.5, 246.5], [192, 234]],
    tableSigns: { 0: [30, 104], 1: [88, 184], 5: [308, 232] },   // the closer view of the table has other clear spots
    signSize: .85,
    sign: r => `<path class="body" d="M-12.5-9.500H12.500V1Q12.5 8 0 11.5-12.5 8-12.5 1z"/><path d="M-11.7-8.700H11.700V-2H-11.700z" fill="${r.color}"/><text class="rn" y="-3.5">${r.name}</text><text class="rb" y="6.4">+${r.bonus}</text>`,
    labels: { 'Magna Graecia': [9, -9.4] },
    under: sea(250, 233, 'MARE NOSTRUM') + sea(334, 134, 'PONTVS<tspan x="334" dy="7">EVXINVS</tspan>', ' style="font-size:5.4px"')
      + '<text class="sea-name" id="ocean" transform="translate(3 106) rotate(-80)" style="font-size:6px">OCEANVS</text>'
      + sea(92, 272, 'SAHARA', '', ' wild') + sea(318, 98, 'SARMATIA', ' style="font-size:6px"', ' wild'),
    over: '',
    pieces: {
      soldat: { w: 360, h: 264, cx: 1.6, cz: 16.5, span: 61.2, rows: 6, size: 57.6, half: 6 },
      bateau: { w: 280, h: 272, cx: 1, cz: 13.5, span: 52, rows: 5, bow: 20.4, size: 46 },
      catapulte: { w: 260, h: 236, cx: -1, cz: 13, span: 46, rows: 4, size: 41, reach: 1, height: 24.9 },
      galere: { w: 320, h: 300, cx: 1, cz: 14, span: 54, rows: 4, size: 50, reach: 6.1, height: 19.5 },
    },
    symbols: ['Légionnaire', 'Cavalier', 'Catapulte', 'Joker'], machines: 'une catapulte ou une galère', routes: 'une route maritime', walls: '',
    dash: 'Les pointillés sur la mer relient aussi des provinces.',
    lesson: {
      goal: ['40 62 190 77', { Belgica: [0, 4], Raetia: [1, 3], Cisalpina: [2, 2], Aquitania: [0, 2], Pannonia: [1, 5] }],
      region: { r: 1, box: '-30 139 186 75', at: [8, 163], mine: { Gallaecia: 2, Lusitania: 1, Baetica: 3, Tarraconensis: 5 }, foe: { Narbonensis: 3 } },
      war: { box: '55 104 150 61', far: '60 107 160 65', path: ['Narbonensis', 'Cisalpina', 'Roma', 'Magna Graecia'], friend: 'Aquitania' },
      move: { box: '-30 139 186 75', armies: { Lusitania: [0, 6], Baetica: [0, 1], Tarraconensis: [0, 2], Gallaecia: [0, 1], Narbonensis: [1, 5] }, path: ['Lusitania', 'Tarraconensis'] },
    },
    guide: { box: [55, 88, 128, 96], me: 'Narbonensis', foe: 'Cisalpina', friend: 'Aquitania', next: 'Roma', beyond: [14, -20] },
  },
  china: {
    ...chinaShapes, PLACES: chinaPlaces, TURNED: chinaTurned,
    title: 'Dynastie', name: 'Conquête Dynastie', tune: 'Flûte, cithare et tambour, tout bas', plum: true, kingdoms: true, rim: '#d9ab55', mark: '三國', realm: 'toute la Chine', won: 'Toute la Chine est conquise', where: 'Les Trois Royaumes', aria: 'Carte de la Chine des Trois Royaumes', folder: 'img/china/',
    colours: [['#ea5563', '#b8182f', '#700d20', '#fff3ea'], ['#4a86d8', '#1c4b94', '#0d2a5c', '#fff3ea'], ['#ffffff', '#ece4d2', '#c3b696', '#33191f'], ['#3fae6c', '#12703c', '#073f20', '#fff3ea']],
    view: { x: -22, y: 6.5, w: 402, h: 279 }, table: { x: 0, y: 8, w: 372, h: 277 }, clear: [322, 222],
    signs: [[283, 25], [38, 67.5], [156, 133], [274, 96.5], [89, 205], [142, 178], [212, 229]],
    tableSigns: { 2: [156, 134] }, signBox: [8, 7], signSize: 1, rivers: [0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11],   // the passages of SEA over a river; the other one is the open sea
    sign: r => `<text class="rn" y="-1.300">${r.name}</text><text class="rb" y="5.900">+${r.bonus}</text>`,   // written on the ground of the region
    labels: { Luoyang: [-19, 1], Bohai: [6, -9.3], Nanyang: [-20, 4.2], Runan: [17.5, 2], Jiangling: [19.8, 2], Lujiang: [6, -10.6], "Chang'an": [-18.5, 2] },
    under: sea(20, 24, 'Steppes', ' style="font-size:8.500px"', ' wild') + sea(20, 137, 'Tibet', ' style="font-size:8.500px"', ' wild')
      + sea(318, 88, 'Mer Jaune', ' style="font-size:6.200px"') + sea(344, 134, 'Mer de Chine', ' style="font-size:6.600px"'),
    over: chinaShapes.PEAKS.map(([x, y, k, size]) => `<image class="peak" href="img/china/mont-${k}.webp" x="${(x - 10 * size).toFixed(1)}" y="${(y - 13.2 * size).toFixed(1)}" width="${20 * size}" height="${20 * size}"/>`).join(''),
    pieces: {
      soldat: { w: 360, h: 264, cx: 1.6, cz: 16.5, span: 61.2, rows: 6, size: 57.6, half: 6 },
      bateau: { w: 280, h: 272, cx: 1, cz: 13.5, span: 52, rows: 5, bow: 17.5, size: 46 },
      catapulte: { w: 260, h: 290, cx: -1, cz: 19.8, span: 46, rows: 4, size: 41, reach: 5, height: 37.5 },
      galere: { w: 320, h: 300, cx: 1, cz: 14, span: 54, rows: 4, size: 50, reach: 12.2, height: 24 },
    },
    symbols: ['Fantassin', 'Cavalier', 'Trébuchet', 'Joker'], machines: 'un trébuchet ou un navire-tour', routes: 'un passage sur l’eau', walls: ' Les montagnes et les deux grands fleuves ne se traversent pas ailleurs.',
    dash: 'Les pointillés sur l’eau relient aussi des provinces. Les montagnes ne se traversent pas.',
    lesson: {
      goal: ['128 82 190 77', { Luoyang: [0, 4], Chenliu: [1, 3], Runan: [0, 2], Xiapi: [2, 2], Guangling: [1, 5] }],
      region: { r: 3, box: '178 82 170 68', at: [316, 112], mine: { Beihai: 2, Xiapi: 1, Guangling: 3 }, foe: { Chenliu: 3 } },
      war: { box: '148 88 150 61', far: '146 86 160 65', path: ['Luoyang', 'Chenliu', 'Xiapi', 'Guangling'], friend: 'Runan' },
      move: { box: '178 82 170 68', armies: { Beihai: [0, 6], Xiapi: [0, 1], Guangling: [0, 2], Chenliu: [1, 5] }, path: ['Beihai', 'Guangling'] },
    },
    guide: { box: [138, 66, 140, 105], me: 'Chenliu', foe: 'Xiapi', friend: 'Luoyang', next: 'Guangling', beyond: [2, -29] },
  },
};
// Youzhou and Jizhou instead of Hebei: another painting, and one sign more.
LOOKS['china-2'] = { ...LOOKS.china, TURNED: northsTurned, relief: 'relief-2', signs: [...LOOKS.china.signs, [187, 101.5]],
  REGION_SHAPES: [YOUZHOU_SHAPE, ...LOOKS.china.REGION_SHAPES.slice(1), JIZHOU_SHAPE] };
for (const k in LOOKS) LOOKS[k].relief = `${LOOKS[k].folder}${LOOKS[k].relief ?? 'relief'}.jpg`;
export const look = id => LOOKS[mapId(id)];

export let world = '', W, REGIONS, PROVINCES, SEA, SHAPES, REGION_SHAPES, PLACES, TURNED, SIGNS, TABLE_SIGNS, TINT, EDGE, PLAIN, ROBOTS;
// Returns true when the map is another one than before.
export function setWorld(id) {
  id = mapId(id); if (id === world) return false;
  world = id; W = LOOKS[id]; ({ REGIONS, PROVINCES, SEA, plain: PLAIN, robots: ROBOTS } = MAPS[id]); ({ SHAPES, REGION_SHAPES, PLACES, TURNED } = W);
  SIGNS = W.signs; TABLE_SIGNS = SIGNS.map((q, k) => W.tableSigns[k] ?? q); TINT = W.colours.map(c => c[1]); EDGE = W.colours.map(c => c[3]);
  return true;
}
// Where the name of a province goes, from its token.
export const labelAt = p => W.labels[p.name] ?? [0, 14.4];
