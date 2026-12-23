import type { CanvasTexture } from 'three';
import { ridgePanel, type RidgePanel } from './courseMarks';

// Rasterise once into the existing map. The physical board restores the
// artwork's aspect ratio, even for the shared 4:1 sign texture format.
export function paintRidgePanel(map:CanvasTexture,layout:RidgePanel,height=map.image.height){
  const canvas=map.image as HTMLCanvasElement;
  map.name='Redrock Ridge '+layout;
  if(typeof Image==='undefined')return;
  const img=new Image();
  img.onload=()=>{
    const ctx=canvas.getContext('2d')!;
    ctx.save();
    ctx.resetTransform();
    ctx.clearRect(0,0,canvas.width,height);
    // The lap tower is taller than its square atlas cell.
    const inset=layout==='roundel' && height<canvas.height ? height*(1-9.78/11.2)/2 : 0;
    ctx.drawImage(img,0,inset,canvas.width,height-2*inset);
    ctx.restore();
    map.needsUpdate=true;
  };
  const svg=ridgePanel(layout).replace('<svg ',`<svg width="${canvas.width}" height="${height}" preserveAspectRatio="none" `);
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}
