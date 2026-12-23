import {cypressModel,shrubModel} from './bayCypress';
import {treeMaterial} from './woodland';
import {bayMaterials} from './bayMaterials';
import {terrainMap} from './terrainMap';
import * as T from 'three';
import { courseBloom } from './bloom';

export const V=T.Vector3;
export type Point=T.Vector3;
export const move=(p:Point,x:number,y:number,z:number)=>p.clone().add(new V(x,y,z));
const up=new V(0,1,0);

export function paint(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d')!);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  return map;
}

// Split the detailed streets and vegetation into independently culled blocks.
export function atelier(root:T.Group,sun:Point){
  let seed=174;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const {stone,grass,roof,rock:cliff,plaster}=bayMaterials();
  function finishMaterial(map:T.Texture){
    return new T.MeshLambertMaterial({map,flatShading:true,vertexColors:true});
  }
  const flat=finishMaterial(plaster),foliage=finishMaterial(grass),mineral=finishMaterial(cliff);
  // Keep the same grain size on a windowsill and a full-length bridge beam.
  // BoxGeometry's face axes are local, before the instance rotation.
  const trim=finishMaterial(plaster);
  trim.customProgramCacheKey=()=> 'bay-trim-uv';
  trim.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      #if defined(USE_INSTANCING) && defined(USE_MAP)
        vec3 extent=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vec2 faceSize=abs(normal.x)>.5 ? extent.zy : (abs(normal.y)>.5 ? extent.xz : extent.xy);
        vMapUv=uv*faceSize/5.0+fract(instanceMatrix[3].xz*.037);
      #endif
    `);
  };
  const glow=new T.MeshBasicMaterial();
  const cube=new T.BoxGeometry(), rock=new T.DodecahedronGeometry(1), tree=new T.IcosahedronGeometry(1),
    drum=new T.CylinderGeometry(1,1,1,16), cone=new T.CylinderGeometry(.08,1,1,12);
  const cypressLeaves=treeMaterial(832);
  cypressLeaves.map!.name='Riviera cypress';
  const shapes={cube,rock,tree,drum,cone,lamp:cube,shrub:shrubModel(),cypress:cypressModel(),grove:cypressModel(true)};
  // Bake sky fill and contact shade into the instanced geometry so the
  // undersides of canopies, rocks and balconies stay cool even at distance.
  for(const shape of [cube,rock,tree,drum,cone]){
    const pos=shape.attributes.position,colors=[];
    for(let i=0;i<pos.count;i++){
      const y=pos.getY(i)*(shape===cube||shape===drum||shape===cone?2:1);
      const gain=shape===tree||shape===rock ? 1.11+.68*y : 1.08+.17*y;
      colors.push(gain,gain+.015,gain+.075*(1-y));
    }
    shape.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  }
  type Kind=keyof typeof shapes;
  const groups=new Map<string,{kind:Kind,items:[T.Matrix4,number,boolean][]}>();
  function stamp(kind:Kind,m:T.Matrix4,c:number,structural=false){
    // Sparse rocks and columns can share a larger block than town trim.
    const size=kind==='cube'?270:kind==='shrub'?465:kind==='tree'?800:kind==='grove'?900:kind==='cypress'?640:520;
    const key=kind+(kind==='lamp'?0:Math.floor(m.elements[12]/size)*100+Math.floor(m.elements[14]/size));
    let group=groups.get(key);
    if(!group)groups.set(key,group={kind,items:[]});
    group.items.push([m,c,structural]);
  }
  function block(p:Point,w:number,h:number,d:number,c:number,angle=0,kind:Kind='cube'){
    stamp(kind,new T.Matrix4().makeRotationY(angle).scale(new V(w,h,d)).setPosition(p),c);
  }
  function cypress(p:Point,h:number,r:number,distant=false){
    // Deterministic rotations and tints leave the town's placement seed intact.
    const a=p.x*.721+p.z*1.283;
    const tint=[0x99bcac,0xb6c8b7,0xd5dfad,0xc3d8c5][Math.floor(Math.abs(a)*23)%4];
    block(p,r,h,r*(.94+.085*Math.sin(a)),tint,a,distant?'grove':'cypress');
  }
  function beam(a:Point,b:Point,w:number,c:number,h=w,lit=false,structural=false){
    const z=b.clone().sub(a),len=z.length();
    if(len<.001)return;
    z.normalize();
    const x=(Math.abs(z.y)>.999?new V(0,0,1):up.clone()).cross(z).normalize();
    stamp(lit?'lamp':'cube',new T.Matrix4().makeBasis(x,z.clone().cross(x),z)
      .scale(new V(w,h,len)).setPosition(a.clone().lerp(b,.5)),c,structural);
  }
  // Keep tree supports at the same range as their canopies.
  function support(a:Point,b:Point,w:number,c:number){
    beam(a,b,w,c,w,false,true);
  }
  const faces=new Map<string,{xyz:number[],rgb:number[],uv:number[],idx:number[],map:T.Texture|null}>();
  // Tile pitch is measured along the eave and up the roof slope.
  // Project each ridge vertex independently, including the apex of hips.
  const axis=new V(),rise=new V(),delta=new V();
  function quad(a:Point,b:Point,c:Point,d:Point,color:number,map:T.Texture|null=null,
      u?:number|number[],v?:number){
    // Keep sparse roof and window sheets together. Centre the denser
    // terrain blocks on the bay so the origin doesn't split the town.
    const size=map?.userData.cellSize??(map===grass||map===cliff||map===stone?680:map?2048:400);
    const key=(map?.id??-1)+'/'+(Math.round(a.x/size)*100+Math.round(a.z/size));
    let g=faces.get(key);
    if(!g)faces.set(key,g={xyz:[],rgb:[],uv:[],idx:[],map});
    const i=g.xyz.length/3,tint=new T.Color(color);
    const land=map===grass||map===cliff;
    const top=Math.max(a.y,b.y,c.y,d.y);
    for(const p of [a,b,c,d]){
      const relief=land?1.24+.18*Math.sin(.09*p.x+.061*p.z)+.14*Math.sin(.3*p.y-.035*p.z):
        map===stone?1.16:map===roof?1.15:1;
      const cavity=land||map===stone?Math.min(.32,.05*(top-p.y)):0;
      g.xyz.push(p.x,p.y,p.z);
      g.rgb.push(tint.r*(relief-cavity),tint.g*(relief-.84*cavity),tint.b*(relief-.41*cavity));
    }
    if(Array.isArray(u)){if(map)g.uv.push(...u)}
    else if(map===roof||map===stone){
      axis.subVectors(b,a).normalize();
      rise.subVectors(d,a);
      rise.addScaledVector(axis,-rise.dot(axis)).normalize();
      const scale=map===roof?6:12;
      for(const p of [a,b,c,d]){
        delta.subVectors(p,a);
        g.uv.push(delta.dot(axis)/scale,delta.dot(rise)/scale);
      }
    }else if(map){
      const w=u??1,h=v??1;
      g.uv.push(0,0,w,0,w,h,0,h);
    }
    g.idx.push(i,i+1,i+2);
    if(c!==d)g.idx.push(i,i+2,i+3);
  }
  // Shared endpoints carry continuous coordinates across curved walls.
  // The two sides can have different heights as the road climbs.
  function masonry(a:Point,b:Point,c:Point,d:Point,color:number,
      s:number,t:number,low:number,high:number,lowEnd=low,highEnd=high){
    quad(a,b,c,d,color,stone,[s/12,low/12,t/12,lowEnd/12,t/12,highEnd/12,s/12,high/12]);
  }
  // The moving shadow camera only covers the nearby road. Bake the skyline
  // into the hills as well, so the far sides of gullies stay in cool shade.
  function terrainLight(){
    const size=512;
    const heights=new Float32Array(size*size).fill(-100);
    const ix=(x:number)=>Math.floor((x+1100)/5);
    const iz=(z:number)=>Math.floor((z+1700)/5);
    function mark(x:number,y:number,z:number){
      const i=ix(x)+size*iz(z);
      if(y>heights[i])heights[i]=y;
    }
    for(const {map,xyz} of faces.values()){
      if(map!==grass&&map!==cliff)continue;
      for(let i=0;i<xyz.length;i+=3)mark(xyz[i],xyz[i+1],xyz[i+2]);
    }
    for(const {kind,items} of groups.values()){
      if(kind!=='tree'&&kind!=='shrub'&&kind!=='rock'&&kind!=='cypress'&&kind!=='grove')continue;
      for(const [m] of items){
        const e=m.elements;
        mark(e[12],e[13]+e[5],e[14]);
      }
    }
    // Fill gaps between neighbouring survey points before testing rays.
    const field=heights.slice();
    for(let i=size;i<heights.length-size;i++){
      for(let j=-1;j<=1;j++){
        const k=i+j*size;
        field[i]=Math.max(field[i],heights[k-1],heights[k],heights[k+1]);
      }
    }
    for(const {map,xyz,rgb} of faces.values()){
      if(map!==grass&&map!==cliff)continue;
      for(let i=0;i<xyz.length;i+=3){
        const x=xyz[i],y=xyz[i+1],z=xyz[i+2];
        let horizon=0;
        for(let r=12;r<232;r+=6){
          const u=ix(x+sun.x*r),v=iz(z+sun.z*r);
          if(u<0||v>=size)break;
          horizon=Math.max(horizon,(field[u+size*v]-y-6)/r-sun.y);
        }
        const shade=T.MathUtils.smoothstep(horizon,0,.41);
        rgb[i]*=1-.48*shade;
        rgb[i+1]*=1-.33*shade;
        rgb[i+2]*=1-.11*shade;
      }
    }
  }
  // A batch may span a whole neighbourhood. Test its much smaller runs
  // against each camera in local space. Restore the full range between passes.
  // Static batches share a transform. Refresh the planes when the actual
  // camera or model matrix changes, including course reflections.
  const clip=new T.Matrix4(),previous=new T.Matrix4(),vertex=new V();
  const frustum=new T.Frustum().setFromProjectionMatrix(previous);
  // Omit fine trim once its narrow face is a few pixels across. Keep
  // structural pieces, long spans and all terrain at full range.
  function detailRange(width:number){
    return width<.65?320:width<1.45?520:width<3?780:Infinity;
  }
  function clipRuns(mesh:T.Mesh,boxes:T.Box3[],stride:number,ranges?:number[]){
    const geometry=mesh.geometry;
    const instanced=mesh instanceof T.InstancedMesh;
    const count=instanced?mesh.count:geometry.index!.count;
    // A parent encloses six consecutive runs. Reject whole branches
    // before looking for either end of the single visible draw range.
    const fan=6,levels=[boxes];
    while(levels[levels.length-1].length>fan){
      const children=levels[levels.length-1],parents:T.Box3[]=[];
      for(let i=0;i<children.length;i+=fan){
        const box=new T.Box3();
        for(let j=i;j<Math.min(i+fan,children.length);j++)box.union(children[j]);
        parents.push(box);
      }
      levels.push(parents);
    }
    // Ranges are sorted largest first. Test a conservative box for each
    // suffix so a close edge of a batch always retains its detail.
    const tiers:{start:number,range:number,bounds:T.Box3}[]=[];
    if(ranges){
      const bounds=new T.Box3();
      for(let j=boxes.length-1;j>=0;j--){
        bounds.union(boxes[j]);
        const start=j*stride,range=ranges[start];
        if(range!==Infinity && (!j || ranges[start-stride]!==range))
          tiers.push({start,range,bounds:bounds.clone()});
      }
    }
    const trim=(light:T.Camera,detail=false)=>{
      clip.multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse).multiply(mesh.matrixWorld);
      if(!clip.equals(previous))frustum.setFromProjectionMatrix(previous.copy(clip));
      let limit=count;
      if(detail&&tiers.length){
        // Near plane normal points into the view in authored coordinates.
        // Evaluate the closest corner along view depth, including mirror.
        const plane=frustum.planes[5],n=plane.normal;
        const zoom=Math.max(1,light.projectionMatrix.elements[5]/1.6);
        for(const tier of tiers){
          const {min,max}=tier.bounds;
          const near=plane.constant+n.x*(n.x<0?max.x:min.x)+n.y*(n.y<0?max.y:min.y)+n.z*(n.z<0?max.z:min.z);
          if(near>tier.range*zoom)limit=tier.start;
        }
      }
      let first=0,last=0;
      for(let i=levels.length-1;i>=0;i--){
        const row=levels[i];
        first*=fan;
        last=Math.min(row.length,(last+1)*fan)-1;
        while(last>=first&&!frustum.intersectsBox(row[last]))last--;
        // Instanced draws must begin at zero in WebGL2.
        if(!instanced)while(first<last&&!frustum.intersectsBox(row[first]))first++;
      }
      const end=Math.min(limit,(last+1)*stride);
      if(instanced)mesh.count=end;
      else geometry.setDrawRange(first*stride,Math.max(0,end-first*stride));
    };
    const restore=()=>{
      if(instanced)mesh.count=count;
      else geometry.setDrawRange(0,count);
    };
    mesh.onBeforeShadow=(_renderer,_object,_camera,light)=>trim(light);
    mesh.onAfterShadow=restore;
    mesh.onBeforeRender=(_renderer,_scene,camera)=>trim(camera,true);
    mesh.onAfterRender=restore;
  }
  function finish(){
    terrainLight();
    const materials=new Map<T.Texture|null,T.MeshLambertMaterial>();
    for(const {map,xyz,rgb,uv,idx} of faces.values()){
      let mat=materials.get(map);
      if(!mat){
        mat=new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide});
        if(map===cliff||map===grass)terrainMap(mat,map===cliff?22:17);
        materials.set(map,mat);
      }
      const geo=new T.BufferGeometry();
      for(const [name,list,n] of [['position',xyz,3],['color',rgb,3],['uv',uv,2]] as const)
        if(name!=='uv'||map)geo.setAttribute(name,new T.Float32BufferAttribute(list,n));
      // Sort only the index triples along the longest horizontal axis.
      // The two triangles of each quad share their first vertex, so
      // their order, normals and texture coordinates stay intact.
      const stride=60;
      if(idx.length>2*stride){
        const extent=new T.Box3().setFromArray(xyz).getSize(new V());
        const axis=extent.x>extent.z?0:2,order:number[]=[];
        for(let i=0;i<idx.length;i+=3)order.push(i);
        order.sort((i,j)=>xyz[3*idx[i]+axis]-xyz[3*idx[j]+axis]);
        const source=idx.slice();
        let next=0;
        for(const i of order){
          idx[next++]=source[i];idx[next++]=source[i+1];idx[next++]=source[i+2];
        }
      }
      geo.setIndex(idx);geo.computeVertexNormals();
      const mesh=new T.Mesh(geo,mat);
      if(idx.length>2*stride){
        const boxes:T.Box3[]=[];
        for(let i=0;i<idx.length;i+=stride){
          const box=new T.Box3();
          for(let j=i;j<Math.min(i+stride,idx.length);j++)
            box.expandByPoint(vertex.fromBufferAttribute(geo.attributes.position,idx[j]));
          boxes.push(box.expandByScalar(.1));
        }
        clipRuns(mesh,boxes,stride);
      }
      root.add(mesh);
    }
    for(const {kind,items} of groups.values()){
      const mat=kind==='cypress'||kind==='grove'||kind==='shrub'?cypressLeaves:kind==='lamp'?glow:kind==='tree'?foliage:kind==='rock'?mineral:kind==='cube'?trim:flat;
      const stride=6;
      let ranges:number[]|undefined;
      if(kind!=='lamp'&&items.length>2*stride){
        const box=new T.Box3();
        for(const [m] of items)box.expandByPoint(vertex.setFromMatrixPosition(m));
        const extent=box.getSize(vertex),axis=extent.x>extent.z?12:14;
        // WebGL can drop only the tail of an instanced draw. Descending
        // order shortens the visible prefix at the vineyard overlook.
        if(kind==='cube'){
          const sorted=items.map(item=>{
            const e=item[0].elements;
            const w=Math.hypot(e[0],e[1],e[2]),h=Math.hypot(e[4],e[5],e[6]),d=Math.hypot(e[8],e[9],e[10]);
            const longest=Math.max(w,h,d);
            const width=w+h+d-longest-Math.min(w,h,d);
            const height=Math.abs(e[1])+Math.abs(e[5])+Math.abs(e[9]);
            const structural=item[2];
            if(structural||height>2.25||longest>12)return {item,range:Infinity};
            // Positive local Z faces the open bay in both layouts. Keep the
            // railings and deck trim visible across the water on approach.
            const range=detailRange(Math.max(width,longest*.12));
            return {item,range:e[14]>0?Math.max(660,range):range};
          });
          sorted.sort((a,b)=>b.range-a.range||b.item[0].elements[axis]-a.item[0].elements[axis]);
          ranges=sorted.map(({item,range},i)=>{items[i]=item;return range});
        }else items.sort(([a],[b])=>b.elements[axis]-a.elements[axis]);
      }
      const mesh=new T.InstancedMesh(shapes[kind],mat,items.length);
      if(mat===cypressLeaves)mesh.name=kind;
      items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(c))});
      if(items.length>stride&&kind!=='lamp'){
        const boxes:T.Box3[]=[],bounds=new T.Box3();
        mesh.geometry.computeBoundingBox();
        for(let i=0;i<items.length;i+=stride){
          const box=new T.Box3();
          for(let j=i;j<Math.min(items.length,i+stride);j++)
            box.union(bounds.copy(mesh.geometry.boundingBox!).applyMatrix4(items[j][0]));
          boxes.push(box.expandByScalar(.1));
        }
        clipRuns(mesh,boxes,stride,ranges);
      }
      root.add(mesh);
      if(kind==='lamp')root.add(courseBloom(mesh));
    }
    groups.clear();faces.clear();
  }
  function panel(frame:T.Matrix4,w:number,h:number,d:number,color:number){
    stamp('cube',frame.clone().scale(new V(w,h,d)),color,true);
  }
  return {random,cypress,stone,cliff,grass,roof,quad,masonry,block,beam,support,panel,finish};
}
export type Art=ReturnType<typeof atelier>;

export const casinoName = 'CASINO ÉTOILE';

// One enamel marquee for Casino Square and the liner. Draw in physical
// proportions so the wider building sign doesn't stretch the star.
export function paintCasino(c:CanvasRenderingContext2D,height:number,aspect:number){
  const w=1024,h=w/aspect,mid=h/2;
  c.save();c.scale(1,height/h);
  const field=c.createLinearGradient(0,0,0,h);
  field.addColorStop(0,'#671130');field.addColorStop(.5,'#360b35');field.addColorStop(1,'#671130');
  c.fillStyle=field;c.fillRect(0,0,w,h);
  function frame(inset:number,r:number,col:string,weight:number){
    c.beginPath();c.roundRect(inset,inset,w-2*inset,h-2*inset,r);
    c.strokeStyle=col;c.lineWidth=weight;c.stroke();
  }
  frame(5,0,'#ff3772',7);frame(15,0,'#ffca64',3);
  // The outer points of this eight-ray compass are paired about both axes.
  c.translate(512,mid);
  c.shadowColor='#ff3266';c.shadowBlur=12;
  c.fillStyle='#ffaf36';
  const r=mid-28;
  c.save();c.scale(r/60,r/60);
  c.fill(new Path2D('M0 -60L9 -19L33 -33L19 -9L51 0L19 9L33 33L9 19L0 60L-9 19L-33 33L-19 9L-51 0L-19 -9L-33 -33L-9 -19Z'));
  c.fillStyle='#fffbd4';c.fill(new Path2D('M0 -36L7 -7L30 0L7 7L0 36L-7 7L-30 0L-7 -7Z'));
  c.restore();
  // Geometric capitals with a high crossbar and curved bowls.
  const glyphs:Record<string,[number,string]>={
    C:[64,'M64 24H47Q44 14 33 14Q17 14 17 40T33 66Q44 66 47 55H64Q60 81 33 81Q0 81 0 40T33 -1Q60 -1 64 24Z'],
    A:[68,'M0 80L26 0H42L68 80H50L46 65H21L17 80ZM25 51H42L34 20Z'],
    S:[58,'M56 23H40Q39 12 28 12Q17 12 17 21C17 34 58 30 58 57Q58 81 28 81Q1 81 0 56H16Q18 68 29 68Q41 68 41 59C41 44 1 50 1 23Q1 -1 29 -1Q54 -1 56 23Z'],
    I:[16,'M0 0H16V80H0Z'],
    N:[61,'M0 80V0H16L46 48V0H61V80H45L15 32V80Z'],
    O:[68,'M34 -1C80 -1 80 81 34 81C-12 81 -12 -1 34 -1ZM34 13C11 13 11 67 34 67C57 67 57 13 34 13Z'],
    E:[49,'M0 0H49V14H16V32H44V46H16V66H49V80H0Z'],
    T:[60,'M0 0H60V14H38V80H22V14H0Z'],
    L:[48,'M0 0H16V66H48V80H0Z']
  };
  const cap=Math.min(97,(h-48)*.75);
  function word(text:string,left:number,width:number){
    const letters=Array.from(text,ch=>glyphs[ch==='É'?'E':ch]);
    const gap=(width-letters.reduce((sum,[advance])=>sum+advance,0))/(letters.length-1);
    c.save();c.translate(left,-cap*.44);c.scale(1,cap/80);
    c.fillStyle='#fff5bd';
    for(const [index,[advance,path]] of letters.entries()){
      c.fill(new Path2D(path),'evenodd');
      if(text[index]==='É')c.fill(new Path2D('M13 -6L25 -17H44L26 -6Z'));
      c.translate(advance+gap,0);
    }
    c.restore();
  }
  const space=r*.85+20;
  word('CASINO',-468,468-space);word('ÉTOILE',space,468-space);
  c.restore();
}
