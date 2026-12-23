import * as T from 'three';
import type {AIPackManager} from './ai';
import type {PlayerCarPhysics} from './physics';
import type {SpeedwayTrack} from './track';

// Starting distances in race metres. Each four-second cut follows a
// contender in the repeatable field. The normal race AI decides the passes.
const reels:Record<string,[number,number,number,number]>={
  '777':[200,6,13,30],
  cairn:[255,30,15,14],
  redrock:[690,30,13,37],
  coast:[755,32,15,0],
  harbour:[4600,23,26,23]
};

export class Attract {
  private ticks=0;
  private aim=new T.Vector3();
  private rail?:ReturnType<SpeedwayTrack['sampleAt']>;
  constructor(private spectator:PlayerCarPhysics){}
  start(track:SpeedwayTrack,pack:AIPackManager){
    this.ticks=0;
    const [start]=reels[track.course.id];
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
  frame(camera:T.PerspectiveCamera,track:SpeedwayTrack,pack:AIPackManager,reduced:boolean,angle?:number,shotTime=0){
    const shot=reduced?0:angle??Math.min(2,Math.floor(this.ticks/480));
    const t=T.MathUtils.smootherstep((angle===undefined?this.ticks-480*shot:shotTime*120)/480,0,1);
    const car=pack.cars[reels[track.course.id][shot+1]];
    const portrait=camera.aspect<1.1;
    const extra=portrait?4:0;
    // Stay above roof height and inside the barriers, including on banked turns.
    const distance=shot===1?11+extra:-((shot===2?19:10)+extra);
    const rail=track.sampleAt(car.s+distance,this.rail);
    const drift=reduced?0:2*t-1;
    const offset=shot===0?car.lateral*.55+track.direction*drift*2:
      shot===1?track.direction*(4-5*t):track.direction*(-7+5*t);
    const limit=track.halfWidthAt(car.s+distance)-1.5;
    camera.position.copy(rail.pos).addScaledVector(rail.right,T.MathUtils.clamp(offset,-limit,limit))
      .addScaledVector(rail.up,shot===0?3.4-.55*drift:shot===1?3.4+1.8*t:10-5*t);
    camera.up.set(0,1,0).lerp(rail.up,.4).normalize();
    this.aim.copy(car.visual.root.position).addScaledVector(rail.up,1.05)
      .addScaledVector(rail.tangent,shot===1?-1:shot===2?5:2.5);
    camera.lookAt(this.aim);
    camera.fov=(shot===2?48:57)+(portrait?12:0);
    camera.updateProjectionMatrix();
    return car;
  }
}
