import {MathUtils} from 'three';
import {V,paint,move,type Art,type Point} from './bayArt';
import type {SpeedwayTrack} from './track';

const {sin,cos,max,min,sqrt}=Math;
const {smoothstep,lerp}=MathUtils;
const noise=(u:number)=>Math.sin(u*12.9898)*43758.5453%1;

// The village terraces sit on this same crest.
export const cragHeight=(u:number)=>lerp(3,29+10*sin(u*.018)+7*cos(u*.027),
  smoothstep(u,2290,2330)*(1-smoothstep(u,3570,3600)));

export function bayShore(track:SpeedwayTrack,{quad,block,beam,stone,masonry,grass,cliff:rock}:Art){
  const W=(s:number,x:number,h=0)=>track.trackToWorld(s,x,h);
  const edge=(s:number,x:number,h:number)=>W(s,x-Math.sign(x)*track.insetAt(s),h);
  const ground=(p:Point)=>p.clone().setY(-4);
  const end=track.totalLength;
  const silver=0xa4b3bb,steel=0x304453,ivory=0xffe9c3;
  const levels=[0,.11,.27,.32,.49,.66,.71,.88,1];
  const strata=[0x9796a3,0xe9c3a2,0x978889,0xffefcf,0xefceba,0xbca799,0xf9dfb5,0xffefd2];
  function ledge(s:number,j:number){
    const f=levels[j],joint=sin(.055*s+.3*j)+.6*cos(.14*s-.65*j);
    const h=cragHeight(s)*f+(j?1.1*joint:-.5);
    const notch=j===2||j===5?2.5:0;
    // Wind-carved shelves jut out above the stone lane on the approach
    // and catch the light again just past the tunnel mouth.
    const spur=Math.max(0,cos(.081*s)+.48*sin(.17*s));
    const bare=smoothstep(s,2520,2550)*(1-smoothstep(s,2590,2596))
      +smoothstep(s,2960,2980)*(1-smoothstep(s,3160,3210));
    const shelf=bare*spur*[0,0,1,5,4,3,7,5,0][j];
    return W(s,-(23+8*f+1.9*joint+notch+noise(s+j)-shelf),h);
  }
  // Keep the inland edge within the local radius of the tightest bends.
  function crest(s:number){
    const curve=track.sampleAt(s,true).curvature;
    const width=min(60+3*cos(.09*s),-.84/min(curve,-.001));
    return W(s,-width,cragHeight(s)+6);
  }
  function verge(s:number,side:number){
    const pit=1-smoothstep(min(s,end-s),115,178);
    const coast=smoothstep(s,1410,1510);
    const inner=side<0?smoothstep(s,1770,1820)*(1-smoothstep(s,3805,3852)):0;
    return W(s,side*lerp(39+15*pit-10*coast,21,inner),-.32);
  }
  // Two eroded coves below the gallery, undercut at the waterline.
  function hollow(s:number){
    return sqrt(max(0,1-((s-2500)/23)**2,1-((s-2740)/24)**2));
  }
  function toe(s:number,j:number){
    const cave=hollow(s),lip=j===1||j===2?1-cave:1;
    const width=12+3*sin(.14*s+j*2)+4*cos(.079*s);
    return W(s,30+lip*width).setY([-4,0,6+9*cave,21,26+3*sin(.081*s)][j]);
  }
  const span=(s:number)=>s>4218&&s<end-115;
  const crag=(s:number)=>s>2290&&s<3600;
  // Octagonal limestone flags with small sea-green ceramic inserts. Anchor
  // the repeat to the world so the footway meets the square without stretching.
  const flags=paint(128,128,c=>{
    c.scale(.5,.5);
    c.fillStyle='#877669';c.fillRect(0,0,256,256);
    for(let i=0;i<8;i++)for(let j=0;j<8;j++){
      const x=i*32,y=j*32;
      c.fillStyle=['#f3dcb6','#fff0d0','#ffe5bc','#fae6ce'][(i*7+j*j+i*j)%4];
      c.fillRect(x+1,y+1,30,30);
      c.fillStyle='#fff6dc';c.fillRect(x+1,y+1,30,1);
    }
    for(let i=0;i<=8;i++)for(let j=0;j<=8;j++){
      c.save();c.translate(32*i,32*j);c.rotate(Math.PI/4);
      c.fillStyle='#fff5cf';c.fillRect(-6,-6,12,12);
      c.fillStyle=(i+j)%2?'#257577':'#254056';c.fillRect(-5,-5,10,10);c.restore();
    }
  });
  flags.name='Promenade limestone';
  function pave(a:Point,b:Point,c:Point,d:Point){
    quad(a,b,c,d,0xffffff,flags,[a.x,a.z,b.x,b.z,c.x,c.z,d.x,d.z].map(n=>n/9));
  }
  pave(new V(17,8.045,-138),new V(97,8.045,-138),new V(97,8.045,-186),new V(17,8.045,-186));
  const wallRun=[0,0,0];
  for(let i=0;i<track.samples.length;i+=4){
    const s=track.samples[i].s,t=track.samples[i+4]?.s??end;
    const bridge=span(s);
    const depth=bridge?2.35:1.1;
    quad(edge(s,-16,-depth),edge(t,-16,-depth),edge(t,16,-depth),edge(s,16,-depth),steel);
    const last=track.samples[i-4]?.s??0;
    if(span(last)!==bridge){
      const a=verge(s,-1),b=verge(s,1);
      quad(a,b,ground(b),ground(a),0xc29275,stone);
    }
    for(const side of [-1,1]){
      // The visible cap in track.ts ends at 16.07 m. Close its reverse face
      // at full ribbon resolution, including the outside of both hairpins.
      for(let k=0;k<4;k++){
        const a=track.samples[i+k].s,b=track.samples[i+k+1]?.s??end;
        quad(edge(a,16.07*side,.84),edge(b,16.07*side,.84),edge(b,16*side,-depth),edge(a,16*side,-depth),
          bridge?ivory:0xc6ac93);
      }
      const rail=bridge?0xe8f1e8:silver;
      beam(edge(s,16*side,1.26),edge(t,16*side,1.26),.14,rail,.17);
      beam(edge(s,16*side,.78),edge(s,16*side,1.29),.17,steel);
      if(i%12===0){
        const x=15.88*side;
        beam(edge(s-.14,x,1.19),edge(s+.14,x,1.19),.105,side>0?0xffb233:ivory,.21);
      }
      if(bridge){
        beam(edge(s,16.16*side,-1.5),edge(t,16.16*side,-1.5),.5,steel,1.38);
        beam(edge(s,16.21*side,-.67),edge(t,16.21*side,-.67),.53,0xee5c39,.28);
        continue;
      }
      const c=verge(t,side),d=verge(s,side);
      const tint=s<730||s>end-115?0xd5ad8b:s<2200?0x9fbe4c:0x80aa52;
      const a=edge(s,16*side,-.44),b=edge(t,16*side,-.44);
      // Horizontal paving stays fixed through the start seam. Retaining
      // walls follow their own perimeter, much shorter inside hairpins.
      if(s<730||s>end-115){
        // A drainage strip, 18 cm kerb and contrasting stone nosing behind the rail.
        const foot=(u:number,x:number,h:number)=>edge(u,side*x,h);
        const height=(u:number)=>-.44+.13*smoothstep(u,115,140)*(1-smoothstep(u,694,725));
        const l=foot(s,16.62,-.44),r=foot(t,16.62,-.44);
        const k=foot(s,16.62,height(s)),q=foot(t,16.62,height(t));
        const v=foot(s,17.1,height(s)),w=foot(t,17.1,height(t));
        quad(a,b,r,l,0x786965);
        if(t>115&&s<725)quad(l,r,q,k,0xa98260);
        quad(k,q,w,v,i%8?ivory:0xe5c49a);
        pave(v,w,c,d);
      }
      else quad(a,b,c,d,tint,grass);
      const u=wallRun[side+1],v=u+Math.hypot(c.x-d.x,c.z-d.z);
      wallRun[side+1]=v;
      masonry(d,c,ground(c),ground(d),0xc7a787,u,v,d.y,-4,c.y,-4);
      // Upper hairpin retaining walls face the lower carriageway. Keep
      // relief tight against the stone where the two roads nearly meet.
      if(side<0&&((s>1700&&s<1820)||(s>3750&&s<3850))){
        const out=(p:Point,u:number,y:number)=>move(p,0,y,0)
          .addScaledVector(track.sampleAt(u).right,-.38);
        beam(out(d,s,-.6),out(c,t,-.6),.92,ivory,.63);
        beam(out(d,s,-1.14),out(c,t,-1.14),.62,0x537976,.41);
        if(i%8===0){
          const top=out(d,s,-1.3);
          beam(top,ground(top),1.5,0xe7bf8b,1.1);
          block(move(top,0,-.44,0),2.1,.84,1.93,ivory);
        }else{
          for(let k=0;k<3;k++){
            const p=out(d.clone().lerp(c,.32+.15*k),s,-.21);
            const drop=1.4+1.15*cos(i+k*1.8);
            block(p,1.8,.86,1.72,0x416436,s,'shrub');
            block(move(p,0,-drop*.54,0),.84,drop,.94,k===1?0xe43469:0x668737,s,'shrub');
          }
        }
      }
      if(side<0&&crag(s)){
        quad(d,c,ledge(t,0),ledge(s,0),0x957145,grass);
        for(let j=0;j<levels.length-1;j++){
          const a=ledge(s,j),b=ledge(t,j);
          // Projecting spurs cast alternating sun and shade across each bed.
          const c=ledge(t,j+1),d=ledge(s,j+1);
          const tint=strata[j];
          const flank=cos(s*.16+j*.42)+sin(s*.44-j*.37);
          if(flank>.47){
            const spur=a.clone().lerp(c,.33+.16*sin(s)).addScaledVector(track.sampleAt(s).right,1.35*flank);
            quad(a,b,spur,spur,tint,rock);
            quad(b,c,spur,spur,tint,rock);
            quad(c,d,spur,spur,tint,rock);
            quad(d,a,spur,spur,tint,rock);
          }else quad(a,b,c,d,tint,rock);
          if((j===2||j===5)&&sin(s*.09+j)+cos(s*.037)>.18){
            const p=a.clone().lerp(b,.42);
            const r=2+.75*cos(s*.81+j);
            block(p,r,r*.65,r*1.65,0x314d2f,s,'shrub');
            block(move(p,0,r*.45,0),r*.92,r*.45,r*1.35,0x788c32,s,'shrub');
            if(sin(s*1.6)>.1){
              // Bougainvillea trails down the exposed ledges in uneven fans.
              const flowers=cos(s*.039)>0?0xfa3075:0xba41b4;
              for(let k=0;k<4;k++){
                const q=move(p,0,r*(.68-k*.49),0).addScaledVector(track.sampleAt(s).right,.9+.45*k);
                block(q,r*(.87-.13*k),r*.62,r*(1.1-.19*k),k===2?0x3e914a:flowers,s+.4*k,'shrub');
              }
            }
          }
        }
        const u=crest(s),v=crest(t);
        quad(ledge(s,8),ledge(t,8),v,u,0x86913d,grass);
        quad(u,v,ground(v),ground(u),0xb88970,rock);
        if(s<2325||s>3570){
          const p=ledge(s,6);
          block(p,3.8,2.3,4.1,0x425825,s,'shrub');
          block(move(p,0,1.6,0),2.6,1.2,3.4,0x709334,s,'shrub');
          block(move(p,1.3,2.3,0),1.1,.62,2.1,0xdd3f5e,s,'shrub');
        }
        if(i%12===0)block(ledge(s,8),3.8,2.2,4.5,0x48632f,s,'shrub');
        if(i%12===0&&((s>2520&&s<2590)||(s>2975&&s<3110))){
          // Broad drifts of oleander in the split between limestone beds.
          for(let k=0;k<5;k++){
            const p=ledge(s+k*2,3);
            const r=1.5+.68*cos(k+s);
            block(p,2.1,r,2.7,0x135442,s+k,'shrub');
            block(move(p,0,.75*r,0),1.82,.76*r,2.5,k%3===0?0xff6981:0xe91e57,s+k,'shrub');
          }
        }
        // Cap both ends of the headland so its interior is never visible.
        if(!crag(last)||!crag(t)){
          const at=crag(last)?t:s,back=crest(at),base=ledge(at,0);
          for(let j=0;j<8;j++)quad(ledge(at,j),ledge(at,j+1),back,back,strata[j],rock);
          quad(base,back,ground(back),ground(base),0xc29875,rock);
        }
      }
      if(side===1&&s>2290&&s<2980){
        for(let j=0;j<4;j++)quad(toe(s,j),toe(t,j),toe(t,j+1),toe(s,j+1),
          j<2&&hollow(s)>.24?0x382d45:[0x66505b,0xab806d,0xdfb48e,0xc99676][j],rock);
        quad(toe(s,4),toe(t,4),c,d,0xd1a077,rock);
      }
      // Clumps of maritime scrub break up the verge, with gaps over the bay.
      if(s>720&&s<4218&&(side>0||s<1840||s>3808)&&sin(s*.081+side)+cos(s*.17)>.25){
        const r=3.9+1.8*sin(s*.78);
        block(move(d,0,-r*.85,0),r,r*1.27,r*1.4,0xd3a57c,s,'rock');
        if(s<2540||s>2990)block(move(d,0,.32,0),r*.83,r*.49,r,0x526d32,s,'shrub');
      }
    }
  }
}
