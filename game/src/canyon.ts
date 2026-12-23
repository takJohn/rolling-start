import {trimScenery} from './sceneryBounds';
import { chevron, hairpinArrow } from './turnSigns';
import { courseBloom } from './bloom';
import { buildFreight } from './freight';
import { buildLandmarks, camps } from './ridgeLandmarks';
import * as T from 'three';
import type { SpeedwayTrack } from './track';

const V=T.Vector3, up=new V(0,1,0), {sin,cos,PI}=Math;
type Point=T.Vector3;
const move=(p:Point,x:number,y:number,z:number)=>p.clone().add(new V(x,y,z));

// Faceted ribbons share vertices only within a face. UVs follow the strata
// vertically and use the dominant horizontal axis on each cliff face.
class Surface {
  xyz:number[]=[]; rgb:number[]=[]; uv:number[]=[]; index:number[]=[];
  quad(a:Point,b:Point,c:Point,d:Point,colour:number,light=1) {
    const i=this.xyz.length/3, tint=new T.Color(colour).multiplyScalar(light);
    // Project along the largest normal component, including the triangular
    // caps (c === d). A threshold near 45 degrees stretches diagonal cliffs.
    const normal=b.clone().sub(a).cross(d.clone().sub(a));
    const nx=Math.abs(normal.x),ny=Math.abs(normal.y),nz=Math.abs(normal.z);
    const top=ny>=nx && ny>=nz, end=!top && nx>nz;
    for(const p of [a,b,c,d]){
      this.xyz.push(p.x,p.y,p.z);
      this.rgb.push(tint.r,tint.g,tint.b);
      this.uv.push((end?p.z:p.x)/32,(top?p.z:p.y)/28);
    }
    this.index.push(i,i+1,i+2,i,i+2,i+3);
  }
  // Follow a continuous rock wall around bends. Shared corners retain
  // the same texture coordinates even as the dominant face axis changes.
  bed(a:Point,b:Point,c:Point,d:Point,colour:number,light:number,u:number,v:number){
    this.quad(a,b,c,d,colour,light);
    this.uv.splice(this.uv.length-8,8,u,a.y/28,u,b.y/28,v,c.y/28,v,d.y/28);
  }
  mesh(parent:T.Group,map:T.Texture|null=null, material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map})) {
    const g=new T.BufferGeometry();
    for(const [key,list,n] of [['position',this.xyz,3],['color',this.rgb,3],['uv',this.uv,2]] as const)
      if(key!=='uv'||map)g.setAttribute(key,new T.Float32BufferAttribute(list,n));
    g.setIndex(this.index);g.computeVertexNormals();
    const m=new T.Mesh(g,material);
    parent.add(m);
    return m;
  }
}

// Keep complete faces in one cell. Three computes bounds from the actual
// vertices, so even a long wall spanning a cell boundary remains visible.
// The sparse outer desert would add dozens of nearly empty draws.
function cellKey(x:number,z:number) {
  if(x < -640 || x > 960 || z < -640 || z > 1120)return Infinity;
  return Math.floor(x/320)*1024+Math.floor(z/320);
}
class TiledSurface {
  private cells=new Map<number,Surface>();
  private cell(p:Point){
    const key=cellKey(p.x,p.z);
    let surface=this.cells.get(key);
    if(!surface)this.cells.set(key,surface=new Surface());
    return surface;
  }
  quad(...args:Parameters<Surface['quad']>){this.cell(args[0]).quad(...args)}
  bed(...args:Parameters<Surface['bed']>){this.cell(args[0]).bed(...args)}
  emit(parent:T.Group,name:string,map:T.Texture|null=null){
    const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map});
    for(const surface of this.cells.values())surface.mesh(parent,map,material).name=name;
    this.cells.clear();
  }
}

export function buildCanyon(track:SpeedwayTrack) {
  const root=new T.Group();
  root.name='Redrock Canyon';
  track.group.add(root);
  const rock=new TiledSurface(), berm=new Surface(), civil=new Surface(), water=new Surface(), falls=new Surface(), vegetation=new TiledSurface();
  let seed=417;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const W=(s:number,x=0,h=0)=>track.trackToWorld(s,x,h);
  const stone=0xdf9467, steel=0x374651, ivory=0xf2dec0, red=0xd43b22;
  const blocks:{matrix:T.Matrix4,colour:number}[]=[];
  function beam(a:Point,b:Point,width:number,colour:number,height=width) {
    const z=b.clone().sub(a), length=z.length();
    if(length<.001)return;
    z.normalize();
    const x=(Math.abs(z.y)>.999 ? new V(0,0,1) : up).clone().cross(z).normalize();
    const y=z.clone().cross(x);
    blocks.push({matrix:new T.Matrix4().makeBasis(x,y,z).scale(new V(width,height,length))
      .setPosition(a.clone().lerp(b,.5)),colour});
  }
  function box(p:Point,w:number,h:number,d:number,c:number){
    beam(move(p,0,0,-d/2),move(p,0,0,d/2),w,c,h);
  }
  const cube=new T.BoxGeometry();
  const fixed=new Map<number,typeof blocks>();
  function batch(parent:T.Group,items:typeof blocks,material=new T.MeshLambertMaterial()){
    const mesh=new T.InstancedMesh(cube,material,items.length);
    const tint=new T.Color();
    items.forEach(({matrix,colour},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,tint.setHex(colour))});
    items.length=0;
    parent.add(mesh);
    return mesh;
  }
  // Moving groups retain their local matrices and instance ordering.
  // Static pieces from different landmarks can share the same draw.
  function flush():void;
  function flush(parent:T.Group):T.InstancedMesh;
  function flush(parent?:T.Group):T.InstancedMesh|void{
    if(parent)return batch(parent,blocks);
    for(const block of blocks){
      const e=block.matrix.elements,key=cellKey(e[12],e[14]);
      let items=fixed.get(key);
      if(!items)fixed.set(key,items=[]);
      items.push(block);
    }
    blocks.length=0;
  }
  function texture(w:number,h:number,paint:(ctx:CanvasRenderingContext2D)=>void) {
    const c=document.createElement('canvas'); c.width=w;c.height=h;
    paint(c.getContext('2d')!);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;
    return tex;
  }
  // Wrap painted details at both edges of the repeating tile. Preserve
  // the generator's random stream so scenery placements stay identical.
  function mineral(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number){
    x-=512*Math.floor(x/512);
    y-=512*Math.floor(y/512);
    w=Math.min(512,w);
    c.fillRect(x,y,w,h);
    if(x+w>512)c.fillRect(x-512,y,w,h);
    if(y+h>512){
      c.fillRect(x,y-512,w,h);
      if(x+w>512)c.fillRect(x-512,y-512,w,h);
    }
  }
  const strata=texture(1024,1024,c=>{
    c.scale(2,2);
    c.fillStyle='#fffdf8';mineral(c,0,0,512,512);
    // A light mineral wash keeps dust and peach highlights visible in shade.
    for(let y=0;y<512;y+=16){
      c.fillStyle=['#ffe9ca28','#92615516','#efdabe30','#98695b15','#cd986e20'][Math.floor(rand()*5)];
      mineral(c,0,y,512,6+rand()*14);
    }
    for(let i=0;i<3000;i++){
      c.fillStyle=rand()<.48?'#fff2de3c':'#76534616';
      mineral(c,rand()*600-100,rand()*512,rand()*(i<100?560:100),rand()*(i<100?16:3));
    }
    for(let i=0;i<18000;i++){
      c.fillStyle=rand()<.52?'#6655532b':'#fff0d946';
      mineral(c,rand()*512,rand()*512,rand()*4,rand()*3);
    }
    for(let i=0;i<90;i++){
      let x=rand()*512,y=rand()*512;
      c.fillStyle='#48383929';
      for(let j=0;j<rand()*35;j++){mineral(c,x,y,1+rand()*3,5);x+=rand()*3-1.4;y+=3}
    }
  });
  // Dark varnish drains from narrow fissures under each resistant seam.
  // Keep paint randomness separate from the location of the formations.
  let brushSeed=19;
  const brush=()=> (brushSeed=brushSeed*16807%2147483647)/2147483647;
  const paint=(strata.image as HTMLCanvasElement).getContext('2d')!;
  for(let y=4;y<512;y+=22+brush()*75){
    const bend=(x:number)=>y+4*sin(x*PI/128+y)+1.1*cos(x*PI/32);
    for(let x=0;x<512;x+=2){
      paint.fillStyle='#51445640';mineral(paint,x,bend(x),2,1.6+brush()*3.5);
      paint.fillStyle='#fff1d68a';mineral(paint,x,bend(x)-1.8,2,2.0);
    }
    for(let i=0;i<35;i++){
      const x=brush()*512,h=brush()*brush()*120+4;
      paint.fillStyle=i%5?'#513c431a':'#38344429';
      for(let j=0;j<h;j+=4)mineral(paint,x+sin(j*.18+x),bend(x)+j,1+9*(1-j/h),4);
    }
  }
  // Fine cross-bedding between the broad seams. Keep the eroded ends
  // staggered and wrap each sunlit lip and its shadow across the tile.
  let seamSeed=783;
  const seam=()=> (seamSeed=seamSeed*16807%2147483647)/2147483647;
  for(let i=0;i<115;i++){
    const x=seam()*512,y=seam()*512,span=14+seam()*83;
    const slope=(seam()-.5)*.26;
    for(let j=0;j<4;j++){
      const start=seam()*span*.3,end=span-seam()*span*.25;
      for(let u=start;u<end;u+=2){
        const v=y+j*1.7+slope*u+1.6*sin(u*.064+i);
        paint.fillStyle='#85442936';mineral(paint,x+u,v,2,.85);
        paint.fillStyle='#fff2c469';mineral(paint,x+u,v-.65,2,.65);
      }
    }
  }
  // Dedicated atmospheric strata texture for distant Monument Valley mesas & spires:
  // pale limestone and blue-grey dust soften the horizon without tinting the lake.
  const farStrata=texture(512,512,c=>{
    c.fillStyle='#faf9f8';mineral(c,0,0,512,512);
    for(let y=0;y<512;y+=12){
      c.fillStyle=['#8793a024','#ddc3af24','#908d9320','#e8d7c428','#7a859524'][Math.floor(brush()*5)];
      mineral(c,0,y,512,5+brush()*13);
    }
    for(let i=0;i<2400;i++){
      c.fillStyle=brush()<.46?'#f0ccb438':'#69798814';
      mineral(c,brush()*560-48,brush()*512,brush()*140,2+brush()*5);
    }
    // Crisp sunlit sandstone ledges paired with cool plum-violet overhang shadows.
    for(let y=10;y<512;y+=24+brush()*40){
      c.fillStyle='#7077891d';mineral(c,0,y,512,2.5+brush()*3.5);
      c.fillStyle='#f7d8be88';mineral(c,0,y-2.5,512,2.2);
    }
    // Vertical fluted erosion gullies in cool dusty violet-umber.
    for(let i=0;i<85;i++){
      const x=brush()*512,y=brush()*512,h=28+brush()*110;
      c.fillStyle='#62677518';
      for(let j=0;j<h;j+=4)mineral(c,x+sin(j*.12),y+j,2+6*(1-j/h),4);
    }
  });
  // Weathered monumental formwork concrete for dam, tunnel portals and bridge piers.
  const concreteTex=texture(768,768,c=>{
    c.scale(1.5,1.5);
    c.fillStyle='#f9f6ef';mineral(c,0,0,512,512);
    for(let i=0;i<9000;i++){
      c.fillStyle=brush()<.5?'#6a635920':'#f0ece226';
      mineral(c,brush()*512,brush()*512,1+brush()*3,1+brush()*3);
    }
    // Horizontal formwork pour lifts and tie-rod recesses.
    for(let y=0;y<512;y+=32){
      c.fillStyle='#6d665c44';mineral(c,0,y,512,2);
      c.fillStyle='#ece6da40';mineral(c,0,y+2,512,1.5);
      for(let x=16;x<512;x+=64){
        c.fillStyle='#59524978';mineral(c,x,y+14,3,3);
        c.fillStyle='#fffcf0ca';mineral(c,x,y+17,3,.8);
        // Bleached pour joints with occasional rust below a tie hole.
        if(seam()<.25){
          c.fillStyle='#99542547';mineral(c,x+.5,y+17,1,4+seam()*12);
          c.fillStyle='#9d5d362b';mineral(c,x-1,y+16,4,2+seam()*5);
        }
        const joint=x-16+(y%64?32:0);
        c.fillStyle='#76685237';mineral(c,joint,y+2,.8,30);
        c.fillStyle='#fffdf09e';mineral(c,joint+1,y+2,.8,30);
      }
    }
    // Subtle vertical rain & mineral weathering streaks.
    for(let i=0;i<70;i++){
      const x=brush()*512,y=brush()*512,h=30+brush()*160;
      c.fillStyle=i%3?'#6b635810':'#4c463f16';
      mineral(c,x,y,2+brush()*6,h);
    }
  });
  const skyline=new Surface();
  const beds=[0xad5644,0xf1af84,0xd47c57,0x955044,0xf2ba92,0xdc8a5d,0xf0a873,0xb75940,0xf4d3ad];
  const farBeds=[0x9293a0,0xc8aca0,0xbe998a,0x998789,0xd5b39c,0xc39986,0xd8b59c,0xaa8d85,0xead1b4];
  const valleyBeds=[0xc37558,0xeea778,0xd68462,0x994d40,0xf2be91,0xc97753,0xec9a69,0xb85c45,0xf3c897];
  const skyBounce=new T.Color(0x59617a);
  function mesa(x:number,z:number,rx:number,rz:number,top:number,base=-16,n=12) {
    const phase=rand()*6, ring=Array.from({length:n},()=>.86+rand()*.19);
    // Choose a whole number of repeats so the closing seam also matches.
    const repeats=Math.max(1,Math.round(2*PI*.78*Math.sqrt((rx*rx+rz*rz)/2)/32));
    const far=rx>155&&rz>155, face=far?skyline:rock;
    // Harmonized terracotta backdrop along the floodplain behind the mine and train.
    const valley=z>520&&x<0;
    const weather=(rx===rz&&top>95&&!valley)||far;
    // Alternate steep spires, stepped Monument Valley buttes and broad mesas
    // while keeping all geometry strictly inside the reserved footprint.
    const taper=far?.08+.16*Math.abs(sin(phase*2.7)):weather?.15+.13*sin(phase*3):0;
    let last:Point[]=[];
    // Broader crowns and a recessed seam beneath the rim. Vary the
    // bedding by formation so neighbouring cliffs do not line up in stripes.
    const bench=.04*sin(phase*3), crown=.04*cos(phase*2);
    const dust=new T.Color(far?0xc6b3a9:valley?0xd99773:0xe1a27c);
    const layers=[[0,1,.84],[.16+bench,.9,.98],[.24+bench,.83,.92],[.56+crown,.8,1.04],
      [.61+crown,.74,.82],[.66+crown,.79,1.06],[.85,.74,1.02],[.90,.68,.85],[.965,.7,1.04],[1,.65,1.08]];
    for(const [level,[v,r,shade]] of layers.entries()) {
      const row=ring.map((scale,j)=>{
        const a=phase+2*PI*j/n;
        const cut=weather?Math.max(0,cos((far?4:5)*a+phase))**6*(far?.19:.16):0;
        const fissure=weather?Math.pow(Math.max(0,cos(3*a+phase*2)),8):0;
        const radius=Math.max(.16,(r-v*(taper+cut+.095*fissure))*scale*(.97+.06*rand()));
        return new V(x+rx*radius*cos(a),base+(top-base)*(v+(v===1?.004:.015)*sin(3*a+phase)),z+rz*radius*sin(a));
      });
      for(let i=0;i<n;i++){
        const k=(i+1)%n;
        if(last.length){
          const colour=far?farBeds[level-1]:valley?valleyBeds[level-1]:beds[level-1];
          // Mix in reflected skylight in the cuts. Keep the racing props
          // and water on their original materials and lighting.
          const seam=Math.pow(Math.max(0,cos(3*(phase+2*PI*(i+.5)/n)+phase*2)),6);
          const light=.86+rand()*.22;
          const wear=.16+.26*(.5+.5*sin(phase*3+level*2+i*.48));
          const tint=new T.Color(colour).lerp(dust,wear).lerp(skyBounce,far?.09:.16*seam);
          face.bed(last[i],row[i],row[k],last[k],tint.getHex(),
            far?.88+.12*shade:shade*light*(1-.21*seam),phase+i*repeats/n,phase+(i+1)*repeats/n);
        }
        if(level===0 && base>0)face.quad(row[k],new V(x,base,z),new V(x,base,z),row[i],0x734742,.78);
        if(v===1)face.quad(row[i],new V(x,top,z),new V(x,top,z),row[k],far?0xdec5ae:valley?0xd59c74:0xe4b486,1.04);
      }
      last=row;
    }
  }
  // The enclosing plateau breaks into smaller stacks nearer the racing line.
  for(let i=0;i<44;i++){
    const a=i*2*PI/44;
    mesa(148+910*cos(a),220+990*sin(a),200+rand()*185,210+rand()*140,176+rand()*163);
  }
  // Limit distance haze so the outer rim stays visible behind the nearer cliffs.
  const skylineMesh=skyline.mesh(root,farStrata);
  skylineMesh.name='Redrock skyline';
  skylineMesh.material.customProgramCacheKey=()=>'ridge-horizon';
  skylineMesh.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>', `
      #ifdef USE_FOG
        float dust=.16+.37*smoothstep(250.,1140.,vFogDepth);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,dust);
      #endif
    `);
  };
  skylineMesh.receiveShadow=true;
  for(let i=0;i<155;i++){
    const x=rand()*1540-620,z=rand()*1660-610;
    if(x>525 && z>60 && z<440)continue;
    const r=Math.min(128, ...track.samples.filter((_,j)=>j%10===0).map(f=>Math.hypot(x-f.pos.x,z-f.pos.z)))-41;
    if(r>18){
      const h=35+rand()*190;
      // Leave a clear cut for the high line, motor court and mining settlement.
      const rail=x>155 && x<915 && Math.abs(z-384)<r+4;
      const town=x<0 && x>-215 && z>740 && z<852;
      const yard=x+r>446 && x-r<527 && z+r>73 && z-r<149;
      const motel=x>65 && x<260 && z< -362 && z> -460;
      // Grow the skyline above its existing ledge. Preserve the cuts
      // around trackside buildings, railways and the starting marquee.
      const rim=x<190&&z<315;
      const rise=rim?1:1.3+.16*Math.abs(sin(x*.05));
      mesa(x,z,r,r,Math.min(h*rise,yard?65:rail?117:town?12:motel?137:282));
    }
  }
  for(const [x,z,r,h] of [[170,478,68,263],[100,535,46,229],[-98,390,74,287],[-160,370,43,246],
    [-100,125,53,167],[235,242,70,195],[366,116,73,133],[703,495,112,191],[775,85,114,156],
    [-295,719,47,127],[-132,687,18,60],[469,748,69,130],[81,-103,30,205]])
    mesa(x,z,r,r,h);
  // Broad sandstone escarpments between the isolated buttes. Each rim has
  // a continuous bedding plane and deep vertical joints. All faces share
  // the terrain material and its world-space texture scale.
  function bluff(x:number,z:number,length:number,depth:number,angle:number,top:number,relief:number){
    const count=Math.ceil(length/9),phase=x*.017+z*.03;
    const point=(u:number,v:number,y:number)=>new V(x+u*cos(angle)-v*sin(angle),y,z+u*sin(angle)+v*cos(angle));
    const layers=[
      [-1,1,0x9b654f],[0,.87,0xbf795c],[.18,.7,0xdda077],[.26,.68,0xc68769],
      [.76,.61,0xc77f60],[.82,.55,0x995d50],[.87,.59,0xd79978],[1,.51,0xe5b48b]
    ];
    let last:Point[][]=[];
    for(let i=0;i<=count;i++){
      const t=i/count,u=length*(t-.5);
      const end=1-Math.pow(2*t-1,8);
      const crack=Math.pow(Math.max(0,cos(i*1.69+phase)),5);
      const rim=top+3.6*sin(i*.47+phase)+1.7*sin(i*1.14)-crack*4;
      const column=[-1,1].map(side=>layers.map(([h,w])=>{
        const notch=.095*sin(i*.62+phase*side)+.045*cos(i*1.32)-crack*.24;
        const offset=(w+notch)*depth*(.36+.64*end);
        const y=h<0?-16:rim-relief*(1-h)+1.6*sin(i*.29+h*4);
        return point(u*(.93+.07*w),side*offset,y);
      }));
      if(i){
        for(const side of [0,1])for(let j=1;j<layers.length;j++){
          const a=last[side],b=column[side];
          const light=.95+.065*sin(i*.79+phase+j*.3)-crack*.23;
          rock.bed(a[j-1],a[j],b[j],b[j-1],layers[j][2],light,(u-length/count)/32,u/32);
        }
        const topIndex=layers.length-1;
        rock.quad(last[0][topIndex],last[1][topIndex],column[1][topIndex],column[0][topIndex],0xe2ba91);
      }
      if(i===0||i===count)for(let j=1;j<layers.length;j++)
        rock.quad(column[0][j-1],column[0][j],column[1][j],column[1][j-1],layers[j][2],.87);
      last=column;
    }
  }
  bluff(465,-274,308,69,.76,192,104);  // outer wall of the plunge
  bluff(843,232,462,105,1.5,162,89);   // far reservoir shore
  bluff(610,120,50,13,.01,78,13);      // seal the near reservoir bank against the dam approach
  bluff(-367,747,281,73,1.39,117,94);  // gorge hairpin
  bluff(117,934,492,96,-.025,144,107); // behind the return climb
  bluff(-429,365,322,69,1.49,215,94);  // outside of the esses
  // Desert canyon floodplain cut by the tailrace. Grade down to water below the
  // spillway and follow the river under the middle of the steel truss.
  const channel=new T.CatmullRomCurve3([
    new V(475,0,210),new V(451,0,341),new V(390,0,505),
    new V(193,0,584),new V(137,0,670),new V(176,0,890),new V(-60,0,1320)
  ]).getPoints(90);
  // The inlet below the start grid winds between the mesa feet, joining
  // the tailrace upstream of the truss. Carve the existing floodplain so
  // the shoreline follows the rock, with no second overlapping water sheet.
  const inlet=new T.CatmullRomCurve3([
    new V(-12,0,414),new V(-8,0,340),new V(33,0,280),new V(136,0,258),
    new V(206,0,307),new V(298,0,341),new V(360,0,427),new V(390,0,505)
  ]).getPoints(60);
  function floodplain(x:number,z:number){
    let distance=Math.min(...channel.map(p=>(p.x-x)**2+(p.z-z)**2))**.5;
    if(x>=-140 && x<=500 && z>=120 && z<=620){
      const d=Math.sqrt(Math.min(...inlet.map(p=>(p.x-x)**2+(p.z-z)**2)));
      const width=54+24*Math.exp(-((x*x+(z-306)**2)/15500))+6*sin(x*.056+z*.022);
      distance=Math.min(distance,d+48-width);
    }
    const noise=sin(x*.063)*cos(z*.076)+.6*sin(z*.18+x*.067);
    return {p:new V(x,Math.min(8, (distance-48)*.21)+2*noise,z),distance,noise};
  }
  // Tint the shallows at the existing terrain vertices. All depths share
  // the river's UVs, moving highlights, material and single draw call.
  const sheet=(x:number,z:number,u:number,v:number)=>{
    water.quad(new V(x,0,z),new V(x,0,v),new V(u,0,v),new V(u,0,z),0x097b93);
  };
  sheet(-1400,-1300,1700,120);
  sheet(-1400,620,1700,1700);
  sheet(-1400,120,-140,620);
  sheet(500,120,1700,620);
  const deep=new T.Color(0x0dd2b2),shallow=new T.Color(0x62ffcc),river=new T.Color(0x097b93);
  const waterStart=water.xyz.length/3, stride=33;
  let previous:{p:Point,distance:number,noise:number}[]=[];
  for(let z=-700;z<=1300;z+=20){
    const row=Array.from({length:92},(_,i)=>floodplain(-780+i*20,z));
    // Reuse the sampled heights and share the inlet vertices between cells.
    if(z>=120 && z<=620)for(const {p} of row){
      if(p.x < -140 || p.x>500)continue;
      const k=water.xyz.length/3;
      water.xyz.push(p.x,0,z);
      // Finer wind ripples in the sheltered arm of the river.
      water.uv.push(p.x/12,z/14);
      const tint=deep.clone().lerp(shallow,T.MathUtils.smoothstep(p.y,-11,2))
        .lerp(river,T.MathUtils.smoothstep(p.x,320,420));
      water.rgb.push(tint.r,tint.g,tint.b);
      if(k>=waterStart+stride && p.x>-140)
        water.index.push(k-stride-1,k-1,k,k-stride-1,k,k-stride);
    }
    if(previous.length)for(let i=1;i<row.length;i++){
      const {p,distance,noise}=row[i];
      // Darkened wet-rock waterline transitioning to warm Monument Valley terracotta, ochre & dry sage scrub.
      const ground=p.y<1.8||distance<52?0x534047:distance<64?0x795b51:distance<80?0xb57d60:
        noise>.52?0xa79977:noise<-.42?0xbe7656:0xd59a71;
      rock.quad(previous[i-1].p,row[i-1].p,row[i].p,previous[i].p,ground,.94+.14*sin(i*.4+z*.02));
    }
    previous=row;
  }
  // Rock shoulders close both edges of the high water behind the dam.
  for(const z of [92,462])for(let x=695;x<=1280;x+=102)
    mesa(x,z,111,85,105+rand()*74);
  // Desert flora: golden-tan bunchgrass, dusty grey-green sagebrush, yucca/agave
  // rosettes, deeply pleated sun-bleached saguaros, and faceted sandstone boulders.
  function agave(p:Point,size:number){
    const tones=[0x477765,0x648a61,0x96aa65,0xc1c979];
    for(let i=0;i<10;i++){
      const tier=i<5?1:.62;
      const a=i*2.39996,dx=cos(a),dz=sin(a),r=size*tier*(.42+.78*brush()),h=size*tier*(.48+.72*brush());
      const centre=move(p,dx*r*.4,h*.55,dz*r*.4),tip=move(p,dx*r,h*.85,dz*r);
      vegetation.quad(p,move(centre,-dz*.15*tier,0,dx*.15*tier),tip,move(centre,dz*.15*tier,0,-dx*.15*tier),
        tones[i%4]);
    }
  }
  function yucca(p:Point,size:number){
    const tones=[0x6f7a52,0x838a5e,0x5c6745,0x94966a];
    for(let i=0;i<12;i++){
      const a=i*2.39996+brush()*.25,dx=cos(a),dz=sin(a);
      const r=size*(.55+.65*brush()),h=size*(.45+.85*brush());
      const mid=move(p,dx*r*.45,h*.52,dz*r*.45),tip=move(p,dx*r,h,dz*r);
      const w=size*.085;
      vegetation.quad(p,move(mid,-dz*w,.04,dx*w),tip,move(mid,dz*w,-.03,-dx*w),tones[i%4],.92+.18*brush());
    }
  }
  function bunchgrass(p:Point,size:number){
    const tones=[0xc9a86a,0xb89658,0xd6ba7c,0xa18049];
    for(let i=0;i<8;i++){
      const a=i*2.39996+brush()*.7,dx=cos(a),dz=sin(a);
      const r=size*(.48+.72*brush()),h=size*(.38+.62*brush());
      const rootPt=move(p,dx*.09,0,dz*.09);
      const mid=move(p,dx*r*.5,h*.72,dz*r*.5);
      const tip=move(p,dx*r,h*.95,dz*r);
      const w=size*(.13+.09*brush());
      vegetation.quad(rootPt,move(mid,-dz*w,.03,dx*w),tip,move(mid,dz*w,-.02,-dx*w),tones[i%4],.92+.2*brush());
    }
  }
  function sagebrush(p:Point,size:number){
    const tones=[0x678452,0x93ac60,0x476b50,0xbfc477];
    for(let i=0;i<9;i++){
      const a=i*2.39996+brush()*.6,dx=cos(a),dz=sin(a);
      const r=size*(.45+.75*brush()),h=size*(.38+.65*brush());
      const rootPt=move(p,dx*.12,0,dz*.12);
      const mid=move(p,dx*r*.55,h*.65,dz*r*.55);
      const tip=move(p,dx*r,h,dz*r);
      const w=size*(.18+.12*brush());
      vegetation.quad(rootPt,move(mid,-dz*w,.06,dx*w),tip,move(mid,dz*w,-.04,-dx*w),tones[i%4],.9+.2*brush());
    }
  }
  function boulder(p:Point,r:number){
    const n=6,phase=brush()*6,h=r*(.55+.5*brush());
    const tones=[0xad6149,0xc97e58,0x904d40];
    const baseRing=Array.from({length:n},(_,i)=>{
      const a=phase+2*PI*i/n,rad=r*(.75+.35*brush());
      return move(p,rad*cos(a),-.74-r*.72,rad*sin(a));
    });
    const topRing=baseRing.map((_,i)=>{
      const a=phase+2*PI*i/n+.25,rad=r*(.42+.28*brush());
      return move(p,rad*cos(a),h*(.78+.28*brush()),rad*sin(a));
    });
    const peak=move(p,r*.12*cos(phase),h*1.12,r*.12*sin(phase));
    for(let i=0;i<n;i++){
      const k=(i+1)%n;
      berm.quad(baseRing[i],topRing[i],topRing[k],baseRing[k],tones[i%3],.88+.24*brush());
      berm.quad(topRing[i],peak,peak,topRing[k],0xd79970,.98);
    }
  }
  function saguaro(p:Point,h:number,rot:number){
    // Sun-bleached olive-sage, deeply pleated 12-rib saguaro with dark vertical rib AO.
    const ribs=12;
    const tube=(pts:Point[],radii:number[])=>{
      const rings=pts.map((pt,idx)=>{
        const dir=idx<pts.length-1?pts[idx+1].clone().sub(pt):pt.clone().sub(pts[idx-1]);
        dir.normalize();
        const rx=(Math.abs(dir.y)>.98?new V(1,0,0):up).clone().cross(dir).normalize();
        const ry=dir.clone().cross(rx).normalize();
        const rad=radii[idx];
        return Array.from({length:ribs},(_,j)=>{
          const a=rot+2*PI*j/ribs;
          const flute=rad*(j%2?1.13:.79);
          return pt.clone().addScaledVector(rx,flute*cos(a)).addScaledVector(ry,flute*sin(a));
        });
      });
      for(let i=0;i<rings.length-1;i++){
        for(let j=0;j<ribs;j++){
          const k=(j+1)%ribs;
          vegetation.quad(rings[i][j],rings[i+1][j],rings[i+1][k],rings[i][k],
            j%2?0x92a75f:0x41684b,.88+.18*(i/rings.length));
        }
      }
      const cap=pts[pts.length-1];
      const tipDir=cap.clone().sub(pts[pts.length-2]).normalize();
      const dome=cap.clone().addScaledVector(tipDir,radii[radii.length-1]*.7);
      const top=rings[rings.length-1];
      for(let j=0;j<ribs;j++){
        const k=(j+1)%ribs;
        vegetation.quad(top[j],dome,dome,top[k],j%2?0xaebe76:0x57774b,1.02);
      }
    };
    const r0=.24+h*.014;
    const leanX=(brush()-.5)*h*.055, leanZ=(brush()-.5)*h*.055;
    tube([p,move(p,leanX*.2,h*.2,leanZ*.2),move(p,leanX*.6,h*.64,leanZ*.6),
      move(p,leanX*.9,h*.91,leanZ*.9),move(p,leanX,h,leanZ)],
      [r0*.84,r0*1.04,r0*.95,r0*.78,r0*.42]);
    // Varied arm counts (0, 1, 2, 3) with strongly asymmetric heights & organic elbow sweeps.
    const arms=h<4.2?Math.floor(brush()*2):Math.floor(brush()*4);
    for(let i=0;i<arms;i++){
      const a=rot+i*(PI*.78+brush()*.65)+brush()*.4;
      const dx=cos(a),dz=sin(a);
      const startY=h*(.22+i*.14+brush()*.18);
      const reach=.58+brush()*.52;
      const armH=h*(.16+brush()*.32);
      const ar=r0*(.62+brush()*.12);
      const fx=leanX*(startY/h), fz=leanZ*(startY/h);
      const b0=move(p,fx+dx*r0*.45,startY,fz+dz*r0*.45);
      const b1=move(p,fx+dx*reach*.74,startY+.04,fz+dz*reach*.74);
      const b2=move(p,fx+dx*reach,startY+.42,fz+dz*reach);
      const b3=move(p,fx+dx*reach*1.03,startY+.42+armH*.82,fz+dz*reach*1.03);
      const b4=move(p,fx+dx*reach*1.02,startY+.42+armH,fz+dz*reach*1.02);
      tube([b0,b1,b2,b3,b4],[ar*.84,ar*.96,ar*.92,ar*.78,ar*.42]);
    }
  }
  // Place roots on the same two triangles as Surface.quad, including on
  // steep banks. Interpolating the centreline misses the outside of bends.
  function planted(a:Point,b:Point,c:Point,d:Point,u:number,v:number){
    const p=u>=v ? a.clone().multiplyScalar(1-u).addScaledVector(b,u-v).addScaledVector(c,v)
      : a.clone().multiplyScalar(1-v).addScaledVector(c,u).addScaledVector(d,v-u);
    p.y-=.12;
    return p;
  }
  const unit=track.course.metresPerUnit ?? 1;
  const board100=2180,board200=board100-100/unit,board50=board100+50/unit;
  // The river-fed strip of green separates the hairpin from the red cliffs.
  for(const side of [-1,1]){
    const start=side>0?2120:2135,end=side>0?2410:2680;
    const bank=(d:number,u:number,h:number)=>{
      const marker=side>0&&d>=2243?Math.abs((d-2250)-18*Math.round((d-2250)/18)):
        Math.min(Math.abs(d-board100),Math.abs(d-board50));
      const height=Math.min(1,(d-start)/16,(end-d)/16,.28+.12*marker);
      const crown=1.08+.28*cos(d*.31)+.18*sin(d*.63)+.22*sin(d*.074);
      return W(d,side*(16.55+u),height*h*crown-.56);
    };
    for(let d=start;d<end;d+=2.5){
      const shade=cos(d*.23+side)+sin(d*.32);
      const next=d+2.5;
      for(const [a,b,h,k,c] of [[0,.85,0,.72,0x51794b],[.85,1.8,.72,1.08,0x96af5b],
          [1.8,3.05,1.08,.64,0x86a653],[3.05,3.9,.64,-.62,0x547148]])
        berm.quad(bank(d,a,h),bank(next,a,h),bank(next,b,k),bank(d,b,k),c,.98+.12*shade);
      // Tie the verge into the shoulder even when the outside edge of
      // the hairpin narrows to less than the width of the planting strip.
      const inside=bank(d,0,0),ahead=bank(next,0,0);
      berm.quad(inside,ahead,ahead.clone().setY(-12),inside.clone().setY(-12),0x995235);
      for(const at of [d,next])if(at===start||at===end){
        const a=bank(at,0,0),b=bank(at,3.9,-.62);
        berm.quad(a,b,b.clone().setY(-12),a.clone().setY(-12),0x995235);
      }
      // Close the back of the berm where it overhangs the narrow ledge.
      const outer=bank(d,3.9,-.62),far=bank(next,3.9,-.62);
      berm.quad(outer,far,far.clone().setY(-12),outer.clone().setY(-12),0x995235);
      if(Math.floor(d)%5===0 && brush()<.78){
        const crest=(x:number)=>x<1.8
          ? planted(bank(d,.85,.72),bank(next,.85,.72),bank(next,1.8,1.08),bank(d,1.8,1.08),.45,(x-.85)/.95)
          : planted(bank(d,1.8,1.08),bank(next,1.8,1.08),bank(next,3.05,.64),bank(d,3.05,.64),.45,(x-1.8)/1.25);
        const pt=crest(1.1+brush()*1.6);
        if(brush()<.55)bunchgrass(pt,.62+brush()*.58);
        else sagebrush(pt,.65+brush()*.58);
        if(brush()<.42)boulder(crest(1.85+brush()*.44),.42+brush()*.42);
      }
    }
  }
  // Match the actual wall cap vertices, including the wrap at the grid.
  // A coarser strip here leaves slivers of daylight on the banked hairpin.
  for(const [i,f] of track.samples.entries()){
    const g=track.samples[(i+1)%track.samples.length];
    const corner=(frame:typeof f,side:number,h:number)=>frame.pos.clone()
      .addScaledVector(frame.right,side*track.wallAt(frame.s)).addScaledVector(frame.up,h)
      .addScaledVector(frame.right,side*.47);
    const a=corner(f,-1,-1.72),b=corner(g,-1,-1.72),c=corner(g,1,-1.72),d=corner(f,1,-1.72);
    civil.quad(a,b,c,d,0x7c8080);
    civil.quad(corner(f,-1,.84),corner(g,-1,.84),b,a,0xded6c7);
    civil.quad(corner(f,1,.84),corner(g,1,.84),c,d,0xded6c7);
  }
  const strataSteps=[[0,1,-1,-4,1.16],[1,0,-4,-6,.82],[0,4,-6,-30,1.02],
    [4,12,-30,-37,1.14],[12,15,-37,-175,.88]];
  const crossings=[[1100,1370],[1700,2120],[2870,3160]];
  const ends=new Set(crossings.flat());
  // Cross sections follow each deck individually, including both levels of the crossing.
  for(let s=0;s<track.totalLength;s+=5){
    const e=Math.min(track.totalLength,s+5);
    const crossing=crossings.findIndex(([a,b])=>s>=a&&s<b), span=crossing>0;
    // Keep the underside clear of the twisting banked ribbon, with concrete girder definition.
    if(span){
      for(const gx of [-11,-4,4,11])beam(W(s,gx,-2.18),W(e,gx,-2.18),.62,0x535e66,.92);
    }
    for(const side of [-1,1]){
      const edge=(d:number,x:number,y:number)=>W(d,x*side).addScaledVector(up,y);
      if(crossing>=0){
        // Embed the outer flange into the banked slab.
        const flange=(d:number)=>W(d,side*16,-1.65);
        civil.quad(flange(s),flange(e),W(e,side*12,-3),W(s,side*12,-3),0x5a646b);
        const rail=(d:number,h:number)=>W(d,side*15.91,h);
        if(s%10===0)beam(rail(s,.76),rail(s,1.8),.17,steel);
        if(ends.has(e))beam(rail(e,.76),rail(e,1.8),.17,steel);
        for(const h of [1.18,1.78])beam(rail(s,h),rail(e,h),.096,steel);
        continue;
      }
      // The campsite is level even when the road is banked. End the
      // shoulder at its rocky lip so it cannot bury the spectators.
      const ledge=(d:number)=> (camps.some(([bank,at])=>side===bank&&Math.abs(d-at)<=30)?18:
        side>0 && d>=2110 && d<2610 ? 18 :
        side<0 && d>=2715 && d<=2800 ? 18 : d<158||d>4410?45:24+4*sin(d*.062+side)+1.7*sin(d*.175));
      const cliff=(d:number,x:number,h:number)=>edge(d,ledge(d)+x,h);
      const a=edge(s,15,-.4),b=edge(e,15,-.4),c=cliff(e,0,-1),d=cliff(s,0,-1);
      // Continue the shoulder to the back of the tapered parapet.
      if(track.insetAt(s)||track.insetAt(e))
        rock.quad(edge(s,15-track.insetAt(s),-.4),edge(e,15-track.insetAt(e),-.4),b,a,0xd39671);
      rock.quad(a,b,c,d,0xd39671);
      const plant=(along:number,x:number,margin=.65)=>{
        const u=T.MathUtils.clamp(along/5,.02,.98);
        const width=Math.min(ledge(s),ledge(e))-15;
        return planted(a,b,c,d,u,Math.min(x-15,width-margin)/width);
      };
      for(const [a,b,h,k,c] of strataSteps)
        rock.quad(cliff(s,a,h),cliff(e,a,h),cliff(e,b,k),cliff(s,b,k),stone,c);
      // Turn the exposed strata across the cut at each abutment.
      for(const at of [s,e])if(ends.has(at)){
        const inner=(depth:number)=>edge(at,15,depth);
        rock.quad(inner(-.4),cliff(at,0,-1),cliff(at,1,-4),inner(-4),stone,1.16);
        for(const [x,z,h,k,tint] of strataSteps.slice(1))
          rock.quad(inner(h),cliff(at,x,h),cliff(at,z,k),inner(k),stone,tint);
        if(side===1)rock.quad(edge(at,-15,-.4),inner(-.4),inner(-175),edge(at,-15,-175),stone);
      }
      if(s>180&&s<4380){
        const clear=(s>=1335&&s<=1540)||(s>=2070&&s<=2260)||
          (s>=2420&&s<=2580&&side>0)||(s<=500&&side<0)||
          camps.some(([,c])=>Math.abs(c-s)<34);
        if(clear)continue;
        // Dense Monument Valley desert floor groundcover along shoulders & cliff bases.
        const shoulder=plant(brush()*3.5,18.2+brush()*2.8);
        if(brush()<.78)bunchgrass(shoulder,.72+brush()*.72);
        if(brush()<.55)sagebrush(plant(brush()*3.8,19.1+brush()*3.2),.78+brush()*.78);
        if(brush()<.36){
          const t=brush()*3.2,x=19.4+brush()*3.0;
          const size=brush();
          const r=Math.min(.55+1.58*size,(Math.min(ledge(s),ledge(e))-16.4)*.4);
          boulder(plant(Math.min(5-r,Math.max(r,t)),x,1.25*r),r);
        }
        if(s%15===0){
          const p=plant(1,18.8+brush()*2.2,1.1);
          if(brush()<.36){
            saguaro(p,2.8+brush()*5.2,brush()*PI*2);
          } else if(brush()<.72){
            yucca(p,.85+brush()*.75);
          } else {
            agave(p,.82+brush()*.72);
          }
          for(const j of [-1,1])if(brush()<.72)bunchgrass(plant(2.5+j*(.7+brush()*1.5),18.4+brush()*1.8),.65+brush()*.62);
        }
      }
    }
  }
  flush();
  // Level campsite cores with scalloped rims. Sample the same bends as the
  // parked vehicles and roll the rim down into the road cut and canyon floor.
  for(const [side,s] of camps){
    const y=W(s,side*34,-1).y;
    const ledge=(a:number,b:number,drop=0)=>W(s+a,side*b).setY(y-drop);
    const rim:{a:number,b:number,da:number,db:number}[]=[];
    const rows=Array.from({length:21},(_,i)=>{
      const end=Math.pow(Math.abs(i-10)/10,6);
      const near=17.3+.42*sin(i*1.6+s)+2.3*end;
      const far=49+1.4*sin(i*.84+s)+.75*cos(i*2)-6*end;
      return Array.from({length:9},(_,j)=>{
        const t=j/8;
        const a=3*i-30+(i-10)*end*.1*sin(PI*t)*(4+1.6*sin(j*2+s+i));
        return {a,b:near+t*(far-near),da:(i-10)*end*.1,db:(j-4)/4};
      });
    });
    for(let i=0;i<20;i++)for(let j=0;j<8;j++){
      const at=(u:number,v:number)=>ledge(rows[u][v].a,rows[u][v].b);
      rock.quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),0xe4ae7e,.96+.035*sin(i+j+s));
    }
    rim.push(...rows.map(row=>row[0]),...rows[20].slice(1,8),
      ...rows.map(row=>row[8]).reverse(),...rows[0].slice(1,8).reverse());
    let upper=rim.map(({a,b})=>ledge(a,b));
    // Thin capstone, shadowed seam, broken bluff and flaring talus.
    for(const [depth,width,tint] of [[.85,.65,0xe2a376],[1.3,.35,0x9b5541],
      [3.9,1.8,0xc17a58],[5,3.6,0xde966a],[6,3.25,0xa9614a],
      [15,5.4,0xca805d],[32,10,0xb76b50],[175,14,0xa6604a]]){
      const lower=rim.map(({a,b,da,db},i)=>{
        const spread=width*(1+.28*sin(i*1.74+s)+.17*cos(i*.64+depth));
        return ledge(a+da*spread,Math.max(16.55,b+db*spread),
          depth*(1+.12*sin(i*.67+s)+.055*cos(i*2+depth)));
      });
      upper.forEach((p,i)=>{
        const k=(i+1)%rim.length;
        rock.quad(p,upper[k],lower[k],lower[i],tint,.93+.12*sin(i*2.18+s+depth*.17));
      });
      upper=lower;
    }
    for(const [a,b,r] of [[-26,43,2],[-24,45,1.25],[-4,45,2.6],[14,45,2.1],
      [26,43,2.2],[28,23,1.2],[-28,25,1.35]])boulder(ledge(a,b),r);
    for(const [a,b] of [[-25,41],[-14,44],[6,44],[24,41],[25,26],[-26,29]])
      sagebrush(ledge(a,b),1.2);
  }
  vegetation.emit(root,'Ridge vegetation');
  const ridge=berm.mesh(root,strata);
  ridge.name='Ridge berm and boulders';
  trimScenery(ridge,480);
  // Reservoir, buttressed dam, spill chutes, plunge pool and canyon river tailrace.
  // Deep canyon-wall river shading + crisp white shoreline foam ribbons along both banks.
  for(let i=0;i<channel.length-1;i++){
    const a=channel[i],b=channel[i+1];
    const dir=b.clone().sub(a).normalize();
    const right=new V(-dir.z,0,dir.x);
    const pt=(p:Point,u:number,y:number)=>p.clone().addScaledVector(right,u).setY(y);
    water.quad(pt(a,-46,.05),pt(b,-46,.05),pt(b,-24,.07),pt(a,-24,.07),0x09687d);
    water.quad(pt(a,-24,.07),pt(b,-24,.07),pt(b,24,.07),pt(a,24,.07),0x149ca8);
    water.quad(pt(a,24,.07),pt(b,24,.07),pt(b,46,.05),pt(a,46,.05),0x09687d);
    // Crisp white shoreline foam ribbons hugging the canyon riverbanks.
    falls.quad(pt(a,-45,.11),pt(b,-45,.11),pt(b,-40.5,.10),pt(a,-40.5,.10),0xe6fbff,.92);
    falls.quad(pt(a,40.5,.10),pt(b,40.5,.10),pt(b,45,.11),pt(a,45,.11),0xe6fbff,.92);
  }
  for(let s=1090;s<1380;s+=5){
    const lip=(d:number,x:number,h:number)=>W(d,x).setY(h);
    const pool=(d:number)=>new V(1290,71,120+(d-1090)*1.08);
    const poolEdge=(d:number)=>lip(d,-14,71).lerp(pool(d),.048);
    const foamEdge=(d:number)=>lip(d,-14,71.08).lerp(pool(d),.014);
    water.quad(lip(s,-14,71),lip(s+5,-14,71),poolEdge(s+5),poolEdge(s),0x13caca);
    water.quad(poolEdge(s),poolEdge(s+5),pool(s+5),pool(s),0x0587aa);
    // Crisp white waterline foam ribbon hugging the upstream dam concrete & intake towers.
    falls.quad(lip(s,-14,71.09),lip(s+5,-14,71.09),foamEdge(s+5),foamEdge(s),0xeefcff,.96);
    const inSpill=s>=1150&&s<1325;
    for(const j of [-1,1]){
      const isButtress=s%25===0;
      const wet=j>0&&inSpill&&!isButtress;
      // Split dam face into upper dry weathered concrete and lower darkened wet concrete.
      const topC=isButtress?0xa69b8a:wet?0x938a7c:0xc4b8a5;
      const lowC=isButtress?0x766d61:wet?0x5c5750:0x7e766b;
      civil.quad(lip(s,j*15,75),lip(s+5,j*15,75),lip(s+5,j*27,36),lip(s,j*27,36),topC);
      civil.quad(lip(s,j*27,36),lip(s+5,j*27,36),lip(s+5,j*39,-3),lip(s,j*39,-3),lowC);
      if(isButtress){
        // Stepped concrete buttress piers & chamfered nosings framing each spillway bay.
        beam(lip(s,j*16.2,74.2),lip(s,j*40,-1),3.7,0xbcb19f);
        beam(lip(s,j*17.6,73.5),lip(s,j*41.5,-1),2.3,0x998f7f);
      }
    }
    if(inSpill&&s%25!==0){
      // Heavy steel radial spillway sluice gates & crest hoist frame above each chute.
      beam(lip(s,17.8,72.2),lip(s+5,17.8,72.2),1.5,0x2e3b45,2.8);
      beam(lip(s,18.2,73.8),lip(s+5,18.2,73.8),.46,0x6e7880,.46);
      for(let i=0;i<8;i++){
        const chute=(d:number,t:number)=>lip(d,17.2+26.5*t+19.5*t**5,71-70.2*t);
        const shade=i<2?.94:i>5?1.08:1;
        falls.quad(chute(s,i/8),chute(s+5,i/8),chute(s+5,(i+1)/8),chute(s,(i+1)/8),0xe8fdff,shade);
      }
      // Grounded turbulent whitewater plunge pool & foam apron at the base of the falls.
      falls.quad(lip(s,55,.22),lip(s+5,55,.22),lip(s+5,71,.16),lip(s,71,.16),0xf2ffff,1.06);
      falls.quad(lip(s,71,.16),lip(s+5,71,.16),lip(s+5,86,.10),lip(s,86,.10),0x9be2ec,.86);
      falls.quad(lip(s,58,.15),lip(s+5,58,.15),lip(s+5,66,3.8),lip(s,66,3.8),0xdffbff,.88);
    }
    if(s%50===0){
      const p=lip(s,-23,76);
      box(move(p,0,-7.6,0),7,26.8,7,0xb6aa98);
      box(move(p,0,6,0),8,2,8,0x194566);
      for(const k of [-1,1]){
        box(move(p,k*3.48,-1,0),1.2,12,8,ivory);
        box(move(p,0,-1,k*3.48),2.6,11,.45,0x6b6559);
        for(const j of [-3,0,3])box(move(p,k*4,6,j),.36,2,.3,ivory);
      }
      box(move(p,0,4.93,0),8.3,.32,8.3,0xd4502c);
      box(move(p,0,8,0),4.04,1.12,4.04,steel);
      box(move(p,0,8.72,0),5.5,.36,5.5,red);
      beam(move(p,0,9,0),move(p,0,11.4,0),.16,steel);
      box(move(p,0,11.6,0),.54,.54,.54,0xff3428);
      box(move(p,0,7.2,0),9,.6,9,ivory);
    }
  }
  // The crest hides its own downstream falls. Feed the lake through a bank
  // of radial gates below the high railway, visible across the water on entry.
  const wall=(x:number,y:number,z:number)=>new V(594+x,y,347+z-.21*x);
  const sill=(x:number,t:number)=>wall(x,113-42*t*t,-6-19*t-9*t**8);
  for(let bay=0;bay<=5;bay++){
    const x=bay*23;
    beam(wall(x,67,-1),wall(x,124,-1),5.7,0xcab89e,14);
    beam(wall(x,69,-23),wall(x,119,-7),4.2,0xaf9981,4);
    beam(wall(x,69,-25),wall(x,119,-9),1.6,ivory,1.6);
    box(wall(x,124,0),7,1.6,14,ivory);
    box(wall(x,126,0),5,2.5,7,steel);
    box(wall(x,127.6,0),6.2,.9,8,red);
    if(bay===0||bay===5){
      const dir=bay===0?-1:1;
      // Return the outer retaining walls into the rock beneath the railway.
      beam(wall(x,91,4),wall(x+dir*4,91,44),10,0xad927a,48);
      beam(wall(x,116,4),wall(x+dir*4,116,44),11,ivory,2);
    }
    if(bay===5)break;
    beam(wall(x,88,5),wall(x+23,88,5),19,0x887465,54);
    beam(wall(x,116,-3),wall(x+23,116,-3),6,0x244353,7);
    beam(wall(x,122,-3),wall(x+23,122,-3),8,ivory,2);
    beam(wall(x,120,-6),wall(x+23,120,-6),1.8,0xe69025,1);
    for(let i=0;i<8;i++)for(let k=0;k<6;k++){
      const l=x+1+k*3.5,r=l+3.5,a=i/8,b=(i+1)/8;
      const tint=i===0?0x10778b:i<3?0x15e5e8:i<6?0x68f2ff:0xeaffff;
      falls.quad(sill(l,a),sill(r,a),sill(r,b),sill(l,b),tint,.91+.14*sin(k*5+bay));
      // Keep the moving streaks continuous over the curved lip and apron.
      const u=falls.uv.length-8;
      falls.uv.splice(u,8,l/23,-a*2,r/23,-a*2,r/23,-b*2,l/23,-b*2);
    }
    for(let k=0;k<9;k++){
      const u=x+2.6*k;
      const spray=wall(u+1.8,73+2*sin(k*4+bay),-35);
      falls.quad(wall(u-1,71.2,-29),wall(u+3,71.2,-30),spray,wall(u,73,-35),0xf3ffff);
      falls.quad(wall(u,73,-35),spray,wall(u+3,71.1,-46-3*cos(k)),wall(u-1,71.1,-44),0xcaffff);
    }
  }
  // Organic deep canyon emerald-cobalt water texture with broad current swells (no pool-liner tiling).
  const ripple=texture(768,768,c=>{
    c.scale(1.5,1.5);
    c.fillStyle='#b6edff';c.fillRect(0,0,512,512);
    for(let i=0;i<650;i++){
      c.fillStyle=brush()<.52?'#12415442':'#38839638';
      c.fillRect(brush()*560-48,brush()*512,32+brush()*110,4+brush()*14);
    }
    for(let i=0;i<320;i++){
      c.fillStyle=brush()<.5?'#0e354736':'#7ec4d224';
      c.fillRect(brush()*540-28,brush()*512,18+brush()*64,2+brush()*6);
    }
    // Break the swells into short, scalloped wind streaks in the existing flow map.
    for(let i=0;i<640;i++){
      const x=seam()*512,y=seam()*512,length=5+seam()*19;
      for(let j=0;j<length;j+=2){
        const crest=y+1.6*sin(j*.21+i);
        c.fillStyle='#05586d40';mineral(c,x+j,crest,2,1.4);
        c.fillStyle='#ecffff94';mineral(c,x+j,crest-.7,2,.7);
      }
    }
  });
  const lake=water.mesh(root,ripple);lake.receiveShadow=true;lake.name='Redrock water';
  lake.material.customProgramCacheKey=()=>'ridge-water-v4';
  lake.material.onBeforeCompile=shader=>{
    shader.uniforms.flow=track.tide;
    shader.fragmentShader='uniform float flow;\n'+shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 uv=vMapUv;
      vec2 p1=uv*vec2(4.2,7.6)+vec2(flow*.18,flow*.42);
      vec2 p2=uv*vec2(9.3,16.7)+vec2(-flow*.26,flow*.64);
      float warp=sin(p1.x+cos(p1.y*.85))*.65+cos(p1.y*.9-sin(p1.x*.7))*.55;
      float swell=sin(p1.y+warp*1.4)+cos(p1.x*.8-warp*.9);
      float detail=sin(p2.x+warp*2.1+flow*.55)*cos(p2.y-warp*1.8+flow*.85);
      float crest=swell*.6+detail*.4;
      float fresnel=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.)*.65,2.8);
      vec3 deepTint=vec3(.04,.21,.29);
      vec3 skyReflect=vec3(.34,.64,.82);
      outgoingLight=mix(outgoingLight,deepTint,.28*(1.-fresnel)*(1.-smoothstep(-.9,.6,crest)));
      outgoingLight=mix(outgoingLight,skyReflect,.40*fresnel);
      outgoingLight+=vec3(.22,.44,.50)*smoothstep(.55,1.25,crest)*(.25+.75*fresnel);
      // Only the green-turquoise inlet has green above blue. Keep the
      // strong open-water reflections out of the sheltered narrows.
      float shelter=smoothstep(0.,.15,vColor.g-vColor.b);
      outgoingLight+=vec3(.82,.92,.96)*smoothstep(1.18,1.42,crest+detail*.35)*(.35+.65*fresnel)*(1.-.86*shelter);
      #include <opaque_fragment>`);
  };
  const foam=texture(256,256,c=>{
    c.fillStyle='#96e2f2';c.fillRect(0,0,256,256);
    for(let i=0;i<1200;i++){
      c.fillStyle=rand()<.42?'#2288a836':'#ffffffb8';
      c.fillRect(rand()*256,rand()*280-24,2+rand()*7,12+rand()*68);
    }
    for(let i=0;i<240;i++){
      c.fillStyle='#ffffffdd';
      c.fillRect(rand()*256,rand()*256,8+rand()*18,3+rand()*5);
    }
  });
  falls.mesh(root,foam).receiveShadow=true;
  // Rock-cut bore. Bold weathered concrete portals wrap the vault without intruding on the road.
  flush();
  const start=track.tunnelEntry,end=track.tunnelExit;
  const lights:typeof blocks=[];
  function lamp(a:Point,b:Point,w:number,h:number,colour:number){
    // The halo renderer measures the luminous bar along its local X axis.
    const x=b.clone().sub(a),length=x.length();
    x.normalize();
    const z=x.clone().cross(up).normalize();
    const y=z.clone().cross(x);
    lights.push({colour,matrix:new T.Matrix4().makeBasis(x,y,z)
      .scale(new V(length,h,w)).setPosition(a.clone().lerp(b,.5))});
  }
  // Warm lamp pools and cool reflected sky inside the bore. Precompute the
  // light at the panel joints so the wall wash follows the bend in mirror mode.
  const lining=new Surface();
  const panel=(a:Point,b:Point,c:Point,d:Point,i:number,edge:number,base:number)=>{
    const n=lining.rgb.length;
    lining.quad(a,b,c,d,base);
    for(let k=0;k<4;k++){
      const section=i+(k===1||k===2?1:0),angle=edge+(k>=2?1:0);
      const distance=Math.min(section,36-section);
      const sun=.9*Math.exp(-distance*.76);
      const wash=Math.exp(-((Math.abs(angle-6)-2)**2)*.72)
        *(.59+.41*cos(section*2*PI/3));
      const cove=Math.exp(-((Math.abs(angle-6)-5)**2)*1.5)*(.65+.35*cos(section*2*PI/3));
      const q=n+3*k;
      lining.rgb[q]+=.55*wash+sun*.51;
      lining.rgb[q+1]+=.21*wash+sun*.47+.078*cove;
      lining.rgb[q+2]+=.035*wash+sun*.43+.18*cove;
    }
  };
  for(let i=0;i<36;i++){
    const s=start+(end-start)*i/36,e=start+(end-start)*(i+1)/36;
    const vault=(d:number,j:number,r=17)=>W(d,r*cos(j*PI/12),j<0||j>12?-2:5+.66*r*sin(j*PI/12));
    for(let j=0;j<12;j++){
      panel(vault(s,j),vault(e,j),vault(e,j+1),vault(s,j+1),i,j,j%2?0x0d1d33:0x1a2a42);
      if(i%3===1){
        const crown=j>=2&&j<10, r=crown?16.31:16.76;
        beam(vault(s,j,r),vault(s,j+1,r),.79,0x142335,crown?1.12:.55);
        beam(vault(s-.4,j,r-.11),vault(s-.4,j+1,r-.11),.14,crown?0xac7654:0x63abc5,.29);
      }
      const shell=(d:number,k:number)=>vault(d,k,60+7*sin(k*4+d*.09)+5*cos(d*.19));
      rock.quad(shell(s,j),shell(s,j+1),shell(e,j+1),shell(e,j),stone);
      if(i===0||i===35){
        const d=i===0?s:e, out=i===0?-1.5:1.5;
        const face=(k:number,r:number,off=out)=>vault(d+off,k,r);
        // Sculpted weathered concrete portal arch ring projecting from the rock cut.
        civil.quad(face(j,17.1,out),face(j+1,17.1,out),face(j+1,20.3,out),face(j,20.3,out),0xc4b8a5,1.02);
        civil.quad(face(j,17.1,0),face(j+1,17.1,0),face(j+1,17.1,out),face(j,17.1,out),0x8f8678,.9);
        civil.quad(face(j,20.3,0),face(j+1,20.3,0),face(j+1,20.3,out),face(j,20.3,out),0xb1a694,.96);
        // Concrete headwall spandrel above the arch ring, framed by carved rock-cut shoulders.
        civil.quad(face(j,20.3,out*.55),face(j+1,20.3,out*.55),face(j+1,23.6,out*.55),face(j,23.6,out*.55),0xa99e8d,.95);
        for(const [a,b] of [[23.6,33],[33,47],[47,61]]){
          const at=(k:number,r:number)=>r===61?shell(d,k):vault(d,k,r);
          rock.quad(at(j,a),at(j+1,a),at(j+1,b),at(j,b),stone,.82+.28*rand());
        }
        beam(face(j,17.1,out*1.05),face(j+1,17.1,out*1.05),.62,steel);
        beam(face(j,20.4,out*1.05),face(j+1,20.4,out*1.05),.56,0xd5c8b4);
        beam(face(j,18.5,out*1.12),face(j+1,18.5,out*1.12),1.42,j%2?0xffb119:0x242836);
        // Project individual stone voussoirs beyond the recessed spandrel.
        const voussoir=(k:number,r:number)=>face(k,r,out*1.3);
        civil.quad(voussoir(j+.02,20.55),voussoir(j+.98,20.55),
          voussoir(j+.98,22.34),voussoir(j+.02,22.34),j%2?0xe2cfac:0xc5b595);
        civil.quad(voussoir(j+.02,20.55),voussoir(j+.98,20.55),
          face(j+.98,20.55,out*.55),face(j+.02,20.55,out*.55),0x665950);
      }
    }
    if(i===0||i===35){
      const d=i===0?s:e, out=i===0?-1.5:1.5;
      // Bold concrete headwall cornice spanning above the tunnel crown.
      beam(W(d+out*.8,-23,20.6),W(d+out*.8,23,20.6),2.6,0xc8bca9,1.9);
      beam(W(d+out*1.15,-23.5,21.5),W(d+out*1.15,23.5,21.5),3.1,0xdfd3be,.75);
      // Stepped powerhouse-style parapet and fluted end piers.
      const front=(x:number,h:number,z=1.8)=>W(d+out*z,x,h);
      for(const side of [-1,1]){
        const x=side*21;
        beam(front(x,-1),front(x,24),5.6,0xdac8ac,4.6);
        beam(front(x,1,3.55),front(x,22,3.55),2.5,0x17465b,.8);
        beam(front(x,4,3.9),front(x,20,3.9),.66,0xffb424,.35);
        beam(front(x-3.4,23.3),front(x+3.4,23.3),6,steel,1.2);
        beam(front(x-3,24.3),front(x+3,24.3),5,ivory,.86);
      }
      beam(front(-19,21.6),front(19,21.6),4,0x163d53,3.7);
      beam(front(-19,23.7),front(19,23.7),4.8,ivory,.86);
      for(let tier=0;tier<3;tier++){
        const w=10-tier*3,h=24.58+tier*.84;
        beam(front(-w,h),front(w,h),4.35,ivory,.87);
        beam(front(-w+.35,h,3.3),front(w-.35,h,3.3),.35,tier===2?0xffb424:0x238392,.43);
      }
      for(const side of [-1,1])
        beam(front(15*side,21.6,3.2),front(4*side,21.6,3.2),.5,0x55bfc7,.58);
      // Sunburst over the reservoir. The emblem reads in either direction.
      for(let j=0;j<9;j++){
        const ray=(r:number)=>front(r*cos(j*PI/8),20.9+r*sin(j*PI/8),3.45);
        beam(ray(.05),ray(j%2?2.25:2.95),.53,0xffb720,.76);
      }
      beam(front(-3.3,20.75,3.6),front(3.3,20.75,3.6),.53,ivory,.42);
    }
    for(const side of [-1,1]){
      panel(W(s,17*side,-2),W(e,17*side,-2),W(e,17*side,5),W(s,17*side,5),i,0,0x162436);
      const line=(d:number,h:number,x=16.75)=>W(d,x*side,h);
      for(const [h,w,c] of [[1.83,.56,0xc94d23],[2.28,.22,ivory],[4.68,.26,steel]])
        beam(line(s,h),line(e,h),.19,c,w);
      // Folded blue enamel coves form two continuous vanishing lines.
      // Their luminous faces use the vault's existing reflected-light pass.
      const rail=(x:number,h:number,b:number,y:number,c:number)=>
        lining.quad(line(s,h,x),line(e,h,x),line(e,y,b),line(s,y,b),c);
      rail(16.92,4.67,16.24,5.23,0x11192a);
      rail(16.24,5.23,16.24,5.64,0x5ad5fa);
      rail(16.24,5.64,16.68,6.24,0x174e75);
      rail(16.68,6.24,16.87,6.45,0x0c2239);
      // Recessed ventilation spine down the centre of the vault.
      rail(0,15.63,2.05,15.63,0x091422);
      rail(2.05,15.63,2.38,16.14,0x485061);
      // Carry the actual shell profile down to the valley floor. A fixed
      // horizontal shelf here used to jut out past the shell into open air.
      const toe=(d:number)=>W(d,side*(60+7*sin((side>0?0:12)*4+d*.09)+5*cos(d*.19)),5);
      const left=toe(s),right=toe(e);
      rock.quad(left,right,right.clone().setY(-16),left.clone().setY(-16),stone);
      if(i===0||i===35){
        const d=i===0?s:e, outer=toe(d),inner=W(d,side*17,5);
        rock.quad(inner,outer,outer.clone().setY(-16),inner.clone().setY(-16),stone);
      }
      if(i%3===0||i===35){
        // The shorter bays against the two portals use half fixtures
        // so that neither housing passes through an arch rib.
        const at=i===0?(s+e)*.5:s, half=i===0?1.57:i===35?2.8:3.54;
        const fixture=(x:number,h:number)=>W(at+x,9*side,h);
        beam(fixture(-half,13.93),fixture(half,13.93),2.74,0x111828,.65);
        lamp(fixture(.42-half,13.29),fixture(half-.42,13.29),1.86,.73,0xffe19a);
        // Cooled steel panels between each pair of ribs leave deep reveals
        // around the amber marker recesses, visible even in the rear view.
        const bay=i===0||i===35?at:s-1.45, scale=i===0?.38:i===35?.8:1;
        const edge=(x:number,y:number,r:number)=>line(bay+scale*x,y,r);
        if(side<0&&i>=33){
          // Continue the bend markers into the last two outer-wall bays.
          // Stretch the tips along the wall for the driver's oblique view.
          beam(edge(-4.45,3.68,16.64),edge(4.45,3.68,16.64),.42,0x101a2b,2.55);
          for(const x of [-2.02,2.02])for(const dir of [-1,1]){
            const tip=(u:number,y:number)=>edge(x+u,3.68+y*dir,16.29);
            lining.quad(tip(-1.92,1.08),tip(.08,1.08),tip(1.94,0),tip(-.06,0),0xffc617);
          }
        }else{
          beam(edge(-4.25,3.49,16.82),edge(4.25,3.49,16.82),.31,0x406583,2.05);
          beam(edge(-2.45,3.52,16.58),edge(2.45,3.52,16.58),.32,0x132137,1.04);
          lamp(edge(-1.95,3.52,16.34),edge(1.95,3.52,16.34),.24,.43,0xe79b44);
        }
      }
      if(i%3===1)beam(line(s,.42,16.43),line(s,5.27,16.43),.68,steel);
      if(i===0||i===35){
        const d=i===0?s:e, out=i===0?-1.5:1.5;
        // Stepped concrete headwall pilasters and high-vis jamb markers outside the road envelope.
        beam(W(d+out*.9,19.4*side,-1.5),W(d+out*.9,19.4*side,15.5),4.2,0xbcb09d,3.2);
        beam(W(d+out*1.15,22*side,-1.5),W(d+out*1.15,22*side,11.5),3.2,0xa39786,2.8);
        beam(W(d+out*1.2,17.7*side,-.3),W(d+out*1.2,17.7*side,5.4),2.4,0xd6c9b4,2.2);
        for(let j=0;j<6;j++)beam(W(d+out*1.25,17.7*side,.55+j*.79),W(d+out*1.25,17.7*side,1+j*.79),2.55,j%2?steel:0xffa814,2.3);
      }
    }
  }
  flush();
  const bore=lining.mesh(root);
  bore.name='Vault and reflected amber lights';
  bore.material.emissive.setHex(0xffffff);
  bore.material.customProgramCacheKey=()=>'ridge-bore-light';
  bore.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
      'totalEmissiveRadiance=diffuseColor.rgb*.68;');
  };
  blocks.push(...lights);
  const lamps=batch(root,blocks);
  lamps.material.emissive.setHex(0xffb54c);
  root.add(courseBloom(lamps));
  for(const d of [start,end])for(const side of [-1,1]){
    const p=W(d,49*side);
    mesa(p.x,p.z,26,26,p.y+24);
  }
  // Helper to emit textured formwork concrete prisms directly into `civil`.
  function concretePrism(a:Point,b:Point,w:number,h:number,colour:number){
    const z=b.clone().sub(a), len=z.length();
    if(len<.001)return;
    z.normalize();
    const x=(Math.abs(z.y)>.999?new V(0,0,1):up).clone().cross(z).normalize();
    const y=z.clone().cross(x).normalize();
    const hw=w/2, hh=h/2;
    const ring=(p:Point)=>[
      p.clone().addScaledVector(x,-hw).addScaledVector(y,-hh),
      p.clone().addScaledVector(x,hw).addScaledVector(y,-hh),
      p.clone().addScaledVector(x,hw).addScaledVector(y,hh),
      p.clone().addScaledVector(x,-hw).addScaledVector(y,hh),
    ];
    const r0=ring(a), r1=ring(b);
    for(let i=0;i<4;i++){
      const k=(i+1)%4;
      civil.quad(r0[i],r1[i],r1[k],r0[k],colour,i%2?.92:1.02);
    }
    civil.quad(r0[0],r0[3],r0[2],r0[1],colour,.88);
    civil.quad(r1[0],r1[1],r1[2],r1[3],colour,1.05);
  }
  // Three bowstring spans. Lower the roof at the piers and let it open
  // back up over each channel. Keep the train in the open lower panels.
  const oxide=0xa5281d, vermilion=0xe74a26, lip=0xff8b4a, web=0x293749;
  const chord=(s:number)=>{
    const t=s<1930?(s-1850)/80:s<2010?(s-1930)/80:(s-2010)/100;
    return 15+26*t*(1-t);
  };
  for(let s=1850;s<=2110;s+=20){
    const roof=chord(s), pier=roof===15;
    const span=(x:number,y:number,z=0)=>W(s+z,x,roof+y);
    // Recessed girder webs flanked by sunlit flanges. The checkpoint
    // supports hang from the lowest crossbeam over the first pier.
    beam(span(-17,0),span(17,0),pier?1.7:.94,pier?oxide:web,pier?1.52:.84);
    for(const h of [-1,1]){
      const y=h*(pier?.8:.47);
      beam(span(-17.6,y),span(17.6,y),pier?2.2:1.3,h>0?lip:vermilion,.22);
    }
    for(const side of [-17,17]){
      const post=(d:number,h:number)=>W(d,side,h), sign=Math.sign(side);
      if(s<2110){
        const next=chord(s+20), rising=s%40===10;
        beam(post(s,-1.7),post(s+20,-1.7),1.44,oxide,2.1);
        beam(post(s,-.57),post(s+20,-.57),1.8,vermilion,.28);
        beam(post(s,roof),post(s+20,next),1.55,vermilion,1.62);
        beam(post(s,roof+.82),post(s+20,next+.82),1.84,lip,.24);
        beam(post(s,rising?-.8:roof),post(s+20,rising?next:-.8),.79,oxide,1.04);
        beam(post(s,roof),W(s+20,-side,next),.48,web,.56);
      }
      beam(post(s,-2),post(s,roof+.8),pier?1.66:1.08,vermilion,pier?1.48:.94);
      const inside=side-sign*(pier?.81:.53), flange=pier?.92:.63;
      beam(W(s-flange,inside,roof*.5),W(s+flange,inside,roof*.5),.32,oxide,roof+1.2);
      // A pair of knee braces and tapered gusset plates at every node.
      const knee=(x:number,y:number,z=0)=>span(sign*x,y,z);
      beam(knee(17,-5.6),knee(9.2,0),pier?1.36:.78,vermilion,pier?1.04:.68);
      for(const dir of [-1,1]){
        const z=dir*(pier?.97:.62);
        civil.quad(knee(17.66,.42,z),knee(11,.42,z),knee(15.9,-3.38,z),knee(17.66,-3.38,z),web);
      }
      if(pier){
        beam(knee(17,-3.7),knee(12,0),1.15,oxide,.58);
        beam(post(s,-1.5),post(s,3.65),2.02,web,2.06);
        for(const h of [1.34,2.52,3.7])
          beam(post(s,h),post(s,h+.48),2.19,0xffb329,2.2);
        // Textured concrete truss pier with darkened wet-concrete waterline plinth & beveled cap.
        const topP=post(s,-2), botP=post(s,-24);
        const wetY=Math.min(topP.y-3,3.2);
        const midP=topP.clone().setY(wetY), capP=topP.clone().setY(topP.y-2.2);
        concretePrism(botP,midP,4.3,4.3,0x6a6258);
        concretePrism(midP,capP,3.6,3.6,0xb8ac99);
        concretePrism(capP,topP,4.5,4.5,0xc7bba7);
      }
    }
  }
  // Monumental formwork-concrete overpass piers with wet waterline plinths, vertical relief ribs & beveled cap beams.
  for(const s of [2900,2960,3055,3115,1720,1780,1820]){
    for(const x of [-10,10]){
      const topPt=W(s,x,-3.4);
      const botY=-5;
      const wetY=Math.min(topPt.y-5.5,3.2);
      const shaftRing=(y:number,rx:number,rz:number)=>{
        const c=W(s,x,0).setY(y), f=track.sampleAt(s);
        const pts=[[-rx,-rz*.55],[-rx*.55,-rz],[rx*.55,-rz],[rx,-rz*.55],
          [rx,rz*.55],[rx*.55,rz],[-rx*.55,rz],[-rx,rz*.55]];
        return pts.map(([u,v])=>c.clone().addScaledVector(f.right,u).addScaledVector(f.tangent,v));
      };
      const baseR=shaftRing(botY,3.3,3.0);
      const wetR=shaftRing(wetY,2.85,2.6);
      const neckR=shaftRing(topPt.y-3.4,2.2,2.0);
      const haunchR=shaftRing(topPt.y,3.5,2.5);
      const rings=[baseR,wetR,neckR,haunchR];
      for(let r=0;r<rings.length-1;r++){
        for(let k=0;k<8;k++){
          const nk=(k+1)%8;
          const col=r===0?(k%2?0x665e55:0x746c62):r===2?0xc6baa7:k%2?0xa19686:0xb9ad9b;
          civil.quad(rings[r][k],rings[r+1][k],rings[r+1][nk],rings[r][nk],col);
        }
      }
      // Vertical concrete relief ribs on front & back faces of each pier shaft.
      const f=track.sampleAt(s);
      for(const dir of [-1,1]){
        const ribBot=W(s,x,0).setY(wetY).addScaledVector(f.tangent,dir*2.25);
        const ribTop=W(s,x,0).setY(topPt.y-3.4).addScaledVector(f.tangent,dir*2.15);
        concretePrism(ribBot,ribTop,.82,.55,0xc8bca8);
      }
      // Elastomeric steel bearing pads under the bridge girders.
      box(W(s,x,-2.35),4.2,1.1,3.2,0x434e57);
    }
    // Textured concrete hammerhead cap beam with beveled cantilevers in `civil`.
    concretePrism(W(s,-15.6,-3.2),W(s,15.6,-3.2),4.6,3.1,0xc6baa6);
    concretePrism(W(s,-12.5,-4.9),W(s,12.5,-4.9),4.1,1.8,0xa99d8b);
    for(const side of [-1,1]){
      concretePrism(W(s,side*10,-6.6),W(s,side*15.2,-3.2),3.4,2.1,0xb6aa98);
    }
  }
  flush();
  // Freight owns the full viaduct, piers and abutments. A second deck
  // here buried its rails and extended beyond both tunnel portals.
  // Recess the track ends into the canyon so coaches enter and leave in rock.
  mesa(858,384,49,65,205);
  mesa(143,393,19,21,186);
  // Camera-facing soft particles keep spray and diesel exhaust from
  // reading as opaque chunks of rock against the sky.
  const puff=texture(64,64,c=>{
    const gradient=c.createRadialGradient(32,32,0,32,32,32);
    gradient.addColorStop(0,'#fff');gradient.addColorStop(.46,'#ffffff99');
    gradient.addColorStop(1,'#ffffff00');
    c.fillStyle=gradient;c.fillRect(0,0,64,64);
  });
  function plume(count:number,color:number,opacity:number){
    const mat=new T.MeshBasicMaterial({map:puff,color,opacity,transparent:true,depthWrite:false,side:T.DoubleSide});
    mat.forceSinglePass=true;
    mat.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
        vec4 mvPosition=modelViewMatrix*instanceMatrix[3];
        mvPosition.xy+=position.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
        gl_Position=projectionMatrix*mvPosition;`);
    };
    const cloud=new T.InstancedMesh(new T.PlaneGeometry(2,2),mat,count);
    cloud.frustumCulled=false;
    return cloud;
  }
  const kit={root,box,beam,flush,texture,plume,count:()=>blocks.length};
  const freight=buildFreight(track,kit);
  // The railway hugs the outside wall, with portals set back from the road.
  for(const x of [-190,414])mesa(x,604,19,17,42);
  // The wind-cut window has an asymmetric, fractured cap and two softer beds.
  const archRing=(k:number)=>{
    const angle=k*PI/28;
    const abut=Math.pow(Math.abs(cos(angle)),2.1);
    const wind=1.3*sin(3*angle)+.65*sin(7*angle+.4)+.45*cos(k*1.7);
    const rIn=45.6+1.1*sin(5*angle);
    const fracture=Math.pow(Math.max(0,cos(2.15*k+.4)),6);
    const rOut=58+14*abut+3.6*cos(4*angle+.5)+3*sin(2*angle)-3.2*fracture;
    const dHalf=6.8+9*abut+1.5*sin(6*angle)-fracture;
    const skew=1.2*sin(2*angle);
    const ledge=rIn+(rOut-rIn)*.62;
    const profile=[
      [rIn,-dHalf*.68],[rIn+2.1,-dHalf],[ledge-1.1,-dHalf*.92],
      [ledge,-dHalf*.76],[ledge+1,-dHalf*1.08],[rOut-1,-dHalf],[rOut,-dHalf*.65],
      [rOut,dHalf*.7],[ledge,dHalf],[rIn+2.1,dHalf],[rIn,dHalf*.68]
    ];
    return profile.map(([r,d])=>W(4150+d+skew,r*.83*cos(angle),-8+r*.62*sin(angle)+wind));
  };
  const archColors=[0x80473d,0xc87e5b,0x9d5645,0x743f37,0xdf9167,0xe9a175,0xedb589,
    0xcc7c59,0xa95e43,0x8d5140,0x704042];
  let prevArch=archRing(0);
  for(let j=1;j<=28;j++){
    const nextArch=archRing(j);
    for(let p=0;p<nextArch.length;p++){
      const q=(p+1)%nextArch.length;
      rock.quad(prevArch[p],nextArch[p],nextArch[q],prevArch[q],archColors[p],.90+.22*rand());
    }
    prevArch=nextArch;
  }
  // The arch extends well past the rim. Continue its flared feet to bedrock.
  for(const end of [0,28]){
    const foot=archRing(end);
    for(let i=0;i<foot.length;i++){
      const a=foot[i],b=foot[(i+1)%foot.length];
      rock.quad(a,b,b.clone().setY(-16),a.clone().setY(-16),archColors[i],.87);
    }
  }
  const animate=buildLandmarks(track,kit,mesa);
  rock.emit(root,'Canyon terrain',strata);
  const concrete=civil.mesh(root,concreteTex);
  concrete.name='Ridge concrete';
  trimScenery(concrete,480);
  const labels=new Map<string,T.MeshBasicMaterial>();
  function board(s:number,x:number,h:number,w:number,height:number,label:string,bg='#af241a') {
    // Three distinct braking distances. Keep the numeral large and
    // give the practice braking point a unique amber surround.
    const distance=/^\d+$/.test(label);
    const target=s===board100;
    const key=label+bg+(target?'brake':'');
    if(!labels.has(key)){
      const map=texture(512,distance?320:128,c=>{
        if(distance){
          c.fillStyle='#112034';c.fillRect(0,0,512,320);
          c.fillStyle=target?'#ffca12':'#fff9da';c.fillRect(9,9,494,302);
          c.fillStyle=s===board200?'#153456':target?'#121e2c':'#be2314';c.fillRect(24,24,464,272);
          c.fillStyle=target?'#ffdc39':'#ffffff';c.textAlign='center';
          c.font='1000 284px Arial';c.fillText(label,256,260,422);
        }else{
          c.fillStyle=bg;c.fillRect(0,0,512,128);
          c.strokeStyle='#ffda89';c.lineWidth=7;c.strokeRect(4,4,504,120);
          c.fillStyle='#fff6dc';c.textAlign='center';c.font='italic 1000 91px Arial';
          c.fillText(label,256,95,470);
        }
      });
      labels.set(key,new T.MeshBasicMaterial({map,side:T.DoubleSide}));
    }
    const p=new T.Mesh(new T.PlaneGeometry(w,height),labels.get(key));
    p.position.copy(W(s,x,h));
    const f=track.sampleAt(s);
    p.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(f.right,f.up,f.tangent.clone().negate()));
    root.add(p);
    if(x!==0)for(const side of [-1,1]){
      const post=x+side*w*.41;
      // Keep both posts behind the same sign plane, even on a banked bend.
      const foot=W(s,post,-2).addScaledVector(f.tangent,.24);
      const head=W(s,post,h).addScaledVector(f.tangent,.24);
      beam(foot,head,.23,steel);
      beam(head,W(s,post,h).addScaledVector(f.tangent,.045),.16,steel);
      if(s===board200)beam(foot,W(s,Math.sign(x)*17,-2),.31,steel);
    }
  }
  // Enamel location markers on the descent and the return to the mesa.
  board(1040,-22.1,5.6,10.6,2.95,'RIDGE DAM','#006458');
  board(2785,21.7,5.4,10.4,2.85,'MESA RIM','#963c25');
  const mirrorArt=track.onMirror;
  track.onMirror=()=>{
    mirrorArt?.();
    labels.forEach(m=>{m.map!.repeat.x=track.direction});
  };
  // The bridge is the checkpoint gantry. Mount the panel under a crossbeam
  // so a second arch cannot pass through the bracing or the railway.
  const gate=track.checkpointS;
  board(gate,0,12.42,18,2.94,'CHECKPOINT','#114780');
  for(const side of [-1,1]){
    beam(W(gate+.28,side*8,12),W(1930,side*8,15),.36,steel);
    beam(W(0,side*20.6,-2),W(0,side*20.6,2.4),2.7,steel);
    beam(W(-.8,side*3.5,10.3),W(-.8,side*3.5,15.1),.31,steel);
  }
  for(let j=0;j<30;j++){
    const arch=(k:number,h:number)=>W(0,(20.6+h)*cos(PI*k/30),1.6+(14.2+h)*sin(PI*k/30));
    beam(arch(j,0),arch(j+1,0),2.7,steel);
    for(let k=0;k<2;k++)beam(arch(j,k*1.24),arch(j+1,k*1.24),2.86,(j+k)%2?ivory:0x1c2530,1.25);
  }
  box(W(-.8,0,9.85),8.2,1.93,1,steel);
  for(const [s,label] of [[board200,'200'],[board100,'100'],[board50,'50'],[3250,'S BENDS'],[4090,'100']] as const)
    for(const side of [-1,1]){
      // The right-hand boards sit between the outer truss and the train.
      if(side===1 && s<2300)board(s,18.9,3.42,3.8,2.65,label);
      else if(s===4090)board(s,side*20.2,3.2,3.8,2.35,label);
      else board(s,side*19.6,4,6,3.4,label);
    }
  // Bake the panels and their symbols together in the banked road frame.
  // This keeps the ink parallel to the face even on the steepest slopes.
  const panels=new Surface(),left=chevron(1),right=chevron(-1),reversal=hairpinArrow();
  function bendMarker(s:number,x:number,y:number,w:number,warning=false,small=false){
    const f=track.sampleAt(s),origin=W(s,x,y),h=small?4.6:.87*w;
    const point=(dx:number,dy:number,depth=0)=>origin.clone().addScaledVector(f.right,dx*w)
      .addScaledVector(f.up,dy*h).addScaledVector(f.tangent,depth);
    const ink=0x101a2b,amber=0xffcc0d;
    const rim=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]];
    const front=rim.map(([a,b])=>point(a,b,-.13)),back=rim.map(([a,b])=>point(a,b,.13));
    panels.quad(front[0],front[1],front[2],front[3],warning?amber:ink);
    panels.quad(back[3],back[2],back[1],back[0],ink);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      panels.quad(front[i],back[i],back[j],front[j],ink);
    }
    const symbol=warning?reversal:x>0?left:right;
    const pos=symbol.attributes.position,indices=symbol.index!;
    const base=panels.xyz.length/3,tint=new T.Color(warning?ink:amber);
    for(let i=0;i<pos.count;i++){
      const p=point(pos.getX(i)*(warning?1:small?.78:.71),pos.getY(i)*.84,-.16);
      panels.xyz.push(p.x,p.y,p.z);
      panels.rgb.push(tint.r,tint.g,tint.b);
      panels.uv.push(0,0);
    }
    for(let i=0;i<indices.count;i++)panels.index.push(base+indices.getX(i));
    for(const k of small?[0]:[-.32,.32])
      beam(point(k,-.45,.21),point(k,-(y+3)/h,.21),.23,steel);
  }
  bendMarker(board100,-19.6,8.5,5.8,true);
  for(const d of [2252,2268,2295,2312,2329,2346,2363,2380])
    bendMarker(d,19.5,4.15,5.85);
  // Silhouette the first right after the tunnel against the sandstone.
  for(const d of [1540,1558,1576,1594])bendMarker(d,-19.65,4.9,6.3);
  for(const [s,side] of [[235,-1],[422,-1],[888,-1],[2840,1],[3320,1],[3560,-1],[3910,-1],[4240,1]]){
    for(let i=0;i<3;i++)bendMarker(s+18*i,side*18.35,3,3.3,false,true);
  }
  panels.mesh(root).name='Redrock turn signs';
  flush();
  // Pit lane flagpoles and start lamps.
  for(let z=-93;z<=90;z+=24){
    const foot=new V(21,156,z);
    beam(foot,move(foot,0,7,0),.14,steel);
    for(let i=0;i<5;i++)box(move(foot,1.9,6-i*.38,0),3.8,.37,.1,i%2?ivory:red);
    box(move(foot,.9,5.6,-.08),1.9,1.14,.12,0x173f80);
  }
  for(let i=-2;i<=2;i++) {
    box(W(-.8,i*1.35,9.85),1.3,1.3,1.1,steel);
    box(W(-1.42,i*1.35,9.85),.84,.84,.18,0x49ff54);
  }
  // One continuous pit shell. The glazing stands proud of the wall and
  // meets the sill and eaves edge to edge, without overlapping colour bands.
  box(new V(28.8,145.43,-5),23,1.9,239,0x8b8178);
  box(new V(32,150.94,-5),15,9.12,239,0xf3d5ac);
  box(new V(22.25,153.75,-5),4.5,3.5,239,ivory);
  box(new V(29.7,156,-5),22.6,1,239,red);
  box(new V(19.65,154.13,-5),.82,1.94,238.8,0x20495c);
  for(let z=-105;z<=95;z+=40){
    for(let j=-15;j<=15;j+=10){
      box(new V(24.35,149.16,z+j),.4,5.58,9.9,0x243043);
      box(new V(22,149.2,z+j-4.96),5.2,5.68,.3,0x536171);
      box(new V(21.9,151.9,z+j),4.8,.18,9.6,0x333648);
    }
    box(new V(-31,163,z),23,1,39,0xeaceab);
    box(new V(-19.6,163,z),.6,2,39,red);
    for(const d of [-18,18])box(new V(-40,154,z+d),1,20,1,steel);
    for(let j=0;j<9;j++){
      box(new V(-21-j*2,146+j*.86,z),2,2+j*.12,39,steel);
      // The painted crowd follows the stepped seating in ridgeLandmarks.
    }
  }
  flush();
  const fixedPaint=new T.MeshLambertMaterial();
  for(const items of fixed.values()){
    const mesh=batch(root,items,fixedPaint);
    if(mesh.count>160)trimScenery(mesh,16);
    // Long thin beams make Three's union of per-instance spheres loose.
    // Both bounds contain every corner, so use the tighter one per cell.
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
    const bounds=mesh.boundingBox!.getBoundingSphere(new T.Sphere());
    if(bounds.radius<mesh.boundingSphere!.radius)mesh.boundingSphere=bounds;
  }
  fixed.clear();
  let time=0;
  return (dt:number,s=0,lap=0)=>{
    time+=dt;
    ripple.offset.x=time*.047;ripple.offset.y=time*.017;
    foam.offset.y=time*1.5;
    // Match the train’s speed in scene units to the car’s speed in metres.
    freight(dt/unit,s,lap);
    animate(time,lap??0);
    track.tide.value=time;
  };
}
