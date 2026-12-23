import * as T from 'three';

// Draw the wordmark in cap-height units. All contours run around solid metal,
// with separate counters so the sky shows through the bowls of R, D and O.
function glyph(letter:string) {
  const s=new T.Shape();
  const path=(...points:number[])=>{
    for(let i=0;i<points.length;i+=2)s.lineTo(points[i],points[i+1]);
  };
  const hole=new T.Path();
  const foot=()=>path(0,0,0,1.1,.58,1.42,.58,8.58,0,8.9,0,10);
  s.moveTo(0,10);
  switch(letter){
    case 'R':
      path(4.95,10);
      s.bezierCurveTo(7.15,10,7.68,8.85,7.68,7.15);
      s.quadraticCurveTo(7.68,4.92,5.81,4.4);
      path(7.46,1.46,8.04,1.12,8.04,0,5.21,0,3.42,4.04,3,4.04,3,1.42,3.52,1.1,3.52,0);
      foot();
      hole.moveTo(3,8.04);hole.lineTo(3,6);hole.lineTo(4.35,6);
      hole.bezierCurveTo(5.6,6,5.6,8.04,4.35,8.04);hole.closePath();
      s.holes.push(hole);break;
    case 'E':
      path(7.06,10,7.06,6.98,5.48,6.98,5.17,7.92,3.07,7.92,3.07,5.97,
        5.87,5.97,5.87,4.04,3.07,4.04,3.07,2.08,5.17,2.08,5.48,3.02,7.06,3.02,7.06,0);
      foot();break;
    case 'D':
      path(4.23,10);
      s.bezierCurveTo(7.51,10,7.92,8,7.92,5);
      s.bezierCurveTo(7.92,2,7.51,0,4.23,0);
      foot();
      hole.moveTo(3.07,7.94);hole.lineTo(3.07,2.06);hole.lineTo(3.92,2.06);
      hole.bezierCurveTo(5.81,2.06,5.81,7.94,3.92,7.94);hole.closePath();
      s.holes.push(hole);break;
    case 'O':
      s.moveTo(4,10.16);
      s.bezierCurveTo(7.2,10.16,7.94,8.6,7.94,5);
      s.bezierCurveTo(7.94,1.4,7.2,-.16,4,-.16);
      s.bezierCurveTo(.8,-.16,.06,1.4,.06,5);
      s.bezierCurveTo(.06,8.6,.8,10.16,4,10.16);
      hole.absellipse(4,5,1.33,3.04,0,2*Math.PI,false,0);s.holes.push(hole);break;
    case 'C':case 'G':
      s.moveTo(7.5,9.52);
      s.bezierCurveTo(1.8,11.2,.1,9.61,.1,5);
      s.bezierCurveTo(.1,.39,1.8,-1.2,7.5,.48);
      if(letter==='G')path(7.5,5.6,4.06,5.6,4.06,3.8,5.04,3.8,5.04,2.15);
      else path(7.5,3.51,5.6,3.51,5.04,2.15);
      s.bezierCurveTo(2.04,.91,2.04,9.09,5.04,7.85);
      path(5.6,6.49,7.5,6.49);break;
    case 'K':
      path(3.52,10,3.52,8.9,3,8.58,3,6.18,5.33,10,7.92,10,7.92,8.9,7.28,8.58,
        5.04,5.33,7.48,1.42,8.04,1.1,8.04,0,5.21,0,3,3.87,3,1.42,3.52,1.1,3.52,0);
      foot();break;
    case 'I':path(3.72,10,3.72,8.9,3.13,8.58,3.13,1.42,3.72,1.1,3.72,0);foot();break;
  }
  s.closePath();
  return s;
}

export function ridgeWordmark(){
  const positions:number[]=[],colors:number[]=[];
  const cream=new T.Color(0xfffce6),gold=new T.Color(0xffae26);
  function emboss(shape:T.Shape,x:number,scale:number,z:number,depth:number,bevel:number,face:number,edge:number){
    const g=new T.ExtrudeGeometry(shape,{depth,bevelSize:bevel,bevelThickness:bevel,
      bevelSegments:1,curveSegments:8});
    const p=g.attributes.position;
    const tint=new T.Color();
    for(let i=0;i<p.count;i++){
      const h=p.getY(i),d=p.getZ(i);
      const u=x+p.getX(i)*scale+(h-5)*.128;
      positions.push(u,h*scale-5*(scale-1)+1.45*(1-(u/56)**2),d+z);
      if(d<depth+.001)tint.setHex(edge);
      else if(face)tint.setHex(face);
      else tint.copy(gold).lerp(cream,T.MathUtils.smoothstep(h,-1,5));
      colors.push(tint.r,tint.g,tint.b);
    }
    g.dispose();
  }
  const run=[...'REDROCK RIDGE'].map((letter,i)=>({
    letter,scale:i===0||i===8?1.18:1,width:letter===' '?4:letter==='I'?3.72:letter==='E'?7.06:8
  }));
  let x=-run.reduce((w,g)=>w+g.width*g.scale+1,0)/2+.5;
  for(const {letter,scale,width} of run){
    if(letter!==' '){
      const shape=glyph(letter);
      emboss(shape,x,scale,-1.7,1.36,.36,0xc22710,0x3d1112);
      emboss(shape,x,scale,.05,.32,.098,0,0xffde70);
    }
    x+=width*scale+1;
  }
  // Twin tapered speed stripes and a gold marshal's star on a red enamel shield.
  for(const j of [-1,1])for(const [y,c] of [[-1.74,0xc92611],[-2.73,0xffb62d]]){
    const stripe=new T.Shape();
    stripe.moveTo(4*j,y);stripe.lineTo(54*j,y-1.04);stripe.lineTo(4*j,y-.76);stripe.closePath();
    emboss(stripe,0,1,-1,.76,.015,c,0x792514);
  }
  const shield=new T.Shape();
  shield.moveTo(0,.19);shield.lineTo(4,-1.7);shield.lineTo(0,-4.8);shield.lineTo(-4,-1.7);shield.closePath();
  emboss(shield,0,1,-1.16,1,.12,0xb42010,0xffb633);
  const star=new T.Shape();
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5,r=i%2?.79:1.72;
    const pt=[Math.sin(a)*r,-2.15+Math.cos(a)*r] as const;
    if(i)star.lineTo(...pt);else star.moveTo(...pt);
  }
  star.closePath();emboss(star,0,1,.04,.27,.035,0xffe784,0xff9922);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true}));
  mesh.name='Ridge enamel lettering';
  return mesh;
}
