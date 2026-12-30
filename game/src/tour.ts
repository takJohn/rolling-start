import * as T from 'three';
import type {SpeedwayTrack} from './track';

// Authored road distances. Each shot lasts seven seconds. The camera rides a
// separate rail so browsing cannot affect the race grid, clocks or records.
type Shot=[start:number,end:number,height:number,endHeight:number,side:number,lookAhead:number,pan:number,fov:number];
const reels:Record<string,Shot[]>={
  'bluewater':[
    [-96,88,76,29,-43,229,20,55],
    [575,714,3,2,3,42,0,69],
    [816,979,9,30,-10,82,14,58],
    [62,211,4,3,-4,96,21,60]
  ],
  cairn:[
    [725,898,28,4,-8,91,0,53],
    [425,608,63,41,-43,160,13,55],
    [1024,1198,7,24,6,92,31,56],
    [1800,1970,5,3,-4,54,2,58]
  ],
  redrock:[
    [895,1127,98,61,39,148,-28,59],
    [1540,1765,3,4,-4,75,0,59],
    [1203,1355,4,2,4,50,0,67],
    [2710,2930,42,21,14,95,-6,60]
  ],
  coast:[
    [4610,4750,88,44,-102,157,26,57],
    [-46,137,3,4,5,57,-7,59],
    [896,1100,9,4,-4,66,7,65],
    [3910,4110,63,34,32,110,2,60]
  ],
  harbour:[
    [-160,57,47,23,2,195,25,63],
    [1060,1280,4,3,-4,74,4,59],
    [4930,5160,3,4,4,72,-8,66],
    [10220,10495,9,4,-3,132,0,59]
  ]
};

export class Tour {
  s=0;
  focus=new T.Vector3();
  private elapsed=0;
  private last=-1;
  reset(){this.elapsed=0;this.last=-1}
  frame(camera:T.PerspectiveCamera,track:SpeedwayTrack,dt:number,still:boolean){
    if(!still)this.elapsed+=dt;
    const shots=reels[track.course.id],duration=7;
    const index=Math.floor(this.elapsed/duration)%shots.length;
    const t=still?.5:(this.elapsed%duration)/duration;
    const [a,b,h,k,side,lead,pan,fov]=shots[index];
    const unit=track.course.metresPerUnit??1;
    const mirror=track.direction;
    this.s=track.wrapS((a+(b-a)*t)*unit);
    const road=track.sampleAt(this.s);
    this.focus.copy(road.pos);
    camera.position.copy(road.pos)
      .addScaledVector(road.up,(h+(k-h)*t)*unit)
      .addScaledVector(road.right,mirror*unit*side*(1-.65*t));
    const target=track.trackToWorld(this.s+lead*unit,mirror*unit*pan,unit*3.6);
    camera.up.set(0,1,0).lerp(road.up,.25).normalize();
    camera.lookAt(target);
    camera.fov=fov+(camera.aspect<1?9:0)-3*t;
    camera.updateProjectionMatrix();
    if(this.last!==index&&!still){
      document.querySelector('#game-canvas')?.animate([{opacity:.28},{opacity:1}],{duration:380});
    }
    this.last=index;
  }
}

