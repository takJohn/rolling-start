import * as T from 'three';
import type { CanyonKit } from './freight';

const steel=0x23323b, rim=0x43545b, timber=0x804126, oak=0xb26334;
const ochre=0xf19612, yellow=0xffb511, cream=0xffedb9, teal=0x12676b;
const P=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const centre=-63, near=590, span=230, radius=4.6, count=10;
const arc=Math.PI*radius, loop=2*(span+arc);
const height=(t:number)=>46+16*t-56*t*(1-t);

// One reusable skip. Bake the panels and hardware together so the two
// cable runs, including their bogies, need only one draw plus the ore.
function skipGeometry(load:boolean) {
  const xyz:number[]=[],rgb:number[]=[];
  const tint=new T.Color();
  function vertex(p:T.Vector3){
    xyz.push(p.x,p.y,p.z);
    rgb.push(tint.r,tint.g,tint.b);
  }
  function panel(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3,color:number){
    tint.setHex(color);
    for(const v of [a,b,c,a,c,d])vertex(v);
  }
  function part(g:T.BufferGeometry,c:number,x:number,y:number,z:number,angle=0){
    g.rotateX(angle).translate(x,y,z);
    const a=g.attributes.position,v=P(0,0,0);
    tint.setHex(c);
    for(let i=0;i<(g.index?.count??a.count);i++)vertex(v.fromBufferAttribute(a,g.index?.getX(i)??i));
    g.dispose();
  }
  const bar=(x:number,y:number,z:number,w:number,h:number,l:number,c:number,a=0)=>
    part(new T.BoxGeometry(w,h,l),c,x,y,z,a);
  if(load){
    for(let i=0;i<9;i++){
      const stone=new T.IcosahedronGeometry(1,0);
      stone.scale(1.04,1.23+(i%3)*.2,1.36).rotateY(i*2.4);
      part(stone,[0x984524,0xce6025,0x6b3830,0xd17c3b][i%4],(i%3-1)*1.24,
        -5.14+(i===4?.54:0),(Math.floor(i/3)-1)*1.98,i*.17);
    }
  }else{
    // Flared pressed-steel tub with a rolled lip and a recessed dark interior.
    const tiers=[[-9.1,1.52,2.12],[-8.6,1.76,2.48],[-5.55,2.38,3.55],[-5.14,2.46,3.65]];
    const corners=[[-1,-1],[-1,1],[1,1],[1,-1]];
    const corner=(i:number,j:number)=>{
      const [y,x,z]=tiers[i], [a,b]=corners[j%4];
      return P(a*x,y,b*z);
    };
    for(let i=0;i<3;i++)for(let j=0;j<4;j++)
      panel(corner(i,j),corner(i,j+1),corner(i+1,j+1),corner(i+1,j),[steel,yellow,steel][i]);
    bar(0,-9,0,3.2,.4,4.5,rim);
    bar(0,-5.65,0,4.67,.22,7.02,0x482f26);
    bar(0,-.04,0,.89,.48,3.75,steel);
    bar(0,-1.8,0,.55,3.4,.54,rim);
    bar(0,-2.98,0,5.74,.46,.66,steel);
    bar(0,-1.28,0,.76,.62,.72,ochre);
    for(const end of [-1,1]){
      // End plates, discharge gate and iron skids visible from below.
      bar(end*1.18,-9.25,0,.27,.36,4.79,steel);
      bar(0,-8.64,end*2.48,3.64,.26,.27,ochre);
      for(const x of [-1,1])bar(x*1.38,-7.06,end*3.01,.24,3.28,.27,ochre,end*.34);
    }
    for(const side of [-1,1]){
      const x=side*2.64;
      bar(0,-5.08,side*3.59,5,.23,.28,ochre);
      bar(side*2.43,-5.08,0,.29,.23,7.35,ochre);
      bar(x,-4.89,0,.39,4.15,.56,steel);
      bar(side*2.45,-6.8,0,.84,.95,1.06,teal);
      bar(side*2.94,-6.8,0,.17,.54,.55,cream);
      for(const k of [-1,1]){
        const roller=new T.CylinderGeometry(.55,.55,.26,10).rotateZ(Math.PI/2);
        part(roller,steel,side*.48,.36,k*1.21);
        bar(side*.64,.36,k*1.21,.14,.52,.52,yellow,Math.PI/4);
        // Ivory chevrons and amber reinforcing ribs follow the tapered side wall.
        const face=(t:number,z:number)=>P(side*(1.79+.62*t),-8.6+3.05*t,z);
        panel(face(.06,k*.12),face(.06,k*.75),face(.95,k*2.21),face(.95,k*1.58),cream);
        panel(face(.02,k*2.01),face(.02,k*2.28),face(.99,k*3.33),face(.99,k*3.04),ochre);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.computeVertexNormals();
  return g;
}

export function buildOreway({root,box,beam,flush}:CanyonKit) {
  // Two trestles straddle the valley. The higher terminal clears the hotel
  // roofs, while the lower one sits between the railway and the bluff.
  const wheels:T.Group[]=[];
  for(const end of [0,1]){
    const z=near+end*span,h=height(end),top=h-11;
    const at=(x:number,y:number,d:number)=>P(centre+x,y,z+d);
    const foot=(a:number,b:number,t:number)=>at(a*(11-3*t),10+t*(top-10),b*(10-3*t));
    for(const a of [-1,1])for(const b of [-1,1]){
      box(at(11*a,7,10*b),4.2,8,4.2,0x937d6b);
      box(at(11*a,11,10*b),3.2,1.3,3.2,steel);
      beam(foot(a,b,0),foot(a,b,1),1.55,timber);
      for(let i=0;i<3+end;i++){
        const t=i/(3+end),u=(i+1)/(3+end);
        beam(foot(a,b,t),foot(-a,b,u),.66,oak);
        beam(foot(a,b,t),foot(a,-b,u),.66,oak);
        if(a===1)beam(foot(a,b,t),foot(-a,b,t),.94,steel);
        if(b===1)beam(foot(a,b,t),foot(a,-b,t),.94,steel);
      }
    }
    box(at(0,top,0),22,1.34,22,steel);
    box(at(0,top+.82,0),21,.47,21,oak);
    for(const side of [-1,1]){
      box(at(side*8.7,h-4,0),.85,13.5,18,timber);
      if(side===(end?1:-1))box(at(0,h-4,side*9),18,13,1,timber);
      for(const k of [-1,1]){
        // Knee braces connect the projecting platform to the bent.
        beam(at(side*8.8,top-5,k*7.5),at(side*10.4,top,k*9.8),.68,oak);
        box(at(side*10.6,top+2,k*9.9),.3,2.6,.3,ochre);
      }
      for(const k of [-5,0,5])box(at(side*10.6,top+2,k),.26,2.6,.26,ochre);
      for(const hRail of [2.05,3.32])box(at(side*10.6,top+hRail,0),.26,.25,20.2,ochre);
      for(let i=-8;i<=8;i+=2)box(at(side*9.22,h-4,i),.4,13.5,.39,oak);
      box(at(side*9.47,h-1.3,0),.4,3,16,steel);
      for(let i=-7;i<=7;i+=2)box(at(side*9.72,h-1.3,i),.21,2.16,1.64,0xffb136);
      for(const y of [top+1.4,h-3.2,h+2.4])box(at(side*9.45,y,0),.9,.51,19,cream);
      // Patinated standing-seam roof and a projecting gable over each rope throat.
      beam(at(0,h+6,0),at(side*11,h+2.7,0),22,teal,.64);
      for(let k=-10;k<=10;k+=2)beam(at(0,h+6.36,k),at(side*11,h+3.06,k),.19,0x499896,.16);
      for(const b of [-1,1]){
        beam(at(0,h+6,b*10.8),at(side*11,h+2.7,b*10.8),.6,cream,.84);
        box(at(side*8.7,h-4,b*9),1.2,13.5,1.2,steel);
      }
      // Large outboard winding wheel, brass hub and spokes.
      const wheel=(i:number,r:number)=>at(side*9.96,h-6.96+r*Math.sin(i*Math.PI/10),r*Math.cos(i*Math.PI/10));
      for(let i=0;i<20;i++){
        beam(wheel(i,3.52),wheel(i+1,3.52),.53,steel);
      }
      box(at(side*9.9,h-6.96,0),2.23,1.48,1.48,ochre);
    }
    box(at(0,h+1.86,0),18,1.48,18,teal);
    box(at(0,h+6.39,0),.85,.62,22,steel);
    for(let i=0;i<6;i++)box(at(0,h+2.7+i*.48,0),18-i*3,.55,19,oak);
  }
  for(const side of [-1,1]){
    const point=(t:number)=>P(centre+side*radius,height(t),near+span*t);
    for(let i=0;i<36;i++)beam(point(i/36),point((i+1)/36),.29,steel);
  }
  flush();

  // Diametric spokes rotate inside the fixed guard rings.
  for(let i=0;i<5;i++){
    const p=P(0,3.44*Math.sin(i*Math.PI/5),3.44*Math.cos(i*Math.PI/5));
    beam(p,p.clone().negate(),.42,yellow);
  }
  const rotor=new T.Group();
  flush(rotor);
  for(const end of [0,1])for(const side of [-1,1]){
    const wheel=rotor.clone();
    wheel.position.set(centre+side*9.96,height(end)-6.96,near+end*span);
    root.add(wheel);
    wheels.push(wheel);
  }
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  function fleet(name:string,loaded:boolean){
    const mesh=new T.InstancedMesh(skipGeometry(loaded),material,count);
    mesh.name=name;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    // Fixed envelope includes both terminal turns and the full sag.
    mesh.boundingSphere=new T.Sphere(P(centre,46,near+span/2),span/2+16);
    root.add(mesh);
    return mesh;
  }
  const skips=fleet('Copper mine ore buckets',false),ore=fleet('Copper mine payloads',true);
  const m=new T.Matrix4();
  function update(time:number){
    for(const wheel of wheels)wheel.rotation.x=time*8.6/3.52;
    ore.count=0;
    for(let i=0;i<count;i++){
      const distance=(time*8.6+i*loop/count)%loop;
      const outbound=distance<span+arc;
      const d=outbound?distance:distance-span-arc;
      const t=outbound?Math.min(1,d/span):Math.max(0,1-d/span);
      const turn=Math.max(0,d-span)/radius;
      const dir=outbound?1:-1;
      const x=centre+dir*radius*Math.cos(turn),z=near+t*span+dir*radius*Math.sin(turn);
      m.makeRotationY(-turn+(outbound?0:Math.PI)).setPosition(x,height(t),z);
      skips.setMatrixAt(i,m);
      // The load changes at the back of the shed, midway round the bullwheel.
      if(outbound ? turn<Math.PI/2 : turn>=Math.PI/2)ore.setMatrixAt(ore.count++,m);
    }
    for(const mesh of [skips,ore])mesh.instanceMatrix.needsUpdate=true;
  }
  update(0);
  return update;
}
