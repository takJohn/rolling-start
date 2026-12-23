import {trimScenery} from './sceneryBounds';
import * as T from 'three';
import {treeMaterial,treeModel} from './woodland';
import type {SpeedwayTrack} from './track';
const V=T.Vector3, tau=2*Math.PI;

// Bake both islands into one coloured mesh and one moving water surface.
export function waterPark(track:SpeedwayTrack){
  let seed=477;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const spray:number[]=[],points:number[]=[],colors:number[]=[],pools:number[]=[],uv:number[]=[];
  const crowns:T.Matrix4[]=[];
  const rock=new T.DodecahedronGeometry(1,0);
  function solid(geo:T.BufferGeometry,col:number,mat=new T.Matrix4(),band=false){
    const {position,normal,uv:tex}=geo.attributes;
    const v=new V(), n=new V(), tint=new T.Color(col),light=new V(.69,.69,.22).normalize();
    const normals=new T.Matrix3().getNormalMatrix(mat);
    for(let k=0;k<(geo.index?.count??position.count);k++){
      const i=geo.index?geo.index.getX(k):k;
      v.fromBufferAttribute(position,i).applyMatrix4(mat);
      n.fromBufferAttribute(normal,i).applyMatrix3(normals).normalize();
      const tone=band && (Math.floor(tex.getX(i)*144+.5)%12<2) ? new T.Color(0xfff7d8):tint;
      const l=.42+.63*Math.max(0,n.dot(light))+.12*n.y;
      points.push(v.x,v.y,v.z);colors.push(tone.r*l,tone.g*l,tone.b*l);
    }
  }
  const unit=new T.CylinderGeometry(1,1,1,8);
  function pillar(p:T.Vector3,r:number,color:number){
    solid(unit,color,new T.Matrix4().makeScale(r,p.y+9,r).setPosition(p.x,(p.y-9)/2,p.z));
  }
  function boulder(v:T.Vector3,x:number,y:number,z:number,col:number){
    solid(rock,col,new T.Matrix4().makeRotationY(rand()*tau).scale(new V(x,y,z)).setPosition(v));
  }
  function island(x:number,z:number,yaw:number,scale:number){
    const frame=new T.Matrix4().makeRotationY(yaw).scale(new V(scale,scale,scale)).setPosition(x,0,z);
    const p=(a:number,b:number,c:number)=>new V(a,b,c).applyMatrix4(frame);
    const water=(v:T.Vector3,a:number,b:number)=>{pools.push(v.x,v.y,v.z);uv.push(a,b)};
    for(let i=0;i<90;i++){
      const a=tau*i/90,b=tau*(i+1)/90;
      const edge=(r:number)=>p(Math.cos(r)*78,.28,Math.sin(r)*59+9);
      water(p(0,.28,9),-2,0);water(edge(a),-2,1);water(edge(b),-2,1);
      boulder(edge(a),scale*5,scale*(1+rand()*3),scale*5,0x7e887c);
    }
    for(let i=0;i<95;i++){
      const a=rand()*106-53,h=(1-Math.abs(a)/75)*(30+rand()*37),d=-11+rand()*16;
      const w=6+rand()*11;
      boulder(p(a,h*.42,d),w*scale,h*.71*scale,w*scale,[0x705d58,0x998478,0x625562,0xb49b82][i%4]);
      const height=12+w*.55;
      crowns.push(new T.Matrix4().makeRotationY(rand()*tau)
        .scale(new V(w*scale*1.86,height*scale,w*scale*1.74)).setPosition(p(a,h*1.05-height*.6,d)));
    }
    // Wind-bent, tapered trunks and two tiers of ridged palm fronds.
    const trunk=new T.CylinderGeometry(.86,1,1,7,1,true);
    for(let i=0;i<22;i++){
      const a=tau*i/22;
      const base=p(72*Math.cos(a),0,52*Math.sin(a)+8);
      const h=scale*(7+rand()*12);
      const stem=(t:number)=>base.clone().add(new V(.19*h*Math.cos(a)*t*t,h*t,.2*h*Math.sin(a)*t*t));
      const tip=stem(1);
      for(let n=0;n<5;n++){
        const lo=stem(n/5),hi=stem((n+1)/5),delta=hi.clone().sub(lo);
        const r=(.57-.055*n)*scale;
        solid(trunk,n%2?0x956438:0xb78858,new T.Matrix4().compose(lo.lerp(hi,.5),
          new T.Quaternion().setFromUnitVectors(new V(0,1,0),delta.clone().normalize()),new V(r,delta.length()*1.03,r)));
      }
      for(let j=0;j<9;j++){
        const angle=j*tau/9+rand()*.4,reach=scale*(4+rand()*5);
        const side=new V(Math.sin(angle),0,-Math.cos(angle));
        const leaf=(t:number,k:number)=>tip.clone().addScaledVector(side,k)
          .add(new V(Math.cos(angle)*reach*t,reach*((j%2?1.38:1.95)*t-1.9*t*t)-Math.abs(k)*.4,Math.sin(angle)*reach*t));
        const green=new T.Color([0x22814e,0x9ecb45,0x52ac45][j%3]);
        for(const d of [-1,1])for(let n=0;n<4;n++){
          const t=n/4,u=t+.25;
          const width=(f:number)=>d*reach*.16*Math.sin(f*Math.PI);
          const l=leaf(t,width(t)*.76),r=leaf(u,width(u));
          const ridge=green.clone().multiplyScalar(.75+.55*t);
          const edge=ridge.clone().multiplyScalar(d>0?.66:.42);
          for(const v of [leaf(t,0),l,r,r,leaf(u,0),leaf(t,0)]){
            points.push(...v.toArray());colors.push(...(v===l||v===r?edge:ridge).toArray());
          }
        }
      }
    }
    function cascade(a:number,b:number,c:number,width:number,drop:number,run:number){
      boulder(p(a,b*.47,c-12),width*.64*scale,b*.65*scale,8*scale,0x635365);
      boulder(p(a,b-2,c-6),width*.69*scale,3*scale,6.5*scale,0x4c9440);
      function vertex(i:number,j:number){
        const u=i/32,t=j/16;
        water(p(a+(u-.5)*width*(1+.17*t),b-drop*t*t+(.45+1.15*t)*Math.sin(u*33),
          c+run*t+Math.sin(u*55)*.45+Math.sin(u*21)*(1.+t)),u,t);
      }
      for(let i=0;i<32;i++)for(let j=0;j<16;j++){
        vertex(i,j);vertex(i+1,j);vertex(i,j+1);
        vertex(i+1,j);vertex(i+1,j+1);vertex(i,j+1);
      }
      for(let i=0;i<64;i++)spray.push(...p(a+(rand()-.5)*width*1.25,b-drop+rand()*3,c+run+rand()*5).toArray());
      for(let i=0;i<42;i++)boulder(p(a+(rand()-.5)*width*1.16,b-drop+rand()*1.7,c+run+rand()*3),
        3*scale,rand()*3*scale,3*scale,i%2?0xb5faff:0xffffff);
    }
    cascade(0,55,16,27,31,13);
    cascade(-6,24,31,28,24,12);
    cascade(14,24,31,10,24,13);
    cascade(-33,35,14,10,35,12);
    cascade(32,29,14,13,29,13);
    // Enclosed flumes spiral down from one launch deck to the splash pool.
    for(const d of [-1,1]){
      const path=[];
      for(let i=0;i<=48;i++){
        const t=i/48,a=t*tau*1.65;
        const q=p(48+d*5+(20+6*t)*Math.sin(a),66-65*t,-7+d*5+23*Math.cos(a)+42*t**7);
        path.push(q);
        if(i%6===0)pillar(q,.63,0xe0f0ff);
      }
      solid(new T.TubeGeometry(new T.CatmullRomCurve3(path),144,2.45*scale,14,false),d>0?0xff3642:0xffb000,new T.Matrix4(),true);
    }
    // Striped canvas pavilion, brass edge bands and a swallowtail flag.
    const deck=(geo:T.BufferGeometry,y:number,col:number)=>
      solid(geo,col,frame.clone().multiply(new T.Matrix4().makeTranslation(48,y,16)));
    deck(new T.CylinderGeometry(13,11,3,32),65,0x075599);
    deck(new T.CylinderGeometry(13.2,13.2,.6,32),66.45,0xffc42e);
    deck(new T.CylinderGeometry(12,12,.38,32),69,0xfff8df);
    for(let i=0;i<16;i++){
      const a=i*tau/16;
      if(i%2===0)pillar(p(48+12*Math.sin(a),74,16+12*Math.cos(a)),.52,0xfff7df);
      const ink=i%2?0xff3447:0xfff4ce;
      deck(new T.CylinderGeometry(1,15,10,4,1,true,a,tau/16),79,ink);
      deck(new T.CylinderGeometry(15,15,1.2,4,1,true,a,tau/16),73.4,ink);
    }
    deck(new T.CylinderGeometry(.2,.36,7,8),87,0xffc42e);
    deck(new T.SphereGeometry(1.4,12,8),84,0xffc42e);
    for(const y of [86,90]){
      for(const v of [p(48,y,16),p(57,y,17),p(54,88,16),p(54,88,16),p(48,88,16),p(48,y,16)]){
        points.push(...v.toArray());colors.push(1,.035,.06);
      }
    }
  }
  island(-283,-250,1.92,.73);
  island(-265,-8,-1.81,.83);
  const trees=new T.InstancedMesh(treeModel(2,true),treeMaterial(256),crowns.length);
  crowns.forEach((m,i)=>{
    trees.setMatrixAt(i,m);
    trees.setColorAt(i,new T.Color(.53+.24*Math.sin(i),.97+.17*Math.cos(i*3),.9));
  });
  track.group.add(trees);
  const staticGeo=new T.BufferGeometry();
  staticGeo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  staticGeo.setAttribute('color',new T.Uint8BufferAttribute(colors.map(x=>Math.round(Math.min(1,x)*255)),3,true));
  const stone=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const tile=document.createElement('canvas');
  tile.width=tile.height=256;
  const g=tile.getContext('2d')!;
  g.fillStyle='#fafafa';g.fillRect(0,0,256,256);
  for(let j=0;j<15000;j++){
    g.fillStyle='rgba(10,25,36,'+(rand()*.27)+')';
    g.fillRect(rand()*256,rand()*256,rand()*11,rand()*3);
  }
  const grain=new T.CanvasTexture(tile);grain.wrapS=grain.wrapT=T.RepeatWrapping;
  stone.userData.surfaceTexture=grain;
  stone.onBeforeCompile=s=>{
    s.uniforms.grain={value:grain};
    s.vertexShader='varying vec3 site;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsite=position;');
    s.fragmentShader='uniform sampler2D grain; varying vec3 site;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 n=cross(dFdx(site),dFdy(site));
      vec3 w=n*n/max(dot(n,n),1.e-25);
      float grit=dot(w,vec3(texture2D(grain,site.zy*.052).r,
        texture2D(grain,site.xz*.052).r,texture2D(grain,site.xy*.052).r));
      outgoingLight*=.62+.58*grit;
      #include <opaque_fragment>
    `);
  };
  const islands=new T.Mesh(staticGeo,stone);
  trimScenery(islands,1800);
  track.group.add(islands);
  const mist=new T.BufferGeometry();
  mist.setAttribute('position',new T.Float32BufferAttribute(spray,3));
  const foam=new T.PointsMaterial({transparent:true,depthWrite:false,size:14,color:0xddffff,opacity:.22});
  foam.onBeforeCompile=s=>{
    s.uniforms.tide=track.tide;
    s.vertexShader='uniform float tide;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ntransformed.y+=1.25*sin(tide*2.+position.x*5.); transformed.x+=.72*sin(tide*1.4+position.z);');
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',
      'diffuseColor.a*=1.-smoothstep(.0,.5,length(gl_PointCoord-.5));\n#include <opaque_fragment>');
  };
  track.group.add(new T.Points(mist,foam));
  const waterGeo=new T.BufferGeometry();
  waterGeo.setAttribute('position',new T.Float32BufferAttribute(pools,3));
  waterGeo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
  mat.onBeforeCompile=s=>{
    s.uniforms.tide=track.tide;
    s.vertexShader='varying vec2 flow; varying vec3 site;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nflow=uv; site=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader='varying vec2 flow; varying vec3 site; uniform float tide;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      if(flow.x<0.){
        float wave=sin(site.z*1.9+sin(site.x*.43+tide)+tide*2.);
        vec3 lagoon=mix(vec3(.003,.15,.34),vec3(.025,.78,.68),flow.y*.71+.13*wave);
        float sky=1.-abs(normalize(cameraPosition-site).y);
        float crest=wave+.34*sin(site.x*2.6+site.z*4.+tide*2.8);
        outgoingLight=mix(lagoon,vec3(.28,.69,.98),.44*sky*sky)
          +vec3(.55,.84,1.)*.48*smoothstep(1.13,1.33,crest);
      }else{
        float u=flow.x,t=flow.y;
        float channel=sin(33.*u+sin(81.*u)+t*1.6);
        float ribbon=sin(108.*u+channel*2.+t*3.);
        float ripple=sin(t*43.-tide*13.+channel*3.+ribbon);
        float foam=smoothstep(.72,1.,t+.065*ripple)+.43*(1.-smoothstep(0.,.14,t));
        float sheet=smoothstep(-.8,.76,channel+.43*ribbon);
        float spray=smoothstep(.58,1.,ripple)*smoothstep(.13,.8,t);
        float white=clamp(.055+.39*sheet+.12*ribbon+.24*spray+foam,0.,1.);
        outgoingLight=mix(vec3(.008,.22,.43),vec3(.87,.99,1.),white);
        outgoingLight.g+=.12*(1.-white);
      }
      #include <opaque_fragment>
    `);
  };
  track.group.add(new T.Mesh(waterGeo,mat));
}
