import {lanPaintOrder} from '../src/lanGrid.ts';
import {Group,MathUtils} from 'three';
import {SpeedwayTrack,bluewater} from '../src/track.ts';
import {cairn} from '../src/cairn.ts';
import {redrock} from '../src/redrock.ts';
import {coast} from '../src/coast.ts';
import {harbour} from '../src/harbour.ts';
import {AIPackManager} from '../src/ai.ts';
import {AI_LIVERIES,PLAYER_LIVERY} from '../src/carMesh.ts';
import {PlayerCarPhysics,GRID_DISTANCE,ROLLING_START_SECONDS,DRAFT_MIN_SPEED} from '../src/physics.ts';

const courses=[bluewater,cairn,redrock,coast,harbour];
const paint=[PLAYER_LIVERY,...AI_LIVERIES];
export const numbers=paint.map(c=>c.number);
const step=1/120;
class Road extends SpeedwayTrack { buildMeshes(){} }
const noDamage={reset(){},contact(){}};
const round=n=>Math.round(n*1000)/1000;
const crash=c=>c.active?[c.time,c.duration,c.side,c.pitch]:null;
const properties='speed lateralVel steerInput heading driftAngle rearSlip frontSlip gasAmount rpm gear neutral reversing rollingBack maneuvering wheelLock spinning turnFrom isDrifting isDrafting wake lap wheelDistance shiftWindow'.split(' ');
export class Race {
 constructor(drivers,course,mirror,world){
  const t=this.track=world?.track??new Road({...courses[course],scenery:()=>()=>{}});
  if(!world)t.setMirror(mirror);
  this.pack=world?.pack??new AIPackManager(noDamage,()=>({root:new Group(),damage:noDamage}));
  this.king=world?.king;
  this.proxyStart=this.king?this.pack.cars.length-1:0;
  this.pack.resetForRollingStart(t,Math.random(),GRID_DISTANCE,!!this.king);
  this.drivers=drivers;
  const paints=lanPaintOrder(drivers.map((d,i)=>({paint:d.paint??i})));
  this.numbers=this.king?[numbers[0],numbers.at(-1),...numbers.slice(1,-1)]:numbers.map((n,i)=>i<paints.length?numbers[paints[i]]:n);
  // Copy the course's actual rear grid slots before the AI proxies move.
  this.slots=drivers.map((d,i)=>{
   const slot=40-(d.grid??40-i);
   const c=this.pack.cars[this.proxyStart+slot-1];
   return slot ? {offset:c.totalDistance-GRID_DISTANCE,lane:c.lateral}
               : {offset:0,lane:3.5*t.direction};
  });
  this.players=drivers.map(d=>{
   const p=new PlayerCarPhysics();
   p.resetForRollingStart(t,d.gear,GRID_DISTANCE);

   Object.assign(d,{input:{},lapStart:0,impact:0,retired:false});
   return p;
  });
  this.pace=this.players[this.slots.findIndex(s=>s.offset===0)];
  this.field=this.king?[...this.players,...this.pack.cars.slice(0,-1)]:[this.players[0],...this.pack.cars];
  this.players.forEach((p,i)=>this.field[i]=p);
  this.ticks=-120*ROLLING_START_SECONDS;
  this.finish=new Map();
  this.limit=600;
  this.grid();
 }
 grid(){
  this.players.forEach((p,i)=>{
   const {offset,lane}=this.slots[i];
   p.totalDistance=this.pace.totalDistance+offset;
   p.s=this.track.wrapS(p.totalDistance);
   p.speed=this.pace.speed;
   p.lateral=lane;
   p.lateralVel=0;
   p.syncTransform(this.track);
  });
 }
 get time(){return this.ticks*step}
 get done(){return this.time>=this.limit||this.drivers.every((d,i)=>d.retired||this.finish.has(i))}
 tow(p){
  if(p.speed<=DRAFT_MIN_SPEED||p.wrongWay||p.turning)return 0;
  let result=0;
  for(const c of this.field){
   if(c===p||c.speed<=DRAFT_MIN_SPEED||c.crash.flying)continue;
   const gap=this.track.wrapS(c.s-p.s);
   if(gap>4.8&&gap<45)result=Math.max(result,(1-MathUtils.smoothstep(gap,6,45))*(1-MathUtils.smoothstep(Math.abs(p.lateral-c.lateral),.55,2.6+gap*.027)));
  }
  return result;
 }
 tick(){
  const {players,drivers,pack,track,field}=this;
  const racing=this.ticks>=0;
  const before=field.map(c=>c.totalDistance);
  // Give AI traffic queries a live proxy for each additional driver.
  for(let i=1;i<players.length;i++){
   const p=players[i],c=pack.cars[this.proxyStart+i-1];
   Object.assign(c,{s:p.s,totalDistance:p.totalDistance,lateral:p.lateral,speed:p.speed,slip:p.bodyYaw,gear:p.gear,crash:p.crash});
   pack.lateralSpeed[this.proxyStart+i-1]=p.lateralVel;
  }
  const hit=pack.update(step,track,racing?players[0]:this.pace,racing,players.length-1,this.proxyStart);
  // Sample the virtual controller at 40 Hz independent of display refresh.
  if(this.king&&racing&&this.ticks%3===0&&!this.finish.has(1))
   drivers[1].input=this.king.drive(players[1],field,step*3);
  for(let i=0;i<players.length;i++){
   const p=players[i],d=drivers[i];
   if(i&&racing){
    const c=pack.cars[this.proxyStart+i-1];
    d.impact=Math.max(d.impact,Math.abs(c.speed-p.speed)/30);
    p.speed=c.speed;p.lateral=c.lateral;p.lateralVel=pack.lateralSpeed[this.proxyStart+i-1];
    // Contact separation cannot silently cross a timing gate.
    if(c.totalDistance<p.totalDistance){p.totalDistance=c.totalDistance;p.s=c.s}
   }
   // A held brake means reverse at rest in AT. Inactive drivers should
   // stop, even if the last packet arrived while already reversing.
   const coast=this.finish.has(i);
   if(coast)d.input={};
   const park=d.retired||d.input.park;
   if(park)p.reversing=false;
   const input=park?{brake:p.speed>0}:d.input;
   const ev=p.update(step,input,track,!racing||coast,racing&&!coast?this.tow(p):0);
   d.impact=Math.max(d.impact,ev.wallHitIntensity,i?0:hit.playerCollisionIntensity);
   if(!coast&&ev.lapCompleted)d.lapStart=this.time+step;
   d.input.shiftUpPressed=d.input.shiftDownPressed=false;
   if(d.input.selectedGear!==0&&d.input.selectedGear!==-1)delete d.input.selectedGear;
  }
  if(!racing)this.grid();
  const line=track.totalLength*track.course.laps;
  if(racing)field.forEach((c,i)=>{
   if(this.finish.has(i)||c.totalDistance<line||drivers[i]?.retired)return;
   if(i<players.length&&c.lap<=c.totalLaps)return;
   const time=this.time+step*MathUtils.clamp((line-before[i])/Math.max(.00001,c.totalDistance-before[i]),0,1);
   this.finish.set(i,time);
   if(i<players.length)this.limit=Math.min(this.limit,time+60);
  });
  this.ticks++;
 }
 snapshot(i){
  const p=this.players[i],d=this.drivers[i],pack=this.pack;
  const order=this.field.map((_,k)=>k).sort((a,b)=>{
   const x=this.finish.get(a),y=this.finish.get(b);
   if(x!==undefined||y!==undefined)return (x??Infinity)-(y??Infinity);
   return Number(!!this.drivers[a]?.retired)-Number(!!this.drivers[b]?.retired)||this.field[b].totalDistance-this.field[a].totalDistance;
  });
  const cars=this.field.map((c,j)=>{
   const human=j<this.players.length,k=j-1-Number(!!this.king);
   const spin=human?0:pack.spinTime[k];
   const yaw=human?c.bodyYaw:c.slip-Math.atan2(pack.lateralSpeed[k],Math.max(35,c.speed))+(spin?pack.spinSide[k]*spin*5:0);
   return [round(c.totalDistance),round(c.lateral),round(yaw),round(c.speed),human?+(this.drivers[j].input.brakeAmount>.05):+pack.slowing[k],crash(c.crash)];
  });
  const impact=d.impact;d.impact=0;
  return {time:this.time,limit:this.limit,cars,order,lapTime:Math.max(0,this.time-d.lapStart),impact,
   mine:Object.fromEntries(properties.map(k=>[k,p[k]])),finished:this.finish.has(i),
   times:order.map(j=>this.finish.get(j)??null),numbers:this.numbers};
 }
}
