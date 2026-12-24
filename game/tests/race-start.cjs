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
new Function('window','layout','stopScroll',compile(listeners)).call(game,
  {addEventListener(name,fn){events[name]=fn}},layout,()=>{});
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
