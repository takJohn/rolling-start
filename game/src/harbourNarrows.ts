import * as T from 'three';
import type {SpeedwayTrack} from './track';

// A second crossing on the inner harbour. Its west approach meets the
// barricades at the quay. The through traffic disappears inside the toll plaza.
export function narrows(track:SpeedwayTrack,root:T.Group){
  const group=new T.Group();
  group.name='Inner harbour • Shinminato crossing';
  root.add(group);
  const V=T.Vector3,up=new V(0,1,0);
  const rows:{matrix:T.Matrix4,colour:number}[]=[];
  function box(x:number,y:number,z:number,w:number,h:number,d:number,colour:number){
    rows.push({matrix:new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z),colour});
  }
  function beam(a:T.Vector3,b:T.Vector3,w:number,h:number,colour:number){
    const z=b.clone().sub(a),len=z.length();z.normalize();
    const x=(Math.abs(z.y)>.999?new V(0,0,1):up.clone()).cross(z).normalize();
    rows.push({matrix:new T.Matrix4().makeBasis(x,z.clone().cross(x),z)
      .scale(new V(w,h,len+.08)).setPosition(a.clone().lerp(b,.5)),colour});
  }
  const steel=0x263749,shadow=0x101e30,lit=0x8cbccc,white=0xdcfcff,gold=0xffb365;
  const road=track.trackToWorld(992,track.wallAt(992),.24);
  const axis=track.sampleAt(992).right.setY(0).normalize();
  road.addScaledVector(axis,58-track.wallAt(992));
  const center=(x:number,y=0,z=0)=>{
    const f=T.MathUtils.smoothstep(x,road.x,60);
    return new V(x,T.MathUtils.lerp(road.y,21,f)+y,T.MathUtils.lerp(road.z,-875,T.MathUtils.smoothstep(x,road.x,-5))+z);
  };
  const edge=(x:number,y:number,z:number)=>{
    const p=center(x,y);
    const side=center(x+.1).sub(center(x-.1)).cross(up).normalize();
    return p.addScaledVector(side,z);
  };
  // Use longer deck panels after the approach levels out. Keep short
  // sections through the transition so the rails follow the curve.
  for(let x=road.x;x<845;){
    const next=x<61?x+5:Math.min(845,x+98);
    for(const [y,z,w,h,c] of [[-1.4,0,18,2.8,steel],[-2.9,0,15,.66,shadow],
      [.45,8.7,.62,1.1,lit],[.45,-8.7,.62,1.1,lit],[-.28,9,.12,.23,gold]]){
      beam(edge(x,y,z),edge(next,y,z),w,h,c);
    }
    x=next;
  }
  for(const x of [-109,-72,-32,22,568,632,696,760,822]){
    const p=center(x);
    box(x,p.y/2-2,p.z,4,p.y,9,steel);
    box(x,p.y-4,p.z,6,2,16,lit);
  }
  for(const x of [95,435]){
    box(x,2,-875,24,7,46,steel);
    box(x,5,-875,21,1,43,lit);
    for(const k of [-1,1]){
      const z=-875+13*k;
      box(x,60,z,8,110,5,lit);
      box(x,62,z+2.53*k,6,106,.24,0x5da2b7);
      for(const side of [-1,1])box(x+side*3.94,63,z,.36,105,5.2,white);
      box(x,115,z,8.5,1.4,5.5,white);
      box(x,116.7,z,1.9,1.9,1.9,0xff3f2e);
    }
    for(const y of [17,52,111]){
      box(x,y,-875,6,4,24,lit);
      box(x,y-2,-875,6.4,.72,24,white);
      for(const k of [-1,1])for(let i=0;i<8;i++){
        const arch=(j:number)=>new V(x,y-10+8*Math.sin(j*Math.PI/16),-875+k*(11-8*(1-Math.cos(j*Math.PI/16))));
        beam(arch(i),arch(i+1),5.7,1.4,white);
      }
    }
  }
  for(const x of [-5,564])box(x,22,-875,6,10,27,steel);
  for(const k of [-1,1]){
    for(const [from,to,low,high] of [[-5,95,0,1],[95,435,1,1],[435,564,1,0]]){
      function cable(t:number){
        const sag=low===high?75*(2*t-1)**2:89*(low?1-t:t)**1.72;
        return new V(from+(to-from)*t,(low===high?40:26)+sag,-875+k*12);
      }
      const n=Math.round((to-from)/7);
      for(let i=0;i<n;i++){
        const p=cable(i/n);
        beam(p,cable((i+1)/n),1.18,1.18,0x9eeeff);
        box(p.x,p.y,p.z,1.94,1.94,1.94,white);
        if(i%2===1)beam(p,center(p.x,0,k*8.8),.39,.39,lit);
      }
    }
    for(let x=0;x<840;x+=25){
      box(x,center(x).y+3,-875+k*8.4,.32,6,.32,steel);
      box(x,center(x).y+6,-875+k*8.4,1.7,.87,1.2,0xffdc99);
    }
  }
  // Sheltered customs lanes on reclaimed islands at either end.
  for(const x of [24,818]){
    box(x,6,-875,64,14,58,steel);
    for(const k of [-1,1])box(x,16,-875+10*k,49,20,2,shadow);
    box(x,26,-875,49,2,27,steel);
    box(x,27,-875,50,.6,28,gold);
    for(let j=-2;j<=2;j++){
      box(x+j*10,22,-864,6,2,.5,0xffedc1);
      box(x+j*10,16,-864,7,5,.3,0x394a5d);
      box(x+j*10,12.5,-850,.28,9,.28,steel);
      box(x+j*10,17,-850,.84,.45,.84,gold);
    }
    for(const k of [-1,1])box(x,13,-875+k*28,64,.44,.4,gold);
  }
  const cube=new T.BoxGeometry(),mat=new T.MeshBasicMaterial({vertexColors:true});
  const normal=cube.attributes.normal,shades=[];
  for(let i=0;i<normal.count;i++){
    const c=.78+.17*normal.getY(i)+.15*normal.getZ(i)-.08*normal.getX(i);
    shades.push(c,c,c);
  }
  cube.setAttribute('color',new T.Float32BufferAttribute(shades,3));
  const span=new T.InstancedMesh(cube,mat,rows.length);
  rows.forEach(({matrix,colour},i)=>{span.setMatrixAt(i,matrix);span.setColorAt(i,new T.Color(colour))});
  group.add(span);
  const count=32,cars=new T.InstancedMesh(cube,mat,count*3);
  cars.frustumCulled=false;
  group.add(cars);
  const m=new T.Matrix4();
  for(let i=0;i<count;i++){
    cars.setColorAt(i*3,new T.Color([0x7f9ab4,0x334261,0xe6d5bb,0x7687a6][i%4]));
    cars.setColorAt(i*3+1,new T.Color(white));
    cars.setColorAt(i*3+2,new T.Color(0xff3421));
  }
  let time=0;
  return (dt:number,s:number)=>{
    time+=dt;
    const p=track.sampleAt(s).pos;
    group.visible=p.z> -1995 && p.z<960 && p.x>-1150 && p.x<2210;
    if(!group.visible)return;
    for(let i=0;i<count;i++){
      const k=i%2?1:-1,z=-875+k*5;
      const x=24+T.MathUtils.euclideanModulo(i*263.3+k*time*(20+k*2),794);
      cars.setMatrixAt(i*3,m.makeScale(4.8,1.6,2).setPosition(x,21.85,z));
      for(const a of [-1,1])cars.setMatrixAt(i*3+(a>0?1:2),m.makeScale(.72,.69,2.1).setPosition(x+k*a*2.4,22.21,z));
    }
    cars.instanceMatrix.needsUpdate=true;
  };
}
