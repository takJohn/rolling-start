import { rampLength, rampRadius } from './harbourRamps';
import type { Circuit } from './track';
import { buildHarbour } from './harbourScene';

// Survey in metres, clockwise bearings from north. Split every turn into
// cubic arcs <= 90° to preserve tangency at both ends of each transition.
const route:Circuit['route']=section=>{
  let x=0,z=0,h=0;
  const line=(length:number)=>{
    const dx=Math.sin(h)*length,dz=-Math.cos(h)*length;
    section(x+dx/3,z+dz/3,x+2*dx/3,z+2*dz/3,x+dx,z+dz);
    x+=dx;z+=dz;
  };
  const arc=(degrees:number,r:number)=>{
    const n=Math.ceil(Math.abs(degrees)/90),step=degrees*Math.PI/(180*n);
    const radius=Math.sign(step)*r,t=4*radius*Math.tan(step/4)/3;
    for(let i=0;i<n;i++){
      const a=h; h+=step;
      const endX=x+radius*(Math.cos(a)-Math.cos(h)),endZ=z+radius*(Math.sin(a)-Math.sin(h));
      section(x+t*Math.sin(a),z-t*Math.cos(a),endX-t*Math.sin(h),endZ+t*Math.cos(h),endX,endZ);
      x=endX;z=endZ;
    }
  };
  // Three linked apexes. An early turn-in compromises the opposite
  // lock on exit. Vary the approach and exit tangents between districts.
  const chicane=(angle:number,r:number,entry:number,exit=entry)=>{
    arc(angle,r); line(entry); arc(-2*angle,r); line(exit); arc(angle,r);
  };
  line(420);arc(-38,350);line(80);arc(38,350);line(65);arc(90,150);
  // Neon strip: a fast offset, then two 180s on adjacent boulevards.
  line(110);chicane(-47,55,74,10);line(205);
  arc(180,26);line(62);arc(-180,29);
  // Climb a full storey around the neon district on constant right lock.
  line(49);arc(360,rampRadius);line(488-49-rampLength);arc(-40,205);
  line(140);arc(95,340);line(70);arc(-85,220);line(80);arc(120,240);
  // Right-hand spiral dives beneath the expressway then enters the market.
  line(170);arc(270,86);line(110);
  // Market double S. The short central tangent carries the cross street.
  // Mirror the pair about it to rejoin the original hill approach.
  const market=51.8;
  arc(50,market);line(55.4181);arc(-40,market);line(74.2155);
  arc(40,market);line(55.4181);arc(-50,market);line(100);arc(90,80);line(55);arc(-90,90);
  // Crest and descending terrace roads.
  line(58);arc(180,53);
  // Wide entry, tightening left on the descent, then room to unwind.
  // Preserve the 48 m street spacing and shorten each straight by half
  // the extra arc length so the next streets stay on their survey marks.
  const inner=20.5,outer=24+(24-inner)*(1+Math.SQRT2);
  const trim=Math.PI*(outer+inner-48)/4;
  line(183-trim);arc(-45,outer);arc(-90,inner);arc(-45,outer);line(146-trim);
  arc(180,30);line(113);arc(-90,95);line(125);
  line(100);arc(-50,175);line(90);arc(95,215);line(135);arc(-45,135);line(34);chicane(-38,58,17);line(27);
  // The apron right tightens late. Hold off on full throttle until the
  // second arc opens onto the long straight to the airport chicane.
  // Equal and opposite changes to the two 45° radii preserve arc length.
  // Move the tangent points by the same amount to keep the quays fixed.
  const taper=26,shift=taper*(Math.SQRT2-1);
  line(120-shift);arc(45,100+taper);arc(45,100-taper);line(459+shift);
  // Offset the extra road length over the two crests. Wider deflections
  // leave only eight metres of straight between opposite steering inputs.
  line(55);chicane(-41.10,70.66,8);line(37);arc(50,260);line(100);arc(-50,240);line(258);
  // Opposite lock over the water, unwinding onto the suspension span.
  arc(-360,rampRadius);
  // Cross the harbour parallel to the runway. Close on the original tangent.
  line(x-25);arc(90,370);line(z-580);
  arc(90,130);line(-x-48);arc(-90,48);line(z);
};
function pinch(s:number,a:number,b:number,c:number,d:number,depth:number){
  if(s<=a||s>=d)return 0;
  const f=s<b?(s-a)/(b-a):s>c?(d-s)/(d-c):1;
  return depth*f*f*(3-2*f);
}
const hairpin=(apex:number,apexSpeed:number,right:boolean,approach:number)=>({
  apex,apexSpeed,right,brake:apex-approach,exit:apex+105,brakingProfile:{approach:58,pickup:14}
});
const summit=hairpin(6276,37,false,190);
export const harbour:Circuit={
  id:'harbour',name:'Harbour City',terrain:'harbour',difficulty:'Master',
  laps:1,recordId:'harbour-v8',samples:6295,metresPerUnit:1,smoothRadius:9,route,
  gridSpacing:17,gridStagger:6,bendPreview:true,linkedBends:.025,
  // The qualifying order sets these trims before the start. Overtaking or
  // falling behind never changes them. Offsets follow King, Nova, Cobalt,
  // Comet, Reef and Flash in pace order, independent of the grid stagger.
  fieldPace:{AT:7.55,MT:9.05,poleTrim:{AT:.96,MT:.95},variation:.16,linkedPenalty:.4},
  frontPack:{straight:0,corner:3.2,qualifying:0,compression:1.25,openingPace:4.4,
    fixedOffsets:[0,.2,1.55,-1.25,-1.65,-1.1]},
  chicanes:[[1370,1636,59],[7905,8100,62],[8912,9132,65]],
  switchback:summit,switchbacks:[hairpin(1882,43,true,167),hairpin(2026,45,false,119),hairpin(5985,56,true,205),summit,hairpin(6504,45,true,173),hairpin(12290,59,false,154)],
  practice:[6095,6190,6626],practiceReversal:6360,tunnel:[6690/12730,7690/12730],
  checkpoint:2490/12730,checkpoints:[2490,4430,5844,7040,8590,10412].map(s=>s/12730),
  // Reference AT splits in seconds are 34, 56, 72, 90, 110, 132 and 159.
  initialTime:41,bonuses:[23,20,20,21,20,30],
  daySun:[-.55,.36,.84],introView:[106,57,420,0,10,194],
  // Keep the orbit below pedestrian bridges and the tunnel.
  victoryOrbit:[
    [0,-8,3,3.4,43,0],[.028,-8,3,3.4,43,0],[.085,8,4,3,39,0],
    [.165,-11,5,5,54,2],[.224,-15,6,11,52,4],[.310,8,4,3,40,0],
    [.353,-9,2,3.5,48,1],[.393,-9,2,3.5,48,1],[.46,6,3,3,42,0],
    [.527,-11,4,4,52,3],[.625,-10,4,3,51,2],[.68,6,3,3,38,0],
    [.745,-9,5,6,48,1],[.815,-13,6,8,55,4],[.85,8,4,3,40,0],
    [.924,-12,5,6,51,2],[.965,-8,3,3.5,46,1],[.992,7,3,2,36,0]
  ],
  profile:[
    [0,9,0],[380,9,0],[595,12,.08],[690,13,0],[840,12,-.08],[980,10,0],[1150,9,-.105],
    [1310,9,0],[1396,9,.09],[1460,9,0],[1536,9,-.11],[1590,9,0],[1615,9,.06],[1675,9,0],[1770,9,0],[1882,9,-.125],[1950,9,0],[2026,9,.13],
    [2110,10,0],[2180,14,-.12],[2280,21,-.15],[2440,32,-.15],[2500,36,-.12],[2558,38,0],[2650,38,.09],[2790,37,0],[3110,51,-.145],
    [3380,45,-.105],[3480,42,0],[3650,41,.17],[3860,56,0],[4120,64,-.18],[4380,53,-.09],
    [4490,51,0],[4680,38,-.16],[4840,25,-.15],[4980,17,0],[5100,17,-.08],[5148,17,0],[5196,18,.09],[5240,20,0],
    [5288,24,-.09],[5338,28,0],[5386,31,.08],[5450,35,0],[5580,47,-.09],[5670,53,0],[5770,62,.095],[5844,68,-.05],
    [5930,70,-.11],[6020,70,-.13],[6135,59,0],[6234,48,.1],[6304,44,.135],[6380,36,0],
    [6476,26,-.115],[6546,25,-.12],[6646,20,0],[6756,17,.105],[6936,9,0],[7130,4,.08],
    [7270,2,0],[7460,2,-.095],[7720,2,0],[7840,3,.09],[7920,5,.07],[8000,6,-.09],[8080,7,.07],[8120,7,0],[8320,9,-.08],
    [8350,9,-.115],[8430,9,0],[8680,9,0],[8852,21,.1],[8968,9,.08],[9022,9,-.08],[9112,9,.085],[9172,9,0],[9280,12,-.1],[9462,11,0],[9599,10,.11],
    [9822,9,0],[9952,10,0],[10022,14,.12],[10142,22,.15],[10302,33,.15],[10392,38,0],[10862,39,0],[11212,40,0],[11457,37,-.13],[11697,26,0],
    [11912,12,0],[11976,9,-.12],[12080,9,0],[12196,19,0],[12298,9,.125],[12412,9,0],[12730,9,0]
  ].map(([s,y,b])=>[s/12730,y,b]),
  roadInset:s=>pinch(s,1240,1350,1660,1800,5.1)+pinch(s,1800,1830,2130,2230,4.6)
    +pinch(s,8812,8915,9122,9212,4.7)
    +pinch(s,4980,5090,5400,5450,3.6)
    +pinch(s,5450,5550,5760,5860,5.1)
    +pinch(s,6090,6190,6586,6736,2.7)+pinch(s,6150,6240,6310,6400,2.3)
    +pinch(s,7010,7160,8160,8270,3.1)
    +pinch(s,11752,11852,12012,12098,2.7)
    +pinch(s,12098,12204,12336,12444,4.9),
  // Two airport toll plazas. Follow the inside aisle on each
  // sweep or stay outside to avoid a contested crossover in the open.
  hall:{radius:1.12,rows:[9274,9524].flatMap((start,bank)=>
    Array.from({length:8},(_,i)=>{
      const shift=(bank?-1:1)*(i-3.5)*.4;
      return [start+16*i,shift-7.65,shift,shift+7.65] as const;
    }))},
  finishLane(s,x){
    const side=Math.sign(x)||1;
    if(s>=9130&&s<=9690){
      const offset=s<9466?Math.max(-1.4,Math.min(1.4,(s-9308)/40)):
        Math.max(-1.4,Math.min(1.4,(9558-s)/40));
      return Math.abs(x)>7.65+side*offset?side*11.6+offset*.5:side*3.825+offset;
    }
    return side*(Math.abs(x)<4?2.8:5.7);
  },
  scenery:buildHarbour,
};
