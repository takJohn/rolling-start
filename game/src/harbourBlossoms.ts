import * as T from 'three';

// One cutout shared by the whole grove. Keep this seed independent of the shop layout.
export function blossoms(root:T.Group){
  let seed=5811;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const c=canvas.getContext('2d')!;
  const spots=Array.from({length:54},()=>{
    const a=rand()*Math.PI*2,r=Math.sqrt(rand())*91;
    return {x:128+r*Math.cos(a),y:128+r*Math.sin(a)*.84};
  }).sort((a,b)=>b.y-a.y);
  for(const {x,y} of spots){
    const shade=c.createLinearGradient(x,y-27,x,y+27);
    shade.addColorStop(0,y<140?'#fff6ed':'#ffc9da');
    shade.addColorStop(1,y<140?'#f284aa':'#bc476f');
    c.fillStyle=shade;
    for(let j=0;j<26;j++){
      const a=rand()*6.283,r=rand()*23;
      c.beginPath();c.arc(x+r*Math.cos(a),y+r*Math.sin(a),4+rand()*8,0,Math.PI*2);c.fill();
    }
    for(let j=0;j<19;j++){
      const a=rand()*6.283,r=rand()*30,u=x+r*Math.cos(a),v=y+r*Math.sin(a);
      c.fillStyle=rand()<.5?'#fff9eb':'#ffb8ca';
      for(let k=0;k<5;k++){
        c.beginPath();c.arc(u+2*Math.cos(k*1.257),v+2*Math.sin(k*1.257),1.5,0,Math.PI*2);c.fill();
      }
      c.fillStyle='#e56883';c.fillRect(u-1,v-1,2,2);
    }
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const wood:T.Matrix4[]=[],sprays:T.Matrix4[]=[],tints:T.Color[]=[],origins:T.Vector3[]=[];
  const up=new T.Vector3(0,1,0);
  function limb(a:T.Vector3,b:T.Vector3,width:number){
    const d=b.clone().sub(a),length=d.length();
    wood.push(new T.Matrix4().compose(a.clone().lerp(b,.5),
      new T.Quaternion().setFromUnitVectors(up,d.normalize()),new T.Vector3(width,length+.15,width)));
  }
  function plant(at:(x:number,y:number,z:number)=>T.Vector3,w:number,i:number){
    const lean=Math.sin(i*3.7)*w*.09,h=8+rand()*2.9;
    const base=at(0,.8,-4.8),knee=at(-lean*.35,2.6,-4.6),fork=at(lean*.6,4,-5);
    limb(base,knee,.66);limb(knee,fork,.47);
    for(let j=0;j<6;j++){
      const a=i+j*2.4,r=j===0?1:3.6+rand()*1.6;
      const x=lean+r*Math.cos(a),z=-5+.65*r*Math.sin(a),y=h-r*.56+rand();
      const joint=at(x*.68,y*.53+1,z*.85-.75);
      limb(j%2?fork:knee,joint,.29);
      for(const k of [-1,1]){
        const tip=at(x+k*(.74+rand()),y+rand()*1.5-1,z+rand()*2-1);
        limb(joint,tip,.16);
        origins.push(tip);
        const size=4.5+rand()*1.8;
        for(let n=0;n<2;n++){
          const rotation=new T.Euler(rand()*.7-.35,a+n*Math.PI/2,rand()*.6-.3,'YXZ');
          sprays.push(new T.Matrix4().compose(tip,new T.Quaternion().setFromEuler(rotation),
            new T.Vector3(size,size*.79,size)));
          tints.push(new T.Color(j===0?0xffffff:j%2?0xffb9cf:0xffe1e8));
        }
      }
    }
  }
  function finish(){
    const group=new T.Group();group.name='Hairpin • evening sakura';root.add(group);
    const trunk=new T.InstancedMesh(new T.CylinderGeometry(.56,1,1,5,1,true),new T.MeshBasicMaterial({color:0x432738}),wood.length);
    wood.forEach((m,i)=>trunk.setMatrixAt(i,m));
    const cluster=new T.PlaneGeometry(1,1,2,1);
    for(const i of [1,4])cluster.attributes.position.setZ(i,.13);
    const crown=new T.InstancedMesh(cluster,new T.MeshBasicMaterial({map,alphaTest:.35,side:T.DoubleSide}),sprays.length);
    sprays.forEach((m,i)=>{crown.setMatrixAt(i,m);crown.setColorAt(i,tints[i])});
    const petals=new T.InstancedMesh(new T.CircleGeometry(1,5),new T.MeshBasicMaterial({color:0xffcbd8,side:T.DoubleSide}),origins.length);
    petals.frustumCulled=false;
    group.add(trunk,crown,petals);
    const pose=new T.Object3D();
    let time=0;
    return (dt:number,s:number)=>{
      group.visible=s>4900&&s<6800;
      if(!group.visible)return;
      time+=dt;
      origins.forEach((p,i)=>{
        const t=(i*.618+time*(.18+.012*(i%5)))%1,size=.12*Math.sin(t*Math.PI);
        pose.position.copy(p);pose.position.y-=t*5.6;
        pose.position.x+=t*2+Math.sin(time*2+i);pose.position.z+=Math.cos(7*t+i);
        pose.rotation.set(i+time*3,t*8,time+i);
        pose.scale.set(size*.67,size,1);pose.updateMatrix();petals.setMatrixAt(i,pose.matrix);
      });
      petals.instanceMatrix.needsUpdate=true;
    };
  }
  return {plant,finish};
}
