// Exercise actual coastal scenery, driver positions and PCM, without speakers.
const assert=require('node:assert/strict'), fs=require('node:fs'), ts=require('typescript');
const T=require('three');
const modules={three:T,'./bayArt':{V:T.Vector3},'./courseProps':{},'./landscape':{},'./textures':{},
  './riviera':{buildRiviera:()=>()=>{}}};
function load(id){
  if(modules[id])return modules[id];
  if(!fs.existsSync('src/'+id+'.ts'))return {default:id};
  const api=modules[id]={};
  const {outputText}=ts.transpileModule(fs.readFileSync('src/'+id+'.ts','utf8'),
    {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
  new Function('exports','require','window','document','fetch',outputText)(
    api,load,{setTimeout:()=>1},{hidden:false},async url=>({arrayBuffer:async()=>url}));
  return api;
}

// A two-lap race reaches halfway and the final lap at the same instant.
for(let attempt=0;attempt<2;attempt++){
  const booth=new (load('./commentary').Commentary)();
  const say=(t,rank,lapCompleted=false)=>booth.update(t,rank,false,{
    lap:2,totalLaps:load('./coast').coast.laps,metresToLine:800,timeLeft:40,lapCompleted
  });
  assert.equal(say(89,8,true),'Final lap!');
  say(140,1);
  assert.equal(say(140.5,1),'And you take the lead!');
  say(148,2);say(149,2);
  say(158,1);
  assert.equal(say(158.5,1),'');
  assert.equal(booth.finish(false,1),'victory');
}
console.log('Bay final lap, lead, retake and fresh race calls passed.');

const sources=[];
function param(){
  return {value:0,targets:[],cancelScheduledValues(){},
    exponentialRampToValueAtTime(x){this.value=x},setValueAtTime(x){this.value=x},linearRampToValueAtTime(x){this.value=x},
    setTargetAtTime(x){assert(Number.isFinite(x));this.targets.push(x);this.value=x}};
}
function node(){
  return {context:ctx,outputs:[],connect(next){this.outputs.push(next);return next},
    disconnect(next){assert(this.outputs.includes(next));this.outputs=this.outputs.filter(p=>p!==next)}};
}
const ctx={currentTime:0,
  suspend:async()=>{ctx.state='suspended'},resume:async()=>{ctx.state='running'},
  decodeAudioData:async()=>({sampleRate:48000,numberOfChannels:2,length:4800000,copyFromChannel(){},duration:100}),
  createBuffer:(_,n,rate)=>({data:new Float32Array(n),duration:n/rate,getChannelData(){return this.data}}),
  createGain:()=>({...node(),gain:param()}),
  createStereoPanner:()=>({...node(),pan:param()}),
  createDelay:()=>({...node(),delayTime:param()}),
  createBiquadFilter:()=>({...node(),frequency:param()}),
  createBufferSource(){
    const src={...node(),playbackRate:param(),start(t=0){this.at=t},stop(t){this.end=t}};
    sources.push(src);return src;
  }
};

const {baySamples,generateBaySamples,BayAmbience,baySplash}=load('./bayAudio');
const pcm=baySamples(ctx);
// A short confirmation can hand off after any chunk, even midway through surf.
const partial=generateBaySamples(ctx);
for(let i=0;i<10;i++)assert.equal(partial.next().done,false);
const resumed=baySamples(ctx,partial);
for(const name of Object.keys(pcm))assert.deepEqual(resumed[name].data,pcm[name].data,name);
const incremental=generateBaySamples(ctx);
let step;
do{step=incremental.next()}while(!step.done);
for(const name of Object.keys(pcm))assert.deepEqual(step.value[name].data,pcm[name].data,name);
for(const [name,{data}] of Object.entries(pcm)){
  const peak=data.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
  const rms=Math.sqrt(data.reduce((s,v)=>s+v*v,0)/data.length);
  assert(peak<=1 && rms>.08 && rms<.3,name+' has headroom');
  assert(Math.abs(data[0])+Math.abs(data.at(-1))<.001,name+' endpoints');
}
const {SpeedwayTrack}=load('./track');
SpeedwayTrack.prototype.buildMeshes=()=>{};
assert(!('rotor' in pcm || 'jets' in pcm));
const track=new SpeedwayTrack({...load('./coast').coast,scenery(t){
  return load('./dolphins').buildPod(t,t.group);
}});
const unit=track.course.metresPerUnit;
const {ArcadeAudio}=load('./audio');
const level=src=>src.outputs[0].gain.value;
const pan=src=>src.outputs[0].outputs[0].pan.value;
const shots=buffer=>sources.filter(s=>s.buffer===buffer);
for(const mirror of [false,true]){
  track.setMirror(mirror);
  const d=track.direction;
  const mix={ctx,dry:node(),effects:node()};
  for(const hz of [30,60,120]){
    sources.length=0;
    const bay=new BayAmbience(mix,pcm,d);
    const audio=Object.assign(new ArcadeAudio(),{bay});
    function step(s,lap=1){
      const dt=1/hz;
      ctx.currentTime+=dt;
      s*=unit;
      track.updateScenery(dt,s,lap);
      audio.bayTrackside(track,track.trackToWorld(s,0,1),s,84,dt,lap,true);
    }
    step(0);
    const [near,far]=sources;
    assert(level(near)>level(far));
    assert(pan(near)*d>0 && pan(far)*d<0);
    step(150);step(152);
    assert.equal(shots(pcm.bell).length,0);
    for(let i=0;i<2;i++){step(150,2);step(152,2)}
    const bells=shots(pcm.bell);
    assert.equal(bells.length,2);
    assert(level(bells[0])>level(bells[1]) && pan(bells[0])*pan(bells[1])<0);
    assert(Math.abs(bells[1].at-bells[0].at-.184)<1e-6);
    step(1400);
    assert.equal(level(near)+level(far),0);
    step(2650);
    const gallery=level(near);
    assert(gallery>0);
    step(2900);
    assert.equal(level(near),0);
    assert(bay.taps[2].gain.value>.1);
    step(3000);
    assert(level(near)>gallery && bay.taps[2].gain.value===0);
    for(let i=0;i<hz*9;i++)step(3020+84*i/hz);
    assert.equal(shots(pcm.gull).length,2);
    const horns=shots(pcm.beacon);
    assert.equal(horns.length,2);
    assert(pan(horns[0])*d>0);
    step(4010);
    assert(pan(horns[0])*d>.36);
    assert(level(horns[0])>level(horns[1]));
    for(let i=0;i<11*hz;i++)step(4200+84*i/hz);
    assert.equal(shots(pcm.splash).length,0);
    const joints=shots(pcm.joint);
    assert.equal(joints.length,2*Math.ceil((track.totalLength/unit-120-4228)/47));
    assert(Math.abs(joints[1].at-joints[0].at-2.9/84)<1e-6);
    for(let i=0;i<11*hz;i++)step(5124-84*i/hz);
    assert.equal(shots(pcm.joint).length,joints.length*2);
    for(let i=0;i<11*hz;i++)step(4200+84*i/hz,track.course.laps);
    const sprays=shots(pcm.splash);
    assert.equal(sprays.length,24,'one launch and one landing per dolphin');
    assert(sprays.some(src=>pan(src)*d>.35));
    const count=sources.length;
    audio.paused=true;
    step(4226);
    step(4229);
    assert.equal(sources.length,count);
    bay.duck(ctx.currentTime,ctx.currentTime+1);
    bay.clearVoice();
    bay.stop();
    assert.equal(mix.dry.outputs.length,0);
    assert(sources.every(s=>Number.isFinite(s.end)));
    baySplash(track,new T.Vector3(),true);
    assert.equal(sources.length,count);
    console.log({mirror,hz,splashes:sprays.length,joints:joints.length/2});
  }
}
console.log('Bay motion, stereo, arch and tunnel, bridge, pod, pause and cleanup passed.');

// Go through the game's actual soundtrack and commentary controls too.
async function transitions(){
  const flush=()=>new Promise(setImmediate);
  const audio=new ArcadeAudio();
  const mix=audio.mix={ctx,motor:{update(){}},sounds:{air:pcm.splash}};
  for(const key of 'master effectsLevel effects dry tunnel terraces cheer vehicle soundtrack music commentary output bed pa announcer'.split(' '))
    mix[key]=ctx.createGain();
  audio.startBGM('bluewater',-1);
  await flush();
  assert.equal(audio.songLevel.gain.value,.56*10**(3/20));
  const base=audio.score.buffer;
  assert.equal(audio.bayBuffers,undefined);
  assert.equal(mix.dry.outputs.length,0);
  audio.startBGM('coast',-1);
  await flush();
  assert.notEqual(audio.score.buffer,base);
  assert.equal(audio.song.url,"./depart_lance.mp3");
  assert.equal(audio.songLevel.gain.value,.56*10**(3.85/20));
  const first=audio.bay, cache=audio.bayBuffers, song=audio.score.buffer;
  assert.equal(mix.dry.outputs.length,1);
  const run=(s,speed=84)=>{
    track.updateScenery(1/60,s*unit,track.course.laps);
    audio.bayTrackside(track,track.trackToWorld(s*unit,0,1),s*unit,speed,1/60,track.course.laps,true);
  };
  run(4226);
  audio.setPaused(true);
  assert.equal(ctx.state,'suspended');
  run(4229);
  assert.equal(first.sources.size,2);
  audio.setPaused(false);
  assert.equal(ctx.state,'running');
  run(4229);
  assert.equal(first.sources.size,4);
  assert.equal(track.course.laps,2);
  assert.equal(audio.score.playbackRate.value,1);
  audio.startFinalLap();
  assert.equal(audio.score.playbackRate.value,1);
  assert(audio.stopStretch);
  audio.announce('Final lap!');
  await flush();
  assert(mix.soundtrack.gain.targets.every(v=>v===1));
  assert.deepEqual(first.bus.gain.targets.slice(-2),[.49,1]);
  run(4411,0);
  for(let i=0;i<90;i++)run(4411,0);
  assert(!('jets' in cache));
  audio.startBGM('coast',-1);
  await flush();
  assert.equal(audio.bayBuffers,cache);
  assert.equal(audio.score.buffer,song);
  assert.equal(audio.score.playbackRate.value,1);
  assert.equal(first.sources.size,0);
  assert.equal(mix.dry.outputs.length,1);
  run(4100);
  run(4500);
  assert(!('jets' in audio.bayBuffers));
  const second=audio.bay;
  audio.startBGM('bluewater');
  await flush();
  assert.equal(mix.dry.outputs.length,0);
  assert.equal(second.sources.size,0);
  assert.equal(audio.bay,undefined);
  assert.notEqual(audio.score.buffer,base);
  assert.equal(audio.song.url,"./full_throttle.mp3");
  assert.equal(audio.songLevel.gain.value,.56*10**(3/20));
  audio.announce('Final lap!');
  await flush();
  assert(mix.soundtrack.gain.targets.every(v=>v===1));
  audio.stopBGM();
  mix.sounds={air:ctx.createBuffer(1,24000,24000)};
  audio.startBGM('harbour');
  await flush();
  assert.equal(audio.song.url,'./neon_empire.mp3');
  assert.equal(audio.songLevel.gain.value,.56 * 10 ** (2.7 / 20));
  assert.equal(audio.score.playbackRate.value,1);
  const harbourSong=audio.score.buffer;
  assert.notEqual(harbourSong,base);
  assert.equal(audio.rotor.duration,2);
  const flight=sources.filter(x=>x.buffer===audio.rotor||x.buffer===mix.sounds.air);
  assert.equal(flight.length,2);
  for(const direction of [-1,1])for(const pass of [-240,0,240,Infinity]){
    audio.harbourTrackside({direction,aircraft:{rotor:.9,pan:.2*direction,jet:false,pass}});
  }
  audio.stopBGM();
  assert(flight.every(x=>Number.isFinite(x.end)));
  assert.equal(audio.flights,undefined);
  audio.startBGM('harbour',-1);
  await flush();
  assert.equal(audio.score.buffer,harbourSong);
  assert.equal(audio.songLevel.gain.value,.56 * 10 ** (2.7 / 20));
  assert.equal(audio.score.playbackRate.value,1);
  audio.stopBGM();
  console.log('Harbour aircraft audio and course change cleanup passed.');
  console.log('Bay music reuse, steady music during commentary, context pause, restart and course isolation passed.');
}
transitions().catch(error=>{console.error(error);process.exitCode=1});
