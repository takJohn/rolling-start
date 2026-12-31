import * as T from 'three';
import {paintSupporter,skinTones,cheerPoses,type CheerPose} from './supporterArt';

// Frames share the same texture and geometry. The original three-row
// layout remains available to courses with static spectator artwork.
export function supporters(palette:number[],animated=false,style?:'ridge'|'riviera'){
 const sheet=document.createElement('canvas');
 // Riviera uses small figures behind fences. Keep three animation frames
 // within its existing texture budget, with two standing rows and one seated.
 const compact=style==='riviera';
 const columns=palette.length,rows=animated&&!compact?5:3,frames=animated?3:1,cell=compact?24:animated?48:64;
 const standing=rows===5?3:2;
 sheet.width=columns*cell;sheet.height=rows*frames*cell*2;
 const ctx=sheet.getContext('2d')!;
 const pose=(col:number,row:number)=>cheerPoses[(col*3+row*7)%cheerPoses.length];
 for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
  const i=row*columns+col;
  for(let frame=0;frame<frames;frame++){
   ctx.save();
   ctx.translate(col*cell,(frame*rows+row)*cell*2);
   ctx.scale(cell/128,cell/128);ctx.beginPath();ctx.rect(0,0,128,256);ctx.clip();
   paintSupporter(ctx,i,'#'+palette[col].toString(16).padStart(6,'0'),skinTones[i%5],
    row>=standing,undefined,animated?pose(col,row):undefined,frame-1,style==='ridge');
   ctx.restore();
  }
 }
 const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;
 const material=new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest:.36});
 let seed=491;
 const rand=()=> (seed=seed*16807%2147483647)/2147483647;
 let previous:CheerPose|undefined,prior:CheerPose|undefined;
 const sections=new Map<string,{pos:number[],uv:number[],motion:number[],index:number[]}>();
 function add(p:T.Vector3,dx:number,dz:number,height:number,shirt:number,seat=false){
  const key=Math.floor(p.x/140)+','+Math.floor(p.z/140);
  let batch=sections.get(key);
  if(!batch){batch={pos:[],uv:[],motion:[],index:[]};sections.set(key,batch)}
  const {pos,uv,motion,index}=batch,n=pos.length/3;
  const col=palette.indexOf(shirt);
  let row=seat?2:Math.floor(rand()*2);
  const tile=col<0?Math.floor(rand()*columns):col;
  if(animated){
   // Keep three distinct consecutive gestures where the row allows it.
   const start=seat?standing:0,count=seat?rows-standing:standing;
   const first=Math.floor(rand()*count);
   for(let offset=0;offset<count;offset++){
    const candidate=start+(first+offset)%count;
    const gesture=pose(tile,candidate);
    if(gesture===previous)continue;
    row=candidate;
    if(gesture!==prior)break;
   }
   prior=previous;previous=pose(tile,row);
  }
  const width=height*.265/Math.hypot(dx,dz),phase=rand(),flip=rand()<.5;
  for(let j=0;j<4;j++){
   const right=j===1||j===2,top=j>=2,w=right?width:-width;
   pos.push(p.x+dx*w,p.y+(top?height:0),p.z+dz*w);
   uv.push((tile+(right!==flip?.985:.015))/columns,1-(row+(top?.008:.992))/(rows*frames));
   motion.push(phase,top?1:0);
  }
  index.push(n,n+1,n+2,n,n+2,n+3);
 }
 function finish(parent:T.Object3D,clock:{value:number},name:string){
  material.customProgramCacheKey=()=>animated?'crowd-gestures':'crowd-static';
  material.onBeforeCompile=s=>{
   s.uniforms.cheerTime=clock;
   s.vertexShader='attribute vec2 cheer; uniform float cheerTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     ${animated?`
     // Each vertex of a spectator uses the same phase. Select one atlas
     // frame in the vertex shader, keeping a single texture lookup.
     float local=cheer.x*6.283;
     float pulse=sin(cheerTime*(5.0+cheer.x*4.0)+local);
     float frame=step(-.55,pulse)+step(.55,pulse);
     vMapUv.y-=frame/3.;
     float beat=sin(cheerTime*(2.8+cheer.x*1.6)+local);
     transformed.y+=cheer.y*(.035*beat+.025*pulse);
     transformed.xz+=cheer.y*.045*vec2(beat,cos(cheerTime*2.+local));
     `:`
     float beat=sin(cheerTime*(4.0+cheer.x*1.57)+cheer.x*6.283);
     transformed.y+=cheer.y*.065*beat;
     transformed.xz+=cheer.y*.042*beat*vec2(.71,.71);
     `}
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
