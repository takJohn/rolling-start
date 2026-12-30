import type {SpeedwayTrack} from './track';
import type {PlayerCarPhysics,InputState} from './physics';

const clamp=(v:number,limit=1)=>Math.min(limit,Math.max(-limit,v));
type Traffic={s:number;speed:number;lateral:number};
// Tuned against simulated laps. Preview, turn-in and gear hold are seconds.
// The remaining values control drift onset, line, lock, braking load and recovery.
const setups:Record<string,number[]>={
  'bluewater':[0.7, 0.07, 0.8, 1.37, 0.26, 0.4, 57.77, 0.94],
  'cairn':[0.59, 0.3, 0.76, 1.33, 0.11, 0.79, 98, 0.7],
  'redrock':[0.75, 0.15, 0.83, 0.72, 0.09, 0.58, 98, 0.48],
  'coast':[0.77, 0.28, 0.97, 1.29, 0.3, 0.5, 98, 0.77],
  'harbour':[0.87, 0.13, 0.64, 1.1, 0.15, 0.4, 90.8, 0.96],
};
export class King {
  private entry=0;
  private side=0;
  private cooldown=0;
  private steering=0;
  private line=0;
  constructor(private track:SpeedwayTrack,private tune=setups[track.course.id]??setups['bluewater']){}
  drive(p:PlayerCarPhysics,field:Traffic[],dt:number):InputState{
    const t=this.track,x=p.s,v=p.speed,y=p.lateral,vy=p.lateralVel;
    const [lead,early,minimum,gain,hold,power,maxLoad,wait]=this.tune;
    const k=t.sampleAt(x,true).curvature;
    const ahead=t.sampleAt(x+v*lead,true).curvature;
    const soon=t.sampleAt(x+v*early,true).curvature;
    const next=t.sampleAt(x+v*.1,true).curvature;
    const width=Math.min(t.halfWidthAt(x),t.halfWidthAt(x+v*.45))-2.1;
    let aim=width*Math.tanh((ahead*.65+soon*.35)*480*gain);
    let targetSpeed=99;
    for(let j=1;j<=15;j++){
      const d=v*j*.14;
      const bend=Math.abs(t.sampleAt(x+d,true).curvature);
      if(bend>.013)targetSpeed=Math.min(targetSpeed,Math.sqrt(maxLoad/bend+Math.max(0,d-v*.22)*54));
    }
    const brake=clamp((v-targetSpeed)*.4);
    // Cover one line on a straight, then hold it as the car draws alongside.
    if(Math.abs(ahead)<.001&&Math.abs(k)<.001&&field[0]!==p){
      const challenger=field[0],gap=t.wrapS(x-challenger.s);
      if(gap>8&&gap<23&&challenger.speed>v&&Math.abs(y-challenger.lateral)<4)
        aim=clamp(challenger.lateral,width*.65);
    }
    const traffic=[];
    for(const c of field){
      if(c===p)continue;
      let d=c.s-x;
      if(d< -t.totalLength*.5)d+=t.totalLength;
      if(d>t.totalLength*.5)d-=t.totalLength;
      if(d< -6||d>45)continue;
      const approaching=d<8+Math.max(0,v-c.speed)*.68;
      traffic.push([c.lateral,approaching?6:0,approaching?0:3.6*(1-d/45)]);
    }
    if(traffic.length){
      let cost=Infinity,best=aim;
      for(let lane=-width;lane<=width;lane+=.6){
        let score=Math.abs(lane-aim)*(.09+Math.min(.4,Math.abs(ahead)*70))+Math.abs(lane-y)*.06+Math.abs(lane-this.line)*.055;
        for(const [l,avoid,tow] of traffic){
          const gap=Math.abs(lane-l);
          score+=Math.max(0,3.35-gap)*avoid-tow*Math.max(0,1-gap*.43);
        }
        if(score<cost){cost=score;best=lane}
      }
      aim=best;
    }
    // Commit to the clear side of the two rows of piers. On the coast
    // stay in the same aisle across the courtyard to avoid a late crossover.
    const rows=t.course.hall?.rows;
    let aisle=false;
    if(rows){
      const unit=t.course.metresPerUnit??1,station=x/unit,half=rows.length/2;
      if(station>rows[0][0]-76&&station<rows[rows.length-1][0]+5){
        aisle=true;
        const bank=station<rows[half-1][0]+5?0:half;
        let row=bank;
        while(row<bank+half-1&&station+v*.19/unit>rows[row][0])row++;
        const side=t.coast||bank?-1:1;
        aim=t.direction*unit*(rows[row][2]+rows[row][2+side])*.5;
      }
    }
    this.line=aim;
    let gear=p.gear;
    while(gear<4&&v>=[0,32.3,51.4,69.6][gear])gear++;
    while(gear>1&&v<[0,0,27,47,65][gear])gear--;
    this.cooldown-=dt;
    const demand=Math.abs(soon)*v*v;
    if(!p.isDrifting&&this.cooldown<=0&&demand>minimum*60&&v>54&&soon*ahead>0&&!p.crash.active){
      this.side=Math.sign(soon);this.entry=hold;this.cooldown=wait;
    }
    let steer=clamp((aim-y-vy*.145)*.21+clamp(next*v*v*.32/20.5)*.94);
    if(this.entry>0){
      this.entry-=dt;
      gear=v>69?3:2;
      steer=this.side*.94;
    }else if(p.isDrifting&&this.side*k>0){
      const offset=this.side*(y+vy*.22);
      const turn=clamp(power+(Math.abs(k)*v*v-50)*.011+(width*.72-offset)*.085);
      steer=this.side*turn;
    }
    if(aisle){
      const target=aim-y-vy*.13;
      steer=clamp(target*.32+clamp(next*v*v*.32/20.5)+Math.sign(k)*.09);
      if(p.isDrifting)steer=clamp(steer*.75+target*.12);
    }
    this.steering+=clamp(steer-this.steering,dt*9);
    const braking=Math.max(0,brake);
    return {throttle:true,brake:braking>.05,left:false,right:false,shiftUpPressed:false,shiftDownPressed:false,
      gasAmount:1,brakeAmount:braking,steerAxis:this.steering,selectedGear:gear};
  }
}
