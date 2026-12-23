import * as T from 'three';
import type {SpeedwayTrack} from './track';
import {V,type Art} from './bayArt';

// The masonry and contact shapes share the same station, lateral offset,
// base radius and bank. A single instance batch carries all internal piers.
export function cistern(track:SpeedwayTrack,root:T.Group,{quad,beam,block,stone}:Art){
  const {rows,radius}=track.course.hall!;
  const gold=0xffbf46,ink=0x163d69,lagoon=0x10b4b9,pearl=0xfff6df;
  const spring=6.75,rise=3.9;
  const profile=[
    [radius,-.45,ink],[radius,.38,ink],[radius,.43,gold],[radius,.57,gold],
    [radius,.63,ink],[radius,1.28,0x106f97],[radius,1.36,pearl],[radius,1.52,pearl],
    [.84,1.66,0xc98b52],[.81,1.86,pearl],[.74,5.46,0xffebca],
    [.82,5.66,gold],[.89,5.83,ink],[.98,6.19,lagoon],[1.23,6.49,pearl],[1.23,6.85,gold]
  ];
  const g=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),12);
  const pos=g.attributes.position,uv=g.attributes.uv,colors=[];
  for(let i=0;i<pos.count;i++){
    const ring=i%profile.length;
    const c=new T.Color(profile[ring][2]);
    const gain=ring===9||ring===10?1.53:1.27;
    colors.push(c.r*gain,c.g*gain,c.b*gain);
    uv.setXY(i,uv.getX(i)*.6,pos.getY(i)/8);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const mat=new T.MeshLambertMaterial({map:stone,vertexColors:true,side:T.DoubleSide});
  // Fade only stone between the chase lens and the car. The same pier ahead
  // of the bonnet is always opaque, with no camera move or depth sorting.
  const focus={value:new V()};
  mat.customProgramCacheKey=()=> 'cistern-sightline';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.cisternCar=focus;
    shader.fragmentShader='uniform vec3 cisternCar;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      vec3 carView=(viewMatrix*vec4(cisternCar,1.)).xyz;
      float cameraGap=length(carView);
      if(cameraGap<22. && cameraGap>1.){
        vec3 axis=carView/cameraGap;
        float along=dot(-vViewPosition,axis);
        if(along<cameraGap-1. && length(vViewPosition+along*axis)<2.65 &&
           mod(floor(gl_FragCoord.x)+2.*floor(gl_FragCoord.y),5.)>0.)discard;
      }
    `);
  };
  const columns=new T.InstancedMesh(g,mat,rows.length*3);
  columns.name='Cistern columns';
  // At long range the decorative rings are subpixel. Reuse the same
  // vertices, UVs and instance transforms for a six-sided distant shaft.
  const full=g.index!.count,indices=Array.from(g.index!.array);
  const rings=[0,5,9,10,13,15];
  for(let j=0;j<12;j+=2){
    for(let k=1;k<rings.length;k++){
      const a=j*profile.length+rings[k-1],b=j*profile.length+rings[k];
      const step=2*profile.length;
      indices.push(a,a+step,b,b+step,b,a+step);
    }
  }
  g.setIndex(indices);
  g.setDrawRange(0,full);
  const centre=new V();
  columns.onBeforeRender=(_renderer,_scene,camera)=>{
    if(!columns.boundingSphere)columns.computeBoundingSphere();
    const sphere=columns.boundingSphere!;
    centre.copy(sphere.center).applyMatrix4(columns.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
    const nearest=-centre.z-sphere.radius*columns.matrixWorld.getMaxScaleOnAxis();
    if(nearest>235*camera.projectionMatrix.elements[5])g.setDrawRange(full,indices.length-full);
    else g.setDrawRange(0,full);
  };
  columns.onAfterRender=()=>g.setDrawRange(0,full);
  const W=(s:number,x:number,h:number)=>track.trackToWorld(s,x,h);
  const edges=(r:readonly number[])=>[-18,r[1],r[2],r[3],18];
  const steps=10;
  const arc=(i:number)=>(1-Math.cos(Math.PI*i/steps))*.5;
  const high=(i:number)=>spring+rise*Math.sin(Math.PI*i/steps);
  let id=0;
  for(const [j,row] of rows.entries()){
    const s=row[0],f=track.sampleAt(s);
    // Two glazes, like the change from shallow water to deep sea outside.
    const turquoise=j<rows.length/2;
    const enamel=turquoise?0x148da6:0x335da8;
    const sky=turquoise?0x72ddd7:0x71bff1;
    const frame=new T.Matrix4().makeBasis(f.right,f.up,f.tangent.clone().negate());
    for(let k=1;k<=3;k++){
      columns.setMatrixAt(id++,frame.clone()
        .setPosition(W(s,row[k],0)));
    }
    const xs=edges(row),front=j===0||j===rows.length/2;
    const last=j===rows.length-1||j===rows.length/2-1;
    // Deep transverse ribs and recessed spandrels frame the four aisles.
    for(let k=0;k<4;k++){
      const x=xs[k],span=xs[k+1]-x;
      const point=(i:number,d:number,h=0)=>W(s+d,x+span*arc(i),high(i)+h);
      for(let i=0;i<steps;i++){
        const key=i===4||i===5;
        const tone=key?gold:i%2?pearl:0xf2c999;
        quad(point(i,-.86),point(i+1,-.86),point(i+1,.86),point(i,.86),key?gold:0xfcdabc,stone);
        for(const side of [-1,1]){
          const d=side*.86,h=key?1.07:.82;
          const a=point(i,d,h),b=point(i+1,d,h);
          quad(point(i,d),point(i+1,d),b,a,tone);
          quad(a,b,point(i+1,d*.65,h),point(i,d*.65,h),ink);
          if(front&&side<0||last&&side>0){
            const z=d*.65;
            quad(point(i,z,.5),point(i+1,z,.5),W(s+z,x+span*arc(i+1),12.6),
              W(s+z,x+span*arc(i),12.6),enamel,stone);
          }
        }
      }
    }
    for(const side of [-1,1]){
      const x=side*19;
      beam(W(s,x,-1),W(s,x,12.8),3.3,0xffedcf,3.1);
      beam(W(s,x,5.84),W(s,x,6.55),3.85,lagoon,3.65);
      beam(W(s,x,6.55),W(s,x,6.99),4.05,pearl,3.9);
    }
    if(front||last){
      beam(W(s,-19,13.55),W(s,19,13.55),1.5,pearl,2.7);
      for(const y of [12.35,12.88])beam(W(s,-20,y),W(s,20,y),2.1,y<12.5?ink:gold,.54);
    }
    if(front){
      // Scalloped gold suns in the tiled spandrels of both portals.
      for(const x of row.slice(1)){
        const leaf=(i:number,r:number,d:number)=>{
          const a=i*Math.PI/8;
          return W(s-d,x+Math.cos(a)*r,10.48+Math.sin(a)*r);
        };
        const boss=leaf(0,0,1.31);
        const ray=(i:number)=>leaf(i,i%2?.69:1.23,.98);
        for(let i=0;i<16;i++){
          quad(leaf(i,1.53,.57),leaf(i+1,1.53,.57),leaf(i+1,1.32,.94),leaf(i,1.32,.94),pearl);
          quad(leaf(i,1.32,.94),leaf(i+1,1.32,.94),ray(i+1),ray(i),ink);
          quad(ray(i),ray(i+1),leaf(i+1,.54,1.04),leaf(i,.54,1.04),i%2?gold:0xffec98);
          quad(leaf(i,.54,1.04),leaf(i+1,.54,1.04),boss,boss,0xffac23);
        }
      }
      // A stone balustrade crowns the two loggias over the bend.
      beam(W(s,-20,14.3),W(s,20,14.3),3.02,0xeab776,.33);
      beam(W(s,-19.8,15.83),W(s,19.8,15.83),1.1,pearl,.38);
      for(let i=0;i<=32;i++){
        const x=19*(i/16-1);
        if(i%8===0){
          beam(W(s,x,14.36),W(s,x,16.07),1.49,0xffdfb0);
          beam(W(s,x,16.07),W(s,x,16.47),1.87,pearl);
        }else{
          beam(W(s,x,14.36),W(s,x,15.75),.51,0xfff5d3);
        }
      }
      // Bougainvillea on the roof terrace. Keep the runners in front of
      // the coping even where the bank tips across the entrance.
      for(let i=-2;i<=2;i++){
        const x=i*9.14;
        for(let n=-3;n<=3;n++){
          const u=x+n*.74,t=u*3.16+j;
          const y=14.84+.24*Math.cos(t)-.11*n*n;
          block(W(s-1.49,u,y),1.24,1.11,1.07,n%2?0x3e9239:0x187342,t,'shrub');
          block(W(s-2.03,u,y-.12),.83,.78,.68,n%2?0xf32b6b:0xff6192,t,'shrub');
          if(Math.sin(t)>.31)block(W(s-2,u+.12,y-.98),.47,.72,.52,0xe63481,t,'shrub');
        }
      }
      for(const side of [-1,1]){
        const x=19*side;
        beam(W(s-1.42,x,-.1),W(s-1.42,x,12.53),1.91,pearl,1.91);
        for(const y of [1.15,6.38,11.9]){
          beam(W(s-1.42,x,y-.33),W(s-1.42,x,y+.33),2.45,0xf4c685,2.45);
        }
      }
    }
    if(last)continue; // Leave the central court open to the sun.
    const end=rows[j+1][0],next=edges(rows[j+1]);
    // Each groin vault has four curved webs. On each diagonal the two
    // intersecting barrels share the same angle, even on banked bends.
    for(let k=0;k<4;k++){
      const cell=(u:number,v:number,h:number)=>{
        const a=xs[k]+(xs[k+1]-xs[k])*u,b=next[k]+(next[k+1]-next[k])*u;
        return W(s+(end-s)*v,a+(b-a)*v,h);
      };
      for(let face=0;face<4;face++){
        const web=(i:number,t:number)=>{
          const u=arc(i),v=t*Math.min(u,1-u),y=high(i)+.53;
          if(face===0)return cell(u,v,y);
          if(face===1)return cell(u,1-v,y);
          if(face===2)return cell(v,u,y);
          return cell(1-v,u,y);
        };
        for(let i=0;i<steps;i++){
          // The web pinches to a triangle at each end. Put the repeated
          // vertex last so the masonry projection has two distinct axes.
          const a=web(i,0),b=web(i+1,0),c=web(i+1,.9),d=web(i,.9);
          const corner=web(i,1),nextCorner=web(i+1,1);
          const start=i===0,finish=i===steps-1;
          // Bright glazed crowns, blue shade in the haunches. Both sides
          // of the diagonal carry a thin continuous limestone fillet.
          const crown=i>=3&&i<steps-3;
          const tone=face<2?(crown?sky:enamel):(crown?enamel:ink);
          quad(a,b,finish?d:c,start?c:d,tone,stone);
          quad(d,c,finish?corner:nextCorner,start?nextCorner:corner,pearl);
        }
      }
      // A fluted gilt boss where the four groins meet.
      const shell=(i:number,r:number,y:number)=>{
        const angle=i*Math.PI/6;
        return cell(.5+r*Math.cos(angle)/(xs[k+1]-xs[k]),.5+r*Math.sin(angle)/(end-s),y);
      };
      const centre=cell(.5,.5,10.04);
      for(let i=0;i<12;i++){
        const a=shell(i,.73,10.49),b=shell(i+1,.73,10.49);
        quad(shell(i,1.15,11.14),shell(i+1,1.15,11.14),b,a,i%2?gold:pearl);
        quad(a,b,centre,centre,i%2?0xffed9a:0xffad3e);
      }
      quad(cell(0,0,12.5),cell(1,0,12.5),cell(1,1,12.5),cell(0,1,12.5),0xd08460,stone);
    }
    // The connecting ribs tie each capital into the next row.
    for(let k=1;k<=3;k++){
      const rib=(i:number,x:number,h=0)=>{
        const t=arc(i);
        return W(s+t*(end-s),xs[k]+(next[k]-xs[k])*t+x,high(i)+h);
      };
      for(let i=0;i<steps;i++){
        quad(rib(i,-.58),rib(i+1,-.58),rib(i+1,.58),rib(i,.58),0xffdcb3,stone);
        for(const x of [-.58,.58]){
          quad(rib(i,x),rib(i+1,x),rib(i+1,x,.78),rib(i,x,.78),i%2?0xeac294:pearl);
        }
      }
    }
    // Continuous arcade along both open sides.
    for(const side of [-1,1]){
      const edge=(i:number,x:number,y=high(i))=>W(s+(end-s)*arc(i),x*side,y);
      for(let i=0;i<steps;i++){
        quad(edge(i,17.6),edge(i+1,17.6),edge(i+1,20),edge(i,20),0xbc896c,stone);
        for(const x of [17.6,20]){
          quad(edge(i,x),edge(i+1,x),edge(i+1,x,12.6),edge(i,x,12.6),0xffdfb6,stone);
        }
      }
      // Small diamond insets in the outer frieze leave all three
      // openings visually equal.
      for(let k=0;k<4;k++){
        const jewel=(a:number,y:number)=>W(s,16.98*side,12.77+y)
          .lerp(W(end,16.98*side,12.77+y),(k+.5)/4+a/(end-s));
        quad(jewel(-1,0),jewel(0,.35),jewel(1,0),jewel(0,-.35),0xffcc59);
      }
      beam(W(s,19*side,12.8),W(end,19*side,12.8),3.8,ink,.85);
      beam(W(s,19*side,13.45),W(end,19*side,13.45),4.1,pearl,.56);
    }
  }
  root.add(columns);
  return (player?:T.Vector3)=>{if(player)focus.value.copy(player)};
}
