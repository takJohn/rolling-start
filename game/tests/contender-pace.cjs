// Run with node tests/contender-pace.cjs from the game directory.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { compileFunction } = require('node:vm');
const ts = require('typescript');
const THREE = require('three');

// Use the real track spline, gearbox, traffic and collision code. Skip only rendering.
function load(name, imports = {}) {
  const filename = path.join(__dirname, '..', 'src', name + '.ts');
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
// Check the three contenders on real circuits without a tow or player contact.
// Keep their original qualifying slots and the full grid's pace calculation.
const {cairn}=load('cairn',{'./fort':{buildFort:()=>()=>{}}});
const {redrock}=load('redrock',{'./canyon':{buildCanyon:()=>()=>{}}});
const {coast}=load('coast',{'./riviera':{buildRiviera:()=>()=>{}}});
const {harbour}=load('harbour',{'./harbourRamps':load('harbourRamps'),'./harbourScene':{buildHarbour:()=>()=>{}}});
function solo(track,mode,number,gap){
  const pack=new AIPackManager(new BodyDamage()), player=new physics.PlayerCarPhysics();
  pack.resetForRollingStart(track,.17,physics.GRID_DISTANCE);
  player.resetForRollingStart(track,mode,physics.GRID_DISTANCE);
  const dt=1/120;
  for(let i=0;i<120*physics.ROLLING_START_SECONDS;i++){
    player.update(dt,{throttle:true,selectedGear:4},track,true,0);
    pack.update(dt,track,player,false);
  }
  const car=pack.cars.find(c=>liveries.AI_LIVERIES[c.id].number===number);
  pack.cars=[car];
  player.lateral=1000;
  let peak=0,ticks=0;
  while(car.totalDistance<track.totalLength*track.course.laps){
    player.totalDistance=car.totalDistance+gap;
    player.s=track.wrapS(player.totalDistance);
    pack.update(dt,track,player,true);
    assert.equal(pack.tow[car.id],0);
    peak=Math.max(peak,car.speed*3.6);
    assert(++ticks<120*400,'Rival stalled');
  }
  return {peak,ticks};
}
for(const course of [undefined,cairn,redrock,coast,harbour]){
  const track=new SpeedwayTrack(course);
  for(const mode of ['AT','MT']){
    const results=['1','21','63'].map((number,i)=>{
      track.setMirror(false);
      const run=solo(track,mode,number,-400);
      track.setMirror(true);
      assert.deepEqual(solo(track,mode,number,400),run,'Mirror or distant player changed solo pace');
      const target=physics.TOP_KPH[mode]-[0,1.98,.54][i];
      assert(run.peak<=target+1e-6 && run.peak>=target-2,track.course.name+' '+mode+' #'+number+' peak '+run.peak);
      return run;
    });
    assert(results[0].ticks<results[1].ticks && results[1].ticks<results[2].ticks,track.course.name+' '+mode+' solo order');
    console.log(track.course.name,mode,'King / Nova / Cobalt km/h',results.map(r=>r.peak.toFixed(1)).join(' / '));
  }
}

// Fixed entry speed and spacing isolate the limiter from changing traffic.
// Put every driver at the ceiling, then give King a sustained, unobstructed tow.
{
  const road=new SpeedwayTrack(), player=new physics.PlayerCarPhysics();
  const flat={...road.sampleAt(0),curvature:0,bank:0};
  road.sampleAt=()=>flat;
  for(const mode of ['AT','MT']){
    const pack=new AIPackManager(new BodyDamage()),limit=physics.TOP_KPH[mode]/3.6;
    player.resetForRollingStart(road,mode);
    pack.resetForRollingStart(road,.17,physics.GRID_DISTANCE);
    const grid=pack.cars.slice();
    for(const car of grid){
      pack.cars=[car];
      Object.assign(car,{speed:limit,gear:4,s:100,totalDistance:100,lateral:0});
      pack.driveRival(1/120,car,player,400,road,11.5);
      assert(car.speed<=limit,'Unaided acceleration past redline');
    }
    const king=grid.find(c=>liveries.AI_LIVERIES[c.id].number==='1');
    pack.cars=[king];
    Object.assign(player,{speed:limit+7,s:120,totalDistance:120,lateral:0});
    for(let tick=0;tick<360;tick++){
      king.lateral=0;
      pack.driveRival(1/120,king,player,-20,road,11.5);
      assert(king.speed<=limit+physics.draftHeadroom(pack.tow[king.id],4)+1e-8);
    }
    assert(king.speed>limit+1,'Clean tow should increase top speed');
  }
  console.log('Grid speed ceiling and shared draft allowance passed.');
}
