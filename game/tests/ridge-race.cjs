// SEEDS=0,.37,.89 MIRROR=1 node tests/ridge-race.cjs [source-root]
// Use DRIVERS=attack,fourth to isolate the manual gear choice. AT ignores
// direct gear selections, so those two AT runs should be identical.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { compileFunction } = require('node:vm');
const ts = require('typescript');
const THREE = require('three');

// Use the real track spline, gearbox, traffic and collision code. Skip only rendering.
function load(name, imports = {}) {
  const filename = path.join(process.argv[2] || path.join(__dirname, '..'), 'src', name + '.ts');
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  const modules = { three: THREE, ...imports };
  compileFunction(outputText, ['exports', 'require'], { filename })(exports, id => modules[id]);
  return exports;
}
const { SpeedwayTrack } = load('track', { './courseProps': { addCourseProps: () => () => {} } });
SpeedwayTrack.prototype.buildMeshes = () => {};
const physics = load('physics');
const { BodyDamage } = load('bodyDamage');
const {brands}=load('sponsors');
const liveries = load('carMesh', { './sponsors': {brands}, './carPaint': {}, './bodyDamage': { BodyDamage } });
const { AIPackManager } = load('ai', {
  './physics': physics,
  './carMesh': {
    AI_LIVERIES: liveries.AI_LIVERIES,
    createStockCarMesh: () => ({ setCrash() {}, damage: new BodyDamage(), root: new THREE.Group(), brakeLights: { color: new THREE.Color() } }),
  },
});
const {redrock}=load('redrock',{'./canyon':{buildCanyon:()=>()=>{}}});
const track=new SpeedwayTrack(redrock);
const pack=new AIPackManager(new BodyDamage()),player=new physics.PlayerCarPhysics();
const dt=1/120;
// Repeatable free-air pace belongs to the five qualifiers, even after a pass.
function solo(number, seed, gap, mode, start=10) {
  player.resetForRollingStart(track,mode);
  pack.resetForRollingStart(track,seed);
  for(const c of pack.cars)c.s=500;
  const car=pack.cars[liveries.AI_LIVERIES.findIndex(l=>l.number===String(number))];
  Object.assign(car,{s:start,totalDistance:start,speed:94,lateral:0,targetLateral:0,laneTimer:10});
  Object.assign(player,{s:track.wrapS(start-gap),totalDistance:start-gap,speed:88});
  pack.driveRival(dt,car,player,gap,track,11.5);
  return car.speed;
}
for(const mirrored of [false,true]){
  track.setMirror(mirrored);
  for(const mode of ['AT','MT']){
    for(const number of [1,63,57,21,32]){
      const target=solo(number,0,200,mode);
      assert.equal(solo(number,.37,-500,mode),target);
      assert.equal(solo(number,.89,500,mode),target);
    }
    // The shared limiter masks pace variation on the start straight.
    const bend=210;
    assert.notEqual(solo(4,0,200,mode,bend),solo(4,.37,200,mode,bend));
    assert.equal(solo(4,0,200,mode,bend),solo(4,0,-500,mode,bend));
  }
}
// Compare two flying laps without a tow or grid head start. Use a fresh
// field so the solo runs cannot change the traffic tests below.
function paceOrder(mode, mirror) {
  track.setMirror(mirror);
  const field=new AIPackManager(new BodyDamage());
  const ghost=new physics.PlayerCarPhysics();
  ghost.resetForRollingStart(track,mode);
  field.resetForRollingStart(track,0);
  const times=[...field.cars].map(c=>{
    field.cars.splice(0,field.cars.length,c);
    Object.assign(c,{s:0,totalDistance:0,speed:82,lateral:0,targetLateral:0,gear:4});
    let ticks=0;
    while(c.totalDistance<2*track.totalLength){
      assert(++ticks<18000,'Solo rival stalled');
      const limit=Math.min(track.halfWidthAt(c.s),track.halfWidthAt(c.s+c.speed*.5))-2;
      field.driveRival(dt,c,ghost,500,track,limit);
      field.advance(c,track,dt,true);
    }
    return {number:liveries.AI_LIVERIES[c.id].number,ticks};
  });
  return times.sort((a,b)=>a.ticks-b.ticks);
}
for(const mode of ['AT','MT']){
  const order=paceOrder(mode,false);
  assert.deepEqual(order.slice(0,3).map(c=>c.number),['1','21','63']);
  assert(order.slice(0,3).every((c,i)=>c.ticks<order[i+1].ticks));
  assert.deepEqual(paceOrder(mode,true),order);
  console.log(mode,'solo podium',JSON.stringify(order.slice(0,3)));
}
track.setMirror(false);
const clamp=x=>Math.max(-1,Math.min(1,x));
// Line and brake marker in metres, apex and sweeper limits in m/s.
// Keep these controls fixed even when comparing different course tunings.
const {brake:marker,apex:hairpin,exit}=redrock.switchback;
const profiles={
  reference: {line:6,entry:marker,apex:52,limit:83,gear:2},
  smooth: {line:8,entry:marker+10,apex:55,limit:87,gear:2},
  attack: {line:9,entry:marker+30,apex:60,limit:87,gear:3},
  // Brake before the late-entry stress runs and use second at the apex.
  geared: {line:8,entry:marker+5,apex:55,limit:85,gear:2},
  fourth: {line:9,entry:marker+30,apex:60,limit:87,gear:4},
  middle: {line:0,entry:marker,apex:52,limit:83,gear:2},
  flat: {line:6,entry:exit+110,apex:90,limit:100,gear:4}
};
// No traffic or drafting. Only the lateral target changes through the final S.
function exitTicks(mode,mirror,line) {
  track.setMirror(mirror);
  const car=new physics.PlayerCarPhysics();
  car.resetForRollingStart(track,mode,3760*redrock.metresPerUnit);
  Object.assign(car,{gear:4,speed:82,lateral:0,checkpointPassed:true});
  for(let tick=1;tick<=1200;tick++){
    const k=track.sampleAt(car.s+12).curvature;
    const aim=track.sampleAt(car.s+32,true).curvature;
    const steerAxis=clamp(k*106-(car.lateral-line*clamp(aim*200))*.12-car.lateralVel*.036);
    const brake=car.speed>82&&Math.abs(k)>.0056;
    const ev=car.update(dt,{steerAxis,brake,throttle:!brake,selectedGear:4},track,false,0);
    assert(!ev.wallHitIntensity,'Exit line touched the wall');
    if(ev.lapCompleted)return tick;
  }
  assert.fail('Exit did not reach the line');
}
for(const mode of ['AT','MT']){
  const centre=exitTicks(mode,false,0),linked=exitTicks(mode,false,6);
  assert.equal(exitTicks(mode,true,0),centre);
  assert.equal(exitTicks(mode,true,6),linked);
  assert(centre-linked>=9,'Linking both apexes should beat the centre line');
  console.log(mode,'final S seconds saved',(centre-linked)*dt);
}
function run(mode,seed,driver,mirror) {
  track.setMirror(mirror);
  player.resetForRollingStart(track,mode,physics.GRID_DISTANCE);
  pack.resetForRollingStart(track,seed,physics.GRID_DISTANCE);
  for(let i=0;i<600;i++){
    player.update(dt,{throttle:true,selectedGear:4},track,true,0);
    pack.update(dt,track,player,false);
  }
  const {line,entry,apex,limit,gear}=profiles[driver];
  let time=45, contacts=0,walls=0, tick=0,lead=0,previous=-50, retakes=0, near=0, draft=0;
  let samples=0,closePairs=0;
  const spans=[0,0,0,0];
  const ranks=[],fieldSpans=[],position=new Int8Array(39).fill(1),gaps=[],turns=[];
  while(time>0 && player.lap<=4 && tick<38000) {
    const traffic=pack.update(dt,track,player,true);
    // Sample throughout the lap so a spread-out finish cannot hide
    // repeated bunching on the bridge or the switchback exit.
    if(tick%240===0){
      const order=pack.cars.map(c=>c.totalDistance).sort((a,b)=>b-a);
      for(let j=1;j<order.length;j++)if(order[j-1]-order[j]<6)closePairs++;
      for(const [j,start] of [0,9,19,29].entries())spans[j]+=order[start]-order[[9,19,29,38][j]];
      samples++;
    }
    const s=player.s;
    const k=track.sampleAt(s+12).curvature;
    const aim=track.sampleAt(s+32,true).curvature;
    const steerAxis=clamp(k*106-(player.lateral-line*clamp(aim*200))*.12-player.lateralVel*.036);
    const tight=s>=entry && s<exit+10;
    const brake=driver!=='flat' && (tight ? s<hairpin+66&&player.speed>apex : player.speed>limit&&Math.abs(k)>.0056);
    const selectedGear=tight && (s<hairpin || (gear===3 && player.speed<70)) ? gear : 4;
    const ev=player.update(dt,{steerAxis,brake,throttle:!brake,selectedGear},track,false,traffic.draftFactor);
    if(traffic.playerCollisionIntensity>0){if(tick-previous>30) contacts++;previous=tick}
    if(ev.wallHitIntensity)walls++;
    if(ev.checkpointReached)time+=redrock.bonuses[0];
    if(ev.lapCompleted) {
      ranks.push(pack.getPlayerRank(player));
      // Track all 39 rivals in quarters so a lone fast leader cannot mask
      // a clump in the middle or tail of the field.
      const order=pack.cars.map(c=>c.totalDistance).sort((a,b)=>b-a);
      fieldSpans.push([0,9,19,29].map((start,i)=>Math.round(order[start]-order[[9,19,29,38][i]])));
      gaps.push(Math.round(Math.max(...pack.cars.map(c=>c.totalDistance-player.totalDistance))));
      if(player.lap<=4)time+=redrock.bonuses[1];
    }
    if(s<hairpin && player.s>=hairpin)turns.push([Math.round(player.speed*3.6),player.gear]);
    if(!lead&&pack.getPlayerRank(player)===1)lead=(100+Math.floor((player.totalDistance/track.totalLength)*100))/100;
    // Count race distance, not visual proximity across the overpass.
    // Credit a retake only after the rival clears a car length both ways.
    let close=false;
    for(const c of pack.cars) {
      const gap=c.totalDistance-player.totalDistance;
      if(Math.abs(gap)<35)close=true;
      if(gap>5.25 && position[c.id]<0){retakes++;position[c.id]=1}
      if(gap< -5.25)position[c.id]=-1;
    }
    if(close)near++;
    if(player.isDrafting)draft++;
    tick++;time-=dt;
  }
  // Negative gap means the player is ahead. Lead is the lap and fraction
  // first reaching P1, or zero. Each turn records apex km/h and gear.
  const podium=[...pack.cars].sort((a,b)=>b.totalDistance-a.totalDistance).slice(0,3).map(c=>liveries.AI_LIVERIES[c.id].number);
  return {mode,seed,driver,podium,ranks,fieldSpans,meanSpans:spans.map(x=>Math.round(x/samples)),meanClosePairs:+(closePairs/samples).toFixed(2),gaps,lead,walls,contacts,retakes,close:Math.round(near/120),draft:Math.round(draft/120),seconds:+(tick/120).toFixed(2),turns};
}
for (const seed of (process.env.SEEDS||'0').split(',').map(Number)) {
  for(const driver of (process.env.DRIVERS||'reference,smooth,attack,middle,flat,fourth,geared').split(',')) {
    for(const mode of ['AT','MT']) {
      const out=run(mode,seed,driver,false);
      console.log(JSON.stringify(out));
      if(driver==='flat'){
        assert(out.walls>0,'Unbraked hairpin must run wide');
        if(seed===0)assert(out.ranks.length<4,'Repeated wall hits should exhaust the Redrock timer');
        if(process.env.MIRROR)assert.deepEqual(run(mode,seed,driver,true),out);
        continue;
      }
      assert.equal(out.ranks.length,4,'Timed out before the finish');
      assert.equal(out.turns.length,4,'Missed a hairpin');
      // Validate a clean winning line for each gearbox separately from
      // the late-braking profile, which can lose the race to wall contact.
      if(seed===0 && driver===(mode==='AT'?'smooth':'geared')){
        assert.deepEqual(out.podium,['1','21','63'],'Unexpected CPU order in the clean reference race');
        assert.equal(out.walls,0);
        assert(out.lead>=3 && out.lead<5 && out.ranks[3]===1,'Clean run must be competitive late');
      }
      if(driver==='reference' && seed===0){
        assert(out.meanSpans.every(span=>span>285),'A quarter of the field compressed');
        assert(out.meanClosePairs<8,'Too many rivals running within six metres');
      }
      if(driver==='attack' && seed===0){
        assert(out.lead===0 || out.lead>=3,'Early lead on the late-braking line');
        assert(out.ranks[3]<=3,'Fast driver should challenge for the podium');
        assert(out.fieldSpans[0].every(span=>span>=145),'Bunched rivals on lap one');
      }
      if(process.env.MIRROR)assert.deepEqual(run(mode,seed,driver,true),out);
    }
  }
}
