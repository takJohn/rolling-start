import * as T from 'three';
import {V,move,type Art,type Point} from './bayArt';

// Both lines share this grade. Cut the bank back behind the tracks and
// continue the cut towards the sea, leaving the cliff at the summit intact.
const grade=(x:number)=>7+(-142-x)*.54;
export function railCut(x:number,z:number,y:number){
  const fade=T.MathUtils.smoothstep(x,-140,-115)+T.MathUtils.smoothstep(-z,34,68)+T.MathUtils.smoothstep(-x,355,400);
  return T.MathUtils.lerp(Math.min(y,grade(x)-6),y,Math.min(1,fade));
}

export function bellavista(root:T.Group,art:Art,ground:(x:number,z:number)=>Point){
  const {quad,block,beam,roof,stone}=art;
  const ivory=0xffefcf,scarlet=0xff2016,slate=0x193551,iron=0x314854,
    pink=0xff9583,gold=0xffb636,tile=0xe74321;
  function hip(x:number,y:number,z:number,w:number,d:number,h:number){
    const r=Math.max(0,(w-d)*.5);
    const a=new V(x-r,y+h,z),b=new V(x+r,y+h,z);
    for(const side of [-1,1]){
      const p=new V(x-w/2,y,z+side*d/2),q=move(p,w,0,0);
      quad(p,q,b,a,tile,roof);
      if(side===1)quad(q,move(q,0,0,-d),b,b,0xbb3423,roof);
      if(side===1)quad(p,move(p,0,0,-d),a,a,0xaf3821,roof);
    }
    block(new V(x,y-.5,z),w,1,d,ivory);
  }
  function terrace(x:number,y:number,z:number,w:number,d:number,depth:number){
    block(new V(x,y-depth/2,z),w,depth,d,0xc39370);
    const l=new V(x-w/2,y,z+d/2),r=move(l,w,0,0),b=move(r,0,0,-d);
    for(const [a,c] of [[l,r],[r,b]]){
      const offset=(p:Point,h:number)=>move(p,a===r?.06:0,h,a===l?.06:0);
      quad(offset(a,0),offset(c,0),offset(c,-depth),offset(a,-depth),0xffdeb0,stone);
    }
    block(new V(x,y,z),w+1.5,1.4,d+1.5,ivory);
  }
  // Grand Hotel Bellavista. Staggered wings, deep loggias and clock pavilion.
  function wing(x:number,z:number,w:number,floors:number){
    const y=119,h=floors*6,d=26;
    terrace(x,y,z,w+1,d+7,54);
    block(new V(x,y+h/2,z),w,h,d,pink);
    hip(x,y+h,z,w+3,d+3,7);
    for(let j=0;j<floors;j++){
      const v=y+6*j;
      for(let i=0;i<w/6;i++){
        const u=x-w/2+3+i*6;
        block(new V(u,v+2.9,z+13),3.6,4.6,.6,slate);
        block(new V(u,v+2.9,z+13.4),.4,4.6,.35,ivory);
      }
      for(let k=-9;k<=9;k+=6)block(new V(x+w/2,v+3,z+k),.5,4,3.2,slate);
      block(new V(x,v+.54,z+14),w+1,1,4,ivory);
      beam(new V(x-w/2,v+2,z+16),new V(x+w/2,v+2,z+16),.46,ivory);
      for(const side of [-1,1])block(new V(x+side*(w/2-1),v+3,z+14),2,6,3,ivory);
    }
  }
  wing(-301,-87,78,4);
  wing(-357,-80,30,5);
  wing(-245,-80,30,5);
  const tower=new V(-301,152,-74);
  block(move(tower,0,-13,0),17,40,17,ivory);
  block(move(tower,0,6,0),19,2,19,gold);
  hip(tower.x,161,tower.z,22,22,14);
  beam(move(tower,0,22,0),move(tower,0,31,0),.65,slate);
  block(move(tower,4,29,0),8,4,.55,scarlet);
  for(const dir of [0,1]){
    const P=(u:number,y:number,r:number)=>move(tower,dir?r:u,y,dir?u:r);
    for(let j=0;j<16;j++){
      const arc=(i:number,r:number)=>P(r*Math.cos(i*Math.PI/8),r*Math.sin(i*Math.PI/8),8.65);
      quad(arc(j,5),arc(j+1,5),arc(j+1,4),arc(j,4),slate);
    }
    for(const [u,v] of [[-2.5,1.5],[2.5,2.5]])beam(P(0,0,9),P(u,v,9),.92,slate);
  }
  // Shadowed loggias recessed into the retaining walls. Use the existing
  // stone and solid batches for the mouldings, soffits and flower boxes.
  function loggia(x:number,y:number,z:number,count:number){
    for(let i=0;i<count;i++){
      const p=new V(x+i*11,y,z),shade=i%3?0x374559:0x265766;
      quad(move(p,-4,-8,0),move(p,4,-8,0),move(p,4,0,0),move(p,-4,0,0),shade);
      const arc=(j:number,r:number)=>move(p,r*Math.cos(j*Math.PI/8),r*Math.sin(j*Math.PI/8),0);
      for(let j=0;j<8;j++){
        quad(p,arc(j,4),arc(j+1,4),p,shade);
        quad(arc(j,4),arc(j,5),arc(j+1,5),arc(j+1,4),ivory);
      }
      for(const k of [-1,1])block(move(p,k*4.5,-4,0),1,8,1,ivory);
      block(move(p,0,-8,.5),11,1.5,2,ivory);
      block(move(p,0,-7,1),5.7,1.75,1.5,0x1b6445,i,'shrub');
      for(let j=0;j<3;j++)block(move(p,3-j*2,-7.6-j*.6,1.5),1.8,1.7+j*.75,1.25,
        i%2?0xfe285d:0xb52473,j,'shrub');
    }
  }
  loggia(-302,100,-43.7,7);
  loggia(-269,83,-43.7,4);
  // Infinity edge, striped parasols and flowering garden walls.
  terrace(-269,110,-53,87,18,48);
  block(new V(-267,111,-51),55,.6,11,0x00dada);
  block(new V(-267,108,-43.8),55,4,.6,0x1cb9c7);
  for(let i=0;i<6;i++){
    const p=new V(-292+10*i,111,-58);
    beam(p,move(p,0,5,0),.36,ivory);
    block(move(p,0,5,0),4,2,4,i%2?ivory:scarlet,0,'cone');
    block(move(p,2,1,-1),2,.8,4,ivory,-.24);
  }
  for(let row=0;row<3;row++){
    const x=-206+row*19,y=86-row*18,z=-66-row*4;
    terrace(x,y,z,36,32,43);
    for(let i=0;i<7;i++){
      const p=new V(x-15+5*i,y,z+16);
      block(p,4,2.8,3,0x235d42,i,'shrub');
      block(move(p,0,1,2),3,2.2,2,i%3?0xff247b:0xff949e,i,'shrub');
      if(i%3===0)art.cypress(move(p,0,.68,-6),17+2*Math.sin(i+row),2.47);
    }
  }
  // Pairs of rails on a continuous masonry incline, with open piers
  // wherever the line reaches out over the water.
  const rail=(x:number,z:number,h=0)=>new V(x,grade(x)+h,z);
  for(const z of [-22,-10]){
    beam(rail(-355,z,-2),rail(-129,z,-2),11,0xb79273,2.6);
    for(const side of [-1,1])beam(rail(-355,z+side*3),rail(-129,z+side*3),.85,iron,.85);
    for(let x=-353;x<=-130;x+=4)block(rail(x,z,-.71),.94,.65,9,0x623829);
  }
  for(let x=-352;x<=-135;x+=12){
    const top=rail(x,-16,-2),base=ground(x,-16);
    beam(move(base,0,-8,0),top,4,0xb49073,20);
    block(top,5,2,24,ivory);
  }
  for(const x of [-342,-142]){
    // The downhill station must clear the roof as the uphill end enters.
    const p=rail(x,-16),height=x===-142?27:22;
    for(const side of [-1,1]){
      const q=move(p,0,0,side*14);
      block(move(q,0,-8,0),32,16,5,0xdab88e);
      block(q,32,1,6,ivory);
      for(const k of [-12,0,12])block(move(q,k,height/2,0),1.35,height,1.35,ivory);
      block(move(q,0,height-3,0),32,3,2,scarlet);
    }
    hip(x,p.y+height,-16,36,33,6);
    if(x===-342){
      terrace(x-7,p.y-10,-16,35,34,42);
      loggia(-360,p.y-16,1.2,3);
    }
  }
  block(new V(-131,4,11),53,2,9,0xcd8952);
  block(new V(-142,5,3),24,2,8,ivory);
  for(let i=0;i<7;i++)block(new V(-156+8*i,1,14),1.4,11,1.4,ivory);
  // Cypress groups follow the hillside rather than a straight tree line.
  for(let i=0;i<53;i++){
    const x=-385+i*3.9,z=25+Math.sin(i*1.7)*19+(i%4)*13;
    const p=ground(x,z);
    if(p.y<4||i%9===2||i%7===0)continue;
    if(i%4===0)block(p,11,10,9,0xdfb698,i,'rock');
    else {
      const h=6+4*Math.cos(i*2.4);
      block(move(p,0,h*.5,0),5,h,5,0x18533b,i,'shrub');
      block(move(p,2,h,0),4,h*.76,4,i%3?0x799832:0x509050,i,'shrub');
    }
  }
  return carriages(root);
}

// Both stepped cabins use one draw. Keep a fixed bound over the whole
// journey so a car leaving the station cannot disappear at a frustum edge.
function carriages(root:T.Group){
  const positions:number[]=[],colors:number[]=[];
  const cube=new T.BoxGeometry().toNonIndexed(),p=cube.attributes.position;
  const red=0xff160e,ivory=0xfff6d7,glass=0x092949;
  function box(x:number,y:number,z:number,w:number,h:number,d:number,tint:number){
    const c=new T.Color(tint);
    for(let i=0;i<p.count;i++){
      positions.push(x+p.getX(i)*w,y+p.getY(i)*h,z+p.getZ(i)*d);
      colors.push(c.r,c.g,c.b);
    }
  }
  for(const x of [-6,0,6]){
    const y=3.2-.54*x;
    box(x,y,0,6,1.7,7,glass);
    box(x,y+3,0,6,4,9,red);
    box(x,y+7,0,6,4,9,ivory);
    box(x,y+7,0,5.1,3,9.2,glass);
    box(x,y+9.6,0,6.5,1.3,10,red);
    box(x,y+4,0,6,.64,9.1,ivory);
    if(x)box(x+Math.sign(x)*3,y+7,0,.25,3,7,glass);
  }
  cube.dispose();
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();
  const cars=new T.InstancedMesh(g,new T.MeshLambertMaterial({vertexColors:true,emissive:0x290300}),2);
  cars.name='Bellavista funicular';
  cars.instanceMatrix.setUsage(T.DynamicDrawUsage);
  cars.boundingSphere=new T.Sphere(new V(-242,68,-16),135);
  root.add(cars);
  const m=new T.Matrix4();
  let clock=6;
  function update(dt:number){
    clock=(clock+dt)%32;
    const u=T.MathUtils.smoothstep(clock%16,1,15);
    const t=clock<16?u:1-u;
    for(let i=0;i<2;i++){
      const x=-142-200*(i?1-t:t);
      cars.setMatrixAt(i,m.makeTranslation(x,grade(x),i?-10:-22));
    }
    cars.instanceMatrix.needsUpdate=true;
  }
  update(0);
  return update;
}
