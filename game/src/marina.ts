import {bayRuins} from './bayRuins';
import {fanDrone} from './bayDrone';
import {bayGulls} from './bayGulls';
import {bayLiner} from './bayLiner';
import {powerboats} from './coastPowerboats';
import {fleet} from './coastFleet';
import {coastWater} from './coastWater';
import {buildPod} from './dolphins';
import * as T from 'three';
import { V, move, type Art } from './bayArt';
import type { SpeedwayTrack } from './track';

export function marina(track:SpeedwayTrack,root:T.Group,art:Art,labels:T.Mesh[]){
  const {block,beam,random,quad}=art;
  const clock={value:0};
  const cape=new V(473,0,587);
  const shoal=coastWater(track,root,clock,cape);
  const white=0xfff9e9,glass=0x183652,red=0xdb3621;
  const {sin,cos,PI}=Math;
  // Four offshore silhouettes. Keep the same five seeded samples per
  // outcrop so the fleet and harbour placements remain stable.
  for(let j=0;j<16;j++){
    const group=j>>2,k=j%4;
    const [x,z]=[[1070,-645],[1040,-196],[1130,118],[1100,815]][group];
    const p=new V(x+random()*36,0,z+k*39+random()*12);
    const w=43+random()*17,h=[28,49,70,39][k]+random()*14;
    const needle=group===1&&k===2;
    block(p,needle?25:w,needle?119:h*(group===3 ? .54 : 1),needle?22:53,
      [0x716686,0xa17a81,0x887a93,0x796c85][group],random(),'rock');
    if(group===2&&k===2){
      block(move(p,0,h*.74,0),32,23,30,0x798448,0,'rock');
      block(move(p,0,h*.74+20,0),19,35,20,0xd69c72,0,'drum');
      for(let i=0;i<7;i++)block(move(p,8*cos(i),h*.74+39,8*sin(i)),4,5,4,0xffd399,i);
    }
  }
  const island=bayRuins(art);
  shoal(island,84,145,65);
  fleet(art,shoal);
  // The outside berths face the return span. Keep the inside channel
  // open for the leaping pod and the flags clear of the corner boards.
  function berth(x:number,z:number,yaw:number,size:number,trim:number,decks:number){
    const cs=cos(yaw)*size,sn=sin(yaw)*size;
    const P=(a:number,h:number,b=0)=>new V(x+a*cs+b*sn,h*size,z+b*cs-a*sn);
    const box=(a:number,h:number,w:number,l:number,t:number,d:number,c:number)=>
      block(P(a,h,w),l*size,t*size,d*size,c,yaw);
    const navy=0x0b2646,teak=0xd69560,brass=0xffbd46;
    // The undercut transom steps down to a bathing platform. The sheer
    // rises sharply at the bow above a slender painted boot stripe.
    const ribs=[[-42,6,4],[-35,8,6],[-26,9,7],[12,9,7],[28,7,7.6],[39,4,9],[47,.02,10]];
    const edge=(i:number,side:number,u:number)=>{
      const [a,w,h]=ribs[i];
      return P(a-(1-u)*Math.max(0,a-25)*.33,h*u,side*w*(.78+.22*u));
    };
    for(let i=1;i<ribs.length;i++){
      quad(edge(i-1,-1,1),edge(i,-1,1),edge(i,1,1),edge(i-1,1,1),teak);
      for(const side of [-1,1]){
        for(const [a,b,c] of [[-.18,.1,navy],[.1,.18,trim],[.18,.48,white],[.48,.71,glass],[.71,1,white]])
          quad(edge(i-1,side,a),edge(i,side,a),edge(i,side,b),edge(i-1,side,b),i===6&&c===glass?white:c);
        const rail=(j:number)=>move(edge(j,side,1),0,1.16*size,0);
        beam(rail(i-1),rail(i),.16*size,white);
        beam(edge(i,side,1),rail(i),.21*size,white);
      }
    }
    quad(edge(0,-1,1),edge(0,1,1),edge(0,1,-.18),edge(0,-1,-.18),white);
    box(-43,.84,0,4,.72,12,white);
    for(let j=0;j<decks;j++){
      const a=-29+j*3,b=26-j*6.6,h=7+j*4,w=8-j*.81;
      box((a+b)/2-2,h,0,b-a+9,.63,2*w+1,white);
      for(const side of [-1,1]){
        const panel=(u:number,v:number,offset=0)=>
          P(u+v*(2.5-7.5*(u-a)/(b-a)),h+v*4,side*(w-.7*v+offset));
        quad(panel(a,0),panel(b,0),panel(b,1),panel(a,1),navy);
        for(let u=a+5;u<b;u+=6)beam(panel(u,0),panel(u,1),.31*size,white);
        quad(panel(a-4,0,.13),panel(a+9,0,.13),panel(a+5,1,.13),panel(a,1,.13),white);
        beam(panel(a+5,0),panel(a+6,1),.86*size,trim);
        box((a+b)/2-2,h+.57,side*(w+.45),b-a+9,.58,.28,j===decks-1?trim:j?white:brass);
      }
      for(const u of [a,b]){
        const end=u===a?a+2.5:b-5;
        quad(P(u,h,w),P(u,h,-w),P(end,h+4,.7-w),P(end,h+4,w-.7),glass);
      }
    }
    const h=7+4*decks;
    box(-12,h,0,36,1.07,13,white);
    box(-12,h+.92,0,34,.82,12,trim);
    for(const side of [-1,1]){
      block(P(-15,h+2.18,side*4),1.72*size,1.91*size,1.72*size,white,yaw,'rock');
      beam(P(-4,h,side*4),P(-11,h+8),1.27*size,white);
    }
    beam(P(-11,h+8),P(-11,h+15),.37*size,navy);
    beam(P(-11,h+8,-4),P(-11,h+8,4),.74*size,white);
    quad(P(-11,h+15),P(-21,h+14.3,1),P(-21,h+10,1),P(-11,h+10.8),trim);
    // A striped canopy over the aft viewing deck.
    for(const side of [-1,1])beam(P(-29,h+1,5*side),P(-28,h+4.4,5*side),.24*size,white);
    for(let i=0;i<7;i++)box(-24,h+4.4,1.68*(i-3),11,.55,1.68,i%2?white:trim);
    for(let a=-37;a<40;a+=7)shoal(P(a,0),6*size,(a>29?4:8)*size,5,1);
  }
  berth(325,740,-.24,.86,0x147fb6,3);
  berth(227,709,-.12,1.12,red,4);
  berth(126,709,.05,.78,0xff9e18,3);
  berth(-57,305,-1.52,.94,0x12aa99,4);
  const liner=bayLiner(root,art,shoal,labels);
  // Sand crescent and the striped beach club parasols
  for(let j=0;j<34;j++){
    const p=new V(40+j*14,0,-315-59*sin(j*PI/34));
    shoal(p,46,55,120);
    block(p,52,5,64,0xf1ca90,0,'rock');
    if(j%2===0){
      block(move(p,6,6,21),.18,6,.18,white);
      block(move(p,6,9,21),4,2,4,j%4?red:white,0,'cone');
    }
    if(j%3===0){
      block(move(p,0,6,-29),31,16,21,white);
      for(let k=0;k<4;k++)block(move(p,0,4+k*3,-18),31,1.8,1,glass);
      block(move(p,0,15,-29),34,2,25,red);
    }
  }
  // Rose granite on the weather side, pale rock and a keeper's cottage
  // on the grassy saddle. The tower and gallery share a tapered profile.
  const rocks=[0xc5846b,0xe7b38b,0x995b51,0xffd5a6,0xad7461];
  for(let i=0;i<43;i++){
    const a=i*2.4,p=move(cape,48*cos(a),0,40*sin(a));
    const h=17+random()*12;
    block(p,23,h,21,rocks[i%5],a,'rock');
    const foot=move(cape,69*cos(a),.3,58*sin(a));
    block(foot,7+random()*6,2+random()*5,9,0x875660,a,'rock');
    block(move(p,-13*cos(a),.72*h,-12*sin(a)),15,4,13,i%2?0x88912d:0x576727,a,'shrub');
  }
  block(cape,60,27,56,0x839135,0,'rock');
  // White rail follows the rim of the keeper's terrace.
  block(move(cape,0,15,0),91,11,85,0x889044,0,'drum');
  const path=(i:number,h:number)=>move(cape,42*cos(i*.12),h,39*sin(i*.12));
  for(let i=0;i<21;i++){
    const a=path(i,21),b=path(i+1,21);
    beam(a,b,3.5,0xe9cd97,1.1);
    beam(path(i,13),path(i,24),.58,white);
    beam(path(i,23.6),path(i+1,23.6),.45,white);
  }
  beam(path(21,13),path(21,24),.58,white);
  const L=(h:number)=>move(cape,0,h,0);
  const ring=(h:number,r:number,i:number)=>move(cape,r*cos(i*PI/12),h,r*sin(i*PI/12));
  const drum=(h:number,r:number,dy:number,c:number)=>block(L(h),r,dy,r,c,0,'drum');
  const brass=0xffb541,signal=0xff341a;
  drum(24,14,8,0xf6c498);drum(28,13,1.25,glass);
  for(let j=0;j<6;j++){
    const h=28+j*8,r=11-j*.87;
    for(let i=0;i<24;i++)quad(ring(h,r,i),ring(h,r,i+1),ring(h+8,r-.87,i+1),ring(h+8,r-.87,i),j%2?signal:white);
    for(let i=0;i<24;i+=6){
      const w=ring(h+4,r-.41,i),a=-i*PI/12;
      block(w,.64,3.5,1.92,j%2?white:brass,a);
      block(ring(h+4,r-.24,i),.53,2.96,1.46,glass,a);
    }
  }
  drum(75.78,7,.94,glass);drum(76.72,8.53,1.17,white);
  drum(77.5,8.95,.63,glass);drum(78.4,5.08,1.6,signal);
  drum(83,3.87,7.86,0xffce66);drum(87,5.94,.84,glass);
  block(L(89.44),6.4,4.22,6.4,signal,0,'cone');
  drum(92.1,.48,3.74,brass);drum(94,.26,2.67,glass);
  for(let i=0;i<24;i++){
    beam(ring(77.8,8.62,i),ring(80.4,8.62,i),.22,glass);
    for(const h of [79,80.4])beam(ring(h,8.62,i),ring(h,8.62,i+1),.16,h>80?brass:glass);
    if(i%2===0){
      beam(ring(79,4.59,i),ring(87,4.59,i),.32,glass);
      beam(ring(73,6.18,i),ring(76.7,8.08,i),.47,white);
    }
  }
  const house=move(cape,24,26,9);
  block(house,18,12,12,white);
  for(const side of [-1,1]){
    const roof=(x:number,z:number)=>move(house,x,9.66-.54*Math.abs(z),z);
    quad(roof(-10,0),roof(10,0),roof(10,side*7.5),roof(-10,side*7.5),red);
    const x=side*9;
    quad(roof(x,-6),roof(x,6),roof(x,0),roof(x,0),white);
    for(let i=-1;i<2;i++){
      block(move(house,i*5,2,side*6),2.3,3,.45,glass);
      block(move(house,x,2,i*3.8),.45,2.8,1.61,glass);
    }
    block(move(house,x+side*3.6,2,-10),2.51,8,2.51,0x284c37,0,'shrub');
  }
  block(move(house,5,9,1),2.22,6.02,2.22,white);
  const lens=new T.Mesh(new T.SphereGeometry(2),new T.MeshBasicMaterial({color:0xfffeca}));
  root.add(lens);
  // The lantern sweeps past a fixed brass cage. A soft additive fan
  // produces a flash as it turns across the driver's eye.
  const ray=new T.Mesh(new T.ConeGeometry(9,122,16,1,true),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    vertexShader:`varying float taper; void main(){taper=uv.y;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying float taper; void main(){gl_FragColor=vec4(1.,.78,.36,.21*taper*taper);}`
  }));
  ray.geometry.translate(0,-61,0);ray.rotation.z=PI/2;
  const beacon=new T.Group();beacon.position.copy(L(83));beacon.add(ray);root.add(beacon);
  const race=powerboats(root);
  const foam=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshBasicMaterial(),180);
  foam.instanceMatrix.setUsage(T.DynamicDrawUsage);
  foam.boundingSphere=new T.Sphere(cape.clone(),93);
  root.add(foam);
  // Each wave breaks in a short fan against one outcrop. Keep the broad
  // swash low, then throw finer white tips back out over the turquoise lip.
  const points=Array.from({length:foam.count},(_,i)=>{
    const site=Math.floor(i/10),j=i%10,a=site*2.4+.08*sin(i*7.3);
    const x=cos(a),z=sin(a),tip=j>=4;
    foam.setColorAt(i,new T.Color(tip?0xfffdf5:0xc6f8ff));
    return {x,z,tip,phase:.37*site+.013*j,speed:.32+.045*cos(site),
      width:tip?.25+.22*cos(i)**2:1.8+.54*sin(i),
      lift:tip?1.85+3.45*sin(i*2)**2:.66+.52*cos(i)**2,drift:3+2*sin(i*6.8)};
  });
  const m=new T.Matrix4();
  const drone=fanDrone(track,root);
  const gulls=bayGulls(track,root);
  const pod=buildPod(track,root);
  return (dt:number,s=0,lap=0,player?:T.Vector3)=>{
    drone(dt,s,lap,player);
    pod(dt,s,lap);gulls(dt);
    const t=clock.value+=dt;
    beacon.rotation.y=-2*t;
    lens.position.set(cape.x+5.4*cos(2*t),83,cape.z+5.4*sin(2*t));
    race(t);liner(t);
    points.forEach((p,i)=>{
      const u=Math.min(1,((t*p.speed+p.phase)%1)*(p.tip?2.14:1.48));
      const arc=4*u*(1-u),w=p.width*arc,r=u*p.drift;
      m.makeScale(w,w*(p.tip?1.85:.49),w)
        .setPosition(cape.x+(76+r)*p.x,arc*p.lift, cape.z+(65+r)*p.z);
      foam.setMatrixAt(i,m);
    });
    foam.instanceMatrix.needsUpdate=true;
  };
}
