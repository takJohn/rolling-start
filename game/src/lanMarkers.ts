import * as THREE from 'three';
type MarkerCar={visual:{root:THREE.Object3D};crash:{height:number}};

// One vector master per ID, baked into the existing depth-tested sprite.
export const accents=['#ff2921','#00cfff','#ffdf00','#48fa17','#ff1599','#ff8000','#9852ff','#00f4ae'];
const ink='#030c26';
export const kingPaint=39;
export const markerColor=(paint:number)=>paint===kingPaint?'#ffdf00':accents[paint];
type Driver={paint:number;retired:boolean};
export const playerID=(driver:Pick<Driver,"paint">)=>driver.paint===kingPaint?'KING':'P'+(driver.paint+1);

// P followed by digits 1–8. Custom outlines keep the same weight on every device.
const cuts=[
  'M0 0H23L29 6V19L23 25H10V40H0ZM10 8V17H19V8Z',
  'M2 8L14 0H22V32H28V40H0V32H11V12L2 17Z',
  'M0 6L6 0H23L29 6V19L10 29V32H29V40H0V24L19 14V8H10V13H0Z',
  'M0 0H23L29 6V16L25 20L29 24V34L23 40H0V32H19V24H7V16H19V8H0Z',
  'M13 0H25V23H30V31H25V40H15V31H0V21ZM8 23H16V10Z',
  'M1 0H29V8H10V15H23L29 21V34L23 40H0V32H19V23H0Z',
  'M6 0H28V8H10V15H23L29 21V34L23 40H6L0 34V7ZM10 23V32H19V23Z',
  'M0 0H29V9L15 40H4L19 9H0Z',
  'M6 0H23L29 6V15L24 20L29 25V34L23 40H6L0 34V25L5 20L0 15V6ZM10 8V16H19V8ZM10 24V32H19V24Z'
];

function rallyPlate(paint:number){
  const canvas=document.createElement('canvas');
  canvas.width=192;
  canvas.height=160;
  const c=canvas.getContext('2d')!,color=markerColor(paint);
  c.scale(2,2);
  c.lineJoin='miter';
  c.miterLimit=3;
  function shape(path:string,fill:string,stroke=0,edge=ink){
    const p=new Path2D(path);
    if(stroke){c.strokeStyle=edge;c.lineWidth=stroke;c.stroke(p)}
    c.fillStyle=fill;
    c.fill(p,'evenodd');
  }
  // Slanted number plate and a dark folded return.
  const plate='M15 5H91L81 48H65L48 74L31 48H5Z';
  shape(plate,color,10,'white');shape(plate,color,6);
  shape('M15 5H91L86 10H17L5 48Z','#fff');
  shape('M5 48L12 43H77L91 5L81 48H65L48 74L48 48Z','#020d3a55');
  shape('M35 48H61L48 66Z',ink);
  shape('M39 48H57L48 55Z','white');

  if(paint===kingPaint){
    shape('M24 15L38 24L51 12L60 24L77 15L65 40H27Z',ink,2,'white');
    shape('M30 34H65L63 37H30Z',color);
    return canvas;
  }
  // Shear the lettering to match the angle of the plate.
  c.translate(48,10);
  c.transform(.79,0,-.225*.79,.79,0,0);
  c.translate(-27,0);
  // Two passes darken antialiased edges at small sizes, as in the approved plate.
  for(let pass=0;pass<2;pass++){
    c.save();
    for(const glyph of [cuts[0],cuts[paint+1]]){
      c.save();
      const path=new Path2D(glyph);
      c.fillStyle=ink;
      c.fill(path,'evenodd');
      c.clip(path,'evenodd');
      c.fillStyle='#fff9';
      c.fillRect(0,0,30,2.3);
      c.fillStyle='#00052a50';
      c.fillRect(0,35,30,5);
      c.restore();
      c.translate(34,0);
    }
    c.restore();
  }
  return canvas;
}

function makeTag(driver:Driver,field:number,car:MarkerCar){
  const color=markerColor(driver.paint),label=playerID(driver);
  const canvas=rallyPlate(driver.paint);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  // Depth test against the rendered course, without writing into its depth buffer.
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map,depthWrite:false,depthTest:true,
    fog:false,toneMapped:false,transparent:true}));
  sprite.visible=false;
  sprite.renderOrder=100;
  return {field,car,color,label,sprite,aspect:96/80,mapX:0,mapY:0,active:true,x:0,y:0,width:0,height:0,depth:0};
}

export class LanMarkers {
  localColor=accents[0];
  readonly tags:ReturnType<typeof makeTag>[]=[];
  private readonly projected=new THREE.Vector3();
  private readonly placed:typeof this.tags=[];
  reset(){
    for(const {sprite} of this.tags){
      sprite.removeFromParent();
      sprite.material.map?.dispose();
      sprite.material.dispose();
    }
    this.tags.length=this.placed.length=0;
  }
  load(scene:THREE.Scene,cars:readonly MarkerCar[],drivers:Driver[],local:number){
    this.reset();
    this.localColor=markerColor(drivers[local].paint);
    drivers.forEach((d,field)=>{
      if(field===local)return;
      // Match the field-to-mesh swap used by Lan.apply, including a remote host.
      const tag=makeTag(d,field,cars[(field||local)-1]);
      this.tags.push(tag);
      scene.add(tag.sprite);
    });
  }
  sync(drivers:Driver[],order:number[],times:(number|null)[]){
    for(const t of this.tags)t.active=!drivers[t.field].retired&&times[order.indexOf(t.field)]==null;
  }
  drawMap(ctx:CanvasRenderingContext2D,scale:number,ox:number,oy:number,px:number,py:number,crownX:number,crownY:number){
    // Anchor each badge to its actual position. Fan out tight packs with short
    // leader lines so a side-by-side pass cannot cover the local marker.
    ctx.save();
    ctx.lineJoin='round';
    ctx.font='italic 900 30px Arial, sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';
    for(let i=0;i<this.tags.length;i++){
      const t=this.tags[i];
      if(!t.active)continue;
      const pos=t.car.visual.root.position;
      const ax=ox-pos.z*scale,ay=oy+pos.x*scale;
      let best=Infinity;
      // Search outward in rings, expanding only for crowded corners.
      for(let ring=0;ring<=4&&best>=(ring*40)**2;ring++)
      for(let dy=-ring;dy<=ring;dy++)for(let dx=-ring;dx<=ring;dx++){
        if(Math.max(Math.abs(dx),Math.abs(dy))!==ring)continue;
        const x=ax+dx*51,y=ay+dy*40;
        const cost=(x-ax)**2+(y-ay)**2;
        if(cost>=best||x<25||y<20||x>ctx.canvas.width-25||y>ctx.canvas.height-20)continue;
        if(Math.abs(x-px)<45&&Math.abs(y-py)<39||Math.abs(x-crownX)<60&&Math.abs(y-crownY)<42)continue;
        let free=true;
        for(let j=0;j<i;j++){
          const prev=this.tags[j];
          if(prev.active&&Math.abs(x-prev.mapX)<50&&Math.abs(y-prev.mapY)<39){free=false;break}
        }
        if(free){best=cost;t.mapX=x;t.mapY=y}
      }
      if(best===Infinity){t.mapX=ax;t.mapY=ay}
      if(best>0){
        ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(t.mapX,t.mapY);
        ctx.strokeStyle=ink;ctx.lineWidth=9;ctx.stroke();
        ctx.strokeStyle=t.color;ctx.lineWidth=5;ctx.stroke();
        ctx.beginPath();ctx.arc(ax,ay,7,0,Math.PI*2);ctx.fillStyle=t.color;ctx.fill();
      }
    }
    for(const t of this.tags)if(t.active){
      ctx.beginPath();ctx.moveTo(t.mapX-18,t.mapY-16);ctx.lineTo(t.mapX+23,t.mapY-16);ctx.lineTo(t.mapX+18,t.mapY+16);ctx.lineTo(t.mapX-23,t.mapY+16);ctx.closePath();
      ctx.strokeStyle=ink;ctx.lineWidth=8;ctx.stroke();
      ctx.strokeStyle='white';ctx.lineWidth=4;ctx.stroke();
      ctx.fillStyle=t.color;ctx.fill();
      ctx.fillStyle=ink;ctx.fillText(t.label,t.mapX-1,t.mapY+2);
    }
    ctx.restore();
  }
  update(camera:THREE.PerspectiveCamera,height:number){
    const v=this.projected;
    this.placed.length=0;
    for(const t of this.tags){
      const {sprite,car}=t;
      sprite.visible=false;
      const root=car.visual.root;
      if(!t.active||!root.visible||!height)continue;
      sprite.position.set(0,1.94+car.crash.height,0).applyQuaternion(root.quaternion).add(root.position);
      v.copy(sprite.position).applyMatrix4(camera.matrixWorldInverse);
      const z=t.depth=-v.z;
      if(z<1||z>=95)continue;
      v.applyMatrix4(camera.projectionMatrix);
      if(Math.abs(v.x)>1||Math.abs(v.y)>1)continue;
      const h=t.height=THREE.MathUtils.clamp(height*.047,32,48)*(1-.24*THREE.MathUtils.smoothstep(z,14,74));
      t.width=h*t.aspect;
      t.x=v.x*height*camera.aspect*.5;
      t.y=v.y*height*.5;
      const scale=h*2*z/(height*camera.projectionMatrix.elements[5]);
      sprite.scale.set(scale*t.aspect,scale,1);
      sprite.material.opacity=1-THREE.MathUtils.smoothstep(z,75,95);
      this.placed.push(t);
    }
    // Give nearer cars priority in a bunch. Lift a second label by one row
    // at most, so a distant name never floats far from the car it identifies.
    this.placed.sort((a,b)=>a.depth-b.depth);
    for(let i=0;i<this.placed.length;i++){
      const t=this.placed[i];
      const base=t.y;
      for(let row=0;row<2;row++){
        let bottom=t.y;
        for(let j=0;j<i;j++){
          const other=this.placed[j];
          if(other.sprite.visible&&Math.abs(t.x-other.x)<(t.width+other.width)/2+3&&
             t.y<other.y+other.height&&t.y+t.height>other.y)bottom=Math.max(bottom,other.y+other.height+1);
        }
        if(bottom===t.y){
          t.sprite.center.set(.5,(base-t.y)/t.height);
          t.sprite.visible=true;
          break;
        }
        if(bottom-base>t.height*1.3)break;
        t.y=bottom;
      }
    }
  }
}
