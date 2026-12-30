// Run with node tests/driving.cjs after npm install. No browser or GPU required.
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
const grid = [liveries.PLAYER_LIVERY, ...liveries.AI_LIVERIES];
assert.equal(grid.length,40);
assert.equal(grid.find(car=>car.number==='1').sponsor,'KING');
for(const car of grid) assert(brands[car.sponsor]?.symbol,car.sponsor);
assert.equal(new Set(grid.map(car=>brands[car.sponsor].symbol)).size,grid.length);
for(const key of ['number','sponsor','primary']) assert.equal(new Set(grid.map(c=>c[key])).size,40,key);
const { AIPackManager } = load('ai', {
  './physics': physics,
  './carMesh': {
    AI_LIVERIES: liveries.AI_LIVERIES,
    createStockCarMesh: () => ({ setCrash() {}, damage: new BodyDamage(), root: new THREE.Group(), brakeLights: { color: new THREE.Color() } }),
  },
});
const track = new SpeedwayTrack();
const player = new physics.PlayerCarPhysics();
const damage = new BodyDamage();
// A right rear clip cannot scuff the opposite corner or another panel.
damage.contact(0,1,.85,.83);
let changed=0;
for(let i=0;i<damage.pixels.length;i+=4){
  if(!damage.pixels[i+2])continue;
  changed++;
  assert(i/4>=512*96*3 && (i/4)%512>256);
}
assert(changed>100);
damage.reset();
assert(!damage.pixels.some(Boolean));
const pack = new AIPackManager(damage);
const clean = () => assert.deepEqual(damage.level.toArray(),[0,0,0,0]);
const dt = 1 / 120;
// Measure full-throttle launches without traffic on each starting straight.
{
  const {harbour}=load('harbour',{'./harbourRamps':load('harbourRamps'),'./harbourScene':{buildHarbour:()=>()=>{}}});
  const {coast}=load('coast',{'./riviera':{buildRiviera:()=>()=>{}}});
  const {cairn}=load('cairn',{'./fort':{buildFort:()=>()=>{}}});
  const {redrock}=load('redrock',{'./canyon':{buildCanyon:()=>()=>{}}});
  for (const road of [track, ...[cairn,redrock,coast,harbour].map(c=>new SpeedwayTrack(c))]) {
    for (const mode of ['MT','AT']) for (const gear of [1,2,3,4]) {
      const p = new physics.PlayerCarPhysics();
      p.resetForRollingStart(road,mode,physics.GRID_DISTANCE);
      Object.assign(p,{speed:0,gear,s:0,totalDistance:0});
      p.update(dt,{throttle:true},road,false,0);
      const engaged = mode==='AT' ? 1 : gear;
      assert.equal(p.gear,engaged);
      const target = [0,.87,2,4.5,8][engaged];
      let ticks=1;
      while (p.speed*physics.MPS_TO_MPH<60 && ticks*dt<9) {
        p.update(dt,{throttle:true},road,false,0);
        ticks++;
      }
      assert.equal(p.gear,engaged);
      assert(Math.abs(ticks*dt-target)<=dt,road.course.id+' '+mode+' '+gear+' '+ticks*dt+' vs '+target);
      if (mode==='MT') console.log(road.course.id,gear,(ticks*dt).toFixed(2));
    }
    const p = new physics.PlayerCarPhysics();
    Object.assign(p,{gear:4,speed:65,lateral:12});
    physics.wallContact(p,11,12,12,65,false,dt,road.harbour);
    assert.equal(p.recoveringGear,4);
  }
  console.log('Five-course manual launch, automatic kickdown and impact recovery passed.');
}

{
  const car=pack.cars[26];
  for(const hz of [60,120,240]){
    const sample=direction=>{
      pack.resetForRollingStart(track);
      const trace=[];
      for(let tick=0;tick<5*hz;tick++){
        pack.balanceSlide(car,tick<3*hz ? .31*direction : 0,true,1/hz);
        const angle=car.slip*direction || 0;
        assert(angle>=0 && angle<.47);
        if(tick>=3*hz+hz/10)assert(angle<=trace.at(-1)+1e-6);
        trace.push(angle);
      }
      const held=trace.slice(hz,3*hz);
      const range=(Math.max(...held)-Math.min(...held))*180/Math.PI;
      const release=trace.slice(3*hz).findIndex(a=>a<.03)/hz;
      // Peak-to-peak angle in a steady bend, then time to reach 1.7°.
      assert(range>4.5 && range<6, 'Expected visible, bounded steering corrections');
      assert(release>.75 && release<1, 'Expected a gradual unwind on a clear exit');
      assert.equal(car.slip,0);
      assert.equal(pack.slides[car.id].steer,0);
      return trace;
    };
    assert.deepEqual(sample(1),sample(-1));
  }
  console.log('Controlled slide, gradual release, steering reset and mirror symmetry passed');
}

const formationTicks = physics.ROLLING_START_SECONDS / dt;
assert.equal(formationTicks,600);

// Countdown selections must never affect grid spacing, even on the last tick.
for (const mirrored of [false,true]) {
  track.setMirror(mirrored);
  for (const gear of [1,2,3,4]) {
    player.resetForRollingStart(track,'MT',physics.GRID_DISTANCE);
    const auto = new physics.PlayerCarPhysics();
    auto.resetForRollingStart(track,'AT',physics.GRID_DISTANCE);
    for (let i=0;i<formationTicks;i++) {
      const input = {throttle:true,brake:true,left:true,shiftDownPressed:i===0,
        shiftUpPressed:i===1,selectedGear:i===formationTicks-1?gear:undefined};
      player.update(dt,input,track,true,0);
      auto.update(dt,input,track,true,0);
      assert.equal(player.gear,i===0?2:i===formationTicks-1?gear:3);
      assert.equal(auto.gear,3);
      assert.equal(player.speed,auto.speed);
      assert.equal(player.totalDistance,auto.totalDistance);
      assert.equal(player.lateral,auto.lateral);
    }
    assert.equal(auto.overRev,0);
    const redline = [0,34,54,73,325/3.6][gear];
    assert(Math.abs(player.rpm - Math.min(1,player.speed/redline))<1e-8);
    assert(Math.abs(auto.rpm - auto.speed/73)<1e-8);
    if (gear===1) assert(player.overRev>.85);
    else if (gear===2) assert(player.overRev>.15 && player.overRev<.2);
    else assert.equal(player.overRev,0);
    const rolling = player.speed;
    player.update(dt,{throttle:true},track,false,0);
    assert.equal(player.gear,gear);
    assert.equal(player.speed>rolling,gear>=3);
    assert(!player.isDrifting);
  }
}
track.setMirror(false);
console.log('Manual rolling start, final-tick shifts, formation pace and green flag passed.');

// No tow or banking. Both cars should reach redline at the advertised speed.
const straight = Object.create(track);
const flat = {...track.sampleAt(0), curvature:0, bank:0};
straight.sampleAt = () => flat;
{
  const car=new physics.PlayerCarPhysics();
  const tick=(selectedGear,throttle=true,brake=false)=>car.update(dt,{selectedGear,throttle,brake},straight,false,0);
  for(const gap of [0,6]){
    car.resetForRollingStart(straight,'MT');
    tick(4);
    for(let i=0;i<gap;i++)tick(0);
    assert(tick(2).gearShifted);assert.equal(car.gear,2);assert(car.shiftKick>1.9);
    tick(undefined);assert.equal(car.gear,2);
  }
  const coast=throttle=>{
    car.resetForRollingStart(straight,'MT');car.gear=1;car.rpm=.4;
    for(let i=0;i<60;i++)tick(0,throttle);
    assert(car.neutral);assert.equal(car.shiftCue,'off');assert.equal(car.overRev,0);
    assert(throttle?car.rpm>.95:car.rpm<.22);assert(car.speed>55&&car.speed<62);
    return car.speed;
  };
  assert.equal(coast(true),coast(false));
  const speed=car.speed;tick(0,true,true);assert(car.speed<speed);
  car.speed=0;tick(0);assert.equal(car.speed,0);
  tick(-1);assert(car.reversing);tick(0);assert(car.neutral&&!car.reversing);
  car.resetForRollingStart(straight,'AT');tick(0);assert(!car.neutral);
  console.log('Direct 4→2, neutral gates, throttle isolation, free revs, braking and reverse passed.');
}
// Equal-speed setups isolate racing choices from qualifying pace and grid position.
{
  assert.equal(new Set(pack.cars.map(c=>[c.attack,c.defence].join('/'))).size,39);
  const rival = number => pack.cars[liveries.AI_LIVERIES.findIndex(l=>l.number===number)];
  function setup(number) {
    pack.resetForRollingStart(track);
    player.resetForRollingStart(track,'MT');
    for(const c of pack.cars) c.s=700;
    return Object.assign(rival(number), {s:100,totalDistance:100,lateral:0,targetLateral:0,
      laneTimer:3,speed:80,defendTime:-2});
  }
  // With room to accelerate, both engines must deliver the same pull.
  // Start in gear to exclude driver-specific shift timing and torque dips.
  for (const mode of ['AT','MT']) {
    for (const [gear,speed] of [[1,18],[2,38],[3,60],[4,72],[4,80],[4,85]]) {
      const cpu=setup('1');
      player.resetForRollingStart(straight,mode);
      Object.assign(cpu,{gear,speed});
      Object.assign(player,{gear,speed});
      pack.driveRival(dt,cpu,player,300,straight,11.5);
      player.update(dt,{throttle:true},straight,false,0);
      assert(player.speed>speed && Math.abs(cpu.speed-player.speed)<1e-8,
        mode+' at '+speed+' m/s: '+cpu.speed+' vs '+player.speed);
    }
  }
  console.log('Matched full-throttle engine pull in all four gears.');
  function pass(number) {
    const c=setup(number);
    Object.assign(rival('7'), {s:114,totalDistance:114,lateral:0,speed:78});
    pack.driveRival(dt,c,player,100,straight,11.5);
    return Math.abs(c.lateral);
  }
  assert(pass('99')>pass('5'), 'Nitro initiates a pass earlier than Polar');
  for(const direction of [-1,1]) {
    const bend={direction,totalLength:track.totalLength,sampleAt:()=>({curvature:direction*.008})};
    const car=setup('26');
    Object.assign(player,{totalDistance:78,lateral:0,speed:85});
    pack.driveRival(dt,car,player,22,bend,11.5);
    assert(car.defendTime>0 && car.defendLine*direction>0,'Steel covers the inside');
    const line=car.defendLine;
    player.lateral=direction*4;
    pack.driveRival(dt,car,player,22,bend,11.5);
    assert.equal(car.defendLine,line,'Do not follow a feint');
    for(const [number,gap,speed] of [['26',6,85],['26',14,96],['26',22,77],['99',22,85]]) {
      const c=setup(number);
      Object.assign(player,{totalDistance:100-gap,lateral:0,speed});
      pack.driveRival(dt,c,player,gap,bend,11.5);
      assert(c.defendTime<=0,'Avoid late or unnecessary defensive moves');
    }
    const defender=setup('1');
    Object.assign(rival('7'),{s:78,totalDistance:78,lateral:0,speed:85});
    pack.driveRival(dt,defender,player,200,bend,11.5);
    assert(defender.defendTime>0,'King defends against another AI car too');
    pack.resetForRollingStart(track);
    assert.equal(defender.defendTime,0);
  }
  console.log('Individual racecraft, passing and defensive lines passed.');
}
// Compare fixed shift points from rest to 288 km/h, with no slipstream.
function sprint(target) {
  const car = new physics.PlayerCarPhysics();
  car.resetForRollingStart(straight,'MT');
  car.gear = 1;
  car.speed = 0;
  car.rpm = .16;
  for (let tick=0; tick<1200; tick++) {
    car.update(dt, {throttle:true, shiftUpPressed:car.gear<4 && car.rpm*9000>=target}, straight,false,0);
    if (car.speed>=80) return tick;
  }
  assert.fail('Sprint failed to reach fourth');
}
for (const limit of [34,54,73]) {
  const car = new physics.PlayerCarPhysics();
  car.resetForRollingStart(straight,'MT');
  car.gear = [0,34,54,73].indexOf(limit);
  car.gasAmount = 1;
  for (const [rpm,cue] of [[8200,'off'],[8300,'soon'],[8500,'ready'],[8800,'ready'],[8890,'late'],[9000,'limit']]) {
    car.rpm = rpm/9000;
    car.speed = limit*car.rpm;
    assert.equal(car.shiftCue,cue);
  }
  car.isDrifting=true;
  assert.equal(car.shiftCue,'off');
  assert.equal(car.intakeRise,0);
  car.isDrifting=false;
  car.transmission='AT';
  assert.equal(car.shiftCue,'off');
}
for (const [gear,limit] of [[1,34],[2,54],[3,73]]) {
  function shift(rpm, input={}, formation=false, drift=false, mode='MT') {
    const car = new physics.PlayerCarPhysics();
    car.resetForRollingStart(straight,mode);
    Object.assign(car,{gear,speed:limit*rpm/9000,isDrifting:drift});
    const controls = {throttle:true,selectedGear:gear+1,...input};
    const first = car.update(dt,controls,straight,formation,0);
    assert.equal(car.update(dt,controls,straight,formation,0).perfectShift,false);
    return first.perfectShift;
  }
  for (const rpm of [8499,8500,8650,8800,8801,9000])
    assert.equal(shift(rpm),rpm>=8500 && rpm<=8800);
  assert(!shift(8650,{throttle:false}) && !shift(8650,{brake:true}));
  assert(!shift(8650,{},true) && !shift(8650,{},false,true));
  assert(!shift(8650,{},false,false,'AT'));
  assert(!shift(8650,{selectedGear:gear-1}) && !shift(8650,{selectedGear:gear+2}));
}
const quickest = sprint(8700);
assert(quickest<sprint(7800) && quickest<sprint(8850) && quickest<sprint(9000));
console.log('Manual shift window, limiter, cue suppression and acceleration passed.');
for(const [mode,kph] of [['AT',315],['MT',325]]){
  const car = new physics.PlayerCarPhysics();
  car.resetForRollingStart(straight,mode);
  for(let i=0;i<720;i++) car.update(dt,{throttle:true,selectedGear:4},straight,false,0);
  assert.equal(car.gear,4);
  assert(Math.abs(car.speed*3.6-kph)<.01 && car.rpm>.999);
  console.log(mode,'solo km/h',car.speed*3.6);
}

// Same road speed, different downshifts. Check audio inputs and engine braking.
const shifts = [1,2,3,4].map(selectedGear => {
  const car = new physics.PlayerCarPhysics();
  car.resetForRollingStart(straight,'MT');
  car.gear = 4;
  car.speed = 325/3.6;
  car.update(dt,{selectedGear,throttle:true},straight,false,0);
  const peak = car.overRev;
  for(let i=1;i<120;i++)car.update(dt,{throttle:true},straight,false,0);
  return {peak, speed:car.speed, excess:car.overRev};
});
for(let i=0;i<3;i++){
  assert(shifts[i].peak > shifts[i+1].peak);
  assert(shifts[i].speed < shifts[i+1].speed);
  assert(shifts[i].excess < shifts[i].peak);
}
console.log('Top-speed downshifts and falling over-rev passed.');

for (const hz of [30, 60, 120, 240]) {
  const drive = (input, ticks = 1) => {
    for (let i = 0; i < ticks; i++) player.update(1 / hz, input, track, false, 0);
  };
  player.resetForRollingStart(track, 'AT');
  drive({ brake: true });
  drive({ throttle: true, left: true }, hz / 10);
  assert(player.isDrifting, 'Brake tap before turn-in should start a slide');
  drive({ throttle: true }, hz * 0.35);
  assert(!player.isDrifting, 'Releasing steering should catch the slide');
  drive({ throttle: true, brake: true }, hz * 2);
  assert.equal(player.speed, 0, 'Braking wins when both pedals are held');
  player.resetForRollingStart(track, 'MT');
  drive({ shiftUpPressed: true });
  assert.equal(player.gear, 4);
  drive({ left: true }, hz / 10);
  drive({ left: true, shiftDownPressed: true });
  assert.equal(player.gear, 3);
  assert(!player.isDrifting, 'Downshifting in a turn should retain grip');
  drive({ left: true, brakeAmount: .12 });
  assert(player.isDrifting, 'A light brake squeeze releases the rear');
}

// The airflow and audio cue share the effective tow, including its fade on exit.
{
  const car = new physics.PlayerCarPhysics();
  car.resetForRollingStart(straight,'MT');
  Object.assign(car,{speed:30,gear:4});
  const run = (ticks, tow) => {
    for(let i=0;i<ticks;i++) car.update(dt,{throttle:true},straight,false,tow);
  };
  run(12,1);
  assert.equal(car.draftStrength,0,'No tow at low speed');
  car.speed=83;
  run(1,1);
  assert.equal(car.draftStrength,0,'Ignore a single tick of overlap');
  run(119,1);
  assert(car.draftStrength>.99);
  run(30,0);
  assert(car.draftStrength>.4 && car.draftStrength<.7,'Fade as the driver pulls out to pass');
  run(120,0);
  assert.equal(car.draftStrength,0);
}

// Direct bumper contacts isolate impact velocity from AI throttle and drafting.
for(const hz of [30,60,120,240]){
  for(const [front,back] of [[0,90],[30,80],[65,75],[70,70],[80,60]]){
    player.resetForRollingStart(track,'AT');
    pack.resetForRollingStart(track);
    const car=pack.cars[0];
    const gap=-5+Math.max(.05,(back-front)*.95/hz);
    Object.assign(player,{speed:front,lateral:0,s:1,totalDistance:1});
    Object.assign(car,{speed:back,lateral:0,s:track.wrapS(1+gap),totalDistance:1+gap});
    const hit=()=>pack.resolveContact(player,car,gap,track,12,1/hz);
    const intensity = hit();
    assert(!player.crash.active && !car.crash.active,'Rear shunts stay grounded');
    assert.equal(intensity > 0, back > front, 'Only a closing bumper should trigger impact feedback');
    if(back>front) {
      assert(damage.level.w>0 && car.visual.damage.level.z>0);
      assert.equal(pack.cars[1].visual.damage.level.length(),0);
    } else clean();
    const expected=front+.54*Math.max(0,back-front);
    assert(Math.abs(player.speed-expected)<1e-6);
    assert(Math.abs(player.speed+car.speed-front-back)<1e-6);
    assert.equal(player.totalDistance,1);
    assert.equal(hit(),0);
    assert.equal(player.speed,expected);
  }
}
console.log('Rear impacts transfer momentum once and separating cars receive no push.');

// Single-rival probes across the finish line while the rest of the field is behind us.
function encounter(gap, offset, yaw = 0, lateralSpeed = 0, speed = 82) {
  player.resetForRollingStart(track, 'AT');
  pack.resetForRollingStart(track);
  // Keep the other 38 cars clear of the stripe regardless of grid spacing.
  for (const other of pack.cars.slice(1)) {
    other.totalDistance = -100 - other.id * 10;
    other.s = track.wrapS(other.totalDistance);
  }
  player.totalDistance = -3;
  player.s = track.wrapS(player.totalDistance);
  player.speed = speed;
  player.lateral = 0;
  player.driftAngle = yaw;
  player.lateralVel = lateralSpeed;
  const car = pack.cars[0];
  car.totalDistance = player.totalDistance + gap;
  car.s = track.wrapS(car.totalDistance);
  car.lateral = car.targetLateral = offset;
  car.speed = 70;
  return pack.update(dt, track, player, true);
}
assert.equal(encounter(4.9,0,0,0,60).playerCollisionIntensity,0,'No hit when the leader is pulling away');
assert(encounter(-4.9,0,0,0,35).playerCollisionIntensity>0);
assert(player.speed>52 && player.speed<55 && pack.cars[0].speed<player.speed);
const pushedSpeed=player.speed;
player.update(dt,{throttle:true},track,false,0);
assert(player.speed>=pushedSpeed,'The push must survive the next drivetrain step');
assert(encounter(12, 0).draftFactor > 0.8, 'Tow extends across the start stripe');
clean();
assert.equal(encounter(12, 5).draftFactor, 0);
assert.equal(encounter(30,5).draftTarget,0,'Reachable draft across the stripe');
assert.equal(encounter(30,0).draftTarget,-1,'Already in the wake');
assert.equal(encounter(30,5,0,0,69).draftTarget,-1,'Rival pulling away');
assert.equal(encounter(20,5).draftTarget,-1,'Too little time to tuck in');
assert.equal(encounter(41,5).draftTarget,-1,'Too far ahead');
assert.equal(encounter(30,10).draftTarget,-1,'Too far across the road');
assert(encounter(4.9, 0).playerCollisionIntensity > 0);
assert(player.speed < 82 && pack.cars[0].speed > 70, 'Rear contact transfers momentum');
assert.equal(encounter(-3, 2.8).playerCollisionIntensity, 0);
assert(encounter(-3, 2.8, 0.5).playerCollisionIntensity > 0, 'Catch a swinging rear quarter');
assert.equal(pack.update(dt, track, player, true).playerCollisionIntensity, 0);
assert.equal(encounter(1, 2.4, 0, -20).playerCollisionIntensity, 0, 'A near miss is safe when moving away');
clean();
assert(encounter(1, 2.4, 0, 20).playerCollisionIntensity > 0, 'Sweep a fast lateral crossing');

assert(damage.level.y>0 && pack.cars[0].visual.damage.level.x>0);
assert.equal(damage.level.x+damage.level.z+damage.level.w,0);
pack.resetForRollingStart(track);
clean();
assert(pack.cars.every(c=>c.visual.damage.level.length()===0));
console.log('Cosmetic contact, near miss, drafting, side selection and reset passed.');

// High closing speed and actual wall-normal velocity gate airborne crashes.
assert(encounter(4.9,0,0,0,90).playerCollisionIntensity>0);
assert(!player.crash.active, 'Ordinary contact must stay grounded');
// Cover both former launch paths, including a stopped rival.
for(const mode of ['AT','MT'])for(const hz of [30,60,120,240]){
  for(const front of [59,42,34,14,0])for(const offset of [-.4,0,.4]){
    player.resetForRollingStart(straight,mode);
    pack.resetForRollingStart(straight);
    const car=pack.cars[0];
    Object.assign(player,{s:100,totalDistance:100,speed:89,lateral:0});
    Object.assign(car,{s:104.9,totalDistance:104.9,speed:front,lateral:offset});
    assert(pack.resolveContact(player,car,4.9,straight,12,1/hz)>0);
    assert(!player.crash.active && !car.crash.active && !player.spinning);
    assert(player.speed<89 && car.speed>front && car.speed>player.speed);
    assert(Math.abs(player.speed+car.speed-89-front)<1e-6);
    assert(damage.level.z>0 && car.visual.damage.level.w>0);
  }
}
for (const hz of [30,60,120,240]) {
  for(const side of [-1,1]){
    const crash=new physics.Rollover();
    assert(!crash.launch(89,26,side));
    assert(crash.launch(72,26,side),'Steeper impact at the same lateral speed');
    player.resetForRollingStart(straight,'AT');
    Object.assign(player,{s:100,gear:4,speed:89,lateral:side*13.5,lateralVel:side*34,
      driftAngle:side*.6,isDrifting:true,rearSlip:.9});
    const scrape=player.update(1/hz,{throttle:true},straight,false,0);
    assert(scrape.wallHitIntensity>0 && !player.crash.active && player.speed<89);
  }
  // An outside-wall washout is not a ramp. Cover both slide directions,
  // full steering away from the rail and the automatic downshift on recovery.
  for(const mode of ['AT','MT'])for(const side of [-1,1])for(const yaw of [0,.55,-.55]){
    player.resetForRollingStart(straight,mode);
    Object.assign(player,{s:100,gear:4,speed:80,lateral:side*(14.45-2.2*Math.abs(Math.sin(yaw))),
      lateralVel:side*64,driftAngle:side*yaw,isDrifting:yaw!==0,rearSlip:yaw ? .9 : 0,steerInput:-side});
    const hit=player.update(1/hz,{throttle:true,steerAxis:-side},straight,false,0);
    assert(hit.wallHitIntensity>0 && !player.crash.active && player.speed<41,'hard side strike must scrub speed on the ground');
    const after=player.speed;
    for(let j=0;j<Math.floor(.15*hz);j++)player.update(1/hz,{throttle:true},straight,false,0);
    assert(!player.crash.active && player.speed>after && player.speed<after+4,'responsive but limited power recovery');
    assert(physics.recoveryGrip(player.wallScrub)>.6 && physics.recoveryGrip(player.wallScrub)<1);
    player.resetForRollingStart(straight,mode);
    assert.equal(player.wallScrub,0);
  }
  for(const [speed,sideSpeed,launch] of [[89,6,false],[54,38,false],[89,20,false],[89,26,false],[89,38,true]]) {
    player.resetForRollingStart(straight,'AT');
    Object.assign(player,{s:100,gear:4,speed,lateral:14.455,lateralVel:sideSpeed,steerInput:1});
    const hit=player.update(1/hz,{right:true,throttle:true},straight,false,0);
    assert(hit.wallHitIntensity>0);
    assert.equal(player.crash.flying,launch);
    if(!launch)continue;
    let apex=0,landings=0;
    let contacts=0,landingSpeed=0;
    const peaks=[0,0,0];
    for(let i=0;i<2.5*hz;i++){
      player.update(1/hz,{throttle:true},straight,false,0);
      apex=Math.max(apex,player.crash.height);
      if(player.crash.landed){landings++;landingSpeed=player.speed;}
      if(player.crash.touch) contacts++;
      if(contacts)peaks[contacts-1]=Math.max(peaks[contacts-1],player.crash.height);
      assert(player.crash.height>=0 && Math.abs(player.lateral)<track.wallOffset);
    }
    assert(contacts===3 && peaks[0]>.4 && peaks[1]>.12 && peaks[2]>.03);
    assert(landingSpeed>40 && landingSpeed<50);
    assert(apex>2.5 && apex<4.6 && landings===1 && !player.crash.active);
  }
}
// A faster follower can transfer momentum during the first rebound.
player.resetForRollingStart(straight,'AT');
pack.resetForRollingStart(track);
Object.assign(player,{s:100,speed:55,lateral:0});
assert(player.crash.launch(89,38,1));
player.crash.time=player.crash.duration+.10;
Object.assign(pack.cars[0],{s:95.1,speed:80,lateral:0});
pack.resolveContact(player,pack.cars[0],-4.9,straight,12,dt);
assert(player.speed>68 && player.crash.active);
player.update(dt,{throttle:true},straight,false,0);
assert(player.speed>68);
console.log('Wall glances, major impacts, airborne recovery and landing passed.');

function race(mode, transmission = 'AT', technique = 'catch', seed=0) {
  pack.resetForRollingStart(track,seed,physics.GRID_DISTANCE);
  let incidents=0;
  player.resetForRollingStart(track, transmission, physics.GRID_DISTANCE);
  for (let step = 0; step < formationTicks; step++) {
    player.update(dt, {}, track, true, 0);
    pack.update(dt, track, player, false);
  }
  assert(Math.abs(player.totalDistance) < 0.05, 'Start stripe at GO');
  assert.equal(pack.getPlayerRank(player), 40);
  const ranks = [];
  let firstPodium = null;
  let turnTick = -500;
  let input, tick = 0, timer = 45, checks = 0, walls = 0, slides = 0, draft = 0;
  while (timer > 0 && player.lap <= player.totalLaps) {
    // Choose the entry at 5 Hz. Run the timed shift and steering sequence below.
    if (tick % 24 === 0) {
      const { isDrifting, s } = player;
      const lateral = player.lateral * track.direction;
      const bend = (s > 1170 && s < 1430);
      input = { throttle: true };
      if (mode === 'inside' || mode === 'managed' || mode === 'slide') {
        input.left = lateral > -7 || (isDrifting && lateral > -9 && bend);
        input.right = lateral < -10;
        input.brake = mode === 'slide' && !isDrifting && lateral > -5 && bend;
        // Use the same inside line, lifting before turn-in and powering out.
        if (mode === 'managed' && (s > 1040 && s < 1460)) {
          input.throttle = player.speed * physics.MPS_TO_MPH < 170;
        }
      } else if (mode === 'wall') {
        input.right = true;
      }
    }
    if (mode === 'slide') {
      if (tick % 24 === 0 && input.brake && tick - turnTick > 340) turnTick = tick;
      const elapsed = tick - turnTick;
      if (elapsed < 320) input.brake = elapsed < 12;
      input.shiftDownPressed = transmission === 'MT' && technique !== 'fourth' && elapsed === 0;
      // Hold the slide for 1.2 s before tracking the exit.
      if (elapsed < 144) {
        input.right = technique !== 'held' && elapsed >= 84 && elapsed < 96;
        input.left = !input.right;
      } else if (elapsed < 320) {
        const axis = track.direction * (125 * track.sampleAt(player.s + 15).curvature - .09 * (player.lateral + .2 * player.lateralVel));
        input.left = axis < -.28;
        input.right = axis > .28;
      }
    }
    input.shiftUpPressed = tick - turnTick >= 42 && transmission === 'MT' && player.gear === 3 && player.speed > 69;
    const traffic = pack.update(dt, track, player, true);
    const controls = track.direction === 1 ? input : {...input, left:input.right, right:input.left};
    const event = player.update(dt, controls, track, false, traffic.draftFactor);
    if(pack.wallStrike){
      incidents++;
      assert(!pack.wallStrike.crash.flying,'A shallow AI sideswipe should stay grounded');
    }
    tick++;
    timer -= dt;
    if (firstPodium === null && tick % 12 === 0 && pack.getPlayerRank(player) <= 3) firstPodium = tick * dt;
    if (tick === 60) assert.equal(player.gear, 4, 'Reach fourth gear from a rolling start');
    if (player.isDrifting) slides++;
    if (player.isDrafting) draft++;
    if (event.wallHitIntensity) walls++;
    if (event.checkpointReached) {
      checks++;
      timer += 12;
    }
    if (event.lapCompleted) {
      ranks.push(pack.getPlayerRank(player));
      if (player.lap <= player.totalLaps) timer += 15;
    }
    assert(Number.isFinite(player.speed) && player.speed >= 0 && player.speed <= 98);
    assert(Math.abs(player.lateral) < track.wallOffset);
  }
  assert.equal(checks, 8);
  assert.equal(ranks.length, 8);
  assert(draft > 0, 'Catch the slipstream');
  return { mode, technique, transmission, ranks, walls, slides, incidents, firstPodium, seconds: tick * dt };
}

// Contact timing changes which attempted passes actually connect.
const incidents = [.02,.06,.08].map(seed=>race('slide','MT','catch',seed).incidents);
assert(incidents.some(n=>n===1) && incidents.every(n=>n<=1));
assert.equal(race('slide','MT','catch',.8).incidents,0);
const pedal = race('throttle');
const wall = race('wall');
const inside = race('inside', 'MT');
const managed = race('managed', 'MT');
const slide = race('slide');
const manualSlide = race('slide', 'MT');
const fourth = race('slide', 'MT', 'fourth');
const held = race('slide', 'MT', 'held');
const autoHeld = race('slide', 'AT', 'held');
// With the stronger wall penalty the fourth-gear run can miss the podium.
assert(fourth.seconds > manualSlide.seconds + 1 && manualSlide.firstPodium !== null &&
  (fourth.firstPodium === null ? fourth.ranks.every(rank=>rank>3) && fourth.walls>0 :
    fourth.firstPodium > manualSlide.firstPodium + 10), 'A timed downshift should pass the leaders sooner');
assert(held.seconds > manualSlide.seconds + .5 && autoHeld.seconds > slide.seconds + .5);
assert.equal(pedal.ranks[7], 40);
assert.equal(wall.ranks[7], 40);
assert(wall.walls > 0 && wall.walls < 5, 'One prolonged scrape should not repeatedly trigger impacts');
// Grounded scrapes change encounters with traffic. The inside run now misses the rail once.
assert(inside.walls >= 7 && inside.slides === 0 && inside.ranks[7] > 1, 'A flat-out inside line runs out of grip');
assert(managed.walls === 0 && managed.slides === 0 && managed.ranks[7] > 1 && managed.ranks[7] <= 20,
  'Lifting before the bends should allow a clean top-half finish');
assert(Math.abs(slide.firstPodium - manualSlide.firstPodium) < 5, `Expected podium times within 5 s. AT ${slide.firstPodium} s, MT ${manualSlide.firstPodium} s`);
for (const winner of [slide, manualSlide]) {
  assert(winner.firstPodium >= 90 && winner.firstPodium < 100, 'Reach the podium on lap six of the reference drive');
  assert.equal(winner.ranks[7], 1);
  assert(winner.ranks[4] >= 4 && winner.ranks[4] <= 6 && winner.ranks[5] <= 3 && new Set(winner.ranks.slice(2)).size >= 4,
    'The reference drive should pass the front runners over several laps');
  assert(winner.ranks.slice(0,5).every(rank=>rank>1) && winner.slides > 120 && winner.walls === 0);
  assert(winner.seconds < Math.min(inside.seconds, managed.seconds), 'A well timed slide beats grip driving');
}
assert.deepEqual(race('slide'), slide, 'Restarting should reproduce the same race');
console.table([pedal, wall, inside, managed, slide, manualSlide, fourth, held, autoHeld].map(r => ({
  mode: r.mode === 'slide' ? r.technique : r.mode, gearbox: r.transmission, seconds: r.seconds.toFixed(2), walls: r.walls, positions: r.ranks.join(' / '),
})));

// Run the same eight-lap races using opposite steering, including the grid and all 39 rivals.
const baseline = track.sampleAt(1250);
const shade = track.skyLight(1250,6);
track.setMirror(true);
const reflected = track.sampleAt(1250);
assert.equal(track.skyLight(1250,-6),shade);
assert.equal(reflected.curvature,-baseline.curvature);
assert.equal(reflected.bank,-baseline.bank);
assert.equal(reflected.pos.x,-baseline.pos.x);
assert(reflected.right.clone().cross(reflected.tangent).dot(reflected.up)>.9999);
for(const original of [slide,manualSlide,inside,managed,held,autoHeld]) {
  const result = race(original.mode,original.transmission,original.technique);
  assert.deepEqual(result,original);
}
for (const mode of ['AT','MT']) {
  const ranks = [];
  for (const seed of [.02,.21,.53,.8]) {
    track.setMirror(false);
    const original = race('slide',mode,'catch',seed);
    track.setMirror(true);
    assert.deepEqual(race('slide',mode,'catch',seed),original);
    ranks.push(original.ranks[7]);
  }
  console.log(mode, 'finishing positions with varied traffic',ranks);
}
track.setMirror(false);
assert.deepEqual(track.sampleAt(1250),baseline);
console.log('Mirror races matched original times, positions, slides and wall hits.');

// The finish camera must never slow the race clock, the winner or the field.
const finishHint = {replaceChildren(...items){ this.items=items; }};
global.document = {
  createElement:tagName=>({tagName}),
  getElementById:()=>({querySelector:selector=>selector==='small'?finishHint:{},classList:{remove(){}}})
};
const {FinishSequence}=load('finish', { './buttons': load('buttons') });
const finish=new FinishSequence();
player.resetForRollingStart(track,'MT');
player.lateral=0; player.speed=90; player.s=0; player.totalDistance=track.totalLength*8; player.rpm=.96;
pack.resetForRollingStart(track);
const starters=pack.cars.map(c=>{c.speed=82+c.id*.3;return c.totalDistance;});
const start=player.totalDistance;
finish.start(player,'1st',false,false,true);
assert.equal(finishHint.items[0].textContent,'ENTER');
for(let i=0;i<720;i++){
  pack.updateRunout(dt,track,player);
  const step=finish.advance(dt,player,track);
  assert.equal(step,dt);

}
assert.equal(player.rpm,.96);
assert(Math.abs(player.totalDistance-start-540)<.001);
for(const car of pack.cars)assert(Math.abs(car.totalDistance-starters[car.id]-6*(82+car.id*.3))<.001);
console.log('Full-speed finish passed for all 40 cars.');

// Finish order is decided at the stripe. The winner travels one extra
// circuit without changing lap count. Everyone else gets the short sequence.
for (const mirror of [false,true]) for (const won of [false,true]) {
  track.setMirror(mirror);
  const car = new physics.PlayerCarPhysics();
  car.resetForRollingStart(track,'AT');
  Object.assign(car,{s:0,totalDistance:8*track.totalLength,lap:9,speed:85,lateral:mirror?12:-12});
  car.impactSpin(1);
  const lens = new THREE.PerspectiveCamera(60,16/9,.3,1800);
  finish.start(car,won?'1ST PLACE':'2ND PLACE',false,false,won);
  assert(!finish.complete && !finish.shouldFade);
  let fades=0;
  for(let i=0; i<3600 && !finish.complete; i++) {
    const wasFading=finish.shouldFade;
    if (won && i===480) car.speed=75;
    finish.advance(dt,car,track);
    if(!wasFading && finish.shouldFade) fades++;
    if (i%8===0) {
      finish.frame(lens,car,track,[{s:track.wrapS(car.s-2), lateral:car.lateral+track.direction*3}]);
      lens.updateMatrixWorld();
      const centre=car.worldPos.clone().addScaledVector(track.sampleAt(car.s).up,.8).project(lens);
      assert(Math.abs(centre.x)<.85 && Math.abs(centre.y)<.85 && Math.abs(centre.z)<1);
    }
  }
  assert(finish.complete && fades===1);
  assert(!car.spinning && Math.abs(car.bodyYaw)<.001);
  assert.equal(car.lap,9);
  if (won) assert(Math.abs(car.totalDistance-9*track.totalLength)<1);
  else assert(Math.abs(finish.time-5.4)<.01);
}
track.setMirror(false);
console.log('Victory lap distance, short finish, spinning recovery and mirrored cameras passed.');

// Faster cars used to drive through slower ones during both the pan and results.
for (const hz of [30, 60, 120, 240]) {
  pack.resetForRollingStart(track);
  player.resetForRollingStart(track,'MT');
  const [front, rear, tail, alongside] = pack.cars;
  function place(car, s, speed, lateral=0) {
    car.totalDistance = s;
    car.s = track.wrapS(s);
    car.speed = speed;
    car.lateral = lateral;
  }
  place(player,track.totalLength*8,96);
  place(front,24,68);
  place(rear,-11,97);
  place(tail,-19,98);
  place(alongside,-12,93,7);
  finish.start(player,'2nd',false);
  for(let i=0;i<12*hz;i++){
    pack.updateRunout(1/hz,track,player);
    finish.advance(1/hz,player,track);
    const pos=player.totalDistance-track.totalLength*8;
    assert(front.totalDistance-pos>6 && pos-rear.totalDistance>6 &&
      rear.totalDistance-tail.totalDistance>6,'Keep bumper clearance across the line');
    assert(player.speed>=68);
  }
  assert(alongside.totalDistance>front.totalDistance,'Allow a clear outside pass');
}
console.log('Finish traffic, lapped cars and results-screen spacing passed.');

const {Commentary}=load('commentary');
const booth=new Commentary();
const call=(t,rank)=>booth.update(t,rank,false);
assert.equal(call(5,14),'');
assert.equal(call(5.5,14),'');
assert.equal(call(6,13),'');
assert.equal(call(6.5,13),'');
assert.equal(call(12,1),'');
assert.match(call(12.5,1),/lead/);
assert.equal(call(22,1),'');
assert.equal(booth.finish(false,1),'victory');
assert.match(booth.lap(5,8,70,2),/Halfway/);
assert.match(booth.lap(7,8,104,2),/Two laps/);
assert.match(booth.lap(8,8,122,2),/Final lap/);

const raceState = {lap: 2, totalLaps: 8, metresToLine: 800, timeLeft: 40,
  checkpointReached: false, lapCompleted: false};
function raceCalls() {
  const director = new Commentary();
  return (t, rank, state = {}) => director.update(t, rank, !!state.contact, {...raceState, ...state});
}
// Only the first confirmed lead is announced each race.
// Starting or restarting a race creates a fresh commentary director.
for(const totalLaps of [8,6,4]){
  for(let start=0;start<2;start++){
    const director=new Commentary();
    const say=(t,rank,lap=1)=>director.update(t,rank,false,{...raceState,totalLaps,lap});
    say(10,1);
    assert.equal(say(10.5,1),'And you take the lead!');
    say(18,2);
    say(19,2);
    say(52,1,2);
    assert.equal(say(52.5,1,2),'','No second lead call on a retake');
    assert.equal(say(60,1,2),'','No repeated call while holding first');
  }
}
const passing = raceCalls();
passing(0, 40);
assert.equal(passing(5, 10), '');
assert.equal(passing(5.2, 40), '');
assert.equal(passing(6, 40), '', 'Ignore a momentary gain');
passing(7, 10);
assert.equal(passing(7.5, 10), 'Into the top ten!');
passing(20, 11);
passing(21, 11);
passing(22, 10);
assert.equal(passing(23, 10), '', 'No recycled praise for reclaiming a place');
assert.equal(passing(24, 10, {checkpointReached: true, timeLeft: 9}), '');
assert.equal(passing(25, 10, {checkpointReached: true, timeLeft: 9}), '');

const closeRace=raceCalls();
assert.equal(closeRace(112,2,{lap:8,metresToLine:300,leadGap:4}),'closing');
assert.equal(closeRace(112.1,2,{lap:8,metresToLine:290,leadGap:4}),'');
const drifting = raceCalls();
drifting(5, 40, {angle: .6, contact: true});
drifting(7, 40, {angle: .7});
assert.equal(drifting(8, 40), '', 'Contact spoils the entire slide');
drifting(9, 40, {angle: .6});
assert.equal(drifting(10, 40, {timeLeft: 2}), '', 'Leave space for the timeout');

const closing = raceCalls();
closing(100, 4, {lap: 7, metresToLine: 200});
assert.equal(closing(100.5, 4, {lap: 7, metresToLine: 150}), '');
assert.equal(closing(102, 3, {lap: 8, lapCompleted: true}), 'Final lap!');
assert.equal(closing(103, 1, {lap: 8}), '');
assert.equal(closing(103.5, 1, {lap: 8}), '', 'Let the lap call finish');
assert.equal(closing(105.5, 1, {lap: 8}), 'And you take the lead!');
assert.equal(closing(106, 1, {lap: 8}), '');
assert.equal(closing(119, 1, {lap: 9, lapCompleted: true}), '');

const lostLead = raceCalls();
lostLead(50, 3, {lap: 8, lapCompleted: true});
lostLead(51, 1);
lostLead(51.5, 1);
lostLead(52, 2);
assert.equal(lostLead(53.6, 2), '', 'Never announce a lead that was lost');
const atFlag = raceCalls();
atFlag(8, 1, {lap: 8, metresToLine: 200});
assert.equal(atFlag(8.5, 1, {lap: 8, metresToLine: 150}), 'And you take the lead!');
const atLap = raceCalls();
atLap(80, 1, {lap: 7, metresToLine: 180});
assert.equal(atLap(80.5, 1, {lap: 7, metresToLine: 140}), '');
assert.equal(atLap(82, 1, {lap: 8, lapCompleted: true}), 'Final lap!');
assert.equal(atLap(85.6, 1, {lap: 8}), 'And you take the lead!');
const delayed = raceCalls();
delayed(50, 2, {lap: 8, lapCompleted: true});
delayed(50.1, 1, {lap: 8});
assert.equal(delayed(50.6, 1, {lap: 8}), '');
assert.equal(delayed(53.6, 1, {lap: 8}), 'And you take the lead!');
delayed(55, 2);
delayed(55.1, 1);
assert.equal(delayed(60, 1), '', 'Ignore momentary position flicker');
delayed(62, 2);
delayed(63, 2);
delayed(70, 1);
assert.equal(delayed(71, 1), '', 'A delayed lead call also counts toward the race limit');
assert.equal(booth.finish(true, 1), 'Time’s up!');
assert.deepEqual([1, 2, 3, 4, 40].map(rank => booth.finish(false, rank)), [
  'victory', 'R51', 'R52', 'R53', 'R55',
]);
console.log('Announcer milestones, priorities, finish and cooldowns passed.');

// Deliberate U-turns, retracing gates, steering relative to the driver, and head-ons.
for (const mirror of [false,true]) for (const hz of [30,60,120]) for (const side of [-1,1]) {
  track.setMirror(mirror);
  const p = new physics.PlayerCarPhysics();
  p.resetForRollingStart(straight,'AT');
  const step = input => p.update(1/hz,input,straight,false,1);
  const lock = {brake:true,steerAxis:side};
  const parked = {steerAxis:side};
  p.s = p.totalDistance = 2;
  p.speed = 0;
  p.lateral = 0;
  for(let i=0;i<3*hz;i++) step(parked);
  assert.equal(p.heading,0,'Stationary steering cannot pivot a car');
  assert.equal(p.totalDistance,2);
  assert.equal(p.lateral,0);
  const drive={throttle:true,steerAxis:side};
  for(let i=0;i<hz*.85;i++) step(drive);
  assert(p.heading*side<-.6 && p.heading*side>-1.5);
  for(let i=0;i<hz && p.speed>0;i++) step({brake:true});
  assert.equal(p.speed,0);
  const stopped=p.heading;
  for(let i=0;i<hz;i++) step(parked);
  assert.equal(p.heading,stopped);
  for(let i=0;i<3*hz && Math.cos(p.heading)>-.992;i++) step(drive);
  assert(p.wrongWay && p.lateral*side>8);
  for(let i=0;i<hz;i++) {
    const e=step({throttle:true});
    assert(!e.checkpointReached && !e.lapCompleted && !p.isDrafting);
  }
  assert(p.totalDistance<0 && !p.maneuvering && !p.checkpointPassed && p.lap===1);
  for(const mode of ['AT','MT']) {
    p.resetForRollingStart(straight,mode);
    p.gear=1; p.speed=0; p.lateral=0;
    const auto=mode==='AT';
    step(auto ? {brake:true} : {shiftDownPressed:true});
    assert(p.reversing);
    const start=p.totalDistance;
    for(let i=0;i<hz;i++) step(auto ? lock : drive);
    assert(p.heading*side>.4 && p.totalDistance<start && p.lateral*side>0);
    step(auto ? {throttle:true} : {shiftUpPressed:true});
    assert(!p.reversing && p.gear===1 && p.signedSpeed<0,'Rolling R to first');
    for(let i=0;i<hz && p.speed>0;i++) step({brake:true});
    assert(!p.reversing && p.gear===1 && p.speed===0);
    p.speed=10; step({shiftDownPressed:true});
    assert(!p.reversing);
  }
  p.resetForRollingStart(straight,'AT');
  p.speed=p.lateral=0;
  for(let i=0;i<hz*4.15;i++) step(drive);
  assert(Math.abs(p.heading)<.23 && Math.abs(p.lateral)<1,'Full circle');
  p.resetForRollingStart(straight,'MT');
  p.speed=85; p.gear=4; p.lateral=-side*9;
  for(let i=0;i<Math.ceil(hz*1.2);i++) step({...lock,throttle:true,shiftDownPressed:i===0});
  assert(p.spinning,'Holding both pedals at full lock should spin the car');
  for(let i=0;i<2*hz;i++) step({});
  assert(!p.wrongWay && !p.turning && p.speed<45);
  p.speed=85; p.gear=4; p.lateral=-side*9;
  for(let i=0;i<Math.ceil(hz*.95);i++) step({...lock,throttle:true,shiftDownPressed:i===0});
  for(let i=0;i<hz;i++) {
    step({throttle:true,steerAxis:-side});
    assert(!p.spinning && !p.wrongWay);
  }
  p.speed=p.lateral=0;
  for(let i=0;i<3*hz && Math.cos(p.heading)>-.995;i++) step(drive);
  assert(p.wrongWay);
  pack.resetForRollingStart(straight);
  const rival=pack.cars[0];
  p.lateral=rival.lateral=0;
  p.speed=rival.speed=82;
  assert.equal(pack.resolveContact(p,rival,-4.8,straight,12,1/hz),1);
  assert(p.crash.flying && rival.crash.flying && p.speed<30 && rival.speed<30);
  assert(Math.abs(p.lateral-rival.lateral)>=2.29);
  p.resetForRollingStart(straight,'MT');
  assert(!p.turning && !p.wrongWay && !p.crash.active);
}
track.setMirror(false);
console.log('U-turns, reverse gates, steering, spins and head-on crashes passed.');
for (const side of [-1,1]) {
  for (const gapSpeed of [8,20,30]) {
    pack.resetForRollingStart(straight);
    player.resetForRollingStart(straight,'MT');
    Object.assign(player,{isDrifting:true,rearSlip:.8,driftAngle:.44*side,speed:55,lateral:side});
    const c=pack.cars[0];
    c.speed=55+gapSpeed; c.lateral=0;
    assert(pack.resolveContact(player,c,-5.2,straight,12,1/60)>0);
    assert.equal(player.spinning,gapSpeed===30,'Only severe glancing shunts destabilize a deep slide');
  }
  player.resetForRollingStart(straight,'AT');
  pack.resetForRollingStart(straight);
  Object.assign(player,{heading:Math.PI,s:2,totalDistance:2,speed:80,lateral:-side*.15});
  for(let i=0;i<2;i++) {
    const car=pack.cars[i];
    car.totalDistance=-2.8-i*5.3; car.s=straight.wrapS(car.totalDistance);
    car.lateral=car.targetLateral=side*i*1.1; car.speed=84;
  }
  const result=pack.update(dt,straight,player,true);
  assert(player.crash.flying && result.playerCollisionIntensity>.9);
  assert(pack.cars[1].crash.flying,'Following car can join the pileup');
}
console.log('Rear quarter severity and oncoming pileups across the stripe passed.');

{
  const mode='MT';
  const p=new physics.PlayerCarPhysics();
  p.resetForRollingStart(straight,mode);
  const step=input=>p.update(dt,input,straight,false,0);
  p.speed=.21; p.gear=4;
  const down={shiftDownPressed:true,brake:true};
  {
    for(const gear of [3,2,1]) {
      assert(step(down).gearShifted);
      assert.equal(p.gear,gear);
      assert(!p.reversing);
      step({brake:true});
    }
  }
  assert.equal(p.gear,1);
  p.speed=.21;
  assert(step(down).gearShifted && p.reversing && p.speed===0);
  const initial=p.totalDistance;
  for(let i=0;i<120;i++)step({throttle:true});
  assert(p.totalDistance<initial-2 && p.reversing);
  const before=p.totalDistance, velocity=p.signedSpeed;
  assert(step({shiftUpPressed:true,throttle:true}).gearShifted);
  assert(!p.reversing && p.gear===1 && p.totalDistance<before);
  assert(p.signedSpeed<0 && p.signedSpeed>velocity && p.signedSpeed-velocity<.2);
  step(down);
  assert(!p.reversing,'Reverse stays locked while coasting backwards in first');
  for(let i=0;i<120;i++)step({throttle:true});
  assert(p.signedSpeed>0 && p.totalDistance>before);
  for(let i=0;i<120;i++)step({brake:true});
  assert(step(down).gearShifted && p.reversing);
  for(let i=0;i<80;i++)step({throttle:true});
  step({shiftUpPressed:true});
  assert(!p.reversing && p.signedSpeed<0);
  for(let i=0;i<160;i++)step({});
  assert.equal(p.speed,0,'Without throttle the car settles at rest');
  p.speed=5;
  step(down);
  assert(!p.reversing);
}
console.log('Sequential 4-3-2-1-R, reverse travel, rolling R-1 and reverse lockout passed.');

for(const hz of [30,60,120,240]) {
  const p=new physics.PlayerCarPhysics();
  p.resetForRollingStart(straight,'AT');
  const step=input=>p.update(1/hz,input,straight,false,0);
  p.speed=75; p.gear=4;
  for(let i=0;i<4*hz && p.speed>0;i++) {
    step({brake:true});
    assert(!p.reversing && p.signedSpeed>=0);
  }
  assert.equal(p.speed,0);
  const stop=p.totalDistance;
  for(let i=0;i<hz;i++)step({brake:true});
  assert(p.reversing && p.signedSpeed<0 && p.totalDistance<stop-2);
  step({throttle:true});
  assert(!p.reversing && p.signedSpeed<0);
  for(let i=0;i<hz;i++) step({throttle:true});
  assert(p.signedSpeed>0);
  for(let i=0;i<hz;i++)step({brake:true,throttle:true});
  assert(!p.reversing && p.speed===0);
  step({shiftDownPressed:true});
  assert(!p.reversing);
  for(let i=0;i<hz;i++)step({brakeAmount:.5});
  assert(p.reversing && p.speed>1.5 && p.speed<3, "Half pressure backs up more slowly");
  for(let i=0;i<4*hz;i++)step({});
  assert(p.speed===0 && !p.reversing);
}
console.log('AT pedal-only stop, reverse, forward recovery and analogue pressure passed.');

// Compare identical closing speeds with the player's nose and tail facing traffic.
for (const mode of ['AT','MT']) for (const hz of [30,60,120]) {
  const hitAt=(speed,offset,backing=true,chain=false)=>{
    const p=new physics.PlayerCarPhysics();
    p.resetForRollingStart(straight,mode);
    pack.resetForRollingStart(straight);
    p.speed=0;p.gear=1;
    if(backing) for(let i=0;i<hz*2;i++)
      p.update(1/hz,mode==='AT'?{brake:true}:{shiftDownPressed:i===0,throttle:true},straight,false,0);
    else {p.heading=Math.PI;p.speed=10;}
    Object.assign(p,{s:2,totalDistance:2,lateral:offset});
    for(let i=0;i<2;i++) {
      const car=pack.cars[i];
      car.totalDistance=-2.8-i*5.3;car.s=straight.wrapS(car.totalDistance);
      car.lateral=car.targetLateral=i*1.1;car.speed=speed;
    }
    const force=chain?pack.update(1/hz,straight,p,true).playerCollisionIntensity:
      pack.resolveContact(p,pack.cars[0],-4.8,straight,12,1/hz);
    return {force,fly:p.crash.flying,rival:pack.cars[0].crash.flying,second:pack.cars[1].crash.flying,lateral:p.lateral};
  };
  const tap=hitAt(2,0), medium=hitAt(40,0), hard=hitAt(84,-.15),graze=hitAt(84,2.2);
  assert(!tap.fly && !tap.rival && tap.lateral===0 && !medium.fly);
  assert(tap.force<medium.force && medium.force<hard.force);
  assert(hard.fly && hard.rival);
  assert(!graze.fly && graze.force<medium.force);
  assert.equal(hitAt(40,0,false).force,medium.force);
  const pile=hitAt(84,-.15,true,true);
  assert(pile.fly && pile.rival && pile.second);
  assert(damage.level.w>0 && damage.level.z===0,'Rear impact marks the rear bumper');
}
console.log('Impact severity, glances, reverse pileups and bumper damage passed.');
// Run the actual camera math on a Three.js camera without starting WebGL.
{
  const source=fs.readFileSync(path.join(process.cwd(),'src/main.ts'),'utf8');
  // Include the reusable camera offset initialised by the production rig.
  const method=source.slice(source.indexOf('  private readonly cameraOffset ='),source.indexOf('  private loop ='));
  const CameraRig=compileFunction(ts.transpileModule('class Rig {'+method+'}',{
    compilerOptions:{target:ts.ScriptTarget.ES2022}
  }).outputText+';return Rig;', ['THREE','layout'])(THREE,{back:'Space'});
  // Measure motion relative to the car through the finish handoff and short orbit.
  for (const mirror of [false,true]) for (const won of [false,true]) for (const mode of [0,1,2,3]) {
    track.setMirror(mirror);
    const car=new physics.PlayerCarPhysics();
    car.resetForRollingStart(track,'AT');
    Object.assign(car,{s:0,totalDistance:8*track.totalLength,speed:85,lateral:mirror?3:-3});
    const camera=new THREE.PerspectiveCamera(60,16/9,.3,1800);
    finish.start(car,won?'1ST':'2ND',false,false,won);
    const rig=Object.assign(new CameraRig(),{player:car,track,camera,cameraMode:mode,phase:'runout',finish,
      keys:new Set(),pad:{held:()=>false},touch:{lookingBack:false},aiPack:{cars:[]},
      pause:{shakeScale:1},reducedMotion:{matches:false},isFinishShot:()=>finish.blend>0,incidentView:0,travelYaw:0,slideView:0,exitTime:0,exitYaw:0,followingTurn:false,
      pitch:0,pitchSpeed:0,roll:0,rollSpeed:0,bump:new THREE.Vector3(),bumpVelocity:new THREE.Vector3()});
    let eye,rotation,fov;
    while (finish.time < (won ? 2.15 : 5.4)) {
      finish.advance(dt,car,track);
      rig.updateCamera(dt);
      const offset=camera.position.clone().sub(car.worldPos);
      if (eye) {
        assert(offset.distanceTo(eye)<.35 && camera.quaternion.angleTo(rotation)<.06 && Math.abs(camera.fov-fov)<.6,
          'Finish camera jumped in view '+mode+' at '+finish.time);
      }
      eye=offset;rotation=camera.quaternion.clone();fov=camera.fov;
    }
  }
  track.setMirror(false);
  console.log('Continuous finish camera passed from all four driving views on both layouts.');
  // Isolate the same impact in each setting without changing the car.
  function impact(scale,system=false){
    const player=new physics.PlayerCarPhysics();
    player.resetForRollingStart(track,'AT');
    player.speed=0;
    const camera=new THREE.PerspectiveCamera(58,1.78,.1,1000);
    const rig=Object.assign(new CameraRig(),{player,track,camera,cameraMode:0,phase:'racing',
      keys:new Set(),pad:{held:()=>false},touch:{lookingBack:false},
      pause:{shakeScale:scale},reducedMotion:{matches:system},isFinishShot:()=>false,
      incidentView:0,travelYaw:0,slideView:0,exitTime:0,exitYaw:0,followingTurn:false,
      pitch:0,pitchSpeed:0,roll:0,rollSpeed:0,bump:new THREE.Vector3(),bumpVelocity:new THREE.Vector3(4,0,0)});
    rig.updateCamera(dt);
    return camera.position;
  }
  const still=impact(0),full=impact(1).distanceTo(still);
  assert(full>0 && Math.abs(impact(.25).distanceTo(still)/full-.25)<1e-5);
  assert(impact(1,true).distanceTo(still)<1e-6);
  console.log('Full, quarter-strength, disabled and system-reduced impact shake passed.');
  let worst=0,shift=0;
  for(const hz of [30,60,120]) for(const side of [-1,1]) for(const mode of [0,1,2,3]) {
    const p=new physics.PlayerCarPhysics();
    p.resetForRollingStart(track,'AT');
    p.s=p.totalDistance=500; p.lateral=-5*side; p.speed=0;
    p.syncTransform(track);
    const camera=new THREE.PerspectiveCamera(58,1.78,.1,1000);
    const rig=Object.assign(new CameraRig(),{player:p,track,camera,cameraMode:mode,phase:'racing',
      keys:new Set(),pad:{held:()=>false},touch:{lookingBack:false},
      pause:{shakeScale:1},reducedMotion:{matches:false},isFinishShot:()=>false,incidentView:0,travelYaw:0,slideView:0,exitTime:0,exitYaw:0,followingTurn:false,
      pitch:0,pitchSpeed:0,roll:0,rollSpeed:0,bump:new THREE.Vector3(),bumpVelocity:new THREE.Vector3()});
    rig.updateCamera(0);
    const forward=camera.getWorldDirection(new THREE.Vector3()),eye=camera.position.clone();
    rig.keys.add('Space');
    rig.updateCamera(0);
    assert(camera.getWorldDirection(new THREE.Vector3()).dot(forward)<-.75,'Look behind');
    rig.keys.clear();
    rig.updateCamera(0);
    assert.equal(rig.cameraMode,mode);
    assert(camera.position.distanceTo(eye)<1e-6 && camera.getWorldDirection(new THREE.Vector3()).dot(forward)>.99999,'Restore view');
    let exit=false,elapsed=0;
    for(let frame=0;frame<4*hz;frame++){
      const previous=camera.quaternion.clone(),offset=camera.position.clone().sub(p.worldPos);
      const turning=p.maneuvering;
      for(let i=0;i<120/hz;i++){
        if(Math.cos(p.heading)<-.999) exit=true;
        p.update(1/120,{throttle:true,steerAxis:exit?0:side},track,false,0);
      }
      rig.updateCamera(1/hz);
      if(turning && !p.maneuvering) elapsed=1;
      if(elapsed){
        worst=Math.max(worst,previous.angleTo(camera.quaternion)*180/Math.PI*hz/60);
        shift=Math.max(shift,offset.distanceTo(camera.position.clone().sub(p.worldPos))*hz/60);
        if(++elapsed>hz*.5)break;
      }
    }
    assert(elapsed && p.wrongWay,'Complete turn and accelerate away');
  }
  // An onboard camera must travel out and back without a single-frame cut.
  for (const hz of [30,60,120]) for (const mode of [2,3]) for (const incident of ['spin','roll','both']) {
    const p=new physics.PlayerCarPhysics();
    p.resetForRollingStart(track,'AT');
    Object.assign(p,{s:500,totalDistance:500,speed:85,gear:4,lateral:0});
    p.syncTransform(track);
    const camera=new THREE.PerspectiveCamera(60,16/9,.3,1800);
    const rig=Object.assign(new CameraRig(),{player:p,track,camera,cameraMode:mode,phase:'racing',
      keys:new Set(),pad:{held:()=>false},touch:{lookingBack:false},
      pause:{shakeScale:1},reducedMotion:{matches:false},isFinishShot:()=>false,incidentView:0,travelYaw:0,slideView:0,
      exitTime:0,exitYaw:0,followingTurn:false,pitch:0,pitchSpeed:0,roll:0,rollSpeed:0,
      bump:new THREE.Vector3(),bumpVelocity:new THREE.Vector3()});
    rig.updateCamera(1/hz);
    if(incident!=='roll') p.impactSpin(1);
    let peak=0;
    for(let frame=0;frame<4*hz;frame++){
      const before=camera.position.clone().sub(p.worldPos), rotation=camera.quaternion.clone();
      if(incident!=='spin' && frame===(incident==='both'?Math.round(.18*hz):0))
        assert(p.crash.launch(p.speed,36,1));
      for(let i=0;i<120/hz;i++)p.update(1/120,{throttle:true},track,false,0);
      rig.updateCamera(1/hz);
      const offset=camera.position.clone().sub(p.worldPos);
      assert(before.distanceTo(offset)*hz/60 < 1.45,'Onboard camera jumped during '+incident);
      assert(rotation.angleTo(camera.quaternion)*hz/60 < .07,'Onboard horizon snapped during '+incident);
      peak=Math.max(peak,rig.incidentView);
    }
    assert.equal(peak,1);
    assert.equal(rig.incidentView,0);
  }
  console.log('Onboard spin, rollover and overlapping impact camera transitions passed.');
  console.log('Peak camera rotation and relative movement per 60 Hz frame',worst,shift);
  assert(worst<1 && shift<.22,'Smooth U-turn handoff in every view');
}

// Replay a dense head-on incident, then the same approach with room to escape.
{
  const {RaceEffects}=load('raceEffects');
  const effects=new RaceEffects();
  const replay=spacing=>{
    const p=new physics.PlayerCarPhysics();
    p.resetForRollingStart(track,'MT');
    pack.resetForRollingStart(track);
    effects.reset();
    Object.assign(p,{s:500,totalDistance:500,speed:88,heading:Math.PI,lateral:-.15,gear:4});
    for(let i=0;i<12;i++){
      const c=pack.cars[i];
      c.s=c.totalDistance=495.2-i*spacing;
      c.lateral=c.targetLateral=i%2?1.1:0;
      c.speed=85;
    }
    let count=0,peak=0,spins=0;
    for(let t=0;t<180;t++){
      const e=pack.update(dt,track,p,true);
      p.update(dt,{throttle:true},track,false,e.draftFactor);
      for(let j=0;j<pack.impactCount;j++){
        const hit=pack.impacts[j];
        effects.wreck(hit.s,hit.lateral,hit.speed,hit.force,track,true,hit.secondary);
      }
      effects.update(dt,p,track,e.playerCollisionIntensity,false);
      count+=pack.impactCount;
      peak=Math.max(peak,pack.cars.filter(c=>c.crash.flying).length);
      spins=Math.max(spins,pack.spinTime.filter(v=>v>0).length);
      assert(effects.fragments.mesh.count<=48);
      assert(pack.cars.every(c=>Number.isFinite(c.speed) && Math.abs(c.lateral)<track.wallOffset));
    }
    assert(peak<=4 && count<=7);
    effects.reset();
    assert(!effects.fragments.mesh.visible && !effects.smoke.mesh.visible);
    return {count,peak,spins};
  };
  const dense=replay(5.5), open=replay(14);
  assert(dense.count>=5 && dense.peak>=2 && dense.spins>0 && open.count<dense.count);
  console.log('Bounded multi-car pileup and recovery',dense,open);
}

// Turn around from the rolling start, with the real field left in formation.
{
  track.setMirror(false);
  const p=new physics.PlayerCarPhysics();
  p.resetForRollingStart(track,'AT',physics.GRID_DISTANCE);
  pack.resetForRollingStart(track,0,physics.GRID_DISTANCE);
  for(let tick=0;tick<formationTicks;tick++){
    p.update(dt,{},track,true,0);
    pack.update(dt,track,p,false);
  }
  let turn=false,exit=false,secondary=0;
  for(let tick=0;tick<1640;tick++){
    turn ||= p.speed<9;
    exit ||= Math.cos(p.heading)<-.992;
    const steerAxis=Math.max(-1,Math.min(1,(p.lateral+.16*p.lateralVel)*.27));
    const input=exit?{throttle:true,steerAxis}:turn?{throttle:true,left:true}:{brake:true};
    const traffic=pack.update(dt,track,p,true);
    for(let i=0;i<pack.impactCount;i++) if(pack.impacts[i].secondary)secondary++;
    p.update(dt,input,track,false,traffic.draftFactor);
  }
  assert(exit && secondary>=1,'A normal-grid collision must propagate to another rival');
  console.log('Normal-grid U-turn produced',secondary,'secondary impacts');
}

for (const hz of [30,60,120,240]) for (const mph of [1,2,3,3.01,5,8]) {
  const p=new physics.PlayerCarPhysics();
  p.resetForRollingStart(straight,'MT');
  p.gear=1; p.speed=mph/physics.MPS_TO_MPH;
  const step=input=>p.update(1/hz,input,straight,false,0);
  const start=p.totalDistance, speed=p.speed;
  step({shiftDownPressed:true,throttle:true});
  assert.equal(p.reversing,mph<=3);
  if(mph>3) continue;
  assert(p.signedSpeed>0 && p.signedSpeed<speed && p.totalDistance>start);
  for(let tick=0;tick<hz;tick++) step({throttle:true});
  assert(p.signedSpeed<0 && p.totalDistance<start);
  p.resetForRollingStart(straight,'MT');
  p.gear=1; p.speed=speed;
  step({shiftDownPressed:true,brake:true});
  for(let tick=0;tick<hz;tick++) step({brake:true});
  assert(p.reversing && p.speed===0);
}
console.log('Manual crawl into R, momentum, brake hold and 3 mph boundary passed.');

// Swap player and rival speeds. Traffic behind the impact must not pick the loser.
{
  function collision(a,b,offset,traffic,headOn=true) {
    const p=new physics.PlayerCarPhysics();
    p.resetForRollingStart(straight,'MT');
    pack.resetForRollingStart(straight);
    Object.assign(p,{heading:headOn?Math.PI:0,s:500,totalDistance:500,speed:a,lateral:offset});
    const rival=pack.cars[0], gap=headOn||a<b?-4.9:4.9;
    Object.assign(rival,{speed:b,s:500+gap,totalDistance:500+gap,lateral:0});
    if(traffic)Object.assign(pack.cars[1],{s:rival.s-12,speed:84,lateral:0});
    pack.resolveContact(p,rival,gap,straight,12,dt);
    return [[p.speed,p.crash.duration,p.spinning],[rival.speed,rival.crash.duration,pack.spinTime[0]>0]];
  }
  for(const [a,b] of [[80,80],[90,15],[70,33],[54,25],[30,40],[8,9]]) {
    for(const offset of [.2,.85,1.55]) for(const headOn of [true,false]) {
      const result=collision(a,b,offset,false,headOn);
      assert.deepEqual(result,collision(b,a,-offset,true,headOn).reverse());
    }
  }
  const direct=collision(85,85,.8,true);
  assert(direct.every(([speed,time])=>speed>0 && time>0));
  assert(collision(55,50,1.55,true).every(([,time,spin])=>!time && spin));
  console.log('Swapped player/rival impacts, packed lanes and offset spins passed.');
}
