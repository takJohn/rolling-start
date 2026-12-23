import {bayWindows,hotelWindows} from './bayWindows';
import {move,type Art,type Point} from './bayArt';

// The street runs towards local -Z. Build the approaching end and street
// elevation together so corner rooms read from both directions.
export function streetRow(art:Art,shutters:ReturnType<typeof bayWindows>){
  const {quad,block,beam}=art;
  const ivory=0xffefd0,iron=0x20374b,clay=0xc45534;
  const glass=hotelWindows(),french=bayWindows(true);
  const styles=[0,2,4,1,3,2,0,4,3,1,4,0,2,3,1,0,3,4,2,1];
  return (p:Point,angle:number,side:number,index:number,floors:number,tint:number)=>{
    const style=styles[(index+(side>0?7:0))%styles.length];
    const P=(x:number,y:number,z:number)=>move(p,side*x*Math.cos(angle)+z*Math.sin(angle),y,z*Math.cos(angle)-side*x*Math.sin(angle));
    const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:number)=>block(P(x,y,z),w,h,d,c,angle);
    const accent=[0xa12642,0x13716c,0x254471,0xd35327,0x376c44][(index+(side>0?3:0))%5];
    type Plan=[number,number][];
    function walls(plan:Plan,y:number,top:number,col:number,map:typeof glass,count:number){
      plan.forEach(([x,z],i)=>{
        const [u,v]=plan[(i+1)%plan.length];
        const bays=Math.max(1,Math.round(Math.hypot(u-x,v-z)/(map===glass?2.7:4)));
        const start=((index+i)%4)/4,end=start+bays/4;
        if(map===glass){
          for(let j=0;j<count;j++){
            const lo=y+(top-y)*j/count,hi=y+(top-y)*(j+1)/count;
            const t=(y===0?0:.5)+.008,offset=(j%4)*.25;
            quad(P(x,lo,z),P(u,lo,v),P(u,hi,v),P(x,hi,z),col,map,
              [start+offset,t,end+offset,t,end+offset,t+.484,start+offset,t+.484]);
          }
        }else{
          const low=(index%2)*.5,high=low+count*.5;
          quad(P(x,y,z),P(u,y,v),P(u,top,v),P(x,top,z),col,map,
            [start,low,end,low,end,high,start,high]);
        }
      });
    }
    function slab(plan:Plan,y:number,height:number,c:number){
      const centre=P(0,y,0),under=P(0,y-height,0);
      plan.forEach(([x,z],i)=>{
        const [u,v]=plan[(i+1)%plan.length],a=P(x,y,z),b=P(u,y,v),d=P(x,y-height,z),e=P(u,y-height,v);
        quad(d,e,b,a,c);quad(a,b,centre,centre,c);quad(d,e,under,under,0x92645a);
      });
    }
    const w=[9,11,10,8,10][style]+(index%3)*.38;
    const d=[7,8,7.5,8,6.8][style],h=floors*4.6;
    const rect=(r:number,l:number):Plan=>[[r,l],[r,-l],[-r,-l],[-r,l]];
    box(0,-10,0,2*d,20,2*w,0xbd9274);
    if(style===1){
      // Streamline hotel. Curved glazing and cantilevered wraparound decks.
      const curve=(extra:number):Plan=>{
        const plan:Plan=[];
        for(let j=0;j<=5;j++){
          const a=j*Math.PI/10;
          plan.push([d-6+(6+extra)*Math.sin(a),w-6+(6+extra)*Math.cos(a)]);
        }
        return [...plan,[d+extra,-w-extra],[-d-extra,-w-extra],[-d-extra,w+extra]];
      };
      walls(curve(-1),0,4.6,0xffffff,glass,1);
      walls(curve(0),4.6,h,0xfff3de,glass,floors-1);
      for(let j=1;j<=floors;j++){
        const y=j*4.6;
        slab(curve(1.52),y,.52,ivory);
        slab(curve(1.56),y-.46,.12,accent);
        const deck=curve(1.39);
        for(let k=0;k<7;k++){
          const [x,z]=deck[k],[u,v]=deck[k+1];
          beam(P(x,y+.84,z),P(u,y+.84,v),.13,iron);
          box(x,y+.42,z,.14,.9,.14,iron);
        }
      }
      walls(rect(4,6),h,h+3.6,0xffffff,glass,1);
      box(0,h+3.8,0,10,.46,14,ivory);
      for(let i=0;i<3;i++)box(6.5,h+1.8,2+i*.68,.6,6-i,.43,accent);
      return;
    }
    const face=style===2||style===4?french:shutters;
    walls(rect(d,w),4.6,h,tint,face,floors-1);
    // Recess the shops behind a continuous shaded soffit.
    walls(rect(d-1,w-1),0,4.6,0xffdebb,glass,1);
    box(0,4.4,0,d*2+1,.48,w*2+1,ivory);
    const n=style===3?3:4;
    function shop(x:number,z:number,across:boolean,len:number){
      const F=(u:number,y:number,out:number)=>across?P(x+out,y,z+u):P(x+u,y,z+out);
      for(let i=0;i<=n;i++){
        const start=-len+i*2*len/n,r=len/n;
        if(!across || i!==n)beam(F(start,0,0),F(start,4.35,0),.63,ivory);
        if(i===n)break;
        if(style===2||style===4){
          const arch=(j:number,offset:number)=>F(start+r-(r-.28)*Math.cos(j*Math.PI/8),2.43+1.45*Math.sin(j*Math.PI/8),offset);
          for(let j=0;j<8;j++){
            const a=arch(j,.32),b=arch(j+1,.32);
            quad(a,b,move(b,0,4.3-(b.y-p.y),0),move(a,0,4.3-(a.y-p.y),0),j%2?ivory:0xe6bd92);
            quad(a,b,arch(j+1,-.44),arch(j,-.44),0x965950);
          }
        }else if(i!==1){
          for(let k=0;k<5;k++){
            const a=start+.28+k*(2*r-.56)/5,b=a+(2*r-.56)/5,c=style===0&&k%2?ivory:accent;
            quad(F(a,4,.08),F(b,4,.08),F(b,3,2),F(a,3,2),c);
            quad(F(a,3,2),F(b,3,2),F(b,2.65,2),F(a,2.65,2),c);
          }
        }
      }
    }
    shop(d,0,true,w);shop(0,w,false,d);
    box(-d,2.2,-w,.72,4.4,.72,ivory);
    for(const x of [-d,d])for(const z of [-w,w])box(x,h/2+2.3,z,.6,h-4.6,.6,ivory);
    box(0,h+.18,0,2*d+1.6,.55,2*w+1.6,ivory);
    if(style===4){
      // A penthouse set back behind a vine-covered roof pergola.
      walls(rect(d-2,w-3),h,h+3.9,ivory,french,1);
      box(0,h+4,0,2*d-3,.48,2*w-5,clay);
      for(const z of [-w,0,w])box(d,h+1.9,z,.3,3.8,.3,iron);
      box(d,h+3.7,0,.32,.36,2*w,iron);
      for(let z=-w;z<=w;z+=1.4)box(d-1,h+3.96,z,3.8,.25,.29,clay);
      for(let j=0;j<6;j++)block(P(d,h+3.82,-w+1.5+j*3),2,.94,3.9,j%2?0x47672d:0x768731,angle,'shrub');
    }else{
      const peak=h+(style===3?6:3.4);
      for(const a of [-1,1]){
        const A=P(a*(d+.75),h+.46,w+.75),B=P(a*(d+.75),h+.46,-w-.75);
        const C=P(0,peak,-w+3),D=P(0,peak,w-3);
        quad(A,B,C,D,style===2?0x38646a:clay,art.roof);
        const tip=a>0?D:C;
        quad(P(-d-.75,h+.46,a*(w+.75)),P(d+.75,h+.46,a*(w+.75)),tip,tip,style===2?0x315565:clay,art.roof);
      }
      box(-3,peak-1,-w*.4,1.3,4,1.45,tint);
      box(-3,peak+1,-w*.4,1.65,.5,1.8,clay);
    }
    if(style===2||style===3){
      // A cut-stone corner turret or a three-sided projecting oriel.
      const top=style===2?h+5:h-.5,z=style===2?w-3:0;
      const bay:Plan=[[d-3,z+4],[d+.55,z+4],[d+2.6,z+1.95],[d+2.6,z-1.95],[d+.55,z-4],[d-3,z-4]];
      walls(bay,4.6,top,style===2?ivory:tint,french,floors-1+(style===2?1:0));
      for(let j=1;j<floors;j++)for(let i=0;i<5;i++){
        const [x,u]=bay[i],[v,b]=bay[i+1];
        beam(P(x,j*4.6,u),P(v,j*4.6,b),.44,ivory,.35);
      }
      const tip=P(d,top+4.4,z);
      bay.forEach(([x,u],i)=>{
        const [v,b]=bay[(i+1)%bay.length];
        const base=P(d,4.55,z);
        quad(P(x,4.55,u),P(v,4.55,b),base,base,0xa97959);
        beam(P(x,top,u),P(v,top,b),.65,ivory);
        quad(P(x,top,u),P(v,top,b),tip,tip,style===2?0x286061:clay,art.roof);
      });
    }
    for(let j=1;j<floors;j+=style===4?1:2){
      const y=4.6*j,z=style===2?-4:style===3?-5.9:0,l=style===2?4:style===3?1.65:w*.8;
      if(style!==2){
        const span=style===4?d*.77:d*.45;
        box(0,y,w+.65,2*span,.28,1.6,ivory);
        box(0,y+.98,w+1.4,2*span,.14,.14,iron);
        for(const a of [-1,1])box(a*span,y+.98,w+.7,.14,.14,1.48,iron);
        for(let k=-6;k<=6;k++){
          const x=k*span/6;
          quad(P(x,y,w+1.4),P(x+.13,y,w+1.4),P(x+.13,y+1,w+1.4),P(x,y+1,w+1.4),iron);
        }
        box(0,y+.71,w+1.42,span,.45,.49,clay);
        box(0,y+1,w+1.42,span+.24,.34,.64,0x35632e);
        box(0,y+1.19,w+1.58,span,.24,.47,0xf24264);
      }
      box(d+.84,y,z,1.92,.29,l*2,ivory);
      box(d+1.72,y+.98,z,.12,.14,l*2,iron);
      for(let k=-l;k<=l;k+=.79){
        const x=d+1.72;
        quad(P(x,y,z+k),P(x,y+1,z+k),P(x,y+1,z+k+.1),P(x,y,z+k+.1),iron);
      }
      for(const a of [-1,1]){
        box(d+.86,y+.95,z+a*l,1.8,.14,.13,iron);
        box(d+1.73,y+.68,z+a*l*.62,.52,.43,l*.62,clay);
        box(d+1.74,y+1,z+a*l*.62,.68,.4,l*.66,0x35632e);
        box(d+1.91,y+1.22,z+a*l*.62,.49,.26,l*.54,index%2?0xed2855:0xffad30);
      }
    }
  };
}
