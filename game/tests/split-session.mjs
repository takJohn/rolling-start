// Exercise production controller polling, menus, physics and scoring in accelerated time.
// Only presentation, sound and browser hardware are test doubles.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {outputFiles}=await build({stdin:{contents:`
 export {Split} from './src/split';
 export {Race} from './lan/race.mjs';
 export {changeShifting} from './src/shifter';
 export {points} from './src/championship';
`,resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'cjs',packages:'external',loader:{'.css':'empty'},
plugins:[{name:'headless',setup(b){
 b.onResolve({filter:/^\.\/splitView$/},()=>({namespace:'mock',path:'view'}));
 b.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:'export class SplitView {render(){} close(){}}'}));
}}]});
const lib={};
const storage=new Map();
globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
globalThis.innerWidth=1280;globalThis.innerHeight=720;
let focused=true,devices=[];
Object.defineProperty(globalThis,'navigator',{value:{getGamepads:()=>devices}});
class Element {
 children=[];elements=new Map();classList={toggle(){}};
 append(node){this.children.push(node)}
 set innerHTML(v){this.children=[];this.elements.clear();this.markup=v}
 click(){this.onclick?.({detail:0})}
 style={};textContent='';
 querySelector(q){
   if(q.startsWith('button['))return this.querySelectorAll('button').find(b=>b.pressed==='true');
   if(!this.elements.has(q))this.elements.set(q,new Element());
   return this.elements.get(q)
 }
 querySelectorAll(){return this.querySelector('nav').children}
 setAttribute(k,v){if(k==='aria-pressed')this.pressed=v}
 scrollIntoView(){} scrollBy(){} remove(){}
}
globalThis.document={body:new Element(),createElement:()=>new Element(),hasFocus:()=>focused,hidden:false};
new Function('module','require',outputFiles[0].text)(lib,require);
const {Race,Split,changeShifting,points}=lib.exports;
const pad=(index,id='Twin')=>({index,id,mapping:'standard',connected:true,axes:[0,0,0,0],
 buttons:Array.from({length:17},()=>({pressed:false,value:0}))});
const button=(pad,b,down)=>pad.buttons[b]={pressed:down,value:+down};
const setup=(mirror=false,human=true)=>{
 const game={celebrate:(paints,won,done)=>{
   assert.equal(new Set(paints).size,3);
   assert.equal(paints[0],split.cup.table.find(r=>r.human).paint);
   return ()=>{};
 },courses:Array.from({length:5},(_,i)=>({name:'course'+i})),
 audio:new Proxy({},{get:()=>()=>{}}),stop(){},exit(){game.exited=true},
 prepare:(course,flip)=>new Race([{gear:'AT'},{gear:'AT'}],course,flip)};
 const split=new Split(game,0,mirror);
 split.frame(0);split.frame(0);
 assert(split.challenge);
 if(human){
   const second=devices.filter(Boolean)[1];
   if(second)press(split,second,9);else key(split,'KeyJ');
   assert(!split.challenge);
 }
 return split;
};
function choose(s,title,dir=1){
 const index=s.panel.querySelectorAll('button').findIndex(b=>b.textContent===title);
 assert(index>=0,title+' missing in '+s.page);
 s.selection=index;s.run(dir);
}
function pair(){
 const a=pad(0),b=pad(2);
 devices=[a,null,b];return [a,b];
}
const frame=1/60;
function press(s,p,k){
 button(p,k,true);s.frame(frame);
 button(p,k,false);s.frame(frame);
}
function key(s,code){s.key(code,true);s.key(code,false)}
if(!process.argv.includes('--inputs')){
 for(const challenge of [false,true])for(const mirror of [false,true]){
  const pads=pair(),s=setup(mirror,!challenge),totals=new Map();
  if(challenge){devices=[pads[0]];s.frame(frame)}
  choose(s,'Event');choose(s,'Start race');
  let next=0;
  for(let round=0;round<5;round++){
   const r=s.race;
   assert.equal(s.course,round);assert.equal(r.track.direction,mirror?-1:1);
   assert.equal(r.field.length,40);
   assert.deepEqual(r.drivers.map(d=>d.grid).sort(),[39,40]);
   if(round)assert.equal(r.drivers[next].grid,39);
   let frames=0,slides=0,angle=0;
   assert.equal(new Set(r.numbers).size,40);
   assert.equal(new Set(r.field.map(c=>c.totalDistance)).size,40);
   if(challenge){
     assert.equal(r.numbers[1],'1');assert.equal(r.drivers[1].gear,'MT');
     assert.equal(s.seats[1].device,undefined);
   }
   while(s.page==='race'&&frames++<610*60){
    r.players.forEach((p,i)=>{
      button(pads[i],7,true);
      const target=i?3:-3;
      const desired=Math.max(-1,Math.min(1,-(p.lateral+target+p.lateralVel*.17)*.24));
      pads[i].axes[0]=Math.sign(desired)*(.095+.905*(Math.sqrt(.65**2+1.4*Math.abs(desired))-.65)/.7);
    });
    s.frame(frame);
    if(r.players[1].isDrifting){slides++;angle+=Math.abs(r.players[1].driftAngle)}
    if(frames%120===0)assert(r.players.every(p=>Number.isFinite(p.speed+p.lateral+p.s)));
   }
   const times=[0,1].map(i=>r.finish.get(i));
   console.log(challenge?'King':'P2',mirror?'Mirror':'Normal',r.track.course.name,times.map(t=>t?.toFixed(2)??'DNF'),r.finish.size,'finished');
   if(round===4){
     assert.equal(s.page,'parade');key(s,'Enter');
   }
   assert.equal(s.page,'results');assert.equal(s.cup.completed,round+1);
   assert.equal(s.panel.querySelector('.split-rows').children.length,40);
   assert(times.every(Number.isFinite),'both drivers must actually cross the line');
   if(challenge){
     assert(slides>60&&angle/slides>.18);
     assert.equal(s.cup.table.filter(d=>d.name.toUpperCase()==='KING').length,1);
     assert.match(s.panel.querySelector('p').textContent,/King  #/);
   }
   next=times[0]<times[1]?0:1;
   const {order}=r.snapshot(0);
   for(const row of s.cup.table){
     const position=order.indexOf(r.numbers.indexOf(row.number))+1;
     assert.equal(row.place,position);
     totals.set(row.paint,(totals.get(row.paint)??0)+points(position));
     assert.equal(row.total,totals.get(row.paint));
   }
   if(round<4)press(s,pads[challenge?0:round%2],0);
  }
  assert.equal(s.panel.querySelector('h2').textContent,'Final standings');
  choose(s,'Race again');assert.equal(s.course,0);assert.equal(s.cup.completed,0);
 }
}
if(!process.argv.includes('--seasons')){
 const [a,b]=pair(),s=setup();
 choose(s,'Start race');s.frame(frame);
 for(const p of [a,b]){
  const t=s.race.time;
  devices[p.index]=null;s.frame(frame);
  assert.equal(s.page,'pause');assert.equal(s.race.time,t);
  key(s,'Escape');assert.equal(s.page,'pause');
  devices[p.index]=p;s.frame(frame);
  assert.equal(s.page,'pause');press(s,p,9);assert.equal(s.page,'race');
  press(s,p,9);assert.equal(s.page,'pause');key(s,'Escape');
 }
 focused=false;s.frame(frame);assert.equal(s.page,'pause');
 button(b,0,true);focused=true;s.frame(frame);s.frame(frame);assert.equal(s.page,'pause');
 button(b,0,false);s.frame(frame);
 const time=s.race.time;
 assert.equal(s.layout,'Auto');
 for(const mode of ['Horizontal','Vertical','Auto']){
  choose(s,'Layout');assert.equal(s.layout,mode);assert.equal(storage.get('rollingstart.split.layout'),mode);
  s.frame(frame);assert.equal(s.race.time,time);
 }
 choose(s,'P1 input');s.frame(frame);
 assert.deepEqual(s.seats.map(p=>p.device.index),[2,0]);
 choose(s,'P1 input');s.frame(frame);key(s,'Escape');
 s.key('ArrowUp',true);button(a,6,true);s.frame(frame);
 assert(s.drivers[0].input.throttle&&!s.drivers[0].input.brake);
 assert(!s.drivers[1].input.throttle&&s.drivers[1].input.brake);
 key(s,'Escape');choose(s,'Restart race');
 assert.equal(s.race.time,-5);
 key(s,'Escape');choose(s,'Exit to menu');assert(s.game.exited);
 console.log('Disconnect, reconnect, focus loss, layouts, seat swap, keyboard + pad and restart passed');
}
if(!process.argv.includes('--seasons')){
 const cases=[];
 const check=(name,test)=>{try{test();console.log('PASS',name)}catch(e){cases.push(name);console.error('FAIL',name,e.message.slice(0,180))}};
 check('Both seats drive audio before either finish, only the unfinished car continues',()=>{
  for(const human of [true,false]){
   pair();const s=setup(false,human),engines=[],impacts=[];
   s.game.audio={...s.game.audio,updateEngine:(rpm,speed,angle,on,input,i)=>engines.push([i,rpm,input.gear,on]),
     playCollision:(amount,kind,side,i)=>impacts.push([i,amount]),setPaused(){},startBGM(){},menuChime(){}};
   choose(s,'Start race');
   const r=s.race;
   r.players[0].rpm=.55;r.players[1].rpm=.91;
   r.drivers[0].impact=.4;r.drivers[1].impact=.75;
   s.frame(0);
   assert.deepEqual(engines,[[0,.55,3,true],[1,.91,3,true]]);
   assert.deepEqual(impacts,[[0,.4],[1,.75]]);
   r.finish.set(human?0:1,1);
   s.frame(0);
   assert.deepEqual(engines.slice(-2).map(e=>e[3]),[!human,human]);
   s.pause();s.frame(frame);assert.equal(engines.length,4);
   choose(s,'Restart race');s.frame(0);
   assert(engines.slice(-2).every(e=>e[3]));
  }
 });
 check('P1 Start races King, unclaimed controllers cannot launch or take over',()=>{
  const [a,b]=pair(),s=setup(false,false);
  press(s,b,0);assert.equal(s.page,'setup');assert(s.challenge);
  press(s,a,9);assert(s.race.king);assert.equal(s.page,'race');
  press(s,b,9);assert.equal(s.page,'race');assert(s.challenge);
  key(s,'Escape');key(s,'KeyJ');assert(s.challenge);
 });
 check('Join prompt stays consistent and confirms P2 on both controller families',()=>{
  for(const id of ['DualSense','Xbox Wireless Controller']){
   const [a,b]=pair();b.id=id;
   const s=setup(false,false);
   const prompt=()=>s.panel.querySelectorAll('button')[1].children[0].textContent;
   assert.equal(prompt(),'P2 press Start to join');
   press(s,b,9);
   assert.equal(s.panel.querySelectorAll('button')[0].children[0].textContent,'P2 ready');
   assert.equal(s.page,'setup');press(s,b,1);
   assert.equal(prompt(),'P2 press Start to join');
   press(s,a,9);assert(s.race.king);
  }
 });
 check('Hot-plug Start joins exactly once, P2 back or disconnect restores King',()=>{
  const [a,b]=pair();devices=[a];const s=setup(false,false);
  button(b,9,true);devices=[a,null,b];s.frame(frame);s.frame(frame);
  assert(!s.challenge);assert.equal(s.page,'setup');assert.equal(s.seats[1].device.index,2);
  button(b,9,false);s.frame(frame);press(s,b,9);assert.equal(s.page,'setup');choose(s,'P2 transmission');press(s,b,1);
  assert(s.challenge);assert.equal(s.page,'setup');press(s,b,9);
  assert.equal(s.drivers[1].gear,'MT');devices=[a];s.frame(frame);
  assert(s.challenge);assert.equal(s.missing(),-1);
 });
 check('Keyboard joins, leaves and rejoins without displacing P1',()=>{
  devices=[];const s=setup(false,false);key(s,'KeyJ');assert(s.shared);
  key(s,'KeyJ');assert(s.challenge);choose(s,'King #1');assert(s.shared);
  choose(s,'P2 leave');assert(s.challenge);
 });
 check('King can be replaced by a human with their original pad and gears',()=>{
  const [a,b]=pair(),s=setup(false,false);
  choose(s,'Start race');
  devices=[a];s.frame(frame);assert.equal(s.page,'race');
  s.race.limit=s.race.time+.01;s.frame(frame);
  assert.equal(s.panel.querySelector('.split-rows').children.length,40);
  devices=[a,b];s.frame(frame);choose(s,'Change course');press(s,b,9);
  choose(s,'Start race');assert(!s.race.king);assert.equal(s.drivers[1].gear,'AT');
  assert.equal(s.seats[1].device.index,b.index);assert.equal(s.race.numbers[39],'1');
 });
 check('Two missing controllers are both labelled',()=>{
  pair();const s=setup();choose(s,'Start race');devices=[];s.frame(frame);
  assert.equal(s.page,'pause');
  const rows=s.panel.querySelectorAll('button').filter(b=>b.textContent.endsWith('input'));
  assert(rows.every(b=>b.children[0].textContent.includes('Disconnected')));
 });
 check('Stationary keyboard player times out after 60 seconds',()=>{
  const [p]=pair();devices=[p];const s=setup();choose(s,'Start race');
  button(p,7,true);
  for(let n=0;n<610*60&&s.page==='race';n++){
   const c=s.race.players[0];
   p.axes[0]=Math.max(-1,Math.min(1,-(c.lateral+c.lateralVel*.17)*.3));
   s.frame(frame);
  }
  assert(s.race.finish.has(0)&&!s.race.finish.has(1));
  assert(Math.abs(s.race.time-s.race.finish.get(0)-60)<.01);
  assert.equal(s.page,'results');assert.match(s.panel.querySelector('p').textContent,/P2  DNF/);
 });
 check('Unfinished CPUs are classified, human DNF stays last',()=>{
  pair();const s=setup();choose(s,'Start race');s.race.limit=s.race.time+.2;
  for(let n=0;n<16;n++)s.frame(frame);
  const rows=s.panel.querySelector('.split-rows').children;
  assert.equal(rows.length,40);
  assert(rows.slice(0,38).every(row=>!row.markup.includes('DNF')));
  assert(rows.slice(38).every(row=>row.markup.includes('DNF')));
 });
 check('Two independently shifted cars and no held-confirm gear leak',()=>{
  changeShifting(true);const [p,q]=pair(),s=setup();
  s.drivers.forEach(d=>d.gear='MT');choose(s,'Start race');
  press(s,p,5);press(s,q,4);
  assert.deepEqual(s.race.players.map(c=>c.gear),[4,2]);
  button(p,3,true);button(q,1,true);s.frame(frame);
  assert.equal(s.seats[0].camera,1);assert(s.seats[1].look&&!s.seats[0].look);
  assert.equal(s.seats[1].camera,0);
  for(let i=0;i<2;i++){
   changeShifting();const [a,b]=pair(),g=setup();g.drivers.forEach(d=>d.gear='MT');
   g.selection=0;press(g,a,0);
   assert.equal(g.race.players[0].gear,3);
   button(a,0,true);button(b,1,true);g.frame(frame);
   assert.deepEqual(g.race.players.map(c=>c.gear),[2,4]);
   button(a,0,false);button(b,1,false);g.frame(frame);
   assert(g.race.players.every(c=>c.neutral===!!i));
  }
 });
 function manual(){
  changeShifting(true);changeShifting();
  const [p]=pair();const s=setup();s.drivers[0].gear='MT';choose(s,'Start race');
  s.race.ticks=120;s.race.players[0].speed=0;
  return [s,p];
 }
 check('H-shifter Hold reverse after latched neutral',()=>{
  const [s,p]=manual();assert(s.seats[0].pad.bindNeutral(10));press(s,p,10);
  assert(s.race.players[0].neutral);press(s,p,13);assert(s.race.players[0].reversing);
 });
 check('Reverse input between ticks at 240 Hz',()=>{
  const [s,p]=manual();button(p,13,true);s.frame(1/240);s.frame(1/240);
  assert(s.race.players[0].reversing);
 });
 check('Disconnect during driving does not execute a menu action',()=>{
  const [a]=pair(),s=setup();choose(s,'Start race');
  devices=[a];button(a,13,true);s.frame(frame);assert.equal(s.page,'pause');assert.equal(s.selection,0);
 });
 check('Held steering key cannot move pause selection',()=>{
  devices=[];const s=setup();choose(s,'Start race');s.key('ArrowDown',true);
  key(s,'Escape');s.key('ArrowDown',true,true);assert.equal(s.selection,0);
 });
 assert.deepEqual(cases,[]);
}
