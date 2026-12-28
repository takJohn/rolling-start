import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {outputFiles}=await build({stdin:{contents:`
  export * from './src/splitInput';
  export * from './lan/race.mjs';
  export * from './lan/championship.mjs';
`,resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'cjs',packages:'external'});
const lib={};
new Function('module','require',outputFiles[0].text)(lib,require);
const {Seat,savedLayout,sideBySide,Race,LanChampionship}=lib.exports;
const storage=new Map();
globalThis.localStorage={getItem:k=>storage.get(k)};
assert.equal(savedLayout(),'Auto');
storage.set('rollingstart.split.layout','unknown');
assert.equal(savedLayout(),'Auto');
for(const [w,h,vertical] of [[1920,1080,false],[1440,900,false],[1512,982,false],[1500,1000,false],
  [2519,1080,false],[2520,1080,true],[2560,1080,true],[3440,1440,true],[5120,1440,true],
  [1499,1000,false],[1024,768,false],[900,900,false],[720,1280,false]]){
  assert.equal(sideBySide('Auto',w,h),vertical,w+'x'+h);
}
for(const choice of ['Vertical','Horizontal','Auto']){
  storage.set('rollingstart.split.layout',choice);
  assert.equal(savedLayout(),choice);
  for(const w of [640,1280,1920,2519,2520,2560,3440]){
    assert.equal(sideBySide(choice,w,1080),choice==='Vertical'||choice==='Auto'&&w>=2520);
  }
}
const device=index=>({index,id:'Same model',mapping:'standard',connected:true,axes:[0,0,0,0],
  buttons:Array.from({length:17},()=>({pressed:false,value:0}))});
const a=device(3),b=device(1);
const s=new Seat(),t=new Seat();
s.device=a;t.device=b;
a.axes[0]=-.9;b.axes[0]=.9;
a.buttons[7].value=1;b.buttons[6].value=1;b.buttons[5].pressed=true;
s.poll([b,a],true);t.poll([a,b],true);
const empty=new Set();
const read=seat=>seat.read(empty,empty,false,0,true,{});
const left=read(s),right=read(t);
assert(left.steerAxis<0&&right.steerAxis>0&&left.throttle&&!left.brake&&right.brake&&!right.throttle);
assert(!left.shiftUpPressed&&right.shiftUpPressed);
assert(!s.poll([b],true)&&t.poll([b],true));
assert.equal(read(s).gasAmount,0);
assert(!s.poll([{...a,id:'Other'},b],true));
assert(s.poll([b,a],true));
s.device=t.device=undefined;
s.poll([],true);t.poll([],true);
const keys=new Set(['ArrowUp','KeyS','KeyD','Comma','KeyC']);
const p1=s.read(keys,keys,true,0,true,{}),p2=t.read(keys,keys,true,1,true,{});
assert(p1.throttle&&p1.shiftDownPressed&&!p1.right&&!p1.brake);
assert(!p2.throttle&&p2.right&&p2.brake&&!p2.shiftDownPressed);
assert.equal(t.camera,1);assert.equal(s.camera,0);
console.log('Layouts, identical controllers, disconnect, isolation and shared keyboard passed.');
const drivers=[{name:'P1',paint:0,gear:'AT',grid:39},{name:'P2',paint:1,gear:'MT',grid:40}];
const cup=new LanChampionship();
for(let course=0;course<5;course++){
  const mirror=course%2===1;
  const world=new Race(drivers,course,mirror);
  if(course)cup.grid(drivers);
  assert.deepEqual(drivers.map(d=>d.grid).sort(),[39,40]);
  const race=new Race(drivers,course,mirror,world);
  assert.equal(race.pack,world.pack);assert.equal(race.track,world.track);
  assert.equal(race.field.length,40);
  for(let n=0;n<1200;n++){
    drivers[0].input={gasAmount:1,throttle:true};
    drivers[1].input={gasAmount:.3,throttle:true,selectedGear:4};
    race.tick();
  }
  assert(race.players.every(p=>Number.isFinite(p.speed)&&p.speed>0));
  const winner=course%2;
  race.finish.set(winner,9);race.finish.set(1-winner,10);
  assert(race.done);
  cup.score(race);
  assert.equal(cup.table.length,40);
  assert.equal(cup.table.filter(r=>r.human).length,2);
  cup.grid(drivers);assert.equal(drivers[winner].grid,39);
}
assert.equal(cup.completed,5);
console.log('Split world reuse, all courses, five scored rounds and rear grid passed.');
