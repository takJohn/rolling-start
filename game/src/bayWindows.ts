import {paint} from './bayArt';

// Two storeys by four bays per sheet. Keep the street-level shops in
// the lower half of the hotel sheet, away from the repeating upper rooms.
type Brush=CanvasRenderingContext2D;
function sheet(name:string,draw:(c:Brush,i:number)=>void){
  const map=paint(1024,512,c=>{
    for(let i=0;i<8;i++){
      c.save();
      c.translate((i%4)*256,(i>>2)*256);
      c.beginPath();c.rect(0,0,256,256);c.clip();
      draw(c,i);
      c.restore();
    }
  });
  map.name=name;
  return map;
}

function room(c:Brush,i:number,x:number,y:number,w:number,h:number){
  const lit=i===1||i===4||i===6;
  const sky=c.createLinearGradient(0,y,0,y+h);
  sky.addColorStop(0,'#25334e');
  sky.addColorStop(.31,'#6ba4b7');
  sky.addColorStop(.48,'#9fc8c4');
  sky.addColorStop(.49,lit?'#f7cf87':'#445672');
  sky.addColorStop(1,lit?'#9e634a':'#182a48');
  c.fillStyle=sky;c.fillRect(x,y,w,h);
  c.fillStyle='#26446599';
  for(let j=0;j<9;j++){
    const high=6+16*Math.sin(j*7+i)**2;
    c.fillRect(x+j*w/9,y+h*.49-high,w/9+.4,high);
  }
  if(lit){
    c.fillStyle='#784332';c.fillRect(x+w*.48,y+h*.57,4,h*.34);
    c.fillStyle='#fff3bd';c.beginPath();c.ellipse(x+w*.5,y+h*.6,w*.14,h*.07,0,0,Math.PI*2);c.fill();
  }
  for(const side of [0,1]){
    const folds=2+(i+side*2)%4;
    for(let j=0;j<folds;j++){
      const u=side?x+w-(j+1)*w*.06:x+j*w*.06;
      c.fillStyle=j%2?'#fff2d8b8':'#f8e3bc77';
      c.fillRect(u,y,w*.06,h);
    }
  }
  c.fillStyle='#ffffff36';
  c.beginPath();c.moveTo(x+w*.53,y);c.lineTo(x+w*.83,y);
  c.lineTo(x+w*.3,y+h);c.lineTo(x,y+h);c.fill();
  c.fillStyle='#16243c91';c.fillRect(x,y,w,9);c.fillRect(x,y,5,h);
}

export function bayWindows(french:boolean){
  return sheet(french?'Riviera balconies':'Riviera shutters',(c,i)=>{
    c.fillStyle='#fff';c.fillRect(0,0,256,256);
    c.fillStyle='#b89787';c.fillRect(0,0,256,9);
    c.fillStyle='#e6d1c0';c.fillRect(0,9,256,7);
    const x=french?46:72,y=french?32:41,w=256-2*x,h=french?196:158;
    c.fillStyle='#c0927b';c.fillRect(x-4,y-4,w+29,h+30);
    c.fillStyle='#fff8da';c.fillRect(x-11,y-11,w+22,h+22);
    c.fillStyle='#2c3546';c.fillRect(x-3,y-3,w+6,h+6);
    room(c,i,x,y,w,h);
    c.fillStyle=french?'#fff3d0':'#24394d';
    c.fillRect(125,y,6,h);
    for(let j=1;j<(french?3:2);j++)c.fillRect(x,y+h*j/(french?3:2),w,5);
    if(!french){
      for(const u of [17,194]){
        const closed=i===3||i===6;
        const left=closed?(u===17?72:128):u,span=closed?56:45;
        c.fillStyle='#1a4248';c.fillRect(left,36,span,172);
        c.fillStyle='#468583';
        for(let y=42;y<202;y+=8)c.fillRect(left+3,y,span-6,4);
        c.fillStyle='#213648';
        for(const y of [56,178])c.fillRect(left+2,y,span-4,5);
      }
    }
    const sill=y+h+9;
    c.fillStyle='#986554';c.fillRect(x-18,sill+6,w+46,11);
    c.fillStyle='#fff8de';c.fillRect(x-22,sill,w+44,8);
    if(i===0||i===5||i===7){
      c.fillStyle='#853e2d';c.fillRect(62,sill-17,132,21);
      c.fillStyle='#cf6537';c.fillRect(57,sill-20,142,8);
      for(let k=0;k<44;k++){
        const u=59+(k*47)%136,v=sill-21+9*Math.sin(k*2.13);
        c.fillStyle=k%2?'#2a542b':'#58852a';c.fillRect(u,v,10,10);
        c.fillStyle=i===5?'#ffd743':k%3?'#ed1c52':'#ff719b';c.fillRect(u,v-4,6,6);
      }
    }
    if(french){
      c.fillStyle='#233149';
      for(let k=0;k<14;k++)c.fillRect(30+15*k,182,3,60);
      for(const y of [178,190,234])c.fillRect(23,y,210,5);
    }
  });
}

export function hotelWindows(){
  return sheet('Riviera shopfronts',(c,i)=>{
    c.fillStyle='#fce7bb';c.fillRect(0,0,256,256);
    c.fillStyle='#19283d';c.fillRect(4,10,248,236);
    if(i<4){
      room(c,i,10,20,236,217);
      c.fillStyle='#ffefd5';c.fillRect(124,17,8,224);c.fillRect(8,91,240,6);
      c.fillStyle='#a77760';c.fillRect(0,0,256,10);
      return;
    }
    // Warm bakery shelves, pendant lights and shaded recessed doors.
    const glow=c.createLinearGradient(0,47,0,225);
    glow.addColorStop(0,'#1a2d46');glow.addColorStop(.62,'#b4673d');glow.addColorStop(1,'#46262b');
    c.fillStyle=glow;c.fillRect(12,23,232,208);
    for(const x of [55,195]){
      c.fillStyle='#302736';c.fillRect(x,24,4,55);
      c.fillStyle='#ffe58b';c.beginPath();c.ellipse(x,78,24,11,0,0,Math.PI*2);c.fill();
      c.fillStyle='#fffad4';c.fillRect(x-9,85,18,6);
    }
    if(i===5){
      c.fillStyle='#163347';c.fillRect(48,42,160,189);
      c.fillStyle='#518896';c.fillRect(59,54,138,136);
      c.fillStyle='#ffe19a';c.fillRect(169,122,7,51);
    }else{
      for(const y of [137,178,218]){
        c.fillStyle='#412631';c.fillRect(14,y,228,9);
        c.fillStyle='#ffe6a7';c.fillRect(14,y,228,3);
        for(let j=0;j<7;j++){
          const x=19+32*j;
          c.fillStyle=['#ffa834','#ffcf70','#ec4b37','#95be49'][(j+i+y)%4];
          c.beginPath();c.ellipse(x+12,y-10,13,8+3*Math.cos(j+i),-.22,0,Math.PI*2);c.fill();
        }
      }
    }
    c.fillStyle='#96dfff35';c.beginPath();c.moveTo(12,29);c.lineTo(228,29);c.lineTo(12,183);c.fill();
    c.fillStyle='#29374a';c.fillRect(0,0,256,24);c.fillRect(0,226,256,30);
    c.fillStyle='#d9ad69';c.fillRect(0,21,256,3);c.fillRect(4,225,248,4);
  });
}
