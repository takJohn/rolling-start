const assert=require('node:assert/strict');
const ts=require('typescript');
function load(name){
  const api={};
  new Function('exports',ts.transpile(require('fs').readFileSync('src/'+name+'.ts','utf8'),
    {module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}))(api);
  return api;
}
const {capture,read,valid,defaults,actions,response,mapped}=load('wheelInput');
const {Force,supported}=load('wheelForce');
const pad={axes:[0,.05],buttons:[{value:0},{value:0}]};
const rest=[0,.05,0,0],done=[];
assert.equal(capture(pad,rest,done),undefined);
for(const a of [[0,-.8],[0,.87],[1,.05],[-1,.05]]){
  pad.axes=a;done.push(capture(pad,rest,done));
}
const [left,right,gas,brake]=done;
const c={left,right,gas,brake,tune:{...defaults},buttons:actions.map(()=>-1)};
assert(valid(pad,c));assert(!valid(pad,{...c,gas:brake}));
assert(!valid(pad,{...c,tune:{...defaults,strength:9}}));
assert.deepEqual(read(pad,c),{raw:0,steer:0,gas:0,brake:1});
pad.axes=[.8,.87];assert.equal(read(pad,c).steer,1);
assert.equal(read(pad,c).brake,0);
assert.equal(response(.01,defaults),0);
assert(response(.4,{...defaults,curve:130})>.4);
assert.equal(response(-.9,{...defaults,lock:80}),-1);
const analog={...c,gas:{i:2,rest:0,end:1},brake:{i:3,rest:0,end:1}};
pad.buttons[0].value=.5;pad.buttons[1].value=1;
assert(valid(pad,analog));assert.equal(mapped(pad,analog).buttons[6].value,1);
assert(Math.abs(read(pad,analog).gas-.485)<.01);
const reports=[];
const sizes=(...rows)=>rows.map(([reportId,reportCount])=>({reportId,items:[{reportSize:8,reportCount}]}));
const base={vendorId:0x1209,productId:0xffb0,collections:[{outputReports:sizes([1,17],[5,3],[10,3],[11,1]),featureReports:sizes([17,3],[18,4])}],
  open:async()=>{},close:async()=>{},sendFeatureReport:async()=>{},receiveFeatureReport:async()=>new DataView(Uint8Array.of(18,2,1,0,0).buffer),
  sendReport:async(id,data)=>reports.push([id,...data])};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
  assert(!supported({...base,productId:1}));
  assert(!supported({...base,collections:[]}));
  let failures=0;
  const f=new Force(base,()=>failures++);
  await f.init();
  assert.equal(reports[0].length,18);
  assert.deepEqual(reports[0].slice(0,5),[1,2,1,75,0]);
  f.drive(10,1,30,0,false,0,8,0);
  assert.equal(reports.length,2);
  assert(await f.test());assert.deepEqual(reports.at(-1),[10,2,1,1]);
  f.direction=1;
  const run=async(t,x,slip,kerb=false,hit=0)=>{
    f.drive(t,x,50,slip,kerb,hit,8,100);await tick();
    assert.deepEqual(reports.at(-1),[10,2,1,1]);
    return Buffer.from(reports.at(-2).slice(2)).readInt16LE();
  };
  const full=await run(100,1,0);
  assert(full<0&&Math.abs(full)<=2622);
  assert(Math.abs(await run(140,1,1))<Math.abs(full));
  assert(await run(360,-1,0)>0);
  assert.notEqual(await run(580,0,0,true),0);
  assert(await run(620,0,0,false,1)>0);
  f.drive(670,1,50,0,false,0,8,0);
  f.stop();await tick();assert.deepEqual(reports.at(-1),[10,2,3,0]);
  await f.close();assert.deepEqual(reports.at(-1),[11,2]);
  const bad=new Force({...base,sendReport:async()=>{throw Error('disconnected')}},()=>failures++);
  await assert.rejects(bad.init());assert.equal(failures,0);
  const unstable={...base};
  const u=new Force(unstable,()=>failures++);
  await u.init();unstable.sendReport=async()=>{throw Error('unplug')};
  assert.equal(await u.test(),false);assert.equal(failures,1);
  console.log('Wheel calibration, combined pedals, response, capped finite effects, cancellation and USB errors passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
