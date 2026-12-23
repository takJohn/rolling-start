import * as T from 'three';

function variation(seed:number){
  return ()=> (seed=seed*16807%2147483647)/2147483647;
}

// Individual sprays, a leafy crown and a strip of bark share one opaque
// cutout material. Dark internal twigs stay legible against the evening sky.
export function treeMaterial(width=1024){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=width/2;
  const c=canvas.getContext('2d')!,rand=variation(5729);
  if(width!==1024)c.scale(width/1024,width/1024);
  function stroke(x:number,y:number,u:number,v:number,w:number,color:string){
    c.strokeStyle=color;c.lineWidth=w;c.beginPath();
    c.moveTo(x,y);c.lineTo(u,v);c.stroke();
  }
  for(let tile=0;tile<4;tile++){
    c.save();c.translate(tile%2*512,Math.floor(tile/2)*256);
    c.beginPath();c.rect(4,4,504,248);c.clip();
    if(tile===3){
      c.fillStyle='#b2a89c';c.fillRect(0,0,512,256);
      for(let i=0;i<650;i++){
        const x=rand()*512,y=rand()*290;
        stroke(x,y,x+rand()*10,y-rand()*50,1+rand()*9,i%2?'#493e325a':'#f6e8d74f');
      }
    }else if(tile===2){
      // Clusters of sunlit leaves over a deeper, blue-green interior.
      for(let j=0;j<95;j++){
        const a=j*2.4,r=Math.sqrt(rand());
        const x=256+Math.cos(a)*204*r,y=130+Math.sin(a)*93*r;
        for(let i=0;i<70;i++){
          const t=rand()*Math.PI*2,s=Math.sqrt(rand());
          const dx=Math.cos(t)*56*s,dy=Math.sin(t)*31*s;
          const light=T.MathUtils.clamp(Math.floor(1.6-dy*.055+rand()*2.4-y*.006),0,4);
          c.fillStyle=['#58696a','#819088','#a8b199','#c9d1a7','#ffefb4'][light];
          c.beginPath();c.ellipse(x+dx,y+dy,4+rand()*8,2+rand()*5,t,0,Math.PI*2);c.fill();
        }
      }
    }else{
      stroke(3,120,470,146,9,'#604e42');
      for(let j=0;j<95;j++){
        const f=rand(),x=6+449*f,y=120+26*f;
        const sign=j%2?-1:1;
        const u=x+(35+rand()*99)*(1-.8*f);
        const v=y+sign*(22+rand()*83)*(1-.75*f)+Math.sin(f*6)*15*tile;
        stroke(x,y,u,v,4,'#5f6961');
        const base=rand()*1.8+(sign<0?.85:0);
        for(let i=0;i<50;i++){
          const t=rand(),px=x+(u-x)*t,py=y+(v-y)*t;
          const side=i%2?-1:1,w=2+rand()*4;
          const light=Math.floor(base+rand()*1.55+t*.7);
          stroke(px,py,px+7+rand()*23,py+side*(6+rand()*19)+sign*8,w,
            ['#536564','#798e82','#a7b79a','#c8d49e','#ffefa9'][light]);
        }
      }
    }
    c.restore();
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=2;
  return new T.MeshLambertMaterial({map,vertexColors:true,alphaTest:.4,side:T.DoubleSide});
}

export function treeModel(species:number,distant=false){
  const random=variation(3847+species*991);
  const positions:number[]=[],colors:number[]=[],uv:number[]=[],index:number[]=[];
  const birch=species===3,pine=species===2;
  const leaf=new T.Color([0x5d975e,0x5c8d82,0x96aa55,0xf8c749][species]);
  const bark=new T.Color(birch?0xf6eddf:pine?0xbd784a:0x926349);
  const point=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
  function vertex(p:T.Vector3,tile:number,u:number,v:number,l:number){
    positions.push(p.x,p.y,p.z);
    const col=tile===3?bark:leaf;
    colors.push(col.r*l,col.g*l,col.b*l);
    uv.push((tile%2+.012+.976*u)/2,(1-Math.floor(tile/2)+.024+.952*v)/2);
  }
  function quad(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3,tile:number,l:number){
    const j=positions.length/3;
    vertex(a,tile,0,0,l*.62);vertex(b,tile,1,0,l*.91);
    vertex(c,tile,1,1,l*1.41);vertex(d,tile,0,1,l);
    index.push(j,j+1,j+2,j,j+2,j+3);
  }
  function limb(x:number,y:number,z:number,h:number,r:number,n=4){
    const start=positions.length/3;
    for(let i=0;i<n;i++){
      const a=i*Math.PI*2/n,dx=r*Math.cos(a),dz=r*Math.sin(a);
      vertex(point(dx,h,dz),3,i/n,0,.62);
      vertex(point(x+dx*.21,y,z+dz*.21),3,i/n,1,1.22);
      const j=start+2*i,k=start+2*((i+1)%n);
      index.push(j,j+1,k,k,j+1,k+1);
    }
  }
  limb(0,pine||birch?.865:.95,0,-.04,birch?.027:.034,6);
  if(pine||birch){
    // Both levels consume identical random draws. Thin the same canopy
    // instead of growing a new one at the distance threshold.
    const count=19;
    for(let i=0;i<count;i++){
      const a=2.4*i,f=i/count;
      const r=(.19+.16*random())*(birch?Math.sin((.15+.85*f)*Math.PI):Math.sqrt(1-f*f));
      const x=r*Math.cos(a),z=r*Math.sin(a);
      const y=(birch?.35:.52)+(birch?.54:.37)*f+.05*(random()-.5);
      if(!distant)limb(x,y,z,y-.175,.013,3);
      const size=(distant?.26:.235)*(.82+.36*random()),h=size*(birch?.52:.32);
      for(let k=0;k<3;k++){
        const t=a+k*Math.PI/3,dx=Math.cos(t)*size,dz=Math.sin(t)*size;
        const tilt=h*(random()-.5);
        if(distant && k===i%3)continue;
        const u=Math.sin(t)*h*.86,v=-Math.cos(t)*h*.86;
        quad(point(x-dx-u,y-h-tilt,z-dz-v),point(x+dx-u,y-h+tilt,z+dz-v),
          point(x+dx+u,y+h+tilt,z+dz+v),point(x-dx+u,y+h-tilt,z-dz+v),2,.79+.65*f);
      }
    }
  }else{
    // Helical whorls of branches. A second, sloped spray on longer limbs
    // fills in the silhouette from above and below the canopy.
    const count=54;
    for(let i=0;i<count;i++){
      const f=i/count,a=2.4*i+random()*.76;
      const y=.26+.715*f+.054*(random()-.5);
      const r=.49*Math.pow(1-f,species?.92:.73)*(.7+.46*random());
      const x=r*Math.cos(a),z=r*Math.sin(a);
      const end=y-r*((species?.21:.11)+random()*.19)+.04*f;
      const h=(.034+.081*(1-f))*(.87+random()*.28)*(distant?1.23:1);
      const light=.78+.63*f+.38*random();
      for(let k=0;k<(i%3===0?1:2);k++){
        const width=h*(k?1.33:random()-.5);
        const dx=-Math.sin(a)*width,dz=Math.cos(a)*width;
        const dy=h*(k?random()*1.45-.72:1);
        if(distant && (k || i%3===1))continue;
        quad(point(-dx,y-dy,-dz),point(x-dx,end-dy,z-dz),
          point(x+dx,end+dy,z+dz),point(dx,y+dy,dz),i%2,light);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(index);geo.computeVertexNormals();
  return geo;
}
