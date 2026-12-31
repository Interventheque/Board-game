// The board: regions, provinces, borders. Used by the rules and by the display.
// Provinces and regions are referred to by their position in these lists.
export const REGIONS = [
  {"name":"Gallia","bonus":3,"color":"#6f8f3e"},
  {"name":"Hispania","bonus":2,"color":"#c98f26"},
  {"name":"Italia","bonus":4,"color":"#b2402f"},
  {"name":"Danubius","bonus":4,"color":"#5b76ad"},
  {"name":"Graecia","bonus":2,"color":"#3c8f84"},
  {"name":"Oriens","bonus":3,"color":"#8c589a"},
  {"name":"Africa","bonus":4,"color":"#c26f32"}
];

export const PROVINCES = [
  {"name":"Britannia","region":0,"x":67.9,"y":45.0},
  {"name":"Belgica","region":0,"x":107.8,"y":72.0},
  {"name":"Lugdunensis","region":0,"x":77,"y":92.0},
  {"name":"Aquitania","region":0,"x":82.6,"y":124.0},
  {"name":"Narbonensis","region":0,"x":110.6,"y":124.0},
  {"name":"Gallaecia","region":1,"x":28,"y":150},
  {"name":"Lusitania","region":1,"x":25.2,"y":181.0},
  {"name":"Baetica","region":1,"x":44.1,"y":197.0},
  {"name":"Tarraconensis","region":1,"x":70,"y":157.0},
  {"name":"Cisalpina","region":2,"x":147,"y":118.0},
  {"name":"Roma","region":2,"x":166.2,"y":146.0},
  {"name":"Magna Graecia","region":2,"x":189,"y":161.0},
  {"name":"Sicilia","region":2,"x":176.0,"y":194.5},
  {"name":"Sardinia","region":2,"x":140.3,"y":168.5},
  {"name":"Raetia","region":3,"x":150.5,"y":92.0},
  {"name":"Pannonia","region":3,"x":196,"y":105.0},
  {"name":"Dalmatia","region":3,"x":198.8,"y":131.0},
  {"name":"Dacia","region":3,"x":248.5,"y":110},
  {"name":"Moesia","region":3,"x":245,"y":136.0},
  {"name":"Macedonia","region":4,"x":229.6,"y":162.0},
  {"name":"Achaea","region":4,"x":232.4,"y":185.0},
  {"name":"Thracia","region":4,"x":262.5,"y":152.0},
  {"name":"Asia","region":5,"x":280,"y":184.0},
  {"name":"Galatia","region":5,"x":308,"y":172.0},
  {"name":"Cappadocia","region":5,"x":343,"y":175.0},
  {"name":"Syria","region":5,"x":339.5,"y":217.0},
  {"name":"Judaea","region":5,"x":330.4,"y":256.0},
  {"name":"Mauretania","region":6,"x":39.2,"y":231.0},
  {"name":"Numidia","region":6,"x":101.5,"y":225.0},
  {"name":"Africa","region":6,"x":140,"y":220},
  {"name":"Tripolitania","region":6,"x":178.5,"y":264.0},
  {"name":"Cyrenaica","region":6,"x":229.6,"y":260},
  {"name":"Aegyptus","region":6,"x":283.5,"y":276.0}
];

// Land borders, then sea routes.
export const LAND = [[1,2],[1,4],[1,14],[2,3],[2,4],[3,4],[3,8],[4,8],[4,9],[4,14],[5,6],[5,8],[6,7],[6,8],[7,8],[9,10],[9,14],[9,15],[10,11],[14,15],[15,16],[15,17],[16,17],[16,18],[16,19],[17,18],[17,21],[18,19],[18,21],[19,20],[19,21],[22,23],[23,24],[23,25],[24,25],[25,26],[26,32],[27,28],[28,29],[29,30],[30,31],[31,32]];
export const SEA = [[0,1],[0,2],[7,27],[8,13],[13,10],[12,11],[12,29],[11,19],[20,31],[20,22],[21,22]];
