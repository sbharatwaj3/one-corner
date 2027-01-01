// Eighteen rounds, solved ahead of time. Each catch is met here before the
// daily corner uses it. The help fades: a NOW cue, then a bar, then only boards.
// Rounds 1-12 use the row format in checked.js.
export const solo=12
export const rounds=[
  {name:'CEDAR COAST',shape:'BEND',catches:[],help:2,row:[701001,378,418,992,376,414,985,20],note:'ONE CLEAN CORNER.'},
  {name:'EAGLE BAY',shape:'BEND',catches:[],help:2,row:[702029,319,369,963,317,364,963,20],note:'BRAKE LATE. NOT TOO LATE.'},
  {name:'FROST HILL',shape:'BEND',catches:['CURB'],help:2,row:[703012,392,443,1056,391,440,1055,20],note:'TALL CURB. DO NOT CUT IN.'},
  {name:'CLOUD CITY',shape:'BEND',catches:['BUMPS'],help:2,row:[704028,333,372,959,331,367,952,20],note:'BRAKES FADE ON THE BUMPS.'},
  {name:'ASPEN LANE',shape:'BEND',catches:['NARROW'],help:1,row:[705006,340,420,1095,339,416,1097,13],note:'LESS ROAD. NO NOW CUE.'},
  {name:'MIST BAY',shape:'BEND',catches:['WET'],help:1,row:[706002,319,354,970,316,346,972,7],note:'WET ROAD. BRAKE EARLIER.'},
  {name:'WOLF RUN',shape:'S-BEND',catches:[],help:1,row:[707054,229,283,539,229,281,535,5],note:'ONE BRAKE FOR BOTH BENDS.'},
  {name:'BEAR LOOP',shape:'DOUBLE',catches:[],help:1,row:[708008,345,445,948,345,446,943,6],note:'TWO BENDS THE SAME WAY.'},
  {name:'RAVEN ROCK',shape:'S-BEND',catches:['CURB'],help:0,row:[709049,251,284,738,249,278,739,4],note:'NO BAR. WATCH THE RED LINE.'},
  {name:'FIR FOREST',shape:'CHICANE',catches:[],help:0,row:[710001,266,307,490,266,306,486,4],note:'TIGHT, QUICK AND TWICE.'},
  {name:'STORM LAKE',shape:'S-BEND',catches:['WET','BUMPS'],help:0,row:[711024,212,268,547,212,268,540,4],note:'WET AND ROUGH. BRAKE EARLY.'},
  {name:'SUMMIT RUN',shape:'CHICANE',catches:['WET','CURB'],help:0,row:[712310,232,287,568,231,281,564,5],note:'ALL OF IT, ALL AT ONCE.'},
  // Three linked corners in one run, from scripts/find-linked.mjs. Each leg is
  // [direction, degrees, radius, approach, exit].
  {name:'FOX TRAIL',shape:'3 CORNERS',catches:[],help:2,note:'A FAST EXIT CARRIES OVER.',gold:26,
    legs:[[-1,81,50,168,90],[1,69,50,169,77],[-1,76,57,154,50]],
    cues:[406,492,1071,1527,1763,2287,2667,2874,3441],best:[409,488,1072,1525,1757,2280,2652,2859,3395]},
  {name:'OTTER PASS',shape:'3 CORNERS',catches:[],help:1,note:'SAVE ROAD FOR THE NEXT TURN.',gold:25,
    legs:[[1,81,55,161,86],[-1,63,50,169,84],[1,75,49,164,47]],
    cues:[386,457,1059,1519,1755,2207,2583,2820,3455],best:[386,449,1060,1514,1749,2200,2568,2793,3420]},
  {name:'HAWK RIDGE',shape:'3 CORNERS',catches:['CURB'],help:1,note:'TALL CURBS ALL THE WAY.',gold:22,
    legs:[[-1,75,61,168,84],[1,72,54,151,74],[-1,65,55,163,44]],
    cues:[421,470,1068,1445,1695,2213,2635,2844,3328],best:[421,468,1068,1443,1692,2211,2637,2852,3277]},
  {name:'PINE DROP',shape:'3 CORNERS',catches:['BUMPS'],help:0,note:'BUMPS BEFORE EVERY TURN.',gold:21,
    legs:[[1,65,56,152,82],[1,76,50,169,80],[-1,74,50,151,45]],
    cues:[327,390,940,1315,1578,2187,2561,2752,3345],best:[336,381,940,1312,1572,2172,2538,2723,3304]},
  {name:'RAIN GORGE',shape:'3 CORNERS',catches:['WET'],help:0,note:'WET ROAD, THREE TIMES.',gold:23,
    legs:[[-1,67,64,154,78],[-1,93,55,155,90],[1,68,55,165,40]],
    cues:[348,391,1015,1404,1652,2326,2809,3045,3581],best:[354,385,1014,1398,1640,2311,2779,3021,3509]},
  {name:'LONG ROAD',shape:'3 CORNERS',catches:['WET','CURB'],help:0,note:'THE FINAL. NO HELP AT ALL.',gold:17,
    legs:[[1,67,52,152,80],[-1,87,60,163,78],[1,68,52,160,44]],
    cues:[321,398,982,1423,1644,2320,2770,2974,3568],best:[324,395,982,1417,1637,2315,2768,2962,3542]}
]
// Stars you need before a round opens.
export const needed=round=>Math.floor((round-1)*1.5)
