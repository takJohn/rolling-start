// Check every pair of oriented car bodies using the final world poses.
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
document.getElementById=()=>({querySelector:()=>({replaceChildren(){}}),classList:{remove(){}}});
const {FinishSequence}=load('finish');
const finish=new FinishSequence();
const {PlayerCarPhysics}=load('physics');
cache['./carPaint']={};
const {AI_LIVERIES}=load('carMesh');
const {classify}=load('championship');
cache['./carMesh']={AI_LIVERIES,
  createStockCarMesh:()=>({damage:{reset(){}},setCrash(){},brakeLights:{color:new cache.three.Color()},root:new cache.three.Group()})};
const {AIPackManager}=load('ai');
const T=cache.three;
const delta=new T.Vector3();
function box(){
  return {pos:new T.Vector3(),x:new T.Vector3(),z:new T.Vector3()};
}
function pose(b,p,q){
  b.pos.copy(p);
  b.x.set(1,0,0).applyQuaternion(q);
  b.z.set(0,0,1).applyQuaternion(q);
}
function radius(b,axis){return 1.16*Math.abs(axis.dot(b.x))+2.42*Math.abs(axis.dot(b.z))}
function verify(boxes,label,tick){
  for(let i=0;i<boxes.length;i++)for(let j=0;j<i;j++){
    const a=boxes[i],b=boxes[j];
    if(delta.subVectors(a.pos,b.pos).lengthSq()>32)continue;
    if(![a.x,a.z,b.x,b.z].some(v=>Math.abs(delta.dot(v))>=radius(a,v)+radius(b,v)))
      throw Error(label+' frame '+tick+' cars '+j+' / '+i+' intersect');
  }
}
// A rival alongside the player has no room to move towards the wall.
// The cars ahead must make room, including across the lap seam.
function barrierQueue(track,won){
  const player=new PlayerCarPhysics(),pack=new AIPackManager();
  const boxes=Array.from({length:40},box);
  const side=track.direction,edge=track.halfWidthAt(0)-1.4;
  const nova=AI_LIVERIES.findIndex(l=>l.sponsor==='NOVA');
  assert(nova>=0);
  for(let n=0;n<pack.cars.length;n++){
    const id=(nova+n)%pack.cars.length;
    player.resetForRollingStart(track,'MT',0);
    pack.resetForRollingStart(track);
    Object.assign(player,{speed:86,lateral:side*(edge-2.2)});
    pack.cars.forEach((c,i)=>{
      const slot=(i-id+pack.cars.length)%pack.cars.length;
      const d=slot<3?3+5*slot:-10*slot;
      Object.assign(c,{s:track.wrapS(d),totalDistance:d-(won&&d>0?track.totalLength:0),speed:83,lateral:side*edge});
    });
    const order=classify(pack.cars,player.totalDistance,false);
    const rank=pack.getPlayerRank(player);
    assert.equal(rank,won?1:4);
    finish.start(player,won?'1st':'4th',false,true,won);
    player.syncTransform(track);
    pack.syncVisuals(track);
    if(finish.separateRunout(track,player,pack.cars))pack.syncVisuals(track);
    pose(boxes[0],player.worldPos,player.worldQuat);
    pack.cars.forEach((c,i)=>pose(boxes[i+1],c.visual.root.position,c.visual.root.quaternion));
    verify(boxes,track.course.name+' barrier queue '+AI_LIVERIES[id].sponsor,0);
    assert.equal(player.lateral,side*(edge-2.2));
    assert.equal(player.totalDistance,0);
    assert.deepEqual(classify(pack.cars,player.totalDistance,false),order);
    // Follow Nova for the entire flag shot, including the change in speed
    // as the cars settle into the convoy. The recorded result is locked.
    if(id===nova){
      const dt=1/60;
      for(let frame=1;frame<=6*60;frame++){
        pack.updateRunout(dt,track,player,finish.runoutSpeed);
        finish.advance(dt,player,track,pack.cars);
        pack.syncVisuals(track);
        if(finish.separateRunout(track,player,pack.cars))pack.syncVisuals(track);
        pose(boxes[0],player.worldPos,player.worldQuat);
        pack.cars.forEach((c,i)=>pose(boxes[i+1],c.visual.root.position,c.visual.root.quaternion));
        verify(boxes,track.course.name+' Nova runout',frame);
      }
    }
  }
}
function race(track,won,hz,stress=false){
  const player=new PlayerCarPhysics(),pack=new AIPackManager();
  player.resetForRollingStart(track,'MT',0);
  pack.resetForRollingStart(track);
  const sign=track.direction;
  Object.assign(player,{speed:86,lateral:sign*.8});
  const boxes=Array.from({length:40},box);
  pack.cars.forEach((c,i)=>{
    const d=(won?-.25:.25)-Math.floor(i/2)*10;
    Object.assign(c,{s:track.wrapS(d),totalDistance:d,speed:86-i%5,
      lateral:sign*(i===0?3.6:i===1?-2:i%2?.8:3.6)});

  });
  if(stress==='traffic'){
    // Arrange 39 different closing speeds on either side of the lap seam.
    pack.cars.forEach((car,i)=>{
      const d=(i%3-1)*.37+10*(Math.floor(i/3)-6);
      car.s=track.wrapS(d);
      car.totalDistance=d-(won&&d>0?track.totalLength:0);
      car.lateral=sign*(i%3-1)*3.1;
      car.speed=67+(i*7)%26;
    });
  }else if(stress){
    // Two cars leave the stripe together, a spinning rival behind and a
    // slower backmarker just over the line on the previous lap.
    const rival=pack.cars[0];
    Object.assign(rival,{lateral:player.lateral,s:player.s,totalDistance:player.totalDistance});
    pack.spinTime[3]=.6;
    Object.assign(pack.cars[38],{s:18,totalDistance:18-track.totalLength,lateral:player.lateral,speed:55});
    player.driftAngle=.35;
  }
  const label=track.course.name+' '+sign+' '+won+' '+hz;
  finish.start(player,won?'1st':'3rd',false,true,won);
  const dt=1/hz;
  for(let tick=0;tick<(won?32:8)*hz;tick++){
    if(tick){
      pack.updateRunout(dt,track,player,finish.runoutSpeed);
      finish.advance(dt,player,track,pack.cars);
    }
    player.syncTransform(track);
    pack.syncVisuals(track);
    const distance=player.totalDistance, lateral=player.lateral;
    if(finish.separateRunout(track,player,pack.cars))pack.syncVisuals(track);
    assert.equal(player.totalDistance,distance);
    assert.equal(player.lateral,lateral);
    pose(boxes[0],player.worldPos,player.worldQuat);
    pack.cars.forEach((c,i)=>pose(boxes[i+1],c.visual.root.position,c.visual.root.quaternion));
    verify(boxes,label,tick);
  }
}
for(const course of courses){
  const track=new SpeedwayTrack({...course,scenery:()=>()=>{}});
  for(const mirror of [false,true]){
    track.setMirror(mirror);
    for(const won of [false,true]){
      barrierQueue(track,won);
      for(const hz of [30,120])race(track,won,hz);
      race(track,won,60,true);
      race(track,won,60,'traffic');
    }
  }
  console.log(course.name,'passed');
}

// Exercise the separate championship parade renderer on Harbour City.
let draw;
global.requestAnimationFrame=f=>{draw=f;return 1};
global.cancelAnimationFrame=()=>{};

const {parade}=load('podium');
const city=new SpeedwayTrack({...courses[4],scenery:()=>()=>{}});
city.updateScenery=()=>{};
const scene=new T.Scene();
const daylight={follow(){}};
for(const reduced of [true,false])for(const mirror of [false,true])for(const portrait of [false,true]){
  global.matchMedia=()=>({matches:reduced});
  city.setMirror(mirror);
  const cars=[],boxes=[box(),box(),box()];
  cache['./carMesh'].createStockCarMesh=()=>{
    const root=new T.Group();
    cars.push(root);
    return {root,bodyGroup:new T.Group(),setWheelTravel(){}};
  };
  let frame=0;
  const renderer={domElement:{width:portrait?600:1600,height:900},render(scene,camera){
    camera.updateMatrixWorld();
    for(const car of cars){
      const p=car.position.clone().project(camera);
      assert(Math.abs(p.x)<.9 && Math.abs(p.y)<.9 && Math.abs(p.z)<1,'Podium framing '+[portrait,mirror,frame,p.x,p.y]);
    }
    cars.forEach((c,i)=>pose(boxes[i],c.position,c.quaternion));
    verify(boxes,'Victory Drive',frame++);
  }};
  const stop=parade({scene,track:city,daylight,renderer},[{}, {}, {}],()=>{});
  const start=performance.now();
  for(let i=1;i<=32*120;i++)draw(start+i*1000/120);
  stop();
  assert.equal(frame,3841);
}
console.log('Victory Drive passed in portrait and landscape on both layouts');
