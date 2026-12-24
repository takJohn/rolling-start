// Run with node tests/drift.cjs. Exercise the same spline and car as the game.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { compileFunction } = require('node:vm');
const ts = require('typescript');
const THREE = require('three');

function load(name) {
  const filename = path.join(__dirname, '..', 'src', name + '.ts');
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  const modules = { three: THREE, './courseProps': { addCourseProps: () => () => {} } };
  compileFunction(outputText, ['exports', 'require'], { filename })(exports, id => modules[id]);
  return exports;
}
const { SpeedwayTrack } = load('track');
const { PlayerCarPhysics, MPS_TO_MPH } = load('physics');
// The 180–190 mph target is what the driver sees on the whole-mph speedometer.
const hudMph = speed => Math.round(speed * MPS_TO_MPH);
SpeedwayTrack.prototype.buildMeshes = () => {};
const track = new SpeedwayTrack();

function approach(speed = 88) {
  const car = new PlayerCarPhysics();
  car.resetForRollingStart(track, 'MT');
  Object.assign(car, { s: 390, speed, lateral: 2, gear: 4 });
  return car;
}

function drive(car, ticks, input, hz = 120) {
  for (let i = 0; i < ticks; i++) {
    const event = car.update(1 / hz, { throttle: true, ...input }, track, false, 0);
    assert.equal(event.wallHitIntensity, 0);
  }
  return car;
}

// Brake before turning. Each shift is a single press separated by a release.
function enter(shifts, hz = 120) {
  const car = approach();
  drive(car, Math.round(hz / 15), { brake: true }, hz);
  drive(car, 1, { shiftDownPressed: shifts >= 1 }, hz);
  drive(car, Math.round(hz * 0.075), {}, hz);
  drive(car, 1, { shiftDownPressed: shifts === 2 }, hz);
  drive(car, Math.round(hz * 0.4), { left: true }, hz);
  assert.equal(car.gear, 4 - shifts);
  assert(car.isDrifting);
  return car;
}

for (const hz of [30, 60, 120, 240]) {
  for (const direction of ['left','right']) {
    const car = approach();
    const lock = { [direction]: true };
    drive(car, Math.round(.1*hz), lock, hz);
    for (let i=0; i<2; i++) {
      drive(car, 1, { ...lock, shiftDownPressed: true }, hz);
      drive(car, Math.round(.08*hz), { ...lock, brakeAmount: .04 }, hz);
      assert(!car.isDrifting, 'A shift or trigger noise cannot start a drift');
    }
    drive(car, 1, { ...lock, brakeAmount: .12 }, hz);
    assert(car.isDrifting, 'A small brake tap after a double downshift initiates a slide');
    drive(car, Math.round(.15*hz), lock, hz);
    assert(car.isDrifting, 'No need to hold the brake');
  }
  const expired = approach();
  drive(expired, 1, { brake: true }, hz);
  drive(expired, Math.round(.5*hz), {}, hz);
  drive(expired, 1, { shiftDownPressed: true }, hz);
  drive(expired, Math.round(.12*hz), { left: true }, hz);
  assert(!expired.isDrifting, 'A shift cannot revive a stale brake tap');

  const [brake, single, double] = [0, 1, 2].map(n => enter(n, hz));
  assert(single.driftAngle > brake.driftAngle + 0.06);
  assert(double.driftAngle > single.driftAngle + 0.06);
  const n = Math.round(hz / 10);
  const held = enter(1, hz);
  drive(held, n, { left: true }, hz);
  drive(single, n, { right: true }, hz);
  assert(single.isDrifting && single.driftAngle > 0.3, 'A correction preserves yaw');
  assert(single.lateralVel > held.lateralVel + 2, 'Opposite lock opens the line');
  drive(single, n, { left: true }, hz);
  for (let i = 0; i < 3; i++) {
    drive(single, Math.round(hz * 0.05), {}, hz);
    drive(single, n, { right: true }, hz);
    assert(single.isDrifting && single.driftAngle > 0);
    drive(single, Math.round(hz * 0.15), { left: true }, hz);
    assert(single.isDrifting, 'Corrections sustain the slide without another brake tap');
  }
  drive(single, Math.round(hz * 0.55), {}, hz);
  assert(!single.isDrifting, 'Long neutral catches the slide');

  const shifted = enter(2, hz);
  drive(shifted, 1, { shiftUpPressed: true }, hz);
  drive(shifted, Math.round(hz * 0.31), {}, hz);
  drive(double, 1 + Math.round(hz * 0.31), {}, hz);
  assert(!shifted.isDrifting && double.isDrifting, 'Upshifting helps catch the rear');
  assert(shifted.driftAngle < double.driftAngle);
  drive(held, Math.round(hz * 0.4), { right: true }, hz);
  assert(!held.isDrifting, 'Sustained opposite lock catches the slide');

  const lateShift = enter(1, hz);
  const before = lateShift.driftAngle;
  drive(lateShift, 1, { left: true, shiftDownPressed: true }, hz);
  drive(lateShift, n, { left: true }, hz);
  assert(lateShift.isDrifting && lateShift.driftAngle > before + 0.08,
    'A second downshift can add rotation mid-slide');
}

const pedal = input => drive(approach(65), 20, input).speed;
assert(pedal({ gasAmount: 0 }) < pedal({ gasAmount: 0.5 }));
assert(pedal({ gasAmount: 0.5 }) < pedal({ gasAmount: 1 }));
assert(pedal({ brakeAmount: 0 }) > pedal({ brakeAmount: 0.5 }));
assert(pedal({ brakeAmount: 0.5 }) > pedal({ brakeAmount: 1 }));
assert.equal(pedal({ brake: true, brakeAmount: 0 }), pedal({}));
assert.equal(pedal({ gasAmount: 0 }), pedal({ throttle: false }));
const stopped = approach(0);
stopped.gear = 1;
assert(drive(stopped, 12, { gasAmount: 0.1 }).speed > 0);
const wheel = steerAxis => drive(approach(), 24, { left: true, steerAxis });
assert.equal(wheel(0).steerInput, 0);
assert(wheel(-1).lateral < wheel(-0.5).lateral && wheel(-0.5).lateral < wheel(0).lateral);
assert(wheel(0.5).lateral < wheel(1).lateral);
assert(drive(approach(), 24, { steerAxis: -0.5, brakeAmount: 0.45 }).isDrifting);
console.log('Drift entry, corrections, recovery and analog controls passed.');

// A short opposite tap must let the rear travel through the correction.
// Check actual response, not just the drift flag.
for (const hz of [60,120,240]) {
  const gasSweep = [0,.25,.5,.75,1].map(gasAmount => {
    const car = enter(1,hz);
    drive(car, Math.round(.32*hz), {left:true, gasAmount}, hz);
    return car.driftAngle;
  });
  for(let i=1;i<gasSweep.length;i++)
    assert(gasSweep[i]>gasSweep[i-1]+.01, 'Throttle should progressively widen the slip angle');
  const loaded = approach();
  drive(loaded, Math.round(.08*hz), {brakeAmount:.25}, hz);
  const nose = loaded.frontLoad;
  drive(loaded, Math.round(.08*hz), {}, hz);
  assert(nose > loaded.frontLoad && loaded.frontLoad > .1, 'Brake release must retain then shed load');
  const tail = enter(1,hz);
  drive(tail, Math.round(.10*hz), {right:true}, hz);
  assert(tail.lateralVel < -1 && tail.yawRate < 0, 'Catch should unwind the nose while carrying momentum');
  tail.resetForRollingStart(track, 'MT');
  assert.deepEqual([tail.frontLoad,tail.yawRate,tail.rearSlip],[0,0,0]);
}
console.log('Weight transfer, throttle sweep and rear momentum passed.');

// Reproduce the final turn with a four-position shifter at racing speed.
function gateShift(hz, catchRear, brake, mode='MT', fourth=1.35, low=2, shiftFirst=false, practice=false) {
  const car = approach();
  car.transmission = mode;
  car.s = car.totalDistance = 1190;
  car.lateral = 4;
  if(practice){
    car.s = car.totalDistance = 1015;
    car.lateral = -3;
    while(car.s<1190) drive(car,1,{gasAmount:1},hz);
    assert(car.lateral>1 && car.lateral<5 && car.speed>88);
  }
  let peak = 0, minimum = car.speed, wall = false;
  const frame = t=>Math.round(t*hz);
  const down=shiftFirst?0:frame(.05), pedal=shiftFirst?frame(.1):0;
  for(let i=0;i<hz*5 && car.s<1450;i++) {
    const correcting = catchRear && i>=frame(.70) && i<frame(.80);
    const input = {
      selectedGear:i===down?low:i===frame(fourth)?4:undefined,
      gasAmount:1, brakeAmount:i>=pedal&&i<pedal+frame(.075)?brake:0,
      steerAxis:correcting?1:i>=frame(.20)&&i<frame(1.35)?-1:i>=frame(1.85)?-.65:0,
    };
    wall ||= !!car.update(1/hz,input,track,false,0).wallHitIntensity;
    if(wall)break;
    if(i===down)assert.equal(car.gear,mode==='MT'?low:4);
    if(fourth < .6 && i===frame(.65)){
      assert(car.gear===4 && car.isDrifting && car.driftAngle>.30, 'Quick return to fourth must carry the slide');
    }
    if(car.isDrifting)peak=Math.max(peak,car.driftAngle);
    minimum=Math.min(minimum,car.speed);
  }
  return {peak,minimum,wall,gear:car.gear,exit:car.speed,s:car.s};
}
for(const hz of [30,60,120,240]){
  for(const low of [2,3])for(const pedal of [.12,1]){
    const quick=gateShift(hz,true,pedal,'MT',.45,low,true);
    const minimum=quick.minimum*2.23694;
    assert(!quick.wall && quick.s>=1450 && quick.exit>quick.minimum);
    assert(minimum>=180 && minimum<193, 'Quick shift should carry 180+ mph with some entry loss');
    const locked=gateShift(hz,false,pedal,'MT',.45,low,true);
    assert(!locked.wall && locked.s>=1450 && hudMph(locked.minimum)>=180 && locked.exit>locked.minimum, `Held power at ${hz} Hz, gear ${low}, brake ${pedal}. Minimum ${(locked.minimum*2.23694).toFixed(2)} mph (expected 180+), wall ${locked.wall}`);
    const practice=gateShift(hz,true,pedal,'MT',.45,low,true,true);
    assert(!practice.wall && practice.s>=1450 && practice.minimum*2.23694>=180);
    console.log(hz,'Hz 4-'+low+'-4 brake',pedal,'minimum mph',minimum.toFixed(1));
  }
  const held=gateShift(hz,false,.12), caught=gateShift(hz,true,.12);
  for(const run of [held,caught]) {
    assert(!run.wall && run.s>=1450 && run.peak>.65 && run.gear===4);
  }
  assert(caught.minimum>held.minimum+2 && caught.exit>held.exit);
  if(hz===120) console.log('Direct 4-2-4 minimum mph, held vs corrected:',...[held,caught].map(r=>Math.round(r.minimum*2.23694)));
  assert.equal(gateShift(hz,false,0).peak,0);
  gateShift(hz,false,0,'AT');
}

// Remain sideways on power past the apex, with no second brake tap.
// A high exit speed after the rear already straightened doesn't count.
for (const hz of [30,60,120,240]) for (const style of ['stick','keys']) {
  const car=approach();
  Object.assign(car,{s:1190,totalDistance:1190,lateral:4});
  const frame=t=>Math.round(t*hz);
  let atOne=0;
  for(let i=0;i<=frame(2.4);i++){
    const correction=(i-frame(.7))%frame(.4)<frame(.083);
    const steering=i<frame(.2)?0:i<frame(.7)?-1:style==='stick'?-.64:correction?1:-1;
    const event=car.update(1/hz,{
      selectedGear:i===0?2:i===frame(.45)?4:undefined,
      gasAmount:1,brakeAmount:i>=frame(.1)&&i<frame(.175)?1:0,
      ...(style==='stick'?{steerAxis:steering}:{left:steering<0,right:steering>0}),
    },track,false,0);
    assert(!event.wallHitIntensity);
    if(i===frame(1))atOne=car.speed;
    if(i===frame(1.2))assert(car.driftAngle>.50,'Fourth must preserve the initial rotation');
    if(i===frame(2))assert(car.driftAngle>.40,'Brief corrections must leave the rear out');
    if(i>=frame(.5)){
      assert(car.gear===4 && car.isDrifting && car.driftAngle>.12,style+' lost powered drift at '+i/hz);
      assert(car.speed*2.23694>180);
    }
  }
  assert((car.speed-atOne)*MPS_TO_MPH >= 2,'Must accelerate while still sideways');
  console.log(style,hz,'Hz powered slide mph',...[atOne,car.speed].map(v=>(v*2.23694).toFixed(1)));
}

// Isolate longitudinal behaviour from hitting a wall. Extend the apex
// indefinitely and widen the road only in this fixture.
const longBend=Object.create(track);
const apex=track.sampleAt(1300);
longBend.sampleAt=()=>apex;
longBend.wallOffset=longBend.roadHalfWidth=500;
for(const hz of [30,60,120,240]) for(const mode of ['MT','AT']) for(const lock of [.64,.8,.9,1]){
  const car=approach();
  Object.assign(car,{s:1190,totalDistance:1190,lateral:4,transmission:mode});
  const frame=t=>Math.round(t*hz);
  let mid=0;
  for(let i=0;i<=frame(6);i++){
    const event=car.update(1/hz,{
      selectedGear:i===0?2:i===frame(.45)?4:undefined,
      gasAmount:1,brakeAmount:i>=frame(.1)&&i<frame(.175)?1:0,
      steerAxis:i<frame(.2)?0:i<frame(.7)?-1:-lock,
    },longBend,false,0);
    assert(!event.wallHitIntensity);
    if(i===frame(2))mid=car.speed;
    if(i>=frame(.75)){
      assert(car.isDrifting && car.gear===4 && car.driftAngle>.25);
      assert(hudMph(car.speed)>=180,'Sustained full throttle should carry speed');
    }
  }
  assert(car.speed>=mid-1,'Tyre drag must not keep accumulating');
}
console.log('Six-second powered drifts passed at 64–100% steering in MT and AT.');

// Isolate slip on a tighter radius. Use the same 4-2-4, brake and throttle
// throughout, varying only the steering after the initial kick.
function tightSlide(hz, direction, lock) {
  const bend = Object.create(longBend);
  const sample = {...apex, bank: apex.bank * direction, curvature: apex.curvature * 2.1 * direction};
  bend.sampleAt = () => sample;
  const car = approach(); car.lateral *= direction;
  const frame = t => Math.round(t * hz);
  let mid;
  for (let i = 0; i <= frame(3); i++) {
    const input = {
      selectedGear: i === 0 ? 2 : i === frame(.45) ? 4 : undefined,
      gasAmount: 1, brakeAmount: i >= frame(.1) && i < frame(.175) ? 1 : 0,
      steerAxis: i < frame(.2) || i >= frame(2) ? 0 : -direction * (i < frame(.7) ? 1 : lock),
    };
    const event = car.update(1 / hz, input, bend, false, 0);
    assert(!event.wallHitIntensity);
    if (i === frame(2)) {
      assert(car.isDrifting && car.gear === 4);
      mid = car.speed * 2.23694;
    }
  }
  return {mid, exit: car.speed * 2.23694};
}
for (const hz of [30,60,120,240]) {
  const runs = [.64,.8,1].map(lock => tightSlide(hz, 1, lock));
  const [open, medium, deep] = runs;
  console.log(hz, 'Hz tight bend mph', runs.map(r => Math.round(r.mid)), 'deep exit', Math.round(deep.exit));
  assert(open.mid >= 180 && open.mid <= 190 && medium.mid < open.mid - 5 && deep.mid < medium.mid - 12);
  assert(deep.mid >= 140 && deep.mid <= 170 && deep.exit > deep.mid + 10);
  assert.deepEqual(tightSlide(hz, -1, 1), deep);
}
