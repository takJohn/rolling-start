import * as T from 'three';

// Use the same four-tile atlas as Fort Cairn. The branch tiles run from
// left to right, so point their U axis up the tree to get upright sprays.
export function cypressModel(distant=false){
  const xyz:number[]=[],rgb:number[]=[],uv:number[]=[],indices:number[]=[];
  const V=T.Vector3,green=new T.Color(0x81ba70),bark=new T.Color(0x976443);
  const {sin,cos,PI}=Math;
  function panel(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3,tile:number,light:number){
    const n=xyz.length/3;
    const tint=tile===3?bark:green;
    for(const [j,p] of [a,b,c,d].entries()){
      const u=j===1||j===2?1:0,v=j>=2?1:0;
      const l=light*(.53+.56*u+.22*v+.28*p.y);
      xyz.push(p.x,p.y,p.z);
      rgb.push(tint.r*l,tint.g*l,tint.b*l);
      uv.push((tile%2+.012+.976*u)/2,(1-Math.floor(tile/2)+.024+.952*v)/2);
    }
    indices.push(n,n+1,n+2,n,n+2,n+3);
  }
  const polar=(angle:number,r:number,h:number)=>new V(r*cos(angle),h,r*sin(angle));
  // Sink the trunk through the uneven terrace and taper it under the crown.
  for(let i=0;i<5;i++){
    const a=i*2*PI/5,b=(i+1)*2*PI/5;
    panel(polar(a,.135,-.32),polar(a,.046,.63),polar(b,.046,.63),polar(b,.135,-.32),3,.93);
  }
  // Overlapping inner fans keep a dense, shaded core even at racing distance.
  for(let j=0;j<4;j++){
    const y=.08+j*.19,w=[.81,.78,.6,.38][j];
    const fans=distant?2:3;
    for(let k=0;k<fans;k++){
      const a=j*.68+k*PI/fans;
      panel(polar(a,-w,y),polar(a,-w*.69,y+.33),polar(a,w*.69,y+.33),polar(a,w,y),2,.83);
    }
  }
  // Stagger the sprays around the trunk. Broad bases and upturned tips
  // give the edges a broken outline, tapering to a single narrow leader.
  const count=distant?9:34;
  for(let i=0;i<count;i++){
    const t=i/count,a=i*2.4+.27*sin(i*7.1);
    const y=.085+.74*t,tip=y+.18+.047*cos(i*4.3)*(1-t);
    const r=(1-.83*t*t)*(.88+.13*sin(7*i+.5));
    const width=(distant?.58:.42)*(1-.68*t);
    const end=(f:number,k:number)=>polar(a,f?r:.20*r,f?tip:y)
      .add(polar(a+PI/2,width*k,0));
    panel(end(0,-1),end(1,-1),end(1,1),end(0,1),i%2,1.12+.23*sin(i*3.7));
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}

// Broadleaf clumps use the lower-left crown on the woodland atlas. Three
// leaning fans give a full silhouette from either side of a hairpin. A
// sloping cap hides the crossing in high chase and finish cameras.
export function shrubModel(){
  const xyz:number[]=[],rgb:number[]=[],uv:number[]=[],indices:number[]=[];
  function fan(angle:number,tilt:number,w:number,h:number,y:number,offset:number){
    const base=xyz.length/3,dx=Math.cos(angle),dz=Math.sin(angle);
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      const across=u*w,depth=offset+v*h*Math.sin(tilt);
      const height=y+v*h*Math.cos(tilt);
      xyz.push(across*dx-depth*dz,height,across*dz+depth*dx);
      uv.push(.25+u*.244,.25+v*.238);
      // Keep the base cool and let the individual instance choose leaf colour.
      const light=1.48+.71*height;
      rgb.push(light,light,light+.11*(1-height));
    }
    indices.push(base,base+1,base+2,base,base+2,base+3);
  }
  fan(.14,.21,1.04,.93,-.04,.08);
  fan(1.19,-.23,1.02,.94,.05,-.1);
  fan(2.27,.31,1.03,.83,-.12,-.08);
  fan(.77,-1.27,.89,.83,.38,0);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
