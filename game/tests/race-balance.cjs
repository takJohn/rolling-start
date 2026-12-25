// Headless race balance audit. Run with node tests/race-balance.cjs.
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
const {cairn}=load('cairn',{'./fort':{buildFort:()=>()=>{}}});
const pack=new AIPackManager(new BodyDamage()),player=new physics.PlayerCarPhysics();
const dt=1/120;
const clamp=x=>Math.max(-1,Math.min(1,x));
function race(track,transmission,quick,seed) {
  const bend=track.course.switchback;
  pack.resetForRollingStart(track,seed,physics.GRID_DISTANCE);
  player.resetForRollingStart(track,transmission,physics.GRID_DISTANCE);
  for(let i=0;i<600;i++){
    player.update(dt,bend?{throttle:true,selectedGear:4}:{},track,true,0);
    pack.update(dt,track,player,false);
  }
  let clearTicks=0,longestClear=0;
  const ranks=[],covers=[],passes=[],retakes=[],order=new Int8Array(39*39);
  const pending=new Map();
  const timers=new Float64Array(39),ahead=new Int8Array(39).fill(1);
  let timer=45,tick=0,input,turnTick=-500,lead=0,walls=0,hits=0,lastHit=-100;
  const mode=quick?'slide':'managed';
  while(timer>0 && player.lap<=player.totalLaps){
    if(bend){
      const f=track.sampleAt(player.s+12),aim=track.sampleAt(player.s+32,true).curvature;
      const offset=(quick?9:0)*clamp(aim*200);
      const steerAxis=clamp(f.curvature*106-(player.lateral-offset)*.12-player.lateralVel*.036);
      const tight=player.s>=bend.brake+(quick?15:0)&&player.s<bend.exit+10;
      const brake=tight?player.s<bend.apex+5&&player.speed>(quick?71:68):player.speed>(quick?87.4:85)&&Math.abs(f.curvature)>.0056;
      input={throttle:!brake,brake,steerAxis,selectedGear:tight&&(player.s<bend.apex-5||player.speed<70)?3:4};
    }else{
      // Choose the entry at 5 Hz. Run the timed shift and steering sequence below.
      if (tick % 24 === 0) {
        const { isDrifting, s } = player;
        const lateral = player.lateral * track.direction;
        const bend = (s > 1170 && s < 1430);
        input = { throttle: true };
        input.left = lateral > -7 || (isDrifting && lateral > -9 && bend);
        input.right = lateral < -10;
        input.brake = mode === 'slide' && !isDrifting && lateral > -5 && bend;
        // Use the same inside line, lifting before turn-in and powering out.
        if (mode === 'managed' && (s > 1040 && s < 1460)) {
          input.throttle = player.speed * physics.MPS_TO_MPH < 170;
        }
      }
      if (mode === 'slide') {
        if (tick % 24 === 0 && input.brake && tick - turnTick > 340) turnTick = tick;
        const elapsed = tick - turnTick;
        if (elapsed < 320) input.brake = elapsed < 12;
        input.shiftDownPressed = transmission === 'MT' && elapsed === 0;
        // Hold the slide for 1.2 s before tracking the exit.
        if (elapsed < 144) {
          input.right = elapsed >= 84 && elapsed < 96;
          input.left = !input.right;
        } else if (elapsed < 320) {
          const axis = track.direction * (125 * track.sampleAt(player.s + 15).curvature - .09 * (player.lateral + .2 * player.lateralVel));
          input.left = axis < -.28;
          input.right = axis > .28;
        }
      }
      input.shiftUpPressed = tick - turnTick >= 42 && transmission === 'MT' && player.gear === 3 && player.speed > 69;
    }
    const traffic=pack.update(dt,track,player,true);
    const controls=bend||track.direction===1?input:{...input,left:input.right,right:input.left};
    const ev=player.update(dt,controls,track,false,traffic.draftFactor);
    if(traffic.playerCollisionIntensity>0){if(tick-lastHit>30)hits++;lastHit=tick}
    if(ev.wallHitIntensity)walls++;
    if(ev.checkpointReached)timer+=track.course.bonuses[0];
    if(ev.lapCompleted){ranks.push(pack.getPlayerRank(player));timer+=track.course.bonuses[1]}
    if(!lead && pack.getPlayerRank(player)===1)lead=player.lap-Number(ev.lapCompleted);
    // Measure gaps to cars still ahead for position, excluding lapped traffic.
    // Sample at 10 Hz after the opening 30 seconds and stop counting in first.
    if(tick>30/dt && tick%12===0){
      const clear=pack.getPlayerRank(player)>1 && !pack.cars.some(c=>{
        const gap=c.totalDistance-player.totalDistance;
        return gap>0 && gap<=80;
      });
      clearTicks=clear?clearTicks+12:0;
      longestClear=Math.max(longestClear,clearTicks);
    }
    // Score only moves that clear a full car length. Near means within
    // 80 m ahead in race distance, not a guarantee of camera visibility.
    for(const c of pack.cars){
      const gap=c.totalDistance-player.totalDistance;
      if(c.defendTime>0 && timers[c.id]<=0){
        const closing=player.speed-c.speed;
        const threatened=gap>11&&gap<35&&closing>.6&&gap>1.2*closing&&Math.abs(c.lateral-player.lateral)<5;
        const move=[c.id,gap>0&&gap<80,threatened,false];
        covers.push(move);
        if(threatened)pending.set(c.id,{move,x:c.lateral,side:Math.sign(c.defendLine-c.lateral)});
      }
      const test=pending.get(c.id);
      if(test){
        if(c.defendTime<=0 || gap<5.25)pending.delete(c.id);
        else if((c.lateral-test.x)*test.side>=1)test.move[3]=true;
      }
      timers[c.id]=c.defendTime;
      if(tick%12)continue;
      if(gap>5.25 && ahead[c.id]<0){retakes.push(c.id);ahead[c.id]=1}
      if(gap< -5.25)ahead[c.id]=-1;
      for(let j=0;j<c.id;j++){
        const d=pack.cars[j],delta=c.totalDistance-d.totalDistance;
        if(Math.abs(delta)<5.25)continue;
        const key=c.id*39+j,sign=Math.sign(delta);
        if(order[key]===-sign)passes.push([sign>0?c.id:j,gap>0&&gap<80]);
        order[key]=sign;
      }
    }
    timer-=dt;tick++;
  }
  return {ranks,lead,tick,hits,walls,covers,passes,retakes,longestClearSeconds:longestClear*dt};
}
// Match the grid slot, pace and approach. Swap only the rating on the test
// car to separate decision-making from the speed of its starting row.
function encounters(track){
  const c=pack.cars[0],other=pack.cars[1],original=[c.attack,c.defence];
  const out={};
  function setup(s){
    pack.resetForRollingStart(track);
    player.resetForRollingStart(track,'MT');
    for(const car of pack.cars)car.s=track.wrapS(s+300);
    Object.assign(c,{s,totalDistance:s,lateral:0,targetLateral:0,laneTimer:10,speed:80,defendTime:-2});
  }
  // Approach from 30 m at constant 5 m/s closing speed on the straight.
  for(const versus of ['player','rival'])for(const attack of [-1,1]){
    setup(0);
    c.attack=attack;
    const target=versus==='player'?player:other;
    Object.assign(target,{speed:75,lateral:0});
    let start=0;
    for(let i=0;i<=600;i++){
      const gap=30-i*5*dt;
      target.s=target.totalDistance=gap;
      c.speed=80;
      pack.driveRival(dt,c,player,versus==='player'?-gap:200,track,11.5);
      if(!start && Math.abs(c.lateral)>.1)start=gap;
      if(i===480)out[versus+attack]=[+start.toFixed(2),+Math.abs(c.lateral).toFixed(2)];
    }
  }
  // Compare a cover to the normal racing line on the same corner.
  c.attack=original[0];
  const s=track.course.switchback?2010:1260;
  for(const defence of [.2,1]){
    setup(s);
    c.defence=defence;
    Object.assign(player,{totalDistance:s-22,s:s-22,lateral:0,speed:85});
    for(let i=0;i<120;i++){
      c.speed=80;
      pack.driveRival(dt,c,player,22-i*5*dt,track,11.5);
      c.s=c.totalDistance+=80*dt;
      player.s=player.totalDistance+=85*dt;
    }
    out['cover'+defence]=[c.defendTime>0,+(track.direction*c.lateral).toFixed(2)];
  }
  [c.attack,c.defence]=original;
  return out;
}
// Isolate one contender on a straight. Changing the race gap alone must
// never change its speed. A real wake should let it pull out and clear
// a slightly slower player without touching them, even across start/finish.
function checkPursuit(track) {
  function run(gap, offset, ticks) {
    pack.resetForRollingStart(track);
    player.resetForRollingStart(track,'MT');
    const car=pack.cars[38], start=track.totalLength-184;
    for(const other of pack.cars)other.s=500;
    Object.assign(car,{s:start,totalDistance:start,speed:90,lateral:0,targetLateral:0,laneTimer:10});
    Object.assign(player,{speed:87.5,lateral:offset*track.direction,totalDistance:start+gap});
    for(let j=0;j<ticks;j++){
      player.s=track.wrapS(player.totalDistance);
      const ahead=car.totalDistance-player.totalDistance;
      pack.driveRival(dt,car,player,ahead,track,11.5);
      pack.advance(car,track,dt,true);
      player.totalDistance+=player.speed*dt;
      if(Math.abs(ahead)<5.25)assert(Math.abs(car.lateral-player.lateral)>2.3);
    }
    return [car.speed,car.totalDistance-player.totalDistance,car.lateral*track.direction];
  }
  const solo=run(70,0,120)[0];
  assert.equal(run(400,0,120)[0],solo);
  assert.equal(run(-500,0,120)[0],solo);
  assert.equal(run(9,9,120)[0],solo);
  assert(run(20,0,120)[0]>solo);
  // At nine metres a fast car may already have lifted for safety.
  if(track.course.id==='cairn')assert(run(9,0,120)[0]>solo);
  // Allow 4.5 seconds at the shared speed ceiling. Keep full clearance.
  const pass=run(9,0,540);
  assert(pass[1]>5.25,JSON.stringify(pass));
  return pass;
}
const {redrock}=load('redrock',{'./canyon':{buildCanyon:()=>()=>{}}});
const {coast}=load('coast',{'./riviera':{buildRiviera:()=>()=>{}}});
// Replay the same wake behind a steady leader for all three pairings.
// Hold station so passing choices cannot mask differences in engine pull.
function checkTow(track,mode){
  const reference=[];
  for(const pairing of ['player follows','rival follows','two rivals']){
    const field=new AIPackManager(),human=new physics.PlayerCarPhysics();
    field.resetForRollingStart(track);
    human.resetForRollingStart(track,mode,100);
    const rival=field.cars[38],other=field.cars[0];
    field.cars.splice(1,37);
    if(pairing!=='two rivals')field.cars.shift();
    const follower=pairing==='player follows'?human:rival;
    const leader=pairing==='rival follows'?human:pairing==='two rivals'?other:rival;
    for(let j=0;j<180;j++){
      const gap=j<60?16:j<90?28:60;
      Object.assign(human,{s:500,totalDistance:500});
      Object.assign(follower,{s:100,totalDistance:100,speed:72,gear:4,lateral:0,targetLateral:0,laneTimer:10});
      Object.assign(leader,{s:100+gap,totalDistance:100+gap,speed:76,gear:4,lateral:0,targetLateral:0,laneTimer:10});
      const {draftFactor}=field.update(dt,track,human,true);
      if(follower===human){
        human.update(dt,{throttle:true},track,false,draftFactor);
        reference.push(human.speed);
      }else assert(Math.abs(follower.speed-reference[j])<1e-9,track.course.name+' '+mode+' '+pairing+' tick '+j);
    }
  }
  assert(reference[59]>reference[0] && reference[179]<reference[89]);
}
// Force a lateral hit without traffic, then compare full power after the
// cars have cleared the shoulder. Match gear choices during recovery.
function checkBarrier(track,mode){
  const field=new AIPackManager(),human=new physics.PlayerCarPhysics();
  const cpu=field.cars[38];
  field.cars.splice(0,38);
  for(const side of [-1,1])for(const impact of [6,22,37,50]){
    field.resetForRollingStart(track);
    human.resetForRollingStart(track,mode,400);
    const limit=physics.barrierLimit(track.wallAt(100),0);
    const velocity=side*impact;
    Object.assign(cpu,{speed:80,gear:4,s:100,totalDistance:100,lateral:side*(limit-.01)});
    field.lateralSpeed[cpu.id]=velocity;
    field.skid=cpu.id;
    field.update(dt,track,human,true);
    Object.assign(human,{speed:80,gear:4,lateral:side*(limit-.01)+velocity*dt});
    physics.wallContact(human,limit,velocity,velocity,80,false,dt);
    physics.shoulderDrag(human,dt);
    assert.equal(field.wallStrike,cpu);
    assert(!cpu.crash.active && cpu.speed<80);
    assert.equal(cpu.speed,human.speed);
    assert.equal(cpu.wallScrub,human.wallScrub);
    assert.equal(cpu.wallRecovery,human.wallRecovery);
    assert.equal(cpu.wallScrub>0,impact>30);
    // No second impact penalty during continuous contact.
    const after=cpu.speed;
    cpu.lateral=side*(limit+.01);
    field.checkBarrier(cpu,track,dt,velocity,after);
    physics.shoulderDrag(human,dt);
    assert.equal(cpu.speed,human.speed);
    cpu.lateral=human.lateral=field.lateralSpeed[cpu.id]=0;
    for(let j=0;j<66;j++){
      // Isolate the acceleration curve from MT downshift timing.
      human.gear=physics.automaticGear(human.speed,human.gear);
      field.update(dt,track,human,true);
      human.update(dt,{throttle:true},track,false,0);
      assert(Math.abs(cpu.speed-human.speed)<1e-8,track.course.name+' '+mode+' impact '+impact+' tick '+j);
    }
    assert.equal(cpu.wallScrub,0);
  }
}
function checkPillars(track){
  const field=new AIPackManager(),human=new physics.PlayerCarPhysics();
  const cpu=field.cars[38];
  field.cars.splice(0,38);
  const unit=track.course.metresPerUnit;
  for(const row of track.course.hall.rows)for(const x of row.slice(1))for(const offset of [.4,2.05,2.44]){
    const ds=80*dt,start=row[0]*unit-ds,lateral=(x*unit+offset)*track.direction;
    field.resetForRollingStart(track);
    human.resetForRollingStart(track,'AT',start-300);
    Object.assign(cpu,{speed:80,s:start,totalDistance:start,lateral,gear:4});
    // Carry the same lateral position through the swept plinth test.
    field.skid=cpu.id;
    field.update(dt,track,human,true);
    Object.assign(human,{s:start,totalDistance:start,speed:80,lateral,gear:4});
    const event={};
    human.advance(track,ds,event);
    assert(event.pillarSide && cpu.speed<80);
    assert.equal(cpu.speed,human.speed);
    assert.equal(cpu.wallRecovery,human.wallRecovery);
    assert.equal(cpu.lateral,human.lateral);
    assert.equal(field.lateralSpeed[cpu.id],human.lateralVel);
  }
}
for(const course of [undefined,cairn,redrock,coast]){
  const track=new SpeedwayTrack(course);
  // Hold the road geometry constant while testing each course's pace profile.
  const frame={...track.sampleAt(0),curvature:0,bank:0};
  track.sampleAt=()=>frame;
  let normal;
  for(const mirror of [false,true]){
    track.setMirror(mirror);
    if(course?.hall)checkPillars(track);
    for(const mode of ['AT','MT']){checkTow(track,mode);checkBarrier(track,mode);}
    const pass=checkPursuit(track);
    if(mirror)assert.deepEqual(pass,normal);
    else normal=pass;
    const [a,b]=pack.cars,car=pack.cars[38],side=track.direction;
    Object.assign(car,{s:0,lateral:0,speed:90});
    Object.assign(player,{s:9,lateral:0,speed:87});
    Object.assign(a,{s:4,lateral:side*3.8,speed:90});
    pack.driveRival(dt,car,player,-9,track,11.5);
    assert.equal(pack.passSide[car.id],-side);
    pack.passSide[car.id]=0;
    Object.assign(b,{s:4,lateral:-side*3.8,speed:90});
    pack.driveRival(dt,car,player,-9,track,11.5);
    assert.equal(pack.passSide[car.id],0);
  }
}
const seeds=[0,.08,.37,.61,.89];
for(const name of ['BW','FC']){
  if(['BW','FC'].includes(process.argv[2]) && process.argv[2]!==name)continue;
  const track=new SpeedwayTrack(name==='FC'?cairn:undefined);
  // Also exercise the real Fort Cairn spline across the finish line.
  if(name==='FC'){
    const pass=checkPursuit(track);
    track.setMirror(true);
    assert.deepEqual(checkPursuit(track),pass);
    track.setMirror(false);
  }
  const baseline=encounters(track);
  track.setMirror(true);
  assert.deepEqual(encounters(track),baseline);
  console.log(name,baseline);
  if(process.argv.includes('--encounters'))continue;
  for(const transmission of ['AT','MT'])for(const quick of [true,false]){
    const results=[];
    for(const seed of seeds){
      track.setMirror(false);
      const normal=race(track,transmission,quick,seed);
      track.setMirror(true);
      const mirror=race(track,transmission,quick,seed);
      assert.deepEqual(mirror,normal,[name,transmission,quick,seed].join(' '));
      results.push(normal);
    }
    const covers=results.flatMap(r=>r.covers),passes=results.flatMap(r=>r.passes);
    console.log(JSON.stringify({name,transmission,quick,longestClearSeconds:results.map(r=>r.longestClearSeconds),ranks:results.map(r=>r.ranks),lead:results.map(r=>r.lead),hits:results.map(r=>r.hits),walls:results.map(r=>r.walls),covers:covers.length,near:covers.filter(c=>c[1]).length,pressure:covers.filter(c=>c[2]).length,moved:covers.filter(c=>c[3]).length,passes:passes.length,closePass:passes.filter(c=>c[1]).length,retakes:results.flatMap(r=>r.retakes).length,attacks:passes.filter(c=>pack.cars[c[0]].attack>.5).length,patient:passes.filter(c=>pack.cars[c[0]].attack<-.5).length}));
  }
}
