import * as T from 'three';
import type {SpeedwayTrack} from './track';

// A spectator's quadcopter films the first descent to the bridge. The
// fuselage leans into the chase while the underslung camera stays level.
export function fanDrone(track:SpeedwayTrack,root:T.Group){
  const craft=new T.Group();
  craft.name='Fan camera drone';
  craft.visible=false;
  root.add(craft);
  const pearl=0xfff6dd,graphite=0x15223a,orange=0xff5720;
  const xyz:number[]=[],rgb:number[]=[],normals:number[]=[];
  function add(g:T.BufferGeometry,tint:number){
    const p=g.attributes.position,n=g.attributes.normal,c=new T.Color(tint);
    for(let i=0;i<(g.index?.count??p.count);i++){
      const j=g.index?g.index.getX(i):i;
      xyz.push(p.getX(j),p.getY(j),p.getZ(j));
      normals.push(n.getX(j),n.getY(j),n.getZ(j));
      rgb.push(c.r,c.g,c.b);
    }
    g.dispose();
  }
  function finish(){
    const g=new T.BufferGeometry();
    for(const [name,data] of [['position',xyz],['color',rgb],['normal',normals]] as const){
      g.setAttribute(name,new T.Float32BufferAttribute(data,3));
      data.length=0;
    }
    return g;
  }
  function shell(x:number,y:number,z:number,w:number,h:number,d:number,c:number){
    add(new T.SphereGeometry(1,12,7).scale(w,h,d).translate(x,y,z),c);
  }
  function strut(a:T.Vector3,b:T.Vector3,r:number,c:number){
    const axis=b.clone().sub(a),p=a.clone().lerp(b,.5);
    const g=new T.CylinderGeometry(r,r*.8,axis.length(),7);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize()));
    add(g.translate(p.x,p.y,p.z),c);
  }
  shell(0,0,0,.232,.134,.36,pearl);
  shell(0,-.06,0,.213,.115,.34,graphite);
  shell(0,.095,-.02,.095,.048,.269,orange);
  const hubs:T.Vector3[]=[];
  for(const x of [-1,1]){
    for(const z of [-1,1]){
      const hub=new T.Vector3(x*.51,.073,z*.401);
      hubs.push(hub);
      strut(new T.Vector3(x*.11,0,z*.1),hub,.052,pearl);
      add(new T.CylinderGeometry(.078,.064,.139,10).translate(hub.x,.093,hub.z),graphite);
      add(new T.CylinderGeometry(.081,.081,.045,10).translate(hub.x,.071,hub.z),z>0?orange:0x1ae6ce);
      strut(new T.Vector3(.14*x,-.06,.14*z),new T.Vector3(.238*x,-.35,.17*z),.023,pearl);
    }
    strut(new T.Vector3(.238*x,-.35,-.24),new T.Vector3(.238*x,-.35,.24),.025,graphite);
  }
  const paint=new T.MeshPhongMaterial({vertexColors:true,shininess:50,specular:0x636f84});
  const body=new T.Mesh(finish(),paint);
  craft.add(body);
  // A silver lens surround, blue-coated glass and red recording lamp.
  add(new T.BoxGeometry(.278,.208,.19),graphite);
  for(const [z,r,c] of [[.1,.099,pearl],[.123,.081,graphite],[.14,.063,0x148fcf]]){
    add(new T.CylinderGeometry(r,r,.032,16).rotateX(Math.PI/2).translate(0,0,z),c);
  }
  shell(-.02,.028,.154,.023,.018,.008,0xceffff);
  const camera=new T.Mesh(finish(),paint);
  camera.name='Fan gimbal';
  craft.add(camera);
  const led=new T.Mesh(new T.BoxGeometry(.063,.046,.028),new T.MeshBasicMaterial({color:0xff1e09}));
  led.position.set(.117,.082,.097);camera.add(led);
  // Counter-rotating propellers share a single instanced draw.
  add(new T.BoxGeometry(.669,.012,.049),graphite);
  for(const x of [-.313,.313])add(new T.BoxGeometry(.046,.014,.052).translate(x,0,0),orange);
  add(new T.RingGeometry(.055,.334,24).rotateX(-Math.PI/2),0x51647d);
  const rotors=new T.InstancedMesh(finish(),new T.MeshBasicMaterial({
    transparent:true,opacity:.32,vertexColors:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false
  }),4);
  rotors.frustumCulled=false;
  body.add(rotors);
  const unit=track.course.metresPerUnit??1;
  const target=new T.Vector3(),aim=new T.Vector3(),m=new T.Matrix4();
  const {smoothstep,clamp}=T.MathUtils;
  let time=0,follow=0;
  return (dt:number,s:number,lap:number,player?:T.Vector3)=>{
    craft.visible=lap===1&&s>4160&&s<4630;
    if(!craft.visible){follow=time=0;return}
    time+=dt;
    const side=track.direction;
    const frame=track.sampleAt(s*unit);
    if(player)target.copy(player);
    else target.copy(frame.pos);
    const lateral=aim.copy(target).sub(frame.pos).dot(frame.right)*side/unit;
    follow+=(lateral-follow)*(1-Math.exp(-dt*4.6));
    const arrive=1-smoothstep(s,4160,4265),depart=smoothstep(s,4520,4630);
    const lead=9.8+1.7*Math.cos((s-4240)*.026)+arrive*16-depart*33;
    const lane=clamp(follow-5.3+1.3*Math.sin((s-4240)*.021),-13,11)-arrive*34-depart*42;
    const height=4.68+.26*Math.sin(time*2.6)+arrive*31+depart*28;
    // Undo the parent group's scale and mirror for both camera and subject.
    const place=track.trackToWorld((s+lead)*unit,side*lane*unit,height*unit);
    craft.position.copy(place).multiplyScalar(1/unit);
    craft.position.x*=side;
    target.multiplyScalar(1/unit);target.x*=side;target.y+=.82;
    aim.copy(target).sub(craft.position);
    const yaw=Math.atan2(aim.x,aim.z);
    body.rotation.set(-.19+.045*Math.sin(3*time),yaw+.11*Math.sin(1.7*time),
      .11*Math.sin(time*2.4)+.29*(arrive-depart),'YXZ');
    camera.position.set(0,-.229,.103).applyQuaternion(body.quaternion);
    aim.sub(camera.position);
    camera.rotation.set(-Math.atan2(aim.y,Math.hypot(aim.x,aim.z)),Math.atan2(aim.x,aim.z),0,'YXZ');
    led.visible=time%1.07<.72;
    for(let i=0;i<4;i++){
      const h=hubs[i];
      rotors.setMatrixAt(i,m.makeRotationY(i+time*(i===1||i===2?-51:53)).setPosition(h.x,.172,h.z));
    }
    rotors.instanceMatrix.needsUpdate=true;
  };
}
