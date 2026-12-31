const assert=require('node:assert/strict');
const ts=require('typescript');
const {compileFunction}=require('node:vm');
const store=new Map();
const storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
const element=()=>({classList:{add(){},remove(){}},lastElementChild:{},cloneNode:element,
  append(){},replaceChildren(...items){this.children=items}});
const document={getElementById:element,querySelector:element,createElement:element};
const storageModule={};
compileFunction(ts.transpileModule(require('node:fs').readFileSync('src/courseStorage.ts','utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS}
}).outputText,['exports'])(storageModule);
const out={};
compileFunction(ts.transpileModule(require('node:fs').readFileSync('src/timing.ts','utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText,['exports','require','localStorage','document'])(out,id=>id==='./courseStorage'?storageModule:({formatTime:String}),storage,document);
function race(mode,mirror,laps){
 const t=new out.RaceTiming();
 t.start(mode,8,mirror);
 let sum=0;
 for(const lap of laps){t.split(sum+lap/2);sum+=lap;t.split(sum,lap)}
 t.finish(laps.length<8,mode);
 assert.equal(t.completedLaps,laps.length);
 assert.equal(t.results.children.length,t.completedLaps);
 return [t.record,t.lapRecord].map(row=>row.children[1].textContent);
}
const legacy='rollingstart.777.8laps.v1.AT';
store.set(legacy,JSON.stringify(Array.from({length:16},(_,i)=>i===1?16:10*(i+1))));
assert.equal(new out.RaceTiming().savedTime('AT',8,false,'bluewater'),160);
assert.deepEqual(race('AT',false,Array(8).fill(19)),['152','16']);
assert.deepEqual(race('AT',false,[]),['152','16']);
assert.deepEqual(race('AT',true,[]),['—','—']);
assert.deepEqual(race('MT',true,Array(8).fill(18)),['144','18']);
assert.deepEqual(race('MT',true,[15]),['144','15']);
assert.deepEqual(race('MT',true,Array(8).fill(20)),['144','15']);
assert.deepEqual(race('MT',false,[]),['—','—']);
assert.deepEqual(race('AT',true,[17]),['—','17']);
assert.deepEqual(race('AT',false,[]),['152','16']);
console.log('Legacy records, separate layouts, transmissions and timeouts passed.');
const fort=new out.RaceTiming();
for (const mirror of [true,false]) for (const mode of ['AT','MT']) {
 fort.start(mode,6,mirror,'cairn-v4');
 assert.equal(fort.best.length,0);
 for(let lap=0;lap<6;lap++){fort.split(25*lap+12);fort.split(25*(lap+1),25)}
 fort.finish(false,mode);
 fort.start(mode,6,mirror,'cairn-v4');
 assert.equal(fort.best.length,12);
 assert.equal(fort.best.at(-1),150);
 assert.equal(fort.previousLap,25);
}
assert.deepEqual(race('AT',false,[]),['152','16']);
const ridge=new out.RaceTiming();
for (const mirror of [false,true]) for(const mode of ['AT','MT']) {
 const start=()=>ridge.start(mode,4,mirror,'redrock-esses-v2');
 start();
 for(let i=0;i<4;i++){
   assert.equal(ridge.split(46*i+20),null);
   assert.equal(ridge.split(46*i+46,46),null);
 }
 ridge.finish(false,mode);
 assert.equal(ridge.results.children.length,4);
 start();
 assert.equal(ridge.split(19.75),-.25);
 assert.equal(ridge.split(46.5,46.5),.5);
 ridge.finish(true,mode);
 assert.equal(ridge.results.children.length,1);
 assert.equal(ridge.best.at(-1),184);
}
console.log('Redrock checkpoint and lap comparisons, four-lap results and timeouts passed.');

// Crescent Bay has two checkpoints and two finish-line splits per race.
// Use a fresh timing object to verify persistence independently of session state.
const bay=new out.RaceTiming();
for(const mirror of [false,true])for(const mode of ['AT','MT']){
  const start=t=>t.start(mode,2,mirror,'coast-grand-prix-v4');
  const first=89+(mirror ? .5 : 0)+(mode==='MT' ? .25 : 0);
  start(bay);
  assert.equal(bay.best.length,0);
  assert.equal(bay.previousLap,Infinity);
  bay.split(41);
  bay.split(first,first);
  bay.split(first+40);
  bay.split(first+88,88);
  bay.finish(false,mode);
  assert.equal(bay.results.children.length,2);
  const retry=new out.RaceTiming();
  start(retry);
  assert.equal(retry.previousLap,88);
  assert.equal(retry.split(40.5),-.5);
  assert.equal(retry.split(first+.25,first+.25),.25);
  retry.finish(true,mode);
  assert.equal(retry.results.children.length,1);
  start(retry);
  assert.equal(retry.completedLaps,0);
  assert.equal(retry.results.children.length,0);
  assert.deepEqual(retry.best,[41,first,first+40,first+88]);
}
console.log('Crescent Bay two-lap records, restart, timeout and layout/gearbox isolation passed.');

for (const mirror of [false,true]) for(const mode of ['AT','MT']){
 const city=new out.RaceTiming();
 const restart=()=>city.start(mode,1,mirror,'harbour-v8',6);
 restart();
 const splits=[30,52,70,92,120,145,173];
 splits.forEach((s,i)=>assert.equal(city.split(s,i===6?s:undefined),null));
 city.finish(false,mode);
 restart();
 assert.deepEqual(city.best,splits);
 assert.equal(city.previousLap,173);
 assert.equal(city.split(29),-1);
 city.finish(true,mode);
 restart();
 assert.deepEqual(city.best,splits);
}
console.log('Harbour City six splits, one finish and record isolation passed.');

const warnings=[];
const session=new out.RaceTiming(true,record=>warnings.push(record));
session.start('AT',1,false,'quota');
session.split(10);session.split(20,20);session.finish(false,'AT');
assert.deepEqual(warnings,[]);
storage.setItem=()=>{throw Error('Quota exceeded')};
session.start('AT',1,false,'quota');
session.split(8);session.split(16,16);session.finish(false,'AT');
assert(warnings.includes('Race record')&&warnings.includes('Lap record'));
session.start('AT',1,false,'quota');
assert.deepEqual(session.best,[8,16]);
assert.equal(session.previousLap,16);
console.log('Failed writes alert the player and keep faster session records.');

assert.equal(session.savedTime('AT',1,false,'quota'),16);
assert.equal(session.savedTime('MT',1,false,'quota'),Infinity);
assert.equal(session.savedTime('AT',1,true,'quota'),Infinity);
assert.equal(session.savedTime('AT',1,false,'other'),Infinity);
console.log('Course selection uses the correct race, layout, gearbox and unsaved session best.');

// A new split version must respect the existing Arcade board, even when
// the previous race didn't have stored splits or the player skipped initials.
storage.setItem=(k,v)=>store.set(k,v);
const scoresModule={};
compileFunction(ts.transpileModule(require('node:fs').readFileSync('src/scores.ts','utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText,['exports','require','localStorage','document'])(scoresModule,()=>({}),storage,document);
const scores=Object.create(scoresModule.Scores.prototype);
const key='rollingstart.arcade.dome.standard.AT.v1';
store.set(key,JSON.stringify([164,150,157,171,180].map(time=>({name:'AAA',time}))));
assert.equal(scores.bestTime(key),150);
assert.equal(scores.bestTime(key.replace('standard','mirror')),Infinity);
assert.equal(scores.bestTime(key.replace('AT','MT')),Infinity);
function seven(total,timeout=false){
 const t=new out.RaceTiming();
 t.start('AT',7,false,'dome-test-04');
 for(let i=1;i<=14;i++)t.split(total*i/14,i%2?undefined:total/7);
 const result=t.finish(timeout,'AT',scores.bestTime(key));
 return [result.improved,t.record.children[1].textContent];
}
assert.deepEqual(seven(159),[false,'150']);
assert.deepEqual(seven(150),[false,'150']);
assert.deepEqual(seven(148,true),[false,'150']);
assert.deepEqual(seven(147),[true,'147']);
assert.deepEqual(seven(149),[false,'147']);
assert.deepEqual(seven(146),[true,'146']);
assert.equal(scores.bestTime(key),150);
console.log('Existing top five, ties, timeouts and faster unsaved initials passed.');
