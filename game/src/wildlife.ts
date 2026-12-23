import * as T from 'three';
import type { SpeedwayTrack } from './track';

type Point=[number,number,number];
const up=new T.Vector3(0,1,0);

// Assemble faceted silhouettes in local coordinates. Only the stag's head
// and the fox's brush need separate transforms once the scene is built.
class Sculpt {
  private xyz:number[]=[];
  private colors:number[]=[];
  private add(shape:T.BufferGeometry,colour:number){
    const p=shape.attributes.position, c=new T.Color(colour);
    for(let i=0;i<(shape.index?.count??p.count);i++){
      const k=shape.index?shape.index.getX(i):i;
      this.xyz.push(p.getX(k),p.getY(k),p.getZ(k));
      this.colors.push(c.r,c.g,c.b);
    }
  }
  oval(at:Point,size:Point,color:number,tilt=0){
    this.add(new T.IcosahedronGeometry(1,1).scale(...size).rotateZ(tilt).translate(...at),color);
  }
  link(a:Point,b:Point,r:number,end:number,color:number){
    const dir=new T.Vector3(...b).sub(new T.Vector3(...a));
    const g=new T.CylinderGeometry(end,r,dir.length(),6);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,dir.normalize()));
    this.add(g.translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2),color);
  }
  finish(parent:T.Group,mat:T.Material){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));
    g.computeVertexNormals();
    const mesh=new T.Mesh(g,mat);
    parent.add(mesh);
    return mesh;
  }
}

export function wildlife(track:SpeedwayTrack,mat:T.Material){
  const ink=0x22181a,cream=0xffe7ba,fur=0xdf6726,hoof=0x402726;
  function shelf(s:number,r:number,h:number){
    const root=new T.Group(),f=track.sampleAt(s);
    root.position.copy(track.trackToWorld(s,-15.6)).addScaledVector(
      new T.Vector3(f.right.x,0,f.right.z).normalize(),-r-2);
    root.position.y+=h;
    root.rotation.y=Math.atan2(-f.tangent.x,-f.tangent.z);
    track.group.add(root);
    const rock=new Sculpt();
    rock.link([0,-8,0],[0,-.32,0],r+1,r*.86,0x716862);
    rock.link([0,-.33,0],[0,0,0],r*.88,r*.82,0x86953e);
    // Break up the exposed cliff edge with tilted slabs and turf.
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8, x=Math.cos(a)*r*.75,z=Math.sin(a)*r*.75;
      const w=r*(.22+.07*Math.sin(i*43));
      rock.oval([x,-2.85-.4*Math.cos(i*13),z],[w,2.65,w], [0x796e66,0x534f51,0x938571][i%3],.21*Math.sin(i));
      rock.oval([x,-.34,z],[w*.83,.29+.1*Math.sin(i*7),w*.84],i%2?0x657a33:0x899739);
    }
    rock.finish(root,mat);
    return root;
  }
  const knoll=shelf(486,8,4.6);
  function deer(z:number,scale:number,yaw:number,stag:boolean){
    const body=new Sculpt(),head=new Sculpt(),root=new T.Group();
    root.position.set(stag?4:2.65,0,z);root.rotation.y=yaw;root.scale.setScalar(scale);knoll.add(root);
    const coat=stag?fur:0xe9994a, mane=stag?0x73361f:0xae602e;
    body.oval([0,1.14,0],[.86,.37,.31],coat);
    body.oval([-.63,1.18,0],[.23,.25,.26],cream);
    body.oval([.5,1.18,0],[.39,.45,.32],mane);
    for(const side of [-1,1])for(const leg of [-1,1]){
      const x=.51*leg,z=.165*side, knee=x+(leg<0?-.18:.02),toe=x+side*.13;
      body.link([x,1.24,z],[knee,.53,z],leg<0?.22:.15,.064,coat);
      body.link([knee,.55,z],[toe,.08,z],.06,.046,mane);
      body.oval([toe+.03,.061,z],[.11,.08,.07],hoof);
    }
    const pivot=new T.Group();pivot.position.set(.52,1.19,0);root.add(pivot);
    head.link([0,0,0],[.34,.73,0],.28,.155,mane);
    head.oval([.43,.83,0],[.26,.18,.155],coat,-.28);
    head.link([.51,.82,0],[.8,.65,0],.135,.089,coat);
    head.oval([.81,.65,0],[.075,.066,.095],ink);
    for(const side of [-1,1]){
      head.oval([.51,.86,side*.14],[.038,.04,.024],ink);
      head.link([.31,.9,.09*side],[.16,1.1,.34*side],.083,.012,coat);
      if(!stag)continue;
      const base:Point=[.37,.94,.085*side],fork:Point=[.23,1.26,.28*side],beam:Point=[-.1,1.64,.49*side];
      head.link(base,fork,.055,.044,0x754325);
      head.link(fork,beam,.044,.033,0xb77d43);
      head.link(fork,[.51,1.52,.34*side],.038,.005,cream);
      for(let i=0;i<3;i++){
        head.link(beam,[-.46+i*.25,1.87+(i%2)*.17,(.65-i*.05)*side],.033,.004,cream);
      }
    }
    body.oval([0,0,0],[.89,.025,.36],0x485329);
    body.finish(root,mat);head.finish(pivot,mat);
    return pivot;
  }
  const stag=deer(0,2.1,-.26,true);
  const hind=deer(-3.65,1.54,.36,false);
  deer(3.8,1.18,-.41,false).rotation.z=-.24;

  const ledge=shelf(1834,5,4.15);
  const fox=new T.Group();fox.position.x=1.7;fox.rotation.y=-.12;fox.scale.setScalar(2.72);ledge.add(fox);
  const red=0xff6314,body=new Sculpt(),brush=new Sculpt();
  body.oval([0,.51,0],[.51,.22,.18],red);
  body.oval([.29,.55,0],[.19,.24,.17],cream);
  body.oval([.39,.76,0],[.22,.2,.18],red);
  body.link([.43,.73,0],[.72,.68,0],.14,.045,cream);
  body.oval([.72,.69,0],[.05,.04,.05],ink);
  for(const side of [-1,1]){
    body.link([.34,.85,side*.105],[.29,1.13,side*.16],.103,.009,ink);
    body.oval([.51,.8,side*.132],[.034,.03,.025],ink);
    for(const x of [-.29,.27]){
      body.link([x,.52,.1*side],[x+.05*side,0,.11*side],.08,.039,ink);
    }
  }
  body.oval([-.15,0,0],[.66,.02,.24],0x485329);
  body.finish(fox,mat);
  brush.link([0,0,0],[-.43,-.13,0],.083,.162,red);
  brush.link([-.43,-.13,0],[-.67,-.18,0],.162,.111,red);
  brush.link([-.67,-.18,0],[-.93,-.14,0],.111,.01,cream);
  const tail=brush.finish(fox,mat);tail.position.set(-.35,.54,0);
  return (t:number)=>{
    stag.rotation.z=.13*Math.sin(1.6*t);
    stag.rotation.y=.55*Math.sin(.8*t);
    hind.rotation.z=-1.33-.12*Math.cos(1.7*t);
    tail.rotation.y=.38*Math.sin(2.7*t);
  };
}
