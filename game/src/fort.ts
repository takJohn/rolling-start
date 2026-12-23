import { chevron } from './turnSigns';
import { paints } from './courseMarks';
import { cairnLogo, crestAspect } from './cairnLogo';
import { wildlife } from './wildlife';
import * as T from 'three';
import type { SpeedwayTrack } from './track';
import { highlands, paint } from './highlands';
import { sponsorBoard } from './sponsors';
import { seatingClearance, terraces } from './terraces';

const V=T.Vector3;
const cube=new T.BoxGeometry();


// Bake static details into one indexed draw per material and landmark.
class Batch {
  private pos:number[]=[];
  private uv:number[]=[];
  private colors:number[]=[];
  private faces:number[]=[];
  constructor(private parent:T.Group,private mat:T.Material,private masonry=false){}
  add(shape:T.BufferGeometry,x:number,y:number,z:number,w:number,h:number,d:number,color:number,yaw=0,tilt=0) {
    const base=this.pos.length/3;
    const {position,normal,uv}=shape.attributes;
    const v=new V(),scale=new V(w,h,d),tone=new T.Color(color);
    const q=new T.Quaternion().setFromEuler(new T.Euler(tilt,yaw,0,'YXZ'));
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).multiply(scale);
      if(this.masonry) {
        const nx=Math.abs(normal.getX(i)),ny=Math.abs(normal.getY(i));
        // Use the full circumference for round walls. A box projection
        // changes axes halfway across a curved face and smears the blocks.
        if(shape instanceof T.CylinderGeometry && ny<.7){
          const repeats=Math.round(w*shape.parameters.radiusTop*Math.PI/5);
          this.uv.push(uv.getX(i)*repeats,v.y/10);
        }else this.uv.push((nx>.7?v.z:v.x)/10,(ny>.7?v.z:v.y)/10);
      } else this.uv.push(uv.getX(i),uv.getY(i));
      v.applyQuaternion(q);
      this.pos.push(v.x+x,v.y+y,v.z+z);const light=this.masonry && h>2 ? .72+.28*T.MathUtils.smoothstep(v.y/h,-.5,-.12) : 1;
      this.colors.push(tone.r*light,tone.g*light,tone.b*light);
    }
    const idx=shape.index;
    for(let i=0;i<(idx?.count??position.count);i++)this.faces.push(base+(idx?idx.getX(i):i));
  }
  // These untextured batches reuse UVs for wave phase and shoulder weight.
  sleeve(x:number,y:number,z:number,color:number,yaw:number,tilt:number,phase:number){
    const start=this.pos.length/3;
    this.box(x,y,z,.19,.87,.2,color,yaw,tilt);
    for(let i=start;i<this.pos.length/3;i++){
      this.uv[2*i]=2+phase;
      this.uv[2*i+1]=Math.max(0,this.pos[3*i+1]-y+.32);
    }
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,color:number,yaw=0,tilt=0){
    this.add(cube,x,y,z,w,h,d,color,yaw,tilt);
  }
  finish() {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    g.setIndex(this.faces);
    // Unlit crowd batches still need UVs for arm motion, but no lighting normals.
    if(!(this.mat instanceof T.MeshBasicMaterial))g.computeVertexNormals();
    this.parent.add(new T.Mesh(g,this.mat));
    return g;
  }
}

// The crowd uses baked colours. Share only corners with identical position
// and UVs, including seams used by the waving shader.
function spectatorHead(){
  const source=new T.IcosahedronGeometry(.5).attributes;
  const pos:number[]=[],uv:number[]=[],indices:number[]=[],seen=new Map<string,number>();
  for(let i=0;i<source.position.count;i++){
    const p=new V().fromBufferAttribute(source.position,i);
    const u=source.uv.getX(i),v=source.uv.getY(i);
    const key=[p.x,p.y,p.z,u,v].join(',');
    let slot=seen.get(key);
    if(slot===undefined){
      slot=pos.length/3;
      seen.set(key,slot);
      pos.push(p.x,p.y,p.z);uv.push(u,v);
    }
    indices.push(slot);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  return g.setIndex(indices);
}

// Solid spandrel with an elliptical opening. Used both over and under the road.
function arch(width:number,spring:number,rise:number,top:number,depth:number){
  const shape=new T.Shape();
  shape.moveTo(-width/2,top);shape.lineTo(-width/2,spring);
  for(let i=0;i<=36;i++){
    const a=i*Math.PI/36;
    shape.lineTo(-width*.5*Math.cos(a),spring+rise*Math.sin(a));
  }
  shape.lineTo(width/2,top);
  return new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false}).translate(0,0,-depth/2);
}

// A single gold stag cut from cloth, shared by the two gates and the three
// smaller gallery standards. Each half is reflected about the nose.
const stagProfile=new T.Shape();
stagProfile.moveTo(0,-4.05);
for(const [u,v] of [[.69,-3.46],[1,-1.1],[2.32,.19],[1,.07],[2.52,2.42],[2.69,4.89],
  [2.08,3.27],[1.48,4.4],[1.65,2.36],[.97,1.31],[.72,3.17],[.29,.02],[0,.17]])stagProfile.lineTo(u,v);
const halfStag=new T.ShapeGeometry(stagProfile);
function stag(batch:Batch,p:T.Vector3,yaw:number,scale:number) {
  for(const side of [-1,1])
    batch.add(halfStag,p.x,p.y,p.z,side*scale,scale,1,0xffda69,yaw);
}

// A roofed cliff road. The piers follow the outer edge, so the open arches
// stay full width as the road turns, climbs and banks away from the water.
function lochGallery(track:SpeedwayTrack,blocks:T.Material,cloth:T.Material) {
  const [entry,exit]=track.course.gallery!;
  const m=new Batch(track.group,blocks,true),lights=new Batch(track.group,cloth);
  const light=0xffe2ad,slate=0x797475,stone=0xd5c8b4;
  const bays=8,span=(exit-entry)/bays;
  function at(s:number,x:number) {
    const f=track.sampleAt(s);
    return f.pos.addScaledVector(f.right.setY(0).normalize(),x);
  }
  const iron=0x25232b,oak=0x623b25,brass=0xeeb54d;
  const torch=new T.CylinderGeometry(.62,.3,.8,8);
  const flame=new T.ConeGeometry(.49,1.7,7);
  const beacons=new Batch(track.group,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  // Work in the portal's horizontal frame. Local +Z faces approaching traffic.
  function guardhouse(s:number,front:boolean){
    const f=track.sampleAt(s);
    const yaw=Math.atan2(-f.tangent.x,-f.tangent.z);
    const locate=(x:number,y:number,z:number)=>new V(x,y,z).applyAxisAngle(new V(0,1,0),yaw).add(f.pos);
    const box=(batch:Batch,x:number,y:number,z:number,w:number,h:number,d:number,col:number)=>{
      const p=locate(x,y,z);
      batch.box(p.x,p.y,p.z,w,h,d,col,yaw);
    };
    const drum=new T.CylinderGeometry(1,1,1,20);
    const radius=front?7.3:5.25;
    for(const side of [-1,1]){
      const cx=side*(17.6+radius),top=front?29:23;
      const base=locate(cx,0,0);
      for(const [y,r,h,color] of [[(top-32)/2,radius,top+32,stone],[top-2,radius+.85,2.1,light],
        [top-4,radius+.28,.72,slate],[9,radius+.38,.85,light]]){
        m.add(drum,base.x,base.y+y,base.z,r,h,r,color,yaw);
      }
      for(let j=0;j<16;j++){
        const a=yaw+j*Math.PI/8,sn=Math.sin(a),cs=Math.cos(a);
        m.box(base.x+radius*sn,base.y+top,base.z+radius*cs,2*radius*.105,2.65,1.4,stone,a);
        if(j%2)for(const h of [top-8,top-14]){
          m.box(base.x+radius*sn,base.y+h,base.z+radius*cs,.59,3.3,.23,iron,a);
        }
      }
      if(front){
        box(m,cx,24.74,radius+.65,7.7,.49,.61,iron);
        box(lights,cx,17,radius+.65,6.37,15.31,.16,brass);
        box(lights,cx,17,radius+.77,5.88,14.79,.14,side<0?0x951827:0x153777);
        stag(lights,locate(cx,16.62,radius+.93),yaw,.93);
        for(const y of [11.5,22.54])box(lights,cx,y,radius+.91,5.95,.32,.12,brass);
      }
      const fire=locate(side*15,21,0);
      m.box(fire.x,fire.y-1.2,fire.z,1.1,3,1.1,iron,yaw);
      m.add(torch,fire.x,fire.y,fire.z,2,1.7,2,iron);
      for(const sign of [-1,0,1]){
        const p=locate(side*15+sign*.55,22.6,0);
        beacons.add(flame,p.x,p.y,p.z,1.1,sign?1.45:2.65,1.1,sign?0xff6820:0xffdf60,yaw,.15*sign);
      }
    }
    // Crenellated wall walk and a fully raised portcullis above the race line.
    box(m,0,18.5,0,39,2.8,5.4,stone);
    box(m,0,17.6,0,39,.58,6.1,light);
    for(let j=-6;j<=6;j++)box(m,j*2.8,20.5,0,1.52,2.25,4.9,stone);
    for(let j=-13;j<=13;j++){
      const y=9.6+4.6*Math.sqrt(1-(j*1.2/17.5)**2);
      box(m,j*1.2,y-.94,0,.23,2.5,.25,iron);
    }
    box(m,0,12.65,0,27,.28,.32,iron);
    box(m,0,11.8,0,31,.26,.32,iron);
  }
  // Two intersecting barrel vaults in each bay. Taking the higher arch
  // at each point opens the lunettes towards the water. The ribs follow
  // the two curved seams and meet at a gilded roof boss.
  const soffit=new T.BufferGeometry();
  const xyz:number[]=[],uvs:number[]=[],indices:number[]=[],tones:number[]=[];
  const lampTint=new T.Color(0xffc36f),tint=new T.Color();
  const disc=new T.CylinderGeometry(1,1,1,12);
  const rod=new T.CylinderGeometry(1,1,1,6);
  const upright=new V(0,1,0);
  function rib(a:T.Vector3,b:T.Vector3,r:number,tint:number){
    const dir=b.clone().sub(a),mid=a.clone().lerp(b,.5);
    const link=rod.clone().scale(r,dir.length()+.14,r);
    link.applyQuaternion(new T.Quaternion().setFromUnitVectors(upright,dir.normalize()));
    lights.add(link,mid.x,mid.y,mid.z,1,1,1,tint);
  }
  function vault(start:number,bay:number){
    const deep=bay===0||bay===bays-1;
    const spacing=bay%2?10.6:8.6;
    const center=start+span*.5;
    const vertex=(u:number,v:number)=>{
      const p=at(center+v*span*.5,u*17.5);
      p.y+=9.5+5.18*Math.sqrt(Math.max(0,1-Math.min(u*u,v*v)));
      return p;
    };
    // Bake the cool loch bounce, contact shadows under the ribs and
    // pools of lantern light into this one mesh, without realtime lights.
    const n=18;
    for(let j=0;j<=n;j++)for(let k=0;k<=n;k++){
      const u=2*k/n-1,v=2*j/n-1;
      xyz.push(...vertex(u,v).toArray());
      uvs.push(u*1.54,v*1.36+bay*.31);
      const seam=Math.abs(Math.abs(u)-Math.abs(v));
      const glow=Math.exp(-.077*((Math.abs(u)*17.5-spacing)**2+(v*15)**2));
      const shadow=.54+.46*T.MathUtils.smoothstep(seam,0,.21);
      tint.setHex(deep?0x90b2eb:bay%2?0x86acca:0x7098c2);
      tint.multiplyScalar(shadow*(.95-.48*u));
      tint.lerp(lampTint,glow*.64);
      tones.push(tint.r,tint.g,tint.b);
      if(k&&j){
        const d=xyz.length/3-1,c=d-1,b=d-n-1,a=b-1;
        if((k<=n/2)===(j<=n/2))indices.push(a,b,d,a,d,c);
        else indices.push(a,b,c,b,d,c);
      }
    }
    // Keep the entrance stonework luminous. Farther along the gallery,
    // muted limestone keeps the crossing ribs clear of the vanishing point.
    const reveal=bay<2;
    const highlight=reveal?0xddd2bb:0xb2afa7;
    const joint=reveal?0xb9af99:0x9c998f;
    for(const sign of [-1,1]){
      for(let k=0;k<n;k++){
        const u=2*k/n-1,v=2*(k+1)/n-1;
        const a=vertex(u,sign*u),b=vertex(v,sign*v);
        rib(a,b,.57,reveal?0x514e50:0x575863);
        a.y-=.26;b.y-=.26;
        rib(a,b,reveal?.39:.34,k%3===0?joint:highlight);
      }
    }
    const p=vertex(0,0);
    const accent=bay%2?0xa52530:0x164998;
    const radius=deep?2.35:1.87;
    lights.add(disc,p.x,p.y-.52,p.z,radius,.6,radius,0x393848);
    lights.add(disc,p.x,p.y-.91,p.z,radius*.89,.23,radius*.89,brass);
    lights.add(disc,p.x,p.y-1.06,p.z,radius*.78,.17,radius*.78,accent);
    const f=track.sampleAt(center),yaw=Math.atan2(-f.tangent.x,-f.tangent.z);
    if(bay%2){
      for(let petal=0;petal<6;petal++){
        const a=yaw+petal*Math.PI/3;
        lights.add(disc,p.x+.73*Math.cos(a),p.y-1.2,p.z+.73*Math.sin(a),.44,.15,.44,brass);
      }
      lights.add(disc,p.x,p.y-1.3,p.z,.53,.23,.53,0xffefc4);
    }else{
      for(const side of [-1,1]){
        lights.box(p.x,p.y-1.2,p.z,.37,.14,radius*1.53,0xffefc4,yaw+side*Math.PI*.25);
      }
    }
    // A double row of iron lanterns leads the eye into the next bend.
    // The inset amber glass is unlit, so this costs no dynamic lights.
    for(const side of [-1,1]){
      const q=at(center,spacing*side),y=q.y+(deep?10.5:11.2);
      const hook=q.y+14.78;
      lights.box(q.x,(hook+y)/2,q.z,.13,hook-y,.13,iron,yaw);
      lights.add(disc,q.x,y,q.z,.51,1.12,.51,0xffd56e);
      for(const h of [-.61,.61])lights.add(disc,q.x,y+h,q.z,.7,.16,.7,iron,yaw);
      for(let j=0;j<4;j++){
        const a=yaw+j*Math.PI/2;
        lights.box(q.x+.51*Math.cos(a),y,q.z+.51*Math.sin(a),.115,1.14,.115,iron,yaw);
      }
    }
  }
  guardhouse(entry,true);guardhouse(exit,false);
  for(let i=0;i<=bays;i++){
    const s=entry+i*span,f=track.sampleAt(s);
    const yaw=Math.atan2(-f.tangent.x,-f.tangent.z);
    const {x,y,z}=at(s,-18.65);
    // The plinths continue down into the loch, beyond the retaining wall.
    m.box(x,y-8,z,4.6,43,3.6,stone,yaw);
    m.box(x,y+4,z,5,1,4.2,slate,yaw);
    m.box(x,y+9,z,5.2,1,4.7,light,yaw);
    m.box(x,y+9.7,z,5.5,.44,5.2,stone,yaw);
    m.box(x,y+16,z,5.6,3.2,4.8,stone,yaw);
    // Stone ribs spanning the driving lanes, with deep springing points
    // and brighter keystones to separate them from the vault behind.
    const end=i===0||i===bays;
    m.add(arch(35,9.6,4.6,17.8,end?3.5:1.6),f.pos.x,y,f.pos.z,1,1,1,end?0xffeed2:0xc4b9a5,yaw);
    m.box(f.pos.x,y+14.9,f.pos.z,2.25,2.2,end?3.85:1.95,light,yaw);
    const post=at(s,18.5);
    m.box(post.x,y+5,post.z,4,24,4,stone,yaw);
    for(const side of [-1,1]){
      const lamp=at(s,16.25*side);
      m.box(lamp.x,y+6,lamp.z,.55,2.1,.94,slate,yaw);
      lights.box(lamp.x,y+6,lamp.z,.68,1.47,.77,0xffc253,yaw);
    }
    // Three hanging markers punctuate the turn without closing the loch view.
    if(!end && i%2===0){
      const p=at(s,13.45);
      m.box(p.x,p.y+10.7,p.z,5.2,.3,.35,iron,yaw);
      lights.box(p.x,p.y+8.05,p.z,3.15,5.1,.13,brass,yaw);
      lights.box(p.x,p.y+8.14,p.z,2.86,4.9,.17,i===4?0x9a1926:0x153881,yaw);
      stag(lights,p.add(new V(.18*Math.sin(yaw),7.92,.18*Math.cos(yaw))),yaw,.445);
    }
    if(i===bays)break;
    // Chords span between the actual bases of adjacent piers.
    for(const side of [-1,1]){
      const offset=side<0?-18.65:19.15;
      const a=at(s,offset),b=at(s+span,offset);
      const mid=a.clone().lerp(b,.5),angle=Math.atan2(a.z-b.z,b.x-a.x);
      const width=Math.hypot(a.x-b.x,a.z-b.z)+.55;
      if(side<0){
        m.add(arch(width,8.8,5.5,17.6,3.1),mid.x,mid.y,mid.z,1,1,1,stone,angle);
        m.box(mid.x,mid.y+15.9,mid.z,width,1,3.8,light,angle);
        m.box(mid.x,mid.y-14,mid.z,width,28,3.3,slate,angle);
      }else{
        m.box(mid.x,mid.y+4,mid.z,width,26,3.25,0xa09a92,angle);
        // Recessed guard rooms on the landward wall. The wall's local -Z
        // faces the road. Oak doors alternate with barred firing slits.
        function panel(x:number,y:number,z:number,w:number,h:number,d:number,color:number){
          m.box(mid.x+x*Math.cos(angle)-z*Math.sin(angle),mid.y+y,
            mid.z-x*Math.sin(angle)-z*Math.cos(angle),w,h,d,color,angle);
        }
        for(const x of [-8,0,8]){
          if(x===0 && i%2===0){
            panel(0,3.2,1.71,5.6,7.6,.27,slate);
            panel(0,3.2,1.89,4.75,7,.16,iron);
            for(let j=-3;j<=3;j++)panel(j*.61,3.1,2,.57,6.7,.13,oak);
            for(const h of [2.1,5.3])panel(0,h,2.12,4.6,.34,.17,iron);
          }else{
            panel(x,5.3,1.7,2.65,4.65,.25,stone);
            panel(x,5.3,1.85,1.91,3.91,.15,iron);
            panel(x,5.3,1.96,.43,3.91,.12,slate);
            panel(x,3.1,1.92,3.1,.56,.66,light);
          }
        }
        m.box(mid.x,mid.y+9,mid.z,width,1.1,3.85,0xe0cead,angle);
        m.box(mid.x,mid.y+.2,mid.z,width,5.7,3.8,slate,angle);
      }
    }
    vault(s,i);
    const roof=track.sampleAt(s+span/2);
    m.box(roof.pos.x,roof.pos.y+16.6,roof.pos.z,41,3.25,span+4.3,0x938578,
      Math.atan2(-roof.tangent.x,-roof.tangent.z),Math.asin(roof.tangent.y));
  }
  m.finish();lights.finish();
  soffit.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  soffit.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  soffit.setAttribute('color',new T.Float32BufferAttribute(tones,3));
  soffit.setIndex(indices);
  track.group.add(new T.Mesh(soffit,new T.MeshBasicMaterial({
    map:(blocks as T.MeshLambertMaterial).map,vertexColors:true,side:T.DoubleSide
  })));
  // The small beacon flames flicker together in a single draw.
  const tips=beacons.finish().getAttribute('position');
  const rest=Array.from(tips.array);
  return (time:number)=>{
    for(let i=0;i<tips.count;i++){
      const x=rest[3*i],y=rest[3*i+1],z=rest[3*i+2];
      const flicker=Math.sin(time*13+x+z)+.46*Math.sin(time*24+z);
      tips.setXYZ(i,x+.17*flicker,y+.28*flicker,z);
    }
    tips.needsUpdate=true;
  };
}

function seededRandom(seed:number) {
  return ()=> (seed=seed*16807%2147483647)/2147483647;
}

export function buildFort(track:SpeedwayTrack) {
  const random=seededRandom(8437);
  const water=highlands(track,random);
  const stone=paint(1024,1024,c=>{
    c.scale(2,2);
    const chip=seededRandom(417);
    // Broken sandstone arrises, tool marks and lichen in the mortar.
    // Keep these details independent of the scenery placement seed.
    c.fillStyle='#504a42';c.fillRect(0,0,512,512);
    for(let y=0;y<16;y++)for(let x=-1;x<8;x++){
      const px=x*64+(y%2)*32;
      const light=49+random()*21;
      c.fillStyle='hsl(40,9%,'+light+'%)';c.fillRect(px+1,y*32+1,62,30);
      c.fillStyle='#fff6ce88';c.fillRect(px+2,y*32+1,60,2);
      c.fillStyle='#211e1a61';c.fillRect(px+1,y*32+28,62,3);
      for(let j=0;j<16;j++){
        const u=px+2+chip()*54,v=y*32+3+chip()*23;
        c.fillStyle='#3b2d282e';c.fillRect(u,v,2+chip()*5,.7);
        c.fillStyle='#fff3cb59';c.fillRect(u,v+.7,1+chip()*3,.55);
      }
      for(let j=0;j<5;j++){
        const u=px+1+chip()*56,v=y*32+1;
        c.fillStyle='#3e332b85';c.fillRect(u,v,1+chip()*5,chip()*3);
      }
      if(chip()<.32){
        const u=px+7+chip()*44;
        for(let j=0;j<30;j++){
          c.fillStyle=j%3?'#62673575':'#c7b84b69';
          c.fillRect(u+chip()*11,y*32+26+chip()*6,chip()*2+.5,chip()*2+.5);
        }
      }
    }
    const age=seededRandom(572);
    for(let i=0;i<130;i++){
      const x=age()*512,y=Math.floor(age()*16)*32;
      c.fillStyle=i%3?'#36261427':'#54642755';
      for(let j=0;j<6;j++)c.fillRect(x+age()*17,y,2+age()*5,3+age()*21);
    }
    for(let i=0;i<62000;i++){
      c.fillStyle=i%2?'#18100b42':'#ffffed44';
      c.fillRect(random()*512,random()*512,random()*6,random()*4);
    }
  });
  const blocks=new T.MeshLambertMaterial({map:stone,vertexColors:true,side:T.DoubleSide});
  const paintwork=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const cloth=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const ivory=0xfff6de,grey=0xd6d5cc,dark=0x232934,gold=0xffc226,blue=0x143ba5,red=0xd11c28;
  function frame(s:number){
    const f=track.sampleAt(s),root=new T.Group();
    root.position.copy(f.pos);
    root.rotation.y=Math.atan2(-f.tangent.x,-f.tangent.z);
    track.group.add(root);return root;
  }

  const saltire=paint(256,144,c=>{
    c.fillStyle='#1154ba';c.fillRect(0,0,256,144);
    c.beginPath();c.moveTo(0,0);c.lineTo(256,144);c.moveTo(256,0);c.lineTo(0,144);
    c.strokeStyle='white';c.lineWidth=25;c.stroke();
  });
  const silk=new T.MeshBasicMaterial({map:saltire,side:T.DoubleSide});
  const clothGeo=new T.PlaneGeometry(7,4,12,2).translate(3.5,0,0);
  // Projecting stair turrets with corbelled bases, bell-cast slate eaves and
  // a gilded ball finial. All profiles are baked into the existing batches.
  const slate=0x30415c,lead=0x537471,sand=0xe6c499;
  function turret(m:Batch,b:Batch,x:number,y:number,z:number,r:number){
    function course(batch:Batch,base:number,top:number,lo:number,hi:number,c:number){
      const shape=new T.CylinderGeometry(hi,lo,top-base,10,1,false,Math.PI/10).toNonIndexed();
      shape.computeVertexNormals();
      batch.add(shape,x,y+r*(base+top)/2,z,r,r,r,c);
    }
    course(m,-3.2,-2,.28,1.08,ivory);
    course(m,-2,.1,1,1,grey);
    course(b,-.16,.1,1.09,1.09,sand);
    for(let i=0;i<10;i+=2){
      const a=i*Math.PI/5;
      b.box(x+r*.96*Math.sin(a),y-r,z+r*.96*Math.cos(a),r*.23,r*.93,.17,dark,a);
    }
    course(b,.1,.45,1.32,.97,lead);
    course(b,.45,2.9,1,.04,slate);
    course(b,2.8,3.52,.049,.03,dark);
    b.add(new T.IcosahedronGeometry(.16),x,y+3.37*r,z,r,r,r,gold);
  }
  function tower(root:T.Group,m:Batch,b:Batch,x:number,z:number,h:number,w:number,flag:boolean){
    m.box(x,(h-32)/2,z,w,h+32,w,grey);
    m.box(x,h-2,z,w+1.6,2.4,w+1.6,ivory);
    m.box(x,h-5,z,w+.5,.68,w+.5,ivory);
    const n=Math.round(w/3);
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2,dx=Math.sin(a),dz=Math.cos(a);
      for(let j=0;j<n;j++){
        const t=(j/n-.5)*w;
        m.box(x+dx*w/2+dz*t,h+.35,z+dz*w/2-dx*t,1.65,2.55,1.65,ivory);
        m.box(x+dx*w/2+dz*t,h-3.6,z+dz*w/2-dx*t,1,1.5,1,grey);
      }
      for(const offset of [-.27,.27]) for(let level=h-9;level>2;level-=8){
        const wx=x+dx*(w/2+.04)+dz*w*offset,wz=z+dz*(w/2+.04)-dx*w*offset;
        m.box(wx,level,wz,1.65,3.95,.34,ivory,a);
        b.box(wx,level,wz,.85,3,.51,0x211f22,a);
        b.box(wx,level-1.63,wz,1.98,.35,.88,sand,a);
      }
    }
    if(flag){
      const pole=w>40?z+20:z;
      b.box(x,h+5,pole,.27,11,.27,0x54463a);
      const banner=new T.Mesh(clothGeo,silk);banner.position.set(x,h+8,pole);
      banner.rotation.y=-.55;root.add(banner);
    }
  }

  // The broken upper storey silhouettes against the far bank between piers.
  const isle=new T.Group();
  isle.position.set(673,6,314);
  isle.rotation.y=.37;
  track.group.add(isle);
  const ruin=new Batch(isle,blocks,true),slits=new Batch(isle,paintwork);
  tower(isle,ruin,slits,0,0,32,17,true);
  for(let i=0;i<6;i++){
    const h=15-1.8*i;
    ruin.box(-10-2*i,h/2-3,3,2.2,h+6,4,grey);
    ruin.box(4,h/2-3,10+2*i,4,h+6,2.2,grey);
  }
  ruin.finish();slits.finish();

  const gate=frame((track.tunnelEntry+track.tunnelExit)/2);
  const stonework=new Batch(gate,blocks,true),detail=new Batch(gate,paintwork);
  const colours=new Batch(gate,cloth);
  const depth=track.tunnelExit-track.tunnelEntry;
  // The antlers echo the wild stags on the hillside. A split tail and two
  // brass hems let the same design read at both racing and parade speeds.
  function standard(x:number,z:number,c:number) {
    detail.box(x,27.8,z,8.6,.36,.52,dark);
    for(const sign of [-1,1]){
      colours.add(new T.IcosahedronGeometry(.39),x+sign*4.25,27.8,z,1,1,1,gold);
      colours.box(x+sign*3.11,18.28,z,.23,18.9,.13,gold);
    }
    colours.box(x,18.35,z,6.1,18.8,.12,c);
    for(const y of [26.86,10.3])colours.box(x,y,z+.1,6.19,.4,.08,gold);
    const velvet=new T.Shape();
    velvet.moveTo(-3.22,9);velvet.lineTo(-3.22,6);velvet.lineTo(0,8.94);
    velvet.lineTo(3.22,6);velvet.lineTo(3.22,9);
    colours.add(new T.ShapeGeometry(velvet),x,0,z,1,1,1,c);
    stag(colours,new V(x,18.8,z+.15),0,1);
    colours.add(new T.OctahedronGeometry(.65),x,12.6,z+.09,1,1.55,.4,gold);
  }
  stonework.add(arch(35,6,10,22,depth),0,0,0,1,1,1,ivory);
  for(const side of [-1,1]){
    stonework.box(side*21,-4,0,7,40,depth,grey);
    tower(gate,stonework,detail,side*25,depth/2-5,32,15,true);
    tower(gate,stonework,detail,side*24,-depth/2+4,25,12,false);
    stonework.box(side*48,-5,0,40,47,8,grey);
    for(let i=0;i<13;i++)stonework.box(side*(32+3*i),19,0,1.6,2,7,ivory);
    const x=side*25,z=depth/2+2.97;
    standard(x,z,side>0?blue:red);
    turret(stonework,detail,side*31.8,33,z-1.24,3.32);
    turret(stonework,detail,side*19.2,26,-depth/2+3,2.8);
    stonework.box(side*49,17.65,0,39,.94,9.2,ivory);
    for(let j=0;j<4;j++){
      const col=side*(36+9*j);
      stonework.box(col,3,4.55,3,26,3.3,grey);
      stonework.box(col,15.65,4.55,3.47,.84,3.85,ivory);
      detail.box(col,10,6.27,.67,3.5,.29,dark);
    }
    for(const h of [1.9,5.4])stonework.box(x,h,z-7.9,15.85,1.04,15.85,ivory);
    for(const d of [-1,0,1]){
      const at=d*(depth*.5-1.25);
      if(side>0)stonework.add(arch(34,6,9.7,17.2,1.4),0,0,at,1,1,1,0xafa292);
      detail.box(side*17,4.2,at,1,9.2,1.46,slate);
      colours.box(side*16.43,6.3,at,.32,2.2,.66,0xffbf45);
    }
    for(let i=0;i<11;i++)stonework.box(i*3.15-15.75,22.6,side*(depth/2-.8),1.75,2,1.65,ivory);
    stonework.box(0,21,side*depth/2,36,.75,.8,ivory);
  }
  for(let i=0;i<27;i++){
    const a=(i+.5)*Math.PI/27;
    const slab=new T.BoxGeometry(Math.hypot(11*Math.cos(a),18*Math.sin(a))*.116,1.86,1.06)
      .rotateZ(Math.atan2(10*Math.cos(a),-17.5*Math.sin(a)));
    detail.add(slab,18*Math.cos(a),6+10.74*Math.sin(a),depth/2+.36,1,1,1,i%2?0xc5ab8f:0xe3c9a6);
  }
  // The bottom 174 pixels cover the stone face. The crown clears the cannons.
  const plaque=new T.Color(paints.cairn[2]).getHex();
  detail.box(0,19.45,depth/2+.7,29.2,4.35,1.3,plaque);
  for(const side of [-1,1]){
    colours.add(new T.OctahedronGeometry(1),side*13.66,19.45,depth/2+1.46,.68,1.23,.37,gold);
  }
  const inscription=cairnLogo('lintel');
  const lintel=new T.Mesh(new T.PlaneGeometry(29.2,6),new T.MeshBasicMaterial({map:inscription,alphaTest:.4}));
  lintel.position.set(0,20.275,depth/2+1.41);gate.add(lintel);
  stonework.finish();colours.finish();
  const barrel=new T.CylinderGeometry(.63,.85,5,12);
  const flash=new T.MeshBasicMaterial({color:0xffcd52});
  const smokeMap=paint(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#fffbf2');g.addColorStop(.6,'#e5ded5b0');g.addColorStop(1,'#d5cdc000');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  const guns=[-12,-4,4,12].map(x=>{
    detail.add(barrel,x,23.7,depth/2,1,1,1,dark,0,1.23);
    detail.box(x,22.5,depth/2-1,2,1.4,2,0x663c23);
    const burst=new T.Mesh(new T.IcosahedronGeometry(1),flash);
    burst.position.set(x,24.7,depth/2+3);gate.add(burst);
    const plume=new T.Sprite(new T.SpriteMaterial({map:smokeMap,transparent:true,depthWrite:false}));
    gate.add(plume);burst.visible=plume.visible=false;
    return {burst,plume};
  });
  detail.finish();

  const hill=new T.Group();hill.position.set(269,48,-350);hill.scale.set(.72,.85,.72);track.group.add(hill);
  const fort=new Batch(hill,blocks,true),trim=new Batch(hill,paintwork);
  trim.add(new T.CylinderGeometry(79,102,78,24),0,-39,0,1,1,1,0x698436);
  for(const x of [-50,50])for(const z of [-48,48]) tower(hill,fort,trim,x,z,23,16,false);
  for(const side of [-1,1]){
    fort.box(side*50,5,0,7,20,98,grey);fort.box(0,5,side*48,98,20,7,grey);
    for(let j=-40;j<=40;j+=4){
      fort.box(side*50,16,j,7,2.6,2,ivory);fort.box(j,16,side*48,2,2.6,7,ivory);
    }
  }
  tower(hill,fort,trim,0,0,52,46,true);
  tower(hill,fort,trim,20,20,58,13,false);
  for(const side of [-1,1]){
    turret(fort,trim,side*22,54,-22,5.3);
    turret(fort,trim,side*50,24,-48,4.65);
    // High gables and broad chimney stacks of the great hall.
    trim.add(new T.BoxGeometry(18,.92,34).rotateZ(-side*.76),side*6.55,58.1,0,1,1,1,slate);
    for(let j=0;j<6;j++)fort.box(0,52.9+j*1.85,side*16,28-j*4.9,2.15,3.5,ivory);
    fort.box(0,63,side*16,5,12,4.7,grey);
    fort.box(0,69,side*16,6.2,1.25,5.64,ivory);
  }
  fort.finish();trim.finish();

  // A lower curtain wall carries the silhouette of the keep down to the gate.
  const rampart=new T.Group();
  rampart.position.set(343,17,-250);
  track.group.add(rampart);
  const curtain=new Batch(rampart,blocks,true),windows=new Batch(rampart,paintwork);
  for(let j=0;j<3;j++){
    const z=j*41;
    const h=25-j*6;
    tower(rampart,curtain,windows,0,z,h,15,j===0);
    if(j===2)continue;
    curtain.box(0,h-23,z+20,7,30,42,grey);
    for(let i=0;i<7;i++)curtain.box(0,h-7,z+9+4*i,7,2.3,2,ivory);
  }
  curtain.finish();windows.finish();

  // Viaduct spans follow the centreline in short chords.
  const viaduct=new Batch(track.group,blocks,true);
  // Keep rigid arches below both edges of the banked ribbon. Build the deck
  // itself in the road frame so no level slab can poke through a kerb.
  const deck:number[]=[],indices:number[]=[],uv:number[]=[];
  for(let i=0;i<=210;i++){
    const s=955+2*i;
    for(const x of [-15.88,15.88]) for(const y of [-.18,-2.8]) {
      deck.push(...track.trackToWorld(s,x,y).toArray());uv.push(s/10,(x+y)/10);
    }
    if(i) for(const [a,b] of [[0,1],[1,3],[3,2],[2,0]]){
      const j=i*4;
      indices.push(j+a,j+b,j+a-4,j+b,j+b-4,j+a-4);
    }
  }
  const deckGeo=new T.BufferGeometry();
  deckGeo.setAttribute('position',new T.Float32BufferAttribute(deck,3));
  deckGeo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  deckGeo.setIndex(indices);deckGeo.computeVertexNormals();
  track.group.add(new T.Mesh(deckGeo,new T.MeshLambertMaterial({map:stone,side:T.DoubleSide})));
  for(let s=955;s<1375;s+=35){
    const a=track.sampleAt(s).pos,b=track.sampleAt(s+35).pos;
    const mid=a.clone().lerp(b,.5),yaw=Math.atan2(a.z-b.z,b.x-a.x);
    const floor=Math.min(...[s,s+17.5,s+35].flatMap(d=>[-16,16].map(x=>track.trackToWorld(d,x).y)))-mid.y-.6;
    viaduct.add(arch(35.7,-16,11,floor,31.6),mid.x,mid.y,mid.z,1,1,1,grey,yaw);
    viaduct.box(a.x,a.y-17,a.z,5.1,27,32,grey,yaw);
    viaduct.box(a.x,a.y-13,a.z,6.2,1.4,33,ivory,yaw);

  }
  viaduct.finish();
  const animals=wildlife(track,paintwork);
  const animateBeacons=lochGallery(track,blocks,cloth);
  const supporters=cloth.clone(), cheer={value:0};
  supporters.onBeforeCompile=shader=>{
    shader.uniforms.cheer=cheer;
    shader.vertexShader='uniform float cheer;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      if(uv.x>1.5){
        float wave=sin(cheer*5.6+uv.x);
        transformed.x+=uv.y*.26*wave;
        transformed.z+=uv.y*.19*wave;
        transformed.y-=.14*uv.y*wave*wave;
      }`);
  };
  ridge(track,frame,paintwork,supporters,random,inscription);
  raceTerraces(track,blocks,paintwork,supporters,random);

  const flyby=lochFlybys(track.group,paintwork,cloth);
  let clock=0,elapsed=Infinity;
  track.salute=reset=>{elapsed=reset?Infinity:0};
  return (dt:number,s=0,lap=0)=>{
    clock+=dt;cheer.value=clock;flyby(dt,s,lap);water(dt);animals(clock);animateBeacons(clock);
    const verts=clothGeo.attributes.position;
    for(let i=0;i<verts.count;i++){
      const x=verts.getX(i);
      verts.setZ(i,Math.sin(x*1.4-clock*7)*x*.12);
    }
    verts.needsUpdate=true;
    elapsed+=dt;
    guns.forEach(({burst,plume})=>{
      const t=elapsed;
      burst.visible=t>=0 && t<.095;
      if(burst.visible)burst.scale.setScalar(3.2-18*t);
      plume.visible=t>=0 && t<4;
      if(!plume.visible)return;
      plume.position.copy(burst.position);plume.position.x+=t*4;plume.position.y+=t*6;
      plume.scale.setScalar(5+t*10);plume.material.opacity=1-t/4;
    });
  };
}

// Sightlines turn with the curve. The keep has a clock pavilion, the
// switchback an open fan of steps below the tree line.
function raceTerraces(track:SpeedwayTrack,blocks:T.Material,paintwork:T.Material,cloth:T.Material,
  random:()=>number){
  const navy=0x112954,blue=0x154aa8,gold=0xffc13c,cream=0xfff1ce,red=0xbd2438;
  const jackets=[blue,cream,red,0x46b3d8,0xf6a52b,0xeee5d1,0x284369,0x279c89,0x843558,0xf16c37,0x384154];
  const head=spectatorHead();
  const faces=[0xe9a777,0xc07b53,0xf5c795,0x8c523c];
  for(const {s,side,spacing,covered} of terraces){
    const root=new T.Group();
    root.name=covered?'Keep pavilion':'Pine terrace';
    track.group.add(root);
    const stone=new Batch(root,blocks,true),trim=new Batch(root,paintwork),fans=new Batch(root,cloth);
    for(const bay of [-1,0,1]){
      const at=s+bay*spacing,f=track.sampleAt(at);
      const yaw=Math.atan2(-f.tangent.x,-f.tangent.z);
      const base=track.trackToWorld(at,side*15.6);
      const point=(x:number,y:number,z:number)=>new V(side*x,y,z).applyAxisAngle(T.Object3D.DEFAULT_UP,yaw).add(base);
      const box=(b:Batch,x:number,y:number,z:number,w:number,h:number,d:number,c:number,tilt=0)=>{
        const p=point(x,y,z);
        b.box(p.x,p.y,p.z,w,h,d,c,yaw,tilt);
      };
      const half=covered?12.1:8.6,rows=covered?8:7;
      const accent=covered?blue:red;
      // Stone plinth, coping and recessed aisle stairs.
      box(stone,10,-1.9,0,13,9,half*2,0xb6c0cc);
      box(trim,3.6,2.68,0,1,.34,half*2,cream);
      for(const z of [-half+.5,0,half-.5]){
        box(stone,3.45,-.4,z,1.15,6,1.04,0xd1d4d4);
        box(trim,3.45,2.74,z,1.35,.35,1.27,cream);
      }
      for(let row=0;row<rows;row++){
        const x=5.2+row*1.38,y=2.92+row*.83;
        // Widen the back rows on the tight bend to follow its larger radius.
        const span=half+row*(covered?.064:.17);
        box(stone,x,(y-4)/2-.15,0,1.4,y+3.7,2*span,0xa5a4a2);
        box(trim,x,y-.17,0,1.43,.34,2*span,0x39475d);
        box(trim,x,y-.24,span-.84,1.44,.44,1.65,0xb9b4a6);
        for(let col=0;col<2*span-2.2;col++){
          if(random()<.09)continue;
          const z=col-span+.52,x0=x+random()*.19,h=.72+random()*.35;
          const shirt=random()<.29?accent:jackets[Math.floor(random()*jackets.length)];
          box(fans,x0,y+h*.5,z,.53,h,.65,shirt);
          const face=point(x0,y+h+.19,z);
          fans.add(head,face.x,face.y,face.z,.51,.56,.51,faces[Math.floor(random()*faces.length)],yaw);
          if(random()<.4)box(fans,x0-.04,y+h+.41,z,.56,.15,.48,random()<.5?navy:cream);
          if(random()<.18)for(const sign of [-1,1]){
            const arm=point(x0,y+h+.13,z+sign*.49);
            fans.sleeve(arm.x,arm.y,arm.z,shirt,yaw,sign*.41,col*2.8+row);
          }
        }
      }
      // A continuous iron rail, with a single oxblood trim under the canopy.
      const iron=0x232d37, sandstone=0xe5d2ae, oak=0x693724, wine=0x952437;
      for(let z=-half;z<=half;z+=half/6)box(trim,3.6,3.46,z,.1,1.44,.1,iron);
      box(trim,3.6,4.16,0,.14,.13,half*2,0xdca656);
      box(trim,3.43,3.21,0,.16,.85,half*2,covered?wine:iron);
      const place=(b:Batch,g:T.BufferGeometry,x:number,y:number,z:number,c:number,angle=0)=>{
        const p=point(x,y,z);
        b.add(g,p.x,p.y,p.z,1,1,1,c,yaw+angle);
      };
      // The leading end is the first thing visible through the corner.
      // Turn the clock face and the masonry reveals towards approaching cars.
      const turret=(x:number,z:number,h:number,clock:boolean)=>{
        const r=clock?2.38:1.66;
        const drum=(b:Batch,y:number,low:number,high:number,height:number,c:number)=>{
          // Flat facets keep the masonry projection consistent across each face.
          const g=new T.CylinderGeometry(high,low,height,8,1,false,Math.PI/8).toNonIndexed();
          g.computeVertexNormals();
          place(b,g,x,y,z,c);
        };
        drum(stone,(h-4)/2,r,r,h+4,sandstone);
        drum(trim,h-4.1,r+.1,r+.32,.48,0xcabda8);
        drum(trim,h-.55,r,r+.54,.88,sandstone);
        drum(trim,h,r+.58,r+.58,.25,iron);
        for(let j=0;j<8;j++){
          const a=j*Math.PI/4;
          const p=point(x+side*r*.93*Math.sin(a),h-2.2,z+r*.93*Math.cos(a));
          trim.box(p.x,p.y,p.z,.54,1.85,.12,iron,yaw+a);
        }
        if(clock){
          drum(trim,h+3.38,r+.98,.08,6.8,0x344557);
          drum(trim,h+.46,r+1.16,r+.42,.9,0x476455);
          drum(trim,h+7,.09,.09,1.6,iron);
          place(fans,head,x,h+7.75,z,gold);
          for(const a of [0,-side*Math.PI/2]){
            const dial=(g:T.BufferGeometry,d:number,c:number)=>{
              place(fans,g,x+side*d*Math.sin(a),h-2.27,z+d*Math.cos(a),c,a);
            };
            dial(new T.CylinderGeometry(1.83,1.83,.24,24).rotateX(Math.PI/2),2.36,iron);
            dial(new T.TorusGeometry(1.66,.095,4,24),2.52,gold);
            dial(new T.CircleGeometry(1.52,24),2.51,cream);
            for(let j=0;j<12;j++)dial(new T.BoxGeometry(.105,.26,.06).translate(0,1.3,0).rotateZ(j*Math.PI/6),2.56,iron);
            for(const [length,a] of [[1.1,-1.05],[.86,1.05]])
              dial(new T.BoxGeometry(.14,length,.08).translate(0,length/2,0).rotateZ(a),2.61,iron);
          }
        }else{
          for(let j=0;j<8;j++){
            const a=j*Math.PI/4,p=point(x+side*1.65*Math.sin(a),h+.53,z+1.65*Math.cos(a));
            stone.box(p.x,p.y,p.z,.82,1,.62,sandstone,yaw+a);
          }
        }
      };
      if(covered){
        const top=bay===0?14.2:12.3;
        // A short ridge and four pitched planes give each roof a hip at both
        // ends. Narrow courses of slate catch the low sun at different angles.
        const slate=[0x414955,0x49545b,0x394551,0x48535d];
        const corners=(t:number)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>
          new V(side*8.45*u*(1-t),4.85*t,(half+.38-6*t)*v));
        for(let i=0;i<8;i++){
          const a=corners(i/8),b=corners((i+1)/8);
          for(let j=0;j<4;j++){
            const k=(j+1)%4;
            const g=new T.BufferGeometry().setFromPoints([a[j],a[k],b[k],b[j]]);
            g.setAttribute('uv',new T.BufferAttribute(new Float32Array(8),2));
            g.setIndex(side>0?[0,3,2,0,2,1]:[0,1,2,0,2,3]);
            place(trim,g,10,top,0,slate[(i+2*j)%4]);
          }
        }
        box(trim,10,top+4.88,0,.46,.3,2*(half-5.5),0x729586);
        for(const sign of [-1,1]){
          const z=sign*(half-.72);
          for(const x of [4.2,15.9]){
            box(stone,x,top/2,z,1.16,top,1.16,sandstone);
            box(trim,x,top-.57,z,1.73,.74,1.73,cream);
          }
          box(trim,10,top-.14,sign*half,17,.53,.62,oak);
          box(trim,10,top-.48,sign*half,17,.16,.67,0xeab15b);
          box(trim,1.96,top-1.7,sign*(half-2.18),.38,.46,4.7,oak,-sign*.71);
        }
        for(const x of [1.75,18.15]){
          box(trim,x,top-.12,0,.57,.65,2*half+.72,oak);
          box(trim,x,top-.52,0,.62,.19,2*half+.72,0xf4c474);
        }
        for(let j=-3;j<=3;j++){
          const z=j*half/3.5;
          box(trim,10,top-.55,z,16.65,.32,.31,oak);
          box(trim,1.84,top-.95,z,.26,.84,half/1.75-.06,wine);
          box(fans,1.69,top-1.34,z,.09,.11,half/1.75-.06,0xe8ae50);
          if(j%2===0)box(fans,1.69,top-.94,z,.08,.45,.45,gold,Math.PI/4);
        }
        // Carved arch openings in the rear gallery, with sky visible beyond.
        for(const z of [-8,0,8]){
          place(stone,arch(8,top-3.7,2.64,top,.88),16.9,0,z,sandstone,Math.PI/2);
          box(stone,16.9,top-3,z-4,.9,6,.95,sandstone);
        }
        if(bay===-1)turret(12,half+.4,top+4.1,true);
      }else{
        // Open parapet behind the upper benches, with two flanking lookouts.
        box(stone,14.85,5,0,1.05,8.6,2*half+4,sandstone);
        box(trim,14.85,9.35,0,1.26,.25,2*half+4,0xb2aa9c);
        for(let j=-3;j<=3;j++)box(stone,14.85,9.96,j*2.96,1.05,1.16,1.56,sandstone);
        if(bay!==0)turret(14.85,-bay*(half+1),11.85,false);
      }
    }
    stone.finish();trim.finish();fans.finish();
  }
}

function ridge(track:SpeedwayTrack,frame:(s:number)=>T.Group,paintwork:T.Material,cloth:T.Material,random:()=>number,inscription:T.Texture) {
  const buildings=new Batch(track.group,paintwork);
  const crowd=new Batch(track.group,cloth);
  const colors=[0xd9272a,0xffc329,0x1260bb,0xf7f7eb,0x236e70,0x303654,0xe87228,0x6fcbee];
  const style=seededRandom(6812);
  const head=spectatorHead();
  const ivory=0xfff0cb,steel=0x283952,claret=0xaa172d,teal=0x246788,brass=0xffb637;
  // Paired pitched canopy panels, with the open truss and the gold edge
  // facing the spectator side. The peaks pick up the profile of the hills.
  const brace=new T.BoxGeometry(.37,3.96,.31).rotateZ(-.88);
  const mast=new T.BoxGeometry(.51,15,.52).rotateZ(-.13);
  for(let i=0;i<9;i++){
    const z=87-i*32;
    const roof=i%3===1?claret:steel;
    buildings.box(-32,46,z,24,7,31.96,0x4a576f);
    buildings.box(-19.9,48.3,z,.55,1.84,32,claret);
    crowd.box(-19.55,49.08,z,.18,.19,32,brass);
    for(let j=-3;j<=3;j++){
      buildings.box(-19.71,46.6,z+j*4.6,.75,5.8,.47,ivory);
      crowd.box(-19.25,48.24,z+j*4.6,.17,.63,.63,brass,0,Math.PI/4);
    }
    for(let row=0;row<12;row++){
      const x=-21-row*1.72,y=49+row*.78;
      buildings.box(x,y,z,1.76,1,32,0x647383);
      for(let col=0;col<30;col++){
        if(random()<.11)continue;
        const offset=z-15+col*1.04;
        const h=.77+.35*style(),shirt=colors[Math.floor(random()*colors.length)];
        crowd.box(x,y+.5+h/2,offset,.63,h,.7,shirt);
        crowd.add(head,x,y+h+.68,offset,.51,.54,.49,random()<.5?0x904e33:0xf1af76);
        if(style()<.33)crowd.box(x+.06,y+h+.89,offset,.56,.14,.45,style()<.5?steel:ivory);
        if(style()<.2)crowd.sleeve(x,y+h+.55,offset+.42,shirt,0,.32,style()*6);

      }
    }
    for(const sign of [-1,1]){
      const end=z+sign*15.4;
      buildings.box(-40,56,end,.56,14,.56,steel);
      buildings.add(mast,-21,55.8,end,1,1,1,ivory);
      buildings.add(brace,-21.72,60.2,end,1,1,1,steel);
      buildings.box(-31,61.89,end,25.2,.56,.56,steel);
      const pitch=sign*.258;
      buildings.box(-31,64.15,z+sign*8,26,.51,16.6,roof,0,pitch);
      buildings.box(-18.02,64.05,z+sign*8,.49,1.06,16.65,ivory,0,pitch);
      crowd.box(-17.71,63.91,z+sign*8,.19,.49,16.64,roof,0,pitch);
      buildings.box(-18.36,61.68,z+sign*8,.69,.63,16,steel);
      crowd.box(-17.98,61.52,z+sign*8,.13,.19,16,brass);
      for(let j=0;j<4;j++){
        const rise=3.93-j;
        buildings.box(-18.41,61.8+rise/2,z+sign*(.5+4*j),.22,rise,.26,ivory);
        buildings.box(-18.42,61.8+rise/2,z+sign*(2.17+4*j),.25,Math.hypot(rise,3.48),.23,ivory,0,-sign*Math.atan2(3.48,rise));
      }
    }
    buildings.box(-31,66.38,z,26.63,.41,.92,brass);
  }
  // One atlas for all the garage numbers, mirrored with the race signs.
  const numbers=paint(256,2048,c=>{
    c.font='italic 1000 74px Arial,sans-serif';c.textAlign='center';
    for(let j=0;j<22;j++){
      c.fillStyle=j%2?'#c72432':'#163c8e';c.fillRect(0,j*92,256,92);
      c.fillStyle='#ffc436';c.fillRect(0,j*92+78,256,10);
      c.fillStyle='white';c.fillText(String(j+1).padStart(2,'0'),128,j*92+67);
    }
  });
  const digits=new Batch(track.group,new T.MeshBasicMaterial({map:numbers,side:T.DoubleSide}));
  for(let i=0;i<22;i++){
    const z=93-i*12;
    const fascia=i%2?claret:0x194dab;
    buildings.box(30,47.2,z,16,14.4,11.97,ivory);
    buildings.box(21.91,47.8,z,.28,5.4,11,0x12182e);
    buildings.box(21.35,47.75,z+5.67,1.72,6,.69,steel);
    buildings.box(21.42,46.12,z+5.67,1.83,2.48,.85,fascia);
    for(let j=-1;j<=1;j++){
      buildings.box(21.72,48.88,z+j*3.23,.17,.87,2.9,teal);
      buildings.box(21.71,47,z+j*3.23,.15,2.6,2.92,0x313c53);
      crowd.box(20.47,50.05,z+j*3.57,.24,.17,2.83,0xffe5a6);
    }
    buildings.box(20.75,50.57,z,3.21,.71,11.99,fascia);
    buildings.box(21.42,52.7,z,1.38,3.4,11.73,teal);
    buildings.box(20.7,52.02,z,.28,1.74,11.74,steel);
    for(let j=-2;j<=2;j++)buildings.box(20.55,52.7,z+2.39*j,.32,3.74,.17,ivory);
    buildings.box(28,54.67,z,18.6,.75,11.98,ivory);
    buildings.box(19.43,54.25,z,.69,.38,11.98,claret);
    buildings.box(20.56,56.32,z,.16,.16,12,steel);
    for(const dz of [-6,-2,2])buildings.box(20.56,55.65,z+dz,.14,1.46,.14,steel);
    const panel=new T.PlaneGeometry(4.24,1.67);
    const uv=panel.attributes.uv;
    for(let j=0;j<uv.count;j++)uv.setY(j,1-(i*92+2+(1-uv.getY(j))*87)/2048);
    digits.add(panel,18.87,50.77,z+3.52,1,1,1,0xffffff,-Math.PI/2);
    buildings.box(19.22,50.77,z+3.52,.6,1.87,4.41,steel);
  }
  // Return the pit gallery around both ends, including the rolling start view.
  for(const side of [1,-1]){
    const end=(side===1?93:-159)+side*6;
    const face=(x:number,y:number,w:number,h:number,d:number,color:number)=>
      buildings.box(x,y,end+side*d*.4,w,h,d,color);
    face(29.6,52.65,16.4,3.42,.28,teal);
    face(29.6,51.7,16.4,1.54,.39,steel);
    for(let i=0;i<=6;i++)face(21.5+i*2.7,52.6,.2,3.6,.56,ivory);
    face(29.4,54.5,17.4,.39,.93,claret);
    face(29.4,50.57,17.4,.71,1.17,claret);
    face(30,45.15,16,1.16,.45,steel);
    for(const x of [25.2,30.1,35]){
      face(x,47.48,4.35,5.12,.21,steel);
      face(x,47.24,3.94,4.56,.34,0x425369);
      face(x,48.45,3.78,.71,.47,teal);
      for(let j=0;j<4;j++)face(x,45.62+j*.58,3.94,.075,.49,0x202d40);
      face(x,49.87,2.24,.12,.51,0xffe5a6);
    }
  }
  // A glazed race control box with deep cantilevered sunshades and a pair
  // of radio aerials above the pits. Angular ends face the approaching grid.
  for(const z of [-15,-123]){
    buildings.box(28,56.6,z,11,4.5,21,steel);
    for(let floor=0;floor<2;floor++){
      const y=58.3+floor*4.36;
      buildings.box(26,y,z,13.75,4.37,23.9,0x286281);
      buildings.box(26,y-.99,z,13.9,1.92,24.05,0x132b46);
      buildings.box(26,y+2.1,z,16.7,.73,26.1,ivory);
      buildings.box(26,y-1.89,z,16.45,.43,25.93,claret);
      for(let j=-3;j<=3;j++)buildings.box(19.02,y,z+3.92*j,.46,4.21,.27,steel);
      for(let j=-2;j<=2;j++)buildings.box(26+3.3*j,y,z+12,.31,4.22,.41,steel);
    }
    for(const dz of [-5,5]){
      buildings.box(27,68,z+dz,.22,7,.22,ivory);
      crowd.box(27,71.53,z+dz,.44,.45,.44,0xff351f);
    }
  }
  buildings.finish();crowd.finish();digits.finish();

  const gantry=new Batch(track.group,paintwork);
  for(let i=0;i<36;i++){
    const a=i*Math.PI/36,b=(i+1)*Math.PI/36;
    const shape=new T.BoxGeometry(1.62,2.6,2.7).rotateZ((a+b)/2+Math.PI/2);
    gantry.add(shape,17.4*Math.cos((a+b)/2),45+17.4*Math.sin((a+b)/2),0,1,1,1,0x182751);
    for(let j=0;j<3;j++){
      const r=16.55+.85*j;
      const tile=new T.BoxGeometry(r*.089,.86,.08).rotateZ((a+b)/2+Math.PI/2);
      gantry.add(tile,r*Math.cos((a+b)/2),45+r*Math.sin((a+b)/2),1.4,1,1,1,(i+j)%2?0xffffff:0x111520);
    }
  }
  gantry.finish();
  // Place boards outside the turn. Mirroring the parent also reverses the arrows.
  const arrows=new Batch(track.group,cloth);
  const left=chevron(1),right=chevron(-1);
  for(const [start,side,count] of [[275,-1,4],[677,-1,5],[1550,-1,5],[1770,-1,4],[2055,1,7],[2180,-1,10]]){
    for(let i=0;i<count;i++){
      const s=start+i*15,f=track.sampleAt(s);
      const p=track.trackToWorld(s,side*17.4,3.1);
      const yaw=Math.atan2(-f.tangent.x,-f.tangent.z)-side*.56;
      arrows.box(p.x-.2*Math.sin(yaw),p.y-2,p.z-.2*Math.cos(yaw),.22,5,.22,0x414044,yaw);
      arrows.box(p.x,p.y,p.z,4.2,2.9,.18,0x181b22,yaw);
      arrows.add(side>0?left:right,p.x+Math.sin(yaw)*.115,p.y,p.z+Math.cos(yaw)*.115,
        2.98,2.44,1,0xffce20,yaw);
    }
  }
  const text:T.Texture[]=[numbers,inscription];
  // Mirror the lettering independently of the chevrons. The red boards
  // mark turn-in, with a pair so traffic cannot mask both references.
  const {brake,apex}=track.course.switchback!;
  for(const [s,label] of [[apex-150,'150'],[apex-100,'100'],[brake,'3RD']] as const){
    const turn=s===brake;
    const map=paint(512,320,c=>{
      c.fillStyle='#131f36';c.fillRect(0,0,512,320);
      c.fillStyle=turn?'#e53019':'#ffcd19';c.fillRect(10,10,492,300);
      c.fillStyle=turn?'white':'#141929';c.textAlign='center';
      c.font='italic 1000 194px "Arial Black",sans-serif';
      c.fillText(label,256,207,459);
      c.font='900 62px sans-serif';c.fillText(turn?'PINE   S':'METRES',256,281);
    });
    text.push(map);
    const material=new T.MeshBasicMaterial({map,side:T.DoubleSide});
    const f=track.sampleAt(s);
    for(const side of turn?[-1,1]:[1]){
      const p=track.trackToWorld(s,side*18.5,4.3);
      const yaw=Math.atan2(-f.tangent.x,-f.tangent.z)-side*.32;
      const sign=new T.Mesh(new T.PlaneGeometry(5.2,3.25),material);
      sign.position.copy(p).addScaledVector(new V(Math.sin(yaw),0,Math.cos(yaw)),.025);sign.rotation.y=yaw;track.group.add(sign);
      arrows.box(p.x-.13*Math.sin(yaw),p.y-2.6,p.z-.13*Math.cos(yaw),.26,5,.26,0x353644,yaw);
    }
  }
  arrows.finish();
  const crest=cairnLogo('arch');
  text.push(crest);
  const startLogo=new T.Mesh(new T.PlaneGeometry(20,20/crestAspect),new T.MeshBasicMaterial({map:crest,alphaTest:.4,side:T.DoubleSide}));
  startLogo.position.set(0,58.9,1.6);track.group.add(startLogo);
  const checkpoint=frame(track.checkpointS);
  const checkpointFrame=new Batch(checkpoint,paintwork);
  const span=33, height=2.92, bottom=10-height/2;
  for(const side of [-1,1]){
    checkpointFrame.box(16*side,(bottom-.5)/2,0,.65,bottom+.5,1,0x364553);
  }
  checkpointFrame.box(0,10,0,span,height,1,0xab1826);
  checkpointFrame.finish();
  // Carry the fascia across both uprights without stretching the lettering.
  const banner=paint(1440,128,c=>{
    c.fillStyle='#ab1826';c.fillRect(0,0,1440,128);
    c.fillStyle='#ffcf22';c.fillRect(0,116,1440,12);
    c.fillStyle='white';c.font='italic 1000 105px "Arial Black",sans-serif';
    c.textAlign='center';c.fillText('CHECKPOINT',720,97,1050);
  });
  text.push(banner);
  const faceplate=new T.Mesh(new T.PlaneGeometry(span,height),new T.MeshBasicMaterial({map:banner,side:T.DoubleSide}));
  faceplate.position.set(0,10,.52);checkpoint.add(faceplate);

  const boardRandom=seededRandom(8437);
  // Wall boards share one atlas. Invert its U direction along with the course.
  const names=['KRESTIVO','KING','REDLINE','AXOVIK','OCTANE','VECTOR','SUNJET','NITRO'];
  const map=paint(1024,2048,c=>names.forEach((name,i)=>{
    c.save();c.translate(0,256*i);c.beginPath();c.rect(0,0,1024,256);c.clip();
    sponsorBoard(c,name);c.restore();
  }));
  text.push(map);
  const xyz:number[]=[],uv:number[]=[],faces:number[]=[];
  for(const side of [-1,1])for(let s=5;s<track.totalLength-8;s+=8){
    if((s>1925&&s<2160)||(s>895&&s<1555) || (s>230&&s<815&&s%24!==5))continue;
    const v=Math.floor(boardRandom()*8)/8;
    // Keep the stand frontage clear without reshuffling subsequent logos.
    if(seatingClearance(s,side) || seatingClearance(s+5.5,side))continue;
    for(let i=0;i<=4;i++){
      const u=i/4;
      for(const h of [.16,1.34]){
        const p=track.trackToWorld(s+5.5*u,side*15.48,h);
        xyz.push(...p.toArray());uv.push(side<0?u:1-u,v+(h<1?.002:.123));
      }
      const n=xyz.length/3;
      if(i)faces.push(n-4,n-3,n-2,n-2,n-3,n-1);
    }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(faces);
  track.group.add(new T.Mesh(geo,new T.MeshBasicMaterial({map,side:T.DoubleSide})));
  track.onMirror=()=>{for(const t of text)t.repeat.x=track.direction};
}
// A race-day floatplane crosses the loch as the field emerges from the keep.
// Local +Z points towards the prop. Only the prop and airframe draw separately.
function lochFlybys(parent:T.Group,paint:T.Material,cloth:T.Material){
  const eagle=lochBirds(parent,cloth,true), geese=lochBirds(parent,cloth,false);
  const plane=new T.Group(),prop=new T.Group();
  plane.name='Loch floatplane';
  parent.add(plane);plane.add(prop);plane.visible=false;
  const b=new Batch(plane,paint),blades=new Batch(prop,paint);
  const red=0xee2917,cream=0xfff1cb,blue=0x18344c,gold=0xffac20;
  const oval=new T.SphereGeometry(.5,12,8);
  b.add(oval,0,0,.3,2.42,2.48,9,cream);
  b.add(new T.CylinderGeometry(.38,1.04,6.8,12),0,.18,-3.55,1,1,1,red,0,-1.48);
  b.add(oval,0,.84,1.18,2.24,2.01,4.2,blue);
  b.add(oval,0,0,3.6,2.28,2.33,2.3,red);
  b.add(oval,0,0,4.82,.84,.84,1.22,gold);
  b.add(oval,0,1.26,-6.2,.28,3.9,2.5,red,0,-.32);
  b.add(oval,0,.62,-5.94,6.6,.26,1.89,cream);
  b.box(0,1.63,.91,16,.36,2.54,red);
  b.box(0,1.64,2.13,16,.33,.24,gold);
  for(const side of [-1,1]){
    b.add(oval,8*side,1.63,.91,2,.36,2.53,red);
    b.box(6.87*side,1.63,.91,1.04,.39,2.57,cream);
    b.box(1.1*side,.03,1.05,.2,.42,4.5,red);
    b.box(1.02*side,.98,1.42,.13,1.12,.15,cream);
    b.add(new T.BoxGeometry(.13,4.66,.15).rotateZ(-side*1.13),side*3,.58,1,1,1,1,blue);
    b.add(oval,side*1.69,-2.24,.35,1,1,8.65,red);
    b.add(oval,side*1.69,-2.04,.35,1.02,.74,8.5,cream);
    for(const z of [-1.19,1.8])b.add(new T.BoxGeometry(.18,1.87,.2).rotateZ(side*.52),side*1.3,-1.33,z,1,1,1,blue);
  }
  b.finish();
  prop.position.z=4.89;
  for(let i=0;i<3;i++){
    const a=i*2*Math.PI/3;
    blades.add(oval.clone().scale(.22,1.67,.1).rotateZ(a),-Math.sin(a),Math.cos(a),0,1,1,1,blue);
  }
  blades.finish();
  // Arm once per race lap. A second crossing after reversing cannot replay it.
  let current=-1,last=0,time=Infinity,played=false;
  return (dt:number,s:number,lap:number)=>{
    if(lap!==current){
      current=lap;last=0;played=false;time=Infinity;
      plane.visible=eagle.mesh.visible=geese.mesh.visible=false;
    }
    if(lap!==1&&lap!==3&&lap!==5)return;
    const trigger=lap===1?820:940;
    if(!played&&last<trigger&&s>=trigger&&s<trigger+120){
      played=true;time=(s-trigger)/85;
    }
    last=s;
    if(!Number.isFinite(time))return;
    const subject=lap===1?plane:lap===3?eagle.mesh:geese.mesh;
    if(time>=10){subject.visible=false;time=Infinity;return}
    subject.visible=true;
    if(lap===1){
      const t=time-2.82;
      plane.position.set(438+48*t,20+5.8*t*t,-49-15*t+4*t*t);
      plane.rotation.set(-Math.atan2(11.6*t,50),Math.atan2(48,-15+8*t),.39-.13*t,'YXZ');
      prop.rotation.z+=dt*39;
    }else if(lap===3){
      // Bank across the open viaduct, then climb away from the bridge.
      const t=time-1.38;
      subject.position.set(441-15*t,10.2+1.2*t*t,-75+8*t+1.1*t*t);
      subject.rotation.set(-Math.atan2(2.4*t,17),Math.atan2(-15,8+2.2*t),.56*Math.cos(1.7*t),'YXZ');
      eagle.flap(time);
    }else{
      // A higher crossing beyond the checkpoint, travelling the other way.
      const t=time-2.67;
      subject.position.set(458+16*t,18+1.2*t,67-6*t);
      subject.rotation.set(-.07,Math.atan2(16,-6),0,'YXZ');
      geese.flap(time);
    }
    time+=dt;
  };
}

// One mesh per flight. The eagle has broad, fingered wings and a gold nape.
// Geese have narrower swept wings, long necks and staggered wingbeats.
function lochBirds(parent:T.Group,material:T.Material,eagle:boolean){
  const xyz:number[]=[],rgb:number[]=[],faces:number[]=[];
  const wings:{index:number,side:number,span:number,phase:number}[]=[];
  const tone=new T.Color();
  const dark=eagle?0x291c17:0x272534, back=eagle?0x65391d:0x86786a;
  let x=0,z=0,phase=0;
  function vertex(u:number,y:number,v:number,color:number){
    xyz.push(x+u,y,z+v);tone.setHex(color);rgb.push(tone.r,tone.g,tone.b);
    return xyz.length/3-1;
  }
  for(let i=0;i<(eagle?1:7);i++){
    const row=Math.ceil(i/2);
    x=(i%2?1:-1)*row*4.8;z=-row*4;phase=i*2.4;
    const rings=eagle
      ? [[-1,.07,dark],[-.46,.21,back],[.31,.27,back],[.62,.2,0xcb8739],[.81,.14,0x845022],[.97,.025,0xffb72a]]
      : [[-.92,.06,0xe9e1cc],[-.48,.22,back],[.27,.24,0xe3dac8],[.52,.1,dark],[1.03,.08,dark],[1.16,.135,0xefe7d0],[1.28,.11,dark],[1.47,.02,0xde8039]];
    let prev=-1;
    for(const [v,r,color] of rings){
      const base=xyz.length/3;
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4;
        vertex(r*Math.cos(a),r*Math.sin(a)+Math.max(0,v)*.14,v,color);
        if(prev>=0){
          const k=(j+1)%8;
          faces.push(prev+j,prev+k,base+j,base+j,prev+k,base+k);
        }
      }
      prev=base;
    }
    const tail=eagle?-1.37:-1;
    faces.push(vertex(-.36,.04,tail,dark),vertex(.36,.04,tail,dark),vertex(0,0,-.26,back));
    for(const side of [-1,1]){
      function wing(span:number,y:number,v:number,color:number){
        const index=vertex(side*span,y,v,color);
        wings.push({index,side,span,phase});
        return index;
      }
      let last=-1;
      for(const [span,h,front,rear,color] of eagle
        ? [[.1,0,.45,-.64,back],[1.1,.18,.52,-.55,0x94582c],[1.78,.24,.38,-.53,back],[2.14,.22,.23,-.57,dark]]
        : [[.1,0,.34,-.45,back],[.87,.2,.35,-.39,0xb6aa95],[1.36,.14,.02,-.55,dark],[1.88,.02,-.67,-.77,dark]]){
        const n=wing(span,h,front,color);
        wing(span,h-.09,rear,color);
        if(last>=0)faces.push(last,last+1,n,n,last+1,n+1);
        last=n;
      }
      if(eagle)for(let j=0;j<6;j++){
        const v=.26-j*.15;
        faces.push(wing(1.94,.18,v,dark),wing(2.53+.21*Math.sin(j*.64),.28,v-.05*j,dark),wing(1.94,.14,v-.21,dark));
      }
    }
  }
  const g=new T.BufferGeometry();
  const pos=new T.Float32BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',pos);g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(faces);
  g.computeBoundingSphere();g.boundingSphere!.radius+=2;
  const mesh=new T.Mesh(g,material);
  mesh.name=eagle?'Loch golden eagle':'Loch geese';mesh.visible=false;parent.add(mesh);
  function flap(t:number){
    const strength=eagle
      ? .46*(1-T.MathUtils.smoothstep(t,.42,.96))+.32*T.MathUtils.smoothstep(t,2,2.6)
      : .65;
    for(const {index,side,span,phase} of wings){
      const cycle=t*(eagle?9:15)+phase;
      const a=strength*Math.sin(cycle),b=1.23*strength*Math.sin(cycle-.78);
      const arm=Math.min(span,eagle?1.35:.93),tip=span-arm;
      pos.setX(index,xyz[index*3]+side*(arm*Math.cos(a)+tip*Math.cos(b)-span));
      pos.setY(index,xyz[index*3+1]+arm*Math.sin(a)+tip*Math.sin(b));
    }
    pos.needsUpdate=true;
  }
  return {mesh,flap};
}
