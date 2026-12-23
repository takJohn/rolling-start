import * as T from 'three';
import { AI_LIVERIES, PLAYER_LIVERY } from './carMesh';
import type { SpeedwayTrack } from './track';

export function supporterFlags(track:SpeedwayTrack,root:T.Group){
  const teams=[PLAYER_LIVERY,...['1','21','63','12','88','7','23'].map(n=>AI_LIVERIES.find(l=>l.number===n)!)];
  const sheet=document.createElement('canvas');
  sheet.width=512;sheet.height=256;
  const c=sheet.getContext('2d')!;
  const cheers=['行け！','王者','がんばれ','全開','GO!','必勝','いけ！','最高'];
  teams.forEach(({number,sponsor,primary,secondary,accent},i)=>{
    c.save();c.translate(i%4*128,Math.floor(i/4)*128);c.scale(1,2);
    c.beginPath();c.rect(0,0,128,64);c.clip();
    c.fillStyle=primary;c.fillRect(0,0,128,64);
    c.fillStyle=secondary;
    // A ragged diagonal paint stroke and a stitched lower hem.
    c.beginPath();c.moveTo(0,55);
    for(let j=0;j<=16;j++)c.lineTo(j*8,53-j*2.8+3*Math.sin(j*41+i));
    c.lineTo(128,25);c.lineTo(0,73);c.fill();
    c.fillStyle=accent;
    for(let j=0;j<128;j+=8)c.fillRect(j,60,6,2);
    function paint(text:string,x:number,y:number,size:number,w:number,col:string,angle:number){
      c.save();c.translate(x,y);c.rotate(angle);
      c.font='italic 1000 '+size+'px "Arial Black","Hiragino Sans",sans-serif';
      c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
      c.strokeStyle='#101529';c.lineWidth=size*.14;c.strokeText(text,0,0,w);
      c.fillStyle=col;c.fillText(text,0,0,w);c.restore();
    }
    // Leave space for the cloth shader’s inset and the lettering outline.
    const flip=i%2===1;
    const numberInk=parseInt(secondary.slice(1,3),16)+parseInt(secondary.slice(3,5),16)*2+
      parseInt(secondary.slice(5),16)<360?'#fffbea':secondary;
    paint(number,flip?94:33,33,51,52,numberInk,flip?.08:-.09);
    paint(sponsor,flip?35:93,23,17,52,'#fffbea',-.06);
    paint(cheers[i],flip?35:93,43,15,50,'#fffbea',.06);
    c.restore();
  });
  const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;
  const clock={value:0},mirror={value:1};
  const cloth=new T.MeshBasicMaterial({map,side:T.DoubleSide});
  cloth.customProgramCacheKey=()=> 'harbour-supporter-cloth';
  cloth.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{clock,mirror});
    shader.vertexShader='attribute vec3 fan; uniform float clock,mirror; varying float fold;\n'+shader.vertexShader
      .replace('#include <uv_vertex>',`
        #include <uv_vertex>
        vec2 tile=vec2(mod(fan.x,4.),1.-floor(fan.x/4.));
        if(mirror<0.)vMapUv.x=1.-vMapUv.x;
        vMapUv=(tile+.025+.95*vMapUv)/vec2(4.,2.);
      `).replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float freeEdge=fan.y>0.?1.-uv.x:uv.x;
        float phase=clock*(4.3+.63*sin(fan.z))+fan.z-7.*freeEdge+uv.y*.8;
        transformed.z+=freeEdge*(.26*sin(phase)+.07*sin(phase*2.));
        transformed.y+=freeEdge*(.09*cos(phase)-.08);
        fold=.85+.15*cos(phase);
      `);
    shader.fragmentShader='varying float fold;\n'+shader.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\n diffuseColor.rgb*=fold;');
  };
  const poles:T.Matrix4[]=[],flags:T.Matrix4[]=[],data:number[]=[];
  function pocket(s:number,side:number,x:number,y:number,team:number,n:number,rail=false){
    const f=track.sampleAt(s),right=f.right.setY(0).normalize();
    const forward=right.clone().cross(new T.Vector3(0,1,0)).negate();
    const origin=track.trackToWorld(s,side*track.wallAt(s)).addScaledVector(right,side*x);
    for(let j=0;j<n;j++){
      const phase=flags.length*2.47,w=2.8+.52*Math.sin(phase),h=w*.59;
      const height=3.92+.48*Math.cos(phase);
      const shift=(j-(n-1)*.5)*5.7;
      const base=rail?track.trackToWorld(s+shift,side*(track.wallAt(s+shift)+x),y):
        origin.clone().addScaledVector(forward,shift);
      if(!rail)base.y+=y;
      poles.push(new T.Matrix4().makeScale(.076,height,.076).setPosition(base.clone().setY(base.y+height/2)));
      const yaw=Math.atan2(-right.z,right.x)-side*(.79+.15*Math.cos(phase));
      const m=new T.Matrix4().makeRotationY(yaw).scale(new T.Vector3(w,h,1));
      const centre=new T.Vector3(-side*.5,0,0).applyMatrix4(m).add(base);
      centre.y+=height-h/2-.08;
      flags.push(m.setPosition(centre));data.push(j===n-1&&n>2?(team+1)%8:team,side,phase);
    }
  }
  // Front rows in the stands, then small groups on existing club terraces.
  for(const [s,side,id,n] of [[-233,-1,0,4],[-126,1,1,3],[-98,-1,2,3],[-51,1,0,4],
    [101,-1,3,3],[161,1,5,3],[202,-1,6,4],[285,-1,4,2]]){
    pocket(s,side,21-track.wallAt(s),2.5,id,n);
  }
  for(const [s,side,id] of [[448.5,-1,2],[760.5,-1,0],[1072.5,-1,7],[1342.5,1,1],
    [1618.5,1,3],[1894.5,-1,4],[2285.5,-1,5],[12199,-1,6],[12361,-1,0]]){
    pocket(s,side,2.47,5.55,id,2);
  }
  // Rails above the open sections leave the corner warnings at eye level.
  for(const [s,side,id] of [[2900,-1,1],[3680,-1,2],[4340,-1,0],[4870,1,7],
    [10110,-1,3],[10920,1,5],[11355,-1,4],[11625,1,0]]){
    pocket(s,side,.65,1.24,id,2,true);
  }
  const plane=new T.PlaneGeometry(1,1,9,3);
  plane.setAttribute('fan',new T.InstancedBufferAttribute(new Float32Array(data),3));
  const fabric=new T.InstancedMesh(plane,cloth,flags.length);
  const posts=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0xc0cedb}),poles.length);
  fabric.name='Harbour • team flags';posts.name='Harbour • flagpoles';
  flags.forEach((m,i)=>{fabric.setMatrixAt(i,m);posts.setMatrixAt(i,poles[i])});
  root.add(fabric,posts);
  return (dt:number)=>{clock.value+=dt;mirror.value=track.direction};
}
