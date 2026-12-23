import {prints,displays} from './harbourPrints';
import * as T from 'three';
import {flashBolt,brands,emblem,redlineLettering,wordmark} from './sponsors';

// One panel sheet for illustrated campaigns by existing sponsors.
export function campaigns(root:T.Group){
  const canvas=document.createElement('canvas');
  canvas.width=912;canvas.height=240;canvas.lang='ja';
  const c=canvas.getContext('2d')!;
  const entries=[
    ['TIDAL','海風ソーダ','#0065ad','#02eac1'],
    ['POMZIK','音を、着よう。','#780546','#ff356f'],
    ['POLAR','この瞬間を撮れ。','#251268','#458bff'],
    ['FLASH','レモンスカッシュ',brands.FLASH.ground,'#ffcc13']
  ];
  c.save();c.scale(120/192,1);
  entries.forEach(([name,line,bg,spot],i)=>{
    c.save();c.translate(i*192,0);c.beginPath();c.rect(0,0,192,240);c.clip();
    const rad=c.createRadialGradient(100,122,2,96,120,136);
    rad.addColorStop(0,'#fffbcc');rad.addColorStop(.49,spot);rad.addColorStop(1,bg);
    c.fillStyle=rad;c.fillRect(0,0,192,240);
    c.translate(96,120);
    for(let j=0;j<28;j++){
      c.rotate(Math.PI/14);c.fillStyle='#ffffff28';
      c.beginPath();c.moveTo(0,0);c.lineTo(-6,170);c.lineTo(4,170);c.fill();
    }
    c.save();c.rotate(i===1?.28:-.24);
    function oval(x:number,y:number,w:number,h:number,fill:string){
      c.fillStyle=fill;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();
    }
    if(!i||i===3){
      for(let j=0;j<21;j++)oval(Math.sin(j*5)*79,j*7-70,j%6+2,j%6+2,'#ffffff84');
      const foil=c.createLinearGradient(-35,0,35,0);
      (i===3?['#e69c00',brands.FLASH.ink,'#ffffcb',brands.FLASH.ink,'#de8c00']:
        ['#064e5d','#19b1b4','#b9fffb','#15a49b','#02315d']).forEach((col,k)=>foil.addColorStop(k/4,col));
      oval(0,62,32,7,'#bcccdc');c.fillStyle=foil;c.fillRect(-33,-55,66,117);
      oval(0,-55,33,7,'#fff');oval(0,-55,30,5,'#9baac2');oval(9,-55,9,4,'#344055');
      if(i===3){
        flashBolt(c,0,-13,52);
        c.fillStyle=brands.FLASH.spot;c.fill(new Path2D('M-33 20L33 11V38L-33 47Z'));
        c.fillStyle=brands.FLASH.ground;c.fillRect(-33,18,66,22);
        wordmark(c,name,0,29,64,19);
      }else{
        emblem(c,name,0,-8,54);wordmark(c,name,0,32,61,16);
      }
    }else if(i===1){
      for(const [width,col] of [[19,'#1a122b'],[6,'#ffec91']] as const){
        c.lineWidth=width;c.strokeStyle=col;c.beginPath();c.arc(0,6,57,Math.PI,2*Math.PI);c.stroke();
      }
      for(const k of [-1,1]){
        oval(k*52,30,23,36,'#191830');oval(k*61,26,17,28,'#ffe157');oval(k*61,26,14,24,'#ac1557');
        emblem(c,name,k*61,26,23);
      }
    }else{
      c.fillStyle='#101828';c.fillRect(-73,-28,146,83);c.fillRect(-13,-45,60,20);
      c.fillStyle='#dae5fa';c.fillRect(-73,-30,146,16);c.fillRect(-61,-39,25,9);
      ['#030b1b','#b3c3d4','#26344a','#0a0714','#2f80a9','#2b1843','#04091d'].forEach((col,k)=>oval(13,16,42-5*k,42-5*k,col));
      oval(3,5,7,5,'#baffff');oval(-57,1,5,5,'#ff3344');
    }
    c.restore();wordmark(c,name,0,-92,147,36);
    c.textAlign='center';c.fillStyle='#fff';c.font='900 21px sans-serif';c.fillText(line,0,103,176);
    c.restore();
  });
  c.restore();
  // An oversized orange soda can occupies the approach-facing return.
  // Keep the wide brand lettering on the flat section before the bend.
  c.save();c.translate(672,120);
  c.beginPath();c.rect(0,0,240,120);c.clip();
  const sky=c.createLinearGradient(0,0,232,112);
  sky.addColorStop(0,'#870d4d');sky.addColorStop(.58,'#ff401a');sky.addColorStop(1,'#ffc301');
  c.fillStyle=sky;c.fillRect(0,0,240,120);
  for(let i=0;i<48;i++){
    c.fillStyle='#fff9b970';c.beginPath();c.arc(i*89%239,i*i*7%119,1+i%4,0,Math.PI*2);c.fill();
  }
  function slice(x:number,y:number,r:number){
    c.save();c.translate(x,y);
    c.fillStyle='#fff6ba';c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill();
    for(let j=0;j<9;j++){
      c.rotate(2*Math.PI/9);c.fillStyle=j%2?'#ff9421':'#ffb820';
      c.beginPath();c.moveTo(2,1);c.arc(0,0,r*.89,.04,.64);c.fill();
    }
    c.restore();
  }
  slice(144,106,32);slice(231,12,26);slice(9,9,20);
  wordmark(c,'NITRO',73,47,126,34);
  c.fillStyle='#fff8c8';c.textAlign='center';c.font='italic 900 15px sans-serif';
  c.fillText('ORANGE SODA',73,82,121);
  c.translate(185,60);c.rotate(.21);
  const metal=c.createLinearGradient(-26,0,26,0);
  ['#a11217','#ff5714','#ffbc32','#ff6510','#b61321'].forEach((col,i)=>metal.addColorStop(i/4,col));
  c.fillStyle=metal;c.fillRect(-26,-45,52,92);
  for(const y of [-46,46]){
    c.fillStyle='#fffcdd';c.beginPath();c.ellipse(0,y,26,4,0,0,Math.PI*2);c.fill();
  }
  c.fillStyle='#635673';c.fillRect(-7,-48,14,3);
  slice(0,21,15);wordmark(c,'NITRO',0,-12,52,16);c.restore();
  for(let y=120;y<240;y+=3){c.fillStyle='#200c281b';c.fillRect(672,y,240,1)}
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  // Keep both station prints on the existing billboard sheet.
  if(typeof Image!=='undefined'){
    const image=new Image();
    image.onload=()=>{
      c.drawImage(image,480,0,192,240);
      tex.needsUpdate=true;
    };
    image.src=prints;
    const screen=new Image();
    screen.onload=()=>{
      c.drawImage(screen,0,0,screen.naturalWidth,screen.naturalHeight,672,0,240,120);
      // Project the current decals onto the photographed bonnet and glass.
      // All dimensions below are in the captured frame's 360 × 180 coordinates.
      c.save();c.translate(672,0);c.scale(240/360,120/180);
      function decal(x:number,y:number,w:number,h:number,rise:number,shear:number){
        c.save();c.translate(x,y);c.transform(1,rise,shear,1,0,0);
        c.fillStyle=brands.REDLINE.ground;c.fillRect(-w/2,-h/2,w,h);
        wordmark(c,'REDLINE',0,0,w,h);
        c.restore();
      }
      // Follow the perspective of the captured bonnet from the glass to the grille.
      function band(fill:string,top:number,bottom:number){
        c.fillStyle=fill;c.beginPath();
        c.moveTo(195-top,73+.15*top);c.lineTo(195+top,73-.15*top);
        c.lineTo(263+bottom,114-.21*bottom);c.lineTo(263-bottom,114+.21*bottom);
        c.closePath();c.fill();
      }
      c.fillStyle='#d92b37';
      c.fill(new Path2D('M140 80L239 65L273 77L297 94L302 106L205 126Z'));
      band('#ffe900',43,34);
      band(brands.REDLINE.ground,34,29);
      band('#fffefa',30,27);
      band(brands.REDLINE.ground,28,26);
      c.save();c.translate(215,84);c.transform(1,-.16,1.45,.88,0,0);
      emblem(c,'REDLINE',0,0,19);c.restore();
      c.save();c.translate(243,101);c.transform(1,-.19,1.45,.88,0,0);
      redlineLettering(c,0,0,55,15);c.restore();
      decal(170,40,34,6,-.10,.45);
      decal(183,131,25,7,.32,-.1);
      decal(73,58,15,5,.36,-.05);
      c.restore();
      wordmark(c,'REDLINE',717,103,78,20);
      c.fillStyle='rgba(15,9,42,.14)';
      for(let y=0;y<120;y+=3)c.fillRect(672,y,240,1);
      tex.needsUpdate=true;
    };
    screen.src=displays;
  }
  const mat=new T.MeshBasicMaterial({map:tex});
  const batches=new Map<number,{xyz:number[],uv:number[],idx:number[]}>();
  function mount(s:number,at:(x:number,y:number,z:number)=>T.Vector3,y:number,w:number,id:number){
    const sector=Math.floor(s/420);
    if(!batches.has(sector))batches.set(sector,{xyz:[],uv:[],idx:[]});
    const {xyz,uv,idx}=batches.get(sector)!,i=xyz.length/3;
    for(const v of [-1,1])for(const u of [-1,1]){
      xyz.push(...at(u*w*.5,y+v*w*(id<4?.625:1),id<4?1.68:3.16).toArray());
      const x=id<4?(id+.5+u*.482)*120:480+(id-4+.5+u*.484)*96;
      uv.push(x/canvas.width,.5+v*.487);
    }
    idx.push(i,i+1,i+2,i+1,i+3,i+2);
  }
  // Unroll a continuous picture along the building corner by arc length.
  // Keep the artwork aligned on both sides of the radius in Mirror.
  const screens:T.BufferAttribute[]=[];
  function display(rails:T.Vector3[][],soda:boolean){
    const xyz:number[]=[],uv:number[]=[],idx:number[]=[];
    const lengths=[0];
    for(let i=1;i<rails.length;i++)lengths.push(lengths[i-1]+rails[i][0].distanceTo(rails[i-1][0]));
    rails.forEach((edge,i)=>{
      for(const [j,p] of edge.entries()){
        xyz.push(...p.toArray());
        uv.push((675+234*lengths[i]/lengths[lengths.length-1])/canvas.width,(soda?.25:.75)+(j-.5)*.473);
      }
      const k=i*2;
      if(i)idx.push(k-2,k,k-1,k,k+1,k-1);
    });
    const g=new T.BufferGeometry(),coords=new T.Float32BufferAttribute(uv,2);
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('uv',coords);g.setIndex(idx);screens.push(coords);
    const board=new T.Mesh(g,mat);
    board.name=soda?'Harbour • NITRO orange soda corner display':'Harbour • 42 wall display';
    root.add(board);
  }
  function finish(){
    const panels:T.BufferAttribute[]=[];
    for(const {xyz,uv,idx} of batches.values()){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
      panels.push(g.attributes.uv as T.BufferAttribute);
      const m=new T.Mesh(g,mat);m.name='Harbour City • illuminated advertisements';root.add(m);
    }
    let direction=1;
    return (mirror:number)=>{
      if(direction===mirror)return;
      direction=mirror;
      for(const uv of screens){
        for(let j=0;j<uv.count;j++)uv.setX(j,2*792/canvas.width-uv.getX(j));
        uv.needsUpdate=true;
      }
      // Flip each sign within its own frame, keeping the same tenant.
      for(const uv of panels){
        for(let j=0;j<uv.count;j+=2){
          const left=uv.getX(j);
          uv.setX(j,uv.getX(j+1));uv.setX(j+1,left);
        }
        uv.needsUpdate=true;
      }
    };
  }
  return {mount,display,finish};
}
