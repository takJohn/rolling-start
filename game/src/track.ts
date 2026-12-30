import {trimScenery} from './sceneryBounds';
import { tunnelPalette } from './harbourLighting';
import {onApron} from './harbourApron';
import { addCourseProps } from './courseProps';
import { addMountainRanges, addRubber, addWoodland, groundHeight, paintClouds } from './landscape';
import * as THREE from 'three';
import {
  createCurbTexture,
  createGrassTexture,
  createRoadTexture,
  createRacingLineTexture,
  createStartLineTexture,
  createWallTexture,
} from './textures';

// Distance and lateral offset of the main tyre path, in metres. The pack
// opens out after the keep and crosses left just before the Pine S apex.
// These are paint coordinates only, independent of rival and player physics.
const cairnLine = [[0,-2],[172,-5.1],[332,5.9],[505,-3.4],[676,6.9],[767,6.4],
  [898,-2.7],[1040,-1],[1175,3.6],[1318,-5.6],[1500,5.7],[1620,6.3],
  [1750,4.1],[1880,6.3],[2002,5.2],[2095,-5.8],[2238,6.2],[2340,4.6],[2450,-2]];

function cairnApex(s: number) {
  const i = cairnLine.findIndex(p => p[0] > s);
  if (i < 1) return cairnLine[0][1];
  const a = cairnLine[i - 1], b = cairnLine[i];
  return THREE.MathUtils.lerp(a[1], b[1], THREE.MathUtils.smoothstep(s, a[0], b[0]));
}

// Visible lower-line consist in the unmirrored, authored scene frame.
export interface RailSound {
  x:number; z:number; minX:number; maxX:number; speed:number; exposure:number;
}

export interface TrackSample {
  s: number;
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  bank: number;
  curvature: number;
}

interface Switchback {
  brake:number;
  apex:number;
  exit:number;
  apexSpeed:number;
  // Braking ends this far before the apex. Pickup is a signed offset from it (metres).
  brakingProfile?:{approach:number,pickup:number};
  right?:boolean;
}

// Each transverse row lists its position and the centres of solid columns
// in authored coordinates. Gaps between them have no collision boundaries.
export interface PillarHall {
  radius:number;
  rows:readonly (readonly [number,number,number,number])[];
}
export interface Circuit {
  hall?: PillarHall;
  id: string;
  name: string;
  laps: number;
  gridSpacing?: number;
  gridStagger?: number;
  metresPerUnit?: number; // world metres per authored unit of road and scenery
  fieldPace?: {AT:number, MT:number, variation:number, linkedPenalty?:number, poleTaper?:number, poleTrim?:{AT:number, MT:number}, midfieldBoost?:number, leaderTrim?:number};
  rearLaneBias?: number;
  // Per-side reduction in authored coordinates, before scene scaling.
  roadInset?: (s:number)=>number;
  finishLane?: (s:number,x:number)=>number; // authored coordinates, after the flag only
  frontPack?: {manualCommitment?:{pole:number, pack:number, sweeper:number}, fixedOffsets?:readonly number[], straight:number, corner:number, qualifying:number, compression:number, spread?:number, openingPace?:number,
    qualifyingTrim?:{AT:number,MT:number,pole:number}};
  linkedBends?: number; // fraction where rivals start setting up for the esses
  practiceReversal?: number;
  chicanes?: [number,number,number][]; // entry, exit and target speed in m/s
  switchbacks?: Switchback[]; // additional AI envelopes, in race metres
  switchback?: Switchback; // primary practice corner
  samples: number;
  route(section: (ax:number, az:number, bx:number, bz:number, x:number, z:number)=>void): void;
  smoothRadius?: number; // metres of Gaussian smoothing at section joins
  altitude?: (distance:number)=>number;
  recordId?: string;
  daySun?: [number,number,number];
  lateSun?: [number,number,number];
  terrain?: 'canyon' | 'coast' | 'harbour';
  introView?: [number,number,number,number,number,number];
  victoryOrbit?: number[][];
  bendPreview?: boolean;
  overpass?: number;
  difficulty?: string;
  profile: number[][]; // fraction, altitude, banking in radians
  gallery?: [number,number];
  tunnel: [number,number];
  checkpoint: number;
  checkpoints?: number[];
  practice: [number,number,number];
  initialTime?: number;
  bonuses: number[];
  scenery(track:SpeedwayTrack): (dt:number,s?:number,lap?:number,player?:THREE.Vector3)=>void;
}

export const bluewater: Circuit = {
  // Stagger the two columns, with room to pass between consecutive rows.
  gridSpacing:20, gridStagger:8, rearLaneBias:.9,
  fieldPace:{AT:4.5,MT:4.65,variation:.42,poleTaper:28.4,poleTrim:{AT:1.9,MT:2.65},
    midfieldBoost:3.7,leaderTrim:.3},
  id:'bluewater', name:'Bluewater Park', difficulty:'Beginner', laps:8, samples:720,
  route(section) {
    section(0,-48, 0,-100, 0,-150);
    section(0,-266, -94,-360, -210,-360);
    section(-350,-360, -455,-228, -409,-82);
    section(-378,16, -312,85, -237,148);
    section(-136,233, 0,181, 0,62);
    section(0,40, 0,20, 0,0);
  },
  profile: [[0,0,0],[.095,0,.06],[.18,2,.27],[.30,6,.30],
      [.415,10,.27],[.52,12,.045],[.61,8,.04],[.70,5,.15],
      [.78,2,.28],[.855,1,.31],[.93,0,.15],[1,0,0]],
  tunnel:[.41,.49], checkpoint:.5, practice:[1015,1170,1450], bonuses:[12,15],
  scenery: track => addCourseProps(track),
};

export class SpeedwayTrack {
  public readonly samples: TrackSample[] = [];
  private readonly sampleIndex: Uint32Array;
  public readonly totalLength: number;
  public readonly roadHalfWidth = 13.5; // 27m wide speedway (classic 3-4 car wide arcade racing)
  public readonly curbWidth = 2.0;
  public readonly wallOffset = 15.6;
  public readonly group = new THREE.Group();
  public readonly checkpointS: number;
  public readonly tunnelEntry: number;
  public readonly tunnelExit: number;
  public readonly updateScenery: (dt: number,s?:number,lap?:number,player?:THREE.Vector3) => void;

  // For minimap rendering
  public readonly minimapPoints: Array<{ x: number; z: number }> = [];
  public readonly bounds = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };

  readonly sunDirection = new THREE.Vector3(255,178,104).normalize();
  get harbour() { return this.course.terrain === 'harbour'; }
  get canyon() { return this.course.terrain === 'canyon'; }
  get coast() { return this.course.terrain === 'coast'; }
  get technical() { return this.highland || this.canyon || this.coast || this.harbour; }
  get highland() { return this.course.id === 'cairn'; }
  railSound?: RailSound;
  roadside?: {
    reset():void;
    scrape(s:number,side:number,speed:number):void;
  };
  aircraft?: {rotor:number, pan:number, pass:number, jet:boolean};
  onTrainHorn?: (lap:number,direction:number)=>void;
  salute?: (reset:boolean)=>void;

  constructor(public readonly course: Circuit = bluewater) {
    const sun=course.daySun??course.lateSun;
    if(sun) this.sunDirection.set(...sun).normalize();
    const path = new THREE.CurvePath<THREE.Vector3>();
    let last = new THREE.Vector3();
    function section(ax:number, az:number, bx:number, bz:number, x:number, z:number) {
      const end = new THREE.Vector3(x,0,z);
      path.add(new THREE.CubicBezierCurve3(last,new THREE.Vector3(ax,0,az),new THREE.Vector3(bx,0,bz),end));
      last = end;
    }
    course.route(section);
    const N = course.samples;
    const rawPos: THREE.Vector3[] = [];
    const rawBank: number[] = [];
    const profile = course.profile;
    const length = path.getLength();
    for (let i=0; i<N; i++) {
      const t = i/N;
      const j = profile.findIndex(p => p[0] > t);
      const a = profile[j-1], b = profile[j];
      const f = THREE.MathUtils.smoothstep(t,a[0],b[0]);
      const pos = path.getPoint(t);
      pos.y = course.altitude?.(length*t) ?? THREE.MathUtils.lerp(a[1],b[1],f);
      rawPos.push(pos);
      rawBank.push(THREE.MathUtils.lerp(a[2],b[2],f));
    }

    // Round off curvature steps once at construction. Wrap the kernel around
    // the start line so both orientations use exactly the same continuous road.
    if (course.smoothRadius) {
      const sigma = course.smoothRadius*N/length;
      const half = Math.ceil(4*sigma);
      const weights = Array.from({length:2*half+1},(_,i)=>Math.exp(-.5*((i-half)/sigma)**2));
      const total = weights.reduce((a,b)=>a+b);
      const positions = rawPos.slice(), banks = rawBank.slice();
      for(let i=0;i<N;i++){
        const p=new THREE.Vector3();
        let bank=0;
        weights.forEach((weight,j)=>{
          const k=(i+j-half+N)%N;
          p.addScaledVector(positions[k],weight/total);
          bank+=banks[k]*weight/total;
        });
        rawPos[i]=p;
        rawBank[i]=bank;
      }
    }

    // Compute cumulative arc length & basis vectors
    let accumS = 0;
    const worldUp = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i < N; i++) {
      const prev = rawPos[(i - 1 + N) % N];
      const curr = rawPos[i];
      const next = rawPos[(i + 1) % N];

      if (i > 0) {
        accumS += curr.distanceTo(prev);
      }

      const tangent = new THREE.Vector3().subVectors(next, prev).normalize();
      const flatRight = new THREE.Vector3().crossVectors(tangent, worldUp).normalize();
      const flatUp = new THREE.Vector3().crossVectors(flatRight, tangent).normalize();

      // Apply banking rotation around tangent axis
      const bank = rawBank[i];
      const cosB = Math.cos(bank);
      const sinB = Math.sin(bank);

      // Positive bank tilts the outer (right) edge upward for a left turn
      const right = new THREE.Vector3()
        .addScaledVector(flatRight, cosB)
        .addScaledVector(flatUp, sinB)
        .normalize();
      const up = new THREE.Vector3().crossVectors(right, tangent).normalize();

      // Signed horizontal curvature
      const d1 = new THREE.Vector3().subVectors(curr, prev);
      const d2 = new THREE.Vector3().subVectors(next, curr);
      const ds = Math.max(0.01, (d1.length() + d2.length()) * 0.5);
      d1.y = 0;
      d2.y = 0;
      d1.normalize();
      d2.normalize();
      const crossY = d1.x * d2.z - d1.z * d2.x; // >0 = right turn, <0 = left turn
      const curvature = crossY / ds;

      this.samples.push({
        s: accumS,
        pos: curr,
        tangent,
        right,
        up,
        bank,
        curvature,
      });

      if (i % 6 === 0) {
        this.minimapPoints.push({ x: curr.x, z: curr.z });
        if (curr.x < this.bounds.minX) this.bounds.minX = curr.x;
        if (curr.x > this.bounds.maxX) this.bounds.maxX = curr.x;
        if (curr.z < this.bounds.minZ) this.bounds.minZ = curr.z;
        if (curr.z > this.bounds.maxZ) this.bounds.maxZ = curr.z;
      }
    }

    this.totalLength = accumS + rawPos[0].distanceTo(rawPos[N - 1]);
    // Equal-distance bins give a starting sample only. The exact spline
    // brackets below also work after world scaling and reflection.
    this.sampleIndex = new Uint32Array(N);
    for (let bin = 0, i = 0; bin < N; bin++) {
      const s = bin * this.totalLength / N;
      while (i + 1 < N && this.samples[i + 1].s <= s) i++;
      this.sampleIndex[bin] = i;
    }
    this.checkpointS = this.totalLength * course.checkpoint;
    this.tunnelEntry = this.totalLength * course.tunnel[0];
    this.tunnelExit = this.totalLength * course.tunnel[1];

    this.buildMeshes();
    this.updateScenery = course.scenery(this);

    // Bake the entire authored scene at one scale, including the verge,
    // barriers and moving props. Cars, cameras and physics stay in metres.
    const scale=course.metresPerUnit ?? 1;
    if(scale!==1){
      this.worldScale=scale;
      const scene=new THREE.Group();
      if(this.group.children.length) scene.add(...this.group.children);
      scene.scale.setScalar(scale);
      this.group.add(scene);
      for(const sample of this.samples){
        sample.pos.multiplyScalar(scale);
        sample.s*=scale;
        sample.curvature/=scale;
      }
      for(const p of this.minimapPoints){p.x*=scale;p.z*=scale;}
      this.bounds.minX*=scale;this.bounds.maxX*=scale;
      this.bounds.minZ*=scale;this.bounds.maxZ*=scale;
      this.totalLength*=scale;this.checkpointS*=scale;
      this.tunnelEntry*=scale;this.tunnelExit*=scale;
      this.roadHalfWidth*=scale;this.wallOffset*=scale;this.curbWidth*=scale;
      const update=this.updateScenery;
      this.updateScenery=(dt,s=0,lap,player)=>update(dt,s/scale,lap,player);
    }
  }

  // Mesh construction uses authored coordinates. Convert only after the
  // scene and all distances have been baked into race metres.
  private worldScale = 1;
  public insetAt(s:number){
    return this.course.roadInset ? this.worldScale*this.course.roadInset(s/this.worldScale) : 0;
  }
  // Resolve the swept nose and tail against the circular plinths. Each
  // column uses its own tangent metric on the inside/outside of a bend.
  // Return signed lateral separation, leaving every open gap driveable.
  pillarPush(s:number,x:number,yaw:number,ds:number){
    return this.pillarHit(s,x,yaw,ds)?.push ?? 0;
  }
  pillarHit(s:number,x:number,yaw:number,ds:number){
    const hall=this.course.hall;
    if(!hall)return;
    const u=this.worldScale,rows=hall.rows;
    const station=s/u;
    if(station<rows[0][0]-8||station>rows[rows.length-1][0]+8)return;
    for(const row of rows){
      const offset=s-row[0]*u;
      if(Math.abs(offset)>7+Math.abs(ds))continue;
      const curve=this.sampleAt(row[0]*u,true).curvature;
      const sin=Math.sin(yaw),cos=Math.cos(yaw);
      const radius=hall.radius*u+1.18;
      for(let i=1;i<row.length;i++){
        const centre=row[i]*this.direction*u;
        const lateral=x-centre;
        if(Math.abs(lateral)>radius+1.45)continue;
        const metric=1-curve*centre;
        const z=offset*metric;
        let lo=Infinity,hi=-Infinity;
        for(let k=-2;k<=2;k++){
          const along=z+.68*k*cos;
          const gap=Math.abs(along)<Math.abs(ds*metric)&&along*ds>0?0:along;
          if(Math.abs(gap)>=radius)continue;
          const w=Math.sqrt(radius*radius-gap*gap),dx=.68*k*sin;
          lo=Math.min(lo,dx-w);hi=Math.max(hi,dx+w);
        }
        if(lateral>lo&&lateral<hi){
          const side=lateral>(lo+hi)/2?1:lateral<(lo+hi)/2?-1:this.direction;
          // Measure how squarely the leading end meets the crash drum.
          // Penetration alone varies with the simulation step.
          const nose=Math.abs(lateral-1.36*sin*Math.sign(ds*cos));
          const direct=this.harbour ? 1-THREE.MathUtils.smoothstep(nose/radius,.22,.84) : 0;
          return {push:(side>0?hi:lo)-lateral,direct};
        }
      }
    }
    return;
  }
  // Keep the racing line at the stripe, then steer into the convoy lanes.
  // Lapped traffic can start anywhere, including inside the hall.
  public runoutLane(s:number,x:number,dt:number,blend=1){
    const lane=this.course.finishLane;
    if(!lane)return x;
    const u=this.worldScale;
    const target=lane(s/u,x*this.direction/u)*this.direction*u;
    const move=THREE.MathUtils.damp(x,target,3,dt*blend)-x;
    const step=x+THREE.MathUtils.clamp(move,-12*dt,12*dt);
    const margin=this.halfWidthAt(s)-1.65;
    // Ease out of an existing scrape without teleporting at the flag.
    const edge=Math.max(margin,Math.abs(x)-12*dt);
    return THREE.MathUtils.clamp(step,-edge,edge);
  }
  public wallAt(s:number){return this.wallOffset-this.insetAt(s)}
  public halfWidthAt(s:number){return this.roadHalfWidth-this.insetAt(s)}
  public direction: 1 | -1 = 1;
  public onMirror?: () => void;

  // Reflect the baked scenery once. Keep the cars in a right-handed road frame
  // so steering, collisions and tyre loads run through the normal simulation.
  public setMirror(mirror: boolean) {
    const direction = mirror ? -1 : 1;
    if (direction === this.direction) return;
    this.direction = direction;
    this.group.scale.x = direction;
    this.sunDirection.x *= -1;
    for (const frame of this.samples) {
      frame.pos.x *= -1;
      frame.tangent.x *= -1;
      frame.up.x *= -1;
      frame.right.y *= -1;
      frame.right.z *= -1;
      frame.bank *= -1;
      frame.curvature *= -1;
    }
    for (const p of this.minimapPoints) p.x *= -1;
    const {minX,maxX} = this.bounds;
    this.bounds.minX = -maxX;
    this.bounds.maxX = -minX;
    this.onMirror?.();
  }

  public wrapS(s: number): number {
    const m = s % this.totalLength;
    return m < 0 ? m + this.totalLength : m;
  }

  public sampleAt(s: number, curvatureOnly: true): Pick<TrackSample, 'curvature'>;
  public sampleAt(s: number, target?: TrackSample): TrackSample;
  public sampleAt(s: number, target?: true | TrackSample) {
    const ws = this.wrapS(s);
    const n = this.samples.length;
    const bin = Math.min(n - 1, Math.floor(ws * n / this.totalLength));
    let i0 = this.sampleIndex[bin];
    // Correct both ways for rounding at bin boundaries.
    while (i0 > 0 && this.samples[i0].s > ws) i0--;
    while (i0 + 1 < n && this.samples[i0 + 1].s <= ws) i0++;
    const i1 = (i0 + 1) % n;
    const s0 = this.samples[i0].s;
    const s1 = i1 === 0 ? this.totalLength : this.samples[i1].s;
    const span = Math.max(0.0001, s1 - s0);
    const alpha = Math.min(1, Math.max(0, (ws - s0) / span));

    const a = this.samples[i0];
    const b = this.samples[i1];
    const curvature = a.curvature + (b.curvature - a.curvature) * alpha;
    // Rival steering and pace need no position or orientation vectors.
    if (target === true) return {curvature};

    // A caller may reuse a private frame when no references escape the update.
    const out = target ?? {
      s: 0, pos: new THREE.Vector3(), tangent: new THREE.Vector3(),
      right: new THREE.Vector3(), up: new THREE.Vector3(), bank: 0, curvature: 0,
    };
    out.s = ws;
    out.pos.lerpVectors(a.pos, b.pos, alpha);
    out.tangent.lerpVectors(a.tangent, b.tangent, alpha).normalize();
    out.right.lerpVectors(a.right, b.right, alpha).normalize();
    out.up.lerpVectors(a.up, b.up, alpha).normalize();
    out.bank = a.bank + (b.bank - a.bank) * alpha;
    out.curvature = curvature;
    return out;
  }

  // On the descending Vineyard turn the inside lane covers a much shorter
  // arc than the centreline. Fit the rendered chassis to that lane's grade.
  public alignVineyard(pose: THREE.Quaternion, frame: TrackSample, lateral: number) {
    const distance = Math.abs(frame.s - this.course.switchback!.apex);
    if (distance >= 95) return;
    const along = this.trackToWorld(frame.s+4,lateral).sub(this.trackToWorld(frame.s-4,lateral));
    const pitch = Math.atan2(along.dot(frame.up),along.dot(frame.tangent));
    pose.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),
      pitch * (1-THREE.MathUtils.smootherstep(distance,50,95))));
  }

  public trackToWorld(s: number, lateral: number, heightOffset = 0): THREE.Vector3 {
    const sample = this.sampleAt(s);
    return sample.pos
      .addScaledVector(sample.right, lateral)
      .addScaledVector(sample.up, heightOffset);
  }

  /** Shadow weight in the covered section, with a short daylight falloff at each end. */
  public tunnelShade(s: number): number {
    const distance = this.wrapS(s);
    const inside = Math.min(distance - this.tunnelEntry, this.tunnelExit - distance);
    const gallery=this.course.gallery;
    const local=distance/this.worldScale;
    if(gallery && local>gallery[0] && local<gallery[1]){
      const edge=Math.min(local-gallery[0],gallery[1]-local);
      return .48*THREE.MathUtils.smoothstep(edge,0,12);
    }
    return THREE.MathUtils.smoothstep(inside, 0, 8);
  }

  private buildMeshes(): void {
    this.buildSkyAndGround();
    this.buildRoadRibbon();
    this.buildCurbsAndWalls();
    this.buildStartLine();
    if (!this.harbour) addRubber(this);
  }

  private buildSkyAndGround(): void {
    // Panoramic sky. Keep clouds above the equator, even in wide chase.
    const canvas = document.createElement('canvas');
    canvas.width = 4096;
    // Clamp the two solid-colour caps instead of storing them.
    // Keep the original dome and texel density throughout the cloud band.
    const fullHeight = 1120;
    const top = 416, bottom = 64;
    canvas.height = fullHeight - top - bottom;
    const ctx = canvas.getContext('2d')!;
    const gradient = ctx.createLinearGradient(0, 450 - top, 0, 1030 - top);
    const late = !!this.course.lateSun;
    if (this.harbour) {
      gradient.addColorStop(0,'#040918');
      gradient.addColorStop(.57,'#08152c');
      gradient.addColorStop(.79,'#102747');
      gradient.addColorStop(.9,'#21395a');
      gradient.addColorStop(.97,'#2e4665');
      gradient.addColorStop(1,'#473f60');
    } else {
    gradient.addColorStop(0, late ? '#0f377e' : this.canyon ? '#081681' : '#07369b');
    gradient.addColorStop(.54, this.coast ? '#177fd4' : late ? '#417fc5' : this.canyon ? '#074dda' : '#147ee6');
    if (late) {
      gradient.addColorStop(.65,'#85afdb');
      gradient.addColorStop(.745,'#f5bac1');
    }
    gradient.addColorStop(.83, this.coast ? '#94d5f3' : late ? '#ffb66a' : this.canyon ? '#54b4fb' : '#63c7fa');
    if(this.coast) gradient.addColorStop(.94,'#ffe3c4');
    gradient.addColorStop(1, this.coast ? '#ffe0c2' : late ? '#fff1ba' : this.canyon ? '#ffefd3' : '#e2fbff');
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    let seed = 777;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    if(this.harbour) {
      for(let i=0;i<1350;i++){
        ctx.fillStyle='rgba(216,242,255,'+(.12+random()*.6)+')';
        ctx.fillRect(random()*4096,random()*470,1+random(),1.3);
      }
      paintClouds(ctx,random,false,false,top,true);
      // Bake the opposite shore into the existing panorama. Integer harmonics
      // keep the hills continuous where the two ends of the dome meet.
      const tide=1024-top;
      for(let x=0;x<4096;x++){
        const a=x*Math.PI/2048;
        const ridge=48+18*Math.sin(6*a)+14*Math.cos(11*a)+7*Math.sin(26*a)+3*Math.cos(57*a);
        ctx.fillStyle='#253854';
        ctx.fillRect(x,tide-ridge-random()*2,1,ridge+5);
        const hill=ridge*(.49+.21*Math.cos(13*a));
        ctx.fillStyle='#172b44';
        ctx.fillRect(x,tide-hill,1,hill+4);
        if(random()<.49){
          ctx.fillStyle=random()<.5?'#99aeb9':'#f3be83';
          ctx.fillRect(x,tide-hill*random()*.86,1,.85);
        }
      }
      ctx.fillStyle='#34465e';
      ctx.fillRect(0,tide,4096,32);
      for(let x=0;x<4096;){
        const w=2+Math.floor(random()*6);
        const h=3+Math.round((14+12*Math.sin(x*Math.PI/128))*random()**2+random()*5);
        ctx.fillStyle=random()<.5?'#11233b':'#213650';
        ctx.fillRect(x,tide-h,w,h);
        const light=random()<.38?'#ffd39b':'#bfe6ff';
        for(let y=2;y<h;y+=2)if(random()<.65){
          ctx.fillStyle=light;
          ctx.fillRect(x+1,tide-y,random()*(w-1),.85);
        }
        if(h>18){
          ctx.fillStyle=random()<.4?'#fd7884':'#bdeaff';
          ctx.fillRect(x,tide-h,w,1);
        }
        ctx.fillStyle=light;
        ctx.fillRect(x,tide-1,random()*w,1);
        // Short wavelets in the sliver between the panorama and sea mesh.
        for(let k=0;k<8;k++){
          ctx.globalAlpha=.36*(1-k/8);
          ctx.fillRect(x+random()*3-1,tide+1+k*1.5,random()*w,.8);
        }
        ctx.globalAlpha=1;
        x+=w+Math.floor(random()*3);
      }
    } else paintClouds(ctx,random,late,this.coast,top);
    const texture = new THREE.CanvasTexture(canvas);
    texture.repeat.y = fullHeight / canvas.height;
    texture.offset.y = -bottom / canvas.height;
    texture.wrapS = THREE.RepeatWrapping; // Continuous panorama across the sphere seam.
    texture.colorSpace = THREE.SRGBColorSpace;
    // A little below the horizon is enough to cover the deepest bank.
    const skyGeometry = new THREE.SphereGeometry(1360, 56, 18, 0, 2 * Math.PI, 0, Math.PI * fullHeight / 2048);
    const sky = new THREE.Mesh(skyGeometry,
      new THREE.MeshBasicMaterial({map:texture,side:THREE.BackSide,fog:false,depthWrite:false}));
    // Let opaque scenery fill depth first so covered sky pixels are rejected early.
    sky.material.customProgramCacheKey = () => this.harbour ? 'harbour-night' : this.coast ? 'bay-day' : late ? 'cairn-gold' : this.canyon ? 'ridge-day' : 'park-day';
    sky.material.onBeforeCompile = shader => {
      shader.uniforms.skySun = {value:this.sunDirection};
      shader.vertexShader = 'varying vec3 domeRay;\n' + shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n domeRay = (modelMatrix * vec4(position,1.)).xyz - cameraPosition;');
      // Keep the cloud bank at infinity across Fort Cairn's long sightlines.
      // Respect the mirrored course while ignoring the car's translation.
      if (late || this.canyon || this.coast || this.harbour) shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
        domeRay = mat3(modelMatrix) * position;
        vec4 mvPosition = vec4(mat3(viewMatrix) * domeRay, 1.);
        gl_Position = projectionMatrix * mvPosition;
        gl_Position.z = gl_Position.w;
      `);
      shader.fragmentShader = 'uniform vec3 skySun; varying vec3 domeRay;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec3 rd = normalize(domeRay);
        float angle = clamp(dot(rd,skySun),0.,1.);
        ${this.harbour ? `
        float dusk = pow(clamp(dot(rd,normalize(vec3(.6,.015,.8))),0.,1.),9.);
        outgoingLight += dusk * vec3(.066,.021,.011)*smoothstep(-.012,.06,rd.y);
        // Light caught in the haze behind the skyline. Keep the upper sky dark.
        float haze=(1.-smoothstep(.04,.37,rd.y))*smoothstep(-.09,.015,rd.y);
        float port=clamp(.5+.5*dot(rd.xz,vec2(.8,-.6)),0.,1.);
        outgoingLight+=haze*mix(vec3(.087,.013,.068),vec3(.007,.068,.12),port);
        ` : late ? `
        float glow = pow(angle,12.);
        outgoingLight = mix(outgoingLight,vec3(1.,.515,.175),glow*.55);
        outgoingLight += vec3(1.,.55,.18)*(.34*glow + .8*pow(angle,130.));
        outgoingLight += vec3(1.,.91,.61)*smoothstep(.99945,.99964,angle);
        ` : `
        ${this.coast ? 'outgoingLight += vec3(.60,.265,.065)*pow(angle,15.);' : ''}
        outgoingLight += vec3(1.,.91,.71) * (.27*pow(angle,9.) + .68*pow(angle,155.) + 2.*pow(angle,2200.));
        `}
        #include <opaque_fragment>
      `);
    };
    if(this.harbour) sky.frustumCulled=false;
    sky.renderOrder = 3;
    if(this.canyon) sky.position.set(150,0,80);
    else sky.position.set(this.highland ? 260 : -160,0,this.highland ? 20 : -100);
    this.group.add(sky);

    if(this.canyon || this.coast || this.harbour) return this.buildFencing();
    addMountainRanges(this);
    if (this.highland) return this.buildFencing();

    // Lush emerald infield/outfield ground plane
    const grassTex = createGrassTexture();
    const groundGeo = new THREE.PlaneGeometry(2400, 2400, 1, 120);
    // The profile is constant along X, so only two vertices per row are needed.
    const vertices = groundGeo.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      vertices.setZ(i, groundHeight(-vertices.getY(i) - 100));
    }
    groundGeo.computeVertexNormals();
    const groundMat = new THREE.MeshLambertMaterial({
      map: grassTex, aoMap: addWoodland(this), aoMapIntensity: 1.16,
    });
    groundMat.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        vec3 field = texture2D(aoMap, vAoMapUv).rgb;
        float blades = clamp(diffuseColor.g * 2.5, .52, 1.16);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012,.058,.17)*blades, max(0.,field.r-field.g)*.91);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.,.94,.71)*blades, max(0.,field.r-field.b)*.94);
      `);
    };
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.renderOrder = 1;
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(-160, 0, -100);
    this.group.add(ground);

    this.buildFencing();
  }

  private buildFencing(): void {
    const canvas=document.createElement('canvas');
    canvas.width=512;
    canvas.height=256;
    const c=canvas.getContext('2d')!;
    c.strokeStyle='#172134a6';
    c.lineWidth=1.34;
    for(let i=-256;i<768;i+=16) {
      c.beginPath();
      c.moveTo(i,0);
      c.lineTo(i+256,256);
      c.moveTo(i,0);
      c.lineTo(i-256,256);
      c.stroke();
    }
    const post=c.createLinearGradient(0,0,13,0);
    post.addColorStop(0,'#192330');
    post.addColorStop(.31,'#424e61');
    post.addColorStop(.71,'#95a6b8');
    post.addColorStop(1,'#29384c');
    c.fillStyle=post;
    c.fillRect(0,0,13,256);
    for (const y of [0,84,169]) {
      c.fillStyle='#1d2c41';
      c.fillRect(0,y,512,5);
      c.fillStyle='#a1b1be';
      c.fillRect(0,y,512,1.7);
      c.fillStyle='#313849';
      c.fillRect(0,y,15,9);
    }
    const map=new THREE.CanvasTexture(canvas);
    map.colorSpace=THREE.SRGBColorSpace;
    map.wrapS=THREE.RepeatWrapping;
    // Bias the fence towards prefiltered mips at shallow viewing angles.
    map.anisotropy=4;
    const mat=new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true});
    mat.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>',
        'diffuseColor *= texture2D(map, vMapUv, .55);');
    };
    for(const side of [-1,1]) {
      const positions:number[]=[],uv:number[]=[],indices:number[]=[];
      for (let i = 0; i <= this.samples.length; i++) {
        const {pos, right, up} = this.samples[i % this.samples.length];
        const s = i === this.samples.length ? this.totalLength : this.samples[i].s;
        const base=pos.clone().addScaledVector(right,side*this.wallAt(s)).addScaledVector(up,this.canyon || this.coast || this.harbour ? .8:1.43);
        positions.push(...base.toArray(),...base.addScaledVector(up,3.6).toArray());
        const u = s / this.totalLength * Math.round(this.totalLength / 7);
        uv.push(u,0,u,1);
        const b=i*2;
        if(i && (this.technical ? s<260 || s>this.totalLength-125 : side>0 || s<198 || s>this.totalLength*.91) &&
          (s<this.tunnelEntry || s>this.tunnelExit)) indices.push(b-2,b-1,b,b,b-1,b+1);
      }
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      g.setIndex(indices);
      this.group.add(new THREE.Mesh(g,mat));
    }
  }

  // Static shadows on the ribbon cost no extra render passes. Their direction
  // follows the afternoon sun in the race scene. Tunnel pools align with the ribs.
  // Broad patches of cloud shade cross the banking diagonally. Bake these
  // into track vertices and sample the same field for moving bodywork.
  skyLight(s: number, x: number) {
    const unit = this.course.metresPerUnit ?? 1;
    return this.authoredLight(this.wrapS(s)/unit, x*this.direction/unit, this.totalLength/unit);
  }

  private authoredLight(s:number, x:number, length:number) {
    const angle = s * (2 * Math.PI / length);
    const cover = Math.sin(7 * angle + x * .054) + .56 * Math.cos(13 * angle - x * .027)
      + .26 * Math.sin(31 * angle + x * .08);
    const smooth = THREE.MathUtils.smoothstep;
    const sky = 1 - .34 * smooth(cover, .45, 1.55);
    if(this.coast){
      // Deep ambient shadows under balconies and behind the bridge towers.
      // Let the centre of the road catch the sun between them.
      const town=smooth(s,132,180)*(1-smooth(s,700,770));
      const cliff=smooth(s,2180,2230)*(1-smooth(s,3760,3820));
      const occlusion=.21*town*smooth(Math.abs(x),4,16)+.27*cliff*(1-smooth(x,-15,0));
      const pier=Math.min(Math.abs(s-4788+x*.34),Math.abs(s-4978+x*.34),Math.abs(s-1249+x*.65));
      const market=smooth(s,3293,3304)*(1-smooth(s,3378,3387))
        +smooth(s,3464,3475)*(1-smooth(s,3538,3548));
      return sky*(1-.42*market)*(1-occlusion)*(1-.32*(1-smooth(pier,2,8)));
    }
    if (!this.canyon) return sky;
    // Broad penumbra persists beyond the moving shadow map. Let the sun
    // draw the fine cross-bracing, without blinking the whole road dark.
    if (s>1840 && s<2145) {
      const deck = smooth(s,1840,1860)*(1-smooth(s,2120,2145));
      const bay = Math.abs((s-1840+x*.28)%20-10);
      return sky * (1-deck*(.065+.21*(1-smooth(bay,.7,3.8))));
    }
    // Cooler shade beneath the upper roadway and the last sandstone arch.
    const under = 1-smooth(Math.abs(s-1790+x*.18),11,25);
    const arch = 1-smooth(Math.abs(s-4150-x*.38),5,13);
    return sky*(1-.24*under-.31*arch);
  }

  private surfaceLight(s: number, x: number, wall = false): [number, number, number] {
    const smooth = THREE.MathUtils.smoothstep;
    const start = s > this.totalLength * .5 ? s - this.totalLength : s;
    const pitRoof = smooth(start, -123, -111) * (1 - smooth(start, 193, 201))
      * smooth(x - Math.sin(s * .08), 6.6, 11.6);
    const gate = Math.min(Math.abs(start - 5.3 - x * .06), Math.abs(s - this.checkpointS + 5.2 + x * .04));
    const shade = 1 - .46 * Math.max(pitRoof, 1 - smooth(gate, 1.6, 3.6));
    const edge = wall ? 1 : 1 - .18 * smooth(Math.abs(x), 11, 14);
    const daylight = shade * edge * this.authoredLight(s, x, this.totalLength);
    const tunnel = this.tunnelShade(s);
    if(this.coast && this.course.gallery && s>=this.course.gallery[0] && s<=this.tunnelExit){
      // Let narrow shafts across the road alternate with pools of lamp light.
      const start=this.course.gallery[0];
      const span=(this.tunnelExit-start)/18;
      const lamp=Math.exp(-((Math.abs(x)-10)**2)/24) * (.5+.5*Math.cos(2*Math.PI*(s-start-2)/span));
      const edge=smooth(s,start,start+9)*(1-smooth(s,this.tunnelExit-10,this.tunnelExit));
      const arch=(s-start+.4*x)%27-13.5;
      const shaft=(1-smooth(Math.abs(arch),7,12))*(1-smooth(s,this.course.gallery[1]-8,this.course.gallery[1]))*smooth(x,-15,10);
      const base=daylight*(1-.85*edge);
      // Pale reflected sea light in the arcade, cool ceramic bounce in the bore.
      const blue=smooth(s,this.course.gallery[1]-12,this.course.gallery[1]+12);
      return [base+edge*(.19+(.72-.43*blue)*lamp+.85*shaft),
        base+edge*(.26+.68*lamp+.86*shaft),base+edge*(.38+(.41+.47*blue)*lamp+.77*shaft)];
    }
    if(this.harbour){
      const outside=smooth(Math.abs(x),2,14);
      const street=.5+.5*Math.cos(s*Math.PI/21);
      const lamp=.5+.5*Math.cos((s-this.tunnelEntry-5)*Math.PI/10);
      const glow=outside*(.16+.42*street*street);
      // Broad spill from the expressway screens and the market eaves.
      const market=smooth(s,5050,5090)*(1-smooth(s,5800,5840));
      const paper=outside*market*(.35+.42*street);
      const screen=(x>0?Math.min(Math.abs(s-3041),Math.abs(s-3621),Math.abs(s-3969)):
        Math.min(Math.abs(s-3215),Math.abs(s-3563),Math.abs(s-4027)));
      const led=outside*(1-smooth(screen,4,43))*smooth(s,2950,2990)*(1-smooth(s,4100,4140));
      const magenta=x<0&&s>3080&&s<3380?led:0;
      const cool=x<0&&s>1200&&s<11950 ? .74 : .19;
      const flood=1-smooth(Math.abs(start),275,390);
      const v=(.47+.24*daylight+.22*flood+.31*street**3)*(1-tunnel);
      return [v*(.84+glow*(1-cool))+.92*paper+.25*led+.8*magenta+tunnel*(.64+.42*lamp),
        v*(.88+.34*glow)+.29*paper+.58*led-.43*magenta+tunnel*(.68+.49*lamp),
        v*(1+cool*glow)+.1*paper+.94*led-.46*magenta+tunnel*(.76+.5*lamp)];
    }
    if(this.canyon || this.coast) {
      const pool = (.5+.5*Math.cos(24*Math.PI*(s-this.tunnelEntry)/(this.tunnelExit-this.tunnelEntry)))
        * Math.exp(-((Math.abs(x)-9)**2)/28);
      // Cool skylight in the truss and underpass shadows. The vault has
      // a steady reflected floor beneath the two warm rows of fixtures.
      const shade=1-daylight;
      const v=daylight*(1-tunnel);
      return [v*(1-.10*shade)+tunnel*(.36+.66*pool),
        v*(1+.035*shade)+tunnel*(.39+.39*pool),
        v*(1+.18*shade)+tunnel*(.46+.15*pool)];
    }
    if (this.highland) {
      const gallery = this.course.gallery;
      const value = daylight * (1 - .73*tunnel);
      if (gallery && s > gallery[0] && s < gallery[1]) {
        // Eight vaulted bays. Match both rows of pendants and the open
        // lakeside arches, baking warm pools and sky bounce at load time.
        const span = (gallery[1] - gallery[0]) / 8;
        const bay = (s - gallery[0]) / span;
        const y = (bay % 1 - .5) * span;
        const dx = Math.abs(x) - (Math.floor(bay) % 2 ? 10.6 : 8.6);
        const lamp = tunnel * 2.3 * Math.exp(-dx*dx/23 - y*y/38);
        const sky = tunnel * (1 - smooth(x, -13, 5)) * (1 - smooth(Math.abs(y), 6, 15));
        // Trace back to the row of outer piers. Low sunlight projects a
        // diagonal band across each bay, narrowing under the arch crown.
        const frame = this.sampleAt(s);
        const ray = (x + 16.3) / Math.max(.3, -frame.right.dot(this.sunDirection));
        const opening = s - gallery[0] + ray*frame.tangent.dot(this.sunDirection);
        const u = Math.abs(opening % span - span*.5);
        const height = 13.2 - .032*u*u;
        const beam = tunnel * (1 - smooth(u, 8.4, 12.6)) *
          (1 - smooth(ray*frame.up.dot(this.sunDirection), height - 3, height + 2)) *
          (1 - smooth(opening, span*8-5, span*8));
        const pier = smooth(Math.abs(x), 9, 15)*smooth(Math.abs(y), span*.28, span*.48);
        const base = value*(1-.75*tunnel)*(1-.48*pier);
        return [base + lamp + .22*sky + 2.33*beam, base + .47*lamp + .61*sky + 1.86*beam,
          base*1.04 + .12*lamp + sky + 1.11*beam];
      }
      const cool = 1 - daylight;
      return [value*(1-.2*cool), value*(1.06+.14*cool), value*(1.02+.08*cool)];
    }
    // Shade the foot of the wall and the short overhang of the stands.
    const seating = Math.max(1-smooth(Math.abs(start),112,140),
      smooth(s,134,161)*(1-smooth(s,395,423)),smooth(s,1203,1233));
    const ambient=daylight*(1-.21*smooth(Math.abs(x),11,15)
      -.19*seating*smooth(x,7.3,14));
    const distance = (s - this.tunnelEntry) / (this.tunnelExit - this.tunnelEntry);
    const stripe = .5 + .5 * Math.cos(32 * Math.PI * distance);
    const pool = (1 - smooth(Math.abs(Math.abs(x) - 7.3), 0, 6)) * (.1 + stripe * .9);
    return [
      ambient * (1 - tunnel) + (.14 + pool * .16) * tunnel,
      (.15 + .85 * ambient) * (1 - tunnel) + (.35 + pool * .23) * tunnel,
      Math.sqrt(ambient) * (1 - tunnel) + (.62 + pool * .24) * tunnel,
    ];
  }

  readonly tide = {value:0};
  readonly shutter = { value: 0 };

  // Integrate along the ribbon's longitudinal UV only. The sampling footprint
  // vanishes beyond the immediate foreground and never touches car geometry.
  private motionSurface(mat: THREE.MeshLambertMaterial, period: number, rubber?: THREE.Texture) {
    const ribbonLength=this.totalLength;
    if(rubber)mat.userData.surfaceTexture=rubber;
    mat.customProgramCacheKey = () => 'road-motion-' + period + (this.harbour ? '-harbour' : '') + (this.coast ? '-bay' : '') + (this.canyon ? '-ridge' : '') + (this.course.lateSun ? '-gold' : '');
    mat.onBeforeCompile = shader => {
      shader.uniforms.shutter = this.shutter;
      shader.fragmentShader = (this.harbour && rubber ? tunnelPalette : '') + 'uniform float shutter;\n' + shader.fragmentShader.replace(
        '#include <map_fragment>', `
          float reach = shutter * (1.0 - smoothstep(4.0, 19.0, vViewPosition.z));
          vec2 strideUV = vec2(0.0, reach / ${period.toFixed(1)});
          vec4 surface = texture2D(map, vMapUv);
          vec2 dx = dFdx(vMapUv), dy = dFdy(vMapUv);
          if (reach > .002) {
            surface = (surface * 2.0 +
              textureGrad(map, vMapUv + strideUV, dx, dy) +
              textureGrad(map, vMapUv - strideUV, dx, dy) +
              textureGrad(map, vMapUv + .46 * strideUV, dx, dy) +
              textureGrad(map, vMapUv - .46 * strideUV, dx, dy)) / 6.0;
          }
          ${this.coast && rubber ? `
            float metres = vLine.y * ${(ribbonLength / Math.round(ribbonLength/73)).toFixed(6)};
            float footprint = max(.012, fwidth(metres));
            float depth = min(metres - 3291., 3551. - metres);
            // Remove asphalt paint before it can mask rubber or brighten
            // reflections. Leave all tyre wear on its own texture channel.
            if (depth >= 0.) surface.rgb = vec3(.085);
          ` : ''}
          diffuseColor *= surface;
        `);
      if (!rubber) return;

      // Rubber follows the apexes independently of the pavement seams. The
      // coarse aggregate in the albedo also breaks up the low, broad sun lobe.
      shader.uniforms.tide = this.tide;
      shader.uniforms.rubberMap = { value: rubber };
      shader.vertexShader = 'attribute vec3 racingLine; varying vec3 vLine;\n' +
        shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvLine = racingLine;');
      shader.fragmentShader = 'uniform float tide; uniform sampler2D rubberMap; varying vec3 vLine;\n' +
        shader.fragmentShader.replace('#include <color_fragment>', `
          float rubber = texture2D(rubberMap, vLine.xy).r;
          ${this.technical ? `
            // Recently repainted dashes stay bright through the tyre line.
            float paint = smoothstep(.32, .82, surface.g);
            // Two tapering lock-up marks on the approach to the Pine S.
            float brake = max(0., vLine.z - 1.);
            float drift = .055 * brake + .016 * sin(vLine.y * 5.);
            float tyre = abs(abs(vLine.x - .5 - drift) - .083);
            rubber = (rubber * min(1., vLine.z) + .37 * brake *
              (1. - smoothstep(.006, .022, tyre))) * (1. - .84 * paint);
            diffuseColor.rgb *= 1. + .46 * paint;
          ` : ''}
          diffuseColor.rgb *= 1.0 - ${this.technical ? '.78' : '.61'} * rubber;
          ${this.coast ? `
            // A flush threshold at each end of the hall. Use the same road
            // coordinates through the open court so the bond never restarts.
            float across = (vMapUv.x - .5) * 29.5;
            float px = max(.001, fwidth(across));
            if (depth > -footprint && metres > 3288. && metres < 3554.) {
              // Terracotta running bond with a small sunlit arris. Filter
              // longitudinal joints separately as the camera looks down the road.
              vec2 p = vec2(across / .56, (metres - 3293.24) / .28);
              p.x += .5 * mod(floor(p.y), 2.);
              vec2 cell = floor(p);
              vec2 local = fract(p);
              vec2 aa = vec2(px / .56, footprint / .28);
              vec2 edge = min(local, 1. - local);
              vec2 relief = (1. - smoothstep(vec2(.009,.018), vec2(.009,.018) + aa, edge))
                * (1. - smoothstep(vec2(.045), vec2(.48), aa));
              float detail = 1. - smoothstep(.16, .95, aa.y);
              float joint = max(relief.x * detail, relief.y);
              float kiln = fract(52.982 * fract(dot(cell, vec2(.06711,.00584))));
              vec3 clay = mix(vec3(.255,.083,.046), vec3(.48,.207,.115), .5 + (kiln - .5) * detail);
              clay *= 1. - .49 * joint + .13 * relief.y * step(.5, local.y);
              // Two courses of dressed limestone, marine blue enamel and
              // twin brass edges pick up the colours of the column bases.
              float band = abs(depth - 1.12);
              float seam = abs(fract(across / 1.18 + .5 * step(1.12, depth)) - .5) * 1.18;
              vec3 sill = vec3(.54,.445,.31) * (1. - .45 * (1. - smoothstep(.008,.009+px,seam))
                * (1. - smoothstep(.035,.24,px)));
              sill = mix(sill, vec3(.62,.341,.072), 1. - smoothstep(.21,.21+footprint,band));
              sill = mix(sill, vec3(.024,.11,.17), 1. - smoothstep(.12,.12+footprint,band));
              vec3 paving = mix(sill, clay, smoothstep(2.24-.5*footprint,2.24+.5*footprint,depth));
              float seal = min(abs(depth),abs(depth-2.24));
              paving *= 1. - .72 * (1. - smoothstep(.038,.038+footprint,seal))
                * (1. - smoothstep(.09,.7,footprint));
              paving *= (.94 + .55 * min(surface.g,.18)) * (1. - .56 * rubber);
              diffuseColor.rgb = mix(diffuseColor.rgb, paving, smoothstep(-.5*footprint,0.,depth));
            }
            if (metres > 4227. && metres < 5075. && footprint < .8) {
              float gap = abs(mod(metres - 4228. + 23.5,47.) - 23.5);
              float fade = 1. - smoothstep(.09,.8,footprint);
              float seal = 1. - smoothstep(.034,.034 + footprint,gap);
              float lip = 1. - smoothstep(.088,.088 + footprint,gap);
              diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.35,.31,.285),lip*fade);
              diffuseColor.rgb *= 1. - .87*seal*fade;
            }
          ` : ''}
          #include <color_fragment>
        `).replace('#include <opaque_fragment>', `
          vec3 eye = normalize(vViewPosition);
          float grazing = 1.0 - saturate(dot(normal,eye));
          float grit = clamp(.52 + 3.0 * surface.g, .58, 1.45);
          vec3 sheen = vec3(.026,.032,.039) * grazing * grazing;
          #if NUM_DIR_LIGHTS > 0
            float glint = saturate(dot(reflect(-eye, normal), directionalLights[0].direction));
            float sun = smoothstep(.004, .055, reflectedLight.directDiffuse.g);
            sheen += ${this.coast ? 'vec3(.16,.115,.073)' : this.course.lateSun ? 'vec3(.17,.098,.045)' : 'vec3(.136,.12,.095)'} * sun * pow(glint, 7.0);
          #endif
          float submerged = ${this.technical ? '0.' : 'vLine.z'};
          if(submerged>0.){
            vec2 p=vMapUv*vec2(7.,8.);
            vec2 q=sin(p*2.4+sin(p.yx*1.9+tide)+tide*.67);
            float ripple=1.-smoothstep(.0,.24,abs(q.x+q.y));
            outgoingLight += submerged*vec3(.004,.12,.165)*(.22+ripple*.68)*grit;
          }
          outgoingLight += sheen * vColor.rgb * grit * ${this.technical ? '(.62 - .31 * rubber)' : '(.77 + .46 * rubber)'};
          ${this.technical ? `
            // A blue skylight and warm key can combine into a purple cast
            // on neutral stone. Keep the aggregate grey in partial shade.
            float magenta = max(0., min(outgoingLight.r,outgoingLight.b) - outgoingLight.g);
            outgoingLight += vec3(-.22,.78,-.22) * magenta;
          ` : ''}
          ${this.harbour ? `
            float lateral = vMapUv.x - .5;
            float roadS = vLine.y * ${(ribbonLength / Math.round(ribbonLength/73)).toFixed(6)};
            // Break up elongated reflections with the asphalt grain. Keep
            // the centre line and rubber visible through each pool of light.
            float phase = roadS * .14959965;
            float pool = .5 + .5*cos(phase);
            float clubs = max(smoothstep(1110.,1260.,roadS)*(1.-smoothstep(2320.,2530.,roadS)),
              max(smoothstep(4980.,5230.,roadS)*(1.-smoothstep(5670.,5980.,roadS)),
                  smoothstep(11980.,12100.,roadS)*(1.-smoothstep(12380.,12500.,roadS))));
            float bridge=smoothstep(10340.,10460.,roadS)*(1.-smoothstep(11710.,11960.,roadS));
            float bore=smoothstep(${(this.tunnelEntry-20).toFixed(2)},${(this.tunnelEntry+10).toFixed(2)},roadS)*
              (1.-smoothstep(${(this.tunnelExit-10).toFixed(2)},${(this.tunnelExit+20).toFixed(2)},roadS));
            vec3 lamps=mix(vec3(.94,.53,.22),vec3(.33,.63,.91),bridge);
            if(bore>0.){
              float station=roadS-${this.tunnelEntry.toFixed(3)};
              lamps=mix(lamps,tunnelTint(station),bore);
              float arc=.5+.5*cos((station-3.75)*.41888);
              float shoulder=smoothstep(.055,.39,abs(lateral));
              outgoingLight+=lamps*bore*(.018+.11*shoulder)*(.68+.32*arc)*grit*(1.-.58*rubber);
            }
            vec3 signs=mix(vec3(.018,.36,.68),vec3(.69,.065,.26),smoothstep(-.28,.28,sin(roadS*.013)+lateral*1.75));
            // A low chase view sees the lamp image slide towards the
            // centre of the lane. Break the glints around worn aggregate.
            float gritMask=clamp((surface.g-.14)*5.,-.6,.85);
            float eyeRange=length(vViewPosition);
            float lampReach=clamp(eyeRange*.68,3.,26.);
            float facing=abs(lateral);
            float asphaltJitter=sin(roadS*.81+lateral*73.)*.012+gritMask*.034;
            float slick=abs(facing-.32-.045*sin(phase)-asphaltJitter);
            float ribbon=1.-smoothstep(.003,.045,slick);
            float spill=1.-smoothstep(.01,.26,slick);
            float shine=(.18+.82*pool*pool)*(.78+gritMask)*grazing;
            float lampSpot=abs(facing-.205-.024*sin(phase*2.)-asphaltJitter);
            float spec=pow(max(0.,cos((roadS+lampReach)*.14959965)),6.);
            float flecks=pow(max(0.,sin(lateral*108.+gritMask*1.4+sin(roadS*.29))),3.);
            vec3 wash=mix(lamps,signs,clubs*.83);
            float market=smoothstep(5050.,5090.,roadS)*(1.-smoothstep(5800.,5840.,roadS));
            wash=mix(wash,vec3(1.,.19,.046),market*(.56+.28*pool));
            // Broad pools beneath retail frontages and elevated LED walls.
            // Keep the apex and the rolling-start grid independent of these.
            float quay=smoothstep(335.,465.,roadS)*(1.-smoothstep(1070.,1170.,roadS));
            float expressway=smoothstep(2590.,2780.,roadS)*(1.-smoothstep(4150.,4350.,roadS));
            float warmSide=smoothstep(-.13,.13,lateral);
            vec3 retail=mix(vec3(.98,.025,.38),vec3(.015,.76,.94),warmSide);
            vec3 arcade=mix(retail,vec3(.47,.055,.96),.45+.42*sin(roadS*.036));
            vec3 canvas=mix(arcade,vec3(1.,.265,.034),market*.91);
            vec3 hotelLight=mix(vec3(1.,.50,.10),vec3(.035,.89,.75),.5+.5*sin(roadS*.021));
            vec3 panels=mix(vec3(.10,.22,1.),vec3(.96,.04,.42),warmSide);
            vec3 streetGlow=canvas*clubs+hotelLight*quay+panels*expressway;
            float frontage=.5+.5*sin(roadS*.094+sin(roadS*.039)*2.+warmSide*3.);
            float fade=smoothstep(.07,.39,facing)*(1.-smoothstep(76.,172.,eyeRange));
            outgoingLight+=streetGlow*fade*(.026+.107*frontage*frontage)*(.86+.55*gritMask)*(1.-.52*rubber);
            float wheel=abs(abs(vLine.x-.5)-.082);
            float mark=(1.-smoothstep(.012,.04,wheel))*(1.-smoothstep(.23,.4,surface.g));
            outgoingLight*=mix(vec3(.57,.60,.62),vec3(.94,.87,.77),pool*pool)*(1.-.32*mark);
            outgoingLight+=wash*(.24*ribbon+.102*spill+.12*flecks*spill)*shine;
            outgoingLight+=lamps*spec*(.08+.52*flecks)*(.7+gritMask)*grazing*
              (1.-smoothstep(.004,.18,lampSpot));
            outgoingLight+=vec3(.06,.033,.012)*pool*pool*(1.-clubs)*grazing;
          ` : ''}
          #include <opaque_fragment>
        `);
    };
  }

  private buildRoadRibbon(): void {
    const n = this.samples.length;
    const positions: number[] = [];
    const normals: number[] = [];
    const shading: number[] = [];
    const racingLine: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const columns = [-this.roadHalfWidth, -11, -7.3, 0, 7.3, 11, this.roadHalfWidth];
    for (let i = 0; i <= n; i++) {
      const { pos, right, up, s } = this.samples[i % n];
      const sVal = i === n ? this.totalLength : s;
      const v = (sVal / this.totalLength) * Math.round(this.totalLength / 32);
      // The cars set up on the outside, dive towards the inside of each
      // banked section, then unwind across the width of the straight.
      const turn = THREE.MathUtils.smoothstep(this.samples[i % n].bank, .025, .305);
      const apex = this.canyon || this.coast || this.harbour ? 6*Math.tanh(160*this.samples[i%n].curvature) : this.highland ? cairnApex(sVal) : 3.95 - 10.6 * turn + 1.4 * Math.sin(12 * Math.PI * sVal / this.totalLength);
      const metres=sVal*(this.course.metresPerUnit??1);
      const braking = this.course.switchbacks?.reduce((weight,b)=>Math.max(weight,
        THREE.MathUtils.smoothstep(metres,b.brake,b.brake+45)*(1-THREE.MathUtils.smoothstep(metres,b.apex-95,b.apex-50))),0)
        ?? (this.canyon ? THREE.MathUtils.smoothstep(sVal,2100,2150)*(1-THREE.MathUtils.smoothstep(sVal,2210,2270)) : this.highland ? THREE.MathUtils.smoothstep(sVal, 1996, 2030) *
        (1 - THREE.MathUtils.smoothstep(sVal, 2050, 2090)) : 0);
      const wear = braking > 0 ? 1 + braking :
        .52 + .48 * THREE.MathUtils.smoothstep(Math.abs(this.samples[i%n].curvature), .0005, .0056);
      const rubberV = sVal / this.totalLength * Math.round(this.totalLength / 73);
      const ratio=this.halfWidthAt(sVal)/this.roadHalfWidth;
      columns.forEach((column, j) => {
        const x=column*ratio;
        positions.push(...pos.clone().addScaledVector(right, x).toArray());
        normals.push(...up.toArray());
        shading.push(...this.surfaceLight(sVal, x));
        uvs.push(.5 + column / (2 * this.roadHalfWidth), v);
        // Fort Cairn uses the underwater tunnel mask channel for dry tyre wear.
        racingLine.push(.5 + (x - apex) / 12, rubberV, this.technical ? wear : this.tunnelShade(sVal));
        if (i < n && j < columns.length - 1) {
          const a = i * columns.length + j, b = a + columns.length;
          indices.push(a, a + 1, b, a + 1, b + 1, b);
          // Keep one fixed index stride per station for addBayRibbon culling.
          if(this.harbour && onApron(sVal)) indices.fill(b,-6);
        }
      });
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(shading,3));
    geo.setAttribute('racingLine', new THREE.Float32BufferAttribute(racingLine,3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);

    const roadMat = new THREE.MeshLambertMaterial({ map: createRoadTexture(this.technical, this.canyon, this.coast, this.harbour), vertexColors: true });
    this.motionSurface(roadMat, 32, createRacingLineTexture(this.technical));
    const roadMesh = new THREE.Mesh(geo, roadMat);
    roadMesh.receiveShadow = true;
    if(this.coast || this.harbour) addBayRibbon(this.group,roadMesh,n,this.harbour);
    else {
      trimScenery(roadMesh,24*6*(columns.length-1));
      this.group.add(roadMesh);
    }

    // Road embankment / underside skirt so elevated sections look solid
    if (!this.technical) this.buildEmbankment();
  }

  private buildEmbankment(): void {
    const n = this.samples.length;
    const skirtMat = new THREE.MeshLambertMaterial({ color: 0x357a38, flatShading: true });

    for (const side of [-1, 1]) {
      const positions: number[] = [];
      const indices: number[] = [];
      const edgeDist = this.wallOffset + 0.5;

      for (let i = 0; i <= n; i++) {
        const sample = this.samples[i % n];
        const top = sample.pos.clone().addScaledVector(sample.right, side * edgeDist);
        const bot = top.clone();
        bot.y = -8;
        bot.addScaledVector(sample.right, side * 8.0);

        positions.push(top.x, top.y, top.z);
        positions.push(bot.x, bot.y, bot.z);

        if (i < n) {
          const b = i * 2;
          if (side > 0) {
            indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
          } else {
            indices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
          }
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      this.group.add(new THREE.Mesh(geo, skirtMat));
    }
  }

  private buildCurbsAndWalls(): void {
    const n = this.samples.length;
    // Both Harbour barriers use the same painted panel.
    const harbourWall=this.harbour ? createWallTexture(false,this.technical,this.canyon,true) : undefined;
    const curbMat = new THREE.MeshLambertMaterial({ map: createCurbTexture(this.technical, this.harbour), vertexColors: true });
    this.motionSurface(curbMat, 12);

    for (const side of [-1, 1]) {
      // Red/white rumble curb
      const cPos: number[] = [];
      const cUvs: number[] = [];
      const cLight: number[] = [];
      const cIdx: number[] = [];


      for (let i = 0; i <= n; i++) {
        const sample = this.samples[i % n];
        const sVal = i === n ? this.totalLength : sample.s;
        const innerD = side * this.halfWidthAt(sVal);
        const outerD = side * (this.wallAt(sVal) + .05);
        const pIn = sample.pos
          .clone()
          .addScaledVector(sample.right, innerD)
          .addScaledVector(sample.up, 0.005);
        const pOut = sample.pos
          .clone()
          .addScaledVector(sample.right, outerD)
          .addScaledVector(sample.up, 0.16);

        cPos.push(pIn.x, pIn.y, pIn.z, pOut.x, pOut.y, pOut.z);
        const curbV = sVal / this.totalLength * Math.round(this.totalLength / 12);
        if(this.harbour){
          const band=side*sample.curvature>(sVal<1200?.0023:.009) ? 0 : .5;
          cUvs.push(band+.005,curbV,band+.495,curbV);
        } else cUvs.push(0, curbV, 1, curbV);
        cLight.push(...this.surfaceLight(sVal, innerD), ...this.surfaceLight(sVal, outerD));

        if (i < n) {
          const b = i * 2;
          if (side > 0) {
            cIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
          } else {
            cIdx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
          }
          if(this.harbour && onApron(sVal)) cIdx.fill(b,-6);
        }
      }
      const cGeo = new THREE.BufferGeometry();
      cGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
      cGeo.setAttribute('color', new THREE.Float32BufferAttribute(cLight, 3));
      cGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cUvs, 2));
      cGeo.setIndex(cIdx);
      cGeo.computeVertexNormals();
      const curb = new THREE.Mesh(cGeo, curbMat);
      curb.receiveShadow = true;
      if(this.coast || this.harbour) addBayRibbon(this.group,curb,n,this.harbour);
      else this.group.add(curb);

      // Concrete speedway retaining wall
      const wallMat = new THREE.MeshLambertMaterial({
        map: harbourWall ?? createWallTexture(side > 0, this.technical, this.canyon, this.harbour), vertexColors: true, side: THREE.DoubleSide,
      });
      const wPos: number[] = [];
      const wUvs: number[] = [];
      const wLight: number[] = [];
      const wIdx: number[] = [];
      const wallH = 1.46;

      for (let i = 0; i <= n; i++) {
        const sample = this.samples[i % n];
        const sVal = i === n ? this.totalLength : sample.s;
        const wallD = side * this.wallAt(sVal);
        const pBot = sample.pos.clone().addScaledVector(sample.right, wallD);
        const parapet = this.canyon || this.coast || this.harbour ? 1 : this.highland ? THREE.MathUtils.smoothstep(sVal,970,1000)*(1-THREE.MathUtils.smoothstep(sVal,1540,1560)) : 0;
        const pTop = pBot.clone().addScaledVector(sample.up, wallH-.62*parapet);

        wPos.push(pBot.x, pBot.y, pBot.z, pTop.x, pTop.y, pTop.z);
        const wallU = sVal / this.totalLength * Math.round(this.totalLength / 18);
        wUvs.push(wallU, 0, wallU, 1);
        const light = this.surfaceLight(sVal, wallD, true);
        if (parapet > 0) {
          light[0]*=1-.24*parapet; light[1]*=1-.28*parapet; light[2]*=1-.37*parapet;
        }
        wLight.push(...light, ...light);

        // Hard normal break between the barrier and sunlit limestone cap.
        // Both faces share one draw and the existing wall atlas.
        if (this.technical) {
          wPos.push(...pTop.toArray(), ...pTop.addScaledVector(sample.right, side*.47).toArray());
          wUvs.push(wallU, 1, wallU, .978);
          wLight.push(...light, ...light);
        }
        if (i < n) {
          const stride = this.technical ? 4 : 2, b = i * stride, a = b + stride;
          if (side > 0) {
            wIdx.push(b, a, b + 1, b + 1, a, a + 1);
            if (this.technical) wIdx.push(b+2,b+3,a+2,b+3,a+3,a+2);
          } else {
            wIdx.push(b, b + 1, a, b + 1, a + 1, a);
            if (this.technical) wIdx.push(b+2,a+2,b+3,b+3,a+2,a+3);
          }
          if(this.harbour && onApron(sVal)) wIdx.fill(b,-12);
        }
      }
      const wGeo = new THREE.BufferGeometry();
      wGeo.setAttribute('position', new THREE.Float32BufferAttribute(wPos, 3));
      wGeo.setAttribute('color', new THREE.Float32BufferAttribute(wLight, 3));
      wGeo.setAttribute('uv', new THREE.Float32BufferAttribute(wUvs, 2));
      wGeo.setIndex(wIdx);
      wGeo.computeVertexNormals();
      const wall = new THREE.Mesh(wGeo, wallMat);
      wall.receiveShadow = true;
      if(this.coast || this.harbour) addBayRibbon(this.group,wall,n,this.harbour);
      else this.group.add(wall);
    }
  }

  private buildStartLine(): void {
    // Checkered Start/Finish line decal on road
    const startSample = this.sampleAt(0);
    const lineGeo = new THREE.PlaneGeometry(this.roadHalfWidth * 2, 5.5);
    const lineMat = new THREE.MeshLambertMaterial({ map: createStartLineTexture() });
    const lineMesh = new THREE.Mesh(lineGeo, lineMat);
    lineMesh.receiveShadow = true;
    lineMesh.position.copy(startSample.pos).addScaledVector(startSample.up, 0.06);
    const basis = new THREE.Matrix4().makeBasis(
      startSample.right,
      startSample.up,
      startSample.tangent.clone().negate()
    );
    lineMesh.quaternion.setFromRotationMatrix(basis);
    lineMesh.rotateX(-Math.PI / 2);
    this.group.add(lineMesh);
  }
}

// Clip contiguous runs of road indices against the actual render camera.
// Keep the original vertices and normals across the split, including the
// lap seam. These ribbons only receive shadows, so no shadow pass uses
// the camera's range. Every invocation starts from the full section bounds.
function addBayRibbon(group:THREE.Group,mesh:THREE.Mesh,segments:number,harbour:boolean){
  const source=mesh.geometry,index=source.index!,pos=source.attributes.position;
  const stride=index.count/segments;
  const matrix=new THREE.Matrix4(),frustum=new THREE.Frustum(),point=new THREE.Vector3();
  // Split Harbour at the waterfront approach. Keep the original halfway
  // break on Crescent Bay, which limits its busiest view.
  const run=32;
  const split=harbour ? run*Math.round(segments*.646/run) : Math.floor(segments/2);
  for(const [start,end] of [[0,split],[split,segments]]){
    const geometry=new THREE.BufferGeometry();
    for(const name in source.attributes)geometry.setAttribute(name,source.attributes[name]);
    geometry.setIndex(index);
    geometry.setDrawRange(start*stride,(end-start)*stride);
    const bounds=new THREE.Box3(),runs:{box:THREE.Box3,first:number,last:number}[]=[];
    for(let i=start;i<end;i+=run){
      const box=new THREE.Box3(),limit=Math.min(i+run,end);
      for(let j=i*stride;j<limit*stride;j++)box.expandByPoint(point.fromBufferAttribute(pos,index.getX(j)));
      box.expandByScalar(.1);
      bounds.union(box);
      runs.push({box,first:i*stride,last:limit*stride});
    }
    geometry.boundingBox=bounds;
    geometry.boundingSphere=bounds.getBoundingSphere(new THREE.Sphere());
    const part=new THREE.Mesh(geometry,mesh.material);
    part.name='Bay ribbon';
    part.receiveShadow=true;
    part.onBeforeRender=(_renderer,_scene,camera)=>{
      matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(part.matrixWorld);
      frustum.setFromProjectionMatrix(matrix);
      let lo=0,hi=runs.length-1;
      while(lo<=hi&&!frustum.intersectsBox(runs[lo].box))lo++;
      while(hi>=lo&&!frustum.intersectsBox(runs[hi].box))hi--;
      if(lo>hi)geometry.setDrawRange(0,0);
      else geometry.setDrawRange(runs[lo].first,runs[hi].last-runs[lo].first);
    };
    group.add(part);
  }
}
