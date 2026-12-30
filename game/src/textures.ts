import {mark} from './courseMarks';
import { brands, sponsorBoard } from './sponsors';
import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

// Keep asphalt and all other painted details stable across restarts.
export function seededRandom(seed: number) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647;
}

export function surface(canvas: HTMLCanvasElement, anisotropy = 4, wrap = true) {
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  if (wrap) map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = anisotropy;
  return map;
}

// Only immutable, seeded road artwork can be shared. disposeTrack protects
// textures on retained courses and disposes them when the last user leaves.
const roadArt=new Map<string,THREE.CanvasTexture>();
function sharedArt(key:string,paint:()=>THREE.CanvasTexture){
  const cached=roadArt.get(key);
  if(cached)return cached;
  const texture=paint();
  roadArt.set(key,texture);
  texture.addEventListener('dispose',()=>{
    if(roadArt.get(key)===texture)roadArt.delete(key);
  });
  return texture;
}

// A separate strip of rubber runs along the racing line. Use a linear mask
// so each layer of tread leaves a faint, cumulative trace on the aggregate.
export function createRacingLineTexture(highland = false): THREE.CanvasTexture {
  return sharedArt(`rubber/${highland}`,()=>paintRacingLine(highland));
}
function paintRacingLine(highland = false): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  const random = seededRandom(1091);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 512, 512);
  if (highland) {
    // Polished wheel paths sit inside a broad, diffuse band of tyre dust.
    // Leave the outer texels black so clamping never darkens the verges.
    const dust = ctx.createLinearGradient(0, 0, 512, 0);
    for (const [u, value] of [[0,0],[.14,6],[.29,46],[.42,85],[.5,65],
      [.58,85],[.71,46],[.86,6],[1,0]]) dust.addColorStop(u, `rgb(${value},0,0)`);
    ctx.fillStyle = dust;
    ctx.fillRect(0, 0, 512, 512);
  }
  for (let i = 0; i < 140; i++) {
    const mid = 256 + (random() + random() + random() - 1.5) * (highland ? 79 : 105);
    const drift = 35 * (random() - .5);
    const y = 512 * random(), h = 45 + random() * 320;
    const opacity = .062 + random() * .103;
    for (const side of [-1, 1]) {
      const x = mid + side * 36;
      for (const wrap of [0, -512]) {
        const start = y + wrap;
        const fade = ctx.createLinearGradient(0, start, 0, start + h);
        fade.addColorStop(0, '#ffffff00');
        fade.addColorStop(.32, '#fff');
        fade.addColorStop(.79, '#fff');
        fade.addColorStop(1, '#ffffff00');
        ctx.strokeStyle = fade;
        ctx.globalAlpha = highland ? opacity * 1.65 : opacity;
        for (const offset of [-5, 0, 5]) {
          ctx.lineWidth = offset ? 4 : 5;
          ctx.beginPath();
          ctx.moveTo(x + offset, start);
          ctx.quadraticCurveTo(x + offset - drift, start + h * .58, x + offset + drift, start + h);
          ctx.stroke();
        }
      }
    }
  }
  const tex = surface(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createRoadTexture(highland = false, canyon = false, coast = false, harbour = false): THREE.CanvasTexture {
  // Keep the authored 1024-unit marking grid. Only the coast bakes a
  // finer layer of aggregate under it, without an extra shader lookup.
  const scale=coast?2:1,size=1024*scale;
  const [canvas, ctx] = makeCanvas(size,size);
  const random = seededRandom(7487);
  const pixels = ctx.createImageData(size,size);
  // Fine aggregate, longitudinal grain and larger tar patches share a 32 m tile.
  const coarse = Float32Array.from({length: 128 * 128}, () => 31 * (random() - .5));
  const bands = Float32Array.from({length: size}, () => 10 * (random() - .5));
  const tar = Float32Array.from({length: 32 * 16}, () => 21 * (random() - .5));
  if(coast){
    // Fixed-size tables and integer noise avoid millions of floating-point
    // remainders while baking the high-resolution surface at course load.
    let seed=631;
    const chips=Float32Array.from({length:512*512},()=>random()-.5);
    const rowMix=new Float32Array(128),rowTar=new Float32Array(32);
    const out=pixels.data;
    for(let y=0;y<size;y++){
      const row=(y>>4)*128,next=(row+128)&16383,t=(y&15)/16;
      for(let i=0;i<128;i++)rowMix[i]=coarse[row+i]*(1-t)+coarse[next+i]*t;
      const e=(y>>7)*32,f=(e+32)&511,j=(y&127)/128;
      for(let i=0;i<32;i++)rowTar[i]=tar[e+i]*(1-j)+tar[f+i]*j;
      for(let x=0;x<size;x++){
        const a=x>>4,u=(x&15)/16,c=x>>6,k=(x&63)/64;
        const mix=rowMix[a]*(1-u)+rowMix[(a+1)&127]*u;
        const patch=rowTar[c]*(1-k)+rowTar[(c+1)&31]*k;
        const cell=(y>>2)*512+(x>>2);
        const pebble=chips[cell],facet=chips[(cell+71723)&262143];
        const dx=(x&3)-1.5-facet,dy=(y&3)-1.5+pebble;
        const weight=Math.max(0,1-(dx*dx+dy*dy)*.23);
        seed=(Math.imul(1664525,seed)+1013904223)|0;
        const grain=((seed>>>16)+(seed&65535)-65535)/65536;
        const v=111+patch*1.32+bands[x]*1.35+mix*.87+grain*66+weight*(pebble*56+dy*8)+facet*14;
        const i=4*(y*size+x);
        out[i]=v+9;out[i+1]=v;out[i+2]=v-8;out[i+3]=255;
      }
    }
  }else{
    for (let y = 0; y < 1024; y++) {
      const row = (y >> 3) * 128, next = (row + 128) % coarse.length;
      const t = (y & 7) / 8;
      for (let x = 0; x < 1024; x++) {
        const a = x >> 3, b = (a + 1) % 128, u = (x & 7) / 8;
        const mix = (1 - t) * ((1 - u) * coarse[row + a] + u * coarse[row + b])
          + t * ((1 - u) * coarse[next + a] + u * coarse[next + b]);
        const c = x >> 5, d = (c + 1) % 32, k = (x & 31) / 32;
        const e = (y >> 6) * 32, f = (e + 32) % tar.length, j = (y & 63) / 64;
        const patch = (1 - j) * ((1 - k) * tar[e + c] + k * tar[e + d])
          + j * ((1 - k) * tar[f + c] + k * tar[f + d]);
        const grain = random() + random() - 1;
        const v = highland ? 111 + patch*1.32 + bands[x]*1.35 + mix*.87 + grain*66
          : 105 + patch + bands[x] + mix + grain * 56;
        const i = 4 * (y * 1024 + x);
        pixels.data[i] = v + (highland ? 9 : 6);
        pixels.data[i + 1] = v;
        pixels.data[i + 2] = v - 8;
        pixels.data[i + 3] = 255;
      }
    }
  }
  ctx.putImageData(pixels, 0, 0);
  if(coast){
    ctx.scale(scale,scale);
    // Staggered sealing strips, splinter cracks and patches of polished tar.
    // Keep the strongest contrast on the apron, away from the braking line.
    const r=seededRandom(413);
    ctx.save();
    ctx.lineJoin='round';
    for(const x of [47,337,673,970]){
      for(let i=0;i<5;i++){
        const y=46+i*194+36*r(),length=63+r()*86;
        ctx.beginPath();ctx.moveTo(x,y);
        for(let k=1;k<=14;k++)ctx.lineTo(x+Math.sin(k*.6)*2.2+r()*2,y+length*k/14);
        ctx.lineWidth=3.5;ctx.strokeStyle='#352e332d';ctx.stroke();
        ctx.lineWidth=.84;ctx.strokeStyle='#1b192585';ctx.stroke();
        ctx.beginPath();ctx.moveTo(x,y+30);
        const direction=x>512?-1:1;
        for(let k=1;k<8;k++)ctx.lineTo(x+direction*k*3.6,y+30+k*2+r()*6);
        ctx.lineWidth=.65;ctx.strokeStyle='#25243270';ctx.stroke();
      }
    }
    for(let i=0;i<340;i++){
      const x=r()*1024,y=r()*1024;
      ctx.fillStyle=i%3?'#25223329':'#ebce9d26';
      ctx.fillRect(x,y,.6+r(),2+r()*9);
    }
    ctx.restore();
  }
  for (const center of highland ? [] : [208, 512, 816]) {
    for (const offset of [-34, 34]) {
      const x = center + offset;
      const band = ctx.createLinearGradient(x - 60, 0, x + 60, 0);
      band.addColorStop(0, '#11172a00');
      band.addColorStop(.5, '#11172224');
      band.addColorStop(1, '#11172a00');
      ctx.fillStyle = band;
      ctx.fillRect(x - 60, 0, 120, 1024);
      ctx.fillStyle = '#0812250a';
      for (let i = 0; i < 95; i++) {
        const sx = x + (random() + random() - 1) * 48;
        const sy = random() * 1024, h = 48 + random() * 280;
        ctx.fillRect(sx, sy, 1.3, h);
        if (sy + h > 1024) ctx.fillRect(sx, sy - 1024, 1.3, h);
      }
    }
  }
  // Worn aggregate and short tar repairs baked beneath the painted markings.
  const wear = seededRandom(461);
  for (let i=0;i<210;i++) {
    const x=80+wear()*880, y=45+wear()*934;
    ctx.fillStyle = i%3 ? '#20263110' : '#dbc6aa13';
    ctx.beginPath();
    ctx.ellipse(x,y,1+wear()*6,3+wear()*35,wear()*.38-.19,0,Math.PI*2);
    ctx.fill();
  }
  // The apron, expansion joints and painted edge stripes remain identifiable when banked.
  if (coast) {
    // Pale gutters cut into dark asphalt. A continuous warm line stays
    // legible beside the intermittent red/ivory kerbs in either direction.
    for (const edge of [0, 1024]) {
      ctx.save();
      ctx.translate(edge, 0);
      if (edge) ctx.scale(-1,1);
      ctx.fillStyle = '#efe2cc80';
      ctx.fillRect(0,0,29,1024);
      ctx.fillStyle = '#211d2899';
      ctx.fillRect(25,0,4,1024);
      for (let y=0;y<1024;y+=128) ctx.fillRect(0,y,25,2);
      ctx.fillStyle = '#ffbc27';
      ctx.fillRect(53,0,9,1024);
      for (let y=0;y<1024;y+=256) {
        ctx.fillStyle = '#302d34';
        ctx.fillRect(3,y+68,19,42);
        ctx.fillStyle = '#a09889';
        for(let i=0;i<7;i++)ctx.fillRect(4,y+70+i*6,17,2);
        ctx.fillStyle = '#382d29';
        ctx.fillRect(65,y+62,11,6);
        ctx.fillStyle = '#ffdc80';
        ctx.fillRect(66,y+62,9,3);
      }
      ctx.restore();
    }
  } else if (highland) {
    // A narrow blue apron is keyed to the Saltire trim on the barrier.
    for (const x of [0, 989]) {
      ctx.fillStyle = harbour ? '#37383e' : canyon ? '#94351dd9' : '#20437cb5';
      ctx.fillRect(x, 0, 35, 1024);
      ctx.fillStyle = '#f6bc39';
      ctx.fillRect(x + (x ? 21 : 9), 0, 5, 1024);
    }
  } else {
    ctx.fillStyle = '#b5bbc41e';
    ctx.fillRect(0, 0, 77, 1024);
    ctx.fillRect(977, 0, 47, 1024);
  }
  for (const x of [44, 357, 662, 980]) {
    ctx.fillStyle = '#13182862';
    ctx.fillRect(x, 0, 2, 1024);
    ctx.fillStyle = '#d6dced46';
    ctx.fillRect(x + 2, 0, 1, 1024);
  }
  ctx.fillStyle = '#fffef3';
  for (const x of [29, 981]) ctx.fillRect(x, 0, 14, 1024);
  if (canyon) {
    // Double ochre line on the reservoir side and amber studs on both edges.
    ctx.fillStyle = '#ffbf16';
    ctx.fillRect(52, 0, 9, 1024);
    ctx.fillRect(68, 0, 4, 1024);
    for (let y = 0; y < 1024; y += 256) for (const x of [12, 1001]) {
      ctx.fillStyle = '#492726';
      ctx.fillRect(x-2, y+48, 15, 7);
      ctx.fillStyle = '#ffeb98';
      ctx.fillRect(x, y+48, 11, 4);
    }
  }
  if (!highland) {
    ctx.fillStyle = '#ffc815';
    ctx.fillRect(64, 0, 11, 1024);
    ctx.fillRect(54, 0, 4, 1024);
  }
  for (let y = 0; y < 1024; y += 256) {
    for (const x of highland ? [352, 658] : [354, 659]) {
      ctx.fillStyle = '#fffcf3';
      ctx.fillRect(x, y + 26, highland ? 14 : 10, 122);
      ctx.fillStyle = '#393e42';
      ctx.fillRect(x - 1, y + 159, 11, 7);
      ctx.fillStyle = '#fff7cd';
      ctx.fillRect(x, y + 159, 9, 4);
    }
  }
  ctx.fillStyle = '#27334169';
  for (let i = 0; i < 7600; i++) {
    const x = [30, 64, 355, 660, 982][i % 5];
    ctx.fillRect(x + random() * 14, random() * 1024, random() * 1.8, random() * 6);
  }
  // Flecks of shed tyre rubber collect on the seldom-driven shoulders.
  for (let i = 0; i < 3200; i++) {
    const d = Math.pow(random(), 2) * 136;
    const x = i % 2 ? d : 1024 - d, y = random() * 1024;
    ctx.fillStyle = '#16141a91';
    ctx.fillRect(x, y, 1 + random() * 2, 1 + random() * 4);
    ctx.fillStyle = '#f4ebdd73';
    ctx.fillRect(x, y, 2, .7);
  }
  if(coast){
    // Chipped edges on the lane paint, with little islands of exposed tar.
    const chip=seededRandom(904);
    for(let i=0;i<2200;i++){
      const x=[29,53,352,658,962,981][i%6],y=chip()*1024;
      if((x===352||x===658)&&(y%256<26||y%256>148))continue;
      ctx.fillStyle=i%4?'#50494578':'#817365b0';
      ctx.fillRect(x+chip()*2.6,y,.5+chip()*1.65,.55+chip()*3.1);
    }
  }
  const tex = surface(canvas, 8);
  if(coast)tex.name="Bay asphalt";
  tex.wrapS = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createCurbTexture(highland = false, harbour = false): THREE.CanvasTexture {
  return sharedArt(`curb/${highland}/${harbour}`,()=>paintCurb(highland, harbour));
}
function paintCurb(highland = false, harbour = false): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(harbour ? 512 : 256, 512);
  const random = seededRandom(771);
  for (let y = 0; y < 512; y += 128) {
    ctx.fillStyle = y % 256 === 0 ? (highland ? '#ff2825' : '#eb2221') : '#fdfbf2';
    ctx.fillRect(0, y, 256, 128);
    for (let k = 0; k < 128; k += 16) {
      const groove = ctx.createLinearGradient(0, y + k, 0, y + k + 16);
      groove.addColorStop(0, '#10162897');
      groove.addColorStop(.15, '#11162917');
      groove.addColorStop(.4, '#fff8da54');
      groove.addColorStop(.7, '#fff8da00');
      groove.addColorStop(1, '#1e203a32');
      ctx.fillStyle = groove;
      ctx.fillRect(0, y + k, 256, 16);
    }
    ctx.fillStyle = '#19263f94';
    ctx.fillRect(0, y, 256, 3);
  }
  // A recessed storm drain and concrete shoulder divide the ridges from
  // the wall. Keep these narrow features in the same mipmapped strip.
  ctx.fillStyle = '#928f88';
  ctx.fillRect(162, 0, 94, 512);
  ctx.fillStyle = '#373b42';
  ctx.fillRect(162, 0, 49, 512);
  ctx.fillStyle = '#adb7bd';
  for (const x of [161, 207]) ctx.fillRect(x, 0, 3, 512);
  for (let y = 0; y < 512; y += 8) {
    ctx.fillStyle = '#0e131d';
    ctx.fillRect(167, y, 36, 5);
    ctx.fillStyle = '#899295';
    ctx.fillRect(167, y + 5, 36, 1);
  }
  for (let j = 0; j < 4900; j++) {
    ctx.fillStyle = random() < .5 ? '#212a3a29' : '#f4f6fa32';
    ctx.fillRect(random() * 256, random() * 512, 1.6, 3 + random() * 7);
  }
  const shade = ctx.createLinearGradient(0, 0, 256, 0);
  shade.addColorStop(0, '#0d142c98');
  shade.addColorStop(.06, '#0d142c00');
  shade.addColorStop(.56, '#0d142c00');
  shade.addColorStop(.87, '#0d142c58');
  shade.addColorStop(1, '#0d142ce6');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 256, 512);
  if (highland) {
    const bevel = ctx.createLinearGradient(0, 0, 162, 0);
    bevel.addColorStop(0, '#171220be');
    bevel.addColorStop(.08, '#ffeccc94');
    bevel.addColorStop(.14, '#ffeed010');
    bevel.addColorStop(.8, '#fff7dc00');
    bevel.addColorStop(.92, '#ffefcf66');
    bevel.addColorStop(1, '#10132ed9');
    ctx.fillStyle = bevel;
    ctx.fillRect(0, 0, 162, 512);
  }
  if (harbour) {
    // Keep the drain and concrete lip. Double yellow lines run along the
    // city streets, with the original rumble strip reserved for apexes.
    ctx.drawImage(canvas,0,0,256,512,256,0,256,512);
    ctx.fillStyle='#494c59';
    ctx.fillRect(256,0,161,512);
    ctx.fillStyle='#ffc14a';
    for(const x of [293,346])ctx.fillRect(x,0,25,512);
    for(let i=0;i<2400;i++){
      ctx.fillStyle=i%2?'#1d223951':'#c5c6cf32';
      ctx.fillRect(256+random()*158,random()*512,2,2+random()*5);
    }
  }
  const tex = surface(canvas, 8);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createWallTexture(outside: boolean, highland = false, canyon = false, harbour = false): THREE.CanvasTexture {
  return sharedArt(`wall/${outside}/${highland}/${canyon&&!outside}/${harbour}`,()=>paintWall(outside, highland, canyon, harbour));
}
function paintWall(outside: boolean, highland = false, canyon = false, harbour = false): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 128);
  const random = seededRandom(182);
  const shade = ctx.createLinearGradient(0, 0, 0, 128);
  shade.addColorStop(0, '#ffffff');
  shade.addColorStop(.52, '#e7e5df');
  shade.addColorStop(.8, '#adb0b2');
  shade.addColorStop(1, '#495368');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 1024, 128);
  if (harbour) {
    ctx.fillStyle = '#53617c88';
    ctx.fillRect(0,0,1024,128);
  } else if (outside) {
    ctx.fillStyle = '#ef2219';
    ctx.fillRect(0, 0, 512, 128);
    const foot = ctx.createLinearGradient(0, 0, 0, 128);
    foot.addColorStop(0, '#ffffff23');
    foot.addColorStop(.48, '#15233500');
    foot.addColorStop(1, '#132039b0');
    ctx.fillStyle = foot;
    ctx.fillRect(0, 0, 512, 128);
  } else {
    ctx.fillStyle = canyon ? '#007a80' : '#163884';
    ctx.fillRect(0, 4, 1024, 15);
    ctx.fillStyle = '#ffc514';
    ctx.fillRect(0, 19, 1024, 6);
  }
  for (let i = 0; i < 8900; i++) {
    ctx.fillStyle = i % 2 ? '#1928421f' : '#ffffff2d';
    ctx.fillRect(random() * 1024, random() * 128, 1 + random() * 4, random() * 2);
  }
  ctx.fillStyle = '#ffffff91';
  ctx.fillRect(0, 0, 1024, 4);
  for (let x = 0; x < 1024; x += 256) {
    ctx.fillStyle = '#1f2b43a8';
    ctx.fillRect(x, 0, 4, 128);
    ctx.fillStyle = '#ffffffa3';
    ctx.fillRect(x + 4, 0, 3, 128);
    for (const offset of [18, 240]) for (const y of [39, 95]) {
      ctx.fillStyle = '#11182379';
      ctx.fillRect(x + offset, y, 6, 7);
      ctx.fillStyle = '#ffffff87';
      ctx.fillRect(x + offset + 1, y + 4, 4, 2);
    }
  }
  // Recessed cat's-eye reflectors give a fixed reference at speed.
  ctx.fillStyle = '#242d3e';
  ctx.fillRect(521, 7, 31, 14);
  ctx.fillStyle = '#ffa310';
  ctx.fillRect(524, 9, 25, 9);
  ctx.fillStyle = '#ffe892';
  ctx.fillRect(524, 9, 25, 4);
  // Scuffed concrete and rubber transfers, concentrated low on the barrier.
  for (let i = 0; i < 290; i++) {
    ctx.fillStyle = '#13182431';
    const x = random() * 1024, y = 54 + random() * 51;
    const w = 15 + random() * 179, h = .3 + random() * 2;
    ctx.fillRect(x, y, w, h);
    if (x + w > 1024) ctx.fillRect(x - 1024, y, w, h);
  }
  if (highland) {
    // A chamfered coping above a narrow shadow line. Reflectors repeat
    // at each second panel, visible from the shallow chase camera.
    ctx.fillStyle = '#10183370';
    ctx.fillRect(0, 4, 1024, 5);
    for (const x of [9, 521]) {
      ctx.fillStyle = '#1b2335';
      ctx.fillRect(x, 7, 46, 22);
      ctx.fillStyle = '#ff860f';
      ctx.fillRect(x+4, 13, 38, 13);
      ctx.fillStyle = '#fff0ab';
      ctx.fillRect(x+4, 13, 38, 7);
    }
  }
  const tex = surface(canvas, 8);
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createStartLineTexture(): THREE.CanvasTexture {
  return sharedArt('start',()=>paintStartLine());
}
function paintStartLine(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(640, 128);
  const sq = 32;
  for (let y = 0; y < 128; y += sq) {
    for (let x = 0; x < 640; x += sq) {
      const dark = ((x / sq) + (y / sq)) % 2 === 0;
      ctx.fillStyle = dark ? '#111111' : '#ffffff';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createGrassTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  const random = seededRandom(595);
  const pixels = ctx.createImageData(512, 512);
  // Broad mowing stripes retain their shape in the distance. A second,
  // diagonal pass and small tufts break up the even colour at the kerb.
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
    const i = (y * 512 + x) * 4;
    const stripe = Math.tanh(10 * Math.sin(y * Math.PI / 64)) * 7;
    const cross = Math.tanh(6 * Math.sin((x + y) * Math.PI / 128)) * 2.8;
    const tuft = Math.sin(x * .098 + Math.sin(y * .196)) * Math.sin(y * .049) * 3.5;
    const tone = stripe + cross + tuft + 28 * (random() - .5);
    pixels.data[i] = 90 + tone * 1.2;
    pixels.data[i + 1] = 166 + tone;
    pixels.data[i + 2] = 39 + tone * .55;
    pixels.data[i + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  const tex = surface(canvas, 4);
  tex.repeat.set(48, 48);
  return tex;
}

export function createBannerTexture(
  title: string,
  bgColor: string,
  textColor: string,
  accentColor: string
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 128);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 128);

  // Diagonal racing stripes on edges
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, 512, 14);
  ctx.fillRect(0, 114, 512, 14);

  ctx.fillStyle = textColor;
  ctx.font = 'italic 900 58px Impact, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#000000';
  ctx.strokeText(title, 256, 68, 482);
  ctx.fillText(title, 256, 68, 482);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// One atlas allows all of the course lettering, sponsor panels and lighting grids to
// share a draw. Each cell has a small gutter so trilinear filtering stays clean.
export const signs = {
  start: ['BLUEWATER PARK', '#1347bb', '#fffcef', '#ffcb13'],
  checkpoint: ['CHECKPOINT', '#d81d2f', '#fffefa', '#ffcc10'],
  axovik: ['AXOVIK', brands.AXOVIK.ground, brands.AXOVIK.ink, brands.AXOVIK.spot],
  redline: ['REDLINE', brands.REDLINE.ground, brands.REDLINE.ink, brands.REDLINE.spot],
  octane: ['OCTANE', brands.OCTANE.ground, brands.OCTANE.ink, brands.OCTANE.spot],
  krestivo: ['KRESTIVO', brands.KRESTIVO.ground, brands.KRESTIVO.ink, brands.KRESTIVO.spot],
  flash: ['FLASH', brands.FLASH.ground, brands.FLASH.ink, brands.FLASH.spot],
  tunnel: ['AQUA REEF', '#092554', '#fffbe8', '#1ae6db'],
  pit: ['PIT LANE', '#172039', '#ffffff', '#ffb80d'],
  king: ['KING', brands.KING.ground, brands.KING.ink, brands.KING.spot],
  tower: ['BW', '#ea2038', '#ffe02b', '#ffedbb'],
  arrow: ['', '#ffcb0b', '#10182a', '#ffffff'],
  lamps: ['', '#162a46', '#fffee1', '#d8efff'],
  brake3: ['150', '#f8f8eb', '#17263f', '#e52a1b'],
  brake2: ['100', '#f8f8eb', '#17263f', '#e52a1b'],
  brake1: ['50', '#f8f8eb', '#17263f', '#e52a1b'],
  speedway: ['BLUEWATER PARK', '#15336d', '#ffffff', '#ff3430'],
};
export type Sign = keyof typeof signs;

// The portal shares one atlas tile with the billboards. The two ends wrap
// around the curved fascia and the centre is mapped to the raised roundel.
function paintReef(c: CanvasRenderingContext2D) {
  const enamel=c.createLinearGradient(0,0,0,256);
  enamel.addColorStop(0,'#128793');
  enamel.addColorStop(.6,'#075568');
  enamel.addColorStop(1,'#053e55');
  c.fillStyle=enamel;c.fillRect(0,0,1024,256);
  c.textAlign='center';c.textBaseline='middle';
  c.font='900 158px "Arial Black", Impact, sans-serif';
  c.lineJoin='round';
  for(const [i,word] of ['AQUA','REEF'].entries()){
    const x=196+i*632;
    c.lineWidth=10;c.strokeStyle='#032d45';
    c.strokeText(word,x,141,353);
    c.fillStyle='#8dc9c1';c.fillText(word,x,136,353);
    c.fillStyle='#fff8d8';c.fillText(word,x,126,353);
  }
  c.translate(384,0);
  function disc(r:number,col:string){
    c.fillStyle=col;c.beginPath();c.arc(128,128,r,0,Math.PI*2);c.fill();
  }
  disc(128,'#072e42');disc(120,'#ffcc65');disc(113,'#fff3cc');disc(108,'#073c54');
  disc(100,'#21c6c7');
  c.save();c.beginPath();c.arc(128,128,100,0,Math.PI*2);c.clip();
  disc(78,'#ffe08a');disc(69,'#ff8654');
  const shape=(path:string,col:string,edge=false)=>{
    const p=new Path2D(path);
    if(edge){c.strokeStyle='#fff8d5';c.lineWidth=7;c.stroke(p)}
    c.fillStyle=col;c.fill(p);
  };
  shape('M16 153 Q78 128 137 162 T247 144 V250 H16Z','#068caa');
  shape('M13 180 Q47 140 126 178 Q176 202 236 154 Q187 224 113 195 Q43 163 13 180','#e4ffff');
  shape('M24 197 Q72 168 140 203 Q180 220 238 179 V247 H24Z','#064461');
  c.restore();
  // Swept mako silhouette against the sunset, with a countershaded flank.
  shape('M28 89 Q54 94 70 119 Q91 97 124 87 Q128 63 112 39 Q147 49 161 83 Q201 83 236 112 L209 122 L221 126 Q203 144 170 144 L113 184 L127 143 Q95 140 68 130 Q55 151 32 158 L49 125 Z','#062e4d',true);
  shape('M65 124 Q135 66 221 110 Q171 97 135 118 L89 124Z','#147da2');
  shape('M85 128 Q163 109 206 116 L183 125 L210 129 Q192 139 169 138 L150 129 L120 132Z','#e1ffff');
  shape('M154 124 L122 170 L174 129Z','#062e4d');
  shape('M185 104 L202 107 L192 111Z','#fff6c8');
  for(const x of [155,162,169])shape('M'+x+' 105q-8 8 -4 17l-5 -4q0 -8 9 -13','#083349');
}

export const parkSignAspect = {start:35.6/4, speedway:22.5/3.72, tower:13.9/10.23};

export function createSignAtlas() {
  // Match horizontal resolution to board width. Keep full-size gantries
  // and the reef arch, whose mesh also samples subregions of its artwork.
  const rows: [Sign, number][][] = [
    [['start',1024], ['checkpoint',1024]],
    [['tunnel',1024], ['speedway',1024]],
    [['axovik',768], ['redline',768], ['arrow',512]],
    [['flash',768], ['octane',768], ['lamps',512]],
    [['krestivo',1024], ['tower',352], ['king',672]],
    [['pit',896], ['brake3',384], ['brake2',384], ['brake1',384]],
  ];
  const [canvas, c] = makeCanvas(2048, rows.length * 256);
  const regions = {} as Record<Sign, [number, number, number, number]>;
  rows.forEach((row, index) => {
    let x = 0;
    const y = index * 256;
    for (const [key, tileWidth] of row) {
      regions[key] = [(x + 8) / canvas.width, 1 - (y + 248) / canvas.height,
        (x + tileWidth - 8) / canvas.width, 1 - (y + 8) / canvas.height];
      paint(key, x, y, tileWidth);
      x += tileWidth;
    }
  });

  function paint(key:Sign, x:number, y:number, tileWidth:number) {
    const [name, bg, ink, stripe] = signs[key];
    c.save();
    c.translate(x, y);
    c.scale(tileWidth/1024,1);
    // Slanted edge stripes must stop at their own tile.
    c.beginPath();
    c.rect(0,0,1024,256);
    c.clip();
    c.fillStyle = bg;
    c.fillRect(0, 0, 1024, 256);
    if (brands[name]) {
      sponsorBoard(c,name);
    } else if (key === 'tunnel') {
      paintReef(c);
    } else if (key === 'lamps') {
      for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) {
        const px = 18 + i * 111, py = 16 + j * 78;
        c.fillStyle = '#8da4bc';
        c.fillRect(px, py, 102, 70);
        c.fillStyle = ink;
        c.fillRect(px + 8, py + 5, 86, 57);
        c.fillStyle = '#ffffff';
        c.fillRect(px + 19, py + 18, 64, 32);
      }
    } else if (key === 'arrow') {
      c.fillStyle = ink;
      for (let i = 0; i < 4; i++) {
        const x0 = i * 251 + 25;
        c.beginPath();
        c.moveTo(x0, 128);
        c.lineTo(x0 + 110, 9);
        c.lineTo(x0 + 220, 9);
        c.lineTo(x0 + 110, 128);
        c.lineTo(x0 + 220, 247);
        c.lineTo(x0 + 110, 247);
        c.fill();
      }
    } else {
      const small = key.startsWith('brake') || key === 'tower';
      const long = name.length > 8;
      c.fillStyle = stripe;
      c.fillRect(0, 0, 1024, 20);
      c.fillRect(0, 236, 1024, 20);
      if (!small) {
        c.save();
        c.transform(1, 0, -.39, 1, 50, 0);
        for (const offset of [0, 31, 62, 929, 960, 991]) {
          c.fillRect(offset, 20, 20, 216);
        }
        c.restore();
      }
      c.save();
      c.translate(512, 134);
      c.scale(small ? 2.95 : 1, 1);
      c.textBaseline = 'middle';
      c.textAlign = 'center';
      c.font = (small ? '' : 'italic ') + '900 ' + (long ? 138 : 187) + 'px Impact, Arial Black, sans-serif';
      const width = small ? 302 : 776;
      if (!key.startsWith('brake')) {
        c.fillStyle = '#091636';
        c.fillText(name, 3, long ? 9 : 12, width);
        c.lineWidth = 4;
        c.strokeStyle = '#122047';
        c.strokeText(name, 0, 0, width);
      }
      c.fillStyle = ink;
      c.fillText(name, 0, 0, width);
      c.restore();
    }
    c.restore();
  }
  const map = surface(canvas, 8, false);
  // Keep the painted text as a fallback until the cabinet artwork decodes.
  if (typeof Image !== 'undefined') {
    const badge = new Image();
    badge.onload = () => {
      for (const key of ['start','speedway','tower'] as const) {
        const [l,b,r,t] = regions[key];
        const w = (r-l)*canvas.width, h = (t-b)*canvas.height;
        const span = parkSignAspect[key]*h;
        c.save();
        c.translate((l+r)*canvas.width/2, (1-(b+t)/2)*canvas.height);
        c.scale(w/span,1);
        c.beginPath();
        c.rect(-span*.5-8*span/w,-128,span*(1+16/w),256);
        c.clip();
        const sea = c.createLinearGradient(0,-120,0,120);
        sea.addColorStop(0,'#032556');
        sea.addColorStop(.55,'#0865d7');
        sea.addColorStop(1,'#032556');
        c.fillStyle = sea;
        c.fillRect(-span*.54,-128,span*1.08,256);
        for (const side of [-1,1]) {
          c.save();
          c.scale(side,1);
          for (const [i,ink] of ['#24ccec','#fff9d8','#ffbd1b'].entries()) {
            c.fillStyle=ink;
            c.beginPath();
            c.moveTo(span*.54,-96+i*39);
            c.bezierCurveTo(span*.38,-40+i*42,span*.32,120,120,62+i*7);
            c.quadraticCurveTo(span*.33,145,span*.54,-51+i*39);
            c.fill();
          }
          if (key==='start') {
            c.fillStyle='#ffffff';
            for(let i=0;i<6;i++) for(let j=0;j<4;j++) {
              if ((i+j)%2===0) c.fillRect(span/2-(i+1)*54,-108+54*j,54,54);
            }
          }
          c.restore();
          c.fillStyle='#ffdb46';
          c.fillRect(-span*.54,side*113-3,span*1.08,6);
        }
        const width=Math.min(span*.96,224*620/270), height=width*270/620;
        c.drawImage(badge,-width/2,-height/2,width,height);
        c.restore();
      }
      map.needsUpdate = true;
    };
    badge.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(
      mark('bluewater','Bluewater Park').replace('<svg ', '<svg width="1240" height="540" '));
  }
  return {map, regions};
}

export function createGrandstandTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 512);
  const random = seededRandom(171);
  const pick = (values: string[]) => values[Math.floor(random() * values.length)];
  // Groups of supporters read as blocks of colour even at distant mip levels.
  const home = ['#af2738', '#eb4833', '#e33b2c', '#872939', '#f57745'];
  const away = ['#1c4a8a', '#3875ac', '#2467b6', '#4592c6', '#233b67'];
  const neutral = ['#fff5e5', '#bdccda', '#faf6ec', '#252d40', '#db9f35', '#747f91'];
  const faces = ['#d68e66', '#fcbf89', '#86432f', '#cf8252', '#ffd6a9'];
  const box = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const oval = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  box('#142039', 0, 0, 1024, 512);
  for (let y = 0; y < 512; y += 32) {
    const row = y / 32;
    for (let i = 0; i < 48; i++) {
      const x = i * 21 + 18;
      if (i === 0 || i === 23 || i === 24 || i === 47) continue;
      const team = i < 24 ? home : away;
      const section = Math.sin(i*.43 + Math.floor(row/4)*1.8);
      box('#2a4268', x - 9, y + 7, 18, 18);
      box('#526687', x - 9, y + 7, 18, 2);
      if (random() < .085 + section*.067) continue;
      const shirt = pick(random() < .59 - section*.21 ? team : neutral);
      const face = pick(faces);
      const a = x + random() * 5 - 2.5, b = y + random() * 8 - 2;
      const width = 7 + random() * 2.5;
      oval('#0b102280', a + 2, b + 18, 10, 14);
      oval(shirt, a, b + 20, width, 10);
      box(shirt, a - width, b + 18, width * 2, 10);
      box('#111e365e', a + width - 4, b + 16, 4, 12);
      box('#11193270', a - width, b + 25, width * 2, 4);
      oval('#1a243f80', a + 1, b + 11, 4, 4);
      oval(face, a, b + 7, 4.3, 5.5);
      const cap = random() < .42;
      oval(cap ? pick(team) : pick(['#211c26','#3f302c','#936444']), a, b + 4, 5, 3);
      if (cap) box('#eee8da', a - 5, b + 5, 10, 1.5);
      if (random() < .21) {
        const arm = random() < .5 ? -8 : 8;
        box(face, a + arm - 1.5, b + 1, 3, 13);
        oval(face, a + arm, b, 2, 3);
        box(shirt, a + arm - 2, b + 12, 4, 6);
      }
      if ((row + i) % 7 === 0) box('#ffffff9e', a - 2, b + 16, 4, 5);
    }
  }
  // Keep the shirts readable as groups when the texture is minified.
  box('#23335b24',0,0,1024,512);
  // Baked stairs, handrails, contact shadows and sunlit tread edges.
  for (const x of [0, 512, 1024]) {
    for (let y = 0; y < 512; y += 16) {
      box('#8994a1', x - 25, y, 50, 10);
      box('#c7c6b8', x - 25, y + 9, 50, 2);
      box('#42526b', x - 25, y + 11, 50, 5);
    }
    box('#14254466', x + 3, 0, 6, 512);
    box('#253550', x - 2, 0, 5, 512);
    box('#ecba56', x - 2, 0, 3, 512);
  }
  const shade = ctx.createLinearGradient(0, 0, 0, 512);
  shade.addColorStop(0, '#081331ac');
  shade.addColorStop(.42, '#0813314a');
  shade.addColorStop(.55, '#08133132');
  shade.addColorStop(.58, '#08133100');
  shade.addColorStop(.96, '#ffecd90a');
  shade.addColorStop(1, '#10193473');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 1024, 512);
  const tex = surface(canvas, 8);
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createCarNumberTexture(
  num: string,
  primary: string,
  secondary: string,
  accent: string
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);

  // Base hood/roof paint
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 256, 256);

  // Racing stripes
  ctx.fillStyle = secondary;
  ctx.fillRect(0, 0, 44, 256);
  ctx.fillRect(212, 0, 44, 256);

  ctx.fillStyle = accent;
  ctx.fillRect(44, 0, 14, 256);
  ctx.fillRect(198, 0, 14, 256);

  // Bold stock-car number circle/oval
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(128, 128, 68, 62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#000000';
  ctx.stroke();

  ctx.fillStyle = '#111111';
  ctx.font = 'italic 900 84px Impact, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(num, 128, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
