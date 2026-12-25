// Construct real Three.js geometry, stub canvas paint only. No GPU or browser required.
const assert=require('node:assert/strict'),ts=require('typescript'),T=require('three');
const mock=new Proxy(()=>mock,{get:(_,key)=>key==='measureText'?()=>({width:200}):mock});
global.document={createElement:()=>({getContext:()=>mock})};
global.Path2D=class { addPath(){} ellipse(){} roundRect(){} };
const cache={three:T,'./courseProps':{},'./textures':new Proxy({},{get:()=>()=>new T.Texture()}),
  './landscape':{paintClouds(){},addMountainRanges(){},addRubber(){}}};
function load(id) {
  if(cache[id])return cache[id];
  const result=cache[id]={};
  const source=require('fs').readFileSync('src/'+id+'.ts','utf8');
  const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  new Function('exports','require',js)(result,load);
  return result;
}
const {SpeedwayTrack}=load('./track'),{cairn}=load('./cairn');
const track=new SpeedwayTrack(cairn);
// One distinct crossing on alternate laps. Reversing cannot restart it.
const flights=['Loch floatplane','Loch golden eagle','Loch geese'].map(name=>track.group.getObjectByName(name));
for(const mirror of [false,true,false]){
  track.setMirror(mirror);
  track.updateScenery(.02,0,0);
  for(let lap=1;lap<=6;lap++){
    for(let s=800;s<=1100;s+=5)track.updateScenery(5/85,s,lap);
    assert.deepEqual(flights.map(o=>o.visible),[lap===1,lap===3,lap===5]);
    for(let i=0;i<110;i++)track.updateScenery(.1,1100,lap);
    for(const s of [805,825,935,945])track.updateScenery(.02,s,lap);
    assert(flights.every(o=>!o.visible));
  }
}
track.updateScenery(.02);
track.group.updateMatrixWorld();
console.log('Length',track.totalLength,'gate',track.tunnelEntry, track.tunnelExit);
assert(track.totalLength>2450&&track.totalLength<2550);
assert.equal(track.tunnelShade(track.tunnelEntry+12),1);
assert.equal(track.tunnelShade(track.checkpointS),0);
// Use Three's own shader templates to exercise all of the material hooks.
const {Daylight}=load('./daylight');
const scene=new T.Scene();
const light=new Daylight({shadowMap:{},capabilities:{maxTextureSize:2048}},scene,track.group,[]);
const sun=scene.children.find(o=>o.isDirectionalLight);
const fill=scene.children.find(o=>o.isHemisphereLight);
const day=new T.Vector3(255,178,104).normalize();
let sky,water,roadShader;
track.group.traverse(o=>{
 if(!o.isMesh)return;
 const m=o.material;
 const template=m.isMeshPhongMaterial?T.ShaderLib.phong:m.isMeshLambertMaterial?T.ShaderLib.lambert:T.ShaderLib.basic;
 const shader={uniforms:{},vertexShader:template.vertexShader,fragmentShader:template.fragmentShader};
 m.onBeforeCompile(shader,{});
 if(shader.uniforms.skySun)sky=shader;
 if(shader.uniforms.rubberMap)roadShader=shader;
 if(m.isMeshPhongMaterial)water=shader;
});
assert(sky.fragmentShader.includes('dot(rd,skySun)'));
assert(water.fragmentShader.includes('float sparkle'));
assert(roadShader.fragmentShader.includes('vec3(.17,.098,.045)'));
for(const mirror of [false,true,false]){
 track.setMirror(mirror);
 light.setSky(track.sunDirection,true);
 light.follow(new T.Vector3(),new T.Vector3(0,0,-1));
 const dir=sun.position.clone().sub(sun.target.position).normalize();
 assert(dir.distanceTo(sky.uniforms.skySun.value)<1e-9);
 assert.equal(Math.sign(dir.x),mirror?-1:1);
 assert(dir.y<day.y*.65 && dir.y>.3);
 assert.equal(sun.color.getHex(),0xffc27c);
}
light.setSky(day,false);
assert.equal(sun.color.getHex(),0xfff2de);
assert.equal(sun.intensity,3.06);
assert.equal(fill.color.getHex(),0xccdfff);
assert.equal(fill.intensity,1.32);
console.log("Golden-hour materials, mirror lighting and Bluewater reset passed.");

const road=track.samples;
assert.equal(Math.round(Math.max(...road.map(p=>p.pos.y))-Math.min(...road.map(p=>p.pos.y))),45);
// Guard against short pitches and abrupt banking/curvature transitions.
for(const [i,f] of road.entries()){
  const prev=road[(i+road.length-1)%road.length];
  assert(Math.abs(f.tangent.y-prev.tangent.y)<.001);
  assert(Math.abs(f.bank-prev.bank)<.006);
  assert(Math.abs(f.curvature-prev.curvature)<.001);
  if(f.s>220 && f.s<910)assert(f.tangent.y<0);
  if(f.s>1420 && f.s<2300)assert(f.tangent.y>0);
}
const coords=road.map(p=>p.pos.clone());
let meshes=0,faces=0;
const scenery=[];
track.group.traverse(o=>{
  if(!o.isMesh)return;
  meshes++;
  faces+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.count||1);
  o.geometry.computeBoundingSphere();
  assert(Number.isFinite(o.geometry.boundingSphere.radius));
  if(o.material===undefined||o.material.transparent||o.material.side===T.BackSide||o.isInstancedMesh)return;
  if(o.material.side===T.DoubleSide)scenery.push(o);
});
console.log({meshes,faces});
const ray=new T.Raycaster();
const [entrance,exit]=cairn.gallery;
assert.equal(track.tunnelShade(entrance-5),0);
assert.equal(track.tunnelShade(exit+5),0);
assert(track.tunnelShade(entrance+30)>.3 && track.tunnelShade(entrance+30)<.7);
const groves=track.group.children.filter(o=>o.name==='Highland grove');
assert(groves.length>0);
for(const g of groves){
  assert.equal(g.levels.length,2);
  const [near,far]=g.children;
  assert.equal(near.count,far.count);
  assert.deepEqual(near.instanceMatrix.array,far.instanceMatrix.array);
  const change=g.levels[1];
  for(let i=0;i<near.count;i++){
    const m=new T.Matrix4();
    near.getMatrixAt(i,m);
    const root=new T.Vector3().setFromMatrixPosition(m).add(near.position);
    assert(change.distance*(1-change.hysteresis)-root.length()>=239.99,'Close tree changed detail');
  }
  assert(far.geometry.index.count<near.geometry.index.count);
}
const species=new Set([...track.group.children.filter(o=>o.isInstancedMesh),...groves.map(g=>g.children[0])].map(o=>o.geometry));
const solid=[...species].filter(g=>g.type!=='PlaneGeometry');
assert.equal(solid.length,4);
assert.equal(species.size-solid.length,4);
for(const g of solid){
  g.computeBoundingBox();
  const size=g.boundingBox.getSize(new T.Vector3());
  assert(size.x>.5 && size.y>.9 && size.z>.5,'Roadside trees need volume on all axes');
}
for(let i=0;i<8;i++){
  const s=entrance+(exit-entrance)*(i+.5)/8;
  const f=track.sampleAt(s);
  ray.set(track.trackToWorld(s,0,4),new T.Vector3(0,1,0));
  ray.far=16;
  const roof=ray.intersectObjects(scenery,false)[0];
  assert(roof && roof.distance>7,'Gallery roof must clear wide camera');
  ray.set(track.trackToWorld(s,0,6),f.right.clone().setY(0).normalize().negate());
  ray.far=36;
  assert(!ray.intersectObjects(scenery,false).length,'Open views across the loch');
}
console.log("All eight bays have overhead clearance and open sightlines.");
const hits=new Map();
for(let i=0;i<road.length;i+=3){
  const f=road[i];
  for(const l of [-14,0,14]){
    ray.set(f.pos.clone().addScaledVector(f.right,l).addScaledVector(f.up,.04),f.up);
    ray.far=5;
    const [hit]=ray.intersectObjects(scenery,false);
    if(hit){
      const key=scenery.indexOf(hit.object);
      const info=hits.get(key)||[];
      info.push([Math.round(f.s),l,hit.distance.toFixed(2)]);
      hits.set(key,info);
    }
  }
}
for(const [key,h] of hits)console.log('Clearance',key,h.length,h.slice(0,3),h.slice(-3));
assert.equal(hits.size,0,"Scenery crosses a driving lane");
const physics=load('./physics'),{BodyDamage}=load('./bodyDamage');
const liveries=load('./carMesh');
cache['./carMesh']={AI_LIVERIES:liveries.AI_LIVERIES,createStockCarMesh:()=>({setCrash(){},damage:new BodyDamage(),root:new T.Group(),brakeLights:{color:new T.Color()}})};
const {AIPackManager}=load('./ai');
const player=new physics.PlayerCarPhysics(),pack=new AIPackManager(new BodyDamage());
const dt=1/120;
const times=new Map();
for(const mirrored of [false,true]){
  track.setMirror(mirrored);
  for(const [i,f] of road.entries()) assert(f.pos.distanceTo(coords[i].clone().multiply(new T.Vector3(track.direction,1,1)))<1e-6);
  for(const mode of ['AT','MT']){
    // Sample digital inputs at 10 Hz. The red boards are a reference,
    // not a precision trigger. Allow early and late entries on both layouts.
    const bend=cairn.switchback;
    for(const [offset,target] of [[-20,60],[0,68],[25,68],[0,85]]){
      const test=new physics.PlayerCarPhysics();
      test.resetForRollingStart(track,mode);
      Object.assign(test,{s:1870,totalDistance:1870,lateral:track.direction,speed:82,gear:4});
      let steering=0,hit=false,third=false,minimum=Infinity,released=false,upshift=false;
      const mark=bend.brake+offset;
      for(let i=0;i<1200 && test.s<2385;i++){
        const f=track.sampleAt(test.s+12);
        if(i%12===0){
          const demand=f.curvature*106-test.lateral*.12-test.lateralVel*.036;
          steering=Math.abs(demand)>.45?Math.sign(demand):0;
        }
        if(test.s>=mark && test.speed<=target)released=true;
        const brake=(test.s>=mark&&test.s<bend.apex+5&&!released)||
          ((test.s<mark||test.s>bend.exit+10)&&Math.abs(f.curvature)>.0056&&test.speed>84);
        if(test.s>bend.brake+30 && test.speed>=70&&!brake)upshift=true;
        const selectedGear=test.s>=mark&&!upshift&&target<80?3:4;
        const ev=test.update(dt,{throttle:!brake,brake,steerAxis:steering,selectedGear},track,false,0);
        hit ||= ev.wallHitIntensity>0;
        if(test.s>mark&&test.s<bend.exit){
          third ||= test.gear===3;
          minimum=Math.min(minimum,test.speed*physics.MPS_TO_MPH);
        }
      }
      console.log('Pine S',mode,mirrored,offset,target,hit,third,minimum.toFixed(1));
      if(target===85)assert(hit,'Excess entry speed must push wide');
      else{
        assert(!hit&&test.s>=2385&&test.speed*physics.MPS_TO_MPH>180);
        if(!offset)assert(third&&minimum>=140&&minimum<=155);
      }
    }
    // A brake tap and sustained half-lock should hold the downhill arc
    // before unwinding for the gatehouse, in either orientation.
    const slide=new physics.PlayerCarPhysics();
    slide.resetForRollingStart(track,mode);
    const sign=track.direction;
    Object.assign(slide,{s:535,totalDistance:535,lateral:-4*sign,speed:mode==='AT'?87:89,gear:4});
    let held=0,longest=0;
    for(let i=0;i<700 && slide.s<960;i++){
      const steerAxis=slide.s>820?T.MathUtils.clamp(-slide.lateral*.12-slide.lateralVel*.036,-1,1)
        :sign*(i<60?1:.5);
      const event=slide.update(dt,{steerAxis,gasAmount:1,brakeAmount:i<12?1:0,
        shiftDownPressed:i===6,shiftUpPressed:i===72},track,false,0);
      assert(!event.wallHitIntensity);
      held=slide.isDrifting?held+1:0;
      longest=Math.max(longest,held);
    }
    console.log(mode,mirrored,'Keep drift seconds',longest*dt,'gate mph',slide.speed*2.237);
    assert(longest*dt>3 && slide.s>=960 && slide.speed*2.237>185);
    // Compare centreline, moderate and committed inside lines against the same field.
    // The wider grid should reward a clean, deep apex in both transmissions.
    for(const [line,delay,limit,apexLimit] of [[0,0,85,68],[5,15,86.6,71],[9,mode==='MT'?20:15,87.4,71]]){
      const key=mode+line;
      player.resetForRollingStart(track,mode,physics.GRID_DISTANCE);
      pack.resetForRollingStart(track,0,physics.GRID_DISTANCE);
      assert.equal(player.totalLaps,6);
      assert.equal(pack.cars[38].totalDistance-pack.cars[0].totalDistance,19*14);
      for(let i=0;i<600;i++){
        player.update(dt,{throttle:true,selectedGear:4},track,true,0);
        pack.update(dt,track,player,false);
      }
      assert(Math.abs(player.totalDistance)<1);
      let secondLapRank=0,checkpoints=0,finish=0,time=45,ticks=0,contacts=0,leadLap=0;
      while(player.lap<=6 && time>0 && ticks<30000){
        const ai=pack.update(dt,track,player,true);
        const f=track.sampleAt(player.s+12);
        const aim=track.sampleAt(player.s+32,true).curvature;
        const offset=line*T.MathUtils.clamp(aim*200,-1,1);
        const steering=T.MathUtils.clamp(f.curvature*106-(player.lateral-offset)*.12-player.lateralVel*.036,-1,1);
        const {brake:marker,apex,exit}=cairn.switchback;
        const tight=player.s>=marker+delay&&player.s<exit+10;
        const brake=tight?player.s<apex+5&&player.speed>apexLimit:player.speed>limit&&Math.abs(f.curvature)>.0056;
        const selectedGear=tight&&(player.s<apex-5||player.speed<70)?3:4;
        const ev=player.update(dt,{throttle:!brake,brake,steerAxis:steering,selectedGear},track,false,ai.draftFactor);
        if(ev.wallHitIntensity)contacts++;
        if(ev.checkpointReached){checkpoints++;time+=cairn.bonuses[0]}
        if(ev.lapCompleted){finish++;if(finish===2)secondLapRank=pack.getPlayerRank(player);if(player.lap<=6)time+=cairn.bonuses[1]}
        if(!leadLap && pack.getPlayerRank(player)===1)leadLap=player.lap;
        time-=dt;ticks++;
      }
      console.log({mode,line,leadLap,secondLapRank,mirrored,checkpoints,finish,seconds:ticks/120,contacts,rank:pack.getPlayerRank(player)});
      if(mirrored)assert.equal(ticks,times.get(key));
      else times.set(key,ticks);
      assert(secondLapRank>=4,'Front group must remain competitive after lap two');
      if(line===5){
        assert(leadLap===0 || leadLap>=5);
        assert(pack.getPlayerRank(player)<=3,'Moderate line should contest the podium');
      }else if(line){
        assert(leadLap>=5 && leadLap<=6, `${mode} line ${line}, mirror ${mirrored}. Expected lead on lap 5 or 6, got ${leadLap || "no lead"}, finished P${pack.getPlayerRank(player)}`);
        assert.equal(pack.getPlayerRank(player),1);
      }else{
        assert.equal(leadLap,0);
        assert(pack.getPlayerRank(player)<=10,'A tidy conservative run should still reach the top ten');
      }
      assert.equal(contacts,0);
      assert.equal(checkpoints,6);assert.equal(finish,6);
      assert(pack.cars.every(c=>Number.isFinite(c.s)&&Number.isFinite(c.lateral)));
    }
  }
}

// Cover the whole lap, including the handoff to the results camera.
global.document.getElementById=()=>mock;
cache['./buttons']={keycap:()=>''};
const {FinishSequence}=load('./finish');
for(const mirrored of [false,true]) for(const aspect of [16/9,9/16]) for(const lateral of [-12,0,12]){
  track.setMirror(mirrored);
  const car=new physics.PlayerCarPhysics(),finish=new FinishSequence();
  const camera=new T.PerspectiveCamera(60,aspect,.3,1800);
  car.resetForRollingStart(track,'AT');
  Object.assign(car,{s:0,lateral,speed:89});
  finish.start(car,'1ST',false,false,true);
  let pos,q,fov;
  for(let i=0;i<3000&&!finish.complete;i++){
    finish.advance(1/60,car,track);
    if(finish.complete)finish.hide();
    finish.frame(camera,car,track,[]);
    camera.updateMatrixWorld();
    const eye=camera.position.clone().sub(car.worldPos);
    const centre=car.worldPos.clone().addScaledVector(track.sampleAt(car.s).up,.8).project(camera);
    assert(Math.abs(centre.x)<.8&&Math.abs(centre.y)<.8,'Winner left frame at '+car.s);
    if(pos)assert(pos.distanceTo(eye)<1&&q.angleTo(camera.quaternion)<.06&&Math.abs(camera.fov-fov)<.25,'Victory cut at '+car.s);
    pos=eye;q=camera.quaternion.clone();fov=camera.fov;
  }
  assert(finish.complete);
}

// The gatehouse fires on the player's last racing lap, never on the parade.
const {canSalute,reports,reportLength}=load('./cannon');
assert(reports[0]+reportLength<reports[1]);
for(const mirrored of [false,true]) {
  track.setMirror(mirrored);
  const gate=track.tunnelEntry;
  for(const phase of ['title','countdown','racing','runout','finished'])
    for(const practice of [false,true])
      for(let lap=1;lap<=7;lap++)
        for(const d of [166,165,80,1,0,-1])
          assert.equal(canSalute(phase,practice,{lap,totalLaps:6,s:gate-d},gate),
            !practice && phase==='racing' && lap===6 && d<=165 && d>0);
}

const {crowdLevel,terraces}=load('./terraces');
for(const name of ['Keep pavilion','Pine terrace']){
  const stand=track.group.getObjectByName(name);
  assert(stand);
  for(const child of stand.children){
    if(!child.geometry.attributes.color)continue;
    const points=child.geometry.attributes.position;
    for(let i=0;i<points.count;i+=8){
      const x=points.getX(i),z=points.getZ(i);
      assert(!coords.some(p=>(p.x-x)**2+(p.z-z)**2<track.wallOffset**2),name+' crosses barrier');
    }
  }
}
for(const t of terraces)assert.equal(crowdLevel(t.s,track.totalLength),1);
assert.equal(crowdLevel(track.tunnelEntry,track.totalLength),0);
require('./cairn-camera.cjs')({track,physics,FinishSequence,T,ts,assert});
