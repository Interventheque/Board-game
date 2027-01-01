// The maps one can play on. The rules, the robots and the server find the map of a game in its
// state: `map` is 'rome', 'china', or 'china-2', the same China with two regions in the north. Games saved before there were two maps have none: they are Roman.
// Every map has 33 provinces, so that armies and cards are the same.
import * as rome from './map-data.js';
import * as china from './china/map-data.js';
import * as norths from './china/two-norths.js';

function prepare(id, { REGIONS, PROVINCES, LAND, SEA }, plain, robots, game = id) {
  const NEIGHBOURS = PROVINCES.map(() => []), REGION = PROVINCES.map(p => p.region);
  for (const [a, b] of [...LAND, ...SEA]) { NEIGHBOURS[a].push(b); NEIGHBOURS[b].push(a); }
  const IN = REGIONS.map((_, r) => REGION.map((_, p) => p).filter(p => REGION[p] === r));   // the provinces of each region
  const AROUND = IN.map((list, r) => [...new Set(list.flatMap(p => NEIGHBOURS[p]))].filter(p => REGION[p] !== r));   // those that touch it
  return { id, REGIONS, PROVINCES, LAND, SEA, NEIGHBOURS, REGION, IN, AROUND, plain, robots, game };
}
// game: the one this map belongs to: its looks and its music. plain: what a side is called when its player gives no name. robots: who plays it otherwise.
export const MAPS = {
  rome: prepare('rome', rome, ['César', 'Pompée', 'Crassus', 'Cléopâtre'], ['César', 'Pompée', 'Crassus', 'Cléopâtre']),
  china: prepare('china', china, ['Wu', 'Wei', 'Shu', 'Jin'], ['Sun Quan', 'Cao Cao', 'Liu Bei', 'Sima Yi']),
  'china-2': prepare('china-2', norths, ['Wu', 'Wei', 'Shu', 'Jin'], ['Sun Quan', 'Cao Cao', 'Liu Bei', 'Sima Yi'], 'china'),
};
export const mapId = id => typeof id === 'string' && Object.hasOwn(MAPS, id) ? id : 'rome';
export const mapOf = s => MAPS[mapId(s.map)];
export const gameOf = id => MAPS[mapId(id)].game;
