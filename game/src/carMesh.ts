import { brands } from './sponsors';
import { tunnelPalette } from './harbourLighting';
import type { Daylight } from './daylight';
import type { Rollover } from './physics';
import { BodyDamage } from './bodyDamage';
import * as THREE from 'three';
import { paintCar, panels as p, tyreMap, type Chart } from './carPaint';
import type { SpeedwayTrack } from './track';

export interface CarLivery {
  sponsor: string;
  number: string;
  primary: string;
  secondary: string;
  accent: string;
  spoiler: string;
}

export const PLAYER_LIVERY: CarLivery = {
  number: '42', sponsor: 'REDLINE',
  primary: '#f01419',
  secondary: '#ffe900',
  accent: brands.REDLINE.ground,
  spoiler: '#ffe600',
};

export const AI_LIVERIES: CarLivery[] = [
  { sponsor: 'VECTOR', number: '7', primary: brands.VECTOR.ground, secondary: '#ffffff', accent: '#ffe600', spoiler: brands.VECTOR.ground },
  { sponsor: 'SUNJET', number: '12', primary: '#00a844', secondary: brands.SUNJET.ink, accent: '#ffffff', spoiler: brands.SUNJET.ground },
  { sponsor: 'OCTANE', number: '23', primary: '#ff7700', secondary: brands.OCTANE.ink, accent: '#ffffff', spoiler: brands.OCTANE.ground },
  { sponsor: 'VOLTA', number: '88', primary: brands.VOLTA.ground, secondary: '#ffe600', accent: '#00d4ff', spoiler: brands.VOLTA.ground },
  { sponsor: 'AXOVIK', number: '3', primary: '#181c28', secondary: brands.AXOVIK.ground, accent: '#ffffff', spoiler: brands.AXOVIK.ground },
  { sponsor: 'NITRO', number: '99', primary: '#00b4d8', secondary: brands.NITRO.spot, accent: '#ffffff', spoiler: brands.NITRO.ground },
  { sponsor: 'TORQUE', number: '24', primary: '#ffe600', secondary: brands.TORQUE.ground, accent: '#e62020', spoiler: brands.TORQUE.ground },
  { sponsor: 'POLAR', number: '5', primary: brands.POLAR.ground, secondary: '#e62020', accent: '#0048d9', spoiler: brands.POLAR.ground },
  { sponsor: 'POMZIK', number: '17', primary: '#ff2a85', secondary: brands.POMZIK.ink, accent: '#ffe600', spoiler: brands.POMZIK.ground },
  { sponsor: 'TIDAL', number: '64', primary: brands.TIDAL.ground, secondary: '#ff9d00', accent: '#ffffff', spoiler: brands.TIDAL.ground },
  { sponsor: 'MOTOX', number: '9', primary: brands.MOTOX.ground, secondary: '#101333', accent: '#f5430d', spoiler: brands.MOTOX.ground },
  { sponsor: 'ALPYROX', number: '82', primary: brands.ALPYROX.ground, secondary: '#09a1f3', accent: '#1e2d9b', spoiler: brands.ALPYROX.ground },
  { sponsor: 'VEKZIN', number: '16', primary: '#aeff29', secondary: brands.VEKZIN.ground, accent: '#007c59', spoiler: brands.VEKZIN.ground },
  { sponsor: 'FERROZIK', number: '30', primary: '#ba2212', secondary: brands.FERROZIK.ink, accent: '#101826', spoiler: brands.FERROZIK.ground },
  { sponsor: 'BEXOLT', number: '2', primary: brands.BEXOLT.ground, secondary: '#ff5837', accent: '#36d6ff', spoiler: brands.BEXOLT.ground },
  { sponsor: 'NEON', number: '66', primary: '#65218d', secondary: brands.NEON.ink, accent: '#e31477', spoiler: brands.NEON.ground },
  { sponsor: 'EMBER', number: '49', primary: '#f34018', secondary: brands.EMBER.spot, accent: '#fdfaff', spoiler: brands.EMBER.ground },
  { sponsor: 'ION', number: '53', primary: brands.ION.ground, secondary: '#51fff3', accent: '#007fdb', spoiler: brands.ION.ground },
  { sponsor: 'RALLY', number: '95', primary: brands.RALLY.ground, secondary: '#00b572', accent: '#111f44', spoiler: brands.RALLY.ground },
  { sponsor: 'ZINORBI', number: '11', primary: brands.ZINORBI.ground, secondary: '#fc873a', accent: '#f6efde', spoiler: brands.ZINORBI.ground },
  { sponsor: 'SURGE', number: '77', primary: '#19cb9a', secondary: brands.SURGE.ground, accent: '#fff016', spoiler: brands.SURGE.ground },
  { sponsor: 'FROST', number: '28', primary: brands.FROST.ground, secondary: '#005798', accent: '#ff4023', spoiler: brands.FROST.ground },
  { sponsor: 'MAXX', number: '6', primary: '#fd3c10', secondary: brands.MAXX.ground, accent: '#45ffff', spoiler: brands.MAXX.ground },
  { sponsor: 'RUSH', number: '44', primary: brands.RUSH.ground, secondary: '#ffe554', accent: '#f53675', spoiler: brands.RUSH.ground },
  { sponsor: 'QUARTZ', number: '15', primary: '#faebdd', secondary: brands.QUARTZ.ground, accent: '#d5923e', spoiler: brands.QUARTZ.ground },
  { sponsor: 'CINDER', number: '71', primary: brands.CINDER.ground, secondary: '#ffab18', accent: '#fff5e9', spoiler: brands.CINDER.ground },
  { sponsor: 'LYNX', number: '37', primary: '#ee48bf', secondary: brands.LYNX.ground, accent: '#53ffff', spoiler: brands.LYNX.ground },
  { sponsor: 'ORBIT', number: '19', primary: brands.ORBIT.ground, secondary: brands.ORBIT.spot, accent: brands.ORBIT.ink, spoiler: brands.ORBIT.spot },
  { sponsor: 'RAPID', number: '50', primary: '#00a9bd', secondary: brands.RAPID.ground, accent: brands.RAPID.spot, spoiler: brands.RAPID.ground },
  { sponsor: 'TURBO', number: '86', primary: brands.TURBO.ink, secondary: brands.TURBO.ground, accent: brands.TURBO.spot, spoiler: brands.TURBO.ground },
  { sponsor: 'STEEL', number: '26', primary: '#96a8be', secondary: brands.STEEL.ground, accent: brands.STEEL.spot, spoiler: brands.STEEL.ground },
  { sponsor: 'FURY', number: '8', primary: brands.FURY.ink, secondary: brands.FURY.ground, accent: brands.FURY.spot, spoiler: brands.FURY.ground },
  { sponsor: 'REEF', number: '32', primary: brands.REEF.ground, secondary: brands.REEF.ink, accent: brands.REEF.spot, spoiler: brands.REEF.ink },
  { sponsor: 'IGNITE', number: '90', primary: brands.IGNITE.ink, secondary: brands.IGNITE.ground, accent: brands.IGNITE.spot, spoiler: brands.IGNITE.ground },
  { sponsor: 'COMET', number: '57', primary: brands.COMET.ground, secondary: brands.COMET.spot, accent: brands.COMET.ink, spoiler: brands.COMET.spot },
  { sponsor: 'FLASH', number: '4', primary: brands.FLASH.ink, secondary: brands.FLASH.ground, accent: brands.FLASH.spot, spoiler: brands.FLASH.ground },
  { sponsor: 'COBALT', number: '63', primary: brands.COBALT.ground, secondary: brands.COBALT.ink, accent: brands.COBALT.spot, spoiler: brands.COBALT.ink },
  { sponsor: 'NOVA', number: '21', primary: brands.NOVA.ground, secondary: brands.NOVA.spot, accent: brands.NOVA.ink, spoiler: brands.NOVA.spot },
  { sponsor: 'KING', number: '1', primary: '#11131b', secondary: '#ffc451', accent: '#e31323', spoiler: '#ffc451' },
];

export interface StockCarVisual {
  damage: BodyDamage;
  setCrash(crash:Rollover):void;
  setLivery(livery:CarLivery):void;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  frontWheels: THREE.Mesh[];
  wheels: THREE.Mesh[];
  shellMesh: THREE.Mesh;
  lampMesh: THREE.Mesh;
  contact: THREE.Mesh;
  brakeLights: THREE.MeshBasicMaterial;
  setWheelTravel(distance: number, speed: number, shade: number, track?: SpeedwayTrack, lateral?: number, roll?: number): void;
}

type Point = [number, number, number];
type Sample = { point: Point; u: number; v: number; light?: number };

// Build an indexed surface for each panel. Shared vertices round the highlights
// along that panel and separate patches keep a hard edge on seams and trim.
class Surface {
  private readonly positions: number[] = [];
  private readonly uvs: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];

  grid(chart: Chart, cols: number[], rows: number[], sample: (u: number, v: number) => Sample) {
    const [x, y, width, height] = chart;
    const first = this.positions.length / 3;
    for (const [j, row] of rows.entries()) {
      for (const [i, col] of cols.entries()) {
        const { point, u, v, light = 1 } = sample(col, row);
        this.positions.push(...point);
        this.uvs.push((x + width*u) / 1024, 1 - (y + height*v) / 2048);
        this.colors.push(light, light, light);
        if (!i || !j) continue;
        const k = first + j * cols.length + i;
        const a = k - cols.length - 1;
        this.indices.push(a, a+1, k, a, k, k-1);
      }
    }
  }

  quad(chart: Chart, a: Point, b: Point, c: Point, d: Point, light = 1) {
    const pts = [a,b,d,c];
    this.grid(chart, [0,1], [0,1], (u,v) => ({point: pts[u + v*2],u,v,light}));
  }

  geometry() {
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(this.indices);
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(this.uvs,2));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    geometry.computeVertexNormals();
    return geometry;
  }
}

const { lerp, clamp } = THREE.MathUtils;
function samples(n: number) {
  return Array.from({length: n+1}, (_,i) => i/n);
}

const axle = 1.45;
const floor = .086;
const front = -2.36;
const rear = 2.265;
const wheelRadius = .392;

function buildShell(rival:boolean, distant=false) {
  const body = new Surface(), glass = new Surface(), brakes = new Surface();
  // Cross sections from the nose to the rear deck. The crest rises over each tyre.
  const profile = [
    [front,.945,.661], [-2.232,1.04,.755], [-2.04,1.08,.816],
    [-1.85,1.1,.868], [-1.45,1.118,.922], [-1.12,1.09,.937],
    [-.92,1.068,.942], [-.22,1.057,.953], [.63,1.067,.966],
    [.955,1.085,.971], [1.45,1.119,.974], [1.84,1.106,.966],
    [2.07,1.071,.957], [2.19,1.032,.945], [rear,.957,.926]
  ];
  function section(z: number) {
    let i=1;
    while (i<profile.length-1 && profile[i][0]<z) i++;
    const a=profile[i-1], b=profile[i], t=(z-a[0])/(b[0]-a[0]);
    return {w: lerp(a[1],b[1],t), h: lerp(a[2],b[2],t)};
  }
  const stations = new Set(profile.map(p => p[0]));
  const wells: [number,number][][] = [];
  for (const center of [-axle,axle]) {
    const arc: [number,number][] = [[center-.47,floor]];
    for(const t of samples(distant ? 4 : rival ? 8 : 18)) {
      const z=center-.465*Math.cos(t*Math.PI);
      arc.push([z,.326+.49*Math.sin(t*Math.PI)]);
    }
    arc.push([center+.47,floor]);
    for(const [z] of arc) stations.add(z);
    wells.push(arc);
  }
  const sections = [...stations].sort((a,b) => a-b);
  const sides = [-1,1];
  const span = distant ? [-1,-.86,0,.86,1] : rival ? [-1,-.86,-.55,0,.55,.86,1]
    : [-1,-.97,-.91,-.83,-.64,-.34,0,.34,.64,.83,.91,.97,1];
  const heights = distant ? [0,.835,1] : rival ? [0,.37,.835,.957,1] : [0,.105,.32,.58,.77,.82,.89,.925,.958,.976,1];
  function outerWidth(z: number,y: number) {
    const {w,h}=section(z);
    const lip = clamp((h-y)/.095, 0, 1);
    const flank = clamp((h-.095-y)/.48,0,1);
    return w - .071*(1-lip)**2 - .023*flank**2 - .065*clamp((.38-y)/.30,0,1)**2;
  }
  function sidePoint(z: number, y: number, s: number): Point {
    return [s*outerWidth(z,y),y,z];
  }
  function topPoint(z: number, u: number): Point {
    const {h}=section(z);
    const bow = z===rear ? .138 : z===front ? -.156 : 0;
    return [u*outerWidth(z,h),h+.028*(1-u**2),z+bow*(1-u**6)];
  }
  const edgeY = new Map<number,number>(wells.flat());
  for(const z of sections) {
    if(edgeY.has(z)) continue;
    for(const well of wells) {
      for(let i=1;i<well.length;i++) {
        const [a,y0]=well[i-1], [b,y1]=well[i];
        if(z>a && z<b) edgeY.set(z, lerp(y0,y1,(z-a)/(b-a)));
      }
    }
  }
  for(const s of sides) {
    body.grid(s===-1?p.side:p.right,sections,heights,(z,t)=>{
      const {h}=section(z);
      const y=lerp(edgeY.get(z) ?? floor,h,t);
      const point=sidePoint(z,y,s);
      const u=(z-front)/(rear-front);
      return {point, u, v:(.967-y)/(.967-floor),
        light: .39+.61*clamp((y-.08)/.44,0,1)};
    });
    for(const well of wells) {
      const arch=sections.filter(z => z>=well[0][0] && z<=well[well.length-1][0]);
      // Rolled lip and a recessed, dark wheel tub, open at the bottom.
      if(!rival) body.grid(p.body,arch,[0,1],(z,t)=>{
        const y=edgeY.get(z)!;
        const point=sidePoint(z,y,s);
        point[0]+=s*(.005+.008*t);
        point[1]+=.017*t;
        return {point,u:t,v:0,light:t ? 1.22 : .42};
      });
      body.grid(p.black,arch,[0,1],(z,t)=>{
        const y=edgeY.get(z)!;
        const point=sidePoint(z,y,s);
        point[0]=lerp(point[0]+s*.005,s*.68,t);
        return {point,u:t,v:0};
      });
      if (!rival) body.grid(p.black,arch.slice(1,-1),[0,1],(z,t)=>({
        point:[s*.68,lerp(floor,edgeY.get(z)!,t),z],u:t,v:0
      }));
    }
  }
  // The decks only need rows where the body profile changes slope.
  const deckSections = profile.map(row => row[0]);
  for(const [a,b,chart] of [[front,-.92,p.hood],[-.92,1.45,p.body],[1.45,rear,p.deck]] as const) {
    body.grid(chart,span,deckSections.filter(z=>z>=a&&z<=b),(u,z)=>({
      point:topPoint(z,u), u:u*.5+.5, v:(z-a)/(b-a)
    }));
  }
  // A convex bumper wraps under the recessed tail. The ends meet the quarters
  // at fixed stations, so the side and end panels stay watertight when banking.
  const levels=[0,.046,.105,.235,.373,.43,.462,.49,.525,.63,.80,.89,.93,1];
  const shape=[0,.022,.028,.025,.016,.018,.005,.015,.053,.067,.057,.029,.015,-.021];
  function endPoint(z:number,u:number,v:number,depth=0):Point {
    const sign=z===rear ? 1:-1;
    const {h}=section(z);
    const y=lerp(h,floor,v);
    const round=1-u**6;
    const crown=.028*(1-u*u)*(1-v);
    let k=1;
    while(k<levels.length-1 && levels[k]<v) k++;
    const bulge=lerp(shape[k-1],shape[k],(v-levels[k-1])/(levels[k]-levels[k-1]));
    return [u*outerWidth(z,y),y+crown,z+sign*(round*((z===rear ? .138:.156)+bulge)+depth)];
  }
  const bumperHeights = distant ? [0,.43,.63,1] : rival ? [0,.105,.43,.49,.63,.89,1] : levels;
  for(const z of [rear,front]) {
    body.grid(z===rear ? p.tail:p.nose,span,bumperHeights,(u,v)=>({
      point:endPoint(z,u,v),u:(z===rear?u:-u)*.5+.5,v,
      light:(v<.05 ? .86:v>.89 ? .58:1)
    }));
  }
  body.quad(p.black,[-.84,floor,front],[.84,floor,front],[.84,floor,rear],[-.84,floor,rear]);
  // Chassis rails and exhaust runs become visible during a rollover.
  for (const side of sides) for (const [x,w,z,chart] of [[.63,.09,2.1,p.ink],[.30,.042,2.21,p.alloy]] as const) {
    body.grid(chart,[-1,0,1],[-z,z],(u,v)=>({
      point:[side*x+u*w,.045+.036*Math.abs(u),v],u:0,v:0,light:u===0?.47:.18
    }));
  }
  // Project the splitter and lower valance just beyond the painted fascia.
  for(const z of [rear,front]) {
    const ext=z===front ? -.068:.025;
    body.grid(p.ink,span,[0,1],(u,v)=>{
      const point=endPoint(z,u,1);
      point[0]*=1+.032*v;
      point[2]+=ext*v;
      return {point,u:0,v,light:.7};
    });
    body.grid(p.black,span,[0,1],(u,v)=>{
      const point=endPoint(z,u,1);
      point[0]*=1.032;
      point[1]-=v*.026;
      point[2]+=ext;
      return {point,u:0,v};
    });
  }
  // Recessed exhaust mouths with polished bevels and a ribbed diffuser.
  if(!rival){
    for(const d of sides){
      body.grid(p.alloy,samples(28),[0,1,2,3],(t,j)=>{
        const a=t*2*Math.PI,r=[1,.93,.79,.75][j];
        return {point:endPoint(rear,d*(.76+r*.14*Math.cos(a)),.936+r*.04*Math.sin(a),[.004,.034,.04,.008][j]),
          u:0,v:0,light:[.17,.72,.085,.008][j]};
      });
      for(const x of [.13,.31,.49]){
        body.quad(p.ink,endPoint(rear,d*x,.91,.009),endPoint(rear,d*x,.95,.047),
          endPoint(rear,d*x,1,.069),endPoint(rear,d*x,1,.014));
      }
    }
  }
  // Keep the lamp highlights on the convex rear fascia as it turns away.
  for(const s of sides) {
    for(let j=0;j<3;j++) {
      const start=.431+j*85/508;
      const lens=rival ? [start,start+.132] : [start,start+.066,start+.132];
      brakes.grid(p.white,lens,[.174,.204,.241,.263],(u,v)=>({
        point:endPoint(rear,s*u,v,.009),u:0,v:0,light:v===.204?3.4:v===.241?1.5:.48
      }));
    }
  }

  // Sloping windscreen, side windows with a proper C-pillar and crowned roof.
  const roofF=-.218, roofB=.734, roofW=.735, roofH=1.403;
  function roofPoint(u:number,v:number):Point {
    return [roofW*u,roofH+.034*(1-u*u)+.02*(1-(v*2-1)**2),lerp(roofF,roofB,v)];
  }
  body.grid(p.roof,span,samples(rival ? 3:6),(u,v)=>({point:roofPoint(u,v),u:u*.5+.5,v}));
  function screenPoint(back:boolean,u:number,t:number):Point {
    const z=back ? 1.608:-1.048;
    const lower=back ? .961:.929;
    const upper=roofPoint(u,back?1:0);
    const x=lerp(upper[0],u*.936,t);
    const y=lerp(upper[1],lower+.029*(1-u*u),t);
    const curve=(1-u*u)*Math.sin(Math.PI*t);
    return [x,y+.041*curve,lerp(upper[2],z,t)+(back ? .025:-.025)*curve];
  }
  brakes.grid(p.white,[-.15,0,.15],[.871,.905],(u,v)=>{
    const point=screenPoint(true,u,v);
    point[1]+=.006;
    return {point,u:0,v:0};
  });
  const rows=rival ? [0,.3,.65,1] : [0,.045,.19,.4,.6,.81,.95,1];
  for(const back of [true,false]) {
    const inner=rival ? [-.95,-.6,0,.6,.95] : [-.95,-.9,-.7,-.36,0,.36,.7,.9,.95];
    glass.grid(back?p.back:p.front,inner,rows,(u,v)=>({
      point:screenPoint(back,u,v),u:.5+(back?u:-u)/1.9,v
    }));
    if(back && !rival) {
      // Raised window stays catch the same moving light as the paint.
      for(const x of [-.69,-.35,.35,.69]) {
        body.grid(p.alloy,[-1,0,1],rows,(u,v)=>{
          const point=screenPoint(true,x+.008*u,v);
          point[1]+=u===0 ? .009 : .002;
          return {point,u:0,v:0,light:u===0 ? .76 : .13};
        });
      }
    }
    for(const s of sides) {
      body.grid(p.body,[.95,1],rows,(u,v)=>({point:screenPoint(back,u*s,v),u,v}));
    }
  }
  for(const s of sides) {
    function cabin(u:number,t:number):Point {
      const [x0,y0,z0]=screenPoint(false,s,t), [x1,y1,z1]=screenPoint(true,s,t);
      return [lerp(x0,x1,u),lerp(y0,y1,u)+.02*(1-(2*u-1)**2)*(1-t),lerp(z0,z1,u)];
    }
    glass.grid(p.quarter,[0,.24,.5,.75,1],rows,(u,v)=>({
      point:cabin(lerp(.054,.931-.073*v,u),v),u,v
    }));
    body.grid(p.body,[0,.054],rows,(u,v)=>({point:cabin(u,v),u,v}));
    body.grid(p.body,[0,1],rows,(u,v)=>({point:cabin(lerp(.931-.073*v,1,u),v),u,v}));
  }
  // Layback spoiler with deep end plates.
  function blade(u:number,v:number):Point {
    return [u*1.036,1.119-v*.164-.018*u*u,2.383-v*.103-.091*u**6];
  }
  body.grid(p.wing,span,[0,1],(u,v)=>({point:blade(u,v),u:.5+.5*u,v}));
  // Finish the back of the blade so lettering never shows through from the front.
  body.grid(p.secondary,span,[0,1],(u,v)=>{
    const point=blade(u,v);
    point[2]-=.025;
    return {point,u:.5+.5*u,v,light:.61};
  });
  body.grid(p.secondary,span,[0,1],(u,v)=>{
    const point=blade(u,0);
    point[2]-=.025*v;
    return {point,u:.5+.5*u,v};
  });
  for (const s of sides) {
    body.quad(p.ink,blade(s,0),blade(s,1),[s*1.036,.903,2.128],[s*1.036,1.04,2.173]);
    body.quad(p.ink,blade(.96*s,.07),blade(.96*s,1),[.993*s,.896,2.125],[.993*s,.939,2.103]);
  }
  return {body:body.geometry(),glass:glass.geometry(),brakes:brakes.geometry()};
}

function buildWheel(s:number,rival:boolean,distant=false) {
  const surface=new Surface();
  const chart:Chart=[0,0,1024,2048];
  const ring=samples(distant ? 8 : rival ? 16 : 32);
  const radii=[.354,.383,wheelRadius,wheelRadius,.383,.354,.28,.246,.213,.108,.001];
  const offsets=[-.158,-.148,-.125,.118,.143,.159,.165,.165,.14,.129,.146];
  const edges=rival ? [2,3,5,7,10] : offsets.map((_,i)=>i);
  surface.grid(chart,ring,edges,(t,i)=>{
    const angle=t*Math.PI*2;
    const y=radii[i]*Math.cos(angle),z=radii[i]*Math.sin(angle);
    // Keep the complete shoulder outside the ring of sidewall lettering.
    const r=i<5 ? .495 : radii[i]/.746;
    return {point:[s*offsets[i],y,z],u:.5-s*r*Math.sin(angle),v:.5-r*Math.cos(angle),
      light:i===0 ? .2:i<5 ? .65:1};
  });
  return surface.geometry();
}

function buildShadow() {
  const canvas=document.createElement('canvas');
  canvas.width=128;
  canvas.height=256;
  const c=canvas.getContext('2d')!;
  c.fillStyle='#01030a';
  // Contact occlusion stays tight to the sills, diffusing under the overhangs.
  for(let i=0;i<23;i++){
    c.globalAlpha=.004+.26*Math.exp(-((i-17)**2)/27);
    c.beginPath();
    c.roundRect(i,i*1.25,128-2*i,256-2.5*i,30-i*.8);
    c.fill();
  }
  c.globalAlpha=1;
  for(const s of [-1,1]) for(const z of [-axle,axle]) {
    const x=64+s*.965*128/2.96,y=128+z*256/5.75;
    const contact=c.createRadialGradient(x,y,4,x,y,16);
    contact.addColorStop(0,'#000009');
    contact.addColorStop(.45,'#000009ca');
    contact.addColorStop(1,'#00000900');
    c.fillStyle=contact;
    c.fillRect(x-16,y-16,32,32);
  }
  return new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas),transparent:true,
    opacity:.92,depthWrite:false});
}

// The reflection is evaluated once in world space on the six faces of a cube.
// A continuous direction field keeps the streaks intact across the cube edges.
const courseSkies = new Map<number,THREE.CubeTexture>();
function skyReflection(sun?:THREE.Vector3,morning=false,city=false) {
  const size=128;
  const faces=Array.from({length:6},(_,i)=>{
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=size;
    const c=canvas.getContext('2d')!;
    const image=c.createImageData(size,size);
    const ray=new THREE.Vector3();
    for(let row=0;row<size;row++){
      const v=(row+.5)*2/size-1;
      for(let col=0;col<size;col++){
        const u=(col+.5)*2/size-1;
        switch (i) {
          case 0: ray.set(1,-v,-u); break;
          case 1: ray.set(-1,-v,u); break;
          case 2: ray.set(u,1,v); break;
          case 3: ray.set(u,-1,-v); break;
          case 4: ray.set(u,-v,1); break;
          default: ray.set(-u,-v,-1);
        }
        const {x,y,z}=ray.normalize();
        const a=Math.atan2(x,z);
        const ridge=.15+.055*Math.sin(a*6)+.022*Math.cos(a*14)+.013*Math.sin(a*37);
        const sky=THREE.MathUtils.smoothstep(y,ridge,ridge+.028);
        const haze=Math.exp(-((y-.18)**2)*5);
        const veil=.018*Math.sin(15*x+9*z)+.011*Math.sin(28*x-34*z)+.005*Math.cos(100*x+57*z);
        const streak=y-.796-.11*Math.sin(a*3+.8)-.023*Math.cos(a*7)+veil;
        const cloud=Math.exp(-streak*streak*430)*(.52+.34*Math.sin(8*x-12*z));
        const glint=Math.exp(-((x-.168)**2+(z+.491)**2)*88)*sky;
        const rail=Math.exp(-((y+.048)**2)*1200);
        const asphalt=THREE.MathUtils.smoothstep(-y,.01,.49);
        const road=asphalt*(31+8*Math.cos(a*6))+132*rail;
        const offset=(row*size+col)*4;
        image.data[offset]=12+road+sky*(18+180*haze+190*cloud)+244*glint;
        image.data[offset+1]=19+road+sky*(69+135*haze+155*cloud)+240*glint;
        image.data[offset+2]=32+road+sky*(138+83*haze+96*cloud)+223*glint;
        if(city){
          // Bake the skyline once per course, shared by the field. High
          // contrast window strips read on grazing glass and glossy paint.
          const bearing=(a/Math.PI+1)*32;
          const block=Math.floor(bearing),floor=Math.floor(y*57);
          const tower=.19+.36*(.5+.5*Math.cos(block*35.13));
          const lit=y>.015&&y<tower&&Math.sin(floor*5.72+block*2.2)>.15;
          const panes=lit&&Math.cos(bearing*31)>.04?1:0;
          const warm=block%3===1;
          const edge=y>0&&y<tower&&bearing-block<.105;
          const spec=Math.pow(Math.max(0,Math.cos(a*18)),40)*Math.exp(-((y-.64)**2)*55);
          const dusk=y>=tower?.72+.45*haze:.24;
          image.data[offset]=road*.64+37*dusk+panes*(warm?238:128)+spec*238+(edge?67:0);
          image.data[offset+1]=road*.74+69*dusk+panes*181+spec*202+(edge?109:0);
          image.data[offset+2]=road*.86+119*dusk+panes*(warm?102:224)+spec*144+(edge?155:0);
        }else if(sun){
          // Cube textures use the opposite X convention to the scene.
          const gold=Math.pow(Math.max(0,-x*sun.x+y*sun.y+z*sun.z),75)*sky;
          if(morning){
            image.data[offset]=13+road+sky*(26+202*haze+199*cloud)+255*gold;
            image.data[offset+1]=20+road+sky*(91+127*haze+159*cloud)+220*gold;
            image.data[offset+2]=35+road+sky*(154+48*haze+86*cloud)+156*gold;
          }else{
            image.data[offset]=15+road+sky*(37+211*haze+195*cloud)+225*gold;
            image.data[offset+1]=18+road+sky*(79+101*haze+137*cloud)+165*gold;
            image.data[offset+2]=33+road+sky*(126-26*haze+73*cloud)+68*gold;
          }
        }
        image.data[offset+3]=255;
      }
    }
    c.putImageData(image,0,0);
    return canvas;
  });
  const cube=new THREE.CubeTexture(faces);
  cube.colorSpace=THREE.SRGBColorSpace;
  cube.needsUpdate=true;
  return cube;
}

function buildParts() {
  function model(rival:boolean) {
    return {...buildShell(rival), left:buildWheel(-1,rival), right:buildWheel(1,rival)};
  }
  // Bake one rotating-wheel exposure, shared by the entire field.
  const tyreMaterial = new THREE.MeshPhongMaterial({
    map:tyreMap(),vertexColors:true,side:THREE.DoubleSide,shininess:15,specular:0x171825
  });
  const spinning = tyreMaterial.clone();
  const surface = document.createElement('canvas');
  surface.width = surface.height = 512;
  const ctx = surface.getContext('2d')!;
  ctx.translate(256,256);
  for (let i=0; i<32; i++) {
    ctx.globalAlpha = 1/(i+1);
    ctx.rotate(.049);
    ctx.drawImage(tyreMaterial.map!.image,-256,-256);
  }
  spinning.map = new THREE.CanvasTexture(surface);
  spinning.map.colorSpace = THREE.SRGBColorSpace;
  return {
    hero:model(false), rival:model(true), distant:buildShell(true,true).body, tyreMaterial, spinning,
    shadow:new THREE.PlaneGeometry(2.96,5.75), shade:buildShadow(), sky:skyReflection()
  };
}
let parts: ReturnType<typeof buildParts> | undefined;

// Intersect the reflected view ray with the tunnel ceiling in track space.
// One shared pair of lamp rows follows the same 16 bays as the tunnel mesh.
function tunnelLights(glass: THREE.MeshBasicMaterial) {
  const frame=new THREE.Matrix3();
  const gates=new THREE.Vector2();
  const stands=new THREE.Vector2();
  const lamps=new THREE.Vector4(0,0,1,0);
  const cityLength={value:0};
  glass.onBeforeCompile=shader=>{
    shader.uniforms.roadFrame={value:frame};
    shader.uniforms.stands={value:stands};
    shader.uniforms.gates={value:gates};
    shader.uniforms.lamps={value:lamps};
    shader.uniforms.cityLength=cityLength;
    shader.vertexShader=`
      uniform mat3 roadFrame;
      varying vec3 glassPoint;
      varying vec3 glassRay;
    `+shader.vertexShader.replace('#include <envmap_vertex>',`
      #include <envmap_vertex>
      glassPoint = roadFrame * (mat3(modelMatrix) * transformed);
      glassRay = roadFrame * vReflect;
    `);
    shader.fragmentShader=`
      uniform vec2 stands;
      uniform vec2 gates;
      ${tunnelPalette}
      uniform float cityLength;
      uniform vec4 lamps;
      varying vec3 glassPoint;
      varying vec3 glassRay;
    `+shader.fragmentShader.replace('#include <envmap_fragment>',`
      #include <envmap_fragment>
      // Intersect the reflected view ray with the outside seating decks.
      // Mask the ends of each stand and soften distant roof supports.
      if (glassRay.x > .24 && stands.y > 0.) {
        float reach = (30. - lamps.x - glassPoint.x) / glassRay.x;
        float height = glassPoint.y + reach * glassRay.y;
        float along = glassPoint.z + reach * glassRay.z;
        float roof = 1. - smoothstep(.3, 1.25, abs(height - 13.5));
        float post = 1. - smoothstep(.015, .068, abs(fract((along + stands.x) / 11.5) - .5));
        float deck = smoothstep(0.,3.,height)*(1.-smoothstep(13.,15.,height));
        vec3 tint = vec3(.009,.019,.051) + vec3(.10,.15,.22)*post + vec3(.26,.32,.42)*roof;
        outgoingLight = mix(outgoingLight, tint, deck*stands.y*.74*smoothstep(.24,.5,glassRay.x));
      }
      if(glassRay.y>.15){
        vec2 canopy=glassPoint.xz+glassRay.xz*((8.5-glassPoint.y)/glassRay.y);
        float crossbar=min(abs(gates.x+canopy.y),abs(gates.y+canopy.y));
        float coverage=(1.-smoothstep(1.2,1.75,crossbar))*(1.-smoothstep(16.,18.,abs(canopy.x+lamps.x)));
        outgoingLight=mix(outgoingLight,vec3(.018,.043,.091)+vec3(.27,.36,.41)*smoothstep(.94,1.4,crossbar),coverage*.84);
      }
      if (lamps.w > 0.0 && glassRay.y > 0.15) {
        vec2 hit = lamps.xy + glassPoint.xz + glassRay.xz * ((10.11 - glassPoint.y) / glassRay.y);
        float bay = floor(hit.y / lamps.z + 0.5);
        float dx = abs(abs(hit.x) - 7.28);
        float dz = abs(hit.y - bay * lamps.z);
        float strip = (1.0 - smoothstep(1.2, 2.2, dx)) * (1.0 - smoothstep(0.27, 1.05, dz));
        float spill = (1.0 - smoothstep(0.0, 3.6, dx)) * (1.0 - smoothstep(0.0, 2.7, dz));
        if(cityLength>0.){
          float endFade=smoothstep(0.,8.,min(hit.y,cityLength-hit.y));
          float row=min(abs(abs(hit.x)-5.08),abs(abs(hit.x)-10.69));
          float bank=1.-smoothstep(3.1,4.4,abs(mod(hit.y+3.75,15.)-7.5));
          outgoingLight+=endFade*lamps.w*tunnelTint(hit.y)*
            (.038+bank*(.38*(1.-smoothstep(.3,.93,row))+.12*(1.-smoothstep(.2,3.,row))));
        }else if (bay > 0.0 && bay < 16.0) {
          outgoingLight += lamps.w*vec3(.005,.19,.24)*(.43+.28*cos(hit.y*1.1+hit.x*.61)+.45*(1.-smoothstep(.0,.65,dx)));
          outgoingLight += lamps.w * vec3(0.43, 0.77, 1.0) * (strip * 0.26 + spill * 0.08);
        }
      }
    `);
  };
  return (track: SpeedwayTrack | undefined,distance:number,lateral:number,shade:number)=>{
    lamps.w=0;
    if(!track) return 0;
    const {right,up,tangent,s}=track.sampleAt(distance);
    const first = s < track.totalLength * .5;
    const start = first ? 134 : 1203, end = first ? 399 : track.totalLength - 120;
    stands.set(s-start, THREE.MathUtils.smoothstep(Math.min(s-start,end-s),-12,14));
    gates.set(s>track.totalLength*.5?s-track.totalLength:s,s-track.checkpointS);
    frame.set(right.x,right.y,right.z,up.x,up.y,up.z,tangent.x,tangent.y,tangent.z);
    if(track.harbour){
      // Pick the nearest actual gantry. The city has six intermediate gates.
      for(const fraction of track.course.checkpoints!){
        const delta=s-fraction*track.totalLength;
        if(Math.abs(delta)<Math.abs(gates.y))gates.y=delta;
      }
      const at=s>track.totalLength*.5?s-track.totalLength:s;
      const cover=Math.max(Math.min(at+164,-20-at),Math.min(at-86,206-at));
      stands.set(at+164,THREE.MathUtils.smoothstep(cover,-8,7));
    }
    cityLength.value=track.harbour?track.tunnelExit-track.tunnelEntry:0;
    const spacing=track.harbour ? 20 : (track.tunnelExit-track.tunnelEntry)/16;
    const offset=s-track.tunnelEntry;
    if(track.highland) {
      lamps.x=lateral;
      const ridge = s>track.totalLength*.5 ? s-track.totalLength : s;
      stands.set(ridge+90,THREE.MathUtils.smoothstep(Math.min(ridge+90,165-ridge),-12,14));
      return 0;
    }
    lamps.set(lateral,offset,spacing,shade);
    const lane=1-THREE.MathUtils.smoothstep(Math.abs(Math.abs(lateral)-7.28),0,6);
    return shade*lane*(.5+.5*Math.cos(2*Math.PI*offset/spacing));
  };
}

export function createStockCarMesh(livery: CarLivery): StockCarVisual {
  const shared=parts ??= buildParts();
  const model=livery.number===PLAYER_LIVERY.number ? shared.hero : shared.rival;
  const root=new THREE.Group(), bodyGroup=new THREE.Group();
  // Rotate the entire chassis about its centre. The shadow stays on the road.
  const pivot = new THREE.Group(), chassis = new THREE.Group();
  root.add(pivot);
  pivot.add(chassis);
  pivot.position.y = .68;
  chassis.position.y = -.68;
  chassis.add(bodyGroup);
  const localDetail=model===shared.hero;
  const map=paintCar(livery,localDetail);
  const shell=new THREE.MeshPhongMaterial({
    map,vertexColors:true,side:THREE.DoubleSide,shininess:84,specular:0x55545b,
    emissive:0xffffff,emissiveMap:map,emissiveIntensity:.32,
    envMap:shared.sky,combine:THREE.AddOperation,reflectivity:1
  });
  // A cubic falloff keeps the livery saturated straight on and picks up the
  // skyline along grazing edges. Reuse Phong's world-space reflection lookup.
  const damage = model === shared.hero ? new BodyDamage(512, 96) : new BodyDamage(256, 48);
  shell.onBeforeCompile = shader => {
    damage.apply(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <envmap_fragment>',`
      float grazing = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
      specularStrength = 0.031 + 0.79 * grazing * grazing * grazing;
      #include <envmap_fragment>
    `);
  };
  const glazing=new THREE.MeshBasicMaterial({
    map,side:THREE.DoubleSide,envMap:shared.sky,combine:THREE.AddOperation,reflectivity:.42
  });
  let currentLivery=livery;
  function setLivery(next:CarLivery){
    if(next===currentLivery)return;
    const previous=shell.map;
    shell.map=shell.emissiveMap=glazing.map=paintCar(next,localDetail);
    if(localDetail && currentLivery.sponsor!=='REDLINE')previous?.dispose();
    currentLivery=next;
  }
  const overhead=model===shared.hero ? tunnelLights(glazing) : null;
  const brakeLights=new THREE.MeshBasicMaterial({color:0x99131a,side:THREE.DoubleSide,vertexColors:true});
  const shellMesh=new THREE.Mesh(model.body,shell);
  const lampMesh=new THREE.Mesh(model.brakes,brakeLights);
  bodyGroup.add(shellMesh,new THREE.Mesh(model.glass,glazing),lampMesh);
  const shadow=new THREE.Mesh(shared.shadow,shared.shade);
  shadow.rotation.x=-Math.PI/2;
  shadow.position.set(0,.013,0);
  root.add(shadow);
  const frontWheels: THREE.Mesh[] = [];
  const wheels: THREE.Mesh[] = [];
  for (const s of [-1,1]) {
    for (const z of [-axle,axle]) {
      const wheel = new THREE.Mesh(s===1?model.right:model.left,shared.tyreMaterial);
      wheel.position.set(s*.939,.342,z);
      wheel.rotation.order='YXZ';
      chassis.add(wheel);
      wheels.push(wheel);
      if(z<0) frontWheels.push(wheel);
    }
  }
  let lastSky: THREE.Vector3 | undefined;
  let skySide = 0;
  function setWheelTravel(distance:number, speed:number, shade:number, track?:SpeedwayTrack, lateral=0, roll=distance) {
    const morning=!!track?.course?.daySun;
    const sun=track && (morning || track.course?.lateSun) ? track.sunDirection : undefined;
    const side=track?.harbour ? 3 : sun ? track!.direction*(morning?2:1) : 0;
    if(lastSky!==sun || side!==skySide){
      lastSky=sun;skySide=side;
      if(sun && !courseSkies.has(side)) courseSkies.set(side,skyReflection(sun,morning,side===3));
      shell.envMap=glazing.envMap=courseSkies.get(side) ?? shared.sky;
    }
    const pool=overhead?.(track,distance,lateral,shade) ?? 0;
    shell.color.setRGB(1-.75*shade+.12*pool, 1-.63*shade+.22*pool, 1-.4*shade+.3*pool);
    shell.emissiveIntensity = .32 - .17*shade;
    shell.reflectivity = 1-.91*shade;
    glazing.reflectivity = .255 - .215*shade;
    if (track) {
      const light = 1 - (1 - track.skyLight(distance,lateral)) * (1 - shade);
      shell.color.multiplyScalar(light);
      shell.emissiveIntensity *= light;
      shell.reflectivity *= light;
      glazing.reflectivity *= light;
    }
    for (const wheel of wheels) {
      wheel.rotation.x = -roll/wheelRadius;
      wheel.material = speed > 22 ? shared.spinning : shared.tyreMaterial;
    }
  }
  function setCrash(crash:Rollover) {
    const t = crash.phase, arc = Math.sin(Math.PI*t);
    // Touch down on one corner. Alternate the loaded side while settling.
    const rock = crash.rock, roll = -.24*rock, pitch = -.086*rock;
    pivot.position.y = .68 + crash.height + Math.abs(roll)*.97 + Math.abs(pitch)*1.52;
    pivot.rotation.set(crash.pitch*Math.sin(2*Math.PI*t)*arc + pitch,
      crash.side*(.48*arc+.12*rock), crash.side*(Math.PI*2*t + roll), 'YXZ');
    shadow.scale.setScalar(1-THREE.MathUtils.smoothstep(crash.height,0,1.2));
    shadow.visible = crash.height < 1.2;
  }
  return {setCrash,setLivery,damage,root,bodyGroup,frontWheels,wheels,shellMesh,lampMesh,contact:shadow,brakeLights,setWheelTravel};
}

// Batch repeated parts only. Each rival retains its own paint, glazing and damage.
// Matrices are relative to the fleet group, including suspension and rollover.
export function batchRivals(group:THREE.Group, cars:ReadonlyArray<{
  visual:StockCarVisual; totalDistance:number; speed:number; lateral:number; s:number
}>) {
  const shared=parts!;
  const batches:THREE.InstancedMesh[]=[];
  function batch(geometry:THREE.BufferGeometry, material:THREE.Material, capacity=cars.length) {
    const mesh=new THREE.InstancedMesh(geometry,material,capacity);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Moving instances are culled as cars below, before building the batches.
    mesh.frustumCulled=false;
    batches.push(mesh);
    group.add(mesh);
    return mesh;
  }
  const contact=batch(shared.shadow,shared.shade);
  const lamps=batch(shared.rival.brakes,new THREE.MeshBasicMaterial({side:THREE.DoubleSide,vertexColors:true}));
  lamps.setColorAt(0,new THREE.Color());
  lamps.instanceColor!.setUsage(THREE.DynamicDrawUsage);
  const left=batch(shared.rival.left,shared.spinning,cars.length*2);
  const right=batch(shared.rival.right,shared.spinning,cars.length*2);
  const farLeft=batch(buildWheel(-1,true,true),shared.spinning,cars.length*2);
  const farRight=batch(buildWheel(1,true,true),shared.spinning,cars.length*2);
  for(const {visual} of cars) {
    visual.contact.removeFromParent();
    visual.lampMesh.removeFromParent();
  }
  const view=new THREE.Frustum(), projection=new THREE.Matrix4(), matrix=new THREE.Matrix4();
  const sphere=new THREE.Sphere(new THREE.Vector3(),9);
  return (camera:THREE.PerspectiveCamera,track:SpeedwayTrack,practice:boolean,daylight:Daylight,skip?:StockCarVisual)=>{
    group.visible=!practice;
    if(practice)return;
    lamps.castShadow=farLeft.castShadow=farRight.castShadow=false;
    camera.updateMatrixWorld();
    view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const mesh of batches)mesh.count=0;
    for(const car of cars) {
      const v=car.visual;
      if(v===skip){v.root.visible=false;continue}
      const d2=v.root.position.distanceToSquared(camera.position);
      sphere.center.copy(v.root.position);
      const inView=view.intersectsSphere(sphere);
      const casts=daylight.covers(v.root.position,sphere.radius);
      v.root.visible=inView || casts;
      if(!v.root.visible)continue;
      const threshold=v.shellMesh.geometry===shared.distant?90:105;
      v.shellMesh.geometry=d2>threshold*threshold?shared.distant:shared.rival.body;
      v.setWheelTravel(car.totalDistance,car.speed,track.tunnelShade(car.s),track,car.lateral);
      v.bodyGroup.updateWorldMatrix(true,false);
      if(inView && v.contact.visible){
        v.contact.updateMatrix();
        contact.setMatrixAt(contact.count++,matrix.multiplyMatrices(v.root.matrix,v.contact.matrix));
      }
      if(inView){
        lamps.setColorAt(lamps.count,v.brakeLights.color);
        lamps.setMatrixAt(lamps.count++,v.bodyGroup.matrixWorld);
      }
      const far=!casts && d2>90*90;
      // At low speed the legible sidewalls use the original unblurred material.
      for(const wheel of v.wheels){
        wheel.visible=car.speed<=22;
        if(wheel.visible)continue;
        const mesh=wheel.position.x<0 ? (far?farLeft:left) : (far?farRight:right);
        wheel.updateMatrix();
        mesh.setMatrixAt(mesh.count++,matrix.multiplyMatrices(wheel.parent!.matrixWorld,wheel.matrix));
      }
    }
    for(const mesh of batches){
      mesh.visible=mesh.count>0;
      if(mesh.visible)mesh.instanceMatrix.needsUpdate=true;
    }
    lamps.instanceColor!.needsUpdate=true;
  };
}
