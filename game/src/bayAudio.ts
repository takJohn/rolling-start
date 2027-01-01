import type { SpeedwayTrack } from './track';

type Point = { x:number; y:number; z:number };
type BayMixer = { ctx:AudioContext; dry:AudioNode; effects:AudioNode };
const TAU = 2 * Math.PI;
const lighthouse = {x:473,y:79,z:587};
// Keep the overlapping spray from each trio below tyre and engine transients.
const splashTrim = 10 ** (-3/20);
const unit = (x:number) => Math.min(1, Math.max(0, x));
const ramp = (x:number) => unit(x) ** 2 * (3 - 2 * unit(x));

// The pod owns its jump timing. Only the race currently playing on this
// course listens to its spray events. Coordinates are local to the scenery.
const listeners = new WeakMap<SpeedwayTrack, BayAmbience>();
export function baySplash(track:SpeedwayTrack, p:Point, landing:boolean) {
  listeners.get(track)?.splash(p, landing);
}

// Generate the short mono sources once, only when the coast is selected.
// The two beds are looped, with the far shore out of phase with the near one.
export function baySamples(ctx:AudioContext, pending=generateBaySamples(ctx)) {
  // Direct starts and slow devices can finish the same sequence synchronously.
  for(;;){
    const step=pending.next();
    if(step.done)return step.value;
  }
}

export function* generateBaySamples(ctx:AudioContext) {
  const rate = 24000;
  const {sin, exp, tanh} = Math;
  let seed = 18330;
  const noise = () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 2147483648 - 1);
  function* sample(seconds:number, f:(t:number)=>number) {
    const buffer = ctx.createBuffer(1, Math.round(rate*seconds), rate);
    const data = buffer.getChannelData(0);
    for (let i=0; i<data.length;) {
      const end=Math.min(i+8192,data.length);
      for(;i<end;i++)data[i]=f(i/rate);
      yield;
    }
    return buffer;
  }

  let surge=0, wash=0, foam=0;
  const surf = yield* sample(7, t => {
    const n = noise();
    surge += .022*(n-surge);
    wash += .14*(n-wash);
    foam += .56*(n-foam);
    const wave = .52 + .27*sin(TAU*t*2/7) + .17*sin(TAU*t*3/7 + .5);
    const crest = ramp((wave-.4)*2.3);
    return tanh((1.5+wave)*surge + (.38+.63*wave)*wash + (.07+.52*crest)*(foam-wash))
      * (.33+.55*wave) * unit(Math.min(t,7-t)*35);
  });

  // Preserve the noise sequence for all the remaining race effects.
  seed=119316570;

  // A short slap, a hollow submersion and a curtain of fine droplets.
  let body=0, spray=0;
  const splash = yield* sample(.84, t => {
    const n=noise();
    body += .069*(n-body);
    spray += .6*(n-spray);
    const slap = (sin(TAU*t*(154-280*t))*.6+spray)*exp(-36*t);
    const plume = body*3.9*exp(-7*t)+spray*1.48*ramp(t*13)*exp(-4*t);
    return tanh(slap+plume)*unit(t*420)*unit((.84-t)*9);
  });
  const drops=splash.getChannelData(0);
  for(let i=0;i<152;i++){
    const start=Math.floor((.07+.55*((noise()+1)*.5)**2)*rate);
    const f=TAU*(1400+980*noise());
    for(let j=0;j<1030;j++){
      const t=j/rate;
      drops[start+j]+=.084*sin(f*t*(1+7*t))*exp(-134*t)*unit(t*2300);
    }
  }

  for(let i=0;i<drops.length;i++)drops[i]*=.81;

  const joint = yield* sample(.18,t => unit(900*t)*unit((.18-t)*36)*(
    (.55*sin(TAU*96*t)+.24*sin(TAU*266*t))*exp(-36*t)
    +.45*noise()*exp(-110*t)+.095*sin(TAU*627*t)*exp(-19*t)));

  // The two reeds of the cape horn take slightly different times to speak.
  const beacon = yield* sample(2.84,t => {
    const reed = (f:number) => {
      const phase = TAU*f*(t-.004*(1-exp(-14*t))-.008*t*t);
      return sin(phase)+.57*sin(2*phase)+.27*sin(3*phase)+.105*sin(5*phase);
    };
    return .47*tanh(.94*reed(126)*ramp(t*8)+.68*reed(168.6)*ramp(t*5))
      *exp(-3.6*Math.max(0,t-1.63))*ramp((2.84-t)*4);
  });

  let phase=0;
  const gull=yield* sample(.81,t=>{
    const bend=unit(t/.124);
    const hz=750+338*bend-415*t+38*sin(40*t)+13*noise();
    phase+=TAU*hz/rate;
    return (.37*sin(phase)+.16*sin(phase*2)+.075*sin(phase*3)+.035*noise())
      *ramp(t*14)*ramp((.81-t)*1.68)*(.9+.1*sin(63*t));
  });
  // A bronze clock bell. The paired partials beat slightly as the note
  // decays. Use one buffer for the direct sound and the quieter reflection.
  const bell=yield* sample(2.35,t=>{
    const phase=TAU*392*t;
    const strike=.33*sin(phase*4.18)*exp(-15*t);
    const hum=.26*sin(phase*.5)*exp(-1.1*t);
    const body=.32*(sin(phase)+sin(phase*1.002))*exp(-1.75*t);
    const rim=(.27*sin(phase*1.19)+.21*sin(phase*2.01))*exp(-3*t);
    return tanh(strike+hum+body+rim)*unit(t*280)*unit((2.35-t)*6);
  });
  return {surf,splash,joint,beacon,gull,bell};
}

type Samples = ReturnType<typeof baySamples>;
export class BayAmbience {
  private readonly sources = new Set<AudioBufferSourceNode>();
  private readonly send:GainNode;
  private readonly bus:GainNode;
  private readonly near;
  private readonly far;
  private readonly taps:GainNode[]=[];
  private previous?:number;
  private track?:SpeedwayTrack;
  private listener?:Point;
  private right?:Point;
  private diving=false;
  private lastCall=-Infinity;
  private clockStruck=false;
  private lastHorn=-Infinity;
  private horn?:ReturnType<BayAmbience['source']>;
  private splashIndex=0;

  constructor(private mix:BayMixer, private samples:Samples, private direction:number) {
    const {ctx,effects,dry}=mix;
    this.bus=ctx.createGain();
    this.bus.connect(effects);
    this.near=this.loop(samples.surf,.73,0);
    this.far=this.loop(samples.surf,-.71,3.4);
    // Reflect just the vehicle. Disconnect this one send on course change.
    this.send=ctx.createGain();
    dry.connect(this.send);
    for(const [delay,side,hz] of [[.051,-.84,3600],[.091,.81,2600],[.153,-.54,1520]]){
      const tap=ctx.createDelay(.2), wall=ctx.createBiquadFilter();
      const gain=ctx.createGain(), pan=ctx.createStereoPanner();
      tap.delayTime.value=delay;
      wall.frequency.value=hz;
      gain.gain.value=0;
      pan.pan.value=side*direction;
      this.send.connect(tap).connect(wall).connect(gain).connect(pan).connect(this.bus);
      this.taps.push(gain);
    }
  }

  private source(buffer:AudioBuffer, side:number) {
    const {ctx}=this.mix;
    const src=ctx.createBufferSource(), level=ctx.createGain(), pan=ctx.createStereoPanner();
    src.buffer=buffer;
    pan.pan.value=side;
    src.connect(level).connect(pan).connect(this.bus);
    this.sources.add(src);
    src.onended=()=>this.sources.delete(src);
    return {src,level,pan};
  }

  private loop(buffer:AudioBuffer, side:number, offset:number) {
    const {src,level,pan}=this.source(buffer,side*this.direction);
    src.loop=true;
    level.gain.value=0;
    src.start(0,offset);
    let last=0;
    return (volume:number, rate:number, bearing?:number)=>{
      if(!last && !volume)return;
      const t=this.mix.ctx.currentTime;
      level.gain.setTargetAtTime(volume,t,.085);
      if(volume){
        src.playbackRate.setTargetAtTime(rate,t,.075);
        if(bearing!==undefined)pan.pan.setTargetAtTime(bearing,t,.06);
      }
      last=volume;
    };
  }

  private play(buffer:AudioBuffer, level:number, rate:number, side:number, delay=0) {
    const shot=this.source(buffer,side);
    shot.level.gain.value=level;
    shot.src.playbackRate.value=rate;
    shot.src.start(this.mix.ctx.currentTime+delay);
    return shot;
  }

  private spatial(p:Point) {
    const car=this.listener!, right=this.right!;
    const x=p.x*this.direction-car.x, y=p.y-car.y, z=p.z-car.z;
    const distance=Math.max(1,Math.hypot(x,y,z));
    return {distance, side:.94*(x*right.x+y*right.y+z*right.z)/distance};
  }

  splash(p:Point, landing:boolean) {
    if(!this.diving)return;
    const {distance,side}=this.spatial(p);
    const near=1-ramp((distance-32)/177);
    if(!near)return;
    const rate=(landing?.85:1.12)+.072*Math.sin(2.43*this.splashIndex++);
    this.play(this.samples.splash,(landing?.21:.118)*near*splashTrim,rate,side);
  }

  update(track:SpeedwayTrack, car:Point, s:number, speed:number, _dt:number, lap:number) {
    const {ctx}=this.mix, t=ctx.currentTime;
    if(!this.track){
      this.track=track;
      listeners.set(track,this);
    }
    // Sound emitters use the local coordinates of the scenery group.
    const scale=track.course.metresPerUnit??1;
    this.listener={x:car.x/scale,y:car.y/scale,z:car.z/scale};
    this.right=track.sampleAt(s).right;
    s/=scale;
    const length=track.totalLength/scale;
    this.diving=lap===track.course.laps;
    const d=this.direction;
    const line=Math.min(s,length-s);
    const [start,end]=track.course.gallery!;
    const gallery=ramp((s-start+5)/10)*ramp((end+5-s)/10);
    const tunnel=ramp((s-end+5)/10)*ramp((track.tunnelExit/scale+4-s)/9);
    const shore=ramp((s-2250)/280)*ramp((length-s)/170);
    const sea=(1-tunnel)*(1-.5*gallery)*(.76*shore+.54*(1-ramp((line-80)/210)));
    this.near(.102*sea,1);
    this.far(.051*sea,.84);

    // Vaulted openings every 27 local units interrupt the seaward return.
    const pier=(.5+.5*Math.cos(TAU*(s-start)/((end-start)/8)))**4;
    const cliff=ramp((s-2220)/135)*ramp((3760-s)/165);
    const town=ramp((s-80)/80)*ramp((730-s)/90);
    const arch=1-ramp(Math.abs(s-1249)/21);
    const tower=1-ramp(Math.min(Math.abs(s-4788),Math.abs(s-4978))/26);
    const vault=ramp((s-3294)/9)*ramp((3388-s)/9)+ramp((s-3465)/9)*ramp((3548-s)/9);
    const stone=arch+tower+.8*vault;
    this.taps[0].gain.setTargetAtTime(.11*cliff+.1*town+.15*stone+.1*gallery,t,.026);
    this.taps[1].gain.setTargetAtTime(.075*town+.17*stone+gallery*(.04+.26*pier)+.15*tunnel,t,.018);
    this.taps[2].gain.setTargetAtTime(.05*gallery+.17*tunnel,t,.048);

    // The light first comes into view ahead, then moves across the
    // windscreen. Follow the actual angle even if the driver lifts off.
    if(this.horn){
      if(!this.sources.has(this.horn.src))this.horn=undefined;
      else {
        const {side,distance}=this.spatial(lighthouse);
        this.horn.pan.pan.setTargetAtTime(side,t,.046);
        this.horn.level.gain.setTargetAtTime(.086*unit(160/distance),t,.065);
      }
    }
    const last=this.previous;
    this.previous=s;
    if(last===undefined || speed<2 || Math.abs(s-last)>32)return;
    const crossed=(mark:number)=>(last<mark && s>=mark)||(last>mark && s<=mark);
    // Ring once as the tower clears the casino on the final lap.
    if(this.diving && !this.clockStruck && s>last && crossed(151)){
      this.clockStruck=true;
      const {side}=this.spatial({x:-7,y:56,z:-248});
      this.play(this.samples.bell,.078,1,side);
      this.play(this.samples.bell,.019,.997,-side,.184);
    }
    if(s>4190 && s<length-90){
      const mark=4228+47*Math.round(((s+last)*.5-4228)/47);
      if(mark>=4228 && mark<length-120 && crossed(mark)){
        const velocity=unit(speed/88);
        const level=.188*Math.sqrt(velocity);
        this.play(this.samples.joint,level,.86+.17*velocity,-.18*d);
        this.play(this.samples.joint,.79*level,.94+.2*velocity,.18*d,2.9/speed);
      }
    }
    if(crossed(3770) && t>this.lastHorn+12 && s>last){
      this.lastHorn=t;
      const {side}=this.spatial(lighthouse);
      this.horn=this.play(this.samples.beacon,.046,1,side);
      this.play(this.samples.beacon,.014,.996,-.58*d,.314);
    }
    if((crossed(3050)||crossed(4860)) && t>this.lastCall+9 && s>last && !this.diving){
      this.lastCall=t;
      this.play(this.samples.gull,.066,1+.03*lap,d*.53);
      this.play(this.samples.gull,.048,.87+.02*lap,d*.82,.62);
    }
  }

  duck(at:number, end:number) {
    this.bus.gain.setTargetAtTime(.49,at,.032);
    this.bus.gain.setTargetAtTime(1,end-.035,.16);
  }

  clearVoice() {
    const t=this.mix.ctx.currentTime;
    this.bus.gain.cancelScheduledValues(t);
    this.bus.gain.setTargetAtTime(1,t,.12);
  }

  stop() {
    if(this.track)listeners.delete(this.track);
    this.diving=false;
    this.mix.dry.disconnect(this.send);
    const t=this.mix.ctx.currentTime;
    this.bus.gain.setTargetAtTime(0,t,.009);
    for(const src of this.sources)src.stop(t+.06);
    this.sources.clear();
  }
}
