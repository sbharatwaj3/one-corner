// Twelve rounds, solved ahead of time (see checked.js for the row format).
// Each catch is met here before the daily corner uses it.
export const rounds=[
  {name:'CEDAR COAST',shape:'BEND',catches:[],help:2,row:[12,346,395,1016,337,380,1016,20],note:'ONE CLEAN CORNER.'},
  {name:'EAGLE BAY',shape:'BEND',catches:[],help:2,row:[212,354,396,957,348,384,949,20],note:'BRAKE LATE. NOT TOO LATE.'},
  {name:'FROST HILL',shape:'BEND',catches:['CURB'],help:2,row:[317,306,350,944,301,339,936,20],note:'TALL CURB. DO NOT CUT IN.'},
  {name:'CLOUD CITY',shape:'BEND',catches:['BUMPS'],help:2,row:[418,318,378,970,318,360,964,20],note:'BRAKES FADE ON THE BUMPS.'},
  {name:'ASPEN LANE',shape:'BEND',catches:['NARROW'],help:2,row:[517,328,400,1102,324,390,1090,20],note:'LESS ROAD TO USE.'},
  {name:'MIST BAY',shape:'BEND',catches:['WET'],help:2,row:[612,299,387,1037,293,374,1013,20],note:'WET ROAD. BRAKE EARLIER.'},
  {name:'WOLF RUN',shape:'S-BEND',catches:[],help:2,row:[900006,262,331,486,262,324,474,10],note:'ONE BRAKE FOR BOTH BENDS.'},
  {name:'BEAR LOOP',shape:'DOUBLE',catches:[],help:2,row:[900004,339,451,984,339,450,972,17],note:'TWO BENDS THE SAME WAY.'},
  {name:'RAVEN ROCK',shape:'S-BEND',catches:['CURB'],help:2,row:[900012,235,306,471,235,293,471,11],note:'TALL CURBS ON BOTH SIDES.'},
  {name:'FIR FOREST',shape:'CHICANE',catches:[],help:2,row:[900004,261,325,485,261,317,473,10],note:'TIGHT, QUICK AND TWICE.'},
  {name:'STORM LAKE',shape:'S-BEND',catches:['WET','BUMPS'],help:1,row:[900010,216,276,771,208,253,777,13],note:'NO NOW CUE FROM HERE ON.'},
  {name:'SUMMIT RUN',shape:'CHICANE',catches:['WET','CURB'],help:1,row:[900027,326,402,814,326,396,808,10],note:'THE FINAL. ALL OF IT.'}
]
// Stars you need before a round opens.
export const needed=round=>Math.floor((round-1)*1.5)
