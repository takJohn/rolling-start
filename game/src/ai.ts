import * as THREE from 'three';
import { AI_LIVERIES, createStockCarMesh, StockCarVisual } from './carMesh';
import { PlayerCarPhysics, START_DISTANCE, TOP_KPH, Rollover, automaticGear, enginePull, pathGain, DRAFT_MIN_SPEED, updateWake, draftPull, draftHeadroom,
  SPIN_SECONDS, spinDrag, recoveryGrip, barrierLimit, wallContact, reboundVelocity, shoulderDrag,
  pillarContact, pillarRebound } from './physics';
import { SpeedwayTrack, type TrackSample } from './track';

// Independent ratings out of ten, keyed by racing number rather than grid position.
// Attack controls the timing and speed of a pass. Defence controls inside coverage.
const RACECRAFT: Record<string, readonly [number, number]> = {
  7:[8,3], 12:[2,6], 23:[9,4], 88:[4,8], 3:[6,5], 99:[10,2],
  24:[5,7], 5:[1,3], 17:[7,4], 64:[3,9], 9:[8,6], 82:[2,4],
  16:[9,7], 30:[4,5], 2:[7,2], 66:[6,8], 49:[5,3], 53:[3,1],
  95:[8,5], 11:[4,10], 77:[9,3], 28:[1,7], 6:[6,4], 44:[10,5],
  15:[2,8], 71:[5,6], 37:[7,7], 19:[3,5], 50:[9,2], 86:[8,4],
  26:[3,10], 8:[10,6], 32:[4,3], 90:[7,5], 57:[5,8], 4:[9,1],
  63:[2,9], 21:[6,6], 1:[7,9],
};

// Fixed gearing trade-offs in m/s, independent of the running order.
// Nitro, Rush and Flash pull harder on the straights but turn in slower.
const LONG_GEAR: Record<string,number> = {99:1.35,44:1.1,4:1.25};

// Driving targets in m/s relative to the player's fourth gear. Preserve the
// same individual gearing across circuits, regardless of current race rank.
const CONTENDERS: Record<string,{shortfall:number,cornerTrim:number}> = {
  1:  {shortfall:0,   cornerTrim:0},    // King
  21: {shortfall:.55, cornerTrim:.25},  // Nova
  63: {shortfall:.15, cornerTrim:.35},  // Cobalt
};
// Offset the old course-specific straight bonuses in medium/fast bends.
// The field still uses the existing braking markers and hairpin limits.
const BEND_PACE: Record<string,{AT:number,MT:number}> = {
  'bluewater':   {AT:.1,  MT:.2},
  cairn:   {AT:.65, MT:.2},
  redrock: {AT:2.95,MT:.35},
  coast:   {AT:4.25,MT:2.6},
  harbour: {AT:-.6, MT:-.5},
};

// Braking and line preferences travel with the livery, even when the grid changes.
type Style = 'drift' | 'grip' | 'late' | 'power' | 'balanced';
const STYLE: Record<string,Style> = {
  3:'drift', 82:'drift', 49:'drift', 71:'drift', 19:'drift', 90:'drift',
  7:'drift', 23:'late', 88:'grip', 24:'drift', 5:'grip', 17:'late',
  64:'grip', 9:'drift', 16:'late', 2:'drift', 66:'grip', 95:'drift',
  11:'grip', 77:'late', 28:'grip', 6:'drift', 37:'drift', 50:'late',
  86:'drift', 26:'grip', 8:'late', 32:'drift', 57:'grip', 21:'drift', 1:'balanced',
};

export interface AICar {
  readonly style: Style;
  slip: number;
  lineSlip: number;
  slideYaw: number;
  slideCooldown: number;
  readonly longGear: number;
  readonly attack: number;
  readonly defence: number;
  defendTime: number;
  defendLine: number;
  id: number;
  s: number;
  lateral: number;
  targetLateral: number;
  speed: number;
  gear: number;
  wallRecovery: number;
  wallScrub: number;
  baseMaxSpeed: number;
  totalDistance: number;
  visual: StockCarVisual;
  crash: Rollover;
  laneTimer: number;
}

const { clamp, damp, smoothstep } = THREE.MathUtils;

// Pace order from back to front. Qualifying puts a few quick cars behind
// slower rows, so they need to find a way past too.
const GRID = [1, 0, 4, 2, 6, 3, 9, 5, 7, 11, 8, 13, 10, 16, 12, 18, 14, 15, 17, 21, 19, 23, 20, 25, 22, 28, 24, 27, 30, 26, 32, 29, 34, 31, 36, 33, 37, 35, 38];

const GRID_SPEED_RANGE = 13.35;
// Fixed corrections in m/s after shared bend caps, from pole to fourth.
// Cobalt loses more speed through the linked bends than Nova or Comet.
const RIDGE_BEND_OFFSETS = [0, -.25, 1.5, -.25];
// Qualifying pace corrections in m/s. Bluewater retains its original grid
// (King, Cobalt, Comet, Nova) and rewards Nova's tighter inside line.
const PARK_OFFSETS = [0, -.75, -2.15, -.12, -1.1, -1, -1.1];
const CAIRN_OFFSETS = [0, 0, .5, .05, -.65, -1.1];
const CAIRN_MANUAL_OFFSETS = [0, 0, .35, .05, -.15, -1.1];
const BAY_OFFSETS = [.45, .16, 2.15, .4, .5, -1.4];
const BAY_MANUAL_OFFSETS = [.78, .16, 2.15, .4, .5, -1.4];

// The technical courses share pace ranks but keep their staggered starting rows.
const CONTENDER_GRID = GRID.map((slot, i) => {
  switch (AI_LIVERIES[i].number) {
    case '21': return 37; // Nova
    case '63': return 36; // Cobalt
    case '57': return 35; // Comet
    default: return slot;
  }
});

// Same wake geometry for either car following the other.
function inWakeRange(gap: number, follower: number, leader: number) {
  return gap > 4.8 && gap < 45 && follower > DRAFT_MIN_SPEED && leader > DRAFT_MIN_SPEED;
}
function wakeStrength(gap: number, spacing: number) {
  return (1 - smoothstep(gap, 6, 45)) * (1 - smoothstep(spacing, .55, 2.6 + gap * .027));
}

export class AIPackManager {
  public readonly cars: AICar[] = [];
  public readonly group = new THREE.Group();
  private readonly count = GRID.length;
  private readonly aisle=new Int8Array(this.count);
  private readonly hallBank=new Int8Array(this.count);
  // A rival remembers a lost position until the immediate chance to reply ends.
  private readonly battles = Array.from({length:this.count},()=>({
    alongside:false, reply:0, side:0, line:0, lock:0, retried:false
  }));
  private readonly passSide = new Int8Array(this.count);
  // Steering corrections have their own response time. The wheels lead
  // the resulting change in body angle, including on the way out.
  private readonly slides=Array.from({length:this.count},()=>({
    steer:0, yawRate:0, trim:0, next:0, step:0
  }));
  private readonly tow = new Float64Array(this.count);
  private readonly travel = new Float64Array(this.count);
  private readonly lateralSpeed = new Float64Array(this.count);
  private readonly slowing = new Array<boolean>(this.count);
  // Fixed slots for the current physics tick. Effects are consumed before the next tick.
  readonly impacts = Array.from({length:7},()=>({s:0,lateral:0,speed:0,force:0,secondary:false}));
  impactCount = 0;
  private readonly reaction = new Float64Array(this.count);
  private readonly spinTime = new Float64Array(this.count);
  private readonly spinSide = new Float64Array(this.count);
  private readonly wreckTimer = new Float64Array(this.count);
  private readonly contactTimer = new Float64Array(this.count);
  private readonly visualFrame: TrackSample = {
    s: 0, pos: new THREE.Vector3(), tangent: new THREE.Vector3(),
    right: new THREE.Vector3(), up: new THREE.Vector3(), bank: 0, curvature: 0,
  };
  private readonly basis = new THREE.Matrix4();
  private readonly back = new THREE.Vector3();

  constructor(private readonly playerDamage?: StockCarVisual['damage'], makeCar=createStockCarMesh) {
    for (let i = 0; i < this.count; i++) {
      const livery = AI_LIVERIES[i];
      const visual = makeCar(livery);
      this.group.add(visual.root);

      // The straight-line specialists have to give up more speed in the bends.
      const tier = GRID[i] / (this.count - 1);
      const baseMaxSpeed = 79 + GRID_SPEED_RANGE * tier + (i % 4 - 1.5) * 0.55;
      const [attack, defence] = RACECRAFT[livery.number];
      this.cars.push({
        attack:(attack-5.5)/4.5, defence:defence/10, defendTime:0, defendLine:0,
        style: LONG_GEAR[livery.number] ? 'power' : STYLE[livery.number] ?? 'balanced',
        slip:0, lineSlip:0, slideYaw:0, slideCooldown:0,
        longGear: LONG_GEAR[livery.number] ?? 0,
        id: i, s: 0, lateral: 0, targetLateral: 0, speed: 62, gear: 3, wallRecovery: 0, wallScrub: 0, baseMaxSpeed,
        totalDistance: 0, crash: new Rollover(), visual, laneTimer: 0,
      });
    }
  }

  private variation = 0;
  private incidentAt = Infinity;
  private mistake = -1;
  private mistakeSide = 0;
  private mistakeTime = 0;
  private skid = -1;
  public wallStrike: AICar | null = null;

  // King moves from pole into the second player's slot. Keep all other
  // identities stable and shift their grid positions forward by one.
  private kingChallenge=false;
  private gridSlot(car:AICar){return this.kingChallenge?(car.id+1)%this.cars.length:car.id}
  public resetForRollingStart(track: SpeedwayTrack, seed=0, start=START_DISTANCE, kingChallenge=false): void {
    this.kingChallenge=kingChallenge;
    // A zero seed gives the repeatable reference field used in driving tests.
    this.variation = seed * Math.PI * 2;
    this.incidentAt = seed > 0 && seed < .32 ? 5 + (seed * 307 % 1) * 59 : Infinity;
    this.mistake = this.skid = -1;
    this.mistakeTime = 0;
    this.wallStrike = null;
    this.passSide.fill(0);
    for (const b of this.battles) {
      b.alongside=b.retried=false;
      b.reply=b.side=b.line=b.lock=0;
    }
    this.tow.fill(0);
    for (const slide of this.slides)
      slide.steer=slide.yawRate=slide.trim=slide.next=slide.step=0;
    this.hallBank.fill(0);
    this.lateralSpeed.fill(0);
    this.impactCount = 0;
    this.spinTime.fill(0);
    this.reaction.fill(0);
    this.wreckTimer.fill(0);
    this.contactTimer.fill(0);
    this.playerDamage?.reset();
    for (const car of this.cars) car.visual.damage.reset();
    for (const car of this.cars) {
      car.crash.reset();
      car.lineSlip = car.slip = car.slideYaw = car.slideCooldown = 0;
      car.defendTime = car.defendLine = 0;
      const col = this.gridSlot(car) % 2;
      this.placeOnGrid(car,track,start);
      car.lateral = track.direction * (col === 0 ? -3.65 : 3.65);
      car.targetLateral = car.lateral;
      car.speed = 62;
      car.gear = 3;
      car.wallRecovery = car.wallScrub = 0;
      car.laneTimer = 0.65 + (car.id * 1.43) % 1.75;
      this.slowing[car.id] = false;
    }
  }

  private placeOnGrid(car:AICar, track:SpeedwayTrack, start:number) {
    const slot=this.gridSlot(car);
    car.totalDistance = start + 9 + Math.floor(slot/2) * (track.course?.gridSpacing ?? 11.5) + (slot%2) * (track.course?.gridStagger ?? 1.8);
    car.s = track.wrapS(car.totalDistance);
  }

  // Use the same normal speed and contact geometry for both ends of a collision.
  private pairImpact(player:PlayerCarPhysics, car:AICar, closing:number, side:number, offset:number, alignment:number) {
    const direct = clamp(1 - .67*smoothstep(Math.abs(offset),.32,1.95),.33,1);
    const energy = closing * direct * Math.abs(alignment);
    const load = energy * .44;
    let airborne = 0;
    for (const other of this.cars) if (other.crash.flying) airborne++;
    const lift = airborne < 4 && energy >= 75;
    if (lift) player.crash.launch(energy*.9,load,side,true);
    else player.impactSpin(side);
    this.wreck(car,energy*.9,load,-side,false,!lift);
  }

  private wreck(car:AICar, speed:number, impact:number, side:number, secondary:boolean, lowSpin=false) {
    const i = car.id;
    if (this.impactCount >= this.impacts.length || this.wreckTimer[i] > 0 || car.crash.active || this.spinTime[i]>0) return;
    let flying=0, involved=0;
    for (const other of this.cars) {
      if (other.crash.flying) flying++;
      if (other.crash.active || this.wreckTimer[other.id]>0) involved++;
    }
    if (involved >= 7) return;
    side = Math.sign(side) || (i%2 ? 1 : -1);
    const force = clamp(impact/62,.35,1);
    this.wreckTimer[i] = 1.55;
    // A low, broadside wreck can block several lanes while a high roll clears them.
    const skid = lowSpin || (secondary && impact<38 && flying>=2);
    if (!skid && flying < 4 && car.crash.launch(speed,impact,side,true)) {
      if (secondary) {
        car.crash.pitch = .32 + .36*force;
        car.crash.duration *= .94 + .12*force;
      }
    } else {
      this.spinTime[i] = SPIN_SECONDS;
      this.spinSide[i] = side;
    }
    this.lateralSpeed[i] = side*(4+force*5);
    this.reaction[i] = .18 + .04*(i%4);
    const event = this.impacts[this.impactCount++];
    event.s = car.s;
    event.lateral = car.lateral;
    event.speed = car.speed;
    event.force = force;
    event.secondary = secondary;
  }

  public update(
    dt: number,
    track: SpeedwayTrack,
    player: PlayerCarPhysics,
    racing: boolean,
    humanSlots = 0, humanStart = 0
  ): { playerCollisionIntensity: number; draftFactor: number; draftTarget: number } {
    this.impactCount = 0;
    this.wallStrike = null;
    if (racing) {
      this.incidentAt -= dt;
      this.mistakeTime -= dt;
      if (this.mistakeTime <= 0) this.mistake = -1;
    }
    let playerCollisionIntensity = 0;
    let draftFactor = 0, draftTarget = -1, closest = Infinity;
    const fullLimit = track.roadHalfWidth - 2;
    for (const car of this.cars) {
      const i = car.id;
      if (!racing && i>=humanStart&&i<humanStart+humanSlots)continue;
      if (!racing) {
        car.lineSlip = car.slip = car.slideYaw = 0;
        this.lateralSpeed[i] = damp(this.lateralSpeed[i], 0, 6, dt);
        if (player.totalDistance <= START_DISTANCE) {
          this.placeOnGrid(car,track,player.totalDistance);
        } else {
          car.speed = damp(car.speed, 64, 3, dt);
          this.advance(car, track, dt);
        }
        this.slowing[i] = false;
        continue;
      }

      const limit = Math.min(track.halfWidthAt(car.s),track.halfWidthAt(car.s+car.speed*.5))-2;
      // Measure both vehicles at the start of the step, including across the lap seam.
      const ahead = this.signedTrackDelta(player.s, car.s, track.totalLength);
      const spacing = Math.abs(player.lateral - car.lateral);
      if (!player.wrongWay && !player.turning && !car.crash.flying && !this.wreckTimer[i] &&
          inWakeRange(ahead, player.speed, car.speed)) {
        const tow = wakeStrength(ahead, spacing);
        draftFactor = Math.max(draftFactor, tow);
        // Coach only a reachable move with time to hear the call before passing.
        const closing = player.speed - car.speed;
        if (ahead >= 20 && ahead <= 40 && ahead < closest && spacing <= 8.5 &&
            tow === 0 && closing > 0 && closing * 2.4 < ahead) {
          draftTarget = i;
          closest = ahead;
        }
      }

      // The LAN host integrates these grid slots with player physics. They
      // still participate in traffic, drafting, and the pack contact pass.
      if(i>=humanStart&&i<humanStart+humanSlots){
        this.contactTimer[i]=Math.max(0,this.contactTimer[i]-dt);
        if(Math.abs(ahead)<6.5&&spacing<4&&car.crash.height<1.6&&player.crash.height<1.6)
          playerCollisionIntensity=Math.max(playerCollisionIntensity,this.resolveContact(player,car,ahead,track,limit,dt));
        continue;
      }
      car.wallRecovery = Math.max(0, car.wallRecovery - dt);
      car.wallScrub = Math.max(0, car.wallScrub - dt);
      car.crash.step(dt);
      if (car.crash.landed) car.speed = Math.max(0,car.speed-car.crash.scrub);
      const approach = this.lateralSpeed[i], beforeDrive = car.speed;
      const tumbling = car.crash.flying || this.spinTime[i]>0;
      if (tumbling || i === this.skid) {
        const b=this.battles[i];
        b.alongside=b.retried=false;
        b.reply=b.side=b.lock=0;
        this.tow[i] = 0;
        car.lineSlip = car.slip = car.slideYaw = 0;
        this.slowing[i] = false;
        const velocity = this.lateralSpeed[i];
        car.lateral += velocity*dt;
        if (tumbling) {
          if (car.crash.flying) car.wallRecovery = car.wallScrub = 0;
          this.spinTime[i] = Math.max(0,this.spinTime[i]-dt);
          car.speed *= car.crash.flying ? Math.exp(-.09*dt) : spinDrag(dt);
          this.lateralSpeed[i] *= Math.exp(-1.8*dt);
          const edge = track.wallAt(car.s) - 1.55;
          if (Math.abs(car.lateral)>edge) {
            car.lateral = Math.sign(car.lateral)*edge;
            this.lateralSpeed[i] *= -.42;
          }
        }
      } else {
        this.slowing[i] = this.driveRival(dt, car, player, ahead, track, limit);
      }
      if (!tumbling && Math.abs(car.lateral) > limit)
        this.checkBarrier(car, track, dt, approach, beforeDrive);
      this.reaction[i] = Math.max(0,this.reaction[i]-dt);
      this.wreckTimer[i] = Math.max(0,this.wreckTimer[i]-dt);
      this.contactTimer[i] = Math.max(0, this.contactTimer[i] - dt);
      if (Math.abs(ahead) < 6.5 && spacing < 4 && car.crash.height < 1.6 && player.crash.height < 1.6) {
        const contact = this.resolveContact(player, car, ahead, track, limit, dt);
        playerCollisionIntensity = Math.max(playerCollisionIntensity, contact);
      }
    }
    if (racing) {
      // Measure longitudinal gaps before advancing any driver.
      for (const car of this.cars) if(car.id<humanStart||car.id>=humanStart+humanSlots)this.advance(car, track, dt, true);
      this.separateCars(track, fullLimit, player);
      // A rival may have been knocked sideways after choosing a clear gap.
      if(track.course?.hall)for(const car of this.cars){
        const i=car.id;
        if(i>=humanStart&&i<humanStart+humanSlots)continue;
        const ds=this.travel[i];
        const yaw=car.slip-Math.atan2(this.lateralSpeed[i],Math.max(35,car.speed));
        const hit=track.pillarHit(car.s,car.lateral,yaw,ds);
        if(!hit)continue;
        const {push,direct}=hit;
        const force=pillarContact(car,push,ds,direct);
        this.lateralSpeed[i]=pillarRebound(Math.sign(push),this.lateralSpeed[i],car.speed);
        if(force){
          car.lineSlip=car.slip=car.slideYaw=0;
          car.visual.damage.contact(-Math.sign(push),0,force,-1.6);
        }
      }
    }
    return { playerCollisionIntensity, draftFactor, draftTarget };
  }

  // After the flag follow the course lanes. Solve the whole queue before moving
  // anyone, so the same clearance applies across the stripe and to lapped cars.
  private readonly convoy: (AICar | PlayerCarPhysics)[] = [];
  public updateRunout(dt: number, track: SpeedwayTrack, player: PlayerCarPhysics, winnerPace=75) {
    const field = this.convoy;
    field.length = 0;
    field.push(player, ...this.cars);
    const yaw = Math.abs(Math.sin(player.driftAngle));
    const oldSpeed = player.speed;
    for (const car of field) {
      // Get a slow car back up to cruising speed after contact at the stripe.
      const pace=car===player ? winnerPace : 75;
      if (car.speed < pace) car.speed = Math.min(pace, car.speed + dt * 9);
    }
    // Each car follows the nearest slower traffic in its path. Propagate
    // braking backwards even when the last car happens to be processed first.
    for (let pass = 0; pass < field.length; pass++) {
      let changed = false;
      for (const car of field) {
        for (const front of field) {
          if (front.speed >= car.speed) continue;
          const gap = this.signedTrackDelta(car.s, front.s, track.totalLength);
          if (gap <= 0 || gap > 160) continue;
          const swing = car === player || front === player ? yaw : 0;
          if (Math.abs(car.lateral - front.lateral) >= 2.55 + 2.5 * swing) continue;
          // Match speed progressively and leave room for the inside of a banked turn.
          const room = Math.max(0, gap - 6.1 - 1.15 * swing);
          const limit = front.speed + Math.min(room * 1.25, Math.sqrt(24 * room));
          if (car.speed > limit) {
            car.speed = limit;
            changed = true;
          }
        }
      }
      if (!changed) break;
    }
    if (oldSpeed > 0 && player.speed !== oldSpeed)
      player.rpm = clamp(player.rpm * player.speed / oldSpeed, .2, 1);
    for (const car of this.cars) {
      car.crash.step(dt);
      car.lineSlip = car.slip = car.slideYaw = 0;
      this.spinTime[car.id] = Math.max(0,this.spinTime[car.id]-dt);
      this.lateralSpeed[car.id] = damp(this.lateralSpeed[car.id], 0, 6, dt);
      this.advance(car, track, dt);
      if(track.course.finishLane)car.lateral=track.runoutLane(car.s,car.lateral,dt);
      this.slowing[car.id] = false;
    }
  }

  public getPlayerRank(player: PlayerCarPhysics): number {
    let ahead = 0;
    for (const car of this.cars) {
      if (car.totalDistance > player.totalDistance) ahead++;
    }
    return ahead + 1;
  }

  private signedTrackDelta(fromS: number, toS: number, totalLength: number): number {
    let d = toS - fromS;
    if (d > totalLength * 0.5) d -= totalLength;
    if (d < -totalLength * 0.5) d += totalLength;
    return d;
  }

  private passingLaneFree(car:AICar,player:PlayerCarPhysics,side:number,track:SpeedwayTrack,limit:number) {
    const x = player.lateral + side * 3.8;
    if (Math.abs(x) > limit) return false;
    for (const other of this.cars) {
      if (other === car) continue;
      const gap = this.signedTrackDelta(car.s, other.s, track.totalLength);
      if (gap < -20 || gap > 38 || other.crash.height > 1.6) continue;
      const predicted = gap + (other.speed-car.speed)*.7;
      if (Math.min(gap,predicted) > 16 || Math.max(gap,predicted) < -6) continue;
      if (Math.abs(other.lateral + .35*this.lateralSpeed[other.id] - x) < 2.8) return false;
    }
    return true;
  }

  private checkBarrier(car:AICar, track:SpeedwayTrack, dt:number, approach:number, beforeDrive:number) {
    const i=car.id, velocity=this.lateralSpeed[i], side=Math.sign(car.lateral);
    const edge=Math.abs(car.lateral), limit=barrierLimit(track.wallAt(car.s),car.slip);
    if(edge>limit){
      // The lane planner always aims inside the rail. Outward skids are
      // lateral impacts, never a steering command into the wall.
      const force=wallContact(car,limit,velocity,approach,beforeDrive,false,dt,track.harbour);
      this.lateralSpeed[i]=force ? reboundVelocity(side,velocity) : 0;
      if(this.skid===i)this.skid=-1;
      car.lineSlip=car.slip=car.slideYaw=0;
      if(force){
        car.visual.damage.contact(side,0,force,-1.92);
        this.wallStrike=car;
      }
    }
    if(edge>track.halfWidthAt(car.s))shoulderDrag(car,dt);
  }

  private balanceSlide(car:AICar, angle:number, free:boolean, dt:number) {
    const state=this.slides[car.id];
    if (!car.slip) {
      state.steer=state.yawRate=state.trim=state.next=0;
      if (!angle) return;
    }
    const strength=smoothstep(Math.abs(angle),.055,.25);
    const releasing=!angle || car.slip*angle<0;
    const direction=Math.sign(angle);
    // The driver samples the yaw error at irregular intervals. Small
    // differences in steering input settle through tyre response below.
    state.next-=dt;
    if (releasing) {
      state.trim=state.next=0;
    } else if (state.next<=0) {
      const step=state.step++;
      const phase=(car.id+1)*5.31+this.variation;
      const variation=Math.sin(phase+step*2.37);
      state.next=.245+.083*variation+.019*(car.id%3);
      const error=angle-car.slip-state.yawRate*.12;
      const touch=.039*Math.sin(phase+step*1.87)+.018*Math.sin(step*3.5-phase);
      state.trim=strength*clamp(.16*error+direction*touch,-.057,.057);
    }
    // Unwind gradually on a clear exit. Leave space sooner for traffic.
    const target=clamp(angle*.93+state.trim,-.47,.47);
    // Only slow the return when the bend opens. A steering correction
    // during a sustained drift should still move the rear promptly.
    const unwinding=releasing || Math.abs(angle)*.93<Math.abs(car.slip)-.065;
    const response=!free ? 6.5 : unwinding ? 2.05 : 9;
    const desiredRate=clamp((target-car.slip)*response,-1.75,1.75);
    state.yawRate=damp(state.yawRate,desiredRate,releasing ? response*4 : 17,dt);
    const next=clamp(car.slip+state.yawRate*dt,-.47,.47);
    car.slip=releasing && (next*car.slip<=0 || Math.abs(next)<.002) ? 0 : next;
    const counter=-car.slip*.78+state.trim*1.65-state.yawRate*.055;
    state.steer=car.slip ? damp(state.steer,clamp(counter,-.47,.47),18,dt) : 0;
  }

  private driveRival(
    dt: number, car: AICar, player: PlayerCarPhysics, ahead: number, track: SpeedwayTrack, limit: number
  ): boolean {
    const i = car.id;
    const attack = car.attack; // -1 is patient, +1 pulls out early and takes tighter gaps.
    const linked = track.course?.linkedBends;
    const pines = linked !== undefined && car.s > track.totalLength*linked;
    const preview = track.sampleAt(car.s + car.speed * (pines ? .48 : .35), true);
    const corner = smoothstep(Math.abs(preview.curvature), 0.0025, 0.009);
    const raceGap = car.totalDistance - player.totalDistance;
    const pack = track.course?.frontPack;
    const harbour = track.harbour;
    const qualifying = track.highland || track.canyon || track.coast || harbour ? CONTENDER_GRID[i] : GRID[i];
    const front = pack ? smoothstep(qualifying,12,33) : 0;
    // Match the time to reach the podium across gearboxes. The automatic
    // loses 10 km/h at full speed but less through corners and traffic.
    const fieldAdjustment = player.transmission === 'AT' ? 7.6 / 3.6 : 0;
    const field = track.course?.fieldPace;
    // Offsets in m/s from pole down the qualifying order, never live rank.
    // A configured zero also opts out of the seeded pace variation.
    const slotsBack = this.count - 1 - qualifying;
    const seeded = !(track.course?.id==='bluewater' && slotsBack<6 || track.highland && slotsBack<3 || track.coast && slotsBack<2);
    const pace = !seeded ? 0 : pack?.fixedOffsets?.[slotsBack] ??
      (field?.variation ?? .42) * Math.sin(this.variation) * Math.sin(i*3.41+this.variation);
    const gridAdjustment = (qualifying - GRID[i]) * GRID_SPEED_RANGE / (this.count - 1);
    let targetSpeed = pace + car.baseMaxSpeed + gridAdjustment - fieldAdjustment - corner * (7 + (i % 4) * 1.6);
    targetSpeed += car.longGear * (1 - 1.75 * corner);
    // Set qualifying pace independently of race position.
    const taper = field?.poleTaper === undefined ? 1 : 1 - smoothstep(qualifying, field.poleTaper, this.count - 1);
    targetSpeed -= (field?.[player.transmission] ?? 0) * taper;
    // Offset the longer starting grid for the fastest qualifiers.
    if (field?.poleTrim) targetSpeed -= field.poleTrim[player.transmission] * smoothstep(qualifying,28,36);
    // Give the upper midfield enough pace to stay between the two groups.
    // Use qualifying slots throughout, regardless of the player's progress.
    if (field?.midfieldBoost) {
      const slot = qualifying;
      targetSpeed += field.midfieldBoost * smoothstep(slot,15,29) * (1-smoothstep(slot,29,36))
        - (field.leaderTrim ?? 0) * smoothstep(slot,32,38);
    }
    // Keep the master grid separated through the long linked bends.
    // Reduce the per-car straight-line variance, especially for long gears.
    if (harbour) {
      targetSpeed -= .5*(i%4-1.5) + .8*car.longGear*(1-1.75*corner);
      targetSpeed += corner*1.5*(i%4-1.5);
      // The leading qualifiers use the long bridge to stretch fourth gear.
      // Fixed by course position and gearbox, independent of the player gap.
      targetSpeed += front*smoothstep(car.s,10300,10500)*((player.transmission==='AT'?.45:.91) - 1.3*Math.min(slotsBack,3));
    }
    if (pines) targetSpeed -= corner*((field?.linkedPenalty ?? 3.8)-attack*1.2);
    // Let the faster qualifiers carry more speed through sweepers.
    // The switchback braking envelope below still applies to everyone.
    if (pack) targetSpeed += front*(pack.straight + corner*pack.corner
      + (track.course?.bendPreview ? smoothstep(qualifying,33,37) : smoothstep(qualifying,31,36))*pack.qualifying);
    // Fade the opening push back to normal pace. It must never turn
    // into a final-lap penalty, even when the player is leading.
    if (pack?.openingPace) {
      const progress = car.totalDistance / (track.totalLength * track.course.laps);
      const push = 1 - smoothstep(progress, .33, .63);
      targetSpeed += pack.openingPace * smoothstep(qualifying, 29, 36) * push;
    }
    car.laneTimer -= dt;
    if (car.laneTimer <= 0) {
      // Each driver chooses a repeatable line. Lane changes take time and leave
      // room at the edge of the track for a committed outside pass.
      const home = (i % 2 ? 2.8 : -2.8) + 1.4 * Math.sin(i * 2.34);
      const wander = Math.sin(car.totalDistance * 0.012 + i * 5.1 + this.variation);
      car.targetLateral = track.direction * (home + 2.2 * wander);
      car.laneTimer = 2.3 + (i * 0.73) % 1.5;
    }
    let lane = car.targetLateral + Math.sign(preview.curvature) * corner * (2 + i % 3);
    if (harbour) lane+=track.direction*(qualifying%3-1)*3.5;
    // Stagger the fastest Fort Cairn qualifiers across three preferred
    // lines so they don't all settle into a single slipstream train.
    const cairnManual = track.highland && player.transmission === 'MT';
    if (track.highland) {
      const spacing = !cairnManual && qualifying >= 29 ? 2 : 2.5;
      lane += spacing * track.direction * (GRID[i] % 3 - 1);
    }
    // On Bluewater, keep the slower rows on steadier lines off the inside.
    // Fade into normal racing lines through midfield, before traffic avoidance.
    if (track.course?.rearLaneBias && qualifying < 25) {
      const bias = track.course.rearLaneBias * (1 - smoothstep(qualifying,13,25));
      const line = (i % 2 ? 6 : -1) + 1.4 * Math.sin(i * 2.34);
      lane = THREE.MathUtils.lerp(lane, track.direction * line, bias);
    }
    if (pines) {
      const exit = track.sampleAt(car.s + car.speed*1.28,true).curvature;
      // Stay wider on the first apex to make space for the change of direction.
      if (exit*preview.curvature < 0) lane -= Math.sign(preview.curvature)*corner*2.2;
    }
    const bend = track.course?.switchbacks?.find(b=>car.s>b.brake-110 && car.s<b.exit+75) ?? track.course?.switchback;
    if (track.course?.bendPreview && bend) {
      // Set up on the outside before the two downhill bends and the uphill
      // reversals. The steering target leads the axle by about half a second.
      // Use qualifying order, never the gap to the player. The fastest qualifiers
      // brake a little later and unwind sooner, retaining the hairpin cap.
      const tuning = player.transmission === 'MT' && pack?.manualCommitment;
      const commitment = !tuning ? 0 : qualifying === this.count - 1
        ? tuning.pole : tuning.pack * smoothstep(qualifying,24,34);
      const next = track.sampleAt(car.s + car.speed*(1.12-commitment),true).curvature;
      const k = Math.max(Math.abs(preview.curvature),Math.abs(next)*.83);
      const bendLimit = harbour ? 91 - 18*smoothstep(k,.005,.015) : 93 - 29*smoothstep(k,.004,.012);
      targetSpeed = Math.min(targetSpeed,bendLimit + attack*1.4);
      const setup = smoothstep(Math.abs(next),.003,.008)*(1-corner);
      lane += Math.sign(preview.curvature)*corner*1.4 - Math.sign(next)*setup*3.5;

      // Late brakers carry speed to the inside. A patient driver swings
      // wider and accelerates earlier on a straighter exit. Traffic and
      // committed defensive lines still take priority over both approaches.
      if (car.s > bend.brake-110 && car.s < bend.exit+75) {
        const s = car.s;
        const width = smoothstep(s,bend.brake-110,bend.brake+15);
        const profile = bend.brakingProfile;
        // The front qualifiers trail brake into the apex and pick up
        // the throttle earlier. Keep the same minimum and traffic limits.
        const approach = profile ? 83 + front*(profile.approach-83) : 83;
        const pickup = profile ? 33 + front*(profile.pickup-33) : 33;
        const turn = smoothstep(s,bend.brake+8+attack*10,bend.apex-approach+attack*10);
        const release = smoothstep(s,bend.apex+pickup+attack*12-commitment*60,bend.exit-15);
        const apexSpeed = bend.apexSpeed + attack*1.3 + (qualifying-30)*.12;
        targetSpeed = Math.min(targetSpeed, 94-(94-apexSpeed)*turn*(1-release));
        const line = (4.6-attack*1.2)*width - (9.5+attack)*smoothstep(s,bend.brake+15,bend.apex-22)
          + 8.5*smoothstep(s,bend.apex+5,bend.exit-15);
        const weight = width*(1-smoothstep(s,bend.exit-15,bend.exit+75));
        lane += weight*(track.direction*(bend.right ? -line : line) + .68*car.targetLateral - lane);
      }
    } else if (bend && car.s > bend.brake-60 && car.s < bend.exit) {
      const turn = smoothstep(car.s, bend.brake-45+attack*8, bend.apex-42+attack*8);
      const release = smoothstep(car.s, bend.apex-4, bend.exit);
      const apexSpeed = bend.apexSpeed + attack*1.3 + (qualifying-30)*.12;
      targetSpeed = Math.min(targetSpeed, 94-(94-apexSpeed)*turn*(1-release));
      lane += track.direction * (2.6-4.1*turn+3*release);
    }
    // Pick one speed for each linked set rather than accelerating at each
    // zero crossing. The fastest qualifiers start unwinding one car earlier.
    if (harbour) {
      for(const [entry,exit,speed] of track.course.chicanes!){
        const s=car.s;
        if(s<entry-150 || s>exit+30)continue;
        const load=smoothstep(s,entry-150,entry-45)*(1-smoothstep(s,exit-60-6*front,exit+30));
        targetSpeed=Math.min(targetSpeed,94-(94-speed-attack-3*(front-1))*load);
      }
    }
    // Commit once on corner entry. Aim at a fixed line, never track the
    // pursuer's steering. A negative timer is the cooldown after the move.
    const oncoming = player.wrongWay || player.turning;
    const battle=this.battles[i];
    const live=!oncoming && !player.crash.flying && !car.wallRecovery && !this.contactTimer[i] &&
      player.speed>45 && car.speed>45 && Math.abs(raceGap)<45 && Math.abs(raceGap-ahead)<1;
    battle.lock=Math.max(0,battle.lock-dt);
    battle.reply=Math.max(0,battle.reply-dt);
    if (!live) {
      battle.alongside=false;
      battle.reply=battle.side=0;
    } else if (ahead>0 && ahead<6) {
      battle.alongside=true;
    } else if (ahead>8) {
      battle.alongside=false;
      battle.reply=battle.side=0;
    } else if (battle.alongside && ahead< -5.5) {
      battle.alongside=false;
      // Let an obviously quicker car go instead of swerving after it.
      battle.retried=false;
      battle.reply=player.speed-car.speed<8+attack ? 5.5+.6*attack : 0;
      battle.side=0;
      car.defendTime=Math.min(0,car.defendTime);
    }
    const entry = bend && car.s > bend.brake-90 && car.s < bend.brake+10;
    const canCover = car.defence >= (entry ? .5 : .7) && !oncoming && (entry || corner > .12) && car.speed > 55 && car.defendTime <= -2;
    car.defendTime = Math.max(-2, car.defendTime - dt);
    let pressure = canCover && raceGap > 12 && raceGap < 34 && player.speed > car.speed+.6 &&
      raceGap > (player.speed-car.speed)*1.2 && Math.abs(player.lateral-car.lateral)<5;
    let occupied = Math.abs(ahead)<12 && Math.abs(player.lateral-car.lateral)<5;
    if (car.defendTime > 0 && !oncoming) lane = car.defendLine;
    // Bluewater's front row prefers the inside before traffic avoidance.
    // Nova takes a slightly wider line than King and pushes hardest early.
    // The pace change depends on distance covered, never live rank.
    if (track.course?.id === 'bluewater') {
      const number = AI_LIVERIES[i].number;
      if (number === '63') lane=.45*lane-3.9*track.direction;
      if (number === '1') {
        lane = .2 * lane - 5.6 * track.direction;
        targetSpeed -= .2;
      } else if (number === '21') {
        lane = .3 * lane - 5 * track.direction;
        const opening = 1 - smoothstep(car.totalDistance / track.totalLength, 1, 3);
        targetSpeed += 2 + 1.1 * opening;
      }
    }
    // Read the next turn while there is still time for a single early cover.
    // Commit to a point on the road, never to the pursuer's steering.
    let cover=0;
    if (live && player.speed-car.speed<8 && car.defence>=.5 && car.defendTime<=-2 && !battle.lock && raceGap>15 &&
        raceGap<26+10*car.defence && player.speed>car.speed+.45 &&
        raceGap>6+(player.speed-car.speed)*1.6 && Math.abs(player.lateral-car.lateral)<6) {
      const bendAhead=track.sampleAt(car.s+car.speed*(.68+.42*car.defence),true).curvature;
      if (Math.abs(bendAhead)>.003 && bendAhead*preview.curvature>=0)
        cover=Math.sign(bendAhead);
    }
    if (live && battle.lock && car.defendTime>0 && !oncoming) lane=car.defendLine;
    let passing = false;
    let tow = 0;
    let safeSpeed = Infinity;

    // Trail a car only while there is time to pull out. Early attackers
    // leave the wake sooner. A fast closing speed always overrides the tow.
    const closingPlayer = car.speed - player.speed;
    const pullOut = Math.max(10 + 1.8*attack, 7 + closingPlayer*(1.45 + .2*attack));
    const pursuit = !oncoming && !player.crash.flying && inWakeRange(-ahead, car.speed, player.speed);
    if (!pursuit || ahead > -5 || ahead < -pullOut-4)
      this.passSide[i] = 0;
    // Reserve a corridor for the rear axle and check fast approaching traffic.
    let crowded = Math.abs(ahead) < 10 + Math.min(14, Math.abs(closingPlayer)*.45)
      && Math.abs(player.lateral-car.lateral) < 5.6;
    let boxedIn = false;
    if (pursuit) {
      const separation = Math.abs(player.lateral - car.lateral);
      tow = wakeStrength(-ahead, separation);
      if (!this.passSide[i] && -ahead <= pullOut && separation < 5 && closingPlayer > .3) {
        let side = separation > 1 ? Math.sign(car.lateral-player.lateral) :
          Math.sign(preview.curvature) || track.direction * (i%2 ? -1 : 1);
        // Project both possible exits before committing. If a three-wide
        // pass would squeeze someone, lift and wait for a new opening.
        if (!this.passingLaneFree(car,player,side,track,limit)) {
          side *= -1;
          if (!this.passingLaneFree(car,player,side,track,limit)) {
            boxedIn = true;
            side = 0;
            safeSpeed = Math.min(player.speed, car.speed);
          }
        }
        this.passSide[i] = side;
      }
      if (!this.passSide[i] && -ahead > pullOut && separation < 6 && car.defendTime <= 0) {
        // Trade the wake for a shorter arc when the leader runs wide.
        const inside = Math.sign(preview.curvature) * (6 + attack);
        lane = THREE.MathUtils.lerp(player.lateral, inside, smoothstep(corner,.15,.65));
      }
      if (separation < 2.5 && closingPlayer > 0)
        safeSpeed = Math.min(safeSpeed, player.speed + Math.max(0, -ahead - 6)*1.2);
    }

    // When alongside, hold station. Faster cars choose a passing side early.
    let trafficAhead = 0;
    let clearDuel=true;
    let evading = false;
    // On Redrock and Harbour City, pull out before the wake locks several rows together.
    // Keep the same slipstream strength and emergency following limits.
    const earlyPass = track.canyon || harbour;
    for (const other of this.cars) {
      if (other === car) continue;
      const gap = this.signedTrackDelta(car.s, other.s, track.totalLength);
      // Include the 19 m crowd check even for drivers who cannot defend.
      if (gap > 45 || gap < (canCover ? -34 : -19)) continue;
      const hazard = this.wreckTimer[other.id] > 0;
      if (!hazard && other.crash.height > 1.6) continue;
      if (Math.abs(gap)<19 && Math.abs(car.lateral-other.lateral)<5.3 &&
          (Math.abs(gap)<9 || Math.abs(gap+(other.speed-car.speed)*.45)<9)) crowded=true;
      if (live && gap> -15 && gap<24 &&
          Math.abs(other.lateral-car.lateral)<Math.abs(player.lateral-car.lateral)+3.5) clearDuel=false;
      if (harbour && gap > 0 && gap < 38 && !hazard) {
        trafficAhead += (1-smoothstep(gap,20,38))*smoothstep(other.speed-car.speed,-4,-1);
      }
      if (!canCover && gap < -7) continue;
      const lat = car.lateral - other.lateral;
      const distance = Math.abs(lat);
      if (distance > 5) continue;
      if (canCover && gap < 0) {
        if (gap >= -12) occupied = true;
        else if (!hazard && other.speed > car.speed+.6 && -gap > (other.speed-car.speed)*1.2 &&
          other.totalDistance < car.totalDistance) pressure = true;
      }
      if (gap < -7) continue;
      if (hazard && gap>0 && distance<4.4) {
        if (this.reaction[other.id] > .025*(i%4)) continue;
        evading = true;
        const projected = other.lateral + .16*this.lateralSpeed[other.id];
        let escape = Math.sign(car.lateral-projected) || (i%2 ? 1 : -1);
        if (projected*escape>limit-3) escape *= -1;
        lane = projected + escape*4.8;
        safeSpeed = Math.min(safeSpeed,Math.max(15,other.speed + (gap-10)*.7));
        continue;
      }
      if (!hazard && !other.crash.flying && inWakeRange(gap, car.speed, other.speed)) {
        tow = Math.max(tow, wakeStrength(gap, distance));
      }
      // Occasionally a driver cuts across a rival alongside. A miss is harmless.
      if (this.incidentAt <= 0 && this.incidentAt > -24 && ahead > 40 && ahead < 110 &&
          car.speed > 70 && Math.abs(gap)<2.4 && distance>2.31 && distance<3.8 &&
          Math.abs(car.speed-other.speed)<4 && Math.abs(car.lateral)>2 && lat*car.lateral>0) {
        this.mistake = i;
        this.mistakeSide = -Math.sign(lat);
        this.mistakeTime = .52;
        this.incidentAt = Infinity;
      }
      const closing = car.speed - other.speed;
      const lookAhead = Math.max((earlyPass ? 42 : 14) + 3*attack, 7 + closing * (1.35 + .22*attack));
      if (gap > lookAhead) continue;
      if (gap > 0 && closing > 0) passing = true;
      let side = Math.sign(lat) || track.direction * (i < other.id ? -1 : 1);
      if (gap > 5.2 && other.lateral * side > limit - 2.4) side *= -1;
      const clearance = ((earlyPass ? 4.5 : 3.2) - .32*attack) * (1 - smoothstep(gap, earlyPass ? 28 : 8, lookAhead));
      if ((lane - other.lateral) * side < clearance) {
        lane = other.lateral + side * clearance;
      }
      if (gap > 0 && distance < 2.45) {
        safeSpeed = Math.min(safeSpeed, other.speed + (gap - 7 + .65*attack) * 1.2);
      }
    }
    // Qualifying order is fixed. The player's race gap never changes solo pace.
    const contender = smoothstep(qualifying, 28, 34);
    const gridSlotsFromPole = (38 - qualifying) / 7;
    targetSpeed += smoothstep(qualifying, 22, 32)*0.3 - contender * gridSlotsFromPole * (1.25-front*(pack?.compression ?? 0));
    // Carry qualifying pace through the sweepers too. Taper it to zero
    // for the hairpin so the common braking envelope still holds.
    if (pack?.spread) {
      const tier = qualifying / (this.count - 1);
      // Carry speed through medium-fast bends. Keep the hairpin cap and
      // straight-line speed intact, with traffic safety still applied below.
      if (pack.manualCommitment && player.transmission === 'MT') {
        const sweep = smoothstep(targetSpeed,60,75) * (1-smoothstep(targetSpeed,87,93));
        targetSpeed += pack.manualCommitment.sweeper * smoothstep(qualifying,30,34) * sweep;
      }
      targetSpeed += tier * pack.spread * smoothstep(targetSpeed,60,78);
    }
    // Shared bend caps can erase differences between the fastest qualifiers.
    // Grade cruising pace by starting slot, easing out at tight apex speeds.
    // Apply before the wake and traffic limits, independently of live rank.
    const trim = pack?.qualifyingTrim;
    if (trim) {
      const split = this.count - 11;
      const tier = clamp((qualifying - split) / 10, 0, 1);
      const offset = Math.min(1, qualifying / split) * trim[player.transmission];
      targetSpeed -= smoothstep(targetSpeed,52,72) * (offset*(1-tier) + trim.pole*tier);
    }
    // Spread cruising pace by qualifying slot. Partially offset the
    // straight-line specialist bonus and fade out at the third-gear apex.
    // Traffic, drafting and the player's position never set this trim.
    if (track.highland && qualifying > 9) {
      // Keep the front two intact. Reduce the pace drop after them and
      // taper it across midfield so adjacent rows keep distinct speeds.
      const trim = .14 + .34 * slotsBack + .35 * (i % 4 - 1.5)
        - .18 * clamp(slotsBack - 1, 0, 5) - .1 * smoothstep(slotsBack, 5, 9);
      // Manual rivals carry more speed into the linked bends. Separate
      // their qualifying pace through ninth without changing the wake.
      const manualTrim = cairnManual ? .45 + .04 * Math.min(slotsBack, 8) : 0;
      // Ease the lead group in m/s, leaving King a small clean-air advantage.
      const frontTrim = (cairnManual ? .18 : .35) * smoothstep(qualifying, 29, 34);
      const challengerTrim = slotsBack === 1 ? (cairnManual ? .18 : .25)
        : slotsBack === 2 ? (cairnManual ? .10 : .25) : 0;
      const relief = frontTrim + challengerTrim;
      targetSpeed -= (Math.min(trim, 1.9) + manualTrim + relief) * smoothstep(qualifying, 9, 26) * smoothstep(targetSpeed, 65, 78);
    }
    if (track.canyon) {
      const bendOffset = RIDGE_BEND_OFFSETS[this.count - 1 - qualifying] ?? 0;
      const manualTrim = player.transmission === 'MT' ? 1.2 * smoothstep(qualifying,14,32) : 0;
      targetSpeed += (bendOffset - manualTrim) * smoothstep(targetSpeed,58,76);
    }
    if (track.coast) {
      // Separate the middle rows through the sweepers. Keep the correction
      // gearbox-specific and fade it out before the tightest apexes.
      const manual = player.transmission === 'MT';
      // Fixed qualifying slots, independent of race position or player gap.
      // The front three in both transmissions carry up to 0.65 m/s more through fast sections.
      const openingPace = slotsBack < 3
        ? .65 * (1 - smoothstep(car.totalDistance / track.totalLength, 1, 1.4)) : 0;
      const offset = (manual ? BAY_MANUAL_OFFSETS : BAY_OFFSETS)[slotsBack] ?? 0;
      const spread = (qualifying-22)*(manual ? .10 : .14) - (manual ? 0 : (i%4-1.5)*.46) - car.longGear*.5;
      targetSpeed += (offset + openingPace + spread * (1-smoothstep(qualifying,24,34))) * smoothstep(targetSpeed,52,74);
    }
    if (track.highland) {
      const offset = (cairnManual ? CAIRN_MANUAL_OFFSETS : CAIRN_OFFSETS)[slotsBack] ?? 0;
      targetSpeed += (offset + (qualifying-23)*.15*(1-smoothstep(qualifying,24,33))) * smoothstep(targetSpeed,63,79);
    }
    if (track.course?.id === 'bluewater') {
      const offset = PARK_OFFSETS[slotsBack] ?? 0;
      targetSpeed += offset;
    }
    let bridge=0;
    if (harbour) {
      // Spread the field through fast bends without raising the hairpin targets.
      const boost = player.transmission === 'AT' ? .65 : -.2;
      // Let the front group carry more speed out of medium bends. Blend by grid slot
      // so the chasing cars stay connected, independent of player damage or position.
      const commitment = smoothstep(qualifying,26,35)*(player.transmission === 'AT' ? 0.40 : 0.5);
      const spread = .09*Math.min(qualifying-34,0) + .75*(1-smoothstep(qualifying,21,25));
      targetSpeed += (boost + spread + commitment)*smoothstep(targetSpeed,55,76);
      // Match fourth gear on the clear bridge deck, then give the final left
      // its full braking zone. Apply traffic limits and slipstream afterwards.
      bridge = smoothstep(car.s,10380,10600)*(1-smoothstep(car.s,11760,11940));
      if (bridge > 0 && qualifying > 30) {
        const cruise = TOP_KPH[player.transmission]/3.6 - slotsBack*1.1;
        targetSpeed += (cruise-targetSpeed)*bridge*smoothstep(qualifying,30,36);
      }
      // Ease off behind two or more matched cars. Leave single-car tows and passes intact.
      targetSpeed -= 3*smoothstep(trafficAhead,1,2)*smoothstep(targetSpeed,48,68);
    }
    let cruiseLimit=Infinity;
    const bendTuning=BEND_PACE[track.course?.id];
    if(bendTuning){
      cruiseLimit=TOP_KPH[player.transmission]/3.6;
      const driver=CONTENDERS[AI_LIVERIES[i].number];
      if(driver){
        // Only open the throttle on clear straights outside braking zones.
        const straight=1-smoothstep(Math.abs(preview.curvature),.0004,.0025);
        const open=straight*smoothstep(targetSpeed,80,83);
        cruiseLimit-=driver.shortfall;
        const bendPace=bendTuning[player.transmission]-driver.cornerTrim;
        targetSpeed+=bendPace*(1-straight)*(1-bridge)*smoothstep(targetSpeed,48,68);
        targetSpeed+=Math.max(0,cruiseLimit-targetSpeed)*open;
      }
      // All 39 cars share the player's unassisted ceiling. Add the tow once below.
      targetSpeed=Math.min(cruiseLimit,targetSpeed);
    }
    // Same tow as the player. A blocked lane still takes priority.
    car.gear = automaticGear(car.speed, car.gear);
    const wake = this.tow[i] = updateWake(this.tow[i], tow, dt);
    const towBonus=draftHeadroom(wake,car.gear);
    targetSpeed=Math.min(safeSpeed,targetSpeed+towBonus);

    if (cover && clearDuel && !passing && !evading && !occupied && !crowded) {
      const shift=clamp(Math.min(7,limit-1)-car.lateral*cover,0,2+2.6*car.defence);
      if (shift>.5) {
        battle.lock=4;
        car.defendTime=1.1+.6*car.defence;
        lane=car.defendLine=car.lateral+cover*shift;
      }
    } else if (pressure && !occupied && !evading) {
      const inside = entry ? (bend.right ? track.direction : -track.direction) : Math.sign(preview.curvature);
      const shift = clamp(6 - car.lateral*inside, 0, 3*car.defence);
      if (shift > .5) {
        car.defendLine = car.lateral + inside*shift;
        car.defendTime = .85 + .6*car.defence;
      }
    }
    if (evading || oncoming) car.defendTime = Math.min(car.defendTime, 0);
    const offset = player.lateral - car.lateral;
    const lookAhead = oncoming ? Math.max(8,(car.speed + player.speed) * (.42 + .07*(i%4))) : pursuit ? pullOut + (this.passSide[i] ? 4 : 0) : Math.max(20, closingPlayer * 1.55);
    // On technical courses, leave room for the rear quarter when the player rotates
    // through the hairpin or switches sides in the uphill esses.
    const widePass = (track.canyon || track.coast || harbour) && !oncoming;
    if (!evading && !boxedIn && ahead < (oncoming ? -2 : widePass ? 12 : 10) && ahead > -lookAhead && Math.abs(offset) < 5) {
      if (oncoming && Math.abs(offset) < 2.7) targetSpeed = Math.min(targetSpeed, car.speed - 7);
      if (pursuit && closingPlayer > 0) passing = true;
      let side = this.passSide[i] || -Math.sign(offset) || track.direction * (i % 2 ? -1 : 1);
      if ((ahead < -5.2 || oncoming) && player.lateral * side > limit - 2.4) side *= -1;
      const room = 4 - .15*attack + clamp(player.lateralVel * side * 0.12, 0, 1.5);
      if ((lane - player.lateral) * side < room) {
        lane = player.lateral + side * room;
      }
    }
    // After losing a place, rebuild the tow behind a clear bumper. When
    // the run is on, pick an open exit and hold it through the overlap.
    let answering=false;
    if (!clearDuel || (battle.side && !battle.reply && ahead< -6)) battle.side=0;
    if ((battle.reply || battle.side) && clearDuel && !boxedIn && !evading && ahead<6 && Math.abs(offset)<11) {
      const gap=-ahead;
      // A failed run can earn a second try, but only from fully behind.
      // A car already overlapping must keep its side, even if it loses speed.
      if (battle.side && !battle.retried && gap>6 && gap<17 && closingPlayer<-.15 &&
          Math.abs(offset)>2.9 && Math.abs(offset)<5.5) {
        battle.retried=true;
        battle.reply=Math.max(battle.reply,2.5);
        battle.side=this.passSide[i]=0;
      }
      // The less distance left to move sideways, the longer a driver can draft.
      const clearance=clamp(Math.abs(offset)-.3,0,2.7);
      const launch=6.25+Math.max(0,closingPlayer)*(1.15+.10*attack-.14*clearance);
      if (!battle.side && (gap>launch || (battle.retried && closingPlayer<=0 && gap>5.9)) && gap<38) {
        const aim=player.lateral+clamp(player.lateralVel*.16,-.7,.7);
        lane=clamp(aim,-limit,limit);
        answering=true;
      } else if (!battle.side && gap>5.5 && closingPlayer>.1) {
        let side=Math.abs(offset)>1.7 ? -Math.sign(offset) :
          Math.sign(preview.curvature) || track.direction*(i%2?1:-1);
        if (!this.passingLaneFree(car,player,side,track,limit)) side*=-1;
        if (this.passingLaneFree(car,player,side,track,limit)) {
          this.passSide[i]=battle.side=side;
          battle.line=player.lateral+side*3.8;
        }
      }
      if (battle.side && (gap>6 || -offset*battle.side>0)) {
        const side=this.passSide[i]=battle.side;
        const room=3.6+clamp(player.lateralVel*side*.16,0,1);
        lane=side*Math.max(battle.line*side,player.lateral*side+room);
        answering=true;
      }
      if (answering) passing=true;
    }
    // Hold the established side when a faster player approaches from behind.
    if (live && ahead>0 && ahead<Math.min(26,7-1.15*closingPlayer) &&
        closingPlayer< -3 && Math.abs(offset)>1.3 && Math.abs(offset)<6 && !evading && clearDuel && !passing) {
      const side=-Math.sign(offset);
      if ((lane-player.lateral)*side<3.6) lane=player.lateral+side*3.6;
    }
    if (this.mistake === i) lane = car.lateral + this.mistakeSide*4;
    // Choose once on approach and again in the open court. Re-evaluating
    // mid-row would make a passing car steer straight through a pier.
    const hall=track.course?.hall;
    let threading=false;
    if(hall){
      const unit=track.course.metresPerUnit??1,s=car.s/unit,rows=hall.rows,half=rows.length/2;
      const bank=s<rows[0][0]-128||s>rows[rows.length-1][0]+5?0:s<rows[half-1][0]+5?1:2;
      if(bank){
        threading=true;
        const start=(bank-1)*half,end=start+half-1,d=track.direction;
        if(this.hallBank[i]!==bank){
          let best=Infinity;
          const time=(rows[start][0]-s)*unit/Math.max(car.speed,40);
          for(let j=0;j<4;j++){
            const x=d*unit*((j===0?-14.75:rows[start][j])+(j===3?14.75:rows[start][j+1]))*.5;
            const shift=Math.abs(x-car.lateral);
            const inside=j===(bank===1?2:1);
            let cost=shift*.39+Math.max(0,shift-time*13)*4-(inside?4+3*attack:0);
            if(j===0||j===3)cost+=attack*2;
            for(const other of this.cars){
              if(other===car)continue;
              const gap=other.s-car.s;
              if(gap< -5||gap>65)continue;
              if(this.hallBank[other.id]===bank?this.aisle[other.id]===j:Math.abs(other.lateral-x)<4)
                cost+=11*(1-Math.max(0,gap)/65);
            }
            if(Math.abs(ahead)<25&&Math.abs(player.lateral-x)<4)cost+=8;
            if(cost<best){best=cost;this.aisle[i]=j}
          }
        }
        const j=this.aisle[i];
        let k=start;
        // Aim ahead of the offset portal so the car settles before its footing.
        const look=harbour?car.speed*.32:10;
        while(k<end&&s+look>rows[k][0])k++;
        const left=unit*(j===0?-14.75:rows[k][j]),right=unit*(j===3?14.75:rows[k][j+1]);
        const middle=(left+right)*.5;
        // Harbour's outer aisles have less room than the wide Riviera court.
        // Allow for the column radius and the rear quarter as steering unwinds.
        const room=harbour?Math.max(0,(right-left)*.5-hall.radius*unit-1.65):1.4;
        lane=d*(middle+clamp(lane*d-middle,-room,room));
      }
      this.hallBank[i]=bank;
    }
    // Slip is body angle relative to travel, independent of a lane change.
    // Read the current axle and the existing turn-in preview. Unwind before
    // a reversal, defensive move or narrow aisle instead of flicking sides.
    const free = !car.wallRecovery && !threading && !evading && !crowded && !passing && car.defendTime<=0 &&
      !car.crash.active && !this.wreckTimer[i] && !this.contactTimer[i] && this.mistake!==i &&
      car.speed>43 && Math.abs(car.lateral)<limit-1.6;
    car.slideCooldown = Math.max(0,car.slideCooldown-dt);
    // Keep the line controller's turn-in and speed budget independent
    // of how long a specialist holds the body sideways on countersteer.
    const specialist=car.style==='drift';
    const entrySlip=car.lineSlip;
    let desired=0,hold=0;
    if (free && (corner>.12 || car.slip)) {
      const k = track.sampleAt(car.s,true).curvature;
      const sign = Math.sign(preview.curvature);
      const load = Math.min(Math.abs(preview.curvature),Math.max(0,k*sign)*1.45) * car.speed*car.speed;
      const style = car.style;
      const trigger = specialist?(attack < -.7 ? 38 : 29):style==='late'?45:style==='balanced'?52:style==='power'?65:Infinity;
      if (style==='grip') lane += sign*corner*.55;
      if (style==='late') lane -= sign*corner*(1-smoothstep(Math.abs(k),.002,.007))*.9;
      if (!car.slideCooldown && load > trigger-(entrySlip?7:0) && entrySlip*sign<=0) {
        const strength = smoothstep(load,trigger-8,trigger+19);
        desired = -sign * strength * (specialist?.47:style==='late'?.34:.26);
      }
      // Carry an established slide while the axle is still in the bend.
      // Let go for an approaching reversal, even before the apex unwinds.
      if (specialist && Math.abs(car.slip)>.13) {
        const side=-Math.sign(car.slip);
        if (k*side>0 && preview.curvature*side>=-.0005) {
          const carry=smoothstep(k*side*car.speed*car.speed,trigger*.45,trigger);
          hold=-side*carry*(.29+.025*attack);
        }
      }
    }
    if (!desired && Math.abs(entrySlip)>.12) car.slideCooldown=.55;
    car.lineSlip=damp(entrySlip,desired,!free?13:desired?5.5:7,dt);
    if (!desired && Math.abs(car.lineSlip)<.004) car.lineSlip=0;
    const angle=Math.abs(hold)>Math.abs(desired)?hold:desired;
    this.balanceSlide(car,angle,free,dt);
    // Rotate toward the apex on entry and let the rear run wide on exit.
    if (free && car.lineSlip) {
      lane += (car.lineSlip-desired)*2.6;
      targetSpeed -= car.lineSlip*car.lineSlip*2;
    }
    lane = clamp(lane, -limit, limit);
    const urgency = answering ? .8+.2*attack : passing ? attack : 0;
    const lateralLimit = 4.6 + 1.2*urgency;
    const laneSpeed = threading ? clamp((lane-car.lateral)*4,-15,15) : evading ? clamp((lane-car.lateral)*3,-8,8) : clamp((lane - car.lateral) * (2 + .45*urgency), -lateralLimit, lateralLimit);
    this.lateralSpeed[i] = damp(this.lateralSpeed[i], laneSpeed, 6, dt);
    car.slideYaw = car.slip ? car.slip - Math.atan2(this.lateralSpeed[i],car.speed) : 0;
    // Steering targets stay on the racing surface. External impulses can
    // carry the car beyond that target and into the actual barrier.
    const edge = Math.max(limit,Math.abs(car.lateral));
    const next = car.lateral + this.lateralSpeed[i]*dt;
    car.lateral = this.contactTimer[i] || car.wallRecovery || Math.abs(car.lateral)>limit ? next : clamp(next,-edge,edge);
    const braking = car.speed - targetSpeed > 2;
    // Full throttle up to the limiter, like the player. Ease into slower
    // corner and traffic targets, or coast down as a slipstream expires.
    const speed = targetSpeed===cruiseLimit+towBonus && car.speed<targetSpeed
      ? targetSpeed : damp(car.speed, Math.max(0, targetSpeed), braking ? 2.9 : 1.55, dt);
    // Rivals shift automatically, with the same available power as the player.
    const pull = (enginePull(car.speed, car.gear, player.transmission) + draftPull(wake)) * recoveryGrip(car.wallScrub);
    car.speed = Math.max(evading ? car.speed - 26*dt : 0, Math.min(car.speed + pull * dt, speed));
    return braking;
  }

  private resolveContact(
    player: PlayerCarPhysics, car: AICar, ahead: number, track: SpeedwayTrack, limit: number, dt: number
  ): number {
    // Project both body rectangles onto the track axes and the player's axes.
    // The rear quarter swings out during a slide while the nose rotates inward.
    const dx = player.lateral - car.lateral;
    const scale = 1 - track.sampleAt(car.s, true).curvature * car.lateral;
    const dy = ahead * scale;
    if (player.wrongWay || player.turning) {
      const yaw = player.bodyYaw;
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const width = 1.15*(1+Math.abs(c)) + 2.5*Math.abs(s);
      const length = 2.5*(1+Math.abs(c)) + 1.15*Math.abs(s);
      if (Math.abs(dx) >= width || Math.abs(dy) >= length ||
          Math.abs(dx*c-dy*s) >= width || Math.abs(dy*c+dx*s) >= length) return 0;
      const id = car.id;
      const fresh = this.contactTimer[id] === 0;
      const side = Math.sign(dx) || (car.lateral > 0 ? 1 : -1);
      // Resolve the incoming velocity across the struck face. A near-parallel
      // scrape transfers little energy even when both cars are travelling fast.
      const along = (player.signedSpeed * Math.cos(player.travelHeading) - car.speed) * Math.sign(ahead);
      const across = (this.lateralSpeed[id] - player.lateralVel) * side;
      const depth = length - Math.abs(dy);
      const overlap = width - Math.abs(dx);
      const endHit = depth < overlap || (depth <= along*dt && overlap > Math.abs(across)*dt);
      const coverage = smoothstep(overlap,0,1.1);
      const impact = endHit ? Math.max(0,along)*Math.sqrt(coverage) : Math.max(0,across);
      // At parking speeds settle bumper overlap along the road without
      // teleporting either car into the next lane.
      if (endHit && impact < 20 && coverage > .5 && Math.abs(c) > .9) {
        car.totalDistance += Math.sign(ahead)*depth/scale;
        car.s = track.wrapS(car.totalDistance);
        if (along > 0) {
          player.speed = Math.max(0,player.speed - along*.55);
          car.speed = Math.max(0,car.speed - along*.55);
        }
        if (!fresh || impact < .2) return 0;
        this.contactTimer[id] = .4;
        const tap = clamp(impact/85,.05,.24);
        this.playerDamage?.contact(0,-Math.sign(dy*c),tap,-dx*c*.5);
        car.visual.damage.contact(0,Math.sign(ahead),tap,dx*.5);
        return tap;
      }
      if (!fresh || impact < .2) return 0;
      const force = clamp(impact/85,.05,1);
      this.contactTimer[id] = .65;
      if (endHit) {
        const nose = dy*c + dx*s;
        if (Math.abs(c) > .65) this.playerDamage?.contact(0,-Math.sign(nose),force,(dy*s-dx*c)*.5);
        else this.playerDamage?.contact(Math.sign(dy*s-dx*c),0,force,-nose*.5);
        car.visual.damage.contact(0,Math.sign(ahead),force,dx*.5);
        if (impact >= 55) {
          this.pairImpact(player,car,impact,side,dx,c);
        }
        // Equal and opposite impulses. The racing model keeps each vehicle
        // moving along its own lane once the two bodies deflect apart.
        const impulse = impact*.36*smoothstep(impact,0,65);
        player.speed = Math.max(0,player.speed-impulse);
        car.speed = Math.max(0,car.speed-impulse);
      } else {
        this.playerDamage?.contact(-side*player.direction,0,force,dy*.5);
        car.visual.damage.contact(side,0,force,dy*.5);
        player.speed *= 1 - force*.24;
        car.speed *= 1 - force*.24;
      }
      // Split the pair to either side, giving the inside car room by the wall.
      const split = clamp((player.lateral+car.lateral)*.5,-limit+width/2,limit-width/2);
      player.lateral = split + side*width/2;
      car.lateral = split - side*width/2;
      const deflect = side*force*8;
      player.lateralVel = deflect;
      this.lateralSpeed[id] = -deflect;
      return force;
    }
    const sin = Math.sin(player.driftAngle);
    const cos = Math.cos(player.driftAngle);
    const halfWidth = 1.15;
    const halfLength = 2.5;
    const width = halfWidth * (1 + cos) + halfLength * Math.abs(sin) + this.slideWidth(car);
    const length = halfLength * (1 + cos) + halfWidth * Math.abs(sin);
    // The player integrates just after the pack. Sweep only the side the player
    // is moving toward so that a fast steering input cannot skip a fender.
    const lateralTravel = clamp(player.lateralVel * dt, -0.3, 0.3);
    const left = Math.max(-width, (dy * sin - width) / cos) - Math.max(0, lateralTravel);
    const right = Math.min(width, (dy * sin + width) / cos) - Math.min(0, lateralTravel);
    const rear = Math.min(length, (length - Math.sign(dy) * dx * sin) / cos);
    const overlapS = rear - Math.abs(dy);
    const overlapLat = Math.min(dx - left, right - dx);
    if (overlapS <= 0 || overlapLat <= 0) return 0;

    const i = car.id;
    const side = dx - left === right - dx ? -track.direction : dx - left > right - dx ? 1 : -1;
    const closing = (player.speed - car.speed) * Math.sign(ahead);
    // A fast rear impact can already be deep inside the bumper at 30 Hz.
    // Classify it by which edge was crossed during the last step.
    const rearHit = ahead < 0 && closing > 0 && overlapS <= closing * dt &&
      overlapLat > Math.abs(player.lateralVel - this.lateralSpeed[i]) * dt;
    const bumper = rearHit || overlapS < overlapLat;
    if (bumper) {
      // Correct overlap separately so only velocity carries the player over a line.
      car.totalDistance += Math.sign(ahead) * overlapS / scale;
      if (closing > 0) {
        // Same-direction bumper hits transfer momentum along the road.
        // A rear-quarter clip can still spin a car already deep in a slide.
        if (ahead < 0 && this.contactTimer[i] === 0 && Math.abs(dx)>.85)
          player.destabilize(side,closing);
        const impulse = Math.sign(ahead)*closing*(this.contactTimer[i]>0 ? .5 : .54);
        player.speed -= impulse;
        car.speed += impulse;
      }
      car.targetLateral = car.lateral - side * 3.2;
      car.laneTimer = 0.8;
    } else {
      car.lateral = clamp(car.lateral - side * overlapLat * 0.65, -limit, limit);
      player.lateral = car.lateral + (side > 0 ? right : left);
      if (this.contactTimer[i] === 0) {
        player.lateralVel = side * Math.max(2.6, -side * player.lateralVel * 0.32);
        this.lateralSpeed[i] = -side * 3.2;
        // One shared speed penalty per door contact, whichever car moved across.
        player.speed *= 0.985;
        car.speed *= 0.985;
      }
    }
    const firstContact = this.contactTimer[i] === 0;
    this.contactTimer[i] = 0.55;
    if (!firstContact) return 0;
    // Ignore separating bumpers, including overlap corrections at the start.
    if (bumper && closing <= .2) return 0;
    if (bumper) {
      const force = clamp(closing / 18, .08, 1);
      this.playerDamage?.contact(0,-Math.sign(ahead),force,(dy*sin-dx*cos)*.5);
      car.visual.damage.contact(0,Math.sign(ahead),force,dx*.5);
    } else {
      this.playerDamage?.contact(-side,0,.24,-(dy*cos+dx*sin)*.5);
      car.visual.damage.contact(side,0,.24,dy*.5);
    }
    return bumper ? clamp(closing / 22, 0.25, 1) : 0.32;
  }

  private slideWidth(car:AICar) {
    return car.slideYaw ? 2.5*Math.abs(Math.sin(car.slideYaw)) + 1.15*(Math.cos(car.slideYaw)-1) : 0;
  }

  private spinWidth(id:number) {
    const remaining=this.spinTime[id];
    if (remaining<=0) return this.slideWidth(this.cars[id]);
    const t=1-remaining/SPIN_SECONDS;
    return 1.35*Math.abs(Math.sin(Math.PI*2*t*t*(3-2*t)));
  }

  // Keep a third car squeezing into a pair from clipping through either body.
  private separateCars(track: SpeedwayTrack, limit: number, player: PlayerCarPhysics): void {
    for (let i = 0; i < this.cars.length; i++) {
      const a = this.cars[i];
      for (let j = i + 1; j < this.cars.length; j++) {
        const b = this.cars[j];
        const gap = this.signedTrackDelta(a.s, b.s, track.totalLength);
        const overlapS = 5.25 - Math.abs(gap);
        if (overlapS <= 0 || a.crash.height > 1.6 || b.crash.height > 1.6) continue;
        // A sideways stock car occupies its length across the lane.
        const width = 2.3 + this.spinWidth(a.id) + this.spinWidth(b.id);
        const overlap = width - Math.abs(a.lateral - b.lateral);
        if (overlap <= 0) continue;
        // A wreck can collect a pursuer on a bumper or a fast crossing of lanes.
        const follower = gap > 0 ? a : b;
        const leader = gap > 0 ? b : a;
        const impact = follower.speed - leader.speed;
        const hitRear = overlapS < overlap || (this.wreckTimer[leader.id]>0 && impact>20 && overlapS<.9 && overlap>.65);
        if (this.wreckTimer[leader.id]>0 && !this.wreckTimer[follower.id] && impact>22 && hitRear) {
          const side = Math.sign(follower.lateral-leader.lateral) || (follower.id%2 ? -1 : 1);
          this.wreck(follower,follower.speed,impact,side,true);
          follower.visual.damage.contact(0,-1,.85,0);
          leader.visual.damage.contact(0,1,.85,0);
          leader.speed += impact*.22;
        }
        if (hitRear) {
          // Propagate a push through a queue without backing into the player.
          const pinned = this.contactTimer[follower.id] > 0 &&
            this.signedTrackDelta(player.s, follower.s, track.totalLength) > 0;
          const displaced = pinned ? leader : follower;
          displaced.totalDistance += pinned ? overlapS : -overlapS;
          displaced.s = track.wrapS(displaced.totalDistance);
          follower.speed = Math.min(a.speed, b.speed);
          continue;
        }
        const side = Math.sign(a.lateral - b.lateral) || track.direction;
        if (!!this.wreckTimer[a.id] !== !!this.wreckTimer[b.id]) {
          const victim = this.wreckTimer[a.id] ? b : a;
          const push = victim === a ? side : -side;
          const cross = (this.lateralSpeed[b.id]-this.lateralSpeed[a.id])*side;
          if (cross>3.5 && victim.speed>42) {
            this.wreck(victim,victim.speed,cross*2.7,push,true);
            victim.speed *= .64;
            victim.visual.damage.contact(-push,0,.65,0);
          }
        }
        if (this.mistake === a.id || this.mistake === b.id) {
          const driver = this.cars[this.mistake];
          const outward = driver === a ? side : -side;
          const closing = (this.lateralSpeed[b.id]-this.lateralSpeed[a.id])*side;
          if (closing > 2 && outward*driver.lateral>0) {
            a.visual.damage.contact(-side,0,.42,-gap*.5);
            b.visual.damage.contact(side,0,.42,gap*.5);
            this.skid = driver.id;
            this.lateralSpeed[driver.id] = outward * Math.min(26,14+closing*1.65);
            this.mistake = -1;
          }
        }
        const room=Math.min(limit,track.halfWidthAt(a.s)-2,track.halfWidthAt(b.s)-2);
        a.lateral = clamp(a.lateral + side * overlap * 0.5, -room, room);
        b.lateral = clamp(a.lateral - side * width, -room, room);
        a.lateral = b.lateral + side * width;
      }
    }
  }

  private advance(car: AICar, track: SpeedwayTrack, dt: number, racing=false): void {
    // A rival taking the inside travels the same shorter path as the player.
    // Formation and post-finish convoys retain their fixed spacing.
    const gain = racing && track.course?.frontPack
      ? pathGain(track,car.s,track.sampleAt(car.s,true).curvature,car.lateral) : 0;
    this.travel[car.id] = car.speed * dt * (1+gain);
    car.totalDistance += this.travel[car.id];
    car.s = track.wrapS(car.totalDistance);
    if(!racing && track.course.roadInset){
      const edge=track.wallAt(car.s)-1.35;
      car.lateral=clamp(car.lateral,-edge,edge);
    }
  }

  // Physics can run several times before the next visible frame.
  public syncVisuals(track:SpeedwayTrack) {
    for (const car of this.cars) this.syncCarVisual(car,track,this.slowing[car.id]);
  }

  private syncCarVisual(car: AICar, track: SpeedwayTrack, braking: boolean): void {
    const sample = track.sampleAt(car.s, this.visualFrame);
    const visual = car.visual;
    visual.root.position.copy(sample.pos)
      .addScaledVector(sample.right, car.lateral)
      .addScaledVector(sample.up, 0.05);
    this.basis.makeBasis(sample.right, sample.up, this.back.copy(sample.tangent).negate());
    visual.root.quaternion.setFromRotationMatrix(this.basis);
    if (track.coast) track.alignVineyard(visual.root.quaternion,sample,car.lateral);
    visual.root.rotateY(car.slip - Math.atan2(this.lateralSpeed[car.id], Math.max(35, car.speed)));
    if (visual.frontWheels) for (const wheel of visual.frontWheels) wheel.rotation.y = car.slip ? this.slides[car.id].steer : 0;
    if (this.spinTime[car.id]>0) {
      const t = 1-this.spinTime[car.id]/SPIN_SECONDS;
      visual.root.rotateY(this.spinSide[car.id]*Math.PI*2*t*t*(3-2*t));
    }
    visual.setCrash(car.crash);
    visual.brakeLights.color.setHex(braking ? 0xff3425 : 0x881111);
  }
}
