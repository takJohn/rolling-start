import * as T from 'three';
import type {StockCarVisual} from './carMesh';

// Project luminous strips into soft capsules. One additive batch per light set,
// depth-tested against the race scene, with no full-resolution blur pass.
function halos(capacity:number){
  const geo=new T.InstancedBufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  geo.setIndex([0,1,2,0,2,3]);
  function attribute(name:string){
    const a=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4);
    geo.setAttribute(name,a);
    return a;
  }
  const start=attribute('lampA'),end=attribute('lampB'),color=attribute('tint');
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec4 lampA,lampB,tint;
      varying vec4 light;
      varying vec3 coords;
      void main(){
        vec3 a=(modelViewMatrix*vec4(lampA.xyz,1.)).xyz;
        vec3 b=(modelViewMatrix*vec4(lampB.xyz,1.)).xyz;
        float r=lampA.w;
        // Split long strips at setup and orient in projected space so the
        // halo stays on its rail when viewed nearly end-on.
        vec2 delta=(b.xy/max(.1,-b.z)-a.xy/max(.1,-a.z))*max(.1,-.5*(a.z+b.z));
        float len=length(delta);
        vec2 dir=len>.0001?delta/len:vec2(1.,0.);
        vec3 p=position.x>0.?b:a;
        p.xy+=r*(position.x*dir+position.y*vec2(-dir.y,dir.x));
        p.z+=r*.24;
        coords=vec3(position.x*(.5*len/r+1.),position.y,.5*len/r);
        light=vec4(tint.rgb,tint.a*smoothstep(.2,1.8,-p.z)*(1.-smoothstep(65.,155.,-p.z)));
        gl_Position=projectionMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec4 light;
      varying vec3 coords;
      void main(){
        vec2 d=vec2(max(0.,abs(coords.x)-coords.z),coords.y);
        float q=dot(d,d);
        float halo=.57*exp(-5.*q)+.43*exp(-37.*q);
        gl_FragColor=vec4(light.rgb,light.a*halo);
      }`
  });
  const mesh=new T.Mesh(geo,material);
  mesh.frustumCulled=false;
  mesh.renderOrder=5;
  geo.instanceCount=0;
  return {mesh,reset(){geo.instanceCount=0;},
    add(a:T.Vector3,b:T.Vector3,r:number,c:T.Color,power:number){
      const i=geo.instanceCount++;
      start.setXYZW(i,a.x,a.y,a.z,r);end.setXYZW(i,b.x,b.y,b.z,0);
      color.setXYZW(i,c.r,c.g,c.b,power);
    },
    flush(){mesh.visible=geo.instanceCount>0;start.needsUpdate=end.needsUpdate=color.needsUpdate=true;}
  };
}

export function courseBloom(lights:T.InstancedMesh){
  const batch=halos(lights.count*4);
  const m=new T.Matrix4(),c=new T.Color(),a=new T.Vector3(),b=new T.Vector3();
  for(let i=0;i<lights.count;i++){
    lights.getMatrixAt(i,m);lights.getColorAt(i,c);
    if(Math.max(c.r,c.g,c.b)<.75)continue;
    const size=new T.Vector3().setFromMatrixScale(m);
    const beam=size.y>size.x;
    a.set(beam?0:-.46,beam?-.46:0,0).applyMatrix4(m);
    b.set(beam?0:.46,beam?.46:0,0).applyMatrix4(m);
    const width=Math.min(size.x,size.y);
    const count=Math.min(4,Math.ceil(a.distanceTo(b)/2));
    for(let j=0;j<count;j++){
      batch.add(a.clone().lerp(b,j/count),a.clone().lerp(b,(j+1)/count),
        Math.min(2.3,.72+width*2.8),c,count>1?.15:beam?.37:.55);
    }
  }
  // Screen-space quads retain their winding even when the circuit is reflected.
  batch.mesh.material.side=T.DoubleSide;
  batch.mesh.material.forceSinglePass=true;
  batch.flush();
  return batch.mesh;
}

// One depth-tested footprint per visible car. The two patches follow its
// road-plane orientation, independent of wheel travel and body roll.
function reflectedLamps(){
  const plane=new T.PlaneGeometry(3.55,5.4);
  plane.rotateX(-Math.PI/2);
  plane.translate(0,.052,4.52);
  const mat=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      varying vec2 ground;
      varying float amount;
      void main(){
        vec4 view=modelViewMatrix*instanceMatrix*vec4(position,1.);
        ground=uv;
        amount=instanceColor.r*(1.-smoothstep(42.,105.,-view.z));
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      varying vec2 ground;
      varying float amount;
      void main(){
        float x=abs(ground.x-.5)-.18;
        float t=ground.y;
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
        float width=mix(.15,.07,t);
        float streak=exp(-x*x/(width*width));
        float fade=smoothstep(.02,.73,t)*(1.-smoothstep(.79,1.,t));
        gl_FragColor=vec4(1.,.052,.012,amount*fade*streak*(.48+.52*grain));
      }`
  });
  const mesh=new T.InstancedMesh(plane,mat,40);
  mesh.frustumCulled=false;
  mesh.renderOrder=4;
  mesh.visible=false;
  return mesh;
}

export function brakeBloom(scene:T.Scene){
  const batch=halos(80),red=new T.Color(1,.085,.025);
  const a=new T.Vector3(),b=new T.Vector3();
  const reflections=reflectedLamps(),intensity=new T.Color();
  scene.add(batch.mesh,reflections);
  function add(car:StockCarVisual,night:boolean){
    const braking=car.brakeLights.color.r>=.8;
    if(!car.root.visible || (!night && !braking))return;
    car.bodyGroup.updateWorldMatrix(true,false);
    if(night&&car.contact.visible){
      const i=reflections.count++;
      reflections.setMatrixAt(i,car.root.matrixWorld);
      reflections.setColorAt(i,intensity.setScalar(braking?.78:.23));
    }
    for(const side of [-1,1]){
      a.set(.46*side,.757,2.46).applyMatrix4(car.bodyGroup.matrixWorld);
      b.set(.78*side,.757,2.41).applyMatrix4(car.bodyGroup.matrixWorld);
      batch.add(a,b,night ? (braking ? .59 : .47) : .39,red,braking ? .81 : .39);
    }
  }
  return (player:StockCarVisual,cars:{visual:StockCarVisual}[],traffic:boolean,night=false)=>{
    batch.reset();
    reflections.count=0;
    add(player,night);
    if(traffic)for(const car of cars)add(car.visual,night);
    reflections.visible=reflections.count>0;
    if(reflections.visible){
      reflections.instanceMatrix.needsUpdate=true;
      reflections.instanceColor!.needsUpdate=true;
    }
    batch.flush();
  };
}
