const assert=require('node:assert/strict');
const ts=require('typescript'), fs=require('node:fs');
const source=name=>fs.readFileSync('src/'+name+'.ts','utf8');
const saved=new Map();
const storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)};
function load(name){
  const api={};
  new Function('exports','localStorage',ts.transpile(source(name),{
    module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022
  }))(api,storage);
  return api;
}
const {RacePad}=load('pad'), {RaceHaptics}=load('haptics');
let pulses=0, stops=0;
const device={id:'DualSense',index:0,mapping:'standard',connected:true,axes:[0,0,0,0],
  buttons:Array.from({length:17},()=>({value:0,pressed:false})),
  vibrationActuator:{playEffect(){pulses++},reset(){stops++}}};
const game={haptics:new RaceHaptics()};
const connect=new Function('pad','ready','activePad',source('main').match(/this\.haptics\.connect\([^;]+;/)[0]);
function hit(pad,dev=device){
  connect.call(game,pad,true,pad.poll([dev]));
  game.haptics.update(1/60,{isDrifting:false,speed:80,frontScrub:0,frontLoad:0,rearSlip:0,yawRate:0},1);
}
const first=new RacePad();
hit(first);
assert.equal(pulses,1);
first.toggleVibration();
hit(first);
assert.equal(stops,1);
first.tune('deadzone',15);
const reload=new RacePad();
hit(reload);
assert.equal(reload.vibration,false);
assert.equal(reload.deadzone,15);
assert.equal(pulses,1);
hit(reload,{...device,id:'Xbox Wireless Controller'});
assert.equal(pulses,2);
hit(reload);
assert.equal(reload.vibration,false);
assert.equal(pulses,2);
reload.toggleVibration();
hit(reload);
assert.equal(pulses,3);
reload.toggleVibration();
hit(reload);
reload.reset();
hit(reload);
assert.equal(pulses,4);
console.log('Vibration cancellation, per-controller recall, re-enable and reset passed.');
