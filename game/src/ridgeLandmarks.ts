import { paintRidgePanel } from './ridgeLogo';
import { buildOreway } from './oreway';
import { raceway, tyreWalls } from './ridgeRaceway';
import { ridgeWordmark } from './ridgeSign';
import * as T from 'three';
import type { SpeedwayTrack } from './track';
import type { CanyonKit } from './freight';

type V=T.Vector3;
const P=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const {sin,cos,PI}=Math;
const rust=0x993922,wood=0x844528,sand=0xe2a369,ivory=0xfff0c9,iron=0x383439,
  windowBlue=0x173746,turquoise=0x12aec1,red=0xec281a,gold=0xffb623,
  coral=0xe85a4f,warmGlow=0xffcb66,amberLit=0xffa832,darkBay=0x161920,
  concrete=0xd8c8ae,concreteDark=0x9c8e7a,chrome=0xdbe4ea;
type Mesa=(x:number,z:number,rx:number,rz:number,top:number,base?:number,n?:number)=>void;

export const camps=[[-1,180],[-1,660],[-1,2760],[1,3130],[-1,3690],[-1,3970]];
export function ridgeCrowd(s:number,length:number,unit=1){
  s/=unit;length/=unit;
  let volume=1-T.MathUtils.smoothstep(Math.min(s,length-s),100,220);
  for(const [,at] of camps)volume=Math.max(volume,.7*(1-T.MathUtils.smoothstep(Math.abs(s-at),25,104)));
  return Math.max(volume,.86*(1-T.MathUtils.smoothstep(Math.abs(s-2390),68,152)));
}

export function buildLandmarks(track:SpeedwayTrack,kit:CanyonKit,mesa:Mesa){
  const {root,box,beam,flush,texture}=kit;
  let seed=8127;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const W=(s:number,x:number,h=0)=>track.trackToWorld(s,x,h);
  const signs:T.CanvasTexture[]=[];
  const neon:T.MeshBasicMaterial[]=[];
  // Paint boards at their projected scale. Reuse the same canvas and
  // mirror transform on repeated faces of the power station.
  const boardMaps=new Map<string,T.CanvasTexture>();
  function board(key:string,width:number,draw:(c:CanvasRenderingContext2D)=>void){
    const existing=boardMaps.get(key);
    if(existing)return existing;
    const size=width>=26?1024:width>=20?640:512;
    const map=texture(size,size/4,c=>{
      c.scale(size/1024,size/1024);
      draw(c);
    });
    map.name=key;
    boardMaps.set(key,map);
    signs.push(map);
    return map;
  }
  function sign(p:V,width:number,height:number,angle:number,text:string,colour:string,lit=false){
    const map=board([text,colour,lit].join("/"),width,c=>{
      const motel=text==='MOTEL';
      const dark='#25172a';
      const rect=(x:number,y:number,w:number,h:number,fill:string)=>{
        c.fillStyle=fill;c.fillRect(x,y,w,h);
      };
      const diamond=(x:number,y:number,w:number,h:number,fill:string)=>{
        c.beginPath();c.moveTo(x-w,y);c.lineTo(x,y-h);c.lineTo(x+w,y);c.lineTo(x,y+h);
        c.closePath();c.fillStyle=fill;c.fill();
      };
      const label=(word:string,x:number,y:number,width:number,ink:string)=>{
        c.fillStyle=ink;c.fillText(word,x,y,width);
      };
      c.textAlign='center';c.textBaseline='middle';
      rect(0,0,1024,256,lit?dark:'#301b19');
      if(motel){
        // Individual turquoise porcelain lozenges and incandescent ruby letters.
        for(const [n,glyph] of [...text].entries()){
          const x=112+200*n;
          c.save();c.translate(x,128);c.rotate(n%2?.052:-.052);
          rect(-97,-119,194,238,'#8bffed');rect(-89,-111,178,222,'#06485b');
          c.font='1000 212px Arial';c.lineWidth=15;c.strokeStyle='#e22658';
          c.shadowColor='#ff124b';c.shadowBlur=width>=26?15:7.5;c.strokeText(glyph,0,10,150);
          label(glyph,0,10,150,'#fff1cc');c.restore();
        }
      }else if(lit){
        rect(6,6,1012,244,colour);rect(15,15,994,226,dark);
        for(const x of [59,965])diamond(x,128,28,73,colour);
        c.font='italic 1000 192px Arial';c.shadowColor=colour;c.shadowBlur=width>=26?15:7.5;
        label(text,508,141,795,colour);c.lineWidth=3;c.strokeStyle='#fffee7';c.strokeText(text,508,141,795);
      }else{
        // Signwritten storefronts. Keep the silhouettes bold at long range.
        const field:Record<string,string>={SALOON:'#89241d',HOTEL:'#005355',ASSAY:'#344864',
          SHERIFF:'#253248','GENERAL STORE':'#375842','COPPER MINE':'#65271c','RIDGE POWER':'#123958'};
        rect(8,9,1008,238,colour);rect(14,16,996,224,field[text]??'#813d27');
        for(const y of [28,224])rect(40,y,944,5,colour);
        for(const x of [61,963]){
          diamond(x,128,32,72,colour);diamond(x,128,15,44,'#c65025');
        }
        c.font=text==='RIDGE POWER'?'italic 1000 190px Arial':'bold 200px Georgia, serif';
        label(text,517,148,817,dark);label(text,512,138,817,colour);
      }
    });
    const mat=new T.MeshBasicMaterial({map,side:T.DoubleSide});
    if(lit)neon.push(mat);
    const mesh=new T.Mesh(new T.PlaneGeometry(width,height),mat);
    mesh.position.copy(p);mesh.rotation.y=angle;root.add(mesh);
  }
  function raceBoard(p:V,width:number,height:number,angle:number,text:string,bg:string,accent:string,lit=false){
    const panel=text==='REDROCK RIDGE' ? (width/height>5?'stand':'club')
      : text==='RIDGE SPEEDWAY'?'speedway':null;
    const map=board([text,bg,accent,lit,panel].join("/"),width,c=>{
      if(panel)return;
      c.fillStyle=bg;c.fillRect(0,0,1024,256);
      c.fillStyle=accent;c.fillRect(0,0,1024,18);c.fillRect(0,238,1024,18);
      // The 24 m boards stretch the 4:1 atlas tile. Work in physical
      // proportions so the tyre stays circular and the lettering stays true.
      if(text==='TREADZOK TIRES'||text==='REDROCK OIL'||text==='RIDGE MOTORS'){
        c.save();c.scale(1024/1396,1);
        c.fillStyle=bg;c.fillRect(0,0,1396,256);
        const type=(word:string,font:string,x:number,y:number,w:number,h:number,col:string,tracking=0)=>{
          c.save();c.textBaseline='alphabetic';c.textAlign='left';c.font=font;
          const parts=(tracking?[...word]:[word]).map(ch=>{
            const m=c.measureText(ch),left=m.actualBoundingBoxLeft||0;
            return {ch,left,width:left+(m.actualBoundingBoxRight||m.width),
              top:m.actualBoundingBoxAscent||h,bottom:m.actualBoundingBoxDescent||0};
          });
          const top=Math.max(...parts.map(m=>m.top)),bottom=Math.max(...parts.map(m=>m.bottom));
          const span=parts.reduce((total,m)=>total+m.width,0)+tracking*(parts.length-1);
          c.translate(x,y);c.scale(w/span,h/(top+bottom));
          c.fillStyle=col;
          for(const part of parts){
            c.fillText(part.ch,part.left,top);c.translate(part.width+tracking,0);
          }
          c.restore();
        };
        if(text==='TREADZOK TIRES'){
          // Directional grooves are cut into a tyre, leaving its shoulders intact.
          c.save();c.translate(158,128);c.fillStyle=accent;c.beginPath();
          c.arc(0,0,103,0,PI*2);c.arc(0,0,53,0,PI*2);c.fill('evenodd');
          c.fillStyle=bg;
          const channel=new Path2D('M-15 -106L-2 -78L-14 -60H-3L9 -78L-4 -106Z');
          for(let i=0;i<12;i++){c.fill(channel);c.rotate(PI/6)}
          c.restore();
          type('TREADZOK','italic 900 135px "Arial Black",Arial,sans-serif',306,51,1018,99,'#fff');
          type('T I R E S','italic 900 65px Arial',650,174,324,46,accent);
          c.fillStyle=accent;c.fillRect(308,192,305,9);c.fillRect(1011,192,305,9);
        }else if(text==='REDROCK OIL'){
          // A single oil drop is cut from the foot of the mesa.
          c.fillStyle=accent;c.fill(new Path2D('M33 211L70 152L98 138L119 49H216L237 138L265 152L302 211ZM168 92C152 118 132 137 132 157A36 36 0 1 0 204 157C204 137 184 118 168 92Z'),'evenodd');
          type('REDROCK','900 134px Rockwell,Georgia,serif',344,68,682,120,'#fff6da',6);
          type('OIL','900 134px Rockwell,Georgia,serif',1070,68,268,120,accent,6);
          c.fillStyle=accent;c.fillRect(0,0,1396,10);c.fillRect(0,246,1396,10);
        }else{
          // A folded ridge within a winged enamel shield.
          c.fillStyle=accent;
          c.fill(new Path2D('M37 45H339L303 100H260L275 77H101L116 100H73ZM82 118H160L188 90L216 118H294L188 224ZM149 146L188 185L227 146H206L188 128L170 146Z'),'evenodd');
          type('RIDGE','italic 900 144px "Arial Black",Arial,sans-serif',392,32,931,119,accent);
          type('MOTORS','bold 60px Arial,sans-serif',413,177,879,45,accent,86);
        }
        c.restore();return;
      }
      for(let r=0;r<4;r++)for(let col=0;col<2;col++){
        c.fillStyle=(r+col)%2?'#191d26':'#fff7dc';
        c.fillRect(10+col*34,26+r*51,34,51);
        c.fillRect(946+col*34,26+r*51,34,51);
      }
      c.textAlign='center';c.textBaseline='middle';
      c.font='italic 1000 154px Arial';
      c.fillStyle='#141822';c.fillText(text,517,139,810);
      c.fillStyle='#fff9e4';c.fillText(text,512,131,810);
    });
    if(panel)paintRidgePanel(map,panel);
    const mat=new T.MeshBasicMaterial({map,side:T.DoubleSide});
    if(lit)neon.push(mat);
    const mesh=new T.Mesh(new T.PlaneGeometry(width,height),mat);
    mesh.position.copy(p);mesh.rotation.y=angle;root.add(mesh);
  }
  // Shared enamel lettering for the pump medallion and roadside price board.
  function gasLetters(c:CanvasRenderingContext2D,x:number,y:number,scale:number){
    c.save();c.translate(x,y);c.scale(scale,scale);c.transform(1,0,-.14,1,0,0);
    c.fillStyle='#fff4cd';
    c.fill(new Path2D(
      'M-79 -20H-116Q-119 -36 -140 -36Q-169 -36 -169 0T-140 36Q-125 36 -115 30V14H-144V-9H-79V48Q-101 65 -142 65Q-207 65 -207 0T-140 -65Q-84 -65 -79 -20Z'+
      'M-70 62L-23 -62H23L70 62H31L24 40H-24L-31 62ZM-15 12H15L0 -34Z'+
      'M198 -24H161Q159 -38 139 -38Q119 -38 119 -28C119 -11 201 -24 201 22Q201 65 139 65Q77 65 77 21H114Q116 38 139 38Q161 38 161 26C161 7 80 22 80 -25Q80 -65 140 -65Q196 -65 198 -24Z'),'evenodd');
    c.restore();
  }
  function eights(c:CanvasRenderingContext2D,x:number,y:number,scale:number){
    c.save();c.translate(x,y);c.scale(scale,scale);
    for(const [dy,ink] of [[15,'#06344b'],[0,'#fff4cd']] as const){
      for(const centre of [-119,119]){
        c.save();c.translate(centre,dy);c.transform(1,0,-.16,1,0,0);
        c.lineWidth=57;c.strokeStyle=ink;c.beginPath();
        c.ellipse(0,-65,68,62,0,0,PI*2);
        c.moveTo(78,65);c.ellipse(0,65,78,68,0,0,PI*2);
        c.stroke();c.restore();
      }
    }
    c.restore();
  }
  function priceTotem(p:V,width:number,height:number,angle:number){
    const map=texture(512,768,c=>{
      c.fillStyle='#1d1722';c.fillRect(0,0,512,768);
      c.strokeStyle='#ffba32';c.lineWidth=14;c.strokeRect(10,10,492,748);
      c.fillStyle='#e22e18';c.fillRect(22,22,468,142);
      c.textAlign='center';c.textBaseline='middle';
      gasLetters(c,181,93,.61);eights(c,397,89,.31);
      const rows:[string,string,string][]=[['UNLEADED','1.99','#ff5940'],['SUPER','2.19','#ffcf38'],['DIESEL','1.89','#59ffde']];
      rows.forEach(([lbl,val,col],i)=>{
        const y=210+i*178;
        c.fillStyle='#0d121a';c.fillRect(28,y,456,154);
        c.strokeStyle='#374758';c.lineWidth=4;c.strokeRect(28,y,456,154);
        c.font='bold 42px Arial';c.fillStyle='#ffecc2';c.fillText(lbl,256,y+38,420);
        c.font='bold 88px monospace';c.fillStyle=col;c.fillText(val,256,y+108,420);
      });
    });
    signs.push(map);
    const mat=new T.MeshBasicMaterial({map,side:T.DoubleSide});
    neon.push(mat);
    const mesh=new T.Mesh(new T.PlaneGeometry(width,height),mat);
    mesh.position.copy(p);mesh.rotation.y=angle;root.add(mesh);
  }
  function parkedCar(x:number,y:number,z:number,angle:number,body:number,roof:number,pickup=false){
    const at=(u:number,h:number,d:number)=>P(x+u*cos(angle)+d*sin(angle),y+h,z-u*sin(angle)+d*cos(angle));
    const seg=(u0:number,u1:number,h:number,d:number,w:number,bh:number,c:number)=>beam(at(u0,h,d),at(u1,h,d),w,c,bh);
    // Lower body, chrome bumpers, cabin, glazing, and wheels.
    seg(-2.35,2.35,.82,0,1.98,.72,body);
    seg(-2.48,-2.32,.56,0,2.04,.24,chrome);
    seg(2.32,2.48,.56,0,2.04,.24,chrome);
    if(pickup){
      seg(-.45,.88,1.52,0,1.76,.68,roof);
      seg(-.36,.78,1.52,0,1.82,.52,windowBlue);
      seg(-2.22,-.56,1.16,0,1.78,.14,wood);
      for(const s of [-.86,.86])seg(-2.32,-.48,1.26,s,.14,.32,body);
    }else{
      seg(-1.05,.92,1.46,0,1.72,.64,roof);
      seg(-.92,.82,1.45,0,1.78,.46,windowBlue);
      for(const s of [-.92,.92])seg(-2.3,-1.25,1.24,s,.16,.28,body);
    }
    for(const u of [-1.45,1.45])for(const s of [-.94,.94]){
      seg(u-.36,u+.36,.37,s,.26,.74,iron);
      seg(u-.18,u+.18,.37,s*1.04,.1,.36,ivory);
    }
    for(const s of [-.72,.72]){
      seg(2.34,2.44,.86,s,.32,.24,warmGlow);
      seg(-2.44,-2.34,.86,s,.3,.22,red);
    }
  }
  track.onMirror=()=>signs.forEach(t=>t.repeat.x=track.direction);

  // Freestanding letters along the north rim. Reverse the whole lettering
  // assembly in mirror mode while leaving the hillside in its world position.
  mesa(0,-466,300,94,180);
  const ridge=new T.Group();
  ridge.name='Redrock Ridge skyline';
  ridge.position.set(0,190,-424);
  root.add(ridge);
  const lettering=ridgeWordmark();
  lettering.scale.set(2.93,3.85,3.2);
  ridge.add(lettering);
  // Lattice supports stop behind the enamel, including the angled end caps.
  for(let x=-144;x<=144;x+=16){
    const h=5-4*(x/144)**2;
    box(P(x,h-17,-9),1.16,34,1.16,iron);
    beam(P(x,-27,-21),P(x,h,-9),1.24,iron);
    if(x<144){
      beam(P(x,-16,-10),P(x+16,h-1,-10),.72,iron);
      beam(P(x+16,-16,-10),P(x,h-1,-10),.72,iron);
    }
    // Architectural uplight housings along the lower steel truss.
    if(Math.abs(x)<=128 && x%32===0){
      box(P(x,-12.2,-6.5),2.4,1.1,1.6,iron);
      box(P(x,-11.6,-6.2),1.8,.35,1.1,warmGlow);
    }
  }
  box(P(0,-5,-8),291,1.5,1.8,iron);
  box(P(0,-12.5,-8.5),291,.8,2.2,iron);
  flush(ridge);
  const mirror=track.onMirror;
  track.onMirror=()=>{mirror();ridge.scale.x=track.direction};

  // Roadside motor court and full-service filling station.
  box(P(145,65,-381),110,162,41,sand);
  // Paved parking apron with painted white stalls in front of the rooms.
  box(P(150,146.08,-369.5),92,.16,13,0x484347);
  for(let x=112;x<=188;x+=9.5)box(P(x,146.18,-369.5),.22,.05,8.5,ivory);
  box(P(150,152,-389),85,12,13,ivory);
  // Cantilevered mid-century walkway overhangs & coral/turquoise fascia bands.
  for(const h of [146,152,158])box(P(150,h,-385.5),89,.68,23,turquoise);
  box(P(150,158.55,-385.5),90,.36,23.5,coral);
  box(P(150,158.9,-385.5),88,.32,22,ivory);
  // Warm soffit ceiling light panels beneath both walkway overhangs.
  for(let x=112;x<=188;x+=8){
    for(const h of [151.55,157.55])box(P(x+2.5,h,-378.5),2.8,.18,1.2,0xffe49e);
  }
  // Angled Googie V-columns, recessed doors, glowing amber curtains, and privacy fins.
  for(let x=110;x<=190;x+=8){
    if(x<190){
      beam(P(x,146,-374.8),P(x-1.1,158,-374.8),.34,coral);
      beam(P(x,146,-374.8),P(x+1.1,158,-374.8),.34,coral);
    }else{
      box(P(x,152,-374.8),.42,12,.42,coral);
    }
    if(x<190){
      for(const [floor,h] of [148.4,154.4].entries()){
        // Recessed doorway bay + painted door + warm porch sconce.
        box(P(x+1.2,h,-382.35),2.7,4.8,.45,darkBay);
        box(P(x+1.2,h-.1,-382.18),2.15,4.45,.28,floor?coral:turquoise);
        box(P(x+2.05,h-.1,-381.98),.22,.22,.16,gold);
        box(P(x+2.82,h+1.15,-382.12),.42,.58,.36,warmGlow);
        // Recessed window bay with alternating warm amber glowing curtains.
        const litRoom=(Math.round(x/8)+floor)%2===0;
        box(P(x+5.1,h+.4,-382.38),4.1,2.9,.5,darkBay);
        box(P(x+5.1,h+.4,-382.16),3.6,2.45,.22,litRoom?amberLit:windowBlue);
        for(const dx of [-1.25,1.25])box(P(x+5.1+dx,h+.4,-382.02),.7,2.4,.14,litRoom?0xffe4a0:0x2b5566);
        box(P(x+5.1,h+1.98,-381.4),4.5,.25,2.1,turquoise);
        // Brise-soleil privacy fin between rooms.
        box(P(x+7.6,h+.2,-381.6),.22,4.4,1.6,ivory);
      }
    }
  }
  // 2nd floor balcony safety railing with vertical balusters.
  for(const h of [153.2,154.25])box(P(150,h,-374.4),89,.16,.16,ivory);
  for(let x=107;x<=193;x+=2.2)box(P(x,153.15,-374.4),.12,2.1,.12,turquoise);
  // Exterior steel staircase on east wing up to 2nd-floor balcony.
  for(let step=0;step<8;step++){
    const f=step/7;
    box(P(196.2,146.5+f*5.6,-381+f*6.2),2.6,.24,.95,iron);
  }
  beam(P(197.4,147.8,-381),P(197.4,153.4,-374.8),.16,coral);
  // Rooftop AC / swamp-cooler units and parapet trim.
  for(const x of [118,136,154,172,186]){
    box(P(x,159.8,-390.5),3.2,1.6,2.8,0xc9d0cf);
    box(P(x,159.8,-389.0),2.6,1.1,.22,iron);
    box(P(x,160.7,-390.5),3.4,.22,3.0,turquoise);
  }
  // Winged Googie end-walls and shaded balcony soffits.
  box(P(150,157.65,-385.8),87,.24,21,0x147486);
  box(P(150,151.63,-385.8),87,.24,21,0x147486);
  for(const x of [106,194]){
    box(P(x,152.5,-382),1.1,15.5,16.5,ivory);
    box(P(x,154.5,-373.6),1.3,15.5,.95,coral);
    for(const y of [148,154])box(P(x,y,-382),1.3,2,14.5,turquoise);
  }
  // Classic two-tone 1950s desert cruisers & pickup parked in front of the motel.
  parkedCar(117,146.16,-369.5,1.25,turquoise,ivory);
  parkedCar(136,146.16,-369.5,1.25,coral,ivory);
  parkedCar(155,146.16,-369.5,1.25,gold,ivory);
  parkedCar(174,146.16,-369.5,1.25,0x2b6e8c,ivory,true);
  parkedCar(186,146.16,-369.5,1.25,red,ivory);

  // Angled MOTEL pylon shifted cleanly west to (107, -369) and raised so
  // VACANCY never overlaps STARLIGHT MOTOR INN from any track angle.
  function pylon(x:number,z:number,angle:number,base:number,top=170){
    const at=(u:number,y:number,d=0)=>P(x+u*cos(angle)+d*sin(angle),y,z-u*sin(angle)+d*cos(angle));
    for(const u of [-2.3,2.3])beam(at(u,base,-1),at(u,top,-1),.68,iron);
    return at;
  }
  const pole=pylon(107,-369,-.94,146,177.5);
  sign(pole(0,174),27,7.6,-.94,'MOTEL','#ff5376',true);
  // Retro neon VACANCY blade cleanly suspended below MOTEL with glowing border rails.
  sign(pole(0,166.2),17,3.8,-.94,'VACANCY','#68ffec',true);
  for(const u of [-6.2,6.2])beam(pole(u,168.1,-.35),pole(u,170.2,-.35),.28,chrome);
  for(const h of [164.1,168.3])beam(pole(-8.8,h,-.15),pole(8.8,h,-.15),.34,coral);
  for(const h of [170,178])beam(pole(-14,h),pole(14,h),.62,ivory);
  // Googie starburst crowning the MOTEL sign.
  for(let i=0;i<8;i++){
    const a=i*PI/4,r=i===6?3:i%2?4:i%4?8:6;
    beam(pole(-11,181.2,.5),pole(-11+r*cos(a),181.2+r*sin(a),.5),.77,i%2?red:gold);
  }
  box(pole(-11,181.2,.85),2.4,2.4,2.4,ivory);
  for(let i=0;i<3;i++)beam(pole(-8,180.2+1.25*i),pole(15-4*i,180.2+1.25*i),.57,i===1?red:turquoise);
  // Roof-mounted STARLIGHT MOTOR INN neon sign with crisp frame & struts.
  sign(P(154,162.1,-383),42,5.8,0,'STARLIGHT MOTOR INN','#ffdb46',true);
  for(const x of [135,154,173])box(P(x,161.2,-383.7),.48,5.6,.48,iron);
  for(const y of [159.1,165.1])box(P(154,y,-383.35),42.6,.35,.4,coral);

  // Full-service GAS 88 station with illuminated soffit, checkered fascia,
  // roadside price totem, detailed fuel islands, and vintage service garage/diner annex.
  box(P(223,63.6,-382),46,159.2,34,sand);
  box(P(223,143.28,-381),44,.16,29,0x494548);
  // Canopy structure with illuminated underside and retro red/ivory/gold speed fascia.
  box(P(223,149.1,-380),32,1.6,19.5,red);
  box(P(223,150.1,-380),33,.55,20.5,ivory);
  box(P(223,150.7,-380),33.6,.46,21.1,gold);
  box(P(223,148.18,-380),31,.24,18.6,0xfff3d0);
  // Retro checkered accent blocks along front & side canopy edges.
  for(let i=0;i<16;i++){
    box(P(208+i*2,149.1,-370.15),1.9,.62,.25,i%2?ivory:darkBay);
  }
  // Roadside porcelain globe. The forecourt and pump doors share the same
  // artwork and mirror transform as the two faces of the roadside sign.
  const fuelMap=texture(768,768,c=>{
    c.scale(.75,.75);
    const navy='#06344b',cream='#fff4cd',sun='#ffbc23';
    const disc=(x:number,y:number,r:number,ink:string)=>{
      c.fillStyle=ink;c.beginPath();c.arc(x,y,r,0,PI*2);c.fill();
    };
    c.fillStyle=navy;c.fillRect(0,0,1024,1024);
    disc(512,512,492,sun);disc(512,512,466,cream);disc(512,512,435,navy);
    disc(512,512,403,'#e82b19');
    // A fuel drop above a dark enamel band.
    c.fillStyle=sun;c.beginPath();c.moveTo(512,138);
    c.bezierCurveTo(488,176,450,193,450,224);
    c.bezierCurveTo(450,300,574,300,574,224);
    c.bezierCurveTo(574,193,536,176,512,138);c.fill();
    c.strokeStyle=cream;c.lineWidth=13;c.lineCap='round';
    c.beginPath();c.arc(512,224,40,PI*.62,PI);c.stroke();
    c.fillStyle=navy;c.beginPath();c.moveTo(155,301);c.lineTo(869,301);
    c.lineTo(928,487);c.lineTo(96,487);c.closePath();c.fill();
    gasLetters(c,512,394,.99);
    for(const x of [230,794]){
      c.beginPath();
      for(let i=0;i<10;i++){
        const a=i*PI/5-PI/2,r=i%2?23:57;
        c.lineTo(x+r*cos(a),393+r*sin(a));
      }
      c.closePath();c.fillStyle=sun;c.fill();
    }
    eights(c,512,668,1);
  });
  signs.push(fuelMap);
  const globes:T.Matrix4[]=[];
  function fuelBadge(p:V,r:number,angle:number){
    globes.push(new T.Matrix4().makeRotationY(angle).scale(P(r,r,1)).setPosition(p));
  }
  box(P(223,149.65,-369.86),1.9,2.2,1.1,iron);
  fuelBadge(P(223,149.65,-369.28),1.68,0);
  for(const x of [214,223,232]){
    // Illuminated fluorescent canopy light strips.
    box(P(x,148.0,-380),2.6,.24,15,0xfff2a6);
    // Raised concrete fuel island curb + protective yellow safety bollards.
    box(P(x,143.52,-380),3.4,.44,12.5,concrete);
    for(const z of [-374.2,-385.8]){
      box(P(x,144.35,z),.46,1.4,.46,gold);
      box(P(x,145.1,z),.5,.24,.5,red);
    }
    // Canopy support column with turquoise/red collar.
    box(P(x,146,-380),.66,9.2,.66,ivory);
    box(P(x,144.2,-380),.92,1.2,.92,turquoise);
    // Retro gas pumps with chrome bezels, lit dial faces, and fuel hoses.
    for(const z of [-377,-383]){
      for(const side of [-1,1])fuelBadge(P(x,144.55,z+side*.78),.65,side<0?PI:0);
      box(P(x,144.5,z),2.05,2.4,1.5,red);
      box(P(x,146.05,z),2.2,1.35,1.65,ivory);
      box(P(x,146.9,z),1.5,.42,1.25,red);
      box(P(x,146.1,z+.86),1.45,.75,.16,0xffe99c);
      box(P(x,146.1,z-.86),1.45,.75,.16,0xffe99c);
      beam(P(x+1.15,146.2,z),P(x+1.45,144.5,z),.12,iron);
      beam(P(x+1.45,144.5,z),P(x+1.05,145.2,z),.12,iron);
    }
  }
  const fuelAngle=-.85,fuelPole=pylon(207,-367,fuelAngle,143.2,168);
  const housing=new T.Mesh(new T.CylinderGeometry(7.65,7.65,1.6,64).rotateX(PI/2),
    new T.MeshLambertMaterial({color:iron}));
  housing.rotation.y=fuelAngle;housing.position.copy(fuelPole(0,168,-1));root.add(housing);
  for(const side of [-1,1]){
    fuelBadge(fuelPole(0,168,-1+side*.82),7.65,fuelAngle+(side<0?PI:0));
    // Stepped flying wings give the station a silhouette above the canopy.
    for(const [i,tint] of [gold,ivory,red].entries()){
      const y=169.8-1.65*i;
      beam(fuelPole(side*6,y,-1),fuelPole(side*(14-i*1.75),y+1,-1),.74,tint,1.34);
    }
  }
  const badges=new T.InstancedMesh(new T.CircleGeometry(1,64),
    new T.MeshBasicMaterial({map:fuelMap}),globes.length);
  badges.name='GAS 88 enamel badges';
  globes.forEach((matrix,i)=>badges.setMatrixAt(i,matrix));root.add(badges);
  sign(fuelPole(0,157.6),12,3.8,fuelAngle,'OPEN','#65ffef',true);
  // Tall roadside fuel price totem on the east corner of the station.
  const totemPole=pylon(241,-367,-.85,143.2,163);
  priceTotem(totemPole(0,156.5),7.2,10.8,-.85);
  for(const h of [150.8,162.2])beam(totemPole(-3.8,h),totemPole(3.8,h),.42,gold);
  // Vintage service garage (left) & Streamline Moderne diner annex (right).
  box(P(223,146.61,-393),32,6.78,6.5,ivory);
  box(P(223,150.2,-393),32.82,.7,7.2,turquoise);
  box(P(223,150.8,-393),33.4,.45,7.4,red);
  // Twin open service garage bays on the left half.
  for(const x of [211.5,218.5]){
    box(P(x,145.6,-389.8),5.2,4.6,.6,darkBay);
    box(P(x,147.6,-389.6),5.0,.5,.4,chrome);
    box(P(x,147.9,-389.5),4.6,.22,.22,warmGlow);
  }
  // Roadside diner & office glass front on the right half with warm interior glow.
  box(P(230.5,146.3,-389.75),13.5,3.6,.45,darkBay);
  box(P(230.5,146.3,-389.6),12.8,3.1,.25,amberLit);
  for(let x=224.5;x<=236.5;x+=3)box(P(x,146.3,-389.4),.26,3.4,.3,chrome);
  // Striped retro diner awning + rooftop vent/AC units.
  for(let i=0;i<7;i++){
    beam(P(224.5+i*2,148.4,-389.6),P(224.5+i*2,147.6,-387.4),1.95,i%2?ivory:red,.18);
  }
  for(const x of [214,230])box(P(x,151.6,-393.5),3.2,1.3,2.6,0xc9d0cf);
  parkedCar(212,143.36,-386.6,0.12,0x377a66,ivory,true);
  flush();

  // Start/Finish Pit Complex & Grandstands architectural dressing.
  // Coordinates align with canyon.ts pit bays (x>=17.8) and grandstands (x<=-19.2),
  // staying well clear of the [-15.5, 15.5] road envelope.
  const pitSponsors:[number,string,string,string][]=[
    [-105,'REDROCK OIL','#b82418','#ffbf28'],
    [-65,'TREADZOK TIRES','#13426b','#ffcf38'],
    [55,'CANYON 500','#126a6c','#ffca42'],
    [95,'RIDGE MOTORS','#a62022','#fff0c9'],
  ];
  const standSponsors:[number,string,string,string][]=[
    [-105,'REDROCK RIDGE','#b82418','#ffd13b'],
    [-65,'DESERT GRAND PRIX','#154470','#60f0ff'],
    [55,'RIDGE SPEEDWAY','#8d251b','#ffc538'],
    [95,'CANYON CUP','#0d5c63','#ffe484'],
  ];
  const timing=raceway(track,kit);
  const stacks=tyreWalls(kit);
  // Recess the number panels into a single dark canopy fascia.
  box(P(19.15,152.28,-5),3.38,1.04,239.8,0x1a3143);
  box(P(18.76,152.98,-5),2.7,.36,239.6,ivory);
  box(P(19.1,155.3,-5),1.66,.4,239.4,ivory);
  for(const z of [-105,-65,-25,15,55,95]){
    // Warm illuminated pit garage bays with shop lights, tire stacks, tool chests & pit crew.
    for(const j of [-15,-5,5,15]){
      const livery=timing.teams[(z+j+120)/10];
      const paint=parseInt(livery.primary.slice(1),16);
      const trim=parseInt(livery.secondary.slice(1),16);
      // Shadowed back wall, bright tool stripe and suspended work lights.
      box(P(24.1,149.1,z+j),.28,4.7,8.2,0x475464);
      box(P(24.04,147.2,z+j),.26,1.3,8.1,0x6c727a);
      box(P(24.02,148.55,z+j),.24,.36,8.1,paint);
      // Bright overhead fluorescent shop light fixtures.
      box(P(22.6,151.05,z+j),.26,.34,7.2,0xfff4bc);
      box(P(22.64,151.52,z+j),.32,.68,7.6,chrome);
      // Partially raised metallic roll-up garage shutter header.
      box(P(19.22,151.62,z+j),.38,.48,8.4,0x626c76);
      box(P(19.05,151.62,z+j),.22,.12,8.2,chrome);
      for(const d of [-3.85,3.85]){
        box(P(21.6,149.5,z+j+d),.54,3.8,.46,paint);
        box(P(21.6,147,z+j+d),.65,1.2,.6,gold);
      }
      box(P(21.6,146.4,z+j),5.4,.08,7.32,0x535467);
      // Mechanic tool chest with chrome drawers inside every garage bay.
      box(P(18.88,147.18,z+j+2.3),.72,1.62,1.75,paint);
      box(P(18.85,148.06,z+j+2.3),.84,.14,1.82,chrome);
      for(const dy of [-.32,0,.32])box(P(18.50,147.25+dy,z+j+2.3),.08,.08,1.35,chrome);
      // Stacked black rubber race tires with crisp sidewall rings inside each bay.
      stacks.add(P(18.78,146.38,z+j-2.5),trim);
      // Pit-crew silhouette in team firesuit & helmet working inside alternating bays.
      if(j===-5||j===15){
        const suit=paint;
        box(P(18.92,146.85,z+j-.2),.36,.95,.55,0x262a34);
        box(P(18.92,147.7,z+j-.2),.42,.82,.68,suit);
        box(P(18.92,148.30,z+j-.2),.38,.42,.38,ivory);
        box(P(18.88,148.38,z+j-.2),.42,.14,.40,darkBay);
      }
      // Outer pit-lane tire stacks & equipment boxes tucked against the pit wall.
      if(j===-15||j===5){
        stacks.add(P(18.1,146.38,z+j-4.4),trim);
        box(P(18.2,147.0,z+j+4.5),1.1,1.3,1.6,j<0?red:turquoise);
        box(P(18.2,147.72,z+j+4.5),1.18,.18,1.68,chrome);
      }
    }
    for(const j of [-19.4,-10,0,10,19.4]){
      box(P(19.35,149.1,z+j),.7,5.4,.95,ivory);
      box(P(19.1,150.2,z+j),.34,2.4,.55,j===0?turquoise:red);
      // Hanging vertical team banners under the pit overhang.
      if(j===-10||j===10)box(P(17.85,150.9,z+j),.14,2.1,1.35,j<0?gold:turquoise);
    }
    // Align each pane with its garage. A solid parapet stays readable
    // at shallow viewing angles where fine rails would break into dashes.
    for(const j of [-15,-5,5,15]){
      box(P(19.08,154.13,z+j),.32,1.94,.35,chrome);
      box(P(19.03,154.13,z+j-5),.42,1.94,.68,ivory);
    }
    box(P(18.96,156.96,z),.68,.92,39.96,ivory);
    // Stadium floodlight stanchion behind each pit roof module.
    beam(P(36,156.5,z),P(35,173.5,z),.55,iron);
    box(P(34.4,173.8,z),1.2,1.8,6.5,iron);
    box(P(33.7,173.8,z),.3,1.3,5.8,0xfff2be);

    // Grandstand steel roof trusses, tension tie-rods, stepped fascia & railings.
    for(const d of [-17,-5.5,5.5,17]){
      beam(P(-40.5,163.6,z+d),P(-19.5,163.6,z+d),.34,iron);
      beam(P(-40.5,165.8,z+d),P(-19.5,164.6,z+d),.36,iron);
      for(let u=0;u<4;u++){
        const x0=-40.5+u*5.25,x1=x0+5.25;
        const y0=165.8-u*.3,y1=165.8-(u+1)*.3;
        beam(P(x0,163.6,z+d),P(x1,y1,z+d),.22,iron);
        beam(P(x0,y0,z+d),P(x1,163.6,z+d),.22,iron);
      }
      if(Math.abs(d)===17)beam(P(-40,156,z+d),P(-31,163.6,z+d),.32,iron);
    }
    // Stepped front fascia trim & front spectator safety railing.
    box(P(-19.2,164.15,z),.42,.38,39,gold);
    box(P(-19.2,162.05,z),.42,.32,39,ivory);
    for(const h of [147.4,148.3])box(P(-19.4,h,z),.14,.14,39,ivory);
    for(let k=-18;k<=18;k+=4.5)box(P(-19.4,147.6,z+k),.16,1.6,.16,iron);
    // Rear windbreak & stadium light stanchion behind grandstand.
    box(P(-41.4,155.5,z),.4,15,38.5,0xcab89d);
    beam(P(-40.5,163.5,z),P(-39.5,176,z),.55,iron);
    box(P(-38.9,176.2,z),1.2,1.8,6.5,iron);
    box(P(-38.2,176.2,z),.3,1.3,5.8,0xfff2be);
  }
  // Strap the outside of the hairpin and two exposed return bends.
  // Keep the chevrons visible above the yellow containment belt.
  for(const [start,side,n] of [[2266,1,46],[2336,1,46],[3547,-1,38],[4235,1,38]]){
    const radius=.61;
    let at=start;
    const point=(d:number)=>W(d,side*16.93,-.35);
    for(let i=0;i<n;i++){
      const a=point(at);
      // Maintain tyre spacing around the larger radius of the outside wall.
      const next=at+2*radius/a.distanceTo(point(at+1));
      stacks.add(a,Math.floor(i/5)%2?ivory:red,radius,4);
      const run=next-at;
      beam(point(at-run*.51).add(P(0,-.6,0)),point(at+run*.51).add(P(0,-.6,0)),1.36,concreteDark,1.28);
      if(i<n-1)beam(W(at,side*16.27,1.02),W(next,side*16.27,1.02),.14,Math.floor(i/6)%2?0x17283c:gold,.34);
      at=next;
    }
  }
  stacks.finish();
  // Mesa Club. The rounded corner faces the final bend. Stack the glazing,
  // sunshades and enamel bands on one footprint to keep every reveal aligned.
  const club=new T.Group();club.name='Mesa Club';root.add(club);
  const shell=new T.Shape();
  shell.moveTo(18,114.45);shell.lineTo(18,115);
  shell.absarc(26,115,8,PI,PI/2,true);
  shell.lineTo(40,123);shell.lineTo(40,114.45);shell.closePath();
  const profile=new T.ExtrudeGeometry(shell,{depth:1,bevelEnabled:false,curveSegments:8});
  profile.rotateX(PI/2);
  const floors=[
    [143,146.5,1,concreteDark],[146.5,147,1,ivory],[147,151.2,1,0x19354b],
    [151.2,151.6,1.11,iron],[151.6,152.35,1.11,red],[152.35,152.58,1.11,gold],
    [152.58,153,1.11,ivory],[153,154,1,0x39798a],[154,156.9,1,0x102d44],
    [156.9,157.45,1.12,ivory],[157.45,157.85,1.12,red],[157.85,158.2,1.12,ivory],
    [158.2,158.6,.94,iron],[158.6,159.5,.94,0x4796ac],[159.5,162.3,.94,windowBlue],
    [162.3,162.7,1.09,gold],[162.7,163.6,1.09,red],[163.6,164.05,1.09,ivory]
  ];
  const bands=new T.InstancedMesh(profile,new T.MeshLambertMaterial(),floors.length);
  floors.forEach(([lo,hi,k,c],i)=>{
    bands.setMatrixAt(i,new T.Matrix4().makeScale(k,hi-lo,k).setPosition(29*(1-k),hi,114.45*(1-k)));
    bands.setColorAt(i,new T.Color(c));
  });
  club.add(bands);
  for(const [bottom,top,k] of [[146.9,151.2,1],[153,156.9,1],[158.6,162.3,.94]]){
    for(let i=0;i<=8;i++){
      const a=i*PI/16;
      box(P(29-k*(3+8*cos(a)),(bottom+top)/2,114.45+k*(.55+8*sin(a))),.23,top-bottom,.23,chrome);
    }
    for(let x=28;x<=40;x+=2)box(P(29+k*(x-29),(bottom+top)/2,114.45+8.55*k),.18,top-bottom,.27,ivory);
  }
  // Stepped vertical fin, illuminated ribs and a circular sunset racing crest.
  for(const [x,w,h,c] of [[36,6,173,red],[32.5,1,170,ivory],[31.5,1,167,gold],[39.6,1.2,170,ivory]]){
    box(P(x,(145+h)/2,119.6),w,h-145,8.4,c);
    box(P(x,h,119.6),w+.12,.34,8.55,chrome);
  }
  for(const x of [33.7,34.3,37.7,38.3])box(P(x,159,124.06),.24,23,.36,gold);
  const badge=texture(512,512,()=>{});
  paintRidgePanel(badge,'roundel');
  signs.push(badge);
  const crest=new T.Mesh(new T.PlaneGeometry(9,9),new T.MeshBasicMaterial({map:badge,alphaTest:.5}));
  crest.position.set(36,169.8,124.4);root.add(crest);
  box(P(31.6,155,124.5),18.5,4.6,1.3,iron);
  raceBoard(P(31.6,155,125.21),18,4.2,0,'REDROCK RIDGE','#b81915','#ffcb32');
  box(P(34,148.9,124.1),9,4.4,.5,windowBlue);
  for(const x of [30,32,34,36,38])box(P(x,148.9,124.4),.14,4.4,.16,chrome);
  for(let k=0;k<3;k++)box(P(34,146.52-k*.19,124.9+k*.85),10,.22,.86,ivory);
  for(let n=0;n<6;n++){
    const z=95-40*n;
    const map=texture(1024,96,c=>{
      c.scale(.5,1);
      c.fillStyle='#1a3143';c.fillRect(0,0,2048,96);
      for(let j=0;j<4;j++){
        const x=j*512,team=['#c21f13','#104080','#008080','#9b1d31'][(n+j)%4];
        c.fillStyle=team;c.fillRect(x+144,0,224,96);
        c.fillStyle='#fff6d9';c.font='italic 1000 86px Arial';c.textAlign='center';
        c.fillText(String(n*4+4-j).padStart(2,'0'),x+256,77);
      }
    });
    signs.push(map);
    const strip=new T.Mesh(new T.PlaneGeometry(39.98,1.04),new T.MeshBasicMaterial({map}));
    strip.position.set(17.34,152.28,z);strip.rotation.y=-PI/2;root.add(strip);
  }
  // Exit stair and mural.
  {
    const endZ=-124.5,dir=-1;
    for(const x of [20.9,25.4,30.0,34.6,39.1]){
      box(P(x,151.0,endZ+dir*.28),.92,10.2,.72,ivory);
      box(P(x,146.8,endZ+dir*.32),1.12,1.6,.88,concreteDark);
    }
    // Lower concrete wainscoting, bold red/gold racing trim bands & upper hospitality windows.
    box(P(30.0,146.85,endZ+dir*.18),19.2,1.7,.35,concreteDark);
    box(P(30.0,152.2,endZ+dir*.24),19.5,.86,.46,red);
    box(P(30.0,152.76,endZ+dir*.26),19.5,.24,.48,gold);
    box(P(30.0,151.64,endZ+dir*.26),19.5,.24,.48,gold);
    box(P(30.0,154.0,endZ+dir*.20),18.2,1.85,.35,windowBlue);
    box(P(30.0,153.35,endZ+dir*.24),17.8,.42,.22,amberLit);
    for(let x=22.4;x<=37.6;x+=3.8)box(P(x,154.0,endZ+dir*.32),.22,1.9,.22,ivory);
    // Framed REDROCK PIT LANE end-wall mural signboard.
    box(P(27.6,149.4,endZ+dir*.57),13.8,4.3,.32,iron);
    box(P(27.6,149.4,endZ+dir*.72),13.4,3.95,.22,gold);
    raceBoard(P(27.6,149.4,endZ+dir*.91),13.0,3.6,PI,'PIT LANE EXIT','#142a46','#ffbf28');
    // Exterior steel stairway climbing from ground level up to the rooftop observation deck.
    const sz=endZ+dir*1.45;
    for(const dz of [-.75,.75]){
      beam(P(34.8,146.2,sz+dz),P(39.4,151.2,sz+dz),.22,iron);
      beam(P(39.4,151.2,sz+dz),P(34.8,156.2,sz+dz),.22,iron);
      beam(P(34.8,147.4,sz+dz),P(39.4,152.4,sz+dz),.14,red);
      beam(P(39.4,152.4,sz+dz),P(34.8,157.4,sz+dz),.14,red);
    }
    for(let st=0;st<5;st++){
      const f=(st+.5)/5;
      box(P(34.8+4.6*f,146.2+5.0*f,sz),.92,.18,1.5,iron);
      box(P(39.4-4.6*f,151.2+5.0*f,sz),.92,.18,1.5,iron);
    }
    box(P(39.6,151.1,sz),1.6,.24,1.9,iron);
    box(P(39.6,148.5,sz),.28,5.2,.28,iron);
    box(P(39.6,152.1,sz+dir*.9),1.6,.14,.14,ivory);
  }
  // The crowd is seen almost end-on from the grid. Turn each row towards
  // the approach and model the silhouettes instead of painting the steps.
  // Batch each stand independently so the far stand can be frustum culled.
  let crowdSeed=4919;
  const pick=()=> (crowdSeed=crowdSeed*16807%2147483647)/2147483647;
  const jerseys=[red,0x136add,0xffefcf,0xffb319,turquoise,0xff7236,0x164376,ivory];
  const faces=[0xf0aa72,0xc67a46,0xf8c595,0x9c593b,0xf6bd86];
  const banners:{p:V,across:V,shade:number}[]=[];
  function supporters(town:boolean){
    const xyz:number[]=[],rgb:number[]=[],indices:number[]=[],cheer:number[]=[];
    const tint=new T.Color();
    const horizontal=town?P(1,0,0):P(0,0,1);
    const front=town?P(0,0,-1):P(1,0,0);
    const at=(u:number,y:number,d:number)=>town?P(u,y,d):P(-d,y,u);
    const rows=town?6:9,sections=town?2:12;
    for(let block=0;block<sections;block++){
      const start=town?-213+20*block:-125+20*block;
      const team=jerseys[(block*3)%jerseys.length];
      for(let row=0;row<rows;row++){
        const floor=town?21.8+row*.99:147+row*.92;
        const depth=town?749+row*1.48:20.73+row*2;
        if(town){
          box(at(start+10,(floor-3)/2,depth),20,floor+3,1.48,wood);
          box(at(start+10,floor-.26,depth-.76),20,.48,.16,iron);
        }
        for(let k=0;k<24;k++){
          if((!town&&(k===11||k===12)) || pick()<.048)continue;
          const u=start+.685+k*.81+(pick()-.5)*.18;
          if(!town&&Math.abs(u)<1.8&&row===0)continue;
          const p=at(u,floor,depth+(pick()-.5)*.39);
          const shirt=pick()<.35?team:jerseys[Math.floor(pick()*jerseys.length)];
          const skin=faces[Math.floor(pick()*faces.length)];
          const h=1.56+pick()*.39,lean=town ? .35 : -.55;
          const dx=horizontal.x+lean*front.x,dz=horizontal.z+lean*front.z;
          function strip(x:number,y:number,w:number,x1:number,y1:number,w1:number,colour:number){
            const b=xyz.length/3;
            tint.setHex(colour);
            for(let a=0;a<4;a++){
              const off=a<2?x+(a?1:-1)*w:x1+(a===2?1:-1)*w1;
              xyz.push(p.x+dx*off,p.y+(a<2?y:y1),p.z+dz*off);
              rgb.push(tint.r,tint.g,tint.b);
              // Anchor the feet and shoulders. Raised hands travel furthest.
              const hand=a>=2&&y1>h;
              cheer.push(hand?1:0,(a<2?y:y1)/h,u*.68+row*1.2);
            }
            indices.push(b,b+1,b+2,b,b+2,b+3);
          }
          strip(0,0,.19,0,h-.98,.2,0x26344d);
          strip(0,h-.98,.21,0,h-.4,.29,shirt);
          strip(0,h-.4,.14,0,h-.11,.18,skin);
          strip(0,h-.11,.21,0,h,.15,pick()<.48?ivory:shirt);
          if(pick()<.34){
            const arm=pick()<.5?-1:1;
            strip(.22*arm,h-.53,.102,.38*arm,h+.14,.07,skin);
            if(pick()<.47)strip(-.22*arm,h-.53,.102,-.36*arm,h+.19,.075,skin);
          }
        }
      }
      // Leave the chequered arch and the lettering on the fascias clear.
      if(town||block%2===0){
        const p=at(start+4,town?25.76:150.68,town?754.92:28.18);
        const top=p.clone().add(P(0,5,0));
        beam(p,top,.107,chrome);
        banners.push({p:top,across:horizontal.clone().multiplyScalar(2.5).addScaledVector(front,town?-1.5:-2.65),
          shade:[red,0x006ade,gold,turquoise][(town?block:1+block/2)%4]});
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geometry.setIndex(indices);
    const crowd=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
    geometry.setAttribute('cheer',new T.Float32BufferAttribute(cheer,3));
    crowd.material.customProgramCacheKey=()=>'ridge-cheering';
    crowd.material.onBeforeCompile=shader=>{
      shader.uniforms.crowdTime=track.tide;
      shader.vertexShader='uniform float crowdTime; attribute vec3 cheer;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>', `
          #include <begin_vertex>
          float beat=sin(crowdTime*5.4+cheer.z);
          transformed.y+=cheer.y*.08*beat;
          transformed.xz+=cheer.x*.25*beat*vec2(.71,.71);
        `);
    };
    crowd.name=town?'Switchback bleachers':'Grandstand crowd';
    root.add(crowd);
  }
  {
    supporters(false);
    // 3D Concrete aisle stairways with yellow step nosings & crisp aisle handrails.
    for(let az=-115;az<=105;az+=20){
      beam(P(-20.0,147.7,az),P(-38.2,156.4,az),1.45,0x9fa6ae,.36);
      beam(P(-19.9,148.8,az),P(-38.1,157.5,az),.14,gold,.14);
      for(let s=0;s<9;s++){
        const sx=-20.6-s*2.0,sy=148.0+s*.96;
        box(P(sx,sy,az),.36,.12,1.52,gold);
        if(s%2===0)box(P(sx,sy+.55,az),.14,1.15,.14,iron);
      }
    }
    // Crisp trackside grandstand apron trim along the front barrier.
    box(P(-19.55,147.15,-5),.24,.55,239,red);
    box(P(-19.52,147.52,-5),.26,.18,239,gold);
  }
  // Roof-mounted sponsor boards on Pit Row (behind the x=21 flagpoles) and Grandstands.
  for(const [z,label,bg,acc] of pitSponsors){
    raceBoard(P(25.2,159.4,z),24,4.4,-PI/2,label,bg,acc);
    for(const d of [-9,0,9]){
      beam(P(25.6,156.5,z+d),P(25.6,161.6,z+d),.32,iron);
      beam(P(28.5,156.5,z+d),P(25.6,161.2,z+d),.26,iron);
    }
  }
  for(const [z,label,bg,acc] of standSponsors){
    raceBoard(P(-19.4,166.2,z),24,4.0,PI/2,label,bg,acc);
    for(const d of [-9,0,9])beam(P(-19.8,163.8,z+d),P(-19.8,168.1,z+d),.3,iron);
  }
  // Overhead Race-Control Tower & Timing Center perched atop the central pit building.
  box(P(29.5,160.2,-6),15,7.4,22,ivory);
  box(P(29.5,163.9,-6),16.2,.8,23.2,red);
  for(const d of [-9,-3,3,9])box(P(21.8,160.2,-6+d),.6,7.2,.75,concreteDark);
  // Cantilevered panoramic glass race-control deck with warm interior glow.
  box(P(26.8,166.5,-6),18.5,4.8,24,darkBay);
  box(P(17.46,166.5,-6),.3,3.8,22.5,windowBlue);
  box(P(17.22,165.15,-6),.2,.96,22.5,0x39758a);
  for(let d=-10;d<=10;d+=4)box(P(17.15,166.5,-6+d),.32,4.4,.32,ivory);
  box(P(26.5,169.3,-6),20.5,.9,25.6,ivory);
  box(P(26.5,169.9,-6),21,.5,26,red);
  raceBoard(P(16.9,171.6,-6),17,3.1,-PI/2,'RACE CONTROL','#132844','#ffd03b',true);
  // Wrap the control room glazing around the return visible from the grid.
  for(const d of [-1,1]){
    box(P(26.8,166.45,-6+12.04*d),17.8,3.8,.18,0x17506a);
    box(P(26.8,165.28,-6+12.18*d),17.6,.84,.15,0x39758a);
    for(let x=18;x<=36;x+=3)box(P(x,166.5,-6+12.32*d),.22,4.7,.22,ivory);
    box(P(29.5,160.2,-6+11.12*d),14,5.8,.32,0x23516b);
    for(const x of [22.5,26,29.5,33,36.5])box(P(x,160.2,-6+11.36*d),.38,6.6,.32,ivory);
    beam(P(22,160,-6+10*d),P(17.9,164.1,-6+10*d),.68,iron);
  }
  // Rooftop timing radar mast & aviation beacon.
  beam(P(29,170.1,-6),P(29,179,-6),.45,iron);
  for(const d of [-4,4])beam(P(29,170.1,-6+d),P(29,176,-6),.22,iron);
  box(P(29,179.3,-6),.8,.8,.8,red);
  // Elevated Race Announcer / Broadcast Booth perched above the central grandstand.
  box(P(-31,167.4,-5),16,6.8,22,ivory);
  box(P(-22.8,167.4,-5),.5,4.2,20,windowBlue);
  box(P(-22.49,166.2,-5),.25,1.5,19,amberLit);
  for(let d=-8;d<=8;d+=4)box(P(-22.33,167.4,-5+d),.3,4.4,.3,iron);
  box(P(-30.5,171.1,-5),18.2,.85,23.6,red);
  box(P(-30.5,171.7,-5),18.6,.45,24,ivory);
  raceBoard(P(-21.7,173.1,-5),16,2.8,PI/2,'BROADCAST','#1a314c','#64f2ff',true);
  for(const d of [-5,5])beam(P(-32,172,-5+d),P(-32,177.5,-5+d),.24,iron);
  flush();

  // A low timber gallery by the mining town faces the cars at turn-in.
  supporters(true);
  box(P(-193,20.78,748.07),40,1.95,.42,0x92311e);
  box(P(-193,21.73,748.01),40,.24,.56,gold);
  for(const y of [22.24,22.84])box(P(-193,y,748.16),40,.12,.12,ivory);
  for(let x=-213;x<=-173;x+=4)box(P(x,22.2,748.16),.16,1.52,.16,iron);
  for(const x of [-212,-174,-193]){
    beam(P(x,13,757.5),P(x,29,757.5),.42,wood);
    beam(P(x,15,748),P(x,27,757.5),.44,wood);
  }
  // Colour gates on the outside of each reversal, then a paired run into
  // the natural arch. Fly the cloth away from the track and its sightlines.
  for(const [start,side,colour] of [[3390,1,turquoise],[3550,-1,red],[3810,-1,gold],
    [4035,-1,red],[4035,1,turquoise],[4195,1,red]]){
    for(let i=0;i<5;i++){
      const s=start+i*12,x=side*17.1;
      const base=W(s,x,-3),top=W(s,x,9.2-i*.42);
      beam(base,top,.17,chrome);
      beam(W(s,x,1.4),W(s,x,3.5),.29,colour);
      const across=W(s+2,x+side*3.75).sub(W(s,x)).setY(0);
      banners.push({p:top,across,shade:colour});
    }
  }
  // Include a white racing stripe in each flag. Only the cloth vertices
  // change each frame. The masts, spectators and steps remain static.
  const silks=new T.BufferGeometry();
  const flutter=new T.BufferAttribute(new Float32Array(banners.length*3*9*2*3),3);
  flutter.setUsage(T.DynamicDrawUsage);
  const dye:number[]=[],seams:number[]=[];
  for(const flag of banners)for(const colour of [flag.shade,ivory,flag.shade]){
    const tint=new T.Color(colour);
    for(let i=0;i<=8;i++){
      const b=dye.length/3;
      dye.push(tint.r,tint.g,tint.b,tint.r,tint.g,tint.b);
      if(i<8)seams.push(b,b+1,b+2,b+2,b+1,b+3);
    }
  }
  silks.setAttribute('position',flutter);
  silks.setAttribute('color',new T.Float32BufferAttribute(dye,3));
  silks.setIndex(seams);
  function wave(time:number){
    let k=0;
    for(const {p,across} of banners){
      for(let stripe=0;stripe<3;stripe++)for(let i=0;i<=8;i++){
        const u=i/8,phase=u*7-time*6+p.z;
        const swell=u*.14*sin(phase),sag=u*(.2+.15*cos(phase));
        const x=p.x+across.x*u-across.z*swell,z=p.z+across.z*u+across.x*swell;
        const y=p.y-sag-stripe*.68;
        flutter.setXYZ(k++,x,y,z);flutter.setXYZ(k++,x,y-.68,z);
      }
    }
    flutter.needsUpdate=true;
  }
  wave(0);
  const pennants=new T.Mesh(silks,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  pennants.name='Supporter flags';root.add(pennants);

  // Timber-fronted mining town along the hairpin exit.
  for(const [i,name] of ['ASSAY','SALOON','GENERAL STORE','HOTEL','SHERIFF','TRADING POST'].entries()){
    const x=-161+i*24,z=766+i*i*.81;
    box(P(x,7,z-6),23.97,17,29,sand);
    const top=[30,34,30,37,30,32][i],paint=[0x52899b,0xbd4224,0xe4ae56,0x12757c,0x476388,0xb85838][i];
    const trim=i===2?0x732616:ivory,balcony=i===1||i===3;
    // Main timber building mass + pitched gable roof behind the false front.
    box(P(x,22,z),21,14,13,wood);
    for(const j of [-1,1]){
      beam(P(x+10.5*j,29,z),P(x,33.6,z),13.2,i%2?0x683524:0x544b48,.55);
    }
    box(P(x,33.7,z),.7,.7,13.4,wood);
    // Brick/iron stovepipe chimney rising from the pitched roof.
    box(P(x+6,33.2,z+2),1.6,5.5,1.6,i%2?rust:iron);
    box(P(x+6,36.1,z+2),2.1,.5,2.1,iron);
    // False-front facade with vertical board-and-batten ribs & cornice.
    box(P(x,(top+16)/2,z-6.69),21.16,top-15.82,.7,paint);
    for(let j=-10;j<=10;j+=2)box(P(x+j,(top+16)/2,z-7.1),.17,top-16,.18,wood);
    box(P(x,top,z-6.6),22,.94,1.9,trim);
    box(P(x,top-.8,z-6.75),21,.52,1.45,wood);
    for(const j of [-10,10])box(P(x+j,(top+16)/2,z-7.1),.72,top-16,.58,trim);
    if(i%2){
      box(P(x,top+1,z-6.6),14,2,1.2,paint);
      box(P(x,top+2,z-6.6),15,.7,1.6,trim);
      for(const j of [-1,1])beam(P(x+7*j,top+2,z-6.6),P(x,top+4,z-6.6),.87,wood);
      for(let k=-8;k<=8;k+=2)box(P(x+k,top-5.4,z-7.34),.64,.93,.44,trim);
    }
    // Projecting bays on the hotel and saloon break up the long fascia.
    if(balcony){
      for(const j of [-9.8,9.8]){
        box(P(x+j,top-3,z-7.42),.96,6.4,.84,paint);
        box(P(x+j,top+.4,z-7.42),1.52,.84,1.28,trim);
        box(P(x+j,top-6.1,z-7.42),1.52,.57,1.28,trim);
      }
      for(const j of [-7.5,-2.5,2.5,7.5]){
        box(P(x+j,26.26,z-7.31),3.78,1.6,.36,windowBlue);
        box(P(x+j,26.26,z-7.52),.16,1.6,.24,trim);
      }
    }
    // Sloped 3D porch roof with exposed rafter tails & raised plank boardwalk.
    if(balcony){
      box(P(x,20.59,z-9.5),22.4,.48,5.95,wood);
    }else{
      beam(P(x,22.2,z-6.8),P(x,20.5,z-12.3),22.4,i%2?rust:0x4a555e,.48);
      if(i===2||i===5)for(let j=-5;j<=5;j++){
        const stripe=j%2?ivory:i===2?red:turquoise;
        beam(P(x+2*j,22.29,z-6.8),P(x+2*j,20.59,z-12.3),2,stripe,.46);
        box(P(x+2*j,20.18,z-12.41),2,.91,.42,stripe);
      }
    }
    box(P(x,20.45,z-12.4),22.4,.5,.36,trim);
    box(P(x,16.1,z-9.5),23.6,.85,6.8,wood);
    box(P(x,15.72,z-13.2),23.6,.42,.9,0x6e3a20);
    // 2nd-story wooden balcony railing on SALOON (i=1) and HOTEL (i=3).
    if(balcony){
      for(let j=-8;j<=8;j+=2){
        const coat=jerseys[Math.floor(pick()*jerseys.length)];
        const skin=faces[Math.floor(pick()*faces.length)];
        const px=x+j+pick()*.5,py=21.6+pick()*.24;
        box(P(px,21.24,z-11.3),.4,.89,.42,iron);
        box(P(px,py+.34,z-11.3),.63,.76,.43,coat);
        box(P(px,py+.92,z-11.3),.39,.4,.38,skin);
        box(P(px,py+1.18,z-11.39),.48,.15,.56,ivory);
        if(j%4===0)beam(P(px+.25,py+.52,z-11.3),P(px+.59,py+1.4,z-11.56),.19,skin);
      }
      for(const h of [21.9,22.7])box(P(x,h,z-12.1),21.6,.16,.16,trim);
      for(let k=-10;k<=10;k+=2)box(P(x+k,21.7,z-12.1),.15,1.9,.15,wood);
    }
    // Recessed doorway (swinging batwing doors on SALOON) & warm glowing windows.
    box(P(x,18.7,z-7.15),3.4,5.2,.38,darkBay);
    if(i===1){
      for(const s of [-.8,.8])box(P(x+s,18.4,z-7.35),1.35,2.6,.22,0xa5582e);
      box(P(x,20.2,z-7.25),2.8,1.1,.2,amberLit);
    }else{
      box(P(x,18.7,z-7.22),2.8,4.7,.22,iron);
    }
    for(const j of [-9,-3,3,9]){
      // Porch post + diagonal wooden knee braces.
      box(P(x+j,18.5,z-11.6),.42,4.8,.42,wood);
      beam(P(x+j,19.6,z-11.6),P(x+j,20.7,z-10.3),.22,wood);
      if(balcony){
        box(P(x+j,23.9,z-11.62),.31,6.5,.31,trim);
        for(const k of [-1,1])beam(P(x+j,25.5,z-11.62),P(x+j+k*1.7,27,z-11.62),.26,trim);
      }
      // Upper-floor windows with shutters and warm glowing interiors on SALOON/HOTEL.
      const upperLit=balcony&&Math.abs(j)===3;
      box(P(x+j*.84,23.5,z-7.19),2.6,2.7,.32,upperLit?amberLit:windowBlue);
      box(P(x+j*.84,24.86,z-7.1),3,.35,.65,ivory);
      for(const s of [-1.55,1.55])box(P(x+j*.84+s,23.5,z-7.12),.45,2.6,.22,wood);
    }
    // Ground-floor storefront windows with warm amber glow & timber frames.
    for(const j of [-6,6]){
      box(P(x+j,18.6,z-7.15),4.8,3.6,.36,wood);
      box(P(x+j,18.6,z-7.25),4.2,3.0,.24,i%2===0||balcony?amberLit:windowBlue);
      box(P(x+j,18.6,z-7.36),.2,3.0,.14,wood);
      box(P(x+j,18.6,z-7.36),4.2,.2,.14,wood);
    }
    // Wooden barrels & hitching posts along the frontier boardwalk.
    for(const bx of [-10.2,-8.6]){
      box(P(x+bx,17.2,z-10.8),1.05,1.5,1.05,0x7a4222);
      for(const bh of [16.85,17.55])box(P(x+bx,bh,z-10.8),1.12,.14,1.12,iron);
    }
    if(i===1||i===4){
      for(const hx of [-4,4])box(P(x+hx,16.4,z-14.6),.26,2,.26,wood);
      beam(P(x-4.2,17.3,z-14.6),P(x+4.2,17.3,z-14.6),.24,wood);
    }
    if(balcony){
      beam(P(x,28,z-7.1),P(x,27.22,z-12.27),22.5,i===1?rust:0x197274,.38);
      box(P(x,27.12,z-12.32),22.5,.57,.36,trim);
    }
    const fascia=top-2.9;
    box(P(x,fascia,z-7.32),19.6,4.1,.56,wood);
    sign(P(x,fascia,z-7.68),19,3.7,PI,name,'#ffe4a0');
  }
  // The corner clock above the hotel is visible head-on in the switchback
  // and in profile on the climb. Both faces use the same instanced timbers.
  {
    const x=-93,z=773;
    box(P(x,39,z),9,21,9,0x166678);
    for(const j of [-1,1])for(const k of [-1,1])
      box(P(x+4.34*j,40,z+4.34*k),.57,19,.57,ivory);
    for(const h of [41,49]){
      box(P(x,h,z),10.4,.6,10.4,ivory);
      box(P(x,h+.6,z),11,.66,11,0x913522);
    }
    for(const side of [-1,1]){
      const dial=(a:number,r:number,d:number)=>side<0
        ? P(x-d,45+r*cos(a),z+r*sin(a)) : P(x-r*sin(a),45+r*cos(a),z-d);
      // Horizontal chords fill each clock without another material or draw call.
      for(let i=-5;i<=5;i++){
        const h=i*.54,w=Math.sqrt(9-h*h);
        const chord=(t:number)=>side<0 ? P(x-4.58,45+h,z+t) : P(x+t,45+h,z-4.58);
        beam(chord(-w),chord(w),.26,ivory,.55);
      }
      for(let i=0;i<12;i++){
        const a=i*PI/6;
        beam(dial(a,3.03,4.65),dial(a+PI/6,3.03,4.65),.38,gold);
        beam(dial(a,2.28,4.82),dial(a,2.77,4.82),.28,iron);
      }
      for(const [a,r] of [[-.96,1.84],[1.05,2.37]])
        beam(dial(a,0,4.86),dial(a,r,4.86),.48,iron);
    }
    for(let i=0;i<6;i++)
      box(P(x,50.4+i*1.12,z),10.6-i*1.7,1.14,10.6-i*1.7,i===0?0xb95428:0x74382a);
    box(P(x,58,z),.47,4,.47,gold);
    box(P(x,60,z),1.36,1.36,1.36,gold);
  }
  // Covered wagon between the road shoulder and the general store steps.
  {
    const wx=-109.5,wy=15.5,wz=754;
    box(P(wx,wy+1.75,wz),6.6,1.1,2.6,wood);
    for(const j of [-2.2,2.2])box(P(wx+j,wy+1.04,wz),.4,.45,3.1,wood);
    for(const j of [-2.2,2.2])for(const k of [-1.45,1.45]){
      const rim=(i:number)=>P(wx+j+.87*cos(i*PI/4),wy+.94+.87*sin(i*PI/4),wz+k);
      for(let i=0;i<8;i++){
        beam(rim(i),rim(i+1),.2,iron);
        if(i<4)beam(rim(i),rim(i+4),.15,wood);
      }
    }
    const bow=(i:number)=>P(wx,wy+2.3+1.7*sin(i*PI/8),wz-1.25*cos(i*PI/8));
    for(let i=0;i<8;i++)beam(bow(i),bow(i+1),6.18,ivory,.17);
    beam(P(wx+3.3,wy+1.3,wz-.4),P(wx+6.2,wy+.6,wz-.4),.18,wood);
    beam(P(wx+3.3,wy+1.3,wz+.4),P(wx+6.2,wy+.6,wz+.4),.18,wood);
  }
  function tank(x:number,z:number,y:number){
    box(P(x,y-9,z),19,18,18,0xc17a4b);
    box(P(x,y+17.7,z),14.8,.82,14.8,iron);
    for(const a of [-4,4])for(const b of [-4,4]){
      box(P(x+a,y+9,z+b),.93,20,.93,wood);
      beam(P(x+a,y,z+b),P(x-a,y+18,z+b),.47,wood);
      beam(P(x+a,y,z+b),P(x+a,y+18,z-b),.47,wood);
    }
    for(let k=0;k<24;k++){
      const p=(i:number,h:number,r=6)=>P(x+r*cos(i*PI/12),y+h,z+r*sin(i*PI/12));
      beam(p(k,18),p(k,28),1.9,k%3?0xbb6831:0xdc8544);
      for(const h of [19,23,27])beam(p(k,h,7),p(k+1,h,7),.45,iron);
      beam(p(k,28,7),P(x,y+33,z),2,0x236873);
    }
    // Water spout chute & vertical maintenance ladder.
    beam(P(x-6.2,y+21,z),P(x-10.5,y+18.5,z),.75,iron);
    for(const dx of [-.6,.6])beam(P(x+dx,y,z-7.26),P(x+dx,y+28,z-7.26),.18,iron);
    for(let r=1;r<28;r+=1.4)box(P(x,y+r,z-7.26),1.2,.14,.16,wood);
  }
  tank(-6,785,16);
  // Twin mine shafts, ore carts, corrugated iron clerestory mill, conveyor & timber headframe.
  mesa(-308,675,54,68,85);
  // Recess the mine mouths into a cut face behind the free-standing headframe.
  box(P(-268,6.4,675),77,18.8,74,0xb9764d);
  box(P(-277,25.5,675),44,26,64,0x7c4832);
  // Corrugated iron vertical siding ribs along the mill facade & sides.
  for(let z=644;z<=706;z+=3.2)box(P(-254.8,25.5,z),.65,25.5,1.4,z%6.4<3.2?0x985e43:0x5d3627);
  for(let x=-297;x<=-257;x+=4)for(const z of [642.8,707.2])box(P(x,25.5,z),1.6,25.5,.65,0x643c2c);
  // Sloped clerestory monitor roof & glowing amber industrial windows atop the mill.
  for(const side of [-1,1]){
    beam(P(-255,38.5,675+side*32),P(-277,43.5,675+side*32),2.5,0x5a4c47,1.2);
  }
  box(P(-277,40.2,675),46,3.2,66,0x6b4537);
  box(P(-277,44.2,675),28,5.4,54,0x584a45);
  for(let z=652;z<=698;z+=6)box(P(-262.8,44.4,z),.45,2.4,4.2,amberLit);
  box(P(-277,47.4,675),30,1.1,56,rust);
  // Warm clerestory, blue-grey rolling shutters and a continuous foreman's catwalk.
  for(const h of [29.5,38.4])box(P(-254,h,675),2.4,.92,66,0x304153);
  for(const z of [648,657,666,675,684,693,702]){
    box(P(-254.2,34,z),1,5.9,7.42,0x263844);
    box(P(-253.6,34.9,z),.4,2.62,6.5,0xdb8748);
    box(P(-253.32,34.9,z),.28,2.75,.42,iron);
  }
  box(P(-252.4,30,675),5.6,.78,68,iron);
  for(const h of [31.1,32.2])box(P(-249.7,h,675),.25,.24,68,0xaf794d);
  for(let z=641;z<=709;z+=4)box(P(-249.7,31,z),.24,2.45,.24,0xaf794d);
  // Twin iron smelter smokestacks rising above the ore mill.
  for(const z of [658,690]){
    box(P(-263.8,56,z),3.4,24,3.4,iron);
    for(const h of [59,64])box(P(-263.8,h,z),3.5,2.45,3.5,ivory);
    box(P(-263.8,67.5,z),4.2,1.2,4.2,rust);
  }
  // Elevated enclosed ore conveyor chute from headframe dump deck into the mill crusher.
  beam(P(-245,51.5,674),P(-268,42.5,674),4.6,0x6f4331,4.2);
  beam(P(-245,53.8,674),P(-268,44.8,674),5.2,rust,.65);
  for(const t of [.25,.5,.75]){
    const cx=-245-23*t,cy=51.5-9*t;
    for(const dz of [-2.4,2.4])beam(P(cx,15.6,674+dz),P(cx,cy-1.8,674+dz),.62,wood);
  }
  // Timber ore storage bins & loading hopper beneath the headframe.
  for(const x of [-251,-241])for(const z of [669,679])box(P(x,19.5,z),1.2,8.2,1.2,iron);
  box(P(-246,28,674),11,10,12,wood);
  for(const h of [24.5,28,31.5])box(P(-246,h,674),11.6,.45,12.6,iron);
  beam(P(-240.5,24.5,674),P(-236.5,20.5,674),3.6,iron,.6);
  // Rocky copper-ochre tailings mounds flanking the mine yard (clear of road at x=-212).
  for(const [tx,tz,tw,th,td,c] of [
    [-252,636,24,9,18,0x8f563d],[-244,638,14,5.5,12,0xa86848],
    [-252,714,24,10,18,0x84513b],[-244,710.5,14,6,12,0x9e6346],
  ])box(P(tx,5+th/2,tz),tw,th+20,td,c);
  for(const z of [656,692]){
    box(P(-250,21,z),9,13,14,0x1d1417);
    for(const j of [-1,1])box(P(-250,21,z+j*7.7),10,13,1.4,wood);
    box(P(-250,28,z),10,1.25,16,wood);
    for(const j of [-8,8])box(P(-244,20,z+j),2,16,2,wood);
    box(P(-244,28,z),2,2,20,wood);
    for(const j of [-1,1]){
      beam(P(-245,15.85,z+j),P(-231,15.85,z+j),.27,iron);
      beam(P(-242.8,23.3,z+j*7.9),P(-242.8,27.1,z+j*4.1),.86,0x9a5232);
      box(P(-242.88,24.4,z+j*6),.92,1.44,.78,warmGlow);
    }
    box(P(-242.65,28,z),.86,1,19,0x8e4526);
    box(P(-235,18.48,z),5,3.3,3.8,0xd96a22);
    for(const h of [17.1,19.95])box(P(-235,h,z),5.4,.42,4.1,iron);
    box(P(-235,20.18,z),4.34,.92,3.06,0x493e39);
    for(const j of [-1,1])box(P(-235+j*1.5,16.4,z),1,1,4,iron);
  }
  for(const j of [-1,1]){
    for(const k of [-1,1])beam(P(-245+9*j,9,674+k*8),P(-245+4*j,58,674+4*k),1.5,wood);
    const leg=(y:number,k:number)=>P(-245+j*(9-5*(y-9)/49),y,674+k*(8-4*(y-9)/49));
    for(let i=0;i<4;i++){
      const y=15+i*10;
      for(const k of [-1,1])beam(leg(y,k),leg(y+10,-k),.77,0x995532);
      beam(leg(y,1),leg(y,-1),1.13,iron);
    }
  }
  box(P(-245,57,674),14,6,14,0x803725);
  for(const j of [-1,1]){
    box(P(-245,57,674+j*7),10,3.3,.56,warmGlow);
    beam(P(-240,48,674+j*4.8),P(-237.3,55,674+j*11.9),.68,iron);
  }
  box(P(-245,61,674),17,2,17,rust);
  // A large winding sheave gives the headframe a readable silhouette on
  // the downhill approach. Its two cable runs lead into the winding house.
  const wheel=(i:number,x:number,r=7.5)=>P(x,70+r*sin(PI*i/12),674+r*cos(PI*i/12));
  for(const x of [-247,-243]){
    for(let i=0;i<24;i++)beam(wheel(i,x),wheel(i+1,x),.84,iron);
    for(const j of [-1,1])beam(P(x,61,674+j*6),P(x,70,674),1.08,wood);
    beam(P(x,77.6,674),P(-272,39,674),.32,iron);
  }
  for(let i=0;i<12;i++){
    beam(P(-243,70,674),wheel(2*i,-243),.51,gold);
    beam(wheel(2*i,-243),wheel(2*i,-247),.42,rust);
  }
  box(P(-245,70,674),7.3,2.4,2.4,red);
  box(P(-236.9,56,674),.85,5.5,26.7,iron);
  for(const h of [52.86,59.14])box(P(-236.9,h,674),1.46,.8,28.2,0xb16733);
  sign(P(-236,56,674),26,5,PI/2,'COPPER MINE','#ffcd63');
  flush();
  // Switchyard. Three sagging conductors follow the canyon rim.
  const towers=[[450,90,70],[477,185,64],[470,305,64],[405,420,72],[391,522,53]];
  for(const [i,[x,z,y]] of towers.entries()){
    const foot=(h:number,j:number,k:number)=>P(x+j*(6-.1*h),y+h,z+k*(6-.1*h));
    for(const j of [-1,1])for(const k of [-1,1]){
      beam(foot(0,j,k).setY(0),foot(0,j,k),1.42,iron);
      beam(foot(0,j,k),foot(46,j,k),.74,iron);
      for(let h=0;h<42;h+=7){
        beam(foot(h,j,k),foot(h+7,-j,k),.39,iron);
        beam(foot(h,j,k),foot(h+7,j,-k),.39,iron);
      }
    }
    for(const h of [34,43]){
      box(P(x,y+h,z),29,.76,1,iron);
      for(const j of [-1,1])beam(P(x,y+h+3,z),P(x+14*j,y+h,z),.46,iron);
    }
    for(const shift of [-13,0,13]){
      const h=shift?31:41;
      box(P(x+shift,y+h+1,z),.98,3,.98,0x588496);
      if(!i)continue;
      const [a,b,c]=towers[i-1];
      const cable=(t:number)=>P(a+(x-a)*t+shift,c+(y-c)*t+h-32*t*(1-t),b+(z-b)*t);
      for(let j=0;j<10;j++)beam(cable(j/10),cable((j+1)/10),.17,iron);
    }
  }
  // Art-Deco Hoover-Dam-inspired Intake Towers dressing along the reservoir crest.
  for(const s of [1100,1150,1200,1250,1300,1350]){
    const p=W(s,-23).setY(76);
    // Weathered dark waterline concrete plinth & mineral tide line at lake level (y=71).
    box(P(p.x,71.5,p.z),9.4,2.4,9.4,0x6b6357);
    box(P(p.x,71.35,p.z),9.6,.35,9.6,0x9b9282);
    box(P(p.x,72.85,p.z),8.9,.45,8.9,concreteDark);
    // Stepped Art-Deco corner piers with outer vertical fluting fins.
    for(const dx of [-1,1])for(const dz of [-1,1]){
      box(P(p.x+dx*3.95,77.2,p.z+dz*3.95),1.35,9.6,1.35,0xe6d8be);
      box(P(p.x+dx*4.32,77.1,p.z+dz*4.32),.48,9.2,.48,ivory);
    }
    // Vertical Art-Deco concrete pilasters/flutes & recessed metallic intake grilles on all 4 faces.
    for(const side of [-1,1]){
      for(const u of [-2.35,-1.25,1.25,2.35]){
        box(P(p.x+side*4.12,76.7,p.z+u),.48,8.8,.48,0xe4d6bc);
        box(P(p.x+u,76.7,p.z+side*3.68),.48,8.8,.48,0xe4d6bc);
      }
      // Recessed metallic intake louvers + trash-rack bar + amber telemetry slit (X-faces).
      box(P(p.x+side*4.16,76.6,p.z),.24,7.6,2.05,darkBay);
      box(P(p.x+side*4.24,76.6,p.z),.14,7.4,.18,chrome);
      box(P(p.x+side*4.22,80.1,p.z),.16,.38,1.75,amberLit);
      for(let ly=73.4;ly<=79.4;ly+=1.15)box(P(p.x+side*4.24,ly,p.z),.18,.22,1.9,0x5c6a74);
      // Recessed metallic intake louvers + trash-rack bar + amber telemetry slit (Z-faces).
      box(P(p.x,76.6,p.z+side*3.72),2.25,7.6,.26,darkBay);
      box(P(p.x,76.6,p.z+side*3.82),.18,7.4,.14,chrome);
      box(P(p.x,80.1,p.z+side*3.80),1.9,.38,.16,amberLit);
      for(let ly=73.4;ly<=79.4;ly+=1.15)box(P(p.x,ly,p.z+side*3.82),2.1,.22,.18,0x5c6a74);
    }
    // Horizontal concrete formwork shadow bands & sunlit pour ledges.
    for(const hy of [74.2,76.4,78.6,80.4]){
      box(P(p.x,hy,p.z),8.48,.18,7.64,0x7a7163);
      box(P(p.x,hy+.14,p.z),8.56,.12,7.72,0xeee2ca);
    }
    // Cantilevered Art-Deco observation walkway with crisp railings & corner lantern sconces.
    box(P(p.x,81.25,p.z),9.9,.42,9.9,concrete);
    box(P(p.x,80.98,p.z),9.6,.18,9.6,concreteDark);
    for(const side of [-1,1]){
      box(P(p.x+side*4.78,82.0,p.z),.14,.14,9.6,iron);
      box(P(p.x+side*4.78,82.55,p.z),.16,.14,9.6,chrome);
      box(P(p.x,82.0,p.z+side*4.78),9.6,.14,.14,iron);
      box(P(p.x,82.55,p.z+side*4.78),9.6,.14,.16,chrome);
      for(const u of [-4.75,-2.35,0,2.35,4.75]){
        box(P(p.x+side*4.78,81.95,p.z+u),.14,1.25,.14,iron);
        box(P(p.x+u,81.95,p.z+side*4.78),.14,1.25,.14,iron);
      }
    }
    for(const dx of [-4.75,4.75])for(const dz of [-4.75,4.75]){
      box(P(p.x+dx,82.82,p.z+dz),.38,.45,.38,warmGlow);
    }
    // Art-Deco stepped lantern crown & glowing vertical slit windows.
    box(P(p.x,83.95,p.z),4.2,1.15,4.2,iron);
    for(const side of [-1,1]){
      box(P(p.x+side*2.14,83.95,p.z),.12,.85,1.8,warmGlow);
      box(P(p.x,83.95,p.z+side*2.14),1.8,.85,.12,warmGlow);
    }
    box(P(p.x,85.12,p.z),4.8,.32,4.8,gold);
  }
  // Monumental Art-Deco Hoover-Dam-inspired Hydroelectric Powerhouse & Switchyard.
  box(P(489,38,108),70,75,79,0xb8a28a);
  // Horizontal concrete formwork shadow bands & structural buttresses on the dam foundation base.
  for(const fy of [62,67,72]){
    box(P(489,fy,108),70.6,.55,79.6,0x8a7c6b);
    box(P(489,fy+.42,108),70.9,.32,79.9,0xd5c4aa);
  }
  for(let bx=462;bx<=514;bx+=13){
    beam(P(bx,75,68.2),P(bx,22,64.2),2.8,0xa6947e,2.8);
  }
  // External heavy steel penstock / conduit pipes descending into the powerhouse substructure.
  for(let px=466;px<=498;px+=8){
    beam(P(px,76.8,79.8),P(px,52,67.5),2.1,iron,2.1);
    for(const t of [.2,.5,.8]){
      const py=76.8+(52-76.8)*t,pz=79.8+(67.5-79.8)*t;
      box(P(px,py,pz),2.65,.65,2.65,0x64727c);
      box(P(px,py-1.3,pz),3.0,1.4,2.4,concreteDark);
    }
  }
  // Concrete plinth base, warm-toned main turbine hall, and stepped Art-Deco attic crown.
  box(P(482,76.6,92),45,2.4,25,0x8c7f6d);
  box(P(482,84.5,92),43,15.5,23,0xc5b398);
  box(P(482,92.8,92),44.2,1.2,24.2,0x194566);
  box(P(482,93.55,92),44.6,.35,24.6,gold);
  box(P(482,94.0,92),44.8,.55,24.8,ivory);
  box(P(482,95.8,92),31,3.8,17.4,0xe5d6ba);
  box(P(482,97.9,92),32,.6,18.4,rust);
  // Stepped Art-Deco corner parapet piers & vertical fluted concrete pilasters/buttresses.
  for(const x of [460.5,503.5])for(const z of [80.5,103.5]){
    box(P(x,86.5,z),3.4,20.5,3.4,0xeadbc0);
    box(P(x+(x<482?-1.4:1.4),85.5,z+(z<92?-1.4:1.4)),1.1,18.5,1.1,ivory);
    box(P(x,97.2,z),3.8,.9,3.8,iron);
    box(P(x,97.8,z),2.6,.5,2.6,gold);
  }
  for(let x=465;x<=499;x+=5.6){
    for(const z of [80.1,103.9]){
      box(P(x,85.2,z),1.65,17.4,1.75,0xeadbc0);
      box(P(x,85.0,z+(z<92?-.85:.85)),.65,16.4,.55,ivory);
      box(P(x,94.0,z),1.9,.65,2.0,iron);
    }
    // Tall glowing amber & steel-mullioned turbine-hall windows (replacing flat black stripes).
    if(x<498){
      for(const z of [80.4,103.6]){
        const out=z<92?-.28:.28;
        box(P(x+2.8,84.8,z),3.8,11.4,.52,0xa4947d);
        box(P(x+2.8,84.6,z+out*.3),3.4,10.8,.36,darkBay);
        box(P(x+2.8,86.1,z+out*.6),3.0,6.6,.22,0xd6963e);
        box(P(x+2.8,81.1,z+out*.6),3.0,3.2,.22,warmGlow);
        // Crisp vertical & horizontal steel window mullions + concrete sill & lintel.
        box(P(x+2.8,84.6,z+out),.22,10.6,.22,0x54626e);
        for(const wy of [81.6,83.8,86.0,88.2])box(P(x+2.8,wy,z+out),3.3,.24,.22,0x54626e);
        box(P(x+2.8,79.1,z+out*1.1),3.9,.45,.65,concreteDark);
        box(P(x+2.8,90.3,z+out*1.1),3.9,.52,.65,ivory);
      }
    }
  }
  // East & West end pilasters, glowing mullioned turbine windows, and crisp RIDGE POWER signage.
  for(const z of [85.5,92,98.5]){
    for(const x of [460.1,503.9]){
      box(P(x,85.2,z),1.65,17.4,1.65,0xeadbc0);
      box(P(x+(x<482?-.75:.75),85.0,z),.55,16.2,.65,ivory);
    }
  }
  for(const [ex,out] of [[460.3,-.28],[503.7,.28]] as const){
    for(const z of [88.7,95.3]){
      box(P(ex,84.4,z),.46,10.2,4.4,darkBay);
      box(P(ex+out*.6,85.8,z),.24,6.0,3.9,0xd6963e);
      box(P(ex+out*.6,81.2,z),.24,3.0,3.9,warmGlow);
      box(P(ex+out,84.4,z),.22,10.0,.22,0x54626e);
      for(const wy of [81.8,84.2,86.6,88.8])box(P(ex+out,wy,z),.22,.24,4.2,0x54626e);
      box(P(ex+out*1.1,79.2,z),.65,.45,4.6,concreteDark);
      box(P(ex+out*1.1,89.7,z),.65,.52,4.6,ivory);
    }
  }
  // Bold RIDGE POWER signage on north, south, east, and west faces so it reads from every approach.
  for(const [sx,sy,sz,w,h,ang] of [
    [482,95.8,83.1,24,3.6,PI],[482,95.8,100.9,24,3.6,0],
    [505.18,91.0,92,21,5,PI/2],[458.82,91.0,92,21,5,-PI/2],
  ] as const){
    sign(P(sx,sy,sz),w,h,ang,'RIDGE POWER','#6df8ff');
  }
  // Heavy rooftop gantry crane bridge + hoist trolley + twin turbine exhaust vent stacks.
  for(const z of [84.5,99.5]){
    beam(P(469,97.5,z),P(469,102.5,z),.7,iron);
    beam(P(495,97.5,z),P(495,102.5,z),.7,iron);
  }
  beam(P(469,102.5,84.5),P(469,102.5,99.5),.9,gold,1.1);
  beam(P(495,102.5,84.5),P(495,102.5,99.5),.9,gold,1.1);
  beam(P(469,102.2,92),P(495,102.2,92),1.4,rust,1.2);
  box(P(480,101.2,92),3.4,2.2,3.4,gold);
  for(const x of [465,499]){
    box(P(x,96.5,92),2.8,6.5,2.8,iron);
    box(P(x,99.9,92),3.4,.7,3.4,rust);
  }
  // High-voltage substation: concrete pads, detailed transformers, insulator bushings,
  // busbar gantry frames, perimeter fence, and strung catenary cables to pylon 0.
  box(P(493,75.8,127),54,.6,38,concreteDark);
  for(let x=471;x<519;x+=12)for(let z=115;z<145;z+=12){
    box(P(x,76.4,z),9.5,.7,9.5,concrete);
    box(P(x,79.8,z),6.8,6.4,6.8,0x496b7a);
    // Side cooling radiator fins & top cylindrical oil conservator tank.
    for(const s of [-3.6,3.6])for(let f=-2.4;f<=2.4;f+=1.2)box(P(x+s,79.6,z+f),.45,4.6,.35,0x37525e);
    beam(P(x-2.6,84.2,z-1.8),P(x+2.6,84.2,z-1.8),1.6,0x5f8290,1.6);
    for(const dx of [-2,0,2]){
      box(P(x+dx,86,z),.65,6.4,.65,iron);
      for(let i=0;i<6;i++)box(P(x+dx,83.6+i*.8,z),1.45,.36,1.45,i%2?ivory:turquoise);
    }
    beam(P(x-2.4,89.4,z),P(x+2.4,89.4,z),.38,iron);
  }
  // Steel A-frame substation busbar gantry spanning the west side of the switchyard.
  for(const z of [112,127,142]){
    beam(P(467,76,z),P(469,93,z),.58,iron);
    beam(P(471,76,z),P(469,93,z),.58,iron);
  }
  beam(P(469,92.5,112),P(469,92.5,142),.75,iron,.75);
  // Strung catenary cables connecting the substation busbar gantry to transmission pylon 0.
  const pylon0=towers[0];
  for(const [idx,shift] of ([-13,0,13] as const).entries()){
    const startPt=P(469,92.5,115+idx*12);
    const endPt=P(pylon0[0]+shift,pylon0[2]+(shift?31:41),pylon0[1]);
    for(let j=0;j<10;j++){
      const t0=j/10,t1=(j+1)/10;
      const p0=startPt.clone().lerp(endPt,t0);p0.y-=7*t0*(1-t0);
      const p1=startPt.clone().lerp(endPt,t1);p1.y-=7*t1*(1-t1);
      beam(p0,p1,.16,iron);
    }
  }
  // Switchyard safety perimeter posts.
  for(let x=466;x<=520;x+=9)box(P(x,78.2,146),.22,4.4,.22,iron);
  for(let z=110;z<=146;z+=9)box(P(520,78.2,z),.22,4.4,.22,iron);
  flush();
  // Single eroded spires with continuous sides and a flat summit.
  for(const [x,z,h,r] of [[219,540,147,21],[226,497,127,14],[-212,349,237,16],
    [-194,368,211,12],[367,-40,138,25],[394,-27,120,12]]){
    mesa(x,z,r,r,h);
  }
  // Batch the curved bodywork, wheels and canvas of all six terraces.
  const vertices:number[]=[],tints:number[]=[];
  function panel(a:V,b:V,c:V,d:V,color:number){
    const tint=new T.Color(color);
    for(const p of c.equals(d)?[a,b,c]:[a,b,c,a,c,d]){
      vertices.push(p.x,p.y,p.z);tints.push(tint.r,tint.g,tint.b);
    }
  }
  const fires:V[]=[];
  const cloth=new T.PlaneGeometry(6,3.25,10,1).translate(3,0,0);
  const stripes=texture(256,128,c=>{
    for(let k=0;k<13;k++){c.fillStyle=k%2?'#fff4df':'#dc201e';c.fillRect(0,k*128/13,256,11)}
    c.fillStyle='#183578';c.fillRect(0,0,110,69);c.fillStyle='#fff';
    for(let i=0;i<9;i++)for(let j=0;j<5;j++)c.fillRect(6+i*12,5+j*13,4,4);
  });
  const fabric=new T.MeshLambertMaterial({map:stripes,side:T.DoubleSide});
  // The camping ledges are built in road coordinates for each bend.
  for(const [side,s] of camps){
    const centre=W(s,side*34,-1);
    const loc=(along:number,across:number,h:number)=>W(s+along,side*across).setY(centre.y+h);
    // Keep the vehicle rigid even when the terrace curves underneath it.
    const style=camps.findIndex(pair=>pair[1]===s);
    const colors=[0xe63216,0x049ab3,0xf3a318,0x2770ac,0x168e72,0xd34935];
    for(const [slot,at] of [-19,3].entries()){
      const model=(style+slot)%3, silver=model===0, van=model===2;
      const paint=colors[(style+slot*3)%6],body=silver?0xc0cdda:ivory;
      const length=van?4.1:5.85, width=van?1.85:2.24, top=van?4.35:5.34;
      const origin=loc(at,32+(style+2*slot)%4,0);
      const along=loc(at+1,33,0).sub(loc(at-1,33,0)).normalize();
      const out=P(-along.z,0,along.x);
      if(out.dot(loc(at,36,0).sub(origin))<0)out.negate();
      const pt=(u:number,v:number,h:number)=>origin.clone().addScaledVector(along,u).addScaledVector(out,v).setY(origin.y+h);
      const bar=(a:number,b:number,v:number,h:number,w:number,d:number,c:number)=>beam(pt(a,v,h),pt(b,v,h),w,c,d);
      // Rolled roof and sill with bevelled end caps. Bright edge bands
      // give the aluminium skin a sky reflection from the racing line.
      const arc=(u:number,k:number)=>{
        const mid=(top+1.24)/2;
        return [[-width+.32,1.24],[-width,1.62],[-width,top-.81],
          [-width+.19,top-.36],[-width+.65,top],[width-.65,top],
          [width-.19,top-.36],[width,top-.81],[width,1.62],[width-.32,1.24]]
          .map(([v,h])=>pt(u,v*k,mid+(h-mid)*k));
      };
      const radius=silver?1.05:.46;
      const rings=[arc(-length,.72),arc(-length+radius*.3,.92),arc(-length+radius,1),
        arc(length-radius,1),arc(length-radius*.3,.92),arc(length,.72)];
      const skin=[iron,body,silver?0x7995ad:chrome,0xfffdf2,body,chrome,body,body,iron,darkBay];
      rings.forEach((ring,i)=>{
        ring.forEach((a,j)=>{
          const next=(j+1)%ring.length,b=ring[next];
          if(i)panel(a,b,rings[i-1][next],rings[i-1][j],skin[j]);
          if((i===0||i===5)&&j>0&&j<ring.length-1)panel(a,b,ring[0],ring[0],body);
        });
      });
      bar(-length+.28,length-.28,0,1.24,width*1.92,.43,darkBay);
      for(const sign of [-1,1]){
        const v=sign*width;
        bar(-length+.36,length-.36,v,2.26,.09,.5,paint);
        bar(-length+.4,length-.4,v,1.82,.085,.12,silver?ivory:gold);
        const axle=silver?1.07:length*.63;
        for(const u of [-axle,axle]){
          // Tubular wheel arches, rubber sidewalls and stepped hubcaps.
          // A 14-sided wheel rests on a flat chord between two vertices.
          const hubHeight=.86*cos(PI/14);
          for(let k=0;k<14;k++){
            const wheel=(i:number,r:number,offset:number)=>pt(u+r*cos(i*PI/7),v+sign*offset,hubHeight+r*sin(i*PI/7));
            for(const [r1,r2,depth,c] of [[.86,.5,.09,darkBay],[.5,.32,.12,chrome],[.32,0,.14,iron]]){
              panel(wheel(k,r1,depth),wheel(k+1,r1,depth),wheel(k+1,r2,depth),wheel(k,r2,depth),c);
              panel(wheel(k,r1,depth),wheel(k+1,r1,depth),wheel(k+1,r1,-.32),wheel(k,r1,-.32),c);
            }
            if(k<7)panel(wheel(k,.91,.18),wheel(k+1,.91,.18),wheel(k+1,1.06,.18),wheel(k,1.06,.18),chrome);
          }
        }
        for(const f of [-.58,-.12,.56]){
          const u=f*length,w=length*.17;
          bar(u-w,u+w,v,top-1.55,.15,1.54,iron);
          bar(u-w+.1,u+w-.1,v,top-1.55,.19,1.28,0x163549);
          bar(u-w+.1,u+w-.1,v,top-1.92,.21,.27,0x458aa2);
        }
      }
      // Drop a contact patch under the chassis and each axle.
      panel(pt(-length+.16,-width,.04),pt(length-.16,-width,.04),
        pt(length-.16,width,.04),pt(-length+.16,width,.04),0x865039);
      const door=length*.22;
      bar(door-.62,door+.62,-width-.12,2.64,.12,3.14,iron);
      bar(door-.54,door+.54,-width-.18,2.64,.1,2.96,ivory);
      bar(door-.38,door+.38,-width-.25,3.53,.09,.83,windowBlue);
      bar(door+.18,door+.46,-width-.26,2.66,.08,.12,iron);
      for(let j=0;j<2;j++)bar(door-.74,door+.74,-width-.42-j*.49,.76-j*.38,.5,.32,chrome);
      for(const d of [-1,1]){
        const end=length*d;
        beam(pt(end,-width*.78,top-1.65),pt(end,width*.78,top-1.65),.21,windowBlue,1.18);
        beam(pt(end,-width*.94,1.21),pt(end,width*.94,1.21),.35,chrome,.32);
        for(const v of [-1.04,1.04])beam(pt(end,v-.22,1.82),pt(end,v+.22,1.82),.27,d===1?warmGlow:red,.29);
      }
      bar(-2,-.4,0,top+.24,1.42,.53,chrome);
      bar(-1.93,-.47,-.72,top+.22,.08,.22,iron);
      if(!silver){
        bar(length-.21,length+.14,0,2.48,2.04,.64,darkBay);
        for(let k=0;k<3;k++)bar(length+.1,length+.21,0,2.28+k*.2,1.88,.06,chrome);
      }
      const span=length-.98;
      for(let j=0;j<10;j++){
        const u=span*(j/5-1),next=u+span/5,c=j%2?paint:ivory;
        panel(pt(u,-width,top-.28),pt(next,-width,top-.28),pt(next,-6.7,3.23),pt(u,-6.7,3.23),c);
        bar(u,next,-6.7,3.02,.12,.43,c);
      }
      for(const u of [-span,span]){
        beam(pt(u,-6.7,0),pt(u,-6.7,3.27),.12,iron);
        beam(pt(u,-6.7,3.24),pt(u,-width,top-.28),.1,chrome);
      }
      // Folding chairs face the track from beneath the striped valance.
      for(const u of [-2,-.8]){
        bar(u-.42,u+.42,-5,.72,.83,.12,paint);
        bar(u-.42,u+.42,-4.61,1.15,.12,.82,paint);
        for(const d of [-.38,.38]){
          beam(pt(u+d,-5.4,0),pt(u+d,-4.6,.77),.08,chrome);
          beam(pt(u+d,-4.6,0),pt(u+d,-5.4,.77),.08,chrome);
        }
      }
      if(!silver&&!van)for(const u of [1,2.2]){
        bar(u-.24,u+.24,0,top+.48,.42,.96,windowBlue);
        bar(u-.3,u+.3,0,top+1.27,.5,.78,paint);
        bar(u-.22,u+.22,0,top+1.89,.45,.46,0xffbc88);
        beam(pt(u,0,top+1.5),pt(u+.46,-.37,top+2.36),.18,paint);
      }
    }
    const bay=loc(style%2?9:12,42,0),axis=loc(13,42,0).sub(loc(12,42,0));
    parkedCar(bay.x,bay.y,bay.z,Math.atan2(-axis.z,axis.x)+style*.19,colors[style],ivory,true);
    for(let k=-29;k<29;k+=2)
      panel(loc(k,36.7,.018),loc(k+2,36.7,.018),loc(k+2,38.7,.018),loc(k,38.7,.018),0xbd895a);
    // Tents.
    for(const at of [16,24])for(const j of [-1,1])
      beam(loc(at+j*3.2,28,0),loc(at,28,4.5),6,at===16?red:gold,.38);
    // Warm glowing campfires ringed with canyon stones & firewood logs.
    for(const [ca,cb] of [[-7,33],[19,36]]){
      for(let k=0;k<8;k++){
        const ang=k*PI/4;
        box(loc(ca+1.25*cos(ang),cb+1.25*sin(ang),.21),.55,.45,.55,k%2?0x6e4738:0x8c5942);
      }
      beam(loc(ca-.8,cb-.5,.11),loc(ca+.8,cb+.5,.11),.24,wood);
      beam(loc(ca-.8,cb+.5,.31),loc(ca+.8,cb-.5,.31),.24,wood);
      box(loc(ca,cb,.25),1.15,.5,1.15,0xff4810);
      box(loc(ca,cb,.85),.78,.95,.78,0xff9618);
      box(loc(ca,cb,1.35),.42,.75,.42,0xffe45c);
    }
    // Rustic wooden picnic tables with benches & camp coolers.
    for(const [ta,tb] of [[-11,28],[11,25.5],[24,35]]){
      beam(loc(ta-1.8,tb,1.15),loc(ta+1.8,tb,1.15),1.25,0xa86438,.18);
      for(const s of [-1.05,1.05])beam(loc(ta-1.7,tb+s,.62),loc(ta+1.7,tb+s,.62),.45,wood,.14);
      for(const da of [-1.2,1.2]){
        for(const s of [-.8,.8])beam(loc(ta+da,tb+s,0),loc(ta+da,tb,1.12),.16,wood);
        beam(loc(ta+da,tb-1.24,.49),loc(ta+da,tb+1.24,.49),.18,wood,.16);
      }
      box(loc(ta+.5,tb,1.55),.9,.62,.58,ta<0?red:turquoise);
      box(loc(ta+.5,tb,1.9),.94,.14,.62,ivory);
    }
    // Pop-up shade canopy gazebo behind the campfire.
    {
      const ga=-9,gb=40;
      for(const da of [-2.4,2.4])for(const db of [-2.4,2.4])beam(loc(ga+da,gb+db,0),loc(ga+da,gb+db,3.2),.14,iron);
      for(const da of [-2.4,2.4])beam(loc(ga+da,gb-2.4,3.2),loc(ga+da,gb+2.4,3.2),2.5,turquoise,.16);
      beam(loc(ga-2.4,gb,3.2),loc(ga,gb,4.1),4.8,ivory,.18);
      beam(loc(ga+2.4,gb,3.2),loc(ga,gb,4.1),4.8,turquoise,.18);
    }
    const flag=loc(-8,26,0);
    beam(flag,loc(-8,26,13),.22,iron);
    const pennant=new T.Mesh(cloth,fabric);
    pennant.position.copy(loc(-8,26,11.375));
    const wind=loc(-2,26,0).sub(flag);
    pennant.rotation.y=Math.atan2(-wind.z,wind.x);
    root.add(pennant);
    fires.push(loc(-7,33,1.5));
    for(let i=0;i<86;i++){
      const a=random()*53-26,b=19+random()*4,h=1.2+random()*.45;
      const c=[ivory,red,windowBlue,gold,turquoise][i%5];
      beam(loc(a,b,0),loc(a,b,h),.58,c);
      box(loc(a,b,h+.21),.48,.49,.48,i%2?0xcf8453:0xffbe82);
      if(i%4===0)beam(loc(a,b,h-.34),loc(a+.46,b-.4,h+.55),.23,c);
    }
  }
  flush();

  const campers=new T.BufferGeometry();
  campers.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  campers.setAttribute('color',new T.Float32BufferAttribute(tints,3));
  campers.computeVertexNormals();
  const fleet=new T.Mesh(campers,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  fleet.name='Rim campsites';root.add(fleet);
  const wisps=kit.plume(fires.length*6,0xffedd8,.19);root.add(wisps);

  // The switchyard's wind farm comes into view above the crest. All three
  // rotors share a single swept, tapered blade mesh with red safety tips.
  const bladeXYZ:number[]=[],bladeRGB:number[]=[],indices:number[]=[];
  for(let i=0;i<3;i++){
    const a=i*2*PI/3;
    const sections=[[2,-1.2,1.2],[10,-4.6,2.2],[32,-2,2.6],[39,-.9,2.7],[47,1.5,3]];
    for(let j=1;j<sections.length;j++){
      const n=bladeXYZ.length/3;
      for(const [r,l,h] of [sections[j-1],sections[j]]){
        for(const [x,z] of [[l,0],[l*.34+h*.66,1.05],[h,-.38],[l*.34+h*.66,-.85]]){
          bladeXYZ.push(x*cos(a)-r*sin(a),r*cos(a)+x*sin(a),z);
          const tint=new T.Color(j===4?0xf23321:0xfff7dc);
          bladeRGB.push(tint.r,tint.g,tint.b);
        }
      }
      for(let k=0;k<4;k++){
        const v=n+k,w=n+(k+1)%4;
        indices.push(v,v+4,w,w,v+4,w+4);
      }
      if(j===4)indices.push(n+4,n+5,n+6,n+4,n+6,n+7);
    }
  }
  const blades=new T.BufferGeometry();
  blades.setAttribute('position',new T.Float32BufferAttribute(bladeXYZ,3));
  blades.setAttribute('color',new T.Float32BufferAttribute(bladeRGB,3));
  blades.setIndex(indices);blades.computeVertexNormals();
  const enamel=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const turbines=[[172,273,217],[280,268,173],[388,279,128]].map(([x,y,z])=>{
    // Substantial octagonal stepped concrete foundation pad & access transformer cabinet.
    box(P(x,3.2,z),19,6.4,19,concreteDark);
    beam(P(x-9.5,3.2,z-9.5),P(x+9.5,3.2,z+9.5),19,concreteDark,6.4);
    box(P(x,9.6,z),14.5,6.6,14.5,concrete);
    beam(P(x-7.2,9.6,z-7.2),P(x+7.2,9.6,z+7.2),14.5,concrete,6.6);
    box(P(x,13.6,z),10.6,1.6,10.6,iron);
    // Steel maintenance access door & base switchgear cabinet on the foundation pad.
    box(P(x,16.4,z+4.25),2.2,4.4,.45,iron);
    box(P(x,18.75,z+4.3),2.5,.36,.52,red);
    box(P(x+6.6,8.4,z+5.2),4.2,4.4,3.6,0x5c6b74);
    box(P(x+6.6,10.7,z+5.2),4.5,.34,3.9,ivory);
    box(P(x+6.6,8.4,z+7.05),3.2,.42,.16,gold);
    // Embed the lower mast in the foundation. Add section flange collars & red aviation bands
    // so the turbine towers read cleanly apart from the viaduct piers.
    for(let j=0;j<4;j++){
      const w=8-j*1.4;
      box(P(x,y*(j+.5)/4,z),w,y/4+.1,w,0xf4f2db);
      if(j>0)box(P(x,y*j/4,z),w+1.1,1.3,w+1.1,0xc9c6b4);
    }
    box(P(x,y*.58,z),5.8,6.5,5.8,red);
    box(P(x,y*.76,z),4.6,5.5,4.6,red);
    box(P(x,y,z),7.1,6.8,15,0xfff8da);
    box(P(x,y+4.0,z-2.2),5.4,1.5,8.2,0x5e6972);
    box(P(x,y+4.9,z-6.2),.8,.8,.8,red);
    box(P(x,y,z-7),7.2,6.9,2.2,red);
    box(P(x,y,z+9.3),5.6,5.6,7,ivory);
    box(P(x,y,z+12.8),4,4,1.7,red);
    const rotor=new T.Mesh(blades,enamel);
    rotor.name='Ridge turbine rotor';
    rotor.position.set(x,y,z+10);root.add(rotor);
    return rotor;
  });
  flush();

  const moveOre=buildOreway(kit);
  const birds=Array.from({length:12},(_,i)=>{
    const bird=new T.Group();root.add(bird);
    box(P(0,0,0),.72,.55,2.6,iron);
    for(const j of [-1,1]){
      beam(P(0,0,0),P(j*2,.6,-.42),.95,0x291e1a,.28);
      beam(P(j*2,.6,-.42),P(j*3.7,.4,.1),.77,iron,.21);
    }
    flush(bird);
    return {bird,i};
  });
  // Sunlit whitewater spray plumes grounded in the waterfall plunge pool (x=50..68, y=2..12).
  const mist=kit.plume(110,0xf5faff,.28);
  root.add(mist);
  const plumes=Array.from({length:mist.count},(_,i)=>W(1152+i*1.54,50+(i%7)*3).setY(1.8+(i%5)*1.7));
  const weeds=[248,555,813,2470,2640,3675,3880].map((s,i)=>{
    const p=W(s,(i%2?-1:1)*18.3,.16);
    const g=new T.Group();root.add(g);
    for(let k=0;k<18;k++){
      const a=random()*PI*2,b=random()*PI;
      const v=P(cos(a)*sin(b),cos(b),sin(a)*sin(b)).multiplyScalar(.88);
      beam(v,v.clone().multiplyScalar(-.81),.084,k%2?wood:0xe5b358);
    }
    flush(g);g.position.copy(p);
    return {g,p,f:track.sampleAt(s)};
  });
  const matrix=new T.Matrix4();
  return (time:number,lap:number)=>{
    timing.update(lap);
    wave(time);
    const edge=cloth.attributes.position;
    for(let i=0;i<edge.count;i++){
      const x=edge.getX(i);
      edge.setZ(i,x*.12*sin(1.5*x-5*time+edge.getY(i)*.18));
    }
    edge.needsUpdate=true;
    for(let i=0;i<wisps.count;i++){
      const p=fires[i%fires.length],f=(time*.38+i*.173)%1,r=.22+f*.94;
      matrix.makeScale(r,r,r).setPosition(p.x+f*f*3,p.y+f*6,p.z+f*sin(time+i));
      wisps.setMatrixAt(i,matrix);
    }
    wisps.instanceMatrix.needsUpdate=true;
    turbines.forEach((rotor,i)=>rotor.rotation.z=i*.78-time*(.92+.055*i));
    moveOre(time);
    birds.forEach(({bird,i})=>{
      const a=time*.24+i*1.7,r=30+i*3;
      bird.position.set((i<6?478:-121)+r*cos(a),136+i*5+2*sin(2*a),(i<6?262:523)+r*sin(a));
      bird.rotation.set(.1*sin(a),-a,.4+.12*cos(3*a));
    });
    plumes.forEach((p,i)=>{
      const f=(time*.87+i*.618)%1,r=(3.2+(i%4)*.85)*Math.sin(PI*f);
      matrix.makeScale(r*1.25,r*.9,r*1.25).setPosition(p.x-f*5,p.y+f*7,p.z+sin(i)*2.5);
      mist.setMatrixAt(i,matrix);
    });
    mist.instanceMatrix.needsUpdate=true;
    weeds.forEach(({g,p,f},i)=>{
      const a=time*.9+i;
      g.position.copy(p).addScaledVector(f.tangent,2.1*sin(a)).addScaledVector(f.up,.35*Math.abs(sin(a*4)));
      g.rotation.z=-2.5*sin(a);g.rotation.x=i+time*.42;
    });
    neon.forEach((mat,i)=>mat.color.setScalar(.86+.14*cos(time*2.5+i)));
  };
}
