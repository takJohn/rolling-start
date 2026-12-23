import * as T from 'three';
import type {SpeedwayTrack} from './track';

// One continuous water backdrop outside the ribs. The light shafts, reef and
// suspended particles are baked once. Swimmers occupy the space in between.
function reef(){
  const c=document.createElement('canvas');
  c.width=2048;c.height=1024;
  const g=c.getContext('2d')!;
  let seed=773;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const sea=g.createLinearGradient(0,0,0,1024);
  for(const [i,col] of ['#acffff','#21e5ee','#009ada','#0051a7','#05174e'].entries())sea.addColorStop(i/4,col);
  g.fillStyle=sea;g.fillRect(0,0,2048,1024);
  const shafts=g.createLinearGradient(0,0,0,880);
  shafts.addColorStop(0,'#edffff42');shafts.addColorStop(1,'#70fffc00');
  g.fillStyle=shafts;
  for(let i=0;i<86;i++){
    const x=rand()*2500-450,w=rand()**3*94+2;
    g.beginPath();g.moveTo(x,0);g.lineTo(x+w,0);g.lineTo(x+413+w*2,880);g.lineTo(x+398,880);g.fill();
  }
  for(let i=0;i<3100;i++){
    const x=rand()*2048,y=rand()**2*400;
    g.fillStyle='rgba(255,255,255,'+(.36*(1-y/400))+')';
    g.beginPath();g.ellipse(x,y,rand()*55,rand()*5,rand()*.18,0,7);g.fill();
  }
  g.lineCap='round';
  function coral(x:number,y:number,a:number,len:number,n:number){
    const X=x+Math.sin(a)*len,Y=y-Math.cos(a)*len;
    g.lineWidth=n*2;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();
    if(n>1)for(const d of [-1,1])coral(X,Y,a*.76+d*(.16+rand()*.66),len*(.62+rand()*.32),n-1);
  }
  for(let j=0;j<3;j++)for(let i=0;i<55;i++){
    const x=rand()*2048,y=840+j*99+70*Math.sin(x*.012)+rand()*54;
    g.fillStyle=['#074d86','#073065','#061942'][j];
    g.beginPath();g.ellipse(x,y,50+rand()*107,60+rand()*100,0,0,7);g.fill();
    g.strokeStyle=j===0?'#09699c':['#ff6d70','#c151ca','#27e4c0','#ffb547','#366cdc'][i%5];
    if ((i+j)%4===0) {
      // Fans of ribbon kelp break up the branching silhouettes.
      g.strokeStyle=j===0?'#075486':i%3?'#148f99':'#39c69b';
      for(let k=-3;k<=3;k++){
        const h=92+rand()*136;
        g.lineWidth=4+rand()*6;
        g.beginPath();g.moveTo(x,y-40);
        g.bezierCurveTo(x+k*14,y-h*.7,x+k*7-24,y-h,x+k*15,y-h-15);
        g.stroke();
      }
    } else coral(x,y-65,rand()-.5,15+rand()*42,i%3?5:4);
  }
  g.lineWidth=1.6;
  for(let i=0;i<1700;i++){
    g.strokeStyle='#c1fbff75';g.beginPath();g.arc(rand()*2048,rand()*1024,rand()**4*6+.55,0,5);g.stroke();
  }
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=T.RepeatWrapping;tex.anisotropy=4;
  return tex;
}

export function aquarium(track:SpeedwayTrack){
  const water=new T.Group();
  track.group.add(water);
  const span=track.tunnelExit-track.tunnelEntry;
  const pos:number[]=[],uv:number[]=[],idx:number[]=[];
  for(const side of [-1,1])for(let i=0;i<=64;i++){
    const t=i/64, f=track.sampleAt(track.tunnelEntry+t*span);
    const depth=T.MathUtils.smoothstep(Math.min(t,1-t),0,.075);
    for(let j=0;j<=16;j++){
      const a=j*Math.PI/32;
      const p=f.pos.clone().addScaledVector(f.right,side*(16.1+4*depth)*Math.cos(a))
        .addScaledVector(f.up,1+(10.6+6.4*depth)*Math.sin(a));
      const n=pos.length/3;pos.push(...p.toArray());uv.push(t*(side===1?2.45:-2.1)+(side===1?0:.61),j/16);
      if(i&&j)idx.push(n-18,n-17,n,n-18,n,n-1);
    }
  }
  const tube=new T.BufferGeometry();
  tube.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  tube.setAttribute('uv',new T.Float32BufferAttribute(uv,2));tube.setIndex(idx);
  const skin=new T.MeshBasicMaterial({map:reef(),side:T.DoubleSide});
  skin.onBeforeCompile=s=>{
    s.uniforms.tide=track.tide;
    s.fragmentShader='uniform float tide;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec2 p=vMapUv;
      p.x += .004*sin(29.*p.y+tide+16.*p.x);
      p.y += .009*sin(46.*p.x+1.2*tide)*p.y;
      diffuseColor*=texture2D(map,p);
      // Sliding sun shafts and broken caustics on the reef glass.
      vec2 cell=p*vec2(46.,18.);
      vec2 net=sin(cell+1.8*sin(cell.yx*.74+tide*.63)+tide*.78);
      float glints=1.-smoothstep(.03,.21,abs(net.x+net.y));
      float shaft=smoothstep(.73,1.,sin(39.*p.x+3.*p.y+.58*sin(tide+p.y)));
      diffuseColor.rgb+=vec3(.025,.19,.22)*(glints*.53+shaft*.37)*smoothstep(.08,.74,p.y);
    `);
  };
  water.add(new T.Mesh(tube,skin));
  const xyz:number[]=[],rgb:number[]=[],motion:number[]=[],axis:number[]=[];
  let seed=41;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  type P=[number,number,number];
  function swimmer(s:number,x:number,h:number,size:number,dir:number,ray:boolean,tint:number){
    const f=track.sampleAt(track.tunnelEntry+s);
    const base=f.pos.clone().addScaledVector(f.up,h).addScaledVector(f.right,x);
    const along=ray?f.right:f.tangent,across=ray?f.tangent:f.right;
    const phase=random()*6.28;
    function tri(a:P,b:P,c:P,color:number,light=1){
      const col=new T.Color(color).multiplyScalar(light);
      for(const [u,v,w] of [a,b,c]){
        const p=base.clone().addScaledVector(along,u*size*dir).addScaledVector(f.up,v*size).addScaledVector(across,w*size);
        xyz.push(...p.toArray());rgb.push(...col.toArray());
        motion.push(phase,ray?w*w*size*.19:Math.max(0,-u)*size*.09,ray?1:0);
        axis.push(...along.toArray().map(k=>k*dir));
      }
    }
    if(ray){
      for(const d of [-1,1]){
        const wing:P[]=[[.42,0,0],[.5,.02,d*.16],[.33,.01,d*.36],[-.23,.08,d],[-.18,-.04,d*.48],[-.43,0,d*.18],[-.48,0,0]];
        for(let n=0;n<wing.length-1;n++)tri([0,-.12,0],wing[n],wing[n+1],tint,n===2?.56:1);
        tri([.4,0,d*.13],[.57,-.035,d*.24],[.36,0,d*.24],0x07325b);
        tri([-.4,0,0],[-.4,0,.04*d],[-1.31,.09,0],0x07325b);
      }
    }else{
      const nose:P=[.56,0,0],tail:P=[-.38,0,0],top:P=[.06,.23,0],bottom:P=[.08,-.2,0];
      for(const d of [-1,1]){
        const mid:P=[.1,0,d*.13];
        tri(nose,top,mid,tint,1.2);tri(tail,top,mid,tint,.78);
        tri(nose,bottom,mid,0xa1f7ff);tri(tail,bottom,mid,tint,.5);
        tri([.28,.055,d*.091],[.34,.055,d*.078],[.31,.005,d*.092],0x072152);
      }
      tri([-.32,0,0],[-.62,.22,0],[-.54,0,0],tint);
      tri([-.32,0,0],[-.62,-.22,0],[-.54,0,0],tint);
      tri(top,[-.18,.3,0],[-.22,.045,0],tint,.72);
    }
  }
  for(const d of [-1,1])for(let j=0;j<7;j++)for(let i=0;i<17;i++){
    const y=3.4+random()*4.4;
    swimmer(16+j*15+random()*9,d*(17.1+random()*1.1-.26*(y-3)),y,.65+random()*1.46,j%2?1:-1,false,
      [0xffae19,0x36faff,0xff6953,0x2053ae,0xffe846][(j+i%2)%5]);
  }
  for(const [s,x,size,d] of [[24,1,7,-1],[90,3,6,-1],[101,-3,4,1]])
    swimmer(s,x,13.65,size,d,true,0x11537a);
  // Two small shoals silhouetted high above the road between the rays.
  for(const side of [-1,1])for(let i=0;i<22;i++){
    const t=i/22;
    swimmer((side<0?31:65)+14*t+random()*3,side*(7+4*t+random()*2),
      11.7+1.1*Math.sin(t*5)+random()*1.4,1.1+random()*.94,side,false,
      i%4?0x126ea4:0xffca38);
  }
  // Keep the shark in the existing swimmer batch. Local x runs nosewards,
  // y upwards and z across the body. The camera sees the pale underside.
  const frame=track.sampleAt(track.tunnelEntry+56);
  const centre=frame.pos.clone().addScaledVector(frame.up,13.85);
  function sharkTri(a:P,b:P,c:P,paint:number){
    const colour=new T.Color(paint);
    for(const [x,y,z] of [a,b,c]){
      xyz.push(...centre.toArray());
      rgb.push(...colour.toArray());
      motion.push(x,z,2);
      axis.push(y,0,0);
    }
  }
  const sections:P[]=[[5.7,.04,.04],[5.18,.52,.69],[4.1,.86,1.01],[2.1,1.08,1.1],
    [.28,1,.96],[-1.65,.68,.62],[-3.6,.27,.24],[-4.18,.22,.16]];
  function ring([x,h,w]:P,i:number):P {
    const angle=i*Math.PI/6;
    return [x,h*Math.cos(angle),w*Math.sin(angle)];
  }
  for(let j=1;j<sections.length;j++)for(let i=0;i<12;i++){
    const a=sections[j-1],b=sections[j];
    const col=[0x082c4c,0x10466a,0x21668a,0x408fa6,0x83c6d1,0xb1e4e1][Math.min(i,11-i)];
    sharkTri(ring(a,i),ring(b,i),ring(b,i+1),col);
    sharkTri(ring(a,i),ring(b,i+1),ring(a,i+1),col);
  }
  // Swept first dorsal, secondary dorsal, asymmetric caudal fin and lower lobe.
  sharkTri([1.7,.78,0],[-.5,2.72,0],[-.24,.76,0],0x0b3859);
  sharkTri([-2.55,.32,0],[-3.28,.97,0],[-3.17,.25,0],0x103c60);
  sharkTri([-3.65,0,0],[-6.48,2.65,0],[-4.82,.03,0],0x0b3555);
  sharkTri([-3.65,0,0],[-4.82,.03,0],[-5.91,-1.68,0],0x165577);
  for(const d of [-1,1]){
    const tip:P=[-.87,-.68,d*3.68];
    sharkTri([2.85,-.19,d*.81],tip,[.8,-.35,d*.68],0x22628a);
    sharkTri([.8,-.35,d*.68],tip,[.25,-.26,d*.82],0x0a385a);
    sharkTri([-1.4,-.26,d*.36],[-2.63,-.45,d*1.29],[-2.28,-.28,d*.33],0x1c5371);
    sharkTri([4.95,.03,d*.81],[4.56,.14,d*.92],[4.67,-.12,d*.91],0x01152c);
    sharkTri([5.4,-.39,0],[4.24,-.47,d*.87],[4.95,-.58,d*.48],0x08253d);
    for(let i=0;i<4;i++){
      const x=3.12+i*.21;
      sharkTri([x,.29,d*1.035],[x-.18,-.43,d*1.02],[x+.09,-.16,d*1.08],0x0b4262);
    }
  }
  const geo=new T.BufferGeometry();
  for(const [key,values] of Object.entries({position:xyz,color:rgb,motion,axis}))geo.setAttribute(key,new T.Float32BufferAttribute(values,3));
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
  mat.onBeforeCompile=s=>{
    s.uniforms.tide=track.tide;
    s.uniforms.reefBasis={value:new T.Matrix3().setFromMatrix4(new T.Matrix4().makeBasis(frame.right,frame.up,frame.tangent))};
    s.vertexShader='uniform float tide; uniform mat3 reefBasis; attribute vec3 motion,axis;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      if(motion.z>1.5){
        // Patrol an ellipse above the glass, banking into the turns. A travelling
        // wave starts behind the gills and peaks at the tip of the tail.
        float a=tide*.38, x=motion.x;
        vec2 dir=normalize(vec2(5.6*cos(a),-3.4*sin(a)));
        vec2 side=vec2(-dir.y,dir.x);
        float sweep=1.-smoothstep(-6.5,2.8,x);
        float z=motion.y+.97*sweep*sweep*sin(tide*4.2+x*.62);
        vec2 path=vec2(5.6*sin(a),3.4*cos(a))+dir*x+side*z;
        transformed+=reefBasis*vec3(path.x,axis.x+.19*sin(a*2.)-.09*z,path.y);
      } else {
        float beat=motion.x+tide*mix(5.,1.85,motion.z);
        transformed.y+=motion.y*sin(beat)+.16*sin(motion.x+tide);
        transformed+=axis*sin(tide*.57+motion.x)*mix(1.65,2.35,motion.z);
      }
    `);
  };
  water.add(new T.Mesh(geo,mat));
}
