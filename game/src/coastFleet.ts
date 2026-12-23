import { V, move, type Art, type Point } from './bayArt';
import type { Stamp } from './coastWater';

const ivory=0xfff9ec,navy=0x102d50,teak=0xd49b68;
const colours=[0xf43621,0x138ccf,0xffac17,0x19bfac,0xec3862,0x394da7];

// Moorings and the outer regatta share the harbour's static geometry batches.
export function fleet(art:Art,stamp:Stamp){
  const {quad,beam,block,random}=art;
  const {sin,cos,PI}=Math;
  let serial=0;
  function yacht(p:Point,size:number,sail:boolean,yaw=0){
    const cs=cos(yaw),sn=sin(yaw),trim=colours[serial++%colours.length];
    const P=(x:number,y:number,z:number)=>move(p,(x*cs+z*sn)*size,y*size,(z*cs-x*sn)*size);
    const B=(x:number,y:number,z:number,w:number,h:number,d:number,c:number)=>
      block(P(x,y,z),size*w,size*h,size*d,c,yaw);
    for(const x of [-5,0,4])stamp(P(x,0,0),size*3,size*2.1,3,1);
    // Flared topsides, a swept bow, coloured boot stripe and teak foredeck.
    const sections=[[-7,1.76,1.48],[-4.3,2.29,1.56],[1.5,2.37,1.67],[5.3,1.89,1.86],[8,.93,2.16],[9.85,0,2.36]];
    const hull=sail||serial%3?ivory:navy;
    const edge=(i:number,k:number,side:number)=>{
      const [x,w,h]=sections[i],u=[0,.43,.66,1][k];
      return P(x-(1-u)*Math.max(0,x-5)*.49,h*u-.31*(1-u),w*side*(.69+.31*u));
    };
    for(let i=1;i<sections.length;i++){
      for(const side of [-1,1]){
        for(let k=0;k<3;k++){
          quad(edge(i-1,k,side),edge(i,k,side),edge(i,k+1,side),edge(i-1,k+1,side),
            k===1?trim:k===0?navy:hull);
        }
        beam(edge(i-1,3,side),edge(i,3,side),size*.13,ivory);
      }
      quad(edge(i-1,3,1),edge(i,3,1),edge(i,3,-1),edge(i-1,3,-1),i<4?teak:ivory);
    }
    quad(edge(0,0,1),edge(0,0,-1),edge(0,3,-1),edge(0,3,1),ivory);
    // Raked, wraparound pilothouse windows under projecting sun decks.
    for(let j=0;j<(sail?1:2);j++){
      const aft=-5+j*1.33,fore=4.5-j*2.54,y=1.54+j*1.38,w=1.86-j*.52;
      for(const d of [-w,w]){
        quad(P(aft,y,d),P(fore,y,d),P(fore-1.64,y+1.28,d*.85),P(aft+.26,y+1.28,d*.85),navy);
        beam(P(aft+2,y,d),P(aft+2.4,y+1.28,d*.85),size*.15,ivory);
      }
      for(const [x,t] of [[fore,fore-1.64],[aft,aft+.26]])
        quad(P(x,y,w),P(x,y,-w),P(t,y+1.28,-w*.85),P(t,y+1.28,w*.85),0x246782);
      B((aft+fore)/2-1,y+1.28,0,fore-aft+.46,.39,w*2.09,ivory);
    }
    if(!sail){
      B(-1.42,4.75,0,1,.59,2.56,ivory);
      beam(P(-1.4,4.77,0),P(-2.05,6.18,0),size*.19,navy);
      B(-2,6.07,0,1.57,.29,.43,ivory);
      B(-7.38,.57,0,1,.22,3.65,teak);
      for(const side of [-1,1])beam(P(4.5,2.35,side*1.73),P(9.79,2.82,0),size*.071,ivory);
      return;
    }
    beam(P(0,2,0),P(0,19,0),.16*size,navy);
    beam(P(-6.62,3.63,0),P(0,3.63,0),.18*size,navy);
    beam(P(0,17.22,0),P(9.25,2.35,0),.065*size,ivory);
    const tip=P(-3.24,18.36,.46);
    quad(P(0,18.85,0),tip,tip,P(0,17.54,0),trim);
    // Cut broad curved panels with a camber so the cloth catches the sun
    // differently across its width. The jib carries a matching racing stripe.
    const regatta=size>1.54,spinnaker=regatta&&serial%4===3;
    const bridgeSail=spinnaker&&p.x<0&&p.z<400;
    const contrast=[0xffb814,0x34e7d8,0xff5517,0x1863bf,0xff882a,0x43caef][(serial-1)%6];
    for(const jib of [false,true]){
      const cloth=(u:number,h:number)=>{
        if(jib&&spinnaker){
          const bow=sin(PI*h),chord=7.6*(1-h)+5.12*bow;
          return P(.36+u*chord+.79*bow,3.85+13.64*h+u*(h-1),
            chord*(.51*sin(PI*u)+u*.27)+1.58*bow);
        }
        const chord=(1-h)*(jib?7.65:6.42)+(regatta&&!jib?1.14*h:0);
        return P((jib?1:-1)*(.35+u*chord),3.85+h*(jib?12.9:14)+u*(1-h)*(jib?-.87:.37),
          chord*(.21*sin(PI*u)+u*(jib?.32:-.14)));
      };
      // Cut the markings into the cloth. Broad swept panels stay legible
      // against the bridge cables and follow the belly of the sail.
      const bands=spinnaker?[0,.12,.21,.29,.46,.55,.71,.81,.93,1]:[0,.16,.24,.34,.64,.77,1];
      const cuts=regatta?4:3;
      const seam=(u:number,h:number)=>{
        const bend=bridgeSail?.07*u:spinnaker&&jib?.18*(1-Math.abs(2*u-1)):.15*u;
        return cloth(u,regatta?h+bend*4*h*(1-h):h);
      };
      for(let j=1;j<bands.length;j++)for(let k=0;k<cuts;k++){
        const u=k/cuts,v=(k+1)/cuts,a=bands[j-1],b=bands[j];
        let panel=j===2||j===5?trim:j===3?navy:jib&&j===4?trim:ivory;
        if(bridgeSail){
          panel=jib?(j===5||j===6?ivory:trim):j<3?navy:ivory;
        }else if(spinnaker){
          panel=jib?[navy,ivory,contrast,trim,ivory,trim,trim,contrast,trim][j-1]:
            [navy,ivory,contrast,trim,ivory,ivory,ivory,trim,trim][j-1];
        }else if(serial%4===1)panel=j===2?navy:j===5?contrast:jib||j===6?trim:ivory;
        else if(regatta&&serial%4===0)panel=[trim,ivory,navy,jib?ivory:trim,contrast,ivory][j-1];
        quad(seam(u,a),seam(v,a),seam(v,b),seam(u,b),panel);
      }
    }
  }
  for(let z=-108;z<114;z+=70){
    block(new V(140,1,z),185,1.65,5,0xb67e55);
    for(const side of [-1,1])block(new V(140,1.54,z+side*2.5),185,.33,.4,ivory);
    for(let x=70;x<=220;x+=25){
      stamp(new V(x,0,z),13,2.5,3,1);
      block(new V(x,1,z+3),1,6,1,ivory);
      block(new V(x,3.25,z+3),1.05,.68,1.05,navy);
      for(const side of [-1,1])yacht(new V(x,0,z+side*10),1+random()*.32,random()<.29,side<0?PI:0);
    }
  }
  // Stagger the lead yachts along the outside of the sweeper and the
  // bridge approach. Keep the dolphin run and the powerboat oval clear.
  const race=[
    [571,-132,2.5,.38],[554,-65,2.03,.15],[475,69,1.7,.49],
    [518,42,2.65,.14],[593,85,1.91,.25],[560,161,2.4,.59],[603,231,1.68,.35],
    [554,300,2.55,.48],[503,375,2.01,.25],[486,449,1.67,.32],
    [367,564,2.44,-.86],[275,602,1.96,-.75],[201,564,2.29,-.87],
    [155,523,2.01,-.65],[93,482,2.59,-.27],[59,403,2.03,.23],[92,315,2.13,-.24],
    [52,247,1.82,.29],[159,182,1.76,.19],[286,193,2.46,.25],
    [223,280,2.12,.37],[313,348,1.79,.52],[392,403,2.22,.48],
    [253,480,1.66,-.51],[167,386,2.32,-.45],[136,255,1.97,-.35],
    [360,271,2.71,.13],[465,183,2.31,.25],[357,490,2.48,-.56],[460,487,1.85,.28]
  ];
  race.forEach(([x,z,size,yaw],i)=>yacht(new V(x,0,z),size,i%3!==2,yaw));
  flagship(art,stamp);
  for(const [x,z,size,yaw] of [
    [-54,744,3.1,-1.42],[-104,698,2.09,-1.19],[-90,818,1.75,-1.05],
    [87,842,2.3,-1.46],[136,818,1.57,-.99],[-201,896,1.85,-1.26],
    [-135,306,2.45,.34],[-174,357,1.79,.58],[-67,208,2.17,.39],
    [-210,248,2.36,.23],[-219,351,1.93,.17],[-281,841,1.83,-1.55]
  ])yacht(new V(x,0,z),size,true,yaw);
  for(const [x,z,yaw] of [[-78,552,-1.13],[-64,397,-.32],[-45,195,.28],[58,801,-1.13]])
    yacht(new V(x,0,z),2.12,false,yaw);
}

// The race committee watches from the far side of the span. The long,
// dark hull gives the white decks a clean silhouette on the sun path.
function flagship({quad,beam,block}:Art,stamp:Stamp){
  const p=new V(-104,0,482),yaw=-1.08,cs=Math.cos(yaw),sn=Math.sin(yaw);
  const P=(x:number,y:number,z:number)=>move(p,x*cs+z*sn,y,z*cs-x*sn);
  const gold=0xffbe44,glass=0x183d6b;
  const levels=[[-47,7.2,6.2],[-36,8.2,6.42],[7,8.6,6.49],[27,7.4,6.97],[44,4.67,8.04],[55,0,9.4]];
  const L=(i:number,side:number,f:number)=>{
    const [x,w,h]=levels[i];
    return P(x-Math.max(0,x-28)*(1-f)*.37,h*f,side*w*(.81+.19*f));
  };
  for(let x=-42;x<46;x+=8)stamp(P(x,0,0),8,7,5,1);
  for(let i=1;i<levels.length;i++){
    quad(L(i-1,-1,1),L(i,-1,1),L(i,1,1),L(i-1,1,1),teak);
    for(const side of [-1,1]){
      for(const [a,b,c] of [[-.2,.19,ivory],[.19,.86,navy],[.86,.92,gold],[.92,1,ivory]]){
        quad(L(i-1,side,a),L(i,side,a),L(i,side,b),L(i-1,side,b),c);
      }
      const a=L(i-1,side,1),b=L(i,side,1);
      beam(move(a,0,1.3,0),move(b,0,1.3,0),.15,ivory);
      const count=Math.ceil(a.distanceTo(b)/4);
      for(let j=0;j<count;j++){
        const rail=a.clone().lerp(b,j/count);
        beam(rail,move(rail,0,1.3,0),.13,ivory);
        const win=(k:number,f:number)=>L(i-1,side*1.007,f).lerp(L(i,side*1.007,f),(j+k)/count);
        if(i<5)quad(win(.1,.44),win(.81,.44),win(.81,.65),win(.1,.65),glass);
      }
    }
  }
  quad(L(0,-1,1),L(0,1,1),L(0,1,-.2),L(0,-1,-.2),navy);
  block(P(-48,1,0),5,.58,13,teak,yaw);
  for(let j=0;j<4;j++){
    const aft=-35+5.2*j,bow=29-6*j,h=6.3+3.71*j,w=7.58-.73*j;
    for(const side of [-1,1]){
      const z=side*w;
      quad(P(aft,h,z),P(bow,h,z),P(bow-1.86,h+3.2,z*.92),P(aft+.94,h+3.2,z*.92),glass);
      for(let x=aft+.2;x<bow-1;x+=5.52)
        beam(P(x,h,z),P(x+.77,h+3.2,z*.92),.3,ivory);
      beam(P(aft-4,h,z),P(aft+3,h+3.5,z*.9),.85,ivory);
    }
    for(const [x,u] of [[aft,aft+.94],[bow,bow-1.86]]){
      quad(P(x,h,-w),P(x,h,w),P(u,h+3.2,.92*w),P(u,h+3.2,-.92*w),navy);
    }
    block(P((aft+bow)/2-2,h+3.31,0),bow-aft+5,.84,2*w+1.32,ivory,yaw);
  }
  for(const side of [-1,1]){
    block(P(-11,22.22,side*3.58),2.05,2.21,2.05,ivory,yaw,'rock');
    beam(P(-4,20.83,side*4.22),P(-8,29,0),.76,ivory);
  }
  beam(P(-8,28.7,0),P(-8,35.12,0),.41,navy);
  for(const h of [28.91,31.13])beam(P(-8,h,-3.26),P(-8,h,3.26),.55,ivory);
  quad(P(-8,34.9,0),P(-14,34.9,.3),P(-14,32,.3),P(-8,32,0),0xff5028);
}
