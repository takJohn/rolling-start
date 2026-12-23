import * as T from 'three';

// On the far western waterfront, beyond the bend at the last bridge tower.
// Keep the light projection on the water in the same coordinate frame.
export const wheel={x:-749,z:530,y:102,r:79,yaw:.86};
export const spectrum=`
  vec3 festival(float angle,float t){
    // A pair of slow white sweeps along the champagne rim.
    float sweep=smoothstep(.7,1.,cos(2.*angle-.42*t));
    return mix(vec3(1.,.683,.393),vec3(.62,.88,1.),sweep)*(.72+.28*sweep);
  }`;

export function harbourWheel(root:T.Group){
  const {x,z,y,r,yaw}=wheel;
  const site=new T.Group(),clock={value:0};
  site.name='Harbour City • 西埠頭大観覧車';
  site.position.set(x,y,z);
  site.rotation.y=yaw;
  root.add(site);
  const V=T.Vector3,up=new V(0,1,0),mats:T.Matrix4[]=[],colours:number[]=[],modes:number[]=[];
  const steel=0x5c78a6,white=0xcffbff,amber=0xffca6a,ink=0x17203b;
  // 0 stays fixed, 1 turns with the rim, 2 follows its pin but hangs plumb.
  function add(m:T.Matrix4,c:number,mode=0,pin=0,led=0){
    mats.push(m);
    colours.push(c);
    modes.push(mode,pin,led);
  }
  function box(a:number,b:number,d:number,w:number,h:number,l:number,c:number,mode=0,pin=0,led=0){
    add(new T.Matrix4().makeScale(w,h,l).setPosition(a,b,d),c,mode,pin,led);
  }
  function rod(a:T.Vector3,b:T.Vector3,w:number,c:number,led=0){
    const q=new T.Quaternion().setFromUnitVectors(up,b.clone().sub(a).normalize());
    add(new T.Matrix4().compose(a.clone().lerp(b,.5),q,new V(w,a.distanceTo(b)+.12,w)),c,led?1:0,0,led);
  }
  const radial=(a:number,radius:number,d:number)=>new V(radius*Math.cos(a),radius*Math.sin(a),d);
  // Quay, passenger hall, illuminated promenade and piled access walk.
  box(0,1-y,0,151,9,64,ink);
  box(0,6-y,0,152,1.3,65,steel);
  box(0,10-y,0,63,7,30,0x264477);
  box(0,12-y,0,64,3,31,amber);
  box(0,14-y,0,69,1.6,36,white);
  box(191,6-y,0,234,1.4,9,steel);
  // Steps down to the passenger launch on the city side of the quay.
  box(318,1-y,0,26,3.2,53,ink);
  box(318,2.8-y,0,26.4,.5,53.5,steel);
  box(310,7.3-y,0,14,.72,43,white);
  for(let i=0;i<12;i++)box(308+i,4.6-i*.33-y,0,1.04,4.1,8,steel);
  for(const side of [-1,1]){
    box(310,5-y,18*side,1.4,4.2,1.4,ink);
    box(318,3-y,26*side,25,.48,.58,amber);
    for(let i=0;i<4;i++)box(331,2-y,side*(3+7*i),1.32,4.4,1.32,ink);
  }
  for(const side of [-1,1]){
    box(0,6-y,32.6*side,152,.57,.6,amber);
    box(191,7-y,4*side,234,.53,.52,amber);
    for(let i=0;i<10;i++)box(82+i*24,1-y,3*side,2,11,2,ink);
    for(const dir of [-1,1]){
      rod(new V(dir*48,6-y,side*18),new V(0,0,side*8),4.2,steel);
      rod(new V(dir*48,6-y,side*20),new V(0,0,side*10.2),1.45,white);
      box(dir*48,9-y,side*18,11,6,10,steel);
    }
    for(let i=-6;i<=6;i++){
      box(i*11,9-y,side*28,.52,6,.52,steel);
      box(i*11,12-y,side*28,1.64,1.45,1.64,amber);
    }
  }
  // Double-faced bearing housing and a trussed A-frame on either side.
  box(0,0,0,8,8,24,ink);
  for(const side of [-1,1]){
    box(0,0,12.2*side,4,4,.65,white);
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6;
      rod(radial(a,6,12*side),radial(a+Math.PI/6,6,12*side),1.1,amber);
    }
    for(const dir of [-1,1]){
      const frame=(k:number,outer:number)=>new V(dir*((48+outer*6)*(1-k)+outer*1.6),
        (6-y)*(1-k),side*(18-10*k));
      rod(frame(0,-1),frame(1,-1),1.55,steel);
      for(let j=0;j<9;j++)rod(frame(j/9,j%2?-1:0),frame((j+1)/9,j%2?0:-1),.83,0x96aabb);
    }
  }
  for(let j=-6;j<=6;j++)box(j*4.7,12-y,0,.59,3.5,31.3,ink);
  const n=36,step=Math.PI*2/n;
  for(let i=0;i<n;i++){
    const a=i*step;
    for(const side of [-1,1]){
      const d=side*3.5;
      for(const v of [0,.5]){
        const p=a+v*step;
        rod(radial(p,r,d),radial(p+step/2,r,d),1.13,white,1.22);
      }
      rod(radial(a,7,d),radial(a+side*step,r-6,d),.55,0x87a6c3,-1);
      rod(radial(a,r,d),radial(a+step/2,r-6,d),.51,0x8facc6,-1);
      rod(radial(a+step/2,r-6,d),radial(a+step,r,d),.51,0x8facc6,-1);
    }
    for(const radius of [10,42,r-6]){
      rod(radial(a,radius,0),radial(a+step,radius,0),radius===42?.44:.95,0xc1e6fc,-1);
    }
    const u=r*Math.cos(a),v=r*Math.sin(a);
    box(u,v,0,1.7,1.7,8.8,white,2,a);
    box(u,v-1,0,1.06,2.3,1.1,steel,2,a);
    // Glazed pods have an overhanging roof, separate mullions, a
    // reflected sky band and a tapered enamel foot below the sill.
    const enamel=i%6===0?0xd75e52:0x8baabb;
    box(u,v-2,0,4.9,.71,4.94,enamel,2,a);
    box(u,v-2.47,0,4.7,.23,4.7,amber,2,a);
    box(u,v-3.7,0,4.4,2.35,4.5,0x203854,2,a);
    box(u,v-3,0,4.45,.6,4.56,0x5887ad,2,a);
    for(const k of [-1,0,1])box(u+2.12*k,v-3.7,0,.19,2.4,4.63,0xc6d5da,2,a);
    box(u,v-5.31,0,4.66,1.08,4.65,enamel,2,a);
    box(u,v-6.06,0,3.74,.49,3.78,ink,2,a);
  }
  const g=new T.BoxGeometry();
  g.setAttribute('motion',new T.InstancedBufferAttribute(new Float32Array(modes),3));
  // Preserve the projected silhouette at its real distance. Only the
  // last 80 metres of the depth buffer compress distant wheel geometry.
  // Both passes use the same mapping and stay behind nearby buildings.
  const project=`
    vec4 wheelClip(vec3 point){
      vec4 view=modelViewMatrix*vec4(point,1.);
      vec4 clip=projectionMatrix*view;
      float beyond=-view.z-1720.;
      if(beyond>0.){
        float depth=1720.+79.*beyond/(79.+beyond);
        clip.z=clip.w*(-projectionMatrix[2][2]+projectionMatrix[3][2]/depth);
      }
      return clip;
    }`;
  const material=new T.ShaderMaterial({
    uniforms:{clock},
    vertexShader:`
      ${project}
      attribute vec3 motion;
      uniform float clock;
      varying vec3 light;
      ${spectrum}
      void main(){
        vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
        float a=clock*.024;
        mat2 spin=mat2(cos(a),sin(a),-sin(a),cos(a));
        if(motion.x>1.5){
          vec2 pin=${r.toFixed(1)}*vec2(cos(motion.y),sin(motion.y));
          p.xy+=spin*pin-pin;
        }else if(motion.x>.5) p.xy=spin*p.xy;
        light=instanceColor*(.8+.2*normal.z);
        if(motion.z>0.) light=motion.z*festival(atan(p.y,p.x),clock);
        gl_Position=wheelClip(p);
      }`,
    fragmentShader:`
      varying vec3 light;
      void main(){
        gl_FragColor=vec4(light,1.);
        #include <colorspace_fragment>
      }`
  });
  const wheelMesh=new T.InstancedMesh(g,material,mats.length);
  mats.forEach((m,i)=>{wheelMesh.setMatrixAt(i,m);wheelMesh.setColorAt(i,new T.Color(colours[i]))});
  site.add(wheelMesh);
  // A local halo gives the lamps a bloom falloff without a screen pass.
  const halo=new T.Mesh(new T.PlaneGeometry(2*(r+18),2*(r+18)),new T.ShaderMaterial({
    uniforms:{clock},transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
    vertexShader:`${project} varying vec2 xy;
      void main(){xy=position.xy;gl_Position=wheelClip(position);}`,
    fragmentShader:`
      uniform float clock;
      varying vec2 xy;
      ${spectrum}
      void main(){
        float d=length(xy),rim=abs(d-${(r-1).toFixed(1)});
        float glow=.17*exp2(-rim*.47)+.23*exp2(-d*.12);
        glow+=.016*(1.-smoothstep(64.,83.,d));
        gl_FragColor=vec4(festival(atan(xy.y,xy.x),clock),glow);
        #include <colorspace_fragment>
      }`
  }));
  // The standard CPU frustum would reject the wheel before projection.
  wheelMesh.frustumCulled=halo.frustumCulled=false;
  // Only reject against the four screen edges. The custom depth mapping
  // keeps the distant wheel visible beyond the normal far plane. Include
  // the fixed promenade and the full orbit of the suspended cabins.
  const bounds=new T.Box3().setFromCenterAndSize(new V(),new V(2*(r+18),2*(r+18),32));
  const unit=new T.Box3(new V(-.5,-.5,-.5),new V(.5,.5,.5));
  const item=new T.Box3();
  mats.forEach((m,i)=>{
    if(modes[i*3]===0)bounds.union(item.copy(unit).applyMatrix4(m));
  });
  bounds.expandByScalar(1);
  const clip=new T.Matrix4(),view=new T.Frustum(),corner=new V();
  wheelMesh.onBeforeRender=(_renderer,_scene,camera)=>{
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(wheelMesh.matrixWorld);
    view.setFromProjectionMatrix(clip);
    for(let i=0;i<4;i++){
      const plane=view.planes[i],n=plane.normal,{min,max}=bounds;
      corner.set(n.x>0?max.x:min.x,n.y>0?max.y:min.y,n.z>0?max.z:min.z);
      if(plane.distanceToPoint(corner)<0){wheelMesh.count=0;break}
    }
  };
  wheelMesh.onAfterRender=()=>{wheelMesh.count=mats.length};
  site.add(halo);
  return (dt:number)=>{clock.value+=dt};
}
