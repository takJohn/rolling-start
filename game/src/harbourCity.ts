import { PLAYER_LIVERY } from './carMesh';
import { harbourCulling } from './harbourCulling';
import { openingView } from './harbourSightline';
import { blossoms } from './harbourBlossoms';
import { fashionLots, fashionSigns } from './harbourFashion';
import { koiScreens } from './harbourKoi';
import {campaigns} from './harbourAds';
import { crossStreets, mouth, streetNames, streets as junctions } from './harbourStreets';
import * as T from 'three';
import type { SpeedwayTrack } from './track';
import { brands, sponsorBoard } from './sponsors';

type Point = T.Vector3;
type Tile = [number,number,number,number];
type Instance = {m:T.Matrix4, colour:number, tile:Tile, range:number};
const blank:Tile=[0,0,0,0], up=new T.Vector3(0,1,0);
// Zero-area tiles opt solid walls into the night atlas. Front elevations
// of shops keep their existing signs, murals and brand colours.
const returnWall:Tile=[1,0,0,0],quayLobby:Tile=[2,0,0,0];
const W=2048,H=1536;
// Negative tile IDs flag waving light sticks (-1) or falling paper (-2).
const baton:Tile=[-1,0,0,0];
const white=0xffffff, ink=0x202444, steel=0x4b5a82;
const neon=[0x4df3ff,0xffdd81,0xff499d,0x51ffcb,0xff805d,0xaca9ff];

// One box batch per block. Non-repeating lettering is reversed in the shader
// when the scene is mirrored. Glass and masonry tile at real-world scale.
function districts(root:T.Group,map:T.Texture){
  const mirror={value:1},time={value:0};
  const mat=new T.MeshBasicMaterial({map});
  mat.customProgramCacheKey=()=> 'harbour-city-lighting-v4';
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{mirror,time});
    // Preserve points of light on the far bank even in the blue haze.
    shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',`
      #ifdef USE_FOG
        // The lantern is a light source. Keep a trace of marine haze over
        // the luminous rings, then fade them out before the skyline culls.
        float veil=led< -2.5 ? mix(.12,1.,smoothstep(1000.,1100.,vFogDepth)) : 1.;
        float mist=veil*smoothstep(fogNear,fogFar,vFogDepth);
        float glow=max(gl_FragColor.r,max(gl_FragColor.g,gl_FragColor.b));
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*.77,mist*(.96-.35*smoothstep(.25,.8,glow)));
        // Broken marine layer across the high-rises. The upper floors
        // reappear above it, leaving the roofs and antenna lights clear.
        if(skylinePoint.y>77.&&skylinePoint.y<190.){
          vec2 drift=skylinePoint.xz*.014+time*vec2(.044,-.012);
          float bank=sin(drift.x+sin(drift.y))+sin(1.6*drift.y+.5*drift.x);
          float layer=abs(skylinePoint.y-132.-11.*bank-4.*sin(drift.x*4.+drift.y));
          float vapour=(1.-smoothstep(3.,29.,layer))*smoothstep(-1.7,.9,bank)*smoothstep(58.,235.,vFogDepth);
          gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.42,.47,.68),vapour*.53*veil);
        }
      #endif
    `);
    shader.vertexShader='attribute vec4 tile; flat varying vec4 pane; flat varying float led; varying vec2 wallUV; flat varying vec4 flood; varying vec3 skylinePoint; uniform float mirror,time;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec3 dim = vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      bool lobby=tile.z==0. && tile.x==2.;
      bool cladding=tile.z==0. && tile.x==1. && normal.z<.5;
      bool relief=(lobby||cladding) && abs(normal.y)<.5;
      bool facade=tile.w<0. || relief;
      bool letter=tile.z>0. && !facade;
      // Round walls unwrap the circumference continuously across facets.
      float w=tile.y<0. ? .5*(dim.x+dim.z) : (abs(normal.z)>.5 ? dim.x : dim.z);
      pane=abs(tile);
      led=0.;
      wallUV=uv;
      skylinePoint=(instanceMatrix*vec4(position,1.)).xyz;
      flood=vec4(0.);
      vec2 site=instanceMatrix[3].xz;
      float id=fract(dot(site,vec2(.0631,.0377)));
      if(relief){
        // Reuse three existing grids of staggered warm and cool windows.
        pane=vec4(256.*floor(id*3.),1024.,256.,512.);
      }
      if(facade && abs(normal.y)<.5 && (dim.y>7. || relief)){
        // Assign lighting by building, independent of camera and mirror.
        float office=step(300.,pane.w);
        vec3 hue=id<.22?vec3(.03,.69,1.):id<.41?vec3(.65,.12,1.):
          id<.59?vec3(1.,.08,.32):id<.78?vec3(1.,.49,.09):vec3(.04,1.,.63);
        float tall=smoothstep(32.,95.,dim.y);
        float style=fract(id*5.31);
        // Leave some towers quiet. Other blocks have warm recessed lighting,
        // a coloured cornice or a pair of luminous corner fins.
        float glow=relief ? .28 : mix(.047,.156,office)*step(.14,style);
        vec3 tint=style<.39 ? vec3(1.,.52,.22) : hue;
        flood=vec4(mix(vec3(1.,.43,.15),tint,office)*glow,relief?1.:tall);
        if(tile.y>=0. && office>.5 && (relief||dim.y>24.)){
          if(style>.75)led=-2.;
          else if(style>.48||relief)led=-1.;
        }
        if(tile.y<0.)wallUV.x=.5;
      }
      if(facade){
        // The two atlas families have fourteen and seven storeys. Crop
        // short podiums instead of squeezing a whole skyscraper into them.
        float rows=pane.w>300.?14.:7.;
        vec2 span=max(vec2(.28,1./rows),vec2(w/24.,floor(dim.y/3.32+.5)/rows));
        if(tile.y<0.)span.x=max(1.,floor(span.x+.5));
        vec2 plot=instanceMatrix[3].xz;
        vec2 phase=fract(plot*vec2(.137,.285)+plot.yx*.031);
        vMapUv=uv*span+vec2(floor(phase.x*6.)/6.,floor(phase.y*rows)/rows);
        if(abs(normal.y)>.5) pane.z=0.;
      }else if(letter){
        if(abs(normal.z)<.5) pane.z=0.;
        if(mirror<0.) vMapUv.x=1.-vMapUv.x;
        led=tile.z>300. && pane.w!=152. && pane.w!=108. ? 1.:0.;
      }
    `).replace('#include <color_vertex>',`
      #include <color_vertex>
      if(!letter || pane.z==0.){
        vColor.rgb*=.82+.17*normal.z+.14*normal.x+.3*normal.y+.28*position.y;
        if(relief)vColor.rgb=mix(vColor.rgb,vec3(.92,.96,1.),lobby?.79:.61);
        if(facade && pane.z>0.){
          // Each office wing reflects its own mix of dusk blue and amber.
          float lit=fract(dot(instanceMatrix[3].xz,vec2(.098,.143)));
          vColor.rgb*=mix(vec3(.68,.81,1.),vec3(1.,.89,.72),lit);
          vColor.rgb*=.94+.14*normal.z;
        }
        if(tile.z>0. && pane.z==0.) vColor.rgb*=vec3(.042,.052,.108);
      }
    `);
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      if(tile.x< -8.5){
        if(normal.z>.5)led=2.;
      }else if(tile.x< -7.5){
        float beat=sin(time*7.8+tile.y);
        transformed.x+=(position.y+.5)*beat*1.47;
        transformed.y-=(position.y+.5)*(.42-.35*beat);
      }else if(tile.x< -6.5){
        // Warm light moves up the observatory's stacked lantern rings.
        led=-3.;
        float pulse=.5+.5*cos(tile.y*.37-time*1.36);
        vColor.rgb=mix(vec3(1.,.145,.026),vec3(1.,.65,.16),pulse)*1.78;
        vColor.rgb*=.88+.12*max(0.,normal.z);
        if(tile.y==0.)vColor.rgb=vec3(1.6,1.05,.48);
      }else if(tile.x< -5.5){
        float flash=sin(time*2.7+instanceMatrix[3].x*.013+instanceMatrix[3].z*.007);
        vColor.rgb*=.28+2.*smoothstep(.61,.97,flash);
      }else if(tile.x< -4.5){
        // The top edge stays pegged while the hem catches the sea breeze.
        transformed.z+=(.5-position.y)*1.45*sin(time*2.2+instanceMatrix[3].x+position.x);
      }else if(tile.x< -3.5){
        float phase=dot(instanceMatrix[3].xz,vec2(.61,.32));
        vColor.rgb*=.83+.13*sin(time*3.+phase)+.06*sin(time*9.+phase*4.);
      }else if(tile.x< -2.5){
        vColor.rgb*=.44+1.5*smoothstep(.18,.6,sin(time*7.));
      }else if(tile.x< -1.5){
        float phase=tile.y*6.283;
        float fall=fract(time*(.27+.06*sin(phase))+tile.y);
        float spin=time*7.+phase;
        transformed.xy=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*position.xy;
        transformed*=smoothstep(0.,.08,min(fall,1.-fall));
        transformed.x+=sin(phase+time*2.8)*4.;
        transformed.y+=(.5-fall)*25.;
      }else if(tile.x<0.){
        float beat=time*5.6+instanceMatrix[3].x*.4+instanceMatrix[3].z*.5;
        transformed.x+=(position.y+.5)*sin(beat)*1.45;
        transformed.y-=(position.y+.5)*.12*(1.-cos(beat*2.));
      }
    `);
    shader.fragmentShader='flat varying vec4 pane; flat varying float led; varying vec2 wallUV; flat varying vec4 flood; varying vec3 skylinePoint; uniform float time;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      if(led>1.5){
        // Pair of animated corner LEDs above the scramble crossing.
        vec2 q=wallUV-.5;
        vec3 rgb=vec3(.019,.015,.105);
        if(pane.y<.5){
          float sun=length(q*vec2(1.24,1.)-vec2(0.,.08));
          float lines=smoothstep(.08,.17,fract(q.y*18.-time*.34));
          rgb+=mix(vec3(1.,.038,.15),vec3(1.,.62,.035),wallUV.y)*
            (1.-smoothstep(.34,.35,sun))*max(smoothstep(-.17,.13,q.y),lines);
          float ridge=.07-.94*abs(q.x+.045)+.016*sin(q.x*32.);
          if(q.y<ridge)rgb=mix(vec3(.033,.048,.33),vec3(.88,.88,1.),smoothstep(-.082,-.069,q.y+.023*sin(q.x*44.)));
          if(q.y<-.29)rgb=vec3(.3,.025,.52)+vec3(.48,.08,.28)*smoothstep(.86,1.,sin(q.y*122.+cos(q.x*19.+time)));
        }else{
          float r=length(q*vec2(1.24,1.));
          float phase=atan(q.y,q.x+.00001)*3.-time*1.5;
          float spiral=r*21.+phase-1.4*sin(phase+time*.4);
          rgb+=mix(vec3(.04,.87,1.),vec3(.98,.034,.41),.5+.5*sin(phase))*
            smoothstep(.15,.86,sin(spiral))*(1.-smoothstep(.36,.56,r));
          rgb+=vec3(.84,1.,1.)*(1.-smoothstep(.07,.088,r));
        }
        diffuseColor.rgb=rgb;
      }else if (pane.z>0.) {
        vec2 atlas=vec2(${W}.,${H}.);
        vec2 size=(pane.zw-vec2(4.))/atlas;
        vec2 start=(pane.xy+vec2(2.))/atlas;
        vec2 at=start+fract(vMapUv)*size;
        vec2 src=vMapUv*size;
        if(led>.5) {
          float sweep=smoothstep(.78,.96,cos(6.283*(vMapUv.x-.27*vMapUv.y-time*.5)));
          diffuseColor.rgb*=.87+.55*sweep;
          if(pane.w==104.){
            float chase=fract(vMapUv.x*12.-time*2.);
            diffuseColor.rgb+=vec3(.16,.10,.10)*step(.7,chase);
          }
          if(pane.w==216.){
            float frame=mod(floor(time*7.),4.);
            at+=vec2(mod(frame,2.)*384.,floor(frame*.5)*216.)/atlas;
          }
          if(pane.w==96.) at.y+=mod(floor(time*.38+pane.x*.003),3.)*96./atlas.y;
        }
        diffuseColor*=textureGrad(map,at,dFdx(src),dFdy(src));
        if(any(greaterThan(flood.rgb,vec3(0.)))){
          // Grazing uplights on the returns, halo below the crown.
          float edge=abs(wallUV.x-.5)*2.;
          float foot=1.-smoothstep(.0,.64,wallUV.y);
          float cap=smoothstep(.77,1.,wallUV.y)*flood.w;
          float rim=smoothstep(.74,1.,edge);
          float wash=foot*(.22+.65*rim)+cap*1.24+rim*.32*flood.w;
          float windowLight=smoothstep(.13,.64,max(diffuseColor.g,diffuseColor.r));
          if(led<-.5){
            // Thin enamel strips fade with their pixel footprint, leaving
            // only a broad pool of light on distant buildings.
            float dist=led< -1.5 ? abs(edge-.87)*.5 : abs(wallUV.y-.91);
            float pixel=max(fwidth(dist),.0001);
            float core=1.-smoothstep(.002,.006+pixel,dist);
            float halo=1.-smoothstep(.0,.072,dist);
            wash+=halo*halo*.88+core*min(1.,.008/pixel)*3.6;
          }
          diffuseColor.rgb+=flood.rgb*wash*(1.-.87*windowLight);
        }
      }
    `);
  };
  type Shape='box'|'round'|'wedge'|'gable';
  const batches=new Map<string,{shape:Shape,items:Instance[]}>();
  function stamp(m:T.Matrix4,colour:number,tile:Tile=blank,range=1100,shape:Shape='box'){
    const e=m.elements;
    // Draw the tall silhouettes independently of street-level detail.
    // The camera frustum, rather than a city-block radius, clips the skyline.
    const rise=Math.abs(e[1])+Math.abs(e[5])+Math.abs(e[9]);
    // The first bend is visible from the grid well beyond normal trim range.
    const bendTrim=range<=480 && rise>10 && e[14]< -750 && e[14]>-1250 && e[12]>-300 && e[12]<150;
    const high=rise>45 || range>=780 && rise>32 || bendTrim;
    if(high)range=Number.MAX_VALUE;
    // Large features (portals, signs and vertical fins) must appear with
    // their building. Reserve the short range for the smallest fittings.
    const span=Math.max(rise,Math.hypot(e[0],e[2]),Math.hypot(e[8],e[10]));
    if(range<=480){
      if(span>=10)range=595;
      else if(range<=265)range=span>=2.5?295:205;
      else range=span>=4?420:340;
    }else if(span>=13 && range===780)range=1100;
    const size=shape!=='box'?660:range<=650?94:330;
    const key=high?'skyline/'+shape:shape+size+'/'+Math.floor(e[12]/size)+'/'+Math.floor(e[14]/size);
    let batch=batches.get(key);
    if(!batch)batches.set(key,batch={shape,items:[]});
    batch.items.push({m,colour,tile,range});
  }
  function form(shape:Shape,p:Point,a:number,w:number,h:number,d:number,c:number,t:Tile=blank){
    stamp(new T.Matrix4().makeRotationY(a).scale(new T.Vector3(w,h,d)).setPosition(p),c,t,1100,shape);
  }
  function box(p:Point,a:number,w:number,h:number,d:number,c:number,t?:Tile,range?:number){
    stamp(new T.Matrix4().makeRotationY(a).scale(new T.Vector3(w,h,d)).setPosition(p),c,t,range);
  }
  function beam(a:Point,b:Point,w:number,c:number,range=480){
    const z=b.clone().sub(a),length=z.length();
    if(length<.001)return;
    z.normalize();
    const x=(Math.abs(z.y)>.99?new T.Vector3(0,0,1):up.clone()).cross(z).normalize();
    stamp(new T.Matrix4().makeBasis(x,z.clone().cross(x),z)
      .scale(new T.Vector3(w,w,length)).setPosition(a.clone().lerp(b,.5)),c,blank,range);
  }
  // A soft rim just outside the lantern. Depth testing against the opaque
  // decks, tower walls and lantern itself keeps the glass band dark.
  let halo:T.Mesh|undefined;
  function lanternGlow(centre:Point){
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
      vertexShader:`
        varying vec2 radial;
        varying float fade;
        void main(){
          vec4 eye=modelViewMatrix*vec4(0.,0.,0.,1.);
          fade=1.-smoothstep(1000.,1100.,length(eye.xyz));
          radial=position.xy;
          eye.xy+=radial;
          gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader:`
        varying vec2 radial;
        varying float fade;
        void main(){
          float edge=max(0.,length(radial*vec2(1.,.95))-25.);
          float glow=1.-smoothstep(0.,9.,edge);
          gl_FragColor=vec4(1.,.51,.16,.56*fade*glow*glow);
        }`
    });
    material.forceSinglePass=true;
    halo=new T.Mesh(new T.PlaneGeometry(74,74),material);
    halo.name='Harbour • observatory halo';
    halo.position.copy(centre);
    root.add(halo);
  }
  function finish(){
    const shapes={box:new T.BoxGeometry(),round:new T.CylinderGeometry(.5,.5,1,16),
      wedge:new T.BoxGeometry(),gable:new T.BoxGeometry()};
    const uv=shapes.round.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*3);
    for(const shape of ['wedge','gable'] as const){
      const g=shapes[shape],pos=g.attributes.position;
      for(let i=0;i<pos.count;i++)if(pos.getY(i)>0){
        if(shape==='gable')pos.setX(i,0);
        else if(pos.getX(i)>0){
          pos.setY(i,.18);
          g.attributes.uv.setY(i,.68);
        }
      }
      g.computeVertexNormals();
    }
    const bend=new T.Vector3(-22,12,-550);
    const trim=harbourCulling();
    const cells=Array.from(batches.values(),({shape,items})=>{
      const skyline=items[0].range===Number.MAX_VALUE;
      items.sort(skyline?(a,b)=>a.m.elements[12]-b.m.elements[12]:(a,b)=>b.range-a.range || a.m.elements[14]-b.m.elements[14]);
      const g=shapes[shape].clone(),mesh=new T.InstancedMesh(g,mat,items.length);
      // Pixel rectangles and effect flags are exact signed integers.
      // Confetti batches retain their fractional animation phases.
      const tiles=items.some(item=>item.tile.some(n=>!Number.isInteger(n)))?
        new Float32Array(items.length*4):new Int16Array(items.length*4);
      const levels:{range:number,count:number}[]=[];
      items.forEach(({m,colour,tile,range},i)=>{
        mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(colour));
        tiles.set(tile,4*i);
        if(!i||range!==items[i-1].range)levels.push({range,count:i+1});
        else levels[levels.length-1].count++;
      });
      g.setAttribute('tile',new T.InstancedBufferAttribute(tiles,4));
      mesh.computeBoundingBox();mesh.computeBoundingSphere();
      const bounds=mesh.boundingBox!;
      // Group neighbours within each distance level. A WebGL instance draw
      // starts at zero, so drop only contiguous off-screen spans at its end.
      const stride=6,spans:T.Box3[]=[];
      if(items.length>=stride){
        const box=new T.Box3();
        items.forEach(({m},i)=>{
          if(i%stride===0)spans.push(new T.Box3());
          spans[spans.length-1].union(box.copy(g.boundingBox!).applyMatrix4(m));
        });
      }
      trim(mesh,spans,stride);
      mesh.name='Harbour City • façades • '+shape;
      root.add(mesh);
      const opening=bounds.distanceToPoint(bend);
      // Keep architectural trim in the start corridor. Tiny props still
      // use their normal close range outside the driver's line of sight.
      const ahead=bounds.min.z<0 && bounds.min.x<100;
      const corridor=ahead && bounds.max.z> -760 && bounds.max.x> -200;
      return {mesh,levels,opening:corridor?Math.min(205,opening):Math.max(650,opening)};
    });
    batches.clear();
    return (dt:number,p:Point,direction:number)=>{
      time.value+=dt;mirror.value=direction;
      if(halo)halo.visible=halo.position.distanceToSquared(p)<1150*1150;
      const start=openingView(p);
      for(const {mesh,levels,opening} of cells){
        const d=Math.min(mesh.boundingBox!.distanceToPoint(p),start?opening:Infinity);
        mesh.count=0;
        for(const level of levels){
          if(d>level.range)break;
          mesh.count=level.count;
        }
        mesh.visible=mesh.count>0;
      }
    };
  }
  return {box,beam,stamp,form,lanternGlow,finish};
}

// Test the whole oriented footprint against nearby road samples, including
// crossing streets on other parts of the lap. Keep the train corridor clear.
function survey(track:SpeedwayTrack,art:ReturnType<typeof districts>){
  const road=new Map<string,{p:Point,r:number}[]>();
  const key=(x:number,z:number)=>x+','+z;
  for(let s=0;s<track.totalLength;s+=6){
    const p=track.sampleAt(s).pos;
    const k=key(Math.floor(p.x/90),Math.floor(p.z/90));
    if(!road.has(k))road.set(k,[]);
    road.get(k)!.push({p,r:s>2670&&s<4510?30:track.wallAt(s)+1.5});
  }
  const reserve=(p:Point,r:number)=>{
    const k=key(Math.floor(p.x/90),Math.floor(p.z/90));
    if(!road.has(k))road.set(k,[]);
    road.get(k)!.push({p,r});
  };
  crossStreets(track,art.stamp,reserve);
  const clear=(p:Point,a:number,w:number,d:number)=>{
    const R=32+Math.hypot(w,d)*.5,cs=Math.cos(a),sn=Math.sin(a);
    for(let i=Math.floor((p.x-R)/90);i<=Math.floor((p.x+R)/90);i++){
      for(let j=Math.floor((p.z-R)/90);j<=Math.floor((p.z+R)/90);j++){
        const street=road.get(key(i,j));
        if(!street)continue;
        for(const {p:q,r} of street){
          const dx=q.x-p.x,dz=q.z-p.z;
          const x=Math.max(0,Math.abs(dx*cs-dz*sn)-w*.5);
          const z=Math.max(0,Math.abs(dx*sn+dz*cs)-d*.5);
          if(x*x+z*z<r*r)return false;
        }
      }
    }
    return true;
  };
  // Buildings behind the shop row turn their windows to the side streets.
  // Reserve footprints before the distant skyline and main façades go in.
  for(const [s,side,end] of junctions){
    const dir=track.sampleAt(s).right.setY(0).normalize().multiplyScalar(side);
    const along=dir.clone().cross(up);
    const base=track.trackToWorld(s,side*track.wallAt(s));
    for(const k of [-1,1])for(let x=48;x<end-track.wallAt(s)-12;x+=29){
      const p=base.clone().addScaledVector(dir,x).addScaledVector(along,k*23);
      const a=Math.atan2(-k*along.x,-k*along.z);
      if(!clear(p,a,24,23))continue;
      reserve(p,16);
      const h=18+(s+x)%37;
      art.box(p.clone().setY((p.y+h-4)/2),a,24,p.y+h+4,23,white,glass((s+x)%6),780);
      art.box(p.clone().addScaledVector(along,-k*11.6).addScaledVector(up,6),a,17,4,.45,white,sign((s+x)%6),480);
    }
  }
  return clear;
}
const glass=(i:number):Tile=>[i%6*256,i<6?1024:768,256,i===4||i===5?-400:i<6?-512:-256];
const shop=(i:number):Tile=>[i%6*256,640,256,128];
const sign=(i:number):Tile=>[i%6*256,512+64*Math.floor(i/6),256,64];
const blade=(i:number):Tile=>[i%12*64,0,64,224];
const sponsor=(i:number):Tile=>[i%2*384,224,384,96];
// Six 384 x 256 lots at the right of the atlas. UVs begin at the bottom.
const marquee=(i:number):Tile=>[1536,(5-i)*256,384,104];
const lounge=(i:number):Tile=>[1536,(5-i)*256+104,384,152];
const live:Tile=[768,80,384,216],cabinet:Tile=[768,0,768,80];

function nightAtlas(c:CanvasRenderingContext2D){
  let seed=551;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const rect=(x:number,y:number,w:number,h:number,col:string)=>{
    c.fillStyle='#'+col;c.fillRect(x,y,w,h);
  };
  const label=(s:string,x:number,y:number,size:number,width:number,col:string)=>{
    c.fillStyle='#'+col;c.font='900 '+size+'px "Arial Black","Hiragino Sans","Yu Gothic","Noto Sans JP","Meiryo","PingFang TC",sans-serif';
    c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y,width);
  };
  rect(1920,H-64,128,64,'ff4933');
  rect(1925,H-59,118,54,'fff6d4');
  label('通行止',1984,H-38,29,110,'ad1726');
  label('ROAD CLOSED',1984,H-15,12,108,'242538');
  streetNames.forEach((name,i)=>{
    const y=H-112-i*48;
    rect(1920,y,128,48,'e2f4ff');
    rect(1924,y+4,120,40,'145299');
    label(name,1984,y+25,24,110,'ffffff');
  });
  // Use the top 112 pixels above office grids 4 and 5. All fourteen
  // storeys remain on each grid. Keep the fascia out of the LED animation.
  c.save();c.translate(1024,0);
  rect(0,0,512,112,'006943');
  c.save();c.translate(2,2);c.scale(108/48,108/48);
  for(const k of [-1,1]){
    c.save();c.translate(24,24);c.scale(k,1);
    c.beginPath();c.moveTo(0,2);c.quadraticCurveTo(-18,4,-18,-17);
    c.quadraticCurveTo(-2,-16,0,2);c.fillStyle=k<0?'#c7ff53':'#ffffff';c.fill();c.restore();
  }
  label('24h',24,36,18,39,'ffffff');
  c.restore();
  label('WAKABA',312,36,66,354,'ffffff');
  label('わかばマート',312,85,32,344,'c7ff53');
  c.restore();
  // Eight stacked tenant signs share the unused strip above the street
  // plates. Floor numbers stay legible from a low, oblique chase camera.
  const tenants=[
    ['屋上庭園','展望席','茶房','海鮮料理'],['生演奏','音楽室','喫茶店','洋食'],
    ['貸切席','カラオケ','居酒屋','焼き鳥'],['映画館','上映中','喫茶','切符売場'],
    ['写真館','本屋','文具','花屋'],['屋上広場','劇場','案内所','食堂'],
    ['展望台','放送局','受付','入口'],['夜間営業','卓球','ビリヤード','両替'],
  ];
  const paint=['e94737','196386','59197f','db7529','1e5964','b82658','243573','872939'];
  for(let i=0;i<8;i++){
    c.save();c.translate(1920+i%2*64,Math.floor(i/2)*152);c.scale(1,152/184);
    rect(0,0,64,184,'111835');
    for(let j=0;j<4;j++){
      const y=3+j*45,col=paint[(i+j)%8],light=(i+j)%2===0;
      rect(3,y,58,43,'75839d');rect(5,y+2,54,39,light?'fff4ce':col);
      label((4-j)+'F',32,y+12,13,49,light?col:'ffd076');
      label(tenants[i][j],32,y+29,19,48,light?'1a2746':'ffffed');
    }
    c.restore();
  }
  // Four small ribbed paper shades share the strip below the directories.
  ['串揚げ','焼鳥','おでん','寿司'].forEach((name,i)=>{
    c.save();c.translate(1920+i*32,608);
    const g=c.createLinearGradient(0,0,32,0);
    const inks=i%2?['#cc8238','#fff4cf','#ffffed','#ffdc8a','#bb6231']:
      ['#981329','#ff3828','#ff9761','#ff4b22','#b41323'];
    inks.forEach((ink,j)=>g.addColorStop(j/4,ink));
    c.fillStyle=g;c.fillRect(0,0,32,128);
    for(let j=4;j<128;j+=5)rect(0,j,32,1,'6b150b50');
    [...name].forEach((ch,j)=>label(ch,16,64+(j-(name.length-1)/2)*32,29,26,'201322'));
    c.restore();
  });
  // An illuminated dial and brass chapter ring for the quay clock.
  c.save();c.translate(1984,800);
  rect(-64,-64,128,128,'182441');
  const disc=(r:number,col:string)=>{
    c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fillStyle='#'+col;c.fill();
  };
  disc(61,'ddab65');disc(57,'472e28');disc(53,'ffedbd');
  for(let i=0;i<60;i++){
    c.rotate(Math.PI/30);
    rect(i%5?-1:-2,-51,i%5?2:4,i%5?4:11,'413442');
  }
  c.rotate(-Math.PI/3);rect(-3,-31,6,37,'252032');
  c.rotate(Math.PI*.67);rect(-2,-43,4,48,'252032');
  disc(5,'b43726');c.restore();
  // Last 32 pixels between the clock and the street plates.
  rect(1920,864,32,32,'be362c');label('ゆ',1936,881,26,26,'fff6cd');
  rect(1952,864,96,32,'15365b');label('港の湯',2000,881,25,86,'fff1c8');
  const lights=['fff1c5','e5f7ff','ffcd8e','add4ed','ffb5b7','ffeeed'];
  for(let i=0;i<11;i++){
    const [x,y,w,h]=glass(i);
    c.save();c.translate(x,H-y+h);
    rect(0,0,w,-h,['1a2330','161c27','12222e','25262d','172638','142036',
        '574d60','495b71','63444b','333848','4c415b','2e4a53'][i]);
    const cols=[10,8,14,11,8,16,6,7,6,8,5,6][i],rows=i<6?14:7;
    const dx=w/cols,dy=-h/rows;
    for(let r=0;r<rows;r++){
      // Group offices into long illuminated suites with closed service
      // levels in between. Residential windows switch independently.
      const office=i===1||i===2||i===4||i===5;
      const fill=rand()*(office?.58:.53)+(office?.07:.16),warm=rand();
      const suite=office&&r%6!==2&&fill>.25;
      const row=r*dy;
      rect(0,row,w,dy*.15,i<6?'121935':'423851');
      rect(0,row+dy-2,w,2,'7981a0');
      for(let k=0;k<cols;k++){
        const px=k*dx+2,py=row+dy*(i<6?.22:.28),gw=dx-(i<6?3:7),gh=dy*(i<6?.67:.56);
        const lit=suite?((k+i*3+r*5)%cols<Math.ceil(fill*cols)&&k%7!==0):rand()<fill;
        const level=lit?.68+.3*((k*5+r*7+i)%11)/10:1;
        const hue=lit?lights[warm>.5?(rand()>.5?0:2):rand()>.3?1:3]:['182638','0e1d2f','102433','191c28'][i%4];
        rect(px-1,py-2,gw+2,gh+3,'0c1731');
        c.globalAlpha=level;
        rect(px,py,gw,gh,hue);
        rect(px,py,gw,3,lit?'fffce8':'354763');
        // Cool reflected sky along the street windows. Fluorescent strips
        // and a projecting sill give the lit offices a bright, fine edge.
        if(lit){
          rect(px+1,py+gh*.72,gw*.76,1.6,'fffbea');
          rect(px,py+1,gw,1,'87765e');
        }
        if(k%3===0||i>=6||suite)rect(px+gw*.6,py,1,gh,'282d55');
        c.globalAlpha=.62;
        // Blinds at different heights and backlit desks break up the
        // window grid, particularly in the warm hotel towers.
        if(lit){
          const blind=gh*(.08+.095*((r*7+k*3+i)%6));
          rect(px,py+2,gw,blind,'5c5575');
          rect(px+gw*.16,py+gh*.58,gw*.39,gh*.42,'382346');
          if((r+k)%4===1)rect(px-1,py-2,gw+2,3,'fffad1');
        } else if(i<6){
          rect(px+gw*.7,py,gw*.3,gh,'121c37');
        }
        if(rand()<.5)rect(px,py+gh*.74,gw,gh*.26,'495675');
        c.globalAlpha=1;
      }
      if((i===2||i===5||i===9)&&r%4===1)rect(0,row+1,w,1.5,lights[i%6]);
      if(i>=6){
        rect(0,row+dy-6,w,2,'282545');
        for(let bx=4;bx<w;bx+=8)rect(bx,row+dy-6,1,6,'322a4e');
      }
    }
    // Different façade construction, baked once into the window atlas.
    if(i===0||i===3){
      for(let j=0;j<rows;j++){
        const y=(j+1)*dy;
        rect(0,y-8,w,7,'101934');
        rect(0,y-9,w,1,'d5ba93');
        for(let x=4;x<w;x+=9)rect(x,y-13,1,7,'8391a8');
      }
    }else if(i===1||i===4){
      const sheen=c.createLinearGradient(0,0,w,0);
      sheen.addColorStop(0,'#23618812');sheen.addColorStop(.32,'#95dbff56');
      sheen.addColorStop(.33,'#253b7d42');sheen.addColorStop(1,'#23618812');
      c.fillStyle=sheen;c.fillRect(0,0,w,-h);
      for(let x=0;x<w;x+=dx*2){
        rect(x,0,3,-h,'102341');rect(x+3,0,1,-h,'8196ab');
      }
    }else if(i>=6){
      for(let j=1;j<rows;j+=2)for(let x=6;x<w;x+=dx*3){
        rect(x,j*dy+3,dx*.69,dy*.76,'583c32');
        rect(x+2,j*dy+5,dx*.69-4,dy*.76-4,'ecad69');
        for(let bx=x+5;bx<x+dx*.69;bx+=6)rect(bx,j*dy+4,1.5,dy*.76-1,'593c32');
      }
    }
    c.restore();
  }
  // One 256-square tile of the existing atlas holds the game hall's
  // two printed posters, projecting light box and cyan channel letters.
  c.save();c.translate(1280,512);
  const polygon=(colour:string,...points:number[])=>{
    c.beginPath();c.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.closePath();c.fillStyle='#'+colour;c.fill();
  };
  // Rescue 41. The harbour's rescue crane as a dockside guardian.
  for(let i=0;i<2;i++){
    c.save();c.translate(i*100,0);c.beginPath();c.rect(0,0,100,176);c.clip();
    const sky=c.createLinearGradient(0,0,0,176);
    sky.addColorStop(0,i?'#541ecf':'#03266c');sky.addColorStop(.55,i?'#ff4973':'#00cbeb');
    sky.addColorStop(1,i?'#18247c':'#092362');c.fillStyle=sky;c.fillRect(0,0,100,176);
    if(!i){
      for(let j=-7;j<9;j++)polygon(j%2?'3eeaff':'1a88da',53,82,j*26,0,j*26+13,0);
      for(let j=0;j<10;j++)rect(j*11,77+j%4*7,9,55,'155090');
      polygon('081534',-5,133,2,69,27,58,64,51,102,69,107,146);
      polygon('d81138',-3,125,6,73,41,66,70,62,97,76,89,141);
      polygon('ffb229',9,72,62,59,87,77,39,86);
      polygon('091731',3,98,21,85,68,88,92,79,76,134,18,132);
      polygon('f1f9ec',18,92,51,99,81,86,68,107,49,117);
      polygon('1c4770',25,38,36,18,68,13,84,33,75,65,55,79,29,69);
      polygon('f5f2e1',28,46,31,25,56,12,76,17,84,41,54,35);
      polygon('fff6b6',31,31,59,15,77,19,54,23);
      polygon('ffbf25',43,41,17,7,51,28,90,1,62,41);
      polygon('0c153a',28,43,52,50,80,39,71,60,50,66,32,61);
      polygon('52ffff',33,49,52,54,76,45,67,55,50,60,40,57);
      polygon('e9ffff',43,66,55,59,68,62,57,73,48,73);
      // Foreshortened hydraulic claw surging out of the poster.
      polygon('10264a',0,129,-6,85,12,59,35,57,40,67,20,81,24,94,43,91,48,107,27,126);
      polygon('ffb11c',0,116,1,84,15,64,33,61,35,67,13,84,18,100,40,96,44,103,25,117);
      for(const [r,col] of [[12,'091530'],[9,'29e8ff'],[5,'f2ffff']] as const){
        c.beginPath();c.arc(55,104,r,0,Math.PI*2);c.fillStyle='#'+col;c.fill();
      }
      label(PLAYER_LIVERY.number,85,78,14,20,'ffffe8');
      rect(0,128,100,48,'b81b23');label('RESCUE',50,139,19,94,'fff2a5');
      label('港の守護神',33,160,12,57,'fffffc');label(PLAYER_LIVERY.number,80,158,29,34,'ffd626');
    }else{
      // Bay Dash. A twin-hull speedboat crossing a violet sunset.
      c.beginPath();c.arc(62,55,35,0,Math.PI*2);c.fillStyle='#ffce50';c.fill();
      for(let y=41;y<90;y+=7)rect(17,y,83,2,'fb5671');
      for(let j=0;j<14;j++)rect(j*8,50+j*7%23,7,33,'271654');
      rect(0,78,100,98,'15469f');
      for(let j=0;j<13;j++)polygon(j%2?'ffeae9':'42eaff',8+j*6,86,j*19-60,141,j*19-52,141);
      polygon('34226b',5,123,30,83,75,66,94,78,58,108);
      polygon('ff452c',5,115,30,77,75,62,94,75,56,100);
      polygon('ffedcf',7,110,37,77,78,65,80,71,57,86);
      polygon('061b3b',35,80,55,57,71,57,79,70);
      polygon('88edff',44,75,58,59,66,59,73,66);
      polygon('ffde13',20,110,59,89,82,75,72,89,56,98);
      label('湾岸',50,132,30,76,'ffec71');label('DASH',50,159,29,91,'fffeff');
    }
    c.restore();
  }
  rect(200,0,56,176,'082660');rect(204,3,48,170,'ff184a');
  label('ゲ',228,28,37,43,'ffefae');rect(225,51,5,27,'fffff0');
  label('ム',228,102,37,43,'ffefae');label('館',228,146,37,43,'ffffff');
  rect(0,176,256,80,'af071f');
  c.shadowColor='#00daff';c.shadowBlur=7;
  label('ROLLING START',128,206,39,239,'00baff');
  label('ROLLING START',128,203,35,234,'cdffff');
  c.shadowBlur=0;label('ゲームプラザ',128,238,21,211,'fff3ce');
  c.restore();

  // Project a small club interior behind the street-facing glass. A deep
  // ceiling grid, bottle shelves and barstools share the existing atlas.
  const venues=[
    ['月灯りジャズ倶楽部','月灯り','毎晩生演奏  •  夜七時開演','51eeff','ff62af'],
    ['夜ふかしラーメン','夜ふかし','自家製麺  •  朝まで営業','ff4e54','ffc060'],
    ['星空ディスコ','星空','今夜はダンスナイト','ed5bff','6be4ff'],
    ['港町レコード','港町','レコードバー  •  リクエスト歓迎','ffc753','ff516b'],
    ['カラオケ夕凪','夕凪','全室個室  •  歌い放題','70ffd6','82a1ff'],
    ['夜景バー灯台','灯台','窓際席  •  港を一望','ff387c','ffaa55']
  ];
  for(const [i,[title,vertical,caption,hot,cold]] of venues.entries()){
    c.save(); c.translate(1536,i*256);
    c.beginPath();c.rect(0,0,384,256);c.clip();
    rect(0,0,384,256,'0d0c24');
    if(i===1){
      // A painted bowl for the projecting enamel sign. The remaining
      // space in this venue's tile holds its indigo noren and menu.
      const oval=(x:number,y:number,w:number,h:number,col:string)=>{
        c.fillStyle='#'+col;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();
      };
      rect(0,0,152,152,'a91616');oval(76,76,71,71,'ffc856');oval(76,76,67,67,'451524');
      oval(76,126,28,10,'f4b482');oval(76,83,58,43,'fff3d2');
      oval(76,81,58,27,'d62d1a');oval(76,76,60,26,'fff7e3');
      oval(76,76,54,21,'df7720');
      for(let j=0;j<7;j++)oval(52+j*6,75+j*1.2,21,2,'ffd569');
      oval(43,75,13,10,'fff4d4');oval(42,76,7,6,'ff9936');
      oval(104,81,14,9,'fff4d4');oval(103,81,7,6,'ff9936');
      for(let j=0;j<6;j++){
        rect(67+j*3,35,2,41-j,'ffdb7a');
        rect(49+j*7,84-j%2*4,6,4,'53922e');
      }
      c.save();c.translate(63,36);c.rotate(-.23);
      rect(0,0,70,4,'f65829');rect(0,6,68,3,'ffd37e');c.restore();
      rect(152,0,232,78,'12233a');
      [...'らーめん'].forEach((ch,j)=>{
        rect(153+j*58,3,55,71,'1c314e');
        label(ch,181+j*58,40,51,51,'fff8d4');
        rect(153+j*58,69,55,3,'be4628');
      });
      rect(152,79,232,73,'f2c585');
      label('醤油  650円   味噌  700円',268,100,20,213,'451b14');
      label('餃子  300円   替え玉  100円',268,130,18,213,'8b2c16');
      rect(0,152,384,104,'521a12');rect(4,156,376,96,'ffedbe');
      rect(10,162,93,84,'b52117');
      label('夜ふかし',56,189,24,83,'ffedbe');label('自家製麺',56,227,20,83,'ffedbe');
      label('らーめん',241,205,68,252,'301910');
      c.restore();
      continue;
    }
    const wash=c.createLinearGradient(0,0,0,152);
    wash.addColorStop(0,'#'+cold); wash.addColorStop(.24,'#3a2050');
    wash.addColorStop(.57,'#261a34'); wash.addColorStop(.8,'#'+hot);
    wash.addColorStop(1,'#180d26');
    c.fillStyle=wash;c.fillRect(0,0,384,152);
    c.lineWidth=3;c.strokeStyle='#'+hot;
    for(let j=-3;j<=3;j++){
      c.beginPath(); c.moveTo(192+j*63,0); c.lineTo(192+j*31,37); c.stroke();
    }
    for(const x of [8,248]){
      rect(x,36,128,60,'1e122d');
      for(let k=0;k<3;k++){
        for(let j=0;j<14;j++){
          const bx=x+4+j*8.6,by=53+k*19,bh=6+rand()*6;
          const hue=lights[(j+k+i)%6];
          rect(bx,by-bh,5,bh,hue);rect(bx+1.6,by-bh-4,2,5,hue);
        }
        rect(x,53+k*19,128,2,cold);
      }
    }
    c.shadowColor='#'+hot;c.shadowBlur=8;
    label(vertical,192,63,24,93,'fffcd6');
    rect(0,90,384,5,hot);
    for(let j=0;j<9;j++){
      const x=j*44+12;
      rect(x,0,2,23,'0e0a2a');
      rect(x-6,21,14,8,'fff7bd');
      rect(x-10,105,22,8,'190f27');
      rect(x-7,113,15,2,cold);
      rect(x-2,115,5,34,'130f26');
    }
    c.shadowBlur=0;
    for(let j=0;j<7;j++)rect(4+62*j,0,5,152,'17172e');
    rect(4,156,376,96,hot);rect(7,159,370,90,'140e30');
    for(let j=0;j<29;j++)rect(13+j*12.6,163,4,3,j%2?hot:cold);
    // Keep the glow outside the glyphs. Two sizes of type made the
    // outer characters bleed together on the longer venue names.
    c.shadowColor='#'+hot;c.shadowBlur=8;
    label(title,192,193,43,332,hot);
    c.shadowBlur=2;label(title,192,193,43,332,'fff8e4');
    c.shadowBlur=0;label(caption,192,231,18,316,cold);
    c.restore();
  }
  // The first six blade signs identify the venues above. Their horizontal
  // slots are free for tower names. Old Town retains two Cantonese shops.
  const blades=['生演奏','らぁめん','ディスコ','音楽酒場','カラオケ','展望酒場'];
  const towers=['海風ホテル','港湾商事','湾岸放送','みなと銀行','青空百貨店','港町電鉄'];
  const shops=['港町食堂','炭火焼鳥','立ち食いそば','すし波止場','海灣冰室','龍記茶樓'];
  const accents=['ff4b80','50f7ff','ffd472','91ffcb','ff6743','dc8dff'];
  for(let i=0;i<12;i++){
    const accent=accents[(i+Math.floor(i/6)*3)%6];
    c.save();c.translate(i*64,1312);
    rect(0,0,64,224,'141837');rect(4,3,56,218,accent);rect(7,6,50,212,'302045');
    c.shadowBlur=7;c.shadowColor='#'+accent;
    const name=i<6?blades[i]:shops[i-6];
    if(i>=10)c.canvas.lang='zh-Hant';
    const pitch=Math.min(49,195/name.length);
    [...name].forEach((letter,k)=>label(letter,32,112+(k-(name.length-1)/2)*pitch,Math.min(42,pitch),44,'fff9e6'));
    c.restore();
    c.save();c.translate(i%6*256,i<6?960:896);
    rect(0,0,256,64,accent);
    rect(1,4,254,56,['73233d','132359','720f2f','144e58','941e39','552389'][i%6]);
    if(i<6){
      // Backlit channel lettering and a brass company mark on dark glass.
      rect(0,0,256,64,'111d2c');rect(1,1,254,1,accent);rect(1,62,254,1,accent);
      c.shadowBlur=5;c.shadowColor='#'+accent;
      for(let j=0;j<3;j++)rect(10+j*8,20+(j+i)%3*4,6,25-(j+i)%3*4,accent);
      label(towers[i],143,33,36,200,'fff5d8');
    }else{
      // Painted restaurant signs and traditional tea-house lettering.
      c.fillStyle='#fff4d8';c.textAlign='center';c.textBaseline='middle';
      c.font=i===7||i===9||i>=10
        ? 'bold 42px "Hiragino Mincho ProN","Songti TC",serif'
        : '900 40px "Hiragino Sans","Yu Gothic",sans-serif';
      c.fillText(name,128,33,224);
    }
    c.restore();
    if(i>=10)c.canvas.lang='ja';
    if(i<6){
      c.save();c.translate(i*256,768);
      // Food stalls have a warm kitchen, hand-written menu slips
      // and a pass lined with bowls, condiment bottles and chopsticks.
      const menus=['定食 魚料理 天ぷら 唐揚げ 白飯 味噌汁','ねぎま もも つくね 皮 手羽先 砂肝',
        'もり かけ 天ぷら 月見 たぬき きつね','まぐろ いか 海老 玉子 あじ 穴子',
        '奶茶 西多士 菠蘿包 凍檸茶 咖啡 蛋撻','燒賣 蝦餃 叉燒包 蛋撻 鳳爪 腸粉'];
      const wall=c.createLinearGradient(0,0,0,128);
      wall.addColorStop(0,'#642714');wall.addColorStop(.34,'#ffcb78');wall.addColorStop(1,'#87472b');
      c.fillStyle=wall;c.fillRect(0,0,256,128);
      rect(0,11,256,7,'582b1e');rect(0,18,256,3,'fff4bb');
      menus[i].split(' ').forEach((dish,j)=>{
        const x=9+j*41;
        rect(x,25,32,49,'ffe1a0');
        [...dish].forEach((ch,k)=>label(ch,x+16,33+k*14,14,23,'521e18'));
        for(let k=0;k<4;k++)rect(x,94-k*4,18,3,'f7e9d3');
        rect(x+21,81,7,15,accents[i]);rect(x+23,75,3,6,'efbc4d');
        rect(x+33,0,4,128,'572815');
      });
      rect(0,97,256,7,'632912');rect(0,104,256,3,'ffcd83');
      c.restore();
    }
  }
  ['KING','NEON','REDLINE','ION','VECTOR','ZINORBI'].forEach((name,i)=>{
    c.save();c.translate(i%2*384,1024+Math.floor(i/2)*96);c.scale(.375,.375);
    sponsorBoard(c,name);c.restore();
  });
  // Four-frame, scanlined trackside broadcast. Drawn directly from the
  // Redline and King colour schemes, without a second scene render.
  function car(x:number,y:number,red:boolean){
    const col=red?PLAYER_LIVERY.primary.slice(1):brands.KING.ground.slice(1),edge=red?PLAYER_LIVERY.secondary.slice(1):brands.KING.ink.slice(1);
    rect(x,y,147,31,col);rect(x+32,y-16,63,16,col);rect(x+24,y-7,85,8,col);
    rect(x+39,y-12,27,12,'163555');rect(x+70,y-12,21,12,'163555');
    rect(x,y+14,147,10,edge);
    if(red)rect(x,y+20,147,11,PLAYER_LIVERY.accent.slice(1));
    else rect(x,y+25,147,3,brands.KING.spot.slice(1));
    rect(x+113,y-9,32,6,red?PLAYER_LIVERY.spoiler.slice(1):edge);rect(x+134,y-6,4,8,col);
    rect(x,y+5,23,6,'fffdd4');rect(x+132,y+7,15,7,'ff3f65');
    for(const k of [28,116]){
      c.beginPath();c.arc(x+k,y+27,17,0,Math.PI*2);c.fillStyle='#0f1230';c.fill();
      c.beginPath();c.arc(x+k,y+27,9,0,Math.PI*2);c.fillStyle='#a3c2de';c.fill();
    }
    // Keep the number legible where it crosses the navy sill in every frame.
    if(red){
      c.save();c.lineJoin='round';c.lineWidth=4;c.strokeStyle=PLAYER_LIVERY.accent;
      c.font='italic 900 26px Arial';c.textAlign='center';c.textBaseline='middle';
      c.strokeText(PLAYER_LIVERY.number,x+72,y+16,39);
      c.fillStyle='#fffefa';c.fillText(PLAYER_LIVERY.number,x+72,y+16,39);c.restore();
    }else label('1',x+69,y+18,28,36,'ffffff');
  }
  for(let i=0;i<4;i++){
    c.save();c.translate(768+i%2*384,1024+216*Math.floor(i/2));
    c.beginPath();c.rect(0,0,384,216);c.clip();
    rect(0,0,384,216,'557ff5');
    for(let j=-1;j<=10;j++)rect(j*40+(i*10)%40,22+Math.sin(j)*16,32,60,'334299');
    rect(0,80,384,136,'4f5274');rect(0,76,384,14,'ccf3ff');
    for(let k=-1;k<5;k++)rect(96*k+24*i,138,68,4,'fffefe');
    car(151+4*i,94,false);car(56-5*i,127,true);
    rect(8,10,86,29,'ef173b');label('● 生中継',51,26,20,75,'ffffff');
    rect(8,178,368,30,'171e4d');label(`港町グランプリ   /   ${PLAYER_LIVERY.number}号車`,192,194,20,346,'fffbd1');
    c.globalAlpha=.16;for(let k=0;k<216;k+=3)rect(0,k,384,1,'0c1023');
    c.restore();
  }
  c.save();c.translate(768,1456);
  c.beginPath();c.rect(0,0,768,80);c.clip();
  rect(0,0,768,80,'2a184a');
  for(let j=0;j<20;j++)for(let k=0;k<4;k++)if((j+k)%2===0)rect(j*40,k*20,40,20,'473075');
  car(16,26,true);
  label('ROLLING START   ’98',355,32,39,351,'fff677');
  label('8   •   6   •   4   •   2   •   1',355,63,20,316,'6dffff');
  label('INSERT COIN',650,42,25,185,'ff90e6');
  c.restore();
}

function streets(grove:ReturnType<typeof blossoms>,signs:ReturnType<typeof fashionSigns>,track:SpeedwayTrack,art:ReturnType<typeof districts>,ads:ReturnType<typeof campaigns>,pond:ReturnType<typeof koiScreens>){
  const {box,beam}=art,clear=survey(track,art);
  let seed=1998;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const pick=(n:number)=>Math.floor(rand()*n);
  // Reserve oriented plots before construction. Along the inside of a bend
  // the road normals meet, so street frontage alone cannot set the depth.
  type Plot={x:number,z:number,u:number,v:number,hw:number,hd:number,r:number};
  const plots:Plot[]=[];
  function allocate(p:Point,a:number,w:number,d:number){
    const u=Math.cos(a),v=Math.sin(a),hw=w/2,hd=d/2,r=Math.hypot(hw,hd);
    for(const b of plots){
      const x=p.x-b.x,z=p.z-b.z;
      if(x*x+z*z>(r+b.r)**2)continue;
      const co=Math.abs(u*b.u+v*b.v),si=Math.abs(u*b.v-v*b.u);
      if(Math.abs(x*u-z*v)<hw+b.hw*co+b.hd*si&&
         Math.abs(x*v+z*u)<hd+b.hd*co+b.hw*si&&
         Math.abs(x*b.u-z*b.v)<b.hw+hw*co+hd*si&&
         Math.abs(x*b.v+z*b.u)<b.hd+hd*co+hw*si)return false;
    }
    plots.push({x:p.x,z:p.z,u,v,hw,hd,r});
    return true;
  }
  const lot=(base:Point,a:number)=>{
    const x=new T.Vector3(Math.cos(a),0,-Math.sin(a)),z=new T.Vector3(Math.sin(a),0,Math.cos(a));
    const at=(u:number,y:number,v:number)=>base.clone().addScaledVector(x,u).addScaledVector(z,v).addScaledVector(up,y);
    function B(u:number,y:number,v:number,w:number,h:number,d:number,c:number,t?:Tile,range?:number){
      box(at(u,y,v),a,w,h,d,c,t,range);
    }
    return {at,B};
  };
  // The harbour observatory sits on the far bank behind the bridge.
  // Two unequal towers carry the galleries. Leave the void below the
  // lantern open all the way through to the next row of buildings.
  function observatory(p:Point,a:number){
    const {at,B}=lot(p,a);
    const pearl=0xc9edff,gold=0xffd882,orange=0xff642f,blue=0x486898;
    const beacon:Tile=[-3,0,0,0];
    B(0,14,0,125,28,48,white,glass(2));
    B(0,28,0,126,1.2,49,pearl);
    for(const side of [-1,1]){
      const x=side*46,h=side<0?228:198;
      B(x,(h+28)/2,0,30,h-28,42,0xc2e8ff,glass(4));
      B(x+side*13,h*.5,0,7,h,46,blue,glass(1));
      for(const k of [-1,1]){
        B(x+13*side,h*.5,k*23,1.35,h,1.26,pearl);
        B(x-14*side,h*.5,k*21,1.38,h,1.32,0x68c7fe);
        for(let y=44;y<h-15;y+=30)B(x,y,k*21,25,2.2,1.8,blue);
      }
      for(let i=0;i<3;i++){
        const w=32-7*i,y=h+5*i;
        B(x,y+2.5,0,w,5,44-8*i,steel);
        B(x,y,0,w+1,1.02,45-8*i,pearl);
      }
      const antenna=side<0?27:10;
      B(x,h+15+antenna/2,0,1.35,antenna,1.35,steel);
      B(x,h+15+antenna,0,2.6,2.4,2.6,0xff3430,beacon);
    }
    // A folded canopy shades the observation deck, with strips of
    // warm light under its upswept ends.
    for(const y of [116,182]){
      B(0,y,0,97,8,24,white,glass(2));
      for(const k of [-1,1])B(0,y+k*4,0,98,1.3,26,k>0?pearl:gold);
    }
    for(const k of [-1,1])for(const side of [-1,1]){
      beam(at(0,188,k*14),at(side*58,194,k*14),2.3,pearl,1100);
      beam(at(0,186,k*14),at(side*58,192,k*14),.94,gold,1100);
      beam(at(side*31,88,k*10),at(side*9,112,k*10),2.3,blue,1100);
    }
    // Nested circular floors describe a single rounded paper lantern.
    // The dark equatorial windows read as one glazed band at speed.
    art.lanternGlow(at(0,149,0));
    B(0,149,0,12,58,12,orange);
    for(let i=-8;i<=8;i++){
      const diameter=51*Math.sqrt(1-(i/9)**2);
      const c=Math.abs(i)<=1?(i===1?gold:0x613241):i>4?0xffb254:orange;
      art.form('round',at(0,149+i*3,0),a,diameter,3.03,diameter,c,i===1?[-7,0,0,0]:Math.abs(i)<=1?blank:[-7,i,0,0]);
      if(i%2===0)art.form('round',at(0,150.3+i*3,0),a,diameter+.62,.56,diameter+.62,gold,[-7,0,0,0]);
    }
    for(const k of [-1,1]){
      art.form('round',at(0,149+k*26,0),a,23,2.6,23,ink);
      art.form('round',at(0,149+k*27,0),a,22,1.04,22,gold,[-7,0,0,0]);
    }
  }
  // One fixed landmark on the axis of the elevated sweeper. The whole
  // plot is reserved before the second row of offices can occupy it.
  function broadcastTower(p:Point){
    const {at,B}=lot(p,0);
    const fire=0xff2115,gold=0xff9245,ivory=0xffefd0;
    const beacon:Tile=[-3,0,0,0];
    const deck=(y:number,diameter:number,h:number,c:number)=>
      art.form('round',at(0,y,0),0,diameter,h,diameter,c);
    B(0,9,0,95,18,95,0xb9cddd,glass(2));
    B(0,18,0,96,1,96,gold);
    // Heights above the waterfront plaza. Flare the feet below the 150 m
    // gallery so the legs still diverge when seen from the raised highway.
    const levels=[[18,44],[45,34],[70,26],[93,20],[112,16],
      [130,13],[150,11.5],[170,10.8],[190,10],[210,9],[230,8],
      [250,7],[272,4.4]];
    const corner=(j:number,y:number,r:number)=>at(j%4<2?r:-r,y,(j+1)%4<2?r:-r);
    for(let i=1;i<levels.length;i++){
      const [bottom,foot]=levels[i-1],[top,head]=levels[i];
      for(let j=0;j<4;j++){
        const a=corner(j,bottom,foot),b=corner(j+1,bottom,foot);
        const c=corner(j,top,head),d=corner(j+1,top,head);
        beam(a,c,i<7?3.9:2.65,i%3===0?gold:fire,1100);
        beam(c,d,1.55,i%3===0?ivory:gold,1100);
        beam(a,d,1.72,fire,1100);
        beam(b,c,1.64,0xff3822,1100);
        if(i===3||i===6||i===10)box(c,0,2.5,2.4,2.5,0xff1a15,beacon);
      }
    }
    // The enclosed lift rises to a warm glazed ring. Its projecting
    // canopy and bottom lip remain legible through the evening haze.
    B(0,134,0,6,232,6,0xc81322);
    for(const [y,diameter,h,c] of [
      [138,38,4,fire],[142,47,4,gold],[144,54,2,ivory],
      [150,51,11,0x21304d],[156,54,2,ivory],[159,49,4,fire],
      [162,35,2,gold],[244,24,3,gold],[247,27,3,ivory],
      [250,25,6,0x3a415a],[254,27,2,ivory],[257,21,4,fire]
    ])deck(y,diameter,h,c);
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16,x=Math.sin(a),z=Math.cos(a);
      box(at(x*25,150,z*25),a,1.4,11,2,i%4===0?gold:ivory);
      if(i%8===0){
        B(26*x,159,26*z,3,3,3,0xff1518,beacon);
        beam(at(13*x,130,13*z),at(21*x,142,21*z),2.4,fire,1100);
      }
    }
    for(let i=0;i<8;i++){
      const width=6.4-i*.63;
      B(0,275+i*7.5,0,width,7.6,width,i%2?ivory:fire);
    }
    B(0,331,0,4,4,4,0xff1718,beacon);
  }

  // The retail block has a continuous street frontage. Above it the plot
  // can split, step back or curve without detaching the shop signs.
  const design=()=>({trim:pick(6),style:pick(6),facade:pick(6)});
  function tower(p:Point,a:number,w:number,d:number,h:number,kind:'skyline'|'hotel'|'express'|'neon',
    {trim,style,facade}=design()){
    const {B,at}=lot(p,a);
    const light=(kind==='hotel'?[0x59e8ff,0xffcb77,0xff917b,0x60ffd2,0xffdda0,0xad97ff]:
      [0x23daff,0xffbc47,0xff477c,0x39ffbd,0xcf65ff,0x718fff])[trim];
    const tile=glass(kind==='express'?[1,2,4,5,1,2][facade]:facade);
    const far=kind==='skyline',hotel=kind==='hotel',office=kind==='express';
    const podium=far?10:office?14:Math.min(h*.68,hotel?30:24);
    const rise=h-podium;
    const silver=0x8a9db3;
    const drum=(y:number,height:number,width:number,depth:number,c:number,t:Tile=blank)=>
      art.form('round',at(0,y,0),a,width,height,depth,c,[t[0],-t[1],t[2],t[3]]);
    // Obstruction lights on the actual high points of tall rooflines.
    const beacon=(x:number,y:number,z:number)=>{
      if(h<=112)return;
      B(x,y+1,z,.22,2.1,.22,steel);
      B(x,y+2.2,z,1.04,.93,1.04,0xff444c,[-6,0,0,0]);
    };
    B(0,podium*.5,0,w,podium,d,white,glass(hotel?3:1));
    B(0,podium-.4,0,w+.35,.78,d+.32,steel);
    B(0,podium-.84,0,w+.4,.15,d+.37,light);
    if(!far){
      // Deep bays and fins give the first few storeys a readable scale.
      const bays=Math.max(3,Math.round(w/5));
      for(let j=0;j<=bays;j++){
        const x=(j/bays-.5)*(w-.55);
        B(x,podium*.5,d*.5,.32,podium,.46,silver,blank,480);
      }
    }
    // Flank walls are seen almost head-on along the waterfront. Deep
    // bronze piers and two-storey glazed bays wrap the corner of the lobby.
    if(hotel||office){
      for(const k of [-1,1]){
        const x=k*(w*.5-.21);
        B(x+k*.21,4.1,0,.16,8.2,d*.98,0xe8cda3,glass(2),780);
        B(x,8.25,0,.88,.48,d,0x374058,blank,780);
        B(x,8.02,0,.8,.12,d,0xffdf9f,blank,480);
        const bays=hotel?2:3;
        for(let j=-bays;j<=bays;j++){
          const z=j*d*.468/bays;
          B(x,podium*.5,z,.66,podium,.4,0x49536b,blank,780);
          B(x+k*.34,4,z,.08,7.9,.19,0xe7c590,blank,480);
        }
      }
    }
    if(style===0){
      // Rounded sea-facing hotel wings, with recessed glass between decks.
      drum(podium+rise/2,rise,w*.96,d*.97,white,hotel?glass(0):tile);
      const floors=Math.max(2,Math.round(rise/(hotel?5:15)));
      for(let j=1;j<=floors;j++){
        const y=podium+j*rise/floors;
        drum(y,.54,w,d,j%4?0x8392aa:light);
      }
      drum(h+2.7,5,w*.71,d*.72,0x244060);
      drum(h+5.4,.62,w*.76,d*.76,light);
      drum(h+7,2.8,w*.44,d*.42,steel);
      beacon(0,h+8.4,0);
    }else if(style===1&&rise>26){
      // Paired wings with a visible slot and an enclosed sky lobby.
      for(const k of [-1,1]){
        const height=rise*(k<0?1:.78),x=k*w*.286;
        B(x,podium+height*.5,0,w*.399,height,d*.9,white,tile);
        B(x,podium+height+1,0,w*.36,2,d*.8,steel);
        B(x,podium+height,0,w*.41,.52,d*.92,light);
        B(x-k*w*.18,podium+height*.5,d*.46,.66,height,.5,light);
      }
      beacon(-w*.286,h+2,0);
      B(0,podium+rise*.61,0,w*.26,6,d*.52,white,glass(2));
      B(0,podium+rise*.61-3,0,w*.26,.6,d*.53,light);
      // A second skybridge only on the tallest twins. Small window
      // bays across the span make the distance between the towers legible.
      if(rise>122){
        const y=podium+rise*.29;
        B(0,y,0,w*.27,5,d*.45,white,glass(3));
        for(const k of [-1,1])B(0,y+k*2.5,0,w*.28,.48,d*.47,light);
      }
    }else if(style===2||style===5&&office){
      // A few tall financial towers have illuminated edge rails and
      // structural chevrons, with the remaining offices kept in steel.
      const bank=rise>124&&facade<3;
      const edge=trim%2?light:0xffefc6;
      if(bank)for(const side of [-1,1]){
        const x=side*w*.5,height=rise*(side<0?1:.68);
        for(const z of [-d*.5,d*.5])B(x,podium+height*.5,z,.86,height,.86,edge);
        beam(at(x,podium+height,-d*.5),at(x,podium+height,d*.5),.89,edge,1100);
      }
      // Diagonal roof cut. The cap and exposed ribs follow the same slope.
      art.form('wedge',at(0,podium+rise*.5,0),a,w,rise,d,white,tile);
      for(const side of [-1,1]){
        const z=side*d*.5;
        beam(at(-w*.5,h,z),at(w*.5,h-rise*.32,z),.88,light,1100);
        const n=Math.max(2,Math.floor(rise/25));
        for(let i=0;i<n;i++){
          const y=podium+rise*.68*i/n;
          beam(at(-w*.49,y,z),at(w*.49,y+rise*.68/n,z),bank?.89:.63,bank&&i%2===0?edge:silver,780);
          beam(at(w*.49,y,z),at(-w*.49,y+rise*.68/n,z),bank?.89:.63,bank&&i%2===1?edge:silver,780);
        }
      }
      B(-w*.47,h+6,0,.66,15,.66,silver);
      B(-w*.47,h+13.5,0,.89,1,.89,0xff4433);
    }else if(style===3){
      // A cascade of asymmetric terraces descending toward the street.
      beacon(w*.16,h+.32,-d*.16);
      const n=rise>45?5:3;
      for(let i=0;i<n;i++){
        const width=w*(1-.115*i),depth=d*(1-.11*i);
        const x=(w-width)*.45,z=(depth-d)*.46,y=podium+rise*(i+1)/n;
        B(x,y-rise/(2*n),z,width,rise/n,depth,white,tile);
        B(x,y,z,width+.42,.64,depth+.42,0x959bac);
        B(x,y+.36,z+depth*.5,width,.34,.29,light);
        if(i<n-1)B(x,y+.65,z+depth*.5-.77,width*.92,1.19,1.2,0x275350);
      }
    }else{
      // Recessed curtain wall set between masonry service cores.
      B(0,podium+rise/2,0,w*.78,rise,d*.89,white,tile);
      for(const k of [-1,1]){
        B(k*w*.43,podium+rise*.52,-d*.07,w*.128,rise*1.04,d*.86,0x8e9ab2,glass(1));
        B(k*w*.491,podium+rise*.52,-d*.26,.38,rise*1.04,.85,0x485975);
        B(k*w*.43,podium+rise*.52,d*.364,.42,rise*1.04,.28,light);
      }
      // Deep mechanical floors divide long runs of glazing.
      for(let y=podium+32;y<h-10;y+=40){
        B(0,y,0,w*.99,2.15,d*.91,0x19283c);
        B(0,y+1,0,w*.994,.23,d*.916,light);
      }
      B(0,h+.6,0,w*.81,1.25,d*.91,steel);
      B(0,h+2,0,w*.42,3.8,d*.45,ink);
      beacon(0,h+3.9,0);
    }
  }
  // Keep the original seeded distribution but give the retail frontage
  // priority over background towers at adjoining bends.
  const skyline:(()=>void)[]=[];
  // Reclaimed land joins the outer high-rises into city blocks. Keep the
  // surveyed street clearance and leave the shipping lanes open.
  const moorings=[[245,95],[489,163],[710,135],[11692,137]].map(([s,x])=>track.trackToWorld(s,x));
  const channel=track.trackToWorld(11052,0);
  const across=track.sampleAt(11052).right.clone().setY(0).normalize();
  const blocks=new Set<string>();
  function waterfront(q:Point){
    const cell=36,i=Math.round(q.x/cell),j=Math.round(q.z/cell);
    for(let x=i-1;x<=i+1;x++)for(let z=j-1;z<=j+1;z++){
      const key=x+','+z;
      if(blocks.has(key))continue;
      blocks.add(key);
      const p=new T.Vector3(x*cell,0,z*cell);
      if(!clear(p,0,cell,cell)||moorings.some(m=>Math.hypot(m.x-p.x,m.z-p.z)<40))continue;
      const dx=p.x-channel.x,dz=p.z-channel.z;
      if(Math.abs(dx*across.z-dz*across.x)<49 && Math.abs(dx*across.x+dz*across.z)<440)continue;
      box(p,0,cell,4,cell,0x28344a);
    }
  }
  // Reserve the complete bridge deck and the sight line into its
  // first tower. Include foundation overhangs in both projected extents.
  function bridgeView(q:Point,a:number,w:number,d:number){
    const c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));
    const x=c*(w/2+1)+s*(d/2+1),z=s*(w/2+1)+c*(d/2+1);
    return (q.x+x>=-170&&q.x-x<=1050&&q.z+z>=-897&&q.z-z<=-853)||
           (q.x+x>=-95&&q.x-x<=400&&q.z+z>=-850&&q.z-z<=-300);
  }
  // Behind the near blocks, keep the two launch vistas open to the water.
  for(const [from,to,side] of [[0,2590,-1],[1300,4400,1],[2600,5280,-1],
      [5230,5950,-1],[6616,6996,-1],[11982,track.totalLength,-1]]){
    for(const row of [0,1,2])for(let s=from+pick(46);s<to;s+=54+pick(37)){
      const offset=side*(97+row*85+pick(34));
      const p=track.trackToWorld(s,offset).setY(-4);
      const w=28+pick(23),d=27+pick(21),a=pick(2)*.5;
      if(!clear(p,a,w+96,d+96))continue;
      const h=(s>4400&&s<7026?.54:1)*(52+pick(157)+row*19);
      const plan=design();
      const out=track.sampleAt(s).right.setY(0).normalize().multiplyScalar(side);
      skyline.push(()=>{
        for(const shift of [0,35,67]){
          const q=p.clone().addScaledVector(out,shift);
          if(bridgeView(q,a,w,d)||!clear(q,a,w+96,d+96)||!allocate(q,a,w+2,d+2))continue;
          waterfront(q);
          box(q,a,w+2,15,d+2,0x3d5175,quayLobby);
          tower(q,a,w,d,q.x<0&&s<1280?h*(1.04+row*.16):h,'skyline',plan);
          break;
        }
      });
    }
  }
  // A separate seed keeps building heights and footprints independent
  // of the people, seats and railings added to each pavement.
  let peopleSeed=729;
  const roll=()=> (peopleSeed=peopleSeed*48271%2147483647)/2147483647;
  const coats=[0xff5f8b,0xffc56a,0x234782,0xef7043,0x69d5fa,0x4bf5cf,0xf4fbff,0x23223b];
  function terrace(site:ReturnType<typeof lot>,w:number,id:number,hotel:boolean){
    const {B,at}=site;
    const colour=[0x51eeff,0xff4e54,0xed5bff,0xffc753,0x70ffd6,0xff387c][id];
    const edge=[0xff62af,0xffc060,0x6be4ff,0xff516b,0x82a1ff,0xffaa55][id];
    // Pavement supported down to the quay, with a glowing step and a
    // cantilevered canopy. Keep the frontage within the surveyed 4.7 m.
    B(0,-.36,2.25,w,.74,4.55,0x3c3559,blank,480);
    B(0,.02,4.49,w,.08,.14,colour,blank,480);
    B(0,3.52,2.63,w,.38,3.65,ink,blank,780);
    B(0,3.62,4.45,w,.13,.18,colour,blank,780);
    B(0,3.39,4.45,w,.09,.17,edge,blank,780);
    for(const side of [-1,1]){
      const x=side*w*.46;
      B(x,1.72,3.92,.23,3.46,.26,ink,blank,480);
      B(x,1.96,4.07,.11,2.75,.07,colour,blank,480);
      for(let j=0;j<4;j++)B(x*j/4,3.32,2.69,.14,.11,3.32,j%2?colour:edge,blank,265);
    }
    // A balcony crowd is high enough above the retaining wall to read
    // from a bumper camera. The pavement stays open beneath the balcony.
    B(0,6.87,1.55,w*.93,3.1,.18,white,lounge(id),780);
    B(0,5.48,2.63,w,.25,3.45,steel,blank,480);
    B(0,5.49,4.38,w,.15,.11,edge,blank,480);
    B(0,6.57,4.34,w,.08,.1,0xf0edda,blank,480);
    for(let j=-3;j<=3;j++)B(j*w*.16,6.04,4.33,.075,1.09,.075,steel,blank,265);
    const n=Math.min(11,Math.floor(w*.58));
    for(let k=0;k<n;k++){
      const above=k%3!==1;
      const x=(k+.3+roll()*.4-n*.5)*w*.83/n;
      const y=above?5.6:0,z=above?3.54+roll()*.42:2.42+roll()*1.1;
      const height=.89+roll()*.22,coat=coats[Math.floor(roll()*coats.length)];
      const skin=[0xffcf95,0xea9760,0xb9745a,0xffe3bf][k%4];
      const shirt=hotel&&k%2===0?0xe6ddcb:coat;
      B(x,y+.42*height,z,.36,.84*height,.32,0x161f39,blank,265);
      B(x,y+1.13*height,z,.54,.73*height,.4,shirt,blank,265);
      B(x,y+1.65*height,z,.34,.38*height,.36,skin,blank,265);
      B(x,y+1.81*height,z-.03,.37,.16,.39,k%4===2?edge:0x211935,blank,265);
      if(k%4===0){
        beam(at(x+.23,y+1.34*height,z),at(x+.54,y+1.87*height,z+.15),.16,shirt,265);
        B(x+.54,y+1.87*height+.25,z+.15,.11,.52,.11,colour,baton,265);
      }
    }
  }
  function fashionHouse({at,B}:ReturnType<typeof lot>,w:number,d:number,a:number,side:number,
    [brand,floors,setback]:[number,number,number]){
    const mall=brand<2,width=w-(mall?.9:1.8),base=mall?8.6:[0,0,7.8,5.9,6.8][brand];
    const h=base+(floors-1)*4.45,front=1.3-setback;
    const frame=[0x142c49,0x45244c,0xefe1c8,0x181927,0x591936][brand];
    const trim=[0xffcd82,0xfface4,0xfff5d9,0xc9ff26,0xffba88][brand];
    const dark=0x131629;
    // Pull the structure back behind the windows. Each shop has its own
    // parapet, shadow gap, side elevation and canopy at the entrance.
    B(0,h/2,(front-d)/2,width,h,d+front,frame,returnWall);
    B(0,.06,front+1,width,.14,2.4,0x5b5768);
    B(0,h+.18,(front-d)/2,width+.45,.4,d+front+.7,dark);
    B(0,h+.45,front+.36,width+.48,.14,.21,trim);
    const entry=mall?width*.31:4.2;
    const bay=(width-entry)/2;
    for(const k of [-1,1]){
      const x=k*(entry+bay)/2;
      B(x,2.16,front+.11,bay-.5,4.31,.2,brand===2?0x8e6755:0x263047);
      B(x,.45,front+.53,bay-.48,.81,1.03,frame);
      B(x,4.23,front+.58,bay-.44,.14,1.1,trim);
      B(k*entry*.24,1.96,front+.13,entry*.46,3.92,.24,0x406079);
      B(k*.27,1.85,front+.32,.09,1.12,.16,trim);
      B(k*width*.488,h/2,front+.48,.41,h,.93,frame);
      // Tailored jackets, long skirts and head forms on window plinths.
      const count=Math.max(1,Math.floor(bay/3.3));
      for(let j=0;j<count;j++){
        const u=x+((j+.5)/count-.5)*bay*.86,z=front+.64;
        const fabric=[0xff684d,0xf8ebd2,0x171622,0xd0ff54,0xf5aacc][(brand+j+(k>0?1:0))%5];
        B(u,.93,z,1.28,.2,.78,0xffe6c6,blank,480);
        for(const arm of [-1,1]){
          beam(at(u+arm*.15,1,z),at(u+arm*.12,2.1,z),.14,0xd8b992,480);
          beam(at(u+arm*.34,2.72,z),at(u+arm*.55,2.05,z),.18,fabric,480);
        }
        B(u,2.38,z,.67,.91,.4,fabric,blank,480);
        if(brand===4||j%2)B(u,1.81,z,.84,.69,.53,fabric,blank,480);
        B(u,3.06,z,.33,.48,.32,0xffefd2,blank,480);
        B(u,2.34,z+.21,.07,.76,.04,trim,blank,480);
      }
    }
    const canopy=[5.4,6.05,5.12,3.92,4.48][brand];
    const signW=Math.min(width*.83,(base-canopy-.24)*4.6);
    B(0,canopy,front+1.04,width*(mall?.63:.97),.34,2.14,dark);
    B(0,canopy-.07,front+2.13,width*(mall?.63:.97),.12,.1,trim);
    signs.place(at(0,(base+canopy+.17)/2,front+.34),a,signW,brand);
    if(mall||floors>=3){
      const angle=a+side*1.08,span=mall?6.1:4.6;
      const mount=at(side*(width*.5-1.86),base+1.82,front+1.6);
      box(mount,angle,span+.26,span/5+.26,.32,frame);
      signs.place(mount.clone().add(new T.Vector3(Math.sin(angle),0,Math.cos(angle)).multiplyScalar(.18)),angle,span,brand);
    }
    // Alternating gallery levels recede towards the roof garden. In the
    // central atrium the escalators switch direction on each landing.
    for(let floor=1;floor<floors;floor++){
      const y=base+(floor-1)*4.45,z=front+1.47-.13*floor;
      B(0,y+2.21,front+.12,width-.83,4.39,.21,white,glass(1));
      B(0,y,z-.83,width+.2,.49,1.94,frame);
      B(0,y+.26,z+.16,width+.23,.12,.12,trim);
      if(mall){
        const dir=floor%2?1:-1;
        for(const k of [-1,1]){
          B(k*width*.31,y+1.08,z,width*.355,1.37,.16,0x365478);
          B(k*width*.31,y+1.8,z,width*.355,.12,.19,0xffdeb6);
        }
        beam(at(-dir*4.9,y,z),at(dir*4.9,y+4.45,z),.59,steel);
        beam(at(-dir*4.9,y+.52,z),at(dir*4.9,y+4.97,z),.12,trim);
      }
    }
    // A broad sign faces the approaching driver on the exposed return.
    const yaw=a+side*Math.PI/2,span=Math.min(d*.76,h*2.7);
    B(side*(width/2+.08),h*.54,-d*.51,.22,span/5+.6,span+.5,dark);
    signs.place(at(side*(width/2+.22),h*.54,-d*.51),yaw,span,brand);
    if(mall){
      for(let j=-4;j<=4;j++){
        const x=j*width*.118;
        B(x,(h+base)/2,front+1.81,.24,h-base,.37,brand?trim:0xc8a878);
      }
      B(0,h+2,-d*.53,width*.69,4,d*.54,white,glass(3));
      B(0,h+4.13,-d*.53,width*.73,.26,d*.57,trim);
      signs.place(at(0,h+2.02,-d*.26+.07),a,17,brand);
      for(const k of [-1,1]){
        B(k*width*.39,base*.5,front+1.3,.74,base,1.47,frame);
        B(k*width*.39,base*.5,front+2.06,.18,base,.11,trim);
      }
    }
  }

  function konbini({at,B}:ReturnType<typeof lot>,w:number,a:number,side:number){
    const leaf:Tile=[1026,H-110,108,108],name:Tile=[1138,H-110,396,108];
    const green=0x006943,mint=0x39ffad,lime=0xc7ff53;
    // Fluorescent window bays and refrigerated shelves flank sliding doors.
    B(0,1.93,.47,w,3.86,.88,0xd5fff1);
    const bay=(w-3.6)/2;
    for(const k of [-1,1]){
      const x=k*(1.8+bay/2);
      B(x,1.7,.97,bay,3.4,.09,0x66afa0);
      B(x,.46,1.13,bay,.92,.45,green);
      for(let row=0;row<3;row++){
        const y=1.05+row*.51;
        B(x,y,1.12,bay,.09,.24,white,blank,480);
        for(let j=0;j<9;j++){
          const tint=[0xffce49,0xff715a,0x144e83,0xfffae3,0x28db8b][(j+row*3+k+1)%5];
          B(x+(j-4)*bay/9,y+.22,1.06,bay*.087,.33,.12,tint,blank,265);
        }
      }
      for(const u of [-.48,0,.48])B(x+u*bay,1.88,1.26,.15,3.76,.23,steel);
      B(k*.88,1.74,1.02,1.7,3.48,.14,0x286668);
      B(k*.88,1.43,1.13,1.7,.25,.08,mint);
      B(k*.19,1.65,1.2,.08,.74,.08,white);
    }
    B(0,4.7,1.32,w,2.08,2.64,green);
    B(0,3.7,1.54,w,.16,2.42,0xeaffdf);
    B(0,5.77,1.32,w,.16,2.69,mint);
    B(0,4.04,2.66,w,.17,.09,lime);
    B(0,4.81,2.72,6.8,1.83,.13,white,name);
    B(-4.4,4.81,2.72,1.83,1.83,.13,white,leaf);
    const x=side*(w/2-1.7);
    B(x,7.64,.7,.34,4.1,1.46,steel);
    box(at(x,7.64,1.59),a+side*1.13,3.24,3.24,.44,mint);
    box(at(x,7.64,1.59),a+side*1.13,3.02,3.02,.53,white,leaf);
  }
  function noodleShop(site:ReturnType<typeof lot>,w:number,a:number,side:number){
    const {B,at}=site;
    const oak=0x652e1c,pine=0xfab465,cream=0xffefc5;
    const width=Math.min(10.8,w*.95);
    // Keep the kitchen at street level. The timber pass and covered
    // pavement project to the edge of the same plot as the other stalls.
    B(0,1.9,.78,w*.98,4,.38,white,shop(0),780);
    B(0,.57,3,w*.91,1.14,.68,oak,blank,480);
    B(0,1.18,3.21,w*.94,.18,1,pine,blank,480);
    B(0,.65,3.36,w*.91,.84,.11,0xb86836,blank,480);
    B(0,3.7,2.56,w,.4,3.94,oak,blank,780);
    B(0,3.45,3.59,w*.97,.13,1.52,cream,blank,480);
    B(0,4.99,3.89,w,2.42,1.04,oak,blank,780);
    B(0,4.99,4.47,width,2.42,.18,white,marquee(1),780);
    B(0,6.3,3.95,w,.25,1.59,0x2c2931,blank,780);
    B(0,2.86,4.22,width*.7,1.11,.1,white,[1688,H-334,232,78],480);
    for(let i=-1;i<=1;i++)B(i*width*.175,2.72,4.28,.068,.85,.12,oak,blank,480);
    B(0,.65,3.44,3.3,.8,.11,white,[1688,H-408,232,73],480);
    for(const k of [-1,1]){
      const x=k*width*.41;
      B(k*w*.47,1.82,4.03,.31,3.64,.43,oak,blank,480);
      // Ribbed paper lanterns hang from the lintel beside the curtains.
      B(x,2.63,4.03,.27,1.66,.27,oak,blank,480);
      art.form('round',at(x,2.62,4.03),a,.96,1.23,.96,0xff4417);
      for(const dy of [-.54,0,.54])B(x,2.62+dy,4.03,.77,.085,.79,dy?oak:0xff9c33,blank,480);
      B(x,2.62,4.53,.46,.72,.06,white,blade(1),480);
      const cook=k*width*.24;
      B(cook,1.15,2,.55,.97,.4,cream,blank,265);
      B(cook,1.81,2,.39,.4,.4,0xf9b678,blank,265);
      B(cook,2.03,2,.49,.17,.48,cream,blank,265);
      B(cook,1.35,3.5,.45,.21,.4,cream,blank,265);
      B(cook,1.5,3.5,.62,.12,.56,white,blank,265);
      B(cook,1.57,3.5,.52,.045,.48,0xf09922,blank,265);
      for(const dx of [0,.12])beam(at(cook+dx,1.6,3.5),at(cook+dx+.25,2.1,3.52),.045,oak,265);
    }
    // A double-faced bowl sign sits perpendicular to approaching traffic.
    const x=side*(w*.5-2.42),y=8.85;
    for(const dy of [-1.65,1.65])B(x,y+dy,1.35,.25,.22,2.7,oak,blank,780);
    box(at(x,y,2.59),a+side*1.14,4.58,4.58,.41,oak,blank,780);
    box(at(x,y,2.59),a+side*1.14,4.35,4.35,.55,white,[1536,H-408,152,152],780);
  }
  function gamePlaza(site:ReturnType<typeof lot>,w:number,d:number,a:number,side:number,old:boolean){
    const {at,B}=site,body=old?0xffc21a:side<0?0xe11827:0x125de0,trim=old?0x132956:0xfff4cc;
    const logo:Tile=[1280,768,256,80],blade:Tile=[1480,848,56,176];
    const height=old?21:27;
    // Wrap the lit fascias around the corner. The coloured cladding and
    // recessed glazing continue down the alley behind the shopfront.
    B(0,height/2,-d*.5,w,height,d,body,returnWall);
    B(0,2,.81,w*.96,4,1.8,white,glass(2));
    B(0,12,.69,w,15.8,1.44,body);
    for(const y of [4.15,6.7,17.35,height]){
      B(0,y,0,w+.28,.34,3.91,trim);
      B(0,y,-d*.5,w+.27,.33,d,trim);
    }
    if(!old){
      B(0,23.69,0,w*.96,5.25,.77,white,glass(2));
      B(0,21,0,w+.27,.32,2.1,trim);
    }
    B(0,19.2,1.54,Math.min(14,w*.91),3.44,.36,white,logo);
    B(0,5.4,2.92,w*.99,2.46,2.52,body);
    B(0,5.41,4.29,w*.96,2.12,.19,white,cabinet);
    B(0,4.15,3.23,w,.19,2.37,trim);
    const width=Math.min(7,w*.355);
    for(const k of [-1,1]){
      const x=k*w*.192;
      B(x,12,1.57,width+.32,10.35,.63,trim);
      B(x,12,1.96,width,10.03,.21,white,[1280+(k*side>0?100:0),848,100,176]);
      B(k*w*.44,12,.91,.26,9.83,1.8,trim);
      B(k*w*.466,2.05,3.37,.58,4.1,.76,body);
      // Paired sit-down race cabinets framing the entrance.
      B(k*w*.29,1,2.3,2.18,2,1.2,ink,blank,480);
      B(k*w*.29,1.57,2.99,1.91,1.08,.27,white,live,480);
      B(k*w*.29,.91,3.21,2.19,.25,1.31,body,blank,480);
      B(k*w*.29,2.28,2.39,2.24,.52,1.42,old?0xff478d:0x49e4ff,blank,480);
    }
    if(!old&&side>0){
      // The earlier straight faces the back of the blue arcade. Rotate
      // the artwork with the wall so the broadcast and lettering read out.
      const rear=(x:number,y:number,width:number,h:number,c:number,t:Tile=blank,depth=.16)=>
        box(at(x,y,-d-depth*.5),a+Math.PI,width,h,depth,c,t,780);
      const screen=Math.min(17.4,w-1.3),half=screen/2;
      rear(0,23.7,w-.6,5.25,white,glass(2));
      rear(0,19.18,Math.min(12,w-.6),3.23,white,logo,.23);
      rear(0,12,screen+.78,screen*.5625+.64,ink);
      rear(0,12,screen,screen*.5625,white,live,.22);
      for(const k of [-1,1]){
        rear(0,12+k*(half*.5625+.18),screen+.56,.17,k>0?0x57ffff:0xff51b2,blank,.24);
        rear(k*(half+.23),12,.15,screen*.5625+.4,0xffd858,blank,.24);
      }
      rear(0,5.4,w-.8,1.7,white,cabinet,.21);
      rear(0,2,w-.6,3.85,white,glass(2));
      for(let j=-2;j<=2;j++)rear(j*w*.19,2,.19,3.94,trim,blank,.23);
    }
    const edge=(old?-side:side)*(w*.5-1.23);
    for(const y of [8.1,15.7])B(edge,y,2.07,.3,.32,2.57,ink,blank,780);
    box(at(edge,11.9,3.16),a+side*1.02,3.22,10,.44,trim);
    box(at(edge,11.9,3.16),a+side*1.02,3.02,9.72,.55,white,blade);
    for(let i=0;i<7;i++){
      const x=w*(i-3)*.115,z=3.95+i%2*.42;
      B(x,.42,z,.39,.84,.34,ink,blank,265);
      B(x,1.17,z,.49,.74,.39,coats[i],blank,265);
      B(x,1.71,z,.37,.4,.38,0xffc69d,blank,265);
      B(x,1.91,z,.41,.17,.4,i%3?ink:body,blank,265);
      if(i%2)beam(at(x+.21,1.43,z),at(x+.47,2.04,z),.16,coats[i],265);
    }
  }
  const shore=[-1],both=[-1,1];
  function bathhouse({at,B}:ReturnType<typeof lot>,w:number,a:number,side:number){
    const wood=0x603539,cream=0xffde9f,roof=0x213951;
    B(0,3.6,-6,w,7.2,12,0xb88d73);
    art.form('gable',at(0,9,-6),a,w,4,13,roof);
    for(const k of [-1,1]){
      beam(at(0,11,.6),at(k*w*.49,7.1,.6),.32,cream);
      B(k*w*.35,2.7,.18,w*.26,4.6,.3,cream);
      for(let j=-2;j<=2;j++)B(k*w*.35+j*.8,2.7,.36,.11,4.7,.14,wood);
      for(let j=1;j<=4;j++)B(k*w*.35,j,.36,w*.26,.1,.17,wood);
      B(k*w*.21,2.7,2,.34,5.4,.34,wood);
    }
    B(0,5.4,1,w,.48,3,roof);
    B(0,5.12,2.36,w,.1,.13,cream);
    B(0,6.42,.35,6,1.96,.4,white,[1952,640,96,32]);
    B(0,2.4,.15,w*.4,4.8,.3,wood);
    for(let j=-2;j<=2;j++)B(j*w*.078,3.75,2,w*.075,2,.13,0x243862);
    B(0,3.75,2.1,1.6,1.6,.08,white,[1920,640,32,32]);
    const x=-side*w*.34;
    box(at(x,8.4,1.63),a+side*1.2,3.1,3.1,.42,white,[1920,640,32,32],780);
    B(x,9.86,.81,.16,.19,1.81,wood);
    art.form('round',at(x,17,-9),a,2.8,21,2.8,0xb67861);
    for(const y of [12,18,24,27.4])art.form('round',at(x,y,-9),a,3,.65,3,0xffdbac);
  }

  function occupiedFloor({at,B}:ReturnType<typeof lot>,w:number,y:number,seed:number){
    const x=(seed%2?1:-1)*w*.18, tv=seed%4===0;
    B(x,y+1.47,.06,3.5,2.55,.11,tv?0x76c6ff:0xffce86,tv?[-4,0,0,0]:blank,480);
    B(x,y+1.47,.14,.11,2.55,.08,ink,blank,480);
    for(const k of [-1,1])B(x+1.53*k,y+1.47,.16,.43,2.57,.1,seed%3?0xcb806e:0x7ebebf,blank,480);
    if(seed%3===0){
      B(x,y+2.21,1.04,3.8,.06,.06,steel,blank,265);
      for(let j=-1;j<=1;j++){
        const h=j===0?1.58:.97;
        B(x+j*1.14,y+2.21-h/2,1.04,.96,h,.08,j===0?0xfff8e4:coats[(seed+j+8)%8],[-5,0,0,0],265);
      }
    }else if(seed%3===1){
      B(x,y+.54,.73,.4,.87,.31,ink,blank,265);
      B(x,y+1.28,.73,.52,.7,.36,coats[seed%8],blank,265);
      B(x,y+1.82,.73,.34,.38,.35,0xffc391,blank,265);
      B(x,y+2,.73,.37,.17,.37,0x2a1a26,blank,265);
      beam(at(x+.22,y+1.48,.73),at(x+.51,y+1.83,.97),.14,0xffc391,265);
      B(x+.51,y+2.15,.97,.09,.68,.09,neon[seed%6],baton,265);
    }else{
      B(x,y+.37,.76,2.8,.53,.63,0xb05139,blank,265);
      for(let j=-1;j<=1;j++)B(x+.86*j,y+.87,.74,.8,j?.69:1.1,.6,j?0x48825b:0x6ba451,blank,265);
    }
  }

  // Alternate low roof terraces and taller wings along the quay.
  // The two intersecting streets share the same 39 m plot grid.
  const quayRoofs=[93,57,39,48,75,54,42,44,61,50,55,72,42,56,60,93,59,70,46,72];
  function district(from:number,to:number,sides:number[],step:number,kind:'hotel'|'neon'|'express'|'old'|'home'){
    const old=kind==='old',home=kind==='home',express=kind==='express',hotel=kind==='hotel';
    for(const side of sides){
      for(let s=from+step*.5,i=0;s<to;s+=step,i++){
        const {right,curvature}=track.sampleAt(s);
        const wave=neon[pick(6)],a=Math.atan2(-side*right.x,-side*right.z);
        const pit=s<360||s>track.totalLength-330;
        const wall=track.wallAt(s),offset=pit?65:express?38+pick(18):wall+(old?6.5:6.8);
        const d=old?11:home?13:express?31:hotel?29:18;
        let w=step*Math.min(1.12,Math.max(.54,1-side*curvature*(offset+d*.45)))*.94;
        const p=track.trackToWorld(s,wall*side,.2);
        p.addScaledVector(right.setY(0).normalize(),side*(offset-wall));
        if(express)p.y=0;
        const {at,B}=lot(p,a);
        const club=!pit&&(kind==='neon'||hotel)&&w>=12&&i%4!==1;
        const front=club||old?4.88:3.2;
        // The neon hairpins surround illuminated fountains. Keep their
        // central islands open and the nearest sight lines unobstructed.
        if((side===1&&s>1828&&s<1936)||(side===-1&&s>1960&&s<2088))continue;
        const centre=at(0,0,(front-d)/2);
        if(!clear(centre,a,w+.5,d+front))continue;
        const minimum=club?12:old?6:8;
        const width=[w,.86*w,.68*w].find(v=>v>=minimum&&allocate(centre,a,v+.5,d+front));
        if(!width)continue;
        w=width;
        // Keep the same random draws for the rest of the lap.
        const roof=express?72+pick(139):hotel?(i%5===0?165:73)+pick(91):old?11+pick(18):home?18+pick(25):24+pick(54);
        const h=hotel?quayRoofs[i]??roof:roof;
        if(home&&s>track.tunnelEntry-18){
          pick(6);
          if(i%3===0){pick(12);pick(4)}
          continue;
        }
        B(0,-p.y/2-2,-d/2,w,p.y+4,d,0x7d889d,glass(1));
        // Carry the pavement to grade even on the downhill side of a lot.
        if(!express)B(0,-p.y/2-2,front*.46,w,p.y+4,front*.92,0x2c3443);
        // The sightline to gate 1 cuts across these inside plots.
        // Keep the terraces below the sign as the driver crests the ramp.
        if(side>0&&(s===2400.5||s===2446.5)){
          B(0,.12,-d*.5,w,.28,d,steel);
          for(const x of [-.42,.42]){
            B(w*x,.54,-d*.5,.76,.8,d,ink);
            B(w*x,.97,-d*.5,.78,.08,d,0xffc484);
          }
          for(let j=0;j<3;j++){
            B(0,.57,-3-4*j,w*.68,.72,2.1,0x283445);
            B(0,1.09,-3-4*j,w*.61,.46,1.74,0x347958);
          }
          pick(6);design();pick(12);pick(4);
          continue;
        }
        const fashion=fashionLots.get(side*s);
        if(fashion){
          fashionHouse({at,B},w,d,a,side,fashion);
          // Advance the usual style, tower, tenant and blade choices.
          pick(6);design();pick(12);
          if(!hotel||i%2===1)pick(4);
          continue;
        }
        if(hotel&&pit&&i%2===0){
          // Tenants above the pits face the grandstand across the quay.
          const width=Math.min(14,w*.67);
          B(0,21,.35,width+.4,width/4+.5,.95,ink);
          B(0,21,.92,width,width/4,.26,white,sign(i/2%6));
        }else if(hotel&&!pit&&i%3!==1){
          const width=Math.min(13,w*.62);
          B(0,24,.35,width+.65,width/4+.62,.95,ink);
          B(0,24,.92,width,width/4,.26,white,sign((i+Math.floor(i/3))%6));
        }
        if(express){
          const road=track.sampleAt(s).pos.y;
          const feature=side>0?i===19:i===12;
          // Let the driver see the leading edge of the next illuminated wall.
          if(side>0?[7,8,17,18,24].includes(i):[10,11,16,17].includes(i)){
            design();
            const roof=road-6-i%3*2;
            B(0,roof/2,-d/2,w,roof,d,white,glass(2));
            B(0,roof,-d/2,w+.5,.7,d+.5,steel);
            for(const k of [-1,1]){
              B(k*w*.26,roof+.8,-d/2,w*.32,1.5,8,ink);
              B(k*w*.26,roof+1.6,-d/2,w*.32,.15,8,0x45619d);
            }
            continue;
          }
          if(feature){
            design();
            const soda=side>0,y=road+20,half=soda?14:13;
            const tint=soda?0xffb636:0xff539a;
            // Recess the glass core behind the LED skin and its return.
            B(-4,h/2,-d*.54,w-9,h,d*.91,white,glass(soda?2:4));
            B(-4,h,-d*.54,w-8,.78,d*.92,tint);
            const edges:Point[][]=[];
            function strip(x:number,z:number){
              const edge=[at(x,y-half,z),at(x,y+half,z)];
              const prev=edges[edges.length-1];
              if(prev)for(const j of [0,1]){
                const offset=j?1:-1;
                const rim=(p:Point,dy:number)=>p.clone().addScaledVector(up,dy*offset);
                beam(rim(prev[j],.46),rim(edge[j],.46),.92,ink,1100);
                beam(rim(prev[j],1.03),rim(edge[j],1.03),.2,tint,1100);
              }
              edges.push(edge);
            }
            if(soda){
              strip(-15,2.8);
              for(let j=0;j<=8;j++){
                const t=j*Math.PI/16;
                strip(20+8*Math.sin(t),-5.2+8*Math.cos(t));
              }
              strip(28,-19);
              for(const k of [-1,1])B(0,y+k*(half+1.65),-11,56,1.04,27,steel);
            }else{
              B(-2,y,.24,53,27,3.4,ink);
              strip(-28,2.12);strip(24,2.12);
            }
            for(const edge of [edges[0],edges[edges.length-1]])beam(edge[0],edge[1],.44,ink,1100);
            ads.display(edges,soda);
            continue;
          }
          tower(at(0,0,-d/2),a,w,d,h,'express');
          if(side<0&&i>=13&&i<=15){
            const y=road+14,r=Math.min(w*.47,27);
            B(0,y,1.35,2*r+.74,26.8,2.95,ink);
            for(const k of [-1,1])B(0,y+k*13.21,2.9,2*r+.66,.23,.22,k>0?0x54ffff:0xffac4a);
            pond.panel([at(-r,y-13,3),at(r,y-13,3),at(-r,y+13,3),at(r,y+13,3)],i-13);
          }else if((side<0&&i===5)||(side>0&&i===28)){
            const y=road+17;
            B(0,y,1.5,21,41,3.2,ink);
            for(const k of [-1,1])B(k*10.25,y,3.12,.19,41,.14,0xffc579);
            ads.mount(s,at,y,20,side<0?4:5);
          }else if(side>0?[9,25].includes(i):[18,26].includes(i)){
            const footage=i===9||i===26;
            const panel=footage?live:marquee(i===18?3:4);
            const width=Math.min(w*.88,40),height=width*panel[3]/panel[2],y=road+height*.5+5;
            B(0,y,1.2,width+1.3,height+1.3,3,ink);
            B(0,y,2.84,width,height,.32,white,panel);
            for(const k of [-1,1])B(0,y+k*(height*.5+.37),2.8,width+.8,.19,.22,k>0?0x82ecff:0xff456f);
          }else if(i%3===1){
            // Billboard support rises from the office podium to deck height.
            // Its catwalk stays behind the outside edge of the railway.
            const width=Math.min(25,w*.77);
            const y=track.sampleAt(s).pos.y+6;
            for(const k of [-1,1]){
              const x=k*width*.32;
              B(x,y*.5,1.38,.87,y,1.1,steel);
              beam(at(x,y-9,1.38),at(x,y-3,2.6),.44,steel,780);
            }
            B(0,y-width/8-.58,1.46,width+1.6,.52,2.86,steel);
            B(0,y,1.72,width+.78,width/4+.73,1.24,ink);
            B(0,y,2.46,width,width/4,.28,white,i%2?sign(1+(i+(side>0?2:0))%5):sponsor(i+(side>0?1:0)));
            B(0,y+width/8+.43,2.22,width+.66,.16,.46,0xffebaa,blank,780);
          }
          continue;
        }
        const style=pick(6);
        if((old&&s===5400&&side>0)||(kind==='neon'&&club&&
          ((s===1549.5&&side<0)||(s===2009.5&&side>0)))){
          gamePlaza({at,B},w,d,a,side,old);
          // Consume the same design, tenant and awning choices as before.
          if(!old)design();
          pick(12);pick(4);
          continue;
        }
        if(old&&side<0&&(s===5136||s===5628)){
          pick(12);pick(4);
          // Festival carts in the recessed market plots, facing the road.
          const lacquer=s===5136?0xb61d30:0x172d68;
          B(0,6,-6,w,12,9,white,glass(8));
          B(0,1.38,.4,10,1.02,5.8,lacquer);
          for(const k of [-1,1]){
            box(at(k*3.64,.91,3.21),a,1.74,1.74,.37,ink);
            B(k*3.64,.91,3.44,1.1,1.1,.13,0xc57c36);
            B(k*4.48,4.72,2.66,.34,6.14,.34,0xe3452d);
          }
          B(0,7.61,.65,10.58,.54,6,ink);
          B(0,7.29,3.64,10.48,.18,.23,0xffbe4a);
          art.form('gable',at(0,8.8,.65),a,10.55,2.1,6,lacquer);
          for(let j=-5;j<=5;j++){
            B(j*.88,6.4,3.37,.7,1.33,.72,j%2?0xff4425:0xffefbb);
            B(j*.88,6.4,3.77,.69,1.32,.06,white,[1920+32*(Math.abs(j)%4),800,32,128]);
          }
          for(let j=-1;j<=1;j++){
            const x=j*2.65;
            B(x,2.49,.67,.63,1.25,.47,ink);
            B(x,3.44,.67,.91,1,.59,lacquer);
            B(x,4.21,.67,.55,.64,.52,0xffc28e);
            B(x,4.51,.67,.63,.19,.61,white);
            art.form('round',at(x,2.58,2.28),a,1.65,1.41,1.65,0x943328);
            for(const y of [1.97,3.31])art.form('round',at(x,y,2.28),a,1.74,.19,1.74,0xffdfa2);
            for(const k of [-1,1]){
              beam(at(x+k*.4,3.63,.81),at(x+k*.63,3.56,1.78),.25,0xffbb78);
              B(x+k*.63,4.14,1.82,.14,1.24,.14,0xffd899,[-8,j+2+k*2,0,0],480);
            }
          }
          continue;
        }
        const court=old&&side>0&&s>=5292&&s<=5340;
        const garden=home&&side<0&&s>=5919&&s<=6045;
        // A pair of stepped viewing terraces above the return lane.
        // Keep the surveyed foundations and the normal shop seed advance.
        if(home&&side<0&&s>=6207&&s<=6225){
          if(i%3===0){pick(12);pick(4)}
          B(0,.05,(front-d)/2,w,.22,d+front,0x627089);
          B(0,.48,-d+.24,w,.82,.48,steel);
          B(0,.88,-d+.24,w,.11,.55,0xffca86);
          for(const k of [-1,1]){
            const x=w*.245*k;
            B(x,.32,-2,w*.42,.47,3.2,0x45516b);
            B(x,.65,-2,w*.4,.46,2.95,0x316656);
            B(x,.4,-2+1.64,w*.4,.1,.1,0xffdc9c);
          }
          continue;
        }
        if(court||garden){
          // Preserve the neighbouring tenants when opening up these lots.
          if(old||i%3===0){pick(12);pick(4)}
          const span=w*.46;
          B(0,.18,-d*.33,w,.4,d,0x798396);
          for(const k of [-1,1]){
            B(k*span,1.08,1.32,.48,1.84,.48,0x474355);
            B(k*span,2.24,1.32,.82,.73,.82,0xffd68a);
            B(k*span,2.71,1.32,1.14,.22,1.14,ink);
          }
          if(s===5292||s===5340){
            // Twin halls bookend the five-storey pagoda. The swept eaves
            // and ridge ornaments remain clear of the overhead lanterns.
            const red=0xb12e25,ivory=0xffcf80,roof=0x182344;
            B(0,.72,-3,w*.89,1.13,10,0x5a5162);
            B(0,4.13,-4,w*.76,5.93,7.6,red);
            B(0,4.2,-.08,w*.68,4.64,.34,ivory);
            for(let j=-4;j<=4;j++)B(j*w*.083,4.2,.14,.16,4.9,.23,0x532136);
            for(let j=0;j<4;j++)B(0,1.17-.26*j,2.13+.56*j,w*.49,.29,.64,0x9795aa);
            for(let j=-2;j<=2;j++)B(j*w*.19,4.17,1.71,.39,5.8,.39,red);
            B(0,6.87,1.63,w*.92,.51,.7,red);
            B(0,7.23,-3.42,w,.39,11.8,roof);
            art.form('gable',at(0,8.98,-3.42),a,w,3.4,11.8,roof);
            B(0,10.72,-3.42,.38,.44,12,0xf7af49);
            for(const k of [-1,1]){
              beam(at(0,10.68,2.58),at(k*w*.48,7.39,2.58),.23,ivory,780);
              beam(at(k*w*.28,7.17,2.64),at(k*w*.5,7.81,2.64),.32,ivory,780);
              B(k*w*.34,5.63,2.1,.76,1.47,.76,0xff5423);
              B(k*w*.34,5.63,2.5,.74,1.41,.06,white,[1920,800,32,128]);
            }
          }else if(s===5316){
            // A five-storey lantern tower behind the low courtyard wall.
            for(let j=0;j<5;j++){
              const size=11.8-j*1.37,y=j*6.5;
              B(0,y+3.12,-5,size*.7,6.24,size*.7,0x65202b);
              B(0,y+3.3,-5,size*.72,2.65,size*.72,0xffb451);
              for(let u=-3;u<=3;u++)B(u*size*.115,y+3.3,-5+size*.37,.21,3,.26,0x502338);
              for(let tier=0;tier<4;tier++){
                const width=size*(1-tier*.15);
                B(0,y+5+tier*.51,-5,width,.56,width,0x243352);
              }
              for(const k of [-1,1]){
                beam(at(0,y+4.72,span-5-j*.685),at(k*size*.51,y+5.22,span-5-j*.685),.22,0xffb449,780);
                B(k*size*.42,y+4.31,-5+size*.42,.56,.92,.56,0xff4924);
              }
            }
            B(0,35,-5,.34,6,.34,0xffc264);
            for(let j=0;j<6;j++)B(0,33+j*.69,-5,2-j*.27,.24,2-j*.27,0xffc264);
          }else{
            // Sculpted pines beside the market, pink blossom on the hill.
            const x=Math.sin(i*3.7)*w*.13,top=5.4+i%4*1.33;
            B(0,.58,-5,w*.9,.64,8,0x28464a);
            if(garden)grove.plant(at,w,i);
            else{
              beam(at(0,.65,-5),at(x,top,-5),.68,0x452a36,780);
              for(let j=0;j<5;j++){
                const dx=Math.sin(j*2.4)*w*.22,z=-5+Math.cos(j*2.4)*2.1,y=top-j*.68;
                beam(at(x*.68,top*.62,-5),at(x+dx,y,z),.32,0x452a36,480);
                const tint=j%2?0x235348:0x39735a;
                art.form('round',at(x+dx,y,z),a,w*.34,1.47,4.3,tint);
              }
            }
            if(garden)for(const k of [-1,1]){
              B(k*span*.84,1.37,-1.24,.17,2.14,.17,ink);
              B(k*span*.84,2.51,-1.24,.69,.42,.69,0xff82a1);
            }
          }
          continue;
        }
        if(home&&s===6405&&side>0){
          bathhouse({at,B},w,a,side);
          continue; // Non-retail plot, no tenant draws.
        }
        if(home||old){
          B(0,h/2,-d/2,w,h,d,white,glass(6+style%5));
          B(0,h,-d/2,w+.65,.5,d+.65,0x425177);
          if(old||style%2===0){
            const roof=Math.min(5,w*.29);
            art.form('gable',at(0,h+roof/2,-d/2),a,w+.88,roof,d+1.4,old?0x41384a:0x344361);
            const trim=old?0x996244:0x72819b;
            B(0,h+roof,-d/2,.42,.35,d+1.8,trim);
            for(const k of [-1,1]){
              beam(at(0,h+roof,.75),at(k*(w/2+.44),h,.75),.25,trim,780);
              B(k*w*.44,h*.5,.18,.28,h,.32,trim,blank,480);
            }
            if(old)for(let y=5;y<h;y+=3.6){
              B(0,y,.48,w,.37,1.05,0x502e2c,blank,480);
              for(let j=-2;j<=2;j++)B(j*w*.18,y+1.55,.14,.15,2.8,.26,0x482c2e,blank,265);
            }
          }
          // Fire escape zig-zags, railing, condenser and guarded tank.
          if(!old||style%3===1)for(let y=5.4;y<Math.min(20,h-3.2);y+=3.6){
            B(0,y,.52,w,.25,1.3,steel,blank,480);
            B(0,y+1,1.1,w,.07,.09,0xb4b9c9,blank,265);
            for(const x of [-.45,-.15,.15,.45])B(x*w,y+.5,1.1,.075,1,.075,steel,blank,265);
            const floor=Math.round((y-5.4)/3.6),unit=i*7+floor*13+side+2;
            if(home&&unit%5<3)occupiedFloor({at,B},w,y,unit);
            else {
              B(-.36*w,y+1.8,.4,1.4,.85,.74,0xd9d9e2,blank,265);
              B(-.36*w,y+1.8,.78,1,.48,.05,0x526389,blank,265);
            }
            if(i%3===1){
              beam(at(w*.32,y+.15,1.28),at(w*.32-3,y+3.6,1.28),.24,ink,265);
              beam(at(w*.32,y+1,1.28),at(w*.32-3,y+4.42,1.28),.09,steel,265);
            }
          }
          if(!old&&style%2===1&&i%3!==0){
            B(0,h+.77,-4,3,1.5,3,ink);
            for(let j=0;j<4;j++)box(at(0,h+2.8,-4),a+j*Math.PI/4,1.6,3.2,4,0x997066);
            for(const y of [1.55,3.8,4.4])B(0,h+y,-4,4,.2,4,steel);
          }
        }else{
          tower(at(0,0,-d/2),a,w,d,h,hotel?'hotel':'neon');
          B(0,4.2,-.18,w,8.4,1.6,ink);
          B(0,8.4,.05,w+.2,.3,1.8,wave);
          if(kind==='neon'&&s===1342.5){
            const yaw=a+side*Math.PI/2;
            const panel=(out:number,y:number,wid:number,height:number,c:number,t:Tile=blank)=>
              box(at(side*(w/2+out),y,-d/2),yaw,wid,height,.18,c,t,780);
            panel(.13,17.1,17.96,15.36,ink);
            panel(.33,17.1,17.36,14.68,white,[-9,side>0?1:0,0,0]);
            for(const k of [-1,1])panel(.36,17.1+k*7.52,17.9,.19,side>0?0x52fff9:0xffac3d);
          }
          if(hotel&&s>420&&s<470){
            // A brass clock faces each approach to the department store.
            const dial:Tile=[1920,H-864,128,128];
            B(0,16,1.46,11.2,11.2,2.92,ink);
            B(0,16,3.01,10.84,10.84,.24,white,dial);
            const x=-w/2,z=-d/2,gold=0xffcf81;
            B(x-.6,16,z,1.4,13,13,ink);
            box(at(x-1.38,16,z),a-Math.PI/2,12.6,12.6,.24,white,dial);
            B(x-.8,9.14,z,2.56,.8,d,0x5d3a38);
            B(x-2.04,9.14,z,.16,.28,d,gold);
            box(at(x-.67,25.25,z),a-Math.PI/2,16,4,1.5,white,sign(4));
            for(const k of [-1,1]){
              B(k*6.15,15.1,1,.88,13.6,2.33,0xad9276);
              B(k*6.15,15.1,2.24,.23,13.6,.21,0xffcc71);
              for(let j=0;j<3;j++){
                const top=26-j*3.6,v=z+k*(8.7+j*1.1);
                B(x-.57,(9+top)/2,v,1.25,top-9,.98,0x946852);
                B(x-1.22,(9+top)/2,v,.18,top-9,.29,gold);
              }
            }
          }else if(kind==='neon'&&w>13&&h>27&&(i+side)%2===0){
            const bw=Math.min(w*.59,13),y=10+bw*.625;
            const id=(Math.floor((i+side)/2)+3)%4;
            B(0,y,.67,bw+.7,bw*1.25+.74,1.93,ink,blank,780);
            for(const k of [-1,1])B(0,y+k*(bw*.625+.19),1.62,bw+.54,.16,.17,0xffefd5,blank,780);
            ads.mount(s,at,y,bw,id);
          }else if(!hotel||i%3===0){
            const board=(i+side)%5===0?live:i%2?sponsor(i):sign(1+i%5);
            const bw=Math.min(board===live?22:15,w*.8),bh=board===live?bw*.5625:bw*.25;
            B(0,10+bh/2,.28,bw+.6,bh+.6,.84,ink);
            B(0,10+bh/2,.76,bw,bh,.28,white,board);
          }
        }
        if(home&&i%3!==0){
          // Small apartment entrances and shuttered workshops alternate
          // with quiet frontages. Leave the pavement clear of the track.
          const x=w*.2*side,unit=(i+side+1)%7;
          if(unit===1||unit===4){
            B(0,1.85,.14,w*.8,3.7,.27,0x252c41,blank,480);
            for(let j=0;j<9;j++)B(0,.19+j*.38,.32,w*.76,.34,.13,0x576179,blank,480);
            B(0,3.95,.8,w*.87,.33,1.62,ink,blank,480);
            B(-x,3.73,1.4,2.3,.14,.23,0xffb668,blank,480);
          }else if(unit!==5){
            B(x,1.65,.14,3.4,3.3,.28,ink,blank,480);
            for(const k of [-1,1]){
              B(x+k*.72,1.63,.32,1.32,2.93,.12,unit%2?0xf2c288:0x72a3ab,blank,480);
              B(x+k*.19,1.47,.43,.07,.66,.1,ink,blank,265);
              B(x+k*1.91,1.7,.55,.27,3.4,1.12,0x654455,blank,480);
            }
            B(x,3.49,1,4.6,.33,2,ink,blank,480);
            B(x,3.27,1.72,2.95,.13,.19,0xffe7ac,blank,480);
          }
          if(unit===2||unit===5){
            for(let j=0;j<(unit===5?2:1);j++){
              const u=-x+side*j*1.57;
              B(u,1.12,.64,1.51,2.24,1.19,j?0x2559b1:0xc83139,blank,480);
              B(u,1.58,1.25,1.32,1.05,.07,0xe9fcff,blank,480);
              for(let row=0;row<3;row++)for(let n=-2;n<=2;n++)
                B(u+n*.24,1.29+row*.32,1.3,.15,.23,.05,coats[(n+row*3+10+j)%8],blank,265);
              B(u,.37,1.25,.88,.24,.08,ink,blank,265);
              B(u+.45,.83,1.25,.29,.32,.09,0x293148,blank,265);
            }
          }
          continue;
        }
        const tenant=pick(12);
        if((side<0&&(s===1204.5||s===1940.5||s===6585||Math.round(s)===12334))||
           (side>0&&s===6099)){
          konbini({at,B},w,a,side);
          pick(4); // Preserve the replaced shop's blade height draw.
          continue;
        }
        // Anchor the chain at specific bends, independent of which
        // neighbouring lots were displaced by a cross street.
        const ramen=(old&&(side<0?s===5124||s===5616:s===5352||s===5700))||
          (kind==='neon'&&club&&side<0&&(s===1457.5||s===2377.5||Math.abs(s-12037)<1));
        if(ramen){
          noodleShop({at,B},w,a,side);
          pick(4); // Same seed advance as the replaced awning or blade.
          continue;
        }
        const venue=(tenant+i)%6===1?2:(tenant+i)%6;
        const id=club?venue:6+tenant%(old?6:4);
        if(kind==='neon'&&w>16&&i%3!==1&&!pit){
          // Multiple businesses occupy one building. The directory faces
          // approaching traffic and hangs from the opposite bay to the blade.
          const n=(i+tenant)%8,x=-side*w*.406;
          const tile:Tile=[1920+n%2*64,H-(1+Math.floor(n/2))*152,64,152];
          const y=13.4+(i%3)*1.4;
          B(x,y,1.28,.32,11.7,.42,steel,blank,780);
          for(const dy of [-5,5])B(x,y+dy,1.27,.27,.24,2.53,ink,blank,780);
          const centre=at(x,y,2.39);
          box(centre,a+side*.86,3.84,11.25,.55,ink,blank,780);
          box(centre,a+side*.86,3.6,10.95,.69,white,tile,780);
        }
        if(club)terrace({at,B},w,venue,hotel);
        B(0,1.9,.77,w*.96,4,.36,white,club?lounge(venue):shop(id),780);
        B(0,4.44,1.05,w,1.72,1.42,ink,blank,780);
        if(!old){
          // Recessed glazing behind the structural piers of the arcade.
          const bays=Math.max(2,Math.round(w/4.25));
          B(0,.16,1,w,.32,.56,0x434251,blank,480);
          for(let j=0;j<=bays;j++){
            const x=w*.96*(j/bays-.5);
            B(x,1.88,1.08,.23,3.76,.64,0x303243,blank,480);
            B(x,3.4,1.24,.38,.24,.82,0xffdea6,blank,480);
          }
        }
        if(club){
          B(0,4.51,4.22,w,1.72,.36,ink,blank,780);
          B(0,4.51,4.42,Math.min(w*.98,8.4),1.65,.11,white,marquee(venue),780);
        }else B(0,4.45,1.83,Math.min(w*.96,8),1.56,.18,white,sign(id),780);
        if(!hotel||i%2===1){
          const ht=old?5.8:7+pick(4),bw=ht/4;
          const base=club?8.6:6;
          const origin=at(side*w*.31,base+ht/2,1.9);
          for(const y of [base+.7,base-.5+ht])B(side*w*.31,y,.94,.35,.28,2,ink,blank,780);
          box(origin,a+side*1.03,bw+.2,ht+.3,.38,ink,blank,780);
          box(origin,a+side*1.03,bw,ht,.55,white,blade(id),780);
        }
        if(old){
          // Stagger projecting light boxes and pendants along the food street.
          const stall=(i*7+tenant+(side>0?2:0))%5;
          if(w>8&&stall!==3){
            const x=-side*w*.32,y=6.6+i%3*.58;
            B(x,y+1.36,2,.13,.18,4.04,ink,blank,480);
            const lamp=(u:number,v:number,z:number,j:number,size:number)=>{
              const tile:Tile=[1920+32*(j%4),H-736,32,128];
              const pivot=at(u,v,z),yaw=a+side*1.06;
              const tint=j%2?0xffedbb:0xff4227;
              art.form('round',pivot,yaw,size,1.66*size,size,tint);
              for(const k of [-1,1])box(at(u,v+k*.85*size,z),yaw,size*.72,.13,size*.72,ink,blank,480);
              box(pivot.clone().add(new T.Vector3(Math.sin(yaw),0,Math.cos(yaw)).multiplyScalar(size*.5)),
                yaw,.57*size,1.58*size,.045,white,tile,480);
            };
            lamp(x,y,3.74,i,1.46);
            if(stall===0||stall===2){
              const origin=at(x,y+3.15,2.26);
              B(x,y+3.15,1,.21,.3,2.1,steel,blank,480);
              box(origin,a+side*.88,3.91,1.65,.32,ink,blank,480);
              box(origin,a+side*.88,3.74,1.49,.41,white,sign(6+i%4),480);
            }
          }
          // Walk-up food counters, striped awnings, cooks, paper lanterns.
          const awning=[0xe93242,0xf38624,0x118484,0xff4b7d][pick(4)];
          // Open-air greengrocers trade under canvas, between the food counters.
          if((side<0?[5100,5184,5268,5448,5640]:[5148,5232,5508,5748]).includes(s)){
            for(let j=-4;j<=4;j++){
              const x=j*w/9;
              B(x,3.64,2.75,w/9,.21,3.54,j%2?0x228876:0xffe9b2,blank,480);
              B(x,3.34,4.45,w/9,.51,.17,j%2?0x165c51:0xe7bc7e,blank,480);
            }
            for(const k of [-1,1])B(k*w*.47,1.82,4.34,.13,3.64,.13,steel,blank,480);
            B(0,3.46,3.62,w*.78,.13,.17,0xffefb4,blank,480);
            for(let j=-2;j<=2;j++){
              const x=j*w*.17;
              B(x,.68,3.72,w*.163,1.36,1.26,0x925634,blank,480);
              for(let k=-1;k<=1;k++)B(x+k*w*.048,1.49,3.72,w*.045,.42,.9,
                [0xee512d,0xffaf23,0x84ae36,0xffda65,0x69a660][j+2],blank,265);
              B(x,1.21,4.39,.55,.32,.06,0xffefca,blank,265);
            }
            B(0,1.1,2.46,.68,1.55,.48,0x2f7591,blank,265);
            B(0,2.06,2.46,.43,.48,.43,0xffca98,blank,265);
            B(0,2.3,2.46,.55,.19,.52,white,blank,265);
            continue;
          }
          B(0,3.1,2.72,w, .32,3.4,awning,blank,480);
          B(0,2.87,4.26,w,.34,.18,0xffe6ac,blank,480);
          B(0,2.92,2.9,w*.96,.16,.3,0xffeac4,blank,480);
          B(0,.37,3.45,w*.87,1.5,.7,0x723b38,blank,480);
          B(0,1.16,3.45,w*.9,.18,.9,0xffb869,blank,480);
          for(const j of [-1,0,1]){
            const x=j*w*.33;
            B(x,.88,2.4,.55,1.23,.44,j===0?0xffffff:wave,blank,265);
            B(x,1.68,2.4,.42,.49,.42,0xffc58c,blank,265);
            B(x,1.94,2.4,.45,.15,.44,ink,blank,265);
            B(x,1.34,3.39,.58,.22,.44,0xffffdf,blank,265);
            B(x,1.51,3.39,.4,.17,.34,0xee761e,blank,265);
          }
          // Indigo noren, striped canopies and open counters alternate.
          if(stall===1||stall===3){
            const cloth=stall===3?0x182753:0x812639;
            for(let j=-2;j<=2;j++){
              B(j*w*.181,2.31,4.42,w*.174,1.03,.067,cloth,blank,480);
              B(j*w*.181,1.92,4.46,w*.174,.066,.035,0xffe2a1,blank,480);
            }
          }else if(stall===4){
            for(let j=-3;j<=3;j++)B(j*w/7,3.1,2.72,w/14,.35,3.43,0xffedc8,blank,480);
          }
          const row=stall===3?1:stall===1?2:3;
          for(let j=-row;j<=row;j++){
            if((stall===3||stall===1)&&Math.abs(j)<row)continue;
            const x=j*w*.41/row;
            B(x,2.65,4.62,.25,.85,.25,ink,blank,480);
            B(x,2.46,4.62,.56,.84,.55,(j+i)%3?0xff391b:0xffedc2,blank,480);
            B(x,2.46,4.91,.48,.79,.04,white,[1920+32*((i+j+4)%4),H-736,32,128],480);
          }
        }
      }
    }
  }
  district(0,1170,shore,39,'hotel');
  district(1170,2490,both,23,'neon');
  district(2490,4390,both,58,'express');
  district(5070,5820,both,12,'old');
  district(5820,7026,both,18,'home');
  district(track.totalLength-760,track.totalLength,shore,27,'neon');

  const lantern=new T.Vector3(-5,-4,-964),yaw=-.14;
  if(clear(lantern,yaw,128,52)&&allocate(lantern,yaw,128,52)){
    waterfront(lantern);
    observatory(lantern,yaw);
  }
  const broadcast=new T.Vector3(1142,2,-1389);
  if(clear(broadcast,0,98,98)&&allocate(broadcast,0,98,98)){
    waterfront(broadcast);
    broadcastTower(broadcast);
  }
  for(const build of skyline)build();
  // Stagger the backlit ridgeline inland. Use a separate run after the
  // storefronts so a new tower cannot displace a business or a side street.
  for(let row=0;row<2;row++)for(let s=25+row*39;s<1330;s+=84){
    const q=track.trackToWorld(s,-345-row*94-pick(34)).setY(-4);
    const a=pick(3)*.24,w=38+pick(23),d=36+pick(22);
    if(q.x>-55||bridgeView(q,a,w,d)||!clear(q,a,w+96,d+96)||!allocate(q,a,w+2,d+2))continue;
    waterfront(q);
    box(q,a,w+2,15,d+2,0x28344a,quayLobby);
    tower(q,a,w,d,132+row*76+pick(142),'skyline',design());
  }

  // A second deck swings out of the office podiums, crosses the railway
  // and slips over the crest. Keep the girders level across each section,
  // independently of the bank below. The metro runs at +22 m on the right.
  {
    const pearl=0xc1d5de,web=0x236a76,amber=0xffac43;
    const section=(i:number)=>{
      const u=i/24,s=3680+240*u;
      const {right,pos}=track.sampleAt(s);
      const x=right.setY(0).normalize();
      const p=pos.clone().addScaledVector(x,31-62*u+27*(1-2*u)**5);
      p.y+=18+2*Math.cos(u*Math.PI);
      return (offset:number,height:number)=>p.clone().addScaledVector(x,offset).addScaledVector(up,height);
    };
    // Extend the chords a little so that the outside of a curved span
    // closes, even where the ramp turns away from the expressway.
    for(let i=0;i<24;i++){
      const at=section(i),next=section(i+1);
      function run(x:number,y:number,w:number,h:number,c:number){
        const a=at(x,y),b=next(x,y),z=b.clone().sub(a),length=z.length();
        z.normalize();
        const right=up.clone().cross(z).normalize();
        art.stamp(new T.Matrix4().makeBasis(right,z.clone().cross(right),z)
          .scale(new T.Vector3(w,h,length+.54)).setPosition(a.lerp(b,.5)),c,blank,780);
      }
      run(0,0,10.6,.75,pearl);
      run(0,-1.33,8.6,2,web);
      for(const side of both){
        run(side*5,.89,.52,1.17,0x839aaf);
        run(side*5.04,1.52,.59,.18,pearl);
        run(side*4.28,-2.23,.7,.38,0x638699);
        run(side*4.91,-.44,.39,.18,amber);
        beam(at(side*4.29,-2.2),at(side*4.29,-.31),.24,pearl,780);
      }
      beam(at(-4,-2.36),at(4,-2.36),.38,steel,780);
      if(i%2===0)beam(at(-2,-2.49),at(2,-2.49),.26,0xffe4ac,780);
      if(i===2||i===20){
        const foot=at(0,-10);
        beam(foot.clone().setY(-4),foot,3.32,0x8496ac,780);
        for(const side of both){
          beam(foot,at(side*3.9,-3.1),2.17,pearl,780);
          beam(at(side*1.6,-10),at(side*4.9,-3.1),.24,amber,780);
        }
        beam(at(-5,-2.97),at(5,-2.97),1.45,pearl,780);
      }
    }
  }

  // Short runs of louvred noise barriers on the city side. The cranked
  // tops catch the streetlights, leaving the LED screens clear above them.
  for(const [start,count] of [[3416,11],[3904,17]]){
    const edge=(i:number,h:number,inset=0)=>{
      const s=start+i*8;
      return track.trackToWorld(s,-track.wallAt(s)-1.4+inset,h);
    };
    for(let i=0;i<count;i++){
      const a=edge(i,1.49),b=edge(i+1,1.49),z=b.clone().sub(a),length=z.length();
      z.normalize();
      const right=up.clone().cross(z).normalize();
      art.stamp(new T.Matrix4().makeBasis(right,z.clone().cross(right),z)
        .scale(new T.Vector3(.28,3.2,length+.1)).setPosition(a.lerp(b,.5)),0x415577,blank,780);
      beam(edge(i,3.1),edge(i+1,3.1),.28,0x92aec2,780);
      beam(edge(i,3.73,.48),edge(i+1,3.73,.48),.24,0xc9e7f2,780);
      beam(edge(i,.2),edge(i,3.14),.47,0x748ba3,780);
      beam(edge(i,3.04),edge(i,3.73,.48),.36,0xabc9db,780);
      beam(edge(i,1.76,.18),edge(i+1,1.76,.18),.13,0x8fa5b5,780);
      beam(edge(i,2.52,.24),edge(i,3,.24),.2,i%4===0?0xffb33f:0xe6fbff,780);
    }
    beam(edge(count,.2),edge(count,3.14),.47,0x748ba3,780);
    beam(edge(count,3.04),edge(count,3.73,.48),.36,0xabc9db,780);
  }

  // Lanterns hang from extensions on the existing 42 m streetlight grid.
  // Keep the catenary above traffic, with gaps at both pedestrian bridges.
  const paper=[0xff483d,0xffe8a4,0xff5781,0xffb642];
  for(let s=5082;s<track.course.checkpoints![2]*track.totalLength-70;s+=42){
    if(Math.abs(s-5480)<20||Math.abs(s-5720)<20)continue;
    const w=track.wallAt(s)+.42;
    const at=(t:number)=>track.trackToWorld(s,w*t,8.7+1.85*t*t);
    for(const side of both)beam(track.trackToWorld(s,w*side,6.82),at(side),.16,steel,780);
    for(let i=-8;i<=8;i++){
      const p=at(i/8);
      if(i<8)beam(p,at((i+1)/8),.065,ink,480);
      if(Math.abs(i)===8)continue;
      const tint=s<5300?(i%3?0xff3526:0xffedbd):s<5510?
        (i%2?0xffd48b:0xfff1cb):paper[(s/42+8+i)%4];
      const light=(y:number,w:number,h:number,c:number)=>
        box(p.clone().addScaledVector(up,-y),s+i,w,h,w,c,blank,480);
      light(.18,.16,.36,ink);
      light(.39,.59,.14,ink);
      light(.94,.84,1.03,tint);
      light(.94,.94,.68,tint);
      light(1.5,.59,.14,ink);
      light(1.72,.1,.34,0xff5535);
    }
  }

  // Leave openings between groups and keep the stall counters behind them.
  for(const side of both)for(let s=5090;s<5790;s+=1.37){
    if(mouth(s,side,2)||s%19<4||s%42<1||s%42>41||Math.abs(s-5480)<3||Math.abs(s-5720)<3)continue;
    const {right}=track.sampleAt(s);
    const a=Math.atan2(-side*right.x,-side*right.z);
    const {at,B}=lot(track.trackToWorld(s,side*(track.wallAt(s)+1.1+roll()*.36),.21),a);
    const coat=coats[Math.floor(roll()*coats.length)],h=.91+.2*roll();
    B(0,.41*h,0,.39,.82*h,.33,ink,blank,265);
    B(0,1.13*h,0,.53,.76*h,.38,coat,blank,480);
    B(0,1.67*h,0,.36,.38*h,.36,roll()<.5?0xffbf84:0xffdbab,blank,265);
    B(0,1.84*h,0,.4,.17,.41,roll()<.25?0xff4759:0x211935,blank,265);
    const hand=roll()<.5?-1:1;
    beam(at(hand*.19,1.27*h,0),at(hand*.44,1.89*h,.17),.16,coat,265);
    B(hand*.44,1.89*h+.34,.17,.13,.7,.13,neon[Math.floor(roll()*6)],baton,265);
  }

  // Paper showers along the kerbs, including the grandstand home straight.
  // Animate in the existing façade batches with no per-particle CPU work.
  for(const centre of [5140,5320,5640,track.totalLength-142,track.totalLength-53]){
    for(const side of both)for(let i=0;i<105;i++){
      const s=centre+roll()*52-26;
      const p=track.trackToWorld(s,side*(track.wallAt(s)-roll()*3),6.4);
      box(p,roll()*6,.19,.28,.045,neon[i%6],[-2,roll(),0,0],480);
    }
  }

  // Street bridges are walkways, safely above the race and open below.
  for(const s of [1345,1840,2395,5480,5720]){
    const {right,pos}=track.sampleAt(s),a=Math.atan2(-right.z,right.x);
    const w=track.wallAt(s)+2.25;
    const {B,at}=lot(pos,a);
    for(const side of both)B(side*w,4.9,0,1.4,14,2.6,steel);
    B(0,11.45,0,2*w+2,.85,4.1,ink);
    B(0,13.4,0,2*w+2,3.1,3.8,white,glass(0));
    B(0,15.07,0,2*w+2.6,.38,4.4,steel);
    B(0,11.42,2.1,2*w+2,.22,.2,neon[s%6]);
    for(let k=-w;k<w;k+=3)beam(at(k,12,2),at(k,14.9,2),.16,0x95b6c8);
    const board=s===1840?cabinet:s===2395||s===1345?live:sponsor(s);
    const bw=board===cabinet?26:board===live?11:14;
    const bh=board===cabinet?3.35:board===live?6.2:3.5;
    B(0,11.7+bh/2,2.26,bw+.6,bh+.4,.54,ink);
    B(0,11.7+bh/2,2.68,bw,bh,.32,white,board);
  }
}

export function city(track:SpeedwayTrack,root:T.Group) {
  const canvas=document.createElement('canvas');
  canvas.width=W;canvas.height=H;canvas.lang='ja';
  nightAtlas(canvas.getContext('2d')!);
  const map=new T.CanvasTexture(canvas);
  map.name='Harbour City • night windows';map.colorSpace=T.SRGBColorSpace;
  const art=districts(root,map);
  const ads=campaigns(root);
  const pond=koiScreens(root);
  const signs=fashionSigns(root);
  const grove=blossoms(root);
  streets(grove,signs,track,art,ads,pond);
  const petals=grove.finish();
  const lettering=signs.finish();
  const fish=pond.finish();
  const face=ads.finish();
  const update=art.finish();
  return (dt:number,s:number)=>{
    const p=track.sampleAt(s).pos;
    p.x*=track.direction;
    lettering(track.direction);face(track.direction);fish(dt,s);petals(dt,s);
    update(dt,p,track.direction);
  };
}
