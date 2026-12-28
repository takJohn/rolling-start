const ts = require('typescript');
const fs = require('fs');
const assert = require('node:assert/strict');
const src = fs.readFileSync('src/pad.ts','utf8');
const lib = {};
require('vm').compileFunction(ts.transpile(src,{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}),['exports'])(lib);
const p = new lib.RacePad();
const buttons = Array.from({length:17},()=>({pressed:false,value:0}));
const pad = {index:0, mapping:'standard', connected:true, axes:[.05,0],buttons};
p.poll([pad]);assert.equal(p.steer,0);
buttons[4].pressed=true;buttons[6].value=.45;buttons[7].value=.93;
pad.axes[0]=-.6;
p.poll([pad]);assert(p.pressed(4));assert(p.steer<-.35 && p.steer>-.6);
assert(p.brake>.4 && p.brake<.45 && p.gas>.9 && p.gas<.93);
p.poll([pad]);assert(!p.pressed(4));
buttons[4].pressed=false;p.poll([pad]);buttons[4].pressed=true;p.poll([pad]);assert(p.pressed(4));
p.poll([]);assert(!p.connected && !p.brake && !p.gas && !p.steer);
buttons[1].pressed=true;p.poll([pad]);assert(p.held(1) && p.pressed(1));
p.poll([pad]);assert(p.held(1) && !p.pressed(1));
p.poll([]);assert(!p.held(1));
buttons[1].pressed=false;
const spare = {...pad,index:1,id:'Xbox Wireless Controller'};
p.poll([pad]);assert(p.deviceChanged);
p.poll([pad,spare]);assert(!p.deviceChanged);
p.poll([null,spare]);assert(p.connected && p.deviceChanged);
p.poll([null,spare]);assert(!p.deviceChanged);
p.poll([]);assert(!p.connected && p.deviceChanged);
console.log('Gamepad inputs and active device changes passed.');
for (const [id, family, confirm, gas] of [
  ['Xbox Wireless Controller', 'xbox', 'A', 'RT'],
  ['XInput STANDARD GAMEPAD', 'xbox', 'A', 'RT'],
  ['045e-02fd-Controller', 'xbox', 'A', 'RT'],
  ['DualSense Wireless Controller', 'playstation', '✕', 'R2'],
  ['Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)', 'playstation', '✕', 'R2'],
  ['54c-ce6-Wireless Controller', 'playstation', '✕', 'R2'],
  ['Wireless Controller', 'generic', 'Bottom', 'RT'],
]) {
  p.poll([{...pad,id}]);
  assert.deepEqual([p.labels.family,p.labels.confirm,p.labels.gas],[family,confirm,gas]);
  assert(p.gas > .9);
}
p.poll([]);
assert.equal(p.labels.family,'generic');
console.log('Controller labels and live device changes passed.');
// The shared Controls panel owns the diagram and the nine action labels.
const guide = {};
const controls = fs.readFileSync('src/controls.ts','utf8') + '\nexport {controller,padNames};';
require('vm').compileFunction(ts.transpile(controls,{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}),['exports','require'])(guide, name => name === './pad' ? lib : {});
const xbox = lib.promptsFor('Xbox Wireless Controller');
const ps = lib.promptsFor('DualSense');
assert.equal(guide.padNames.length,lib.steps.length);
for(const [labels,expected] of [[xbox,['A','B','X','Y','LB','RB','RT','LT','Menu']],[ps,['✕','○','□','△','L1','R1','R2','L2','Options']]])
  assert.deepEqual(lib.steps.map(([,key])=>labels[key]),expected);
assert(guide.controller(xbox).includes('>A</text>') && !guide.controller(ps).includes('>A</text>'));
console.log('Shared control labels and controller artwork passed.');
const title=fs.readFileSync('index.html','utf8');
assert.match(title,/Hold <kbd>Space<\/kbd> to look back/);
assert.match(title,/Hold CAM to look back/);
assert.match(title,/Hold <kbd data-pad="back">[^<]+<\/kbd> to look back/);
for(const [id,key] of [['Xbox Wireless Controller','B'],['DualSense','○'],['unknown','Right']])
  assert.equal(lib.promptsFor(id).back,key);
console.log('Title look-back prompts passed.');

// Exercise the raw fallback and its per-device configuration with fresh snapshots.
const storage = new Map();
global.localStorage = {
  getItem: k => storage.get(k), setItem: (k,v) => storage.set(k,v), removeItem: k => storage.delete(k)
};
const raw = {index:2,id:'045e-02fd-Controller',mapping:'',connected:true,
  axes:[0,0,-1,0,0,-1],buttons:Array.from({length:16},()=>({pressed:false,value:0}))};
const testPad = new lib.RacePad();
function push(i,v=1) {raw.buttons[i]={pressed:v>.5,value:v};}
const sample = () => testPad.poll([null, {...raw}]);
sample();
assert(!testPad.connected); // An idle unknown device must not hide touch controls.
push(0);sample();
assert(testPad.fallback && testPad.pressed(0) && testPad.labels.family==='xbox');
push(0,0);push(7,.75);sample();
assert(testPad.connected && testPad.gas>.7);
push(7,0);
testPad.setup = new lib.PadSetup();
sample();
for (const i of [1,1,2,0,3,4,5]) {
  push(i);sample();assert(!testPad.pressed(0));push(i,0);sample();
}
for (const axis of [5,2]) {
  raw.axes[axis]=1;sample();raw.axes[axis]=-1;sample();
}
push(7);sample();assert(!testPad.pressed(9));push(7,0);sample();
assert(!testPad.setup && storage.size===1);
raw.axes=[-.8,0,0,0,0,1];push(1);sample();
assert(testPad.pressed(0) && !testPad.held(1) && testPad.steer<0);
assert(testPad.gas===1 && testPad.brake>.45 && testPad.brake<.51);
sample();assert(!testPad.pressed(0));
testPad.poll([]);assert(!testPad.connected && !testPad.gas);
sample();assert(testPad.pressed(0) && testPad.gas===1);
assert.equal(testPad.poll([raw,pad]),pad);
assert(!testPad.fallback && testPad.gas>.9 && testPad.gas<1);
testPad.poll([null,{...raw,id:'Different device'}]);
assert(testPad.held(1) && testPad.gas===0);
sample();testPad.save();sample();
assert(testPad.held(1) && !testPad.gas && !storage.size);
testPad.setup = new lib.PadSetup();
testPad.poll([]);assert(!testPad.setup);
testPad.poll([{...raw,mapping:'xr-standard'}]);assert(!testPad.connected);
delete global.localStorage;
console.log('Raw fallback, calibration, analogue triggers, reset and reconnect passed.');

global.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
const standard={...raw,mapping:'standard',axes:[.5,0,0,0],id:'DualSense Wireless Controller'};
push(1,0);
const mapped=new lib.RacePad();
mapped.poll([standard]);
const original=mapped.steer;
mapped.swap(3,6); // triangle and R2
assert.equal(mapped.labels.camera,'R2');assert.equal(mapped.labels.gas,'△');
push(3);mapped.poll([standard]);assert.equal(mapped.gas,1);assert(!mapped.pressed(3));
push(3,0);push(7);mapped.poll([standard]);assert(mapped.pressed(3));assert.equal(mapped.gas,0);
mapped.tune('sensitivity',140);mapped.poll([standard]);assert(mapped.steer>original);
mapped.tune('deadzone',30);standard.axes[0]=.25;
const restored=new lib.RacePad();restored.poll([standard]);
assert.equal(restored.steer,0);assert.equal(restored.sensitivity,140);assert.equal(restored.labels.gas,'△');
restored.poll([{...standard,id:'Xbox Wireless Controller'}]);
assert.equal(restored.labels.gas,'RT');assert.equal(restored.sensitivity,100);
restored.poll([standard]);restored.reset();restored.poll([standard]);
assert.equal(restored.labels.gas,'R2');assert.equal(restored.deadzone,9.5);assert.equal(restored.gas,1);
const keys=()=>{
  const obj={};require('vm').compileFunction(ts.transpile(fs.readFileSync('src/keyboard.ts','utf8'),
    {module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}),['exports'])(obj);return obj;
};
const kb=keys();
kb.useLayout('WASD');
assert(kb.bindKey('gas','KeyS'));assert.equal(kb.layout.brake,'KeyW');
assert(kb.bindKey('back','KeyZ'));
for(const code of ['Escape','Enter','Digit3','KeyU','KeyT','KeyK'])assert(!kb.bindKey('camera',code));
assert.equal(keys().layout.back,'KeyZ');
kb.useLayout('Arrows');kb.useLayout('Custom');assert.equal(kb.layout.gas,'KeyS');
assert.equal(kb.layout.neutral,'');
assert(!kb.bindKey('neutral',kb.layout.gas));
assert(kb.bindKey('neutral','KeyN'));assert.equal(keys().layout.neutral,'KeyN');
assert(kb.bindKey('neutral','KeyN'));assert.equal(keys().layout.neutral,'');
assert(kb.bindKey('gear2','KeyJ'));assert.equal(keys().layout.gear2,'KeyJ');
kb.resetKeyboard();assert.equal(keys().layout.gas,'ArrowUp');
const select=new lib.RacePad();select.poll([spare]);
assert.deepEqual([0,1,2,3].map(i=>select.gearLabel(i)),['X','A','Y','B']);
assert(select.bindGear(1,1));assert.equal(select.gearLabel(1),'B');
assert.equal(select.reverseLabel,'D-pad ↓');
assert(!select.bindReverse(4));assert(!select.bindReverse(14));
assert(!select.bindLook(2,13,true));assert(!select.bindNeutral(13));
assert(select.bindReverse(11));assert(!select.bindNeutral(11));
assert.equal(select.neutralLabel,'—');assert(!select.bindNeutral(0));assert(!select.bindNeutral(14));
assert(select.bindNeutral(12));assert(!select.bindLook(2,12));
const savedPad=new lib.RacePad();savedPad.poll([spare]);
assert.equal(savedPad.reverseLabel,'RS');assert(!savedPad.bindReverse(12));
assert.equal(savedPad.neutralLabel,'D-pad ↑');assert(savedPad.bindNeutral(12));assert.equal(savedPad.neutralLabel,'—');
assert.equal(savedPad.gearLabel(3),'A');assert.equal(savedPad.labels.confirm,'A');
savedPad.reset();assert.equal(savedPad.reverseLabel,'D-pad ↓');
const modes=()=>{
  const mod={};new Function('exports',ts.transpile(fs.readFileSync('src/shifter.ts','utf8'),
    {module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}))(mod);return mod;
};
const shift=modes(),selector=new shift.GearSelector();
assert.equal(shift.shifting,'Sequential');shift.changeShifting();
assert.equal(modes().shifting,'H-Shifter · Hold');
assert.equal(selector.select(2,4),2);assert.equal(selector.select(undefined,0),undefined);
shift.changeShifting();assert.equal(modes().shifting,'H-Shifter · Neutral');
assert.equal(selector.select(4,16),4);assert.equal(selector.select(2,20),2);
assert.equal(selector.select(undefined,20),2);assert.equal(selector.select(undefined,16),4);
assert.equal(selector.select(undefined,0),0);shift.changeShifting(true);
assert.equal(modes().shifting,'Sequential');
delete global.localStorage;
console.log('Custom controls, prompts, swaps, steering, storage and resets passed.');

// Physical shoulder navigation stays fixed after reassigning driving actions.
const shoulders=new lib.RacePad();
push(7,0);
for(const [id,left,right] of [['DualSense','L1','R1'],['Xbox Wireless Controller','LB','RB']]){
  const poll=()=>shoulders.poll([{...standard,id}]);
  poll();shoulders.swap(4,5);
  push(4);poll();assert.equal(shoulders.tabDirection,-1);
  poll();assert.equal(shoulders.tabDirection,0);
  push(4,0);push(5);poll();assert.equal(shoulders.tabDirection,1);
  push(5,0);poll();shoulders.reset();
  shoulders.swap(4,0);shoulders.swap(5,1);
  assert.equal(shoulders.shoulderLabels.down,left);
  assert.equal(shoulders.shoulderLabels.up,right);
  push(4);poll();assert.equal(shoulders.tabDirection,0);assert(shoulders.pressed(0));
  poll();assert.equal(shoulders.tabDirection,0);
  push(4,0);push(5);poll();assert.equal(shoulders.tabDirection,0);assert(shoulders.pressed(1));
  push(5,0);push(0);poll();assert.equal(shoulders.tabDirection,0);assert(shoulders.pressed(4));
  push(0,0);poll();shoulders.reset();shoulders.swap(4,8);
  push(4);poll();assert.equal(shoulders.tabDirection,0);assert(shoulders.pressed(9));
  push(4,0);push(5);poll();assert.equal(shoulders.tabDirection,1);
  push(5,0);shoulders.poll([]);assert.equal(shoulders.tabDirection,0);
}
console.log('Physical bumper navigation, remapping and hold suppression passed.');

// Remapping a held control must not immediately trigger its new action.
const capture=new lib.RacePad();
capture.poll([standard]);
push(2);capture.poll([standard]);assert(capture.pressed(2));
capture.swap(0,2);capture.poll([standard]);
assert(capture.held(0)&&!capture.pressed(0));
push(2,0);capture.poll([standard]);
push(2);capture.poll([standard]);assert(capture.pressed(0));
push(2,0);capture.poll([standard]);
push(7);push(2);push(5);
capture.poll([standard],false);
assert(!capture.gas&&!capture.steer&&!capture.pressed(0)&&!capture.tabDirection);
capture.poll([standard]);
assert(!capture.pressed(0)&&!capture.tabDirection);
push(2,0);push(5,0);push(7,0);capture.poll([standard]);
push(2);capture.poll([standard]);assert(capture.pressed(0));
capture.setup=new lib.PadSetup();
push(2,0);capture.poll([standard],false);
assert.equal(capture.calibrationPrompt(),'Release the control');
capture.poll([standard]);assert.match(capture.calibrationPrompt(),/^1 \/ 9/);
console.log('Held remaps, focus recovery and background calibration passed.');

// Right-stick camera input is separate from steering, triggers and menus.
{
  const driver=new lib.RacePad();
  const device={...pad,axes:[-.6,0,0,0],buttons:buttons.map(()=>({value:0,pressed:false}))};
  driver.poll([device]);
  const left=driver.steer;
  for(const [x,y,angle] of [[0,0,0],[.1,.1,0],[1,0,Math.PI/2],[-1,0,-Math.PI/2],[0,-1,0],[0,1,Math.PI]]){
    device.axes=[-.6,0,x,y];
    driver.poll([device]);
    assert.equal(driver.lookYaw,angle);
    assert.equal(driver.steer,left);
    assert(!driver.gas&&!driver.brake&&!driver.pressed(15));
  }
  driver.poll([device],false);assert.equal(driver.lookYaw,0);
  driver.poll([device]);driver.poll([]);assert.equal(driver.lookYaw,0);
  driver.poll([{...device,id:'Rolling Start wheel'}]);assert.equal(driver.lookYaw,0);
  console.log('Independent right stick, focus, disconnect and wheel passed');
}
{
  const prefs=new Map();
  global.localStorage={getItem:k=>prefs.get(k),setItem:(k,v)=>prefs.set(k,v),removeItem:k=>prefs.delete(k)};
  const d={...pad,id:'Xbox Wireless Controller',axes:[.6,0,0,0],
    buttons:buttons.map(()=>({value:0,pressed:false}))};
  const driver=new lib.RacePad();
  driver.poll([d]);const steer=driver.steer;
  for(const [i,n] of [14,15,13,12].entries())assert(driver.bindLook(i,n));
  assert(!driver.bindLook(0,7));
  const press=(n,v)=>{d.buttons[n]={value:v,pressed:!!v};driver.poll([d])};
  press(14,1);assert.equal(driver.lookYaw,-Math.PI/2);assert.equal(driver.steer,steer);assert(driver.pressed(14));
  press(13,1);assert.equal(driver.lookYaw,-Math.PI*.75);
  press(14,0);assert.equal(driver.lookYaw,Math.PI);press(13,0);assert.equal(driver.lookYaw,0);
  d.axes=[.6,0,1,0];press(12,1);assert.equal(driver.lookYaw,0);press(12,0);assert.equal(driver.lookYaw,Math.PI/2);
  driver.cycleLookStick();driver.poll([d]);assert.equal(driver.steer,1);assert(driver.lookYaw>0);
  driver.cycleLookStick();driver.poll([d]);assert.equal(driver.steer,steer);assert.equal(driver.lookYaw,0);
  const next=new lib.RacePad();next.poll([d]);assert.equal(next.lookStick,'Off');assert.deepEqual(next.lookButtons,[14,15,13,12]);
  next.poll([{...d,id:'DualSense'}]);assert.equal(next.lookStick,'Right');assert.equal(next.lookButtons[0],-1);
  next.poll([d]);assert(next.bindLook(0,14));assert.equal(next.lookButtons[0],-1);
  next.reset();assert(next.lookButtons.every(i=>i===-1));assert.equal(next.lookStick,'Right');
  delete global.localStorage;
  console.log('Directional glances, simultaneous steering, swaps, profiles and reset passed.');
}

// Drive the actual MT input branch. Face buttons must not retry or change cameras.
{
  const main=fs.readFileSync('src/main.ts','utf8');
  const code='class Rig {'+main.slice(main.indexOf('private readonly keys ='),main.indexOf('// UI overlays'))+
    ' poll(pad){'+main.slice(main.indexOf('if (pad.pressed(9)) return this.pauseRace();'),main.indexOf('private get gas()'))+'}';
  const pad=new lib.RacePad(),device={index:0,id:'Xbox',mapping:'standard',connected:true,axes:[0,0,0,0],
    buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
  const press=i=>{device.buttons.forEach((b,j)=>{b.pressed=i===j;b.value=+b.pressed});pad.poll([device])};
  press(-1);
  for(const released of [undefined,0]){
    shift.changeShifting();
    const Rig=new Function('shifting','layout','gearKeys','GearSelector',
      ts.transpile(code,{target:ts.ScriptTarget.ES2022})+';return Rig')(shift.shifting,kb.layout,kb.gearKeys,shift.GearSelector);
    const game=Object.assign(new Rig(),{phase:'racing',transmission:'MT',pad,touch:{enabled:false},practice:true,player:{}});
    for(const [slot,gear] of [[1,4],[0,2],[2,1],[3,3]]){
      press(slot);game.poll(pad);assert.equal(game.gearInput(),gear);
      game.selectedGear=undefined;press(-1);game.poll(pad);assert.equal(game.gearInput(),released);
    }
    assert(pad.bindNeutral(12));
    press(12);game.poll(pad);assert.equal(game.selectedGear,released===0?undefined:0);
    assert.equal(game.gearInput(),0);
    game.selectedGear=undefined;press(-1);game.poll(pad);
    for(let i=0;i<120;i++)assert.equal(game.gearInput(),0);
    press(0);game.poll(pad);assert.equal(game.gearInput(),2);
    press(-1);game.poll(pad);game.selectedGear=undefined;assert.equal(game.gearInput(),released);
    assert(pad.bindNeutral(12));
    if(released===0){
      game.blockedGearButtons=1;press(0);assert.equal(game.gearInput(),0);
      press(-1);game.gearInput();press(0);assert.equal(game.gearInput(),2);
    }
    press(-1);game.selectedGear=undefined;game.gearInput();
    game.player={gear:1,canChangeDirection:true,neutral:true};
    const sample=slot=>{
      press(slot);game.poll(pad);const input=game.gearInput();
      game.selectedGear=undefined;assert(!game.shiftDownQueued);return input;
    };
    assert.equal(sample(4),released,'look back must never engage reverse');
    device.axes[1]=1;assert.equal(sample(-1),released);assert(pad.held(13)&&!pad.held(26));
    device.axes[1]=0;game.player.canChangeDirection=false;
    assert.equal(sample(13),released);game.player.canChangeDirection=true;
    assert.equal(sample(13),released,'must press again below the speed limit');
    sample(-1);assert.equal(sample(13),-1);
    game.player.reversing=true;
    assert.equal(sample(13),released===0?-1:undefined);
    assert.equal(sample(-1),released);
    assert.equal(sample(2),1);game.player.reversing=false;sample(-1);
    assert(pad.bindReverse(11));assert.equal(sample(13),released);
    assert.equal(sample(11),-1);sample(-1);pad.reset();
    console.log(shift.shifting,'race input and dedicated reverse verified');
  }
}

// Xbox raw layouts and a browser presenting the right stick as trigger buttons.
{
  global.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
  const make=(id,axes,count,mapping='')=>({index:3,id,axes,mapping,connected:true,
    buttons:Array.from({length:count},()=>({value:0,pressed:false}))});
  for(const left of [2,4]){
    const device=make('Xbox Linux '+left,[0,0,0,0,0,-1,0,0],11);
    device.axes[left]=-1;
    const game=new lib.RacePad(),poll=()=>game.poll([device],true,false,true);
    poll();assert(game.connected&&!game.gas&&!game.brake);
    device.axes[left===2?3:2]=-1;device.axes[left===2?4:3]=.22;
    poll();assert(!game.gas&&!game.brake);
    device.axes[5]=1;device.axes[left]=0;poll();
    assert(game.gas===1&&game.brake>.47&&game.brake<.5);
    device.axes[5]=-1;device.buttons[7]={value:1,pressed:true};poll();
    assert(game.pressed(9)&&!game.gas);
  }
  const device=make('Xbox misreported',[0,0,0,0,1,-1],17,'standard');
  const game=new lib.RacePad(),poll=()=>game.poll([device]);
  device.buttons[7]={value:1,pressed:true};device.axes[2]=-1;
  poll();assert.equal(game.gas,1);
  device.axes[2]=0;game.setup=new lib.TriggerSetup();poll();poll();
  device.axes[5]=1;poll();device.axes[5]=-1;poll();
  device.axes[5]=1;poll();assert.match(game.calibrationPrompt(),/Same trigger/);
  device.axes[5]=-1;poll();device.axes[4]=-1;poll();device.axes[4]=1;poll();
  assert(!game.setup);device.axes[2]=-1;poll();
  assert(game.lookYaw<0&&!game.gas&&!game.brake);
  device.axes[4]=0;device.axes[5]=1;device.buttons[12]={value:1,pressed:true};poll();
  assert(game.held(12)&&game.gas===1&&game.brake>.47&&game.brake<.5);
  const again=new lib.RacePad();again.poll([device]);assert.equal(again.brake,game.brake);
  again.poll([device],false);assert(!again.gas&&!again.brake);
  again.setup=new lib.TriggerSetup();again.poll([device]);again.setup=undefined;
  again.poll([device]);assert.equal(again.gas,1);
  again.reset();device.buttons[7]={value:0,pressed:false};again.poll([device]);assert(!again.gas);
  const shared=make('Xbox shared',[0,0,0,0],17,'standard');
  game.poll([shared]);game.setup=new lib.TriggerSetup();game.poll([shared]);
  for(const v of [1,0,-1,0,.7]){shared.axes[2]=v;game.poll([shared])}
  assert(game.gas>.65&&!game.brake&&!game.lookYaw&&!game.dualStick);
  const normal=make('DualSense triggers',[0,0,0,0],17,'standard');
  game.poll([normal]);game.setup=new lib.TriggerSetup();game.poll([normal]);
  for(const i of [7,6])for(const v of [1,0]){normal.buttons[i].value=v;game.poll([normal])}
  assert(!game.setup&&game.dualStick);
  normal.buttons[6].value=.76;game.poll([normal]);assert(game.brake>.73&&!game.gas);
  delete global.localStorage;
  console.log('Raw Xbox axes, phantom pedal buttons, inverted and shared triggers, reset and reload passed.');
}
