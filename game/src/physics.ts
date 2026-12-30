import * as THREE from 'three';
import { SpeedwayTrack, type TrackSample } from './track';

export type TransmissionMode = 'AT' | 'MT';

export interface InputState {
  throttle: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  shiftUpPressed: boolean;
  shiftDownPressed: boolean;
  selectedGear?: number; // -1 requests reverse at rest, 0 disconnects drive, 1–4 select a ratio directly
  steerAxis?: number; // -1 left to +1 right
  gasAmount?: number; // 0 to 1
  brakeAmount?: number; // 0 to 1
}

export interface PhysicsEvents {
  pillarSide?:number;
  wallHitIntensity: number;
  lapCompleted: boolean;
  checkpointReached: boolean;
  gearShifted: boolean;
  perfectShift: boolean;
}

export const MPS_TO_MPH = 2.23694;

// Hold 62 m/s for the flyover, then run the original 62→64 m/s countdown.
export const SPIN_SECONDS = 1.36;
export const ROLLING_START_SECONDS = 5;
export const COUNTDOWN_SECONDS = 3.2;
export const START_DISTANCE = -204.14;
export const GRID_DISTANCE = START_DISTANCE - 62 * (ROLLING_START_SECONDS - COUNTDOWN_SECONDS);
const { clamp, damp, lerp, smoothstep } = THREE.MathUtils;
// Solo top speeds in km/h. Both transmissions can still draft.
export const TOP_KPH = { AT: 315, MT: 325 } as const;

// Ease off engine pull as the cars reach top speed on every circuit.
// Drafting and driver-specific throttle decisions remain separate.
function driveScale(speed: number) {
  return 1 - .5 * smoothstep(speed, 60, 86);
}

// Shared by every car. A tow adds pull above 45 m/s and extends fourth gear.
export const DRAFT_MIN_SPEED = 45;
export function updateWake(wake: number, tow: number, dt: number) {
  return damp(wake, tow, tow > wake ? 7 : 2.4, dt);
}
export function draftPull(wake: number) { return 6 * wake; }
export function draftHeadroom(wake: number, gear: number) { return gear === 4 ? 7 * wake : 0; }

const GEAR_MAX_SPEED = [0, 34, 54, 73];
const GEAR_MIN_SPEED = [0, 0, 24, 44, 62];
const GEAR_ACCEL = [0, 34, 26, 20, 14.5];
// Low-speed torque fractions for held-gear 0–60 mph times of 0.87, 2, 4.5 and 8 s.
const LAUNCH_PULL = [0, 1, .439, .2852, .217];
const SHIFT_LIGHT = 8300;
const SHIFT_MIN = 8500;
const SHIFT_MAX = 8800;
const LIMIT = 9000;
const UP_SHIFT = [0, 31, 51, 70, Infinity];
export function automaticGear(speed: number, gear: number) {
  while (speed >= UP_SHIFT[gear]) gear++;
  while (gear > 1 && speed < GEAR_MIN_SPEED[gear]) gear--;
  return gear;
}

function gearLimit(gear: number, mode: TransmissionMode) {
  return gear === 4 ? TOP_KPH[mode] / 3.6 : GEAR_MAX_SPEED[gear];
}

export function enginePull(speed: number, gear: number, mode: TransmissionMode) {
  return GEAR_ACCEL[gear] * (1.15 - .55 * speed / gearLimit(gear, mode)) * driveScale(speed);
}

const UP = new THREE.Vector3(0, 1, 0);

// Ballistic flight and progressively shorter rebounds in the banked road frame.
const rebounds = [.44,.24,.13];
export class Rollover {
  time = 0;
  duration = 0;
  side = 1;
  pitch = 0;
  cooldown = 0;
  landed = false;
  get active() { return this.duration > 0; }
  get flying() { return this.active && this.time < this.duration; }
  get phase() { return this.active ? Math.min(1,this.time/this.duration) : 0; }
  touch = 0;
  get height() {
    if (!this.active) return 0;
    let t = this.time - this.duration;
    if (t < 0) return -9.5*this.time*t;
    for (const span of rebounds) {
      if (t < span) return 9.5*t*(span-t);
      t -= span;
    }
    return 0;
  }
  get rock() {
    if (!this.active) return 0;
    const t = this.time-this.duration;
    return t < 0 ? smoothstep(this.phase,.68,1) : Math.exp(-4.8*t)*Math.cos(t*19);
  }
  // A bounded loss at first contact leaves subsequent shoves intact.
  get scrub() {
    return this.landed ? 5 + 9*(this.duration-1.04) : 0;
  }
  reset() {
    this.time = this.duration = this.cooldown = 0;
    this.landed = false;
    this.touch = 0;
  }
  launch(speed:number, impact:number, side:number, bumper=false) {
    // Wall impact is velocity into the barrier. A fast car travelling nearly
    // parallel to it should scrub speed even if the rear swings into the rail.
    // Require both a hard strike and about 19 degrees of travel into the wall.
    const threshold = bumper ? 30 : Math.max(24, .34 * speed);
    if (this.active || this.cooldown > 0 || speed < 67 || impact < threshold) return false;
    const strength = clamp((impact-threshold)/(bumper ? 26 : 15),0,1);
    this.duration = 1.04 + .34*strength;
    this.time = 0;
    this.side = Math.sign(side) || 1;
    this.pitch = bumper ? .45 : .18;
    return true;
  }
  step(dt:number) {
    this.landed = false;
    this.touch = 0;
    this.cooldown = Math.max(0,this.cooldown-dt);
    if (!this.active) return;
    const wasFlying = this.flying;
    this.time += dt;
    this.landed = wasFlying && !this.flying;
    if (this.landed) this.touch = .82;
    let end = this.duration;
    for (const span of rebounds) {
      end += span;
      if (this.time >= end && this.time-dt < end) this.touch = span;
    }
    if (this.time >= end) {
      this.reset();
      this.cooldown = 1.4;
    }
  }
}

// Shared, allocation-free contact model. Both drivers supply lateral velocity
// in the road frame. A sideways shove alone cannot trigger a nose-first roll.
interface BarrierCar {
  lateral: number;
  speed: number;
  wallRecovery: number;
  wallScrub: number;
  crash: Rollover;
  gear?: number;
  recoveringGear?: number;
}
const WALL_PULL_SECONDS = .25;
export function recoveryGrip(scrub: number) {
  return 1 - .40 * smoothstep(scrub, 0, WALL_PULL_SECONDS);
}
export function spinDrag(dt: number, brake = 0) {
  return Math.exp(-(.81 + .47*brake) * dt);
}
export function barrierLimit(wall: number, yaw: number) {
  return wall - 1.14 - 2.2 * Math.abs(Math.sin(yaw));
}
export function reboundVelocity(side: number, velocity: number) {
  return -side * clamp(side * velocity * .55, 5, 12);
}
export function wallContact(car: BarrierCar, limit: number, velocity: number, approach: number,
                            beforeDrive: number, noseFirst: boolean, dt: number, harbour = false) {
  const side = Math.sign(car.lateral);
  const impact = Math.max(0, side * velocity);
  const penetration = Math.abs(car.lateral) - limit;
  car.lateral = side * limit;
  const fresh = car.wallRecovery === 0 && car.speed > 2;
  car.wallRecovery = .28;
  if (car.recoveringGear) car.recoveringGear = 0;
  if (!fresh) {
    // Harbour penalises riding the rail. A single hit uses the common curve.
    if (harbour) {
      car.wallScrub = Math.max(car.wallScrub, .95 * smoothstep(impact, 8, 38));
      car.speed *= Math.exp(-2.4 * dt * smoothstep(impact, 0, 4));
    }
    // Repeated contact cannot build race speed, even after traction returns.
    // Allow low-speed pull so a car can still drive off the rail.
    const railLimit = harbour || car.wallScrub > 0 ? 35 : 55;
    if (beforeDrive > railLimit) car.speed = Math.min(car.speed, beforeDrive);
    return 0;
  }
  if (noseFirst) car.crash.launch(car.speed, impact, side);
  // Interpolate to contact so a last-tick correction cannot erase the load.
  const fraction = clamp(penetration / Math.max(.001, impact * dt), 0, 1);
  const strike = lerp(impact, Math.max(impact, side * approach), fraction);
  const hard = smoothstep(strike, 30, 44) * smoothstep(car.speed, 45, 70);
  const loss = clamp(.09 + impact * .011, .09, .38);
  // A fast glancing strike should cost more than a brush even if the
  // rebound immediately points the car back down the track. Blend into
  // the existing severe-hit ceiling without stacking a second penalty.
  const strikeLoss = .115 * smoothstep(strike, 5, 17) * smoothstep(car.speed, 35, 65);
  car.speed *= 1 - loss - (car.crash.flying ? 0 : lerp(strikeLoss, .24, hard));
  car.wallScrub = Math.max(car.wallScrub, WALL_PULL_SECONDS * hard);
  // Avoid stacking the tall-gear penalty on a single collision that
  // knocked a valid gear below its power band. CPU drivers kick down instead.
  if (car.recoveringGear !== undefined && car.gear && !car.crash.flying &&
      beforeDrive >= GEAR_MIN_SPEED[car.gear] && car.speed < GEAR_MIN_SPEED[car.gear])
    car.recoveringGear = car.gear;
  return clamp(impact / 22, .18, 1);
}
export function shoulderDrag(car: BarrierCar, dt: number) {
  const drag = car.wallRecovery > 0 ? Math.max(0, car.speed - 43) * 1.7 : 8;
  car.speed = Math.max(0, car.speed - drag * dt);
}
export function pillarContact(car: BarrierCar, push: number, ds: number, direct=0) {
  car.lateral += push;
  // The drum still deflects an airborne car, but cannot charge a second
  // impact while the nose is clearing the same obstacle.
  if (direct > 0 && car.crash.flying) return 0;
  const fresh = !car.wallRecovery && car.speed > 2;
  car.wallRecovery = .24;
  if (!fresh) return 0;
  const force = clamp(Math.abs(push) / Math.max(.08, Math.abs(ds)) * .5 + .15, .18, 1);
  // At racing speed a square hit leaves roughly 30% of entry speed.
  // Keep normal scrapes and low-speed recovery unchanged.
  const square=direct*clamp((car.speed-25)/33,0,1);
  // Only Harbour's toll islands supply a nonzero directness. Launch from
  // entry speed, with a low arc beneath the overhead lane signs.
  if (ds>0 && square>=.78 && car.crash.launch(car.speed,car.speed*square,-Math.sign(push),true)) {
    car.crash.duration = 1.04 + .10*clamp((car.speed-67)/23,0,1);
  }
  car.speed *= (.91-.32*force)*(1-square)+.30*square;
  return Math.max(force,square);
}
export function pillarRebound(side: number, velocity: number, speed: number) {
  return side * Math.max(side * velocity, Math.min(8, speed * .12));
}

export class PlayerCarPhysics {
  readonly crash = new Rollover();
  // Preserve the excess wheel speed for sound even when the tach is pinned.
  get overRev() {
    return !this.neutral && this.transmission === 'MT' && this.gear < 4 ? Math.max(0, this.speed / this.gearLimit - 1) : 0;
  }

  private get gearLimit() {
    return gearLimit(this.gear, this.transmission);
  }

  public s = 0;
  public lateral = 0;
  public speed = 0; // m/s
  public lateralVel = 0;
  public driftAngle = 0; // Body yaw relative to the track in radians
  public yawRate = 0; // Change of driftAngle in rad/s, positive left
  public frontLoad = 0; // Forward weight transfer, 0 to 1
  public isDrifting = false;
  public rearSlip = 0; // Fraction of available rear grip lost to sliding
  public gasAmount = 0;
  public isDrafting = false;
  public steerInput = 0;
  public transmission: TransmissionMode = 'AT';
  // Keep the last engaged ratio for the shift impulse across a brief neutral gate.
  public neutral = false;
  public gear = 4;
  public rpm = 0.7;
  public lap = 1;
  public totalLaps = 8;
  public totalDistance = 0;
  public checkpointPassed = false;
  public checkpointsCleared = 0;
  public topSpeedMph = 0;

  public worldPos = new THREE.Vector3();
  public worldQuat = new THREE.Quaternion();

  // Read synchronously and copy into worldPos/worldQuat before the next lookup.
  private readonly roadFrame: TrackSample = {
    s: 0, pos: new THREE.Vector3(), tangent: new THREE.Vector3(),
    right: new THREE.Vector3(), up: new THREE.Vector3(), bank: 0, curvature: 0,
  };
  private readonly basis = new THREE.Matrix4();
  private readonly back = new THREE.Vector3();
  private readonly yaw = new THREE.Quaternion();
  private brakeWindow = 0;
  private shiftWindow = 0;
  private slideDirection = 0;
  private shiftKick = 0;
  private rotationImpulse = 0;
  private shiftCut = 0;
  private torqueDip = 0;
  // Formation, engine-braking downshifts and drift recovery keep their own sound.
  private get pullingGear() {
    return !this.neutral && !this.reversing && this.transmission === 'MT' && this.gear < 4 && !this.isDrifting &&
      this.shiftWindow === 0 && this.speed <= this.gearLimit && !this.crash.flying;
  }
  get shiftCue() {
    if (!this.pullingGear || this.gasAmount < .1) return 'off';
    const rev = this.rpm * LIMIT;
    if (rev >= LIMIT) return 'limit';
    if (rev > SHIFT_MAX) return 'late';
    if (rev >= SHIFT_MIN) return 'ready';
    return rev >= SHIFT_LIGHT ? 'soon' : 'off';
  }
  get intakeRise() {
    return this.pullingGear ? smoothstep(this.rpm * LIMIT, this.gear === 1 ? 7100 : 7700, SHIFT_MIN) : 0;
  }
  private rearSpin = 0;
  private entryTorque = 0;
  private tailFloat = 0;
  public frontSlip = 0;
  // Only report front saturation when the driver is asking the tyres to turn.
  get frontScrub() {
    return this.isDrifting ? 0 : clamp(this.frontSlip, 0, 1) * Math.abs(this.steerInput);
  }

  // Heading is relative to the road. Keep slip and steering in track coordinates.
  public heading = 0;
  public spinning = false;
  public reversing = false; // Selected gear, independent of residual backward motion.
  private rollingBack = false;
  public wheelDistance = 0;
  public maneuvering = false;
  private wheelLock = 0;
  // Manual can select R at walking pace. Automatic still waits for a stop.
  get canChangeDirection() {
    const limit = this.transmission === 'MT' ? 3 / MPS_TO_MPH : 0;
    return this.speed <= limit && !this.crash.active && !this.spinning;
  }
  get signedSpeed() { return this.rollingBack ? -this.speed : this.speed; }
  get wheelAngle() { return this.maneuvering ? this.wheelLock*.51 : this.steerInput*this.direction*.4; }
  // During a spin the chassis rotates independently of its momentum.
  get travelHeading() { return this.spinning ? this.turnFrom : this.heading; }
  get bodyYaw() { return this.heading + this.direction * this.driftAngle; }
  private turnTime = 0;
  private turnFrom = 0;
  private initialSlip = 0;
  private turnSide = 0;
  private turnHold = 0;
  private turnLatched = false;
  get turning() { return this.spinning || this.maneuvering; }
  get wrongWay() { return this.rollingBack ? this.direction > 0 : this.direction < 0; }
  get direction() { return Math.cos(this.travelHeading) < 0 ? -1 : 1; }
  private wake = 0;
  get draftStrength() { return this.isDrafting ? this.wake : 0; }
  wallRecovery = 0;
  wallScrub = 0;
  recoveringGear = 0;

  public setPracticeLaunch(track: SpeedwayTrack, speed: number, offset: number) {
    this.lateral = offset * track.direction;
    this.speed = speed;
    this.gear = automaticGear(speed, 1);
    this.rpm = speed / this.gearLimit;
    this.syncTransform(track);
  }

  public resetForRollingStart(track: SpeedwayTrack, mode: TransmissionMode, start = START_DISTANCE): void {
    this.crash.reset();
    this.spinning = this.reversing = this.rollingBack = this.maneuvering = false;
    this.wheelLock = 0;
    this.heading = this.turnTime = this.turnFrom = this.turnSide = this.turnHold = 0;
    this.turnLatched = false;
    this.torqueDip = 0;
    this.totalLaps = track.course?.laps ?? 8;
    this.neutral = false;
    this.transmission = mode;
    this.totalDistance = start;
    this.wheelDistance = this.totalDistance;
    this.s = track.wrapS(this.totalDistance);
    this.lateral = 3.5 * track.direction;
    this.speed = 62;
    this.lateralVel = 0;
    this.driftAngle = 0;
    this.isDrifting = false;
    this.isDrafting = false;
    this.steerInput = 0;
    this.gear = 3;
    this.rpm = this.speed / this.gearLimit;
    this.lap = 1;
    this.checkpointPassed = false;
    this.checkpointsCleared = 0;
    this.topSpeedMph = 0;
    this.brakeWindow = this.shiftWindow = 0;
    this.slideDirection = 0;
    this.yawRate = this.shiftKick = this.frontLoad = 0;
    this.rearSlip = this.gasAmount = 0;
    this.rotationImpulse = this.shiftCut = this.tailFloat = this.frontSlip = 0;
    this.entryTorque = this.rearSpin = 0;
    this.wake = 0;
    this.wallRecovery = this.wallScrub = this.recoveringGear = 0;
    this.syncTransform(track);
  }

  public update(
    dt: number,
    input: InputState,
    track: SpeedwayTrack,
    autopilot: boolean,
    draftFactor: number
  ): PhysicsEvents {
    const events: PhysicsEvents = {
      wallHitIntensity: 0,
      lapCompleted: false,
      checkpointReached: false,
      gearShifted: false,
      perfectShift: false,
    };

    if (dt <= 0) return events;
    this.wallScrub = Math.max(0,this.wallScrub-dt);
    this.crash.step(dt);
    if (this.crash.landed) this.speed = Math.max(0,this.speed-this.crash.scrub);
    if (this.crash.flying) {
      this.turnHold = 0;
      if (this.spinning) this.rotate(dt, track);
      this.isDrifting = this.isDrafting = false;
      this.rearSlip = this.rearSpin = this.tailFloat = this.frontSlip = this.frontLoad = 0;
      this.shiftKick = this.brakeWindow = this.shiftWindow = this.rotationImpulse = this.entryTorque = 0;
      this.steerInput = this.yawRate = this.wake = this.gasAmount = 0;
      this.driftAngle = damp(this.driftAngle,0,4,dt);
      this.speed *= Math.exp(-.09*dt);
      this.lateralVel *= Math.exp(-1.8*dt);
      this.lateral = clamp(this.lateral + this.lateralVel*dt,-track.wallAt(this.s)+1.5,track.wallAt(this.s)-1.5);
      this.wallRecovery = this.wallScrub = 0;
      return this.advance(track, this.speed*Math.cos(this.travelHeading)*dt, events);
    }
    const sample = track.sampleAt(this.s, this.roadFrame);
    // The switchback exceeds the normal sweeper range. Blend in the
    // extra tyre load by radius, identically for both layouts.
    const tightTurn = track.course?.switchback ? smoothstep(Math.abs(sample.curvature),.012,.018) : 0;
    // A sub-36 m switchback calls for more wheel torque than third
    // can deliver at low revs. Ease into that load with the actual radius.
    const hairpinLoad = track.coast || track.harbour ? smoothstep(Math.abs(sample.curvature),.027,.035) : 0;
    const keys = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const wheel = autopilot ? 0 : clamp(input.steerAxis ?? keys, -1, 1);
    const pedal = clamp(input.gasAmount ?? (input.throttle ? 1 : 0), 0, 1);
    this.neutral = this.transmission==='MT' && input.selectedGear===0;
    const gas = this.neutral ? 0 : pedal;
    if(this.neutral)this.rpm=damp(this.rpm,.16+.84*pedal,pedal>.1?7:4,dt);
    const brake = clamp(input.brakeAmount ?? (input.brake ? 1 : 0), 0, 1);
    const steer = wheel * this.direction;
    this.gasAmount = autopilot ? 0 : gas;
    // Countersteer unwinds the wheel quickly. Keep the normal turn-in rate
    // once the wheel crosses centre, so a correction won't start a fishtail.
    const countersteer = steer * this.steerInput < -0.05;
    // A small correction on the stick should move the wheels promptly,
    // even if the driver hasn't crossed centre yet.
    const unwind = Math.max(0, Math.abs(this.steerInput) - Math.abs(steer));
    const rate = countersteer ? 22 : steer === 0 ? 14 : this.isDrifting ? 9 + 9 * unwind : 11;
    this.steerInput = damp(this.steerInput, steer, rate, dt);

    const oldGear = this.gear;
    const shiftRpm = this.speed / this.gearLimit * LIMIT;
    const timedShift = this.pullingGear && brake < .1 && gas > .1;
    this.torqueDip = Math.max(0, this.torqueDip - dt);
    // Automatic uses the pedals for direction. Manual keeps R below first.
    const wasReverse = this.reversing;
    if (!autopilot && this.transmission === 'AT') {
      if (gas > .05) this.reversing = false;
      else if (brake > .05 && this.canChangeDirection) this.reversing = true;
      else if (brake <= .05 && this.speed === 0) this.reversing = false;
    } else if (this.neutral) {
      this.reversing=false;
    } else if (!autopilot && input.selectedGear===-1 && this.canChangeDirection) {
      this.reversing=true;
    } else if (!autopilot && this.gear === 1) {
      if (this.reversing && (input.shiftUpPressed || (input.selectedGear ?? 0)>0)) {
        this.reversing = false;
      } else if (this.canChangeDirection && input.shiftDownPressed && !input.shiftUpPressed && input.selectedGear === undefined) {
        this.reversing = true;
      }
    }
    if (this.speed === 0) this.rollingBack = this.reversing;
    // Manual selection changes the tach and engine note during formation.
    // Autopilot still owns road speed and suppresses shift impulses until GO.
    if (this.reversing || (wasReverse && input.selectedGear===undefined)) this.gear = 1;
    else if (this.neutral) {
      this.recoveringGear = 0;
      this.torqueDip = 0;
    }
    else if (this.transmission === 'MT') {
      const selected = input.selectedGear;
      if (selected && Number.isInteger(selected) && selected >= 1 && selected <= 4) this.gear = selected;
      else if (input.shiftUpPressed && !input.shiftDownPressed && this.gear < 4) this.gear++;
      else if (input.shiftDownPressed && !input.shiftUpPressed && this.gear > 1) this.gear--;
    } else if (autopilot) {
      this.gear = 3;
    } else {
      // Separate upshift and downshift points keep a small speed loss from hunting gears.
      this.gear = automaticGear(this.speed, this.gear);
      // Kick down as the car settles at the tight apex. Keep a gap to the
      // normal 70 m/s upshift even if the brake has just been released.
      if (tightTurn>.1 && this.gear===4 && this.speed<68.5 && this.frontLoad>.1) this.gear=3;
      if((track.coast || track.harbour) && this.gear===3 && this.speed<50.5 && (this.frontLoad>.1 || this.isDrifting)
          && Math.abs(track.sampleAt(this.s+24,true).curvature)>.027)this.gear=2;
    }
    events.gearShifted = this.gear !== oldGear || wasReverse !== this.reversing;
    // End impact recovery when the driver changes gear, slows deliberately
    // or reaches the normal power band again.
    if (this.recoveringGear && (events.gearShifted || brake > 0 || !gas ||
        this.speed >= GEAR_MIN_SPEED[this.recoveringGear])) this.recoveringGear = 0;

    if (!autopilot && !this.crash.active && !this.spinning && (this.maneuvering ||
        this.reversing || (this.speed < 13 && Math.abs(wheel) > .055))) {
      if (this.transmission === 'AT' && this.reversing) {
        this.gasAmount = brake;
        return this.manoeuvre(dt, wheel, brake, 0, track, events);
      }
      return this.manoeuvre(dt, wheel, gas, brake, track, events);
    }

    // Require sustained lock and hard braking. A normal drift tap never commits.
    if (brake < .35 || Math.abs(wheel) < .5) this.turnLatched = false;
    const spin = gas > .92 && brake > .92 && Math.abs(wheel) > .94 &&
      this.isDrifting && this.speed > 43 && wheel * this.direction * this.slideDirection > 0;
    const lock = !autopilot && !this.crash.active && !this.turnLatched && spin;
    this.turnHold = lock ? (this.turnHold * wheel < 0 ? 0 : this.turnHold) + Math.sign(wheel)*dt : 0;
    if (!this.spinning && Math.abs(this.turnHold) >= 1.05 &&
        this.rearSlip > .65 && Math.abs(this.driftAngle) > .35) this.beginSpin(wheel);
    if (this.spinning) {
      this.turnHold = 0;
      this.speed *= spinDrag(dt, brake);
      if(!this.neutral)this.rpm = clamp(this.speed / this.gearLimit, .16, 1);
      this.rotate(dt, track);
      return this.advance(track, this.speed * Math.cos(this.travelHeading) * dt, events);
    }

    // A second downshift can load the rear before turn-in or add rotation mid-slide.
    const manualShift = !autopilot && this.transmission === 'MT' && events.gearShifted;
    const downshift = manualShift && this.gear < oldGear && this.speed > 45;
    const upshift = manualShift && this.gear > oldGear;
    // Briefly unload the driveline on a mistimed sequential shift. No speed bonus.
    if (events.gearShifted || autopilot || this.isDrifting) this.torqueDip = 0;
    if (upshift && timedShift && this.gear === oldGear + 1) {
      events.perfectShift = shiftRpm >= SHIFT_MIN && shiftRpm <= SHIFT_MAX;
      const early = smoothstep(SHIFT_MIN - shiftRpm, 0, 950);
      const late = Math.sqrt(clamp((shiftRpm - SHIFT_MAX) / (LIMIT - SHIFT_MAX), 0, 1));
      this.torqueDip = .14 * Math.max(early, late);
    }
    this.shiftCut *= Math.exp(-3.1 * dt);
    this.brakeWindow = Math.max(0, this.brakeWindow - dt);
    // Keep the full half-second shift impulse for brake-assisted entries.
    this.shiftWindow = Math.max(0, this.shiftWindow - dt);
    if (!this.isDrifting && this.shiftWindow === 0) this.shiftKick = 0;
    if (downshift) {
      this.shiftCut = 0;
      this.shiftWindow = 0.5;
      this.shiftKick = Math.min(2, this.shiftKick + oldGear - this.gear);
      if (this.isDrifting) {
        this.entryTorque = 1;
        this.rotationImpulse += 2.55 * Math.min(2, oldGear - this.gear);
        this.rearSlip = Math.min(1, this.rearSlip + 0.12);
      }
    } else if (upshift) {
      // Selecting fourth removes engine braking, not the yaw already
      // imparted by the downshift. Let the rear settle as the wheel opens.
      this.shiftWindow = this.brakeWindow = 0;
      if (!this.isDrifting) this.shiftKick = 0;
      // A taller gear takes torque off the rear. If that gear is still
      // over redline, the rear retains some of its slip until the next shift.
      if (this.isDrifting) {
        const overrun = smoothstep(this.speed - this.gearLimit, 0, 14);
        this.shiftCut = this.gear === 4 ? .19 : lerp(1, .32, overrun);
      }
    }
    const manual = this.transmission === 'MT';
    // Brake dive builds under pressure and bleeds off as power returns.
    // A lift loads the front less than a brake tap.
    const moving = Math.min(1, this.speed / 47);
    const loadTarget = autopilot ? 0 : moving * lerp(0.16 * (1 - gas), 1, Math.sqrt(brake));
    this.frontLoad = damp(this.frontLoad, loadTarget, loadTarget > this.frontLoad ? 21 : 4, dt);
    if (!autopilot && brake > (manual ? .09 : .18) && this.speed > 40 && !this.wallRecovery) {
      this.brakeWindow = manual ? .42 : .27;
    }
    // A deliberate over-rev downshift can break the rear loose as the
    // driver turns in. Ordinary ratio changes and steering alone cannot.
    const gearEntry = !this.neutral && manual && !autopilot && !this.crash.active &&
      this.shiftWindow > .25 && this.shiftKick > 0 && this.speed > this.gearLimit &&
      Math.abs(steer) > .36;
    if (!this.isDrifting && (this.brakeWindow > 0 || gearEntry) && this.speed > 40 &&
        Math.abs(this.steerInput) > 0.36 && steer * this.steerInput > 0.05 && this.wallRecovery === 0) {
      // Carry the driveline impulse through the catch and upshift. AT simulates
      // a kickdown. An unshifted fourth-gear slide has less rotation.
      this.entryTorque = manual ? Math.min(1,this.shiftKick) : .87;
      this.slideDirection = Math.sign(this.steerInput);
      this.rotationImpulse = 1.25 + 1.65 * this.frontLoad + 2.45 * this.shiftKick;
      this.isDrifting = true;
    }

    const gripYaw = -this.steerInput * moving * (0.13 + 0.06 * this.frontLoad);
    if (this.isDrifting) {
      this.brakeWindow = 0;
      const side = this.slideDirection;
      const turn = this.steerInput * side;
      const lock = Math.max(0, turn * 0.68 + steer * side * 0.32);
      const counter = Math.max(0, -turn);
      const angle = -this.driftAngle * side;
      // Tyre slip is measured against actual travel, not just the road.
      const slip = angle - Math.atan2(side * this.lateralVel, Math.max(12, this.speed));
      const load = smoothstep(slip, 0, 0.44);
      const power = gas * (1 - brake) * (1 - this.shiftCut);
      // In fourth, power keeps the rear spinning as the driver eases the
      // wheel. Full opposite lock or lifting still brings it back in line.
      const sustain = this.gear === 4 ? power * this.entryTorque *
        smoothstep(angle, .08, .25) * (1 - smoothstep(counter, .12, .65)) : 0;
      // A deep downshift spins the tyres up. The slide survives a quick
      // correction in fourth, but lifting or sustained opposite lock clears it.
      const preload = smoothstep(this.shiftKick, 1, 1.8);
      const feed = power * smoothstep(turn, .1, .75) * smoothstep(angle, .12, .35);
      this.rearSpin = damp(this.rearSpin, preload * feed, preload * feed > this.rearSpin ? 14 :
        0.5 + 6 * (1 - power) + 4 * counter + 5 * (1 - Math.abs(steer)), dt);
      const carrySpin = this.gear === 4 ? this.rearSpin * power : 0;
      const spin = (0.23 + 0.5 * power + 0.24 * brake + 0.21 * load + 0.14 * this.frontLoad) * Math.sqrt(lock) + sustain * .20 * (1 - lock);
      // A tall gear lets the rear hook up under load. Drivers can still
      // take a slower grip line, or shift up as the radius opens again.
      const torqueReserve=1-hairpinLoad*(1-smoothstep(GEAR_ACCEL[this.gear],20,26));
      const loss = torqueReserve * clamp(spin + 0.3 * carrySpin + lock * this.shiftKick * 0.12, 0, 1) *
        smoothstep(this.speed, 30, 54) * (1 - this.shiftCut);
      const coast = this.gear === 4 ? 4.4 : 2.25;
      // A deliberate unwind lets the loaded rear tyres hook up again.
      const release = this.gear === 4 ? smoothstep(this.rearSpin, .001, .025) * (1 - smoothstep(Math.abs(steer), .08, .4)) : 0;
      const recovery = 4.2 + 6 * release + 1.8 * counter + coast * (1 - Math.min(1, this.shiftKick)) * (1 - lock) ** 2 +
        3 * (1 - power) + 10 * this.shiftCut;
      this.rearSlip = damp(this.rearSlip, loss, loss > this.rearSlip ? 12 : recovery, dt);

      // Release the rear axle's stored torque over several frames. The nose
      // takes a set first, then the rear swings around on its own momentum.
      const impulse = this.rotationImpulse * (1 - Math.exp(-19 * dt));
      this.rotationImpulse -= impulse;
      const grip = 1 - this.rearSlip;
      // The rear keeps rotating when the driver eases the steering. Catching
      // it unloads the driven tyres before the body has straightened.
      const catchLoad = smoothstep(counter, .04, .65);
      const driveTorque = (1 - .65 * catchLoad) * this.rearSlip * (5 * power * load + 4.7 * this.shiftKick + 4 * brake);
      const align = 27 * angle + 49 * grip * lerp(angle, slip, 0.25) + 17 * angle ** 3;
      const cornerLoad = clamp(sample.curvature * side * this.speed ** 2 / 55, -1, 1);
      const torque = (11 + 3 * this.frontLoad) * turn + driveTorque + 15 * carrySpin + 3.4 * sustain * (1 - lock) + 4 * cornerLoad * this.rearSlip - align;
      const damping = 8 + 4.4 * grip + 2 * catchLoad;
      const oldRate = this.yawRate;
      this.yawRate = damp(oldRate, -side * (torque + impulse / dt) / damping, damping, dt);
      this.driftAngle += (oldRate + this.yawRate) * 0.5 * dt;
      this.shiftKick *= Math.exp(-(this.gear === 4 ? 2.4 : .95) * dt);
      if ((this.rearSlip < 0.26 && this.rotationImpulse < 0.12 && -this.driftAngle * side < 0.26) ||
          this.speed < 32 || autopilot) {
        this.rearSpin = 0;
        this.isDrifting = false;
        this.shiftKick = this.rotationImpulse = 0;
      }
    } else {
      // Keep the angular velocity through regrip. Excessive opposite lock
      // can carry the tail just past centre before the tyres settle.
      this.rearSlip = damp(this.rearSlip, 0, 5, dt);
      const oldRate = this.yawRate;
      this.yawRate = damp(oldRate, (gripYaw - this.driftAngle) * 9, 16, dt);
      this.driftAngle += (oldRate + this.yawRate) * 0.5 * dt;
    }

    // Build speed in the tow and retain momentum while pulling out to pass.
    const tow = !this.wrongWay && !autopilot && this.speed > DRAFT_MIN_SPEED ? clamp(draftFactor, 0, 1) : 0;
    this.wake = updateWake(this.wake, tow, dt);
    this.isDrafting = this.wake > (this.isDrafting ? 0.10 : 0.17);
    const slideLoad = this.rearSlip;
    // Lateral tyre forces rebuild more slowly than wheel speed settles.
    this.tailFloat = damp(this.tailFloat, slideLoad, slideLoad > this.tailFloat ? 18 : this.isDrifting ? 1.55 : 2.35, dt);
    const tight = smoothstep(Math.abs(sample.curvature), .0052, .0075);
    const demand = tight * smoothstep(this.speed, 76, 86);
    const rotation = 1 - smoothstep(demand, 0, 0.8) * (1 - this.entryTorque);
    const trail = (1 - (1 - this.tailFloat) ** 2) * rotation;
    if (!this.isDrifting && this.tailFloat < .025) this.entryTorque = 0;
    const slipAngle = this.driftAngle + Math.atan2(this.lateralVel, Math.max(12, this.speed));
    // Holding lock against a loaded outside tyre scrubs speed. Unwinding
    // the wheel lets the tyre roll freely again, even before the body aligns.
    const bind = smoothstep(Math.abs(slipAngle), .31, .56) *
      smoothstep(this.steerInput * this.slideDirection, .55, .97) * slideLoad;

    // Tyre scrub follows current slip and steering, never time spent sideways.
    // A loaded rear axle scrubs longitudinal speed even with fourth
    // re-engaged. Unwinding the slide releases the tyres to accelerate.
    const skid = this.entryTorque * smoothstep(Math.abs(slipAngle), .09, .35) * slideLoad;
    const slideDrag = skid * Math.max(0, this.speed - 81.25) * 2.15;
    const tyreDrag = (5.2 + 1.5 * smoothstep(Math.abs(slipAngle),.39,.62)) * bind + Math.max(0, Math.abs(slipAngle) - 0.37) ** 2 *
      (39 + 35 * smoothstep(Math.abs(slipAngle), 0.48, 0.76));
    // Fourth can pull against sustained slip. Blend back to full scrub
    // when lifting or braking, keeping the downshift's initial bite.
    // A spinning rear axle can carry power through third on a quick 2–3–4
    // recovery. The benefit fades with wheelspin and never raises the gear cap.
    const transfer = this.gear === 3 ? this.rearSpin * .78 : 0;
    const powerLoad = (this.gear === 4 ? 1 : transfer) * gas * (1 - brake) * this.entryTorque;
    const traction = powerLoad * smoothstep(Math.abs(sample.curvature) * this.speed ** 2, 40, 56) * (1 - smoothstep(this.shiftWindow, 0, .13));
    // At small slip angles fourth can put more power down as the tyres align.
    // A sustained broadside still dissipates energy under power. Scale by
    // actual slip and speed so a brief kick and a held slide cost different amounts.
    const slipMagnitude = Math.abs(slipAngle);
    const hookup = powerLoad * (1 - smoothstep(slipMagnitude, .15, .43));
    // Let the clutch re-engage before applying the extra load at 32–41 degrees.
    const engaged = 1 - smoothstep(this.shiftCut, .03, .095);
    const broadside = powerLoad * bind * engaged * smoothstep(slipMagnitude, .555, .71)
      * 24 * smoothstep(this.speed, 59, 85);
    const resistance = 5.5 + 6 * smoothstep(slipMagnitude, .46, .72) * this.rearSpin;
    // An unrotated front end scrubs speed under heavy lock. A brake-tap
    // downshift (or automatic kickdown) lets the rear share the load.
    const plough = tightTurn * (1-this.entryTorque) * smoothstep(this.speed,58,74)
      * smoothstep(Math.abs(this.steerInput),.35,.95) * 10;
    // At street-circuit radii, a tyre pushed past its lateral limit also
    // loses forward speed. Brake before turning to keep v²/r below the limit.
    const streetScrub = track.harbour ? tightTurn * .45 *
      clamp(Math.abs(sample.curvature) * this.speed ** 2 - 87, 0, 85) : 0;
    const scrub = streetScrub + plough + broadside + slideDrag * (1 - .20 * traction) * (1 - .65 * hookup)
      + tyreDrag * (1 - .80 * traction) / (1 + powerLoad * tyreDrag / resistance);
    const beforeDrive = this.speed;
    const bend = smoothstep(Math.abs(sample.curvature), 0.0052, 0.009);
    if (autopilot) {
      if (this.totalDistance >= START_DISTANCE) this.speed = damp(this.speed, 64, 3, dt);
    } else {
      const coastDrag = (this.isDrifting ? 12 : 8.5) * Math.min(1, this.speed / 6);
      let coasting = this.speed - coastDrag * dt;
      const brakeForce = 38 - 25 * Math.max(0, moving - this.frontLoad);
      let braking = this.speed - lerp(brakeForce, 18, slideLoad) * dt;
      const gearMax = this.gearLimit;
      // Grip fades in the tight turns. A controlled slide keeps the engine on song.
      const cornerLoss = bend * 8.8 * (1 - trail);
      const cap = this.gear === 4 ? gearMax - cornerLoss + draftHeadroom(this.wake, this.gear) : gearMax;
      if (this.neutral) {
        // Rolling resistance and brakes still apply, with no engine braking or tow torque.
        this.speed = coasting;
      } else if (this.speed < cap) {
        const fade = this.pullingGear ? smoothstep(this.speed / gearMax * LIMIT, SHIFT_MAX, LIMIT) : 0;
        // Below the kickdown point a tall manual ratio bogs under load.
        // Keep some pull for recovery, matching normal torque by the time
        // an automatic would use this gear.
        const minimum = GEAR_MIN_SPEED[this.gear];
        const pull = this.speed < minimum && !this.recoveringGear
          ? lerp(LAUNCH_PULL[this.gear], 1, smoothstep(this.speed, .76 * minimum, minimum)) : 1;
        const drive = enginePull(this.speed, this.gear, this.transmission) * pull
          * (1 - .55 * fade) * (1 - .84 * smoothstep(this.torqueDip, 0, .12));
        // Rebuild traction after a hard wall strike, including under tow.
        const grip = recoveryGrip(this.wallScrub);
        this.speed = Math.min(cap, this.speed + (drive + draftPull(this.wake)) * grip * (1 - .53 * skid * (1 - hookup)) * dt);
      } else {
        // Wheelspin decouples the rear axle from engine braking. Lifting
        // couples it back up even when the downshift put us over redline.
        // Leave time to tap the brake after the downshift before the clutch bites.
        const blip = this.brakeWindow > 0 || this.isDrifting
          ? smoothstep(this.shiftWindow, 0, .13) : .83 * smoothstep(this.shiftWindow, .33, .4);
        // Even spinning tyres drag the engine when the gear is much too
        // short. A prompt shift up saves speed before the clutch bites.
        const overrun = smoothstep(this.speed / gearMax, 1.19, 1.70);
        const coupling = (1 - (0.98 - 0.09 * overrun) * trail) * (1 - 0.97 * gas * blip);
        this.speed = damp(this.speed, cap, this.gear === 4 ? 1.25 : 1.7 * coupling, dt);
        coasting = Math.min(coasting, this.speed);
        braking = Math.min(braking, coasting);
      }
      // Blend pedal travel continuously. Full brake still overrides full gas.
      this.speed = lerp(lerp(coasting, this.speed, gas), braking, brake) - scrub * dt;
    }
    this.speed = clamp(this.speed, 0, 98);

    // Transform steering and outward corner load into track-relative velocity.
    // Banking reduces the load. The ratio drops to zero at a standstill.
    const outward = -sample.curvature * this.speed ** 2 * 0.32 - Math.sin(sample.bank) * 8 * moving;
    // At speed the front tyres saturate under sustained cornering load.
    // Slowing down or transferring weight forward restores steering reserve.
    const load = Math.abs(sample.curvature) * this.speed ** 2;
    // At the limit, a tightening radius consumes the remaining front grip.
    const saturation = smoothstep(this.speed, 76, 82) * smoothstep(Math.abs(sample.curvature), .0056, .0076);
    const overload = smoothstep(load, 32, 46) * smoothstep(this.speed, 68, 84) * (1 + .38 * saturation);
    // As the rear hooks up, asking for full lock loads the fronts sooner.
    const frontDemand = .21 + .44 * smoothstep(Math.abs(this.steerInput), .64, 1);
    const push = autopilot ? 0 : overload * (1 - this.frontLoad) * (1 - smoothstep(trail, .035, frontDemand));
    this.frontSlip = damp(this.frontSlip, push, push > this.frontSlip ? 2.2 : 9, dt);
    const steering = this.steerInput * moving * 20.5;
    // Opening the steering into the run-off unloads the front tyres.
    // Limit the relief to the wheel input, so steering remains monotonic.
    const outside = Math.sign(outward);
    const opening = Math.max(0, steering * outside);
    const gripOutward = outward + outside * this.frontSlip * Math.max(0, 1.1 * Math.abs(outward) - opening / Math.max(1, this.frontSlip));
    // The rear contact patches take longer to settle than the steering
    // rack. A brief correction changes the line while preserving momentum.
    const turningIn = smoothstep(this.steerInput * this.slideDirection, -0.1, 0.85);
    const turnGrip = Math.min(1, this.speed / 82);
    const slideTurn = (steering * lerp(0.22, 0.58, turningIn) - Math.sin(this.driftAngle) * (17 - 4 * this.rearSpin)) * turnGrip;
    // When the driver opens the wheel the cornering load still pushes the car
    // outward. Keep this separate from the torque rotating the body.
    const carry = .52 * smoothstep(Math.abs(this.driftAngle), .08, .35) * (1 - smoothstep(Math.abs(this.steerInput), .04, .62));
    // A shallow slide can't support the full cornering load. Build lateral
    // pressure as the radius tightens, and bleed it off as the nose rotates in.
    // Use body angle so travelling outwards cannot create its own extra grip.
    const inwardYaw = outside * this.driftAngle;
    const bendDemand = smoothstep(load, 46, 55) * smoothstep(this.speed, 65, 81);
    const shallow = 1 - smoothstep(inwardYaw, .36, .61);
    const wash = (this.isDrifting ? outside : 0) * 7.1 * bendDemand * shallow * smoothstep(this.rearSlip, .25, .65);
    // At switchback radii, high entry speed can exceed the lateral force
    // even a fully rotated car can sustain. Load builds across the apex.
    const excess = outside * Math.max(0,load-94) * .76 * tightTurn;
    const desired = autopilot ? (3.5 * track.direction - this.lateral) * 3 :
      excess + lerp(steering + gripOutward, slideTurn + wash + outward * (carry + lerp(0.28, 0.65, turningIn)), trail);
    const correcting = steer * this.lateralVel < 0 && steer * this.steerInput > 0;
    const pullingAway = this.wallRecovery > 0 && steer * this.lateral < 0;
    const response = lerp(correcting || pullingAway ? 18 : 10.5, 5.2, trail);
    const approachVelocity = this.lateralVel;
    this.lateralVel = damp(this.lateralVel, desired, response, dt);
    this.lateral += this.lateralVel * dt;

    // Account for the rear quarter swinging out in a drift.
    const wallLimit = barrierLimit(track.wallAt(this.s), this.driftAngle);
    const edge = Math.abs(this.lateral);
    this.wallRecovery = Math.max(0, this.wallRecovery - dt);
    if (edge > wallLimit) {
      const side = Math.sign(this.lateral);
      if (!autopilot) track.roadside?.scrape(this.s,side,this.speed*this.direction);
      // A missed turn can take a straight-running car into the outside
      // wall even with the wheel centred. Exclude slides and traffic shoves.
      const missedTurn = track.harbour && side*sample.curvature < -.008 &&
        side*approachVelocity > .37*this.speed && side*this.lateralVel > .37*this.speed;
      const noseFirst = !autopilot && (side*this.steerInput > .25 || missedTurn) &&
        side*this.driftAngle <= .03 && Math.abs(this.driftAngle)<.24 &&
        !this.isDrifting && this.rearSlip<.25;
      const intensity = wallContact(this, wallLimit, this.lateralVel, approachVelocity, beforeDrive, noseFirst, dt, track.harbour);
      events.wallHitIntensity = intensity;
      this.lateralVel = intensity ? reboundVelocity(side, this.lateralVel) : 0;
      this.isDrifting = false;
      this.yawRate = this.shiftKick = this.rearSlip = 0;
      this.rotationImpulse = this.shiftCut = this.tailFloat = this.frontSlip = 0;
      this.entryTorque = this.rearSpin = 0;
      this.frontLoad = this.brakeWindow = this.shiftWindow = 0;
    }
    // Scraping a wall is slower than taking the corner. Do not pin the car at zero.
    if (edge > track.halfWidthAt(this.s)) shoulderDrag(this, dt);
    this.speed = Math.max(0, this.speed);

    // Shift thresholds decide when AT changes gear. Engine rpm follows the
    // selected ratio instead, with clutch slip near idle and a pegged dial.
    if(!this.neutral)this.rpm = clamp(this.speed / this.gearLimit, .16, 1);
    this.topSpeedMph = Math.max(this.topSpeedMph, this.speed * MPS_TO_MPH);

    // Inside lines cover less ground. Cap the gain and lose it on the shoulder.
    const line = autopilot ? 0 : pathGain(track,this.s,sample.curvature,this.lateral);
    if (autopilot && this.totalDistance < START_DISTANCE) {
      // Meet the countdown on its exact tick, without accumulating rounding error.
      const next = this.totalDistance + this.speed * dt;
      const distance = next >= START_DISTANCE - 1e-8 ? START_DISTANCE : next;
      this.wheelDistance = this.totalDistance = distance;
      this.s = track.wrapS(distance);
      this.syncTransform(track);
      return events;
    }
    return this.advance(track, this.direction * this.speed * (1 + line) * dt, events);
  }

  // Low-speed bicycle model. The rear axle follows the body, the front
  // axle follows the steered wheels. Integrate the centre of the wheelbase.
  private manoeuvre(dt:number, wheel:number, gas:number, brake:number, track:SpeedwayTrack, events:PhysicsEvents) {
    if (!this.maneuvering) {
      this.wheelLock = this.steerInput*this.direction;
      this.heading = this.bodyYaw;
      this.maneuvering = true;
      this.isDrafting = this.isDrifting = false;
      this.wake = this.rearSlip = this.rearSpin = this.yawRate = this.driftAngle = 0;
      this.brakeWindow = this.shiftWindow = this.shiftKick = this.rotationImpulse = 0;
      this.turnHold = this.frontLoad = this.frontSlip = this.tailFloat = this.shiftCut = 0;
    }
    this.wheelLock = damp(this.wheelLock,wheel,11,dt);
    const old = this.speed;
    const before = this.signedSpeed;
    const limit = this.reversing ? 10 : this.gearLimit;
    const drive = this.reversing ? 6 : Math.min(12,GEAR_ACCEL[this.gear]*(1.15-.55*old/limit));
    const acceleration = gas*drive - (1-gas)*Math.min(4,old*2);
    if (this.rollingBack !== this.reversing) {
      // Opposing torque takes out the existing motion in either direction.
      // Only throttle can drive through zero into the newly selected gear.
      const remaining = old - dt * lerp(4 + gas*drive,26,brake);
      if (remaining <= 0) this.rollingBack = this.reversing;
      this.speed = remaining > 0 ? remaining : Math.min(-remaining,dt*gas*drive*(1-brake));
    } else {
      this.speed = clamp(old + dt*lerp(acceleration,-26,brake),0,Math.min(limit,18));
    }
    if (this.transmission === 'AT' && this.reversing && gas <= .05 && this.speed < .12) {
      this.speed = 0;
      this.rollingBack = false;
    }
    // Limit cornering acceleration on tight circles, release it as the wheel unwinds.
    const curvature = Math.tan(this.wheelAngle)/2.85;
    const cornerSpeed = Math.sqrt(14/Math.max(.001,Math.abs(curvature)));
    if (this.speed > cornerSpeed) this.speed = Math.max(cornerSpeed,Math.min(old,this.speed)-dt*10);
    const distance = (before + this.signedSpeed)*.5*dt;
    const yaw = -distance*curvature;
    const mid = this.heading + yaw*.5;
    const dx = -distance*Math.sin(mid) - 1.425*yaw*Math.cos(mid);
    const road = track.sampleAt(this.s, true);
    const ds = (distance*Math.cos(mid) - 1.425*yaw*Math.sin(mid)) /
      Math.max(.6,1-road.curvature*this.lateral);
    const next = this.heading + yaw + road.curvature*ds;
    const bound = track.wallAt(this.s) - 1.15*Math.abs(Math.cos(next)) - 2.5*Math.abs(Math.sin(next));
    this.wallRecovery = Math.max(0,this.wallRecovery-dt);
    if (Math.abs(this.lateral+dx) > bound && Math.abs(this.lateral+dx) >= Math.abs(this.lateral) && distance !== 0) {
      if (old > 2 && !this.wallRecovery) events.wallHitIntensity = clamp(old/30,.12,.55);
      this.wallRecovery = .25;
      this.lateralVel = this.speed = 0;
      this.rpm = .16;
      return this.advance(track,0,events);
    }
    this.heading = Math.atan2(Math.sin(next),Math.cos(next));
    if (distance !== 0) this.lateral = clamp(this.lateral+dx,-bound,bound);
    this.lateralVel = dx/dt;
    this.steerInput = this.wheelLock*this.direction;
    if(!this.neutral)this.rpm = clamp(this.speed/limit,.16,1);
    // Blend back to the racing model only when travelling along the road.
    if (!this.reversing && this.speed > 13 && Math.abs(Math.sin(this.heading)) < .22) {
      this.driftAngle = Math.asin(Math.sin(this.heading));
      this.heading = this.direction < 0 ? Math.PI : 0;
      this.maneuvering = false;
    }
    return this.advance(track,ds,events,distance);
  }

  // A fast rear-quarter clip can finish a rotation already underway.
  public destabilize(side:number, closing:number) {
    if (this.isDrifting && !this.turning && !this.crash.active && this.speed > 48 &&
        closing > 25 && this.rearSlip > .75 && this.driftAngle * side > .42)
      this.beginSpin(-side*this.direction);
  }

  public impactSpin(side:number) {
    if (!this.spinning && !this.crash.active) this.beginSpin(-side*this.direction);
  }

  private beginSpin(wheel:number) {
    this.turnLatched = true;
    this.turnFrom = this.heading;
    this.initialSlip = this.driftAngle;
    this.turnSide = -Math.sign(wheel);
    this.spinning = true;
    this.turnTime = this.turnHold = 0;
    this.isDrafting = this.isDrifting = false;
    this.rearSpin = this.frontSlip = this.frontLoad = this.tailFloat = this.wake = 0;
    this.shiftKick = this.rotationImpulse = this.entryTorque = this.yawRate = 0;
    this.brakeWindow = this.shiftWindow = this.wallRecovery = this.shiftCut = 0;
  }

  private rotate(dt:number, track:SpeedwayTrack) {
    this.turnTime = Math.min(1, this.turnTime + dt / SPIN_SECONDS);
    const t = this.turnTime;
    const progress = t*t*(3-2*t);
    this.heading = this.turnFrom + this.turnSide * 2 * Math.PI * progress;
    this.driftAngle = this.initialSlip * (1-progress);
    this.rearSlip = Math.sin(Math.PI*t) * Math.min(1,this.speed/12);
    const swing = Math.sin(this.bodyYaw);
    const edge = track.wallAt(this.s) - 1.15 - 2.2*Math.abs(swing);
    this.lateralVel = damp(this.lateralVel,0,3,dt);
    this.lateral = clamp(this.lateral + this.lateralVel*dt,-edge,edge);
    if (t === 1) {
      this.heading = this.turnFrom;
      this.spinning = false;
      this.turnSide = this.steerInput = this.lateralVel = this.rearSlip = 0;
    }
  }

  // A spin already in progress must finish rotating after the flag.
  public settleAfterFinish(dt:number, track:SpeedwayTrack) {
    this.maneuvering = this.reversing = this.rollingBack = false;
    if (this.spinning) this.rotate(dt,track);
    else {
      this.heading = damp(Math.atan2(Math.sin(this.heading), Math.cos(this.heading)),0,5,dt);
      this.driftAngle = damp(this.driftAngle,0,6,dt);
      this.rearSlip = damp(this.rearSlip,0,6,dt);
    }
  }

  private advance(track:SpeedwayTrack, ds:number, events:PhysicsEvents, roll = this.direction*ds) {
    this.wheelDistance += roll;
    const previous = this.totalDistance;
    this.s = track.wrapS(this.s + ds);
    if(track.course?.hall){
      const hit=track.pillarHit(this.s,this.lateral,this.bodyYaw,ds);
      if(hit){
        const {push,direct}=hit;
        const side=Math.sign(push);
        const force=pillarContact(this,push,ds,direct);
        if(force){
          events.wallHitIntensity=force;
          events.pillarSide=-side;
          this.isDrifting=false;
          this.shiftKick=this.rearSlip=this.frontLoad=this.yawRate=0;
          this.brakeWindow=this.shiftWindow=this.rotationImpulse=0;
        }
        this.lateralVel=pillarRebound(side,this.lateralVel,this.speed);
      }
    }
    this.totalDistance += ds;
    // Unwrapped gates prevent double awards after backing across the stripe.
    const gates = track.course?.checkpoints;
    const target = gates ? (gates[this.checkpointsCleared] ?? Infinity) * track.totalLength : track.checkpointS;
    const checkpoint = (this.lap - 1) * track.totalLength + target;
    const finish = this.lap * track.totalLength;
    if (!this.checkpointPassed && previous < checkpoint && this.totalDistance >= checkpoint) {
      this.checkpointsCleared++;
      this.checkpointPassed = this.checkpointsCleared === (gates?.length ?? 1);
      events.checkpointReached = true;
    }
    if (this.checkpointPassed && previous < finish && this.totalDistance >= finish) {
      this.lap++;
      this.checkpointPassed = false;
      this.checkpointsCleared = 0;
      events.lapCompleted = true;
    }
    this.syncTransform(track);
    return events;
  }

  public syncTransform(track: SpeedwayTrack): void {
    const sample = track.sampleAt(this.s, this.roadFrame);
    this.worldPos.copy(sample.pos)
      .addScaledVector(sample.right, this.lateral)
      .addScaledVector(sample.up, 0.05);
    this.basis.makeBasis(sample.right, sample.up, this.back.copy(sample.tangent).negate());
    this.worldQuat.setFromRotationMatrix(this.basis);
    if (track.coast) track.alignVineyard(this.worldQuat,sample,this.lateral);
    this.worldQuat.multiply(this.yaw.setFromAxisAngle(UP, this.bodyYaw));
  }
}


// Distance travelled along the centreline for a given offset on a bend.
// Wider than the ordinary road, the cistern allows a larger difference
// in arc length. Apply the same radius correction to the entire grid.
export function pathGain(track:SpeedwayTrack,s:number,curvature:number,lateral:number){
  const width=track.halfWidthAt(s);
  if (track.harbour) {
    // The outside barrier is still the long way round. Only the inside
    // line loses its advantage as the wheels run up onto the kerb.
    const offset=curvature*lateral;
    const arc=clamp(offset*.8,-.18,.10);
    return offset<0 ? arc : arc*(1-smoothstep(Math.abs(lateral),width-1,width));
  }
  const base=lineGain(curvature,lateral,width);
  const hall=track.course?.hall;
  if(!hall)return base;
  const rows=hall.rows,x=s/(track.course.metresPerUnit??1);
  const start=rows[0][0],end=rows[rows.length-1][0];
  const weight=smoothstep(x,start-25,start)*(1-smoothstep(x,end,end+25));
  const arc=clamp(curvature*lateral*.85,-.1,.1)*(1-smoothstep(Math.abs(lateral),width-2,width));
  return base+(arc-base)*weight;
}
export function lineGain(curvature:number,lateral:number,halfWidth:number) {
  return clamp(curvature * lateral * .48,-.04,.04)
    * (1-smoothstep(Math.abs(lateral),halfWidth-2,halfWidth));
}
