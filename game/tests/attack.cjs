const assert=require('node:assert/strict'),ts=require('typescript'),fs=require('fs'),three=require('three');
const storageModule={};
new Function('exports',ts.transpileModule(fs.readFileSync('src/courseStorage.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(storageModule);
const api={},document={createElement:()=>({append(...items){for(const el of items)if(typeof el==='object')el.parentElement=this}}),querySelector:()=>({prepend(){}}),body:{classList:{add(){},remove(){}}}};
new Function('exports','require','document',ts.transpileModule(fs.readFileSync('src/attack.ts','utf8')+'\nexport {valid,sectionTime};',{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(api,id=>id==='./courseStorage'?storageModule:id==='three'?three:{formatTime:String,formatDelta:String},document);
const a=new api.Attack(),car=new three.Group(),p={totalDistance:0,worldPos:new three.Vector3(),worldQuat:new three.Quaternion()};
// The blue edge belongs to one stack, including when a split appears.
const stack=a.fields[1].parentElement.parentElement;
assert.equal(stack.className,'attack-readings');
assert.equal(stack.parentElement,a.panel);
assert.equal(a.fields[0].parentElement.parentElement,a.panel);
for(const field of a.fields.slice(1))assert.equal(field.parentElement.parentElement,stack);
const splitRow=a.fields[6].parentElement;
assert.equal(splitRow.hidden,true);
a.setField(6,'0:21.42');
assert.equal(splitRow.hidden,false);
a.setField(6,'');
assert.equal(splitRow.hidden,true);
new three.Scene().add(car);
const shell=new three.Mesh(new three.BoxGeometry(),new three.MeshPhongMaterial({map:new three.Texture(),color:0xcd1227}));
car.add(shell,new three.Mesh(new three.PlaneGeometry()));
const keys=new Set();
for(const c of ['bluewater','cairn','redrock','coast','harbour'])for(const mirror of [true,false])for(const gear of ['MT','AT']){
 const key=api.recordKey(c,mirror,gear,true);
 if(c==='bluewater'){
  const suffix=(mirror?'mirror':'standard')+'.'+gear+'.v1';
  assert.equal(key,'rollingstart.attack.777.'+suffix);
  assert.equal(api.recordKey(c,mirror,gear,false),'rollingstart.arcade.777.'+suffix);
 }
 keys.add(key);
 assert.notEqual(key,api.recordKey(c,mirror,gear,false));
 p.totalDistance=p.worldPos.x=0;
 a.start(key,true,car,p);
 assert.equal(a.pb,Infinity);
 assert.equal(a.time,0);
 for(let i=1;i<=721;i++){p.totalDistance=p.worldPos.x=i;a.step(p,i===300,i===721)}
 assert.equal(a.pb,721/120);
 assert.deepEqual(a.best.splits,[2.5,721/120]);
 p.totalDistance=p.worldPos.x=-315.74;
 a.start(key,true,car,p);
 a.render(false);
 assert(!a.ghost.visible);
 assert.equal(a.time,0);
 p.totalDistance=p.worldPos.x=0;
 a.beginSection(p);
 assert.equal(a.frames[0],0);
 assert.equal(a.used,8);
 for(let i=1;i<=722;i++){
   p.totalDistance=721+i; a.step(p,i===320,i===722);a.render();
   if(i<721)assert(Math.abs(a.ghost.position.x-i)<.0001);
 }
 assert.equal(a.pb,721/120);
 a.start(key,false,car,p);a.render();assert(!a.ghost.visible);
}
assert.equal(keys.size,20);
for(let i=1;i<=120*3600;i++)a.step(p,i%6000===3000,i%6000===0);
assert.equal(a.count,72);assert.equal(a.used,8);assert.equal(a.splits.length,0);
console.log('20 variants, interpolated playback, retry, ghost off and one simulated hour passed');

// Exercise two downsampling boundaries, a partial final interval and a retry.
p.totalDistance=0;
a.start('endurance',true,car,p);
for(let i=1;i<=216003;i++){
  p.worldPos.x=p.totalDistance=i;
  a.step(p,false,i===216003);
}
assert.equal(a.best.stride,16);
assert.equal(a.best.frames.length,13502*8);
for(let i=0;i<=13500;i++)assert.equal(a.best.frames[i*8+7],i*16);
assert.equal(a.best.frames.at(-1),216003);
const buffer=a.frames;
assert.equal(buffer.length,27001*8);
assert.notEqual(buffer.buffer,a.best.frames.buffer);
for(let i=0;i<100;i++){
  a.start('endurance',true,car,p);
  assert.equal(a.frames,buffer);
  assert.equal(a.best.frames[7],0);
  assert.equal(a.best.frames.at(-1),216003);
}
console.log('Bounded recording, two stride changes and 100 retries passed');
assert(api.valid(a.best,false));
const legacy={...a.best,ticks:undefined};
assert(api.valid(legacy,false));
assert(!api.valid({...legacy,frames:legacy.frames.slice(0,-8)},false));
assert(!api.valid({...legacy,splits:[5,4,legacy.time]},false));
for(const [index,value] of [[8,NaN],[15,Infinity],[6,0]]){
  const frames=legacy.frames.slice();
  frames[index]=value;
  assert(!api.valid({...legacy,frames},false));
}

// Cross 8 m, reverse, then regain the same ground. The comparison uses
// the first crossing while playback must still show the reversal.
p.totalDistance=p.worldPos.x=0;
a.start('reverse',true,car,p);
for(let tick=1;tick<=16;tick++){
  p.totalDistance=p.worldPos.x=tick<=4?tick*2:tick<=8?12-tick:tick-4;
  a.step(p,false,tick===16);
}
assert.equal(a.lastLap,16/120);
p.totalDistance=p.worldPos.x=0;
a.start('reverse',true,car,p);
p.worldPos.z=5; // Chase in a separate lane so overlap fade does not hide playback.
for(let tick=1;tick<=8;tick++){
  p.totalDistance=p.worldPos.x=tick;
  a.step(p,false,false);
  a.renderGhost();
  assert.equal(a.ghost.visible,true);
}
assert(Math.abs(+a.liveDelta()-4/120)<1e-8);
assert.equal(a.ghost.position.x,4);
a.hideGhost();
assert(!a.ghost.visible);
// Old section ghosts still supply a best time. Time-only records remain valid.
const oldSection={...a.best,time:16.5/120,splits:[16.5/120]};
assert.equal(api.sectionTime(oldSection),oldSection.time);
assert.equal(api.sectionTime({...oldSection,ticks:undefined}),oldSection.time);
assert.equal(api.sectionTime(2.35),2.35);
for(const bad of [0,-1,NaN,undefined,{time:1}])assert.equal(api.sectionTime(bad),Infinity);
a.start('section',true,car,p,true);
a.beginSection(p);
for(let i=1;i<=8;i++){
  p.worldPos.x=p.totalDistance=8+i;
  a.step(p,false,i===8,(i+.5)/120);
}
assert(api.valid(a.best,true));
assert.equal(a.pb,8.5/120);
a.start('mirror',true,car,p,true);
assert.equal(a.pb,Infinity);
a.start('section',true,car,p,true);
assert(!a.ghost.visible);
a.beginSection(p);
p.worldPos.z=0;
for(let i=1;i<=8;i++)a.step(p,false,false);
a.renderGhost();
assert(a.ghost.visible);
assert(Math.abs(a.ghost.position.x-(12+4*4/4.5))<1e-6);
a.setGhostEnabled(false);assert(!a.ghost.visible);
a.renderGhost();assert(!a.ghost.visible);
a.setGhostEnabled(true);a.renderGhost();assert(a.ghost.visible);
assert.equal(a.pb,8.5/120);
Promise.all([a.savedTime('section',true),a.savedTime('mirror',true)]).then(
 times=>assert.deepEqual(times,[8.5/120,Infinity]));
a.start('section',false,car,p,true);
a.renderGhost();
assert(!a.ghost.visible);
console.log('Legacy times, reversing, fractional section playback and ghost toggle passed.');

// Session results must survive a new PB, slower laps and an incomplete final lap.
const session=()=>a.start('sector-review',false,car,p);
function lap(...ends){
  for(let tick=1;tick<=ends.at(-1);tick++)a.step(p,ends.includes(tick)&&tick!==ends.at(-1),tick===ends.at(-1));
}
session();
assert.deepEqual(a.results().sectors,[]);
lap(120,360);
assert.equal(a.results().reference,undefined);
lap(132,348);
assert.equal(a.results().reference,3);
assert.equal(a.results().number,2);
session();
assert.equal(a.results().previous,2.9);
lap(144,360);
assert.equal(a.results().pb,2.9);
assert.equal(a.results().fastest,3);
lap(120,336);
lap(108,324);
lap(144,384);
a.step(p,true,false);
assert.deepEqual(a.results(),{number:3,previous:2.9,reference:2.9,pb:2.7,count:4,fastest:2.7,
  sectors:[{time:.9,comparison:1.1},{time:1.8,comparison:1.8}]});
session();
assert.equal(a.results().number,0);
assert.equal(a.results().pb,2.7);
lap(120,240,360,480,600,720,840);
assert.equal(a.results().sectors.length,7);
assert(a.results().sectors.every(s=>s.time===1&&s.comparison===undefined));
console.log('Session best, previous PB, first lap, partial laps, retries and seven sectors passed.');

a.start('reverse',true,car,p);a.renderGhost();
const paint=a.ghost.children[0].material;
assert.notEqual(paint,shell.material);
assert.equal(paint.map,shell.material.map);
assert.equal(a.ghost.children[1].visible,false);
assert.equal(paint.depthWrite,false);
assert(paint.transparent && paint.color.equals(shell.material.color));
assert(paint instanceof three.MeshPhongMaterial);
const body=a.ghost.children[0],mask=body.children[0];
assert.equal(mask.geometry,shell.geometry);
assert(mask.material.depthWrite && !mask.material.colorWrite && mask.material.transparent);
assert(mask.renderOrder<body.renderOrder);
assert.equal(shell.children.length,0);
assert.equal(shell.material.opacity,1);
p.worldPos.copy(a.ghost.position);a.renderGhost();assert.equal(paint.opacity,0);
assert(!a.ghost.visible);
p.worldPos.x+=2;a.renderGhost();assert(paint.opacity>0&&paint.opacity<.5);
p.worldPos.x+=4;a.renderGhost();assert.equal(paint.opacity,.5);
console.log('Ghost livery, player isolation, overlap fade and recovery passed');
