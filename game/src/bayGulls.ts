import * as T from 'three';
import type {SpeedwayTrack} from './track';

// One flock mesh for all three locations. Wing beats are offset per bird,
// with a slower second joint at the black primaries and long gliding intervals.
export function bayGulls(track:SpeedwayTrack,root:T.Group){
  const positions:number[]=[],colors:number[]=[],indices:number[]=[];
  const white=0xfffcef,grey=0x97aec6,black=0x18243a;
  function vertex(x:number,y:number,z:number,c:number){
    positions.push(x,y,z);colors.push(...new T.Color(c).toArray());
    return positions.length/3-1;
  }
  for(const k of [-1,1]){
    let last=-1;
    for(const [x,h,front,back,col] of [
      [.08,0,.27,-.37,white],[.81,.29,.21,-.37,grey],[1.23,.25,.28,-.24,grey],
      [1.74,.14,.01,-.4,white],[1.83,.1,-.04,-.41,black],[2.26,.04,-.57,-.63,black]
    ]){
      const i=vertex(k*x,h,front,col);
      vertex(k*x,h-.06,back,col);
      if(last>=0)indices.push(last,last+1,i,i,last+1,i+1);
      last=i;
    }
  }
  // Rounded chest, swept tail, white head and amber bill. Forward is +Z.
  let prev=-1;
  for(const [z,y,r,c] of [[-1,.12,.035,grey],[-.52,.03,.14,white],[.06,0,.24,white],
      [.45,.08,.17,white],[.64,.18,.19,white],[.79,.18,.095,0xffb526],[1,.14,.01,0xffa40c]]){
    const base=positions.length/3;
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      vertex(r*Math.cos(a),y+r*Math.sin(a),z,c);
      if(prev>=0){
        const j=(i+1)%6;
        indices.push(prev+i,base+i,base+j,prev+i,base+j,prev+j);
      }
    }
    prev=base;
  }
  indices.push(vertex(-.35,.11,-1.14,white),vertex(.35,.11,-1.14,white),vertex(0,0,-.33,white));
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  const clock={value:0};
  const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  material.onBeforeCompile=shader=>{
    shader.uniforms.gullTime=clock;
    shader.vertexShader='uniform float gullTime; attribute float beat;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float span=abs(position.x);
      if(span>.36){
        float cycle=gullTime*15.+beat;
        float flap=smoothstep(-.15,.68,sin(gullTime*1.4+beat));
        float arm=min(span,1.17), tip=max(0.,span-1.17);
        float a=flap*.58*sin(cycle), b=flap*.89*sin(cycle-.83);
        transformed.x=sign(position.x)*(arm*cos(a)+tip*cos(b));
        transformed.y+=arm*sin(a)+tip*sin(b);
      }
    `);
  };
  const birds=new T.InstancedMesh(geometry,material,21);
  geometry.setAttribute('beat',new T.InstancedBufferAttribute(Float32Array.from({length:birds.count},(_,i)=>i*2.399),1));
  birds.name='Crescent Bay gulls';
  birds.frustumCulled=false;
  root.add(birds);
  // Centre the outer flocks just ahead of the calls at 3050 and 4860.
  // The bridge flock stays between the cables and away from the towers.
  const routes=[[3119,17,22,26,59],[3960,24,30,34,49],[4915,0,8,31,24]].map(([s,x,w,l,h])=>{
    const frame=track.sampleAt(s);
    const right=frame.right.clone().setY(0).normalize();
    const along=new T.Vector3(right.z,0,-right.x);
    return {origin:frame.pos.clone().setY(h).addScaledVector(right,x),right,along,w,l};
  });
  const pose=new T.Object3D(),velocity=new T.Vector3();
  return (dt:number)=>{
    const t=clock.value+=dt;
    for(let i=0;i<birds.count;i++){
      const {origin,right,along,w,l}=routes[Math.floor(i/7)];
      const j=i%7,a=t*(.36+.013*j)+j*2.4,cs=Math.cos(a),sn=Math.sin(a);
      pose.position.copy(origin).addScaledVector(right,w*cs).addScaledVector(along,l*sn);
      pose.position.y+=j*1.42+1.7*Math.sin(a*2+.65*j);
      velocity.copy(right).multiplyScalar(-w*sn).addScaledVector(along,l*cs);
      pose.rotation.set(-.11*Math.cos(2*a+.65*j),Math.atan2(velocity.x,velocity.z),.21+.28*sn*sn,'YXZ');
      pose.scale.setScalar(.79+.067*(i%4));
      pose.updateMatrix();
      birds.setMatrixAt(i,pose.matrix);
    }
    birds.instanceMatrix.needsUpdate=true;
  };
}
