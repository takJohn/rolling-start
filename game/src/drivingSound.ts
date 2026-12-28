import type {ArcadeAudio} from './audio';
import type {SpeedwayTrack} from './track';
import {MPS_TO_MPH,type PlayerCarPhysics} from './physics';

// All race modes use the same tyre, shift and throttle cues. LAN passes
// the local player's interpolated car, split screen passes each seat in turn.
export function drivingSound(audio:ArcadeAudio,p:PlayerCarPhysics,track:SpeedwayTrack,
  gas:number,brake:number,seat?:number,active=true){
  if(p.transmission==='AT'&&p.reversing){gas=brake;brake=0}
  audio.updateEngine(p.rpm,p.speed*MPS_TO_MPH,
    p.spinning?Math.sin(p.heading):p.isDrifting?p.driftAngle:0,active,{
      airborne:p.crash.flying,throttle:gas>.05,brake:brake>.05,
      gasAmount:gas,brakeAmount:brake,rearSlip:p.rearSlip,frontScrub:p.frontScrub,
      spinYaw:p.spinning?p.heading-p.travelHeading:undefined,
      slipAngle:p.driftAngle+Math.atan2(p.lateralVel,Math.max(15,p.speed)),
      intakeRise:p.intakeRise,shiftCue:p.shiftCue,gear:p.gear,overRev:p.overRev,
      draft:p.draftStrength,steering:p.steerInput,tunnel:track.tunnelShade(p.s),
      curb:Math.abs(p.lateral)>track.halfWidthAt(p.s)
    },seat);
}
