import type {Texture} from 'three';
import type {Art,Point} from './bayArt';

type Frame=(x:number,y:number,z:number)=>Point;

// The road winds around the village, exposing the ends of retaining walls.
// Face coordinates run left to right when viewed from outside the terrace.
export function terraceWalls(art:Art,P:Frame,w:number,d:number,h:number,
  ceramic?:Texture,panel=0,faces:readonly ('x'|'-x'|'z'|'-z')[]=['x']){
  const {quad,stone,beam}=art;
  const ivory=0xffefcc,shadow=0x805f51;
  function face(F:Frame,span:number,picture:number){
    const r=span/2;
    function strip(l:number,b:number,right:number,t:number,out:number,color:number){
      quad(F(l,b,out),F(right,b,out),F(right,t,out),F(l,t,out),color);
    }
    quad(F(-r,-h,0),F(r,-h,0),F(r,0,0),F(-r,0,0),0xf4d8b6,stone);
    strip(-r,-1.46,r,-.74,.045,shadow);
    strip(-r,-1,r,-.55,.08,ivory);
    if(!ceramic)return;
    for(const side of [-1,1]){
      const u=side*(r-.74);
      strip(u-.42,-h,u+.42,-1,.09,0xe8c89c);
      strip(u-.6,-2,u+.6,-1,.12,ivory);
    }
    if(picture<0)return;
    // The broad upper terraces have space for a pair of pictures.
    const count=span>34?2:1;
    for(let i=0;i<count;i++){
      const mid=(i-(count-1)/2)*span/count;
      const half=Math.min(8.6,span/count*.5-2.5),l=mid-half,right=mid+half;
      const top=-2.45,b=top-2*half/3;
      strip(l-.66,b-1,right+.66,top+.52,.08,shadow);
      strip(l-.55,b-.55,right+.55,top+.55,.14,ivory);
      strip(l-.23,b-.23,right+.23,top+.23,.19,0x164663);
      const j=(panel+3*i+picture)%8,u=(j%2*768+6)/1536,v=1-(Math.floor(j/2)*256+250)/1024;
      const U=u+756/1536,V=v+244/1024;
      quad(F(l,b,.24),F(right,b,.24),F(right,top,.24),F(l,top,.24),
        0xffffff,ceramic,[u,v,U,v,U,V,u,V]);
      beam(F(l-.8,b-.45,.28),F(right+.8,b-.45,.28),.73,ivory,.38);
    }
  }
  for(const s of [-1,1]){
    face((u,y,o)=>P(s*(w/2+o),y,-s*u),d,faces.indexOf(s===1?'x':'-x'));
    face((u,y,o)=>P(s*u,y,s*(d/2+o)),w,faces.indexOf(s===1?'z':'-z'));
  }
}
