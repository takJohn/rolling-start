import * as T from 'three';
import {citrusStation as station} from './bayStories';
import type {Art} from './bayArt';
import type {SpeedwayTrack} from './track';

// Four shallow crates on the stall's rail-side shelf. Their actual fruit and
// boards become the debris, so breaking them never adds a render pass.
export function citrusDisplay(track:SpeedwayTrack,root:T.Group,{beam}:Art){
  const unit=track.course.metresPerUnit??1;
  const rim=track.wallAt(station),centre=rim+1.06;
  const at=(s:number,x:number,y:number)=>track.trackToWorld(s,x,y);
  for(const x of [rim+.59,rim+1.53]){
    beam(at(station-4.3,x,1.34),at(station+4.3,x,1.34),.22,0x215448,.16);
    for(const z of [-3,3]){
      const s=station+z;
      beam(at(s,x,-.41),at(s,x,1.34),.16,0x215448);
    }
  }

  const material=new T.MeshLambertMaterial({flatShading:true});
  function batch(name:string,g:T.BufferGeometry,count:number){
    const mesh=new T.InstancedMesh(g,material,count);
    // Receive the street shadows without a second pass casting debris shadows.
    mesh.receiveShadow=true;
    mesh.name=name;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    root.add(mesh);
    return mesh;
  }
  const fruit=batch('Market oranges',new T.IcosahedronGeometry(1),36);
  const timber=batch('Citrus crate slats',new T.BoxGeometry(),28);
  const pieces:{
    mesh:T.InstancedMesh;i:number;s:number;x:number;y:number;yaw:number;size:T.Vector3;
    lift:number;across:number;forward:number;spin:number;land:number;radius:number;
  }[]=[];
  const transform=new T.Object3D();
  let oranges=0,boards=0;
  for(let j=0;j<4;j++){
    const s=station+(j-1.5)*2.1;
    const {right}=track.sampleAt(s);
    const yaw=Math.atan2(-right.z,right.x);
    function add(mesh:T.InstancedMesh,x:number,y:number,z:number,w:number,h:number,d:number,color:number){
      const i=mesh===fruit?oranges++:boards++;
      mesh.setColorAt(i,new T.Color(color));
      const seed=i+(mesh===fruit?0:41);
      const rand=(n:number)=>.5+.5*Math.sin(seed*n+1.2*n);
      const lift=mesh===fruit?6+rand(19)*7:4+rand(9)*4;
      const radius=mesh===fruit?h:.22;
      const land=(lift+Math.sqrt(lift*lift+48*(y-radius)))/24;
      pieces.push({mesh,i,s:s+z,x:centre+x,y,yaw,size:new T.Vector3(w,h,d),
        lift,radius,land,
        across:mesh===fruit?7+rand(3.8)*15:-1-rand(7)*3,
        forward:mesh===fruit?.36+.82*rand(8):.16+.33*rand(8),spin:rand(5)*22-11});
    }
    add(timber,0,1.48,0,.64,.14,2.02,0x8e4121);
    for(const side of [-1,1]){
      for(const y of [1.67,1.97])add(timber,side*.71,y,0,.1,.22,2.02,y<1.8?0xbf6726:0xffbc62);
      add(timber,0,1.81,side*.95,1.34,.56,.11,0xeb953f);
    }
    for(let k=0;k<9;k++){
      const top=k>=6,r=top?.286:.31;
      add(fruit,top?0:k%2?.315:-.315,top?2.32:1.85,(k%3-1)*.59,r,r,r,
        [0xff6506,0xff9b0b,0xff7b04,0xffb219][(j+k)%4]);
    }
  }
  // Cache the banked road frames before the track is scaled or mirrored.
  // The whole effect shares the course transform and needs no per-frame samples.
  const frames=Array.from({length:161},(_,i)=>track.sampleAt(station+i-80));
  const pos=new T.Vector3(),next=new T.Vector3();
  function draw(time:number,speed:number){
    const u=time*(1-.34*time),fade=1-T.MathUtils.smoothstep(time,1.02,1.36);
    // Wood tumbles towards the pavement, away from the chase lens.
    for(const p of pieces){
      if(!p.mesh.visible||p.i>=p.mesh.count)continue;
      const s=p.s+speed*p.forward*u;
      const x=p.x-p.across*u;
      const b=time-p.land;
      const y=b<0?p.y+time*(p.lift-12*time):p.radius+Math.max(0,b*(5-12*b));
      const t=s-station+80,i=Math.floor(t),a=frames[i],c=frames[i+1];
      pos.copy(a.pos).addScaledVector(a.right,x).addScaledVector(a.up,y);
      next.copy(c.pos).addScaledVector(c.right,x).addScaledVector(c.up,y);
      transform.position.lerpVectors(pos,next,t-i);
      transform.rotation.set(time*p.spin,p.yaw+time*4,time*7);
      transform.scale.copy(p.size).multiplyScalar(fade);
      transform.updateMatrix();
      p.mesh.setMatrixAt(p.i,transform.matrix);
    }
    fruit.instanceMatrix.needsUpdate=true;
    if(timber.visible)timber.instanceMatrix.needsUpdate=true;
  }
  let age=-1,velocity=0,previousLap=0,slowFrames=0;
  function reset(){
    age=-1;previousLap=slowFrames=0;
    fruit.count=oranges;
    fruit.visible=timber.visible=true;
    fruit.frustumCulled=timber.frustumCulled=true;
    draw(0,0);
  }
  reset();
  fruit.computeBoundingSphere();timber.computeBoundingSphere();
  track.roadside={
    reset,
    scrape(s,side,speed){
      if(age>=0||side!==track.direction||Math.abs(speed)<2)return;
      // Four 2.1-unit crates plus half the car's length in metres.
      if(Math.abs(s-station*unit)>4.2*unit+2.2)return;
      age=0;
      velocity=T.MathUtils.clamp(speed/unit,-68,68);
      fruit.frustumCulled=timber.frustumCulled=false;
    }
  };
  return (dt:number,lap:number)=>{
    if(previousLap>0&&lap>0&&lap!==previousLap&&age>=0)reset();
    previousLap=lap;
    if(age<0||age>=1.36)return;
    // The burst is shorter than the global render budget's sampling window.
    // Drop the boards and halve the fruit once, with no flicker on recovery.
    slowFrames=dt>.019 ? slowFrames+1 : 0;
    if(slowFrames===3){
      timber.visible=false;
      fruit.count=oranges/2;
    }
    age+=dt;
    if(age>=1.36)fruit.visible=timber.visible=false;
    else draw(age,velocity);
  };
}
