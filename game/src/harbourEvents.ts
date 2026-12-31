import { railPiers } from './harbourPiers';
import { droneShow } from './harbourDrones';
import { monorail } from './harbourMonorail';
import { quayOffset } from './harbourRamps';
import * as T from 'three';
import {Vector3 as V} from 'three';
import type {SpeedwayTrack} from './track';
import {marinaFlight} from './bayFlight';
import {flypast} from './bayFlypast';

const pearl=0xfff9e8, navy=0x162644, teal=0x079ca6, gold=0xffb043, red=0xf33542,
  glass=0x23507a, steel=0x636f97, ice=0x95edff;
type XYZ=[number,number,number];
const {sin,cos,PI}=Math;

// One vertex-coloured batch per moving body, shared between identical
// carriages and boats. Bake the dusk key and blue ambient into the model.
function model(name:string){
  const xyz:number[]=[], rgb:number[]=[], indices:number[]=[], colour=new T.Color();
  function vertex(x:number,y:number,z:number,nx:number,ny:number,c:number){
    const k=c===ice||c===gold||c===red?1:.7+.22*ny+.08*nx;
    colour.setHex(c);
    xyz.push(x,y,z);rgb.push(colour.r*k,colour.g*k,colour.b*(.8+.2*k)+.012);
  }
  function add(g:T.BufferGeometry,c:number){
    const {position:p,normal:n}=g.attributes;
    // Preserve hard edges and baked lighting by retaining each original vertex.
    const base=xyz.length/3;
    for(let j=0;j<p.count;j++)vertex(p.getX(j),p.getY(j),p.getZ(j),n.getX(j),n.getY(j),c);
    for(let i=0;i<(g.index?.count??p.count);i++)indices.push(base+(g.index?g.index.getX(i):i));
    g.dispose();
  }
  function box(x:number,y:number,z:number,w:number,h:number,d:number,c:number,angle=0){
    add(new T.BoxGeometry(w,h,d).rotateX(angle).translate(x,y,z),c);
  }
  function face(c:number,...p:XYZ[]){
    const base=xyz.length/3;
    for(const q of p)vertex(...q,0,.6,c);
    for(let j=2;j<p.length;j++)indices.push(base,base+j-1,base+j);
  }
  function finish(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.setIndex(indices);
    const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
    m.name=name;
    return m;
  }
  return {add,box,face,finish};
}

// Moving actors are children of the mirrored scenery. Sample in authored
// space so that the scene's reflection is only applied once.
function path(track:SpeedwayTrack,s:number,x=0,h=0){
  const v=track.trackToWorld(s,x*track.direction,h);
  v.x*=track.direction;
  return v;
}

export function events(track:SpeedwayTrack,root:T.Group){
  const stage=new T.Group();
  stage.name='Harbour City • festival';root.add(stage);
  const heli=marinaFlight(stage);
  const sound=track.aircraft={rotor:0,pan:0,pass:Infinity,jet:false as boolean};
  const formation=new T.Group();
  // Overtake the field on the home straight. The leader arrives from behind
  // before all three nose up and break away over the harbour.
  formation.position.set(0,0,-6);

  const axis=new V(0,0,-1).applyQuaternion(formation.quaternion);
  const lead=new V();
  stage.add(formation);
  const jets=flypast(formation);
  const traffic=harbourTraffic(track,stage),fireworks=finale(track,stage);
  const seafront=monorail(track,stage),drones=droneShow(stage);
  const commuter=metro(track,stage),flight=approach(track,stage);
  let time=0;
  return (dt:number,s:number,lap=0)=>{
    time+=dt;
    seafront(dt,s,lap);commuter(dt,s,lap);traffic(s,time);
    drones(s,track.totalLength,time,fireworks(dt,s,lap),track.direction);
    const distance=flight(dt,s);
    const flyTime=jets(dt,s,lap);
    sound.rotor=0;
    sound.jet=flyTime!==undefined;
    // Signed distance to the pass drives both stereo travel and Doppler.
    if(flyTime===undefined)sound.pass=distance??Infinity;
    else {
      const fan=Math.max(0,flyTime-3.4);
      lead.copy(formation.position).addScaledVector(axis,150*flyTime-480-2*fan*fan);
      sound.pass=lead.sub(path(track,s)).dot(axis);
    }
    if(s>750&&s<3890){
      const station=s+86+24*sin(time*.62);
      // Keep the rotor disc inside the neon canyon at the offset turns.
      const room=T.MathUtils.smoothstep(Math.abs(station-1810),495,630);
      const x=(1.6+6.4*room)*sin(station*.009);
      const climb=75*(1-T.MathUtils.smoothstep(s,750,1130)+T.MathUtils.smoothstep(s,3550,3890));
      sound.rotor=(1-climb/75)*(.84+.16*sin(time*.62));
      sound.pan=track.direction*x*.055;
      // The ramp returns over the lower road. Clear its upper deck, lamp
      // heads and overhead checkpoint before descending into the next block.
      const overpass=27*(1-T.MathUtils.smoothstep(Math.abs(station-2120),92,284));
      const pos=path(track,station,x,22+climb+overpass+1.8*sin(time));
      const dir=path(track,station+18,x).sub(path(track,station-18,x));
      const turn=track.sampleAt(station,true).curvature*track.direction;
      heli(dt,pos,Math.atan2(dir.x,dir.z)+.38*sin(time*.63),T.MathUtils.clamp(turn*56,-.46,.46)+.09*cos(time));
    }else heli(dt);

  };
}

// Bronze line. A six-car train coasts alongside the player, with separate
// bogie poses to follow the actual viaduct even on its tightest curve.
function metro(track:SpeedwayTrack,root:T.Group){
  const rail=new T.Group();rail.name='Bronze line';root.add(rail);
  const cube=new T.BoxGeometry(),mat=new T.MeshBasicMaterial();
  const up=new V(0,1,0),axis=new V(0,0,1);
  // Keep the railway level across its width regardless of highway camber.
  function guide(s:number){
    return path(track,s,22).setY(track.sampleAt(s).pos.y+3.6);
  }
  const blocks:{a:V,b:V,w:number,h:number,c:number}[]=[];
  const beam=(a:V,b:V,w:number,h:number,c:number)=>blocks.push({a,b,w,h,c});
  // A swept canopy and glazed departure lounge on the downhill approach.
  // Sample shared cross sections so even the outer eaves close on the bend.
  const vault=model('Harbour Central • departure lounge');
  const fascia=document.createElement('canvas');
  fascia.width=384;fascia.height=96;
  const ctx=fascia.getContext('2d')!;
  ctx.fillStyle='#0c1c38';ctx.fillRect(0,0,384,96);
  ctx.fillStyle='#ffac39';ctx.fillRect(0,86,384,10);
  ctx.strokeStyle='#ffac39';ctx.lineWidth=6;
  ctx.beginPath();ctx.arc(47,43,33,0,2*PI);ctx.stroke();
  ctx.fillStyle='#fff9df';ctx.textAlign='center';
  ctx.font='bold 36px sans-serif';ctx.fillText('M',47,56);
  ctx.font='bold 40px sans-serif';ctx.fillText('港 中 央',227,43);
  ctx.font='bold 23px sans-serif';ctx.fillText('HARBOUR CENTRAL',227,74);
  const map=new T.CanvasTexture(fascia);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const nameplate=new T.Mesh(new T.PlaneGeometry(14,3.5),new T.MeshBasicMaterial({map}));
  nameplate.name='Harbour Central • arrivals';
  const forward=guide(4191).sub(guide(4189)).setY(0).normalize();
  nameplate.position.copy(guide(4190)).addScaledVector(forward,-.52)
    .addScaledVector(forward.clone().cross(up),2).addScaledVector(up,8.25);
  nameplate.rotation.y=Math.atan2(-forward.x,-forward.z);
  rail.add(nameplate);
  function terminal(u:number){
    const origin=guide(u),out=guide(u+1).sub(guide(u-1)).cross(up).normalize();
    const at=(x:number,y:number)=>origin.clone().addScaledVector(out,x).addScaledVector(up,y);
    // A cantilevered airfoil. The leading edge sweeps back from the
    // platform, with a larger overhang on the side facing the circuit.
    const rise=1.45*cos((u-4190)*PI/55);
    const roof=(x:number)=>14.2+rise+2.4*cos((x+1.4)*.155)-.105*x;
    return {at,roof};
  }
  function hall(u:number){
    const {at,roof}=terminal(u),next=terminal(u+10);
    const run=(x:number,y:number,w:number,h:number,c:number)=>beam(at(x,y),next.at(x,y),w,h,c);
    const skin=(c:number,...points:V[])=>vault.face(c,...points.map(p=>p.toArray() as XYZ));
    // Lit ticket concourse below the platforms and recessed shop windows beyond the train.
    run(2,-2.76,14.6,4.8,navy);
    run(-5.34,-2.3,.13,2.5,0x367cb3);
    run(-5.42,-.92,.19,.21,gold);
    run(7,3.55,3,6.3,0x244265);
    run(5.43,3.42,.18,3.75,u%30?0xffca88:0xffecbb);
    run(2.5,8.26,15.8,3.8,glass);
    run(-5.46,8.25,.18,2.72,u%40===0?0xffce85:0x64c7e5);
    for(const y of [6.52,9.97]){
      run(-5.51,y,.65,.47,navy);
      run(-5.84,y,.11,.17,y<8?gold:ice);
    }
    for(const k of [-1,1]){
      run(k*3.8,.31,3.48,1.25,steel);
      run(k*2.24,.97,.24,.07,gold);
      run(k*3.8,6.26,.74,.1,pearl);
    }
    run(-5.51,1.54,.16,1.2,glass);
    run(-5.54,2.18,.22,.14,ice);
    for(let j=0;j<5;j++){
      const f=j/5;
      const post=(x:number,y:number)=>at(x,y).lerp(next.at(x,y),f);
      beam(post(-5.6,-3.8),post(-5.6,9.94),.17,j?.14:.46,j?navy:pearl);
      beam(post(5.24,1),post(5.24,6.23),.22,.24,navy);
      if(j&&j!==(u/10)%5) {
        // Waiting passengers silhouetted against the backlit gallery.
        // The sill hides their legs. Bake a shoulder line, neck and jaw
        // into the existing double-sided glass batch, facing the road.
        const centre=at(-5.65,6.55).lerp(next.at(-5.65,6.55),f-.09+.046*sin(u*1.7+j*3));
        const along=next.at(0,0).sub(at(0,0)).normalize();
        const h=.99+.083*sin(u+4*j),lean=.098*cos(u+3*j);
        const point=(dx:number,dy:number)=>centre.clone().addScaledVector(along,dx+lean*dy).addScaledVector(up,h*dy);
        const profile=(rows:number[][])=>{
          for(let r=1;r<rows.length;r++){
            const [y,w]=rows[r-1],[top,radius]=rows[r];
            skin(navy,point(-w,y),point(w,y),point(radius,top),point(-radius,top));
          }
        };
        profile([[0,.20],[.61,.265],[.72,.22],[.79,.075],[.89,.065]]);
        profile([[.81,.053],[.9,.102],[1.02,.099],[1.073,.064],[1.09,.028]]);
      }
    }
    beam(at(10.54,-3.8),at(10.54,10.6),.52,.52,pearl);
    // Full-height reflective glass, with the warm mezzanine set back
    // behind a projecting white sill and a cyan strip along the platform.
    run(-5.77,10.34,1.06,.34,pearl);
    run(-6.29,10.29,.12,.14,gold);
    run(-5.56,.77,.16,.16,ice);
    for(const x of [-5.4,10.4]){
      skin(0x216089,at(x,10.45),at(x,roof(x)),next.at(x,next.roof(x)),next.at(x,10.45));
      beam(at(x,10.36),at(x,roof(x)),.21,.22,navy);
      for(const y of [10.86,11.21])run(x-.05,y,.15,.13,y<11?gold:navy);
    }
    // Continuous inset soffit and a rolled silver perimeter. Match the
    // contour on both ends, including the projecting lip over the sign.
    const end=u===4190||u===4290;
    const sign=u===4190?-1:1;
    const section=sign<0?terminal(u):next;
    const outward=guide(u+10).sub(guide(u)).setY(0).normalize().multiplyScalar(sign);
    const front=(x:number,y:number,d=0)=>section.at(x,y).addScaledVector(outward,d);
    const lip=(x:number)=>2.2+2.4*cos((x+2)*.16);
    const samples=24;
    for(let j=0;j<samples;j++){
      const x=-8+j*.875,z=x+.875;
      const paint=j<2||j>=22?pearl:j===3||j===20?ice:0x243957;
      for(const h of [0,.94]){
        const c=h?0xb9d5e2:paint;
        skin(c,at(x,roof(x)+h),at(z,roof(z)+h),next.at(z,next.roof(z)+h),next.at(x,next.roof(x)+h));
        if(end)skin(c,front(x,section.roof(x)+h),front(z,section.roof(z)+h),
          front(z,section.roof(z)+h,lip(z)),front(x,section.roof(x)+h,lip(x)));
      }
      if(!end)continue;
      const edge=(a:number,h:number)=>front(a,section.roof(a)+h,lip(a));
      for(const [lo,hi,c] of [[0,.17,navy],[.17,.34,ice],[.34,.94,pearl]])
        skin(c,edge(x,lo),edge(z,lo),edge(z,hi),edge(x,hi));
      const l=Math.max(-5.4,x),r=Math.min(10.4,z);
      if(l>=r)continue;
      const pane=(v:number,t:number)=>front(v,10.12+(section.roof(v)-10.12)*t);
      for(const [lo,hi,c] of [[0,.18,0x16304d],[.18,.28,0xffb958],[.28,.72,0x377a9d],[.72,1,0x142e52]])
        skin(c,pane(l,lo),pane(r,lo),pane(r,hi),pane(l,hi));
      if(j%2===0)beam(pane(l,0),pane(l,1),.11,.16,navy);
    }
    for(const x of [-8,13]){
      for(const [lo,hi,c] of [[0,.17,navy],[.17,.34,ice],[.34,.94,pearl]]){
        skin(c,at(x,roof(x)+lo),next.at(x,next.roof(x)+lo),next.at(x,next.roof(x)+hi),at(x,roof(x)+hi));
        if(end)skin(c,front(x,section.roof(x)+lo),front(x,section.roof(x)+lo,lip(x)),
          front(x,section.roof(x)+hi,lip(x)),front(x,section.roof(x)+hi));
      }
    }
    if(end){
      for(const x of [-5.35,10.35])beam(front(x,-4),front(x,section.roof(x)),.72,.72,pearl);
      for(const y of [6.42,10.18])beam(front(-5.9,y,.29),front(10.9,y,.29),.48,.18,gold);
    }
  }
  const piers=railPiers(rail,3.55,2.38,gold);
  for(let s=2750;s<4300;s+=10){
    const a=guide(s),b=guide(s+10);
    const right=b.clone().sub(a).cross(up).normalize();
    const offset=(p:V,x:number,y:number)=>p.clone().addScaledVector(right,x).addScaledVector(up,y);
    const alloy=0xb7c5d4,chrome=0xe0edf5;
    // Straddle guideway with a recessed power strip and steel wear cap.
    beam(offset(a,0,-1.14),offset(b,0,-1.14),2.12,1.64,0x424d63);
    beam(offset(a,0,-.18),offset(b,0,-.18),2.24,.36,alloy);
    for(const k of [-1,1]){
      beam(offset(a,k*1.06,-1.77),offset(b,k*1.06,-1.77),.22,.29,alloy);
      beam(offset(a,k*1.08,-1.23),offset(b,k*1.08,-1.23),.16,.15,ice);
      // Twin steel crash rails follow the banked road independently.
      const edge=(u:number,h:number,x=.17)=>path(track,u,k*(track.wallAt(u)+x),h);
      for(const h of [1,1.29])beam(edge(s,h),edge(s+10,h),.16,.18,alloy);
      for(const u of [s,s+5])beam(edge(u,.81,.29),edge(u,1.39,.29),.14,.17,steel);
      beam(edge(s,1.13,.09),edge(s,1.37,.09),.19,.12,k>0?gold:ice);
    }
    if((s-2750)%40===0){
      const across=guide(s+5).sub(guide(s-5)).cross(up).normalize();
      const joint=piers.add(offset(a,0,-1.96),across);
      beam(joint,a.clone().setY(-4),1.62,1.64,0x72849e);
    }
    // Wave roof, cantilevered ribs and a glazed, waist-high platform edge.
    if(s>=4190)hall(s);
    else if(s<2860){
      const roof=(u:number)=>7.6+1.35*cos((u-2860)*PI/55);
      const h=roof(s),next=roof(s+10);
      for(const k of [-1,1]){
        const along=(x:number,y:number,w:number,d:number,c:number)=>
          beam(offset(a,k*x,y),offset(b,k*x,y),w,d,c);
        along(3.65,.4,3.1,1.2,steel);
        along(5.19,.58,.14,.38,navy);
        along(5.24,.82,.16,.11,ice);
        along(4.99,1.86,.15,1.74,glass);
        along(4.99,2.76,.2,.14,chrome);
        along(2.2,1.03,.21,.07,gold);
        beam(offset(a,k*4.96,0),offset(a,k*4.96,h-1),.38,.38,chrome);
        beam(offset(a,k*4.96,h-2.8),offset(a,k*2.32,h-.55),.31,.33,alloy);
        beam(offset(a,k*4.96,h-2.8),offset(a,k*6,h-.84),.32,.28,alloy);
        beam(offset(a,k*3.22,h-.47),offset(b,k*3.22,next-.47),6.48,.49,0x394f74);
        beam(offset(a,k*6.43,h-.51),offset(b,k*6.43,next-.51),.31,.66,pearl);
        beam(offset(a,k*6.49,h-.91),offset(b,k*6.49,next-.91),.26,.19,teal);
        beam(offset(a,k*3.6,h-.8),offset(b,k*3.6,next-.8),1.17,.12,ice);
        if(s%20===0){
          along(4.79,4.71,.35,1.08,navy);
          along(4.99,4.71,.09,.42,gold);
        }
      }
      beam(offset(a,-6.6,h-.16),offset(a,6.6,h-.16),.37,.31,chrome);
      if(s===2750){
        const end=a;
        const outward=b.clone().sub(a).normalize().negate();
        const panel=(x:number,y:number,d=.42)=>offset(end,x,y).addScaledVector(outward,d);
        beam(offset(end,-5.1,3.7),offset(end,5.1,3.7),.52,8.2,navy);
        for(const k of [-1,1]){
          beam(panel(k*3.93,.36),panel(k*3.93,7.37),1.94,.23,glass);
          for(const y of [1.35,3.8,6.25])
            beam(panel(k*3.04,y,.6),panel(k*4.82,y,.6),.14,.24,ice);
          beam(panel(k*4.98,.1),panel(k*4.98,7.54),.19,.19,chrome);
          // Folded M, with a warm line colour beneath the ice-white strokes.
          beam(panel(k*2.04,2),panel(k*2.04,5.99),.6,.54,ice);
          beam(panel(k*2.04,5.93),panel(0,3.47),.54,.53,pearl);
        }
        beam(panel(-2.41,1.32),panel(2.41,1.32),.22,.32,gold);
      }
    }
    if(blocks.length>470||s===4290){
      const m=new T.InstancedMesh(cube,mat,blocks.length);
      blocks.forEach(({a,b,w,h,c},i)=>{
        const delta=b.clone().sub(a),length=delta.length();
        const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(b,a,Math.abs(delta.normalize().y)>.999?axis:up));
        m.setMatrixAt(i,new T.Matrix4().compose(a.clone().lerp(b,.5),q,new V(w,h,length+.1)));
        m.setColorAt(i,new T.Color(c));
      });
      rail.add(m);blocks.length=0;
    }
  }
  piers.finish();
  rail.add(vault.finish());
  const train=new T.Group();rail.add(train);
  function carriage(end:number){
    const {box,face,finish}=model(end?'Harbour Metro • cab':'Harbour Metro');
    const bronze=0xff722b,alloy=0xc1cddb,obsidian=0x101b32;
    // Loft the shoulders, wraparound windscreen and lower skirt together.
    // The forward rake increases below the windscreen, down to the lights.
    const profile=[
      [.35,1.31,8.72,navy],[.69,1.63,8.98,pearl],[1.03,1.72,9,bronze],
      [1.44,1.72,8.94,pearl],[1.68,1.72,8.78,obsidian],[3.26,1.69,7.52,pearl],
      [3.69,1.43,6.88,alloy],[3.88,1.12,6.52,alloy]
    ];
    const sections=end?[[-8.9,1],[5.9,1],[0,.73]]:[[-8.9,1],[8.9,1]];
    const point=(j:number,i:number,k:number):XYZ=>{
      const [y,w,z]=profile[i], [at,scale]=sections[j];
      return [k*w*scale,y,at||z];
    };
    for(let j=0;j<sections.length;j++){
      const last=profile.length-1;
      for(let i=0;i<last;i++){
        const c=profile[i][3];
        if(j===0||j===sections.length-1)
          face(c,point(j,i,-1),point(j,i,1),point(j,i+1,1),point(j,i+1,-1));
        if(j)for(const k of [-1,1])face(c,point(j-1,i,k),point(j,i,k),point(j,i+1,k),point(j-1,i+1,k));
      }
      if(j)for(const i of [0,last])face(i?alloy:navy,point(j-1,i,-1),point(j-1,i,1),point(j,i,1),point(j-1,i,-1));
    }
    if(end>=0)box(0,2,-9.22,2.61,2.86,.89,navy);
    for(const k of [-1,1]){
      box(0,.39,k*6.4,2.47,.78,3.2,navy);
      box(k*1.48,-.09,0,.41,1.06,end?14.8:17.5,obsidian);
      box(k*1.69,-.46,0,.08,.14,end?14.8:17.5,ice);
      box(k*1.73,1.54,0,.06,.12,end?14.4:17.6,gold);
      box(0,4,k*3.85,2.34,.29,3.4,steel);
      for(let j=-5;j<=(end?3:5);j++){
        const z=j*1.54,door=j===-4||j===3;
        if(door)box(k*1.73,1.99,z,.06,2.58,1.49,alloy);
        const x=k*(door?1.78:1.734);
        box(x,2.45,z,.04,1.13,door?1.14:1.38,door?navy:j%3?0x537299:0x38557a);
        box(x+k*.025,2.87,z,.028,.18,door?1:1.37,j%3?0xffe2ae:0xfff4d7);
        if(door)box(k*1.82,2,z,.026,2.52,.055,navy);
      }
      if(end){
        face(glass,[k*1.72,3.08,5.87],[k*1.27,3.08,7.59],[k*1.28,2.88,7.75],[k*1.72,2.56,5.87]);
        face(end>0?ice:red,[k*.32,1.26,9.02],[k*1.22,1.46,8.98],[k*1.18,1.14,9.04],[k*.45,1.09,9.04]);
      }
    }
    if(end){
      face(0x334c71,[-1.21,3.17,7.62],[1.21,3.17,7.62],[1.21,2.8,7.93],[-1.21,2.28,8.33]);
      box(0,3.39,7.39,1.65,.24,.11,navy,-.89);
      box(0,3.39,7.47,1.22,.12,.06,gold,-.89);
    }
    return finish();
  }
  const trailer=carriage(0);
  const cars=Array.from({length:6},(_,i)=>i===0?carriage(1):i===5?carriage(-1):trailer.clone());
  train.add(...cars);
  // A short local on the perpendicular viaduct. Reuse the express cars'
  // geometry and run to a clock so it keeps moving if the driver stops.
  const local=new T.Group(),crossing=track.sampleAt(1676);
  local.name='Harbour • station local';
  const across=crossing.right.setY(0).normalize();
  local.rotation.y=Math.atan2(across.x,across.z);
  const coaches=[cars[0],trailer,trailer,cars[5]].map(car=>car.clone());
  coaches.forEach((coach,i)=>{
    coach.position.z=27.75-i*18.5;
    if(i===3)coach.rotation.y=PI;
    local.add(coach);
  });
  // Recessed cabin lights and commuter profiles on the approach side.
  const cabin=model('Harbour • evening commuters');
  coaches.forEach((coach,index)=>{
    for(let j=-5;j<=(index===0||index===3?3:5);j++){
      if(j===-4||j===3)continue;
      const z=coach.position.z+(index===3?-1:1)*j*1.54;
      const pane=(u:number,v:number,w:number,h:number,x:number,c:number)=>
        cabin.face(c,[x,v,z+u],[x,v+h,z+u],[x,v+h,z+u+w],[x,v,z+u+w]);
      pane(-.65,1.96,1.3,.82,1.786,0xffc583);
      for(const k of [-1,1]){
        const u=.26*k+.085*Math.sin(j+index),y=2.29+.08*Math.sin(k*j+index);
        pane(u-.21,1.96,.42,y-1.96,1.80,0x243752);
        pane(u-.13,y,.26,.29,1.81,0x392537);
      }
    }
  });
  local.add(cabin.finish());
  root.add(local);
  let localTime=0;
  const pose=new T.Matrix4();
  let elapsed=0,sounded=false;
  return (dt:number,s:number,lap:number)=>{
    if(s<1560||s>1850)localTime=0;
    else localTime+=dt;
    const run=Math.min(65,localTime*29-51);
    local.visible=s>1240&&s<1890;
    local.position.copy(crossing.pos).addScaledVector(across,run);
    local.position.y+=11.99;
    nameplate.scale.x=track.direction;
    rail.visible=s>1940&&s<4650;
    if(s<2510||s>4650){elapsed=0;sounded=false}
    else elapsed+=dt;
    if(!rail.visible)return;
    if(!sounded&&lap>0&&s>3140&&s<3200){
      sounded=true;
      track.onTrainHorn?.(lap,track.direction);
    }
    const travel=Math.min(1589,elapsed*60);
    const brake=Math.max(0,travel-1269);
    const station=2860+travel-brake*brake/640;
    cars.forEach((car,i)=>{
      const at=station-i*18.5;
      const a=guide(at-9),b=guide(at+9);
      car.position.copy(a).lerp(b,.5);
      // Set a local pose directly. Object3D.lookAt would undo the
      // reflected parent transform when racing the Mirror layout.
      car.quaternion.setFromRotationMatrix(i===5?pose.lookAt(a,b,up):pose.lookAt(b,a,up));
      car.scale.z=a.distanceTo(b)/18;
    });
  };
}

// Seabird Air twinjet, high-lift flaps and landing gear extended.
function approach(track:SpeedwayTrack,root:T.Group){
  const {box,add,face,finish}=model('Seabird Air • final approach');
  function tube(x:number,y:number,z:number,r0:number,r1:number,d:number,c:number){
    add(new T.CylinderGeometry(r1,r0,d,16).rotateX(PI/2).translate(x,y,z),c);
  }
  tube(0,0,-22,.25,2.25,4,pearl);
  tube(0,0,-19,2.25,2.56,2,pearl);
  tube(0,0,-2,2.56,2.56,32,pearl);
  tube(0,0,19,2.56,.53,10,pearl);
  tube(0,0,24.4,.53,.3,.8,navy);
  tube(0,-.66,-2,1.99,1.99,32,teal);
  add(new T.SphereGeometry(1,16,8).scale(2.24,.75,1.64).translate(0,1.16,-20.17),glass);
  for(const k of [-1,1]){
    for(let i=-16;i<=12;i++){
      box(2.51*k,.48,i,.09,.45,.39,i%4===0?ice:gold);
    }
    for(const z of [-15,-3,11])box(k*2.49,.14,z,.16,1.96,1.08,steel);
    const p=(x:number,y:number,z:number):XYZ=>[k*x,y,z];
    face(pearl,p(1,0,-6),p(23,1.56,5),p(23,1.56,7.4),p(1,0,6));
    face(steel,p(1,-.44,-6),p(23,1.53,5),p(23,1.53,7.4),p(1,-.44,6));
    face(ice,p(1,0,-6),p(23,1.56,5),p(23,1.53,5),p(1,-.44,-6));
    face(navy,p(2,-.4,5.9),p(17,1,7),p(17,.73,7.68),p(2,-1.1,8));
    face(teal,p(23,1.56,5),p(23,1.56,7.4),p(24,4,8.7),p(24,4,7.6));
    face(teal,p(0,.52,16),p(9,2.3,21.41),p(9,2.3,23.5),p(0,.65,22.14));
    box(k*23,1.6,5,.55,.35,.5,k<0?red:0x53ff94);
    box(k*3.3,-.15,-5.12,1,.64,.91,ice);
    box(k*8,-.31,-1,.74,2.5,4,steel);
    tube(k*8,-1.67,-2.8,1.63,1.56,4.42,teal);
    tube(k*8,-1.67,-5.24,1.63,1.63,.46,pearl);
    tube(k*8,-1.67,-5.49,1.4,1.41,.06,navy);
    tube(k*8,-1.67,-5.56,.15,.42,.12,steel);
    tube(k*8,-1.67,.29,1.46,.93,1.82,navy);
    // Fan blades and wing-root approach lamps are visible on the crossing.
    for(let i=0;i<12;i++){
      const a=i*PI/6;
      face(steel,p(8,-1.67,-5.57),p(8+1.28*sin(a),-1.67+1.28*cos(a),-5.57),
        p(8+1.3*sin(a+.15),-1.67+1.3*cos(a+.15),-5.57));
    }
    for(const dx of [3.5,4.25])tube(k*dx,.06,-5,.35,.31,.58,0xfffdea);
    box(k*2.55,-.09,-2,.08,.21,30,teal);
    box(k*2.53,-.32,-2,.09,.12,30,gold);
    for(const dx of [4.8,10.8,15.6])tube(k*dx,dx*.06-.58,6.6,.38,.15,3.6,pearl);
  }
  face(teal,[0,1,12],[0,9,19],[0,9,22],[0,1,22]);
  face(gold,[0,4,16],[0,7.5,21],[0,5,19.7],[0,3,16]);
  for(const x of [-3.8,0,3.8]){
    const z=x===0?-17:3;
    box(x,-3,z,.45,4.6,.68,steel);
    for(const dz of x===0?[0]:[-.81,.81]){
      add(new T.CylinderGeometry(.75,.75,1.53,12).rotateZ(PI/2).translate(x,-5,z+dz),navy);
    }
  }
  const plane=finish();root.add(plane);
  const crossing=path(track,9832);
  const side=track.sampleAt(9832).right.setY(0).normalize();
  const approachStart=-850;
  let distance=approachStart;
  return (dt:number,s:number)=>{
    // Hold a credible approach speed even if a driver stops to watch.
    // Ease towards the crossing slot while the aircraft is still airborne.
    if(s<8855||s>11012)distance=approachStart;
    else distance+=dt*T.MathUtils.clamp(72+((s-9832)*.87-distance)*1.3,53,84);
    plane.visible=distance>approachStart&&distance<1350;
    if(!plane.visible)return;
    plane.position.copy(crossing).addScaledVector(side,-distance);
    // Follow a shallow glide slope to the threshold, rounding out in
    // ground effect for a tangent touchdown on the 9 m runway.
    const flare=Math.max(0,270-distance);
    const pitch=(.035+.04*T.MathUtils.smoothstep(distance,155,245))*(1-T.MathUtils.smoothstep(distance,270,352));
    const roll=.048*sin(distance*.006)*(1-T.MathUtils.smoothstep(distance,10,180));
    // Pitch about the rear pair of tyres, then lower the nose wheel.
    const gear=5.75*cos(pitch)+3.81*sin(pitch);
    plane.position.y=9+gear+.058*(flare<90?flare*flare/180:flare-45);
    plane.rotation.set(pitch,Math.atan2(side.x,side.z),roll,'YXZ');
    return distance;
  };
}

// Boats use +Z for the bow and y=0 as the waterline.
function vessel(type:'ferry'|'yakatabune'|'cargo'){
  const {box,face,finish}=model(type==='yakatabune'?'Harbour • lantern dinner boat':type==='ferry'?'Starboard • cross-harbour ferry':'Pacific container ship');
  const cargo=type==='cargo',yakatabune=type==='yakatabune';
  const w=cargo?14:yakatabune?3:6,d=cargo?77:yakatabune?12:23,h=cargo?7:yakatabune?1.9:2.8;
  const paint=cargo?navy:yakatabune?0x342237:teal;
  box(0,h*.4,-d*.14,2*w,h*1.2,d*1.72,paint);
  box(0,h,-d*.14,w*2.06,.23,d*1.73,pearl);
  for(const k of [-1,1]){
    face(paint,[w*k,-1,d*.72],[w*k,h,d*.72],[0,h*1.35,d],[0,-1,d*.9]);
    face(pearl,[0,h,d*.72],[w*k,h,d*.72],[0,h*1.35,d]);
    face(ice,[w*k,.1,-d],[w*k*1.12,.1,-d*.5],[w*k*1.19,.1,-d*1.23]);
  }
  if(yakatabune){
    // Low timber dining cabin, a tiled ridge roof and two lantern rails.
    const wood=0x743a29,eaves=0x253453;
    box(0,3.12,-1,5.28,2.43,16.45,wood);
    box(0,3.14,-1,5.36,1.68,16.52,0xffbf61);
    box(0,4.34,-1,6.5,.24,17.8,red);
    box(0,5.22,-1,.34,.26,18,steel);
    for(const k of [-1,1]){
      const x=k*3.32;
      face(eaves,[0,5.24,-9.95],[0,5.24,7.95],[x,4.45,7.95],[x,4.45,-9.95]);
      face(wood,[0,5.22,7.3*k-1],[x,4.42,7.3*k-1],[-x,4.42,7.3*k-1]);
      box(k*2.71,3.1,-1,.09,.1,16.55,wood);
      box(k*3,2.17,-1,.12,.15,17.4,red);
      for(let j=-8;j<=6;j+=2){
        box(k*2.71,3.1,j,.14,2.1,.16,wood);
        box(k*3.09,3.82,j,.47,.83,.59,(j+8)%4?gold:red);
        box(k*3.09,3.38,j,.36,.1,.42,navy);
      }
    }
    box(0,2.82,-10.28,2.4,1.88,2.31,wood);
    box(0,3.43,-10.28,2.5,.63,2.4,glass);
    box(0,3.88,-10.28,2.86,.26,2.68,eaves);
  }else if(cargo){
    // Hull boot stripe, loading marks and a stepped accommodation block.
    for(const k of [-1,1]){
      box(k*14,.55,-10.8,.19,1.5,132,0x983f34);
      box(k*14,5.84,-10.8,.2,.22,132,0xc9ad7a);
      for(let j=0;j<8;j++)box(k*14.12,1.2+j*.49,45,.09,.13,j%2?.5:1,pearl);
      for(let j=0;j<6;j++)box(k*14.08,4.7,-64+j*4,.2,.62,1.1,0x101826);
    }
    box(0,14,-56,21,15,18,0xc6c7bf);
    for(let j=0;j<5;j++){
      const y=9+j*2.9;
      box(0,y+1,-56,22.6,.32,19,steel);
      for(const k of [-1,1]){
        for(let i=0;i<6;i++)box(10.53*k,y,-63+2.8*i,.17,.93,1.36,(j+i)%4?navy:0xffd399);
        box(k*11.1,y+1.6,-56,.11,.14,19,pearl);
      }
    }
    box(0,23,-56,29,2.6,15,0x233849);
    for(let i=-6;i<=6;i++)box(i*2.17,23,-48.39,1.83,1.66,.24,i%3?0x4293a4:0xffdd9e);
    for(const k of [-1,1]){
      for(let i=-3;i<=3;i++)box(k*14.55,23,-56+2*i,.12,1.66,1.66,i%3?0x4998ad:0xffdd9e);
      box(k*11.7,14,-59,2.6,2.32,7.5,0xed622d);
      box(k*13.9,25,-50,.56,.71,.56,k<0?red:0x52f1af);
    }
    box(0,24.6,-56,30,.72,16,pearl);
    box(0,30,-56,.56,12,.56,steel);
    for(const y of [27,31,34])box(0,y,-56,36-y,.32,.42,pearl);
    box(0,36,-56,.54,.69,.54,red);
    box(0,16,-71,7,18,6,0x923f32);
    box(0,25,-71,7.1,3,6.1,0x20293a);
    // Match the muted shipping lines on the quay. Only the exposed rows
    // need corrugations. Everything is baked into the same hull mesh.
    const lines=[0x813d33,0x495870,0x446865,0xa9a596,0x924f32,0x364759];
    for(let i=0;i<8;i++)for(let j=0;j<10;j++){
      const x=(j-4.5)*2.55,z=i*12.42-38;
      const tiers=[3,4,4,3,3,4,3,2][i];
      for(let l=0;l<tiers;l++){
        const y=8.49+l*2.72;
        box(x,y,z,2.47,2.62,12.15,lines[(i*3+Math.floor(j/3)+l)%6]);
        if(j!==0&&j!==9)continue;
        const edge=x+Math.sign(x)*1.25;
        for(let n=-5;n<=5;n++)box(edge,y,z+n,.07,2.34,.14,0x25334a);
        box(edge,y+1.23,z,.11,.11,12,steel);
        box(edge,y+.71,z+4,.12,.38,1.42,0xd9d1b7);
      }
    }
  }else{
    for(let i=0;i<2;i++){
      const y=4.8+3.83*i;
      box(0,y,0,10.8,3.7,35,pearl);
      box(0,y+.38,0,10.95,1.81,35.16,navy);
      box(0,y+1.94,0,12.3,.32,39,i?teal:pearl);
      for(const k of [-1,1]){
        for(let j=-16;j<=16;j+=2)box(k*5.5,y+.38,j,.16,1.47,1.63,j%8?gold:ice);
        for(let j=-4;j<=4;j+=2)box(j,y+.38,k*17.68,1.63,1.47,.12,ice);
      }
    }
    box(0,11.7,11,8,2.3,7,glass);
    box(0,13,11,9,.33,8,pearl);
    box(0,13,-3,4,6,5,red);
    box(0,16,-3,4.11,.87,5.12,navy);
    box(0,15,11,.25,5,.28,pearl);
    box(0,17.5,11,.4,.47,.4,gold);
  }
  return finish();
}

function harbourTraffic(track:SpeedwayTrack,root:T.Group){
  const ferry=vessel('ferry'),ship=vessel('cargo'),yakatabune=vessel('yakatabune');
  const fleet=[yakatabune,ferry.clone(),yakatabune.clone(),yakatabune.clone()];
  root.add(ferry,ship,...fleet);
  const channel=path(track,11052).setY(0),inward=track.sampleAt(11052).right.clone().setY(0).normalize();
  ferry.rotation.y=Math.atan2(inward.x,inward.z);
  ship.position.set(2120-quayOffset,0,1250);
  ship.rotation.y=-PI/2;
  const moorings:[number,number][]=[[245,95],[489,163],[710,135],[11692,137]];
  fleet.forEach((boat,i)=>{
    boat.position.copy(path(track,...moorings[i])).setY(0);
    boat.rotation.y=.68+i*1.52;
    boat.scale.setScalar([1.46,1.73,1.19,1.32][i]);
  });
  return (s:number,time:number)=>{
    // Keep the moored freighter loaded across the whole port approach.
    // On the hill its hull is beyond the fog, even in rear view.
    const eye=path(track,s);
    ship.visible=(s>7300&&s<10000)||eye.distanceToSquared(ship.position)<1650**2;
    ferry.visible=s>9912||s<480;
    const travel=s<480?s+track.totalLength:s;
    ferry.position.copy(channel).addScaledVector(inward,(travel-11292)*.19);
    ferry.rotation.z=.02*sin(time);
    fleet.forEach((boat,i)=>{
      boat.visible=eye.distanceToSquared(boat.position)<1850**2;
      boat.position.y=.14*sin(time+i*4);
      boat.rotation.z=(i===1?.012:.032)*cos(.74*time+i);
    });
  };
}

// Ballistic chrysanthemum shells. A single streaming buffer carries the
// launch streaks, bright heads and fading embers of all simultaneous shells.
function finale(track:SpeedwayTrack,root:T.Group){
  const displays=[
    [11682,88,91,0xffbb57],[11762,-65,107,0x59fcff],[11987,115,73,0xff498a],
    [12162,82,114,0xffe28a],[12592,85,67,0x75dfff],[65,76,89,0xff5297],
    [176,126,64,0xffdc65],[277,39,87,0xfef7ff],
    // Pairs of barges flank the suspension span. Keep the bursts to either
    // side of the pylons and below the top edge of both chase cameras.
    [10696,-139,111,0xffb54b],[10812,155,133,0x52dfff],
    [10947,-169,137,0xff4486],[11094,144,104,0xffdf73],
    [11242,-141,120,0x48edff],[11351,153,111,0xff5c9d],
    [11495,-145,125,0xffbd52],[11604,151,109,0x87ffef],
    [11715,-164,132,0xff6694]
  ];
  const count=104,parts=3;
  const shells=displays.map(([s,x,y,c],index)=>{
    // Stagger the bursts around the bend. Changes in altitude and shape
    // keep adjacent launches distinct when projected against the skyline.
    const ring=index===1||index===5||index===9||index===12,willow=index===0||index===6||index===11||index===14;
    const radial=path(track,s,1).sub(path(track,s)).setY(0).normalize();
    const stars=Array.from({length:count},(_,i)=>{
      const core=i>=76,n=core?28:76,j=core?i-76:i;
      const v=1-(2*j+1)/n,r=Math.sqrt(1-v*v),a=j*2.39996;
      let velocity=new V(cos(a)*r,v,sin(a)*r).multiplyScalar(core?25:willow?39:45);
      if(ring&&!core){
        const theta=j*2*PI/n;
        velocity=radial.clone().multiplyScalar(52*cos(theta)).setY(42*sin(theta));
      }
      if(willow&&!core)velocity.y=8+Math.abs(velocity.y)*.82;
      return {velocity,core,glitter:.18*sin(i*31.6+index)};
    });
    return {s:s<500?track.totalLength+s:s,origin:path(track,s,x).setY(y),tint:new T.Color(c),stars,willow,
      heart:new T.Color(index%2?0xffd680:0xb9eeff),
      delay:[0,.64,1.36,2.17,2.99,1.64,.88,2.59,.2,2.78,1.74,.92,3.03,1.9,.75,2.48,1.65][index],
      period:index>=8?3.24:3.46+.09*(index%3)};
  });
  const g=new T.BufferGeometry(),n=shells.length*count*parts*2;
  const pos=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage);
  const rgb=new T.BufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',pos);g.setAttribute('color',rgb);
  const material=new T.LineBasicMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,vertexColors:true,fog:false});
  const sparks=new T.LineSegments(g,material);sparks.name='Harbour finale';sparks.frustumCulled=false;
  root.add(sparks);
  // A one-pixel trail can vanish against the bridge cables. Reuse its
  // leading vertices for small, soft points, with no lights or bloom pass.
  const heads=new T.BufferGeometry();
  const ids=new T.BufferAttribute(new Uint16Array(shells.length*count),1).setUsage(T.DynamicDrawUsage);
  heads.setAttribute('position',pos);heads.setAttribute('color',rgb);heads.setIndex(ids);
  const glow=new T.Points(heads,new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,vertexColors:true,
    vertexShader:`
      varying vec4 tint;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(2500./max(1.,-p.z),3.,9.);
        tint=color;
      }`,
    fragmentShader:`
      varying vec4 tint;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float a=max(0.,1.-dot(q,q));
        gl_FragColor=vec4(tint.rgb,tint.a*a*a*(.48+.39*a*a));
        #include <colorspace_fragment>
      }`
  }));
  glow.name='Harbour finale • starbursts';glow.frustumCulled=false;root.add(glow);
  const salute=stadiumSalute(track,root),projectors=searchlights(track,root);
  let timer=0,clock=0;
  return (dt:number,s:number,lap:number)=>{
    if(lap>0&&s>10274&&(s<12342||timer>0))timer=9;
    else if(lap===0&&s>12392&&s<12542)timer=0;
    else if(s<1300||s>10274)timer=Math.max(0,timer-dt);
    else timer=0;
    sparks.visible=glow.visible=timer>0;
    salute(dt,s,timer>0);projectors(s,clock,timer>0);
    if(!sparks.visible){clock=0;return false}
    let idx=0,lights=0;
    const along=s<1300?s+track.totalLength:s;
    for(const shell of shells){
      const distance=shell.s-along;
      if(distance< -245||distance>905)continue;
      const intensity=(1-T.MathUtils.smoothstep(distance,735,905))*T.MathUtils.smoothstep(distance,-245,-95);
      const {origin:o,tint:c}=shell;
      const age=(shell.delay+clock)%shell.period-.83;
      if(age<0){
        const ascent=1+age/.83;
        const y=o.y*ascent*(1.34-.34*ascent);
        ids.setX(lights++,idx);
        pos.setXYZ(idx,o.x,y,o.z);rgb.setXYZW(idx++,1,.88,.51,intensity);
        pos.setXYZ(idx,o.x,y-23,o.z);rgb.setXYZW(idx++,1,.44,.2,0);
        continue;
      }
      for(let i=0;i<count;i++){
        const {velocity:v,core,glitter}=shell.stars[i];
        const local=age-(core?.23:0);
        if(local<0)break;
        const fade=intensity*(1-T.MathUtils.smoothstep(local,1.14+glitter,2.28+glitter));
        if(fade===0)continue;
        const hue=core?shell.heart:c;
        const pulse=.84+.16*cos(26*local+i*2.1);
        const tail=shell.willow?.32+.32*local:.18+.18*local;
        ids.setX(lights++,idx);
        for(let j=0;j<parts;j++)for(let k=0;k<2;k++){
          const f=(j+k)/parts,t=Math.max(0,local-f*tail);
          const r=1.22*(1-Math.exp(-t*1.44));
          const hot=(1-f)**2*(core?.94:.26);
          pos.setXYZ(idx,o.x+v.x*r+2.8*t*t,o.y+v.y*r-7.8*t*t,o.z+v.z*r);
          rgb.setXYZW(idx++,hue.r+hot,hue.g+hot*.76,hue.b+hot*.54,(1-f)*fade*pulse);
        }
      }
    }
    g.setDrawRange(0,idx);
    heads.setDrawRange(0,lights);
    pos.clearUpdateRanges();pos.addUpdateRange(0,idx*3);
    rgb.clearUpdateRanges();rgb.addUpdateRange(0,idx*4);
    pos.needsUpdate=rgb.needsUpdate=ids.needsUpdate=true;
    clock+=dt;
    return true;
  };
}

// The finish show chases the car down the straight. Each pair ignites
// once and burns out on its own clock, even if the player stops.
function stadiumSalute(track:SpeedwayTrack,root:T.Group){
  const stations=[320,266,212,158,104,50,9];
  const group=new T.Group();group.name='Harbour City • finish salute';root.add(group);
  const bases=stations.flatMap(d=>[-1,1].map(side=>path(track,track.totalLength-d,side*(track.wallAt(track.totalLength-d)+.24),.96)));
  const ages=stations.map(()=>-1);
  const count=78;
  const g=new T.BufferGeometry();
  const position=new T.BufferAttribute(new Float32Array(bases.length*count*6),3).setUsage(T.DynamicDrawUsage);
  const colours=new T.BufferAttribute(new Float32Array(bases.length*count*8),4);
  for(let i=0;i<colours.count;i++)colours.setXYZW(i,1,i%2?.33:.78,i%2?.02:.32,i%2?.03:.96);
  g.setAttribute('position',position);g.setAttribute('color',colours);
  const streaks=new T.LineSegments(g,new T.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  streaks.frustumCulled=false;group.add(streaks);
  const fan=new T.PlaneGeometry(1,1);
  fan.translate(0,.5,0);
  const haze=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 v;
      void main(){v=uv;vec3 p=position;p.x*=.04+uv.y;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec2 v;
      void main(){float a=1.-smoothstep(.04,.5,abs(v.x-.5));
        gl_FragColor=vec4(.57,.84,1.,a*(1.-v.y)*.28);}`
  });
  const beams=new T.InstancedMesh(fan,haze,8);beams.frustumCulled=false;group.add(beams);
  let clock=0;
  const pose=new T.Object3D();
  return (dt:number,s:number,active:boolean)=>{
    const distance=s<780?-s:track.totalLength-s;
    group.visible=active && distance<565 && distance> -130;
    if(!group.visible){ages.fill(-1);clock=0;return}
    clock+=dt;
    for(let i=0;i<8;i++){
      const side=i%2?1:-1;
      pose.position.copy(bases[2*Math.floor(i/2)*2+i%2]);pose.position.y+=21;
      pose.rotation.z=side*(.24+.43*sin(clock*1.35+i*.74));
      pose.scale.set(12,112*T.MathUtils.smoothstep(clock,0,.55),1);pose.updateMatrix();beams.setMatrixAt(i,pose.matrix);
    }
    beams.instanceMatrix.needsUpdate=true;
    let n=0;
    for(let i=0;i<stations.length;i++){
      if(distance>stations[i]+153 || ages[i]>2.9)continue;
      const age=ages[i]=Math.max(0,ages[i])+dt;
      for(let k=0;k<2;k++){
        const p=bases[i*2+k];
        for(let j=0;j<count;j++){
          const t=(age+j*.61803)%1.28;
          if(t>age || age-t>1.62)continue;
          const a=j*2.4+age-t,vy=15+6*sin(17*a);
          for(let m=0;m<2;m++){
            const u=Math.max(0,t-m*.065);
            position.setXYZ(n++,p.x+(k?1:-1)*u*(1+1.82*sin(a)),p.y+Math.max(0,u*(vy-11*u)),p.z+u*2*cos(a));
          }
        }
      }
    }
    position.needsUpdate=true;g.setDrawRange(0,n);
  };
}


// Three pairs of rooftop-style projectors on the bridge girders. Render
// the haze as camera-facing tapered shafts, depth-tested against the city.
function searchlights(track:SpeedwayTrack,root:T.Group){
  const geo=new T.PlaneGeometry(1,1);
  const showTime={value:0},station={value:0};
  const mat=new T.ShaderMaterial({
    uniforms:{showTime,station},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      uniform float showTime,station;
      varying vec2 beamUV;
      varying vec3 glow;
      void main(){
        float gate=instanceColor.x,side=instanceColor.y,lane=instanceColor.z;
        float reach=gate-station;
        float open=1.-smoothstep(135.,495.,reach);
        float sweep=sin(showTime*.94+gate*.008);
        float spread=mix(-.56+.29*sweep,.44+.19*sweep,open)+lane*.29;
        vec3 aim=normalize(vec3(side*spread,1.,.17+.12*lane));
        vec4 base=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        vec3 ray=mat3(modelViewMatrix)*mat3(instanceMatrix)*aim;
        vec2 across=normalize(vec2(ray.y,-ray.x)+vec2(.00001));
        float height=uv.y;
        base.xyz+=ray*height*252.;
        base.xy+=across*position.x*(1.55+height*37.);
        beamUV=vec2(position.x*2.,height);
        float visible=smoothstep(18.,90.,reach)*(1.-smoothstep(720.,980.,reach));
        glow=mix(vec3(.08,.72,1.),vec3(.68,.21,1.),lane*.5+.5);
        glow=mix(glow,vec3(1.,.64,.25),open*.82)*visible;
        gl_Position=projectionMatrix*base;
      }`,
    fragmentShader:`
      varying vec2 beamUV;
      varying vec3 glow;
      void main(){
        float edge=1.-smoothstep(.08,1.,abs(beamUV.x));
        float height=beamUV.y;
        float mist=(.42*exp(-3.8*height)+.13)*(1.-smoothstep(.35,1.,height));
        gl_FragColor=vec4(glow,edge*(mist+1.1*exp(-95.*height)));
      }`
  });
  const beams=new T.InstancedMesh(geo,mat,18);
  beams.name='Harbour • skyline searchlights';beams.frustumCulled=false;
  let i=0;
  for(const s of [10677,11214,11692]){
    const f=track.sampleAt(s),right=f.right.setY(0).normalize(),up=new V(0,1,0);
    const basis=new T.Matrix4().makeBasis(right,up,right.clone().cross(up));
    for(const k of [-1,1])for(const lane of [-1,0,1]){
      const tip=s===11692;
      const p=path(track,s,k*((tip?8:17)+lane*1.6),tip?85.7:31);
      beams.setMatrixAt(i,basis.setPosition(p));
      beams.setColorAt(i++,new T.Color(s,k,lane));
    }
  }
  root.add(beams);
  return (s:number,time:number,active:boolean)=>{
    beams.visible=active&&s>=10274&&s<11692;
    station.value=s;showTime.value=time;
  };
}
