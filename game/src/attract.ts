import * as T from 'three';
import type {AIPackManager} from './ai';
import type {PlayerCarPhysics} from './physics';
import type {SpeedwayTrack} from './track';

type View='chase'|'front'|'crane';
export type CreditCamera={view:View,seconds:number,driver:number,start?:number};
type Reel={start:number,drivers:[number,number,number]};
// Race metres and grid indices, not door numbers. Each four-second cut
// includes the exit of a natural slide. The race AI still decides the passes.
const reels:Record<string,Reel>={
  'bluewater':   {start:410, drivers:[29,33,26]},
  cairn:   {start:1100,drivers:[4,25,10]},
  redrock: {start:2520,drivers:[26,25,20]},
  coast:   {start:755, drivers:[6,0,10]},
  harbour: {start:5650,drivers:[0,10,32]}
};
const views:View[]=['chase','front','crane'];

export class Attract {
  private ticks=0;
  private aim=new T.Vector3();
  private rail?:ReturnType<SpeedwayTrack['sampleAt']>;
  constructor(private spectator:PlayerCarPhysics){}
  start(track:SpeedwayTrack,pack:AIPackManager,start=reels[track.course.id].start){
    this.ticks=0;
    // Keep the unrendered player well clear of the field and its wake.
    this.spectator.resetForRollingStart(track,'MT',start-600);
    this.spectator.lateral=1000;
    pack.resetForRollingStart(track,0,start);
    for(const car of pack.cars){
      car.speed=81-car.id%5*2;
      car.gear=4;
    }
    this.rail=track.sampleAt(start);
  }
  step(dt:number,track:SpeedwayTrack,pack:AIPackManager){
    pack.update(dt,track,this.spectator,true);
    this.ticks++;
  }
  frame(camera:T.PerspectiveCamera,track:SpeedwayTrack,pack:AIPackManager,reduced:boolean,credit?:CreditCamera,shotTime=0){
    const reel=reels[track.course.id];
    const cut=Math.min(2,Math.floor(this.ticks/480));
    const view=reduced?'chase':credit?.view??views[cut];
    const id=credit ? credit.driver : reel.drivers[reduced?0:cut];
    const car=pack.cars[id];
    const phase=credit?shotTime/credit.seconds:(this.ticks-480*cut)/480;
    const t=reduced ? .5 : T.MathUtils.smootherstep(phase,0,1);
    const front=view==='front',crane=view==='crane',portrait=camera.aspect<1.1;
    // Move along the road instead of rotating with the sliding chassis.
    // The three-quarter front view holds one side to reveal countersteer.
    const distance=(front?1:-1)*((front?10+1.5*t:crane?18-5*t:10-1.5*t)+(portrait?4:0));
    const rail=track.sampleAt(car.s+distance,this.rail);
    const side=reduced?0:front?5-2*t:crane?-7+6*t:2.8-4*t;
    const offset=car.lateral*(crane ? .4 : .72)+track.direction*side;
    const limit=track.halfWidthAt(car.s+distance)-1.5;
    camera.position.copy(rail.pos).addScaledVector(rail.right,T.MathUtils.clamp(offset,-limit,limit))
      .addScaledVector(rail.up,front?3.1+1.25*t:crane?11-5*t:3.9-1.05*t);
    camera.up.set(0,1,0).lerp(rail.up,.4).normalize();
    this.aim.copy(car.visual.root.position).addScaledVector(rail.up,credit ? .85 : 1.05)
      .addScaledVector(rail.tangent,credit?0:front?-.8:crane?3:1.6);
    camera.lookAt(this.aim);
    camera.fov=(crane?48:front?49:54)+(portrait?12:0);
    camera.updateProjectionMatrix();
    return car;
  }
}
