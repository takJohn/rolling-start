import { button, keycap } from './buttons';
import * as THREE from 'three';
import type { PlayerCarPhysics } from './physics';
import type { SpeedwayTrack } from './track';

const { smootherstep, damp } = THREE.MathUtils;
const FLAG_SHOT_SECONDS = 5.4;
const VICTORY_SECONDS = 30;
const FADE_SECONDS = 1.4;
type Traffic = {s:number; lateral:number; speed:number};
type Pass = {car:Traffic; lane:number};

// Lap fraction, longitudinal and lateral offsets, elevation, FOV, lead.
// Use polar interpolation so a rear-to-front sweep never crosses the car.
const highlandOrbit = [
  [0, -8.4, 2.8, 3.4, 43, 0],
  [.036, -8.4, 2.8, 3.4, 43, 0],
  [.182, 7.5, 4.7, 2.6, 38, 0],
  [.305, -14, 6, 9, 54, 3],
  [.367, -7, 1, 2.5, 51, 3],
  [.406, -7, 1, 2.5, 51, 3],
  [.457, -15, 6, 6, 54, 4],
  [.514, -8, 2, 2.7, 52, 3],
  [.613, -6, 4, 2.5, 47, 1],
  [.691, -2, 8, 3.5, 41, 0],
  [.804, -10, 4, 7, 48, 2],
  [.858, -10, 3, 7, 48, 2],
  [.984, 7, 3, 2, 36, 0],
] as const;

// Hold the driver's view through the stripe, then track from the open side.
// Offsets follow the road frame, so banking and the first bend stay continuous.
export class FinishSequence {
  time = 0;
  private side = 1;
  private victory = false;
  private passing?:Pass;
  private cruise=75;
  get runoutSpeed(){return this.passing&&!this.results ? this.cruise : 75}
  private distance = 0;
  private progress = 0;
  private fading = false;
  private trafficLift = 0;
  private lastShotTime = 0;
  private results = false;

  private readonly lens = new THREE.PerspectiveCamera();
  driveFov?: number;
  get blend() { return this.results ? 1 : smootherstep(this.time, .55, 2.05); }

  private get remaining() {
    return (this.victory ? VICTORY_SECONDS : FLAG_SHOT_SECONDS) - this.time;
  }
  get complete() { return this.remaining <= 1e-9 || (this.victory && this.progress >= 1); }
  get shouldFade() { return this.fading; }

  private readonly target = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0,1,0);
  private readonly banner = document.getElementById('photo-finish')!;

  start(car: PlayerCarPhysics, position: string, confirm: string | false, touch = false, victory = false) {
    this.time = 0;
    this.driveFov = undefined;
    this.trafficLift = this.lastShotTime = 0;
    this.victory = victory;
    this.passing=undefined;
    this.cruise=Math.max(84,car.speed);
    this.distance = this.progress = 0;
    this.fading = this.results = false;
    this.banner.querySelector('span')!.textContent = victory ? 'VICTORY LAP' : 'FINISH';
    this.side = car.lateral > 0 ? -1 : 1;

    this.banner.querySelector('strong')!.textContent = position;
    this.setPrompt(confirm, touch);
    this.banner.classList.remove('hidden');
  }

  setPrompt(confirm: string | false, touch: boolean) {
    const hint=this.banner.querySelector('small')!;
    if(confirm)hint.replaceChildren(button(confirm),'  RESULTS');
    else if(touch)hint.textContent='TAP FOR RESULTS';
    else hint.replaceChildren(keycap('ENTER'),'  RESULTS');
  }

  hide() {
    this.results = true;
    this.banner.classList.add('hidden');
  }

  // Traffic has already advanced this tick. Work in road coordinates so a
  // backmarker just beyond the stripe is still ahead on a multi-lap course.
  private passingLane(player:PlayerCarPhysics,track:SpeedwayTrack,traffic:readonly Traffic[]){
    const x=player.lateral, length=track.totalLength;
    const gap=(car:Traffic)=>{
      const ds=car.s-player.s;
      return ds-Math.round(ds/length)*length;
    };
    const hall=track.course.hall;
    if(hall){
      const s=player.s/(track.course.metresPerUnit??1),rows=hall.rows;
      // Leave the approach and the entire pillar bank to the authored lanes.
      if(s>rows[0][0]-260&&s<rows[rows.length-1][0]+35){
        this.passing=undefined;
        return;
      }
    }
    if(this.passing&&gap(this.passing.car)<-10)this.passing=undefined;
    let front=this.passing?.car;
    if(!front){
      let nearest=Infinity;
      for(const car of traffic){
        const ds=gap(car),closing=this.cruise-car.speed;
        if(ds>5&&ds<nearest&&closing>1&&ds<18+closing*1.8&&Math.abs(x-car.lateral)<3){
          nearest=ds;
          front=car;
        }
      }
      if(!front)return;
    }
    // Reserve the whole swept path, including faster traffic coming from behind.
    const open=(lane:number)=>{
      const duration=Math.abs(lane-x)/5+.35;
      for(let i=0;i<=6;i++){
        const s=track.wrapS(player.s+player.speed*duration*i/6);
        if(Math.abs(lane)>track.halfWidthAt(s)-1.85)return false;
      }
      for(const other of traffic){
        if(other===front)continue;
        const ds=gap(other),end=ds+(other.speed-player.speed)*duration;
        if(Math.min(ds,end)>10||Math.max(ds,end)<-9)continue;
        const future=track.runoutLane(track.wrapS(other.s+other.speed*duration),other.lateral,duration);
        if(Math.max(other.lateral,future)>Math.min(x,lane)-2.85&&
           Math.min(other.lateral,future)<Math.max(x,lane)+2.85)return false;
      }
      return true;
    };
    if(this.passing){
      const lane=this.passing.lane;
      if(Math.abs(x-lane)<.01)return lane;
      if(open(lane))return lane;
      // Reconsider the other side if a car has filled the opening.
      this.passing=undefined;
      return x;
    }

    // Where convoy lanes converge, aim for the opposite inner file.
    const side=Math.sign(front.lateral)||track.direction;
    for(const sign of [-side,side]){
      const lane=track.course.finishLane ? sign*3.45 : front.lateral+sign*4.1;
      if(Math.abs(lane-front.lateral)<3.2||!open(lane))continue;
      this.passing={car:front,lane};
      return lane;
    }
  }

  advance(dt: number, player: PlayerCarPhysics, track: SpeedwayTrack, traffic:readonly Traffic[] = []) {
    this.time += dt;
    // Carry the actual crossing speed and revs through the pan.
    const step = dt;
    // The race result is already locked. Count actual travel, even if lapped
    // traffic slows the winner, without crossing any more scoring gates.
    this.distance += player.speed * step;
    this.progress = Math.min(1, this.distance / track.totalLength);
    this.fading ||= this.remaining <= FADE_SECONDS ||
      (this.victory && track.totalLength - this.distance <= FADE_SECONDS * player.speed);
    player.totalDistance += player.speed * step;
    player.s = track.wrapS(player.s + player.speed * step);
    player.steerInput = damp(player.steerInput, 0, 7, step);
    player.settleAfterFinish(step, track);
    const lane=this.victory&&!this.results&&traffic.length&&!player.spinning&&!player.crash.flying&&Math.abs(player.driftAngle)<.15
      ? this.passingLane(player,track,traffic) : undefined;
    if((lane!==undefined||track.course.finishLane) && step>0){
      const from=player.lateral;
      if(lane===undefined)player.lateral=track.runoutLane(player.s,from,step,smootherstep(this.distance,0,85));
      else {
        const move=damp(from,lane,3.6,step)-from;
        player.lateral+=THREE.MathUtils.clamp(move,-5*step,5*step);
      }
      // Point the nose along the merge while the crossing drift settles.
      if(!player.spinning){
        const yaw=-Math.atan2(player.lateral-from,Math.max(20,player.speed)*step);
        player.heading+=yaw*(1-Math.exp(-5*step));
      }
    }
    player.isDrifting = player.isDrafting = false;
    player.lateralVel = 0;
    player.syncTransform(track);
    return step;
  }

  // Blend two live views so the car keeps moving through the handoff.
  // Keep the driving lens independent of the previous frame's blended zoom.
  transition(camera: THREE.PerspectiveCamera, car: PlayerCarPhysics, track: SpeedwayTrack,
    traffic: readonly {s:number; lateral:number}[], onboard: boolean) {
    const t = this.blend;
    this.driveFov = camera.fov;
    this.lens.aspect = camera.aspect;
    this.frame(this.lens, car, track, traffic);
    camera.position.lerp(this.lens.position, t);
    if (onboard) {
      // Clear the roof before travelling back over the rear wing.
      const road = track.sampleAt(car.s);
      camera.position.addScaledVector(road.up, 8*t*(1-t));
      // Keep looking ahead until the lens has passed over the roof.
      this.target.addScaledVector(road.tangent, 5*(1-t)**2);
      this.lens.position.copy(camera.position);
      this.lens.lookAt(this.target);
    }
    camera.quaternion.slerp(this.lens.quaternion, t);
    camera.up.lerp(this.lens.up, t).normalize();
    camera.fov = THREE.MathUtils.lerp(this.driveFov, this.lens.fov, t);
    camera.updateProjectionMatrix();
  }

  frame(camera: THREE.PerspectiveCamera, car: PlayerCarPhysics, track: SpeedwayTrack,
    traffic: readonly {s:number; lateral:number}[]) {
    const f = track.sampleAt(car.s);
    const side = this.side;
    // A phone can triple the orbit radius, swinging the eye outside
    // the hairpin. Limit the arm and open the lens for the remaining width.
    const requested = Math.max(1, 1.37 / camera.aspect);
    const width = track.canyon || track.coast || track.harbour ? Math.min(requested,1.15) : requested;
    const portrait = track.canyon || track.coast || track.harbour ? 1-smootherstep(camera.aspect,.45,1.15) : 0;
    // Track-relative camera positions keep the lens on the open side of
    // the car. The more distant cameras ride above neighbouring traffic.
    const shot = (along:number, across:number, height:number, fov:number, lead=0) => {
      // The 30-second cap can arrive mid-orbit. Sweep around the car to
      // the results view even when the final distance cue is still far away.
      if(this.victory&&!this.results&&this.remaining<3){
        const t=smootherstep(3-this.remaining,0,3);
        const angle=THREE.MathUtils.lerp(Math.atan2(across,-along),Math.atan2(3,-7),t);
        const radius=THREE.MathUtils.lerp(Math.hypot(along,across),Math.hypot(7,3),t);
        along=-radius*Math.cos(angle);
        across=radius*Math.sin(angle);
        height=THREE.MathUtils.lerp(height,2,t);
        fov=THREE.MathUtils.lerp(fov,36,t);
        lead*=1-t;
      }
      const hall=track.course.hall;
      if(hall){
        const rows=hall.rows, s=car.s/(track.course.metresPerUnit??1);
        const aisle=smootherstep(s,rows[0][0]-90,rows[0][0]-16)*
          (1-smootherstep(s,rows[rows.length-1][0]+16,rows[rows.length-1][0]+90));
        across=THREE.MathUtils.lerp(across,.35,aisle);
        height=THREE.MathUtils.lerp(height,Math.min(height,4),aisle);
      }
      const cross = Math.min(track.wallAt(car.s+along*width) - 2 - side * car.lateral, across * width);
      // Raise the lens smoothly if a neighbouring car passes through the
      // sightline. Measure gaps around the lap seam as well as on straights.
      const dz = along * width, dx = side * cross;
      const len2 = dx*dx + dz*dz;
      const baseHeight=height;
      for (const other of traffic) {
        const gap = other.s - car.s;
        const z = gap - Math.round(gap / track.totalLength) * track.totalLength;
        if (Math.abs(z) > Math.abs(dz) + 4) continue;
        const x = other.lateral - car.lateral;
        const t = (x*dx + z*dz) / len2;
        if (t <= 0) continue;
        const u = Math.min(1,t);
        // Start clearing traffic before the bonnet reaches the shot.
        const separation = track.technical
          ? Math.hypot((x-u*dx)/2.4,(z-u*dz)/5.8)
          : Math.hypot((x-u*dx)/1.8,(z-u*dz)/3.6);
        const weight = smootherstep(t,0,.25) * (1-smootherstep(separation,.55,1.15));
        height = Math.max(height, weight * (2.7 + 2.7*(1-u)));
      }
      if (track.technical) {
        // Track the extra clearance only. The scripted orbit must still
        // meet the results shot exactly when there is no traffic.
        const dt = Math.max(0,this.time-this.lastShotTime);
        this.lastShotTime = this.time;
        const lift = height-baseHeight;
        this.trafficLift = damp(this.trafficLift,lift,lift>this.trafficLift?15:4.5,dt);
        height=baseHeight+this.trafficLift;
      }
      // Behind the results the car can still pass through the tunnel.
      if (this.results) {
        const at = track.wrapS(car.s + dz);
        const nearPortal = Math.min(at-track.tunnelEntry,track.tunnelExit-at);
        height = Math.min(height,9 - 5*smootherstep(nearPortal,-42,-6));
      }
      camera.position.copy(car.worldPos).addScaledVector(f.tangent, dz)
        .addScaledVector(f.right, side * cross)
        .addScaledVector(f.up, height + car.crash.height * .65);
      this.target.copy(car.worldPos).addScaledVector(f.up, .85 + car.crash.height)
        .addScaledVector(f.tangent, lead*(1-.65*portrait));
      camera.up.copy(this.up).lerp(f.up, .5);
      camera.lookAt(this.target);
      camera.fov = requested > width
        ? THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(fov/2))*Math.pow(requested/width,.8))) : fov;
      camera.updateProjectionMatrix();
    };

    // A skip should not leave the montage cutting behind the results card.
    if (this.results) {
      if (this.victory) shot(7,3,2,36);
      else shot(14,2,9,53,-5);
      return;
    }
    if (!this.victory) {
      // Follow the finisher from behind, then look back at the chasing pack.
      // Ease out of the orbit into the exact view used behind the results.
      const arc = smootherstep(this.time, 1.05, 4.55);
      const rise = smootherstep(this.time, 2.65, FLAG_SHOT_SECONDS);
      const angle = .32 + 2.36 * arc;
      shot(THREE.MathUtils.lerp(-9*Math.cos(angle), 14, rise), THREE.MathUtils.lerp(8.5*Math.sin(angle), 2, rise),
        3 + 1.5*arc + 4.5*rise, 46 - 5*arc + 12*rise, .5 - 1.5*arc - 4*rise);
      return;
    }

    // Cue shots by track distance so the aquarium and banked turn always land
    // in their intended shots, regardless of the speed across the stripe.
    const p = this.progress;
    if (track.technical) {
      const orbit=track.course.victoryOrbit ?? highlandOrbit;
      let i=1;
      while(i<orbit.length-1 && p>orbit[i][0])i++;
      const a=orbit[i-1], b=orbit[i];
      const t=smootherstep(p,a[0],b[0]);
      const angle=THREE.MathUtils.lerp(Math.atan2(a[2],-a[1]),Math.atan2(b[2],-b[1]),t);
      const radius=THREE.MathUtils.lerp(Math.hypot(a[1],a[2]),Math.hypot(b[1],b[2]),t);
      shot(-radius*Math.cos(angle),radius*Math.sin(angle),
        THREE.MathUtils.lerp(a[3],b[3],t),THREE.MathUtils.lerp(a[4],b[4],t),
        THREE.MathUtils.lerp(a[5],b[5],t));
      return;
    }
    if (p < .21) {
      const t = smootherstep(p, .03, .23);
      const angle = .36 + 2.19*t;
      shot(-9*Math.cos(angle), 8*Math.sin(angle), 3.4 - .8*t, 43 - 5*t);
    } else if (p < .38) {
      const t = smootherstep(p, .19, .4);
      shot(-16 + 8*t, 7 - 5*t, 9 - 6*t, 49 + 6*t, 4 - 2*t);
    } else if (p < .53) {
      const t = smootherstep(p, .37, .55);
      shot(8.4 - 1.8*t, 2.6 - 2*t, 2.1 - .7*t, 43 + 6*t, -.45);
    } else if (p < .71) {
      const t = smootherstep(p, .5, .74);
      shot(5 - 10*t, 8, 3.5 - .7*t, 41);
    } else if (p < .89) {
      const t = smootherstep(p, .69, .91);
      shot(-9 - 5*t, 2 + 6*t, 5 + 7*t, 48, 1 + 3*t);
    } else {
      const t = smootherstep(p, .88, 1);
      shot(12 - 5*t, 6 - 3*t, 5 - 3*t, 42 - 6*t);
    }
  }
}
