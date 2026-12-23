import { harbourCulling } from './harbourCulling';
import { openingView } from './harbourSightline';
import { sakura } from './harbourSakura';
import { tunnelPalette } from './harbourLighting';
import {onApron,loadingApron} from './harbourApron';
import { harbourWheel, spectrum, wheel } from './harbourWheel';
import { mouth } from './harbourStreets';
import { quayOffset, rampLength } from './harbourRamps';
import * as T from 'three';
import type { SpeedwayTrack } from './track';

const V=T.Vector3, up=new V(0,1,0), sides=[-1,1];
type Point=T.Vector3;
type Section=[number,number,number][]; // Offset, elevation and colour of the following span
const raise=(p:Point,h:number)=>p.clone().addScaledVector(up,h);
const level=(p:Point,h:number)=>p.clone().setY(h);
const slide=(a:Point,b:Point,f:number)=>a.clone().lerp(b,f);
const flat=(p:Point)=>level(p,0).normalize();
const dark=0x172238,steel=0x526884,pearl=0xbdcbdf,ice=0x92fcff,gold=0xffcf71,red=0xff405e;

// Station-based batches keep a long straight to a handful of draws. Fine
// trim goes last in each instance buffer so distant cells skip it entirely.
function yard(track:SpeedwayTrack,root:T.Group){
  const cube=new T.BoxGeometry(),drum=new T.CylinderGeometry(1,1,1,16);
  const tint=new T.Color();
  for(const g of [cube,drum]){
    const n=g.attributes.normal,c=[];
    for(let i=0;i<n.count;i++){
      const light=.72+.19*n.getX(i)-.08*n.getZ(i)+.28*n.getY(i);
      c.push(light*.93,light,light*1.12);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(c,3));
  }
  // The sides, paired doors and roof share a weathered steel atlas.
  // Keep the surface neutral so each batch can tint the enamel in one draw.
  const cargo=cube.clone(),uv=cargo.attributes.uv,norm=cargo.attributes.normal;
  for(let i=0;i<uv.count;i++){
    const end=Math.abs(norm.getX(i))>.5;
    uv.setX(i,(end?.753:.003)+uv.getX(i)*(end?.244:.744));
    uv.setY(i,.013+uv.getY(i)*.974);
  }
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=256;
  const c=canvas.getContext('2d')!;
  const rect=(x:number,y:number,w:number,h:number,colour:string)=>{
    c.fillStyle=colour;c.fillRect(x,y,w,h);
  };
  rect(0,0,1024,256,'#222330');
  rect(6,9,756,236,'#afb2c3');
  for(let x=20;x<748;x+=20){
    rect(x,17,18,220,'#696d7c');
    rect(x+3,18,14,216,'#e7e5e0');
    rect(x+4,18,3,216,'#fff');
    rect(x+15,21,2,215,'#b3b5c1');
  }
  for(const x of [775,898]){
    rect(x,10,118,234,'#7c8192');
    for(let y=17;y<235;y+=37){
      rect(x+4,y,110,29,'#cfd0dc');
      rect(x+4,y,110,3,'#fff');
    }
    for(const u of [21,89]){
      rect(x+u,7,13,238,'#454855');
      rect(x+u,7,7,238,'#fdfaff');
      for(const y of [35,89,166,219])rect(x+u-3,y,18,7,'#646578');
      rect(x+u-10,180,32,9,'#fefeff');
    }
  }
  const shadow=c.createLinearGradient(0,0,0,256);
  shadow.addColorStop(0,'#020411db');shadow.addColorStop(.15,'#090b1e40');
  shadow.addColorStop(.72,'#06091800');shadow.addColorStop(1,'#0a0822aa');
  c.fillStyle=shadow;c.fillRect(0,0,1024,256);
  rect(55,58,296,73,'#1a253ee6');
  c.fillStyle='#fff';c.font='italic 900 46px sans-serif';
  c.fillText('HC  /  港運',75,111,255);
  c.font='bold 17px monospace';
  c.fillText('HCTU  4186 025',571,54);
  c.fillText('45G1',571,74);
  for(const y of [8,235]){
    rect(3,y,1017,4,'#c2c5cc');
    for(const x of [7,740,773,997])rect(x,y-3,18,11,'#161827');
  }
  // Salt streaks under the top weld and lighter chips near the door sills.
  let seed=481;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<1500;i++){
    const x=random()*1024,t=random()**4;
    rect(x,i%2?14:236-28*t,1+random()*4,i%2?64*t:28*t,
      i%5?'#43242626':'#fff6c847');
  }
  const map=new T.CanvasTexture(canvas);
  map.anisotropy=4;
  map.colorSpace=T.SRGBColorSpace;
  const logistics=new T.MeshBasicMaterial({map,vertexColors:true});
  const paint=new T.MeshBasicMaterial({vertexColors:true});
  const skin=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  type Item=[T.Matrix4,number,boolean];
  type Cell={geo:T.BufferGeometry, items:Item[]};
  const cells=new Map<string,Cell>();
  function post(m:T.Matrix4,c:number,trim=false,g:T.BufferGeometry=cube){
    const e=m.elements,k=[Math.floor(e[12]/310),Math.floor(e[14]/310),g===drum?1:g===cargo?2:0].join(',');
    let cell=cells.get(k);
    if(!cell)cells.set(k,cell={geo:g,items:[]});
    cell.items.push([m,c,trim]);
  }
  function beam(a:Point,b:Point,w:number,c:number,h=w,trim=false){
    const z=b.clone().sub(a),d=z.length();
    if(d<.001)return;
    z.normalize();
    const x=(Math.abs(z.y)>.9999?new V(0,0,1):up.clone()).cross(z).normalize();
    const y=z.clone().cross(x);
    post(new T.Matrix4().makeBasis(x,y,z).scale(new V(w,h,d)).setPosition(slide(a,b,.5)),c,trim);
  }
  function crate(x:number,y:number,z:number,colour:number){
    post(new T.Matrix4().makeScale(12.16,2.72,2.82).setPosition(x,y,z),colour,false,cargo);
  }
  function cylinder(p:Point,r:number,h:number,c:number){
    post(new T.Matrix4().makeScale(r,h,r).setPosition(p),c,false,drum);
  }
  const regions:{mesh:T.Mesh,centre:Point,r:number,near?:number,far?:number}[]=[];
  const trim=harbourCulling();
  function install(mesh:T.Mesh){
    trim(mesh);
    if(mesh instanceof T.InstancedMesh)mesh.computeBoundingSphere();
    else mesh.geometry.computeBoundingSphere();
    const {center,radius}=mesh instanceof T.InstancedMesh?mesh.boundingSphere!:mesh.geometry.boundingSphere!;
    const region={mesh,centre:center,r:radius};
    regions.push(region);root.add(mesh);
    return region;
  }
  const lining=skin.clone();
  // Unroll the bore in metres. Tile joints thin out with distance and the
  // portal light reaches into the bore without a row of point lights.
  lining.customProgramCacheKey=()=>'harbour-ceramic';
  lining.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec3 station; varying vec3 wallPoint;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwallPoint=station;');
    shader.fragmentShader=tunnelPalette+'varying vec3 wallPoint;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float s=wallPoint.x,h=wallPoint.y,x=abs(wallPoint.z);
      float edge=min(s,${(track.tunnelExit-track.tunnelEntry).toFixed(3)}-s);
      bool wall=h<6.56;
      vec2 grid=wall ? vec2(s/.62,h/.31) : vec2(s,abs(x-h)*.64)*.5;
      vec2 seam=abs(fract(grid+.5)-.5);
      vec2 aa=max(fwidth(grid),vec2(.001));
      vec2 grout=1.-smoothstep(vec2(.009),vec2(.016)+aa,seam);
      float shade=fract(52.982*fract(dot(floor(grid),vec2(.06711,.005837))));
      float lights=.5+.5*cos((s-3.75)*.41888);
      float lightPool=lights*lights*smoothstep(.8,5.8,h);
      if(h>2.4 && max(outgoingLight.r,outgoingLight.b)<.8){
        outgoingLight*=vec3(1.,1.,.91)*(.54+.21*shade+.55*lightPool);
        outgoingLight*=1.-.56*max(grout.x,grout.y)*(1.-smoothstep(.06,.44,max(aa.x,aa.y)));
        outgoingLight+=vec3(.058,.074,.08)*lightPool;
      }
      vec3 hue=tunnelTint(s);
      // Continuous illuminated side rails, broken banks of ceiling lights.
      float rail=1.-smoothstep(.06,.14+aa.y*.31,abs(h-4.68));
      float lamp=step(9.9,h)*smoothstep(.73,.95,outgoingLight.g);
      float bounce=smoothstep(2.3,4.4,h)*(.10+.14*lightPool+.21*exp(-1.55*abs(h-4.68)));
      outgoingLight*=mix(vec3(1.),vec3(.52)+.48*hue,smoothstep(2.4,5.,h));
      outgoingLight+=hue*bounce;
      outgoingLight=mix(outgoingLight,vec3(.14)+1.38*hue,max(rail,lamp));
      outgoingLight+=vec3(.43,.16,.025)*(1.-smoothstep(0.,23.,edge));
      #include <opaque_fragment>
    `);
  };
  const surfaces=new Map<number,{xyz:number[],rgb:number[],index:number[],coords:number[]}>();
  // Each ring is evaluated once. Adjacent cells meet at the same ring.
  function sweep(a:number,b:number,step:number,profile:(s:number)=>Section){
    const bore=a===track.tunnelEntry&&b===track.tunnelExit;
    const n=Math.ceil((b-a)/step);
    let prev:Point[]=[];
    let previousCell=-1;
    const edges:number[]=[], colours:number[]=[];
    for(let i=0;i<=n;i++){
      const s=a+(b-a)*i/n,k=Math.floor(s/330)+(bore?100:0);
      const {pos,right,up}=track.sampleAt(s);
      const section=profile(s);
      const points=section.map(([x,h])=>pos.clone().addScaledVector(right,x).addScaledVector(up,h));
      if(i){
        let surface=surfaces.get(k);
        if(!surface)surfaces.set(k,surface={xyz:[],rgb:[],index:[],coords:[]});
        const {xyz,rgb,index}=surface;
        for(let j=0;j+1<points.length;j++){
          const id=xyz.length/3;
          // Share the preceding edge within a cell. Tunnel UVs are face-specific.
          const colour=section[j][2];
          const share=!bore&&previousCell===k&&colours[j]===colour;
          tint.setHex(colour);
          if(bore){
            const u=s-a,v=u-(b-a)/n,[x,y]=section[j],[x2,y2]=section[j+1];
            surface.coords.push(v,y,x,v,y2,x2,u,y2,x2,u,y,x);
          }
          const start=share?edges[j]:id, end=share?start-1:id+1;
          const next=share?id:id+2;
          for(const p of share?[points[j+1],points[j]]:[prev[j],prev[j+1],points[j+1],points[j]]){
            xyz.push(p.x,p.y,p.z);rgb.push(tint.r,tint.g,tint.b);
          }
          index.push(start,end,next,start,next,next+1);
          edges[j]=next+1;
          colours[j]=colour;
        }
        previousCell=k;
      }
      prev=points;
    }
  }
  function close(){
    for(const {xyz,rgb,index,coords} of surfaces.values()){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      // The ceramic lining uses a small palette. Pack linear RGB once per vertex.
      g.setAttribute('color',coords.length?new T.Uint8BufferAttribute(rgb.map(v=>Math.round(255*v)),3,true):
        new T.Uint16BufferAttribute(rgb.map(v=>Math.round(65535*v)),3,true));
      g.setIndex(index);
      if(coords.length)g.setAttribute('station',new T.Float32BufferAttribute(coords,3));
      const mesh=new T.Mesh(g,coords.length?lining:skin);
      mesh.name='Harbour • civil works';
      install(mesh);
    }
    for(const {geo,items} of cells.values()){
      items.sort((a,b)=>+a[2]-+b[2]);
      const mesh=new T.InstancedMesh(geo,geo===cargo?logistics:paint,items.length);
      mesh.name='Harbour • structures';
      items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,tint.setHex(c))});
      Object.assign(install(mesh),{near:items.length,far:items.filter(a=>!a[2]).length});
    }
    cells.clear();surfaces.clear();
    return (s:number)=>{
      const p=track.sampleAt(s).pos;
      p.x*=track.direction;
      const start=openingView(p);
      for(const {mesh,centre,r,near,far} of regions){
        const d=p.distanceTo(centre)-r;
        // The long port sightline frames the airport and bridge together.
        // Load their silhouettes while the driver is still under cover.
        const approach=s>7300&&s<10000&&centre.x<1650&&centre.z>700;
        // Only the elevated expressway breaks the horizon behind the
        // opening skyline. Leave the submerged road sections culled.
        const skyline=start && centre.y>20 && centre.z< -900 && centre.z> -1300 &&
          centre.x>0 && centre.x<1100 && !(mesh instanceof T.InstancedMesh);
        mesh.visible=skyline || d<(approach?1850:1170);
        if(mesh instanceof T.InstancedMesh)mesh.count=d<345||start&&Math.abs(centre.x)<250&&centre.z<0&&centre.z> -830?near!:far!;
      }
    };
  }
  return {beam,cylinder,sweep,crate,close,cargo,logistics,post,install};
}

type Yard=ReturnType<typeof yard>;
// An orthographic light field reflects actual quay and tower positions on the
// disturbed surface. Two wind directions share the same mipmapped chop.
function harbourWater(track:SpeedwayTrack,root:T.Group){
  const n=512,{minX,maxX,minZ,maxZ}=track.bounds;
  const cx=(minX+maxX)/2,cz=(minZ+maxZ)/2,span=Math.max(maxX-minX,maxZ-minZ)+960;
  const data=new Uint8Array(n*n*4),wind=new Uint8Array(128*128*4);
  for(let i=0;i<128*128;i++){
    let a=0,b=0;
    for(const [x,y] of [[1,3],[3,-1],[4,1],[4,6],[-5,9],[3,-18],[9,16],[-9,25]]){
      const v=Math.sin(2*Math.PI*((i%128)*x+Math.floor(i/128)*y)/128+x*y)/Math.hypot(x,y);
      a+=x*v;b+=y*v;
    }
    // Two bands of broken capillary ripples in the spare channels. Their
    // integer periods keep the mipmapped tile seamless in both directions.
    const u=(i%128)*Math.PI/64,v=Math.floor(i/128)*Math.PI/64;
    const small=Math.sin(7*u+31*v+1.6*Math.sin(9*u-4*v))+.69*Math.sin(3*u-22*v);
    const cross=Math.sin(23*u+6*v+1.4*Math.sin(7*v+5*u))+.62*Math.cos(38*u-11*v);
    wind.set([128+20*a,128+17*b,128+66*small,128+66*cross],i*4);
  }
  function stamp(p:Point,c:number,r:number){
    const u=((p.x-cx)/span+.5)*n,v=((p.z-cz)/span+.5)*n;
    for(let x=Math.floor(u-r);x<=u+r;x++)for(let y=Math.floor(v-r);y<=v+r;y++){
      const f=Math.max(0,1-Math.hypot(x+.5-u,y+.5-v)/r);
      const j=4*(y*n+x);
      for(let k=0;k<3;k++)data[j+k]=Math.max(data[j+k],f*((c>>(16-8*k))&255));
    }
  }
  for(let s=0;s<track.totalLength;s+=18){
    const dock=s>8360&&s<9212,bridge=s>10412&&s<11742;
    for(const side of sides){
      const p=track.trackToWorld(s,(dock?58:bridge?19:28)*side);
      const colour=bridge?(s%54?0xffac50:ice):dock?0xff983c:
        [0x88d6ff,0xbf4c81,0xffab48,0x5047ae][Math.floor(s/54)%4];
      stamp(p,colour,bridge?1.5:1.94);
    }
  }
  // Broader, broken reflections under the suspension towers and cranes.
  for(const s of [10677,11214,11692])for(const side of sides){
    stamp(track.trackToWorld(s,side*22),0xbdeaff,4);
  }
  for(const x of [2050,2120,2190])stamp(new V(x-quayOffset,0,1285),0xffb461,4);
  // Anchor the illumination to the cross-harbour span, not to the camera.
  // The analytic streak below carries each tower beyond the stamp radius.
  for(let x=-12;x<=860;x+=30)stamp(new V(x,0,-875),0xffab4e,1.56);
  for(const x of [95,435])stamp(new V(x,0,-875),0xb8eeff,3.6);
  const chop=new T.DataTexture(wind,128,128),lights=new T.DataTexture(data,n,n);
  chop.wrapS=chop.wrapT=T.RepeatWrapping;
  for(const map of [chop,lights]){
    map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
    map.generateMipmaps=true;map.needsUpdate=true;
  }
  const time={value:0};
  const mat=new T.ShaderMaterial({
    uniforms:{time,chop:{value:chop},lights:{value:lights},span:{value:span}},
    vertexShader:`
      varying vec2 q;
      varying float mirror;
      varying vec3 p;
      void main(){
        q=vec2(position.x,-position.y);
        mirror=sign(modelMatrix[0].x);
        p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float time,span;
      ${spectrum}
      uniform sampler2D chop,lights;
      varying vec2 q;
      varying float mirror;
      varying vec3 p;
      // Project a tall light onto its bearing from the driver. The streak
      // grows towards the driver and tapers both at the foot and at its tip.
      float pillar(vec2 delta,vec2 ray,float wobble,float slope){
        float along=dot(delta,ray);
        float width=5.6+min(abs(along),340.)*.027;
        float crossTrack=dot(delta,vec2(ray.y,-ray.x))/width+wobble;
        float fade=smoothstep(-9.,8.,along)*(1.-smoothstep(103.,159.,along*slope));
        return fade*exp2(-1.7*crossTrack*crossTrack);
      }
      void main(){
        vec3 eye=cameraPosition-p;
        float d=max(length(eye),.01);
        vec3 v=eye/d;
        vec2 dir=vec2(-v.x*mirror,-v.z);
        vec2 ray=dir/max(length(dir),.001);
        vec2 world=vec2(p.x*mirror,p.z);
        float tilt=.059+abs(v.y);
        vec4 longWave=texture2D(chop,q*.012+time*vec2(.009,-.022))-.5;
        vec4 chopWave=texture2D(chop,q.yx*.039+time*vec2(-.019,.041))-.5;
        vec2 slope=longWave.rg+.52*chopWave.rg;
        float crest=dot(slope,vec2(.61,.87));
        // Narrow wavelets pick up light in disconnected horizontal strokes.
        float ripple=dot(mix(longWave.ba,chopWave.ba,.57),abs(ray.yx));
        float broken=ripple+crest*.41;
        float sparks=smoothstep(.045,.324,broken);
        float wobble=slope.x*2.9+chopWave.b*.93;
        vec2 uv=.5+(q+slope*22.)/span;
        vec2 path=dir/(span*tilt);
        // The four taps sample quay lamps, shipyard, windows and pylons at
        // distinct source heights. Perturb the ray before sampling to avoid
        // repeating four identical images of a straight row of lights.
        vec3 lightsOnWater=texture2D(lights,uv+path*(3.2+crest*6.)).rgb;
        lightsOnWater+=.84*texture2D(lights,uv+path*(11.+broken*19.)).rgb;
        lightsOnWater+=.51*texture2D(lights,uv+path*(24.+crest*40.)).rgb;
        lightsOnWater+=.36*texture2D(lights,uv+path*(48.+broken*66.)).rgb;
        vec3 col=mix(vec3(.0016,.0075,.0195),vec3(.009,.031,.071),
          smoothstep(.39,1.08,1.-abs(v.y)+crest));
        col*=.84+crest*1.26+.27*ripple;
        col+=lightsOnWater*lightsOnWater*(.064+sparks*.91);
        // The two ice-white piers and the lower, regularly spaced sodium
        // lamps read as different lengths and colours across the channel.
        if(world.y<35. && world.y> -1330. && world.x<1170. && world.x> -530.){
          float towers=pillar(vec2(95.,-875.)-world,ray,wobble,tilt)
                      +pillar(vec2(435.,-875.)-world,ray,wobble,tilt);
          float t=(-875.-world.y)*sign(ray.y)/max(abs(ray.y),.04);
          float x=world.x+ray.x*t+5.*wobble;
          float mask=smoothstep(0.,16.,t)*(1.-smoothstep(28.,52.,t*tilt));
          mask*=smoothstep(-12.,5.,x)*(1.-smoothstep(845.,860.,x));
          float streak=abs(fract((x+12.)/30.+.5)-.5);
          float lamps=mask*(1.-smoothstep(.028,.2,streak));
          vec2 margin=min(world+vec2(530.,1330.),vec2(1170.,35.)-world);
          float reach=smoothstep(0.,85.,min(margin.x,margin.y));
          col+=reach*(vec3(.32,.77,1.)*towers*(.14+1.75*sparks)
                     +vec3(1.,.43,.112)*lamps*(.052+.94*sparks));
        }
        // Intersect the reflected view with the wheel plane. Chop scatters
        // the warm rim into sparse highlights along the western shore.
        vec2 hub=vec2(${wheel.x.toFixed(1)},${wheel.z.toFixed(1)})-world;
        if(dot(hub,hub)<1150000. && world.y>20.){
          vec2 normal=vec2(${Math.sin(wheel.yaw).toFixed(5)},${Math.cos(wheel.yaw).toFixed(5)});
          vec2 axis=vec2(normal.y,-normal.x);
          float view=dot(ray,normal);
          float travel=dot(hub,normal)*sign(view)/max(.12,abs(view));
          vec2 hit=vec2(dot(travel*ray-hub,axis)+wobble*8.,travel*(tilt+.046+broken*.28)-${wheel.y.toFixed(1)});
          float edge=abs(length(hit)-${wheel.r.toFixed(1)});
          float glint=exp2(-edge*.066)+.08*(1.-smoothstep(69.,97.,length(hit)));
          glint*=smoothstep(0.,20.,travel)*(1.-smoothstep(720.,1060.,travel));
          col+=festival(atan(hit.y,hit.x),time)*glint*(.053+.77*sparks);
        }
        col=mix(max(col,vec3(0.)),vec3(.027,.055,.11),smoothstep(580.,1710.,d));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  });
  const water=new T.Mesh(new T.PlaneGeometry(span+3400,span+3400),mat);
  water.rotation.x=-Math.PI/2;water.position.set(cx,0,cz);
  water.name='Harbour City • shipping channel';water.renderOrder=2;root.add(water);
  return (dt:number)=>{time.value+=dt};
}

export function works(track:SpeedwayTrack,root:T.Group){
  const art=yard(track,root);
  shore(track,art);roads(track,art);subway(track,art);airport(track,art);
  const illuminate=crossings(track,art,root);
  rotundas(track,art,root);
  loadingApron(track,root);
  outerBerth(art);
  crestWarnings(track,art);
  const tollSigns=tollPlazas(track,art);
  const port=terminal(track,root,art);
  const water=harbourWater(track,root),spin=harbourWheel(root);
  const cull=art.close();
  return (dt:number,s:number)=>{tollSigns();water(dt);spin(dt);port(dt,s);illuminate(s);cull(s)};
}

// A closed race route around the illuminated centre of the descending
// flyover. The inner promenade is below the lowest portion of the ramp.
function rotundas(track:SpeedwayTrack,{beam,cylinder}:Yard,root:T.Group){
  const centre=track.trackToWorld(4755,86);
  const polar=(a:number,r:number,y:number)=>new V(centre.x+r*Math.cos(a),y,centre.z+r*Math.sin(a));
  cylinder(level(centre,3),57,16,dark);
  cylinder(level(centre,11),55,.8,steel);
  cylinder(level(centre,11.5),50,.6,0x134578);
  cylinder(level(centre,12),21,2,pearl);
  cylinder(level(centre,13.2),18,1,ice);
  sakura(root,level(centre,33),46,44);
  for(const [y,r,h,c] of [[22,13,18,0x20336e],[29,18,1,gold],[31,18,3,0x573367],
      [33,19,.9,ice],[42,8,18,0x902855],[51,9,1,gold],[56,7,9,0xff9452],[61,6,1,pearl]]){
    cylinder(level(centre,y),r,h,c);
  }
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    beam(polar(a,17,13),polar(a+.38,15,29),1.1,i%2?ice:gold);
    beam(polar(a,18,29),polar(a,18,33),.65,pearl);
  }
  for(let j=0;j<48;j++){
    const a=j*Math.PI/24;
    beam(polar(a,53,12),polar(a+Math.PI/24,53,12),1.24,gold);
  }
  // Circular islands in the two adjacent nightclub switchbacks.
  for(const [s,offset] of [[1882,26],[2026,-29]]){
    const p=track.trackToWorld(s,offset);
    cylinder(level(p,4),11,13,dark);
    for(const [y,r,c] of [[10.7,11,gold],[11.2,10,0x263364],[11.7,9,ice],[12.3,8,0x355077]]){
      cylinder(level(p,y),r,.55,c);
    }
    for(let i=0;i<18;i++){
      const a=i*Math.PI/9;
      const q=new V(p.x+6*Math.sin(a),12.5,p.z+6*Math.cos(a));
      beam(q,raise(q,5+3*Math.sin(3*a)),.34,i%2?ice:0xff4976);
    }
  }
}

function roads(track:SpeedwayTrack,{sweep,beam}:Yard){
  const W=(s:number,x=0,h=0)=>track.trackToWorld(s,x,h);
  const {tunnelEntry:a,tunnelExit:b,totalLength:end}=track;
  // Both decks meet the spiral with a slim edge fascia. Keep supports
  // outside the 34 m clearance envelope of the road passing underneath.
  sweep(0,end,5,s=>[[-track.wallAt(s),-.18,dark],[-track.wallAt(s)+2,-1.88,0x14172b],
    [track.wallAt(s)-2,-1.88,dark],[track.wallAt(s),-.18,0]]);
  for(const side of sides){
    sweep(0,end,4,s=>{
      const w=track.wallAt(s);
      const width=(a-15<s&&s<b+15||s>2080&&s<5070||s>9912&&s<11762)?1.2:8;
      const x=side*(w+width),h=onApron(s)?-3:mouth(s,side,2)?0:.2-width*side*Math.tan(track.sampleAt(s).bank);
      const deep=width>2;
      return [[side*(w-.12),-.42,dark],[side*(w-.12),onApron(s)?-.4:.2,0x6d7394],
        [x,h,steel],[x,h-.37,dark],[x,h-1.35,0x344368],
        [x,h-1.64,0x242943],[deep?x:side*(w-2),deep?-91:-1.88,0]];
    });
    for(let s=0;s<end;s+=14){
      if(onApron(s)||mouth(s,side,1)||s>2080&&s<5070||s>a-15&&s<b+15||s>9912&&s<11762)continue;
      const x=side*track.wallAt(s),p=W(s,x,.22),across=flat(track.sampleAt(s).right).multiplyScalar(side);
      beam(p.clone().addScaledVector(across,.5),p.clone().addScaledVector(across,7.9),.09,0x404969,.055,true);
    }
  }
  // Thin steel guide rails preserve the view between uprights. Their
  // reflectors follow the tangent, even on the helical approaches.
  for(const [from,to] of [[223,884],[928,1160],[2090,5052],[9930,11757]])for(const side of sides){
    const rail=(s:number,y:number)=>W(s,side*(track.wallAt(s)+.65),y);
    const n=Math.ceil((to-from)/6);
    for(let i=0;i<n;i++){
      const a=from+i*(to-from)/n,b=from+(i+1)*(to-from)/n;
      if(mouth((a+b)/2,side,4))continue;
      beam(rail(a,.18),rail(a,1.46),.14,0x657992,.15,true);
      beam(rail(a,1.42),rail(b,1.42),.16,0x8d9ab0,.12);
      if(i%3===0)beam(rail(a,1.16),rail(a,1.4),.24,side<0?0xffbd71:0xe2f3ff,.22,true);
    }
  }
  // Light strips trace the outside rail. Gold marks the last quarter
  // turn where the driver starts looking for the exit.
  for(const [entry,side,colour] of [[2118,-1,0xff4794],[9962,1,ice]]){
    sweep(entry,entry+rampLength,3,s=>{
      const x=side*(track.wallAt(s)-.08);
      return [[x,.81,s-entry>315?gold:colour],[x,.59,0]];
    });
  }
  // At the three grade crossings, follow the upper deck's bank with
  // longitudinal I-girders, crossheads and suspended maintenance lights.
  for(const [from,to,lamp] of [[2418,2656,0xffb66b],[4410,4522,ice],[10246,10512,gold]]){
    for(let s=from;s<to;s+=14){
      const w=track.wallAt(s)-2;
      beam(W(s,-w,-2.18),W(s,w,-2.18),.52,steel,.74);
      beam(W(s,-w,-2.56),W(s,w,-2.56),.94,0x95a4b8,.14);
      for(const side of sides){
        const at=(u:number,f:number,h:number)=>W(u,side*(track.wallAt(u)-2)*f,h);
        for(const f of [.31,.89]){
          beam(at(s,f,-2.14),at(s+14,f,-2.14),.32,0x3d4e67,.68);
          beam(at(s,f,-2.48),at(s+14,f,-2.48),.74,0x72829b,.12);
        }
        beam(at(s,.49,-2.71),at(s,.74,-2.71),1.22,dark,.28);
        beam(at(s,.51,-2.88),at(s,.72,-2.88),.84,lamp,.12);
        beam(at(s,.8,-2.06),at(s+14,.8,-2.06),.24,0xbb6e41,.24,true);
      }
    }
  }
  // Leave the lower lanes clear beneath the returning decks.
  for(const [from,to] of [[2100,2460],[2688,5050],[9942,10307]])for(let s=from;s<to;s+=42){
    if(Math.abs(s-4475)<33)continue;
    const p=W(s,0,-2.8),a=W(s,-13,-2.4),b=W(s,13,-2.4);
    beam(a,b,3.7,steel,1.8);
    beam(level(p,-3),p,4.5,steel,6);
    for(const x of sides){
      beam(raise(p,-6),W(s,x*8,-2.68),2.5,steel,3.4);
      beam(W(s,x*13,-2.46),W(s,x*13,-1.96),3.9,ice,1);
    }
  }
}

function subway(track:SpeedwayTrack,{sweep,beam}:Yard){
  const {tunnelEntry:a,tunnelExit:b}=track;
  const W=(s:number,x:number,h:number)=>track.trackToWorld(s,x,h);
  // Arch panels, a dark service spine and paired ceiling lamps.
  // Bring out the wall tiles at each lamp without any dynamic lights.
  for(const side of sides){
    const offset=(s:number)=>side*(track.wallAt(s)+2.6);
    sweep(a,b,3.75,s=>{
      const m=Math.round((s-a)/3.75)%4;
      const panel=0xa4aaa8,w=offset(s);
      return [[w,-4,dark],[w,1.1,steel],[w,1.85,m%2?0xf4ede4:0xc33627],[w,2.05,0x525455],
        [w,2.46,panel],[w,4.64,0x344961],[w,4.72,panel],[w,6.55,0x465474],
        [side*14.6,8.15,0x35415f],[side*12,9.96,0x202f4a],[side*11.03,10.33,m===1||m===2?0xe0ffff:0x465261],
        [side*10.36,10.53,0x39486a],[side*7,11.5,0x303946],[side*5.4,11.56,m===1||m===2?0xdcffff:0x4c5054],[side*4.76,11.6,0x303946],[side*4,11.62,0x839cb4],
        [side*3.81,11.62,0x1d2639],[0,11.72,0]];
    });
    for(let s=a+3;s<b;s+=15){
      const w=offset(s)-side*.13;
      beam(W(s,w,1.1),W(s,w,6.53),.11,0x414d66,.12);
      beam(W(s-.58,w-side*.08,1.6),W(s+.58,w-side*.08,1.6),.16,0xffd783,.17);
      beam(W(s,w-side*.08,2.19),W(s,w-side*.08,2.58),.34,0xff973e,.34);
      beam(W(s,w,6.53),W(s,side*14.45,8.13),.32,0x283555,.32);
      beam(W(s,side*14.45,8.13),W(s,side*11.9,9.95),.32,0x283555,.32);
      beam(W(s,side*10.17,10.47),W(s,side*7,11.39),.24,0x253253,.18);
      if(Math.round((s-a-3)/15)%6===3){
        // Recessed emergency exits and red fire cabinets, outside the wall.
        const door=(u:number,y:number)=>W(s+u,w-side*.23,y);
        beam(door(0,1.26),door(0,5.26),.34,dark,3.18);
        beam(door(-1.32,3.13),door(1.32,3.13),.48,0x18625b,3.56);
        beam(door(-1.38,5.23),door(1.38,5.23),.62,0x71ffbc,.51);
        beam(door(-1.22,2.62),door(1.22,2.62),.54,steel,.15,true);
        beam(door(2.45,1.62),door(2.45,3.2),.67,0xd84532,.76,true);
      }
    }
  }
  // Four induction fans in two banks, with steel cowls and shadowed intakes.
  // Short radial sections use the same instanced steel as the portal trim.
  for(const s of [a+116,b-136])for(const side of sides){
    const rim=(d:number,i:number,r:number)=>W(s+d,side*6.2+r*Math.cos(i*Math.PI/6),9.76+r*Math.sin(i*Math.PI/6));
    for(let i=0;i<12;i++){
      beam(rim(-3,i,.89),rim(3,i,.89),.46,steel,.46);
      for(const d of [-3,3])beam(rim(d,i,1.01),rim(d,i+1,1.01),.17,pearl,.17);
    }
    beam(rim(-2.87,0,0),rim(2.87,0,0),1.44,dark);
    for(const d of [-2,2])beam(rim(d,3,1),rim(d,3,1.85),.24,steel);
  }
  // Green lane-control arrows hang from a shared gantry. Their downward
  // arrows identify open lanes, with no false exit or change of direction.
  for(const s of [a+8,a+204,a+505,a+758,b-18]){
    beam(W(s,-11,9.54),W(s,11,9.54),.44,steel,.48);
    for(const x of [-8,0,8]){
      beam(W(s,x-1.26,8.74),W(s,x+1.26,8.74),.54,0x101a2e,1.96);
      const lit=(dx:number,y:number)=>W(s-.32,x+dx,y);
      beam(lit(0,9.41),lit(0,8.1),.18,0x70ffad,.2);
      for(const k of sides)beam(lit(0,8.12),lit(k*.66,8.81),.18,0x70ffad,.21);
    }
  }
  for(const s of [a,b]){
    const extra=Math.max(0,track.wallAt(s)-14);
    const portal=(x:number,y:number)=>W(s,x+Math.sign(x)*extra,y);
    for(const k of sides){
      beam(portal(k*18,-3),portal(k*18,13),6,steel,5);
      beam(portal(k*14.9,1),portal(k*14.9,8),.52,ice,5.2);
      beam(portal(k*15,7.65),portal(k*7,11.5),5,pearl,1.3);
    }
    beam(portal(-28,13.3),portal(28,13.3),5.6,steel,3.9);
    beam(portal(-28,14.8),portal(28,14.8),5.7,gold,.29);
    // The side cheeks hide the cut edge of the barrel under the flyover.
    for(const k of sides){
      beam(portal(k*15.5,10.6),portal(k*18.7,10.6),6.7,0x526681,5.65);
      beam(portal(k*15.2,7.35),portal(k*7,11.35),6.25,0x7187a0,.55);
      beam(portal(k*15.2,1.55),portal(k*15.2,6.9),6.23,0x7187a0,.57);
    }
  }
  // The extended entrance passes under the hillside before reaching the
  // original crossing. Keep the viaduct and its piers on their survey line.
  const crossing=track.totalLength*7220/12730;
  for(const s of [crossing,b]){
    beam(W(s,-145,16),W(s,145,16),19,0x334364,2.1);
    for(const k of sides){
      const outer=(x:number,y:number)=>W(s,x,y).addScaledVector(flat(track.sampleAt(s).tangent),k*9);
      beam(outer(-145,17.61),outer(145,17.61),.92,steel,1.28);
      beam(outer(-145,18.28),outer(145,18.28),.96,pearl,.16);
      for(const x of [-119,-77,-35,7,49,91,133]){
        const p=outer(x,18.28);
        beam(p,raise(p,5.3),.19,steel);
        const q=raise(p,5.3).addScaledVector(flat(track.sampleAt(s).tangent),-k*2.8);
        beam(raise(p,5.3),q,.37,0xffdc9d,.17);
      }
    }
    for(const x of [-110,-58,58,110]){
      const p=W(s,x,16);
      beam(level(p,-1),p,4,steel,7);
    }
  }
  // Connect the two viaduct crossings. Bend around the sheltered
  // anchorage, then run inland to the north and down to the port apron.
  const left=W(crossing,145,16),right=W(b,145,16);
  const approach=(s:number)=>track.sampleAt(s).right.clone().normalize();
  const link=new T.CubicBezierCurve3(left,left.clone().addScaledVector(approach(crossing),91),
    right.clone().addScaledVector(approach(b),91),right);
  for(let i=0;i<24;i++){
    const t=i/24,v=(i+1)/24,p=link.getPointAt(t),q=link.getPointAt(v);
    const axis=flat(q.clone().sub(p)),lateral=axis.clone().cross(up);
    beam(p.clone().addScaledVector(axis,-.55),q.clone().addScaledVector(axis,.55),19,0x334364,2.1);
    if(i%5===0)beam(level(p,-2),p,4.5,steel,7);
    for(const k of sides){
      const A=raise(p,1.65).addScaledVector(lateral,k*9);
      const B=raise(q,1.65).addScaledVector(lateral,k*9);
      beam(A.clone().addScaledVector(axis,-.65),B.clone().addScaledVector(axis,.65),1,steel,1.32);
      if(i%5===0){
        beam(A,raise(A,5.65),.19,steel);
        beam(raise(A,5.65),raise(A,5.65).addScaledVector(lateral,-k*2.6),.35,0xffdc9d,.18);
      }
    }
  }
  for(const s of [crossing,b]){
    const start=W(s,-145,16),axis=flat(approach(s)).negate(),lateral=axis.clone().cross(up);
    const length=330;
    const at=(x:number,y:number,z=0)=>raise(start,y-11*x/length).addScaledVector(axis,x).addScaledVector(lateral,z);
    beam(start,at(length,0),19,0x334364,2.1);
    for(const k of sides)beam(at(0,1.65,k*9),at(length,1.65,k*9),1,steel,1.32);
    for(let x=5;x<length;x+=44){
      beam(level(at(x,0),-1),at(x,0),4,steel,7);
      beam(at(x,2,9),at(x,7,9),.19,steel);
      beam(at(x,7,9),at(x,7,6),.38,0xffdc9d,.19);
    }
    const end=at(length,1);
    beam(level(end,-5),end,97,steel,108);
    beam(at(length+25,4,-28),at(length+25,4,28),21,0x465977,10);
    beam(at(length+25,9,-29),at(length+25,9,29),23,pearl,1.3);
    beam(at(length+14,6,-27),at(length+14,6,27),.33,gold,1.2);
  }
}

function crossings(track:SpeedwayTrack,{beam,cylinder,sweep}:Yard,root:T.Group){
  const lamps:number[]=[];
  function light(p:Point,s:number){lamps.push(p.x,p.y,p.z,s)}
  const W=(s:number,x:number,h=0)=>track.trackToWorld(s,x,h);
  // The shipping channel stays open between the two granite islands.
  const piers=[10677,11214],deckBlue=0x506eac;
  // White steel picks up the illumination in bands along the suspended span.
  const wash=[0x60dbff,0x92faff,0x849eff,0xc497ff,0xff95ce,0xff8871,0xffcc72].map(c=>new T.Color(c));
  const enamel=new T.Color();
  function lantern(s:number){
    const f=T.MathUtils.clamp((s-piers[0])/(piers[1]-piers[0]),0,1)*(wash.length-1);
    const i=Math.min(Math.floor(f),wash.length-2);
    return enamel.copy(wash[i]).lerp(wash[i+1],f-i).getHex();
  }
  for(const side of sides){
    const P=(s:number)=>W(s,side*21);
    for(const s of piers){
      const foot=P(s);
      const crown=raise(foot,116);
      const back=flat(track.sampleAt(s).tangent);
      cylinder(level(foot,1),9,6,steel);
      cylinder(level(foot,4),8.8,.4,gold);
      cylinder(level(foot,5.5),7.8,2.6,dark);
      for(const k of sides){
        const p=foot.clone().addScaledVector(back,k*2);
        beam(level(p,6),raise(p,113),4.4,pearl,3.4);
        for(const f of sides){
          const strip=p.clone().addScaledVector(back,f*2.31);
          beam(strip,raise(strip,113),.37,ice,1.13);
        }
      }
      beam(level(foot,6),crown,3.7,deckBlue,5.5);
      // Floodlit lips flank the recessed tower web on the approach face.
      const face=(x:number,y:number)=>W(s-4.6,side*x,y);
      beam(face(21,-2),face(21,114),.9,0xf5f9ff,5.6);
      beam(face(21,1),face(21,113),1.05,lantern(s),3.3);
      for(let y=5;y<114;y+=4)light(W(s-5.42,side*21,y),s+y*.42);
      for(const y of [2,29,81,108,114]){
        beam(W(s,side*17.8,y),W(s,side*24.2,y),10.8,0xfdfaff,1.7);
        beam(W(s,side*17.8,y-.9),W(s,side*24.2,y-.9),11,lantern(s),.42);
      }
      cylinder(crown,3.1,2.8,pearl);
      cylinder(raise(crown,3.1),.72,4.4,red);
    }
    for(const [i,j,bow] of [[10432,piers[0],22],[piers[0],piers[1],91],[piers[1],11364,14]]){
      const cable=(s:number)=>{
        const t=(s-i)/(j-i);
        return slide(raise(P(i),i<piers[0]?1:112),raise(P(j),j>piers[1]?1:112),t).sub(new V(0,bow*4*t*(1-t),0));
      };
      const n=Math.ceil((j-i)/12);
      for(let k=0;k<n;k++){
        const s=i+(j-i)*k/n,q=cable(s),end=cable(i+(j-i)*(k+1)/n);
        const hue=s>piers[1]?0x9ccefb:lantern(s);
        beam(q,end,1.46,0xeefaff);
        // The near underside is the part drivers actually see on approach.
        const trace=(p:Point)=>raise(p,-.38).addScaledVector(flat(track.sampleAt(s).right),-side*.34);
        beam(trace(q),trace(end),1.06,hue);
        for(let nudge=0;nudge<3;nudge++){
          const at=s+(j-i)*(nudge+.5)/(3*n); // sample below the cable, facing the carriageway
          const pin=slide(q,end,(nudge+.5)/3).addScaledVector(flat(track.sampleAt(s).right),-side*1.08);
          light(raise(pin,-1.12),at);
        }
        if(k>0){
          const pin=W(s,side*17.48,-1);
          beam(pin,q,.33,k%2?0xd6ebff:hue);
          const offset=flat(track.sampleAt(s).tangent).multiplyScalar(.81);
          beam(pin.clone().add(offset),q.clone().add(offset),.17,pearl,.17,true);
          beam(pin,raise(pin,3.58),1.18,deckBlue,1.28);
          beam(raise(pin,2.53),raise(pin,3.35),1.26,hue,1.36,true);
          if(q.y-pin.y>13)beam(slide(pin,q,3.5/(q.y-pin.y)),slide(pin,q,.29),.52,hue,.52,true);
          light(W(s,side*16.67,1.97),s);
          cylinder(q,1.17,1.48,k%4?0xf8fcff:gold);
        }
      }
    }
    // Twin maintenance rails run between the hanger shoes above the parapet.
    for(let s=10432;s<11364;s+=16){
      const end=Math.min(s+16,11364),x=side*17.21;
      beam(W(s,x,1.46),W(end,x,1.46),.28,0xffbd6b,.21);
      beam(W(s,x,2.12),W(end,x,2.12),.28,pearl,.19,true);
    }
    // Shielded amber reflectors remain visible under the cool tower wash.
    for(let s=10416;s<11852;s+=24){
      const x=side*(track.wallAt(s)+.16);
      beam(W(s,x,.92),W(s+1.85,x,.92),.33,0xffc681,.18,true);
      if(s>=11280&&s<11760){
        beam(W(s,x,1.02),W(s,x,1.92),.22,steel,.24,true);
        beam(W(s,x,1.92),W(s,x,2.34),.48,ice,.62,true);
      }
    }
    sweep(10407,11862,6,()=>[[side*16.4,-1.4,deckBlue],[side*18,-1.4,ice],[side*18,-1.69,
      deckBlue],[side*18,-4.6,0x203659],[side*12,-4.6,0]]);
    for(let s=10407;s<11862;s+=15){
      const x=side*18;
      beam(W(s,x,-4.6),W(s+15,x,-1.65),.44,pearl);
      beam(W(s,x,-1.65),W(s+15,x,-4.6),.44,pearl);
    }
  }
  for(const s of piers){
    for(const y of [-6,28,81,107]){
      const l=W(s,-21,y),r=W(s,21,y);
      beam(l,r,6,0xf8fbff,5);
      beam(raise(l,-2.6),raise(r,-2.6),6.4,lantern(s),.57);
      if(y>0){
        const approach=flat(track.sampleAt(s).tangent).multiplyScalar(-3.14);
        const edge=(p:Point,h:number)=>raise(p,h).add(approach);
        beam(edge(l,1.96),edge(r,1.96),.34,lantern(s),.75);
        for(let j=-7;j<=7;j++){
          light(edge(W(s,j*2.4,y),.3),s+Math.abs(j)*3+y*.42);
        }
        beam(edge(l,-1.65),edge(r,-1.65),.34,0x7699bc,.34);
      }
      if(y===28||y===81)for(const k of sides)beam(W(s,21*k,y+10),W(s,11*k,y),4.8,deckBlue,3.1);
      if(y<0)continue;
      // Flared haunches carry the transverse box-girder. A curved steel
      // soffit catches the same wash as the tower at either end of the span.
      const drop=y===28?13:8;
      for(const k of sides){
        const spring=(i:number,depth:number)=>W(s,k*(8+11.7*Math.sin(i*Math.PI/12)),y-2.5-drop*(1-Math.cos(i*Math.PI/12))+depth);
        for(let i=0;i<6;i++){
          beam(spring(i,.98),spring(i+1,.98),5.54,0xebf6ff,2.34);
          beam(spring(i,-.26),spring(i+1,-.26),5.76,lantern(s),.5);
        }
      }
      beam(W(s,-8,y-2.76),W(s,8,y-2.76),5.76,lantern(s),.5);
    }
  }
  // A separate fan of amber stays on the south bank. Stay anchors sit
  // clear of the racing surface even where the bridge curves away.
  const pylon=11692;
  for(const k of sides){
    const base=W(pylon,k*23),tip=raise(W(pylon,k*9),86);
    cylinder(level(base,2),8,7,steel);
    beam(level(base,5),base,6,steel);
    beam(base,tip,5,pearl,6);
    beam(raise(base,1),raise(tip,3),5.3,gold,2);
    cylinder(raise(tip,3),1.2,1,red);
    for(let j=0;j<24;j++){
      const p=slide(base,tip,.08+j*.039);
      light(p.addScaledVector(flat(track.sampleAt(pylon).tangent),-3.5),pylon+2*j);
    }
    for(const d of sides)for(let j=1;j<=12;j++){
      beam(slide(base,tip,.53+j*.038),W(pylon+d*(19+j*9),k*(20+j*.84),-1.5),.42,gold);
      beam(W(pylon+d*(19+j*9),k*15,-1.5),W(pylon+d*(19+j*9),k*(20+j*.84),-1.5),1.3,steel);
    }
  }
  beam(W(pylon,-11,84),W(pylon,11,84),5,pearl,3.2);
  for(let s=10477;s<11877;s+=50){
    if(s>10657&&s<11232||Math.abs(s-pylon)<18)continue;
    const p=W(s,0,-4);
    beam(level(p,-1),p,6,steel,9);
    beam(W(s,-16,-3.2),W(s,16,-3.2),6,steel,3);
  }
  // A single wave travels down the span faster than the field. Each lamp
  // settles to gold as the next stretch comes alive, without flashing.
  const plane=new T.PlaneGeometry(1,1),geometry=new T.InstancedBufferGeometry();
  geometry.setAttribute('position',plane.attributes.position);
  geometry.setIndex(plane.index);
  geometry.setAttribute('fixture',new T.InstancedBufferAttribute(new Float32Array(lamps),4));
  geometry.instanceCount=lamps.length/4;
  const front={value:0};
  const material=new T.ShaderMaterial({
    uniforms:{front},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      attribute vec4 fixture;
      uniform float front;
      varying vec2 point;
      varying vec3 tint;
      void main(){
        vec4 lamp=modelViewMatrix*vec4(fixture.xyz,1.);
        float offset=front-fixture.w;
        float crest=1.-smoothstep(0.,104.,abs(offset));
        vec3 cold=mix(vec3(.08,.55,1.),vec3(.62,.16,1.),smoothstep(10500.,11200.,fixture.w));
        tint=mix(cold*.58,vec3(1.,.48,.10),smoothstep(-52.,85.,offset));
        tint=(tint+crest*vec3(.77,.65,.47))*(1.-smoothstep(750.,1120.,-lamp.z));
        lamp.xy+=position.xy*(7.+6.*crest);
        point=position.xy*2.;
        gl_Position=projectionMatrix*lamp;
      }`,
    fragmentShader:`
      varying vec2 point;
      varying vec3 tint;
      void main(){
        float r=dot(point,point);
        gl_FragColor=vec4(tint,1.3*exp(-42.*r)+.21*exp(-5.*r));
      }`
  });
  const show=new T.Mesh(geometry,material);
  show.name='Harbour • bridge light wave';show.frustumCulled=false;
  root.add(show);
  return (s:number)=>{
    show.visible=s>9960&&s<11880;
    front.value=10300+(s-10230)*1.29;
  };
}

// The outer berth is framed straight ahead on exit from the underpass.
// Two parked booms and one working-height boom break up the skyline before
// the driver turns towards the moving cranes on the inner quay.
function outerBerth({beam}:Yard){
  const vermilion=0xef5837,enamel=0xeae6d7,lamp=0xffe7a8;
  for(const [x,angle] of [[2410,.95],[2260,.17],[2110,1.13]]){
    const P=(u:number,y:number,z:number)=>new V(x+u,y,1452+z);
    for(const k of sides){
      const u=10*k;
      // Splayed portal, operator lift and red obstruction lights.
      for(const end of sides){
        beam(P(u*1.4,5,end*23),P(u,51,end*14),3.4,vermilion);
        beam(P(u*1.4,7,end*23),P(u*1.4,11,end*23),5,steel);
        beam(P(u,52,end*14),P(u,85,15),2.3,enamel);
        beam(P(u,85,15),P(u,52,-43),.62,pearl);
      }
      beam(P(u,84,15),P(u,88,15),2,vermilion);
      beam(P(u,88,15),P(u,89.6,15),1.55,red);
      beam(P(u,27,-19),P(u,27,19),1.9,vermilion);
      beam(P(u,52,-47),P(u,52,19),3,vermilion,4);
      for(let i=0;i<6;i++){
        const z=i*11-46;
        beam(P(u,50,z),P(u,50,z+5),1,lamp,.55);
      }
      const jib=(r:number,h:number)=>P(u,52+r*Math.sin(angle)+h*Math.cos(angle),19+r*Math.cos(angle)-h*Math.sin(angle));
      for(let i=0;i<8;i++){
        for(const h of [0,4])beam(jib(i*10,h),jib(i*10+10,h),1.15,i%2?enamel:vermilion);
        beam(jib(i*10,i%2?4:0),jib(i*10+10,i%2?0:4),.85,vermilion);
      }
      for(const r of [39,72])beam(P(u,86,15),jib(r,4),.47,pearl);
      beam(jib(79,4),jib(81,4),1.6,red);
      for(const r of [0,40,80]){
        const p=jib(r,0);
        if(k>0)beam(p,new V(x-u,p.y,p.z),1.6,enamel);
      }
    }
    beam(P(-11,86,15),P(11,86,15),2.7,vermilion);
    beam(P(-12,57,-32),P(12,57,-32),13,enamel,7);
    beam(P(-11,57,-38.6),P(11,57,-38.6),.36,dark,3);
    for(let i=-4;i<=4;i++)beam(P(i*2.3-.91,57,-39),P(i*2.3+.91,57,-39),.4,i%3?lamp:ice,2.1);
    beam(P(-12,50,-15),P(12,50,-15),5,vermilion,6);
    for(const k of sides){
      beam(P(9*k,49,-17.7),P(9*k,52,-17.7),3,lamp);
      beam(P(10*k,25,-18),P(-10*k,50,-14),1.15,enamel);
    }
  }
}

function terminal(track:SpeedwayTrack,root:T.Group,{beam,crate,cylinder,cargo,logistics}:Yard){
  // Dock sheds with pitched roofs, glazed clerestories and shuttered bays.
  beam(new V(2250,-1,967),new V(2530,-1,967),210,0x394359,6);
  for(const [x,z] of [[2350,911],[2474,963],[2340,1021]]){
    const P=(dx:number,y:number,dz:number)=>new V(x+dx,y,z+dz);
    beam(P(-15,7,0),P(15,7,0),42,0x636979,10);
    const side=x<2390?1:-1;
    for(const k of sides){
      beam(P(0,15.2,0),P(k*17,11.9,0),44,0x414c61,.5);
      for(let i=-20;i<=20;i+=4)beam(P(0,15.43,i),P(k*17,12.14,i),.19,0x8691a6,.18,true);
      for(let j=0;j<5;j++){
        const span=29-5.9*j;
        beam(P(-span/2,12.25+j*.59,k*20.9),P(span/2,12.25+j*.59,k*20.9),.3,j===1?0xdca56c:steel,.61);
      }
    }
    beam(P(-2,15.6,0),P(2,15.6,0),36,0xc3c6c4,1.15);
    for(const k of [-14,0,14]){
      beam(P(15*side,6,k-5),P(15*side,6,k+5),.5,dark,8);
      for(let j=0;j<14;j++)beam(P(15.3*side,2.5+j*.5,k-4.7),P(15.3*side,2.5+j*.5,k+4.7),.15,0x526076,.41,true);
      beam(P(16*side,10,k-5),P(16*side,10,k+5),2,0xb56036,.55);
      beam(P(16*side,9.6,k-4),P(16*side,9.6,k+4),.6,0xffdfac,.2);
      for(let j=-3;j<=3;j++)beam(P(15.25*side,10.6,k+j*1.4),P(15.25*side,11.6,k+j*1.4),1.26,j===1?steel:0xffd396,.25);
      crate(x-28*side,3.36,z+k,k===0?0x984d40:0x456b87);
    }
  }
  // Storage tanks and pipe racks turn the chicane exit into a service road.
  beam(new V(2260,-.5,1179),new V(2370,-.5,1179),214,0x41465a,7);
  for(const x of [2290,2341])for(const z of [1100,1150,1200]){
    const height=x===2290?32:19;
    const tank=(y:number,r:number,h:number,c:number)=>cylinder(new V(x,y,z),r,h,c);
    tank(3+height/2,17,height,0xabb3be);
    for(const f of [.06,.34,.67,.94])tank(3+height*f,17.3,.35,0x53617a);
    tank(height,17.1,1.6,0x914c40);
    tank(height+3,17.5,.6,0x576276);
    tank(height+3.65,15,.8,0x87919e);
    tank(height+4.5,2,1,pearl);
    for(const k of sides)beam(new V(x-11,5,z+17.6*k),new V(x+25,5,z+17.6*k),.94,steel);
    for(let i=0;i<14;i++){
      const q=(j:number)=>new V(x+16*Math.cos(Math.PI*j/7),height+4.5,z+16*Math.sin(Math.PI*j/7));
      beam(q(i),q(i+1),.14,0xf1aa56,.14,true);
      beam(q(i),raise(q(i),-1.4),.13,steel,.13,true);
    }
  }
  const pad=4.4;
  beam(new V(1930-quayOffset,1.2,1477),new V(2950-quayOffset,1.2,1477),384,0x343a57,6.4);
  beam(new V(1930-quayOffset,4.31,1285),new V(2950-quayOffset,4.31,1285),1.1,gold,.45);
  // Reject whole stacks, including their doors, before placing a single
  // container. This also allows the dock bends to be retuned independently.
  const edge=track.samples.filter(({s},i)=>s>7790&&s<9512&&i%3===0);
  // A handling lane separates each pair of back-to-back stacks. Neighbours
  // share a shipping line and a tier level, with short runs missing a load.
  const colours=[0x90493e,0x536981,0xb3ada2,0x3f6770,0xa35d42,0x465066,0x756b60];
  for(let x=1950;x<2942;x+=13)for(let bay=0;bay<6;bay++)for(let row=0;row<2;row++){
    const z=1347+bay*17+row*3;
    if(x>2000&&x<2240&&z<1402||x>2820&&z<1430)continue;
    let d=Infinity;
    for(const {pos} of edge)d=Math.min(d,(x-quayOffset-pos.x)**2+(z-pos.z)**2);
    if(d<31*31||d>119*119)continue;
    const group=Math.floor((x-1950)/78);
    if(group%3===2&&bay%3===1)continue;
    const tiers=2+(group*5+bay*7)%4-((x+row)%5===0?1:0);
    for(let j=0;j<tiers;j++){
      const colour=colours[(group*3+bay*5+(j===tiers-1?1:0))%colours.length];
      crate(x-quayOffset,pad+j*2.72+1.36,z,colour);
    }
  }
  // Service routes, crane bogie rails and high-mast apron lighting.
  for(const z of [1290,1384])for(const dz of [-1,1]){
    beam(new V(1500,pad+.1,z+dz),new V(1760,pad+.1,z+dz),.21,0xc3bcab,.19);
  }
  for(let x=1480;x<2340;x+=104){
    const z=x<1780?1401:1343;
    beam(new V(x,pad,z),new V(x,27,z),.48,steel);
    beam(new V(x-4,27,z),new V(x+4,27,z),1.2,steel,.7);
    for(const dx of [-3,-1,1,3]){
      beam(new V(x+dx,26.65,z-.3),new V(x+dx,27.25,z-1),1.5,0xffe4ad,.55);
    }
  }
  for(let x=1780;x<2270;x+=13){
    beam(new V(x,4.45,1340),new V(x+8,4.45,1340),.2,gold,.08,true);
    beam(new V(x,4.45,1291),new V(x+8,4.45,1291),.2,pearl,.08,true);
  }
  const crane=0xbd5034,jobs:((clock:number)=>void)[]=[];
  const cube=new T.BoxGeometry(),mat=new T.MeshBasicMaterial();
  const freight=new T.InstancedMesh(cargo,logistics,3),loads:T.Matrix4[]=[];
  freight.name='Quay • suspended containers';
  freight.boundingSphere=new T.Sphere(new V(2120-quayOffset,20,1285),103);
  root.add(freight);
  for(const berth of [2050,2120,2190]){
    const x=berth-quayOffset;
    const P=(u:number,y:number,z:number)=>new V(x+u,y,1285+z);
    for(const k of sides){
      for(const z of [5,99]){
        const a=P(k*8,pad,z),b=P(k*8,54,15+(z-5)*.57);
        beam(a,b,3.25,crane);
        beam(a,raise(a,3.5),4.3,dark,6);
        beam(raise(a,12),P(k*8,29,52),1.1,pearl);
      }
      // Lattice boom, maintenance walkways and warm underside work lights.
      for(let i=0;i<19;i++){
        const z=-68+i*8;
        beam(P(k*8,54+(i%2)*3,z),P(k*8,57-(i%2)*3,z+8),.43,0xc57657);
        if(i%3===0){
          beam(P(k*8,50,z),P(k*8,49.5,z+2),1,0xffdf9e);
          beam(P(k*9.5,54,z),P(k*9.5,55.2,z),.17,pearl,.17,true);
        }
      }
      beam(P(k*8,57,-68),P(k*8,57,84),.53,crane);
      beam(P(k*9.5,55.2,-68),P(k*9.5,55.2,84),.14,pearl,.14,true);
      beam(P(k*9.1,54,-68),P(k*9.1,54,84),1.2,steel,.28);
      for(const z of [5,99]){
        beam(P(k*8,6,z-5),P(k*8,6,z+5),4,steel,2.9);
        for(let j=-4;j<5;j+=2)beam(P(k*8,5,z+j-.7),P(k*8,5,z+j+.7),4.4,dark,1.2,true);
      }
      beam(P(k*8,52,-68),P(k*8,52,84),2.1,crane,3.5);
      beam(P(k*8,50,-68),P(k*8,50,84),.68,gold);
      beam(P(k*8,54,16),P(k*8,83,16),3.6,pearl);
      for(const z of [-67,-35,-8,51,79])beam(P(k*8,83,16),P(k*8,54,z),.51,steel);
    }
    for(const z of [-66,-45,-25,0,20,40,60,80])beam(P(-9,52,z),P(9,52,z),2.2,pearl);
    beam(P(-9,83,16),P(9,83,16),3.24,red);
    beam(P(-7,47,75),P(7,47,75),13,pearl,6.8);
    beam(P(-7,47,68),P(7,47,68),.8,0x324379,3.4);
    // The centre crane works the fourth bay aboard the moored vessel.
    // Outer trolleys run shorter shuttles and stay clear of the bridge.
    const mid=berth===2120;
    const trolley=new T.InstancedMesh(cube,mat,12);
    trolley.name='Quay crane • trolley and spreader';
    trolley.boundingSphere=new T.Sphere(P(0,29,0),75);
    [steel,0xff9e13,dark,dark,dark,dark,0xffda52,0xffda52,ice,ice,0xfff8be,0xfff8be]
      .forEach((c,i)=>trolley.setColorAt(i,new T.Color(c)));
    root.add(trolley);
    const m=new T.Matrix4(),id=loads.length;
    loads.push(new T.Matrix4());
    freight.setColorAt(id,new T.Color([0x00afbd,0xff5722,0xfeba21][id]));
    jobs.push(time=>{
      // Rise vertically, carry at clearance height, then settle on the
      // receiving surface. Reverse the sequence with a pause at each end.
      const t=12-Math.abs((time+[7,1.4,0][id])%24-12);
      const ease=(a:number,b:number)=>T.MathUtils.smoothstep(t,a,b);
      const carry=ease(3,9);
      const z=mid?1258.925+carry*(1306-1258.925):
        id===2?1271+carry*58:1269+carry*28;
      const pickup=mid?15.24:17,clearance=mid?27:23;
      const bottom=pickup+(clearance-pickup)*ease(.5,3)-(clearance-(mid?pad:16))*ease(9,11.5);
      const y=bottom+3.19;
      const cx=mid?x+.74:x;
      loads[id].makeScale(12.15,2.72,2.47).setPosition(cx,bottom+1.36,z);
      freight.setMatrixAt(id,loads[id]);
      const part=(i:number,u:number,v:number,w:number,h:number,d:number)=>
        trolley.setMatrixAt(i,m.makeScale(w,h,d).setPosition(cx+u,v,z));
      part(0,0,49,16,2,6);
      part(1,0,y,12.28,.94,2.61);
      const length=48-y;
      for(let i=0;i<4;i++)trolley.setMatrixAt(i+2,m.makeScale(.21,length,.21).setPosition(
        cx+(i%2?5.53:-5.53),48-length/2,z+(i<2?1:-1)));
      for(let i=0;i<2;i++){
        const k=i?1:-1;
        part(6+i,6*k,y,.46,1.08,2.83);
        part(8+i,5*k,y+.51,.81,.26,2.66);
        part(10+i,6.6*k,47.92,1.81,.23,3.7);
      }
      trolley.instanceMatrix.needsUpdate=true;
    });
  }
  for(const update of jobs)update(0);
  let clock=0;
  return (dt:number,s:number)=>{
    // Start the lift on the approach. A stopped car still sees the cycle.
    if(s<8460||s>10000){
      if(clock===0)return;
      clock=0;
    }else clock+=dt;
    for(const update of jobs)update(clock);
    freight.instanceMatrix.needsUpdate=true;
  };
}

// Airport cargo screening portals. The ring at bumper height has exactly
// the same centre and radius as the swept collision test, even on the bank.
// The apex is hidden from the approach. Repeat the first turn direction
// above the outside wall, with a second colour for the reversal at the airport.
function crestWarnings(track:SpeedwayTrack,{beam,sweep}:Yard){
  for(const [s,turn] of [[8750,-1],[8816,-1],[8940,1],[12098,-1],[12166,-1],[12242,-1]]){
    const edge=-turn*(track.wallAt(s)+.6);
    const at=(dx:number,y:number)=>track.trackToWorld(s,edge+dx,y);
    beam(at(0,1),at(0,5),.38,steel);
    beam(at(-2.3,4.6),at(2.3,4.6),.36,dark,2.8);
    const face=(dx:number,y:number)=>at(dx,y).addScaledVector(track.sampleAt(s).tangent,-.26);
    for(const x of [-1,1])for(const k of sides)
      beam(face(x-turn*.51,4.6+k),face(x+turn*.51,4.6),.3,turn<0?gold:ice,.4);
  }
  // Wrap the home crowd and the illuminated balcony around the final bend.
  sweep(12212,12340,4,()=>[
    [12,0,dark],[12,3.56,ice],[12.22,3.62,steel],[16.8,6.56,dark],
    [16.8,9.28,0x35446a],[11.65,9.98,0xff427f],[11.65,10.33,0xffffff],
    [11.65,10.45,pearl],[17.25,9.78,steel],[17.25,0,dark]
  ]);
  for(let s=12216;s<12340;s+=8){
    const rail=(d:number,y:number)=>track.trackToWorld(s+d,track.wallAt(s+d)+.12,y);
    // Double chevrons point along the exit on the outside of the left turn.
    for(const dx of [-1.1,1.1])for(const k of sides)
      beam(rail(dx+.84,2.11),rail(dx-.6,2.11+k*.94),.18,0xffdf56,.42);
    beam(track.trackToWorld(s,12.2,9.81),track.trackToWorld(s,16.7,9.13),.29,ice,.21);
    beam(track.trackToWorld(s,16.6,6.24),track.trackToWorld(s,16.6,9.41),.31,pearl);
  }
  // The concrete abutments sit behind the continuous collision wall.
  for(const side of sides)sweep(12204,12340,3,s=>{
    const x=side*(track.wallAt(s)+.4);
    return [[x,0,dark],[x,3.12,side>0?0xff367d:ice],[x,3.27,pearl],
      [x,3.44,steel],[x+side*1.22,3.44,steel],[x+side*1.22,0,steel]];
  });
}

function tollPlazas(track:SpeedwayTrack,{post,beam,cylinder,install}:Yard){
  const {rows,radius}=track.course.hall!;
  const amber=0xffb620,white=0xfff8e7,green=0x4affac;
  // Both toll plazas share one sheet. Each lane occupies the full UV width
  // so the text can be reversed independently of its mirrored surroundings.
  const canvas=document.createElement('canvas');
  canvas.width=128;canvas.height=64;
  const c=canvas.getContext('2d')!;
  c.textAlign='center';c.textBaseline='middle';
  for(const [i,label] of ['ETC 専用','一 般'].entries()){
    c.fillStyle=i?'#00895e':'#6536da';c.fillRect(0,32*i,128,32);
    c.fillStyle='#fff';c.font='bold 25px sans-serif';c.fillText(label,64,17+32*i,118);
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const xyz:number[]=[],uv:number[]=[],idx:number[]=[];
  rows.forEach(([s,...columns],i)=>{
    const n=i%(rows.length/2),entry=n===0,exit=n===rows.length/2-1;
    const frame=track.sampleAt(s),back=frame.tangent.clone().negate();
    const at=(x:number,y:number,z=0)=>track.trackToWorld(s,x,y).addScaledVector(frame.tangent,z);
    // The deck is cambered. Use its orthogonal frame for the canopy,
    // booths, scanners and vertical barrier arms, including on the descent.
    const basis=new T.Matrix4().makeBasis(frame.right,frame.up,back);
    function box(x:number,y:number,z:number,w:number,h:number,d:number,col:number,detail=false){
      post(basis.clone().scale(new V(w,h,d)).setPosition(at(x,y,z)),col,detail);
    }
    const accent=i<rows.length/2?ice:0xff9064;
    if(entry||exit){
      const depth=entry?12:2.4,front=-depth/2;
      box(0,7.68,0,33,1.12,depth,dark);
      box(0,8.32,0,33.6,.24,depth+.6,pearl);
      box(0,7.89,front-.06,33.2,.21,.16,accent);
      box(0,7.21,front-.08,33.2,.12,.18,white);
      const edges=[-track.wallAt(s),...columns,track.wallAt(s)];
      for(let lane=0;lane<4;lane++){
        const x=(edges[lane]+edges[lane+1])/2;
        const general=lane===0||lane===3;
        const z=front-.25;
        box(x,6.32,z,4.94,1.69,.36,0x101827);
        const first=xyz.length/3;
        for(const k of [-1,1])for(const j of [-1,1]){
          xyz.push(...at(x-.62+j*1.62,6.32+k*.65,z-.20).toArray());
          uv.push(j<0?.01:.99,(general?.25:.75)+k*.221);
        }
        idx.push(first,first+1,first+2,first+2,first+1,first+3);
        box(x+1.66,6.49,z-.23,.23,.73,.08,green);
        for(const k of sides)beam(at(x+1.66,5.87,z-.24),at(x+1.66+k*.48,6.39,z-.24),.16,green,.16);
        if(entry)for(const k of sides)box(x+k*1.54,7.06,0,.23,.11,10.7,white);
      }
    }
    for(const x of columns){
      // No continuous island between drums. Every divider is independently
      // collidable and the gaps between rows stay open.
      const booth=entry||exit;
      cylinder(at(x,.51),radius,1.34,dark);
      cylinder(at(x,.58),radius+.008,.54,amber);
      cylinder(at(x,1.05),radius+.008,.15,white);
      if(booth){
        box(x,4.97,.45,.67,4.45,.66,steel);
        box(x,1.58,0,1.52,1.03,1.47,pearl);
        box(x,2.59,0,1.46,1.17,1.43,0x123b55);
        box(x,2.83,-.73,1.28,.22,.04,0x55b9cc);
        box(x,3.27,0,1.89,.24,1.8,dark);
        box(x,3.41,0,1.94,.1,1.84,accent);
        for(const k of sides){
          box(x+k*.71,2.59,-.72,.08,1.15,.08,pearl,true);
          box(x+k*.87,1.66,0,.25,1.14,.66,amber);
          for(let j=0;j<7;j++)box(x+k*.87,2.43+j*.47,0,.13,.47,.14,j%2?red:white);
          box(x+k*.86,1.82,-.35,.19,.23,.06,green);
        }
      }else{
        box(x,1.58,0,.46,.98,.46,steel);
        box(x,2.09,0,.53,.19,.54,accent);
      }
      if(entry)for(let j=0;j<3;j++)for(const k of sides){
        const z=-4-j*3.4;
        const mark=(d:number,dx:number)=>track.trackToWorld(s+d,x+dx,.065);
        beam(mark(z-1.1,0),mark(z+.58,k*.93),.28,amber,.045);
      }
    }
  });
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
  const signs=new T.Mesh(g,new T.MeshBasicMaterial({map,side:T.DoubleSide}));
  signs.name='Harbour • airport toll lanes';install(signs);
  return ()=>{map.repeat.x=track.direction;map.offset.x=track.direction<0?1:0};
}

function airport(track:SpeedwayTrack,{beam,cylinder}:Yard){
  const axis=track.trackToWorld(9832,0);
  const P=(x:number,y:number,z:number)=>new V(axis.x+x,9+y,axis.z+z);
  // A reclaimed island and a line of approach piers lead to the airstrip.
  beam(P(-55,-5,65),P(-55,-5,1610),480,0x41555a,9.7);
  beam(P(0,-.4,63),P(0,-.4,1605),64,0x35415b,.8);
  for(let i=0;i<64;i++){
    const z=65+i*22;
    for(const k of sides){
      beam(P(k*28,.03,z),P(k*28,.03,z+22),.66,pearl,.075);
      beam(P(k*30,.12,z),P(k*30,.12,z+1.3),1.4,i<5?0x52ffab:0xffffff,.58);
      if(i<4){
        beam(P(k*(5+i*6),.03,76),P(k*(5+i*6),.03,102),3,pearl,.08);
        beam(P(k*(4+i*7),.15,68),P(k*(4+i*7),.15,69),1.73,0x5dffbe,.76);
      }
    }
    beam(P(0,.05,z),P(0,.05,z+12),1.2,0xffedb3,.1);
  }
  for(let z=-395;z<55;z+=18){
    if(Math.abs(z)<25)continue;
    beam(P(0,-10,z),P(0,0,z),.67,steel);
    beam(P(-7,0,z),P(7,0,z),.87,dark,.67);
    for(const k of [-6,-3,0,3,6])beam(P(k,.43,z),P(k,.94,z),1.14,z<-100?gold:red,1.14);
  }
  for(const x of [-232,115]){
    const p=P(x,0,120);
    for(const [y,r,h,c] of [[3,12,7,steel],[24,6.5,42,pearl],[42,10,5,steel],[45,12,1,gold],
      [48,13,5,0x2c5d8e],[51,14,1.3,ice],[52,13,1,pearl],[55,4,6,steel],[62,.5,12,pearl],[68,.84,1,red]]){
      cylinder(raise(p,y),r,h,c);
    }
    for(let j=0;j<16;j++){
      const a=j*Math.PI/8,q=p.clone().add(new V(13*Math.cos(a),0,13*Math.sin(a)));
      beam(raise(q,45),raise(q,51),.57,pearl);
    }
    for(const z of [210,290,370]){
      beam(P(x-54,7,z),P(x+54,7,z),72,steel,15);
      beam(P(x-54,15,z),P(x+54,15,z),73,pearl,2);
      beam(P(x-53,11,z-36),P(x+53,11,z-36),.55,ice,1);
      for(let i=-38;i<42;i+=19)beam(P(x+i,6,z-36),P(x+i+16,6,z-36),.68,0x1b2943,9);
    }
  }
}

// Reclaimed shoreline and terraces under the uphill district. Build each
// plinth below the lowest road edge in its footprint, including bank.
function shore(track:SpeedwayTrack,{beam}:Yard){
  const cells=new Map<string,{x:number,z:number,top:number,cap:number}>();
  const size=44;
  for(let i=0;i<track.samples.length;i+=3){
    const {pos,s,bank}=track.samples[i];
    if(s>7170&&s<11882)continue;
    const raised=s>2080&&s<5060;
    const hill=s>5000&&s<6916;
    const u=Math.round(pos.x/size),v=Math.round(pos.z/size);
    for(let j=u-4;j<=u+4;j++)for(let k=v-4;k<=v+4;k++){
      const x=j*size,z=k*size,d=Math.hypot(x-pos.x,z-pos.z);
      if(d>170)continue;
      const key=j+','+k;
      let cell=cells.get(key);
      if(!cell)cells.set(key,cell={x,z,top:0,cap:100});
      if(d<59)cell.cap=Math.min(cell.cap,pos.y-18*Math.abs(bank)-2.1);
      if(s<1140||s>11882||s>6980)continue;
      const top=raised?3:hill?pos.y-7-.45*Math.max(d-36,0):4;
      cell.top=Math.max(cell.top,top);
    }
  }
  for(const {x,z,top,cap} of cells.values()){
    const y=Math.min(top,cap);
    if(y<1)continue;
    beam(new V(x,-2,z),new V(x,y,z),size,y>8?0x264356:0x252d48,size);
  }
}
