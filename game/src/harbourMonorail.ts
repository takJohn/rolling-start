import { railPiers } from './harbourPiers';
import * as T from 'three';
import type {SpeedwayTrack} from './track';

// A straddle-beam train above the seawall. Track distance is signed from
// the chequered flag, increasing towards the drivers nearing the finish.
export function monorail(track:SpeedwayTrack,root:T.Group){
  const V=T.Vector3,up=new V(0,1,0);
  const silver=0xc9dae5,shadow=0x334862,glass=0x112b43,aqua=0x3455ce,ice=0x8dffff;
  const group=new T.Group();group.name='Harbour • Seafront line';root.add(group);
  // The rising sightline from the chase camera clears the grandstand roof,
  // with room above the train for the low pass at the end of the straight.
  const offset=44,deck=38.5,straight=356,r=142,arc=Math.PI*r/2,stop=straight+arc+168;
  function guide(s:number){
    const f=Math.abs(s)-straight;
    if(f<=0)return new V(offset,deck,s);
    const t=Math.min(f,arc)/r;
    return new V(offset+r*(1-Math.cos(t))+Math.max(0,f-arc),deck,Math.sign(s)*(straight+r*Math.sin(t)));
  }
  const items:{m:T.Matrix4,c:number}[]=[];
  function beam(a:T.Vector3,b:T.Vector3,w:number,h:number,c:number){
    const z=b.clone().sub(a),len=z.length();z.normalize();
    const x=(Math.abs(z.y)>.999?new V(0,0,1):up.clone()).cross(z).normalize();
    items.push({m:new T.Matrix4().makeBasis(x,z.clone().cross(x),z)
      .scale(new V(w,h,len+.045)).setPosition(a.clone().lerp(b,.5)),c});
  }
  const piers=railPiers(group,5.3,2.85,ice);
  const n=80;
  for(let i=0;i<n;i++){
    const p=guide((2*i/n-1)*stop),q=guide((2*(i+1)/n-1)*stop);
    const across=q.clone().sub(p).cross(up).normalize();
    const at=(v:T.Vector3,x:number,y:number)=>v.clone().addScaledVector(across,x).addScaledVector(up,y);
    beam(at(p,0,-1),at(q,0,-1),2.8,2,0x657b94);
    beam(at(p,0,-.28),at(q,0,-.28),3.25,.34,silver);
    beam(at(p,0,-1.9),at(q,0,-1.9),3.36,.25,silver);
    for(const k of [-1,1]){
      beam(at(p,k*1.44,-.99),at(q,k*1.44,-.99),.16,.98,shadow);
      beam(at(p,k*1.56,-.7),at(q,k*1.56,-.7),.14,.14,i%4===0?0xffbd58:ice);
      beam(at(p,k*1.55,-1.49),at(p,k*1.55,-.43),.23,.3,silver);
    }
    if(i%2===0){
      const s=(2*i/n-1)*stop;
      const normal=guide(s+1).sub(guide(s-1)).cross(up).normalize();
      const joint=piers.add(at(p,0,-2.025),normal);
      beam(at(p,0,-deck-2),joint,1.64,1.68,0x647997);
      beam(at(p,0,-deck+1),at(p,0,-deck+4),5.4,5.4,shadow);
    }
  }
  piers.finish();
  // Each terminal connects to a low ferry landing via a pair of lift shafts.
  for(const k of [-1,1]){
    const station=(x:number,y:number,z:number)=>new V(offset+r+x,deck+y,k*(straight+r)+z);
    for(const i of [-1,1]){
      beam(station(8,0,i*5),station(173,0,i*5),5.8,1.6,shadow);
      beam(station(8,6,i*5),station(173,6,i*5),6,.28,ice);
      beam(station(8,3,i*7),station(173,3,i*7),.49,6,glass);
      for(let x=9;x<=173;x+=20)beam(station(x,0,i*7),station(x,7,i*7),.48,.48,silver);
      for(let x=12;x<170;x+=40)
        beam(station(x,-2.5,0),station(x,-.7,i*7),1.2,.8,silver);
      beam(station(153,1-deck,i*7),station(153,6,i*7),5,8,0x42667e);
      beam(station(153,1-deck,i*9.5),station(153,6,i*9.5),.22,.65,ice);
      beam(station(132,.84-deck,i*14),station(181,.84-deck,i*14),.46,.45,aqua);
    }
    beam(station(132,-deck,0),station(181,-deck,0),28,2,shadow);
    beam(station(7,6.7,0),station(174,6.7,0),17,1,silver);
    beam(station(172,-1,-8),station(172,-1,8),3,2,shadow);
    beam(station(172,-deck-1,0),station(172,-2,0),6,9,shadow);
  }
  const mat=new T.MeshBasicMaterial({vertexColors:true}),cube=new T.BoxGeometry();
  const normals=cube.attributes.normal,shade=[];
  for(let i=0;i<normals.count;i++){
    const k=.79+.19*normals.getY(i)-.09*normals.getX(i);
    shade.push(k,k+.012,k+.035);
  }
  cube.setAttribute('color',new T.Float32BufferAttribute(shade,3));
  function instances(name:string,count:number){
    const o=new T.InstancedMesh(cube,mat,count);o.name=name;group.add(o);return o;
  }
  const way=instances('Waterfront guideway',items.length);
  items.forEach(({m,c},i)=>{way.setMatrixAt(i,m);way.setColorAt(i,new T.Color(c))});
  // Local +Z is the direction of travel. Keep the carriages rigid as each
  // pair of bogies rounds the curve from the covered terminal.
  const carParts:{local:T.Matrix4,car:number}[]=[];
  const count=8,pitch=19.4;
  items.length=0;
  for(let car=0;car<count;car++){
    function box(x:number,y:number,z:number,w:number,h:number,d:number,c:number){
      const m=new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z);
      items.push({m,c});carParts.push({local:m,car});
    }
    box(0,2.39,0,3.76,3.94,18.87,0xf4f6ff);
    box(0,2.81,0,3.85,1.69,18.95,glass);
    box(0,1.47,0,3.88,.74,18.99,aqua);
    box(0,1.02,0,3.88,.12,18.99,0xffab4a);
    box(0,4.44,0,3.39,.27,18.42,0x8da4bd);
    if(car>0)box(0,2.32,9.66,2.92,3.2,.58,shadow);
    if(!car||car===count-1){
      const end=!car?1:-1;
      box(0,2.87,end*9.48,3.51,1.39,.14,0x285166);
      box(0,2.87,end*9.55,.11,1.6,.07,glass);
      box(0,3.9,end*9.48,1.85,.32,.19,0xffb554);
      box(0,1.55,end*9.52,3.63,.63,.09,glass);
      box(0,.65,end*9.51,2.3,.45,.23,shadow);
      for(const k of [-1,1])
        box(1.28*k,1.55,end*9.59,.77,.49,.23,!car?0xfffcee:0xf54939);
    }
    for(const k of [-1,1]){
      box(0,.42,6*k,3.32,1.1,4.2,shadow);
      box(0,4.71,4*k,2.5,.34,3.2,shadow);
      for(let j=-5;j<=5;j++){
        const door=Math.abs(j)===3;
        if(door)box(1.95*k,2.36,j*1.6,.09,3.44,1.62,0xabc4da);
        box((door?2.01:1.94)*k,2.82,j*1.6,.06,1.22,door?1.06:1.38,(j+car)%4?0x507096:0x7798ae);
        box((door?2.03:1.96)*k,3.22,j*1.6,.05,.24,door?1.06:1.38,0xffedbe);
      }
    }
  }
  const train=instances('Seafront • airport express',items.length);
  train.instanceMatrix.setUsage(T.DynamicDrawUsage);
  train.frustumCulled=false;
  items.forEach(({c},i)=>train.setColorAt(i,new T.Color(c)));
  // Two small haloes and diffraction streaks in a single additive pass.
  const glow=new T.BufferGeometry(),points:number[]=[],colors:number[]=[];
  for(const k of [-1,1])for(const [w,h,a] of [[1.58,1.31,.53],[3.3,.16,.76]]){
    for(let i=0;i<12;i++){
      points.push(1.28*k,1.55,9.75);colors.push(.89,.96,1,a);
      for(const j of [i,i+1]){
        const t=Math.PI*j/6;
        points.push(1.28*k+w*Math.cos(t),1.55+h*Math.sin(t),9.75);colors.push(.61,.79,1,0);
      }
    }
  }
  glow.setAttribute('position',new T.Float32BufferAttribute(points,3));
  glow.setAttribute('color',new T.Float32BufferAttribute(colors,4));
  const lamps=new T.Mesh(glow,new T.MeshBasicMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,vertexColors:true,fog:false
  }));
  lamps.name='Airport express lamps';lamps.matrixAutoUpdate=false;group.add(lamps);
  const poses=Array.from({length:count},()=>new T.Matrix4()),matrix=new T.Matrix4();
  const depot=-stop+count*pitch;
  let station=depot,previous=Infinity;
  return (dt:number,s:number,lap:number)=>{
    const d=s>track.totalLength/2?s-track.totalLength:s;
    group.visible=d>-1570&&d<1590;
    if(!group.visible){previous=Infinity;return;}
    // Start a fresh service well out of view on the return across the bay.
    const target=lap>0&&d<0?52+d*.4:-32+d*.51;
    if(d< -1360)station=depot;
    else if(Math.abs(previous-d)>100||lap===0&&d< -280&&d> -328)
      station=T.MathUtils.clamp(target,depot,stop-12);
    else {
      // Small speed corrections time the second train for the last corner.
      // It still travels forward if the driver brakes or stops.
      const speed=d<0?T.MathUtils.clamp(32+(target-station)*.6,26,39):32;
      station=Math.min(stop-12,station+dt*speed);
    }
    previous=d;
    for(let i=0;i<count;i++){
      const u=station-i*pitch,a=guide(u-6),b=guide(u+6);
      poses[i].lookAt(b,a,up).setPosition(guide(u));
    }
    carParts.forEach(({local,car},i)=>train.setMatrixAt(i,matrix.multiplyMatrices(poses[car],local)));
    lamps.matrix.copy(poses[0]);lamps.matrixWorldNeedsUpdate=true;
    train.instanceMatrix.needsUpdate=true;
  };
}
