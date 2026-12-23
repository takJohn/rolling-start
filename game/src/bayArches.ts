import type {Texture} from 'three';
import {MathUtils} from 'three';
import {V,paint,type Art,type Point} from './bayArt';
import type {SpeedwayTrack} from './track';

type Section=(u:number,y:number,d:number)=>Point;
const {cos,sin,PI}=Math;
const ivory=0xffedc7,limestone=0xe5bd94,umber=0x95644b,bronze=0x644537,azure=0x14596a;

// Eight ceramic lunettes, painted once. Each panel is a different stretch
// of the coast, from the regatta to the beacon beyond the headland.
export function mosaics(){
  const map=paint(1536,1024,c=>{
    const ink='#083575',foam='#fffbd5',sun='#ffc438',red='#ff503c';
    const poly=(fill:string,...xy:number[])=>{
      c.fillStyle=fill;c.beginPath();c.moveTo(xy[0],xy[1]);
      for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);
      c.closePath();c.fill();
    };
    const disc=(x:number,y:number,r:number,color:string)=>{
      c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*PI);c.fill();
    };
    for(let i=0;i<8;i++){
      c.save();c.translate(i%2*768,Math.floor(i/2)*256);
      c.beginPath();c.rect(0,0,768,256);c.clip();
      c.fillStyle=['#20d9e9','#ff9760','#61c9ff','#ffce55','#54ecda','#f9959c','#5fcafa','#ffac50'][i];
      c.fillRect(0,0,768,256);
      const sx=i%2?475:287;
      disc(sx,103,73,i%2?foam:sun);
      poly('#227eae',0,74,170,113,255,146,454,132,612,93,768,82,768,174,0,174);
      c.fillStyle=ink;c.fillRect(0,151,768,105);
      for(let j=0;j<4;j++)for(let x=-40;x<768;x+=6){
        c.fillStyle=['#00b4bc',foam,'#28d9d6','#148dc2'][j];
        c.fillRect(x,163+19*j+7*sin(x*.046+j+i),7,j===1?4:10);
      }
      const yacht=(x:number,y:number,r:number)=>{
        c.save();c.translate(x,y);c.scale(r,r);
        poly(ink,-90,-3,91,-3,62,19,-60,19);
        poly(red,-85,0,84,0,73,8,-74,8);
        poly(foam,-5,-132,-5,-10,-82,-10);
        poly(i%2?red:sun,3,-117,75,-11,3,-11);
        c.restore();
      };
      if(i===0||i===4){
        yacht(i?425:392,177,1);
        yacht(i?245:564,164,.6);
      }else if(i===1||i===5){
        // Stepped pastel fishing village, cypresses and a bell tower.
        for(let j=0;j<10;j++){
          const x=146+j*48,y=81+Math.abs(5-j)*14+15*sin(j*5+i);
          c.fillStyle=[foam,'#ffb43c','#ff8067'][(i+j)%3];c.fillRect(x,y,48,169-y);
          poly(red,x-3,y,x+23,y-18,x+51,y);
          c.fillStyle=ink;c.fillRect(x+9,y+7,9,16);c.fillRect(x+29,y+7,9,16);
        }
        const x=i===1?345:414;
        c.fillStyle=foam;c.fillRect(x,47,38,112);
        poly(ink,x-6,47,x+19,8,x+44,47);disc(x+19,66,10,ink);
        for(const a of [238,520,547])poly('#07555b',a-11,166,a,72,a+14,166);
      }else if(i===2||i===6){
        for(const x of [246,392,534]){
          c.save();c.translate(x,111+26*sin(x+i));
          c.fillStyle=ink;c.beginPath();c.moveTo(-83,51);
          c.quadraticCurveTo(-52,-8,-12,-15);c.lineTo(-24,-44);c.lineTo(12,-18);
          c.quadraticCurveTo(53,-23,73,4);c.lineTo(95,11);c.lineTo(56,19);
          c.quadraticCurveTo(10,2,-67,55);c.lineTo(-47,65);c.lineTo(-96,73);
          c.lineTo(-103,34);c.closePath();c.fill();disc(53,0,3,foam);
          c.restore();
        }
      }else{
        const x=i===7?338:424;
        poly(ink,48,178,x-55,132,x+48,135,696,178);
        for(let j=0;j<5;j++){
          const y=142-j*20,w=33-3*j;
          poly(j%2?red:foam,x-w,y,x+w,y,x+w-3,y-20,x-w+3,y-20);
        }
        c.fillStyle=ink;c.fillRect(x-32,39,64,7);c.fillRect(x-20,15,40,25);
        disc(x,28,9,sun);poly(red,x-30,15,x,2,x+30,15);
        yacht(x<400?521:239,176,.54);
      }
      c.fillStyle='#102e6355';
      for(let y=0;y<256;y+=8){
        c.fillRect(0,y,768,1);
        for(let x=(y%16)/2;x<768;x+=9)c.fillRect(x,y,1,8);
      }
      c.restore();
    }
  });
  map.name='Riviera ceramics';
  map.userData.cellSize=1024;
  return map;
}

export function bayArches(track:SpeedwayTrack,{quad,beam,stone,block,masonry,grass,cliff}:Art,ceramic:Texture){
  const W=(s:number,x:number,y:number)=>track.trackToWorld(s,x,y);

  // Both the aqueduct and the rock gallery use this local masonry frame.
  // The opening can be elliptical so the side windows meet the barrel vault.
  function pier(P:Section,left:number,right:number,lo:number,hi:number,depth:number,tint:number){
    for(const z of [0,depth])quad(P(left,lo,z),P(right,lo,z),P(right,hi,z),P(left,hi,z),tint,stone);
    for(const x of [left,right])quad(P(x,lo,0),P(x,lo,depth),P(x,hi,depth),P(x,hi,0),tint,stone);
    quad(P(left,hi,0),P(right,hi,0),P(right,hi,depth),P(left,hi,depth),ivory);
  }
  function arch(P:Section,r:number,rise:number,spring:number,top:number,depth:number,ring:number,marine=false){
    const point=(j:number,z:number,extra=0)=>P((r+extra)*cos(j*PI/17),spring+(rise+extra)*sin(j*PI/17),z);
    let arc=0;
    for(let i=0;i<17;i++){
      const key=i===8;
      const next=arc+point(i,0).distanceTo(point(i+1,0));
      masonry(point(i,0),point(i+1,0),point(i+1,depth),point(i,depth),marine?0x6c93a7:0xa97d61,arc,next,0,depth);
      arc=next;
      for(const z of [0,depth]){
        const face=z+(z===0?-1:1)*(key?.38:.15);
        const thickness=ring*(key?1.42:1);
        const a=point(i,z),b=point(i+1,z),c=point(i+1,face),d=point(i,face);
        const e=point(i+1,face,thickness),f=point(i,face,thickness);
        const x=r*cos(i*PI/17),u=r*cos((i+1)*PI/17);
        masonry(a,b,P(u,top,z),P(x,top,z),marine?0xe8f5f6:limestone,x,u,spring+rise*sin(i*PI/17),top,
          spring+rise*sin((i+1)*PI/17),top);
        quad(a,b,c,d,marine?0x20778e:umber);
        quad(d,c,e,f,key?0xffcf77:marine?(i%2?0xd0f5ec:0xfffcef):i%2?0xf5d6b0:ivory);
        quad(f,e,point(i+1,z,thickness),point(i,z,thickness),marine?0x52b4c0:0xd79865);
      }
    }
  }

  // Twin tiers cross the vineyard at right angles to the crest straight.
  // Every opening shares its spring line and abutments with its neighbours.
  for(let j=-4;j<=2;j++){
    const z=-884+j*45;
    for(const [n,r,y,top] of [[1,20,146,170],[2,8.75,176,188]]){
      for(let i=0;i<n;i++){
        const mid=z+(i-(n-1)/2)*45/n,half=22.5/n;
        const P:Section=(u,h,d)=>new V(71+d,h,mid+u);
        arch(P,r,r,y,top,8,n===1?1.75:1.05);
        for(const side of j===-4&&i===0?[-1,1]:[1]){
          const centre=half*side;
          pier(P,centre-2.5,centre+2.5,n===1?-3:170,y+(n===1?24:12),8,
            [0xd7a479,0xe2b384,0xc9906a,0xe3b996][(j+4+i+n)%4]);
          block(P(centre,y-.45,4),9.6,.95,6.5,ivory);
          if(n===1){
            // Setback and projecting bands at the base of the lower arcade.
            pier(P,centre-3.7,centre+3.7,-2,119,8,0xb9805f);
            block(P(centre,118,4),10,4,7.8,0xc78f65);
            if(j>0){
              block(P(centre,79,4),15,72,12,0xb58567);
              block(P(centre,115,4),16,1.7,13,ivory);
            }
            block(P(centre,120,4),10.6,.85,7.5,ivory);
            block(P(centre,144.4,4),8.75,.48,5.65,umber);
          }
        }
      }
      block(new V(75,top-.85,z),9,.5,45,umber);
      block(new V(75,top,z),10,1.35,45,ivory);
    }
    block(new V(75,189.8,z),8.25,2.45,45,0xc98966);
    block(new V(75,191.2,z),9.6,.54,45,ivory);
    // Small tufts hang from recessed joints, never across the clear span.
    for(let k=0;k<3;k++){
      const p=z+14*sin(3*j+k*4.1);
      block(new V(70.5,189,p),.86,2.1,2.8,0x526328,p,'shrub');
      block(new V(70.3,187.4,p+.36),.49,2.5,1.05,0x82903e,k,'shrub');
    }
  }

  const [entry,exit]=track.course.gallery!,stop=track.tunnelExit;
  const bay=(exit-entry)/8;
  for(let j=0;j<8;j++){
    const s=entry+bay*j;
    arch((u,y,z)=>W(s+bay/2+u,16.5+z,y),bay/2-1.35,8.1,4.7,19.5,2.8,1.05,true);
    // Hand-cut lunettes follow the curve of the blind arcade.
    const A:Section=(u,y,d)=>W(s+bay/2+u,-16.26-d,y);
    for(const side of [-1,1]){
      const x=side*(bay/2-1.05);
      beam(A(x,1.8,0),A(x,12.8,0),.64,0xe2f7ff,.64);
      beam(A(x-.59,4.8,0),A(x+.59,4.8,0),.68,ivory,.45);
    }
    const rim=(k:number,t:number)=>A((bay/2-1.05+t)*cos(k*PI/14),4.8+(6.9+t)*sin(k*PI/14),-.09);
    for(let k=0;k<14;k++)quad(rim(k,0),rim(k+1,0),rim(k+1,.54),rim(k,.54),k%2?0xf9fffb:0x32b8c7);
    // Follow the wall in narrow strips, inside the projecting stone trim.
    const panel=(k:number)=>{
      const u=k/18,x=21*(u-.5),height=4.65+6.55*Math.sqrt(1-(x/11.85)**2);
      return {a:A(x,3.48,-.23),b:A(x,height,-.23),lip:A(x,height+.17,-.19),
        sill:A(x,3.42,-.5),base:A(x,3.06,-.5),wall:A(x,3.06,.35),
        t:(j%2*768+6+u*756)/1536,v:1-(Math.floor(j/2)*256+250)/1024,
        h:1-(Math.floor(j/2)*256+250-(height-3.48)*31)/1024};
    };
    for(let k=0;k<18;k++){
      const a=panel(k),b=panel(k+1);
      quad(a.a,b.a,b.b,a.b,0xffffff,ceramic,[a.t,a.v,b.t,b.v,b.t,b.h,a.t,a.h]);
      // Carry the gilt border and projecting sill around the bend with
      // the artwork. A straight span would disappear into the banked wall.
      quad(a.b,b.b,b.lip,a.lip,0xffc571);
      quad(a.a,b.a,b.sill,a.sill,ivory);
      quad(a.sill,b.sill,b.base,a.base,azure);
      quad(a.base,b.base,b.wall,a.wall,0x124454);
      if(k===0||k===17){
        const end=k===0?a:b;
        const x=k===0?-10.68:10.68;
        quad(end.a,end.b,A(x,7.69,-.19),A(x,3.48,-.19),0xffc571);
        quad(end.a,end.sill,end.base,end.wall,azure);
      }
    }
    if(j>0){
      pier((u,y,z)=>W(s+u,16.5+z,y),-1.35,1.35,-1,19.5,2.8,0xe0f1ec);
      for(const [y,w,h] of [[.8,3.35,2.4],[4.45,3.45,.62],[18.9,3.5,1.26]]){
        beam(W(s-1.66,18,y),W(s+1.66,18,y),w,ivory,h);
      }
    }
    beam(W(s,18.5,19.55),W(s+bay,18.5,19.55),4.75,ivory,.95);
  }
  // Recessed portal surrounds, with a glazed turquoise and gold frieze.
  for(const s of [entry,exit,stop]){
    const P:Section=(u,y,z)=>W(s+z,u,y);
    arch(P,16.5,12.7,5,22.9,2.6,1.38,true);
    for(const side of [-1,1]){
      pier(P,19*side-2.5,19*side+2.5,-1,22.9,2.6,0xdfebf1);
      for(const [h,w] of [[1.1,5.65],[4.7,5.8],[21.8,5.85]]){
        beam(P(side*19,h,-.4),P(side*19,h,3),w,ivory,h===1.1?2.8:.74);
      }
    }
    for(const z of [-.16,2.76]){
      quad(P(-21.5,20,z),P(21.5,20,z),P(21.5,21.5,z),P(-21.5,21.5,z),azure);
      for(let i=-9;i<=9;i++){
        const tile=(x:number,y:number)=>P(2.25*i+x,20.75+y,z<0?-.19:2.79);
        quad(tile(-.92,0),tile(0,.57),tile(.92,0),tile(0,-.57),i%2?ivory:0xffaa37);
      }
    }
    beam(P(-22.25,22.8,1.3),P(22.25,22.8,1.3),4.45,ivory,1.2);
    if(s===entry){
      // A sunburst in the silhouette of the cornice. The rising sun has a
      // deep teal back and a stepped, gilded rim visible from below.
      const fan=(k:number,r:number,z:number)=>P(r*cos(PI*k/26),22.95+r*sin(PI*k/26),z);
      for(let i=0;i<26;i++){
        const band=(inner:number,outer:number,z:number,c:number)=>
          quad(fan(i,inner,z),fan(i+1,inner,z),fan(i+1,outer,z),fan(i,outer,z),c);
        band(0,4.1,-1.38,0xff9336);
        band(4.1,4.65,-1.38,0xfff3b9);
        band(4.65,9.35,-1.12,i%2?azure:0xffc437);
        band(9.35,9.92,-1.12,ivory);
        quad(fan(i,9.92,-1.12),fan(i+1,9.92,-1.12),fan(i+1,9.92,.8),fan(i,9.92,.8),limestone);
        quad(fan(i,4.65,-1.38),fan(i+1,4.65,-1.38),fan(i+1,4.65,-1.12),fan(i,4.65,-1.12),umber);
        band(0,9.92,.8,azure);
      }
      for(const side of [-1,1]){
        for(let k=0;k<3;k++){
          const x=(18-3*k)*side;
          beam(P(x,23,.8),P(x,26+1.6*k,.8),3.1,ivory,2.8);
          beam(P(x-1.6,25.9+1.6*k,.8),P(x+1.6,25.9+1.6*k,.8),3.4,azure,.6);
        }
        const x=19*side;
        quad(P(x-1.64,5.4,-.14),P(x+1.64,5.4,-.14),P(x+1.64,19.9,-.14),P(x-1.64,19.9,-.14),azure);
        for(const y of [7.9,12.6,17.3]){
          const jewel=(u:number,h:number)=>P(x+u,y+h,-.24);
          quad(jewel(-1.32,0),jewel(0,1.95),jewel(1.32,0),jewel(0,-1.95),0xffb332);
        }
      }
    }
  }

  // Arcade springing reaches the tops of the sea windows. Lower it only
  // once the last window has passed, into the fully enclosed tunnel.
  const spring=(s:number)=>12.8-5.05*MathUtils.smoothstep(s,exit,exit+18);
  const roof=(s:number,k:number,inset=0)=>W(s,(16.5-inset)*cos(k*PI/12),spring(s)+(18.5-spring(s)-inset)*sin(k*PI/12));
  for(const [start,finish,steps] of [[entry,exit,24],[exit,stop,18]]){
    for(let j=0;j<steps;j++){
      const s=MathUtils.lerp(start,finish,j/steps),t=MathUtils.lerp(start,finish,(j+1)/steps);
      const gallery=start===entry;
      const open=gallery&&j%3===1;
      for(const side of [-1,1]){
        if(gallery&&side>0)continue;
        const x=side*16.5;
        masonry(W(s,x,-1),W(t,x,-1),W(t,x,spring(t)),W(s,x,spring(s)),gallery?0xe2faff:j<6?0x3386ac:j<12?0x256593:0x6baab8,
          s,t,-1,spring(s),-1,spring(t));
        // Dark plinth and continuous brass cable tray catch the passing lamps.
        quad(W(s,x*.992,0),W(t,x*.992,0),W(t,x*.992,2.1),W(s,x*.992,2.1),0x10365c);
        beam(W(s,x*.99,2.14),W(t,x*.99,2.14),.22,0x8cfff5,.16);
        // Bronze-framed service niches and louvres break up the long
        // inner wall. Everything stays outside the barrier line.
        if(j%4===2){
          const P=(u:number,h:number)=>W(s+(t-s)*u,side*16.12,h);
          quad(P(.23,2.4),P(.77,2.4),P(.77,7.9),P(.23,7.9),0x102e48);
          for(const u of [.23,.77])beam(P(u,2.4),P(u,7.9),.27,bronze);
          beam(P(.21,7.9),P(.79,7.9),.33,0xffdd93);
          for(let k=0;k<5;k++)beam(P(.26,5.2+k*.47),P(.74,5.2+k*.47),.19,0x70afbd);
          beam(P(.34,3),P(.66,3),.23,0x54eeee,.28,true);
        }
        if(j%2===0)beam(W(s,x*.983,1.36),W(s,x*.983,1.95),.2,0xffea95,.16,true);
      }
      if(!gallery)for(const side of [-1,1]){
        // Glazed bands rise towards daylight on the final third.
        const stripe=(u:number,h:number)=>W(u,side*16.19,3.6+h+1.1*sin(.062*(u-exit)));
        for(const h of [0,.77])quad(stripe(s,h),stripe(t,h),stripe(t,h+.45),stripe(s,h+.45),h?0xfffaf1:0x28ede1);
      }
      let v=spring(s),w=spring(t);
      for(let k=0;k<12;k++){
        const a=roof(s,k),b=roof(t,k),c=roof(t,k+1),d=roof(s,k+1);
        const nextV=v+a.distanceTo(d),nextW=w+b.distanceTo(c);
        const edge=Math.min(k,11-k);
        const tile=gallery?[0x156683,0x37b7bd,0xffe6bc,0xfff6da,0x42d7d4,0x176579][edge]:
          [0x163562,0x176491,0x123661,0x42c1ce,0x185380,0x102952][edge];
        if(open&&edge>=4){
          // The light wells are cut through both the vault and the meadow.
          for(const u of [s,t]){
            const lip=(i:number)=>W(u,16.5*cos(i*PI/12),19.5);
            quad(roof(u,k),roof(u,k+1),lip(k+1),lip(k),ivory);
          }
        }else masonry(a,b,c,d,tile,s,t,v,nextV,w,nextW);
        v=nextV;w=nextW;
        if(j>0&&j%3===0){
          // Projecting ribs with deep reveals. Amber stone gives way to
          // bands of reflected sea light in the enclosed part of the bore.
          const R=(z:number,i:number,r:number)=>roof(s+z,k+i,r);
          const depth=gallery?1.65:1.25;
          for(const z of [-.87,.87]){
            quad(R(z,0,-.1),R(z,1,-.1),R(z,1,depth),R(z,0,depth),
              gallery?(edge===5?0xffbe47:0xfff0c6):0x389cbb);
          }
          quad(R(-.87,0,depth),R(-.87,1,depth),R(.87,1,depth),R(.87,0,depth),gallery?azure:0x13284a);
          beam(R(-.88,0,depth-.25),R(-.88,1,depth-.25),.24,
            gallery?0xffca68:edge===5?0xffb647:0x72fcff,.3,true);
          if(edge===0){
            // Each end bears on a corbel, set clear of the ceramic panels.
            const side=k===0?1:-1;
            const support=(z:number,x:number,h:number)=>W(s+z,x*side,spring(s)+h);
            const x=16.5-depth;
            beam(support(-1.24,x+.7,-.15),support(1.24,x+.7,-.15),depth+.64,gallery?ivory:0x217282,.39);
            quad(support(-1,x,-.31),support(1,x,-.31),support(.74,16.4,-1.9),support(-.74,16.4,-1.9),gallery?limestone:0x11334e);
            for(const side of [-1,1]){
              const p=support(.74*side,16.4,-1.9);
              quad(support(side,x,-.31),support(side,16.5,-.31),p,p,gallery?umber:azure);
            }
          }
        }
      }
      // The mountain rises over the bore, while the gallery keeps its cornice.
      if(gallery){
        for(const side of [-1,1]){
          const x=side*8.25,out=side<0?-25:20.5;
          quad(W(s,out,19.5),W(t,out,19.5),W(t,x,19.5),W(s,x,19.5),0x87863c,grass);
          if(open)quad(W(s,x,19.5),W(t,x,19.5),roof(t,6-2*side),roof(s,6-2*side),limestone);
          beam(W(s,x,17.84),W(t,x,17.84),.64,ivory,.84);
        }
        if(!open)quad(W(s,-8.25,19.5),W(t,-8.25,19.5),W(t,8.25,19.5),W(s,8.25,19.5),0x87863c,grass);
      }
      else{
        const ridge=(u:number)=>W(u,2+6*sin(.06*u),21+Math.min(1,(u-exit)/15,(stop-u)/15)*(12+4*cos(.14*u)));
        quad(W(s,-27,22),W(t,-27,22),ridge(t),ridge(s),0x737d38,grass);
        quad(ridge(s),ridge(t),W(t,21,22),W(s,21,22),0xd6a578,cliff);
        quad(W(s,21,22),W(t,21,22),W(t,22,-1),W(s,22,-1),0xc78d68,cliff);
        if(j%2===0){
          const p=W(s,22,16+3*sin(j));
          block(p,2.75,4.7,5.6,0x325735,j,'shrub');
          block(p.clone().add(new V(-.8,2,.5)),3,3.6,5.2,0x889333,j,'shrub');
        }
      }
    }
  }
  // Match the eighteen pools baked into the racing surface. Twin brackets
  // keep each fixture attached to the changing height of the vault.
  for(let i=0;i<18;i++){
    const s=MathUtils.lerp(entry,stop,i/18);
    for(const side of [-1,1]){
      const x=11*side;
      for(const u of [s+.42,s+3.58])beam(W(u,x,13.7),W(u,x,spring(u)+.76*(18.5-spring(u))),.16,bronze);
      beam(W(s-.12,x,13.83),W(s+4.12,x,13.83),.98,bronze,.4);
      beam(W(s,x,13.55),W(s+4,x,13.55),.75,s<exit?0xffefb1:0xaffaff,.22,true);
    }
  }
}
