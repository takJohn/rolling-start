import {trimScenery} from './sceneryBounds';
import {terrainMap} from './terrainMap';
import {treeMaterial, treeModel} from './woodland';
import * as THREE from 'three';
import type { SpeedwayTrack } from './track';

// The ground clears both low, inside edges of the banking. Scenery feet use
// this same profile so the trees follow the recessed terrain.
export function groundHeight(z: number) {
  const north = 1 - THREE.MathUtils.smoothstep(Math.abs(z + 225), 42, 113);
  return -.8 - north * .95 - 5.5 * THREE.MathUtils.smoothstep(z, 10, 100);
}

// Build seamless, multi-scale noise by upsampling periodic grids into a canvas.
function noise(width:number,height:number,random:()=>number) {
  const field = document.createElement('canvas');
  field.width=width;
  field.height=height;
  const ctx=field.getContext('2d')!;
  const grid=document.createElement('canvas');
  const g=grid.getContext('2d')!;
  for(let scale=128;scale>=2;scale/=2) {
    const w=width/scale,h=height/scale;
    grid.width=w+2;
    grid.height=h+2;
    const pixels=g.createImageData(w+2,h+2);
    for(let y=0;y<h+2;y++) for(let x=0;x<w+2;x++) {
      const i=(y*(w+2)+x)*4;
      pixels.data[i]=x<w ? random()*255 : pixels.data[i-w*4];
      pixels.data[i+3]=255;
    }
    g.putImageData(pixels,0,0);
    ctx.globalAlpha=scale===128 ? 1 : .35*Math.pow(scale/64,.33);
    ctx.drawImage(grid,-scale,-scale,width+2*scale,height+2*scale);
  }
  return ctx.getImageData(0,0,width,height).data;
}

export function paintClouds(ctx:CanvasRenderingContext2D,random:()=>number,late=false,coast=false,top=0,harbour=false) {
  const field=noise(2048,512,random);
  const sky=ctx.getImageData(0,520-top,4096,512);
  const pixels=sky.data;
  // Bake the silver rims and blue undersides once. Distort the field by a
  // second octave to break up the regular grid, compressing the distant bank.
  const { smoothstep } = THREE.MathUtils;
  const stride = 2048 * 4;
  for (let y=0; y<512; y++) {
    const row = Math.floor(38 + y * .74 + y * y * .00028);
    const veil = smoothstep(y,0,154) * (1 - smoothstep(y,414,508));
    if (!veil) continue;
    for (let x=0; x<4096; x++) {
      const i=(y*4096+x)*4;
      const warp = field[((y>>1)*2048 + ((x+617)&2047))*4] - 128;
      const u = ((x + warp * .21 + y * .15) * .5 + 2048);
      const k = (row + Math.round(warp * .1)) * stride + ((u|0)&2047)*4;
      const n = (k & ~(stride-1)) + ((k+4)&(stride-1));
      const body = field[k] + (field[n]-field[k])*(u-(u|0));
      const density = (coast ? smoothstep(body,136,166) : late ? smoothstep(body,130,162) : smoothstep(body,134,165)) * veil;
      if (density === 0) continue;
      const overhead = field[k-24*stride]*.65 + field[k-7*stride]*.35;
      const shadow = smoothstep(overhead,129,189) * smoothstep(body,139,173);
      const rim = smoothstep(body - overhead,4,43);
      if(harbour){
        // Cool cloud shadows over the bay, warm reflected light at the horizon.
        const edge=1-smoothstep(overhead,118,166);
        const glow=smoothstep(y,310,510);
        const alpha=.78*density;
        pixels[i]   += (26+27*edge+32*glow-17*shadow-pixels[i])*alpha;
        pixels[i+1] += (39+26*edge+17*glow-19*shadow-pixels[i+1])*alpha;
        pixels[i+2] += (63+34*edge+17*glow-25*shadow-pixels[i+2])*alpha;
        continue;
      }
      if (coast) {
        // Crisp sunlit tops, cool blue bases and broken strands of cirrus.
        const edge = smoothstep(body - field[k-3*stride],2,24);
        pixels[i]   += (255-75*shadow+42*rim+36*edge-pixels[i])*density;
        pixels[i+1] += (239-54*shadow+22*rim+22*edge-pixels[i+1])*density;
        pixels[i+2] += (213-3*shadow+8*rim+14*edge-pixels[i+2])*density;
        continue;
      }
      if (late) {
        // Peach rims and cooler violet undersides, baked into the panorama.
        pixels[i]   += (255-85*shadow+47*rim-pixels[i])*density;
        pixels[i+1] += (216-76*shadow+34*rim-pixels[i+1])*density;
        pixels[i+2] += (172+3*shadow+17*rim-pixels[i+2])*density;
        continue;
      }
      pixels[i]   += (255 - 69*shadow + 25*rim - pixels[i]) * density;
      pixels[i+1] += (255 - 40*shadow + 18*rim - pixels[i+1]) * density;
      pixels[i+2] += (255 - 13*shadow - pixels[i+2]) * density;
    }
  }
  ctx.putImageData(sky,0,520-top);
}

// Circular fractal profiles avoid a seam at the far end of the straight.
// Wide spurs are shared by neighbouring contour lines. Smaller folds taper
// away from the crest and separate the sunny faces from the blue ravines.
export function addMountainRanges(track: SpeedwayTrack) {
  let seed = 40243;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const { smoothstep, lerp } = THREE.MathUtils;
  const values = Float32Array.from({ length: 2048 }, () => random() * 2 - 1);
  function wave(t: number, frequency: number, offset: number) {
    const u = (t + 1) * frequency;
    const i = Math.floor(u);
    return lerp(values[offset + i % frequency], values[offset + (i + 1) % frequency],
      smoothstep(u - i, 0, 1));
  }

  const field = noise(512, 512, random);
  const tile = document.createElement('canvas');
  tile.width = tile.height = 512;
  const ctx = tile.getContext('2d')!;
  const pixels = ctx.createImageData(512, 512);
  for (let i = 0; i < field.length; i += 4) {
    const tone = 231 + (field[i] - 128) * .33 +
      (field[i] - field[(i + 2052) % field.length]) * .9 + random() * 18;
    pixels.data.set([tone, tone, tone, 255], i);
  }
  ctx.putImageData(pixels, 0, 0);
  const map = new THREE.CanvasTexture(tile);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  // Vertical shale ribs and broken horizontal strata are painted in the
  // existing mountain atlas. They cost no fragment shader work at race time.
  const crag = document.createElement('canvas');
  crag.width = crag.height = 512;
  for (let y=0; y<512; y++) for (let x=0; x<512; x++) {
    const i = (y*512+x)*4;
    const drift = field[i] - 128;
    const k = ((y>>2)*512 + ((x*3 + y + (drift*.52|0))&511))*4;
    const ridge = field[k]-field[k+48];
    const shelf = field[(((y*6+(drift*.65|0))&511)*512 + x)*4]-128;
    const tone = 232 + .4*ridge + .22*drift + .19*shelf + (field[i] - field[(i+2052)%field.length]);
    pixels.data[i] = tone - 6;
    pixels.data[i+1] = tone;
    pixels.data[i+2] = tone + 7;
  }
  crag.getContext('2d')!.putImageData(pixels,0,0);
  const rockMap = new THREE.CanvasTexture(crag);
  rockMap.wrapS = rockMap.wrapT = THREE.RepeatWrapping;
  rockMap.colorSpace = THREE.SRGBColorSpace;
  // Give each view its own skyline. Low passes face the sun and the
  // gatehouse. A pair of crags frames the far side of the causeway.
  const profile = [
    [0,205],[11,142],[21,90],[34,160],[43,267],[47,232],[54,344],[59,316],
    [73,126],[81,97],[90,178],[96,236],[101,224],[106,307],[110,317],[118,151],
    [133,205],[140,167],[155,302],[165,187],[177,118],[192,234],[202,293],
    [218,173],[227,305],[236,270],[248,122],[254,119],[269,270],[276,202],
    [282,231],[294,108],[310,230],[316,292],[323,248],[336,134],[350,275],[360,205],
  ];
  function crest(t:number) {
    const a = (t+1)%1 * 360;
    let k = 1;
    while (profile[k][0] < a) k++;
    const [x,y] = profile[k-1], [end,h] = profile[k];
    const f = (a-x)/(end-x);
    return lerp(y,h,.73*f+.27*smoothstep(f,0,1));
  }
  // All segment counts divide evenly into the eight frustum-culled arcs.
  const ranges = track.highland ? [[0,352,10],[1,480,15],[2,880,30]] : [[0,544,12],[2,768,24]];
  for (const [layer,n,steps] of ranges) {
    const alpine = layer === 2;
    const points: number[] = [], colors: number[] = [], faces: number[] = [];
    const normal = new THREE.Vector3();
    const sun = track.sunDirection;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const angle = t * Math.PI * 2;
      const a = t + .235 * layer;
      const drift = .023 * wave(a,5,216) + .009 * wave(a,11,224);
      const shoulder = wave(a,14,44);
      for (let j = 0; j <= steps; j++) {
        const v = j / steps;
        const stone = (i % n * 71 + j * 11) % values.length;
        let radius:number, elevation:number;
        if(track.highland){
          // Offset successive spurs along the slope. Each ridge ends in
          // its own valley instead of flowing straight down to the lake.
          const b = a + v * drift + .008*Math.sin(v*8+a*25.132741)*v;
          const spur = wave(b,25,253) + .4 * wave(b,66,322);
          const rib = 1 - Math.abs(wave(b+.005*v,47,435) + .19*wave(b,111,562));
          const shelf = wave(b+.004*v,189,745) + .43*wave(b,396,990);
          const summit = alpine ? crest(b-.235*layer) + 25*spur + 9*shelf + 4*values[stone]
            : layer ? 117 + 52*shoulder + 39*spur + 7*shelf
            : 66 + 32*shoulder + 20*spur + 5*shelf;
          const apron=Math.sin(v*Math.PI);
          const ravine=Math.max(0,.32-rib)*Math.sin(Math.PI*v);
          const folds=spur*.69+rib-.58-1.35*ravine;
          radius = (alpine ? 1190-305*v : layer ? 1030-191*v : 914-141*v)
            + (alpine ? 48 : 31)*shoulder - (alpine ? 50 : 29)*folds*apron;
          elevation = summit*(1-v) - 46*v + apron*((alpine ? 45 : layer ? 26 : 13)*folds
            + (alpine ? 8 : 3)*(shelf+values[stone]));
        }else{
          const u = t + (alpine ? 0 : .31) + v * (.006 + .007 * wave(t, 17, 426));
          const mass = wave(u, 9, 0) * .58 + wave(u, 21, 9) * .38;
          const spur = wave(u, 46, 30) * .66 + wave(u, 97, 76) * .34;
          const detail = wave(u + v * .002, 202, 173) * .59 + wave(u, 431, 495) * .41;
          const fold = 1 - Math.abs(spur) * 1.85;
          const h = alpine
            ? 149 + mass * 134 + fold * 45 + detail * 23 + values[stone] * 5
            : 71 + mass * 38 + spur * 16 + detail * 5;
          radius = alpine
            ? 1025 - 303 * v + 45 * mass - 68 * fold * Math.sin(v * 2.7) + detail * 9
            : 717 - 219 * v + 27 * mass + 15 * spur + detail * 5;
          elevation = h * (1 - v) - 19 * v + Math.sin(v * Math.PI) *
            (alpine ? 19 * spur + values[stone] * 6 : 12 * mass + values[stone] * 2);
        }
        points.push((track.highland ? 260 : -160) + radius * Math.cos(angle),
          elevation, (track.highland ? 20 : -100) + radius * Math.sin(angle));
        if (i < n && j < steps) {
          const p = i * (steps + 1) + j, q = p + steps + 1;
          faces.push(p, p + 1, q, q, p + 1, q + 1);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geo.setIndex(faces);
    geo.computeVertexNormals();
    const tint = new THREE.Color(), high = new THREE.Color();
    const stone = new THREE.Color(alpine ? 0xa3adc2 : 0x367e52);
    const cap = new THREE.Color(alpine ? 0xfffefa : 0xb0d55b);
    const haze = new THREE.Color(alpine ? 0x92c7ec : 0x32759c);
    // Bake golden light and blue-violet atmospheric perspective into
    // the mountain vertices. Keep the foreground hills cooler than the
    // bracken on the middle ridge, with pale backlight in the passes.
    if(track.highland){
      stone.setHex([0x94a94e,0xe99857,0xffad76][layer]);
      cap.setHex(alpine ? 0xfff4cf : 0xffcf65);
      haze.setHex([0xadc7d7,0xb3b4cf,0xf5bfbd][layer]);
    }
    for (let k = 0; k < points.length / 3; k++) {
      const y = points[k * 3 + 1];
      normal.fromBufferAttribute(geo.attributes.normal, k);
      const light = smoothstep(normal.dot(sun), .03, .96);
      const fleck = values[k % (n * (steps + 1)) % values.length];
      if(track.highland){
        const grade=smoothstep(normal.dot(sun)+.15*fleck,-.19,.82);
        const fade=1-smoothstep(y,20,alpine?258:layer?163:115);
        const rim=smoothstep(normal.y+.12*fleck,.52,.98);
        tint.setHex(alpine?0x364883:layer?0x344877:0x164653).lerp(stone,alpine?.81*grade:grade);
        if(alpine){
          const snow=smoothstep(y+32*rim+fleck*17,297,319)*(.35+.65*rim);
          tint.lerp(high.setHex(0xbbc8e6).lerp(cap,grade),snow);
        }else{
          tint.lerp(high.setHex(layer?0x776889:0x3b7261).lerp(cap,grade),rim*.52);
        }
        tint.lerp(haze,(alpine ? .09 : layer ? .08 : .05) + fade*(alpine ? .6 : layer ? .55 : .46));
      } else if (alpine) {
        // Keep shaded gullies readable when the circuit's distance fog would
        // otherwise flatten the skyline into a single pale silhouette.
        const snow = smoothstep(y + 65 * (normal.y - .6) + fleck * 24, 157, 178);
        tint.setHex(0x253f70).lerp(stone, light)
          .lerp(high.setHex(0xa9cbee).lerp(cap, light), snow)
          .lerp(haze, .10 + .65 * (1 - smoothstep(y, 25, 177)));
      } else {
        const grass = smoothstep(y + fleck * 9, 26, 97);
        tint.setHex(0x174e52).lerp(stone, light)
          .lerp(high.setHex(0x377a57).lerp(cap, light), grass)
          .lerp(haze, .27 * (1 - grass));
      }
      tint.multiplyScalar(1.05 + fleck * .08);
      colors.push(tint.r, tint.g, tint.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const material = new THREE.MeshBasicMaterial({
      map: alpine ? rockMap : map, side: THREE.DoubleSide, vertexColors: true, fog: !track.highland && !alpine,
    });
    terrainMap(material,alpine?124:82);
    // Share the complete ring's normals and buffers across independently
    // culled arcs. Include the common end row so seams stay in both bounds.
    const point = new THREE.Vector3();
    const arc = n / 8;
    for (let start = 0; start < n; start += arc) {
      const section = new THREE.BufferGeometry();
      for (const name of ['position','color']) section.setAttribute(name, geo.attributes[name]);
      section.setIndex(geo.index);
      section.setDrawRange(start * steps * 6, arc * steps * 6);
      const bounds = new THREE.Box3();
      for (let i = start * (steps + 1); i < (start + arc + 1) * (steps + 1); i++) {
        bounds.expandByPoint(point.fromBufferAttribute(geo.attributes.position, i));
      }
      section.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
      const ridge = new THREE.Mesh(section, material);
      ridge.renderOrder = 2;
      track.group.add(ridge);
    }
  }
}

// Paint branch sprays once. The light breaks into small needles along each
// edge and broad, dark masses inside so it still reads well at lower mip levels.
function treeCards(pine: boolean, random: () => number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d')!;
  const trunk = c.createLinearGradient(242, 0, 270, 0);
  trunk.addColorStop(0, '#2d1c19');
  trunk.addColorStop(.6, '#563625');
  trunk.addColorStop(1, '#8b653b');
  c.fillStyle = trunk;
  c.beginPath();
  c.moveTo(243, 512);
  c.lineTo(255, 25);
  c.lineTo(270, 512);
  c.fill();
  const palette = pine
    ? ['#061e22','#0c3428','#15502e','#296932','#4d8a2e','#74a735','#a2cb43','#d6ed71']
    : ['#092930','#104839','#1c6435','#347d31','#589c30','#7db536','#aed744','#d4ea64'];
  function spray(x: number, y: number, width: number, depth: number, sun: number) {
    for (let j = 0; j < 115; j++) {
      const angle = random() * Math.PI * 2, r = Math.sqrt(random());
      const u = Math.cos(angle) * r, v = Math.sin(angle) * r;
      const light = sun - v * 1.5 - u * .7 + random() * 2;
      c.fillStyle = palette[THREE.MathUtils.clamp(Math.floor(light), 0, 7)];
      const size = (.065 + random() * .14) * width;
      c.beginPath();
      c.ellipse(x + width * u, y + depth * v, size, size * (pine ? .43 : .67),
        (random() - .5) * 1.8, 0, Math.PI * 2);
      c.fill();
    }
  }
  if (pine) {
    for (let i = 0; i < 90; i++) {
      const h = 1 - i / 90, dir = i % 2 ? -1 : 1;
      const length = (23 + 181 * Math.pow(h, .77)) * (.45 + random() * .55);
      const base = 12 + h * 382;
      const light = 3.6 - 2.6 * h - dir * .56 + random() * 1.24;
      for (let j = 0; j <= 8; j++) {
        const t = j / 8;
        const x = 256 + dir * t * length;
        const y = base + length * t * (.47 - .21 * t) - random() * 9;
        const spread = (13 + h * 26) * (1 - .52 * t);
        spray(x, y, spread, spread * .7, light + t * 1.52 - .8);
      }
    }
  } else {
    for (let i = 0; i < 140; i++) {
      const a = random() * Math.PI * 2, d = Math.sqrt(random());
      const x = 256 + 184 * d * Math.cos(a), y = 226 + 150 * d * Math.sin(a);
      const size = 25 + random() * 34;
      spray(x, y, size, size * .92, 2.7 - (x - 256) / 140 - (y - 220) / 72 + random());
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  // Generate the art before planting to preserve the random sequence, but
  // allocate GPU buffers only after we know how many cards survived culling.
  const cards: {matrix: THREE.Matrix4, tint: THREE.Color}[] = [];
  return {
    cards,
    build() {
      const trees = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ map, alphaTest: .42, side: THREE.DoubleSide }), cards.length);
      cards.forEach(({matrix, tint}, i) => {
        trees.setMatrixAt(i, matrix);
        trees.setColorAt(i, tint);
      });
      trees.renderOrder = 1;
      return trees;
    },
  };
}

export function addWoodland(track: SpeedwayTrack) {
  let seed = 839;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const closeTrees: THREE.Matrix4[][]=[[],[],[]];
  const oaks = treeCards(false, random);
  const pines = treeCards(true, random);
  const shadows = document.createElement('canvas');
  shadows.width = shadows.height = 1536;
  const shade = shadows.getContext('2d')!;
  const density = shadows.width / 1024;
  shade.scale(density, density);
  shade.fillStyle = '#ffffff';
  shade.fillRect(0, 0, 1024, 1024);
  shade.translate(512 + 160, 512 + 100);
  const shadow = (x: number, z: number, w: number, d: number, color: string) => {
    shade.fillStyle = color;
    shade.beginPath();
    shade.ellipse(x, z, w, d, .59, 0, Math.PI * 2);
    shade.fill();
  };
  const tracksideBoards = [.301, .356, .539, .583, .658];
  for (let i = 0; i < 1050; i++) {
    // The two steeper straights carry a second row of conifers just beyond
    // the barrier, opening out onto the wheel and the grandstands.
    const forest = i >= 770;
    const u = forest ? (i < 890 ? .295 + (i - 770) * .114 / 120 : .496 + (i - 890) * .157 / 160)
      : (i + random()) / 770;
    const sample = track.sampleAt(track.totalLength * u);
    const outer = forest ? i % 2 === 0 : i % 5 !== 0;
    let distance = forest ? (outer ? 1 : -1) * (24 + random() * 21)
      : outer ? 48 + random() * 107 : -46 - random() * 39;
    // Leave the angled signs and the approach sightlines clear, including
    // the width of a full crown on the nearest row.
    if (outer && forest && tracksideBoards.some(board =>
      Math.abs((board - u) * track.totalLength - 6) < 24)) distance += 17;
    const p = sample.pos.clone().addScaledVector(sample.right, distance);
    const pine = forest || random() < .59;
    const trees = pine ? pines : oaks;
    let height = forest ? 18 + random() * 19 : outer ? 14 + random() * 26 : 9 + random() * 12;
    // Preserve the first turn's open view of the wheel.
    if (Math.abs(p.x - 3) < 53 && p.z < -355 && p.z > -431) height *= .46;
    const width = height * (pine ? .43 + random() * .29 : .71 + random() * .48);
    p.y = height / 2 + groundHeight(p.z) - .19;
    const angle = outer && distance > 96
      ? Math.atan2(-sample.right.x, -sample.right.z) + random() * .9 - .45
      : random() * Math.PI;
    // Group nearby crowns by local soil and exposure, keeping the seeded positions.
    const grove = Math.sin(p.x*.071 + Math.sin(p.z*.05)) * Math.cos(p.z*.033);
    const tint = new THREE.Color().setHSL((pine ? .27 : .19) + random() * .09 + grove*.033,
      .33 + .09*grove, .57 + random() * .29 + .065*grove);
    if(!outer && ((u>.14 && u<.408) || (u>.49 && u<.75))) continue;
    // Reserve branched crowns for trees close to the barrier.
    const detailed=forest || Math.abs(distance)<61;
    if(detailed){
      const m=new THREE.Matrix4().makeRotationY(angle);
      m.scale(new THREE.Vector3(width,height,width)).setPosition(p.x,p.y-height/2,p.z);
      m.elements[4] += .048*height*grove;
      closeTrees[pine ? i%2 : 2].push(m);
    }
    const cards = detailed ? 0 : outer && distance > 96 ? 1 : 2;
    for (let j = 0; j < cards; j++) {
      const m = new THREE.Matrix4().makeRotationY(angle + j * Math.PI / 2);
      m.scale(new THREE.Vector3(width*(1 + .16*grove), height, 1)).setPosition(p);
      // Shear the top while keeping the trunk rooted.
      const lean = .045 * Math.sin(p.x*3.7 + p.z);
      m.elements[4] += lean*height;
      m.elements[12] += lean*height*.5;
      trees.cards.push({matrix: m, tint});
    }
    shadow(p.x, p.z, width * .23, width * .17, '#565656af');
    shadow(p.x - height * .32, p.z - height * .21, width * .61, width * .38, '#101010bf');
    shadow(p.x - height * .37, p.z - height * .27, width * .64, width * .43, '#42424265');
  }
  const foliage=treeMaterial();
  closeTrees.forEach((group,species)=>{
    if(!group.length)return;
    const trees=new THREE.InstancedMesh(treeModel(species,species===1),foliage,group.length);
    group.forEach((m,i)=>{
      trees.setMatrixAt(i,m);
      trees.setColorAt(i,new THREE.Color(.96+.2*Math.sin(i),1.08+.14*Math.cos(i*7),.89+.15*Math.sin(i*3)));
    });
    trimScenery(trees,8);
    track.group.add(trees);
  });
  addRockCut(track, foliage);
  track.group.add(oaks.build(), pines.build());
  // The red channel holds tree shade. Paint the infield in the two spare
  // channels using the same world coordinates, at 1.5 texels per metre.
  for (const distance of [246, 410, 1320]) {
    const {pos, right} = track.sampleAt(distance);
    const centre = pos.clone().addScaledVector(right, -43);
    shade.save();
    shade.translate(centre.x, centre.z);
    shade.rotate(Math.atan2(right.z, right.x) - .56);
    shade.transform(.84, 0, -.18, 2.35, 0, 0);
    shade.fillStyle = '#ff00ff';
    shade.fillRect(-20,-9,40,18);
    shade.fillStyle = '#ffff00';
    shade.fillRect(-20,-9,40,1.3);
    shade.fillRect(-20,7.7,40,1.3);
    for (let i=-1;i<=1;i++) {
      const x = i * 8;
      shade.beginPath();
      shade.moveTo(x-3.3,-5.5); shade.lineTo(x+3.3,-5.5);
      shade.lineTo(x+3.3,-3); shade.lineTo(x,5.5);
      shade.lineTo(x-3.1,5.5); shade.lineTo(x+.3,-2.9);
      shade.lineTo(x-3.3,-2.9); shade.fill();
    }
    for (let i=0;i<3;i++) for(let j=0;j<4;j++) if((i+j)%2===0) {
      for(const side of [-1,1]) shade.fillRect(side*(13+2*i),-4+2*j,2*side,2);
    }
    shade.restore();
  }
  const aoMap = new THREE.CanvasTexture(shadows);
  const extent = 2400 / 1024;
  aoMap.repeat.setScalar(extent);
  aoMap.offset.setScalar((1 - extent) * .5);
  return aoMap;
}

// A cut through the ridge on the approach to the tunnel.
function addRockCut(track: SpeedwayTrack, foliage: THREE.Material) {
  let seed=45;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const tile=document.createElement('canvas');
  tile.width=tile.height=512;
  const ctx=tile.getContext('2d')!;
  const pixels=ctx.createImageData(512,512);
  const field=noise(512,512,random);
  // Fractured limestone with weathered seams. The layer boundaries wander
  // with the noise, with sun on the lip and a narrow occluded underside.
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
    const i = (y * 512 + x) * 4;
    const value = field[i];
    const edge = value - field[(i + 2056) % field.length];
    const band = (y + value * .36 + 11 * Math.sin(x * Math.PI / 256)) / 51.2;
    const depth = band - Math.floor(band);
    const lip = THREE.MathUtils.smoothstep(depth, .81, 1) * 27 -
      51 * (1 - THREE.MathUtils.smoothstep(depth, 0, .16));
    const seam = (x + value * .43 + 21 * Math.sin(y * Math.PI / 128)) / 102.4;
    const crack = Math.max(0, 1 - Math.abs(seam - Math.round(seam)) * 26);
    const tone = 165 + edge * 1.49 + (value - 125) * .89 + random() * 17 + lip * 1.35 - crack * 83;
    pixels.data.set([tone * 1.04, tone, tone * .96 + 4, 255], i);
  }
  ctx.putImageData(pixels,0,0);
  const map=new THREE.CanvasTexture(tile);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.colorSpace=THREE.SRGBColorSpace;
  const xyz:number[]=[],idx:number[]=[],colors:number[]=[];
  let groveSeed = 202;
  const groveRandom = () => (groveSeed = groveSeed * 16807 % 2147483647) / 2147483647;
  const saplings: {matrix:THREE.Matrix4,tint:THREE.Color}[]=[];
  function sapling(p: THREE.Vector3, size: number) {
    const angle = groveRandom() * Math.PI;
    const tint = new THREE.Color().setHSL(.24 + groveRandom() * .1, .34, .64 + groveRandom() * .29);
    const matrix = new THREE.Matrix4().makeRotationY(angle);
    matrix.scale(new THREE.Vector3(.7 * size, size, .7 * size)).setPosition(p.x, p.y - .08 * size, p.z);
    saplings.push({matrix,tint});
  }
  for(let i=0;i<=96;i++){
    const t=i/96;
    const frame=track.sampleAt(track.totalLength*(.285+.232*t));
    const peak = 8 + Math.sin(t * Math.PI) *
      (43 + 10 * Math.sin(i * .19) + 7 * Math.sin(i * .099 + 2) + random() * 2.25);
    const setback = 9 * (1 - THREE.MathUtils.smoothstep(Math.abs(frame.s - track.totalLength * .356), 14, 39));
    const distance = 27 + setback + Math.cos(i * .32) * 4;
    for(let j=0;j<=6;j++){
      const p=frame.pos.clone().addScaledVector(frame.right,distance+j*1.45+random()*3);
      const contour = 1.6 * Math.sin(i * .22 + j * 1.8) + Math.sin(i * .14 - j * .8);
      p.y += j * peak / 6 - 8 + contour + random() * .95;
      if (j === 0) p.y = groundHeight(p.z) - 1.2;
      xyz.push(...p.toArray());
      if (j === 6 && groveRandom() < .76) sapling(p, 8 + groveRandom() * 13);
      const shade=(.49+random()*.48) * (.83 + .17*Math.sin(i*.57+j*.33))
        * (j<2?.64:1);
      const moss = j === 6 || j === 0 || (j === 5 && groveRandom() < .35);
      colors.push(...(moss ? [.19, .49, .082] : [shade, shade * .99, shade * 1.04]));
      const v=i*7+j;
      if(i<96 && j<6) idx.push(v,v+1,v+7,v+7,v+1,v+8);
    }
  }
  // Cut terraces into the shoulder. Each shelf is grown from the actual rock
  // vertices so it stays attached as the track climbs and the banking changes.
  let terraceSeed = 775;
  const shelfRandom = () => (terraceSeed = terraceSeed * 16807 % 2147483647) / 2147483647;
  for (const [start,end,row] of [[7,23,3],[15,31,5],[26,47,2],[35,55,4],[45,68,5],[61,79,3]]) {
    const first = xyz.length / 3;
    for (let i = start; i <= end; i++) {
      const t = (i - start) / (end - start);
      const rim = Math.sin(t * Math.PI);
      const side = track.sampleAt(track.totalLength*(.285+.232*i/96)).right;
      const base = new THREE.Vector3().fromArray(xyz, (i*7 + row)*3);
      const depth = (.6 + rim * (3.7 + shelfRandom()*2.6));
      const edge = base.clone().addScaledVector(side,-depth);
      edge.y += .4 * rim;
      const clearBoard = Math.abs((.285 + .232 * i / 96 - .356) * track.totalLength) > 24;
      if (clearBoard && rim > .25 && groveRandom() < .7) {
        sapling(edge.clone().lerp(base, .28), 5 + groveRandom() * 11);
      }
      const back = base.clone().addScaledVector(side,2);
      const foot = new THREE.Vector3().fromArray(xyz,(i*7+row-1)*3).addScaledVector(side,1);
      const lip = edge.clone().addScaledVector(side,.45);
      lip.y -= .65 + rim*1.25;
      const shade = .64 + shelfRandom()*.29;
      for(const [j,p] of [back,edge,lip,foot].entries()) {
        xyz.push(...p.toArray());
        if(j<2) colors.push(.27*shade,.54*shade,.115*shade);
        else {
          const occlusion=j===2?.93:.39;
          colors.push(shade*occlusion,shade*occlusion*.91,shade*occlusion*.84);
        }
        if(i===end || j===3) continue;
        const v = first + (i-start)*4+j;
        idx.push(v,v+1,v+4,v+4,v+1,v+5);
      }
    }
  }
  // Broken limestone buttresses grow out of the cut. Use hard normals on the facets.
  const slab=new THREE.DodecahedronGeometry(1);
  const v=new THREE.Vector3(), n=new THREE.Vector3();
  for(let i=5;i<49;i+=2){
    const row=i%3+1, centre=new THREE.Vector3().fromArray(xyz,(i*7+row)*3);
    const yaw=.37*Math.sin(i*4), size=2.4+1.3*Math.sin(i*1.2);
    for(let j=0;j<slab.attributes.position.count;j++){
      v.fromBufferAttribute(slab.attributes.position,j);
      v.set(v.x*size,v.y*(5+size),v.z*size*1.45).applyAxisAngle(THREE.Object3D.DEFAULT_UP,yaw).add(centre);
      n.fromBufferAttribute(slab.attributes.normal,j).applyAxisAngle(THREE.Object3D.DEFAULT_UP,yaw);
      const tone=.57+.23*n.y+.08*Math.sin(i);
      colors.push(...(n.y>.65?[.24,.46,.096]:[tone,tone*.94,tone*.86]));
      idx.push(xyz.length/3);xyz.push(...v.toArray());
    }
  }
  // A continuous terrain shell joins the hillside to both concrete portals.
  // All samples in the span above the roadway stay above the tunnel ceiling.
  const firstRock = xyz.length / 3;
  const width = 24, length = 26;
  const crown = (x: number, z: number) =>
    26 + 10 * Math.sin(Math.PI * z) + 5 * Math.sin(6 * x + z * 4) +
    3 * Math.sin(15 * x + z * 7) + 10 * x + random() * 4;
  for (let i = 0; i <= length; i++) {
    const t = i / length;
    const s = THREE.MathUtils.lerp(track.tunnelEntry, track.tunnelExit, t);
    const f = track.sampleAt(s);
    for (let j = 0; j <= width; j++) {
      const u = j / width;
      const shoulder = Math.abs(u - .5) * 2;
      const x = (u - .5) * 91 + random() * 1.6;
      const base = i===0
        ? 1+12.1*Math.sqrt(Math.max(0,1-(x/19.5)**2))-24*THREE.MathUtils.smoothstep(Math.abs(x),19.5,25)
        : Math.abs(x) < 21 ? 13.8 : -23;
      const rim = THREE.MathUtils.smoothstep(shoulder, .61, 1);
      const elevation = THREE.MathUtils.lerp(crown(u, t), -25, rim);
      const portal = i === 0 || i === length;
      const y = portal ? base : elevation;
      const p = f.pos.clone().addScaledVector(f.right, x).addScaledVector(f.up, y);
      xyz.push(...p.toArray());
      const shade = .59 + random() * .4;
      const grass = y > 23 && i > 0 && i < length;
      if (grass && ((i === 1 || i === length - 1) || groveRandom() < .16)) {
        sapling(p, 8 + groveRandom() * 15);
      }
      colors.push(...(grass ? [.32, .59, .16] : [shade, shade * .95, shade * .91]));
      const v = firstRock + i * (width + 1) + j;
      const next = v + width + 1;
      if (i < length && j < width) idx.push(v, v + 1, next, next, v + 1, next + 1);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const trees=new THREE.InstancedMesh(treeModel(0,true),foliage,saplings.length);
  saplings.forEach(({matrix,tint},i)=>{
    trees.setMatrixAt(i,matrix);
    trees.setColorAt(i,tint);
  });
  track.group.add(trees);
  const limestone=new THREE.MeshLambertMaterial({map,vertexColors:true,side:THREE.DoubleSide});
  terrainMap(limestone,15);
  track.group.add(new THREE.Mesh(geo,limestone));
}

export function addRubber(track:SpeedwayTrack) {
  const xyz:number[]=[],indices:number[]=[],colour:number[]=[];
  const runs:{box:THREE.Box3,start:number,end:number}[]=[];
  for(const entry of track.coast ? [.032,.059,.103,.15,.3,.373,.49,.6,.665,.72,.77,.865] : track.canyon ? [.09,.195,.33,.474,.505,.731,.785,.866,.938] : track.highland ? [.25,.30,.73,.817,.879] : [.118,.193,.641,.758,.84]){
    const start=indices.length,first=xyz.length;
    for(let line=0;line<5;line++) for(const wheel of [-.83,.83]){
      const count=40+line*4;
      for(let i=0;i<=count;i++){
        const t=i/count;
        const s=track.totalLength*entry+i*2+line*6;
        let offset=wheel+(track.highland && entry!==.817 ? -1 : 1)*(4-line*1.86-5*Math.sin(Math.PI*t*.85+line*.28));
        const braking=track.canyon ? entry===.474 : !track.highland && (entry===.641 || entry===.758);
        if(track.canyon || track.coast){
          // Trace the outside setup, turn-in and exit onto the asphalt.
          // Sampling the signed bend keeps successive S curves distinct.
          const turn=(d:number)=>Math.tanh(175*track.sampleAt(s+d,true).curvature);
          const stagger=(line-2)*1.35;
          const apex=(turn(-16)+2*turn(0)+turn(16))*.25;
          const approach=turn(66+line*4);
          offset=wheel+stagger+5.8*apex-2.9*(approach-apex)*(1-Math.abs(apex))
            +.42*Math.sin(t*5+line*.8);
          if(braking)offset=wheel+stagger+4.2-6.7*t*t+.24*Math.sin(6*t+line);
        }else if(braking)offset=wheel+4.7-line*1.08-8.1*t*t+.22*Math.sin(t*7+line);
        const v=xyz.length/3;
        for(const edge of [-.135,.135]){
          xyz.push(...track.trackToWorld(s,offset+edge,.021).toArray());
          colour.push(.04,.046,.056,(braking?.43:.24)*Math.sin(t*Math.PI)*(.75+.25*Math.sin(i*3.3)));
        }
        if(i<count) indices.push(v,v+1,v+2,v+1,v+3,v+2);
      }
    }
    if(track.coast){
      const box=new THREE.Box3(),point=new THREE.Vector3();
      for(let i=first;i<xyz.length;i+=3)box.expandByPoint(point.fromArray(xyz,i));
      runs.push({box:box.expandByScalar(.1),start,end:indices.length});
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colour,4));
  g.setIndex(indices);
  const marks=new THREE.Mesh(g,new THREE.MeshBasicMaterial({
    transparent:true,vertexColors:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  }));
  if(track.coast){
    // One transparent draw, preserving the original blending order. Recompute
    // from the full set for every camera, including rear view and mirror.
    marks.name='Bay tyre marks';
    const matrix=new THREE.Matrix4(),frustum=new THREE.Frustum();
    marks.onBeforeRender=(_renderer,_scene,camera)=>{
      matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(marks.matrixWorld);
      frustum.setFromProjectionMatrix(matrix);
      let lo=0,hi=runs.length-1;
      while(lo<=hi&&!frustum.intersectsBox(runs[lo].box))lo++;
      while(hi>=lo&&!frustum.intersectsBox(runs[hi].box))hi--;
      if(lo>hi)g.setDrawRange(0,0);
      else g.setDrawRange(runs[lo].start,runs[hi].end-runs[lo].start);
    };
  }
  track.group.add(marks);
}
