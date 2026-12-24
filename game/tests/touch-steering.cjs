// Compare the same thumb movement through the actual touch curve and vehicle simulation.
const fs=require('node:fs'), ts=require('typescript'), assert=require('node:assert/strict');
function load(name, storage, imports={}) {
  const source=fs.readFileSync('src/'+name+'.ts','utf8');
  const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const api={};
  new Function('exports','require','localStorage',js)(api,id=>id==='three'?require('three'):imports[id],storage);
  return api;
}
const {SpeedwayTrack}=load('track',null,{'./courseProps':{addCourseProps:()=>()=>{}}});
SpeedwayTrack.prototype.buildMeshes=()=>{};
const {harbour}=load('harbour',null,{'./harbourRamps':load('harbourRamps'),'./harbourScene':{buildHarbour:()=>()=>{}}});
const {PlayerCarPhysics}=load('physics');
const {steering}=load('touch');
for(const track of [new SpeedwayTrack(),new SpeedwayTrack(harbour)]) {
  let bend=0;
  while(bend<track.totalLength && Math.abs(track.sampleAt(bend,true).curvature)<.006) bend++;
  assert(bend<track.totalLength);
  const scores=[];
  for(const setting of [0,1,2]){
    let drift=0, trials=0, deviation=0;
    for(const mirror of [false,true])for(const mode of ['AT','MT'])for(const hz of [30,60,120]){
      track.setMirror(mirror);
      for(const origin of [80,120,145]) for(const turning of [true,false]){
        const car=new PlayerCarPhysics();
        car.resetForRollingStart(track,mode,turning?bend:0);
        Object.assign(car,{lateral:0,speed:78,gear:4});
        const direction=Math.sign(track.sampleAt(bend,true).curvature);
        for(let i=0;i<hz*(turning ? .45 : 1);i++){
          const t=i/hz;
          const dx=turning ? 40*direction*Math.min(1,t/.12) : 8*Math.sin(4*Math.PI*t);
          const event=car.update(1/hz,{gasAmount:1,brakeAmount:turning&&t<.10?1:0,
            steerAxis:steering(origin,origin+dx,956,440,setting)},track,false,0);
          assert(!event.wallHitIntensity);
          if(!turning)deviation=Math.max(deviation,Math.abs(car.lateral));
        }
        if(turning){trials++;drift+=Number(car.isDrifting)}
        else assert(!car.isDrifting);
      }
    }
    scores.push(drift);
    console.log(track.course.id,['Normal','Quick','Fast'][setting],drift+'/'+trials,'drift entries, peak straight offset',deviation.toFixed(3),'m');
  }
  assert(scores[1]>scores[0] && scores[1]===scores[2]);
}
for(const saved of [null,'0','1','2','','invalid']){
  let value=saved;
  const settings=load('touch',{getItem:()=>value,setItem:(_,v)=>value=v});
  const initial=['0','1','2'].includes(saved)?Number(saved):1;
  assert.equal(settings.touchLevel(),initial);
  settings.cycleTouchLevel();
  assert.equal(value,String((initial+1)%3));
  settings.resetTouchLevel();
  assert.equal(settings.touchLevel(),1);
  assert.equal(value,'1');
}
assert.equal(load('touch').touchLevel(),1);
console.log('Quick default, stored preferences, cycling, reset and unavailable storage passed.');
