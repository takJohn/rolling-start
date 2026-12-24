import type { PlayerCarPhysics } from './physics';

type Chassis = Pick<PlayerCarPhysics, 'frontScrub' | 'frontLoad' | 'rearSlip' | 'isDrifting' | 'yawRate' | 'speed'>;
type Motor = GamepadHapticActuator & { readonly effects?: readonly string[] };
type Device = { index: number; id: string; motor: Motor; failed: boolean };

// A higher-priority cue can interrupt a pulse, so a wall hit never feels like grip returning.
enum Cue { Slip, Brake, Shift, Breakaway, Grip, Impact }
const unit = (x: number) => Math.min(1, Math.max(0, x));

export class RaceHaptics {
  private device?: Device;
  private cue = Cue.Slip;
  private remaining = 0;
  private sliding?: boolean;
  private loaded = false;
  private load = 0;

  connect(pad?: Gamepad | null) {
    let motor: Motor | undefined;
    try {
      if (pad?.connected) motor = pad.vibrationActuator;
      if (typeof motor?.playEffect !== 'function' || (motor.effects && !motor.effects.includes('dual-rumble'))) {
        motor = undefined;
      }
    } catch { motor = undefined; }
    // Polling may return fresh snapshots of the same physical controller.
    if (pad && motor && this.device && this.device.index === pad.index && this.device.id === pad.id) {
      this.device.motor = motor;
      return;
    }
    if (this.device) this.stop();
    this.device = pad && motor ? { index: pad.index, id: pad.id, motor, failed: false } : undefined;
  }

  async test(){
    const device=this.device;
    if(!device || device.failed)return false;
    this.stop();
    this.remaining=240;
    try{
      const result=await device.motor.playEffect('dual-rumble',{
        duration:240,startDelay:0,strongMagnitude:.48,weakMagnitude:.28
      });
      return this.device===device && result!=='preempted';
    }catch{return false}
  }

  stop() {
    const motor = this.device?.motor;
    if (motor && this.remaining > 0) {
      try {
        const reset = motor.reset ? motor.reset() : motor.playEffect('dual-rumble',
          { duration: 0, strongMagnitude: 0, weakMagnitude: 0 });
        void reset?.catch(() => {});
      } catch { /* A disconnected pad can already be unavailable. */ }
    }
    this.remaining = this.load = 0;
    this.sliding = undefined;
    this.loaded = false;
  }

  update(dt: number, car: Chassis, hitIntensity = 0, perfectShift = false) {
    if (!this.device || this.device.failed || dt <= 0) return;
    this.remaining -= dt * 1000;
    const push = unit(car.frontScrub);
    const slip = unit(car.rearSlip);
    const spin = unit(Math.abs(car.yawRate) / 5);
    // Lifting alone transfers up to .16 load. Its rise is slower than even a short pedal tap.
    const rise = (car.frontLoad - this.load) / dt;
    const braking = car.frontLoad > .24 || (this.sliding !== undefined && rise > 5);
    if (hitIntensity > .1) {
      const hit = unit(hitIntensity);
      this.pulse(Cue.Impact, 80 + Math.round(90 * hit), .42 + .58 * hit, .3 + .63 * hit);
    } else if (car.isDrifting && this.sliding === false) {
      this.pulse(Cue.Breakaway, 78, .15 + .14 * slip, .41 + .29 * spin);
    } else if (!car.isDrifting && this.sliding && car.speed > 30) {
      this.pulse(Cue.Grip, 53, .45, .11);
    } else if (perfectShift) {
      // Let the motors spin up into the 36 ms casing knock.
      this.pulse(Cue.Shift, 48, .33, .27, 0, 18);
    } else if (car.isDrifting && slip > .08) {
      this.pulse(Cue.Slip, 75, .055 * slip, .045 + .26 * slip + .055 * spin);
    } else if (braking && !this.loaded && car.speed > 15) {
      this.pulse(Cue.Brake, 46, .16 + .17 * unit(rise / 19), .045);
    } else if (push > .1 && car.speed > 30 && !car.isDrifting) {
      // Short low pulses close together as front grip runs out.
      this.pulse(Cue.Slip, 48, .08 + .24 * push, .035, 65 - 50 * push);
    }
    // A light tap can cross the rise threshold several ticks before reaching peak load.
    this.loaded = braking || (this.loaded && (car.frontLoad > .17 || rise > .1));
    this.load = car.frontLoad;
    this.sliding = car.isDrifting;
  }

  private pulse(cue: Cue, duration: number, strongMagnitude: number, weakMagnitude: number, gap = 0, startDelay = 0) {
    const device = this.device;
    if (!device || (this.remaining > 0 && cue <= this.cue)) return;
    this.cue = cue;
    this.remaining = startDelay + duration + gap;
    // Some browsers expose the API but reject effects. Silence that connection only.
    try {
      void device.motor.playEffect('dual-rumble', { startDelay, duration, strongMagnitude, weakMagnitude })
        ?.catch(() => { device.failed = true; });
    } catch { device.failed = true; }
  }
}
