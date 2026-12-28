import assert from 'node:assert/strict';
import {Room} from './room.mjs';
import {points} from '../src/championship.ts';

function setup(size,mirror){
 const room=new Room([]);
 let now=1;
 const send=(id,action,data={})=>room.exchange({id,action,round:room.round,...data},now);
 const ids=Array.from({length:size},(_,i)=>send(null,'join',{name:'Driver '+i}).id);
 assert(!send(ids[1],'mode',{championship:true}).championship);
 send(ids[1],'ready',{ready:true});
 const select=send(ids[0],'mode',{championship:true});
 assert(select.championship&&!select.drivers.some(d=>d.ready));
 send(ids[0],'course',{course:0,mirror});
 const start=()=>{
  for(const id of ids)send(id,'ready',{ready:true});
  assert.equal(send(ids[0],'start').phase,'loading');
  for(const id of ids)send(id,'loaded');
  assert.equal(send(ids[0],'poll').phase,'race');
  assert.equal(send(ids[0],'reset').phase,'race');
 };
 return {room,ids,send,start,step:(ms=25)=>{now+=ms;room.advance(now)}};
}

// Force known finishes, including a DNF. Exercise all five course changes
// and compare the real formation to the last round's human finishing order.
for(const size of [2,3,8]){
 const {room,ids,send,start,step}=setup(size,true);
 const totals=new Map();
 let last=[];
 for(let course=0;course<5;course++){
  const lobby=send(ids[0],'poll');
  assert.equal(lobby.course,course);
  assert(lobby.mirror&&lobby.championship);
  assert(!lobby.drivers.some(d=>d.ready));
  if(course){
   assert.deepEqual(lobby.drivers.map(d=>d.grid),ids.map((_,i)=>41-size+last.indexOf(i)));
   assert.equal(send(ids[0],'course',{course:0,mirror:false}).course,course);
   assert(send(ids[0],'mode',{championship:false}).championship);
   assert(send(null,'join',{name:'Late'}).error);
  }
  start();
  const race=room.race;
  for(let tick=0;tick<=600;tick++){
   if(tick%30===0){
    const order=race.snapshot(0).order;
    assert(order.slice(0,40-size).every(i=>i>=size));
    lobby.drivers.forEach((d,i)=>assert.equal(order.indexOf(i)+1,d.grid));
   }
   if(tick<600)race.tick();
  }
  last=ids.map((_,i)=>(i+course+1)%size);
  race.finish.set(size,1);
  last.forEach((id,k)=>{
   if(course===2&&k===size-1)send(ids[id],'retire');
   else race.finish.set(id,k+2);
  });
  step(550);
  const result=send(ids[0],'poll');
  assert.equal(result.phase,'results');
  assert.equal(result.completed,course+1);
  assert.equal(result.table.length,40);
  assert.equal(result.table.filter(r=>r.human).length,size);
  for(const id of ids)assert.deepEqual(send(id,'poll').table,result.table);
  for(const [k,i] of last.entries()){
   const r=result.table.find(r=>r.paint===i);
   assert.equal(r.number,lobby.drivers[i].number);
   const award=course===2&&k===size-1?0:points(k+2);
   totals.set(i,(totals.get(i)??0)+award);
   assert.equal(r.earned,award);assert.equal(r.total,totals.get(i));
  }
  assert.equal(result.table[0].total,50*(course+1));
  assert.equal(send(ids[1],'reset').phase,'results');
  assert.equal(send(ids[0],'reset').phase,'lobby');
 }
 assert.equal(room.cup,null);assert.equal(room.course,0);
 const after=send(null,'join',{name:'New'});
 if(size===8)assert.match(after.error,/eight/);else assert.equal(after.phase,'lobby');
}
{
 const {room,ids,send,start,step}=setup(3,false);
 start();
 room.race.finish.set(2,1);
 send(ids.shift(),'leave');
 send(ids[0],'retire');
 step(500);
 const result=send(ids[0],'poll');
 assert(result.host&&result.phase==='results');
 assert.equal(send(ids[0],'reset').drivers.length,2);
 assert.deepEqual(room.members.map(m=>m.grid),[40,39]);
 send(ids.shift(),'leave');
 assert.equal(room.members[0].grid,40);
 start();
 assert.equal(room.race.players.length,1);
 assert.equal(room.race.numbers[0],result.drivers[2].number);
 room.race.finish.set(0,2);
 step(500);
 const table=send(ids[0],'poll').table;
 assert.equal(table.find(r=>r.paint===2).total,100);
 assert(!table.find(r=>r.paint===0).human);
 send(ids[0],'reset');
 assert(!send(ids[0],'endCup').championship);
 assert.equal(room.cup,null);
}
console.log('Championship grids behind all CPUs, points, DNF, five rounds, roster lock, departures and host transfer passed.');

// Complete both a normal season and a full mirrored grid with real physics.
for(const count of [2,8]){
 const {room,ids,send,start,step}=setup(count,count===8);
 const totals=new Map();
 for(let round=0;round<5;round++){
  start();
  let elapsed=0;
  while(room.phase==='race'&&elapsed<610000){
   step();elapsed+=25;
   ids.forEach((id,i)=>{
    const car=room.race.players[i];
    const target=count===2?(i?3:-3):(i%4-1.5)*3.2;
    send(id,'poll',{input:{gasAmount:1,steerAxis:Math.max(-1,Math.min(1,-(car.lateral+target+car.lateralVel*.17)*.24))}});
   });
  }
  assert.equal(room.phase,'results');
  const {table}=send(ids[0],'poll');
  for(const id of ids)assert.deepEqual(table,send(id,'poll').table);
  const result=room.race.snapshot(0);
  const humanOrder=result.order.filter(i=>i<count);
  for(const [i,d] of room.members.entries()){
   const place=room.race.finish.has(i)?result.order.indexOf(i)+1:41;
   const expected=(totals.get(d.paint)??0)+points(place);
   totals.set(d.paint,expected);
   assert.equal(table.find(r=>r.paint===d.paint).total,expected);
  }
  assert.equal(room.course,round);
  console.log('LAN round',round+1,room.race.track.course.name,'human times',ids.map((_,i)=>room.race.finish.get(i)??'DNF'),'leader',table[0].name,table[0].total);
  assert(ids.some((_,i)=>room.race.finish.has(i)));
  const upcoming=send(ids[0],'reset');
  if(round<4)assert.deepEqual(upcoming.drivers.map(d=>d.grid),ids.map((_,i)=>41-count+humanOrder.indexOf(i)));
 }
}
