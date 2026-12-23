import * as T from 'three';
import type { SpeedwayTrack } from './track';
import type { Point } from './bayArt';

// Two swells and a short wind chop share this periodic slope field. Sampling
// mip levels at grazing angles keeps the sun path from flickering at speed.
function swell(){
  const n=128,values=new Uint8Array(n*n*4);
  const waves=[[1,3],[2,-4],[3,5],[4,1],[-2,7],[6,5],[-7,8],[8,13],[11,-14],[9,20]];
  for(let i=0;i<n*n;i++){
    let x=0,y=0,h=0;
    for(const [a,b] of waves){
      const phase=(a*(i%n)+b*Math.floor(i/n))*2*Math.PI/n+a*b;
      const slope=Math.cos(phase)/Math.hypot(a,b);
      x+=a*slope;y+=b*slope;h+=Math.sin(phase);
    }
    values.set([128+x*19,128+y*15,128+h*12,255],4*i);
  }
  const tex=new T.DataTexture(values,n,n);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}

export type Stamp=(p:Point,rx:number,rz:number,fade:number,channel?:number)=>void;

export function coastWater(track:SpeedwayTrack,root:T.Group,clock:{value:number},cape:Point){
  // Bake distance to the actual shore once. R encodes 120 m of shoals,
  // G the contact shadows of moorings and hulls, B the bridge, A the illuminated liner.
  const n=512,data=new Uint8Array(n*n*4);
  function stamp(p:Point,rx:number,rz:number,fade:number,channel=0,strength=1){
    const u=(p.x+512)/4-.5,v=(p.z+1024)/4-.5;
    const w=(rx+fade)/4,h=(rz+fade)/4;
    for(let j=Math.max(0,Math.ceil(v-h));j<=Math.min(n-1,v+h);j++){
      for(let i=Math.max(0,Math.ceil(u-w));i<=Math.min(n-1,u+w);i++){
        const x=(i-u)*4,z=(j-v)*4;
        const radial=Math.sqrt((x/rx)**2+(z/rz)**2);
        const d=radial>1?Math.sqrt(x*x+z*z)*(1-1/radial):0;
        const k=4*(i+j*n)+channel;
        data[k]=Math.max(data[k],255*strength*(1-d/fade));
      }
    }
  }
  for(let i=0;i<track.samples.length;i+=4){
    const {pos,s}=track.samples[i];
    if(s>4218&&s<track.totalLength-115){
      // The long shadow moves away from the deck as the approach climbs.
      // Bake in local space so it follows the sun on the reflected layout.
      const sun=track.sunDirection;
      stamp(pos.clone().addScaledVector(sun,-(pos.y-1)/sun.y),15,15,5,2);
    }
    else if(s>2200||s<400){
      const r=s<145||s>track.totalLength-115?52:s<2980?40:29;
      stamp(pos,r,r,120);
    }
  }
  stamp(cape,72,64,120);
  // Sandbars flanking the deeper navigation channel. Leave enough depth
  // above the banks to keep the shore break off the open water.
  for(const [x,z,w,h,fade,height] of [
    [207,816,92,41,105,.67],[-86,751,67,38,128,.55],
    [94,537,41,86,99,.61],[-138,303,47,108,92,.53],
    [152,134,86,46,120,.55],[514,389,53,42,84,.58],
    [531,-145,44,75,110,.58]
  ])stamp(cape.clone().set(x,0,z),w,h,fade,0,height);
  const shore=new T.DataTexture(data,n,n);
  shore.magFilter=shore.minFilter=T.LinearFilter;shore.needsUpdate=true;
  const water=new T.ShaderMaterial({
    uniforms:{clock,sun:{value:track.sunDirection},swell:{value:swell()},shore:{value:shore}},
    vertexShader:`
      varying vec3 p;
      varying vec2 q;
      varying float orientation;
      void main(){
        p=(modelMatrix*vec4(position,1.)).xyz;
        q=vec2(position.x,-position.y);
        orientation=sign(modelMatrix[0].x);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 p;
      varying vec2 q;
      varying float orientation;
      uniform sampler2D swell,shore;
      uniform float clock;
      uniform vec3 sun;
      void main(){
        vec3 eye=cameraPosition-p;
        float d=length(eye);
        vec3 v=eye/d;
        vec3 a=texture2D(swell,q/69.+clock*vec2(.011,-.045)).xyz-.5;
        vec3 b=texture2D(swell,vec2(q.x+q.y,q.y-q.x)/42.+clock*vec2(-.051,.026)).xyz-.5;
        vec3 c=texture2D(swell,q/9.+clock*vec2(.09,-.121)).xyz-.5;
        vec2 slope=a.xy*.56+b.xy*.47+c.xy*.34;
        float crest=a.z+b.z*.62+c.z*.42;
        vec3 normal=normalize(vec3(slope.x*orientation,1.,slope.y));
        vec3 r=reflect(-v,normal);
        vec2 base=q+vec2(512.,1024.);
        vec3 coast=texture2D(shore,(base+slope*11.)/2048.).rgb;
        float depth=120.*(1.-coast.r);
        float shoal=1.-smoothstep(0.,114.,depth+crest*19.);
        vec3 col=mix(vec3(.003,.138,.41),vec3(.005,.68,.635),shoal);
        col+=vec3(.08,.145,.095)*shoal*shoal;
        col*=1.+.72*crest;
        // Daylight horizon colour reflected in cool facets, with a broken
        // specular track that follows the actual sun on both layouts.
        float face=clamp(dot(v,normal),0.,1.);
        float gold=max(0.,dot(r,sun));
        vec3 sky=mix(vec3(.56,.71,.84),vec3(.034,.28,.73),smoothstep(.0,.54,r.y));
        col=mix(col,sky,.11+.33*pow(1.-face,4.));
        col+=vec3(1.,.74,.39)*(.19*pow(gold,11.)+.96*pow(gold,118.));
        col+=vec3(1.,.94,.79)*3.8*pow(gold,1100.);
        col+=vec3(.61,.87,1.)*smoothstep(.32,.47,crest)*.56;
        // Sample along the reflected ray at a varying height. This leaves
        // broken streaks under the fleet without a second scene render.
        vec2 away=-vec2(orientation*v.x,v.z);
        vec2 offset=away*(.69+abs(crest)*21.)/(.064+abs(v.y));
        vec4 echo=texture2D(shore,(base+offset+slope*24.)/2048.);
        float shade=max(.48*smoothstep(.94,1.,echo.r),.37*echo.b);
        col=mix(col,vec3(.018,.086,.166),shade);
        col=mix(col,vec3(.96,.765,.59),echo.g*clamp(.34+crest,.1,.6));
        // A broken band of amber windows above the dark reflected hull.
        float glimmer=smoothstep(-.15,.44,crest+.23*sin(q.x*.7+q.y*.42));
        col=mix(col,mix(vec3(.04,.08,.19),vec3(1.32,.53,.13),glimmer),.78*echo.a);
        col*=1.-.74*coast.g-.32*coast.b;
        // A narrow advancing lip and a slower, broken lace of backwash.
        // Short chop disappears into the existing swell mip chain.
        float run=depth+4.*a.z+1.4*b.z;
        float breaker=cos(run*.49+clock*1.94);
        float lip=smoothstep(.58,.98,breaker+1.36*c.z+.78*b.z);
        float wash=1.-smoothstep(1.,8.,run+4.*breaker+11.*c.z);
        float foam=max(wash*.76,lip*(1.-smoothstep(4.,24.,run)));
        col=mix(col,vec3(.87,.99,1.),foam*.94);
        col=mix(col,vec3(.70,.74,.82),smoothstep(590.,1420.,d));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  });
  const ocean=new T.Mesh(new T.PlaneGeometry(4600,4600),water);
  ocean.name='Crescent Bay surf';
  ocean.rotation.x=-Math.PI/2;ocean.renderOrder=2;root.add(ocean);
  return stamp;
}
