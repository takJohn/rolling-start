import {trimScenery} from './sceneryBounds';
import {terrainMap} from './terrainMap';
import { seatingClearance } from './terraces';
import { treeModel, treeMaterial } from './woodland';
import { crags, schist } from './crags';
import * as T from 'three';
import type { SpeedwayTrack } from './track';

export function paint(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void) {
  const canvas=document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  draw(canvas.getContext('2d')!);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=4;
  return map;
}

// Four profiles in one atlas. Shadows use the same alpha cutouts as the
// canopy, so the gaps between limbs are visible across the road.
function woodland(random:()=>number) {
  const map=paint(1024,512,c=>{
    for(let species=0;species<4;species++){
      c.save();c.translate(256*species,0);
      c.beginPath();c.rect(3,3,250,506);c.clip();
      const birch=species===3;
      const bark=birch?'#d1c4a8':species===2?'#865034':'#493329';
      const palette=[
        ['#0b2526','#143933','#29563e','#507437','#96a547'],
        ['#122c35','#203d40','#345958','#577970','#97ac87'],
        ['#182d24','#263e2b','#435a2f','#6b7932','#bfaa4e'],
        ['#433e23','#786321','#ad8d2d','#dab944','#fce383']
      ][species];
      const top=species<2?12:52;
      c.fillStyle=bark;c.beginPath();c.moveTo(120,512);c.lineTo(130,top);c.lineTo(136,512);c.fill();
      c.fillStyle='#352a2988';c.fillRect(121,254,4,258);
      if(species<2){
        for(let j=0;j<64;j++){
          const y=438-j*6.55;
          for(const side of [-1,1]){
            const length=(9+Math.pow(y/438,species===0?.74:1.18)*103)*(.48+.52*random());
            const drop=length*(species===0?.31:.58);
            c.strokeStyle='#342e27';c.lineWidth=2;c.beginPath();c.moveTo(128,y-12);
            c.lineTo(128+side*length,y+drop);c.stroke();
            for(let k=0;k<46;k++){
              const f=random(),x=128+side*length*f;
              const b=y+drop*f-14*(1-f)+random()*7;
              const sun=(side>0?.7:0)+random()*2.6+(j%4===0?.9:0);
              c.fillStyle=palette[Math.floor(sun)];
              c.beginPath();c.moveTo(x,b-6-random()*11);
              c.lineTo(x+side*(4+random()*10),b+3+random()*14);
              c.lineTo(x-side*5,b+7);c.fill();
            }
          }
        }
      }else{
        // Open, high crowns of Scots pine and smaller golden birches.
        for(let j=0;j<36;j++){
          const f=j/36,side=j%2?1:-1;
          const y=51+(1-f)*(birch?313:228);
          const span=(birch?Math.sin(Math.PI*(.92*f+.03)):Math.sqrt(1-f))*83;
          const x=128+side*span*(.32+.68*random());
          c.strokeStyle=bark;c.lineWidth=4.5-3*f;c.beginPath();
          c.moveTo(128,y+79);c.lineTo(x,y);c.stroke();
          for(let k=0;k<92;k++){
            const a=random()*Math.PI*2,r=Math.sqrt(random());
            const dx=31*Math.cos(a)*r,dy=(birch?50:24)*Math.sin(a)*r;
            const light=Math.floor(T.MathUtils.clamp(1.2+.034*(dx-dy)+random()*2.1,0,4));
            c.fillStyle=palette[light];c.beginPath();
            c.ellipse(x+dx,y+dy,4+random()*10,3+random()*9,0,0,Math.PI*2);c.fill();
          }
        }
      }
      c.restore();
    }
  });
  const material=new T.MeshBasicMaterial({map,alphaTest:.46,side:T.DoubleSide});
  const shapes=Array.from({length:4},(_,index)=>{
    const plane=new T.PlaneGeometry(1,1).translate(0,.5,0);
    const uv=plane.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setX(i,(index+.012+uv.getX(i)*.976)/4);
    return plane;
  });
  return {material,shapes};
}

export function highlands(track:SpeedwayTrack, random:()=>number) {
  const {smoothstep,lerp}=T.MathUtils;
  const grain=paint(512,512,c=>{
    c.fillStyle='#e5e4db';c.fillRect(0,0,512,512);
    for(let i=0;i<52000;i++){
      c.fillStyle=i%2?'#47403936':'#ffffff60';
      c.fillRect(random()*512,random()*512,random()*5,random()*4);
    }
  });
  const models=[0,1,2,3].map(i=>[treeModel(i),treeModel(i,true)]);
  const foliage=treeMaterial();
  // Stable world-space noise keeps neighbouring sections of terrain aligned.
  const hash=(x:number,z:number)=>{
    let a=Math.imul(x,374761393)+Math.imul(z,668265263);
    a=Math.imul(a^(a>>>13),1274126177);
    return ((a^(a>>>16))>>>0)/2147483648-1;
  };
  function noise(x:number,z:number){
    const i=Math.floor(x),k=Math.floor(z);
    const u=smoothstep(x-i,0,1),v=smoothstep(z-k,0,1);
    return lerp(lerp(hash(i,k),hash(i+1,k),u),lerp(hash(i,k+1),hash(i+1,k+1),u),v);
  }
  const gorse=new T.Color(0xb0bb56),bloom=new T.Color(0xaa5a70);
  const rock=new T.Color(0x9e9c92),distant=new T.Color(0x658593),seaPine=new T.Color(0x488370);
  const turf=new T.MeshLambertMaterial({map:grain,vertexColors:true,side:T.DoubleSide});
  const {material:needles,shapes}=woodland(random);
  const rockTile=paint(768,768,c=>{
    c.scale(1.5,1.5);
    schist(c,random);
  });
  crags(track,rockTile,random);
  // The far bank blends into the blue air below the hills. Keep the
  // same mist on distant trees to avoid pale cutouts across that join.
  const glenFog=T.ShaderChunk.fog_fragment.replace('fogColor,','vec3(.41,.53,.64),');
  needles.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',glenFog);
  };
  turf.userData.surfaceTexture=rockTile;
  turf.onBeforeCompile=shader=>{
    shader.uniforms.schistMap={value:rockTile};
    shader.vertexShader='attribute float stoneMix; varying float vStone;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vStone=stoneMix;');
    shader.fragmentShader='uniform sampler2D schistMap; varying float vStone;\n'+
      shader.fragmentShader.replace('#include <fog_fragment>',glenFog);
  };
  terrainMap(turf,19,12.25);
  const temp=new T.Object3D();
  const tint=new T.Color();
  // Each bank is a continuous strip. The first column follows the wall foot
  // exactly, even through changes in camber. The bridge cuts both banks away.
  const distances=[15.6,16.1,20,26,34,44,56,70,88,110,140,180,240,325,450];
  const rows=track.samples.length,cols=distances.length;
  for (const side of [-1,1]) {
    const pos:number[]=[],col:number[]=[],indices:number[]=[],rockWeight:number[]=[];
    const shores:number[]=[];
    const groves=new Map<number,T.Matrix4[]>();
    const forest:T.Matrix4[][]=Array.from({length:12},()=>[]);
    for(let i=0;i<=rows;i++){
      const f=track.samples[i%rows],s=f.s;
      const coast=smoothstep(s,956,996)*(1-smoothstep(s,1290,1360));
      const inlet=smoothstep(s,795,985)*(1-smoothstep(s,1555,1735));
      const gorge=side>0 ? smoothstep(s,2180,2320)+(1-smoothstep(s,70,210)) : 0;
      const pineZone=smoothstep(s,1400,1580)*(1-smoothstep(s,2240,2390));
      const loch=side>0 ? smoothstep(s,840,970)*(1-smoothstep(s,1360,1440)) : 0;
      // From the bridge the switchback is the far bank of the loch.
      // Stay inside the turn radius where the terrain strips converge.
      const inletBank=side>0?smoothstep(s,1720,1820)*(1-smoothstep(s,2180,2290)):0;
      const foot=f.pos.clone().addScaledVector(f.right,15.6*side);
      const lateral=new T.Vector3(f.right.x,0,f.right.z).normalize();
      for(let j=0;j<cols;j++){
        const d=distances[j],p=foot.clone().addScaledVector(lateral,(d-15.6)*side);
        // Beyond the inside verge of the hairpin, extend the hillside
        // towards the valley instead of folding it back through the road.
        if(side<0 && d>34){
          const reach=(d-34)*smoothstep(s,1870,2010)*(1-smoothstep(s,2170,2340));
          p.x+=reach*(lateral.x-.707);
          p.z+=reach*(lateral.z+.707);
        }
        const x=p.x+.36*p.z,z=p.z-.36*p.x;
        const wave=noise(x/87,z/62)+.34*noise(x/38,z/22);
        const crag=noise(x/17,z/10)+.37*noise(x/7,z/5);
        // Broader folds in the distance prevent narrow peaks and stretched
        // triangles where the radial terrain strips diverge.
        const fold=1-Math.abs(noise(x/216+.09*wave,z/155));
        const far=smoothstep(d,65,240);
        const rim=smoothstep(d,19,65);
        const stands=s<210 || s>2370;
        const keep=side===1 ? smoothstep(s,180,320)*(1-smoothstep(s,780,944)) : 0;
        const width=side===1 ? 95+60*keep-20*pineZone : 450;
        const y=foot.y;
        const ridge=smoothstep(s,200,295)*(1-smoothstep(s,2260,2370));
        let h=y+rim*(ridge*7+wave*10+crag*1.4);
        if(side<0){
          const shoulder=noise(x/225,z/165);
          h+=far*(13+22*shoulder+39*fold*fold);
        }
        if(keep) h=lerp(h,37+wave*4,keep*smoothstep(d,33,122));
        if(side<0) h=lerp(h,-32+wave*3,inlet*(1-smoothstep(d,195,360))*smoothstep(d,16,40));
        h=lerp(h,-32+wave*5,Math.max(gorge*smoothstep(d,24,77),loch*smoothstep(d,27,90)));
        h=lerp(h,-34,coast*(1-smoothstep(d,115,190)));
        h=lerp(h,-32,smoothstep(d,width*.74,width));
        const brae=inletBank*smoothstep(d,34,56);
        if(brae){
          const spur=noise(p.x/68,p.z/49);
          const fall=smoothstep(d,38,138+12*spur);
          const shelf=wave*16+spur*13+crag*5;
          h=lerp(h,lerp(y+5+shelf,-32,fall),brae);
        }
        // Carve an open channel behind the watchtower. Use world
        // coordinates so the shore stays coherent around the bend.
        const shore=side<0?smoothstep(p.x,570,630)*smoothstep(p.z,-40,130)*(1-smoothstep(p.z,470,635)):0;
        const headland=smoothstep(p.x,660,820);
        if(shore){
          const spur=noise(p.x/110,p.z/75);
          const cove=-29+headland*(52+36*spur+24*wave);
          h=lerp(h,lerp(cove,-32,smoothstep(d,375,450)),shore);
        }
        // An asymmetric summit above the keep straight.
        if(side<0 && p.z<-550){
          const a=(p.x-137)/115,b=(p.z+710)/95;
          h+=46*Math.exp(-a*a-b*b)*far*(1-smoothstep(d,335,450));
        }
        if(d<=44 && seatingClearance(s,side))h=Math.min(h,y+.28*(d-16));
        if(j===0) h=y-.04;
        if(j===1) h=Math.min(y-.24,h);
        p.y=h;
        pos.push(...p.toArray());
        const stone=j<2 || h<-20 || (gorge>.4&&d>34) || (keep&&j>4&&j<8);
        rockWeight.push(stone?1:0);shores.push(Math.max(shore,.82*brae));
        const heather=smoothstep(noise(x/24,z/19)+.31*crag,.44,.94);
        tint.setHex(0x436832).lerp(gorse,smoothstep(wave+.36*crag,-.8,.87))
          .lerp(bloom,.72*heather).multiplyScalar(.94+.15*crag)
          .lerp(distant,.54*far);
        if(shore) tint.lerp(seaPine,shore*.72);
        if(brae) tint.lerp(seaPine,brae*(.32+.2*crag));
        if(j===0 || j===1) tint.setHex(0x56534e);
        col.push(tint.r,tint.g,tint.b);
        if(i && j){
          const a=i*cols+j;
          if(side>0) indices.push(a-cols-1,a-cols,a,a-cols-1,a,a-1);
          else indices.push(a-cols-1,a,a-cols,a-cols-1,a-1,a);
        }
        // Clumps of birch and pine step down to the shore. Their roots
        // sit below the steep faces to keep the offset crowns grounded.
        if(brae>.25 && d>=70 && h>-16 && hash(i,j)<.03+.58*wave+.33*crag){
          const type=hash(j,i)>.77?3:hash(i+91,j)>.2?2:0;
          const height=(type===3?12:16)+6*hash(i+8,j);
          const offset=4*hash(j+7,i);
          temp.position.set(p.x+offset*lateral.x,h-3-offset*.77,p.z+offset*lateral.z);
          temp.scale.set(height*(type?.64:.5),height,1);
          for(let l=0;l<2;l++){
            temp.rotation.y=hash(i,j+9)*Math.PI+l*Math.PI/2;
            temp.updateMatrix();forest[4*Math.floor(i*3/rows)+type].push(temp.matrix.clone());
          }
        }
        if(i===rows || h<-12 || d<26 || d>width*.76 || coast>.1 || (stands&&d<62)
          || (keep&&d>24) || (s>850&&s<1010&&d<90) || (side>0&&s>2020&&s<2270&&d<40)) continue;
        if(side<0 && d<44 && ((s>440&&s<510)||(s>1785&&s<1848)))continue;
        if(s>1260&&s<1580&&d<48)continue;
        if(random() > (pineZone>.1 ? .38 : .16)*1152/rows*(d>160?.65+1.2*shore:1)) continue;
        const roll=random()+.10*Math.sin(s*.071+d*.13);
        const species=roll<.43?0:roll<.67?1:roll<.91?2:3;
        const height=(9+random()*17+d*.023)*[1,1.13,.93,.68][species];
        const angle=random()*Math.PI;
        // Loosen the visible rows without moving any trees into the
        // barriers or across the gallery sightlines.
        if(d<=44 && seatingClearance(s,side))continue;
        if(d>160 && Math.hypot(p.x-260,p.z-20)>761)continue;
        const jitter=2.65*noise(p.x/3,p.z/3);
        temp.position.set(p.x+jitter*lateral.x,h-1.5,p.z+jitter*lateral.z);
        const spread=height*[.47,.35,.63,.59][species];
        if(d<=70){
          const key=4*Math.floor(s/250)+species;
          if(!groves.has(key))groves.set(key,[]);
          temp.rotation.y=angle*2;
          temp.scale.set(spread,height,spread*(.91+.11*Math.sin(s)));
          temp.updateMatrix();groves.get(key)!.push(temp.matrix.clone());
          continue;
        }
        temp.scale.set(spread,height,1);
        for(let l=0;l<2;l++){
          temp.rotation.y=angle+l*Math.PI/2;
          temp.updateMatrix(); forest[4*Math.floor(i*3/rows)+species].push(temp.matrix.clone());
        }
      }
    }
    const mesh=new T.BufferGeometry();
    mesh.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    mesh.setAttribute('stoneMix',new T.Float32BufferAttribute(rockWeight,1));
    mesh.setAttribute('color',new T.Float32BufferAttribute(col,3));
    mesh.setIndex(indices);mesh.computeVertexNormals();

    for(let i=0;i<rockWeight.length;i++){
      const incline=1-Math.abs(mesh.attributes.normal.getY(i));
      const mix=Math.max(rockWeight[i],smoothstep(incline,.08,.37))*(1-.96*shores[i]);
      mesh.attributes.stoneMix.setX(i,mix);
      if(i%cols<2)continue;
      tint.fromBufferAttribute(mesh.attributes.color,i).lerp(rock,mix)
        .multiplyScalar(1-.29*smoothstep(incline,.25,.75));
      mesh.attributes.color.setXYZ(i,tint.r,tint.g,tint.b);
    }
    for(const [key,instances] of groves){
      const grove=new T.LOD();
      grove.name='Highland grove';
      // Allow for the full extent of each grove and the return hysteresis.
      const roots=instances.map(m=>new T.Vector3().setFromMatrixPosition(m));
      new T.Box3().setFromPoints(roots).getCenter(grove.position);
      const radius=Math.max(...roots.map(p=>p.distanceTo(grove.position)));
      const transition=(240+radius+9*(key%4))/.9;
      for(const [level,geometry] of models[key%4].entries()){
        const trees=new T.InstancedMesh(geometry,foliage,instances.length);
        trees.position.copy(grove.position).negate();
        instances.forEach((m,i)=>{
          trees.setMatrixAt(i,m);
          const shade=Math.sin(i*43);
          trees.setColorAt(i,tint.setRGB(.9+.23*shade,.94+.13*shade,.9-.05*shade));
        });
        grove.addLevel(trees,level?transition:0,.1);
      }
      track.group.add(grove);
    }
    const bank=new T.Mesh(mesh,turf);
    bank.receiveShadow=true;
    trimScenery(bank,16*(cols-1)*6);
    track.group.add(bank);
    // Distant trees use crossed cards. Keep the original shade sequence per
    // section while submitting one batch per species on each bank.
    for(const [species,shape] of shapes.entries()){
      const sections=forest.filter((_,i)=>i%4===species);
      const count=sections.reduce((sum,rows)=>sum+rows.length,0);
      if(!count)continue;
      const trees=new T.InstancedMesh(shape,needles,count);
      let slot=0;
      for(const rows of sections)rows.forEach((m,i)=>{
        trees.setMatrixAt(slot,m);
        trees.setColorAt(slot++,tint.setScalar(.84+Math.sin(i>>1)*.18));
      });
      track.group.add(trees);
    }
  }
  const water=paint(768,512,c=>{
    c.scale(1.5,1);
    const gradient=c.createLinearGradient(0,0,0,512);
    gradient.addColorStop(0,'#155880');gradient.addColorStop(.5,'#147098');gradient.addColorStop(1,'#155880');
    c.fillStyle=gradient;c.fillRect(0,0,512,512);
    for(let i=0;i<15000;i++){
      c.fillStyle=i%9?'#082f5529':'#94efff99';
      c.fillRect(random()*512,random()*512,random()*21,1+random());
    }
    // Stagger short, broken glints along the crests. Wrap at the tile seam.
    for(let i=0;i<390;i++){
      const x=(i*137.73)%512,y=1+(i*79.31)%508;
      const span=3+3*Math.sin(i*5.31);
      for(const u of [x,x-512]){
        c.fillStyle='#09456788';c.fillRect(u,y+1,span+5,1);
        c.fillStyle=i%6?'#a2efffb0':'#fff1c5bd';
        c.fillRect(u,y,span,.8);c.fillRect(u+span+1.7,y,2,.8);
      }
    }
  });
  water.repeat.set(25,37);
  const surface=new T.MeshPhongMaterial({map:water,specular:0xffbd71,shininess:56});
  // Reuse the animated wave texture for a broken streak of reflected sun.
  // Eye, normal and light are all in view space, including on mirror laps.
  surface.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      #if NUM_DIR_LIGHTS > 0
        vec3 reflected = reflect(-normalize(vViewPosition),normal);
        float alignment = clamp(dot(reflected,directionalLights[0].direction),0.,1.);
        float sparkle = smoothstep(.115,.27,diffuseColor.g);
        float sunlit = smoothstep(.002,.035,reflectedLight.directDiffuse.g);
        float horizon = 1. - smoothstep(.05,.5,dot(normal,normalize(vViewPosition)));
        vec3 skyTint = mix(vec3(.34,.27,.34),vec3(1.,.51,.19),alignment);
        outgoingLight = mix(outgoingLight,skyTint,horizon*(.12+.2*sparkle));
        float band = .23*pow(alignment,12.) + (.18+1.25*sparkle)*pow(alignment,54.);
        outgoingLight += vec3(1.,.54,.16)*band*sunlit;
      #endif
      #include <opaque_fragment>
    `);
  };
  const lake=new T.Mesh(new T.PlaneGeometry(2600,2600,12,12),surface);
  lake.rotation.x=-Math.PI/2;lake.position.set(200,-21,-90);
  lake.receiveShadow=true;track.group.add(lake);
  return (dt:number)=>{water.offset.x+=dt*.012};
}
