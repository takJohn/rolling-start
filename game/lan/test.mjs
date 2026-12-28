import './test-championship.mjs';
import {Race} from './race.mjs';
import assert from 'node:assert/strict';
for(let course=0;course<5;course++){
 const drivers=Array.from({length:course===0?8:2},(_,i)=>({gear:i%2?'MT':'AT'}));
 const r=new Race(drivers,course,course%2===1);
 for(const d of drivers)d.input={throttle:true,selectedGear:4};
 for(let i=0;i<1200;i++)r.tick();
 const frame=r.snapshot(1);
 assert.equal(frame.cars.length,40);
 assert(frame.cars.every(c=>c.slice(0,5).every(Number.isFinite)));
 console.log(r.track.course.name,frame.time,frame.cars[0].slice(0,4),frame.cars[1].slice(0,4));
}
import {Room} from './room.mjs';
const room=new Room(['http://192.168.1.2:4178/123456/']);
let now=0;
const send=(id,action,data={})=>room.exchange({id,action,round:room.round,...data},now);
const a=send(null,'join',{name:'Mac',gear:'AT'}).id,b=send(null,'join',{name:'Phone',gear:'AT'}).id;
assert(a&&b&&a!==b);assert(!send(b,'start').host);
assert.equal(send(a,'start').phase,'lobby');
assert.equal(send(b,'course',{course:4}).course,0);
send(a,'ready',{ready:true});send(b,'ready',{ready:true});
assert.equal(send(a,'start').phase,'loading');
send(a,'loaded');assert.equal(send(b,'poll').phase,'loading');
send(b,'loaded');assert.equal(send(a,'poll').phase,'race');
assert(send(null,'join',{name:'Extra'}).error);
const start=performance.now();
let count=0;
while(room.phase==='race'&&now<610000){
 now+=25;
 const states=[a,b].map((id,i)=>{
  const car=room.race.players[i];
  return send(id,'poll',{input:{gasAmount:1,steerAxis:Math.max(-1,Math.min(1,-(car.lateral+(i?3:-3)+car.lateralVel*.17)*.24))}});
 });
 if(count++%40===0){
  assert.deepEqual(states[0].race.order,states[1].race.order);
  assert.deepEqual(states[0].race.cars,states[1].race.cars);
  assert(states[0].race.cars.every(c=>c.slice(0,5).every(Number.isFinite)));
 }
}
console.log('Simulated seconds',now/1000,'wall seconds',(performance.now()-start)/1000,'finish',room.race.finish.get(0),room.race.finish.get(1));
assert.equal(room.phase,'results');assert(room.race.finish.has(0)&&room.race.finish.has(1));
assert.equal(send(b,'reset').phase,'results');
assert.equal(send(b,'rematch').phase,'results');
assert.equal(send(b,'changeCourse').phase,'results');
const replay=send(a,'rematch');
assert.equal(replay.phase,'lobby');assert.equal(replay.course,0);
assert(replay.drivers[0].ready&&!replay.drivers[1].ready);
assert.equal(send(a,'start').phase,'lobby');
send(b,'ready',{ready:true});send(a,'start');send(a,'loaded');send(b,'loaded');
send(a,'retire');send(b,'retire');now+=500;
assert.equal(send(a,'poll').phase,'results');
assert.equal(send(a,'changeCourse').course,1);
assert(room.members.every(m=>!m.ready));
assert.equal(send(a,'course',{course:4,mirror:true}).mirror,true);
send(a,'leave');assert(send(b,'poll').host);
now+=13000;room.advance(now);assert.equal(room.members.length,0);
console.log('Host permissions, two clients, grid, race clock, shared results, reset, host transfer and timeout passed.');

// Menu, timeout, retirement and finishing must not engage automatic reverse.
for(const reason of ['park','timeout','retire','finish']){
 const pair=[{gear:'AT'},{gear:'AT'}];
 const sim=new Race(pair,0,false);
 sim.ticks=0;
 const car=sim.players[1];
 car.s=car.totalDistance=650;car.speed=2;
 if(reason==='retire')pair[1].retired=true;
 if(reason==='finish')sim.finish.set(1,0);
 if(reason==='park')pair[1].input={park:true,brakeAmount:1};
 if(reason==='timeout'){
  const testRoom=new Room([]);
  testRoom.members=pair;pair[1].seen=0;pair[0].seen=501;
  testRoom.advance(501);assert(pair[1].input.park);
 }
 for(let i=0;i<240;i++)sim.tick();
 if(reason==='finish'){
  assert(car.speed>50 && car.totalDistance>700);
  assert.equal(sim.finish.get(1),0);
 }else assert.equal(car.speed,0,reason);
 assert(!car.reversing,reason);
 if(reason==='park'){
  pair[1].input={brakeAmount:1};
  for(let i=0;i<60;i++)sim.tick();
  assert(car.reversing&&car.signedSpeed<0);
  pair[1].input={park:true,brakeAmount:1};
  for(let i=0;i<120;i++)sim.tick();
  assert(!car.reversing&&car.speed===0);
 }
}
console.log('Inactive AT drivers stop, deliberate reverse and parking from reverse passed.');

// The lobby draw is authoritative. Exercise each track in both directions,
// moving the pace reference between drivers and never reordering their cars.
for(let size=2;size<=8;size++){
 const lobby=new Room([]);
 const call=(id,action,data={})=>lobby.exchange({id,action,round:lobby.round,...data},0);
 const ids=Array.from({length:size},(_,i)=>call(null,'join',{name:'Driver '+i}).id);
 const host=ids[0];
 const numbers=call(host,'poll').drivers.map(d=>d.number);
 let previous=[];
 for(let round=0;round<10;round++){
  const grid=call(host,'poll').drivers.map(d=>d.grid);
  assert.deepEqual([...grid].sort((a,b)=>b-a),ids.map((_,i)=>40-i));
  assert(grid.every((pos,i)=>pos!==previous[i]));
  call(host,'course',{course:round%5,mirror:round>=5});
  for(const id of ids)assert.deepEqual(call(id,'ready',{ready:true}).drivers.map(d=>d.grid),grid);
  assert.equal(call(host,'start').phase,'loading');
  for(const id of ids)call(id,'loaded');
  assert.equal(call(host,'poll').phase,'race');
  const race=lobby.race;
  const offsets=race.players.map(p=>p.totalDistance-race.pace.totalDistance);
  const lanes=race.players.map(p=>p.lateral);
  for(let tick=0;tick<=600;tick++){
   if(tick%60===0){
    const state=race.snapshot(0);
    assert.deepEqual(state.numbers.slice(0,size),numbers);
    assert.equal(new Set(state.numbers).size,40);
    race.players.forEach((p,i)=>{
     assert.equal(state.order.indexOf(i)+1,grid[i]);
     assert.equal(Math.sign(p.lateral)*race.track.direction,grid[i]%2?-1:1);
     assert.equal(p.lateral,lanes[i]);
     assert.equal(p.lateralVel,0);
     assert(Math.abs(p.totalDistance-race.pace.totalDistance-offsets[i])<1e-6);
     assert.equal(p.speed,race.pace.speed);
     assert.equal(p.lap,1);
    });
   }
   if(tick<600)race.tick();
  }
  assert.equal(race.time,0);
  race.tick();
  assert(race.players.every(p=>p.speed>60&&p.lap===1));
  previous=grid;
  call(host,'reset');
 }
 call(host,'leave');
 const survivors=call(ids[1],'poll').drivers;
 assert.deepEqual(survivors.map(d=>d.number),numbers.slice(1));
 const replacement=call(null,'join',{name:'New'});
 assert.deepEqual(replacement.drivers.map(d=>d.number),[...numbers.slice(1),numbers[0]]);
 assert(replacement.drivers.slice(0,-1).every((d,i)=>d.grid!==previous[i+1]));
}
console.log('70 rolling starts passed: 2–8 drivers, all courses, mirror, rematches and lobby changes.');
