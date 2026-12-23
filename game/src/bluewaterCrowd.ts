import * as T from 'three';

// Batch spectators by grandstand section for frustum culling. Flat colours
// and an unlit material keep their silhouettes clear under the canopies.
export function railCrowd(){
  const parts:T.Matrix4[]=[], colours:T.Color[]=[], gestures:number[]=[];
  let seed=2941;
  const next=()=> (seed=seed*16807%2147483647)/2147483647;
  const jackets=[0x127dd9,0xe52e40,0xfee43e,0xf7faf5,0x0ab497,0xff822c,0x203c76];
  const skin=[0xf9ae76,0x9b5538,0xfcd6aa,0xbe774d];
  function row(a:T.Vector3,b:T.Vector3,team:number) {
    const distance=a.distanceTo(b), count=Math.floor(distance/1.02);
    const yaw=Math.atan2(b.x-a.x,b.z-a.z);
    for(let i=1;i<count;i++){
      if(next()<.17)continue;
      const origin=a.clone().lerp(b,(i+next()*.23)/count);
      const frame=new T.Matrix4().makeRotationY(yaw).setPosition(origin);
      const shirt=next()<.32?team:jackets[Math.floor(next()*jackets.length)];
      const face=skin[Math.floor(next()*skin.length)], h=.59+next()*.37;
      function box(y:number,z:number,w:number,height:number,d:number,color:number,tilt=0,phase=0){
        const local=new T.Matrix4().makeRotationX(tilt).scale(new T.Vector3(w,height,d)).setPosition(0,y,z);
        parts.push(local.premultiply(frame));
        colours.push(new T.Color(color));
        gestures.push(phase);
      }
      box(h*.5,0,.44,h,.61,shirt);
      box(h+.18,0,.36,.38,.37,face);
      if(next()<.82)box(h+.38,0,.42,.14,.4,next()<.48?0x352637:team);
      if(next()<.34){
        const sign=next()<.5?-1:1;
        box(h+.11,sign*.4,.14,.77,.17,shirt,.32*sign,1+next()*6);
      }
    }
  }
  function finish(parent:T.Group,clock:{value:number}){

    const mat=new T.MeshBasicMaterial();
    mat.onBeforeCompile=s=>{
      s.uniforms.clock=clock;
      s.vertexShader='attribute float gesture; uniform float clock;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        if(gesture>0.){
          float wave=sin(clock*(4.+gesture*.27)+gesture*3.);
          transformed.z+=1.42*(position.y+.5)*wave;
          transformed.y-=.08*(position.y+.5)*wave*wave;
        }`);
    };
    const sections=new Map<string,number[]>();
    parts.forEach((m,i)=>{
      const key=Math.floor(m.elements[12]/122)+','+Math.floor(m.elements[14]/122);
      if(!sections.has(key))sections.set(key,[]);
      sections.get(key)!.push(i);
    });
    for(const ids of sections.values()){
      const geo=new T.BoxGeometry();
      geo.setAttribute('gesture',new T.InstancedBufferAttribute(new Float32Array(ids.map(i=>gestures[i])),1));
      const fans=new T.InstancedMesh(geo,mat,ids.length);
      fans.name='Bluewater rail supporters';
      ids.forEach((id,i)=>{fans.setMatrixAt(i,parts[id]);fans.setColorAt(i,colours[id])});
      parent.add(fans);
    }
  }
  return {row,finish};
}
