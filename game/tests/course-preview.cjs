// Use inert byte streams and a simulated Web Audio clock. No speakers required.
const fs=require('node:fs'),ts=require('typescript'),assert=require('node:assert/strict');
const src=ts.transpileModule(fs.readFileSync('src/audio.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const api={},doc={hidden:false},requests=[],plays=[],timers=new Map();
let serial=0,fail=false,partial=true;
const clear=id=>timers.delete(id);
const win={setTimeout(fn,delay){timers.set(++serial,{fn,delay});return serial}};
const flush=()=>new Promise(r=>setImmediate(r));
const fetch=async(url,options)=>{
 const entry={url,signal:options.signal};requests.push(entry);
 if(fail)throw Error('offline');
 return new Response(new ReadableStream({start(c){entry.stream=c}}));
};
new Function('exports','require','window','document','fetch','clearTimeout',src)(api,id=>id==='./lapTempo'?{LAP_TEMPO:2**(1/12)}:{default:id},win,doc,fetch,clear);
const tick=async delay=>{
 assert.equal(timers.size,1);
 const [id,t]=timers.entries().next().value;
 assert.equal(t.delay,delay);clear(id);t.fn();await flush();
};
const noop=()=>{},size=192*1024;
const ctx={state:'running',currentTime:3,async resume(){this.state='running'},
 createBufferSource(){return {playbackRate:{value:1},connect:noop,start(at,offset){plays.push({source:this,at,offset})},stop(){this.stopped=true}}},
 createGain:()=>({context:ctx,connect:noop,disconnect:noop,gain:{cancelScheduledValues:noop,setTargetAtTime:noop,setValueAtTime:noop,linearRampToValueAtTime:noop}}),
 async decodeAudioData(data){
   if(!partial&&data.byteLength===size)throw Error('complete files only');
   return {duration:data.byteLength===size?6:200};
 }};
const audio=Object.assign(new api.ArcadeAudio(),{menu:ctx,menuMusicBus:{}});
async function send(r,end=false){
 r.stream.enqueue(new Uint8Array(end?4096:size));
 if(end)r.stream.close();
 await flush();await flush();
}
(async()=>{
 audio.previewCourse('bluewater');await tick(140);
 await send(requests[0]);
 assert.equal(plays.length,1);assert.equal(plays[0].source.loop,false);
 ctx.currentTime+=2;
 await send(requests[0],true);
 assert.equal(requests.length,1);assert(plays[0].source.stopped);
 assert(Math.abs(plays[1].offset-2)<1e-8);assert(plays[1].source.loop);
 ctx.state='suspended';audio.resumePreview();assert.equal(ctx.state,'running');
 audio.previewCourse('coast');await tick(140);
 const stale=requests.at(-1);await send(stale);
 audio.previewCourse('cairn');assert(stale.signal.aborted);assert(plays.at(-1).source.stopped);
 await send(stale,true);assert.equal(plays.length,3);
 fail=true;await tick(140);fail=false;await tick(500);
 partial=false;await send(requests.at(-1));assert.equal(plays.length,3);
 await send(requests.at(-1),true);assert.equal(plays.length,4);
 assert.equal(plays.at(-1).offset,0);
 audio.previewCourse('redrock');fail=true;await tick(140);
 audio.stopPreview();assert.equal(timers.size,0);
 audio.muted=true;audio.previewCourse('bluewater');assert.equal(timers.size,0);
 global.Audio=class{
   constructor(url){this.url=url;this.paused=true}
   async play(){this.paused=false}
   pause(){this.paused=true}
   removeAttribute(){} load(){}
 };
 ctx.createMediaElementSource=()=>({connect:noop,disconnect:noop});
 ctx.suspend=async()=>{ctx.state='suspended'};
 audio.muted=false;audio.previewCourse('bluewater');await tick(140);await tick(500);
 const menu=audio.menuStream.track;assert(!menu.paused);
 audio.stopPreview();assert(menu.paused);
 audio.announcerOn=false;
 const mix=audio.mix={ctx,motor:{update:noop},sounds:{}};
 for(const name of 'master effectsLevel effects dry tunnel terraces cheer vehicle soundtrack music commentary output bed pa announcer'.split(' '))mix[name]=ctx.createGain();
 fail=false;audio.previewCourse('bluewater');await tick(140);
 const pending=requests.at(-1);
 audio.stopPreview();audio.startBGM('bluewater');assert.equal(requests.at(-1),pending);
 pending.stream.error(Error('interrupted'));await flush();await flush();
 const race=audio.raceStream.track;assert(!race.paused);assert.equal(race.url,menu.url);
 audio.setPaused(true);assert(race.paused);audio.setPaused(false);assert(!race.paused);
 audio.startFinalLap();assert(race.preservesPitch && race.playbackRate>1);
 audio.stopBGM();assert(race.paused);assert.equal(timers.size,0);
 partial=true;
 const before=plays.length;
 audio.prepareCourseMusic('coast');
 const discarded=requests.at(-1);
 audio.prepareCourseMusic('bluewater');
 assert(discarded.signal.aborted);
 const warm=requests.at(-1);
 audio.prepareCourseMusic('bluewater');await flush();
 await send(warm);
 assert.equal(plays.length,before,'setup must stay silent');
 audio.startBGM('bluewater');
 assert.equal(requests.at(-1),warm);
 const intro=plays.at(-1);
 assert.equal(intro.source.loop,false);
 ctx.currentTime+=1.75;await send(warm,true);
 assert(intro.source.stopped);assert(plays.at(-1).source.loop);
 assert.equal(plays.at(-1).offset,1.75);
 audio.startBGM('bluewater');await flush();
 assert.equal(requests.at(-1),warm);assert.equal(plays.at(-1).offset,0);
 audio.stopBGM();audio.releaseSong();
 audio.startBGM('bluewater');await flush();
 const cold=requests.at(-1);await send(cold);
 assert.equal(plays.at(-1).source.loop,false);
 ctx.currentTime+=1;audio.setPaused(true);const parked=plays.length;
 await send(cold,true);assert.equal(plays.length,parked);
 ctx.currentTime+=5;audio.setPaused(false);
 assert.equal(plays.at(-1).offset,1);assert(plays.at(-1).source.loop);
 audio.stopBGM();audio.releaseSong();
 audio.prepareCourseMusic('bluewater');await flush();
 const ready=requests.at(-1);await send(ready);await send(ready,true);
 const count=plays.length;audio.startBGM('bluewater');await flush();
 assert.equal(plays.length,count+1);assert(plays.at(-1).source.loop);
 assert.equal(requests.at(-1),ready);
 console.log('Silent preparation, cold start, in-flight handoff, pause and instant replay passed.');
 console.log('Preview handoff, retry, mute, cancellation, stream fallback, pause and final lap passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
