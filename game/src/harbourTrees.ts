import { openingView } from './harbourSightline';
import * as T from 'three';
import {treeMaterial,treeModel} from './woodland';
import {mouth} from './harbourStreets';
import type {SpeedwayTrack} from './track';

// The fronds use the same cutout sprays and bark as Fort Cairn. Fold each
// spray along a curved spine so the crown also reads from the elevated road.
function palm(far:boolean){
  const xyz:number[]=[],rgb:number[]=[],uv:number[]=[],idx:number[]=[];
  const vertex=(x:number,y:number,z:number,tile:number,u:number,v:number,c:T.Color,l:number)=>{
    xyz.push(x,y,z);rgb.push(c.r*l,c.g*l,c.b*l);
    uv.push((tile%2+.012+.976*u)/2,(1-Math.floor(tile/2)+.024+.952*v)/2);
  };
  const bark=new T.Color(0xb89774),n=far?5:8;
  for(let j=0;j<=n;j++){
    const a=j*Math.PI*2/n;
    for(let k=0;k<2;k++){
      const r=k?.015:.022;
      vertex(r*Math.cos(a)+.052*k,k*.82,r*Math.sin(a),3,j/n,k,bark,.83+.28*Math.sin(a));
    }
    const i=j*2;
    if(j)idx.push(i-2,i-1,i,i,i-1,i+1);
  }
  for(let j=0;j<17;j++){
    const a=j*2.4,t=j%3,steps=far?2:5;
    const c=new T.Color([0x348365,0x7cb358,0xb2d56b][t]);
    const first=xyz.length/3;
    for(let k=0;k<=steps;k++){
      const u=k/steps,r=u*(.39-.042*t+.026*Math.sin(j));
      for(const side of [-1,1]){
        const w=side*.108;
        vertex(.052+r*Math.cos(a)-w*Math.sin(a),.82+(.22+t*.086)*u-(.47-.064*t)*u*u,
          r*Math.sin(a)+w*Math.cos(a),j%2,u,(side+1)/2,c,.68+u*.68);
      }
      const i=first+2*k;
      if(k)idx.push(i-2,i-1,i,i,i-1,i+1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();return g;
}

export function harbourTrees(track:SpeedwayTrack,root:T.Group){
  const material=treeMaterial(640);
  const clock={value:0};
  // The same local coordinates drive both mesh resolutions. Wrap the trunk
  // in a helix and let individual lights glint on the leaf sprays.
  material.customProgramCacheKey=()=> 'harbour-festival-trees';
  material.onBeforeCompile=shader=>{
    shader.uniforms.festivalTime=clock;
    shader.vertexShader='varying vec3 treePoint; flat varying vec4 bulbs;\n'+shader.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      vColor.rgb=color.rgb;
      treePoint=position;
      bulbs=vec4(instanceColor,instanceMatrix[3].x*.023+instanceMatrix[3].z*.041);
    `);
    shader.fragmentShader='varying vec3 treePoint; flat varying vec4 bulbs; uniform float festivalTime;\n'+
      shader.fragmentShader.replace('#include <opaque_fragment>',`
        float y=treePoint.y;
        float roll=.5+.5*sin(festivalTime*1.65+bulbs.w-3.8*y);
        float localFade=1.-smoothstep(85.,245.,length(vViewPosition));
        float intensity=.64+.36*roll;
        if(vMapUv.y<.5&&vMapUv.x>.5){
          float helix=18.*y+vMapUv.x*4.;
          float line=abs(fract(helix)-.5);
          float trim=1.-smoothstep(.035,.09+min(.3,fwidth(helix)),line);
          outgoingLight+=bulbs.rgb*intensity*(.12+1.4*trim*localFade);
        }else{
          vec2 grid=vMapUv*vec2(17.,13.);
          vec2 delta=fract(grid)-.5;
          float sparkle=fract(dot(floor(grid),vec2(.377,.718))+bulbs.w);
          float light=exp(-48.*dot(delta,delta))*step(.62,sparkle);
          outgoingLight+=bulbs.rgb*intensity*(.17+.13*sin(6.*y)+light*2.5*localFade);
        }
      #include <opaque_fragment>
      `);
  };
  const groups:{s:number,levels:T.InstancedMesh[]}[]=[];
  const models=[[treeModel(2),treeModel(2,true)],[palm(false),palm(true)]];
  const streets=[ [234,804,1,32,1],[820,1175,1,29,0],[1195,1790,-1,39,0],
    [5088,5810,1,48,0],[5840,6740,-1,29,0],[6640,6990,1,26,0],
    [9470,9880,-1,29,1],[11910,12504,1,29,1] ];
  for(const [from,to,side,gap,kind] of streets){
    const transforms:T.Matrix4[]=[];
    for(let s=from;s<to;s+=gap){
      if(s>track.tunnelEntry-12&&s<track.tunnelExit+12)continue;
      if(side>0&&s>=12206&&s<=12346)continue; // Final-turn spectator terrace
      if(mouth(s,side,9)||Math.abs(s-Math.round(s/42)*42)<5||
        [535,1230,1345,1724,5480,5720,12290].some(x=>Math.abs(s-x)<10))continue;
      // Prune the inside of the summit hairpin below the chevron sightline.
      const low=side<0&&s>=6239&&s<6315;
      const h=low?1.12:(kind?10.3:6.5)+Math.sin(s*3.97)*1.15;
      const w=kind?h:low?2.8:5;
      const setback=kind||s<1180?5.45:low?4:1.66;
      const f=track.sampleAt(s);
      const p=track.trackToWorld(s,side*track.wallAt(s),.12)
        .addScaledVector(f.right.setY(0).normalize(),side*setback);
      transforms.push(new T.Matrix4().makeRotationY(s*.74).scale(new T.Vector3(w,h,w)).setPosition(p));
    }
    if(!transforms.length)continue;
    const levels=models[kind].map(g=>{
      const mesh=new T.InstancedMesh(g,material,transforms.length);
      mesh.name=kind?'Harbour • promenade palms':'Harbour • street trees';
      transforms.forEach((m,i)=>{
        mesh.setMatrixAt(i,m);
        const colours=from>=11910?[0xffbd48,0xffe39c]:from>=9470?[0x629aff,0x1cddff]:
          from>=5840?[0xff90ac,0xffcca0]:from>=5088?[0xff6c2d,0xffc751]:
          from>=1195?[0xff4294,0x9564ff]:[0x30f6df,0x57a7ff];
        mesh.setColorAt(i,new T.Color(colours[Math.floor(i/3)%2]));
      });
      root.add(mesh);return mesh;
    });
    groups.push({s:(from+to)/2,levels});
  }
  return (s:number,dt:number)=>{
    clock.value+=dt;
    const eye=track.sampleAt(s).pos;eye.x*=track.direction;
    const start=openingView(eye);
    for(const {s,levels} of groups){
      if(!levels[0].boundingBox)levels[0].computeBoundingBox();
      const d=levels[0].boundingBox!.distanceToPoint(eye);
      const palms=start && s<805;
      levels[0].visible=palms||d<485;
      levels[1].visible=!levels[0].visible && (d<890 || start && s<1180);
    }
  };
}
