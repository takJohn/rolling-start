import type { CanvasTexture } from 'three';
import { harbourPanel, scopedMark } from './courseMarks';

export function harbourCrest(){
  return scopedMark('harbour','Harbour City','picker')
    .replace('<svg ', '<svg class="harbour-crest" aria-hidden="true" ');
}

// Paint once into the existing texture. The terrace shares its atlas with
// spectators and sponsor cards, so only touch the designated strip.
export function harbourLogo(map:CanvasTexture,x:number,y:number,w:number,h:number,pit=false){
  if(typeof Image==='undefined')return;
  const image=new Image();
  image.onload=()=>{
    const ctx=(map.image as HTMLCanvasElement).getContext('2d')!;
    ctx.save();
    ctx.resetTransform();
    ctx.drawImage(image,x,y,w,h);
    ctx.restore();
    map.needsUpdate=true;
  };
  const svg=harbourPanel(pit).replace('<svg ',`<svg width="${w}" height="${h}" preserveAspectRatio="none" `);
  image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}
