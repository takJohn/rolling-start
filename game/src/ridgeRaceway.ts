import { paintRidgePanel } from './ridgeLogo';
import {brands,wordmark} from './sponsors';
import * as T from 'three';
import { AI_LIVERIES, PLAYER_LIVERY } from './carMesh';
import type { CanyonKit } from './freight';
import type { SpeedwayTrack } from './track';

const V=T.Vector3;
const red=0xe92a21, gold=0xffc52e, cream=0xfff4db, navy=0x17283c;

// One atlas for the garage fascia and the hand-painted supporter banners.
export function raceway(track:SpeedwayTrack,{root,texture,beam,box}:CanyonKit){
  const teams=AI_LIVERIES.slice(0,23);
  teams.splice(14,0,PLAYER_LIVERY);
  const fans=[
    [`GO ${PLAYER_LIVERY.number}!`,PLAYER_LIVERY.primary,PLAYER_LIVERY.secondary],['RIDE THE RIDGE','#103c77','#6ce9fa'],
    [`${PLAYER_LIVERY.sponsor} ${PLAYER_LIVERY.number}`,PLAYER_LIVERY.accent,PLAYER_LIVERY.secondary],['FULL THROTTLE','#a72819','#fff2cb'],
    ['CANYON CREW','#006d70','#ffd01c'],[`${PLAYER_LIVERY.number} ALL THE WAY`,PLAYER_LIVERY.primary,PLAYER_LIVERY.secondary]
  ];
  const art=texture(1536,768,c=>{
    c.scale(.75,.75);
    c.textAlign='center';c.textBaseline='middle';
    for(let i=0;i<teams.length+fans.length;i++){
      c.save();c.translate(i%4*512,Math.floor(i/4)*128);
      const team=teams[i];
      const [label,colour,trim]=team?[team.sponsor,team.primary,team.secondary]:fans[i-teams.length];
      c.fillStyle=colour;c.fillRect(0,0,512,128);
      if(team?.sponsor==='REDLINE'){
        c.fillStyle=brands.REDLINE.ground;c.fillRect(0,18,512,92);
      }
      c.fillStyle=trim;c.fillRect(0,7,512,11);c.fillRect(0,110,512,11);
      if(team){
        const redline=team.sponsor==='REDLINE';
        c.fillStyle=redline?team.accent:'#112236';
        c.beginPath();c.moveTo(redline?0:14,0);c.lineTo(157,0);
        c.lineTo(116,128);c.lineTo(0,128);c.fill();
        // Centre the visible digits along the sloping midpoint of the navy panel.
        // Shear upright type so the lower right corner keeps its clearance.
        c.save();
        c.font='900 100px Arial';c.textAlign='left';c.textBaseline='alphabetic';
        const m=c.measureText(team.number);
        const width=m.actualBoundingBoxLeft+m.actualBoundingBoxRight;
        const height=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
        c.translate(71.75,64);
        c.transform(1,0,-27.5/128,1,0,0);
        c.scale(Math.min(88/width,70/height),70/height);
        c.fillStyle='#fffcef';
        c.fillText(team.number,m.actualBoundingBoxLeft-width/2,m.actualBoundingBoxAscent-height/2);
        c.restore();
        wordmark(c,team.sponsor,322,64,330,84);
        c.restore();continue;
      }
      const x=254,w=462;
      c.font='italic 1000 86px Arial';c.lineWidth=10;c.lineJoin='round';
      c.strokeStyle='#10192d';c.strokeText(label,x,68,w);
      c.fillStyle='#fffdee';c.fillText(label,x,66,w);
      c.restore();
    }
  });
  const xyz:number[]=[],uv:number[]=[],indices:number[]=[];
  function panel(id:number,p:T.Vector3,axis:T.Vector3,height:number){
    const base=xyz.length/3;
    for(const [x,y] of [[0,0],[1,0],[1,1],[0,1]]){
      const q=p.clone().addScaledVector(axis,x-.5);
      xyz.push(q.x,q.y+height*(y-.5),q.z);
      uv.push((id%4*512+5+502*x)/2048,1-(Math.floor(id/4)*128+4+120*(1-y))/1024);
    }
    indices.push(base,base+1,base+2,base,base+2,base+3);
  }
  teams.forEach((_,i)=>panel(i,new V(17.42,152.29,-120+10*i),new V(0,0,8.96),.94));
  for(const [i,z] of [-103,-63,-24,16,56,96].entries()){
    box(new V(-19.35,148.18,z),.28,1.53,13.72,navy);
    panel(24+i,new V(-19.18,148.18,z),new V(0,0,-13.6),1.48);
  }
  for(const [i,x] of [-203,-183].entries()){
    box(new V(x,22.15,747.89),13.94,1.91,.38,navy);
    panel(28+i,new V(x,22.15,747.68),new V(-13.8,0,0),1.85);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  const coords=new T.Float32BufferAttribute(uv,2);
  g.setAttribute('uv',coords);g.setIndex(indices);
  const graphics=new T.Mesh(g,new T.MeshBasicMaterial({map:art,side:T.DoubleSide}));
  graphics.name='Garage teams and fan banners';root.add(graphics);

  // Double-legged timing pylon beyond the pit exit. The front faces the
  // grid and the inset readout changes only at a lap or session boundary.
  const p=(x:number,h:number,d=0)=>new V(23+x,146+h,-140+d);
  box(p(0,-1),11,6,6,0x928476);
  for(const side of [-1,1]){
    box(p(side*3,9),1.35,15,2.8,navy);
    box(p(side*3,9,1.45),.48,15,.18,red);
    for(let h=2;h<14;h+=4)beam(p(side*3,h),p(-side*3,h+4),.36,cream);
    box(p(side*5.36,21.6),.8,14,3,red);
    box(p(side*5.36,22,1.56),.26,11,.18,gold);
  }
  box(p(0,21),10.1,12.5,2.8,navy);
  for(const y of [14.8,27.2]){
    box(p(0,y),12.35,.69,3.65,cream);
    box(p(0,y+.46),11.7,.27,3.36,red);
  }
  for(let i=0;i<3;i++)box(p(0,28+i*.65),9-i*2,.65,2.45,i===1?gold:red);
  const count=track.course.laps+1;
  const digits=texture(256,count*256,c=>{
    c.scale(2/3,2/3);
    c.textAlign='center';c.textBaseline='middle';
    for(let i=1;i<count;i++){
      c.save();c.translate(0,i*384);
      c.fillStyle='#0f1e30';c.fillRect(0,0,384,384);
      c.fillStyle=i===count-1?'#da271c':'#016b83';c.fillRect(0,8,384,92);
      c.fillStyle='#fff5da';c.font='italic 1000 77px Arial';
      c.fillText(i===count-1?'FINAL LAP':'LAP',192,58,352);
      c.fillStyle='#ffd331';c.font='italic 1000 244px Arial';
      c.fillText(String(i),184,234,335);
      for(let j=0;j<count-1;j++){
        c.fillStyle=j<i?'#ffca27':'#364058';
        c.fillRect(16+j*352/(count-1),353,352/(count-1)-6,16);
      }
      c.restore();
    }
  });
  // Row zero is the idle display. The four live lap cells stay intact.
  paintRidgePanel(digits,'roundel',256);
  digits.repeat.y=1/count;
  const tower=new T.Mesh(new T.PlaneGeometry(9.78,11.2),new T.MeshBasicMaterial({map:digits}));
  tower.position.copy(p(0,21,1.46));tower.name='Mesa lap tower';root.add(tower);
  digits.offset.y=(count-1)/count;
  const previous=track.onMirror;
  track.onMirror=()=>{
    previous?.();
    digits.repeat.x=track.direction;
    // Reverse each atlas cell independently so the teams stay in their bays.
    for(let i=0;i<coords.count;i++)coords.setX(i,uv[2*(track.direction<0?i^1:i)]);
    coords.needsUpdate=true;
  };
  return {
    teams,
    update(lap:number){
      const row=lap>=1&&lap<count?lap:0;
      digits.offset.y=(count-1-row)/count;
    }
  };
}

// One ten-sided shell per stack. Bake the individual rubber shoulders,
// grooves and chalk bands together instead of drawing nested cylinders.
export function tyreWalls({root,texture}:CanyonKit){
  const tiles=new Map<string,{band:number,rows:number}>();
  const xyz:number[]=[],uv:number[]=[],indices:number[]=[];
  function add(p:T.Vector3,band:number,r=.53,rows=3){
    const key=band+'-'+rows;
    if(!tiles.has(key))tiles.set(key,{band,rows});
    const tile=Array.from(tiles.keys()).indexOf(key);
    const u=(tile%8)*128,v=Math.floor(tile/8)*256;
    const h=rows*.46;
    function vertex(x:number,y:number,z:number,s:number,t:number){
      xyz.push(p.x+x,p.y+y,p.z+z);
      uv.push((u+s)/1024,1-(v+t)/1024);
    }
    const centre=xyz.length/3;
    vertex(0,h,0,64,54);
    for(let j=0;j<=10;j++){
      const angle=j*Math.PI/5,x=Math.sin(angle),z=Math.cos(angle);
      const i=xyz.length/3;
      vertex(x*r,0,z*r,4+j*12,252);
      vertex(x*r,h,z*r,4+j*12,111);
      vertex(x*r,h,z*r,64+x*48,54+z*48);
      if(j<10)indices.push(i,i+3,i+1,i+1,i+3,i+4,centre,i+2,i+5);
    }
  }
  function finish(){
    const map=texture(768,768,c=>{
      c.scale(.75,.75);
      let i=0;
      for(const {band,rows} of tiles.values()){
        c.save();c.translate(i%8*128,Math.floor(i/8)*256);i++;
        c.fillStyle='#12151b';c.fillRect(0,0,128,256);
        const ring=(r:number,colour:string)=>{
          c.fillStyle=colour;c.beginPath();c.arc(64,54,r,0,Math.PI*2);c.fill();
        };
        ring(49,'#30333a');ring(41,'#20232b');ring(30,'#454751');ring(27,'#080910');
        const height=141/rows;
        for(let k=0;k<rows;k++){
          const y=111+k*height;
          c.fillStyle='#292b32';c.fillRect(0,y+2,128,height-5);
          c.fillStyle='#484951';c.fillRect(0,y+3,128,3);
          c.fillStyle=k?'#383a43':'#'+band.toString(16).padStart(6,'0');
          c.fillRect(0,y+height*.29,128,height*.39);
          c.fillStyle='#10121c';c.fillRect(0,y+height*.78,128,2);
        }
        c.restore();
      }
    });
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(indices);g.computeVertexNormals();
    const rubber=new T.Mesh(g,new T.MeshLambertMaterial({map}));
    rubber.name='Pit and corner tyre stacks';root.add(rubber);
  }
  return {add,finish};
}
