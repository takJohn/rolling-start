const assert=require('node:assert/strict'),ts=require('typescript'),fs=require('fs');
const read=name=>fs.readFileSync('src/'+name+'.ts','utf8');
const compile=s=>ts.transpileModule(s,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const noop=()=>{};
const memory=new Map();
const storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
const element=()=>({dataset:{},setAttribute:noop,removeAttribute:noop,append:noop,focus:noop,showModal:noop,querySelector:element});
const doc={createElement:element,body:element()};
const api={};
new Function('exports','require','document','localStorage',compile(read('scores')))(api,
 ()=>({actionKey:noop,backLabel:noop,stopScroll:noop,formatTime:String}),doc,storage);
const warnings=[];
function board(){
 const scores=new api.Scores(noop,x=>warnings.push(x));
 scores.renderRows=scores.theme=noop;
 scores.show('test',{},10,noop,noop);
 return scores;
}
memory.set('rollingstart.initials','invalid');
let scores=board();
assert.deepEqual(scores.letters,[0,0,0]);
scores.letters=[19,0,10];
scores.save();
scores=board();
assert.deepEqual(scores.letters,[19,0,10]);
scores.letters=[0,1,2];scores.skip();
assert.deepEqual(board().letters,[19,0,10]);
storage.setItem=()=>{throw Error('blocked')};
scores=board();scores.letters=[17,18,28];scores.save();
assert.deepEqual(warnings,['Leaderboard entry']);
scores.show('test',{},9,noop,noop);
assert.deepEqual(scores.letters,[17,18,28]);
console.log('Initials, skipped entries, blocked saves and session fallback passed.');

const main=read('main');
const camera=main.slice(main.indexOf('  private cameraMode:'),main.indexOf('  private countdownTimer'));
const restore=main.slice(main.indexOf("    try{\n      const camera=localStorage"),main.indexOf('    try{this.ghostOn='));
const Rig=new Function('localStorage',compile(main.match(/const CAMERA_NAMES = .*$/m)[0]+'\nclass Rig{'+camera+'constructor(){'+restore+'}}')+';return Rig;')(
 {setItem:(k,v)=>memory.set(k,v),getItem:k=>memory.get(k)});
const names=[];
const rig=Object.assign(new Rig(),{phase:'racing',hud:{showCallout:name=>names.push(name)}});
const tap=new Function('code',main.slice(main.indexOf('    switch(code){'),main.indexOf('\n  });',main.indexOf('    switch(code){'))));
tap.call(rig,'KeyC');
assert.deepEqual(names,['WIDE CHASE']);
assert.equal(new Rig().drivingCamera,1);
rig.phase='countdown';tap.call(rig,'KeyC');
assert.equal(names.length,1);
assert.equal(new Rig().drivingCamera,2);
memory.set('rollingstart.camera','-1');assert.equal(new Rig().drivingCamera,0);
console.log('Touch camera name, countdown protection and camera reload passed.');

const db={};
let tx;
const indexed={open(){const request={result:{transaction(){return tx}}};queueMicrotask(()=>request.onsuccess());return request}};
new Function('exports','require','indexedDB',compile(read('attack')+'\nexport {save};'))(db,()=>({}),indexed);
(async()=>{
 for(const result of ['abort','complete','throw']){
  let wrote=false;
  tx={error:Error('quota'),objectStore:()=>({
    get(){const q={};queueMicrotask(()=>q.onsuccess());return q},
    put(){wrote=true;if(result==='throw')throw Error('quota');queueMicrotask(()=>tx['on'+result]())}
  })};
  const save=db.save('run',{time:1},false);
  if(result==='complete')await save;
  else await assert.rejects(save,/quota/);
  assert(wrote);
 }
 console.log('Ghost transaction commit, rollback and write failures passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
