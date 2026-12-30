import {stretchLap,LAP_TEMPO,lapExtraTime} from './lapTempo';
import championshipCall from '../voice/announcer/A28.mp3';
import championCall from '../voice/announcer/A29.mp3';
import gameOverCall from '../voice/announcer/A25.mp3';
import thanksCall from '../voice/announcer/A26.mp3';
import goodbyeCall from '../voice/announcer/A27.mp3';
import winnerCall from '../voice/announcer/A21.mp3';
import courseBestCall from '../voice/announcer/A22.mp3';
import lapBestCall from '../voice/announcer/A23.mp3';
import nameCall from '../voice/announcer/A24.mp3';
import checkpointCall from '../voice/announcer/A18.mp3';
import finalLapCall from '../voice/announcer/A19.mp3';
import timeUpCall from '../voice/announcer/A20.mp3';
import threeCall from '../voice/announcer/A14.mp3';
import twoCall from '../voice/announcer/A15.mp3';
import oneCall from '../voice/announcer/A16.mp3';
import goCall from '../voice/announcer/A17.mp3';
import automaticCall from '../voice/announcer/A11.mp3';
import manualCall from '../voice/announcer/A12.mp3';
import mirrorCall from '../voice/announcer/A13.mp3';
import titleCall from '../voice/announcer/A01.mp3';
import racingCall from '../voice/announcer/A02.mp3';
import arcadeCall from '../voice/announcer/A03.mp3';
import attackCall from '../voice/announcer/A04.mp3';
import parkCall from '../voice/announcer/A06.mp3';
import fortCall from '../voice/announcer/A07.mp3';
import ridgeCall from '../voice/announcer/A08.mp3';
import bayCall from '../voice/announcer/A09.mp3';
import harbourCall from '../voice/announcer/A10.mp3';
import practiceCall from '../voice/announcer/SectionPractice.mp3';

import type { RailSound, SpeedwayTrack } from './track';
import { rotorSample } from './bayFlight';
import { BayAmbience, baySamples } from './bayAudio';
import { SPIN_SECONDS } from './physics';
import { reports, reportLength } from './cannon';
import gatehouse from './gatehouse.mp3';
import finishLineUrl from './finish_line.mp3';
import voiceBank from './booth.mp3';
import { calls } from './calls';
import timeOverUrl from './time_over.mp3';
import oneMoreRun from './one_more_run.mp3';
import championshipTrack from './what_a_ride.mp3';
import victoryMusic from './victory_lane.mp3';
import menuMusic from './ready_to_roll.mp3';
import harbourMusic from './neon_empire.mp3';
import bayMusic from './depart_lance.mp3';
import raceMusic from './full_throttle.mp3';
import cairnMusic from './skybound.mp3';
import ridgeMusic from './burn_the_sky.mp3';

const courseMusic = new Map([
  ['bluewater', raceMusic],
  ['coast', bayMusic],
  ['harbour', harbourMusic],
  ['cairn', cairnMusic],
  ['redrock', ridgeMusic],
]);
interface DrivingInput {
  throttle: boolean;
  brake: boolean;
  gasAmount?: number;
  brakeAmount?: number;
  airborne?: boolean;
  rearSlip?: number;
  frontScrub?: number;
  slipAngle?: number;
  spinYaw?: number; // signed rotation relative to the direction of travel
  gear: number;
  overRev?: number;
  intakeRise?: number;
  shiftCue?: 'off' | 'soon' | 'ready' | 'late' | 'limit';
  draft: number;
  steering: number;
  curb: boolean;
  tunnel: number;
}

// Clean menu voice. Playback trims leave a little space around the consonants.
// [original MP3, start seconds, end seconds, relative level]
const menuLines={
  gameOver:[gameOverCall,.18,1.74,1],
  goodbye:[goodbyeCall,.09,1.61,1],
  automatic:[automaticCall,.12,1.19,.89],
  manual:[manualCall,.12,1.13,1],
  mirror:[mirrorCall,.07,1.45,.89],
  title:[titleCall,.075,1.54,1],
  racing:[racingCall,.025,1.43,.96],
  championship:[championshipCall,.06,1.99,1.01],
  arcade:[arcadeCall,.115,1.51,1],
  attack:[attackCall,.085,1.29,1],
  practice:[practiceCall,.075,1.76,1.27],
  'bluewater':[parkCall,.065,1.67,.79],
  cairn:[fortCall,.105,1.49,1],
  redrock:[ridgeCall,.19,1.93,.89],
  coast:[bayCall,.075,1.45,1],
  harbour:[harbourCall,.095,1.58,.89]
} as const;
export type MenuLine=keyof typeof menuLines;

// Seconds into each original take, playable duration and linear gain.
const raceCalls:Record<string,[string,number,number,number]>={
  count3:[threeCall,.265,.90,1.08],
  count2:[twoCall,.205,.84,1.2],
  count1:[oneCall,.205,.94,1.32],
  countGo:[goCall,.19,.78,1.05],
  'Checkpoint!':[checkpointCall,.18,1.06,1.28],
  'Final lap!':[finalLapCall,.105,1.18,1.1],
  'Time’s up!':[timeUpCall,.20,1.09,1],
  champion:[championCall,.06,1.78,1.07],
  victory:[winnerCall,.109,1.55,1],
  courseBest:[courseBestCall,.10,1.72,1.06],
  lapBest:[lapBestCall,.10,1.62,1.06],
  enterName:[nameCall,.11,1.24,1.08],
  thanks:[thanksCall,.12,1.38,1.17]
};

const TAU = Math.PI * 2;
const RATE = 24000;
const SPIN_GAIN = 10 ** (3 / 20); // +3 dB over the speed-dependent spin level
const clip = (x: number) => Math.max(0, Math.min(1, x));
const pitch = (semitones: number) => 2 ** (semitones / 12);
const hz = (note: number) => 440 * pitch(note - 69);

function gain(ctx: AudioContext, out: AudioNode, level: number) {
  const node = ctx.createGain();
  node.gain.value = level;
  node.connect(out);
  return node;
}

function pan(ctx: AudioContext, out: AudioNode, position: number) {
  const node = ctx.createStereoPanner();
  node.pan.value = position;
  node.connect(out);
  return node;
}

function noiseSource(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  };
}

function sample(ctx: AudioContext, seconds: number, signal: (t: number) => number) {
  const buf = ctx.createBuffer(1, Math.ceil(seconds * RATE), RATE);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = signal(i / RATE);
  return buf;
}

// One complete four-stroke cycle lasts 1/30 s at the sample's reference 3600 RPM.
// Keep each bank's uneven gaps. The other pipe bleeds into it a millisecond later.
function exhaust(ctx: AudioContext) {
  const random = noiseSource(18436572);
  const firing = [1, 8, 4, 3, 6, 5, 7, 2];
  const length = RATE * 1.2;
  const buf = ctx.createBuffer(2, length, RATE);
  const banks = [buf.getChannelData(0), buf.getChannelData(1)];
  for (let n = 0; n < length / 100; n++) {
    const bank = firing[n % 8] % 2;
    const start = n * 100 + Math.round(3 * random());
    const pressure = 0.87 + 0.21 * random();
    const resonance = TAU * (126 + 8 * random());
    for (let i = 0; i < 540; i++) {
      const t = i / RATE;
      const body = Math.sin(resonance * t) * Math.exp(-175 * t);
      const bark = (Math.sin(2570 * t) + 0.75 * random()) * Math.exp(-560 * t);
      const pulse = (body + 0.62 * bark) * pressure;
      const j = (start + i + length) % length;
      banks[bank][j] += pulse;
      banks[1 - bank][(j + 23) % length] += pulse * 0.4;
    }
  }
  for (const data of banks) {
    const dc = data.reduce((sum, x) => sum + x, 0) / length;
    for (let i = 0; i < length; i++) data[i] = Math.tanh(1.5 * (data[i] - dc));
  }
  return buf;
}

// One throttle stab for the transmission screen. Follow crank rotation so the
// low exhaust orders stay in tune with the uneven firing pulses in both banks.
function gearRev(ctx:AudioContext,pipe:AudioBuffer){
  const rev=ctx.createBuffer(2,RATE*.95,RATE);
  // Seconds, rpm, throttle, output envelope. Close the throttle before rpm falls.
  const curve=[
    [0,1550,.2,0],[.055,2090,.95,.91],[.15,3620,1,1],
    [.31,6100,1,1],[.39,6740,.86,.94],[.46,6360,.12,.75],
    [.65,4130,.04,.54],[.85,2450,0,.26],[.95,1670,0,0]
  ];
  for(let channel=0;channel<2;channel++){
    const bank=pipe.getChannelData(channel), out=rev.getChannelData(channel);
    let pos=0,low=0,air=0,segment=1;
    const noise=noiseSource(777+channel);
    for(let i=0;i<out.length;i++){
      const t=i/RATE;
      if(t>curve[segment][0])segment++;
      const a=curve[segment-1],b=curve[segment],u=(t-a[0])/(b[0]-a[0]);
      const rpm=a[1]+u*(b[1]-a[1]),gas=a[2]+u*(b[2]-a[2]),volume=a[3]+u*(b[3]-a[3]);
      pos+=rpm/3600;
      const j=Math.floor(pos),f=pos-j;
      const pulse=bank[j%bank.length]*(1-f)+bank[(j+1)%bank.length]*f;
      low+=(pulse-low)*(.19+.48*gas);
      air+=(noise()-air)*.28;
      const phase=TAU*pos/400;
      const body=.29*Math.sin(phase)+.22*Math.sin(2*phase+.4)+.12*Math.sin(4*phase);
      out[i]=volume*.425*Math.tanh(1.75*(low+body+.24*air*gas));
    }
  }
  return rev;
}

// Build small reusable one-shots on unlock. All instruments and effects are local PCM.
function wreckSound(ctx:AudioContext) {
  const noise = noiseSource(418);
  const {sin,exp,tanh} = Math;
  let low=0, mid=0;
  const folds = [0,.027,.064,.116,.192,.286,.41];
  return sample(ctx,.82,t=>{
    const x=noise();
    low += .056*(x-low);
    mid += .35*(x-mid);
    const body = sin(TAU*(62*t+1.67*(1-exp(-56*t)))) + .44*sin(TAU*123*t);
    let pressure = 0;
    for (const at of folds) if(t>=at) pressure += exp(-37*(t-at)-4.8*at);
    const crunch = 2.6*low + .97*(mid-low) + .29*(x-mid);
    const steel = .19*sin(TAU*337*t)+.11*sin(TAU*719*t)+.068*sin(TAU*1477*t);
    return tanh(body*.85*exp(-9*t)+crunch*(pressure*1.68+.68*exp(-5*t))+
      steel*(pressure+.66*exp(-6*t)));
  });
}

// A spinning car crosses the direction of travel twice. Excite four
// rubber resonances with independent tread noise as each axle loads up.
function spinTyres(ctx: AudioContext) {
  const noise = noiseSource(41460);
  function resonance(radius: number) {
    let last = 0, prev = 0;
    const drive = Math.sqrt(1 - radius * radius);
    return (frequency: number) => {
      const phase = TAU * frequency / RATE;
      const next = 2 * radius * Math.cos(phase) * last - radius * radius * prev
        + drive * Math.sin(phase) * noise();
      prev = last;
      last = next;
      return next;
    };
  }
  const tread = resonance(.935), front = resonance(.986), rear = resonance(.995);
  const edge = resonance(.982);
  let roughness = 0;
  return sample(ctx, SPIN_SECONDS, t => {
    const u = t / SPIN_SECONDS;
    const yaw = TAU * u*u*(3 - 2*u);
    const load = Math.abs(Math.sin(yaw));
    const bite = Math.exp(-17*t);
    const catchGrip = Math.exp(-(((u-.91)/.043)**2));
    roughness += .017 * (noise() - roughness);
    const chatter = 1 + .13*Math.sin(119*t + 3*Math.sin(31*t)) + roughness;
    const pitch = 1210 - 475*u + 270*load + 420*bite + 360*roughness;
    const howl = rear(pitch) + .75*front(pitch*1.23 + 39*Math.sin(53*t));
    const drag = tread(490 - 245*u + 90*load);
    const shriek = edge(2030 + 230*load - 460*u + 98*Math.sin(63*t));
    const rasp = .45*drag + (.07 + .18*bite + .14*catchGrip)*noise()
      + (.15 + .24*load + .5*bite)*shriek;
    const envelope = clip(t/.009) * clip((1-u)/.095);
    return envelope * Math.tanh(chatter * ((.31 + .57*load + .62*bite)*howl
      + (1 + .7*catchGrip)*rasp));
  });
}

function shiftLatch(ctx:AudioContext,hiss:()=>number){
  const {sin,exp,tanh}=Math;
  // The selector catches first. A heavier strike excites the hollow casing,
  // with a faint rebound and two closely spaced, decaying steel resonances.
  return sample(ctx, .26, t => {
    const noise = t < .13 ? hiss() : 0;
    const click = (.22*sin(TAU*1510*t) + .14*sin(TAU*2680*t) + .21*noise)*exp(-154*t);
    const u = t - .036;
    if (u < 0) return click;
    const body = .68*sin(TAU*(161*u + .34*(1-exp(-128*u))))*exp(-42*u)
      + .45*sin(TAU*337*u)*exp(-29*u);
    const steel = (.21*sin(TAU*769*u) + .13*sin(TAU*786*u))*exp(-21*u)
      + .19*sin(TAU*1347*u)*exp(-34*u) + .11*sin(TAU*2473*u)*exp(-56*u);
    const v = Math.max(0, u - .019);
    const rebound = (.18*sin(TAU*473*v) + .12*sin(TAU*1637*v))*exp(-87*v);
    // Short low-end weight on engagement, with a partial for smaller speakers.
    const phase = TAU * (92*u + .24*(1 - exp(-95*u)));
    const weight = (.46*sin(phase) + .13*sin(2*phase)) * (1 - exp(-600*u)) * exp(-32*u);
    return click + weight + tanh(body + steel + rebound + .31*noise*exp(-216*u));
  });
}

function makeSounds(ctx: AudioContext) {
  const rand = noiseSource(777);
  let prev = 0;
  function hiss() {
    const next = rand();
    const high = next - prev;
    prev = next;
    return high;
  }
  const { sin, exp } = Math;
  const kick = (t: number) => sin(TAU * (53 * t + 1.52 * (1 - exp(-98 * t))));
  const key = (note: number, t: number) => TAU * hz(note) * t;
  return {
    pipe: exhaust(ctx),
    spin: spinTyres(ctx),
    air: sample(ctx, 2.4, rand),
    strip: sample(ctx, 0.8, t => {
      const dt = t % 0.05;
      return (0.68 * sin(673 * dt) + 0.3 * rand()) * exp(-134 * dt);
    }),
    whine: sample(ctx, 0.1, t => sin(TAU * t * 600) * 0.72 + sin(TAU * t * 1200) * 0.18),
    // Staggered panel buckles over a falling chassis resonance. Use a
    // separate noise stream so other engine and menu samples stay identical.
    wreck: wreckSound(ctx),
    shiftLatch: shiftLatch(ctx,hiss),
    thud: sample(ctx, 0.41, t =>
      0.8 * kick(t) * exp(-14 * t) + rand() * 0.47 * exp(-52 * t)
      + (sin(1180 * t) + sin(2726 * t)) * 0.15 * exp(-28 * t)),
    scrape: sample(ctx, 0.52, t =>
      (rand() * 0.54 + 0.09 * sin(8217 * t) + 0.08 * sin(14523 * t)) *
      (0.8 + 0.26 * sin(t * 125)) * exp(-9 * t)),
    bell: sample(ctx, 1, t => {
      const p = key(74, t);
      return (sin(p) * 0.72 + 0.18 * sin(2 * p) + 0.1 * sin(3.01 * p)) * exp(-4.4 * t);
    }),
    crash: sample(ctx, 1.8, t => (hiss() * 0.36 + rand() * 0.22) * exp(-2.9 * t)),
  };
}

type Sounds = ReturnType<typeof makeSounds>;

function play(out: AudioNode, buffer: AudioBuffer, at: number, level: number, rate = 1,
              duration = buffer.duration / rate, bend = 0, offset = 0) {
  const ctx = out.context;
  const src = ctx.createBufferSource();
  const env = ctx.createGain();
  const end = at + Math.min(duration, (buffer.duration - offset) / rate);
  src.buffer = buffer;
  src.playbackRate.setValueAtTime(rate * pitch(bend), at);
  if (bend) src.playbackRate.exponentialRampToValueAtTime(rate, at + 0.062);
  env.gain.setValueAtTime(0, at);
  env.gain.linearRampToValueAtTime(level, at + 0.003);
  env.gain.setValueAtTime(level, end - Math.min(0.065, duration * 0.52));
  env.gain.exponentialRampToValueAtTime(0.0001, end);
  src.connect(env).connect(out);
  src.start(at, offset);
  src.stop(end);
  return src;
}

const seatPan=.38;
function layer(ctx: AudioContext, out: AudioNode, buffer: AudioBuffer,
               type: BiquadFilterType, frequency: number, q = 0.7, offset = 0) {
  const src = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const volume = gain(ctx, out, 0);
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  src.buffer = buffer;
  src.loop = true;
  src.connect(filter).connect(volume);
  src.start(0, offset);
  const update = (level: number, rate: number, cutoff: number, response = 0.045) => {
    const t = ctx.currentTime;
    volume.gain.setTargetAtTime(level, t, response);
    src.playbackRate.setTargetAtTime(rate, t, response);
    filter.frequency.setTargetAtTime(cutoff, t, response);
  };
  return Object.assign(update,{stop:()=>src.stop(ctx.currentTime+.2)});
}

class Motor {
  private readonly intakeHarmonic: ReturnType<typeof layer>;
  private readonly out;
  private seatOutput?:ChannelMergerNode;
  setSeat(seat:0|1|undefined){
    this.out.disconnect();
    this.seatOutput?.disconnect();
    this.seatOutput=undefined;
    if(seat===undefined){
      this.out.connect(this.master);
      return;
    }
    // Keep a quieter copy on the opposite speaker, even with mono engine
    // loops and wide stereo tyre effects feeding the same output.
    const merge=this.seatOutput=this.ctx.createChannelMerger(2);
    for(const side of [0,1]){
      const level=this.ctx.createGain();
      level.gain.value=side===seat ? .84 : .48;
      this.out.connect(level).connect(merge,0,side);
    }
    merge.connect(this.master);
  }
  readonly power:GainNode;
  readonly surfaces:GainNode;
  private readonly engine;
  private readonly induction;
  private readonly gearbox;
  private readonly wake;
  private readonly wind;
  private readonly ground: GainNode;
  private readonly road;
  private readonly grit;
  private readonly frontTyres;
  private readonly scrub;
  private readonly screech;
  private readonly tyreL;
  private readonly tyreR;
  private readonly spinPan: StereoPannerNode;
  private spinSource?: AudioBufferSourceNode;

  private updateSpin(yaw: number | undefined, speed: number) {
    if (yaw === undefined) {
      this.spinSource?.stop();
      this.spinSource = undefined;
      return;
    }
    const t = this.ctx.currentTime;
    if (!this.spinSource) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.sounds.spin;
      src.connect(gain(this.ctx, this.spinPan, (.17 + .12*speed) * SPIN_GAIN));
      src.start(t);
      this.spinSource = src;
    }
    this.spinPan.pan.setTargetAtTime(-.62*Math.sin(yaw), t, .025);
  }
  private gear = 0;
  private shiftAt = -10;
  private cleanShift = false;

  // Consume the gear change on the physics tick so the next render frame
  // doesn't add the ordinary gear thud over the selector and casing.
  engage(gear: number) {
    this.gear = gear;
    this.shiftAt = this.ctx.currentTime;
    this.cleanShift = true;
    this.downshift = false;
    const ratio = gear === 2 ? 1.045 : gear === 4 ? .95 : 1;
    play(this.power, this.sounds.shiftLatch, this.shiftAt, .43, ratio);
  }
  cairn = false;
  private downshift = false;
  private lastThrottle = false;
  private lastPop = -10;

  constructor(private ctx: AudioContext, private master: AudioNode, private sounds: Sounds) {
    this.out = gain(ctx, master, 0);
    this.power=gain(ctx,this.out,1);
    this.surfaces=gain(ctx,this.out,1);
    this.ground = gain(ctx, this.surfaces, 1);
    this.spinPan = pan(ctx, this.ground, 0);
    // Lift the exhaust and intake together by 3 dB, keeping tyre and shift
    // transients independent of the motor level.
    const motorBus = gain(ctx, this.power, 10 ** (3 / 20));
    this.engine = layer(ctx, motorBus, sounds.pipe, 'lowpass', 1100);
    this.induction = layer(ctx, motorBus, sounds.air, 'bandpass', 700, 1.7);
    this.intakeHarmonic = layer(ctx, motorBus, sounds.whine, 'lowpass', 1700);
    this.gearbox = layer(ctx, this.power, sounds.whine, 'lowpass', 2100);
    this.wake = layer(ctx, pan(ctx, this.power, -0.42), sounds.pipe, 'lowpass', 1300, 0.7, 0.2);
    this.wind = layer(ctx, this.surfaces, sounds.air, 'lowpass', 2300, 0.6, 0.35);
    this.road = layer(ctx, this.ground, sounds.air, 'bandpass', 260, 1.6, 0.68);
    this.grit = layer(ctx, this.ground, sounds.strip, 'lowpass', 1200);
    this.frontTyres = layer(ctx, this.ground, sounds.air, 'bandpass', 430, 4, 1.5);
    this.scrub = layer(ctx, this.ground, sounds.air, 'bandpass', 480, 1.6, 2.1);
    this.screech = layer(ctx, this.ground, sounds.air, 'bandpass', 1950, 22, .39);
    this.tyreL = layer(ctx, pan(ctx, this.ground, -0.63), sounds.air, 'bandpass', 1050, 14, 1.1);
    this.tyreR = layer(ctx, pan(ctx, this.ground, 0.63), sounds.air, 'bandpass', 1230, 17, 1.79);
  }

  dispose(){
    this.update(0,0,0,false);
    for(const source of [this.engine,this.induction,this.intakeHarmonic,this.gearbox,this.wake,
      this.wind,this.road,this.grit,this.frontTyres,this.scrub,this.screech,this.tyreL,this.tyreR])source.stop();
  }

  update(rpm: number, speedMph: number, drift: number, active: boolean, input?: DrivingInput) {
    const t = this.ctx.currentTime;
    this.out.gain.setTargetAtTime(active ? 1 : 0, t, 0.043);
    const speed = clip(speedMph / 211);
    // Fade contact sounds together while the engine and wind continue in flight.
    this.ground.gain.setTargetAtTime(input?.airborne ? 0 : 1, t, .015);
    this.updateSpin(active ? input?.spinYaw : undefined, speed);
    if (!active) {
      this.gear = 0;
      this.cleanShift = false;
      this.shiftAt = -10;
      this.lastThrottle = false;
      return;
    }
    const brake = clip(input?.brakeAmount ?? (input?.brake ? 1 : 0));
    const gas = clip(input?.gasAmount ?? (input?.throttle ? 1 : 0)) * (1 - brake);
    const throttle = gas > 0.1;
    const draft = clip(input?.draft ?? 0) * speed;
    const wheel = input?.steering ?? 0;
    const tyreAngle = input?.slipAngle ?? drift;
    const yaw = clip(Math.abs(tyreAngle) / .54) * clip((input?.rearSlip ?? 1) * 4);
    const slide = 0.55 * yaw + 0.45 * clip(input?.rearSlip ?? yaw);
    // Body yaw is positive to the left, steering positive to the right.
    const counter = clip(drift * wheel * 4);
    if (input && this.gear && input.gear !== this.gear && t - this.shiftAt > 0.055) {
      this.shiftAt = t;
      this.cleanShift = false;
      this.downshift = input.gear < this.gear;
      play(this.power, this.sounds.thud, t, 0.19, this.downshift ? 1.36 : 1.66, 0.12);
    } else if (this.lastThrottle && !throttle && rpm > 0.7 && t - this.lastPop > 0.64) {
      this.lastPop = t;
      play(this.power, this.sounds.thud, t + 0.05, 0.12, 2.4, 0.07);
    }
    this.lastThrottle = throttle;
    this.gear = input?.gear ?? 0;

    // The exhaust loop represents 3600 rpm. The dial tops out at 9000.
    const revs = clip((rpm - 0.2) / 0.8);
    const flutter = 0.008 * Math.sin(t * 21) + 0.004 * Math.sin(t * 47.7);
    const blip = this.downshift ? 0.13 * Math.exp((this.shiftAt - t) / 0.085) : 0;
    const wheelspin = gas * slide * (1 - counter);
    const rate = 2.5 * Math.max(.16, rpm) + flutter
      + (blip + .15 * wheelspin) * (1 - .8 * revs);
    const elapsed = t - this.shiftAt;
    // A clean shift brings the engine back on load as the latch seats.
    const clean = this.cleanShift && elapsed < .12;
    const cut = clean ? clip((elapsed - .036) / .052) : clip((elapsed - .045) / .084);
    const load = (input ? 0.08 + 0.92 * gas : 0.43) * cut;
    // A pinned tach hides the difference between a mild overrun and a very
    // short gear at rolling speed. Cut the exhaust in pulses under power.
    const strain = Math.tanh((input?.overRev ?? 0) * 1.05);
    const pulse = clip(.5 + 1.25 * Math.sin(t * 48 + .35 * Math.sin(t * 9)));
    const chop = strain * pulse * (.14 + .55 * gas);
    // Eighth engine order rises out of the exhaust before the shift window.
    // It follows crank speed and throttle, and drops away on the upshift.
    const rise = (input?.intakeRise ?? 0) * load;
    const limiting = input?.shiftCue === 'limit' && throttle;
    const limiter = limiting ? 1 - .76 * pulse : revs > .98 && throttle ? .89 + .11 * Math.sin(t * 48) : 1;
    const engineRate = rate * (1 + .32 * strain + .16 * blip * strain - .052 * chop);
    const response = limiting ? .006 : clean ? .011 : strain > 0 ? .012 : .028;
    this.intakeHarmonic(.092 * rise * limiter, rate * .8, 1750, .009);
    this.engine((.126 + .119 * load + revs * .023 + .057 * rise) * limiter * (1 + .27 * strain) * (1 - chop), engineRate,
      (490 + 850 * revs + 1760 * load + 1350 * strain + 1750 * rise) * (1 - .68 * chop), response);
    this.induction((.047 + .14 * load) * revs * (1 - .65 * chop),
      .85 + revs * .24 + strain * .14, 340 + 490 * engineRate);
    // Transmission whine remains on lift-off while intake noise falls away.
    this.gearbox(speed * (.013 + .007 * load + .011 * strain),
      .31 + 1.26 * speed + .46 * rpm + .22 * strain, 2000);
    this.wake(0.085 * draft, 0.52 + speed * 1.38 + 0.025 * Math.sin(t * 8.5), 1650);
    this.wind(speed * speed * (0.15 - draft * 0.062), 0.9 + speed * 0.24, 1100 + speed * 1390);
    this.road(0.22 * speed, 0.76 + 0.53 * speed, 146 + speed * 269);
    this.grit(input?.curb ? 0.31 * speed : 0, 0.6 + 1.77 * speed, 2100, 0.022);

    // A wide, low scrub starts before breakaway and outlasts the higher squeal.
    // Opposite lock unloads the outside rear as the car straightens.
    const moving = clip(speed * 2.6) * (input?.spinYaw === undefined ? 1 : .25);
    // The front tyres groan under load before the car washes wide.
    const push = clip(input?.frontScrub ?? 0);
    const tyreFlutter = 1 + .22 * Math.sin(78 * t) + .09 * Math.sin(104 * t);
    this.frontTyres(.35 * moving * push * tyreFlutter, .73 + .45 * speed,
      310 + 125 * speed + 145 * push + 18 * Math.sin(48 * t), .016);
    const scrub = clip(.24 * push + 0.32 * brake + 0.26 * Math.abs(wheel) * speed + 0.85 * slide);
    this.scrub(0.22 * scrub * moving, 0.8 + speed * 0.39, 290 + 220 * speed + 170 * slide + 235 * push, 0.065);
    const slip = slide * (1 - 0.52 * counter) + (1 - slide) * (0.23 * brake + 0.07 * scrub + .05 * push);
    // Rear slip brings out a second, higher tyre resonance. Let it ease
    // first on opposite lock while the lower scrub continues through regrip.
    const loadRear = slide * (1 - .52 * counter);
    const edge = clip((loadRear - .16) / .58);
    const squeal = (slip + .76 * loadRear) * moving * (1 + 0.09 * Math.sin(37 * t) + 0.06 * Math.sin(63 * t));
    const outside = 0.21 * Math.tanh(tyreAngle * 10) * slip;
    const pitchL = 610 + 295 * speed + 310 * slip + 51 * Math.sin(25 * t) + 27 * Math.sin(67 * t);
    this.screech((this.cairn ? .51 : .68) * edge * loadRear * moving * (1 + .14 * Math.sin(49 * t)), 1.09,
      1260 + 360 * speed + 490 * loadRear + 83 * Math.sin(31 * t) + 45 * Math.sin(73 * t), .016);
    const rear = this.cairn ? squeal * (1 - .13 * edge) : squeal;
    this.tyreL((0.77 - outside) * rear, 1, pitchL, 0.029);
    this.tyreR((0.75 + outside) * rear, 0.91, pitchL * 1.17 + 52 * Math.sin(37 * t), 0.032);
  }
}

function musicLimiter(ctx: BaseAudioContext) {
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -9;
  limiter.knee.value = 6;
  limiter.ratio.value = 9;
  limiter.attack.value = 0.004;
  limiter.release.value = 0.16;
  return limiter;
}

// Short, diffuse stadium reflections. One fixed send per context, no feedback.
// The dry path stays at unity and radio speech never enters the reverb.
function announcerBus(ctx:AudioContext,out:GainNode){
  const direct=gain(ctx,out,1);
  const room=ctx.createConvolver();
  room.normalize=false;
  const impulse=ctx.createBuffer(2,Math.ceil(ctx.sampleRate*.34),ctx.sampleRate);
  let seed=42;
  for(let channel=0;channel<2;channel++){
    const samples=impulse.getChannelData(channel);
    for(let i=Math.ceil(.024*ctx.sampleRate);i<samples.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      samples[i]=(seed/2147483648-1)*Math.exp(-17*(i/ctx.sampleRate-.024))*Math.sqrt(102/ctx.sampleRate);
    }
  }
  room.buffer=impulse;
  const damp=ctx.createBiquadFilter();
  damp.type='lowpass';damp.frequency.value=4800;
  direct.connect(damp).connect(room).connect(gain(ctx,out,.13));
  return direct;
}

function createMixer(ctx: AudioContext, muted: boolean) {
  const limiter=musicLimiter(ctx);
  // Post-compressor trim reserves headroom without driving the compressor harder.
  const output = gain(ctx, ctx.destination, 1);
  limiter.connect(output);
  const master = gain(ctx, limiter, muted ? 0 : 0.87);
  const bed = gain(ctx, master, 1);
  const music = gain(ctx, bed, 1);
  // Commentary, impact ducking and the finish fade have independent envelopes.
  const commentary = gain(ctx, music, 1);
  // These user levels survive race resets and sit outside the ducking envelopes.
  const effectsLevel=gain(ctx,master,1);
  const effects = gain(ctx, effectsLevel, 1);
  const sounds = makeSounds(ctx);
  // Close, centred pit radio. The crowd and engine keep the track acoustics.
  const pa = ctx.createBiquadFilter();
  const voiceLevel=gain(ctx,pa,1);
  const announcer=announcerBus(ctx,master);
  pa.type='highpass';
  pa.frequency.value=385;
  const presence=ctx.createBiquadFilter();
  presence.type='peaking';
  presence.frequency.value=1950;
  presence.Q.value=.85;
  presence.gain.value=3;
  const horn=ctx.createBiquadFilter();
  horn.frequency.value=3300;
  horn.Q.value=.65;
  const radio=ctx.createDynamicsCompressor();
  radio.threshold.value=-18;
  radio.ratio.value=3;
  radio.attack.value=.003;
  radio.release.value=.09;
  pa.connect(presence).connect(horn).connect(radio).connect(gain(ctx,master,1.22));
  // Two uncorrelated banks of crowd noise, with a vowel-like midrange
  // and independent swells on either side of the straight.
  const terraces = gain(ctx,effectsLevel,0);
  const cheer = gain(ctx,terraces,1);
  for(const side of [-1,1]){
    const random=noiseSource(side===1?1711:83);
    let low=0,body=0;
    const bed=sample(ctx,side===1?3.83:4.57,t=>{
      low+=.05*(body-low);
      body+=.47*(random()-body);
      return (body-low)*(.78+.16*Math.sin(6*t)+.06*Math.sin(17*t));
    });
    const crowd=ctx.createBufferSource();
    crowd.buffer=bed;
    crowd.loop=true;
    const bank=pan(ctx,cheer,side*.78);
    for(const [f,q,level] of [[510,2,.66],[910,2.8,.46],[1480,3.2,.26],[2700,1.6,.17]]){
      const band=ctx.createBiquadFilter();
      band.type='bandpass';band.frequency.value=f+side*29;band.Q.value=q;
      crowd.connect(band).connect(gain(ctx,bank,level));
    }
    crowd.start();
  }
  const dry = gain(ctx, master, 1);
  const tunnel = gain(ctx, master, 0);
  for (const side of [-1, 1]) {
    const echo = ctx.createDelay(.1);
    echo.delayTime.value = side < 0 ? .037 : .064;
    const filter = ctx.createBiquadFilter();
    filter.frequency.value = 2200;
    // The headset stays dry even inside tunnels.
    dry.connect(echo).connect(filter).connect(pan(ctx, tunnel, side * .77));
  }
  // Keep voice and salute envelopes independent of impacts and finish fades.
  const vehicle = gain(ctx,dry,1);
  const soundtrack = gain(ctx,commentary,1);
  const motor = new Motor(ctx, vehicle, sounds);
  return { ctx, output, vehicle, soundtrack, master, bed, music, commentary, effects, effectsLevel, sounds, motor, dry, tunnel, pa:voiceLevel, announcer, horn, terraces, cheer };
}

// Only Redrock needs these buffers. Generate once per context and keep
// the random stream independent of the engine, tyres and crash samples.
function ridgeSamples(ctx:AudioContext) {
  const noise=noiseSource(4126);
  const {sin,exp}=Math;
  let bass=0,spray=0;
  const falls=sample(ctx,3,t=>{
    const n=noise();
    bass+=.024*(n-bass);
    spray+=.48*(n-spray);
    const swell=1+.14*sin(TAU*t)+.08*sin(TAU*t*7/3);
    return Math.tanh(2.65*bass+.48*spray)*swell*.76;
  });
  // Two axles per bogie. Each strike excites the rail at several
  // inharmonic frequencies, with a little hiss from the wheel flange.
  const wheels=sample(ctx,1.2,t=>{
    const phase=t%.3;
    const u=phase<.056?phase:phase-.056;
    const hit=(phase<.056?.83:.62)*Math.min(1,u*1800);
    return Math.tanh(hit*((.58*sin(TAU*148*u)+.46*noise())*exp(-54*u)
      +(.32*sin(TAU*763*u)+.18*sin(TAU*1286*u))*exp(-32*u))
      +.052*noise()+.033*sin(TAU*975*t+.55*sin(TAU*5*t)));
  });
  const joint=sample(ctx,.19,t=>Math.tanh(Math.min(1,t*1500)*(
    (.54*sin(TAU*94*t)+.29*sin(TAU*231*t))*exp(-34*t)
    +.37*noise()*exp(-118*t)+.11*sin(TAU*492*t)*exp(-22*t))));
  return {falls,wheels,joint};
}

// The bridge and the train use authored scene coordinates. The car's
// wheelbase and speed are in metres, even on the shortened circuit.
const deckJoints=[[1850,2110,20],[2870,3160,58]] as const;
class RidgeAmbience {
  private readonly loops:AudioBufferSourceNode[]=[];
  private readonly water;
  private readonly diesel;
  private readonly wheels;
  private readonly rail;
  private readonly reflection;
  private lastS?:number;
  private cabDistance=0;
  private cabTime=-1;
  constructor(private mix:ReturnType<typeof createMixer>,private buffers:ReturnType<typeof ridgeSamples>,
              private direction:number) {
    const {ctx,effects,sounds,dry,tunnel}=mix;
    const loop=(out:AudioNode,buffer:AudioBuffer,cutoff:number)=>{
      const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
      const level=gain(ctx,out,0);
      filter.frequency.value=cutoff;
      src.buffer=buffer;src.loop=true;
      src.connect(filter).connect(level);src.start();
      this.loops.push(src);
      let previous=0;
      return (volume:number,rate:number)=>{
        if(volume===0&&previous===0)return;
        level.gain.setTargetAtTime(volume,ctx.currentTime,.075);
        if(volume)src.playbackRate.setTargetAtTime(rate,ctx.currentTime,.07);
        previous=volume;
      };
    };
    this.water=loop(pan(ctx,effects,direction*.58),buffers.falls,4100);
    this.rail=pan(ctx,effects,direction*.75);
    this.diesel=loop(this.rail,sounds.pipe,390);
    this.wheels=loop(this.rail,buffers.wheels,2850);
    // A darker, later return behind the existing two tunnel taps.
    // Feed only the vehicle into it, leaving the booth and music dry.
    this.reflection=ctx.createDelay(.2);
    this.reflection.delayTime.value=.118;
    const wall=ctx.createBiquadFilter();
    wall.frequency.value=1350;
    dry.connect(this.reflection).connect(wall).connect(gain(ctx,tunnel,.54));
  }
  update(s:number,speed:number,x:number,z:number,train?:RailSound) {
    const {ctx,effects}=this.mix;
    const spill=clip((s-1080)/85)*clip((1360-s)/55);
    this.water(.215*spill,1);
    const prev=this.lastS;
    this.lastS=s;
    if(prev!==undefined && speed>6 && Math.abs(s-prev)<18){
      // Trigger at the actual truss bays and overpass expansion joints.
      for(const [start,end,step] of deckJoints){
        const joint=start+Math.ceil((Math.min(prev,s)-start)/step)*step;
        if(joint<start||joint>end||joint>=Math.max(prev,s))continue;
        const level=(start===1850?.18:.13)*clip(speed/75);
        play(effects,this.buffers.joint,ctx.currentTime,level,1);
        play(effects,this.buffers.joint,ctx.currentTime+2.9/speed,level*.74,.86);
      }
    }
    if(!train || s<1580 || s>2290){
      this.cabTime=-1;
      this.diesel(0,1);this.wheels(0,1);return;
    }
    const fromCab=Math.hypot(x-train.x,z-train.z);
    const nearest=Math.max(train.minX,Math.min(train.maxX,x));
    const distance=Math.hypot(x-nearest,z-train.z);
    const fade=clip((2290-s)/90);
    const body=clip((185-distance)/150)*fade;
    const head=clip((175-fromCab)/145)*train.exposure*fade;
    const rate=clip(train.speed/82);
    // The oncoming cab drops in pitch as it passes. A train pacing
    // the player has almost no radial speed and keeps a steady note.
    const dt=ctx.currentTime-this.cabTime;
    const closing=dt>0&&dt<.15 ? (this.cabDistance-fromCab)/dt : 0;
    this.cabDistance=fromCab;
    this.cabTime=ctx.currentTime;
    this.diesel(.38*head,(.245+.095*rate)*(1+.16*Math.tanh(closing/110)));
    this.wheels(.28*body,.54+.64*rate);
    if(body) this.rail.pan.setTargetAtTime(this.direction*(.36+.47*body),ctx.currentTime,.06);
  }
  stop(){
    this.mix.dry.disconnect(this.reflection);
    for(const src of this.loops)src.stop(this.mix.ctx.currentTime+.07);
  }
}

const FINISH_RADIO_DELAY = 1.1;
const MUSIC_LEVEL = .56;
const CAIRN_OUTPUT = .85;
// Integrated loudness of the music alone, including the Web Audio compressor.
// Keep each song's internal dynamics and the existing mix underneath speech.
const BLUEWATER_MUSIC_TRIM = 10 ** (3 / 20);
const CAIRN_MUSIC_TRIM = 10 ** (4.8 / 20);
const RIDGE_MUSIC_TRIM = 10 ** (3.5 / 20);
const BAY_MUSIC_TRIM = 10 ** (3.85 / 20);
const HARBOUR_MUSIC_TRIM = 10 ** (2.7 / 20);
const MENU_LEVEL=.75;
const COURSE_MENU_LEVELS:Record<string,number>={
  'bluewater':.688,cairn:.72,redrock:.729,coast:.758,harbour:.663,
};
export type Channel='master'|'music'|'engine'|'effects'|'voice';
function savedGain(name:string){
  try{
    const raw=localStorage.getItem('rollingstart.'+name+'Level');
    const n=Number(raw);
    if(raw?.trim()&&Number.isFinite(n)&&n>=0&&n<=1)return n;
  }catch{}
  return 1;
}
type SpeechChannel = 'announcer' | 'radio';
interface Speech {
  timer: number;
  result: boolean;
  pending?: string;
  record?: 'courseBest'|'lapBest';
  playback?: {source:AudioBufferSourceNode, start:number, end:number, trim:GainNode, duckMusic:boolean};
}

export class ArcadeAudio {
  public muted = false;
  public masterVolume = 1;
  public musicVolume = 1;
  private lastMusicVolume = 1;
  private paused = false;
  private mix?: ReturnType<typeof createMixer>;
  private secondMotor?:Motor;
  private firstTunnel=0;
  private secondHit=-1;
  private songLevel?: GainNode;
  public musicOn = true;
  private levels={engine:savedGain('engine'),effects:savedGain('effects'),voice:savedGain('voice')};
  private restore={master:1,music:1,engine:1,effects:1,voice:1};
  get announcerOn(){return this.levels.voice>0}
  set announcerOn(on:boolean){this.levels.voice=on?(this.levels.voice||1):0}
  private speech: Partial<Record<SpeechChannel, Speech>> = {};
  private booth?: Promise<AudioBuffer>;
  // Keep radio calls clear of the initial signal or fanfare.
  private finishCue?:GainNode;
  private speechAfter = 0;


  constructor() {
    try{
      for(const channel of Object.keys(this.restore) as Channel[]){
        const level=Number(localStorage.getItem('rollingstart.restore.'+channel));
        if(level>0 && level<=1)this.restore[channel]=level;
      }
      this.lastMusicVolume=this.restore.music;
    }catch{ /* Storage is optional. */ }
    try { if(localStorage.getItem('rollingstart.announcer')==='off')this.announcerOn=false; } catch {}
    try {
      const rawVol = localStorage.getItem('rollingstart.volume');
      if (rawVol !== null) {
        const savedVol = Number(rawVol);
        if (Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 1) {
          this.masterVolume = savedVol;
          if (savedVol === 0) this.muted = true;
        }
      }
    } catch {}
    try {
      const savedMusic = localStorage.getItem('rollingstart.music');
      if (savedMusic === 'off') {
        this.musicOn = false;
        this.musicVolume = 0;
      } else {
        const rawLevel = localStorage.getItem('rollingstart.musicLevel');
        if (rawLevel !== null) {
          const level = Number(rawLevel);
          if (Number.isFinite(level) && level >= 0 && level <= 1) {
            this.musicVolume = level;
            this.musicOn = level > 0;
            if (level > 0) this.lastMusicVolume = level;
          }
        }
      }
    } catch { /* private mode */ }
  }
  private get outputVolume(){
    return this.muted || (typeof document !== 'undefined' && document.hidden) ? 0 : this.masterVolume;
  }
  private effectiveMaster() {
    return 0.87 * this.outputVolume;
  }
  private applyMasterGain() {
    if(this.muted)this.stopMenuVoice();
    this.syncMenuMusic();
    this.syncPreview();
    this.syncVisibility();
  }

  // Gate both outputs independently of user preferences and pause state.
  syncVisibility(){
    const level = this.effectiveMaster();
    if(!this.paused)this.raceStream?.resume();
    if (this.menuOut && this.menu) {
      this.menuOut.gain.setTargetAtTime(this.outputVolume, this.menu.currentTime, .005);
    }
    if (this.mix) {
      this.mix.master.gain.setTargetAtTime(level, this.mix.ctx.currentTime, 0.018);
    }
  }
  volume(channel:Channel){
    if(channel==='master')return this.muted?0:this.masterVolume;
    if(channel==='music')return this.musicVolume;
    return this.levels[channel];
  }
  private applyChannels(initial=false){
    const m=this.mix;
    if(m){
      const set=(node:GainNode,value:number)=>{
        if(initial)node.gain.value=value;
        else node.gain.setTargetAtTime(value,m.ctx.currentTime,.012);
      };
      set(m.motor.power,this.levels.engine);
      set(m.motor.surfaces,this.levels.effects);
      if(this.secondMotor){
        set(this.secondMotor.power,this.levels.engine);
        set(this.secondMotor.surfaces,this.levels.effects);
      }
      set(m.effectsLevel,this.levels.effects);
      set(m.pa,this.levels.voice);
      set(m.announcer,this.levels.voice);
    }
    if(this.menuEffects&&this.menu)this.menuEffects.gain.setTargetAtTime(this.levels.effects,this.menu.currentTime,.006);
  }
  setVolume(channel:Channel,value:number){
    if(!Number.isFinite(value))return;
    const level=clip(value);
    const old=this.volume(channel);
    if(old>0)this.restore[channel]=old;
    if(channel==='master'){
      this.muted=level===0;
      this.masterVolume=level;
      if(this.muted)this.stopVoice();
      this.applyMasterGain();
    }else if(channel==='music'){
      this.musicOn=level>0;
      this.musicVolume=level;
      if(level)this.lastMusicVolume=level;
      if(this.mix){
        const t=this.mix.ctx.currentTime;
        this.songLevel?.gain.setTargetAtTime(this.songGain*level,t,.02);
        this.themeLevel?.gain.setTargetAtTime(level,t,.02);
      }
      this.syncMenuMusic();
      this.syncPreview();
    }else{
      this.levels[channel]=level;
      if(channel==='voice'){this.stopMenuVoice();if(!level)this.stopVoice()}
      this.applyChannels();
    }
    try{
      const key=channel==='master'?'volume':channel+'Level';
      localStorage.setItem('rollingstart.'+key,String(level));
      if(!level && old>0)localStorage.setItem('rollingstart.restore.'+channel,String(old));
      if(channel==='music')localStorage.setItem('rollingstart.music',level?'on':'off');
      if(channel==='voice')localStorage.setItem('rollingstart.announcer',level?'on':'off');
    }catch{}
  }
  toggleChannel(channel:Channel){
    const previous=channel==='music'?this.lastMusicVolume:this.restore[channel];
    this.setVolume(channel,this.volume(channel)?0:previous);
  }
  public toggleMusic(){
    this.toggleChannel('music');
    return this.musicOn;
  }
  // One course buffer serves selection, grid and retries, even if the player
  // starts the race before the preview has finished decoding.
  private song?: { url:string, decoded:Promise<AudioBuffer>, request:AbortController,
    opening?:AudioBuffer, onOpening?:(buffer:AudioBuffer)=>void };

  // Multiplayer skips the solo course preview. Warm the same one-song cache
  // silently while players choose their seats or wait in the LAN lobby.
  public prepareCourseMusic(id:string){
    const url=courseMusic.get(id)??raceMusic;
    if(this.song?.url===url||this.muted||!this.musicOn||document.hidden)return;
    try{
      const ctx=this.mix?.ctx??this.menu??this.raceContext();
      const song=this.loadSong(ctx,url);
      void song.decoded.catch(()=>{if(this.song===song)this.song=undefined});
    }catch{ /* Retry from startBGM when the audio context is available. */ }
  }
  private releaseSong(){
    this.song?.request.abort();
    this.song=undefined;
  }
  private loadSong(ctx:AudioContext,url:string,opening?:(buffer:AudioBuffer)=>void){
    if(this.song?.url!==url){
      this.releaseSong();
      const request=new AbortController();
      let settled=false;
      const decoded=this.decodeMusic(ctx,url,request.signal,buffer=>{
        const song=this.song;
        if(settled||song?.request!==request||buffer.duration<=1)return;
        song.opening=buffer;
        song.onOpening?.(buffer);
      });
      this.song={url,decoded,request};
      const song=this.song;
      const clear=()=>{settled=true;song.opening=undefined;song.onOpening=undefined};
      void decoded.then(clear,clear);
    }
    this.song.onOpening=opening;
    if(this.song.opening)opening?.(this.song.opening);
    return this.song;
  }
  private async decodeMusic(ctx:AudioContext,url:string,signal:AbortSignal,opening?:(buffer:AudioBuffer)=>void){
    const response=await fetch(url,{signal});
    if(response.ok===false)throw new Error('Music load failed ('+response.status+')');
    // Tap the opening bytes of the same download the race will reuse.
    // Some decoders require a complete MP3. The normal decode still runs.
    let body=response;
    if(opening && response.body && !url.startsWith('data:') && typeof TransformStream!=='undefined'){
      const head=new Uint8Array(192*1024);
      let used=0;
      body=new Response(response.body.pipeThrough(new TransformStream<Uint8Array,Uint8Array>({
        transform(chunk,controller){
          controller.enqueue(chunk);
          if(used===head.length)return;
          const part=chunk.subarray(0,head.length-used);
          head.set(part,used);
          used+=part.length;
          if(used===head.length && !signal.aborted){
            void ctx.decodeAudioData(head.slice().buffer).then(opening).catch(()=>{});
          }
        }
      })));
    }
    const data=await body.arrayBuffer();
    // Web Audio cannot cancel a decode once it has started.
    if(signal.aborted)throw new DOMException('Music cancelled','AbortError');
    return ctx.decodeAudioData(data);
  }

  private cairn = false;
  private songGain = MUSIC_LEVEL;
  private radioDuck = .69;
  private score?: AudioBufferSourceNode;
  private scoreStarted=0;
  private stopStretch?:(when:number)=>void;
  private raceId = 0;
  private finalLap = false;
  private lastHit = -1;
  private nextCrunch = 0;

  // Race and menu buses remain independent even when they share a clock.
  private menu?: AudioContext;
  private menuOut?: GainNode;
  private menuAnnouncer?:GainNode;
  private menuEffects?:GainNode;
  private menuMusicBus?: DynamicsCompressorNode;
  private menuDuck?: GainNode;
  private lastMove = -Infinity;

  private menuContext(){
      if (!this.menu) {
        const AudioCtx = window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.menu = new AudioCtx({ latencyHint: 'interactive' });
        this.menuOut = gain(this.menu, this.menu.destination, this.outputVolume);
        this.menuEffects=gain(this.menu,this.menuOut,this.levels.effects);
        this.menuMusicBus=musicLimiter(this.menu);
        this.speechDuck=gain(this.menu,this.menuOut,1);
        this.menuDuck=gain(this.menu,this.speechDuck,1);
        this.menuMusicBus.connect(this.menuDuck);
      }
      return this.menu;
  }

  private speechDuck?:GainNode;
  private menuClips=new Map<MenuLine,Promise<AudioBuffer>>();
  private menuSpeech?:{source:AudioBufferSourceNode,level:GainNode};
  private speechSerial=0;

  stopMenuVoice(){
    this.speechSerial++;
    if(!this.menuSpeech)return;
    const {source,level}=this.menuSpeech;
    const t=level.context.currentTime;
    level.gain.cancelScheduledValues(t);
    level.gain.setTargetAtTime(0,t,.005);
    source.stop(t+.025);
    this.speechDuck!.gain.setTargetAtTime(1,t,.085);
    this.menuSpeech=undefined;
  }

  async menuVoice(line:MenuLine){
    this.stopMenuVoice();
    if(!this.announcerOn||this.muted||document.hidden)return;
    const serial=this.speechSerial;
    try{
      const ctx=this.menuContext();
      const [url,offset,end,trim]=menuLines[line];
      let decoded=this.menuClips.get(line);
      if(!decoded){
        decoded=fetch(url).then(r=>r.arrayBuffer()).then(data=>ctx.decodeAudioData(data));
        this.menuClips.set(line,decoded);
        decoded.catch(()=>this.menuClips.delete(line));
      }
      const [buffer]=await Promise.all([decoded,ctx.state==='running'?undefined:ctx.resume()]);
      if(serial!==this.speechSerial||document.hidden||this.muted||!this.announcerOn)return;
      const source=ctx.createBufferSource();
      source.buffer=buffer;
      this.menuAnnouncer??=announcerBus(ctx,this.menuOut!);
      const level=gain(ctx,this.menuAnnouncer,this.levels.voice*trim*1.35);
      source.connect(level);
      this.menuSpeech={source,level};
      const t=ctx.currentTime;
      this.speechDuck!.gain.setTargetAtTime(.55,t,.02);
      source.onended=()=>{
        if(this.menuSpeech?.source!==source)return;
        this.menuSpeech=undefined;
        this.speechDuck!.gain.setTargetAtTime(1,ctx.currentTime,.105);
      };
      source.start(t+.032,offset,end-offset);
    }catch{if(serial===this.speechSerial)this.stopMenuVoice()}
  }

  // Stream one looping track, keeping its playhead through course previews.
  private menuTrack?: HTMLAudioElement;
  private menuLevel?: GainNode;
  private menuWanted=false;
  private menuPause=0;
  public setMenuMusic(active:boolean){
    if(active)this.releaseSong();
    this.menuWanted=active;
    this.syncMenuMusic();
  }
  private syncMenuMusic(){
    const active=this.menuWanted && !document.hidden && !this.muted && this.musicOn && this.musicVolume>0;
    // The initial title needs no audio download or suspended context.
    if(!this.menuTrack && (!active || (typeof navigator!=='undefined' &&
      navigator.userActivation?.hasBeenActive===false && !this.menu)))return;
    try {
      const ctx=this.menuContext();
      if(!this.menuTrack){
        const track=new Audio(menuMusic);
        track.loop=true;
        this.menuLevel=gain(ctx,this.menuMusicBus!,0);
        ctx.createMediaElementSource(track).connect(this.menuLevel);
        this.menuTrack=track;
      }
      const track=this.menuTrack,level=this.menuLevel!.gain;
      clearTimeout(this.menuPause);
      level.setTargetAtTime(active ? MENU_LEVEL*this.musicVolume : 0,ctx.currentTime,active ? .085 : .045);
      if(active){
        // A blocked autoplay attempt is retried on the next user gesture.
        if(ctx.state!=='running')void ctx.resume().catch(()=>{});
        if(track.paused)void track.play().catch(()=>{});
      }else if(document.hidden)track.pause();
      else this.menuPause=window.setTimeout(()=>track.pause(),240);
    }catch{ /* Navigation remains available without audio. */ }
  }

  private menuLatch?:AudioBuffer;
  private menuRev?:AudioBuffer;
  private enginePreview?:AudioBufferSourceNode;
  stopEnginePreview(){
    this.enginePreview?.stop();
    this.enginePreview=undefined;
  }
  previewEngine(){
    this.stopEnginePreview();
    if(this.muted||!this.levels.engine||document.hidden)return;
    try{
      const ctx=this.menuContext();
      if(ctx.state!=='running')void ctx.resume().catch(()=>{});
      // Reuse the transmission rev, bypassing the independent effects fader.
      this.menuRev??=gearRev(ctx,this.mix?.sounds.pipe??exhaust(ctx));
      this.enginePreview=play(this.menuOut!,this.menuRev,ctx.currentTime,this.levels.engine);
    }catch{ /* Settings remain usable without Web Audio. */ }
  }
  private confirmGear(ctx:AudioContext,t:number){
    const out=this.menuEffects!;
    this.menuLatch??=shiftLatch(ctx,noiseSource(777));
    play(out,this.menuLatch,t,.32);
    this.menuRev??=gearRev(ctx,this.mix?.sounds.pipe??exhaust(ctx));
    play(out,this.menuRev,t+.045,1);
  }

  public menuChime(kind: 'move' | 'select' | 'shift') {
    if (this.muted || !this.levels.effects || document.hidden) return;
    try {
      const ctx = this.menuContext();
      const move = kind === 'move';
      const now = performance.now();
      if (move && now - this.lastMove < 32) return;
      if (move) this.lastMove = now;
      const ring = () => {
        if (this.muted || !this.levels.effects || document.hidden || performance.now() - now > 180) return;
        const t = ctx.currentTime;
        // Duck only the music, after compression. Rapid scrolling replaces
        // the previous envelope without stacking dips or restarting the song.
        const duck=this.menuDuck!.gain;
        duck.cancelScheduledValues(t);
        duck.setTargetAtTime(move ? .79 : .68,t,.006);
        duck.setTargetAtTime(1,t+(move ? .048 : .11),.065);
        if(kind==='shift'){
          this.confirmGear(ctx,t);
          return;
        }
        // Hold the strike briefly so it reads over drums, then let the bell decay.
        const note = (key: number, offset: number, length: number, level: number) => {
          const at = t + offset;
          for (const [ratio, volume, decay] of [[1,1,1],[2.002,.28,.68],[3.01,.12,.32]]) {
            const osc = ctx.createOscillator();
            const env = gain(ctx, this.menuEffects!, 0);
            osc.frequency.value = hz(key) * ratio;
            env.gain.setValueAtTime(0, at);
            const peak = level * volume;
            const duration = length * decay;
            env.gain.linearRampToValueAtTime(peak, at + .003);
            env.gain.setValueAtTime(peak, at + .012 * decay);
            env.gain.exponentialRampToValueAtTime(peak * .2, at + duration * .45);
            env.gain.exponentialRampToValueAtTime(.00005, at + duration);
            osc.connect(env);
            osc.start(at);
            osc.stop(at + length * decay + .005);
          }
        };
        if (move) note(79, 0, .15, .205);
        else {
          note(76, 0, .19, .24);
          note(83, .065, .32, .225);
        }
      };
      if (ctx.state === 'running') ring();
      else void ctx.resume().then(ring).catch(() => {});
    } catch { /* Menu controls remain usable without Web Audio. */ }
  }

  // Some browsers can stream an MP3 even when decodeAudioData rejects it.
  // Keep the same gain, limiter and speech ducking as the buffered path.
  private stream(ctx:AudioContext,url:string,out:GainNode){
    const track=new Audio(url);
    track.loop=true;
    track.preservesPitch=true;
    const input=ctx.createMediaElementSource(track);
    input.connect(out);
    let stopped=false;
    const resume=()=>{
      if(!stopped && track.paused && !document.hidden)
        void track.play().catch(error=>{if(!stopped)console.warn('Course stream unavailable',error)});
    };
    return {track,resume,stop(){
      stopped=true;
      track.pause();
      input.disconnect();
      track.removeAttribute('src');
      track.load();
    }};
  }
  private raceStream?:ReturnType<ArcadeAudio['stream']>;
  private menuStream?:ReturnType<ArcadeAudio['stream']>;
  private previewSerial=0;
  private previewWait=0;
  private previewId?:string;
  private previewSound?:{source?:AudioBufferSourceNode,level:GainNode,trim:number,started:number};

  private syncPreview(){
    if(!this.previewSound){
      if(this.previewId && !this.muted && this.musicOn)this.previewCourse(this.previewId);
      return;
    }
    const {level,trim}=this.previewSound,t=level.context.currentTime;
    level.gain.cancelScheduledValues(t);
    level.gain.setTargetAtTime(trim*this.musicVolume,t,.025);
  }

  public stopPreview(){
    this.previewId=undefined;
    this.previewSerial++;
    clearTimeout(this.previewWait);
    this.previewWait=0;
    if(this.previewSound){
      const {source,level}=this.previewSound,t=level.context.currentTime;
      level.gain.cancelScheduledValues(t);
      level.gain.setTargetAtTime(0,t,.045);
      source?.stop(t+.22);
      if(this.menuStream){this.menuStream.stop();this.menuStream=undefined;level.disconnect()}
      this.previewSound=undefined;
    }
  }

  resumePreview(){
    if(!this.previewId || this.muted || !this.musicOn || document.hidden)return;
    try{
      const ctx=this.menuContext();
      if(ctx.state!=='running')void ctx.resume().catch(()=>{});
    }catch{return}
    this.menuStream?.resume();
    if(!this.previewSound && !this.previewWait && !this.song)this.previewCourse(this.previewId);
  }

  public previewCourse(id:string){
    this.stopPreview();
    this.previewId=id;
    const url=courseMusic.get(id)??raceMusic;
    if(this.song && this.song.url!==url)this.releaseSong();
    if(this.muted||!this.musicOn||document.hidden)return;
    let ctx:AudioContext;
    try{
      ctx=this.menuContext();
      if(ctx.state!=='running')void ctx.resume().catch(()=>{});
    }catch{return}
    const token=this.previewSerial,out=this.menuMusicBus;
    if(!out)return;
    const current=()=>token===this.previewSerial && !document.hidden;
    const trim=COURSE_MENU_LEVELS[id]??COURSE_MENU_LEVELS['bluewater'];
    const playPreview=(buffer:AudioBuffer,full:boolean)=>{
      if(!current() || this.muted || !this.musicOn)return;
      const earlier=this.previewSound;
      const start=ctx.currentTime+.025;
      const offset=earlier?Math.max(0,start-earlier.started):0;
      const source=ctx.createBufferSource(),level=gain(ctx,out,0);
      source.buffer=buffer;
      source.loop=full;
      source.connect(level);
      level.gain.setValueAtTime(0,start);
      level.gain.linearRampToValueAtTime(trim*this.musicVolume,start+(earlier ? .04 : .12));
      source.onended=()=>{
        level.disconnect();
        if(this.previewSound?.source===source)this.previewSound=undefined;
      };
      source.start(start,offset);
      // Crossfade at the same playhead, without restarting the intro.
      if(earlier){
        const old=earlier.level.gain;
        old.cancelScheduledValues(start);
        old.setTargetAtTime(0,start,.02);
        earlier.source?.stop(start+.1);
      }
      this.previewSound={source,level,trim,started:start-offset};
    };
    const begin=(retry:boolean)=>{
      this.previewWait=0;
      if(!current() || this.muted || !this.musicOn)return;
      let settled=false;
      const song=this.loadSong(ctx,url,buffer=>{
        if(!settled && !this.previewSound && buffer.duration>1)playPreview(buffer,false);
      });
      song.decoded.then(buffer=>{
        settled=true;
        playPreview(buffer,true);
      }).catch(error=>{
        settled=true;
        if(this.song===song)this.song=undefined;
        if(!current() || song.request.signal.aborted)return;
        if(!retry)this.previewWait=window.setTimeout(()=>begin(true),500);
        else if(!this.muted && this.musicOn){
          try{
            this.previewSound?.source?.stop();
            const level=gain(ctx,out,trim*this.musicVolume);
            this.menuStream=this.stream(ctx,url,level);
            this.previewSound={level,trim,started:ctx.currentTime};
            this.menuStream.resume();
          }catch{console.warn('Course preview unavailable',id,error)}
        }
      });
    };
    this.previewWait=window.setTimeout(()=>begin(false),140);
  }

  private timeOver?:AudioBuffer;
  private finishLine?:AudioBuffer;
  private async prepareCue(ctx:AudioContext,key:'timeOver'|'finishLine',url:string){
    try{
      const data=await fetch(url).then(r=>r.arrayBuffer());
      this[key]=await ctx.decodeAudioData(data);
    }catch(error){console.warn('Unable to load '+key,error)}
  }
  private async prepareFinishCues(ctx:AudioContext){
    await Promise.all([
      this.prepareCue(ctx,'timeOver',timeOverUrl),
      this.prepareCue(ctx,'finishLine',finishLineUrl)
    ]);
  }

  // Let the longest race fade (.4s) finish before parking the race bus.
  private idleTimer=0;
  public idleRaceAudio(){
    const ctx=this.mix?.ctx;
    if(!ctx)return;
    clearTimeout(this.idleTimer);
    this.idleTimer=window.setTimeout(()=>{
      this.idleTimer=0;
      if(ctx===this.menu)this.gateRace(false);
      else void ctx.suspend().catch(()=>{});
    },550);
  }

  // Unlock the race clock inside the same gesture as the menu. Controller
  // polling and the delayed transmission handoff may lack user activation.
  // Leave all race nodes and downloads until startRace.
  private pendingRaceContext?:AudioContext;
  private raceContext(){
    if(this.mix)return this.mix.ctx;
    const AudioCtx=window.AudioContext ||
      (window as unknown as {webkitAudioContext:typeof AudioContext}).webkitAudioContext;
    return this.pendingRaceContext??=new AudioCtx();
  }

  // Gamepad polling never calls primeAudio. In particular, Safari may allow
  // menu playback but block a new AudioContext at the delayed race start.
  private launchContext(){
    const pending=this.pendingRaceContext;
    if(this.menu && pending?.state!=='running' && (!pending || this.menu.state==='running')){
      if(pending)void pending.close().catch(()=>{});
      return this.menu;
    }
    return this.raceContext();
  }

  private gateRace(active:boolean){
    if(!this.mix)return;
    const {output,ctx}=this.mix;
    output.gain.setTargetAtTime(active?(this.cairn?CAIRN_OUTPUT:1):0,ctx.currentTime,.005);
  }

  public primeAudio(){
    if(document.hidden)return;
    try{
      const menu=this.menuContext();
      if(menu.state!=='running')void menu.resume().catch(()=>{});
    }catch{ /* The race clock can still be available. */ }
    if(this.mix || this.paused)return;
    try{
      const race=this.raceContext();
      if(race.state!=='running')void race.resume().catch(()=>{});
    }catch{ /* Retry on the next gesture or race start. */ }
  }

  get raceAudioBlocked(){
    return !this.paused && !this.muted && this.mix?.ctx.state==='suspended';
  }

  public unlock() {
    clearTimeout(this.idleTimer);
    this.idleTimer=0;
    try {
      if (!this.mix) {
        this.mix = createMixer(this.launchContext(), this.muted);
        this.pendingRaceContext=undefined;
        void this.prepareFinishCues(this.mix.ctx);
        this.mix.master.gain.value = this.effectiveMaster();
        this.applyChannels(true);
      }
      if(!this.paused)this.raceStream?.resume();
      if (!this.paused && this.mix.ctx.state !== 'running') void this.mix.ctx.resume().catch(() => {});
    } catch {
      // Racing still works in browsers that restrict Web Audio.
    }
  }

  public setPaused(paused: boolean) {
    if(this.paused===paused)return;
    this.paused = paused;
    if(paused)this.raceStream?.track.pause();
    else this.raceStream?.resume();
    const ctx = this.mix?.ctx;
    if(paused)this.stopVoice();
    if(!ctx)return;
    if(ctx===this.menu){
      // Suspending a shared clock would also silence the pause menu.
      this.gateRace(!paused);
      if(paused && this.score?.buffer){
        const now=ctx.currentTime;
        const extra=this.stopStretch?lapExtraTime(now-this.stretchStart):0;
        this.parkedSong={buffer:this.score.buffer,full:this.score.loop,offset:(now-this.scoreStarted+extra)%this.score.buffer.duration};
        if(this.stopStretch){
          this.stopStretch(now);
          this.stopStretch=undefined;
        }
        this.score.stop(now);
        this.score=undefined;
      }else if(!paused && this.parkedSong){
        const {buffer,offset,full}=this.parkedSong;
        this.parkedSong=undefined;
        this.playScore(buffer,offset,full);
      }
    }else if(paused)void ctx.suspend().catch(()=>{});
    if(!paused && ctx.state!=='running')void ctx.resume().catch(()=>{});
  }

  public toggleMute() {
    this.toggleChannel('master');
    return this.muted;
  }

  public updateEngine(rpm:number,speedMph:number,driftAngle:number,active:boolean,input?:DrivingInput,seat?:number){
    const m=this.mix;
    if(!m)return;
    // Only split screen needs a second set of looping sources. Both motors
    // share samples and the master limiter, but have independent envelopes.
    if(seat!==undefined&&!this.secondMotor){
      const second=this.secondMotor=new Motor(m.ctx,m.vehicle,m.sounds);
      second.cairn=m.motor.cairn;
      second.power.gain.value=this.levels.engine;
      second.surfaces.gain.value=this.levels.effects;
      m.motor.setSeat(0);
      second.setSeat(1);
    }
    const motor=seat===1?this.secondMotor!:m.motor;
    motor.update(rpm,speedMph,driftAngle,active,input);
    const shade=active?(input?.tunnel??0):0;
    if(seat===0)this.firstTunnel=shade;
    else m.tunnel.gain.setTargetAtTime((seat===1?(this.firstTunnel+shade)*.5:shade)*.26,m.ctx.currentTime,.045);
  }

  private ridge?:RidgeAmbience;
  private ridgeBuffers?:ReturnType<typeof ridgeSamples>;
  public ridgeTrackside(s:number,speed:number,x:number,z:number,train?:RailSound){
    if(!this.paused)this.ridge?.update(s,speed,x,z,train);
  }

  private rotor?:AudioBuffer;
  private flights?:{update:(track:SpeedwayTrack)=>void,stop:()=>void};
  public harbourTrackside(track:SpeedwayTrack){
    if(!this.paused)this.flights?.update(track);
  }
  private bay?:BayAmbience;
  private bayBuffers?:ReturnType<typeof baySamples>;
  public bayTrackside(track:SpeedwayTrack, position:{x:number;y:number;z:number}, s:number,
                      speed:number, dt:number, lap:number, active:boolean) {
    if(!this.paused && active)this.bay?.update(track,position,s,speed,dt,lap);
  }

  private lastStands = -1;

  private lastSlide = -1;
  public trackside(stands:number, _tunnel:number, drifting:boolean, angle:number) {
    if(!this.mix) return;
    const {ctx,terraces}=this.mix;
    const t=ctx.currentTime;
    const slide=drifting ? clip((Math.abs(angle)-.3)*3) : 0;
    if(stands!==this.lastStands || slide!==this.lastSlide) {
      terraces.gain.setTargetAtTime(stands*(.065+.095*slide),t,stands===0?.07:.18);
      this.lastStands=stands;
      this.lastSlide=slide;
    }

  }

  private cannon?: AudioBuffer;
  private loadingCannon = false;

  public prepareSalute() {
    if (!this.mix || this.cannon || this.loadingCannon) return;
    const {ctx} = this.mix;
    this.loadingCannon = true;
    fetch(gatehouse).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b))
      .then(buffer => { this.cannon = buffer; })
      .catch(error => console.warn('Unable to decode gatehouse audio', error))
      .finally(() => { this.loadingCannon = false; });
  }

  public trainHorn(lap:number,direction:number) {
    if(!this.mix || this.paused || this.muted)return;
    const {ctx,effects,sounds}=this.mix;
    const final=lap===4,crossing=lap===2;
    const start=ctx.currentTime;
    // Both bridge runs share the same rail line, including the oncoming pass.
    const stereo=pan(ctx,effects,direction*(final?.45:crossing?.36:.28));
    stereo.pan.setValueAtTime(stereo.pan.value,start);
    stereo.pan.linearRampToValueAtTime(direction*(final?.82:crossing?-.58:.89),
      start+(final?3.8:crossing?1.55:.93));
    const horn=gain(ctx,stereo,0);
    for(const [delay,level,side] of [[.23,.31,-.62],[.49,.14,.36]]){
      const echo=ctx.createDelay();
      echo.delayTime.value=delay;
      const wall=ctx.createBiquadFilter();
      wall.frequency.value=1070;
      horn.connect(echo).connect(wall).connect(gain(ctx,pan(ctx,effects,direction*side),level));
    }
    const blasts=final?[[0,.82],[1.09,.51]]:[[0,crossing?1.15:.83]];
    for(const [offset,length] of blasts){
      const at=start+offset;
      horn.gain.setValueAtTime(0,at);
      horn.gain.linearRampToValueAtTime(final?.096:crossing?.054:.083,at+.084);
      horn.gain.setTargetAtTime(0,at+length,.068);
    }
    // Unequal chime reeds build pressure separately. The third-lap closing
    // speed causes the deepest pitch drop as the head end sweeps past.
    const wave=ctx.createPeriodicWave(new Float32Array(10),
      new Float32Array([0,1,.63,.57,.19,.24,.12,.11,.05,.03]));
    for(const [i,hz] of [310,369,415,467,555].entries()){
      const reed=ctx.createOscillator();
      reed.setPeriodicWave(wave);
      for(const [offset,length] of blasts){
        const at=start+offset;
        const note=hz*(final?1.018:crossing?1.036:1.11);
        reed.frequency.setValueAtTime(note*.925,at);
        reed.frequency.linearRampToValueAtTime(note,at+.055+i*.009);
        reed.frequency.linearRampToValueAtTime(note*.991,at+length*.64);
        reed.frequency.linearRampToValueAtTime(hz*(final?.986:crossing?.951:.84),at+length+.08);
      }
      reed.connect(gain(ctx,horn,1.15-i*.087));
      reed.start(start+i*.008);reed.stop(start+(final?2.16:1.7));
    }
    // Bridge traffic follows the visible consist. Only the distant high
    // line uses a short, timed rumble beneath the dam horn.
    if(!crossing)return;
    // Steel-on-steel pairs sit over a low diesel rumble. Reuse the engine
    // and air buffers so the passing train never allocates PCM mid-race.
    const roar=gain(ctx,stereo,0);
    const peak=.63;
    const duration=2.24;
    roar.gain.setValueAtTime(0,start);
    roar.gain.linearRampToValueAtTime(.11,start+peak);
    roar.gain.exponentialRampToValueAtTime(.0001,start+duration);
    for(const [buffer,rate,cutoff,volume] of [
      [sounds.pipe,.37,360,.84],[sounds.air,.89,1250,.72]
    ] as const){
      const src=ctx.createBufferSource(), filter=ctx.createBiquadFilter();
      src.buffer=buffer;src.loop=true;
      src.playbackRate.setValueAtTime(rate,start);
      src.playbackRate.setValueAtTime(rate,start+peak-.22);
      src.playbackRate.linearRampToValueAtTime(rate*.92,start+peak+.23);
      filter.frequency.value=cutoff;
      src.connect(filter).connect(gain(ctx,roar,volume));
      src.start(start);src.stop(start+duration);
    }
    for(let t=.09;t<duration-.23;t+=.24){
      play(roar,sounds.thud,start+t,.55,1.56,.16);
      play(roar,sounds.thud,start+t+.061,.38,1.88,.14);
    }
  }

  public salute(mirror: boolean) {
    if (!this.levels.effects || !this.mix || !this.cannon || this.paused || this.muted || !this.finalLap) return;
    const {ctx,effects,dry} = this.mix;
    const start = ctx.currentTime;
    dry.gain.cancelScheduledValues(start);
    dry.gain.setTargetAtTime(.52,start,.012);
    dry.gain.setTargetAtTime(1,start+.38,.22);
    const song = this.mix.soundtrack.gain;
    song.cancelScheduledValues(start);
    song.setTargetAtTime(.57,start,.018);
    song.setTargetAtTime(1,start+.34,.20);
    play(effects,this.cannon,start,1,1,reportLength,0,reports[mirror ? 1 : 0]);
  }

  public playCollision(intensity: number, kind: 'contact'|'wreck'|'landing'|'rival' = 'contact', wallSide=0, seat?:number) {
    if (!this.mix || this.paused || this.muted) return;
    const { ctx, effects, sounds } = this.mix;
    const t = ctx.currentTime;
    if(!this.levels.effects)return;
    const position=seat===undefined?wallSide*.46:seat===0?-seatPan:seatPan;
    const last=seat===1?this.secondHit:this.lastHit;
    if(kind==='contact'&&t-last<.105)return;
    const impact=position?pan(ctx,effects,position):effects;
    // An earlier sideswipe or a distant crash must never swallow a rollover.
    if (kind === 'wreck') {
      this.lastHit = t;
      const bed = this.mix.bed.gain;
      bed.cancelScheduledValues(t);
      bed.setTargetAtTime(.55,t,.012);
      bed.setTargetAtTime(1,t+.21,.125);
      play(impact,sounds.wreck,t,.88,.94+Math.random()*.09);
      play(impact,sounds.scrape,t+.073,.48,.74);
      return;
    }
    if (kind === 'rival') {
      // Let individual impacts cut through without stacking a dozen loud peaks.
      const at = Math.max(t,this.nextCrunch);
      if (at-t > .18) return;
      this.nextCrunch = at+.058;
      play(impact,sounds.wreck,at,(this.cairn ? .34 : .45)*intensity,.81+Math.random()*.45,.52);
      play(impact,sounds.scrape,at+.045,(this.cairn ? .15 : .19)*intensity,.76+Math.random()*.44,.3);
      return;
    }
    if (kind === 'landing') {
      play(impact,sounds.thud,t,.91*intensity,.84);
      play(impact,sounds.strip,t+.016,.42*intensity,.78,.16);
      return;
    }
    const hit=clip(intensity)*(t-last<.42 ? .61 : 1)*(seat===undefined?1:.8);
    if(seat===1)this.secondHit=t;else this.lastHit=t;
    // Light brushes scrape, heavy contacts land lower with a second body knock.
    const rate = 1.26 - .36 * hit + Math.random() * .1;
    play(impact, sounds.thud, t, (.34 + .27 * hit) * hit, rate);
    play(impact, sounds.scrape, t + 0.014, (.48 - .13 * hit) * hit, 1.14 / rate);
    if (hit > 0.7) play(impact, sounds.thud, t + 0.085, 0.18 * hit, 1.86);
  }

  public playBeep(high = false) {

    if (!this.mix || this.paused || this.muted) return;
    const { effects, sounds, ctx } = this.mix;
    const t = ctx.currentTime;
    if(high)this.speechAfter=t+.29;
    play(effects, sounds.bell, t, 0.31, high ? 2 : 1, high ? 0.46 : 0.16);
    play(effects, sounds.bell, t, 0.15, high ? 1.5 : 0.5, high ? 0.47 : 0.14);
    if (high) play(effects, sounds.crash, t, 0.12);
  }

  public playCheckpointJingle() {
    if (!this.mix || this.paused || this.muted) return;
    const { effects, sounds, ctx } = this.mix;
    const t = ctx.currentTime;
    this.speechAfter=t+.70;
    [69, 74, 78, 81, 86].forEach((note, i) =>
      play(effects, sounds.bell, t + 0.055 * i, 0.2, pitch(note - 74), i === 4 ? 0.47 : 0.17));
  }

  public playPerfectShift(gear: number) {
    if (!this.mix || this.paused || this.muted) return;
    this.mix.motor.engage(gear);
  }

  public playFinish(timedOut: boolean, victory=false) {
    if (!this.mix || this.paused || this.muted) return;
    const {effectsLevel,ctx,cheer,dry}=this.mix;
    const t=ctx.currentTime;
    if(!timedOut&&this.ridge&&!victory&&this.score)this.score.loop=false;
    const clip=timedOut?this.timeOver:this.finishLine;
    if(!clip||!this.levels.effects)return;
    if(!timedOut){
      // Give the brass the line crossing, then bring the stands back on the tail.
      cheer.gain.cancelScheduledValues(t);
      cheer.gain.setTargetAtTime(.55,t,.04);
      cheer.gain.setTargetAtTime(1.8,t+1.65,.25);
      cheer.gain.setTargetAtTime(1,t+2.55,.65);
      dry.gain.cancelScheduledValues(t);
      dry.gain.setTargetAtTime(.38,t,.045);
      dry.gain.setTargetAtTime(1,t+1.95,.35);
    }
    // A lap skip mutes racing effects. Keep this cue with the post-race audio.
    const level=timedOut ? .72:1.12;
    this.speechAfter=t+(timedOut?1.15:FINISH_RADIO_DELAY);
    const sting=this.finishCue=gain(ctx,effectsLevel,level);
    if(this.announcerOn){
      sting.gain.setValueAtTime(level,this.speechAfter-.08);
      sting.gain.linearRampToValueAtTime(timedOut ? .36:.64,this.speechAfter+.01);
      if(timedOut){
        sting.gain.setValueAtTime(.36,t+2.30);
        sting.gain.linearRampToValueAtTime(level,t+2.48);
      }
    }
    play(sting,clip,t,1);
  }

  public startBGM(courseId = 'bluewater',direction=1) {
    const cairn = courseId === 'cairn';
    const url = courseMusic.get(courseId) ?? raceMusic;
    this.stopBGM();
    this.cairn = cairn;
    const musicTrim = courseId === 'bluewater' ? BLUEWATER_MUSIC_TRIM
      : courseId === 'redrock' ? RIDGE_MUSIC_TRIM
      : courseId === 'harbour' ? HARBOUR_MUSIC_TRIM
      : courseId === 'coast' ? BAY_MUSIC_TRIM : cairn ? CAIRN_MUSIC_TRIM : 1;
    this.songGain = MUSIC_LEVEL * musicTrim;
    // Keep the music underneath major announcements at its previous level.
    this.radioDuck = (cairn ? .65 : .69) / musicTrim;
    this.lastHit = this.secondHit = -1;
    this.nextCrunch = 0;
    if (this.mix) {
      const { ctx, music, motor, bed, commentary, output, vehicle, soundtrack } = this.mix;
      // Decode during the opening camera move, before the first countdown beat.
      if(this.announcerOn&&!this.muted){
        void this.loadBooth(ctx).catch(()=>{});
        for(const [url] of Object.values(raceCalls))void this.loadCall(ctx,url).catch(()=>{});
      }
      if(courseId==='redrock'){
        this.ridgeBuffers??=ridgeSamples(ctx);
        this.ridge=new RidgeAmbience(this.mix,this.ridgeBuffers,direction);
      }
      if(courseId==='harbour'){
        const {effects,sounds}=this.mix;
        this.rotor??=rotorSample(ctx);
        const loop=(buffer:AudioBuffer,hz:number)=>{
          const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
          const stereo=pan(ctx,effects,0),volume=gain(ctx,stereo,0);
          src.buffer=buffer;src.loop=true;filter.frequency.value=hz;
          src.connect(filter).connect(volume);src.start();
          let quiet=true;
          return {
            update(level:number,rate:number,x:number){
              if(quiet&&!level)return;
              quiet=!level;
              const now=ctx.currentTime;
              volume.gain.setTargetAtTime(level,now,.09);
              stereo.pan.setTargetAtTime(x,now,.08);
              src.playbackRate.setTargetAtTime(rate,now,.08);
            },
            stop:()=>src.stop(ctx.currentTime+.06)
          };
        };
        const blades=loop(this.rotor,3200),air=loop(sounds.air,1650);
        this.flights={
          update(track){
            const f=track.aircraft;
            if(!f)return;
            const x=Math.tanh(f.pass/65),distance=Math.abs(f.pass);
            const volume=distance<425 ? 1/(1+(distance/90)**2) : 0;
            blades.update(.19*f.rotor,1+.025*f.pan,f.pan);
            air.update(volume*(f.jet ? .29 : .22),(f.jet?1.24:.85)-.24*x,-track.direction*x*(f.jet ? .18 : .89));
          },
          stop(){blades.stop();air.stop()}
        };
      }
      if(courseId==='coast'){
        this.bayBuffers??=baySamples(ctx);
        this.bay=new BayAmbience(this.mix,this.bayBuffers,direction);
      }
      motor.cairn = cairn;
      output.gain.setValueAtTime(cairn ? CAIRN_OUTPUT : 1, ctx.currentTime);
      for (const node of [vehicle,soundtrack]) {
        node.gain.cancelScheduledValues(ctx.currentTime);
        node.gain.setValueAtTime(1,ctx.currentTime);
      }
      commentary.gain.cancelScheduledValues(ctx.currentTime);
      commentary.gain.setValueAtTime(1, ctx.currentTime);
      bed.gain.cancelScheduledValues(ctx.currentTime);
      bed.gain.setValueAtTime(1, ctx.currentTime);
      music.gain.cancelScheduledValues(ctx.currentTime);
      music.gain.setValueAtTime(1, ctx.currentTime);
      motor.update(0, 0, 0, false);
      const id = this.raceId;
      this.finalLap = false;
      // If the full download is still in flight, play its opening once.
      // The complete track takes over at the same playhead, never a second intro.
      const song=this.loadSong(ctx,url,buffer=>{
        if(this.raceId!==id||this.paused||this.score||this.finalLap)return;
        this.songLevel=gain(ctx,soundtrack,this.musicOn?this.songGain*this.musicVolume:0);
        this.playScore(buffer,0,false);
      });
      song.decoded.then(buffer => {
        if (this.raceId !== id) return;
        const offset=this.parkedSong?.offset??(this.score?Math.max(0,ctx.currentTime-this.scoreStarted):0);
        this.songLevel??=gain(ctx,soundtrack,this.musicOn?this.songGain*this.musicVolume:0);
        if(this.paused && ctx===this.menu)this.parkedSong={buffer,offset};
        else this.playScore(buffer,offset);
      }).catch(error => {
        if (this.song === song) this.song = undefined;
        if(id!==this.raceId || song.request.signal.aborted)return;
        try{
          this.score?.stop();
          this.score=undefined;
          this.parkedSong=undefined;
          this.songLevel??=gain(ctx,soundtrack,this.musicOn?this.songGain*this.musicVolume:0);
          this.raceStream=this.stream(ctx,url,this.songLevel);
          if(this.finalLap)this.raceStream.track.playbackRate=LAP_TEMPO;
          if(!this.paused)this.raceStream.resume();
        }catch{console.warn('Unable to decode race music',error)}
      });
    }
  }

  private parkedSong?:{buffer:AudioBuffer,offset:number,full?:boolean};
  private stretchStart=0;
  private playScore(buffer:AudioBuffer,offset:number,full=true){
    if(!this.mix || !this.songLevel)return;
    const {ctx}=this.mix;
    const now=ctx.currentTime;
    this.score?.stop(now);
    const source=ctx.createBufferSource();
    source.buffer=buffer;
    source.loop=full;
    source.loopEnd=buffer.duration;
    source.playbackRate.value=1;
    source.connect(this.songLevel);
    this.score=source;
    this.scoreStarted=now-offset;
    source.start(now,offset);
    if(this.finalLap)this.startFinalLap();
  }

  public startFinalLap() {
    this.finalLap = true;
    if(this.raceStream)this.raceStream.track.playbackRate=LAP_TEMPO;
    if(this.score?.loop && this.mix && this.songLevel && !this.stopStretch){
      this.stretchStart=this.mix.ctx.currentTime+.12;
      this.stopStretch=stretchLap(this.mix.ctx,this.score,this.songLevel,this.scoreStarted);
    }
  }

  private theme?:AudioBufferSourceNode;
  private themeLevel?:GainNode;
  private themeSpeech?:GainNode;
  private pendingFinishMusic?:AbortController;

  public championshipMusic(){
    this.stopVoice();
    if(this.theme?.loop&&this.championTheme)return;
    void this.playFinishMusic('championship');
  }
  private championTheme=false;
  public async playFinishMusic(outcome:'championship'|'win'|'finish'|'timeout'|'attack',finishCall?:string){
    if(!this.mix)return;
    this.stopTheme();
    const {ctx,master}=this.mix;
    // Decode only the selected track. Leaving results cancels a pending start.
    const request=this.pendingFinishMusic=new AbortController();
    // Keep the opening beat clear of long calls, including second place.
    const won=outcome==='win',championship=outcome==='championship';
    const delay={championship:.08,win:2,finish:2.6,attack:.08,timeout:(this.timeOver?.duration ?? 2.1)-.085}[outcome];
    const duration=finishCall && this.announcerOn && !this.muted
      ? raceCalls[finishCall]?.[2] ?? calls[finishCall]?.[1]/24000 : 0;
    const cue=ctx.currentTime+Math.max(delay,duration ? FINISH_RADIO_DELAY+duration : 0);
    try{
      const buffer=await this.decodeMusic(ctx,championship?championshipTrack:won?victoryMusic:oneMoreRun,request.signal);
      if(request.signal.aborted)return;
      const source=ctx.createBufferSource();
      source.buffer=buffer;
      source.loop=true;
      const level=gain(ctx,master,this.musicOn?this.musicVolume:0);
      this.themeSpeech=gain(ctx,level,1);
      const envelope=gain(ctx,this.themeSpeech,0);
      source.connect(envelope);
      const start=Math.max(ctx.currentTime,cue);
      // Fort Cairn trims the entire output bus, including post-race music.
      const trim=(championship ? .769 : won ? .815 : .86)/(this.cairn ? CAIRN_OUTPUT : 1);
      envelope.gain.setTargetAtTime(trim,start,.23);
      source.start(start);
      this.championTheme=championship;
      this.theme=source;
      this.themeLevel=level;
    }catch(error){
      if(!request.signal.aborted)console.warn('Unable to play finish music',error);
    }finally{
      if(this.pendingFinishMusic===request)this.pendingFinishMusic=undefined;
    }
  }

  private stopTheme(){
    this.pendingFinishMusic?.abort();
    this.pendingFinishMusic=undefined;
    if(!this.mix||!this.theme||!this.themeLevel)return;
    const t=this.mix.ctx.currentTime;
    this.themeLevel.gain.cancelScheduledValues(t);
    this.themeLevel.gain.setTargetAtTime(0,t,.065);
    this.theme.stop(t+.4);
    this.theme=undefined;this.themeLevel=this.themeSpeech=undefined;
  }
  public fadeFinish() {
    if (!this.mix) return;
    const {ctx, music} = this.mix;
    const t = ctx.currentTime;
    music.gain.cancelScheduledValues(t);
    music.gain.setTargetAtTime(0, t, .115);
  }

  public stopBGM(preserveFinish=false) {
    if(this.secondMotor&&this.mix){
      this.secondMotor.dispose();
      this.secondMotor=undefined;
      this.mix.motor.setSeat(undefined);
    }
    if(!preserveFinish){
      this.stopTheme();
      this.stopVoice();
      this.speechAfter=0;
      if(this.finishCue){
        const t=this.finishCue.context.currentTime;
        this.finishCue.gain.cancelScheduledValues(t);
        this.finishCue.gain.setTargetAtTime(0,t,.015);
        this.finishCue=undefined;
      }
    }
    this.ridge?.stop();
    this.ridge=undefined;
    this.flights?.stop();
    this.flights=undefined;
    this.bay?.stop();
    this.bay=undefined;
    this.raceId++;
    if(this.score&&this.mix){
      const now=this.mix.ctx.currentTime;
      this.songLevel?.gain.setTargetAtTime(0,now,.052);
      if(this.stopStretch){
        this.stopStretch(now+.32);
        this.stopStretch=undefined;
      }else this.score.stop(now+.32);
    }
    this.parkedSong=undefined;
    this.score = undefined;
    this.raceStream?.stop();
    this.raceStream=undefined;
    this.songLevel = undefined;
    if (this.mix) {
      const { ctx, effects, effectsLevel } = this.mix;
      this.mix.dry.gain.cancelScheduledValues(ctx.currentTime);
      this.mix.dry.gain.setTargetAtTime(1,ctx.currentTime,.015);
      this.mix.terraces.gain.cancelScheduledValues(ctx.currentTime);
      this.mix.terraces.gain.setTargetAtTime(0,ctx.currentTime,.03);
      this.mix.cheer.gain.cancelScheduledValues(ctx.currentTime);
      this.mix.cheer.gain.setValueAtTime(1,ctx.currentTime);
      this.lastStands=-1;
      // Silence any queued finish or checkpoint notes before the next count-in.
      effects.gain.setTargetAtTime(0, ctx.currentTime, 0.009);
      this.mix.effects = gain(ctx, effectsLevel, 1);
    }
  }

  // Chain the record to the actual finish clip, including a crew finish on
  // the radio channel. The sequence survives a skip to results or initials.
  get recordBusy(){return !!(this.speech.announcer?.record || this.speech.radio?.record)}
  finishRecord(finishCall:string,record:'courseBest'|'lapBest'){
    const current=this.speech[raceCalls[finishCall]?'announcer':'radio'];
    if(current)current.record=record;
    else this.announce(record,true,true);
  }

  resultVoice(line?:'champion'|'courseBest'|'lapBest'|'enterName'|'thanks'|'R56'){
    for(const channel of ['radio','announcer'] as const){
      const current=this.speech[channel];
      if(!current)continue;
      current.pending=undefined;
      if(current.record){
        current.pending=line;
        return;
      }
      if(current.result)this.stopVoice(channel);
    }
    if(!line||!this.announcerOn||this.muted||document.hidden)return;
    const current=this.speech[line==='R56'?'radio':'announcer'];
    if(current)current.pending=line;
    else this.announce(line);
  }

  private stopVoice(channel?:SpeechChannel) {
    if(!channel){
      this.stopVoice('radio');
      this.stopVoice('announcer');
      return;
    }
    const current=this.speech[channel];
    if(!current)return;
    delete this.speech[channel];
    clearTimeout(current.timer);
    if(current.playback){
      const {source}=current.playback;
      source.onended=null;
      source.stop();
      this.mixSpeech();
    }
  }

  // Schedule against the audio clock, including calls delayed by the checkpoint chime.
  private mixSpeech(){
    if(!this.mix)return;
    const {ctx,commentary,vehicle}=this.mix;
    const t=ctx.currentTime;
    const radio=this.speech.radio?.playback, announcer=this.speech.announcer?.playback;
    if(radio){
      const trim=radio.trim.gain;
      trim.cancelScheduledValues(t);
      trim.setTargetAtTime(1,t,.075);
      if(announcer && Math.max(t,radio.start,announcer.start)<Math.min(radio.end,announcer.end)){
        trim.setTargetAtTime(.75,Math.max(t,announcer.start-.025),.015);
        trim.setTargetAtTime(1,announcer.end,.09);
      }
    }
    const active=[radio,announcer].filter((v):v is NonNullable<typeof v>=>!!v && v.end>t);
    this.bay?.clearVoice();
    const duck=(param:AudioParam,level:number,attack:number,release:number,intervals=windows)=>{
      param.cancelScheduledValues(t);
      param.setTargetAtTime(1,t,release);
      for(const {start,end} of intervals){
        param.setTargetAtTime(level,start,attack);
        param.setTargetAtTime(1,end,release);
      }
    };
    // Merge overlapping intervals so the shorter call cannot lift the music early.
    const windows:{start:number,end:number}[]=[];
    for(const clip of active.sort((a,b)=>a.start-b.start)){
      const start=Math.max(t,clip.start-.045);
      const prev=windows[windows.length-1];
      if(prev && prev.end>=start)prev.end=Math.max(prev.end,clip.end);
      else windows.push({start,end:clip.end});
    }
    for(const w of windows)this.bay?.duck(w.start,w.end);
    // Routine calls can clear space in the effects mix without changing
    // the music. Only the announcer's own interval may lower either song.
    const musicWindows=announcer?.duckMusic && announcer.end>t
      ? [{start:Math.max(t,announcer.start-.045),end:announcer.end}] : [];
    if(this.themeSpeech)duck(this.themeSpeech.gain,.62,.03,.15,musicWindows);
    if(this.cairn||this.ridge)duck(vehicle.gain,this.ridge ? .86 : .81,.035,.14);
    duck(commentary.gain,this.radioDuck,.038,.19,musicWindows);
  }

  private callBuffers=new Map<string,Promise<AudioBuffer>>();
  private loadCall(ctx:AudioContext,url:string){
    let clip=this.callBuffers.get(url);
    if(!clip){
      clip=fetch(url).then(r=>r.arrayBuffer()).then(data=>ctx.decodeAudioData(data));
      this.callBuffers.set(url,clip);
      clip.catch(()=>this.callBuffers.delete(url));
    }
    return clip;
  }

  // Decode on transmission confirmation, before the five-second rolling start.
  prepareRadio(){
    if(this.muted||!this.announcerOn)return;
    try{void this.loadBooth(this.menuContext()).catch(()=>{})}catch{/* Web Audio unavailable */}
  }

  private loadBooth(ctx:AudioContext) {
    if(!this.booth){
      this.booth=fetch(voiceBank).then(r=>r.arrayBuffer()).then(data=>ctx.decodeAudioData(data))
        .catch(error=>{this.booth=undefined;throw error});
    }
    return this.booth;
  }

  get radioBusy(){return !!this.speech.radio}

  public announce(phrase:string, priority=true,afterFinish=false) {
    if (!this.announcerOn || this.muted || this.paused || document.hidden) return;
    const take=raceCalls[phrase];
    const cue=calls[phrase];
    if ((!take && !cue) || !this.mix) return;
    const channel=take?'announcer':'radio';
    if(!priority && this.speech[channel])return;
    this.stopVoice(channel);
    const {ctx,pa,announcer}=this.mix;
    const expire=()=>{if(this.speech[channel]===current)this.stopVoice(channel)};
    const current:Speech={
      result:['champion','courseBest','lapBest','enterName','thanks','R56'].includes(phrase),
      timer:window.setTimeout(expire,5000)
    };
    if(afterFinish && (phrase==='courseBest'||phrase==='lapBest'))current.record=phrase;
    this.speech[channel]=current;
    const requestedAt=ctx.currentTime;
    const clip=take?this.loadCall(ctx,take[0]):this.loadBooth(ctx);
    clip.then(buffer=>{
      if(this.speech[channel]!==current)return;
      if(this.paused || this.muted || document.hidden){expire();return}
      const source=ctx.createBufferSource();
      source.buffer=buffer;
      const t=ctx.currentTime;
      // On a slow first decode, skip the intro rather than cut it off at Three.
      if(/^R0[1-5]$/.test(phrase)&&t-requestedAt>.15){expire();return}
      const start=phrase.startsWith('count') ? t : Math.max(this.speechAfter,t+(afterFinish ? .32 : phrase==='victory' ? .685 : .035));
      const duration=take?take[2]:cue[1]/24000;
      clearTimeout(current.timer);
      current.timer=window.setTimeout(expire,(start-t+duration+1)*1000);
      const trim=gain(ctx,take?announcer:pa,1);
      current.playback={source,start,end:start+duration,trim,
        duckMusic:channel==='announcer' && phrase!=='Checkpoint!'};
      const bus=gain(ctx,trim,1);
      source.connect(bus);
      // The carrier and both squelch tails are in the clip so they stop with it.
      // Reach full gain before the first consonant of the short clips.
      bus.gain.setValueAtTime(0,t);
      // The finish has no race music masking the radio. Leave space
      // for the tail of the sting while retaining normal in-race presence.
      const level=take?take[3]:this.finishCue ? .39 : .62;
      bus.gain.linearRampToValueAtTime(level,this.ridge ? start : start+.014);
      bus.gain.setValueAtTime(level,start+duration-.04);
      bus.gain.linearRampToValueAtTime(0,start+duration);
      this.mixSpeech();
      source.onended=()=>{
        if(this.speech[channel]!==current)return;
        clearTimeout(current.timer);
        delete this.speech[channel];
        if(current.record && current.record!==phrase){
          this.announce(current.record,true,true);
          const record=this.speech.announcer;
          if(record)record.pending=current.pending;
        }else if(current.pending)this.announce(current.pending);
      };
      source.start(start,take?take[1]:cue[0]/24000,duration);
    }).catch(expire);
  }
}
