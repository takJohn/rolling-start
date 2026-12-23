import { harbourCulling } from './harbourCulling';
import * as T from 'three';
import type {SpeedwayTrack} from './track';

// These stations are in baked track coordinates, identical in Mirror.
export const onApron=(s:number)=>s>=8230 && s<9170;

// Slabs and handling marks follow the shipyard survey grid, even where
// the temporary race corridor sweeps diagonally across the loading bays.
export function loadingApron(track:SpeedwayTrack,root:T.Group){
  const xyz:number[]=[],uv:number[]=[],rgb:number[]=[],idx:number[]=[];
  const rings=track.samples.filter((p,i)=>onApron(p.s)||i>0&&onApron(track.samples[i-1].s));
  for(const {pos,right,s} of rings){
    const w=track.wallAt(s);
    const i=xyz.length/3;
    for(const x of [-36,-24,-w,-6,0,6,w,24,36]){
      const p=pos.clone().addScaledVector(right,x);
      const outside=Math.max(0,Math.abs(x)-w);
      if(outside)p.y=T.MathUtils.lerp(pos.y+right.y*Math.sign(x)*w,4.36,outside/(36-w));
      xyz.push(...p.toArray());
      uv.push(p.x,p.z);
      const pool=(.5+.5*Math.cos((p.x-1480)*Math.PI/26))**2;
      const l=(.48+.32*pool+.08*Math.sin(p.z*.31))*(1-.41*outside/(36-w));
      rgb.push(l*(.91+.27*pool),l,l*(1.06-.18*pool));
      const j=xyz.length/3-1;
      if(i && j>i)idx.push(j-10,j-9,j-1,j-9,j,j-1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.setIndex(idx);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=384;
  const c=canvas.getContext('2d')!;
  let seed=73;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let j=0;j<4;j++)for(let i=0;i<4;i++){
    const g=123+Math.floor(random()*19);
    c.fillStyle='rgb('+g+','+g+','+(g-2)+')';
    c.fillRect(i*96,j*96,96,96);
    c.strokeStyle='#515155';c.lineWidth=1.6;c.strokeRect(i*96,j*96,96,96);
  }
  for(let i=0;i<36;i++){
    c.fillStyle='rgba(31,29,30,.08)';
    c.beginPath();c.ellipse(random()*384,random()*384,random()*37,random()*8,random()*3,0,2*Math.PI);c.fill();
  }
  // Embedded aggregate, rubber scuffs and weathering across the joints.
  for(let i=0;i<39000;i++){
    c.fillStyle=random()<.55?'rgba(16,20,29,.16)':'rgba(236,223,210,.14)';
    c.fillRect(random()*384,random()*384,1.6,.9);
  }
  for(const z of [58,210,308])for(const offset of [0,23]){
    c.lineWidth=4;c.strokeStyle='rgba(31,26,28,.19)';
    c.beginPath();c.moveTo(0,z+offset);c.bezierCurveTo(120,z+offset,210,z+offset+26,384,z+offset);c.stroke();
  }
  const tex=new T.CanvasTexture(canvas);tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.repeat.set(1/24,1/24);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  const mat=new T.MeshBasicMaterial({map:tex,vertexColors:true,side:T.DoubleSide});
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 yard=vMapUv*24.;
      vec2 aa=max(fwidth(yard),vec2(.001));
      // Paired recessed rails cross the course at each travelling gantry.
      float rail=abs(abs(mod(yard.x+32.,104.)-52.)-1.1);
      float slot=1.-smoothstep(.09,.13+aa.x,rail);
      float steel=1.-smoothstep(.034,.053+aa.x,rail);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.027+.35*steel),slot/(1.+aa.x*4.));
      vec2 bay=abs(mod(yard-vec2(4.,7.),vec2(15.,32.))-vec2(7.5,16.));
      vec2 edge=abs(bay-vec2(6.4,6.));
      vec2 line=(1.-smoothstep(vec2(.055),vec2(.095)+aa,edge))/(1.+aa*4.);
      float paint=max(line.x*step(bay.y,6.1),line.y*step(bay.x,6.5));
      float hatch=abs(mod(yard.x+yard.y,1.6)-.8);
      paint=max(paint,step(14.,bay.y)*(1.-smoothstep(.12,.16+aa.x+aa.y,hatch))/(1.+4.*(aa.x+aa.y)));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.52,.078),paint*.82);
    `);
  };
  const deck=new T.Mesh(geo,mat);
  harbourCulling()(deck);
  deck.name='Quay • slab apron and gantry tracks';root.add(deck);
}
