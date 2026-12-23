import { baySplash } from './bayAudio';
import * as T from 'three';
import type { SpeedwayTrack } from './track';

// Profile rings run from the flukes to the beak along local +Z. Keep the
// white belly on the underside as the animal pitches into the water.
function dolphin(){
  const xyz:number[]=[],rgb:number[]=[],idx:number[]=[];
  const rings=[
    [-2.75,-.38,.075,.08],[-2.28,-.19,.102,.14],[-1.77,-.04,.16,.225],
    [-1.12,.065,.29,.36],[-.38,.11,.44,.49],[.4,.09,.51,.55],
    [1.04,.065,.485,.48],[1.51,.07,.405,.41],[1.79,.055,.31,.33],
    [1.94,-.02,.23,.19],[2.02,-.12,.16,.094],[2.48,-.115,.095,.069],[2.55,-.11,.018,.025]
  ];
  function vertex(x:number,y:number,z:number,color:number){
    xyz.push(x,y,z);rgb.push(...new T.Color(color).toArray());return xyz.length/3-1;
  }
  const blue=0x245276;
  for(const [i,[z,y,w,h]] of rings.entries())for(let j=0;j<16;j++){
    const a=j*Math.PI/8,k=Math.cos(a);
    const n=vertex(w*Math.sin(a),y+h*k,z,k<-.36?0xf2fcff:k<.1?0x8ac4da:k<.7?0x447fa0:blue);
    if(i){
      const next=j===15?n-15:n+1;
      idx.push(n-16,next-16,n,n,next-16,next);
    }
  }
  // Swept, tapered fins with a raised ridge on the upper surface.
  function fin(points:number[][],ridge:number[]){
    const at=(p:number[])=>vertex(p[0],p[1],p[2],blue);
    const top=at(ridge),edges=points.map(at);
    edges.forEach((a,i)=>idx.push(a,edges[(i+1)%edges.length],top));
  }
  fin([[0,.5,.34],[0,.82,-.08],[0,1.12,-.72],[0,.72,-.53],[0,.46,-.66]],[.095,.69,-.29]);
  for(const side of [-1,1]){
    fin([[0,-.34,-2.39],[1.08*side,-.24,-2.95],[.56*side,-.35,-2.91],[0,-.44,-3.06]],[.36*side,-.29,-2.73]);
    fin([[.38*side,0,1.05],[.85*side,-.34,.38],[1.06*side,-.58,-.16],[.55*side,-.34,.08],[.32*side,-.17,.54]],[.6*side,-.12,.45]);
    const eye=new T.IcosahedronGeometry(.052,1).attributes.position;
    for(let i=0;i<eye.count;i++)idx.push(vertex(.407*side+eye.getX(i),.015+eye.getY(i),1.46+eye.getZ(i),0x06132a));
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.setIndex(idx);geo.computeVertexNormals();
  return geo;
}

export function buildPod(track:SpeedwayTrack,root:T.Group){
  const pod=new T.Group();pod.name='Final lap dolphins';pod.visible=false;root.add(pod);
  const geometry=dolphin();
  const school=new T.InstancedMesh(geometry,new T.MeshPhongMaterial({
    vertexColors:true,side:T.DoubleSide,shininess:54,specular:0xb6eaff,emissive:0x102439
  }),12);
  const spray=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshBasicMaterial({color:0xf1fcff}),12*32);
  for(const mesh of [school,spray]){mesh.frustumCulled=false;mesh.count=0;pod.add(mesh)}
  // Capture the authored shore once. Mirroring the parent reflects the pod too.
  const swimmers=Array.from({length:12},(_,i)=>{
    const row=Math.floor(i/3),lane=i%3;
    const s=4550+row*99+lane*15;
    const p=track.trackToWorld(s,33+lane*9+row%2*3).setY(0);
    const dir=track.sampleAt(s).tangent.setY(0).normalize();
    return {p,dir,heading:Math.atan2(dir.x,dir.z),start:s-173+lane*4,
      height:6.6+1.35*Math.sin(i*1.9),speed:13+lane*1.2,size:lane===1?.94:1.16,age:-1};
  });
  const m=new T.Matrix4(),tilt=new T.Matrix4(),pos=new T.Vector3(),posScale=new T.Vector3();
  return (dt:number,s:number,lap:number)=>{
    const active=lap===track.course.laps && s>4320 && s<5060;
    pod.visible=active;school.count=spray.count=0;
    if(!active){for(const fish of swimmers)fish.age=-1;return}
    for(const f of swimmers){
      if(s<f.start || f.age>4)continue;
      f.age=f.age<0?0:f.age+dt;
      const half=Math.sqrt(f.height/4.905),u=f.age-half-.28;
      const y=f.height-4.905*u*u;
      if(y>-3){
        pos.copy(f.p).addScaledVector(f.dir,u*f.speed).setY(y);
        m.makeRotationY(f.heading).multiply(tilt.makeRotationX(Math.atan2(9.81*u,f.speed)));
        m.scale(posScale.setScalar(f.size)).setPosition(pos);
        school.setMatrixAt(school.count++,m);
      }
      for(const sign of [-1,1]){
        const age=u-sign*half;
        if(age<0 || age>.93)continue;
        if(age<dt)baySplash(track,pos.copy(f.p).addScaledVector(f.dir,sign*half*f.speed),sign===1);
        for(let j=0;j<16;j++){
          const r=age*(2+j%5),a=j*2.4;
          pos.copy(f.p).addScaledVector(f.dir,sign*half*f.speed+age*3);
          pos.x+=r*Math.cos(a);pos.z+=r*Math.sin(a);
          pos.y=.07+Math.max(0,age*(5+j%6-11*age));
          const w=(1-age)*.39;
          spray.setMatrixAt(spray.count++,m.makeScale(w,.1+pos.y*.34,w).setPosition(pos));
        }
      }
    }
    school.instanceMatrix.needsUpdate=spray.instanceMatrix.needsUpdate=true;
  };
}
