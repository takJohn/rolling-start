// Test reaction time at every practice start with full throttle and coasting.
const assert=require('node:assert/strict'),ts=require('typescript'),fs=require('fs');
const cache={three:require('three'),'./courseProps':{},'./fort':{},'./canyon':{},'./riviera':{},'./harbourScene':{},'./buttons':{},'./units':{}};
const document={querySelector:()=>null,createElement:()=>({setAttribute(k,v){this[k]=v}})};
function load(id){
  if(cache[id])return cache[id];
  const result=cache[id]={};
  const source=fs.readFileSync('src/'+id+'.ts','utf8');
  const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  new Function('exports','require','document',js)(result,load,document);
  return result;
}
const {bluewater,SpeedwayTrack}=load('track');
SpeedwayTrack.prototype.buildMeshes=()=>{};
const courses=[bluewater,load('cairn').cairn,load('redrock').redrock,load('coast').coast,load('harbour').harbour];
const {PlayerCarPhysics}=load('physics');
const {practiceSections,sectionMap}=load('practice');
let count=0,shortest=Infinity,longest=0;
for(const course of courses){
 const track=new SpeedwayTrack({...course,scenery:()=>()=>{}});
 const sample=track.sampleAt.bind(track);
 let calls=0,standard;
 track.sampleAt=(...args)=>{calls++;return sample(...args)};
 for(const mirror of [false,true]){
  track.setMirror(mirror);
  const route=practiceSections(track);
  assert.equal(route.length,[4,5,6,9,14][courses.indexOf(course)]);
  assert.equal(route[0].entry,0);
  assert.equal(route.at(-1).exit,track.totalLength);
  for(const [index,section] of route.entries()){
   if(index)assert.equal(route[index-1].exit,section.entry);
   const {name,start,entry,exit,offset,speed}=section;
   assert(start<entry&&entry<exit&&exit<=track.totalLength);
   calls=0;
   const map=sectionMap(track,section);
   assert(!map.includes('NaN'));
   if(section===practiceSections(track)[0]){
     if(mirror)assert.notEqual(map,standard);
     else standard=map;
   }
   calls=0;
   assert.equal(sectionMap(track,section),map);
   assert(calls<200,'Rebuilt the entire circuit outline');
   for(const gear of ['AT','MT']){
    const p=new PlayerCarPhysics();
    let initial;
    for(const run of ['coast','straight','drive','retry']){
     p.resetForRollingStart(track,gear,start);
     p.setPracticeLaunch(track,speed,offset);
     const state=[p.totalDistance,p.s,p.lateral,p.gear,p.speed,p.rpm,p.steerInput,...p.worldPos.toArray(),...p.worldQuat.toArray()];
     assert(state.every(Number.isFinite));
     assert.deepEqual(state,initial??=state);
     assert(track.halfWidthAt(p.s)-Math.abs(p.lateral)>2);
     const driving=run==='drive'||run==='retry';
     const label=[name,mirror,gear,run].join(' ');
     let i=0;
     while(p.totalDistance<entry && i<(driving?720:228)){
      // Test driver only. Follow the road at full throttle, shifting manually at redline.
      const curve=track.sampleAt(p.s+12,true).curvature;
      const steerAxis=driving?curve*p.speed**2*.016-p.lateral*.09-p.lateralVel*.04:0;
      const shiftUpPressed=driving&&gear==='MT'&&p.speed>=[0,31,51,70,Infinity][p.gear];
      const ev=p.update(1/120,{throttle:run!=='coast',steerAxis,shiftUpPressed},track,false,0);
      i++;
      assert(!ev.wallHitIntensity&&!ev.pillarSide&&!p.spinning,label+' contact at '+i/120);
     }
     if(driving){
      assert(p.totalDistance>=entry&&i>=480,label+' approach '+i/120);
      shortest=Math.min(shortest,i/120);longest=Math.max(longest,i/120);
     }
     count++;
    }
   }
  }
 }
}
assert.equal(count,608);
console.log(count,'launches, full-throttle approach',shortest.toFixed(2),'to',longest.toFixed(2),'seconds');

// Exercise the game's gate crossings with a fractional tick at each boundary.
const main=fs.readFileSync('src/main.ts','utf8');
const block=main.slice(main.indexOf('        // A run-up may cross'),main.indexOf('      const rank = this.aiPack.getPlayerRank(this.player);',main.indexOf('        // A run-up may cross')));
const tick=new Function('previousDistance','dt','physEvents','document','formatTime','formatDelta',
  ts.transpileModule('const car=this.player;'+block.slice(0,block.lastIndexOf('      }')),{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText);
for(const course of courses){
 const track=new SpeedwayTrack({...course,scenery:()=>()=>{}});
 for(const section of practiceSections(track)){
  const {entry,exit}=section;
  let began=0,finished=0,hidden=0;
  const g={player:{speed:80},front:{section},cornerStart:0,cornerMinimum:Infinity,
   solo:{pb:Infinity,beginSection(){began++},hideGhost(){hidden++},step(_,gate,end,time){if(end)finished=time}},
   split:{replaceChildren(clock){this.value=clock.textContent}},showCornerSpeeds(){}};
  const step=(from,to,time)=>{
   g.player.totalDistance=to;g.player.s=track.wrapS(to);g.currentLapTime=time;
   tick.call(g,from,1/120,{},document,String,String);
  };
  step(entry-2,entry-1,4);assert.equal(began,0);
  step(entry-.75,entry+.25,5);assert.equal(began,1);
  step(exit-.25,exit+.75,15);
  assert(Math.abs(finished-(10-.5/120))<1e-9);
  assert.equal(hidden,1);assert.equal(+g.split.value,finished);
 }
}
console.log('All 38 interpolated starts, finishes and ghost cutoffs passed');
