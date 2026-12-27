// Run the actual Controls navigation and Wheel binding render against a scrolled panel.
const assert=require('node:assert/strict');
const ts=require('typescript');
const doc={createElement:tag=>Object.assign(new Button(0),{tag})};
class Button {
  constructor(top,nav=false){this.top=top;this.nav=nav;this.classList={add(){}}}
  focus(){doc.activeElement=this}
  click(){this.onclick()}
  closest(s){return s==='#wheel-settings nav'&&this.nav?this:s==='#wbody'&&this.inBody?body:null}
  matches(){return this.nav&&this.active}
  setAttribute(k,v){if(k==='aria-pressed')this.active=v==='true'}
  getBoundingClientRect(){return {top:this.top-(this.inBody?body.scrollTop:0)}}
  scrollIntoView(){}
  append(){}
}
function load(name){
  const api={};
  new Function('exports','require','document','HTMLSelectElement','HTMLInputElement',
    ts.transpile(require('fs').readFileSync('src/'+name+'.ts','utf8'),
    {module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}))
    (api,id=>['./wheelInput','./shifter','./pad'].includes(id)?load(id.slice(2)):{},doc,class{},class{});
  return api;
}
const {Controls}=load('controls'),{Wheel}=load('wheel');
const outer=new Button(0),device=new Button(40),done=new Button(400);
const tabs=[0,1,2,3].map(()=>new Button(80,true));
const body={items:[],scrollTop:0,contains:b=>body.items.includes(b),
  querySelectorAll:()=>body.items,querySelector:()=>body.items[0],
  replaceChildren(){if(this.contains(doc.activeElement))doc.activeElement=null;this.items=[]},
  append(b){if(b.tag==="p")return;b.top=120+40*this.items.length;b.inBody=true;this.items.push(b)}};
const panel={hidden:false,querySelector:s=>s==='#wbody'?body:{},
  querySelectorAll:s=>s.startsWith('nav')?tabs.filter(b=>!s.includes(':enabled')||!b.disabled):[device,...tabs,...body.items,done]};
const wheel=Object.assign(Object.create(Wheel.prototype),{panel,el:id=>panel.querySelector('#w'+id),selected:{id:'test',axes:[],buttons:[]},tab:0,binding:-1});
const controls=Object.assign(Object.create(Controls.prototype),{wheel,content:{},tabButtons:[outer],tab:0,chime(){}});
const move=(x,y,expected)=>{controls.move(x,y);assert.equal(doc.activeElement,expected)};
wheel.render();
assert.deepEqual(tabs.map(t=>t.disabled),[false,true,true,false]);
wheel.config={buttons:Array(20).fill(-1)};
wheel.render();
tabs.forEach((b,i)=>b.onclick=()=>{wheel.tab=i;tabs.forEach(t=>t.active=t===b)});
outer.focus();move(0,1,device);move(0,1,tabs[0]);
for(const i of [1,2,3,0]){move(1,0,tabs[i]);assert.equal(wheel.tab,i)}
move(-1,0,tabs[3]);move(-1,0,tabs[2]);
wheel.render();
move(0,1,body.items[0]);
for(let i=1;i<=19;i++)move(0,1,body.items[i]);
body.scrollTop=360;
doc.activeElement.click();
assert.equal(wheel.binding,18);
assert.equal(doc.activeElement,body.items[19]);
wheel.binding=-1;wheel.render();
assert.equal(doc.activeElement,body.items[19]);
for(let i=18;i>=0;i--)move(0,-1,body.items[i]);
move(0,-1,tabs[2]);move(0,-1,device);move(0,-1,outer);
console.log('Wheel tab wrap, binding focus, scrolled list and return passed');
