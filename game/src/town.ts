import type {Texture} from 'three';
import {terraceWalls} from './bayTerraces';
import {bayWindows} from './bayWindows';
import {streetRow} from './bayStreet';
import { casinoName, V, move, paint, type Art,type Point } from './bayArt';
import { cragHeight } from './bayShore';
import type { SpeedwayTrack } from './track';

export function town(track:SpeedwayTrack,art:Art,sign:(s:number,x:number,y:number,w:number,h:number,text:string,color:string)=>void,ceramic:Texture){
  const {block,beam,support,quad,random}=art;
  const W=(s:number,x:number,y=0)=>track.trackToWorld(s,x,y);
  const cream=0xffeace,teal=0x285569,red=0xb54a2e;
  const {cos,sin,PI}=Math;
  const stucco=[0xffd797,0xfc997b,0xffedd5,0xf6b5ae,0xffbb67];
  const gold=0xffae42,navy=0x18244a,scarlet=0xe51d42,lagoon=0x00b9c7;
  const windows=bayWindows(false);
  const streetHouse=streetRow(art,windows);
  function localFrame(base:Point,angle:number){
    const c=cos(angle),s=sin(angle);
    return (x:number,y:number,z:number)=>move(base,x*c+z*s,y,z*c-x*s);
  }
  function villa(p:Point,angle:number,w:number,floors:number,casino=false,colour?:number){
    const d=casino?11:8,h=floors*4.6,tint=colour??(casino?0xffe1ac:stucco[Math.floor(random()*5)]);
    const P=localFrame(p,angle);
    if(casino)block(P(0,-10,0),2*d,20,w,0xc79c7e,angle);
    for(const a of [-1,1]){
      quad(P(a*d,0,a*w/2),P(a*d,0,-a*w/2),P(a*d,h,-a*w/2),P(a*d,h,a*w/2),tint,windows,Math.round(w/4)/4,floors/2);
      quad(P(-a*d,0,a*w/2),P(a*d,0,a*w/2),P(a*d,h,a*w/2),P(-a*d,h,a*w/2),tint,windows,1,floors/2);
      const A=P(a*(d+1),h+.5,-w/2-1),B=P(a*(d+1),h+.5,w/2+1);
      const C=P(0,h+4,w/2-4),D=P(0,h+4,-w/2+4);
      quad(A,B,C,D,casino?teal:red,art.roof);
      if(a===1){
        quad(A,P(-d-1,h+.5,-w/2-1),D,D,casino?teal:0xd06236,art.roof);
        quad(B,P(-d-1,h+.5,w/2+1),C,C,casino?teal:0xd06236,art.roof);
      }

      // Projecting balconies throw shadows across the shutters.
      for(let j=2;j<=floors;j+=2){
        // The central marquee and entrance take the place of the street balconies.
        if(casino&&a===-1)continue;
        const level=(j-1)*4.6;
        block(P(a*(d+.9),level,0),2.2,.32,w*.82,cream,angle);
        block(P(a*(d+1.9),level+.95,0),.14,.14,w*.82,teal,angle);
        for(let k=-4;k<=4;k++){
          const x=a*(d+1.9),z=w*.1*k;
          quad(P(x,level,z-.075),P(x,level,z+.075),P(x,level+1,z+.075),P(x,level+1,z-.075),teal);
        }
      }
      for(const y of [4.4,h])block(P(a*d,y,0),1.5,.55,w+1,cream,angle);
      if(casino){
        for(let z=-w/2;z<=w/2;z+=5)block(P(a*d,h/2,z),1.3,h,1.4,cream,angle);
        block(P(a*d,h+1,0),1,.32,w,0xffc071,angle,'lamp');
      }else{
        block(P(a*(d+1),3.6,0),2.6,.42,w*.9,red,angle);
      }
    }
    block(P(0,h+.18,0),2*d+2,.7,w+2,cream,angle);
    block(P(3,h+3,3),1.5,4,1.5,tint,angle);
  }
  function palm(p:Point,h:number){
    // Short specimens on the headland keep the beacon clear. Use the same
    // thirteen random samples so the rest of town keeps its placement.
    const size=Math.min(1,h*.18),phase=p.x*.27+p.z*.13;
    const trunk=(u:number)=>move(p,size*(1.55*u+.48*sin(u*PI)),u*(h+1)-1,
      size*1.05*sin(phase)*u*u);
    for(let i=0;i<4;i++){
      const w=(1.03-.143*i)*size;
      support(trunk(i/4),trunk((i+1)/4),w,i%2?0x956548:0xaf8056);
      beam(trunk((i+.9)/4),trunk((i+1)/4),w+.12*size,0x664333);
    }
    const crown=trunk(1);
    for(let j=0;j<13;j++){
      const a=j*2.4+phase, tier=j%3;
      const r=(5.5+random()*1.65)*size*(1-.17*tier);
      const point=(u:number,v:number)=>{
        const sweep=.62*u*u*sin(a*3)+v;
        const y=(3.8+1.45*tier)*u-(7.35-1.67*tier)*u*u-.55*Math.abs(v);
        return move(crown,r*u*cos(a)-size*sweep*sin(a),size*y,r*u*sin(a)+size*sweep*cos(a));
      };
      // Older fans hang below lime-green spears. Individual swept leaflets
      // overlap at the folded spine, opening into slits along both margins.
      for(const side of [-1,1]){
        const tint=(side>0?[0x35814a,0x68a932,0xb5d83b]:[0x11563d,0x318037,0x84b535])[tier];
        for(let i=0;i<6;i++){
          const u=i/6,v=u+1/6;
          const width=(.83+.14*sin(a+i*3))*sin((u+.08)*PI);
          quad(point(u,0),point(v,0),point(Math.min(1,v+.115),side*width*.76),
            point(u+.137,side*width),tint);
        }
      }
    }
    for(let i=0;i<4;i++){
      const a=phase+1.57*i;
      block(move(crown,.48*size*cos(a),-.39*size,.48*size*sin(a)),
        .56*size,.79*size,.58*size,i%2?0xb68032:0x825123,a,'tree');
    }
  }
  function pine(p:Point,h:number){
    const q=move(p,1.3,h*.66,0);
    support(move(p,0,-1,0),q,.76,0x704435);
    for(let i=0;i<4;i++){
      const a=i*2.4+h;
      const branch=move(q,3*cos(a),h*(.19+.043*i),3*sin(a));
      support(q,branch,.45,0x734930);
      block(branch,4.8,1.9,4.5,i%2?0x29603c:0x184634,a,'shrub');
      block(move(branch,0,1.12,0),4,1.36,3.7,i%2?0x628737:0x47702f,a,'shrub');
    }
  }
  // Clipped privet with drifts of red and yellow flowers.
  function flowerBed(s:number,x:number,height:number){
    const F=(i:number,h:number)=>W(s+i,x,height+h);
    beam(F(-5,.38),F(5,.38),1.7,cream,1.08);
    beam(F(-5,.85),F(5,.85),2.13,0x38682b,1.03);
    for(let i=0;i<10;i++){
      const y=1.35+.18*sin(i*3.8+s);
      block(F(i-4.5,y),1.12,.53,.86,i%5<2?0xffcd28:0xff2752,i,'shrub');
    }
  }
  const crowd=[0x23388c,0xe74832,0xefaa27,cream,0x36a8cc,0xfd7085];
  const teams=[scarlet,0x2754c0,0xff9224,0x079e95,0xb91e5b,0x1d87d6,scarlet,0x405198];
  // Wind-blown club colours, broadside to drivers on the straight.
  function flag(p:Point,colour:number){
    const F=(x:number,y:number)=>move(p,x,y,1.2*sin(1.4*x)+x*.33);
    beam(F(0,-5.6),F(0,.3),.15,cream);
    for(let i=0;i<6;i++){
      const u=i*.9,v=u+.9;
      for(let j=0;j<3;j++){
        const top=-j*.94;
        quad(F(u,top),F(v,top),F(v,top-.94),F(u,top-.94),j===1?cream:colour);
      }
    }
  }
  const garage=paint(256,256,c=>{
    c.fillStyle='#151930';c.fillRect(0,0,256,256);
    c.fillStyle='#474c69';c.fillRect(5,8,246,60);
    c.fillStyle='#8297aa';for(let y=12;y<64;y+=10)c.fillRect(6,y,244,3);
    c.fillStyle='#fffadb';c.fillRect(22,74,212,7);
    c.fillStyle='#333652';c.fillRect(21,87,214,160);
    for(const x of [23,166]){
      c.fillStyle='#df3344';c.fillRect(x,154,66,83);
      c.fillStyle='#75273c';for(let y=160;y<231;y+=14)c.fillRect(x+5,y,56,6);
    }
    c.fillStyle='#c5e9ff';c.fillRect(94,119,68,35);
    c.fillStyle='#141526';for(let y=166;y<244;y+=21)c.fillRect(102,y,53,18);
  });
  for(const side of [-1,1]){
    for(let s=-96;s<118;s+=27){
      const team=teams[(s+96)/27];
      if(side<0){
        for(let j=0;j<9;j++){
          block(W(s,side*(20+j*1.55),j*.84-1.1),1.7,2.7,27,grey(j));
          for(let i=0;i<21;i++){
            if(random()<.16)continue;
            const p=W(s-13+i*1.28,side*(20+j*1.55),j*.84+random()*.36+.77);
            const colour=crowd[Math.floor(random()*6)];
            // Angle each cutout to read both end-on and across the track.
            const P=(x:number,y:number)=>move(p,x*.53,y,-x*.85);
            quad(P(-.28,-.45),P(.28,-.45),P(.42,.45),P(-.42,.45),colour);
            quad(P(-.21,.45),P(.21,.45),P(.19,.9),P(-.19,.9),[0xd98b57,0xffc990,0x955140][(i+j)%3]);
            quad(P(-.22,.81),P(.26,.81),P(.18,1),P(-.18,1),i%3?navy:colour);
            if((i*3+j*7+s)%5===0){
              for(const a of [-1,1])quad(P(a*.28,.25),P(a*.41,.24),P(a*.71,1.26),P(a*.57,1.2),0xffb480);
            }
          }
        }
        // Fabric roofs tensioned over the grandstand. Each bay has a
        // high mast, scalloped leading edge and an open steel underside.
        const mast=W(s,-32,21);
        beam(W(s,-35,0),mast,.64,navy);
        const peak=W(s,-32,18);
        for(const a of [-1,1]){
          const corner=W(s+a*13.5,-18,11),back=W(s+a*13.5,-39,12);
          const mid=W(s,-18,13.3);
          quad(peak,corner,mid,mid,a>0?0xfff5d9:0xe2e8fa);
          quad(peak,corner,back,back,cream);
          beam(corner,mid,.31,team,.91);
          beam(mast,corner,.15,navy);
          beam(W(s,-34,8),corner,.35,teal);
        }
        quad(peak,W(s+13.5,-39,12),W(s-13.5,-39,12),peak,cream);
        flag(W(s,-22,19),team);
        block(W(s,-18.9,1.14),.55,2.35,26.96,navy);
        block(W(s,-18.9,2.35),.67,.28,26.96,team);
      }else{
        // Step the single-storey garages away from the road after the line,
        // keeping a clear view through to the casino on approach.
        const setback=Math.max(0,(s-12)/27)*3;
        const G=(x:number,y:number,z=0)=>W(s+z,x+setback,y);
        block(G(29,2),16,7,26.96,cream);
        quad(G(20.95,.15,-12.5),G(20.95,.15,12.5),G(20.95,5,12.5),G(20.95,5,-12.5),0xffffff,garage,5,1);
        block(G(29,5.6),19,.65,27,cream);
        block(G(19.43,5.57),.5,1.25,26.95,team);
        block(G(19.31,4.94),.28,.13,25.8,0xffdfa3,0,'lamp');
        for(let j=-10;j<=10;j+=5){
          block(G(20.84,2.45,j+2.5),.62,5,.39,cream);
        }
        // Pit crews leave radio consoles and stacked slicks by the bays.
        if(!setback){
          block(G(19.8,.76,-8),1.27,1.7,3.54,team);
          block(G(19.8,1.67,-8),1.45,.19,3.71,navy);
          for(const z of [-8.85,-7.15]){
            block(G(19.86,2.32,z),.29,1.19,1.5,navy);
            block(G(19.7,2.32,z),.08,.96,1.32,lagoon);
          }
          for(let k=0;k<4;k++)block(G(19.78,.21+k*.47,8),1.45,.44,1.45,0x202332,0,'drum');
          block(G(29,7.6),15,4.4,26.96,0x284469);
          block(G(29,9.9),19,.65,27,cream);
          block(G(19.58,10.2),.42,.82,26.95,navy);
          block(G(20.65,7),.12,.16,27,cream);
          for(let j=-10;j<=10;j+=5)beam(G(21.4,5.91,j),G(20.44,9.86,j),.32,cream);
          flag(G(22,15.6),team);
          if(s===-96){
            // Wrap the timing suite around the end visible from the bridge.
            for(let i=0;i<5;i++){
              block(G(23+3*i,7.6,-13.56),.25,4,.4,cream);
            }
            const face=(x:number,y:number)=>G(x,y,-13.53);
            for(let j=0;j<4;j++)for(let i=0;i<12;i++){
              const x=21.4+i*1.25,y=.25+j*1.25;
              quad(face(x,y),face(x+1.25,y),face(x+1.25,y+1.25),face(x,y+1.25),(i+j)%2?navy:cream);
            }
            block(G(29,5.6,-13.56),18.9,1.1,.35,team);
          }
        }else{
          for(let j=-10;j<=10;j+=5){
            block(G(18.7,.85,j),1.15,1.7,1.9,team);
            block(G(18.7,1.73,j),1.18,.17,2,navy);
            block(G(17.4,.63,j+1.8),.58,1.25,.65,team);
            block(G(17.4,1.51,j+1.8),.53,.53,.56,cream);
          }
        }
        if(s===-15 || s===12){
          block(W(s,28,12.3),9,4.2,27,0x235071);
          for(const y of [10.8,14.5])block(W(s,28,y),13,.6,27,cream);
          for(let j=-12;j<=12;j+=4)block(W(s+j,23.4,12.5),.48,4,.46,cream);
          beam(W(s,30,14.6),W(s,30,23),.27,navy);
          block(W(s,30,23),.55,.55,.55,scarlet,0,'lamp');
        }
        palm(W(s,setback?51:42),15+random()*6);
      }
    }
    for(let s=165;s<710;s+=28){
      if(side>0 && s<315)continue;
      const f=track.sampleAt(s);
      const inside=side>0?s>315&&s<419:s>555&&s<650;
      const reach=inside?39.5:31.7+1.8*sin(s);
      streetHouse(W(s,side*reach,-.5),Math.atan2(-f.right.z,f.right.x),-side,(s-165)/28,
        3+Math.floor(random()*4),stucco[Math.floor(random()*5)]);
      palm(W(s+10,side*(inside?30:23)),10+random()*5);
      if(inside||s%3===0)flowerBed(s,side*(inside?25:19.8),-.34);
    }
    for(let s=735;s<2570;s+=26){
      const p=W(s,side*(20+random()*4));
      const height=8+random()*8;
      // The opposing legs share a narrow island on the inside of the
      // vineyard hairpin. Keep the upper row out of the downhill exit.
      if(side<0 && s>1810 && s<1935)continue;
      // Keep low shrubs in the sight lines through both hairpins.
      const low=(s>1600&&s<1770)||(side>0&&s>=1770&&s<1810)||(s>1810&&s<2240);
      if(low)block(p,2.3,height*.16,2.3,0x294a29,0,'shrub');
      else art.cypress(move(p,0,-.5,0),height+.5,1.72+.42*cos(s));
    }
  }
  // Cascading villas behind the casino gardens occupy the hill seen head-on
  // through the first corner. Deep plinths take up each change in grade.
  for(const [x,y,z,f,c] of [
    [15,19,-249,3,0],[-12,20,-276,4,2],[-43,18,-289,4,1],
    [12,31,-300,5,3],[-14,34,-330,4,0],[-48,30,-321,5,2],
    [-76,31,-288,4,4],[37,21,-274,4,1],[44,32,-303,3,2],
    [-30,39,-310,4,0]
  ]){
    const p=new V(x,y,z);
    villa(p,PI/2+.22*sin(x),23,f,false,stucco[c]);
    terraceWalls(art,localFrame(p,0),27,25,24,[15,-76,-30].includes(x)?ceramic:undefined,Math.abs(x)%8,['z']);
    block(move(p,0,-.33,0),28,.67,26,cream);
    pine(move(p,9,0,11),8+.8*f);
  }
  // The town hall stands on the garden terrace ahead of the first left.
  // Its four dials have broad hands and hour marks that hold at race speed.
  {
    const base=new V(-7,17,-248),a=-.32;
    const P=localFrame(base,a);
    const tier=(y:number,w:number,h:number,c:number)=>block(P(0,y,0),w,h,w,c,a);
    tier(5,15,33,0xd2603d);
    tier(2,16,1,cream);
    tier(20,17,1.3,cream);
    tier(28,15,14,0xffb458);
    tier(35,17,1.1,cream);
    tier(39,12,7,navy);
    tier(43,16,1.1,cream);
    for(let i=0;i<4;i++){
      const F=localFrame(base,a+i*PI/2);
      for(const x of [-6.8,6.8])beam(F(x,2,7.31),F(x,35,7.31),1.25,cream);
      for(const x of [-3,0,3]){
        const arch=(j:number,r:number)=>F(x+r*cos(j*PI/8),15+r*sin(j*PI/8),7.61);
        const centre=arch(0,0);
        quad(F(x-1.1,5,7.61),F(x+1.1,5,7.61),arch(0,1.1),arch(8,1.1),navy);
        for(let j=0;j<8;j++){
          quad(arch(j,1.1),arch(j+1,1.1),centre,centre,navy);
          quad(arch(j,1.1),arch(j+1,1.1),arch(j+1,1.42),arch(j,1.42),cream);
        }
        block(F(x,10,7.73),.42,9,.42,gold,a);
      }
      const dial=(j:number,r:number,z=7.73)=>F(r*sin(j*PI/12),27.7+r*cos(j*PI/12),z);
      const centre=dial(0,0);
      for(let j=0;j<24;j++){
        quad(dial(j,5),dial(j+1,5),centre,centre,navy);
        quad(dial(j,5),dial(j+1,5),dial(j+1,5.7),dial(j,5.7),cream);
        if(j%2===0)quad(dial(j-.21,4.56,7.84),dial(j+.21,4.56,7.84),
          dial(j+.21,3.64,7.84),dial(j-.21,3.64,7.84),gold);
      }
      beam(dial(-4,-.54,8),dial(-4,2.66,8),.68,cream);
      beam(dial(1,-.82,8.03),dial(1,3.74,8.03),.55,cream);
      for(const x of [-5.7,-2,2,5.7])beam(F(x,35,6.22),F(x,43,6.22),1,cream);
      const peak=P(0,54,0);
      quad(F(-8.5,43.5,8.5),F(8.5,43.5,8.5),peak,peak,0x147580,art.roof);
      beam(F(-8.5,43.5,8.5),peak,.35,gold);
    }
    tier(54,1.7,1.7,gold);
    flag(P(0,60,0),scarlet);
  }
  // A covered loggia links the two hotels over the downhill chicane.
  // One shallow vault keeps the profile open over the next set of arrows.
  {
    const s=438,centre=W(s,0),right=track.sampleAt(s).right;
    const angle=Math.atan2(-right.z,right.x);
    const P=localFrame(centre,angle);
    const span=(y:number,w:number,h:number,d:number,c:number)=>block(P(0,y,0),w,h,d,c,angle);
    const tile=0xc94929;
    span(14.7,52,1.25,6,cream);
    span(15.55,52,.58,6.25,0xdf7536);
    span(21.3,52,.73,6.8,cream);
    for(let k=-5;k<=5;k++)block(P(k*4.6,18.5,0),.8,5.8,5.23,cream,angle);
    for(const side of [-1,1]){
      block(P(21*side,3,0),6,22.3,5.16,0xffba67,angle);
      for(const y of [2,7,13])block(P(21*side,y,0),6.8,.85,6.1,cream,angle);
      const F=(x:number,y:number,z=2.65)=>P(x,y,side*z);
      const arch=(j:number,r:number,z=2.65)=>F(r*cos(j*PI/20),6+r*.42*sin(j*PI/20),z);
      const ledge=(j:number)=>F(19.66*cos(j*PI/20),14.3);
      for(let j=0;j<20;j++){
        const a=arch(j,18),b=arch(j+1,18);
        quad(a,b,arch(j+1,19.66),arch(j,19.66),j%2?cream:0xffce84);
        quad(arch(j,19.66),arch(j+1,19.66),ledge(j+1),ledge(j),0xdc683a);
        if(side===1)quad(a,b,arch(j+1,18,-2.65),arch(j,18,-2.65),0x975551);
      }
      for(let k=-5;k<5;k++){
        const x=k*4.6;
        const opening=(j:number,z=2.65)=>F(x+2.3-1.94*cos(j*PI/8),18.3+2.1*sin(j*PI/8),z);
        for(let j=0;j<8;j++){
          const a=opening(j),b=opening(j+1);
          quad(a,b,b.clone().setY(centre.y+21.2),a.clone().setY(centre.y+21.2),0xffad56);
          if(side===1)quad(a,b,opening(j+1,-2.65),opening(j,-2.65),0x9b5640);
        }
        if(side===1){
          const top=F(x+2.3,16.8,3);
          block(top,4.52,.94,1.21,0x346037,angle,'shrub');
          for(let i=0;i<3;i++)block(F(x+.77+i*1.53,16.79-.48*sin(k+i),3.65),
            1.57,.95,.83,k%3?0xe5246b:0xa43fba,angle,'shrub');
        }
      }
      quad(F(-26,21.67,3.8),F(26,21.67,3.8),F(26,24.1,0),F(-26,24.1,0),tile,art.roof);
      const peak=P(side*26,24.1,0);
      quad(P(side*26,21.65,-3.8),P(side*26,21.65,3.8),peak,peak,cream);
    }
    span(24.1,52,.42,.56,tile);
  }
  for(let s=204;s<=304;s+=10){
    const P=(u:number,h:number)=>W(s+u,25,h);
    beam(P(-5,1),P(5,1),1.35,0xdcae87,4.6);
    for(const y of [3.3,4.63])beam(P(-5,y),P(5,y),1.72,cream,.35);
    for(let i=-5;i<5;i+=2)beam(P(i,3.35),P(i,4.6),.5,cream);
    flowerBed(s,22.5,-.3);
    if(s%40===4)pine(W(s,33,1.8),9+2*cos(s));
  }
  // A row of parasols shades the spectators on the garden balustrade.
  for(const s of [217,230,256,269,296]){
    const f=track.sampleAt(s),angle=Math.atan2(-f.right.z,f.right.x);
    const P=localFrame(W(s,29.6,3.84),angle);
    terraceWalls(art,(x,y,z)=>P(x+.9,y,z),9,10,6);
    block(P(.9,0,0),9.1,.31,10.1,cream,angle);
    beam(P(0,0,0),P(0,6.85,0),.24,teal);
    const peak=P(0,6.6,0);
    const edge=(i:number,y=0)=>P(4.65*cos(i*PI/6),4.9+y,4.65*sin(i*PI/6));
    const shade=s<240?0xe32443:s<280?0x009d9e:0xff8e16;
    for(let i=0;i<12;i++){
      const c=i%2?cream:shade;
      quad(edge(i),edge(i+1),peak,peak,c);
      quad(edge(i),edge(i+1),edge(i+.94,-.64),edge(i+.06,-.64),c);
    }
    for(let j=0;j<5;j++){
      const z=j*1.47-3.17,x=-1.84+.54*sin(z+s),shirt=crowd[(s+j*5)%crowd.length];
      const y=1.54+.17*cos(s+j);
      block(P(x,.48,z),.49,.85,.66,navy,angle);
      block(P(x,y-.42,z),.65,1.22,.87,shirt,angle);
      block(P(x,y+.45,z),.56,.6,.55,j%2?0xb77346:0xffc194,angle);
      block(P(x-.06,y+.75,z),.75,.25,.68,j%2?navy:cream,angle);
      if(j%2)for(const a of [-1,1])beam(P(x,y,z+.31*a),P(x-.52,y+1.18,z+.93*a),.21,0xffbc84);
    }
  }
  // A shorter garden wall frames the last corner without closing off the
  // vineyards. The inside of the turn stays low all the way to the crest.
  for(let s=716;s<=806;s+=10){
    flowerBed(s,-20.5,-.45);
    flowerBed(s,20.5,-.45);
    if(s%20===16)pine(W(s,-27),11+3*sin(s));
  }
  function grey(i:number){return i%2?0x3d5174:0x818da6}
  // Suspended festival bunting follows the banking. The cable sags less
  // than the facades on either side and leaves the bend markers in view.
  for(const s of [159,344,376,476,564,596,689]){
    const F=(x:number,h=0)=>W(s,x,10.8+.009*x*x+h);
    for(const a of [-1,1])beam(W(s,20*a),F(20*a,.6),.2,teal);
    for(let j=0;j<20;j++){
      const x=2*j-20;
      beam(F(x),F(x+2),.053,navy);
      const tip=move(F(x+1,-1.54),0,0,.45);
      quad(F(x+.12),F(x+1.88),tip,tip,[scarlet,cream,lagoon,gold][(j+s)%4]);
    }
  }
  villa(new V(56,8,-199),PI/2,70,6,true);
  // Riveted copper cupolas, gilded ribs and illuminated finials.
  function cupola(x:number,y:number,z:number,r:number){
    const rings=[[1,0],[.98,.34],[.86,.72],[.58,1.08],[.2,1.28]];
    const ring=(i:number,j:number)=>new V(x+r*rings[i][0]*cos(j*PI/8),y+r*rings[i][1],z+r*rings[i][0]*sin(j*PI/8));
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<16;j++){
      quad(ring(i,j),ring(i+1,j),ring(i+1,j+1),ring(i,j+1),j%2?0x27777c:0x175766);
      if(j%2===0)beam(ring(i,j),ring(i+1,j),.21,gold);
    }
    for(let j=0;j<16;j++){
      const cap=new V(x,y+r*1.32,z);
      quad(ring(4,j),ring(4,j+1),cap,cap,gold);
    }
    block(new V(x,y+r*1.29,z),r*.23,1.4,r*.23,gold,0,'drum');
    block(new V(x,y+r*1.53,z),r*.19,r*.49,r*.19,teal,0,'cone');
    block(new V(x,y+r*1.79,z),.38,r*.45,.38,gold);
    block(new V(x,y+r*2,z),1.1,1.1,1.1,0xffdc97,PI/4,'lamp');
  }
  for(const x of [27,85]){
    block(new V(x,24,-192),14,33,14,0xffd5a4);
    for(const y of [17,29,39.8]){
      block(new V(x,y,-192),15.6,1.35,15.6,cream);
      block(new V(x,y+.74,-184.1),15.8,.26,.32,0xffc656,0,'lamp');
    }
    for(const a of [-1,1]){
      block(new V(x+6.35*a,24,-184.9),1.2,31,1.28,cream);
      block(new V(x+6.35*a,41,-185.8),1.15,4,1.15,gold,0,'cone');
    }
    // Arched lantern windows wrap round the corner facing the turn.
    for(const front of [true,false])for(const y of [12.8,23.2,34.2]){
      const outer=x===27?-1:1;
      const panel=(u:number,h:number,v:number)=>front?new V(x+u,y+h,-185+v):
        new V(x+outer*(7+v),y+h,-192+u);
      for(let k=-1;k<=1;k++){
        const u=k*3.68,r=k===0?1.5:1.28,top=k===0?2.2:1.34;
        const P=(a:number,h:number,v=.21)=>panel(u+a,h,v);
        const arch=(j:number,w:number)=>P(w*cos(j*PI/6),top+w*sin(j*PI/6));
        const centre=P(0,top);
        quad(P(-r,-3.23),P(r,-3.23),P(r,top),P(-r,top),navy);
        for(let j=0;j<6;j++){
          quad(arch(j,r),arch(j+1,r),centre,centre,navy);
          quad(arch(j,r),arch(j+1,r),arch(j+1,r+.34),arch(j,r+.34),cream);
        }
        block(P(0,(top-2.92)/2,.35),1.44,top+2.92,.15,0xffba5c,front?0:PI/2,'lamp');
        quad(P(-.1,-3,.46),P(.1,-3,.46),P(.1,top,.46),P(-.1,top,.46),teal);
        quad(P(-r,.45,.46),P(r,.45,.46),P(r,.73,.46),P(-r,.73,.46),teal);
      }
      beam(panel(-6.2,-3.52,.61),panel(6.2,-3.52,.61),1.42,cream,.56);
      beam(panel(-6.2,-2.39,1.15),panel(6.2,-2.39,1.15),.26,teal);
      for(let j=-6;j<=6;j++)quad(panel(j,-3.43,1.15),panel(j+.14,-3.43,1.15),
        panel(j+.14,-2.39,1.15),panel(j,-2.39,1.15),teal);
    }
    cupola(x,40.4,-192,7);
  }
  cupola(56,39,-199,9);
  block(new V(56,36.9,-199),18,5.5,18,cream,0,'drum');
  block(new V(56,29,-186.6),40.5,6.5,2.2,navy);
  for(const y of [26.15,31.85]){
    block(new V(56,y,-185.29),40,.42,.39,gold);
    for(let j=-12;j<=12;j++)block(new V(56+1.6*j,y,-184.99),.39,.43,.31,0xffedb2,0,'lamp');
  }
  // A fan of enamel rays and a gilded sun above the marquee.
  const fan=(i:number,r:number,z=0)=>new V(56+1.58*r*cos(i*PI/20),32.26+r*sin(i*PI/20),-185.38+z);
  const hub=fan(0,0,.13);
  for(let i=0;i<20;i++){
    quad(fan(i,3,.13),fan(i+1,3,.13),hub,hub,0xffb82f);
    quad(fan(i,3),fan(i+1,3),fan(i+1,8),fan(i,8),i%2?0x0e737a:0x18315a);
    quad(fan(i,8),fan(i+1,8),fan(i+1,8.6),fan(i,8.6),gold);
    if(i%2)beam(fan(i,3,.15),fan(i,8.3,.15),.24,0xffe69e);
  }
  for(const a of [-1,1])for(let i=0;i<3;i++){
    block(new V(56+a*(15.1+1.75*i),34.7-i*.55,-186.42),1.3,5.3-i*1.1,1.62,navy);
    block(new V(56+a*(15.1+1.75*i),34.7-i*.55,-185.54),.43,4.3-i*1.1,.26,0xffce66,0,'lamp');
  }
  // Three vaulted doors under a deep claret porte-cochère.
  for(const x of [43.5,56,68.5]){
    const arch=(i:number,r:number)=>new V(x+r*cos(i*PI/12),16.4+r*sin(i*PI/12),-186.45);
    block(new V(x,12.25,-187.06),10,8.5,1.2,navy);
    for(let i=0;i<12;i++){
      quad(arch(i,5),arch(i+1,5),arch(0,0),arch(0,0),navy);
      quad(arch(i,5),arch(i+1,5),arch(i+1,6),arch(i,6),i%2?cream:gold);
    }
    for(const a of [-1,1])block(new V(x+5.56*a,12.15,-186.43),1.1,8.5,1.45,cream);
    block(new V(x,19.1,-186.28),.44,4.7,.38,gold);
  }
  sign(187,56,21,39,5,`★ ${casinoName} ★`,'#891942');
  block(new V(56,16.5,-182),39,1.4,9,0x9e1537);
  for(let i=0;i<13;i++){
    const x=36.5+i*3,u=x+3,colour=i%2?cream:0xbb123d;
    quad(new V(x,20,-185.75),new V(u,20,-185.75),new V(u,17.27,-177.38),new V(x,17.27,-177.38),colour);
    quad(new V(x,17.27,-177.38),new V(u,17.27,-177.38),new V(u-.23,16.48,-177.38),
      new V(x+.23,16.48,-177.38),colour);
  }
  block(new V(56,15.86,-177.46),39,.32,.45,0xffcf67,0,'lamp');
  for(let j=0;j<=3;j++)block(new V(37.25+j*12.5,12,-178.6),.47,8,.47,gold,0,'drum');
  for(const x of [22,28,33,75,81,89])palm(new V(x,7,-167),10+random()*3);
  block(new V(57,2,-176),80,12,76,0xd8bb91);
  // Shallow limestone basin and arcing water jets below the marquee.
  const basin=new V(53,8,-151);
  block(move(basin,0,.8,0),10.6,1.6,10.6,cream,0,'drum');
  block(move(basin,0,1.62,0),9.9,.12,9.9,0x27bcc5,0,'drum');
  block(move(basin,0,4,0),1.8,5.6,1.8,cream,0,'cone');
  block(move(basin,0,6.4,0),3.6,.74,3.6,gold,0,'drum');
  for(let i=0;i<12;i++){
    const a=i*PI/6;
    const arc=(t:number)=>move(basin,(2+7*t)*cos(a),6.8+4*t-9.2*t*t,(2+7*t)*sin(a));
    for(let j=0;j<6;j++)beam(arc(j/6),arc((j+1)/6),.24,i%2?0xd8ffff:0x80eaed);
  }
  for(const s of [124,134,144,154])flowerBed(s,19.6,-.34);
  // A parade of spectators on the quay, with striped shades and lit bollards.
  for(let j=0;j<147;j++){
    const z=j*1.45-102,p=new V(45+random()*6,9.25,z);
    block(p,.52,.92,.58,crowd[j%6]);
    block(move(p,0,.69,0),.41,.44,.41,0xd6956e);
    if(j%14===0){
      block(new V(52,11,z),.25,6,.25,teal);
      block(new V(52,14,z),1,.84,1,0xffd068,0,'lamp');
    }
  }
  // A stepped hillside village behind the sea gallery. All heights follow
  // the same road frame as the crag, including on the climb out of the vines.
  for(let s=2346;s<3570;s+=53){
    const f=track.sampleAt(s),angle=Math.atan2(-f.right.z,f.right.x);
    const h=cragHeight(s);
    const row=(s-2240)/53;
    const base=W(s,-43-(row%3)*2,h+3+3.8*sin(row*2.6));
    const yaw=angle+.16*cos(row*1.9);
    terraceWalls(art,localFrame(base,yaw),16,21,20,row===5||row===10?ceramic:undefined,row,[row===5?'z':'x']);
    block(move(base,0,-.25,0),16.7,.5,21.7,cream,yaw);
    villa(base,yaw,21,2+Math.floor(random()*2));
    const p=W(s+15,-35,h);
    art.cypress(move(p,0,-2,0),16+2*sin(row*2.1),2.24);
    if(s>2990)continue;
    const shelf=W(s+9+5*cos(row),-62,h+12+4*sin(row*1.7));
    // The descent looks back across the first terrace, then along the
    // ends of the next houses before the gallery road turns out to sea.
    const murals= row===2 ? ['-x','z'] as const : row===5 ? ['z'] as const : row===7 ? ['x'] as const : [];
    terraceWalls(art,localFrame(shelf,angle),22,44,32,murals.length?ceramic:undefined,row+4,murals);
    block(move(shelf,0,-.25,0),22.7,.5,44.7,cream,angle);
    villa(shelf,angle,24,3);
    if(s<2555){
      // The lower lane is visible on the approach, below the ridge line.
      const terrace=W(s,-30,10+1.5*sin(s));
      // The downhill camera looks straight into these tall villa footings.
      // Wrap both returns in limestone and recess a pair of cellar doors.
      const F=(u:number,y:number,d=0)=>move(terrace,(8.5+d)*cos(angle)+u*sin(angle),y,
        u*cos(angle)-(8.5+d)*sin(angle));
      for(const side of [-1,1]){
        const z=side*11;
        quad(F(z,0),F(z,0,-17),F(z,-14,-17),F(z,-14),0xeac294,art.stone);
      }
      quad(F(-11,0),F(11,0),F(11,-14),F(-11,-14),0xffddb2,art.stone);
      quad(F(11,0,-17),F(-11,0,-17),F(-11,-14,-17),F(11,-14,-17),0xbe957b,art.stone);
      for(const centre of [-5,5]){
        const shutter=row%2?0x175f65:0x6e3525;
        const A=(i:number,r:number)=>F(centre+r*cos(i*PI/10),-6.2+r*sin(i*PI/10),.09);
        quad(F(centre-2.7,-6.2,.09),F(centre+2.7,-6.2,.09),F(centre+2.7,-11,.09),F(centre-2.7,-11,.09),shutter);
        for(let i=0;i<10;i++){
          quad(A(i,2.7),A(i+1,2.7),A(0,0),A(0,0),shutter);
          quad(A(i,2.7),A(i,3.44),A(i+1,3.44),A(i+1,2.7),i%2?cream:0xe6b17e);
        }
        for(const side of [-1,1])block(F(centre+3.06*side,-8.6,.15),.53,4.8,.72,cream,angle);
        for(const y of [-7,-9.6])beam(F(centre-2.65,y,.18),F(centre+2.65,y,.18),.21,navy);
        block(F(centre,-1,.2),1.2,1.4,6.4,0x286236,angle,'shrub');
        for(let k=0;k<4;k++)block(F(centre-2.3+1.45*k,-1-.65*sin(row+k),.72),.71,1.35,1.6,
          row%2?0xe62561:0x994cba,angle,'shrub');
      }
      block(terrace,18,.6,23,cream,angle);
      pine(W(s-12,-31,3),12+sin(s));
      villa(terrace,angle,19,2);
      for(let i=0;i<26;i++){
        const step=W(s+11+i*.91,-23,10.1-i*.38);
        block(move(step,0,-5.5,0),3.4,11,1.15,cream,angle);
        if(i%5===0)block(move(step,1,.54,0),.3,1.24,.3,teal);
      }
      beam(W(s+11,-21.5,11.2),W(s+34,-21.5,1.65),.16,teal);
      block(W(s+10,-21,10),1.65,2,3,0x587131,s,'shrub');
    }
  }
  // Bell tower above the west mouth of the gallery.
  const bell=W(2575,-39,42);
  block(bell,9,39,9,cream);
  for(const side of [-1,1]){
    block(move(bell,4.53*side,15,0),.2,5,3,teal);
    block(move(bell,0,15,4.53*side),3,5,.2,teal);
  }
  block(move(bell,0,20,0),11,1,11,cream);
  block(move(bell,0,25,0),6,10,6,red,0,'cone');
  block(move(bell,0,31,0),.24,4,.24,teal);
  block(move(bell,0,31.5,0),2,.25,.25,teal);
  for(let s=3020;s<4138;s+=33){
    // Let the lighthouse remain in silhouette through the cape reversal.
    const height=9+random()*6;
    palm(W(s,27),s===3878||s===3944?height*.13:s>=3383&&s<=3482?height*.32:s===3152?height*.32:height);
  }
}
