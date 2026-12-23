import { harbourLogo } from './harbourLogo';
import { supporterFlags } from './harbourFlags';
import * as T from 'three';
import type { SpeedwayTrack } from './track';
import { sponsorBoard } from './sponsors';

// The pit straight runs due north across the lap seam. Use independent piers
// so the approach, ferry channel and fireworks remain visible from the grid.
export function stands(track:SpeedwayTrack,root:T.Group){
  const flags=supporterFlags(track,root);
  const precinct=new T.Group();
  precinct.name='Harbour City • race festival';
  precinct.position.copy(track.sampleAt(0).pos);
  root.add(precinct);
  let seed=82291;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const ink=0x152341,steel=0x465578,aluminium=0xb5c9df,
    ice=0xbdfaff,gold=0xffcc73,pink=0xff388b;
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const c=canvas.getContext('2d')!;
  const shirts=['#e63845','#24d1f2','#ffd63b','#e5e6ff','#2671cb','#f68123','#0eb998','#f94b91'];
  // Hand-painted crowd variations share a single atlas with the apron boards.
  for(let i=0;i<64;i++){
    c.save();c.translate((i%16)*64,Math.floor(i/16)*96);
    const colour=shirts[i%8],skin=['#ffcea4','#e9996a','#935337','#e8a177'][i%4];
    const hair=i%3?'#211b39':'#5b363a';
    function line(col:string,width:number,...p:number[]){
      c.lineJoin='round';c.lineCap='round';c.lineWidth=width;c.strokeStyle=col;
      c.beginPath();c.moveTo(p[0],p[1]);
      for(let j=2;j<p.length;j+=2)c.lineTo(p[j],p[j+1]);
      c.stroke();
    }
    const h=47+random()*8;
    for(const k of [-1,1]){
      line('#172139',12,32+6*k,71,32+10*k,81,32+10*k,88);
      const up=random()<.42;
      const hand=up?12+random()*20:69;
      line(skin,7,32+12*k,h+7,32+23*k,up?h-7:63,32+18*k,hand);
      line(colour,11,32+9*k,h+1,32+18*k,up?h-4:h+8);
      if(up&&random()<.48){
        const x=32+18*k;
        c.save();c.shadowBlur=9;c.shadowColor=colour;
        line(i%2?'#ff66b7':'#64faff',6,x,hand,x+4*k,hand-14);
        line('#ffffef',2,x,hand,x+4*k,hand-14);
        c.restore();
      }
    }
    line(colour,27,32,h+2,32,68);
    line('#ffffffb0',3,28,h+3,32,h+7,36,h+3);
    line(hair,21,32,h-15,32,h-10);
    line(skin,17,32,h-12,32,h-7);
    line(hair,8,25,h-18,32,h-20,39,h-18);
    if(i%3===0)line(colour,5,19,h-16,43,h-16);
    if(i%5===0)line('#263349',4,24,h-11,40,h-11);
    c.restore();
  }
  for(const [i,name] of ['KING','REDLINE','COBALT','NOVA'].entries()){
    c.save();c.translate(i*256,384);c.scale(.25,.25);sponsorBoard(c,name);c.restore();
  }
  c.fillStyle='#0d2146';c.fillRect(0,448,1024,64);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  map.name='Pit terrace supporters';
  harbourLogo(map,2,450,1020,60,true);
  const clock={value:0},mirror={value:1};
  const art=new T.MeshBasicMaterial({map,alphaTest:.1,side:T.DoubleSide});
  art.customProgramCacheKey=()=> 'harbour-terrace';
  art.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{clock,mirror});
    shader.vertexShader='attribute vec4 panel; attribute float wave; uniform float clock,mirror;\n'+shader.vertexShader
      .replace('#include <uv_vertex>',`
        #include <uv_vertex>
        if(wave==0. && mirror<0.)vMapUv.x=1.-vMapUv.x;
        vMapUv=panel.xy+vMapUv*panel.zw;
      `).replace('#include <begin_vertex>',`
        #include <begin_vertex>
        if(wave>0.) {
          float cheer=sin(clock*5.+wave)+sin(clock*3.+instanceMatrix[3].z*.15);
          transformed.y+=uv.y*cheer*.048;
          transformed.x+=uv.y*.058*sin(clock*3.7+wave);
        }
      `);
  };
  const solid=new T.MeshBasicMaterial(),cube=new T.BoxGeometry();
  const normals=cube.attributes.normal;
  const colours:number[]=[];
  for(let i=0;i<normals.count;i++){
    const k=.8+.18*normals.getY(i)+.13*normals.getZ(i);
    colours.push(k,k,k);
  }
  cube.setAttribute('color',new T.Float32BufferAttribute(colours,3));solid.vertexColors=true;
  const cells:{mesh:T.InstancedMesh,start:number,end:number,base:number,full:number}[]=[];
  function build(side:number,start:number,end:number,pits=false){
    const length=end-start,mid=(start+end)/2;
    const boxes:[T.Matrix4,number,boolean][]=[];
    const tiles:number[]=[],wave:number[]=[],cards:T.Matrix4[]=[];
    const sections=[0x19e4ff,0xff417b,0xffbe43,0x957aff];
    const zone=(s:number)=>sections[(Math.floor((s-start)/24)+(side>0?1:0))%4];
    const accent=side>0?pink:ice;
    // X increases away from the track. Positive S follows the race.
    const P=(x:number,y:number,s:number)=>new T.Vector3(side*x,y,-s);
    function box(x:number,y:number,s:number,w:number,h:number,d:number,col:number,detail=false,roll=0){
      const m=new T.Matrix4().makeRotationZ(roll*side).setPosition(P(x,y,s));
      boxes.push([m.scale(new T.Vector3(w,h,d)),col,detail]);
    }
    function card(x:number,y:number,s:number,w:number,h:number,id:number,phase=0){
      const a=phase?1.17:Math.PI/2;
      cards.push(new T.Matrix4().makeRotationY(-side*a).scale(new T.Vector3(w,h,1)).setPosition(P(x,y,s)));
      const u=phase?id%16*64:id%4*256,v=phase?Math.floor(id/16)*96:id===4?448:384;
      const width=phase?64:id===4?1024:256,height=phase?96:64;
      tiles.push((u+2)/1024,1-(v+height-2)/512,(width-4)/1024,(height-4)/512);wave.push(phase);
    }
    function fan(x:number,y:number,s:number){
      if(random()<.043)return;
      const h=1.57+random()*.24;
      const id=Math.floor(random()*64);
      const shirt=[1,7,2,4][sections.indexOf(zone(s))];
      card(x,y+h/2,s,1.16,h,!pits&&id%3?8*Math.floor(id/8)+shirt:id,1+random()*6);
    }
    // Caissons go all the way down through the water. The pier floor meets
    // the existing apron just beyond its expansion joint.
    box(30,-.78,mid,19,1.88,length+2,steel);
    box(39.5,-.15,mid,.25,.28,length+2,ice);
    for(let s=start+5;s<end;s+=12)for(const x of [25,36]){
      box(x,-6,s,2.7,10,3.1,ink);
      box(x,-2,s,4.5,1.1,4.5,steel);
    }
    box(28.7,1.13,mid,18,2.13,length,ink);
    box(19.62,2,mid,.23,.16,length,accent);
    for(let s=start+6;s<end;s+=12){
      card(19.54,1.11,s,6.5,1.56,Math.floor((s-start)/12)%4);
      for(const k of [-1,1])box(19.61,1,s+k*4,.24,1.52,.31,aluminium);
    }
    if(pits){
      box(29,6.25,mid,15,9.4,length,steel);
      for(const floor of [2.2,6.6]){
        box(28.45,floor,mid,18,.45,length+.5,aluminium);
        box(19.43,floor,mid,.12,.16,length+.5,gold);
        box(21.25,floor+2.15,mid,.6,3.8,length,ink);
        for(let s=start+2;s<end;s+=4){
          box(20.89,floor+2.23,s,.17,2.83,3.68,random()<.24?0x61adc3:0xffdf9f);
          box(20.78,floor+2.83,s,.12,.14,3.8,steel,true);
          box(20.75,floor+1.52,s,.12,1.46,3.7,0x3b5175,true);
          for(let j=-1;j<=1;j++)fan(20.27,floor+.16,s+j);
        }
        box(19.55,floor+1.08,mid,.13,.13,length,ice);
        for(let s=start;s<=end;s+=4)box(19.55,floor+.55,s,.1,1.1,.1,steel,true);
      }
      box(28,11.3,mid,18,1.1,length+1,ink);
      box(18.91,10.8,mid,.22,.13,length+1,accent);
      box(28,12.12,mid,18.4,.55,47,aluminium);
      box(19,11.88,mid,.44,2.4,46,ink);
      card(18.73,11.92,mid,38,2.3,4);
      box(29,13.82,mid,10,3.25,24,ink);
      box(23.9,14,mid,.4,2.07,23,0x86cbe1);
      for(let i=-10;i<=10;i+=2)box(23.64,14,mid+i,.16,2.2,.12,steel);
      box(29,15.59,mid,12,.44,26,aluminium);
    }else{
      const rows=14;
      for(let j=0;j<rows;j++){
        const x=21+j*1.12,y=2.4+j*.62;
        box(x,y*.5,mid,1.13,y,length,j%2?0x23345c:0x2f4473);
        for(let s=start+1.6;s<end;s+=.91){
          const u=(s-start)%24;
          if(u>1.2&&u<22.95)fan(x,y,s+random()*.13);
        }
        for(let s=start;s<=end;s+=24)box(x,y+.05,s,1.12,.1,1.8,j%3?aluminium:ice,true);
      }
      box(36.75,6.66,mid,.68,13,length,ink);
      box(20.44,3.3,mid,.15,.12,length,ice);
      for(let s=start;s<=end;s+=4)box(20.44,2.61,s,.14,1.39,.12,steel,true);
      // Cantilever trusses, with narrow gaps between canopy panels.
      for(let s=start+12;s<end;s+=24){
        box(29,14.8,s,20,.4,23.85,aluminium,false,-.075);
        box(19.13,15.45,s,.6,.95,23.94,ink);
        const colour=zone(s);
        box(18.78,15.52,s,.14,.38,23.94,colour);
        // A raked upper blade and illuminated soffit frame each fan section.
        box(22,16.07,s,7.1,.28,22.7,steel,false,-.18);
        box(18.47,16.72,s,.28,.24,22.7,ice);
        box(19.32,14.94,s,.46,.13,21.6,0xfff5df);
        box(20.22,2.34,s,.24,.36,22.4,colour);
        for(const k of [-1,1]){
          box(27.5,13.93,s+k*10.92,15,.16,.23,colour,false,-.075);
          box(20.5,14.58,s+k*6,.9,.32,5,0xfff8e4,true);
          box(28.6,6.78,s+k*11.5,17.4,.11,.19,colour,true,.506);
        }
        card(18.73,15.63,s,7.4,1.72,[0,3,1,2][sections.indexOf(colour)]);
        box(25,14.67,s,.57,.14,20,0xffffff,true);
      }
      for(let s=start;s<=end;s+=12){
        box(37,7.7,s,.57,15.4,.65,steel);
        box(29,14.2,s,19,.47,.52,steel,false,-.075);
        box(32.5,12.88,s,9.7,.3,.42,aluminium,true,-.26);
      }
    }
    // Floodlight blocks lean towards the incoming field.
    for(let s=start+12;s<end;s+=72){
      box(18.43,10.8,s,.37,21.6,.37,steel);
      box(18.43,20.63,s,1.1,2.75,4.9,ink);
      for(let j=-1;j<=1;j++)for(let i=-3;i<=3;i++)
        box(17.81,20.64+j*.76,s+i*.65,.21,.58,.5,0xffffff,true);
      box(18.43,20.63,s+2.5,.84,2.34,.15,ice);
      box(18.43,22.22,s,.22,.42,.22,0xff2346);
    }
    boxes.sort((a,b)=>Number(a[2])-Number(b[2]));
    const structure=new T.InstancedMesh(cube,solid,boxes.length);
    structure.name=pits?'Pit Club':'Harbour grandstand';
    boxes.forEach(([m,c],i)=>{structure.setMatrixAt(i,m);structure.setColorAt(i,new T.Color(c))});
    structure.computeBoundingSphere();
    precinct.add(structure);
    const g=new T.PlaneGeometry();
    g.setAttribute('panel',new T.InstancedBufferAttribute(new Uint16Array(tiles.map(v=>Math.round(v*65535))),4,true));
    g.setAttribute('wave',new T.InstancedBufferAttribute(new Float32Array(wave),1));
    const crowd=new T.InstancedMesh(g,art,cards.length);
    crowd.name='Harbour supporters';
    cards.forEach((m,i)=>crowd.setMatrixAt(i,m));
    crowd.computeBoundingSphere();
    precinct.add(crowd);
    cells.push({mesh:structure,start,end,base:boxes.filter(b=>!b[2]).length,full:boxes.length});
    cells.push({mesh:crowd,start,end,base:cards.length,full:cards.length});
  }
  build(-1,-262,-70);
  build(-1,-60,60,true);
  build(-1,70,310);
  build(1,-164,-20);
  build(1,86,206);
  // Continue the crowd around the outside of the last left. Place each
  // spectator on the local radius and keep the front row above the wall.
  const seats:T.Matrix4[]=[],panels:number[]=[],waves:number[]=[];
  for(let j=0;j<5;j++)for(let s=12215;s<12338;s+=.86){
    if((s-12215)%16<1.4)continue;
    const f=track.sampleAt(s);
    const face=f.right.clone().negate();
    const m=new T.Matrix4().makeBasis(f.tangent.clone().negate(),f.up,face);
    m.setPosition(track.trackToWorld(s,12.56+j*.86,4.52+j*.55).sub(precinct.position));
    seats.push(m.scale(new T.Vector3(1.28,1.82,1)));
    const id=Math.floor(random()*64);
    panels.push((id%16*64+2)/1024,1-(Math.floor(id/16)*96+94)/512,60/1024,92/512);
    waves.push(1+random()*6);
  }
  const gallery=new T.PlaneGeometry();
  gallery.setAttribute('panel',new T.InstancedBufferAttribute(new Uint16Array(panels.map(v=>Math.round(v*65535))),4,true));
  gallery.setAttribute('wave',new T.InstancedBufferAttribute(new Float32Array(waves),1));
  const fans=new T.InstancedMesh(gallery,art,seats.length);
  seats.forEach((m,i)=>fans.setMatrixAt(i,m));
  fans.name='Harbour • final turn supporters';
  precinct.add(fans);
  cells.push({mesh:fans,start:12215-track.totalLength,end:12338-track.totalLength,base:seats.length,full:seats.length});
  return (dt:number,s:number)=>{
    flags(dt);
    clock.value+=dt;mirror.value=track.direction;
    const at=s>track.totalLength/2?s-track.totalLength:s;
    for(const {mesh,start,end,base,full} of cells){
      const d=Math.max(0,start-at,at-end);
      mesh.visible=d<1040;
      mesh.count=d<415?full:base;
    }
  };
}
