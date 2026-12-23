import {terraceWalls} from './bayTerraces';
import {railCut} from './bellavista';
import {MathUtils, BufferGeometry, Float32BufferAttribute, Color, Mesh, MeshLambertMaterial, DoubleSide, type Group} from 'three';
import {V, move, type Art, type Point} from './bayArt';
import type {SpeedwayTrack} from './track';

const {sin,cos,min,max,hypot,abs,PI}=Math;
const smooth=MathUtils.smoothstep;
const millZ=-854;

// The old flour mill stands beyond the first hairpin. Its linen sails
// face the long straight so the cross appears above the vines at the crest.
export function ridgeMill(root:Group,{quad,stone,roof}:Art){
  const P=(u:number,y:number,d=0)=>new V(576-d,126+y,millZ+u);
  const milk=0xfff4cf,red=0xf43a20,oak=0x62341f;
  const wall=(j:number,r:number,y:number)=>P(r*sin(j*PI/8),y,r*cos(j*PI/8));
  const tip=P(0,31);
  for(let j=0;j<16;j++){
    const a=wall(j,8.7,-12),b=wall(j+1,8.7,-12);
    const c=wall(j+1,6.6,22),d=wall(j,6.6,22);
    quad(a,b,c,d,milk,stone,[j/3,0,(j+1)/3,0,(j+1)/3,3,j/3,3]);
    quad(d,c,wall(j+1,8,22.4),wall(j,8,22.4),oak);
    quad(wall(j,8,22.4),wall(j+1,8,22.4),tip,tip,0xfb5832,roof);
    if(j%4===0){
      const jamb=(u:number,y:number)=>wall(j+u,8.04-.062*y,y);
      quad(jamb(-.29,8),jamb(.29,8),jamb(.29,12),jamb(-.29,12),0x243954);
      quad(jamb(-.37,7.5),jamb(.37,7.5),jamb(.37,8),jamb(-.37,8),red);
    }
  }
  // Keep hub and spars in the sail mesh, including the axle into the wall.
  const centre=P(0,20,9.5);
  const xyz:number[]=[],rgb:number[]=[],indices:number[]=[];
  function sail(a:Point,b:Point,c:Point,d:Point,tint:number){
    const base=xyz.length/3,color=new Color(tint);
    for(const p of [a,b,c,d]){
      xyz.push(p.x-centre.x,p.y-centre.y,p.z-centre.z);
      rgb.push(color.r,color.g,color.b);
    }
    indices.push(base,base+1,base+2);
    if(c!==d)indices.push(base,base+2,base+3);
  }
  const hub=(k:number,d:number)=>P(1.4*cos(k*PI/4),20+1.4*sin(k*PI/4),d);
  const pin=P(0,20,11);
  for(let k=0;k<8;k++){
    const a=hub(k,10.2),b=hub(k+1,10.2);
    sail(hub(k,6),hub(k+1,6),b,a,oak);
    sail(a,b,pin,pin,red);
  }
  for(let i=0;i<4;i++){
    const a=.62+i*PI/2;
    const at=(r:number,v:number)=>P(r*cos(a)-v*sin(a),20+r*sin(a)+v*cos(a),9.5-.16*v);
    sail(at(.8,-.58),at(19,-.58),at(19,0),at(.8,0),oak);
    const edge=(r:number)=>at(r,1.6+r*.15);
    for(const [r,t,c] of [[3,3.2,oak],[3.2,8.6,milk],[8.6,8.8,oak],[8.8,14.2,milk],
      [14.2,14.4,oak],[14.4,16,red],[16,17.7,milk],[17.7,18.5,red],[18.5,18.7,oak]])
      sail(at(r,0),at(t,0),edge(t),edge(r),c);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new Float32BufferAttribute(rgb,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const rotor=new Mesh(geometry,new MeshLambertMaterial({vertexColors:true,side:DoubleSide}));
  rotor.name='Vineyard windmill sails';
  rotor.position.copy(centre);
  root.add(rotor);
  // The axle points along X. One revolution every ten seconds.
  return (dt:number)=>{rotor.rotation.x=(rotor.rotation.x+dt*PI/5)%(2*PI)};

}

// The switchback looks straight into the old wine cellar. Deep shaded
// recesses and warm oak cask ends stay legible above the braking boards.
function cantina({cypress,block,quad,masonry,roof}:Art){
  const P=(u:number,y:number,d=0)=>new V(121+d,78+y,-742-u);
  const cream=0xffecb3,ink=0x282135,ochre=0xffa533;
  const face=(u:number,y:number,w:number,h:number,d:number,c:number)=>
    quad(P(u,y,d),P(u+w,y,d),P(u+w,y+h,d),P(u,y+h,d),c);
  block(P(0,-9,-7),14,18,38,0xbc8d5b);
  masonry(P(-19,-17,.05),P(19,-17,.05),P(19,0,.05),P(-19,0,.05),0xf3cc8a,0,38,0,17);
  block(P(0,.22,-7),15,.61,39,cream);
  block(P(0,6,-8),12,12,38,ochre);
  block(P(0,3.9,-2.3),4,7.2,37.5,ink);
  block(P(0,7.71,-7),14.6,.55,38.8,cream);
  for(const u of [-18,-12,-6,0,6,12,18]){
    block(P(u,2.64,-1),2,4.4,1.3,cream);
    block(P(u,4.68,-1),2.4,.5,1.74,cream);
    face(u-(u===-18?1:.65),4.7,abs(u)===18?1.65:1.3,2.8,0,cream);
  }
  const lintel=P(0,7.5).y;
  for(let i=0;i<6;i++){
    const u=i*6-15;
    const arch=(k:number,r:number)=>P(u+r*cos(k*PI/8),4.7+r*sin(k*PI/8));
    const barrel=(k:number,r:number)=>P(u+r*cos(k*PI/6),2.87+r*sin(k*PI/6),-.2);
    const centre=P(u,2.87,-.2);
    for(let k=0;k<8;k++){
      const a=arch(k,2.35),b=arch(k+1,2.35);
      quad(a,b,b.clone().setY(lintel),a.clone().setY(lintel),cream);
    }
    for(let k=0;k<12;k++){
      const a=barrel(k,1.64),b=barrel(k+1,1.64);
      quad(barrel(k,1.9),barrel(k+1,1.9),b,a,k<6?0xffae52:0x9a5134);
      quad(a,b,centre,centre,0xbd6d38);
    }
    for(const x of [-1.1,-.37,.37,1.1]){
      const half=Math.sqrt(1.58**2-x*x);
      face(u+x-.04,2.87-half,.08,2*half,-.09,0x602f2b);
    }
    face(u-1.4,.48,2.8,.53,-.18,0x955028);
    face(u-.12,1.53,.24,.49,.03,0xffba46);
    face(u-.57,3.57,1.14,.36,.03,cream);
    face(u-.79,8.51,1.58,2.9,-1.93,ink);
    for(const side of [-1,1])face(u+side*1.33-.46,8.51,.92,2.9,-1.92,0x009694);
    face(u-1.14,8.27,2.28,.29,-1.82,cream);
  }
  block(P(0,12,-8),14,.64,40,cream);
  const ridge=(u:number)=>P(u,16.6,-8);
  for(const k of [-1,1]){
    const eave=(u:number)=>P(u,12.24,-8+k*7.5);
    quad(eave(-20),eave(20),ridge(20),ridge(-20),0xf45827,roof);
    const tip=ridge(19*k);
    quad(P(19*k,12,-15),P(19*k,12,-1),tip,tip,ochre);
  }
  for(const u of [-15,12]){
    block(P(u,16,-10),1.83,5.4,2.16,cream);
    block(P(u,18.7,-10),2.32,.54,2.7,0xc94321);
  }
  for(const u of [-24,-20,22,25]){
    const h=11+3*cos(u*2);
    cypress(P(u,-1,-2),1.87*h,2.25);
  }
}

// A single folded massif runs from the western promontory around the back
// of the vineyard. The same surface meets both sides of the switchbacks.
export function bayHills(track:SpeedwayTrack,art:Art){
  const {quad,masonry,beam,block,grass,cliff}=art;
  cantina(art);
  const road=track.samples.filter((f,i)=>i%5===0&&f.s<3160);
  function hill(x:number,z:number){
    const range=max(-x-205,-z-913);
    const fold=sin(x*.018+z*.011)+.65*cos(z*.034-x*.013)+.32*sin(z*.084+x*.057);
    // Two offset massifs, with a low pass behind the aqueduct. Keep
    // short wavelengths in the foothills, away from the skyline.
    const dome=(u:number,v:number,w:number,d:number)=>
      Math.exp(-(((x-u)/w)**2+((z-v)/d)**2));
    const back=smooth(range,80,415);
    const height=89+back*(82+21*sin(.009*x+.004*z)+14*cos(.011*z-.003*x))
      +142*dome(-485,-1070,196,227)+98*dome(293,-1270,240,178)
      +96*dome(-103,-1250,193,135)+34*dome(-35,-1190,63,84)
      +32*dome(-182,-1200,64,77)+65*dome(-542,-683,130,183)
      +96*dome(-342,-818,111,128)+32*dome(-510,-425,121,186)
      +fold*(7-4*back)+9*sin(.021*x+.008*z);
    // Weight nearby road samples on both legs of a hairpin. A hard switch
    // to just the nearest centreline would produce vertical creases.
    let limit=Infinity,weighted=0,weight=0,nearest=Infinity;
    for(const {pos:p} of road){
      const d2=(x-p.x)**2+(z-p.z)**2;
      if(d2>240**2)continue;
      nearest=min(nearest,d2);
      const w=(1-d2/240**2)**2/(250+d2)**2;
      weighted+=w*p.y;
      weight+=w;
      limit=min(limit,p.y-6+max(0,Math.sqrt(d2)-27)*1.32);
    }
    const dist=Math.sqrt(nearest);
    const base=weight?weighted/weight:110;
    const rise=smooth(dist,26,115)*(19+8*fold+9*cos(z*.036));
    const foothold=31*Math.exp(-(((x-75)/67)**2+((z+809)/74)**2));
    const relief=MathUtils.lerp(base-6+rise+foothold,height,smooth(dist,85,205));
    const west=smooth(-x,98,370),north=smooth(-z,650,1000);
    const bay=(-z-327+12*sin(x*.016))*.46+max(0,74-x)*.62;
    const shore=min(bay+120*west+105*north,(123-z)*(.23+.38*west+.2*north),
      (803-x)*.76+38*fold*north,(x+956)*1.1,(-z+140)*1.8);
    // A low saddle behind Casino Square opens the view from the grid.
    // Keep the funicular shelf and the trackside cuts at their surveyed grades.
    const saddle=smooth(-x,155,325)*smooth(-z,114,265)*(1-smooth(-z,620,940));
    const crest=83+.137*(-x-160)+12*sin(.025*x+.011*z)+7*cos(.032*z-.012*x);
    const skyline=MathUtils.lerp(relief,min(relief,crest),saddle);
    return new V(x,max(-6,railCut(x,z,min(skyline,limit,shore))),z);
  }
  // Stagger the rows so the facets follow irregular ridges. Thin out the
  // distant peaks where the larger silhouette matters more than fine detail.
  const axis=(lo:number,hi:number,detail:number)=>{
    const a:number[]=[];
    for(let v=lo;v<=hi;v+=v<detail?42:14)a.push(v);
    return a;
  };
  let previous:Point[]=[];
  const xs=axis(-970,830,-350);
  for(const z of axis(-1630,165,-1020)){
    const row:Point[]=[];
    for(const x of xs){
      const i=row.length,p=hill(x+3*sin(z*1.41+x),z+3*cos(x*3.2-z));
      if(i&&previous.length){
        const a=previous[i-1],b=previous[i],d=row[i-1];
        const h=(a.y+b.y+p.y+d.y)*.25;
        const slope=hypot(p.y-a.y,d.y-b.y)/max(1,p.distanceTo(a)+d.distanceTo(b));
        const far=smooth(max(-x-205,-z-913),190,510);
        const band=sin(.048*x+.07*z+.018*h);
        // Cool distant ridges, chalk outcrops and sunlit orchard parcels.
        const parcel=sin(x*.026+z*.018)+.7*cos(z*.051-x*.024);
        const bed=sin(h*.13+x*.013-z*.021)+.48*parcel;
        const color=far>.86?(bed>.1?0x90a8c2:0x859ab7)
          :far>.56?(slope>.26?0x999caf:0x658c8d)
          :slope>.33?(bed>.46?0xedd6b2:bed<-.55?0xad9290:0xd9b99e)
          :h>170?(band>0?0x397966:0x579056)
          :h<4?0xf1d39c:parcel>.86?0xc0be56:parcel<-.65?0x548b58:band>0?0x95b547:0x70a54d;
        if(max(a.y,b.y,p.y,d.y)>-2)quad(a,b,p,d,color,slope>.33?cliff:grass);
        // Patchy Aleppo pine and olive groves break up the broad flanks.
        // Leave a clear margin along the ribbon and the aqueduct openings.
        if(z< -1005&&z> -1240&&x> -315&&x<135&&h>130&&slope<.61&&band>-.38){
          block(p,14,9,16,bed>.4?0x456450:0x738348,x,'shrub');
        }
        if(x>-510&&x<560&&z< -585&&z> -1240&&h>48&&slope<.37&&band+.77*cos(x*.079-z*.068)>.61){
          const clear=road.every(f=>abs(f.pos.x-p.x)>45||abs(f.pos.z-p.z)>45||
            (f.pos.x-p.x)**2+(f.pos.z-p.z)**2>45**2);
          if(clear){
            const r=5.7+2*sin(x*.67+z);
            block(p,r,r*.89,r*1.2,0x245745,x,'shrub');
            block(move(p,1.7,r*.62,-1),r*.84,r*.65,r*.94,band>.65?0x87ac3e:0x55954d,z,'shrub');
            if(sin(z+x*3)>.36&&!(x>530&&abs(z-millZ)<18)){
              // Tall cypress breaks the canopy except in front of the sails.
              art.cypress(move(p,-2,0,1),3.55*r,2.12,true);
            }
          }
        }
      }
      row.push(p);
    }
    previous=row;
  }

  // A terraced settlement seen across the valley from the switchbacks.
  // Sink each foundation into the slope beneath its downhill facade.
  const ochre=[0xffca80,0xf5986b,0xffedc3,0xeaa27a,0xffdcaa];
  function house(x:number,z:number,w:number,d:number,h:number,tint:number,tower=false){
    const y=hill(x,z).y;
    const cap=y+h;
    terraceWalls(art,(u,v,k)=>new V(x+u,y+v,z+k),w,d,18);
    block(new V(x,y+h/2,z),w,h,d,tint);
    const P=(u:number,v:number,k:number)=>new V(x+u,cap+v,z+k);
    for(const side of [-1,1]){
      const a=P(-w*.56,0,side*d*.57),b=P(w*.56,0,side*d*.57);
      const tip=P(0,12,0);
      const l=tower?tip:P(-w*.56,4,0),r=tower?tip:P(w*.56,4,0);
      quad(a,b,r,l,tower?0x347d85:0xcd4924,art.roof);
      const end=side*w*.5;
      const gable=tower?tip:P(end,4,0);
      quad(P(end,0,-d*.5),P(end,0,d*.5),gable,gable,
        tower?0x20506b:tint,tower?art.roof:null);
      // Shuttered lower floors and stone sills on the valley-facing walls.
      for(let level=10;level<h-1;level+=6){
        const zFace=side*(d/2+.08);
        for(const u of [-.23*w,.23*w]){
          quad(P(u-1.6,-level-1.7,zFace),P(u+1.6,-level-1.7,zFace),
            P(u+1.6,-level+1.7,zFace),P(u-1.6,-level+1.7,zFace),tower?0x664336:0x205a60);
          block(P(u,-level-1.8,zFace),3.8,.4,.7,0xffebc8);
        }
      }
      for(const offset of [-.23,.23]){
        block(P(offset*w,-4,side*d*.5),2.2,tower?6:3.4,.42,0x3e5061);
        block(P(end,-4,offset*d),.42,tower?6:3.4,2.2,0x314953);
      }
    }
    if(tower)block(P(0,-9,0),w+2,1.4,d+2,0xfff5cf);
  }
  for(let j=0;j<3;j++)for(let i=0;i<7;i++){
    if(j===0&&i===3)continue;
    const x=-366+21*i+6*j,z=-848+26*j+4*sin(i*4);
    house(x,z,16+2*cos(i),16,12+4*sin(i*7+j),ochre[(i+3*j)%5]);
    if((i+j)%3===0)art.cypress(hill(x-10,z+10),19,1.75,true);
  }
  house(-303,-849,13,13,35,0xffda85,true);

  // A small stone farm with a windbreak at the edge of the lower fields.
  house(477,-741,30,15,10,0xedb576);
  house(502,-735,15,14,13,0xffe7bc);
  for(let i=0;i<8;i++){
    const p=hill(454+i*10,-720+4*cos(i*.75));
    beam(move(p,0,-4,0),move(p,0,6,0),1.2,0x57433b);
    block(move(p,0,6,0),6,4,5,0x435a39,i,'shrub');
    block(move(p,1,8,1),5,3.6,5,0x93a856,i,'shrub');
  }

  // Retaining courses follow the contour, with grass between the trellises.
  // Taper each end into the field so there are no exposed plinths.
  const W=(s:number,x:number,y:number)=>track.trackToWorld(s,x,y);
  for(const [start,end,side,rows,pitch] of [
    [830,1130,-1,6,2.6],[1160,1234,-1,5,2.4],[1268,1610,-1,7,2.5],
    [1620,1725,-1,4,1.7],[1730,1900,1,3,3.4],[1985,2050,1,1,2.3],
    [2084,2140,-1,2,3.7],[2154,2355,1,3,1.86]
  ]){
    for(let j=0;j<rows;j++){
      const steps=Math.ceil((end-start)/6);
      const P=(k:number,x:number,h:number)=>{
        const stagger=start===2084?j*9:(end-start)*.085*(1+sin(j*1.7+start));
        const taper=(end-start)*.05*(1+cos(j*2.1));
        const s=start+stagger+(end-start-stagger-taper)*k/steps;
        const f=smooth(min(s-start-stagger,end-taper-s),0,20);
        const y=((start===2084?2.8:.9)+j*pitch)*f-1.3*(1-f);
        return W(s,side*(24+j*5.5+x+1.7*sin(s*.047+j*.25)),y+h);
      };
      let run=0;
      for(let i=0;i<steps;i++){
        const a=P(i,0,0),b=P(i+1,0,0);
        const next=run+hypot(b.x-a.x,b.z-a.z);
        masonry(a,b,move(b,0,-pitch-2,0),move(a,0,-pitch-2,0),0xe6c89f,
          run,next,a.y,a.y-pitch-2,b.y,b.y-pitch-2);
        run=next;
        quad(a,b,P(i+1,6,0),P(i,6,0),j%2?0xb3b152:0xd7c573,grass);
        const leaf=sin(i*.75+j*2);
        const c=P(i,2,1.85+.25*leaf),d=P(i+1,2,1.85+.25*sin((i+1)*.75+j*2));
        // Lavender terraces interrupt the vines on the long approach.
        const lavender=(start===830||start===1268||start===2154)&&j%3===1;
        // Keep the near face shaded behind the yellow chevrons.
        const lane=(i+Math.floor(j*.6))%13;
        if(lane!==0&&lane!==1){
          if(j<3&&!lavender&&i%2===0)beam(P(i,1.1,0),P(i,1.1,2.4),.24,0x73452d);
          quad(P(i,1,.4),P(i+1,1,.4),d,c,lavender?0x68569e:leaf>0?0x498c39:0x2f6940,grass);
          quad(c,d,P(i+1,3,.5),P(i,3,.5),lavender?(leaf>0?0xe5a2ff:0xb48bef):leaf>0?0xb4d93a:0x8aba31,grass);
        }
        if(j===0&&sin(i*.73+start)>.04){
          const f=P(i,1.4,1.95);
          block(f,1.65,.54,.83,i%4<2?0xe62c52:0xffb62c,i,'shrub');
        }
        if(j===0&&i>2&&i<steps-2&&i%7===2&&start<1620){
          // Silver-leaf olives with a forked trunk above the retaining wall.
          const root=P(i,3,0),fork=P(i,3.45,2.4);
          beam(root,fork,.63,0x695044);
          for(const side of [-1,1]){
            const q=move(fork,side*1.28,1.27+.4*side,side*.65);
            beam(fork,q,.38,0x70554a);
            block(q,2.32,1.85,2.12,0x427452,i,'shrub');
            block(move(q,.3,1.08,-.4),2.09,1.3,1.97,0xaac775,i,'shrub');
          }
        }
        if(j<3&&i%2===0)beam(P(i,1,0),P(i,1,2.1),.14,0x775039);
        if(i===3&&j%3===0&&start!==1985){
          art.cypress(P(i,4,0),14.5+1.5*sin(start+j),1.58);
        }
      }
    }
  }
  return hill;
}
