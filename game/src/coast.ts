import type { Circuit } from './track';
import { buildRiviera } from './riviera';

// As on Redrock, scenery is built in local units. Race markers use metres.
const unit=1.34;
const vineyardBraking={approach:62,pickup:16};
const vineyard = {brake:1882*unit-193, apex:1882*unit, exit:1882*unit+119, brakingProfile:vineyardBraking,apexSpeed:43};
const ramp=(t:number)=>t*t*(3-2*t);
function pinch(s:number,a:number,b:number,c:number,d:number,depth:number){
  if(s<=a||s>=d)return 0;
  return depth*(s<b?ramp((s-a)/(b-a)):s>c?ramp((d-s)/(d-c)):1);
}
// In the widened court, equalise the clear distance from each plinth
// to the next plinth or barrier. The walls have no pillar radius.
const pillarRadius=.98, courtWidening=1.25;
const spacing=(15.6+courtWidening+pillarRadius)/2;
export const coast: Circuit = {
  id:'coast', name:'Crescent Bay', difficulty:'Expert', terrain:'coast',
  laps:2, metresPerUnit:unit, samples:3200, smoothRadius:13, gridSpacing:18, gridStagger:6,
  route(p) {
    p(0,-55,0,-105,0,-165);
    // Casino square and the dogleg between the houses
    p(0,-237,-140,-207,-140,-302);
    // Two distinct right apexes, with the street falling away between them.
    p(-140,-389,-81,-347,-46,-396);
    p(-24,-427,-22,-438,-22,-505);
    p(-22,-595,-185,-596,-185,-724);
    // Delay the turn under the aqueduct, tightening as the crest approaches.
    p(-185,-791,-169,-884,-77,-884);
    p(-42,-884,0,-884,42,-884);
    p(167,-884,220,-884,339,-884);
    // Alternating downhill switchbacks. Leave room to unwind after the last.
    p(364,-884,384,-864,384,-839);
    p(384,-814,364,-794,339,-794);
    p(290,-794,244,-773.5,187.5,-773.5);
    p(175.626,-773.5,166,-763.874,166,-752);
    p(166,-740.126,175.626,-730.5,187.5,-730.5);
    p(240,-730.5,285,-730.5,340,-730.5);
    p(379,-730.5,381,-682,340,-676);
    p(297,-670,299,-620,355,-620);
    p(400,-620,440,-620,489,-620);
    // Sea road
    p(650,-620,740,-512,740,-360);
    // Snap back across the hillside just past the tunnel portal.
    p(740,-231,615,-207,615,-150);
    p(615,-111,641,-95,609,-51);
    // The wide first arc feeds a shorter reversal before the headland.
    p(570,15,737,20,737,94);
    p(737,153,666,160,666,219);
    // Brake under the beacon, then switch back along the sea wall.
    p(666,289,679,315,618,350);
    p(575,375,548,391,561,407);
    p(574,423,598,410,623,405);
    p(720,386,637,687,387,687);
    // Fast offset before the bridge. Straight from the abutment to the line.
    p(292,687,267,641,213,652);
    p(102,674,0,649,0,453);
    p(0,306,0,155,0,0);
  },
  // Bright 5 pm Riviera light. Retain the cross-light through the gallery.
  daySun:[-.65,.41,.76],
  recordId:'coast-grand-prix-v4',
  // The vineyard crest, sea gallery and cape descend on separate grades.
  // Hold the banking through the apex, then unwind before the next crest.
  profile:[
    [0,9,0],[150,9,0],[210,10,.09],[335,27,0],[430,17,-.105],[500,23,0],
    [605,46,.09],[742,64,0],[920,91,-.14],[1180,127,0],[1350,136,0],
    [1540,119,0],[1625,104,-.105],[1750,90,0],[1874,72,.12],[1980,62,0],[2090,55,-.11],
    [2126,50,0],[2376,58,0],[2616,78,-.15],[2876,70,-.11],[2966,62,0],
    [3160,39,.145],[3240,31,0],[3326,23,-.15],[3406,18,0],
    [3480,13,.14],[3560,16,0],[3580,18,.09],[3625,20,0],[3712,26,.14],[3776,31,-.11],
    [3898,35,0],[4108,27,-.19],[4250,34,-.04],[4505,6,-.10],[4600,5,-.09],
    [4740,5,0],[4900,10,0],[5038,14,0],[5158,9,0],[5258,9,0]
  ].map(([s,y,b])=>[s/5211,y,b]),
  introView:[196*unit,124*unit,482*unit,0,16*unit,198*unit],
  victoryOrbit:[[0,-8,3,3,42,0],[.08,7,4,3,42,1],[.18,-14,6,7,52,3],
    [.32,6,4,3,44,0],[.39,-10,5,5,47,2],[.5,-13,6,6,48,3],[.6,-7,2,2,49,1],
    // Hold the lens in the car's aisle through both colonnades.
    [.622,8,.35,3,42,1],[.684,8,.35,3,42,1],[.74,7,4,3,41,1],[.8,-13,6,6,50,3],[.91,8,4,3,42,1],[1,7,3,2,36,0]],
  bendPreview:true, linkedBends:.025, switchback:vineyard,
  switchbacks:[{brake:1630*unit-226,apex:1630*unit,exit:1630*unit+140,brakingProfile:vineyardBraking,apexSpeed:52,right:true},vineyard,
    {brake:2100*unit-165,apex:2100*unit,exit:2100*unit+88,brakingProfile:vineyardBraking,apexSpeed:45,right:true},
    {brake:3731*unit-212,apex:3731*unit,exit:3731*unit+85,brakingProfile:{approach:12,pickup:-24},apexSpeed:39}],
  hall:{radius:pillarRadius,rows:[
    3298.5,3315.5,3332.5,3349.5,3366.5,3383.5,
    3469.5,3484.5,3499.5,3514.5,3529.5,3543.5
  ].map(s=>[s,-spacing,0,spacing] as const)},
  finishLane(s,x){
    // Two files per side fit both the narrowest street and the inner
    // arches. Keep any lapped car already in an outer aisle there.
    const side=Math.sign(x)||1, offset=Math.abs(x);
    if(s>=3285 && s<=3554 && offset>spacing)return side*(spacing+2.7);
    return side*(offset<4 ? 2.7 : 5.25);
  },
  roadInset(s){
    return pinch(s,150,200,246,302,2.8)+pinch(s,302,345,505,620,6.3)
      +pinch(s,907,1030,1130,1195,4.5)+pinch(s,1960,2060,2190,2320,3)
      +pinch(s,2940,3025,3130,3220,4)+pinch(s,3610,3680,3765,3840,5.7)
      +pinch(s,4260,4360,4440,4540,3)-pinch(s,3210,3290,3550,3640,courtWidening);
  },
  fieldPace:{AT:1.65,MT:2.16,variation:.25,linkedPenalty:4},
  // Give the leaders more sustained pace and reduce their late-race fade.
  frontPack:{straight:.85,corner:2.6,qualifying:1.8,compression:1.2,spread:2.5,openingPace:5.8,
    qualifyingTrim:{AT:4.4,MT:5,pole:1.65}},
  gallery:[2596,2812],
  tunnel:[.538,.568], checkpoint:.46, practice:[vineyard.brake-100,vineyard.brake-12,vineyard.exit+30], initialTime:50, bonuses:[48,46],
  scenery: buildRiviera,
};
