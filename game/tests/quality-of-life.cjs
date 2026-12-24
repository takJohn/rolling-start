const fs=require('node:fs'),ts=require('typescript'),assert=require('node:assert/strict');
const values=new Map();
const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
function load(file,imports={},document={hidden:false}){
 const api={};
 const code=ts.transpileModule(fs.readFileSync('src/'+file+'.ts','utf8'),{
  compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}
 }).outputText;
 new Function('exports','require','localStorage','document','matchMedia',code)(api,k=>imports[k]??{},storage,document,()=>({matches:true}));
 return api;
}
const {ArcadeAudio}=load('audio');
for(const channel of ['master','music','engine','effects','voice']){
 values.clear();
 const audio=new ArcadeAudio();
 const toggle=a=>channel==='master'?a.toggleMute():a.toggleChannel(channel);
 audio.setVolume(channel,.45);
 toggle(audio);
 const reload=new ArcadeAudio();
 assert.equal(reload.volume(channel),0);
 toggle(reload);
 assert.equal(reload.volume(channel),.45);
 assert.equal(new ArcadeAudio().volume(channel),.45);
}
console.log('All five channel levels restored across reloads.');
(async()=>{
 const {RaceHaptics}=load('haptics');
 const h=new RaceHaptics();
 assert.equal(await h.test(),false);
 let pulse;
 const pad={connected:true,index:0,id:'pad',vibrationActuator:{playEffect:async(_,data)=>{pulse=data;return 'complete'}}};
 h.connect(pad);assert(await h.test());assert.equal(pulse.duration,240);
 h.connect({...pad,id:'unsupported',vibrationActuator:{playEffect:async()=>{throw Error('unsupported')}}});
 assert.equal(await h.test(),false);
 console.log('Vibration pulse, no device and rejected requests passed.');
 const fields={};
 const element=()=>({classList:{toggle(){},remove(){}},dataset:{},style:{setProperty(){}},
  querySelector:k=>fields[k]??=element(),querySelectorAll:()=>Array.from({length:5},element),
  append(child){this.textContent+=' '+child.textContent},replaceChildren(){},setAttribute(){}});
 const {Showcase}=load('showcase',{'./buttons':{backLabel:()=>''},'./hud':{formatTime:String},
  './courseMarks':{paints:{park:['a','b','c']},mark:()=>''},'./postcard':{routeDrawing(){}}},{createElement:element});
 const view=new Showcase();
 const track={direction:1,totalLength:1234,course:{id:'park',laps:8}};
 let finish;
 const stale=new Promise(r=>finish=r);
 view.draw(track,0,0,()=>stale);
 track.direction=-1;
 view.draw(track,0,0,async gear=>gear==='AT'?30:29);
 const flush=()=>new Promise(r=>setImmediate(r));
 await flush();finish(999);await flush();
 const best=fields['.stage-best'];
 assert.equal(best.textContent,'Best race AT  30 MT  29');
 view.draw(track,0,1,async gear=>gear==='AT'?Infinity:15);
 await flush();assert.equal(best.textContent,'Best lap MT  15');
 view.draw(track,0,1,async()=>Infinity);
 await flush();assert(best.hidden);
 console.log('Course bests, layout changes, missing times and late responses passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
