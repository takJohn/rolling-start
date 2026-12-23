import * as T from 'three';

// Periodic value noise, baked once per course. The same relief field drives
// the strata, pockets of scrub and weathering on individual masonry blocks.
export function bayMaterials(){
  let seed=117;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const n=512;
  const field=new Float32Array(n*n);
  const fade=(x:number)=>x*x*(3-2*x);
  for(let step=128;step>=2;step/=2){
    const cells=n/step,mask=cells-1;
    const a=Float32Array.from({length:cells*cells},()=>rand()-.5);
    const weight=Math.pow(step/128,.48);
    for(let y=0;y<n;y++){
      const row=Math.floor(y/step)*cells,next=(row+cells)%a.length,v=fade((y%step)/step);
      for(let x=0;x<n;x++){
        const j=Math.floor(x/step),k=(j+1)&mask,u=fade((x%step)/step);
        field[y*n+x]+=weight*((1-v)*(a[row+j]*(1-u)+a[row+k]*u)+v*(a[next+j]*(1-u)+a[next+k]*u));
      }
    }
  }
  function noise(x:number,y:number){return field[(x&511)+n*(y&511)]}
  function tile(name:string,size:number,paint:(x:number,y:number,i:number,p:Uint8ClampedArray)=>void){
    const pixels=new Uint8ClampedArray(size*size*4);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const i=(y*size+x)*4;
      paint(x,y,i,pixels);pixels[i+3]=255;
    }
    // Linear RGB multipliers, applied to the original hand-picked palette.
    const tex=new T.DataTexture(new Uint8Array(pixels.buffer),size,size);
    tex.name=name;tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;
    tex.magFilter=T.LinearFilter;tex.anisotropy=4;tex.needsUpdate=true;
    return tex;
  }
  const grass=tile('Olive scrub',n,(x,y,i,p)=>{
    const moss=noise(x,y),leaf=noise(9*x,9*y),tuft=noise(27*x,18*y);
    const value=182+84*moss+71*leaf+82*tuft+86*(rand()-.5);
    p[i]=value+39*moss;p[i+1]=value+12;p[i+2]=value-6-68*moss;
  });
  // Interpolate the shared periodic field at half steps so the new
  // 1024px relief keeps its original scale at the far mip levels.
  function fine(x:number,y:number){
    const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
    return (1-v)*((1-u)*noise(i,j)+u*noise(i+1,j))+
      v*((1-u)*noise(i,j+1)+u*noise(i+1,j+1));
  }
  const rock=tile('Fractured limestone',1024,(px,py,i,p)=>{
    const x=px*.5,y=py*.5;
    const vein=fine(x,y),fleck=fine(x*5,y*5),warp=fine(y+130,x);
    const u=x+warp*46+fleck*5,v=y+vein*38+fleck*6;
    const fold=fine(u,3*v),fissure=Math.abs(fine(u*3,v)-.18);
    const bed=Math.abs(Math.sin((v*6+u)*Math.PI/n));
    // Narrow, dark fractures, a sunlit lip, thin mineral seams and
    // warm deposits. No per-fragment normal map or extra blending pass.
    const edge=Math.max(0,1-26*Math.abs(fissure-.061));
    const cut=Math.max(0,1-18*fissure)*.74+Math.max(0,1-8*bed)*.55;
    const chalk=Math.max(0,1-34*Math.abs(fold-.16));
    const oxide=Math.max(0,warp+.17*fleck-.08);
    const ridge=178+67*vein+84*fold+46*fleck+440*(fine(x,y+2)-vein)+54*(rand()-.5);
    const value=ridge*(1-cut)+edge*29+chalk*45;
    p[i]=value+15*fold+oxide*52;
    p[i+1]=value-11*cut-oxide*10;
    p[i+2]=value-30*vein-oxide*77;
  });
  const masonry=Float32Array.from({length:8*16},()=>rand());
  const stone=tile('Ashlar and mortar',1024,(x,y,i,p)=>{
    const row=y>>6,u=(x+(row%2)*64)&1023,grain=noise(2*x,2*y);
    const a=(u&127)+grain*3,b=(y&63)+fine(x*.5+17,y*.5)*3;
    const block=masonry[row*8+(u>>7)];
    const weather=fine(x*.5,y*.5),chip=noise(x*12,y*12);
    const rim=Math.min(a,b,128-a,64-b)-Math.max(0,chip-.12)*8;
    const salt=Math.max(0,weather+chip*.28-.24);
    const pits=Math.max(0,grain+chip*.65-.28);
    const grainLight=160+60*block+grain*40+62*weather+46*(rand()-.5)-115*pits;
    // Mortar bed, irregular bevel and water marks under each ledge.
    const value=rim<1.6?78+grain*30:rim<4.1?
      (b>59||a>123?244:124)+chip*21:grainLight-26*Math.max(0,1-b/14);
    p[i]=value+6+block*7;p[i+1]=value+salt*32;p[i+2]=value-7+salt*59;
  });
  const roof=tile('Barrel tiles',256,(x,y,i,p)=>{
    const ridge=Math.sin(Math.PI*2*x/16);
    const light=170+67*ridge+23*noise(x*4,y*4)+(y%32<4?-88:y%32>28?38:0);
    p[i]=light+16;p[i+1]=light;p[i+2]=light-15;
  });
  const plaster=tile('Stucco',128,(x,y,i,p)=>{
    const val=216+45*noise(x*4,y*4)+39*(rand()-.5);
    p[i]=val+3;p[i+1]=val;p[i+2]=val-4;
  });
  return {grass,rock,stone,roof,plaster};
}
