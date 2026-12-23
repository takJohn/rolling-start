import * as T from 'three';

// Local coordinates follow the waterfront along -Z. The race triggers
// the flypast once, then the aircraft fly independently of the car.
export function flypast(root:T.Group){
  const V=T.Vector3,paint=0xffbd36,pearl=0xfff8ec,navy=0x076370;
  const xyz:number[]=[],rgb:number[]=[];
  const face=(tint:number,...points:number[][])=>{
    const c=new T.Color(tint);
    for(let i=2;i<points.length;i++){
      for(const p of [points[0],points[i-1],points[i]]){
        xyz.push(...p);rgb.push(c.r,c.g,c.b);
      }
    }
  };
  // A little over four stock cars long. The wing roots, belly intakes and
  // paired exhausts are visible from below as the formation passes overhead.
  const tail=8.5;
  const rings=[[-11.5,.04,.04],[-8,.74,.63],[-5,1.12,.94],[-2,1.52,1.04],
    [2,1.76,1],[6,1.64,.84],[7.5,1.46,.72]];
  const rim=(j:number,i:number)=>{
    const [z,w,h]=rings[j],a=i*Math.PI/5;
    return [w*Math.cos(a),h*Math.sin(a),z];
  };
  for(let i=0;i<10;i++)for(let j=0;j<rings.length-1;j++)
    face(j===0?navy:i===0||i===4?paint:pearl,rim(j,i),rim(j+1,i),rim(j+1,i+1),rim(j,i+1));
  for(const side of [-1,1]){
    const p=(x:number,y:number,z:number)=>[x*side,y,z];
    face(0x174264,p(0,.59,-8),p(.72,.7,-5),p(0,1.72,-5));
    face(0x398cbb,p(0,1.72,-5),p(.72,.7,-5),p(.68,.85,-2),p(0,1.45,-2));
    face(navy,p(0,1.45,-2),p(.68,.85,-2),p(0,.98,0));
    // Swept leading edge, gold recognition stripe and dark clipped tips.
    face(pearl,p(.9,0,-5),p(7.4,.19,2.4),p(7.4,.19,3.9),p(1,0,3.25));
    face(paint,p(1,-.035,-4.86),p(7.4,.155,2.4),p(7.4,.155,3.05),p(1,-.035,-3.12));
    face(navy,p(6.1,.18,.94),p(7.4,.22,2.4),p(7.4,.22,3.9),p(6.1,.18,3.77));
    face(navy,p(1,-.22,4.2),p(4.55,-.1,7.2),p(4.55,-.1,8.3),p(1,-.22,7.45));
    face(paint,p(1,-.25,4.2),p(4.55,-.13,7.2),p(4.55,-.13,7.78),p(1,-.25,5.4));
    face(navy,p(1,.45,1.6),p(2.14,4.08,5.55),p(2.14,4.08,7.2),p(1,.45,7.35));
    face(paint,p(2.14,4.08,5.55),p(2.32,4.7,6.2),p(2.32,4.7,7.2),p(2.14,4.08,7.2));
    const engine=(z:number,r:number,i:number)=>{
      const a=i*Math.PI/4;
      return p(.84+r*Math.cos(a),-.4+r*Math.sin(a),z);
    };
    for(let i=0;i<8;i++){
      face(pearl,engine(-3,.74,i),engine(7,.8,i),engine(7,.8,i+1),engine(-3,.74,i+1));
      face(0x14213c,p(.84,-.4,-3),engine(-3,.74,i),engine(-3,.74,i+1));
      face(0x344058,engine(7,.8,i),engine(tail,.64,i),engine(tail,.64,i+1),engine(7,.8,i+1));
      face(0xff9841,p(.84,-.4,tail),engine(tail,.64,i),engine(tail,.64,i+1));
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.computeVertexNormals();
  const jets=new T.InstancedMesh(geo,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}),3);
  jets.name='Harbour aerobatic team';jets.frustumCulled=false;
  jets.instanceMatrix.setUsage(T.DynamicDrawUsage);
  // A translucent ribbon widens and dissipates behind each nozzle.
  const smoke=new T.BufferGeometry(),steps=28,colors:number[]=[],index:number[]=[];
  for(const tint of [0x11f8e4,0xffc533,0xff3697]){
    const c=new T.Color(tint);
    for(let j=0;j<=steps;j++){
      const i=colors.length/4;
      for(const k of [0,1,0])colors.push(c.r,c.g,c.b,k*(1-j/steps)**1.5);
      if(j<steps)for(const p of [i,i+1])index.push(p,p+1,p+3,p+1,p+4,p+3);
    }
  }
  const pos=new T.BufferAttribute(new Float32Array(colors.length/4*3),3).setUsage(T.DynamicDrawUsage);
  smoke.setAttribute('position',pos);smoke.setAttribute('color',new T.Float32BufferAttribute(colors,4));smoke.setIndex(index);
  const vapour=new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false});
  vapour.forceSinglePass=true;
  const trails=new T.Mesh(smoke,vapour);
  trails.name='Festival smoke';trails.frustumCulled=false;
  const team=new T.Group();team.name='Waterfront flypast';team.visible=false;team.add(jets,trails);root.add(team);
  const pose=new T.Object3D(),point=new V(),next=new V();
  function path(out:T.Vector3,t:number,side:number){
    const fan=Math.max(0,t-3.4);
    // Local X = 0 follows the finish straight, including the smoke history.
    return out.set(side*(24+fan*fan*14),
      36+13*(1-T.MathUtils.smoothstep(t,.8,2.25))+3*t+fan*fan*(10+Math.max(0,fan-1.3)*6.5),
      480-150*t+Math.abs(side)*21+fan*fan*2);
  }
  let elapsed=-1;
  return (dt:number,s:number,lap:number)=>{
    if(s>780 && (s<12330 || lap===0)){elapsed=-1;team.visible=false;return}
    if(lap===1 && s>=12330 && s<12430 && elapsed<0)elapsed=0;
    if(elapsed<0||elapsed>9){team.visible=false;return}
    elapsed+=dt;
    team.visible=true;
    vapour.opacity=.94*(1-T.MathUtils.smoothstep(elapsed,7,9));
    let i=0;
    for(let side=-1;side<=1;side++){
      path(pose.position,elapsed,side);
      path(next,elapsed+.01,side).sub(pose.position);
      pose.rotation.set(Math.atan2(next.y,Math.hypot(next.x,next.z)),Math.atan2(-next.x,-next.z),
        -side*.84*T.MathUtils.smoothstep(elapsed,3.4,5.1),'YXZ');
      pose.updateMatrix();jets.setMatrixAt(side+1,pose.matrix);
      for(let j=0;j<=steps;j++){
        if(j===0)point.set(0,-.4,tail).applyMatrix4(pose.matrix);
        else path(point,elapsed-tail/150-j*.083,side);
        const w=1.24+j*.43;
        for(let k=-1;k<=1;k++)pos.setXYZ(i++,point.x+k*w,point.y+k*w*.42,point.z);
      }
    }
    jets.instanceMatrix.needsUpdate=true;pos.needsUpdate=true;
    return elapsed;
  };
}
