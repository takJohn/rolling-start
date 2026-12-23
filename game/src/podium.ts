import * as T from 'three';
import {createStockCarMesh,type CarLivery} from './carMesh';
import type {SpeedwayTrack} from './track';
import type {Daylight} from './daylight';

export type ParadeScene={
  renderer:T.WebGLRenderer,scene:T.Scene,track:SpeedwayTrack,daylight:Daylight
};

// The race has already finished on Harbour City. Keep the scenery and light rig,
// but leave the raced cars, their damage, and all timing state untouched.
export function parade({renderer,scene,track,daylight}:ParadeScene,liveries:CarLivery[],onTime:(time:number)=>void){
  const hidden=scene.children.filter(o=>o.visible&&o!==track.group&&(o instanceof T.Group||o instanceof T.Mesh));
  hidden.forEach(o=>o.visible=false);
  const group=new T.Group();
  scene.add(group);
  const cars=liveries.map(livery=>{
    const car=createStockCarMesh(livery);
    car.root.traverse(o=>{if(o instanceof T.Mesh&&!o.material.transparent)o.castShadow=true});
    group.add(car.root);
    return car;
  });
  const camera=new T.PerspectiveCamera(48,1,.25,1800);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const strips=new T.PlaneGeometry(.075,.165);
  const foil=new T.MeshBasicMaterial({side:T.DoubleSide});
  const count=reduced?0:620;
  const rain=new T.InstancedMesh(strips,foil,count);
  rain.frustumCulled=false;
  rain.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const palette=[0xffcf19,0xf83961,0x69eaff,0xfff9de,0xff9336];
  const pieces=Array.from({length:count},(_,i)=>{
    rain.setColorAt(i,new T.Color(palette[i%5]));
    return {x:Math.random()*23-11.5,y:Math.random()*11,z:Math.random()*46-23,spin:Math.random()*5+2};
  });
  group.add(rain);
  const basis=new T.Matrix4(),back=new T.Vector3(),aim=new T.Vector3(),paper=new T.Object3D();
  const road=track.sampleAt(0),rail=track.sampleAt(0);
  const shots=[
    // Home straight, suspension bridge, illuminated city and waterfront.
    {start:-256,speed:34,behind:false,side:1},
    {start:10580,speed:43,behind:true,side:-1},
    {start:85,speed:32,behind:false,side:1},
    {start:10950,speed:39,behind:true,side:-1}
  ];
  let t=0,frame=0,last=performance.now(),travel=0;
  function draw(now:number){
    frame=requestAnimationFrame(draw);
    const dt=Math.min(.07,(now-last)/1000);last=now;
    if(document.hidden)return;
    t+=dt;
    const shot=shots[Math.floor(t/8)%shots.length],phase=t%8;
    const s=shot.start+phase*shot.speed;
    travel+=dt*shot.speed;
    const aspect=renderer.domElement.width/renderer.domElement.height;
    const portrait=aspect<1;
    const rear=shot.behind;
    const sweep=reduced?0:Math.sin((phase/8-.5)*2.7)*shot.side;
    const spread=portrait?3.12:3.75;
    for(let i=0;i<3;i++){
      const car=cars[i],lane=i===0?0:(i===1?-1:1)*spread;
      const distance=s-(i===0?0:2.6+i*.45+.45*Math.sin(t*.85+i));
      track.sampleAt(distance,road);
      car.root.position.copy(road.pos).addScaledVector(road.right,lane).addScaledVector(road.up,.05);
      car.root.quaternion.setFromRotationMatrix(basis.makeBasis(road.right,road.up,back.copy(road.tangent).negate()));
      car.setWheelTravel(travel,shot.speed,track.tunnelShade(road.s),track,lane);
    }
    track.sampleAt(s,road);
    const focus=cars[0].root.position;
    // Allow for the trailing pair and the results strip at the bottom of the frame.
    const distance=(rear?16.5:10)+Math.max(0,1.35/aspect-1)*5.5;
    track.sampleAt(s+(rear?-distance:distance),rail);
    camera.position.copy(rail.pos).addScaledVector(rail.right,sweep*(portrait?1.1:3.4))
      .addScaledVector(rail.up,(rear?4.45:2.45)+.75*sweep);
    camera.up.copy(rail.up);
    camera.aspect=aspect;
    camera.fov=T.MathUtils.clamp(63/aspect,39,79);
    aim.copy(focus).addScaledVector(road.up,1.05).addScaledVector(road.tangent,-1.5);
    camera.lookAt(aim);camera.updateProjectionMatrix();
    rain.position.copy(road.pos);rain.quaternion.copy(cars[0].root.quaternion);
    for(let i=0;i<count;i++){
      const p=pieces[i];
      const z=(p.z+23+travel*.91)%46-23;
      const y=11-(p.y+t*(1.45+p.spin*.13))%11;
      paper.position.set(p.x+Math.sin(t*1.8+i)*.68,y,z);
      paper.rotation.set(t*p.spin,p.x+t*3,p.z+t*2);
      paper.scale.setScalar(y<.3||Math.abs(z-(rear?distance:-distance))<2.7?0:1);
      paper.updateMatrix();rain.setMatrixAt(i,paper.matrix);
    }
    rain.instanceMatrix.needsUpdate=true;
    track.updateScenery(dt,road.s,0,focus);
    track.shutter.value=0;
    daylight.follow(focus,road.tangent);
    renderer.render(scene,camera);
    onTime(t);
  }
  draw(last);
  return ()=>{
    cancelAnimationFrame(frame);
    group.removeFromParent();
    hidden.forEach(o=>o.visible=true);
    rain.dispose();strips.dispose();foil.dispose();
    // Tyres, shadow, geometry and paint textures are shared with the race.
    for(const car of cars)for(const part of car.bodyGroup.children)((part as T.Mesh).material as T.Material).dispose();
  };
}
