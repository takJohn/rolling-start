import {BayPeople} from './bayPeople';
import {move,type Art} from './bayArt';
import type {SpeedwayTrack} from './track';

// Small race-day scenes share the town's existing stone, prop and cloth
// batches. Each has a level footing so that wheels sit flat on banked turns.
export const citrusStation=469;
export function bayStories(track:SpeedwayTrack,{block,beam,quad}:Art){
  const {cos,sin,PI}=Math;
  const milk=0xfff3ce,red=0xe73724,mint=0x10ac9b,ink=0x17233a,wood=0xa45929,
    steel=0x768692,blue=0x1558b3,lemon=0xffbc17,glass=0x184065;
  function site(s:number,x:number,width:number,length:number){
    const f=track.sampleAt(s),a=Math.atan2(-f.right.z,f.right.x);
    const o=track.trackToWorld(s,x,.23);
    const P=(u:number,y:number,z:number)=>move(o,u*cos(a)-z*sin(a),y,-u*sin(a)-z*cos(a));
    const B=(u:number,y:number,z:number,w:number,h:number,d:number,c:number)=>block(P(u,y,z),w,h,d,c,a);
    B(0,-1.69,0,width,3.28,length,0xb28465);
    B(0,-.13,0,width+.12,.26,length+.12,0xf4d8ac);
    const people=new BayPeople();
    function facing(u:number,z:number){return P(u,0,z).sub(o)}
    function wheel(u:number,z:number,r:number){
      // Axle along local X with recessed, painted hubs.
      for(const k of [-1,1]){
        const face=(i:number,t:number,out:number)=>P(k*(u+out),r+r*t*cos(i*PI/6),z+r*t*sin(i*PI/6));
        const hub=face(0,0,.27);
        for(let i=0;i<12;i++){
          const j=i+1;
          quad(face(i,1,-.25),face(j,1,-.25),face(j,1,.25),face(i,1,.25),i%2?ink:0x292c35);
          quad(face(i,1,.25),face(j,1,.25),face(j,.56,.27),face(i,.56,.27),0x151925);
          quad(face(i,.56,.27),face(j,.56,.27),hub,hub,r>1?lemon:milk);
        }
      }
    }
    return {P,B,people,facing,wheel};
  }
  // A citrus stall faces the approach to the Old Town chicane.
  {
    const {P,B,people,facing}=site(citrusStation,19.1,5.2,10);
    for(const z of [-4.4,4.4])B(1.6,2.35,z,.19,4.7,.19,wood);
    for(let i=0;i<15;i++){
      const z=-4.8+i*.64,c=i%2?milk:0x147454;
      quad(P(1.8,4.7,z),P(1.8,4.7,z+.64),P(-2.4,3.6,z+.64),P(-2.4,3.6,z),c);
      quad(P(-2.4,3.6,z),P(-2.4,3.6,z+.64),P(-2.4,3.05,z+.64),P(-2.4,3.05,z),c);
    }
    for(let j=0;j<4;j++){
      const z=-3.3+j*2.2;
      B(-1,.69,z,1.9,1.38,2.1,wood);
      for(const y of [.3,.86,1.36])B(-1.99,y,z,.12,.22,2.1,0xf3bb70);
      for(let i=0;i<9;i++){
        const top=i===8;
        block(P(top?-1:-1.46+.75*(i%2),top?1.94:1.57,z+(top?0:Math.floor(i/2)*.51-.765)),
          .31,.3,.3,[0xff7e0e,0xffe116,0xacda21,0xff5421][j],i,'tree');
      }
    }
    // A large enamel orange hangs over the approaching end of the awning.
    beam(P(1.6,4.6,-4.4),P(1.6,6.7,-4.4),.17,wood);
    beam(P(1.6,6.5,-4.4),P(-.72,6.5,-4.4),.17,wood);
    block(P(-.72,6.16,-4.4),1.26,1.22,.46,0xff8511,0,'tree');
    block(P(-.14,7.34,-4.4),.73,.31,.39,0x3fa92f,0,'tree');
    people.add(P(.72,.34,-2.25),facing(-1,-.25),'vendor',0,milk,mint);
    people.add(P(.72,.34,2.12),facing(-1,.16),'vendor',1,blue,lemon);
    B(.76,.17,0,1.48,.34,6.4,wood);
    people.finish(track.group,'Citrus vendors',track.tide);
  }
  // The gelataio has stopped serving to watch the field come through.
  {
    const {P,B,people,facing,wheel}=site(356,21.4,6.8,20);
    wheel(1,-2,.64);
    B(0,1.12,-2,2.1,1.33,4.9,mint);
    B(0,1.67,-2,2.3,.19,5.1,milk);
    for(const z of [-4,.12])B(0,2.53,z,.16,3.14,.16,red);
    for(let i=0;i<11;i++){
      const z=-4.75+i*.5;
      for(const k of [-1,1]){
        const c=i%2?milk:red;
        quad(P(0,4.45,z),P(0,4.45,z+.5),P(k*1.83,3.75,z+.5),P(k*1.83,3.75,z),c);
        quad(P(k*1.83,3.75,z),P(k*1.83,3.75,z+.5),P(k*1.83,3.33,z+.5),P(k*1.83,3.33,z),c);
      }
    }
    for(let i=0;i<5;i++)B(-.5,1.88,-3.52+i*.76,.98,.34,.71,[0x66331b,0xfe99b1,0x95ce48,milk,lemon][i]);
    people.add(P(-.63,0,1.32),facing(-1,-.32),'vendor',2,milk,red);
    // Oversized waffle cone above the awning. Its pointed end faces down.
    for(let i=0;i<10;i++){
      const rim=(j:number)=>P(.1+.92*cos(j*PI/5),6.6,-2+.92*sin(j*PI/5));
      const tip=P(.1,4.33,-2);
      quad(tip,rim(i),rim(i+1),tip,i%2?0xfdad49:0xcc7233);
    }
    for(const [y,z,r,c] of [[6.92,-2,1.13,0xff729c],[8.19,-2.12,.9,0xffeab7],[9,-2,.36,red]])
      block(P(.1,y,z),r,r,r,c,0,'tree');
    const shirts=[blue,red,lemon,mint,red,blue];
    for(const [table,z] of [-7.45,4,8].entries()){
      B(0,1.72,z,.12,3.44,.12,milk);
      B(0,1,z,1.72,.16,1.72,milk);
      B(.42,1.25,z,.19,.34,.19,red);
      for(let j=0;j<10;j++){
        const edge=(i:number)=>P(1.93*cos(i*PI/5),3.06,z+1.93*sin(i*PI/5));
        const tip=P(0,3.83,z);
        quad(edge(j),edge(j+1),tip,tip,j%2?milk:mint);
      }
      for(const k of [-1,1]){
        B(1.48*k,.56,z,.83,.96,.87,mint);
        B(1.86*k,1.04,z,.18,1.11,.87,mint);
        B(.83*k,.48,z,.45,.1,.74,mint);
        const id=2*table+(k>0?1:0);
        people.add(P(1.42*k,.53,z),facing(-k,-.18),'guest',id,shirts[id],id%4?ink:milk);
      }
    }
    people.finish(track.group,'Gelato terrace',track.tide);
  }
  // A red vineyard tractor towing a slatted trailer of newly picked grapes.
  {
    const {P,B,people,facing,wheel}=site(1319,-19.9,5.68,19);
    wheel(1.35,1,1.49);wheel(1.15,5.36,.88);wheel(1.31,-5.65,1);
    B(0,1.36,3,1.94,.75,6.8,ink);
    B(0,2.25,4.23,2.15,1.47,4.52,red);
    B(0,2.3,6.51,1.61,1,.1,ink);
    B(.71,3.81,4.38,.23,2.61,.23,ink);
    B(.71,5.06,4.38,.37,.17,.37,steel);
    B(0,2.36,1,1.42,1.31,1.89,red);
    for(const k of [-1,1]){
      B(k*1.39,3.14,1,.84,.19,3.13,red);
      for(const z of [-.3,2.46])B(k*1.08,4,z,.16,2.79,.16,ink);
      B(k*.9,2.78,6.51,.34,.34,.19,milk);
    }
    B(0,5.38,1,3.32,.33,3.78,red);
    B(0,5.8,1,.42,.58,.42,lemon);
    B(0,1,-1.42,.33,.27,3,ink);
    B(0,1.41,-5.2,3.36,.46,5.8,0x28553e);
    for(const k of [-1,1]){
      for(let i=0;i<3;i++){
        B(k*1.59,1.78+i*.44,-5.2,.17,.36,5.8,0xd59648);
        B(0,1.78+i*.44,-5.2+k*2.8,3.2,.36,.17,wood);
      }
      for(const z of [-8,-5.2,-2.4])B(k*1.68,2.18,z,.18,1.58,.18,wood);
    }
    for(let i=0;i<24;i++)block(P((i%3-1)*.98,2.83+.23*sin(i*17),-7.44+Math.floor(i/3)*.65),
      .88,.69,.72,i%3?0x572363:0x97366d,i,'tree');
    people.add(P(2.18,0,-1.37),facing(1,-.36),'farmer',3,lemon,milk);
    people.finish(track.group,'Vineyard supporter',track.tide);
  }
  // The headland silhouette stays clear to seaward. On the landward
  // crest, a line of signal pennants leads to the camera crew.
  for(let j=0;j<7;j++){
    const s=3812+j*15,base=track.trackToWorld(s,-20.5,-1);
    const h=9+1.4*cos(j*.9);
    const tip=move(base,0,h,0);
    beam(base,tip,.19,milk);
    const f=track.sampleAt(s);
    const P=(u:number,y:number)=>move(tip,0,y,0).addScaledVector(f.right,-u)
      .addScaledVector(f.tangent,.5*u+.38*sin(u+j));
    const tint=[mint,red,blue,lemon][j%4];
    for(let i=0;i<5;i++){
      const a=i*1.2,b=a+1.2;
      const top=(x:number)=>P(x,-.25-.2*x);
      const bottom=(x:number)=>P(x,-3.15+.28*x);
      quad(top(a),top(b),bottom(b),bottom(a),i===1?milk:tint);
    }
  }
  // The outside broadcast unit has set up on the lighthouse approach.
  {
    const {P,B,people,facing,wheel}=site(3930,-22.3,9.4,20);
    wheel(1.54,-1.59,.85);wheel(1.54,4.48,.85);
    B(0,2.34,1.45,3.5,3.27,9.51,milk);
    B(0,2.72,4.92,3.6,1.59,2.78,glass);
    B(0,1.59,1.45,3.61,.72,9.6,blue);
    B(0,2.08,1.45,3.63,.22,9.61,red);
    for(const k of [-1,1]){
      B(k*1.77,3.19,-1,.11,1,3.71,glass);
      B(k*1.34,1.5,-3.35,.51,.71,.12,red);
      B(k*.47,2.72,-3.35,.73,.92,.14,glass);
      beam(P(k*1.59,4,3.4),P(k*1.59,6.77,3.4),.09,ink);
    }
    B(0,4.64,0,.51,1.64,.51,steel);
    const dish=(i:number,r:number)=>P(2.54*r*cos(i*PI/8),5.33+1.35*r*sin(i*PI/8)+.84*r*r,2.14*r*sin(i*PI/8)-.63*r*r);
    for(let i=0;i<16;i++){
      const centre=dish(0,0);
      quad(centre,dish(i,1),dish(i+1,1),centre,i%2?0xe3edf9:milk);
      beam(dish(i,1),dish(i+1,1),.18,blue);
      if(i%4===0)beam(dish(i,1),P(0,7.86,-1.71),.1,steel);
    }
    B(0,7.85,-1.71,.68,.55,.71,red);
    for(const z of [-6,8]){
      B(3,1.11,z,3,2.21,3,blue);
      for(let k=0;k<3;k++)beam(P(3+cos(k*2.094),2.2,z+sin(k*2.094)),P(3,4,z),.15,ink);
      B(3,4.22,z,.73,.88,1.48,ink);
      B(3,4.22,z-.88,.87,.81,.4,steel);
      B(3,4.22,z-1.13,.67,.64,.2,glass);
      B(3,4.14,z+.83,.19,.15,.23,steel);
      B(3,4.75,z,.27,.18,.29,red);
      people.add(P(3,2.215,z+1.13),facing(0,-1),'operator',z<0?4:2,red,ink);
    }
    people.finish(track.group,'Broadcast operators');
  }
}
