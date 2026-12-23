import { MathUtils } from 'three';
import { buildCanyon } from './canyon';
import type { Circuit } from './track';
const unit=.85;
export const redrock: Circuit = {
  metresPerUnit:unit, recordId:'redrock-esses-v2',
  terrain:'canyon', id:'redrock', name:'Redrock Ridge', laps:4, samples:2048, gridSpacing:21, gridStagger:7,
  route(p) {
    p(0,-50,0,-100,0,-150);
    p(0,-269,85,-340,205,-340);
    p(300,-340,370,-151,466,-100);
    p(575,-42,591,42,558,140);
    p(525,238,525,298,560,405);
    p(595,512,521,645,390,645);
    p(220,645,30,645,-170,645);
    p(-193.2,645,-212,663.8,-212,687);
    p(-212,710.2,-193.2,729,-170,729);
    p(-34,729,80,795,160,795);
    p(275,795,330,722,330,615);
    p(330,478,273,353,161,353);
    p(60,353,45,516,-65,516);
    p(-158,516,-290,464,-290,360);
    p(-290,275,-225,258,-150,240);
    p(-75,222,0,195,0,110);
    p(0,80,0,40,0,0);
  },
  // The arch is the crossover between two wide apexes. Leave both
  // corners open for overtaking and taper only the short link.
  roadInset(s) {
    return 4 * MathUtils.smootherstep(s,4060,4150) * (1-MathUtils.smootherstep(s,4175,4265));
  },
  smoothRadius:20, difficulty:'Advanced', overpass:2999*unit,
  altitude(s) {
    const rise = MathUtils.smootherstep;
    return 146 + 5*rise(s,55,250) - 75*rise(s,250,1080)
      - 60*rise(s,1330,1940) + 66*rise(s,2490,3200) + 64*rise(s,3200,4190);
  },
  // Banking keys in planar metres, independent of the grade.
  profile:[[0,0],[145,0],[305,-.16],[510,-.145],[700,0],[940,-.17],[1090,0],
    [1240,.046],[1350,0],[1550,-.14],[1730,0],[2150,0],[2270,.18],[2410,.18],
    [2500,0],[2700,0],[2890,.22],[3160,.12],[3370,.19],[3500,0],[3620,-.15],
    [3780,-.08],[4020,-.18],[4160,0],[4290,.16],[4410,0],[4600,0]].map(([s,b])=>[s/4510,0,b]),
  // Position and target above the last S, looking along the grid.
  introView:[-240*unit,242*unit,297*unit,-67*unit,145*unit,217*unit],
  victoryOrbit:[
    [0,-8.4,2.8,3.4,43,0],[.035,-8.4,2.8,3.4,43,0],
    [.14,7,4,2.4,39,0],[.245,-16,6,10,56,4],[.277,-13,7,8,55,4],
    [.3,-7,2,2.7,50,2],[.345,-7,2,2.7,50,2],[.414,8,3,2,46,0],
    [.49,-9,5,4,48,2],[.54,-8,3,3,47,1],[.666,-15,6,9,54,4],
    [.743,-8,2,3,48,2],[.85,7,4,2,41,0],[1,7,3,2,36,0]
  ],
  bendPreview:true,
  // Keep the upper midfield within reach of the leading group.
  fieldPace:{AT:1.3,MT:4,variation:.25,linkedPenalty:3.4},
  // King, Nova, Cobalt, Comet, Reef. Keep their race pace repeatable.
  frontPack:{qualifyingTrim:{AT:.7,MT:1,pole:0},manualCommitment:{pole:.07,pack:.14,sweeper:.6},fixedOffsets:[0,3.8,3.4,2.8,1.4],straight:.38,corner:1.2,qualifying:2.25,compression:1.2,spread:2.75},
  linkedBends:.71,
  switchback:{brake:2180*unit-20,apex:2345*unit,exit:2490*unit,apexSpeed:54},
  tunnel:[.302,.337], checkpoint:.427, practice:[1830*unit,2110*unit,2600*unit], bonuses:[18,25],
  scenery:buildCanyon,
};
