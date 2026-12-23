import * as T from 'three';
import { paintCasino, V, paint, type Art } from './bayArt';
import type { Stamp } from './coastWater';

// Anchored broadside between the downhill esses and the return span.
export function bayLiner(root:T.Group,{block,quad,beam}:Art,stamp:Stamp,labels:T.Mesh[]){
  const yaw=-.47,cs=Math.cos(yaw),sn=Math.sin(yaw);
  const P=(x:number,y:number,z=0)=>new V(489+x*cs+z*sn,y,253+z*cs-x*sn);
  const navy=0x102449,cream=0xfff4de,glass=0x153d59,red=0xc9153f,gold=0xffb329;
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,color:number)=>
    block(P(x,y,z),w,h,d,color,yaw);
  // One repeating sheet for teak, painted steel and glazing. Gutters
  // separate the three bands when the liner is seen across the whole bay.
  const finish=paint(1024,512,c=>{
    c.fillStyle='#ebeaec';c.fillRect(0,0,1024,512);
    for(let i=0;i<32;i++){
      const y=i*8;
      c.fillStyle=['#fff6dd','#efdccc','#f9ecde','#ffeeda','#eddfcf'][i%5];
      c.fillRect(0,y,1024,8);
      c.fillStyle='#a58b77';c.fillRect(0,y,1024,1);
      for(let x=(57*i)%128;x<1024;x+=128)c.fillRect(x,y,1,8);
    }
    for(let y=268;y<408;y+=36){
      for(let x=0;x<1024;x+=128){
        const u=x+((y-268)/36%2)*64;
        c.fillStyle='#979eb3';c.fillRect(u,y,2,36);
        c.fillStyle='#ffffff';c.fillRect(u+2,y,2,36);
      }
      c.fillStyle='#acb5bf';c.fillRect(0,y,1024,2);
      c.fillStyle='#ffffff';c.fillRect(0,y+2,1024,1);
    }
    c.fillStyle='#606676';c.fillRect(0,416,1024,96);
    for(let i=0;i<8;i++){
      const x=128*i;
      c.fillStyle='#f6fbff';c.fillRect(x+4,421,120,85);
      c.fillStyle='#a9bed2';c.fillRect(x+4,421,120,19);
      c.fillStyle='#c1c1d1';c.fillRect(x+7,430,i%3===1?37:14,76);
      c.fillStyle='#4c5060';c.fillRect(x+62,420,5,88);
      c.fillStyle='#fff';c.fillRect(x+69,421,2,86);
    }
  });
  finish.name='Liner finishes';
  finish.userData.cellSize=1024; // Keep the full hull and cabin sheet in one draw.
  // Raked bow, reverse transom, red waterline and gold sheer strake.
  const ribs=[[-104,16,14],[-91,20,14],[-74,21,14],[52,21,14],[76,18,15],[97,11,17],[119,0,20]];
  function hull(i:number,h:number,side:number){
    const [x,w,y]=ribs[i];
    return P(x-(1-h)*Math.max(0,x-63)*.38,h*y,side*w*(.81+.19*h));
  }
  for(let i=1;i<ribs.length;i++){
    const [x,w]=ribs[i-1],[u,v]=ribs[i];
    const deck=(s:number,z:number)=>[s/64,.75+z/94];
    quad(hull(i-1,1,-1),hull(i,1,-1),hull(i,1,1),hull(i-1,1,1),0xc58b62,finish,
      [...deck(x,-w),...deck(u,-v),...deck(u,v),...deck(x,w)]);
    for(const side of [-1,1]){
      for(const [a,b,c] of [[-.21,.16,red],[.16,.82,navy],[.82,.88,gold],[.88,.96,navy],[.96,1,cream]])
        quad(hull(i-1,a,side),hull(i,a,side),hull(i,b,side),hull(i-1,b,side),c,finish,
          [x/48,.26+.21*a,u/48,.26+.21*a,u/48,.26+.21*b,x/48,.26+.21*b]);
      const rail=(j:number)=>hull(j,1,side).add(new V(0,1.42,0));
      beam(rail(i-1),rail(i),.27,cream);
      const n=Math.ceil((ribs[i][0]-ribs[i-1][0])/4);
      for(let k=0;k<n;k++){
        const post=hull(i-1,1,side).lerp(hull(i,1,side),k/n);
        beam(post,post.clone().add(new V(0,1.42,0)),.12,cream);
        if(i<6){
          const light=(u:number,h:number)=>hull(i-1,h,side*1.008).lerp(hull(i,h,side*1.008),(k+u)/n);
          quad(light(.23,.52),light(.63,.52),light(.63,.62),light(.23,.62),k%4?0xffca63:0x5897b3);
        }
      }
    }
  }
  quad(hull(0,-.21,1),hull(0,-.21,-1),hull(0,1,-1),hull(0,1,1),navy);
  for(let x=-96;x<=108;x+=7)stamp(P(x,0),16,x<72?20:10,9,1);
  for(let x=-82;x<60;x+=8)stamp(P(x,0),12,17,8,3);
  // Recessed balcony rows, sunlit cabin interiors and cantilevered decks.
  for(let j=0;j<8;j++){
    const y=14+4.5*j,a=-99+5*j,b=73-j*2.4,w=19-.62*j;
    box((a+b)/2,y+1.95,0,b-a,4,2*w,glass);
    box((a+b)/2,y+4.13,0,b-a+3,.88,2*w+2.5,cream);
    for(const side of [-1,1]){
      const z=w*side;
      beam(P(a,y+.46,z+side),P(b,y+.46,z+side),.39,cream,.62);
      for(let x=a+1;x<b-3;x+=4.8){
        const cabin=(x:number,h:number)=>P(x,y+h,z+side*.1);
        const warm=Math.sin(x*2+j*19)>.04;
        const u=((Math.round((x-a-1)/4.8)+j)%8)/8;
        quad(cabin(x,.83),cabin(x+3.72,.83),cabin(x+3.72,3.5),cabin(x,3.5),warm?0xffcf82:0x60a0ba,
          finish,[u,.009,u+.125,.009,u+.125,.183,u,.183]);
        beam(cabin(x-.18,.58),cabin(x-.18,3.86),.39,cream);
      }
      if(j===2||j===6)beam(P(a,y+4.32,z+side*1.32),P(b,y+4.32,z+side*1.32),.36,j===2?0xff3841:0xffc24a,.33,true);
      if(j===1)for(let k=0;k<10;k++){
        const x=-78+14*k;
        box(x,19.6,z+side*2,11,2.6,3.9,0xff5b0c);
        box(x,21.14,z+side*2,8.6,.83,3.3,cream);
        for(const dx of [-4,4])beam(P(x+dx,20,z+side*3),P(x+dx,23,z+side),.35,navy);
      }
      beam(P(a-1,y,z),P(a+4,y+4.5,z),.95,cream);
      beam(P(b+1,y,z),P(b-2,y+4.5,z),1,cream);
    }
  }
  // Wheelhouse, shaded sun deck, twin fluted funnels and satellite domes.
  box(57,45,0,13,4.3,39,navy);
  box(57,47.47,0,15,.78,41,cream);
  for(let z=-18;z<=18;z+=3)box(63.6,45,z,.43,4,.3,cream);
  for(const x of [-56,-33]){
    box(x,52,0,18,4,21,cream);
    for(const [y,h,col] of [[57,7,red],[61,1.2,gold],[63,3,navy]])
      block(P(x-(y-57)*.22,y),7.35,h,7.25,col,yaw,'drum');
    for(const s of [-1,1])box(x,57,s*7.26,7,.86,.2,cream);
  }
  for(const side of [-1,1]){
    block(P(40,53,side*9),3.6,3.7,3.6,cream,0,'rock');
    beam(P(54,48,side*8),P(51,61),.85,cream);
    for(let j=0;j<3;j++){
      const p=P([-92,51,103][j],[21,62,22][j],side*2);
      beam(p,p.clone().setY(p.y+1.1),.87,side<0?0xff2848:0x25ffae,.87,true);
    }
  }
  beam(P(-92,14),P(-92,22),.6,cream);
  beam(P(103,17),P(103,23),.6,cream);
  beam(P(51,50),P(51,72),.51,navy);
  const radar=new T.Mesh(new T.BoxGeometry(11,1.4,.93),new T.MeshLambertMaterial({color:cream}));
  radar.position.copy(P(51,67));root.add(radar);
  // Double-faced sign. Reverse the lettering independently on mirror races.
  const marquee=paint(1024,192,c=>paintCasino(c,192,83/15.56));
  const signMaterial=new T.MeshBasicMaterial({map:marquee,side:T.DoubleSide});
  for(const side of [-1,1]){
    const sign=new T.Mesh(new T.PlaneGeometry(83,15.56),signMaterial);
    sign.name='Casino liner marquee';
    sign.position.copy(P(-6,56,side*14.75));
    sign.rotation.y=yaw+(side<0?Math.PI:0);
    root.add(sign);labels.push(sign);
    for(let x=-44;x<=34;x+=13)box(x,50,side*14,.67,8,.7,navy);
  }
  const bulbs=new T.InstancedMesh(new T.SphereGeometry(.48,5,3),new T.MeshBasicMaterial(),88);
  const mat=new T.Matrix4(),amber=new T.Color(0xffa225),ivory=new T.Color(0xfffcca);
  for(let i=0;i<88;i++){
    const j=i%44;
    bulbs.setMatrixAt(i,mat.makeTranslation(P(-47+j*1.91,64.18,i<44?-14.75:14.75)));
    bulbs.setColorAt(i,amber);
  }
  root.add(bulbs);
  let previous=-1;
  return (t:number)=>{
    radar.rotation.y=t*2.1;
    const phase=Math.floor(t*9)%6;
    if(previous===phase)return;
    previous=phase;
    for(let i=0;i<88;i++)bulbs.setColorAt(i,(i%44+phase)%6<2?ivory:amber);
    bulbs.instanceColor!.needsUpdate=true;
  };
}
