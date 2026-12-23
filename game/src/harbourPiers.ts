import * as T from 'three';

// Cross sections in the plane of each pier, measured down from the rail seat.
// The arms share a flared root, leaving an open V below the bearing beam.
export function railPiers(parent:T.Group, height:number, width:number, accent:number){
  const positions:number[]=[],colors:number[]=[],indices:number[]=[];
  const transforms:T.Matrix4[]=[];
  const steel=0x839ab4,edge=0xe0edf9,slate=0x364967;
  type Ring=[x:number,y:number,rx:number,rz:number,colour:number];
  function cast(rows:Ring[],sides=10,capTop=true){
    const start=positions.length/3;
    rows.forEach(([x,y,rx,rz,colour],j)=>{
      const c=new T.Color(colour);
      for(let i=0;i<sides;i++){
        const a=2*Math.PI*i/sides,u=Math.cos(a),v=Math.sin(a);
        positions.push(x+rx*u,y,rz*v);
        const light=colour===accent?1:.49+.38*Math.abs(v)+.12*u;
        colors.push(c.r*light,c.g*light,c.b*light);
        const k=start+j*sides+i,l=start+j*sides+(i+1)%sides;
        if(j)indices.push(k-sides,k,l,l,l-sides,k-sides);
      }
    });
    const end=start+(rows.length-1)*sides;
    for(let i=1;i<sides-1;i++){
      indices.push(start,start+i,start+i+1);
      if(capTop)indices.push(end,end+i+1,end+i);
    }
  }
  cast([[0,-height-.36,1.03,1.08,steel],[0,-height,.98,1.04,steel],
    [0,-height+.16,1.02,1.08,slate],[0,-height+.27,1.04,1.1,accent],
    [0,-height+.38,1.09,1.12,steel]]);
  for(const side of [-1,1]){
    const arm:Ring[]=[];
    for(let i=0;i<=5;i++){
      const t=i/5;
      arm.push([side*(.46+(width-1.12)*t*t*(2-t)),T.MathUtils.lerp(-height+.34,-.48,t),
        .54-.22*Math.sin(Math.PI*t)-.14*t**4,.87-.43*Math.sin(Math.PI*t*.85)-.23*t**4,i===0?steel:i===5?0x657d9e:edge]);
    }
    // The upper ring is embedded in the saddle.
    cast(arm,10,false);
  }
  // Radiused saddle with a dark isolation pad under the running beam.
  cast([[0,-.79,width-.24,.96,steel],[0,-.61,width,.98,edge],
    [0,-.36,width,1.03,steel],[0,-.29,width-.13,1.01,edge]],12);
  cast([[0,-.3,width*.54,.91,slate],[0,.06,width*.54,.91,slate]]);
  return {
    add(seat:T.Vector3,across:T.Vector3){
      const up=new T.Vector3(0,1,0);
      transforms.push(new T.Matrix4().makeBasis(across,up,across.clone().cross(up)).setPosition(seat));
      return seat.clone().addScaledVector(up,-height);
    },
    finish(){
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      geometry.setIndex(indices);
      const piers=new T.InstancedMesh(geometry,new T.MeshBasicMaterial({vertexColors:true}),transforms.length);
      transforms.forEach((m,i)=>piers.setMatrixAt(i,m));
      piers.name='Harbour • forked rail bearings';
      parent.add(piers);
    }
  };
}
