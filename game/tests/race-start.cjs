// Exercise the production keyboard listeners across transmission confirmation.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const compile = source => ts.transpileModule(source, {
  compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}
}).outputText;
const main = fs.readFileSync('src/main.ts','utf8');
const listeners = main.slice(main.indexOf("window.addEventListener('keydown', (e) =>"),
  main.indexOf("document.addEventListener('visibilitychange'"));
const gas = main.match(/private get gas\(\).*$/m)[0];
const layout = {gas:'ArrowUp',up:[],down:[]};
const events = {};
const game = {keys:new Set(),world:{},ending:{},scores:{resetControls(){}},controls:{},pause:{},
  touch:{},pad:{gas:0},pauseRace(){},front:{input(x,y,confirm){if(confirm)game.phase='countdown'}}};
new Function('window','layout','stopScroll','document',compile(listeners)).call(game,
  {addEventListener(name,fn){events[name]=fn}},layout,()=>{},{fullscreenEnabled:true});
const readGas = new Function('layout',compile('class Controls { '+gas+' }')+
  ';return Object.getOwnPropertyDescriptor(Controls.prototype,"gas").get')(layout);
const send = (code,type='keydown') => events[type]({code,preventDefault(){}});
for (const key of ['ArrowUp','KeyZ','ArrowLeft','ArrowDown','ArrowRight']) {
  game.phase='title';
  send(key);
  send('Enter');
  assert.equal(game.phase,'countdown');
  game.phase='racing';
  assert.equal(readGas.call(game),Number(['ArrowUp','KeyZ'].includes(key)));
  assert(!game.keys.has('ArrowLeft') && !game.keys.has('ArrowDown') && !game.keys.has('ArrowRight'));
  send(key,'keyup');
  assert.equal(readGas.call(game),0);
}
game.phase='title';
send('ArrowUp'); send('Enter'); send('ArrowUp','keyup');
game.phase='racing';
assert.equal(readGas.call(game),0);
send('ArrowUp');
assert.equal(readGas.call(game),1);
events.blur();
assert.equal(readGas.call(game),0);
layout.name='Custom'; layout.gas='ArrowRight';
game.phase='title';
send('ArrowRight'); send('Enter');
assert.equal(readGas.call(game),1);
console.log('Held throttle, release before GO, menu navigation, blur and custom gas passed.');

let toggles=0;
game.pause.toggleFullscreen=()=>toggles++;
game.phase='title';
send('KeyF');
events.keydown({code:'KeyF',repeat:true,preventDefault(){}});
events.keydown({code:'KeyF',ctrlKey:true,preventDefault(){}});
assert.equal(toggles,1);
layout.gas='KeyF';
send('KeyF');
assert(game.keys.has('KeyF'));
assert.equal(toggles,1);
console.log('Fullscreen shortcut, key repeat, browser modifiers and custom F binding passed.');

let hidden=0,paused=0,prompts=0,retries=0;
game.phase='racing';
game.pause.toggleHud=()=>hidden++;
game.pause.confirmRestart=()=>prompts++;
game.pauseRace=()=>paused++;
game.restart=()=>retries++;
layout.restart='KeyR';
send('KeyH');
assert.equal(hidden,1);
layout.gas='KeyH';
send('KeyH');
assert.equal(hidden,1);
assert(game.keys.has('KeyH'));
send('KeyR');
game.attack=true;send('KeyR');
game.attack=false;game.practice=true;send('KeyR');
assert.deepEqual([paused,prompts,retries],[1,1,2]);
console.log('HUD shortcut, custom bindings and mode-specific restart behaviour passed.');

const api = {};
new Function('exports','require','document',compile(fs.readFileSync('src/hud.ts','utf8')))(
  api,()=>({displaySpeed:String}),{createElement:()=>({})});
const hud = {timerEl:{classList:{toggle(name,on){this[name]=on}}},lapEl:{classList:{toggle(){}}},
  lapTimeEl:{replaceChildren(...digits){this.textContent=digits.map(d=>d.textContent).join('')}},lapText:'',
  wrongWay:{},speedEl:{},gearEl:{},transModeEl:{},needle:{style:{}},shiftLight:{dataset:{}},
  airflowLevel:0,updateTraffic(){},drawMinimap(){}};
for(const [seconds,expected] of [[45,45],[10.01,11],[10,10],[9.01,10],[.01,1],[0,0],[-.01,0],[21.5,22]]){
  api.ArcadeHUD.prototype.update.call(hud,{lap:1,totalLaps:8,draftStrength:0},seconds,61.23,{course:{}},[{}]);
  assert.equal(hud.timerEl.textContent,String(expected));
  assert.equal(hud.timerEl.classList['low-time'],seconds<=10);
  assert.equal(hud.lapTimeEl.textContent,'1:01.23');
}
console.log('Countdown, low-time warning, time extension and lap hundredths passed.');

// Audio shortcuts must leave the central countdown and gas prompt alone.
{
 const body={dataset:{}},pending=new Map();
 let serial=0;
 const notice=main.slice(main.indexOf('private audioNotice('),main.indexOf('private countdownTimer'));
 game.audioNotice=new Function('window','document','clearTimeout',
   compile('class Notice { '+notice+' }')+';return Notice.prototype.audioNotice')(
   {setTimeout(fn,delay){assert.equal(delay,850);pending.set(++serial,fn);return serial}},
   {body},id=>pending.delete(id));
 layout.music='KeyB';layout.mute='KeyM';game.phase='countdown';
 game.audio={toggleMusic:()=>false,toggleMute:()=>true};
 send('KeyB');assert.equal(body.dataset.audioNotice,'MUSIC OFF');
 send('KeyM');assert.equal(body.dataset.audioNotice,'AUDIO MUTED');
 assert.equal(pending.size,1);pending.get(serial)();assert.equal(body.dataset.audioNotice,undefined);
 console.log('Independent countdown audio notices and replacement passed.');
}
