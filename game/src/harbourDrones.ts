import * as T from 'three';

type Light=[number,number,number]; // local x, y and palette index
const tau=Math.PI*2;
function formations(){
  const bloom:Light[]=[],standard:Light[]=[],mirror:Light[]=[];
  // Resample a single petal by distance, not angle. Rotate exact copies
  // around the hub so all five clefts and their highlights line up.
  const sector:Light[]=[];
  for(const n of [72,48]){
    const scale=n===72?1:.66;
    const path:[number,number,number][]=[];
    let length=0;
    for(let i=0;i<=720;i++){
      const u=i*tau/720,v=Math.cos(u);
      const x=24*scale*Math.sin(u)*(1-.42*v);
      const y=15+(1-scale)*21+scale*(26*(1-v)-9*Math.max(0,-v)**28);
      if(i)length+=Math.hypot(x-path[i-1][0],y-path[i-1][1]);
      path.push([x,y,length]);
    }
    let j=1;
    for(let i=0;i<n;i++){
      const d=i*length/n;
      while(path[j][2]<d)j++;
      const [x,y,l]=path[j-1],[u,v,m]=path[j],t=(d-l)/(m-l);
      sector.push([x+(u-x)*t,y+(v-y)*t,n===72?0:1]);
    }
  }
  for(const sign of [-1,1])for(let i=0;i<6;i++)sector.push([sign*(2+i*.85),27+2.45*i,2]);
  for(let k=0;k<5;k++){
    const a=tau*k/5,b=a+tau/10;
    for(const [x,y,c] of sector)bloom.push([x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),c]);
    // One four-point glint between each pair of petals.
    for(let i=0;i<16;i++){
      const t=i*tau/16,r=8.5/(Math.abs(Math.cos(t))+Math.abs(Math.sin(t)));
      const x=r*Math.sin(t),y=61+r*Math.cos(t);
      bloom.push([x*Math.cos(b)-y*Math.sin(b),x*Math.sin(b)+y*Math.cos(b),0]);
    }
  }
  for(let i=0;i<28;i++)bloom.push([9*Math.sin(i*tau/28),9*Math.cos(i*tau/28),2]);
  // Five-bit rows, high bit on the left. Six drones per illuminated cell
  // preserve the counters in the O and D when viewed from the starting grid.
  const letters:Record<string,number[]>={
    H:[17,17,17,31,17,17,17],
    A:[14,17,17,31,17,17,17],
    V:[17,17,17,17,17,10,4],
    E:[31,16,16,28,16,16,31],
    F:[31,16,16,28,16,16,16],
    N:[17,25,25,21,19,19,17],
    G:[14,17,16,23,17,17,14],
    O:[14,17,17,17,17,17,14],
    D:[30,17,17,17,17,17,30],
    L:[16,16,16,16,16,16,31],
    U:[17,17,17,17,17,17,14],
    C:[14,17,16,16,16,17,14],
    K:[17,18,20,24,20,18,17]
  };
  function lettering(message:Light[],words:string[],radii:number[]){
    for(const [line,word] of words.entries()){
      const mid=line===0?31:-31,colour=line===0?3:2;
      for(const [index,letter] of [...word].entries()){
        letters[letter].forEach((bits,row)=>{
          for(let col=0;col<5;col++)if(bits & (16>>col)){
            const x=(index*6+col-(word.length*3-1))*7.2,y=mid+(3-row)*7.8;
            for(const dx of [-1.8,1.8])for(const dy of [-2.6,0,2.6])
              message.push([x+dx,y+dy,colour]);
          }
        });
      }
      // The shorter Mirror phrase leaves 48 lights for inner diamonds.
      for(const radius of radii)
      for(const side of [-1,1])for(let i=0;i<12;i++){
        const angle=i*tau/12,dx=Math.cos(angle),dy=Math.sin(angle);
        const scale=1/(Math.abs(dx)+Math.abs(dy));
        message.push([side*100+7*dx*scale*radius,mid+11*dy*scale*radius,0]);
      }
    }
    if(message.length!==bloom.length)throw new Error('Drone formation size mismatch');
  }
  lettering(standard,['GOOD','LUCK'],[1]);
  lettering(mirror,['HAVE','FUN'],[1,.54]);
  // Match vertical strips so the flock opens out instead of collapsing
  // into a single bright point halfway through the transition.
  for(const shape of [bloom,standard,mirror]){
    shape.sort((a,b)=>a[0]-b[0]);
    for(let i=0;i<shape.length;i+=32)shape.splice(i,32,...shape.slice(i,i+32).sort((a,b)=>a[1]-b[1]));
  }
  return {bloom,standard,mirror};
}

export function droneShow(root:T.Group){
  const {bloom,standard,mirror}=formations();
  const count=bloom.length,shape=new T.PlaneGeometry(1,1);
  const target=new T.InstancedBufferAttribute(new Float32Array(count*4),4);
  shape.setAttribute('destination',target);
  const phase={value:0},power={value:1},clock={value:0};
  const mat=new T.ShaderMaterial({
    uniforms:{phase,power,clock},side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float phase,clock;
      attribute vec4 destination;
      varying vec2 point;
      varying vec3 hue;
      vec3 palette(float c){
        if(c<.5)return vec3(1.,.32,.61);
        if(c<1.5)return vec3(1.,.025,.16);
        if(c<2.5)return vec3(1.,.56,.075);
        if(c<3.5)return vec3(.78,.97,1.);
        if(c<4.5)return vec3(.08,.51,1.);
        if(c<5.5)return vec3(1.,.08,.015);
        return vec3(.03,.88,.92);
      }
      void main(){
        vec3 start=instanceMatrix[3].xyz;
        float id=float(gl_InstanceID);
        float t=smoothstep(0.,.8,phase-.2*(.5+start.x/170.));
        vec3 centre=mix(start,destination.xyz,t);
        float arc=4.*t*(1.-t);
        centre.z+=arc*26.*sin(id*2.4);
        centre.y+=arc*8.*cos(id*.47);
        vec4 p=modelViewMatrix*vec4(centre,1.);
        p.xy+=position.xy*7.5;
        gl_Position=projectionMatrix*p;
        point=position.xy*2.;
        float sweep=cos(centre.x*.069+centre.y*.048-clock*2.6);
        hue=mix(palette(instanceMatrix[0].x),palette(destination.w),t)*(.86+.28*sweep)*(1.-.42*arc);
      }`,
    fragmentShader:`
      varying vec2 point;
      varying vec3 hue;
      uniform float power;
      void main(){
        float r=dot(point,point);
        gl_FragColor=vec4(hue+.42*exp(-44.*r),power*(1.8*exp(-24.*r)+.26*exp(-4.*r)));
      }`
  });
  const lights=new T.InstancedMesh(shape,mat,count),matrix=new T.Matrix4();
  lights.name='Harbour • drone show';
  lights.position.set(146,146,-662);
  lights.rotation.y=-.24;
  for(let i=0;i<count;i++){
    const [x,y,c]=bloom[i];
    // The shader only uses translation, leaving the first column for colour.
    matrix.makeTranslation(x,y,0);
    matrix.elements[0]=c;
    lights.setMatrixAt(i,matrix);
  }
  function setMessage(points:Light[]){
    points.forEach(([x,y,c],i)=>target.setXYZW(i,x,y,0,c));
    target.needsUpdate=true;
  }
  setMessage(standard);
  lights.boundingSphere=new T.Sphere(new T.Vector3(),125);
  root.add(lights);
  return (s:number,end:number,time:number,finale:boolean,direction:number)=>{
    const distance=s>end-550?s-end:s;
    lights.visible=!finale&&distance>=-550&&distance<540;
    if(!lights.visible)return;
    // Counter the reflected track locally so the words still read left to right.
    if(lights.scale.x!==direction){
      lights.scale.x=direction;
      setMessage(direction<0?mirror:standard);
    }
    clock.value=time;
    phase.value=T.MathUtils.clamp((distance-25)/150,0,1);
    power.value=T.MathUtils.smoothstep(distance,-550,-425)*(1-T.MathUtils.smoothstep(distance,335,540));
  };
}
