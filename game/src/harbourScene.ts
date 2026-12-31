import {onApron} from './harbourApron';
import {harbourTrees} from './harbourTrees';
import {narrows} from './harbourNarrows';
import { mouth } from './harbourStreets';
import { stands } from './harbourStands';
import * as T from 'three';
import type { SpeedwayTrack } from './track';
import { harbourLogo } from './harbourLogo';
import { chevron, hairpinArrow } from './turnSigns';
import { city } from './harbourCity';
import { works } from './harbourWorks';
import { events } from './harbourEvents';

export function buildHarbour(track:SpeedwayTrack){
  const root=new T.Group();
  root.name='Harbour City';
  track.group.add(root);
  const road=lighting(track,root);
  const port=works(track,root);
  const crossing=narrows(track,root);
  const crowd=stands(track,root);
  const skyline=city(track,root,crowd.guest);
  crowd.finish();
  const trees=harbourTrees(track,root);
  const show=events(track,root);
  return (dt:number,s=0,lap=0)=>{
    road(s);
    port(dt,s);
    crossing(dt,s);
    skyline(dt,s);
    trees(s,dt);
    crowd.update(dt,s);
    show(dt,s,lap);
  };
}

function lighting(track:SpeedwayTrack,root:T.Group){
  const cube=new T.BoxGeometry(),left=chevron(1),right=chevron(-1);
  const solid=new T.MeshBasicMaterial({side:T.DoubleSide});
  const sectors=new Map<number,Map<T.BufferGeometry,[T.Matrix4,number,T.Matrix4?][]>>();
  const labels:T.Texture[]=[];
  const numerals:{mesh:T.InstancedMesh,parts:[number,T.Matrix4,T.Matrix4][]}[]=[];
  function frame(s:number,x:number,y:number,z=0,yaw=0){
    const f=track.sampleAt(s);
    const mat=new T.Matrix4().makeBasis(f.right,f.up,f.tangent.negate());
    return mat.setPosition(track.trackToWorld(s,x,y))
      .multiply(new T.Matrix4().makeTranslation(0,0,z))
      .multiply(new T.Matrix4().makeRotationY(yaw));
  }
  function add(s:number,m:T.Matrix4,x:number,y:number,z:number,w:number,h:number,d:number,colour:number,shape:T.BufferGeometry=cube,letter=false){
    const key=Math.floor(s/360);
    if(!sectors.has(key))sectors.set(key,new Map());
    const chunk=sectors.get(key)!;
    if(!chunk.has(shape))chunk.set(shape,[]);
    const part=(offset:number)=>m.clone().multiply(new T.Matrix4().makeTranslation(offset,y,z)).scale(new T.Vector3(w,h,d));
    chunk.get(shape)!.push([part(x),colour,letter?part(-x):undefined]);
  }
  const gates=[0,...track.course.checkpoints!.map(a=>a*track.totalLength)];
  for(const [i,s] of gates.entries()){
    const inside=s>track.tunnelEntry&&s<track.tunnelExit;
    const w=inside?11.25:track.wallAt(s)+.64,base=frame(s,0,inside?-.5:0);
    const neon=i?0x26ffcd:0xff438f;
    const span=inside?2*w:2*w+1.1;
    for(const sign of [-1,1]){
      if(inside){
        add(s,base,sign*8,11,0,.38,2,.48,0x556381);
        continue;
      }
      add(s,base,sign*w,3,0,1.1,7,1.6,0x292858);
      add(s,base,sign*w,3.25,.82,.42,6.5,.05,neon);
    }
    add(s,base,0,8.5,0,span,4,1.3,0x101837);
    for(const y of [6.55,10.45])add(s,base,0,y,.7,span,.16,.12,!i&&y>8?0x61e3ff:neon);
    const canvas=document.createElement('canvas');
    // Extend the background to the outer edges of the uprights. Keep the
    // graphic centred at its original width, including in the narrow tunnel.
    const artwork=i?832:1536;
    canvas.width=Math.round(artwork*span/Math.min(28,2*w-1));canvas.height=i?104:192;
    const c=canvas.getContext('2d')!;
    c.fillStyle='#101837'; c.fillRect(0,0,canvas.width,canvas.height);
    const padding=(canvas.width-artwork)/2;
    c.translate(padding,0);
    if(!i){
      add(s,base,0,6.06,.16,5.6,.83,.68,0x111c2a);
      for(let j=-2;j<=2;j++)add(s,base,j,6.06,.55,.53,.53,.17,0xffbf52);
    }
    else {
      c.scale(832/1024,832/1024);c.textAlign='center';c.fillStyle='#51ffd4';c.font='italic 900 74px Arial';
      c.fillText('0'+i,104,90);c.fillText('+'+track.course.bonuses[i-1],912,90);
      c.fillStyle='#fff';c.font='italic 900 90px Arial';c.fillText('CHECKPOINT',512,96,604);
    }
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    if(!i)harbourLogo(map,padding,0,artwork,canvas.height);
    labels.push(map);
    const banner=new T.Mesh(new T.PlaneGeometry(span,3.84),new T.MeshBasicMaterial({map}));
    banner.name=i?`Harbour checkpoint ${i}`:'Harbour start';
    banner.applyMatrix4(base.clone().multiply(new T.Matrix4().makeTranslation(0,8.5,.68)));
    root.add(banner);
  }
  // Roadside direction boards use the same distances as the race line.
  // A single through arrow per destination keeps the route unambiguous.
  for(const [s,title,local] of [
    [535,'Shinminato','新港'],[1230,'Club District','繁華街'],[2770,'Harbour Expressway','湾岸高速'],
    [4310,'Market Circle','夜市広場'],[7755,'Container Port','コンテナ埠頭'],
    [8782,'Airport Road','空港通り'],[10172,'Harbour Bridge','港大橋']
  ] as const){
    const w=track.wallAt(s)+.38,base=frame(s,0,0);
    const warning=track.course.chicanes!.some(([entry])=>entry-s>100&&entry-s<160);
    const canvas=document.createElement('canvas');
    canvas.width=768;canvas.height=192;
    const c=canvas.getContext('2d')!;
    c.fillStyle='#043134'; c.fillRect(0,0,768,192);
    c.fillStyle='#ebfff3'; c.fillRect(4,4,760,184);
    c.fillStyle='#006453'; c.fillRect(10,10,748,172);
    c.fillStyle='#fff';c.textAlign='center';c.font='bold 68px sans-serif';
    if(s===535){
      c.fillStyle='#035249';c.fillRect(0,0,159,192);
      c.strokeStyle='#eaffef';c.lineWidth=6;
      c.beginPath();c.arc(79,93,57,0,Math.PI*2);c.stroke();
      c.fillStyle='#fff';c.fillText('5',79,116);
    }
    const labelX=s===535?380:312;
    c.fillText(local,labelX,87,555);
    c.font='bold 48px Arial';c.fillText(title,labelX,149,555);
    if(warning){
      c.fillStyle='#ffdb42';c.fillRect(610,21,136,150);
      c.strokeStyle='#15162c';c.lineWidth=15;c.lineJoin='round';
      c.beginPath();c.moveTo(683,158);c.lineTo(643,123);c.lineTo(709,90);c.lineTo(668,57);c.stroke();
      c.beginPath();c.moveTo(666,96);c.lineTo(657,48);c.lineTo(706,48);c.stroke();
    }else{c.font='bold 130px Arial';c.fillText('↑',676,134)}
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    // Only mirror the route symbol in Mirror. Lettering stays upright.
    if(warning){
      const reverse=document.createElement('canvas');
      reverse.width=canvas.width;reverse.height=canvas.height;
      const r=reverse.getContext('2d')!;
      r.drawImage(canvas,0,0);r.translate(1356,0);r.scale(-1,1);
      r.drawImage(canvas,610,21,136,150,610,21,136,150);
      const previous=track.onMirror;
      track.onMirror=()=>{
        previous?.();map.image=track.direction<0?reverse:canvas;map.needsUpdate=true;
      };
    }
    labels.push(map);
    const board=new T.Mesh(new T.PlaneGeometry(13,3.25),new T.MeshBasicMaterial({map}));
    board.applyMatrix4(frame(s,0,8.15,.42));root.add(board);
    add(s,base,0,8.15,0,13.25,3.46,.77,0x243653);
    for(const side of [-1,1])add(s,base,side*w,4.25,0,.48,9,.52,0x74859e);
    for(const y of [7.6,8.7])add(s,base,0,y,0,2*w,.18,.32,0x708298);
    const count=Math.round(w*1.4),step=2*w/count;
    for(let j=0;j<count;j++){
      const truss=base.clone().multiply(new T.Matrix4().makeTranslation(-w+(j+.5)*step,8.15,0))
        .multiply(new T.Matrix4().makeRotationZ((j%2?1:-1)*Math.atan2(1.1,step)));
      add(s,truss,0,0,0,Math.hypot(step,1.1),.11,.14,0x98a6b2);
    }
  }
  const prior=track.onMirror;
  track.onMirror=()=>{
    prior?.();
    for(const t of labels){t.repeat.x=track.direction;t.offset.x=track.direction<0?1:0}
    // Reflect the strokes inside each panel so the numbers stay readable.
    for(const {mesh,parts} of numerals){
      for(const [i,normal,reverse] of parts)mesh.setMatrixAt(i,track.direction<0?reverse:normal);
      mesh.instanceMatrix.needsUpdate=true;
    }
  };
  // View-facing falloff at the lamp heads. No extra lights or screen pass.
  const halo=new T.PlaneGeometry(1,1);
  const glow=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 point;
      varying vec3 tint;
      void main(){
        vec4 lamp=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        lamp.xy+=position.xy*9.;
        point=position.xy*2.;
        tint=instanceColor*(1.-smoothstep(145.,420.,-lamp.z));
        gl_Position=projectionMatrix*lamp;
      }`,
    fragmentShader:`
      varying vec2 point;
      varying vec3 tint;
      void main(){
        float r=dot(point,point);
        float light=.18*exp(-5.*r)+.32*exp(-45.*r)+.78*exp(-480.*r)+.18*exp(-25.*r-1250.*point.y*point.y);
        gl_FragColor=vec4(tint,light);
      }`
  });
  // Stadium lamps are grouped with the street halos, keeping the light
  // sources local to the grandstands with no extra shadow maps.
  for(const [side,start,end] of [[-1,-262,-70],[-1,-60,60],[-1,70,310],[1,-164,-20],[1,86,206]]){
    for(let at=start+12;at<end;at+=72){
      const s=(at+track.totalLength)%track.totalLength;
      const m=frame(s,side*17.6,20.7);
      for(const offset of [-1.28,1.28])add(s,m,0,0,offset,1,1,1,0xffefd7,halo);
    }
  }
  // Interlocking water barriers sit directly on the collision boundary.
  // Each fourth module carries a warning beacon or a reflective stripe.
  for(const side of [-1,1])for(let j=0;j<235;j++){
    const s=8232+4*j,m=frame(s,side*(track.wallAt(s)+.38),0);
    const hot=(j&1)===0;
    add(s,m,0,.17,0,.76,.38,3.96,hot?0xb33820:0x929198);
    add(s,m,0,.61,0,.51,.64,3.92,hot?0xfc5424:0xe1ded3);
    add(s,m,-side*.26,.68,0,.035,.15,2.96,hot?0xffeaaf:0x34323b);
    if(j%4===0){
      add(s,m,0,1,0,.34,.14,.36,0x302c2a);
      add(s,m,0,1.19,0,.22,.28,.22,0xffcb45);
      add(s,m,0,1.2,.12,1,1,1,0xff9a25,halo);
    }
  }
  // High-mounted edge lights carry the racing corridor across the crest.
  for(const side of [-1,1])for(let s=11280;s<11760;s+=24){
    const m=frame(s,side*(track.wallAt(s)+.16),2.13);
    add(s,m,0,0,0,1,1,1,0x6adeff,halo);
  }
  // Stack two bands on each flexible delineator, as on the Tokyo ramps.
  // Follow the top of the parapet so no posts enter the playable shoulder.
  // Shorter gaps towards the spiral give a speed cue before the road banks.
  for(const [from,to,side] of [[2500,2670,1],[4220,4440,-1],[9780,9970,1]]){
    for(let s=from;s<to;s+=T.MathUtils.lerp(13,5,(s-from)/(to-from))){
      const m=frame(s,side*(track.wallAt(s)+.21),.84);
      add(s,m,0,.045,0,.36,.09,.4,0x253047);
      add(s,m,0,.51,0,.18,.91,.18,0xf25a25);
      for(const y of [.59,.82])add(s,m,0,y,0,.20,.118,.20,0xffffeb);
    }
  }
  // Distances are measured to turn-in. The first double hairpin already
  // has a warning beside the footbridge, so only mark its last 50 m.
  const markers:[number,number][]=[];
  for(const entry of [...track.course.chicanes!.map(c=>c[0]),1843,4551,6239,6459,9962,12253]){
    const side=-Math.sign(track.sampleAt(entry+20,true).curvature);
    for(const distance of entry===1843?[50]:[100,50]){
      const s=entry-distance;
      markers.push([s,side]);
      // The shorter panel sits tight against the barrier, clear of the
      // downhill building line and still fully outside the driving surface.
      const width=distance===100?3.54:2.68;
      const angle=distance===100?.35:.64;
      const offset=width*.5*Math.cos(angle)+.16;
      const m=frame(s,side*(track.wallAt(s)+offset),3.04,0,-side*angle);
      const white=0xffffef,ink=0x091226;
      add(s,m,0,-1.5,0,.19,3,.19,0x465677);
      add(s,m,0,0,0,width,2.28,.18,ink);
      add(s,m,0,0,.10,width-.2,2.08,.04,white);
      add(s,m,0,-.89,.14,width-.2,.3,.04,distance===100?0xffce26:0xff4629);
      // Block numerals share the existing roadside instance batches.
      function stroke(x:number,y:number,w:number,h:number){
        add(s,m,x,y+.14,.15,w,h,.04,ink,cube,true);
      }
      function zero(x:number){
        for(const k of [-1,1]){
          stroke(x+k*.34,0,.26,1.4);
          stroke(x,k*.57,.42,.26);
        }
      }
      if(distance===100){
        stroke(-1.14,0,.29,1.4);
        stroke(-1.4,.45,.23,.26);
        zero(-.26);zero(.88);
      }else{
        for(const y of [-.57,0,.57])stroke(-.58,y,.94,.26);
        stroke(-.92,.285,.26,.31);stroke(-.24,-.285,.26,.31);
        zero(.58);
      }
    }
  }
  for(let s=0;s<track.totalLength;s+=42){
    if(onApron(s)||s>track.tunnelEntry-10&&s<track.tunnelExit+10 || gates.some(g=>Math.abs(g-s)<8))continue;
    for(const side of [-1,1]){
      // Leave the inside of the spirals and the market exit clear.
      if((side===1&&s>gates[1]-105&&s<gates[1])||
         (side===-1&&[gates[3],gates[6]].some(g=>s>g-105&&s<g)))continue;
      if(mouth(s,side,1)||markers.some(([at,k])=>k===side&&Math.abs(at-s)<3))continue;
      const m=frame(s,side*(track.wallAt(s)+.42),0);
      const quay=s<1200||s>11950,urban=s<2540||s>11950||s>5010&&s<5990;
      const amber=quay || side>0 || !urban&&s<10120;
      const h=quay?9.1:7.7;
      add(s,m,0,h/2,0,.125,h,.15,0x697483);
      add(s,m,0,.52,0,.28,1.14,.28,0x343b4a);
      add(s,m,-side*1.28,h-.05,0,2.68,.11,.16,0x727a88);
      add(s,m,-side*2.52,h-.12,0,1.12,.21,.42,0x373944);
      add(s,m,-side*2.52,h-.24,0,.96,.13,.41,amber?0xffefbb:0xd2faff);
      add(s,m,-side*2.52,h-.24,.23,1,1,1,amber?0xffae55:0x8ddfff,halo);
    }
  }
  // Show the turn before the apex comes into view. The final 90-degree
  // dock turn uses a chevron instead of a U-turn symbol.
  const hook=hairpinArrow(),reverseHook=hook.clone().scale(-1,1,1);
  const warnings:number[]=[];
  for(const bend of track.course.switchbacks??[]){
    const side=bend.right?-1:1;
    // Keep the downhill reversing arrow clear of the tree at 6333 m.
    const s=bend.brake===6331?6327:bend.brake;
    if(gates.some(g=>Math.abs(g-s)<14))continue;
    warnings.push(s);
    const m=frame(s,side*(track.wallAt(s)+2.05),3.3,0,-side*.28);
    add(s,m,0,-1.65,0,.22,3.35,.22,0x25334e);
    add(s,m,0,0,0,3.6,3.6,.22,0xff5542);
    add(s,m,0,0,.13,3.3,3.3,.1,0x100e27);
    const symbol=bend.apex>11742?(side>0?left:right):(side>0?hook:reverseHook);
    add(s,m,0,0,.2,2.9,2.9,1,0xffed80,symbol);
  }
  // Sample the same signed curvature as the tyre path. Boards sit on
  // the outside barrier and point through the bend even in Mirror.
  let last=-100;
  for(let s=6;s<track.totalLength;s+=6){
    const k=track.sampleAt(s+9,true).curvature;
    // Maintain a close sequence from the wide apron entry into the tight exit.
    const spacing=Math.abs(k)>.009||(s>8220&&s<8400)?12:24;
    if(warnings.some(w=>Math.abs(w-s)<10)||Math.abs(k)<.0037||s-last<spacing)continue;
    if(markers.some(([at,side])=>side*k<0&&Math.abs(at-s)<13))continue;
    last=s;
    const side=-Math.sign(k);
    // Lift the first two right arrows above the blind expressway crest.
    // The taller street closures have warning lamps up to 2.16 m high.
    // Keep the whole arrow above them, including the edge of the junction.
    const lift=s>=3882&&s<3920?1.7:mouth(s,side,3)?1.24:0;
    const m=frame(s,side*(track.wallAt(s)+.76),2.08+lift,0,-side*.88);
    add(s,m,0,-.74-lift/2,-.12,.19,1.54+lift,.19,0x202849);
    add(s,m,0,0,0,2,1.92,.14,0x10152c);
    add(s,m,0,0,.08,1.68,1.64,1,Math.abs(k)>.012?0xff7141:0xffdf43,side>0?left:right);
  }
  const bins:T.Group[]=[];
  for(const [key,chunk] of sectors){
    const group=new T.Group();root.add(group);bins[key]=group;
    for(const [g,rows] of chunk){
      const mesh=new T.InstancedMesh(g,g===halo?glow:solid,rows.length);
      const parts:[number,T.Matrix4,T.Matrix4][]=[];
      rows.forEach(([matrix,color,reverse],i)=>{
        mesh.setMatrixAt(i,matrix);
        mesh.setColorAt(i,new T.Color(color));
        if(reverse)parts.push([i,matrix,reverse]);
      });
      if(parts.length)numerals.push({mesh,parts});
      group.add(mesh);
    }
  }
  return (s:number)=>bins.forEach((bin,i)=>{
    const d=Math.abs(s-(i+.5)*360);
    bin.visible=Math.min(d,track.totalLength-d)<1190;
  });
}
