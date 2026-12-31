import {PitCrew} from './pitCrew';
import {railCrowd} from './bluewaterCrowd';
import {courseBloom} from './bloom';
import {waterPark} from './waterpark';
import { aquarium } from './aquarium';
import * as THREE from 'three';
import { createSignAtlas, parkSignAspect, type Sign } from './textures';
import type { SpeedwayTrack, TrackSample } from './track';

const V = THREE.Vector3;
type Frame = THREE.Matrix4;
type Point = THREE.Vector3;
const up = new V(0, 1, 0);
const identity = new THREE.Matrix4();

function place(frame: Frame, x: number, y: number, z: number, yaw = 0) {
  const local = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);
  return new THREE.Matrix4().multiplyMatrices(frame, local);
}

function point(frame: Frame, x: number, y: number, z: number) {
  return new V(x, y, z).applyMatrix4(frame);
}

// Local +z points back towards the approaching driver. Use gravity-aligned
// frames for buildings, and road-aligned frames for tunnel and gantry spans.
function frameAt(sample: TrackSample, lateral = 0, tilted = false) {
  const base = sample.pos.clone().addScaledVector(sample.right, lateral);
  if (!tilted) {
    const angle = Math.atan2(-sample.tangent.x, -sample.tangent.z);
    return new THREE.Matrix4().makeRotationY(angle).setPosition(base);
  }
  return new THREE.Matrix4().makeBasis(sample.right, sample.up, sample.tangent.clone().negate())
    .setPosition(base);
}

class Panels {
  private readonly positions: number[] = [];
  public readonly geometry = new THREE.BufferGeometry();
  private readonly uvs: number[] = [];
  private readonly indices: number[] = [];
  private readonly colors: number[] = [];

  get vertexCount() { return this.positions.length / 3; }
  quad(a: Point, b: Point, c: Point, d: Point, color = 0xffffff,
    region: [number, number, number, number] = [0, 0, 1, 1], topColor = color) {
    const first = this.positions.length / 3;
    const [u0, v0, u1, v1] = region;
    const bottom = new THREE.Color(color), top = new THREE.Color(topColor);
    this.positions.push(...a.toArray(), ...b.toArray(), ...c.toArray(), ...d.toArray());
    this.uvs.push(u0, v0, u1, v0, u1, v1, u0, v1);
    this.colors.push(...bottom.toArray(), ...bottom.toArray(), ...top.toArray(), ...top.toArray());
    this.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  build() {
    const geometry = this.geometry;
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    return geometry;
  }

  add(group: THREE.Group, map: THREE.Texture | null = null, doubleSided = true) {
    const geometry = this.build();
    const material = new THREE.MeshBasicMaterial({
      side: doubleSided ? THREE.DoubleSide : THREE.FrontSide, vertexColors: true, map,
    });
    group.add(new THREE.Mesh(geometry, material));
    return material;
  }
}

// Each piece of opaque steel, concrete and cladding shares a unit cube.
// Local transforms are baked once, including diagonal beams and handrails.
class Structures {
  private readonly transforms: Frame[] = [];
  private readonly colors: number[] = [];

  box(frame: Frame, x: number, y: number, z: number, w: number, h: number, d: number, color: number) {
    const matrix = new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z);
    this.transforms.push(matrix.premultiply(frame));
    this.colors.push(color);
  }

  beam(a: Point, b: Point, width: number, color: number) {
    const delta = b.clone().sub(a);
    const length = delta.length();
    const q = new THREE.Quaternion().setFromUnitVectors(up, delta.normalize());
    this.transforms.push(new THREE.Matrix4().compose(a.clone().lerp(b, .5), q, new V(width, length, width)));
    this.colors.push(color);
  }

  add(group: THREE.Group, lit = true) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(),
      lit ? new THREE.MeshLambertMaterial() : new THREE.MeshBasicMaterial(), this.transforms.length);
    this.transforms.forEach((transform, i) => {
      mesh.setMatrixAt(i, transform);
      mesh.setColorAt(i, new THREE.Color(this.colors[i]));
    });
    mesh.computeBoundingSphere();
    group.add(mesh);
    return mesh;
  }
}

// The Galleon sits on the infield beside the first lagoon. The entire ship
// swings on one axle, with the fixed supports outside its swept volume.
function galleon(track: SpeedwayTrack, steel: Structures) {
  const base = place(identity, -126, 47, -255, 1.04);
  const pivot = new THREE.Group();
  pivot.name = 'The Galleon';
  pivot.position.setFromMatrixPosition(base);
  pivot.quaternion.setFromRotationMatrix(base);
  track.group.add(pivot);
  const ship = new THREE.Group();
  pivot.add(ship);
  const trim = new Structures(), skin = new Panels();
  const gold = 0xffbf27, cream = 0xfff2cb, red = 0xe32e3c, navy = 0x132e59;
  for (const side of [-1, 1]) {
    const z = side * 10;
    for (const end of [-1, 1]) {
      steel.beam(point(base, end*24, -51, z), point(base, 0, 1, z), 2.2, 0x089eb2);
      steel.beam(point(base, end*24, -51, z+side), point(base, 0, 1, z+side), .52, cream);
      steel.box(base, end*24, -46, z, 7, 8, 6, navy);
      trim.beam(new V(0,0,side*4), new V(end*15,-30,side*5), .85, gold);
      trim.beam(new V(0,0,side*4), new V(end*7,-32,side*6), .36, cream);
    }
    steel.box(base, 0, -24, z, 23, 1.1, 1.5, navy);
    steel.box(base, 0, 0, z, 6, 6, 3, gold);
    steel.box(base, 0, 0, z+side*1.6, 4, 4, .6, red);
  }
  steel.box(base, 0, 0, 0, 2, 2, 22, navy);

  // Swept bow and raised stern, with a gold gunwale and two-tone planking.
  const stations = Array.from({length:33},(_,i)=>25*(i/16-1));
  const hull = (x:number, side:number, t:number) => {
    const u = Math.abs(x/25);
    return new V(x*(.78+.22*t), -42+10*t+8*u**3, side*6*(1-u**4)*(.42+.58*t));
  };
  for (let i=1;i<stations.length;i++) {
    const a=stations[i-1], b=stations[i];
    skin.quad(hull(a,-1,1),hull(b,-1,1),hull(b,1,1),hull(a,1,1),0xda8541);
    for (const side of [-1,1]) {
      let low=0;
      for (const [high,color] of [[.28,navy],[.33,0x178596],[.46,0x783122],[.59,0xa24324],[.64,gold],[.95,0xad4124],[1,gold]]) {
        skin.quad(hull(a,side,low),hull(b,side,low),hull(b,side,high),hull(a,side,high),color,undefined,new THREE.Color(color).multiplyScalar(1.32).getHex());
        low=high;
      }
      const rail = (x:number,h:number) => hull(x,side,1).add(new V(0,h,0));
      trim.beam(rail(a,2),rail(b,2),.38,gold);
      trim.beam(rail(a,0),rail(a,2),.38,cream);
    }
  }
  // Conform each brass bezel to the slope and flare of the hull.
  for(const side of [-1,1]) for(let k=-5;k<=5;k++){
    const port=(j:number,r:number)=>{
      const a=j*Math.PI/8;
      const v=hull(k*3.75+Math.cos(a)*r,side,.795+.1*Math.sin(a)*r);
      v.z+=side*.15;
      return v;
    };
    for(let j=0;j<16;j++){
      skin.quad(port(j,1.18),port(j+1,1.18),port(j+1,.86),port(j,.86),j<8?cream:gold);
      skin.quad(port(j,.86),port(j+1,.86),port(j,0),port(j,0),navy,undefined,0x2789a4);
    }
  }
  for (let i=-4;i<=4;i++) {
    const x=i*4.25;
    // Riders sit inside the rail and move with the swinging hull.
    for(const z of [-3,-1,1,3]){
      const y=hull(x,0,1).y;
      trim.box(identity,x+.65,y+1.52,z,1.15,1.84,1.28,(i+z)%3?0x1379ae:gold);
      trim.box(identity,x+.65,y+2.81,z,.83,.88,.88,(i+z)%4?0xffba81:0xb46a41);
    }
    trim.box(identity,x,hull(x,0,1).y+1,0,1,2.6,8,i%2 ? red : navy);
  }
  // A bellied striped sail and a swallowtail pennant.
  trim.box(identity,0,-13,0,.9,40,.9,0x673723);
  trim.box(identity,0,-10,0,23,.7,.7,gold);
  const sail=(j:number,t:number)=>{
    const u=j/36, fold=Math.sin(j*Math.PI/4)**2;
    return new V((u-.5)*(20+4*t),-10-14*t-t*t*(fold*.76+1.3*Math.sin(u*Math.PI)),
      Math.sin(Math.PI*t)*(2.7+1.2*Math.sin(u*Math.PI)+.42*fold));
  };
  for (let i=0;i<36;i++) {
    const ink=new THREE.Color(Math.floor(i/4)%2?cream:red);
    const shade=(k:number)=>ink.clone().multiplyScalar((1.13-.43*(k/10)**2)*(.91+.12*Math.sin(i*Math.PI/2))).getHex();
    for (let k=0;k<10;k++) skin.quad(sail(i,k/10),sail(i+1,k/10),sail(i+1,(k+1)/10),sail(i,(k+1)/10),shade(k),undefined,shade(k+1));
  }
  for(const side of [-1,1]){
    trim.beam(new V(0,1,0),new V(11*side,-10,0),.21,cream);
    trim.beam(sail(side>0?36:0,1),hull(19*side,1,1),.22,cream);
  }
  skin.quad(new V(0,2,0),new V(10,2,0),new V(7,4,0),new V(0,4,0),red);
  skin.quad(new V(0,4,0),new V(7,4,0),new V(10,6,0),new V(0,6,0),red);
  trim.add(ship);
  skin.add(ship);
  // Approximate a 35 m pendulum with bounded substeps at low frame rates.
  let angle = 1.15, velocity = 0;
  ship.rotation.z = angle;
  return (dt:number) => {
    const steps = Math.ceil(dt*120);
    for (let i=0;i<steps;i++) {
      velocity -= (9.81/35)*Math.sin(angle)*dt/steps;
      angle += velocity*dt/steps;
    }
    ship.rotation.z = angle;
  };
}

// The wheel turns as one object while the individual suspended cabins stay
// upright. Their transforms are updated in the same instance buffer.
function observationWheel(track: SpeedwayTrack, steel: Structures) {
  const foundation = place(identity, 3, 51, -419, -.17);
  const axle = new THREE.Group();
  axle.name = 'Bluewater Wheel';
  axle.position.setFromMatrixPosition(foundation);
  axle.quaternion.setFromRotationMatrix(foundation);
  track.group.add(axle);
  const spokes = new Structures();
  const count = 24, radius = 41.5;
  const rim = (i: number, r: number, z: number) => {
    const a = Math.PI * 2 * i / count;
    return new V(r * Math.cos(a), r * Math.sin(a), z);
  };
  for (const dir of [-1, 1]) {
    for (const leg of [-1, 1]) {
      steel.beam(point(foundation, leg * 22, -54, dir * 12),
        point(foundation, 0, 0, dir * 4.2), 2.45, 0xeff5ff);
    }
    for (let i = 0; i < count; i++) {
      const a = rim(i, radius, dir * 2.48);
      const b = rim(i + 1, radius, dir * 2.48);
      const c = rim(i + .5, radius - 4.7, dir * 2.48);
      // Concentric sunburst truss and gold nodes on the outer hoop.
      spokes.beam(rim(i,13,dir*2),rim(i+1,13,dir*2),.86,0x0d79bf);
      spokes.beam(rim(i,4,dir*2),rim(i+.5,13,dir*2),.72,i%2?0xffbb0f:0xf74a28);
      spokes.box(identity,a.x,a.y,a.z,1.45,1.45,1.45,0xffef96);
      const mid=rim(i+.5,radius,dir*2.48);
      spokes.beam(a,mid,.96,0xf72932);
      spokes.beam(mid,b,.96,0xf72932);
      spokes.beam(c,mid,.34,0xfff6e9);
      spokes.beam(a, c, .51, 0xffd127);
      spokes.beam(c, b, .51, 0xffd127);
      spokes.beam(rim(i, 2, dir * 1.7), a, .43, 0xfff6e9);
    }
  }
  // Enamel hub with a sunburst on each face.
  const hub=new Panels();
  for(let i=0;i<48;i++){
    const edge=(j:number,r:number,z:number)=>rim(j/2,r,z);
    hub.quad(edge(i,4,-6),edge(i+1,4,-6),edge(i+1,4,6),edge(i,4,6),0xb41b37);
    for(const d of [-1,1]){
      const ray=(j:number)=>edge(j,j%2?2.18:3.52,d*6);
      hub.quad(edge(i,4,d*6),edge(i+1,4,d*6),ray(i+1),ray(i),0xff3b29);
      hub.quad(ray(i),ray(i+1),edge(i+1,0,d*6),edge(i,0,d*6),0xffbf08,undefined,0xfffbc1);
    }
  }
  hub.add(axle);
  // Two shared surfaces let the enamel vary per cabin while the glass,
  // window posts and waist trim keep their own colours.
  const enamel=new Panels(), glazing=new Panels();
  const ring=(j:number,r:number,y:number)=>new V(Math.cos(j*Math.PI/12)*r,y,.91*Math.sin(j*Math.PI/12)*r);
  for(let j=0;j<24;j++){
    function band(part:Panels,y:number,r:number,top:number,r2:number,ink:number,highlight=ink){
      part.quad(ring(j,r,y),ring(j+1,r,y),ring(j+1,r2,top),ring(j,r2,top),ink,undefined,highlight);
    }
    band(glazing,-4.2,0,-4.04,1.54,0x102948);
    band(enamel,-4.04,1.54,-3.56,2.1,0x838996,0xbabeca);
    band(enamel,-3.56,2.1,-2.58,2.29,0xbabeca,0xffffff);
    band(glazing,-2.58,2.31,-2.32,2.31,0xffd271,0xfffce4);
    const post=j%4===1;
    band(glazing,-2.32,2.31,-.96,2.31,post?0xb7d4e0:0x0d264b,post?0xffffff:j%4===2?0x81d5ef:0x3984af);
    band(glazing,-.96,2.31,-.82,2.32,0xfffbe3);
    band(enamel,-.82,2.32,-.42,1.86,0xdbe1ec,0xffffff);
    band(enamel,-.42,1.86,-.22,.44,0xffffff);
    band(glazing,-.22,.44,.16,.36,0x163657);
    band(glazing,.16,.36,.16,0,0x163657);
  }
  const material=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
  const cabins=[enamel,glazing].map(part=>{
    const mesh=new THREE.InstancedMesh(part.build(),material,count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.boundingSphere=new THREE.Sphere(new V(),radius+6);
    axle.add(mesh);
    return mesh;
  });
  const matrix=new THREE.Matrix4();
  for(let i=0;i<count;i++){
    spokes.beam(rim(i,radius,-2.67),rim(i,radius,2.67),.6,0x263b5a);
    cabins[0].setColorAt(i,new THREE.Color([0xff283d,0xffc409,0x1bcb9f,0x245dfa][i%4]));
    for(const mesh of cabins) mesh.setMatrixAt(i,matrix.setPosition(rim(i,radius,0)));
  }
  const rotating = spokes.add(axle);
  let angle = 0;
  return (dt: number) => {
    angle = (angle + dt * .092) % (Math.PI * 2);
    rotating.rotation.z = angle;
    for (let i = 0; i < count; i++) {
      const a = angle + Math.PI * 2 * i / count;
      const x = radius * Math.cos(a), y = radius * Math.sin(a);
      matrix.setPosition(x,y,0);
      for(const mesh of cabins) mesh.setMatrixAt(i,matrix);
    }
    for(const mesh of cabins) mesh.instanceMatrix.needsUpdate=true;
  };
}

// Painted fabric panels with alternating gores give the exit straight a
// landmark high enough to see while still under the canopy of the tunnel.
function balloons(steel: Structures, fabric: Panels) {
  const profile = [[.15, -.63], [.34, -.42], [.66, -.04], [.91, .34], [1, .79],
    [.94, 1.18], [.75, 1.51], [.4, 1.73], [0, 1.82]];
  const envelope = new THREE.SplineCurve(profile.map(([r,h])=>new THREE.Vector2(r,h))).getPoints(24);
  for (const [x, y, z, scale, primary, secondary] of [
    [-298, 65, 169, 16, 0xe92233, 0xffeeae],
    [-373, 78, 221, 12, 0x1859ef, 0xf8fdff],
    [-74, 65, 325, 15, 0xffb70b, 0xe92c26],
  ]) {
    const frame = place(identity, x, y, z);
    const p = (i: number, j: number) => {
      const angle = i * Math.PI / 30;
      const {x:r,y:h} = envelope[j];
      const radius = scale*r*(i%3 ? 1.015 : .975);
      return point(frame, radius*Math.cos(angle), scale*h, radius*Math.sin(angle));
    };
    for (let i = 0; i < 60; i++) {
      const angle = (i+.5)*Math.PI/30;
      const sun = (.74+.26*Math.cos(angle-.59))*[.85,1,.94][i%3];
      for (let j=0;j<envelope.length-1;j++) {
        const tint = j>=6 && j<9 ? 0xffd337 : Math.floor(i/3)%2 ? primary : secondary;
        const color = new THREE.Color(tint).multiplyScalar(sun*(.55+j*.029));
        fabric.quad(p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1),
          color.getHex(),undefined,color.multiplyScalar(1.026).getHex());
      }
    }
    for (const side of [-1, 1]) {
      steel.beam(point(frame, 1.1 * side, -.85 * scale, 0),
        point(frame, side * .15 * scale, -.63 * scale, 0), .16, 0x432427);
    }
    steel.box(frame, 0, -.91 * scale, 0, 3.41, 2.37, 3.41, 0x965927);
  }
}

export function addCourseProps(track: SpeedwayTrack) {
  const steel = new Structures(), lights = new Structures();
  const supporters=railCrowd();
  const facade = new Panels(), signage = new Panels();
  const atlas = createSignAtlas();
  const section = (s: number, offset = 0, tilted = false) => frameAt(track.sampleAt(s), offset, tilted);
  const lettering:number[] = [];
  const sign = (frame: Frame, key: Sign, w: number, h: number) => {
    const x = w / 2, y = h / 2;
    if (key !== 'arrow' && key !== 'lamps') lettering.push(signage.vertexCount);
    // Crop the decorative ends to fit narrower boards without squeezing the badge.
    if (key==='speedway' && w/h>parkSignAspect.speedway) key='start';
    const uv = atlas.regions[key].slice() as [number,number,number,number];
    if (key==='start' || key==='speedway') {
      const inset = (uv[2]-uv[0])*.5*(1-w/h/parkSignAspect[key]);
      uv[0]+=inset;
      uv[2]-=inset;
    }
    signage.quad(point(frame, -x, -y, 0), point(frame, x, -y, 0),
      point(frame, x, y, 0), point(frame, -x, y, 0), 0xffffff, uv);
  };

  for (const s of [0, track.checkpointS]) {
    const f = section(s, 0, true);
    for (const side of [-1, 1]) {
      const x = side * 16.8;
      steel.box(f, x, .5, 0, 1.7, 21, 1.8, 0xdce7f1);
      steel.box(f, x, 4.2, .99, 1.12, 7.6, .24, 0x134695);
      steel.beam(point(f, x, 6.7, 0), point(f, side * 13.2, 9.7, 0), .46, 0xfec20d);
      for (let i = 0; i < 3; i++) {
        lights.box(f, x, 7.1 - i * .53, 1.14, 1.2, .2, .18, 0xffd215);
      }
    }
    steel.box(f, 0, 10.65, 0, 36, 4.3, 2.6, 0x283752);
    sign(place(f, 0, 10.65, 1.33), s ? 'checkpoint' : 'start', 35.6, 4);
    if (!s) sign(place(f, 0, 10.65, -1.33, Math.PI), 'start', 35.6, 4);
    steel.box(f, 0, 12.84, 0, 36.2, .24, 2.8, 0xeef9ff);
    steel.box(f, 0, 8.41, 0, 36.2, .2, 2.8, 0xbdccd8);
    for (let i = -2; i <= 2; i++) {
      steel.box(f, i * 1.35, 7.82, .87, 1.25, 1.08, .8, 0x0b1528);
      lights.box(f, i * 1.35, 7.82, 1.3, .83, .69, .16, 0x47ff91);
    }
  }

  // Staggered box markings follow the road's local slope all the way to the line.
  for (let row = 0; row < 10; row++) {
    for (const side of [-1, 1]) {
      const s = -11 - row * 10.8 + side * 1.86;
      const center = side * 5.83;
      const mark = (x: number, z: number) => track.trackToWorld(s - z, center + x, .028);
      facade.quad(mark(-1.72, 0), mark(1.72, 0), mark(1.72, .21), mark(-1.72, .21), 0xe5e6e1);
      for (const x of [-1.72, 1.54]) {
        facade.quad(mark(x, .21), mark(x + .18, .21), mark(x + .18, 1.43), mark(x, 1.43), 0xe5e6e1);
      }
    }
  }

  // A projecting, tiled arch follows the shape of the glass. Sweep from
  // left to right so the two word panels can exchange UVs in Mirror mode.
  const archUVs:number[]=[];
  function reefGate(f:Frame){
    const [u0,v0,u1,v1]=atlas.regions.tunnel;
    const uv=(x:number)=>u0+(u1-u0)*(x-8)/1008;
    const rim=(a:number,r:number,z:number)=>point(f,(15.94+r)*Math.sin(a),1+(10.32+r)*Math.cos(a),z);
    const count=48;
    for(let i=0;i<count;i++){
      const a=Math.PI*(i/count-.5),b=Math.PI*((i+1)/count-.5);
      // Recessed soffit, bronze trim and pale ceramic coping.
      const band=(r:number,R:number,z:number,Z:number,base:number,top=base)=>
        facade.quad(rim(a,r,z),rim(b,r,z),rim(b,R,Z),rim(a,R,Z),base,undefined,top);
      band(0,0,-.08,3.45,0x062b45,0x116380);
      band(0,.36,3.45,3.62,0x237b86,0xadfff9);
      band(.36,.7,3.62,3.14,0x103547);
      band(.7,5.46,3.14,3.14,i%2?0x095569:0x0a596c,0x148995);
      band(5.46,5.65,3.16,3.39,0xffba48,0xffef98);
      band(5.65,6.33,3.39,3.48,0x70b9b7,0xe5f6ea);
      band(6.33,6.64,3.48,3.12,0xf2fff7,0x99c4c0);
      band(6.64,6.64,3.12,-.35,0x72acae,0x2c6275);
      if(i%3===0) steel.beam(rim(a,5.68,3.46),rim(a,6.58,3.46),.067,0x306673);
      lights.beam(rim(a,.23,3.67),rim(b,.23,3.67),.16,0x74fff2);
      if(i<8||i>=40){
        if(i%2===0) lights.beam(rim(a+.018,3,3.27),rim(b-.018,3,3.27),.36,0xffcd62);
        continue;
      }
      if(i>=20&&i<28) continue;
      const x=i<20?12+(i-8)*30:652+(i-28)*30;
      archUVs.push(signage.vertexCount);
      signage.quad(rim(a,.72,3.18),rim(b,.72,3.18),rim(b,5.44,3.18),rim(a,5.44,3.18),
        0xffffff,[uv(x),v0,uv(x+30),v1]);
    }
    for(const d of [-1,1]){
      steel.box(f,19.26*d,-3.96,1.55,6.64,10,3.2,0x0f6975);
      steel.box(f,22.1*d,-3.96,3.22,.93,10,.5,0xbce5e0);
    }
    // A bevelled circular crest, sliced into strips inside the signage batch.
    const badge=(x:number,y:number,z:number)=>point(f,x*4.23,15.36+y*4.23,z);
    for(let j=0;j<32;j++){
      const a=-Math.cos(j*Math.PI/32),b=-Math.cos((j+1)*Math.PI/32);
      const h=Math.sqrt(1-a*a),k=Math.sqrt(1-b*b);
      const panel=(x:number,y:number)=>badge(x,y,4.36);
      const v=(y:number)=>(v0+v1)/2+(v1-v0)*y*124/240;
      const corner=(x:number,y:number)=>[uv(512+x*124),v(y)];
      const start=signage.vertexCount;
      signage.quad(panel(a,-h),panel(b,-k),panel(b,k),panel(a,h));
      crestCoords.push([start,...corner(a,-h),...corner(b,-k),...corner(b,k),...corner(a,h)]);
      for(const d of [-1,1])facade.quad(badge(a,d*h,3.09),badge(b,d*k,3.09),
        panel(b,d*k),panel(a,d*h),0x082c40,undefined,0xe69e38);
    }
  }
  const crestCoords:number[][]=[];

  aquarium(track);
  waterPark(track);
  const ribs=16;
  const step=(track.tunnelExit-track.tunnelEntry)/ribs;
  for(let i=0;i<=ribs;i++){
    const s=track.tunnelEntry+step*i;
    const f=section(s,0,true);
    const portal=i===0||i===ribs;
    const next=section(s+step,0,true);
    for(const dir of [-1,1]){
      const ring=(a:number)=>point(f,dir*15.94*Math.cos(a),1+10.32*Math.sin(a),0);
      if(i%2===0){
        for(let k=0;k<12;k++){
          const a=k*Math.PI/24,b=(k+1)*Math.PI/24;
          steel.beam(ring(a),ring(b),portal?.57:.24,0x14486b);
          if(k<10)lights.beam(ring(a).addScaledVector(track.sampleAt(s).tangent,-.15),
            ring(b).addScaledVector(track.sampleAt(s).tangent,-.15),.09,0x84ffff);
        }
      }
      if(i<ribs){
        facade.quad(point(f,dir*15.93,-.6,0),point(next,dir*15.93,-.6,0),
          point(next,dir*15.93,2,0),point(f,dir*15.93,2,0),0x122758);
        for(const [x,y,w,col] of [[15.81,1.95,.24,0x051d48],[15.8,2.13,.13,0x50ffff],[7.28,10.15,.12,0xbafaff]]){
          lights.beam(point(f,dir*x,y,0),point(next,dir*x,y,0),w,col);
        }
        lights.box(f,dir*7.28,10.11,0,2,.12,.55,0xffffff);
      }
      if(i===ribs){
        steel.box(f,dir*19.78,1,0,7.42,19.6,3.4,0x114270);
        for(let k=0;k<3;k++)lights.box(f,dir*(16.6+k*.63),5.2,1.76,.32,10.5,.12,0x39f8ff);
        for(let k=0;k<12;k++){
          const a=k*Math.PI/24,b=(k+1)*Math.PI/24;
          facade.quad(ring(a),ring(b),point(f,dir*15.94*Math.cos(b),11.6,0),
            point(f,dir*15.94*Math.cos(a),11.6,0),0x125886,undefined,0x092045);
        }
      }
    }
    if(i===0) reefGate(f);
    if (i===ribs) {
      steel.box(f, 0, 13.19, 0, 47.1, 5.04, 3.52, 0x092a57);
      steel.box(f, 0, 15.7, 0, 47.3, .42, 3.61, 0x3beaff);

      for (const x of [-11.7, -5.85, 0, 5.85, 11.7]) {
        lights.box(f, x, 10.4, 1.48, 1.79, .49, .47, 0x63ffc2);
      }
    }
  }

  // Floodlight towers point towards the apex, slightly turned towards the approach.
  for (let i = 0; i < 24; i++) {
    if ((i >= 2 && i <= 6) || (i >= 8 && i <= 12) || (i >= 19 && i <= 22)) continue;
    const f = place(section(i * track.totalLength / 24, 42), 0, 0, 0, -1.1);
    steel.box(f, 0, 4, 0, .65, 52, .65, 0x7d93ae);
    steel.box(f, 0, 29, 0, 10.8, 3.65, .69, 0x334764);
    sign(place(f, 0, 29, .36), 'lamps', 10.6, 3.48);
    for (const dir of [-1, 1]) {
      steel.beam(point(f, 0, 24.8, 0), point(f, dir * 4, 27.3, 0), .22, 0xb7cdd8);
    }
  }

  // On the exposed turns the stands follow the banking. The two decks,
  // concourse and stair aisles all use the same joints along the curve.
  const flags = new Panels();
  const flag = (f: Frame, x: number, y: number, z: number, i: number) => {
    steel.box(f, x, y + 4.5, z, .16, 9, .16, 0xe6f6ff);
    const base = place(f, x, y + 8.9, z, -.58);
    const colors = i % 3 === 0 ? [0x124397, 0xffffff, 0xf22d36]
      : i % 3 === 1 ? [0xf62d42, 0xffffff, 0xf62d42] : [0x1353ce, 0xffdf2d, 0x1353ce];
    const p = (u: number, v: number) => point(base, u * 6.2, -v * 3.35 - .57 * u, 0);
    for (let k = 0; k < 8; k++) {
      const a = k / 8, b = (k + 1) / 8;
      for (let j = 0; j < 3; j++) {
        const v = j / 3, w = (j + 1) / 3;
        flags.quad(p(a, w), p(b, w), p(b, v), p(a, v), colors[j], [a, w, b, v]);
      }
    }
  };
  for (const [start, end] of [[134, 399], [1203, track.totalLength - 120]]) {
    const bays = Math.round((end - start) / 23);
    const seat = (i: number) => section(start + (end - start) * i / bays, 20.2);
    const accent = start < 500 ? 0x155cd3 : 0xe11f3a;
    for (let i = 0; i < bays; i++) {
      const a = seat(i), b = seat(i + 1);
      const strip = (x: number, y: number, x2: number, y2: number, color: number, top = color) =>
        facade.quad(point(a, x, y, 0), point(b, x, y, 0),
          point(b, x2, y2, 0), point(a, x2, y2, 0), color, undefined, top);
      strip(0, -20, 0, 3.2, 0x32455d, 0xadbdd2);
      strip(-.08, 2.5, -.08, 3.35, i % 2 ? 0xf2f6fc : accent);
      strip(8, 8.1, 8, 10.5, 0x11233e, 0x29395a);
      strip(7.92, 9.6, 7.92, 10.7, accent);
      strip(7.91, 10.7, 7.91, 10.94, 0xe8f3ff);
      strip(20, -16, 20, 20.2, 0x314461, 0x142d5c);
      strip(19.9, 19.6, 19.9, 20.5, accent);
      for (const [x, y, x2, y2] of [[0, 3.2, 8, 8.5], [8, 10.9, 20, 19.8]]) {
        const rows=x===0?7:10;
        const rise=(y2-y)/rows,run=(x2-x)/rows;
        for(let j=0;j<rows;j++){
          const dx=x+run*j,dy=y+rise*j;
          strip(dx,dy,dx,dy+rise,0x223859,0x455b76);
          strip(dx,dy+rise,dx+run,dy+rise,0x5c7087,0x223859);
          const depth=dx+run*.48;
          supporters.row(point(a,depth,dy+rise,0),point(b,depth,dy+rise,0),accent,1,j%3!==0);
        }
        if (i === 0 || i === bays - 1) {
          const f = i ? b : a;
          facade.quad(point(f, x, -18, 0), point(f, x2, -18, 0),
            point(f, x2, y2, 0), point(f, x, y, 0), 0x232f48, undefined, 0x647996);
        }
      }
      flag(a, 19.8, 20, 0, i);
      const lamp = place(seat(i + .5), 19.8, 0, 0, -1.12);
      steel.box(lamp, 0, 22, 0, .46, 9, .46, 0x9cacc5);
      steel.box(lamp, 0, 26, 0, 8.2, 3.1, .6, 0x142643);
      sign(place(lamp, 0, 26, .34), 'lamps', 8, 2.9);
    }
  }

  // Seating follows the camber of the track at ground level. Deep trussed
  // canopies and tier fronts give each section a distinct silhouette.
  for (const [s, side] of [[-83, 1], [-21, 1], [41, 1], [103, 1], [-49, -1]]) {
    const f = section(s, side * 21.8);
    const front = (x: number, y: number, z: number) => point(f, x * side, y, z);
    const color = side < 0 ? 0x1c73d6 : 0xe72035;
    steel.box(f, side * 8.5, -5.5, 0, 17, 17, 60, 0x788ba3);
    steel.box(f, side * 16.7, 7.9, 0, .8, 14.5, 60, 0x233855);
    if (side < 0) {
      // The infield grandstand is seen from behind on the last bend.
      // Wrap the service side and end wall with the timing suite glazing.
      steel.box(f, -16.9, 3.6, 0, 1.35, .7, 60.5, 0xdfe9f6);
      steel.box(f, -16.9, 14.7, 0, 1.35, .76, 60.5, 0x1753be);
      for (let z = -30; z < 30; z += 6) {
        facade.quad(front(17.13, 3.9, z), front(17.13, 3.9, z + 6),
          front(17.13, 14.35, z + 6), front(17.13, 14.35, z), 0x5289a9, undefined, 0x15284d);
        steel.box(f, -17.18, 9.1, z, .42, 10.9, .28, 0x9fb7ce);
      }
      steel.box(f, -17.25, 8.4, 0, .32, .25, 60, 0xc9dbed);
      steel.box(f, -17.66, 9.4, 12, .56, 7.4, 32, 0x132347);
      sign(place(f, -18, 9.4, 12, -Math.PI / 2), 'speedway', 31.5, 7);
      steel.box(f, -8.52, 5.12, 30, 17.35, 4.4, .72, 0x172544);
      sign(place(f, -8.52, 5.12, 30.41), 'octane', 16.9, 4.05);
    }
    // Keep the two stair aisles open all the way to the back of the stand.
    for(let row=0;row<15;row++){
      const depth=row*1.12,base=3.1+row*.765;
      steel.box(f,side*(depth+.56),base-.43,0,1.13,.86,60,0x465972);
      for(const centre of [-20,0,20]){
        supporters.row(front(depth+.34,base,centre-9.6),front(depth+.34,base,centre+9.6),
          side<0?0x155cd3:0xe11f3a,side,row>1&&row%3!==0);
      }
    }
    steel.box(f, 0, 2.5, 0, .45, 1.12, 60, 0xecf5ff);
    steel.box(f, 0, 3.1, 0, .45, .2, 60, color);
    steel.box(f, side * 9, 18.5, 0, 20.7, .6, 61.6, 0xc2d0dc);
    steel.box(f, side * -1.4, 18.3, 0, .47, 1.18, 61.6, color);
    steel.box(f, side * -1.42, 17.58, 0, .5, .2, 61.6, 0xffffff);
    for (const z of [-29, 29]) {
      facade.quad(front(.08, 2.7, z), front(16.7, 2.7, z),
        front(16.7, 14.56, z), front(.08, 3, z), 0x405370, undefined, 0x1d2b43);
      steel.beam(front(16, 13.8, z), front(.03, 18.1, z), .39, 0xeff7fd);
      steel.box(f, side * 16, 10.5, z, .68, 15.5, .68, 0xf3f7ff);
      steel.box(f, side * 4.5, 9.3, z, .29, 16.2, .29, 0xd7ddeb);
    }
    for (let i = -1; i <= 1; i++) {
      const z = i * 18;
      steel.box(f, side * 8.5, 17.97, z, 19.6, .38, .48, 0x647995);
      flag(f, 0, 18.6, z, i + 1);
      steel.beam(front(13, 17.8, z), front(1, 15.9, z), .3, 0x52678a);
      steel.beam(front(1, 15.9, z), front(-1.36, 17.9, z), .27, 0xcddeef);
      steel.box(f, side * 5.5, 15.98, z, 13.5, .26, .31, 0xe5f6ff);
      sign(place(f, side * -.62, 16.94, z, -side * Math.PI / 2),
        (['axovik', 'speedway', 'redline'] as Sign[])[i + 1], 16.4, 1.95);
    }
  }
  // Infield pit lane with glazed timing suites, garage shutters and color-coded bays.
  const pit = section(88, -27.9);
  const crew=new PitCrew();
  steel.box(pit,8.12,-.61,0,2.92,1.25,160,0x49505b);
  steel.box(pit, 0, -2.8, 0, 14, 17, 164, 0x2a446a);
  steel.box(pit, 0, 6, 0, 16, .88, 165, 0xf0f5f9);
  steel.box(pit, -.6, 8.8, 0, 14.6, 5, 163, 0x175386);
  steel.box(pit, 0, 11.6, 0, 16.6, 1, 166, 0xf5f7fc);
  for (let i = 0; i < 20; i++) {
    const z = i * 8 - 76;
    const tone = [0xf12c24, 0x245deb, 0xffbc11, 0x0fc887][Math.floor(i / 3) % 4];
    steel.box(pit, 7.05, 2.6, z, .24, 4.7, 7.3, 0x15223e);
    steel.box(pit, 7.16, 4.91, z, .25, 1.2, 7.5, tone);
    steel.box(pit, 7.18, 2.3, z - 3.96, .56, 5.9, .44, 0xe9f1f5);
    // Slatted garage doors, awnings and flags make individual team boxes
    // identifiable beyond the chain-link fence even at speed.
    steel.box(pit, 7.97, 4.42, z, 1.74, .22, 7.45, tone);
    for (let j = 0; j < 5; j++) {
      const h = 1.24 + j * .61;
      facade.quad(point(pit, 7.19, h, z - 3.57), point(pit, 7.19, h, z + 3.57),
        point(pit, 7.19, h + .53, z + 3.57), point(pit, 7.19, h + .53, z - 3.57),
        0x11203c, undefined, 0x354c67);
    }
    if (i % 3 === 1) {
      steel.box(pit,8.44,.314,z,1.95,.6,4.53,0x253044);
      steel.box(pit,8.44,.62,z,1.97,.068,4.57,tone);
      crew.add(point(pit,8.62,.654,z-1.21),1.21,tone,0xf3f1de,'radio');
      crew.add(point(pit,8.07,.654,z+.78),1.8,tone,0xf3f1de,i%2?'board':'gun');
      sign(place(pit, 8.88, 4.73, z, Math.PI / 2),
        (['octane', 'axovik', 'flash', 'krestivo'] as Sign[])[Math.floor(i / 3) % 4], 7.5, 1.12);
      flag(pit, -2, 12, z, i);
    }
    steel.box(pit, 6.8, 8.8, z - 4, .67, 4.8, .37, 0x97b2c6);
    const pane = (h: number, dz: number) => point(pit, 6.81, h, z + dz);
    facade.quad(pane(6.47, -4), pane(6.47, 4), pane(8.41, 4), pane(8.41, -4),
      0x152745, undefined, 0x226198);
    facade.quad(pane(8.41, -4), pane(8.41, 4), pane(11.07, 4), pane(11.07, -4),
      0x76c6ee, undefined, 0x174382);
    steel.box(pit, 6.85, 8.44, z, .28, .14, 8, 0x153156);
  }
  crew.finish(track.group);
  // A cantilevered race-control room overlooks the start line.
  const control = place(pit, 0, 12.1, 62, Math.PI / 2);
  steel.box(control, 0, 4, 0, 26, 8, 11.5, 0x143062);
  steel.box(control, 0, 1.9, 0, 27, .72, 14, 0xe5203c);
  steel.box(control, 0, 8, 0, 28.7, .66, 15.3, 0xffffff);
  steel.box(control, 0, 8.46, 0, 28.7, .27, 15.3, 0x1040b8);
  const glass = (x: number, y: number) => point(control, x, y, 6 + (y - 2) * .17);
  for (let i = -12; i < 12; i += 4) {
    facade.quad(glass(i, 2.16), glass(i + 4, 2.16), glass(i + 4, 7.7), glass(i, 7.7),
      0x63bce8, undefined, 0x0f264a);
    steel.beam(glass(i, 2.16), glass(i, 7.7), .21, 0xe3f6ff);
  }
  for (const x of [-10, -8, 11]) {
    steel.box(control, x, 10.6, 0, .14, 6, .14, 0xe2f5ff);
    lights.box(control, x, 13.6, 0, .32, .33, .32, 0xff2d2c);
  }
  for (const z of [30, -30]) {
    const suite = place(pit, 5.6, 14.3, z, Math.PI / 2);
    steel.box(suite, 0, 0, 0, 23.5, 4, 5.6, 0x152b4c);
    sign(place(suite, 0, 0, 2.84), z > 0 ? 'pit' : 'speedway', 22.5, 3.72);
  }

  const sponsors: [number, Sign][] = [
    [.151, 'redline'], [.202, 'axovik'], [.252, 'octane'], [.301, 'krestivo'], [.356, 'flash'],
    [.539, 'speedway'], [.583, 'king'], [.658, 'octane'], [.718, 'redline'], [.76, 'krestivo'],
    [.92, 'flash'],
  ];
  for (const [fraction, key] of sponsors) {
    const s = track.totalLength * fraction;
    if (s < 400 || s > 1200) {
      // Attach sponsor boards to the concourse rather than through the seats.
      const f = place(section(s, 24), 0, 9.7, 0, -1.35);
      steel.box(f, 0, 0, 0, 17.8, 3.35, .66, 0x172a43);
      sign(place(f, 0, 0, .36), key, 17.5, 3.1);
      for (const x of [-5, 5]) steel.box(f, x, -2.6, 0, .23, 3, .23, 0x7f95ab);
      continue;
    }
    const f = place(section(s, 24.6), 0, 8.91, 0, -1.09);
    steel.box(f, 0, 0, 0, 23.3, 6.3, .92, 0x213450);
    sign(place(f, 0, 0, .48), key, 22.8, 5.86);
    for (const z of [-7, 7]) steel.box(f, z, -15.1, 0, .69, 24, .7, 0x8295a7);
  }
  for (const s of [284, 319, 355, 391, 427, 463, 499, 535, 1023, 1077, 1113, 1149, 1185, 1385, 1414]) {
    // Keep the outer end of each chevron ahead of the seating bowl.
    const inStands = s < 400 || s > 1200;
    const f = place(section(s, inStands ? 17.87 : 19.8), 0, 3.54, 0, inStands ? -1.21 : -.77);
    steel.box(f, 0, 0, 0, 8.4, 2.78, .52, 0x142035);
    sign(place(f, 0, 0, .28), 'arrow', 8.15, 2.48);
    steel.box(f, 0, -9, 0, .39, 15.5, .4, 0xdadfe7);
  }
  for (const apex of [1170]) {
    for (let i = 0; i < 3; i++) {
      const f = place(section(apex - 150 + i * 50, 17.83), 0, 5.52, 0, -.32);
      steel.box(f, 0, 0, 0, 4.14, 2.93, .48, 0x193152);
      sign(place(f, 0, 0, .26), (['brake3', 'brake2', 'brake1'] as Sign[])[i], 3.9, 2.66);
      steel.box(f, 0, -4.5, 0, .23, 6.3, .32, 0xcfd9e9);
    }
  }

  // The infield lap pylon can be read from the opposite straight.
  const tower = place(identity, -118, 0, -134, .42);
  steel.box(tower, 0, 18, 0, 10.8, 40, 10.8, 0x142442);
  steel.box(tower, 0, 44.1, 0, 14.2, 11.8, 14.2, 0x162a55);
  for (let i = 0; i < 4; i++) {
    const f = place(tower, 0, 0, 0, Math.PI / 2 * i);
    sign(place(f, 0, 44, 7.12), 'tower', 13.9, 10.23);
    for (let row = 0; row < 8; row++) {
      steel.box(f, -4.25, 35 - row * 3.3, 5.52, 1.7, 2.85, .35, 0x1e59b8);
      lights.box(f, -1.45, 35 - row * 3.3, 5.54, 2.3, 1.27, .22, 0xffcb1e);
      lights.box(f, 2.5, 35 - row * 3.3, 5.54, 3.5, .91, .22, 0xff7246);
    }
  }
  steel.box(tower, 0, 50, 0, 15, .74, 15, 0xfff6dc);
  steel.box(tower, 0, 53.8, 0, .3, 8, .3, 0xdaf4fc);
  lights.box(tower, 0, 57.9, 0, .7, .78, .7, 0xff3c32);

  const swingShip = galleon(track, steel);
  const advanceWheel = observationWheel(track, steel);
  balloons(steel, facade);
  steel.add(track.group);
  track.group.add(courseBloom(lights.add(track.group, false)));
  signage.add(track.group, atlas.map, false);
  // Only lettering needs reversing. Leave the chevrons pointing into the bend.
  const uv = signage.geometry.getAttribute('uv');
  for(const [start,...coords] of crestCoords) {
    for(let j=0;j<4;j++) uv.setXY(start+j,coords[2*j],coords[2*j+1]);
  }
  track.onMirror = () => {
    const [left,,right]=atlas.regions.tunnel;
    for(const start of archUVs){
      for(let j=0;j<4;j++) uv.setX(start+j,left+right-uv.getX(start+j));
    }
    for (const i of lettering) {
      const a = uv.getX(i), b = uv.getX(i+1);
      uv.setX(i,b); uv.setX(i+1,a); uv.setX(i+2,a); uv.setX(i+3,b);
    }
    uv.needsUpdate = true;
  };
  supporters.finish(track.group,track.tide);
  facade.add(track.group);
  facade.geometry.deleteAttribute('uv'); // Solid paint only. Flags below use UVs for wind.
  // All the cloth is a single draw. Anchor the leading edge to each pole
  // and send a pair of waves down the fabric, with a matching highlight.
  const wind = {value: 0};
  const cloth = flags.add(track.group);
  cloth.onBeforeCompile = shader => {
    shader.uniforms.wind = wind;
    shader.vertexShader = 'uniform float wind;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `
        #include <begin_vertex>
        float phase = 8.0 * uv.x - wind + position.x * .06 + position.z * .1 + uv.y * .66;
        transformed.z += uv.x * (.89 * sin(phase) + .26 * sin(phase * 2.1));
        transformed.y += uv.x * .27 * cos(phase);
        vColor.rgb *= .85 + .15 * cos(phase);
      `);
  };
  return (dt: number) => {
    wind.value += dt * 5.6;
    track.tide.value += dt;
    advanceWheel(dt);
    swingShip(dt);
  };
}
