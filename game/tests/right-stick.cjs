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
const T=cache.three,physics=load('physics');
const source=fs.readFileSync('src/main.ts','utf8');
const methods=source.slice(source.indexOf('  private get gridFlyover'),source.indexOf('  private loop ='));
const code=ts.transpileModule('class Rig {'+methods+'}',{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
const Rig=new Function('THREE','layout','ROLLING_START_SECONDS',code+';return Rig;')(T,{back:'Space'},5);
for(const course of courses){
 const track=new SpeedwayTrack({...course,scenery:()=>()=>{}});
 for(const mirror of [false,true])for(const mode of [0,1,2,3])for(const hz of [30,60,120]){
  track.setMirror(mirror);
  const player=new physics.PlayerCarPhysics();
  player.resetForRollingStart(track,'AT',0);
  player.lateral=0;player.syncTransform(track);
  const camera=new T.PerspectiveCamera(58,16/9,.3,1800);
  const rig=Object.assign(new Rig(),{player,camera,track,phase:'racing',cameraMode:mode,
    keys:new Set(),pad:{held:()=>false,lookYaw:0},touch:{lookingBack:false},pause:{shakeScale:0},reducedMotion:{matches:false},
    flightView:0,flightSide:0,incidentView:0,travelYaw:0,slideView:0,exitYaw:0,exitTime:0,roll:0,rollSpeed:0,
    pitch:0,pitchSpeed:0,bump:new T.Vector3(),bumpVelocity:new T.Vector3()});
  const hold=(yaw,time)=>{rig.pad.lookYaw=yaw;for(let i=0;i<hz*time;i++)rig.updateCamera(1/hz)};
  rig.phase='countdown';
  for(const seconds of [5,3,2,1]){
    rig.countdownTimer=seconds;
    hold(0,.5);
    const introEye=camera.position.clone(),introView=camera.quaternion.clone();
    hold(Math.PI/2,.5);
    assert(camera.quaternion.angleTo(introView)>.4,'Countdown ignored right stick at '+seconds);
    hold(0,.36);
    assert(camera.position.distanceTo(introEye)<1e-5&&camera.quaternion.angleTo(introView)<1e-5,'Restore countdown camera');
  }
  rig.countdownTimer=0;
  hold(-Math.PI/2,.6);
  const beforeGo=camera.quaternion.clone();
  rig.phase='racing';
  rig.updateCamera(1/hz);
  assert(camera.quaternion.angleTo(beforeGo)<.01,'Glance dropped at GO');
  hold(0,1);
  const eye=camera.position.clone(),q=camera.quaternion.clone(),frame=track.sampleAt(0);
  for(const side of [-1,1,2]){
    hold(side*Math.PI/2,.6);
    const view=camera.getWorldDirection(new T.Vector3());
    assert(side===2?view.dot(frame.tangent)<-.7:view.dot(frame.right)*side>.7,course.name+' mode '+mode+' side '+side);
    hold(0,.36);
    assert.equal(rig.cameraMode,mode);
    assert.equal(rig.glanceYaw,0);
    assert(camera.position.distanceTo(eye)<1e-5&&q.angleTo(camera.quaternion)<1e-5,'Restore exact neutral view');
  }
  // Sample the speed vibration at several distances with shake fully enabled.
  rig.pause.shakeScale=1;
  player.speed=92;
  let vibration=0;
  for(const distance of [17,31,104,208]){
    player.totalDistance=distance;
    rig.updateCamera(1/hz);
    vibration+=Math.abs(rig.heave)+Math.abs(rig.roadPitch);
  }
  assert(vibration>0,'Speed vibration missing from car body');
  if(mode===3){
    // Change only the road ripple phase. Neither the lens nor the horizon should move.
    const steadyEye=camera.position.clone(),steadyView=camera.quaternion.clone();
    for(const distance of [15,61,131]){
      player.totalDistance=distance;
      rig.updateCamera(0);
      assert(camera.position.distanceTo(steadyEye)<1e-6,'Road vibration moved the bonnet camera');
      assert(camera.quaternion.angleTo(steadyView)<1e-6,'Road vibration shook the horizon');
    }
    // Compare the lens in body space, including roll and pitch during a slide.
    for(const reduced of [false,true])for(const drift of [-.62,.45,0]){
      rig.reducedMotion.matches=reduced;
      Object.assign(player,{s:track.totalLength*.31,speed:68,driftAngle:drift,lateralVel:-drift*12,rearSlip:1});
      player.syncTransform(track);
      hold(0,.25);
      const inverse=player.worldQuat.clone().multiply(new T.Quaternion().setFromEuler(
        new T.Euler(rig.pitch,0,rig.roll))).invert();
      const localEye=camera.position.clone().sub(player.worldPos).applyQuaternion(inverse);
      const localView=camera.getWorldDirection(new T.Vector3()).applyQuaternion(inverse);
      assert(localEye.distanceTo(new T.Vector3(0,1.55,-.32))<1e-5,'Bonnet camera moved on the body');
      assert(localView.distanceTo(new T.Vector3(0,-2.75,-32).normalize())<1e-5,'Bonnet drifted away from centre');
    }
  }
 }
 console.log(course.name,'right stick and recentring passed');
}
