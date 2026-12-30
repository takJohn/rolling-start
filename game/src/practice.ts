import type {SpeedwayTrack} from './track';

// Distances are measured along the built road in metres, including course scale.
// Negative starts are on the previous stretch of road before the lap stripe.
// Speeds in m/s and offsets in metres allow a shorter run-up after tight bends.
// The next entry is the exit. Close the final section at the measured lap length.
type Launch={name:string; start:number; entry:number; speed:number; offset:number; coached?:boolean};
export type Section=Launch & {exit:number};
const launches:Record<string,Launch[]>={
  'bluewater':[
    {name:'Skywheel Bend',start:-300,entry:0,speed:20,offset:0},
    {name:'Aqua Reef',start:30,entry:430,speed:60,offset:0},
    {name:'Park Loop',start:400,entry:800,speed:60,offset:-3},
    {name:'Riptide',start:770,entry:1170,speed:60,offset:-3,coached:true},
  ],
  'cairn':[
    {name:'Castle Rush',start:-350,entry:0,speed:38,offset:3},
    {name:'Gatehouse Run',start:520,entry:850,speed:38,offset:0},
    {name:'Loch Lightning',start:830,entry:1230,speed:60,offset:0},
    {name:'Pine Climb',start:1290,entry:1640,speed:38,offset:0},
    {name:'Pine S',start:1700,entry:2000,speed:20,offset:0,coached:true},
  ],
  'redrock':[
    {name:'Mesa Plunge',start:-300,entry:0,speed:20,offset:0},
    {name:'Sandstone S',start:250,entry:550,speed:20,offset:0},
    {name:'Truss Bridge',start:800,entry:1100,speed:20,offset:0},
    {name:'Devil’s Elbow',start:1393.5,entry:1793.5,speed:60,offset:0,coached:true},
    {name:'Copperhead',start:2040,entry:2250,speed:10,offset:-6},
    {name:'Ridge Run',start:2690,entry:2960,speed:10,offset:-3},
  ],
  'coast':[
    {name:'Casino Square',start:-400,entry:0,speed:60,offset:0},
    {name:'Old Town',start:380,entry:650,speed:10,offset:6},
    {name:'Aqueduct Rise',start:710,entry:1060,speed:38,offset:0},
    {name:'Hilltop Drop',start:1340,entry:1690,speed:38,offset:6},
    {name:'Vineyard Hairpin',start:2046.88,entry:2316.88,speed:10,offset:0,coached:true},
    {name:'Vineyard S',start:2465.88,entry:2670.88,speed:10,offset:-8},
    {name:'Corkscrew Cove',start:2880,entry:3190,speed:10,offset:-6},
    {name:'Lighthouse Run',start:4120,entry:4390,speed:10,offset:0},
    {name:'Bridge Sprint',start:5400,entry:5800,speed:60,offset:0},
  ],
  'harbour':[
    {name:'Waterfront',start:-380,entry:0,speed:60,offset:0},
    {name:'Neon Strip',start:550,entry:950,speed:60,offset:0},
    {name:'Neon Fangs',start:1445,entry:1715,speed:10,offset:3},
    {name:'Upper Loop',start:2420,entry:2690,speed:10,offset:6},
    {name:'Expressway',start:3400,entry:3800,speed:60,offset:0},
    {name:'Midnight Spiral',start:4120,entry:4520,speed:60,offset:3},
    {name:'Market S',start:4710,entry:4980,speed:10,offset:3},
    {name:'Dragon’s Back',start:5836,entry:6086,speed:10,offset:3,coached:true},
    {name:'Terrace Run',start:6600,entry:6900,speed:20,offset:0},
    {name:'Airport Bend',start:7680,entry:7950,speed:10,offset:-3},
    {name:'Toll Plaza',start:8400,entry:8750,speed:38,offset:0},
    {name:'Skyline 360',start:9600,entry:9900,speed:20,offset:3},
    {name:'Harbour Sprint',start:10140,entry:10410,speed:10,offset:-6},
    {name:'Final Chicane',start:11250,entry:11650,speed:60,offset:0},
  ],
};
const routes=new WeakMap<SpeedwayTrack,Section[]>();
export function practiceSections(track:SpeedwayTrack){
  let route=routes.get(track);
  if(!route){
    const starts=launches[track.course.id];
    route=starts.map((launch,i)=>({...launch,exit:starts[i+1]?.entry??track.totalLength}));
    routes.set(track,route);
  }
  return route;
}

// Only the highlighted sector changes while browsing a circuit. Weak keys
// let course eviction release the cached outline along with the road.
const outlines = new WeakMap<SpeedwayTrack, {direction:number, line:string}>();
export function sectionMap(track:SpeedwayTrack,section:Section){
  // Match the stage map's orientation. sampleAt already reflects Mirror.
  const {minX,maxX,minZ,maxZ}=track.bounds;
  const scale=Math.min(440/(maxZ-minZ),256/(maxX-minX));
  function point(s:number){
    const {x,z}=track.sampleAt(s).pos;
    return [Math.round(250+((maxZ+minZ)/2-z)*scale),Math.round(156+(x-(maxX+minX)/2)*scale)];
  }
  const path=(start:number,end:number,count:number)=>{
    const points=[];
    for(let i=0;i<=count;i++)points.push(point(start+(end-start)*i/count).join(','));
    return 'M'+points.join(' ');
  };
  let outline=outlines.get(track);
  if(!outline || outline.direction!==track.direction){
    outline={direction:track.direction,line:path(0,track.totalLength,700)};
    outlines.set(track,outline);
  }
  const line=outline.line,sector=path(section.entry,section.exit,110);
  const [x,y]=point(section.entry),[ex,ey]=point(section.exit);
  return `<svg viewBox="0 0 500 312" role="img" aria-label="${section.name}, ${Math.round(section.exit-section.entry)} metres">
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="${line}" stroke="#030e26" stroke-width="17"/>
      <path d="${line}" stroke="#aac7ed" stroke-width="9"/>
      <path d="${path(section.start,section.entry,35)}" stroke="white" stroke-width="6" stroke-dasharray="3 8"/>
      <path d="${sector}" stroke="#071432" stroke-width="23"/>
      <path d="${sector}" stroke="#ffdc16" stroke-width="15"/>
      <path d="${sector}" class="sector-flow" stroke="#fffde5" stroke-width="5" stroke-dasharray="10 30"/>
    </g>
    <circle cx="${x}" cy="${y}" r="10" fill="#ffdc16" stroke="#061437" stroke-width="4"/>
    <rect x="${ex-8}" y="${ey-8}" width="16" height="16" fill="#f52b48" stroke="white" stroke-width="3"/>
  </svg>`;
}
