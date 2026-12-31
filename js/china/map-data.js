// The Three Kingdoms, about the year 220: regions, provinces, borders. The same form as ../map-data.js.
export const REGIONS = [
  {"name":"Youzhou","bonus":2,"color":"#8f8fb4"},
  {"name":"Jizhou","bonus":3,"color":"#d99c78"},
  {"name":"Liangzhou","bonus":2,"color":"#dcc08a"},
  {"name":"Zhongyuan","bonus":4,"color":"#cf6f86"},
  {"name":"Xuzhou","bonus":2,"color":"#8db8ab"},
  {"name":"Yizhou","bonus":3,"color":"#93ab78"},
  {"name":"Jingzhou","bonus":3,"color":"#b58bb4"},
  {"name":"Yangzhou","bonus":3,"color":"#cb7a70"}
];

export const PROVINCES = [
  {"name":"Zhuo","region":0,"x":218.4,"y":49.5},
  {"name":"Liaoxi","region":0,"x":261.6,"y":35.6},
  {"name":"Liaodong","region":0,"x":306.0,"y":31.8},
  {"name":"Lelang","region":0,"x":343.2,"y":57.1},
  {"name":"Yanmen","region":1,"x":181.2,"y":50.8},
  {"name":"Taiyuan","region":1,"x":169.2,"y":77.5},
  {"name":"Ye","region":1,"x":201.6,"y":86.4},
  {"name":"Bohai","region":1,"x":232.8,"y":76.2},
  {"name":"Wuwei","region":2,"x":57.6,"y":80.0},
  {"name":"Tianshui","region":2,"x":85.2,"y":114.3},
  {"name":"Anding","region":2,"x":110.4,"y":91.4},
  {"name":"Chang'an","region":3,"x":135.6,"y":117.5},
  {"name":"Luoyang","region":3,"x":171.6,"y":121.3},
  {"name":"Chenliu","region":3,"x":205.2,"y":113.7},
  {"name":"Nanyang","region":3,"x":174.6,"y":141.6},
  {"name":"Runan","region":3,"x":196.8,"y":137.2},
  {"name":"Beihai","region":4,"x":253.2,"y":92.7},
  {"name":"Xiapi","region":4,"x":240.0,"y":120.6},
  {"name":"Guangling","region":4,"x":262.8,"y":132.1},
  {"name":"Hanzhong","region":5,"x":109.2,"y":141.0},
  {"name":"Chengdu","region":5,"x":69.6,"y":165.1},
  {"name":"Ba","region":5,"x":112.8,"y":165.1},
  {"name":"Zangke","region":5,"x":112.8,"y":215.9},
  {"name":"Nanzhong","region":5,"x":64.8,"y":237.5},
  {"name":"Jiangling","region":6,"x":162.2,"y":161.9},
  {"name":"Jiangxia","region":6,"x":202.6,"y":163.2},
  {"name":"Wuling","region":6,"x":153.6,"y":196.8},
  {"name":"Changsha","region":6,"x":182.4,"y":207.0},
  {"name":"Lujiang","region":7,"x":230.4,"y":154.9},
  {"name":"Jianye","region":7,"x":249.6,"y":171.4},
  {"name":"Yuzhang","region":7,"x":216.0,"y":203.2},
  {"name":"Kuaiji","region":7,"x":256.8,"y":204.5},
  {"name":"Nanhai","region":7,"x":177.6,"y":254.0}
];

// Land borders, then passages over a river or the sea. The two great rivers and the mountains stop the armies elsewhere.
export const LAND = [[0,1],[0,6],[0,7],[1,2],[2,3],[4,5],[4,6],[5,6],[6,7],[9,10],[9,19],[10,11],[11,12],[11,14],[12,13],[12,14],[12,15],[13,15],[13,17],[14,15],[14,24],[15,17],[16,17],[17,18],[17,28],[18,28],[19,20],[19,21],[20,21],[21,24],[22,23],[22,26],[24,25],[26,27],[27,30],[27,32],[29,30],[29,31],[30,31],[30,32],[31,32]];
export const SEA = [[20,23],[21,22],[24,26],[25,27],[28,30],[28,29],[16,3],[8,9],[8,10],[5,11],[6,13],[7,16]];
