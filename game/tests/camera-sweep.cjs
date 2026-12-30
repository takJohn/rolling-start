// Run with node tests/camera-sweep.cjs after npm install. No browser or GPU required.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { compileFunction } = require('node:vm');
const ts = require('typescript');
const THREE = require('three');

// Use the real track spline, camera and car transforms. Skip only rendering.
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
const {harbour}=load('harbour',{'./harbourRamps':load('harbourRamps'),'./harbourScene':{buildHarbour:()=>()=>{}}});
const {coast}=load('coast',{'./riviera':{buildRiviera:()=>()=>{}}});
const {cairn}=load('cairn',{'./fort':{buildFort:()=>()=>{}}});
const {redrock}=load('redrock',{'./canyon':{buildCanyon:()=>()=>{}}});
const file=fs.readFileSync(path.join(__dirname,'../src/main.ts'),'utf8');
const methods=file.slice(file.indexOf('  private get gridFlyover'),file.indexOf('  private lanFrame('));
const code=ts.transpileModule('class Rig {'+methods+'}',{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
const Rig=new Function('THREE','layout','ROLLING_START_SECONDS',code+';return Rig;')(THREE,{back:'Space'},physics.ROLLING_START_SECONDS);
const V=THREE.Vector3,dt=1/60;
function makeRig(track,player,cameraMode){
  return Object.assign(new Rig(),{player,camera:new THREE.PerspectiveCamera(58,16/9,.3,1800),track,phase:'racing',cameraMode,
    keys:new Set(),pad:{held:()=>false},touch:{lookingBack:false},pause:{shakeScale:1},reducedMotion:{matches:false},
    flightView:0,flightSide:0,incidentView:0,travelYaw:0,slideView:0,exitYaw:0,exitTime:0,roll:0,rollSpeed:0,
    pitch:0,pitchSpeed:0,bump:new V(),bumpVelocity:new V()});
}
// Measure positions against the local road below the eye, not against
// the car's tangent. These checks cover asphalt, rails and car framing.
// Decorative structures and other cars require WebGL replay review.
const failures=[];
let framesChecked=0;
function hoodError(rig,direction){
  const mount=rig.player.worldQuat.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rig.pitch,0,rig.roll)));
  return new V(0,-2.75,-32).normalize().applyQuaternion(mount).angleTo(direction)*180/Math.PI;
}
function measure(track,mirror,side,drift){
  track.setMirror(mirror);
  const p=new physics.PlayerCarPhysics();
  p.resetForRollingStart(track,'AT',0);
  const rigs=[0,1,2,3].map(i=>makeRig(track,p,i));
  const peaks=rigs.map(()=>({})),prev=[],frames=[];
  const bends=rigs.map(()=>({last:0,sum:0,dir:0}));
  const d=track.direction;
  // Sweep at 60 m/s so each metre is a frame. Keep the offset constant
  // relative to either edge, with and without sustained drift. These are
  // stress poses, not a claim that a player can drive through every pillar.
  for(let s=0;s<=track.totalLength+1;s++){
    p.s=s%track.totalLength;p.totalDistance=s;p.speed=60;
    p.lateral=side*d*(track.wallAt(p.s)-(drift?2.65:1.3));
    p.driftAngle=drift*d*.5;p.rearSlip=drift?1:0;p.lateralVel=-drift*d*7;
    p.syncTransform(track);
    const frame=track.sampleAt(p.s);
    const values=[];
    for(const rig of rigs){
      const {camera:cam,cameraMode:m}=rig;
      if(!s)for(let i=0;i<90;i++)rig.updateCamera(dt);
      rig.updateCamera(dt);cam.updateMatrixWorld();
      framesChecked++;
      const view=cam.getWorldDirection(new V());
      const yaw=Math.atan2(view.dot(frame.right),view.dot(frame.tangent))*180/Math.PI;
      const peak=(name,x)=>{
        assert(Number.isFinite(x),'Invalid '+[track.course.id,m,s]);
        if(!peaks[m][name]||peaks[m][name][0]<x)peaks[m][name]=[x,s];
      };
      let road=frame;
      const delta=new V();
      for(let n=0;n<5;n++){
        delta.subVectors(cam.position,road.pos);
        const along=delta.dot(road.tangent)/Math.max(.4,1-road.curvature*delta.dot(road.right));
        road=track.sampleAt(road.s+along);
      }
      delta.subVectors(cam.position,road.pos);
      peak('wall',Math.abs(delta.dot(road.right))-track.wallAt(road.s));
      peak('ground',-delta.dot(road.up));
      if(m<2){
        for(const x of [-1,1])for(const z of [-2.34,2.34]){
          const v=new V(x,.4,z).applyQuaternion(p.worldQuat).add(p.worldPos).project(cam);
          peak('crop',Math.max(Math.abs(v.x),Math.abs(v.y)));
        }
      }
      if(m===3){
        peak('hood',hoodError(rig,view));
      }
      const old=prev[m];
      const heading=Math.atan2(view.x,-view.z)*180/Math.PI;
      if(old){
        if(!mirror&&!side){
          const k=(heading-old.heading+540)%360-180,b=bends[m];
          if(Math.abs(k)>.001){
            if(k*b.dir<0){
              if(s-b.last<70&&Math.abs(b.sum)>.05){
                console.log('Short reversal',track.course.id,m,b.last,s,b.sum.toFixed(3),'deg');
                peak('short',Math.abs(b.sum));
              }
              b.last=s;b.sum=0;
            }
            b.dir=Math.sign(k);
          }
          b.sum+=k;
        }
        const rate=yaw-old.yaw;
        if(old.rate!=null)peak('jerk',Math.abs(rate-old.rate));
        peak('step',old.q.angleTo(cam.quaternion)*180/Math.PI);
        peak('yaw',Math.abs(rate));
      }
      prev[m]={yaw,heading,q:cam.quaternion.clone(),rate:old?yaw-old.yaw:null};
      values.push(cam.position.x*d,cam.position.y,cam.position.z,view.x*d,view.y,view.z);
    }
    frames.push(values);
  }
  // Negative wall/ground means clearance; leave room for the near plane.
  const limits={wall:-.1,ground:-.3,crop:1,hood:.01,step:4,yaw:1,jerk:.8,short:.3};
  peaks.forEach((measurements,m)=>{
    for(const [key,[value,station]] of Object.entries(measurements)){
      if(value>limits[key])failures.push({id:track.course.id,m,mirror,side,drift,key,station,value});
    }
  });
  if(process.env.VERBOSE&&!mirror)console.log(track.course.id,side,drift,peaks);
  return frames;
}
// Overlapping zero-input runs through real tyre physics. End the trace
// at first contact so a bounce cannot count as an unexplained reversal.
function release(track){
  let runs=0,hits=0,count=0,error=0;
  const flags=new Set();
  for(const mirror of [false,true]){
    track.setMirror(mirror);
    const p=new physics.PlayerCarPhysics();
    const rigs=[0,1,2,3].map(i=>makeRig(track,p,i));
    for(let start=0;start<track.totalLength;start+=30)for(const speed of [55,80]){
      p.resetForRollingStart(track,'AT',start);
      p.setPracticeLaunch(track,speed,0);
      runs++;
      let last=0,changes=0;
      for(const rig of rigs)Object.assign(rig,{travelYaw:0,slideView:0,pitch:0,pitchSpeed:0,roll:0,rollSpeed:0});
      for(let i=0;i<720&&p.totalDistance<start+220;i++){
        const ev=p.update(1/120,{steerAxis:0,brake:false,throttle:true,selectedGear:4},track,false,0);
        if(ev.wallHitIntensity||ev.pillarSide||p.wallRecovery||p.spinning||p.crash.active){hits++;break}
        if(i%2)continue;
        if(Math.abs(p.lateralVel)>.5){
          const sign=Math.sign(p.lateralVel);
          if(last&&last!==sign&&++changes>=2)flags.add(Math.round(p.s/10)*10);
          last=sign;
        }
        for(const rig of rigs){
          rig.updateCamera(dt);
          count++;
          const dir=rig.camera.getWorldDirection(new V());
          assert(Number.isFinite(dir.x+dir.y+dir.z));
          if(rig.cameraMode===3){
            error=Math.max(error,hoodError(rig,dir));
          }
        }
      }
    }
  }
  console.log(track.course.name,{runs,hits,count,error,flags:[...flags]});
  assert(error<.01,'Bonnet aim deviated from chassis');
}
for(const course of [undefined,cairn,redrock,coast,harbour]){
  const track=new SpeedwayTrack(course);
  for(const [side,drift] of [[0,0],[-1,0],[1,0],[-1,-1],[1,1],[-1,1],[1,-1]]){
    const normal=measure(track,false,side,drift),mirror=measure(track,true,side,drift);
    normal.forEach((r,i)=>r.forEach((x,j)=>{
      assert(Math.abs(x-mirror[i][j])<1e-5,'Mirror mismatch '+[track.course.id,side,drift,i,j]);
    }));
  }
  release(track);
  console.log(track.course.name,track.totalLength.toFixed(1)+' m, both layouts swept');
}
console.log(framesChecked,'constant-pose camera frames checked');
assert.deepEqual(failures,[],'Camera limits exceeded '+JSON.stringify(failures));
