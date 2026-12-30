import * as T from 'three';
import {paintSupporter,skinTones} from './supporterArt';

// One sheet per course, with the local team colours in columns and three
// independently drawn sets of gestures. Each stand is culled separately.
export function supporters(palette:number[]){
 const sheet=document.createElement('canvas');
 sheet.width=palette.length*64;sheet.height=384;
 const ctx=sheet.getContext('2d')!;
 for(let i=0;i<palette.length*3;i++){
  ctx.save();
  ctx.translate(i%palette.length*64,Math.floor(i/palette.length)*128);
  ctx.scale(.5,.5);ctx.beginPath();ctx.rect(0,0,128,256);ctx.clip();
  paintSupporter(ctx,i,'#'+palette[i%palette.length].toString(16).padStart(6,'0'),skinTones[i%5],i>=2*palette.length);
  ctx.restore();
 }
 const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;
 const material=new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest:.36});
 let seed=491;
 const rand=()=> (seed=seed*16807%2147483647)/2147483647;
 const sections=new Map<string,{pos:number[],uv:number[],motion:number[],index:number[]}>();
 function add(p:T.Vector3,dx:number,dz:number,height:number,shirt:number,seat=false){
  const key=Math.floor(p.x/140)+','+Math.floor(p.z/140);
  let batch=sections.get(key);
  if(!batch){batch={pos:[],uv:[],motion:[],index:[]};sections.set(key,batch)}
  const {pos,uv,motion,index}=batch,n=pos.length/3;
  const row=seat?2:Math.floor(rand()*2),col=palette.indexOf(shirt);
  const tile=col<0?Math.floor(rand()*palette.length):col;
  const width=height*.265/Math.hypot(dx,dz),phase=rand(),flip=rand()<.5;
  for(let j=0;j<4;j++){
   const right=j===1||j===2,top=j>=2,w=right?width:-width;
   pos.push(p.x+dx*w,p.y+(top?height:0),p.z+dz*w);
   uv.push((tile+(right!==flip?.985:.015))/palette.length,1-(row+(top?.008:.992))/3);
   motion.push(phase,top?1:0);
  }
  index.push(n,n+1,n+2,n,n+2,n+3);
 }
 function finish(parent:T.Object3D,clock:{value:number},name:string){
  material.onBeforeCompile=s=>{
   s.uniforms.cheerTime=clock;
   s.vertexShader='attribute vec2 cheer; uniform float cheerTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     float beat=sin(cheerTime*(4.0+cheer.x*1.57)+cheer.x*6.283);
     transformed.y+=cheer.y*.065*beat;
     transformed.xz+=cheer.y*.042*beat*vec2(.71,.71);
   `);
  };
  for(const b of sections.values()){
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(b.pos,3));
   geo.setAttribute('uv',new T.Uint16BufferAttribute(b.uv.map(v=>Math.round(v*65535)),2,true));
   geo.setAttribute('cheer',new T.Uint8BufferAttribute(b.motion.map(v=>Math.round(v*255)),2,true));
   geo.setIndex(b.index);
   const mesh=new T.Mesh(geo,material);mesh.name=name;parent.add(mesh);
  }
  sections.clear();
 }
 return {add,finish};
}
