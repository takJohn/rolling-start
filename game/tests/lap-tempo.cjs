// Optional directory contains 48 kHz stereo signed 16-bit little-endian PCM files.
const fs=require('node:fs'),ts=require('typescript'),assert=require('node:assert/strict');
const api={};
new Function('exports',ts.transpileModule(fs.readFileSync('src/lapTempo.ts','utf8'),
  {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(api);
const {LapStretch,LAP_TEMPO,stretchLap}=api;
function pcm(channels,length,sampleRate){
 const data=Array.from({length:channels},()=>new Float32Array(length));
 return {numberOfChannels:channels,length,sampleRate,duration:length/sampleRate,
  getChannelData:i=>data[i],copyFromChannel:(out,i,start)=>out.set(data[i].subarray(start,start+out.length))};
}
function benchmark(song,name){
 const rate=song.sampleRate,ms=[],stretch=new LapStretch(song,Math.floor(song.length*.7));
 const start=performance.now();
 for(let i=0;i<1000;i++){
  const before=performance.now();
  const block=pcm(2,stretch.length,rate);
  stretch.render(block);
  ms.push(performance.now()-before);
 }
 const total=performance.now()-start,seconds=ms.length*stretch.length/rate;
 const first=ms[0];
 ms.sort((a,b)=>a-b);
 console.log(name,seconds.toFixed(1)+'s', {initialMs:+first.toFixed(3),totalMs:+total.toFixed(2),p95Ms:+ms[949].toFixed(3),maxMs:+ms.at(-1).toFixed(3),corePercent:+(total/(10*seconds)).toFixed(3)});
}
if(process.argv[2])for(const name of ['full_throttle','skybound','burn_the_sky','depart_lance']){
 const raw=fs.readFileSync(process.argv[2]+'/'+name+'.raw'),samples=new Int16Array(raw.buffer,raw.byteOffset,raw.byteLength/2);
 const song=pcm(2,samples.length/2,48000);
 for(let c=0;c<2;c++)for(let i=0,a=song.getChannelData(c);i<a.length;i++)a[i]=samples[2*i+c]/32768;
 benchmark(song,name);
}
for(const rate of [44100,48000]){
 const song=pcm(2,rate*5,rate),tone=song.getChannelData(0);
 for(let i=0;i<tone.length;i++){
  tone[i]=Math.sin(i*2*Math.PI*440/rate);
  song.getChannelData(1)[i]=-tone[i];
 }
 const stretch=new LapStretch(song,rate*4),out=pcm(2,stretch.length,rate);
 let last=0,crossings=[],peakStep=0;
 for(let n=0;n<70;n++){
  stretch.render(out);
  const a=out.getChannelData(0),b=out.getChannelData(1);
  for(let i=0;i<a.length;i++){
   assert(Math.abs(a[i]+b[i])<1e-6);
   if(last<=0&&a[i]>0)crossings.push(n*a.length+i-1-last/(a[i]-last));
   peakStep=Math.max(peakStep,Math.abs(a[i]-last));last=a[i];
  }
 }
 let worst=0;
 for(let i=44;i<crossings.length;i++)worst=Math.max(worst,Math.abs(44*rate/(crossings[i]-crossings[i-44])-440));
 console.log(rate,'Hz: worst 100ms tone deviation',worst.toFixed(3),'Hz, peak step',peakStep.toFixed(4));
 assert(worst<.5&&peakStep<.07);
 // Check transient arrival after the ramp, including across a loop boundary.
 tone.fill(0);song.getChannelData(1).fill(0);
 for(let i=0;i<rate*.08;i++)tone[rate*3+i]=.9;
 const beats=new LapStretch(song,rate*4);
 let beat;
 for(let i=0;i<50;i++){
  beats.render(out);
  const index=out.getChannelData(0).findIndex(x=>x>.45);
  if(index>=0&&beat===undefined)beat=(i*beats.length+index)/rate;
 }
 assert(Math.abs(beat-(4+.425*(LAP_TEMPO-1))/LAP_TEMPO)<.02);
 const nodes=[],ctx={currentTime:4,createBuffer:pcm,createBufferSource(){
  const node={start(t){this.at=t},stop(t){this.end=t},connect(){}};nodes.push(node);return node;
 }};
 const source={buffer:song,stop(t){this.end=t}};
 const timers=new Map(),original={setTimeout,clearTimeout};
 global.setTimeout=fn=>{timers.set(1,fn);return 1};
 global.clearTimeout=id=>timers.delete(id);
 const cancel=stretchLap(ctx,source,{},0);
 cancel(ctx.currentTime+.32);
 assert.equal(timers.size,0);
 nodes.length=0;
 const stop=stretchLap(ctx,source,{},0);
 for(let i=0;i<4;i++){const run=timers.get(1);timers.delete(1);run()}
 assert.equal(nodes.length,5);
 assert.equal(timers.size,0);
 Object.assign(global,original);
 assert.equal(source.end,nodes[0].at);
 for(let i=0;i<12;i++){
  ctx.currentTime=nodes[i].at+nodes[i].buffer.duration;
  nodes[i].onended();
  assert.equal(nodes[i+1].at,ctx.currentTime);
 }
 stop(ctx.currentTime+.32);
 assert(nodes.slice(-5).every(n=>n.onended===null&&Number.isFinite(n.end)));
}
