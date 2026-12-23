import {V,move,type Art} from './bayArt';

// Local u follows the rampart, depth recedes from the lighthouse bend.
export function bayRuins({block,quad,cliff,grass,stone,masonry,cypress}:Art){
  const {sin,cos,PI}=Math;
  const P=(u:number,y:number,d=0)=>new V(946+.96*d-.28*u,y+Math.min(18,Math.max(0,y*.42)),476+.96*u+.28*d);
  const honey=0xe8bf8d,ivory=0xffe3b3,umber=0x94644f,shade=0x68494a;
  // The wave-cut shelf, darker tidal band and cap share vertices.
  const ring=(i:number,j:number)=>{
    const a=2*PI*i/48;
    const r=[1.04,1,.86,.81,.68,.63][j]+.04*cos(7*a)+.029*sin(13*a+j);
    const y=[-6,5,21,26,39,45][j]+3*sin(4*a)+2*cos(11*a+j)-Math.max(0,cos(a))*j*2;
    return P(154*r*cos(a),y,82*r*sin(a));
  };
  for(let i=0;i<48;i++){
    for(let j=0;j<5;j++){
      const tint=[0x705960,0xb8856a,0xe5b788,0xd3a988,0x879741][j];
      quad(ring(i,j),ring(i+1,j),ring(i+1,j+1),ring(i,j+1),tint,j===4?grass:cliff);
    }
    const top=P(-25,48);
    quad(ring(i,5),ring(i+1,5),top,top,0x829140,grass);
    const rock=ring(i,1);
    block(rock,8+4*cos(i),6+4*sin(i*3),14,0x986e61,i,'rock');
    if(sin(i*2)>.1){
      const p=ring(i,5);
      block(p,8,4,12,0x445a34,i,'shrub');
      block(move(p,0,3,1),6,3,8,0x869342,i,'shrub');
    }
  }
  // Recessed returns and mortar courses stay aligned across broken edges.
  function wall(u:number,v:number,lo:number,hi:number,d:number,f:number,tint:number){
    for(const z of [d,f])masonry(P(u,lo,z),P(v,lo,z),P(v,hi,z),P(u,hi,z),tint,u,v,lo,hi);
    for(const x of [u,v])masonry(P(x,lo,d),P(x,lo,f),P(x,hi,f),P(x,hi,d),umber,d,f,lo,hi);
    quad(P(u,hi,d),P(v,hi,d),P(v,hi,f),P(u,hi,f),ivory,stone);
  }
  // Individual wedge stones surround an open vault. Return the soffit
  // all the way through the wall, with deeper shade under the keystone.
  function vault(u:number,y:number,r:number,d:number,f:number){
    const A=(i:number,radius:number,z:number)=>P(u+radius*cos(i*PI/13),y+radius*sin(i*PI/13),z);
    for(let i=0;i<13;i++){
      const outer=r+(i===6?3.6:2.55);
      // Recess the surviving spandrels behind the cut stone surrounds.
      if(u<20){
        const cap=y+r+4;
        const x=(k:number)=>u+r*cos(k*PI/13);
        const h=(k:number)=>y+r*sin(k*PI/13);
        for(const z of [d,f])
          masonry(A(i,r,z),A(i+1,r,z),P(x(i+1),cap,z),P(x(i),cap,z),
            0xc7956d,x(i),x(i+1),h(i),cap,h(i+1),cap);
        quad(P(x(i),cap,d),P(x(i+1),cap,d),P(x(i+1),cap,f),P(x(i),cap,f),ivory,stone);
      }
      for(const z of [d-.48,f+.48]){
        quad(A(i,r,z),A(i+1,r,z),A(i+1,outer,z),A(i,outer,z),[ivory,honey,0xf1d3ad][i%3],stone);
      }
      quad(A(i,r,d-.48),A(i+1,r,d-.48),A(i+1,r,f+.48),A(i,r,f+.48),shade,stone);
      quad(A(i,outer,d-.48),A(i+1,outer,d-.48),A(i+1,outer,f+.48),A(i,outer,f+.48),honey,stone);
    }
  }
  // Hollow square watchtower. The seaward corner has fallen into the yard.
  wall(-60,-18,32,78,-19,18,honey);
  for(const z of [-19,12]){
    wall(-61,-17,75,78,z-1,z+8,ivory);
    for(const x of [-56,-39,-22])wall(x-4,x+4,78,94,z,z+7,honey);
    for(const x of [-47.5,-30.5])vault(x,94,4.5,z,z+7);
    wall(-60,-52,94,111,z,z+7,honey);
    wall(-43,-35,94,103,z,z+7,0xcc966a);
    wall(-26,-18,94,z<0?103:105,z,z+7,honey);
  }
  wall(-60,-53,78,105,-12,12,umber);
  wall(-60,-53,105,111,-12,-3,honey);
  wall(-61,-52,111,116,-20,-9,ivory);
  for(const x of [-58,-23]){
    wall(x-3,x+3,37,73,-23,-18,0xc7916a);
    wall(x-4,x+4,71,74,-24,-18,ivory);
  }
  for(const x of [-49,-30])wall(x-1.6,x+1.6,57,69,-19.4,-18,0x352e3b);
  // The surviving arcade steps down towards the collapsed east curtain.
  for(let i=0;i<4;i++){
    const x=-14+22*i;
    wall(x-4,x+4,31,64,-9,2,i%2?honey:0xd3a074);
    wall(x-5,x+5,62,64,-10,3,ivory);
    if(i<3)vault(x+11,64,7,-9,2);
  }
  for(const x of [-14,8,30])wall(x-4,x+4,64,75,-9,2,honey);
  wall(-18,12,75,78,-10,3,ivory);
  for(const [x,h] of [[-18,88],[-12,84],[-6,81],[0,82],[6,80]])
    wall(x,x+6,78,h,-9,2,honey);
  for(const [x,y,h] of [[-74,36,38],[-84,32,28],[64,31,32],[73,30,22]])cypress(P(x,y,6),h,4,true);
  for(let i=0;i<7;i++){
    const x=56+i*6;
    wall(x,x+6,26,59-i*3+3*sin(5*i),-8,1,honey);
    block(P(x,42-i,-12),5,4,5,0xc59870,i,'rock');
  }
  for(const [u,y,d] of [[-54,76,-20],[-24,74,-21],[8,63,-10],[52,62,-10],[-60,53,-23]]){
    for(let i=0;i<6;i++){
      const h=3+2*cos(i*4);
      block(P(u+i-3,y-h,d),2,h+1,1.8,i%2?0x476333:0x78953f,i,'shrub');
    }
  }
  // Pale stone repairs on the corner and alternating ledges below the slit windows.
  for(let i=0;i<7;i++){
    const x=i%2?-61:-60;
    wall(x,x+5,48+i*3.6,51.4+i*3.6,-23.4,-22.8,i%2?ivory:honey);
  }
  wall(-54,-26,54,56,-21,-18,ivory);
  return P(0,0);
}
