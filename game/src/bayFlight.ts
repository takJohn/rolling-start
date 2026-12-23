import * as T from 'three';
import {Vector3 as V, type Vector3 as Point} from 'three';

// Harbour City race escort. Its flight path is sampled by the festival director.

// A moulded cabin with separate dark glass, a shrouded tail fan and skids.
// Bake small fittings into the fuselage so they share a draw at race speed.
export function marinaFlight(root:T.Group){
  const craft=new T.Group();craft.name='Harbour City • private helicopter';root.add(craft);
  const pearl=0xfff8eb,silver=0xddd9d2,titanium=0x8b8984,black=0x302d30;
  const gold=0xf8bc67,accent=0x92382d,glass=0x204157;
  const {PI}=Math;
  function batch(parent:T.Group){
    const positions:number[]=[],normals:number[]=[],colors:number[]=[];
    function add(g:T.BufferGeometry,color:number|((vertex:number)=>number)){
      const p=g.attributes.position,n=g.attributes.normal,c=new T.Color(typeof color==="number"?color:0);
      for(let j=0;j<(g.index?.count??p.count);j++){
        const i=g.index?g.index.getX(j):j;
        if(typeof color==="function")c.setHex(color(j));
        positions.push(p.getX(i),p.getY(i),p.getZ(i));
        normals.push(n.getX(i),n.getY(i),n.getZ(i));
        // Bake a warm apron reflection onto the lower shell. The moving
        // key light still picks up specular edges when the aircraft banks.
        const bounce=Math.max(0,-n.getY(i)),shine=.25*Math.max(0,n.getX(i));
        colors.push(c.r*(1.58+2.12*bounce+shine),c.g*(1.53+2.88*bounce+shine),
          c.b*(1.23+.96*bounce+shine));
      }
      g.dispose();
    }
    function finish(){
      const geo=new T.BufferGeometry();
      for(const [key,data] of [['position',positions],['normal',normals],['color',colors]] as const)
        geo.setAttribute(key,new T.Float32BufferAttribute(data,3));
      parent.add(new T.Mesh(geo,new T.MeshPhongMaterial({vertexColors:true,shininess:49,specular:0x777577})));
    }
    return {add,finish};
  }
  const body=batch(craft);
  function tube(a:Point,b:Point,r:number,color:number,r2=r){
    const axis=b.clone().sub(a),mid=a.clone().lerp(b,.5);
    const g=new T.CylinderGeometry(r2,r,axis.length(),12);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),axis.normalize()));
    body.add(g.translate(mid.x,mid.y,mid.z),color);
  }
  function shell(x:number,y:number,z:number,w:number,h:number,l:number,c:number){
    body.add(new T.SphereGeometry(1,w>.5?24:12,w>.5?14:7).scale(w,h,l).translate(x,y,z),c);
  }
  // Loft a tapered hull with a shallow keel, a rounded chin and a rising
  // champagne pinstripe following the sill all the way around the nose.
  const stations=[
    [-2.87,.06,.07,.13],[-2.4,.68,.71,.04],[-1.84,1.01,1.03,0],
    [-1.29,1.21,1.22,-.03],[-.27,1.32,1.33,-.07],[-.11,1.33,1.35,-.07],
    [1.03,1.33,1.35,-.09],
    [1.48,1.29,1.31,-.11],[2.18,1.18,1.21,-.13],[2.84,1,.98,-.14],
    [3.34,.76,.74,-.15],[3.69,.49,.49,-.17],[3.88,.24,.23,-.18],[3.93,0,0,-.18]
  ];
  const angles=[0,15,30,45,60,75,90,98,102,111,124,139,153,168,180];
  const arc=angles.concat(angles.slice(1,-1).reverse().map(a=>360-a));
  const hull=new T.BufferGeometry(),coords:number[]=[],indices:number[]=[];
  for(const [z,w,h,y] of stations)for(const a of arc){
    const t=a*PI/180;
    coords.push(w*Math.sin(t),y+h*Math.cos(t),z);
  }
  const n=arc.length;
  for(let i=0;i<stations.length-1;i++)for(let j=0;j<n;j++){
    const a=i*n+j,b=i*n+(j+1)%n;
    indices.push(a,a+n,b,b,a+n,b+n);
  }
  hull.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  hull.setIndex(indices);hull.computeVertexNormals();
  const bands=[pearl,pearl,pearl,pearl,pearl,pearl,accent,gold,pearl,silver,silver,0xebe6dd,pearl,pearl];
  body.add(hull,vertex=>{
    const quad=Math.floor(vertex/6),section=Math.floor(quad/n),side=quad%n;
    const band=Math.min(side,n-1-side);
    if((section===3||section===5)&&band>=3&&band<=5)return band===3?0x3a6074:glass;
    return bands[band];
  });
  // Retractable landing lamps and a stabilised broadcast camera under the chin.
  shell(0,-1.3,.07,.49,.21,1.36,silver);
  shell(0,-1.13,2.02,.31,.33,.31,titanium);
  shell(0,-1.25,2.21,.227,.19,.18,black);
  shell(0,-1.31,2.3,.141,.12,.108,0x92d8cf);
  for(const side of [-1,1]){
    shell(side*.43,-.94,2.9,.15,.12,.16,0xffe4b4);
    tube(new V(side*.55,-1.14,-.96),new V(side*.55,-1.34,1.42),.057,titanium);
    for(let j=0;j<5;j++)body.add(new T.BoxGeometry(.29,.052,.048)
      .rotateZ(side*.26).translate(side*.37,-1.32+j*.034,-.65-j*.147),titanium);
  }
  shell(0,.29,1.87,1.21,1.02,1.99,glass);
  const centrePost=(t:number)=>new V(0,.29+1.02*Math.cos(t),1.87+1.99*Math.sin(t));
  for(let i=0;i<7;i++)tube(centrePost(.24*i),centrePost(.24*i+.24),.041,pearl);
  shell(0,1.04,-.55,.88,.56,1.99,pearl);
  tube(new V(0,.01,-1.85),new V(0,1.02,-7.1),.76,pearl,.21);
  tube(new V(0,-.39,-2.35),new V(0,.86,-6.65),.28,silver,.105);
  for(const side of [-1,1]){
    const x=side*1.24;
    for(const z of [-.75,.49]){
      body.add(new T.BoxGeometry(.11,.055,.28).translate(x*1.05,-.15,z-.27),gold);
    }
    tube(new V(x*.9,.01,1.28),new V(x*.49,1.16,1.1),.059,pearl);
    tube(new V(x*.42,1.17,-1.36),new V(x*.42,1.24,-2.17),.235,black,.176);
    for(const z of [-1.03,1.78])tube(new V(x*.54,-.94,z),new V(x,-1.85,z),.084,titanium);
    tube(new V(x,-1.85,-1.98),new V(x,-1.85,2.38),.09,black);
    tube(new V(x,-1.85,2.38),new V(x,-1.59,2.91),.09,black);
    shell(x,-.21,1.33,.12,.11,.15,side===1?0x2af7ac:0xff3927);
  }
  const tail=new V(0,1.19,-7.08);
  body.add(new T.TorusGeometry(.84,.184,8,28).rotateY(PI/2).translate(0,tail.y,tail.z),pearl);
  body.add(new T.BoxGeometry(.25,1.6,.79).rotateX(-.28).translate(0,2.63,-7.32),accent);
  body.add(new T.BoxGeometry(.27,.19,.81).rotateX(-.28).translate(0,3.25,-7.49),gold);
  body.add(new T.BoxGeometry(3.34,.11,.68).translate(0,.72,-5.46),silver);
  tube(new V(0,1.28,0),new V(0,2.2,0),.13,black);
  shell(0,2.17,0,.53,.17,.53,pearl);
  body.finish();
  const rotor=new T.Group(),fan=new T.Group();
  rotor.position.y=2.13;fan.position.copy(tail);craft.add(rotor,fan);
  const blades=batch(rotor),vanes=batch(fan);
  for(let i=0;i<4;i++){
    blades.add(new T.BoxGeometry(.28,.053,6.15).translate(0,0,3.12).rotateY(i*PI/2),black);
    blades.add(new T.BoxGeometry(.29,.055,.46).translate(0,0,6.42).rotateY(i*PI/2),gold);
    vanes.add(new T.BoxGeometry(.08,.12,1.38).rotateX(i*PI/4),titanium);
  }
  blades.finish();vanes.finish();
  const disc=new T.Mesh(new T.RingGeometry(.66,6.65,48),new T.MeshBasicMaterial({
    color:0x28354f,side:T.DoubleSide,transparent:true,opacity:.125,depthWrite:false,forceSinglePass:true}));
  disc.rotation.x=PI/2;rotor.add(disc);
  const beacon=new T.Mesh(new T.SphereGeometry(.133,8,6),new T.MeshBasicMaterial({color:0xff2714}));
  beacon.position.set(0,3.48,-7.52);craft.add(beacon);
  craft.scale.setScalar(1.3);
  let time=0;
  return (dt:number,position?:Point,heading=0,bank=0)=>{
    time+=dt;
    craft.visible=!!position;
    if(!position)return;
    craft.position.copy(position);
    craft.rotation.set(-.075+.022*Math.cos(time),heading,bank,'YXZ');
    rotor.rotation.y=(time*29)%(2*PI);fan.rotation.x=(time*65)%(2*PI);
    beacon.visible=time%1.14<.17;
  };
}

// Standalone rotor loop for the next course. No node or buffer is allocated
// until the helicopter is explicitly selected by the course.
export function rotorSample(ctx:AudioContext){
  const rate=24000, TAU=2*Math.PI;
  const {sin,exp,tanh}=Math;
  const unit=(x:number)=>Math.min(1,Math.max(0,x));
  let seed=2279693018;
  const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648-1);
  // Four blades at 29 radians/sec, with alternating blade pressure and
  // a higher, steady transmission whine riding over the turbulent downwash.
  let air=0, bass=0;
  const wave=(t:number)=>{
    const n=noise();
    air += .23*(n-air);
    bass += .035*(n-bass);
    const blade = (18*t)%1;
    const u=blade/18;
    const pulse = (1+.23*Math.cos(9*TAU*t))*exp(-110*u)*unit(500*u);
    const thump = pulse*(sin(93*TAU*u)+.55*sin(188*TAU*u)+air*1.3);
    const jet = .055*sin(721*TAU*t+.4*sin(9*TAU*t)) + .065*sin(207*TAU*t);
    return .82*tanh(thump + 1.5*bass + .26*air + jet)*unit(Math.min(t,2-t)*95);
  };
  const buffer=ctx.createBuffer(1,rate*2,rate);
  const data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=wave(i/rate);
  return buffer;
}
