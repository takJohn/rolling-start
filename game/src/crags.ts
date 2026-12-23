import { seatingClearance } from './terraces';
import * as T from 'three';
import type { SpeedwayTrack } from './track';

// Layered, fractured schist. The same tile wraps the pillars, talus and cap
// rocks. Breaks in the strata have a sun-facing lip and a dark recessed edge.
export function schist(c:CanvasRenderingContext2D,rand:()=>number){
  c.fillStyle='#bcb9b4';c.fillRect(0,0,512,512);
  // Plates of slate with pale broken lips. Repeat across both tile edges
  // so the large fissures stay continuous along the cuttings.
  let seed=6422;
  const noise=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<315;i++){
    const x=noise()*512,y=noise()*512,w=24+noise()*135,h=8+noise()*41;
    const drift=(noise()-.7)*w*.38,step=h*noise()*.65;
    const shade=['#666a7990','#8b7973a0','#e4c69996','#dce5dfaa','#4d54637c'][i%5];
    for(const u of [x,x-512])for(const v of [y,y-512,y+512]){
      if(u+w+12<0||v+h+45<0||v>570)continue;
      c.beginPath();c.moveTo(u,v);
      c.lineTo(u+w*.38,v+drift*.38-step);
      c.lineTo(u+w*.47,v+drift*.47);
      c.lineTo(u+w,v+drift);c.lineTo(u+w*.77,v+drift+h);
      c.lineTo(u+w*.18,v+h*.86);c.closePath();
      c.fillStyle=shade;c.fill();
      c.lineWidth=1.4;c.strokeStyle='#45445064';c.stroke();
      c.beginPath();c.moveTo(u,v);c.lineTo(u+w*.38,v+drift*.38-step);
      c.lineTo(u+w*.47,v+drift*.47);c.lineTo(u+w,v+drift);
      c.lineWidth=2.5;c.strokeStyle='#fff1cc8f';c.stroke();
    }
  }
  for(let scale=64;scale>=1;scale/=2){
    for(let i=0;i<450000/(scale*scale);i++){
      const x=rand()*512,y=rand()*512;
      c.fillStyle=rand()>.5?'#21243b1f':'#fff4de20';
      c.fillRect(x,y,scale*2.7,scale*.74);
    }
  }
  for(let i=0;i<155;i++){
    const a=i%5===0?1.15+rand()*.5:-.22+rand()*.18;
    const n=5+Math.floor(26*rand());
    c.save();c.translate(rand()*512,rand()*512);c.rotate(a);
    c.beginPath();c.moveTo(0,0);let x=0;
    let y=0;
    for(let j=1;j<n;j++){
      y+=(rand()-.5)*(j%5===0?18:4);
      x=j*6;c.lineTo(x,y);
    }
    c.strokeStyle='#1d20242e';c.lineWidth=6;c.stroke();
    c.strokeStyle='#1f1b2077';c.lineWidth=1.8;c.stroke();
    c.beginPath();c.moveTo(x*.67,y-4);c.lineTo(x,y-2);
    c.strokeStyle='#ffeed69a';c.lineWidth=1.7;c.stroke();
    c.restore();
  }
}

export function crags(track:SpeedwayTrack,map:T.Texture,rand:()=>number){
  const mat=new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide,flatShading:true});
  const pos:number[]=[],uv:number[]=[],colors:number[]=[];
  const normal=new T.Vector3(),edge=new T.Vector3(),tone=new T.Color();
  function face(a:T.Vector3,b:T.Vector3,c:T.Vector3,shade:number,cap=false){
    normal.subVectors(b,a).cross(edge.subVectors(c,a)).normalize();
    const x=Math.abs(normal.x)>Math.abs(normal.z);
    const level=Math.abs(normal.y)>Math.max(Math.abs(normal.x),Math.abs(normal.z));
    const turf=cap && normal.y>.77 && rand()<.68;
    const lichen=cap||normal.y>.83;
    const tint=Math.sin(a.x*.16+a.z*.25+a.y*.14);
    tone.setHex(turf?0xb5ba68:lichen?0xe3d99e:shade<.55?0x8895a7:tint>.2?0xffdac0:0xd7e2f1)
      .multiplyScalar(shade*(.85+rand()*.25)*(.85+.25*normal.y));
    for(const v of [a,b,c]){
      pos.push(v.x,v.y,v.z);
      const axis=level||!x?v.x:v.z;
      uv.push(axis/10,(level?v.z:v.y+.16*v.x+.09*v.z)/8);
      const strata=1.08+.16*Math.sin(.72*v.y+.12*v.x+.035*v.z)+.07*Math.sin(v.y*2.7-axis*.3);
      const moss=lichen?.24+.18*Math.sin(v.x*.55+v.z*.42):0;
      colors.push(tone.r*strata*(1-.55*moss),tone.g*strata,tone.b*strata*(1-moss));
    }
  }
  function bluff(p:T.Vector3,w:number,h:number,d:number,yaw:number){
    const cos=Math.cos(yaw),sin=Math.sin(yaw);
    const n=7,base=rand()*2;
    const corners=Array.from({length:n},(_,j)=>{
      const a=base+j*2*Math.PI/n;
      return [Math.cos(a)*(.68+.35*rand()),Math.sin(a)*(.66+.39*rand())];
    });
    let prev:T.Vector3[]=[];
    const lean=(rand()-.5)*.58;
    // Vary the split, pitch and crown of every crag. A recessed seam
    // and a broken mossy lip catch the low sun above the dark foot.
    const split=.43+.2*Math.sin(p.x*.213+p.z*.09);
    const pitch=.20*Math.sin(p.x*.08+p.z*.05);
    const rake=.24*Math.sin(p.z*.19-p.x*.13);
    for(const [y,r,light] of [[-.44,1.12,.48],[split,1.03,.86],[split+.05,.83,.95],
      [split+.12,.9,.78],[.84,.71,1.02],[1,.35+pitch*.7,1.19]]){
      const ring=corners.map(([a,b])=>{
        const fault=Math.sin(4*a+6*b+base);
        const ledge=r+.13*Math.sin(4*a+6*b+y*8);
        // Joints change depth along the face. Ease them out at one end
        // instead of tracing a uniform groove around the whole outcrop.
        const joint=y>0&&y<.8?.5+.5*Math.cos(4*a-3*b+base):0;
        const reach=ledge+(1-r)*joint;
        const x=(a*reach+lean*y)*w,z=(b*reach+pitch*y)*d;
        const rise=y+(pitch*a+rake*b)*(.5+y*.5)+fault*.085+.095*joint;
        return new T.Vector3(p.x+x*cos+z*sin,p.y+h*rise,p.z+z*cos-x*sin);
      });
      for(let j=0;j<n&&prev.length;j++){
        const k=(j+1)%n;
        face(prev[j],ring[j],ring[k],light);
        face(prev[j],ring[k],prev[k],light);
      }
      prev=ring;
    }
    for(let j=2;j<n;j++)face(prev[0],prev[j],prev[j-1],1.08,true);
  }
  function flush(){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,mat);mesh.name='Schist outcrop';
    track.group.add(mesh);pos.length=uv.length=colors.length=0;
  }
  // Place the split faces along the cuttings, with smaller fallen slabs
  // at their feet. Leave the outside of the loch gallery completely open.
  for(const [start,end,side,peak] of [[235,420,-1,18],[330,745,1,19],[624,823,-1,22],
    [1310,1595,1,37],[1610,1805,-1,21],[1840,1960,1,12],[1940,2015,-1,14],[2060,2160,1,19],[2195,2320,-1,16]]){
    for(let s=start;s<end;s+=6+rand()*6){
      const f=track.sampleAt(s),yaw=Math.atan2(-f.tangent.x,-f.tangent.z);
      if(seatingClearance(s,side))continue;
      const outer=track.trackToWorld(s,side*16);
      const weight=Math.sin(Math.PI*(s-start)/(end-start));
      // Alternate outcrops and low shelves through the keep sweep.
      const cut=T.MathUtils.smoothstep(s,530,605)*(1-T.MathUtils.smoothstep(s,790,855));
      const shelf=T.MathUtils.smoothstep(Math.sin(.103*s+side*2)+.37*Math.sin(.22*s),-.35,.26);
      for(let layer=0;layer<3;layer++){
        const width=[10,5,1.9][layer]*(.75+.3*rand());
        const offset=[36,27,21][layer]+rand()*3;
        const base=track.trackToWorld(s+rand()*5,side*offset);
        base.y=outer.y-[5,3,1.6][layer];
        const height=(.48+weight*.55)*peak*(.82+rand()*.45)*[1,.53,.17][layer];
        const rise=height*(1-cut*(.14+.54*shelf)*[1,.86,.26][layer]);
        bluff(base,width,rise,width*(.85+.37*rand()),yaw+(rand()-.5)*.58);
      }
    }
    flush();
  }
  // Low skerries and the stepped foundation of the offshore signal tower.
  for(let i=0;i<17;i++){
    const a=i*2*Math.PI/17;
    bluff(new T.Vector3(673+22*Math.cos(a),-22,314+19*Math.sin(a)),
      9+rand()*6,15+rand()*12,12,-a);
  }
  bluff(new T.Vector3(673,-22,314),29,30,25,.18);
  for(let i=0;i<12;i++){
    bluff(new T.Vector3(628+rand()*30,-24,372+rand()*11),5,5+rand()*6,6,rand());
  }
  flush();
  // A broken crown of rock below the keep, visible all the way round the sweep.
  for(let i=0;i<42;i++){
    const a=i*Math.PI/21;
    bluff(new T.Vector3(269+55*Math.cos(a),18,-350+55*Math.sin(a)),9,26+rand()*6,10,-a);
  }
  flush();
}
