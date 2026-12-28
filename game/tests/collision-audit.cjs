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
const {harbour}=load('harbour',{'./harbourRamps':load('harbourRamps'),'./harbourScene':{buildHarbour:()=>()=>{}}});
const {coast}=load('coast',{'./riviera':{buildRiviera:()=>()=>{}}});
const {cairn}=load('cairn',{'./fort':{buildFort:()=>()=>{}}});
const {redrock}=load('redrock',{'./canyon':{buildCanyon:()=>()=>{}}});

// node tests/collision-audit.cjs. Keep the game's 120 Hz step at every display rate.
// Exercise real splines and contact handlers without rendering, traffic AI or input latency
// influencing the isolated contact measurements.
const dt=1/120, mph=v=>+(v*physics.MPS_TO_MPH).toFixed(2);
const player=new physics.PlayerCarPhysics(), pack=new AIPackManager(new BodyDamage());
const [cpu,second,third]=pack.cars;
const close=(a,b)=>assert(Math.abs(a-b)<1e-7, a+' vs '+b);
let walls=0, pairs=0, obstacles=0, queues=0, recoveries=0;
const results=[],sideByMode=new Map();
close(physics.recoveryGrip(.25),.6);
close(physics.recoveryGrip(.125),.8);
close(physics.recoveryGrip(0),1);
// Brush, glancing strike, heavy side hit and maximum grounded loss.
for(const [normal,loss] of [[4,.134],[11,.2685],[20,.425],[44,.62]]){
  const car={speed:80,lateral:11.01,wallRecovery:0,wallScrub:0,crash:{flying:false}};
  physics.wallContact(car,11,normal,normal,80,false,dt);
  close(car.speed,80*(1-loss));
  const after=car.speed;
  car.lateral=11.01;
  physics.wallContact(car,11,normal,normal,after,false,dt);
  close(car.speed,after);
}
for(const course of [undefined,cairn,redrock,coast,harbour]){
  const t=new SpeedwayTrack(course);
  // Check the indexed road lookup against an independent linear walk,
  // including exact sample boundaries, negative positions and the lap seam.
  for(const mirror of [false,true]){
    t.setMirror(mirror);
    const road=t.samples;
    let j=0;
    for(let i=0;i<road.length;i++){
      for(const offset of [0,.5]){
        const s=(i+offset)*t.totalLength/road.length;
        while(j+1<road.length && road[j+1].s<=s)j++;
        const a=road[j],b=road[(j+1)%road.length];
        const f=(s-a.s)/Math.max(.0001,(j+1===road.length?t.totalLength:b.s)-a.s);
        const k=a.curvature+(b.curvature-a.curvature)*f;
        assert.equal(t.sampleAt(s,true).curvature,k);
        assert.deepEqual(t.sampleAt(s).pos,a.pos.clone().lerp(b.pos,f));
      }
      assert(t.sampleAt(road[i].s).pos.equals(road[i].pos));
    }
    for(const s of [-1,-.001,0,.001,1]){
      const wrap=t.wrapS(s+t.totalLength);
      assert.deepEqual(t.sampleAt(s+t.totalLength),t.sampleAt(wrap));
      assert.deepEqual(t.sampleAt(s-t.totalLength),t.sampleAt(t.wrapS(s-t.totalLength)));
    }
  }
  t.setMirror(false);
  // Choose the straightest 200 m available to minimise cornering during recovery.
  let start=0,best=Infinity;
  for(let s=100;s<t.totalLength-250;s+=10){
    let bend=0;
    for(let i=0;i<200;i+=5)bend+=Math.abs(t.sampleAt(s+i,true).curvature);
    if(bend<best){start=s;best=bend}
  }
  const reference=new Map();
  for(const mirror of [false,true])for(const mode of ['AT','MT']){
    t.setMirror(mirror);
    const reset=()=>{
      player.resetForRollingStart(t,mode,start);
      pack.resetForRollingStart(t,0,start+400);
      Object.assign(player,{gear:4,speed:80,lateral:0});
      Object.assign(cpu,{s:start,totalDistance:start,lateral:0,speed:80,gear:4});
    };
    const compare=(name,values)=>{
      const key=mode+name;
      if(!mirror)reference.set(key,values);
      else assert.deepEqual(values,reference.get(key),t.course.id+' '+key);
    };
    for(const hand of [-1,1]){
      const side=hand*t.direction;
      for(const [name,velocity,yaw,steer] of [['brush',6,0,0],['side',64,.55,-1],['nose',40,0,1]]){
        let base;
        for(const hz of [30,60,120,240]){
          reset();
          Object.assign(player,{lateral:side*(physics.barrierLimit(t.wallAt(start),yaw)-.001),
            lateralVel:side*velocity,driftAngle:side*yaw,rearSlip:yaw ? .9 : 0,isDrifting:!!yaw,steerInput:side*steer});
          let ticks=0,landings=0,hits=0,peak=0,gripAt,hitSpeed,halfSecond,oneSecond;
          for(let frame=1;frame<=hz*2;frame++){
            while(ticks<Math.floor(frame*120/hz)){
              const ev=player.update(dt,{throttle:true,steerAxis:ticks?0:side*steer},t,false,0);
              if(ev.wallHitIntensity){
                if(hits&&hz===120)console.log('recontact',t.course.id,mode,mirror,hand,name,ticks*dt,player.wallRecovery);
                hits++;
              }
              if(!ticks){
                assert(ev.wallHitIntensity>0,name+' missed '+t.course.id);
                assert.equal(player.crash.flying,name==='nose');
                hitSpeed=player.speed;
              }
              ticks++;
              if(!player.wallScrub&&gripAt===undefined)gripAt=ticks;
              if(ticks===60)halfSecond=player.speed;
              if(ticks===120)oneSecond=player.speed;
              peak=Math.max(peak,player.crash.height);
              if(player.crash.landed)landings++;
            }
          }
          assert.equal(landings,name==='nose'?1:0);
          if(name!=='brush')assert.equal(hits,1);
          const row=[hitSpeed,halfSecond,oneSecond,player.speed,gripAt,peak,hits];
          if(base)assert.deepEqual(row,base);else base=row;
          walls++;
        }
        if(name==='side'){
          if(!sideByMode.has(mode))sideByMode.set(mode,base);
          assert.deepEqual(base,sideByMode.get(mode),'Single impact recovery '+t.course.name);
        }
        compare(hand+name,base);
        results.push({course:t.course.name,mode,mirror,hand,name,values:base});
      }
      // Hold the wheel into the rail, throttle open, for one second.
      reset();
      Object.assign(player,{lateral:side*(t.wallAt(start)-1.141),lateralVel:side*6,steerInput:side});
      let contacts=0;
      for(let i=0;i<120;i++){
        const event=player.update(dt,{throttle:true,steerAxis:side},t,false,0);
        if(event.wallHitIntensity)contacts++;
      }
      assert(contacts>0 && mph(player.speed)<125,'Riding the rail should cost speed');
      compare(hand+'hold',[player.speed,contacts]);
      if(!mirror)console.log('hold',t.course.id,mode,hand,mph(player.speed),contacts);
      // Feed identical contact geometry and velocity to the rival and player handlers.
      for(const velocity of [6,20,38,64]){
        reset();
        const limit=physics.barrierLimit(t.wallAt(start),.55);
        player.lateral=cpu.lateral=side*(limit+.01);
        cpu.slip=.55;pack.lateralSpeed[0]=side*velocity;
        physics.wallContact(player,limit,side*velocity,side*velocity,80,false,dt,t.harbour);
        if(limit+.01>t.halfWidthAt(start))physics.shoulderDrag(player,dt);
        pack.checkBarrier(cpu,t,dt,side*velocity,80);
        close(player.speed,cpu.speed);close(player.wallScrub,cpu.wallScrub);
        close(player.wallRecovery,cpu.wallRecovery);close(player.lateral,cpu.lateral);
        recoveries++;
      }
      for(const [name,a,b,x,gap] of [['rear',60,80,0,-4.9],['front',80,60,0,4.9],
        ['door',80,80,2.2,0],['roll',85,85,.8,-4.9],['spin',55,50,1.55,-4.9]]){
        reset();
        Object.assign(player,{speed:a,lateral:side*x,heading:name==='roll'||name==='spin'?Math.PI:0});
        Object.assign(cpu,{s:start+gap,totalDistance:start+gap,speed:b});
        const hit=()=>pack.resolveContact(player,cpu,gap,t,t.halfWidthAt(start)-2,dt);
        assert(hit()>0,name);
        const row=[player.speed,cpu.speed,player.crash.duration,cpu.crash.duration,player.spinning,pack.spinTime[0]>0];
        compare(hand+name,row);
        if(name==='rear'||name==='front'){
          close(player.speed+cpu.speed,140);close(hit(),0);
          close(player.speed,row[0]);close(cpu.speed,row[1]);
        }
        if(name==='door'){
          close(player.speed,80*.985);close(cpu.speed,80*.985);
          player.lateral=side*x;cpu.lateral=0;
          close(hit(),0);close(player.speed,row[0]);close(cpu.speed,row[1]);
        }
        if(name==='roll')assert(player.crash.flying&&cpu.crash.flying);
        if(name==='spin')assert(player.spinning&&pack.spinTime[0]>0);
        if(!mirror&&mode==='AT'&&hand===1&&!course)console.log(name,row.slice(0,2).map(mph));
        pairs++;
      }
    }
    // Same post-impact speed and scrub, centre of the lane, no wake, no steering.
    // Give Manual a second run using the rival's automatic shift thresholds.
    const remote=new physics.PlayerCarPhysics();
    remote.resetForRollingStart(t,mode,start+300);
    // Keep the rear grid car in the check. Once the tyres recover,
    // its own pace target can cap acceleration. Also check the pole car.
    for(const index of [0,38])for(const shift of [false,true]){
      reset();
      const cpu=pack.cars[index];
      if(index!==0){
        Object.assign(pack.cars[0],{s:start+450,totalDistance:start+450});
        Object.assign(cpu,{gear:4,s:start,totalDistance:start,speed:80});
      }
      for(const car of [player,cpu]){
        car.lateral=t.wallAt(start);
        physics.wallContact(car,t.wallAt(start)-1.14,64,64,80,false,dt,t.harbour);
        close(car.wallScrub,.25);
        close(car.speed,30.4);
        // A second touch during the rebound must not charge another impact.
        const rebound={...car,lateral:t.wallAt(start)};
        physics.wallContact(rebound,t.wallAt(start)-1.14,0,0,rebound.speed,false,dt,t.harbour);
        close(rebound.speed,30.4);
        car.lateral=0;
      }
      const samples=[];
      for(let tick=1;tick<=240;tick++){
        const gear=physics.automaticGear(player.speed,player.gear);
        const selectedGear=mode==='MT'&&shift&&gear!==player.gear?gear:undefined;
        player.update(dt,{throttle:true,selectedGear},t,false,0);
        cpu.wallScrub=Math.max(0,cpu.wallScrub-dt);
        cpu.wallRecovery=Math.max(0,cpu.wallRecovery-dt);
        pack.driveRival(dt,cpu,remote,-300,t,t.halfWidthAt(cpu.s)-2);
        if(shift||mode==='AT'){
          close(player.wallScrub,cpu.wallScrub);
          if(cpu.wallScrub>0)close(player.speed,cpu.speed);
        }
        pack.advance(cpu,t,dt,true);
        if(tick%120===0)samples.push(mph(player.speed),mph(cpu.speed));
      }
      if(shift||mode==='AT'){
        close(samples[0],samples[1]);
        close(samples[2],141.92);
        // The rear driver now reaches its individual pace target within two seconds.
        if(index===38||!t.harbour)close(samples[2],samples[3]);
        else close(samples[3],mode==='AT'?140.28:140.16);
      }else{
        close(samples[2],124.12);
      }
      compare('drive'+index+shift,samples);
      if(index===38&&!mirror&&(!shift||mode==='MT'))console.log('1s and 2s player/CPU mph',t.course.id,mode,shift?'matched shifts':'no input shifts',samples);
    }
    // Isolate responses after the same launch or spin. Keep the other 38 cars
    // beyond the collision and wake zones. No brake or steering applied.
    for(const airborne of [false,true]){
      reset();
      if(airborne)player.crash.launch(80,35,1,true);
      else player.impactSpin(1);
      pack.wreck(cpu,80,35,-1,false,!airborne);
      pack.lateralSpeed[0]=0;
      let pEnd=0,cEnd=0,pLands=0,cLands=0;
      for(let tick=1;tick<=280;tick++){
        player.update(dt,{throttle:true},t,false,0);
        pack.update(dt,t,remote,true);
        if(player.crash.landed)pLands++;
        if(cpu.crash.landed)cLands++;
        if(!pEnd&&!player.crash.flying&&!player.spinning)pEnd=tick;
        if(!cEnd&&!cpu.crash.flying&&!pack.spinTime[0])cEnd=tick;
        if(pEnd&&cEnd)break;
        close(player.speed,cpu.speed);
      }
      assert(pEnd&&cEnd&&Math.abs(pEnd-cEnd)<=1);
      assert.equal(pLands,+airborne);assert.equal(cLands,+airborne);
      compare('settle'+airborne,[pEnd,cEnd]);
      if(!mirror&&!course&&mode==='AT')console.log(airborne?'flight':'spin',pEnd,cEnd);
    }
    // With traction restored, sustained contact still caps acceleration.
    for(const speed of [25,45,65]){
      reset();
      player.wallRecovery=.1;
      player.wallScrub=0;
      player.lateral=t.wallAt(start);
      player.speed=speed+.1;
      physics.wallContact(player,t.wallAt(start)-1.14,0,0,speed,false,dt,t.harbour);
      close(player.speed,speed>(t.harbour?35:55)?speed:speed+.1);
    }
    // Consecutive rail touches at fixed normal speed, before shoulder drag.
    reset();
    for(let i=0;i<30;i++){
      player.lateral=t.wallAt(start);
      physics.wallContact(player,t.wallAt(start)-1.14,4,4,player.speed,false,dt,t.harbour);
    }
    compare('rail',[player.speed]);
    close(mph(player.speed),t.harbour?86.77:154.98);
    if(!mirror&&mode==='AT')console.log('rail',t.course.id,mph(player.speed));
    reset();
    for(const [i,c] of [cpu,second,third].entries()){
      Object.assign(c,{s:start+5*i,totalDistance:start+5*i,speed:80-20*i,lateral:0});
    }
    player.s=start-50;
    pack.separateCars(t,t.roadHalfWidth-2,player);
    const speeds=[cpu,second,third].map(c=>c.speed);
    compare('queue',speeds);
    if(!mirror&&mode==='AT'&&!course)console.log('CPU queue, m/s',speeds);
    // Compare a CPU-to-CPU rear contact with the player-to-CPU test.
    reset();
    Object.assign(second,{s:start+4.9,totalDistance:start+4.9,lateral:0,speed:60});
    pack.separateCars(t,t.roadHalfWidth-2,player);
    compare('cpuRear',[cpu.speed,second.speed]);
    if(!mirror&&mode==='AT'&&!course)console.log('CPU rear mph',mph(cpu.speed),mph(second.speed));
    // A wrong-way impact launches a pair with a third car immediately behind.
    reset();
    Object.assign(player,{heading:Math.PI,speed:85,lateral:.8*t.direction});
    Object.assign(cpu,{s:start-4.9,totalDistance:start-4.9,speed:85});
    Object.assign(second,{s:start-9.9,totalDistance:start-9.9,speed:85,lateral:0});
    pack.resolveContact(player,cpu,-4.9,t,t.roadHalfWidth-2,dt);
    pack.separateCars(t,t.roadHalfWidth-2,player);
    assert.equal(pack.impactCount,2);
    assert(pack.impacts[1].secondary);
    compare('chain',[player.speed,cpu.speed,second.speed,second.crash.duration]);
    queues++;
    if(t.course.hall)for(const [s,...columns] of t.course.hall.rows)for(const x of columns){
      reset();
      const u=t.course.metresPerUnit||1;
      const hit=t.pillarHit(s*u,x*u*t.direction,0,80*dt);
      assert(hit);
      for(const car of [player,cpu])physics.pillarContact(car,hit.push,80*dt,hit.direct);
      close(cpu.speed,player.speed);assert.equal(player.crash.flying,t.harbour);
      assert.equal(cpu.crash.flying,player.crash.flying);
      obstacles++;
    }
  }
}
for(const course of new Set(results.map(r=>r.course)))for(const name of ['brush','side','nose']){
  const rows=results.filter(r=>r.course===course&&r.name===name);
  console.log(course,name,...rows.filter(r=>!r.mirror).map(r=>r.mode+r.hand+' '+r.values.slice(0,4).map(mph).join('/')+' grip '+r.values[4]));
}
console.log({walls,pairs,recoveries,obstacles,queues});
