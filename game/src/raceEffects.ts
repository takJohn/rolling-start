import type { AICar } from './ai';
import * as THREE from 'three';
import type { PlayerCarPhysics } from './physics';
import type { SpeedwayTrack } from './track';

const { clamp, damp, smoothstep } = THREE.MathUtils;

// One quad per puff or spark. Only births touch an instance buffer. Motion,
// expansion and cooling use the simulation clock, so pausing freezes the trail.
class Spray {
  readonly geometry = new THREE.InstancedBufferGeometry();
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly origin: THREE.InstancedBufferAttribute;
  private readonly motion: THREE.InstancedBufferAttribute;
  private readonly style: THREE.InstancedBufferAttribute;
  private readonly ground?: THREE.InstancedBufferAttribute;
  private next = 0;
  private end = 0;

  constructor(private capacity: number, spark: boolean) {
    const attribute = (name: string) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      this.geometry.setAttribute(name, a);
      return a;
    };
    this.origin = attribute('birth');
    this.motion = attribute('motion');
    this.style = attribute('style');
    if (!spark) this.ground = attribute('ground');
    this.geometry.setAttribute('position', new THREE.Float32BufferAttribute(
      [-1,-1,0, 1,-1,0, 1,1,0, -1,1,0], 3));
    this.geometry.setIndex([0,1,2,0,2,3]);
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      blending: spark ? THREE.AdditiveBlending : THREE.NormalBlending,
      defines: spark ? { SPARK: 1 } : {},
      uniforms: { clock: { value: 0 } },
      vertexShader: `
        uniform float clock;
        attribute vec4 birth, motion, style;
        #ifndef SPARK
          attribute vec4 ground;
          varying float clearance;
        #endif
        varying vec2 xy;
        varying float fade, light;
        void main() {
          float age = clock - birth.w;
          float t = age / motion.w;
          if (t >= 1.) { gl_Position = vec4(2.,2.,2.,1.); return; }
          xy = position.xy;
          light = style.w;
          vec3 p = birth.xyz + age * motion.xyz;
          #ifdef SPARK
            p.y -= 12. * age * age;
            vec4 eye = modelViewMatrix * vec4(p,1.);
            vec3 velocity = motion.xyz - vec3(0.,24. * age,0.);
            vec3 axis = mat3(modelViewMatrix) * velocity;
            vec2 dir = normalize(axis.xy + vec2(.0001,0.));
            eye.xyz += axis * xy.x * style.x;
            eye.xy += vec2(-dir.y,dir.x) * xy.y * style.y;
            fade = 1. - t * t;
          #else
            vec4 eye = modelViewMatrix * vec4(p + ground.xyz * ground.w,1.);
            if (eye.z > -.5) { gl_Position = vec4(2.,2.,2.,1.); return; }
            float angle = style.z + t * 1.4;
            float c = cos(angle), s = sin(angle);
            float radius = style.x + t * 1.3;
            vec2 offset = mat2(c,s,-s,c) * xy * radius;
            eye.xy += offset;
            // Signed height of each corner above the bank at the contact patch.
            // Interpolate before fading so the road never slices a hard edge.
            vec3 up = mat3(modelViewMatrix) * ground.xyz;
            clearance = (ground.w + age * dot(motion.xyz,ground.xyz) + dot(up.xy,offset))
              / (.12 + .36 * radius);
            fade = style.y * (1. - t) * (1. - t) * smoothstep(.5,2.65,-eye.z);
          #endif
          gl_Position = projectionMatrix * eye;
        }`,
      fragmentShader: `
        varying vec2 xy;
        varying float fade, light;
        #ifndef SPARK
          varying float clearance;
        #endif
        void main() {
          #ifdef SPARK
            float head = .5 + .5 * xy.x;
            float a = (1. - smoothstep(.04, .28 + head * .72, abs(xy.y)))
              * smoothstep(0.,.45,head) * (1. - smoothstep(.86,1.,head));
            vec3 heat = mix(vec3(1.,.078,.003), vec3(1.,.88,.36), head * light * fade);
            gl_FragColor = vec4(heat, a * fade);
          #else
            vec2 q = xy + .085 * sin(7. * xy.yx) + .045 * sin(14. * xy);
            float a = (1. - smoothstep(.025,.91,dot(q,q))) * (1. - smoothstep(.66,1.,dot(xy,xy)));
            gl_FragColor = vec4(vec3(.82,.88,.98) * light, a * fade * smoothstep(.04,1.,clearance));
          #endif
          #include <colorspace_fragment>
        }`
    });
    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = spark ? 3 : 2;
    this.reset();
  }

  emit(now: number, pos: THREE.Vector3, velocity: THREE.Vector3, life: number,
       size: number, strength: number, light: number, up?: THREE.Vector3) {
    const i = this.next;
    this.origin.setXYZW(i, pos.x, pos.y, pos.z, now);
    this.motion.setXYZW(i, velocity.x, velocity.y, velocity.z, life);
    this.style.setXYZW(i, size, strength, Math.random() * 6.28, light);
    if (this.ground && up) {
      this.ground.setXYZW(i, up.x, up.y, up.z, size * .61);
      this.ground.needsUpdate = true;
    }
    this.origin.needsUpdate = this.motion.needsUpdate = this.style.needsUpdate = true;
    this.next = (i + 1) % this.capacity;
    this.geometry.instanceCount = Math.min(this.geometry.instanceCount + 1, this.capacity);
    this.mesh.visible = true;
    this.end = Math.max(this.end, now + life);
  }

  update(now: number) {
    if (!this.mesh.visible) return;
    if (now >= this.end) this.reset();
    this.mesh.material.uniforms.clock.value = now;
  }

  reset() {
    this.next = this.end = this.geometry.instanceCount = 0;
    this.mesh.visible = false;
  }
}

// A pair of independent quads per step lets a new slide start anywhere without
// connecting it to the last one, even when the circular history wraps around.
const SEGMENTS = 2048;
class TyreTrails {
  private readonly geometry = new THREE.BufferGeometry();
  private readonly positions = new THREE.BufferAttribute(new Float32Array(SEGMENTS * 8 * 3), 3);
  private readonly colors = new THREE.BufferAttribute(new Uint8Array(SEGMENTS * 8 * 4), 4, true);
  // Each axle owns its unfinished strip. All strips share one geometry.
  private readonly strips = Array.from({length:40},()=>({
    previous:[new THREE.Vector3(),new THREE.Vector3()], axis:new THREE.Vector3(),
    lastAlpha:0, lastBias:0, extending:false, index:0,
  }));
  private readonly edge = new THREE.Vector3();
  private segment = -1;
  readonly mesh: THREE.Mesh;

  constructor() {
    const indices = new Uint16Array(SEGMENTS * 12);
    const uv = new Float32Array(SEGMENTS * 16);
    for (let i = 0; i < SEGMENTS * 2; i++) {
      const k = 4 * i;
      indices.set([k,k+1,k+2,k+1,k+3,k+2], i * 6);
      uv.set([0,0,1,0,0,1,1,1], i * 8);
    }
    this.geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    this.geometry.setAttribute('position', this.positions.setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('color', this.colors.setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));

    // Soft shoulders and two fine tread grooves break up the rubber deposit.
    const data = new Uint8Array(64 * 4);
    for (let i = 0; i < 64; i++) {
      const x = Math.abs(i - 31.5);
      const coverage = (1 - smoothstep(x, 22, 32)) * (Math.abs(x - 13) < 1.5 ? .50 : 1);
      data.fill(255 * coverage, i * 4, i * 4 + 4);
    }
    const alphaMap = new THREE.DataTexture(data, 64, 1);
    alphaMap.magFilter = alphaMap.minFilter = THREE.LinearFilter;
    alphaMap.needsUpdate = true;
    this.mesh = new THREE.Mesh(this.geometry, new THREE.MeshBasicMaterial({
      alphaMap, color: 0x181a22, vertexColors: true, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
    }));
    this.mesh.frustumCulled = false;
    this.reset();
  }

  reset() {
    this.segment = -1;
    for (const strip of this.strips) { strip.lastAlpha=0; strip.extending=false; }
    this.geometry.setDrawRange(0, 0);
    this.mesh.visible = false;
  }

  release(slot=0) { this.strips[slot].lastAlpha = 0; this.strips[slot].extending=false; }

  append(tyres: THREE.Vector3[], across: THREE.Vector3, alpha: number, bias: number, slot=0) {
    const strip = this.strips[slot];
    const distance = strip.previous[0].distanceTo(tyres[0]);
    if (strip.lastAlpha && distance < .001) return;
    if (strip.lastAlpha && distance < 4) {
      // Stretch the newest segment right up to the contact patch on every
      // tick. Commit it to the history only after enough rubber is laid down.
      if (!strip.extending) {
        this.segment = (this.segment + 1) % SEGMENTS;
        strip.index = this.segment;
        this.geometry.setDrawRange(0, Math.min(SEGMENTS * 12, this.geometry.drawRange.count + 12));
        this.mesh.visible = true;
      }
      const base = strip.index * 8;
      for (let i = 0; i < 8; i++) {
        const wheel = i >> 2;
        const current = i & 2;
        const p = current ? tyres[wheel] : strip.previous[wheel];
        const load = 1 + (wheel * 2 - 1) * (current ? bias : strip.lastBias);
        const rubber = (current ? alpha : strip.lastAlpha) * load;
        const width = (i & 1 ? 1 : -1) * (.132 + .078 * rubber);
        this.edge.copy(p).addScaledVector(current ? across : strip.axis, width);
        this.positions.setXYZ(base+i, this.edge.x, this.edge.y, this.edge.z);
        this.colors.setXYZW(base+i, 1, 1, 1, rubber);
      }
      this.positions.addUpdateRange(base * 3, 24);
      this.colors.addUpdateRange(base * 4, 32);
      this.positions.needsUpdate = this.colors.needsUpdate = true;
      strip.extending = distance < .88;
      if (strip.extending) return;
    }
    strip.extending = false;
    strip.previous[0].copy(tyres[0]);
    strip.previous[1].copy(tyres[1]);
    strip.axis.copy(across);
    strip.lastAlpha = alpha;
    strip.lastBias = bias;
  }
}

// A single draw for tumbling, non-colliding fragments. Simulate only live slots.
class Fragments {
  readonly mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),
    new THREE.MeshStandardMaterial({roughness:.47,metalness:.25}),48);
  private slots = Array.from({length:48},()=>({
    pos:new THREE.Vector3(),vel:new THREE.Vector3(),up:new THREE.Vector3(),
    plane:0,age:0,life:0,size:0,spin:0
  }));
  private transform = new THREE.Object3D();
  private color = new THREE.Color();
  private cursor = 0;
  constructor() {
    this.mesh.frustumCulled=false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.reset();
  }
  reset() {
    for(const part of this.slots) part.life=0;
    this.mesh.count=this.cursor=0;
    this.mesh.visible=false;
  }
  scatter(origin:THREE.Vector3,frame:ReturnType<SpeedwayTrack['sampleAt']>,speed:number,force:number) {
    for(let n=0;n<4+Math.floor(5*force);n++){
      const i=this.cursor++%this.slots.length, f=this.slots[i];
      f.pos.copy(origin);
      f.up.copy(frame.up);
      f.plane=frame.pos.dot(frame.up)+.07;
      f.vel.copy(frame.tangent).multiplyScalar(speed*(.08+Math.random()*.26))
        .addScaledVector(frame.right,(Math.random()-.5)*21)
        .addScaledVector(frame.up,3+Math.random()*7);
      f.age=0; f.life=.8+Math.random()*.75;
      f.spin=(n%2?1:-1)*(6+Math.random()*14);
      f.size=(.12+Math.random()*.38)*(.6+.4*force);
      this.mesh.setColorAt(i,this.color.setHex([0x242935,0xa4aaba,0x101218,0xc52816][n%4]));
      this.mesh.count=Math.max(this.mesh.count,i+1);
    }
    this.mesh.instanceColor!.needsUpdate=true;
    this.mesh.visible=true;
  }
  step(dt:number) {
    if (!this.mesh.visible) return;
    let active=false;
    const obj=this.transform;
    for(let i=0;i<this.mesh.count;i++) {
      const f=this.slots[i];
      f.age+=dt;
      if(f.age>=f.life) obj.scale.setScalar(0);
      else {
        active=true;
        f.vel.addScaledVector(f.up,-24*dt);
        f.pos.addScaledVector(f.vel,dt);
        const height=f.pos.dot(f.up)-f.plane;
        if(height<0){
          f.pos.addScaledVector(f.up,-height);
          f.vel.addScaledVector(f.up,-1.5*f.vel.dot(f.up)).multiplyScalar(.72);
        }
        obj.position.copy(f.pos);
        const a=f.spin*f.age;
        obj.rotation.set(a,a*.63,a*1.24);
        const size=f.size*smoothstep(f.life-f.age,0,.24);
        obj.scale.set(size,size*.1,size*(i%2?.38:.7));
      }
      obj.updateMatrix();
      this.mesh.setMatrixAt(i,obj.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate=true;
    if(!active) this.reset();
  }
}

export class RaceEffects {
  private readonly fragments = new Fragments();
  readonly group = new THREE.Group();
  private readonly smoke = new Spray(128, false);
  private readonly sparks = new Spray(96, true);
  private readonly trails = new TyreTrails();
  private readonly tyres = [new THREE.Vector3(), new THREE.Vector3()];
  private readonly across = new THREE.Vector3();
  private readonly origin = new THREE.Vector3();
  private readonly velocity = new THREE.Vector3();
  private now = 0;
  private smokePhase = 0;
  private readonly rivalPhase = new Float32Array(39);
  private heat = 0;
  private lastLateralVel = 0;
  private lastSpeed = 0;

  constructor() {
    this.group.add(this.fragments.mesh, this.trails.mesh, this.smoke.mesh, this.sparks.mesh);
  }

  reset() {
    this.now = this.heat = this.smokePhase = this.lastSpeed = this.lastLateralVel = 0;
    this.rivalPhase.fill(0);
    this.fragments.reset();
    this.smoke.reset();
    this.sparks.reset();
    this.trails.reset();
  }

  // Reuse the player's smoke pool and rubber buffer. Limit nearby smoke so
  // a pack entering the hairpin cannot hide the braking markers.
  rivalSlides(dt:number, cars:readonly AICar[], player:PlayerCarPhysics, track:SpeedwayTrack) {
    let visible=0;
    for (const car of cars) {
      const i=car.id, slot=i+1;
      let gap=car.s-player.s;
      if (gap>track.totalLength*.5) gap-=track.totalLength;
      if (gap< -track.totalLength*.5) gap+=track.totalLength;
      if (Math.abs(car.slip)<.12 || car.crash.active || gap< -40 || gap>135) {
        this.trails.release(slot);
        this.rivalPhase[i]=0;
        continue;
      }
      const load=smoothstep(Math.abs(car.slip),.1,.42);
      const sin=Math.sin(car.slideYaw), cos=Math.cos(car.slideYaw);
      const frame=track.sampleAt(car.s);
      this.across.copy(frame.right).multiplyScalar(cos).addScaledVector(frame.tangent,sin);
      this.rivalPhase[i]+=dt*(8+12*load);
      const emit=visible++<4 && this.rivalPhase[i]>=1;
      this.rivalPhase[i]%=1;
      for(let j=0;j<2;j++){
        const side=j*2-1;
        const ds=(side*.939*sin-1.45*cos)/(1-frame.curvature*car.lateral);
        const road=track.sampleAt(car.s+ds);
        const tyre=this.tyres[j].copy(road.pos).addScaledVector(road.right,car.lateral+side*.939*cos+1.45*sin)
          .addScaledVector(road.up,.025);
        if (emit) {
          this.velocity.copy(road.tangent).multiplyScalar(.17*car.speed)
            .addScaledVector(road.right,side*1.7+sin*3).addScaledVector(road.up,1.6);
          this.smoke.emit(this.now,tyre,this.velocity,.31+.09*load,.28+.08*load,
            .27*load,.98-track.tunnelShade(road.s)*.56,road.up);
        }
      }
      this.trails.append(this.tyres,this.across,.37*load,.32*sin,slot);
    }
  }

  update(dt: number, player: PlayerCarPhysics, track: SpeedwayTrack,
         hitIntensity: number, wall: boolean, pillarSide?:number) {
    this.now += dt;
    this.fragments.step(dt);
    if (player.crash.flying) {
      this.heat = 0;
      this.trails.release();
    } else if (player.isDrifting || player.spinning || this.heat > 0) this.slide(dt, player, track);
    if (player.crash.landed) {
      for (const side of [-1,1]) {
        this.origin.set(side*.93,.13,1.42).applyQuaternion(player.worldQuat).add(player.worldPos);
        this.burst(track.sampleAt(player.s),player.speed,side,false,.6);
      }
    } else if (hitIntensity > .1) this.impact(player, track, hitIntensity, wall,pillarSide);
    this.lastLateralVel = player.lateralVel;
    this.lastSpeed = player.speed;
    this.smoke.update(this.now);
    this.sparks.update(this.now);
  }

  private slide(dt: number, player: PlayerCarPhysics, track: SpeedwayTrack) {
    // Project travel into the tyre frame. A car already travelling in the
    // direction its nose points has less scrub than one rotating across it.
    const slip = player.isDrifting || player.spinning ? player.rearSlip : 0;
    const angle = player.spinning ? player.heading + player.driftAngle : player.driftAngle;
    const sin = Math.sin(angle), cos = Math.cos(angle);
    const scrub = player.speed * sin + player.lateralVel * cos;
    const rolling = player.spinning ? player.speed : Math.max(0, player.speed * cos - player.lateralVel * sin);
    const spin = .28 * rolling * player.gasAmount * slip;
    const friction = smoothstep(Math.hypot(scrub, spin), 2, 38);
    const speedFactor = smoothstep(player.speed, 22, 58);
    const target = slip * speedFactor * (.26 + .74 * friction)
      * (.75 + .25 * player.gasAmount);
    // A short puff as the rear breaks loose, before sustained scrub builds.
    if (!this.heat && slip > .25) {
      this.heat = Math.min(.44, .7 * slip) * speedFactor;
      this.smokePhase = 1;
    }
    this.heat = damp(this.heat, target, target > this.heat ? 17 : 24, dt);
    if (this.heat < .015) {
      this.trails.release();
      this.smokePhase = 0;
      if (!slip) this.heat = 0;
      return;
    }

    // Meter puffs by wheel travel, including the extra spin under power.
    // The fractional remainder locates the contact between simulation ticks.
    const rate = Math.min(105, (rolling + spin) * (.46 + .56 * this.heat));
    this.smokePhase += rate * dt;
    const emissions = Math.floor(this.smokePhase);
    this.smokePhase -= emissions;
    const frame = track.sampleAt(player.s);
    const bias = clamp(.34 * player.driftAngle, -.17, .17);
    this.across.set(1, 0, 0).applyQuaternion(player.worldQuat);
    for (let i = 0; i < 2; i++) {
      const side = i * 2 - 1;
      // Match the rear wheel centres in carMesh, then project each contact
      // onto its own cross-section of the banked surface (including curbs).
      const tyre = this.tyres[i].set(side * .939, 0, 1.45).applyQuaternion(player.worldQuat);
      const ds = tyre.dot(frame.tangent) / (1 - frame.curvature * player.lateral);
      const road = track.sampleAt(player.s + ds);
      tyre.add(player.worldPos).sub(road.pos);
      const x = tyre.dot(road.right);
      const curb = clamp((Math.abs(x) - track.halfWidthAt(player.s+ds)) / track.curbWidth, 0, 1);
      const lift = .022 + .155 * curb - tyre.dot(road.up);
      tyre.add(road.pos).addScaledVector(road.up, lift);
      const load = this.heat * (1 + side * bias);
      for (let j = emissions - 1; j >= 0; j--) {
        const lag = (this.smokePhase + j) / rate;
        this.origin.copy(tyre).addScaledVector(road.tangent, -player.speed * lag)
          .addScaledVector(road.right, side * Math.random() * .14 - player.lateralVel * lag);
        this.velocity.copy(road.tangent).multiplyScalar(player.speed * (.18 + .13 * Math.random()))
          .addScaledVector(road.right, player.lateralVel * .24 + side * (1.3 + Math.random() * 2))
          .addScaledVector(road.up, 1.5 + .7 * load + Math.random() * .8);
        this.smoke.emit(this.now - lag, this.origin, this.velocity, .32 + .16 * load + Math.random() * .09,
          .27 + .12 * load + .1 * Math.random(), .44 * load, .99 - track.tunnelShade(road.s) * .57, road.up);
      }
    }
    this.trails.append(this.tyres, this.across, this.heat * (.56 + Math.random() * .06), bias);
  }

  private impact(player: PlayerCarPhysics, track: SpeedwayTrack, force: number, wall: boolean,pillarSide?:number) {
    const frame = track.sampleAt(player.s);
    const side = pillarSide || Math.sign(wall ? player.lateral : this.lastLateralVel - player.lateralVel) || 1;
    if(pillarSide){
      this.origin.set(side*1.08,.51,-1.6).applyQuaternion(player.worldQuat).add(player.worldPos);
    }else if (wall) {
      const quarter = Math.sign(player.driftAngle * side) * 1.85;
      this.origin.copy(frame.pos).addScaledVector(frame.right, side * (track.wallAt(player.s) - .13))
        .addScaledVector(frame.tangent, -quarter).addScaledVector(frame.up, .55);
    } else {
      // Infer the struck flank or bumper from the collision impulse.
      const flank = Math.abs(this.lastLateralVel - player.lateralVel) > 2;
      const z = flank ? .65 : this.lastSpeed > player.speed + .4 ? -2.3 : 2.3;
      this.origin.set(side * (flank ? 1.13 : .85), .43, z)
        .applyQuaternion(player.worldQuat).add(player.worldPos);
    }
    this.burst(frame,player.speed,side,wall,force);
  }

  wreck(s:number,lateral:number,speed:number,force:number,track:SpeedwayTrack,detailed:boolean,secondary:boolean) {
    const frame=track.sampleAt(s);
    this.origin.copy(frame.pos).addScaledVector(frame.right,lateral).addScaledVector(frame.up,.6);
    if(secondary) this.burst(frame,speed*.55,Math.sign(lateral)||1,false,force);
    if(!detailed) return;
    this.fragments.scatter(this.origin,frame,speed,force);
    const light=1-.55*track.tunnelShade(s);
    for(let i=0;i<8;i++){
      this.velocity.copy(frame.tangent).multiplyScalar(speed*(.025+.09*Math.random()))
        .addScaledVector(frame.right,7*(Math.random()-.5)).addScaledVector(frame.up,1+Math.random()*3);
      this.smoke.emit(this.now,this.origin,this.velocity,.45+Math.random()*.38,
        .34+Math.random()*.44,.36*force,light,frame.up);
    }
  }

  barrier(s:number, lateral:number, speed:number, track:SpeedwayTrack) {
    const frame = track.sampleAt(s), side = Math.sign(lateral);
    this.origin.copy(frame.pos).addScaledVector(frame.right,side*(track.wallAt(s)-.15)).addScaledVector(frame.up,.6);
    this.burst(frame,speed,side,true,1);
  }

  private burst(frame:ReturnType<SpeedwayTrack['sampleAt']>,speed:number,side:number,wall:boolean,force:number) {
    const count = Math.round(9 + force * 22);
    for (let i = 0; i < count; i++) {
      const spread = wall ? -side : side * (i % 3 ? 1 : -1);
      this.velocity.copy(frame.tangent).multiplyScalar(speed * (.16 + Math.random() * .52))
        .addScaledVector(frame.right, spread * (1 + Math.random() * (5 + force * 7)))
        .addScaledVector(frame.up, .7 + Math.random() * (4 + force * 6));
      this.sparks.emit(this.now, this.origin, this.velocity, .14 + Math.random() * .23,
        .008 + Math.random() * .016, .017 + Math.random() * .027, .42 + Math.random() * .58);
    }
  }
}
