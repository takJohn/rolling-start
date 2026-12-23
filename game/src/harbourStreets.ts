import * as T from 'three';
import type { SpeedwayTrack } from './track';

// Station, side and distance from the race centre to the next block.
// Opposite entries at one station form a through street. Keep the quay open.
export const streets = [
  [390,-1,132],[700,-1,105],[992,-1,124],
  [1304,-1,160],[1304,1,112],[1676,-1,113],[1676,1,94],[1782,-1,113],
  [5240,-1,94],[5430,-1,90],[5856,-1,112],
  [12146,-1,120],[12400,-1,156],[992,1,58]
] as const;
// In order of first encounter. Both approaches share the street name.
export const streetNames=['波止場通り','海岸通り','新港通り','中央通り','銀星通り','劇場通り',
  '市場通り','魚河岸通り','山の手通り','港公園通り','港公園通り'];
// The incoming avenue carries straight on behind the outer crash wall.
// Distances refer to the mouth on the curve, not the first turn-in point.
export const streetTurns=[
  {s:1405,side:1,entry:1350,length:89,name:3},
  {s:5556,side:-1,entry:5490,length:102,name:6},
  {s:5746,side:1,entry:5670,length:82,name:7},
  {s:12288,side:1,entry:12215,length:45,name:9}
] as const;
export const mouth=(s:number,side:number,margin=0)=>
  streets.some(([at,k])=>k===side&&Math.abs(at-s)<9+margin)||
  streetTurns.some(turn=>turn.side===side&&Math.abs(turn.s-s)<16+margin);

type Tile=[number,number,number,number];
type Stamp=(m:T.Matrix4,colour:number,tile?:Tile,range?:number)=>void;
const up=new T.Vector3(0,1,0), white=0xfff5da, amber=0xffb62b, steel=0x36415b;
const closed:Tile=[1920,0,128,64], beacon:Tile=[-3,0,0,0];

// Local X runs along the side road, Z across it. Share the façade batches,
// distance culling and night atlas with the shops facing each junction.
export function crossStreets(track:SpeedwayTrack,stamp:Stamp,reserve:(p:T.Vector3,r:number)=>void){
  const painted=new Set<number>();
  // An overhead signal faces race traffic. The red lamps on the cross
  // street face the queued cars, so the driver only sees green here.
  function signal(s:number,side:number,index:number){
    const f=track.sampleAt(s),w=track.wallAt(s);
    const frame=new T.Matrix4().makeBasis(f.right,f.up,f.tangent.negate()).setPosition(f.pos);
    function part(x:number,y:number,z:number,a:number,b:number,d:number,c:number,t?:Tile){
      stamp(frame.clone().multiply(new T.Matrix4().makeTranslation(side*x,y,z))
        .scale(new T.Vector3(a,b,d)),c,t,480);
    }
    const pole=w+.94,tip=w*.41;
    part(pole,3.87,0,.24,7.8,.24,steel);
    part(pole,.73,0,.43,1.4,.43,0x646e7e);
    part((pole+tip)/2,7.52,0,pole-tip+3,.23,.23,steel);
    part(tip,7.19,.18,3.64,1.22,.52,0x101726);
    for(let i=-1;i<=1;i++){
      const x=tip+i*side*1.09;
      part(x,7.19,.47,.78,.78,.1,0x29313d);
      part(x,7.19,.56,.56,.72,.12,i===-1?0x21ffab:0x131621);
      part(x,7.19,.56,.72,.52,.12,i===-1?0x21ffab:0x131621);
      part(x,7.64,.64,.92,.09,.49,0x141a28);
    }
    part(pole-2.25,6.35,.22,4.82,1.77,.19,steel);
    part(pole-2.25,6.35,.34,4.62,1.62,.1,white,[1920,64+index*48,128,48]);
    part(pole,3.38,.24,.75,1.44,.4,0x172038);
    part(pole,3.7,.47,.43,.39,.12,0xff5136);
  }
  function street(start:T.Vector3,axis:T.Vector3,length:number,station?:number,route=station,side=-1){
    const z=axis.clone().cross(up);
    const basis=new T.Matrix4().makeBasis(axis,up,z).setPosition(start);
    function block(x:number,y:number,lane:number,w:number,h:number,d:number,c:number,t?:Tile,range=480){
      stamp(basis.clone().multiply(new T.Matrix4().makeTranslation(x,y,lane))
        .scale(new T.Vector3(w,h,d)),c,t,range);
    }
    for(let i=0;i<=length;i+=5)reserve(start.clone().addScaledVector(axis,i),10);
    const depth=Math.max(4,start.y+3);
    block(length/2,-depth/2,0,length,depth,18,0x333952,undefined,780);
    for(const side of [-1,1]){
      block(length/2,.09,side*7.75,length,.18,2.5,0x787e92);
      block(length/2,.021,side*6.1,length,.04,.16,white);
      for(let x=18;x<length-10;x+=26){
        block(x,3.4,side*7,.17,6.8,.17,steel);
        block(x,6.8,side*6,.21,.18,2.2,steel);
        block(x,6.66,side*5.2,.47,.15,1.4,0xffdc92);
        block(x,.026,side*4.7,12,.05,2.7,0x414860);
      }
    }
    for(let x=14;x<length-2;x+=8)block(x,.025,0,4,.05,.15,amber);
    // Service traffic stays behind the race closure. The streets at the
    // ends of straights have a head-on view before the driver turns away.
    const bus=route===1405||route===12288||route===700||route===1676&&side>0;
    const delivery=route===5556||route===5746||route===5240||route===5430||route===992&&side<0;
    if(bus||delivery){
      const lane=side*4.25,front=station===undefined?6:12;
      const paint=delivery?0x338ab8:route===1405||route===700?0x0bbba7:0xe56136;
      const length=bus?10.8:6.4;
      const part=(x:number,y:number,z:number,w:number,h:number,d:number,c:number)=>
        block(front+x,y,lane+z,w,h,d,c);
      part(length/2,.85,0,length,.93,2.47,0xefe9d4);
      part(length/2,.9,0,length+.05,.29,2.49,paint);
      part(.014,1.96,0,.12,bus?1.41:1.02,2.29,0x192940);
      part(-.06,1.96,0,.06,1.05,.09,steel);
      part(-.05,.64,0,.09,.24,.5,0xffdc83);
      if(bus){
        part(5.4,2.12,0,10.74,1.69,2.41,0x192940);
        part(5.4,3.04,0,10.85,.29,2.52,0xfaf3dc);
        part(5,3.31,0,4,.38,1.83,0x8893a0);
        part(-.05,2.77,0,.1,.37,2.21,0x111b31);
        for(let j=-3;j<=3;j++)part(-.11,2.77,j*.27,.06,.19,.19,j===-3?0x50ffef:amber);
        for(let j=0;j<8;j++){
          part(.84+j*1.31,2.19,0,1.18,1.04,2.43,j%3?0xffd699:0xffedba);
          if(j%3!==1)part(.94+j*1.31,1.96,0,.44,.6,2.45,0x544258);
        }
      }else{
        part(.95,1.87,0,1.83,1.17,2.39,0x284767);
        part(.97,2.5,0,2,.17,2.46,paint);
        part(4.21,2.29,0,4.35,2.2,2.52,0xcddce4);
        part(4.21,1.62,0,4.37,.26,2.55,paint);
        part(1.8,2.99,0,.61,.67,1.72,white);
        for(let i=0;i<3;i++)part(1.47,2.83+i*.15,0,.07,.08,1.38,steel);
        for(let j=0;j<3;j++)part(3+j*.19,2.44,0,.11,1.16,2.56,paint);
      }
      for(const k of [-1,1]){
        part(-.06,.93,k*.85,.14,.28,.47,white);
        part(.37,2.11,k*1.39,.26,.43,.29,steel);
        for(const x of [1.43,length-1.56]){
          part(x,.47,k*1.18,.91,.94,.23,0x131625);
          part(x,.47,k*1.31,.48,.48,.06,0x8894a9);
        }
      }
      // Small stop opposite the bus, clear of the crossing and lamp posts.
      if(bus){
        const kerb=-side*7.8;
        block(front+2,3.13,kerb,5.8,.26,2.14,paint);
        block(front+2,2.96,kerb,5.46,.12,1.66,0xffeaba);
        for(const k of [-1,1])block(front+2+k*2.7,1.64,kerb,.13,3,.13,steel);
        for(let j=0;j<4;j++){
          const x=front+.32+j*1.08,z=kerb+.36*Math.sin(j*4);
          block(x,.61,z,.36,.87,.31,0x22263d);
          block(x,1.37,z,.52,.75,.38,[0xf57147,0x4269a4,0xffce7f,0x72c3cd][j]);
          block(x,1.92,z,.36,.38,.35,0xffbd89);
          block(x,2.09,z,.39,.17,.38,0x312138);
        }
      }
    }
    if(station===undefined)return;
    // Zebra crossing and stop line on the closed approach.
    for(let i=-6;i<=6;i++)block(8,.025,i*.94,3.1,.05,.5,white);
    block(11,.025,0,.43,.05,12,white);
    // A permanent blue street plate stands above the temporary signs.
    const index=[...new Set(streets.map(([s])=>Number(s)))].indexOf(station);
    const approach=axis.dot(track.sampleAt(station).right)>0?1:-1;
    block(2,2.66,8*approach,.18,5.32,.18,steel);
    const plate=basis.clone().multiply(new T.Matrix4().makeTranslation(2,4.97,8*approach))
      .multiply(new T.Matrix4().makeRotationY(approach>0?-.63:.63-Math.PI));
    stamp(plate.scale(new T.Vector3(4.4,1.36,.15)),white,[1920,64+index*48,128,48],480);
    // Temporary water-filled barriers stand on the low retaining wall.
    // The continuous collision boundary stays at the front of the closure.
    for(let j=-4;j<=4;j++){
      block(.38,.74,j*2,.76,1.34,1.96,j%2?white:0xf54124);
      block(.38,1.44,j*2,.54,.1,1.85,0xffdb86);
      if(j%2===0)block(.38,1.66,j*2,.24,.32,.27,amber,beacon);
    }
    // Panels face approaching drivers. Red traffic signals face the side road.
    for(const k of [-1,1]){
      block(1.18,1.78,k*5.9,.17,3.52,.17,steel);
      const m=basis.clone().multiply(new T.Matrix4().makeTranslation(1.18,2.99,k*5.9))
        .multiply(new T.Matrix4().makeRotationY(-.93));
      stamp(m.scale(new T.Vector3(3,1.5,.16)),white,closed,480);
      block(5,2.85,k*7,.18,5.6,.18,steel);
      block(5,5.52,k*5.5,.18,.18,3.2,steel);
      block(5,5.22,k*4.8,.51,.79,2.05,0x171c2f);
      for(let i=-1;i<=1;i++)block(5.28,5.22,k*4.8+i*.62,.12,.42,.42,i===1?0xff3434:0x394458);
    }
    // Leave the residential junctions quieter than the hotel taxi ranks.
    const residential=station===5856;
    for(let x=bus||delivery?39:17+station%9;x<length-12;x+=residential?57:22+station%11){
      const lane=(x%48<24?1:-1)*4.7;
      const taxi=!residential&&!delivery&&x%3!==0;
      block(x,.63,lane,4.6,.85,1.95,[0xb22636,0x14605a,0xe3d8bb,0x424a6a,0x4767ad][(x+station)%5]);
      block(x,1.28,lane,2.67,.63,1.72,0x17263a);
      block(x,1.62,lane,2.74,.13,1.78,white);
      if(taxi)block(x,1.8,lane,.35,.23,.82,amber);
      for(const k of [-1,1]){
        block(x-2.32,.79,lane+k*.62,.08,.23,.42,white);
        for(const end of [-1,1])block(x+end*1.5,.36,lane+k*.93,.71,.72,.2,0x131625);
      }
    }
    if(station===1304){
      // The sidewalks flank the closed lanes. Keep the zebra strips open.
      for(const k of [-1,1])for(let j=0;j<9;j++){
        const x=2.3+(j%5)*.84,z=k*(7.1+(j>4?.96:0)),y=.18+.1*Math.sin(j*4);
        block(x,y+.46,z,.33,.93,.38,0x141933);
        block(x,y+1.23,z,.44,.69,.56,[0x4af1ed,0xffc665,0x9e7ad7,0xf4536e][j%4]);
        block(x,y+1.78,z,.36,.42,.37,0xffc18c);
        block(x,y+1.97,z,.42,.19,.42,0x262139);
        if(j%2===0)block(x,y+2.03,z+k*.33,.09,.87,.09,k>0?0x45ffff:0xff5c98,[-1,0,0,0]);
      }
    }
    if(painted.has(station))return;
    painted.add(station);
    if(station===1304){
      // Two diagonal rows connect the four corners, on top of the banked
      // centreline. Stop just short of the perimeter crossings.
      for(const sign of [-1,1])for(let i=-12;i<=12;i++){
        if(sign<0&&Math.abs(i)<2)continue;
        const s=station+i*.66,f=track.sampleAt(s);
        const M=new T.Matrix4().makeBasis(f.right,f.up,f.tangent.negate())
          .setPosition(track.trackToWorld(s,sign*i*.66,.043))
          .multiply(new T.Matrix4().makeRotationY(sign*Math.PI/4));
        stamp(M.scale(new T.Vector3(.51,.022,3.55)),0xc2c7dc,undefined,480);
      }
    }
    if(station===1676){
      // Both approaches share the same reserved cross street. Keep columns
      // in the central reservation beyond the crash walls and zebra stripes.
      const f=track.sampleAt(station),axis=f.right.setY(0).normalize();
      const basis=new T.Matrix4().makeBasis(axis,up,axis.clone().cross(up)).setPosition(f.pos);
      const viaduct=(x:number,y:number,z:number,w:number,h:number,d:number,c:number)=>
        stamp(basis.clone().multiply(new T.Matrix4().makeTranslation(x,y,z))
          .scale(new T.Vector3(w,h,d)),c,undefined,780);
      viaduct(8,11.1,0,194,1.3,2.1,steel);
      viaduct(8,11.86,0,194,.24,2.24,0xb7c5d4);
      for(const k of [-1,1]){
        viaduct(8,11.22,k*1.07,194,.19,.14,0xff9745);
        viaduct(8,10.69,k*1.07,194,.13,.17,0x8cf4ff);
        for(const x of [24,51,78]){
          viaduct(k*x,5.28,0,1.5,10.56,1.34,0x647089);
          viaduct(k*x,10,0,3.5,1.25,5.2,0x414c68);
        }
      }
      for(let i=-5;i<=5;i++)viaduct(i*3.5,10.39,0,.24,.15,2.12,0xffebbe);
    }
    // Paint follows the bank and grade, independent of mirror direction.
    for(const offset of [-11,11]){
      const s=station+offset,{pos,right,up,tangent}=track.sampleAt(s);
      const frame=new T.Matrix4().makeBasis(right,up,tangent.negate()).setPosition(pos);
      const half=Math.floor(track.halfWidthAt(s)-1);
      for(let i=-half;i<=half;i++){
        stamp(frame.clone().multiply(new T.Matrix4().makeTranslation(i,.023,0))
          .scale(new T.Vector3(.51,.025,2.8)),0xb9bdc3,undefined,265);
      }
    }
  }
  // Open footbridges between the shopping blocks. Glass lift towers at
  // both landings keep the pavements continuous under the span.
  for(const [s,name] of [[1127,2],[1724,4],[5176,6],[12044,10]]){
    const f=track.sampleAt(s),w=track.wallAt(s)+2.85;
    const axis=f.right.setY(0).normalize();
    const M=new T.Matrix4().makeBasis(axis,up,axis.clone().cross(up)).setPosition(f.pos);
    const piece=(x:number,y:number,z:number,a:number,b:number,d:number,c:number,t?:Tile)=>
      stamp(M.clone().multiply(new T.Matrix4().makeTranslation(x,y,z)).scale(new T.Vector3(a,b,d)),c,t,480);
    piece(0,9.55,0,w*2,.63,3.33,steel);
    for(const side of [-1,1]){
      const x=w*side;
      piece(x,5.5,0,2.58,14,3.84,0x243748);
      for(let j=0;j<6;j++)piece(x,1+j*1.94,1.94,2.18,1.8,.12,j===0?0x8c9eac:0x508394);
      piece(x,12.61,0,3,.31,4.2,0xffe0aa);
      piece(0,9.61,side*1.7,w*2,.16,.14,0xffc478);
      piece(0,11.18,side*1.53,w*2,.12,.15,0xb2c2c9);
      piece(0,10.46,side*1.53,w*2,.09,.09,0x8193a8);
      for(let i=-w;i<=w;i+=1.4)piece(i,10.48,side*1.52,.085,1.33,.1,steel);
    }
    piece(0,9.72,1.86,6,2,.18,white,[1920,64+name*48,128,48]);
    for(let j=-w+2;j<w-1;j+=1.83){
      const z=.48*Math.cos(j*17);
      piece(j,10.3,z,.38,.87,.38,0x192641);
      piece(j,11.04,z,.51,.71,.39,Math.sin(j)>0?0xd39154:0x6088b1);
      piece(j,11.6,z,.34,.39,.36,0xffc49b);
      piece(j,11.79,z,.37,.16,.39,0x241e30);
    }
  }
  for(const turn of streetTurns){
    const {s,side,length,entry,name}=turn;
    const base=track.trackToWorld(s,side*track.wallAt(s),.18);
    const axis=track.sampleAt(entry).tangent.setY(0).normalize();
    // Start the full-width extension past the curved pavement. The
    // existing apron fills the wedge between the tangent and the corner.
    const start=base.clone().addScaledVector(axis,12);
    street(start,axis,length,undefined,s,side);
    for(let d=-15;d<=15;d+=5)reserve(track.trackToWorld(s+d,side*(track.wallAt(s+d)+6)),9);
    for(let d=-14;d<=14;d+=2){
      const at=s+d,f=track.sampleAt(at);
      const frame=new T.Matrix4().makeBasis(f.right,f.up,f.tangent.negate())
        .setPosition(track.trackToWorld(at,side*(track.wallAt(at)+.52),.21));
      function part(y:number,w:number,h:number,l:number,c:number,t?:Tile){
        stamp(frame.clone().multiply(new T.Matrix4().makeTranslation(0,y,0)).scale(new T.Vector3(w,h,l)),c,t,480);
      }
      part(.71,.87,1.43,2.04,d%4?0xff5529:white);
      part(1.5,.57,.13,1.88,0xffd484);
      if(d%6===0)part(1.76,.27,.37,.27,amber,beacon);
    }
    const basis=new T.Matrix4().makeBasis(axis,up,axis.clone().cross(up)).setPosition(start);
    function avenue(x:number,y:number,z:number,w:number,h:number,d:number,c:number,t?:Tile){
      stamp(basis.clone().multiply(new T.Matrix4().makeTranslation(x,y,z)).scale(new T.Vector3(w,h,d)),c,t,480);
    }
    for(let k=-6;k<=6;k++)avenue(3,.04,k,3.8,.05,.5,white);
    for(const k of [-1,1]){
      avenue(6,2.85,k*7,.2,5.7,.2,steel);
      avenue(6,5.62,k*5,.23,.23,4.3,steel);
      avenue(6,5.38,k*4,.48,1.14,3.1,0x101628);
      for(let i=-1;i<=1;i++)avenue(5.73,5.38,k*4+i,.1,.62,.61,i===1?0xff3823:0x384057);
      avenue(5,3,k*7,.21,6,.21,steel);
      const plate=basis.clone().multiply(new T.Matrix4().makeTranslation(5,3,k*7))
        .multiply(new T.Matrix4().makeRotationY(-Math.PI/2));
      stamp(plate.scale(new T.Vector3(3.4,1.7,.24)),white,closed,480);
      // Sidewalk and centre markings lead to the next block.
      for(let i=13;i<length-6;i+=8)avenue(i,.03,k*3.1,3.6,.04,.12,white);
    }
    signal(s-41,side,name);
    for(const delta of [-34,38]){
      for(let x=-Math.floor(track.halfWidthAt(s+delta)-1);x<=track.halfWidthAt(s+delta)-1;x++){
        const at=s+delta,f=track.sampleAt(at);
        const m=new T.Matrix4().makeBasis(f.right,f.up,f.tangent.negate()).setPosition(track.trackToWorld(at,x,.035));
        stamp(m.scale(new T.Vector3(.51,.026,3.5)),0xc3c6c8,undefined,265);
      }
    }
  }
  for(const [s,side,end] of streets){
    const wall=track.wallAt(s);
    const axis=track.sampleAt(s).right.setY(0).normalize().multiplyScalar(side);
    const base=track.trackToWorld(s,side*wall,.24);
    street(base,axis,end-wall,s,s,side);
    if(side===-1){
      // Use the far kerb if the near signal would mask a checkpoint.
      const conflict=track.course.checkpoints!.some(f=>Math.abs(f*track.totalLength-(s-15))<25);
      signal(conflict?s+15:s-15,side,[...new Set(streets.map(([at])=>Number(at)))].indexOf(s));
    }
    if(s===992&&side===1||s>=12142||side===-1&&s>=1304&&s<=1782)continue;
    // Continue behind the corner buildings instead of ending over the water.
    const across=axis.clone().cross(up);
    const far=base.clone().addScaledVector(axis,end-wall).addScaledVector(across,-38);
    far.y-=.04;
    street(far,across,76);
  }
  // Parallel service street behind the neon strip links three blocks.
  street(new T.Vector3(-25,9.21,-1289),new T.Vector3(1,0,0),488);
}
