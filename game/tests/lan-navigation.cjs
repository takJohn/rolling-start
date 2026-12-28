const assert=require('node:assert/strict');
const ts=require('typescript');
const {compileFunction}=require('node:vm');
const out={},doc={activeElement:null};
class Select {}
const code=ts.transpileModule(require('node:fs').readFileSync('src/lan.ts','utf8')+'\nexport {lastTransmission,rememberTransmission};',{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText;
const saved=new Map();
const storage={getItem:key=>saved.get(key),setItem:(key,value)=>saved.set(key,value)};
function load(target){
 compileFunction(code,['exports','require','document','HTMLSelectElement','localStorage'])(target,()=>({}),doc,Select,storage);
 return target;
}
load(out);
assert.equal(out.lastTransmission('Tak'),'AT');
out.rememberTransmission({name:'Tak',gear:'MT'});
const rejoined=load({});
assert.equal(rejoined.lastTransmission(' tak! '),'MT');
assert.equal(rejoined.lastTransmission('Codex'),'AT');
rejoined.rememberTransmission({name:'Codex',gear:'AT'});
assert.equal(rejoined.lastTransmission('Tak'),'MT');
rejoined.rememberTransmission({name:'Tak',gear:'AT'});
assert.equal(load({}).lastTransmission('Tak'),'AT');
assert(!saved.has('rollingstart.transmission'));
storage.setItem=()=>{throw Error('quota')};
out.rememberTransmission({name:'Tak',gear:'MT'});
assert.equal(out.lastTransmission('Tak'),'MT');
storage.getItem=()=>{throw Error('blocked')};
assert.equal(out.lastTransmission('New'),'AT');
assert.equal(out.lastTransmission('Tak'),'MT');
console.log('LAN transmission reload, separate drivers, AT reset and blocked storage passed.');
const ui=Object.create(out.Lan.prototype);
const actions=[];
function button(id){
 return {id:'lan-'+id,classList:{add(){}},getClientRects(){return this.hidden?[]:[1]},
  focus(){doc.activeElement=this},scrollIntoView(){},click(){actions.push(id)}};
}
const mode=Object.assign(new Select(),button('mode'),{length:2,selectedIndex:0,dispatchEvent(e){actions.push(e.type)}});
const ready=button('ready'),start=button('start'),leave=button('leave'),next=button('reset');
const list={clientHeight:160,scrollTop:0};
let items=[mode,button('course'),ready,start,leave];
items[1].hidden=true;
ui.root={hidden:false,querySelectorAll:()=>items};
ui.state={phase:'lobby'};
ui.el=id=>id==='list'?list:{};
ui.navigate(1,0);assert.equal(mode.selectedIndex,1);
ui.navigate(-1,0);assert.equal(mode.selectedIndex,0);
ui.navigate(0,1);assert.equal(doc.activeElement,ready);
ui.navigate(0,0,true);ui.navigate(0,0,false,false,true);
assert.deepEqual(actions,['change','change','ready','start']);
ui.state.phase='loading';ui.navigate(0,0,true);assert.equal(actions.length,4);
items=[next,leave];ui.state.phase='race';ui.navigate(0,0,true);assert.equal(actions.length,4);
ui.menu=true;ui.pause=()=>ui.menu=false;ui.navigate(0,0,false,true);assert(!ui.menu);
ui.state.phase='results';ui.navigate(0,0,false,false,false,1);assert(list.scrollTop>0);
ui.navigate(0,0,false,false,true);assert.equal(actions.at(-1),'reset');
ui.root.hidden=true;ui.navigate(0,0,true);assert.equal(actions.length,5);
console.log('LAN controller focus, selections, ready/start, pause, results and race guards passed.');
