import * as T from 'three';
import {V,type Point} from './bayArt';

// A planing V hull with twin outboards and a wraparound canopy. Each boat
// is a single mesh including its livery, windscreen and all deck fittings.
function racer(trim:number){
  const navy=0x0f1e3d,pearl=0xfff8ed,glass=0x216283,brass=0xffba39;
  const pos:number[]=[],rgb:number[]=[],idx:number[]=[];
  function panel(a:Point,b:Point,c:Point,d:Point,color:number){
    const n=pos.length/3,tint=new T.Color(color);
    for(const p of [a,b,c,d]){pos.push(p.x,p.y,p.z);rgb.push(tint.r,tint.g,tint.b)}
    idx.push(n,n+1,n+2,n+2,n+3,n);
  }
  const hull=[[-6,1.6,1.13],[-4,1.92,1.35],[.8,1.94,1.53],[3.5,1.51,1.63],[5.8,.74,1.77],[7.8,.04,1.86]];
  function station(i:number,k:number,side:number){
    const [z,w,h]=hull[i],chord=Math.max(0,z-2);
    const x=w*[0,.74,.95,1,.96,.29,0][k];
    const y=h*[-.7,-.24,.41,.84,1,1.07,1.09][k];
    return new V(side*x,y+chord*[.27,.19,.11,0,0,0,0][k],z);
  }
  for(const side of [-1,1]){
    for(let j=0;j<6;j++){
      for(let i=1;i<hull.length;i++)panel(station(i-1,j,side),station(i,j,side),
        station(i,j+1,side),station(i-1,j+1,side),[navy,pearl,trim,pearl,trim,pearl][j]);
      if(side===1)panel(station(0,j,side),station(0,j+1,side),station(0,j+1,-side),station(0,j,-side),navy);
    }
    const cab=[[-4,1.19,1.72],[-2.6,1.35,2.68],[-1.1,1.28,2.8],[1.58,1.1,1.67]];
    for(let i=1;i<cab.length;i++){
      const [z,w,h]=cab[i-1],[z1,w1,h1]=cab[i];
      const a=new V(w*side*.76,h,z),b=new V(w1*side*.76,h1,z1);
      panel(new V(w*side,1.44,z),new V(w1*side,1.44,z1),b,a,i===1?pearl:navy);
      panel(a,b,new V(0,h1+.18,z1),new V(0,h+.18,z),i===3?glass:i===2?trim:pearl);
    }
    const engine=(x:number,y:number,z:number)=>new V(side*(.87+x),y,z);
    for(const s of [-.52,.52]){
      panel(engine(s,.22,-6.1),engine(s,.22,-7.14),engine(s,1.91,-6.9),engine(s,1.91,-5.87),navy);
      const x=s*1.05;
      panel(engine(x,1.22,-6.1),engine(x,1.22,-7.01),engine(x,1.55,-6.97),engine(x,1.55,-6.1),brass);
    }
    panel(engine(-.52,.22,-7.14),engine(.52,.22,-7.14),engine(.52,1.91,-6.9),engine(-.52,1.91,-6.9),navy);
    panel(engine(-.52,1.91,-6.9),engine(.52,1.91,-6.9),engine(.52,1.91,-5.87),engine(-.52,1.91,-5.87),trim);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.setIndex(idx);geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,new T.MeshPhongMaterial({side:T.DoubleSide,vertexColors:true,shininess:55,specular:0xada7a0}));
  mesh.name='Marina powerboat';
  mesh.scale.setScalar(1.43);
  return mesh;
}

export function powerboats(root:T.Group){
  const {cos,sin,PI}=Math;
  const boats=[0x0887ee,0xff311c,0xffbd08].map(racer);
  const spray=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshBasicMaterial({color:0xf0fcff}),3*48);
  spray.boundingSphere=new T.Sphere(new V(398,0,-116),168);
  spray.instanceMatrix.setUsage(T.DynamicDrawUsage);
  // A stern wash and two crests per boat. Following the *past* turn of
  // the hull leaves the wake behind on the water as the bow changes course.
  const steps=34,idx:number[]=[],colors:number[]=[],vertices:number[]=[];
  for(let i=0;i<boats.length;i++)for(const side of [-1,0,1]){
    for(let j=0;j<=steps;j++)for(let k=0;k<3;k++){
      const frac=j/steps,n=vertices.length/3;
      const opacity=k!==1?0:(side?.97:.73)*(1-frac);
      vertices.push(0,0,0);
      // Churned aqua between the two breaking white shoulders.
      colors.push(side?.94:.24,.96,1,opacity);
      if(j&&k)idx.push(n-4,n-3,n,n-4,n,n-1);
    }
  }
  const geo=new T.BufferGeometry();
  const pos=new T.Float32BufferAttribute(vertices,3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',pos);geo.setAttribute('color',new T.Float32BufferAttribute(colors,4));
  geo.setIndex(idx);geo.boundingSphere=spray.boundingSphere;
  const wash=new T.Mesh(geo,new T.MeshBasicMaterial({
    transparent:true,vertexColors:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
  }));
  wash.name='Curved wakes';root.add(...boats,spray,wash);
  const m=new T.Matrix4();
  const t0=2*PI/boats.length;
  return (t:number)=>{
    let vertex=0,droplet=0;
    for(let i=0;i<boats.length;i++){
      const boat=boats[i],a=t*.242+i*t0;
      const heading=Math.atan2(140*cos(a),-130*sin(a));
      boat.position.set(398+140*sin(a),.1+.18*sin(6*t+i),-116+130*cos(a));
      boat.rotation.set(-.074+.019*sin(7*t+i),heading,.14+.041*sin(5*t+i),'YXZ');
      for(let j=0;j<=steps;j++){
        const u=j/steps,b=a-.058-u*.51;
        const nx=sin(b),nz=cos(b);
        // Anchor the turbulence to a point on the oval. The wash stays
        // behind as the boat rounds the turn and fans out on the water.
        const ripple=sin(71*b)+.42*cos(117*b-2*t);
        for(let side=-1;side<=1;side++){
          const radius=side*(2.4+u*18.2)+ripple*(.3+u*.63);
          const width=side?2.4+u*2.48+.64*side*ripple:4.4+u*8;
          for(let k=-1;k<=1;k++){
            const h=k===0&&side?.13+(.63+.28*ripple*side)*(1-u):.09;
            const r=radius+k*width*(1-.42*k*side);
            // The static index and colour buffers group each ribbon.
            const n=vertex+3*((side+1)*(steps+1)+j)+k+1;
            pos.setXYZ(n,398+(140+r)*nx,h,-116+(130+r)*nz);
          }
        }
      }
      vertex+=9*(steps+1);
      for(let j=0;j<48;j++){
        const u=(t*1.6+j*.618)%1,b=a-.046-.126*u;
        const side=j%2?1:-1,r=side*(2+u*(1+j%6));
        const w=.17+(j%7)*.08*(1-u);
        spray.setMatrixAt(droplet++,m.makeScale(w,.13+w*1.4,w)
          .setPosition(398+(140+r)*sin(b),.14+u*(1-u)*(3+j%9),-116+(130+r)*cos(b)));
      }
    }
    pos.needsUpdate=spray.instanceMatrix.needsUpdate=true;
  };
}
