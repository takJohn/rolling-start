// Build an isolated browser smoke test. No test hooks ship in the game.
import {build} from 'vite';
import {writeFileSync} from 'node:fs';
const result=await build({mode:'offline',build:{write:false},plugins:[{
  name:'cabinet-smoke',enforce:'pre',transform(code,id){
    if(id.endsWith('/src/championship.ts'))return code.replace('rollingstart.world','test.rollingstart.world');
    if(id.endsWith('/src/audio.ts'))return code.replace('function createMixer','export function createMixer');
    if(id.endsWith('/src/scores.ts'))return code.replace('this.read(recordKey(',"this.read('test.'+recordKey(").replace('this.done=done;' ,"key='test.'+key;this.done=done;");
    if(id.endsWith('/src/attack.ts'))return code.replace('rollingstart.ghosts','rollingstart.test-ghosts');
    if(!id.endsWith('/src/main.ts'))return;
    return code.replace('new RaceTiming()','new RaceTiming(false)').replace('new RollingStartGame();',`
import {createMixer} from './audio';
const g:any=new RollingStartGame();
const report=document.createElement('pre');
report.style.cssText='position:absolute;top:0;right:0;z-index:9999;background:#001744;color:white;font:15px monospace;padding:12px';
document.body.append(report);
function log(text){report.textContent+=text+'\\n';document.title=text}
const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
async function test(){
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};

 if(location.hash==='#initials'){
   const s=g.scores;
   s.sound=()=>{};
   s.show('hold-test',{id:'bluewater',name:'Bluewater Park',gear:'AT',mirror:false,attack:false},100,()=>{},()=>{});
   const press=(now,edge,down)=>{
     s.poll({pressed:i=>i===edge,held:i=>i===down,gas:0,brake:0},{id:'Gamepad',axes:[0,0]},now);
     s.repeatLetter(now);
   };
   press(0,12,12);press(339,-1,12);
   check(s.letters[0]===1,'single step');
   press(340,-1,12);press(475,-1,12);press(610,-1,12);press(745,-1,12);
   check(s.letters[0]===5,'pad repeat cadence');
   press(1370,-1,-1);press(2000,-1,-1);
   check(s.letters[0]===5,'pad release');
   press(2100,13,13);press(2460,-1,13);press(2500,0,13);press(3000,-1,13);
   check(s.letters.join()==='3,0,0'&&s.cursor===1,'down and confirm stop');
   const key=(type,repeat=false)=>s.panel.dispatchEvent(new KeyboardEvent(type,{key:'ArrowDown',repeat,cancelable:true}));
   key('keydown');key('keydown',true);
   check(s.letters[1]===35,'wrap and ignore native repeats');
   s.repeatLetter(s.hold.next);key('keyup');s.repeatLetter(Infinity);
   check(s.letters[1]===34,'keyboard release');
   const slot=s.slots[2],box=slot.getBoundingClientRect();
   slot.setPointerCapture=()=>{};
   const pointer=type=>slot.dispatchEvent(new PointerEvent(type,{pointerId:4,isPrimary:true,clientY:box.top+1}));
   pointer('pointerdown');s.repeatLetter(s.hold.next);pointer('pointerup');
   slot.dispatchEvent(new MouseEvent('click',{detail:1}));s.repeatLetter(Infinity);
   check(s.letters[2]===2,'touch release without extra click');
   pointer('pointerdown');pointer('pointercancel');s.repeatLetter(Infinity);
   check(s.letters[2]===3,'cancel');
   key('keydown');s.resetControls();s.repeatLetter(Infinity);
   check(s.letters[2]===2,'focus loss');
   log('PASS initials hold, repeat, wrap, release and cancel');
   return;
 }
 // Render a checkpoint over a longer crew call, checking the radio tail survives.
 const overlapCtx=new OfflineAudioContext(2,48000*3,48000);
 const dual=new ArcadeAudio();
 dual.mix=createMixer(overlapCtx,false);dual.announcerOn=true;dual.muted=false;
 dual.announce('R46');
 dual.announce('Checkpoint!');
 await Promise.all([dual.booth,...dual.callBuffers.values()]);
 check(dual.speech.radio?.playback && dual.speech.announcer?.playback,'both calls scheduled');
 const samples=(await overlapCtx.startRendering()).getChannelData(0);
 const voicePeak=(a,b)=>samples.slice(a*48000,b*48000).reduce((m,x)=>Math.max(m,Math.abs(x)),0);
 check(voicePeak(0,1)>.1 && voicePeak(1.6,2.2)>.03 && voicePeak(0,3)<1 && voicePeak(2.6,3)<.001,'crew tail and clean overlap');
 log('PASS simultaneous checkpoint and team radio, voicePeak '+voicePeak(0,3).toFixed(3));
 const gearCtx=new OfflineAudioContext(2,57600,48000);
 const gearAudio=new ArcadeAudio();
 gearAudio.menuEffects=gearCtx.createGain();gearAudio.menuEffects.connect(gearCtx.destination);
 gearAudio.confirmGear(gearCtx,0);
 const gearPCM=(await gearCtx.startRendering()).getChannelData(0);
 const gearPeak=(a,b)=>gearPCM.slice(a*48000,b*48000).reduce((m,x)=>Math.max(m,Math.abs(x)),0);
 check(gearPeak(0,.045)>.01 && gearPeak(.3,.5)>.38 && gearPeak(0,1)<1 && gearPeak(1,1.2)===0,'latch, rev and release');
 log('PASS radio overlap and gear rev '+voicePeak(0,3).toFixed(3)+' / '+gearPeak(0,1).toFixed(3));
 const gearPeaks=[];
 for(const choice of ['automatic','manual']){
   const ctx=new OfflineAudioContext(2,72000,48000);
   ctx.resume=async()=>{};
   const box=new ArcadeAudio();
   box.menu=ctx;box.menuOut=ctx.createGain();box.menuOut.connect(ctx.destination);
   box.menuEffects=ctx.createGain();box.menuEffects.connect(box.menuOut);
   box.speechDuck=ctx.createGain();box.muted=false;box.announcerOn=true;box.levels.voice=1;
   box.confirmGear(ctx,0);
   await box.menuVoice(choice);
   check(box.menuSpeech,choice+' confirmation voice');
   const pcm=await ctx.startRendering();
   const peak=Math.max(...[0,1].map(i=>pcm.getChannelData(i).reduce((m,x)=>Math.max(m,Math.abs(x)),0)));
   gearPeaks.push(peak.toFixed(3));
 }
 check(gearPeaks.every(p=>Number(p)<1),'confirmation peaks '+gearPeaks);
 log('PASS rev '+gearPeak(.3,.5).toFixed(3)+' AT/MT '+gearPeaks);
 if(location.hash==='#speech')return;

 // Decode and render the actual menu recordings, including rapid replacements.
 const voiceCtx=new OfflineAudioContext(1,44100*10,44100);
 voiceCtx.resume=async()=>{}; // Rendering starts after all sources have been scheduled.
 const voice=new ArcadeAudio();
 voice.menu=voiceCtx;voice.menuOut=voiceCtx.createGain();voice.menuOut.connect(voiceCtx.destination);
 voice.speechDuck=voiceCtx.createGain();voice.muted=false;voice.levels.voice=1;
 await Promise.all([voice.menuVoice('title'),voice.menuVoice('practice')]);
 check(voice.menuSpeech?.source.buffer===await voice.menuClips.get('practice'),'latest announcer wins');
 voice.stopMenuVoice();
 voice.levels.voice=0;
 await voice.menuVoice('title');
 check(!voice.menuSpeech,'announcer mute');
 voice.levels.voice=1;
 for(const name of ['title','arcade','championship','attack','practice','racing','automatic','manual','mirror','gameOver','goodbye',...circuits.map(c=>c.id)]){
   await voice.menuVoice(name);
   const clip=voice.menuSpeech?.source.buffer;
   check(clip&&clip.duration>1&&clip.duration<2.2,'announcer '+name);
   voice.stopMenuVoice();
 }
 check(voice.menuClips.size===16,'menu voice reuse');
 await voice.menuVoice('racing');
 const pcm=await voiceCtx.startRendering();
 const maxVoice=pcm.getChannelData(0).reduce((a,b)=>Math.max(a,Math.abs(b)),0);
 check(maxVoice>.3&&maxVoice<1,'announcer peak '+maxVoice);
 log('PASS sixteen menu clips, mute and interruption');
 const raceVoice=[],spoken=[],chimes=[],results=[];
 g.audio=new Proxy({}, {get:(_,key)=>key==='announce'?line=>raceVoice.push(line):key==='resultVoice'?line=>results.push(line):key==='menuVoice'?name=>spoken.push(name):key==='menuChime'?cue=>chimes.push(cue):()=>{}});
 const press=code=>{
   for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true,cancelable:true}));
 };
 const cupKey='test.rollingstart.world.v1';
 localStorage.removeItem(cupKey);
 g.cup.records={};
 for(const key of ['Enter','ArrowDown','Enter'])press(key);
 check(spoken.at(-1)==='championship','A28 mode confirmation');
 check(g.world.open&&g.world.root.textContent.includes('World Championship'),'World menu');
 press('ArrowRight');press('Enter');press('ArrowRight');press('Enter');g.front.tick(1.3);

 for(let round=0;round<5;round++){
   check(g.track.course===circuits[round]&&g.transmission==='MT'&&g.track.direction===-1,'season setup '+round);
   for(let i=0;i<600;i++)g.step(1/120);
   const order=[...g.aiPack.cars].sort((a,b)=>b.totalDistance-a.totalDistance);
   check(order.length===39&&order.every((car,i)=>car.id===38-i&&car.totalDistance>g.player.totalDistance),'fixed 40-car grid '+round);
   check(g.phase==='racing','green');
   g.player.totalDistance=10000;
   g.finishRace(round===1);
   if(round!==1)g.showResults();

   press('Enter');
   check(g.world.open&&!g.scores.open,'standings '+round);
   check(g.world.root.querySelectorAll('.place-cup').length===3,'three trophy places');
   if(!round){
     press('ArrowRight');press('Enter');
     check(g.world.root.textContent.includes('Retire from championship?'),'confirm retirement');
     press('Enter');
     check(g.world.open&&g.world.root.textContent.includes('Standings'),'cancel retirement');
     check(!localStorage.getItem(cupKey),'no partial season saved');
   }
   press('Enter');
 }
 check(!results.includes('champion'),'no A29 for third place');
 check(g.world.root.textContent.includes('P3')&&JSON.parse(localStorage.getItem(cupKey)).records['MT-M'].total===200,'title and record');
 check(g.world.root.classList.contains('ceremony')&&!g.aiPack.group.visible,'parade hides racing field');
 check(g.world.root.querySelector('.drive-credits')?.textContent.includes('Thanks for playing!'),'credits inside parade');
 check(g.world.root.querySelectorAll('footer button').length===1,'only Skip during parade');
 press('Escape');
 check(!g.world.open&&!g.ending.open&&!g.cup.active&&g.phase==='title'&&g.front.page==='title','parade returns directly to title');
 localStorage.removeItem(cupKey);
 g.cup.active={gear:'AT',mirror:false,rounds:Array.from({length:5},()=>Array.from({length:40},(_,i)=>39-i))};
 g.roundTable();
 check(results.filter(r=>r==='champion').length===1,'A29 winning standings');
 g.world.close();g.cup.active=undefined;
 log('PASS World Championship, fixed grid, DNF, retirement, podium and credits');
 g.selectCircuit(bluewater);g.setLayout(false);g.setTransmission('AT');spoken.length=0;chimes.length=0;raceVoice.length=0;results.length=0;
 // Run the full reel, including real course swaps and the return to the logo.
 g.front.tick(12);
 for(const course of circuits){
   await frame();await frame();await frame();
   check(g.front.demo&&g.track.course===course&&g.phase==='title','demo '+course.id);
   check(g.aiPack.group.visible&&!g.playerVisual.root.visible,'demo cars '+course.id);
   g.front.tick(12);
 }
 check(!g.front.demo&&g.front.page==='title'&&g.playerVisual.root.visible,'return to logo');
 log('PASS attract loop');
 // Interrupt the demo between the cover and the scheduled course load.
 g.front.tick(12);
 check(g.front.demo&&g.phase==='title','attract idle');
 g.front.tick(12);
 chimes.length=0;
 press('Enter');
 await frame();await frame();await frame();
 check(!spoken.length&&chimes.join()==='select','Press Start chime only');
 check(!g.front.demo&&g.front.page==='mode'&&g.track.course===circuits[0]&&g.playerVisual.root.visible,'start during attract cut');
 press('Escape');
 for(const mode of [0,1,2]){
   press('Enter');
   for(let i=0;i<(mode?mode+1:0);i++)press('ArrowDown');
   press('Enter');
   if(!mode){press('Enter');press('Escape')}
   press('Escape');press('Escape');
 }
 check(spoken.join(',')==='arcade,racing,attack,practice','menu cues '+spoken);
 log('PASS mode voice triggers');
 press('Enter');press('Enter');
 spoken.length=0;
 g.front.tick(2);g.front.tick(2);
 check(!spoken.length,'initial course stays silent');
 press('KeyT');g.front.tick(2);press('KeyT');
 check(spoken.join()==='mirror','mirror on only');
 spoken.length=0;
 for(const course of circuits.slice(1)){
   press('ArrowRight');await frame();await frame();
   g.front.tick(.2);g.front.tick(3);
   check(!spoken.length,'unexpected voice on '+course.id+' '+spoken+' '+g.front.page);
 }
 press('Enter');
 spoken.length=0;
 g.front.tick(1.8);
 check(!spoken.length,'wait for racing call');
 g.front.tick(.2);
 press('ArrowRight');g.front.tick(.1);press('ArrowLeft');g.front.tick(.3);
 press('Digit2');g.front.tick(.3);press('Digit1');g.front.tick(.3);
 check(!spoken.length,'silent gear browsing '+spoken);
 press('ArrowRight');press('Escape');g.front.tick(2);
 check(!spoken.length,'silent gear back');
 press('Escape');press('Escape');
 g.selectCircuit(circuits[0]);
 log('PASS silent course browsing, mirror and transmission calls');
 // Exercise the menu against temporary rankings in the test namespace only.
 const fixtures=new Map();
 const saved=new Map();
 for(const c of circuits)for(const mode of ['arcade','attack'])for(const direction of ['standard','mirror'])for(const gear of ['AT','MT']){
   const key=['test.rollingstart',mode,c.id,direction,gear,'v1'].join('.');
   const name=String(fixtures.size).padStart(3,'0');
   const value=JSON.stringify([{name:'OLD',time:200},{name,time:100}]);
   saved.set(key,localStorage.getItem(key));
   fixtures.set(key,{value,name});
   localStorage.setItem(key,value);
 }
 try{
   for(const code of ['Enter','ArrowDown','ArrowDown','ArrowDown','ArrowDown','Enter'])press(code);
   check(g.scores.open,'open records');
   const buttons=document.querySelectorAll('#scores .record-filters button');
   const next=i=>buttons[i].click();
   const seen=new Set();
   for(const c of circuits){
     for(const mode of ['arcade','attack']){
       for(const direction of ['standard','mirror']){
         for(const gear of ['AT','MT']){
           const key=['test.rollingstart',mode,c.id,direction,gear,'v1'].join('.');
           const name=document.querySelector('#scores li b').textContent;
           check(name===fixtures.get(key).name,'record mix-up '+key+' '+name);
           seen.add(name);
           next(3);
         }
         next(2);
       }
       next(1);
     }
     next(0);
   }
   check(seen.size===40,'unique boards');
   for(const [key,{value}] of fixtures)check(localStorage.getItem(key)===value,'records modified');
   const tap=index=>g.scores.poll({pressed:i=>i===index},{},0);
   tap(14);check(buttons[0].textContent.includes(circuits.at(-1).name),'pad course wrap');
   tap(13);tap(0);check(buttons[1].textContent.includes('Time Attack'),'pad mode');
   tap(1);check(!g.scores.open&&g.front.page==='mode'&&g.track.course===circuits[0],'records back');
   press('Escape');
   log('PASS 40 read-only boards');
 }finally{
   for(const [key,value] of saved)if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value);
 }
 spoken.length=0;
 for(const code of ['Enter','Enter','Enter','Enter'])press(code);
 g.front.tick(1);
 check(g.phase==='title'&&spoken.at(-1)==='automatic','automatic hold');
 for(const code of ['Enter','Escape','ArrowRight','Digit2','KeyT'])press(code);
 g.front.tick(.21);
 check(g.transmission==='AT'&&g.track.direction===1,'locked transmission');
 check(spoken.join()==='arcade,racing,automatic'&&g.phase==='countdown','automatic confirmation '+spoken);
 g.returnToTitle();
 spoken.length=0;
 for(const code of ['Enter','ArrowDown','ArrowDown','Enter','KeyT','Enter','ArrowRight','Enter'])press(code);
 g.front.tick(1);check(g.phase==='title'&&spoken.at(-1)==='manual','manual hold');g.front.tick(.21);
 check(g.attack&&g.track.direction===-1&&g.transmission==='MT','keyboard flow');
 check(spoken.join()==='attack,mirror,manual','manual confirmation '+spoken);
 g.returnToTitle();
 for(const id of ['DualSense','Xbox']){
   const buttons=Array.from({length:17},()=>({pressed:false,value:0}));
   Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[{id,index:0,mapping:'standard',connected:true,buttons,axes:[0,0,0,0]}]});
   g.pollController();
   for(const index of [0,0,3,0,0]){
     buttons[index]={value:1,pressed:true};g.pollController();
     buttons[index]={value:0,pressed:false};g.pollController();
   }
   check(g.front.confirmingGear,id+' hold');g.front.tick(1.21);
   check(g.phase==='countdown',id+' menu');
   g.returnToTitle();
 }
 delete navigator.getGamepads;
 g.pollController();
 g.setLayout(false);
 const routes=[];
 for(let pass=0;pass<3;pass++)routes.push(...circuits);
 for(const c of routes){
  const start=performance.now();
  g.selectCircuit(c);
  const load=Math.round(performance.now()-start);
  for(const mirror of [false,true]){
    g.setLayout(mirror);
    for(const gear of ['AT','MT']){
      g.transmission=gear;
      g.attack=true;
      g.startRace();
      g.renderFrame(.016);
      check(!g.aiPack.group.visible&&g.phase==='racing','solo start');
      g.step(1/120);
      g.restart();
      check(g.solo.time===0,'retry');
      g.returnToTitle();
      g.startRace();
      g.renderFrame(.016);
      check(g.aiPack.group.visible&&g.phase==='countdown','grid');
      g.returnToTitle();
      await frame();
    }
  }
  const info=g.renderer.info;
  log(c.name+' '+load+'ms '+info.memory.geometries+' geo '+info.memory.textures+' tex');
 }
 g.attack=true;g.startRace();
 // A previous run may already have filled this isolated board with identical times.
 const entryStorage='test.'+g.recordId;
 const priorBoard=localStorage.getItem(entryStorage);
 localStorage.setItem(entryStorage,'[]');
 try{
 g.player.totalDistance=g.track.totalLength-.1;g.player.s=g.player.totalDistance;
 g.player.checkpointPassed=true;g.step(1/120);
 check(g.solo.count===1,'finish');
 g.pauseRace();g.endAttack();
 check(!g.scores.open&&!g.finishScreen.classList.contains('hidden'),'results before initials');
 check(document.querySelector('#attack-results tbody tr')&&document.activeElement.id==='btn-results-next','sector table and continue');
 press('Enter');
 check(g.scores.open&&g.finishScreen.classList.contains('hidden'),'initials');
 check(results.at(-1)==='enterName'&&document.querySelector('#scores h2').textContent==='Enter your name','name prompt');
 const entryKey=()=>document.querySelector('#scores .save-label')?.textContent;
 g.scores.input(0,-1,false);g.scores.input(0,0,true);
 check(g.scores.cursor===1&&entryKey()==='Next letter','confirm first initial');
 g.scores.input(0,0,true);
 check(g.scores.cursor===2&&entryKey()==='Save initials','confirm second initial');
 g.scores.input(-1,0,false);
 check(g.scores.cursor===1&&entryKey()==='Next letter','revisit initial');
 g.scores.input(1,0,false);g.scores.input(0,0,true);
 check(g.finishScreen.classList.contains('hidden')&&document.querySelector('#scores .new-time b')?.textContent==='BAA','standalone top five');
 check(!results.at(-1),'name prompt stopped');
 check(document.activeElement.id==='btn-restart','retry selected');
 g.scores.input(0,1,false);
 check(document.activeElement.id==='btn-restart','vertical ignored');
 g.scores.input(1,0,false);
 check(document.activeElement.id==='btn-finish-title','title selected');
 g.scores.input(-1,0,false);
 g.scores.input(0,0,true);
 check(!g.scores.open&&g.finishScreen.classList.contains('hidden')&&g.phase==='racing'&&g.attack,'direct retry');
 check(!spoken.includes('goodbye')&&!spoken.includes('gameOver'),'no goodbye on retry');
 const stored=JSON.parse(localStorage.getItem('test.'+g.recordId));
 check(stored.some(r=>r.name==='BAA'),'initials save');
 }finally{
   if(priorBoard===null)localStorage.removeItem(entryStorage);
   else localStorage.setItem(entryStorage,priorBoard);
 }
 const db=await new Promise((resolve,reject)=>{
   const req=indexedDB.open('rollingstart.test-ghosts',1);
   req.onsuccess=()=>resolve(req.result);req.onerror=reject;
 });
 const ghost=await new Promise((resolve,reject)=>{
   const req=db.transaction('laps').objectStore('laps').get(g.recordId);
   req.onsuccess=()=>resolve(req.result);req.onerror=reject;
 });
 check(ghost.frames.length>=16,'persisted ghost');
 db.close();
 g.returnToTitle();
 check(document.querySelector('.liner .creator').textContent==='Tak-John Cheung','booklet creator');
 // End credits should never swallow a qualifying score or replay the race.
 g.selectCircuit(harbour);
 for(const action of ['auto','skip','timeout']){
   spoken.length=results.length=0;
   g.setLayout(action==='skip');
   const keyBefore=g.recordId;
   const cached=[...g.tracks.values()];
   g.phase='finished';g.completedRace=action!=='timeout';g.totalRaceTime=158;
   g.openFinishMenu();press('Enter');
   if(action==='timeout')check(!g.ending.open&&g.scores.open&&!results.at(-1),'timeout bypass without name prompt');
   else {
     check(g.ending.open&&!g.scores.open&&!g.resultsGasReady,'ending before initials');
     check(document.querySelector('#end-credits strong').textContent==='Tak-John Cheung','ending creator');
     if(action==='skip'){
       g.ending.tick(5);
       check(g.track.course===harbour&&g.track.direction===-1&&g.creditShot===g.ending.shots[1],'mirror footage');
       document.querySelector('#end-credits button').click();
     }
     else{
       for(const shot of g.ending.shots){
         const frame=document.querySelector('#end-credits .ending-shot');
         check(frame.textContent.includes(shot.rows[0].name),'credit order');
         check(g.creditShot===shot&&g.tracks.size===cached.length&&cached.every(t=>g.tracks.get(t.course.id)===t),'live circuit and cache');
         g.runCredits(.04);
         check(g.track.course===harbour&&g.recordId===keyBefore,'race stays on Harbour City');
         check(!!frame.querySelector('.ending-mark svg')===!!shot.logo,'opening and closing logos only');
         if(shot.heading)check(frame.querySelector('.ensemble.music h2')?.textContent===shot.heading&&
           shot.rows.every(r=>frame.textContent.includes(r.role)&&frame.textContent.includes(r.name)),'five course music credits');
         g.ending.tick(shot.seconds);
       }
     }
     check(!g.ending.open&&g.scores.open&&g.scores.cursor===0&&g.scores.save,'credits to entry');
     check(!g.creditShot&&g.track.group.visible&&!g.camera.view?.enabled&&g.recordId===keyBefore,'restore finish');
     check(g.totalRaceTime===158,'preserve race time');
   }
   g.scores.finish(true);
   check(results.filter(x=>x==='thanks').length===(action==='auto'?1:0),'credits sign-off '+action);
   check(spoken.join()===(action==='timeout'?'gameOver':action==='skip'?'goodbye':''),'single exit cue '+action+' '+spoken);
 }
 log('PASS credits, skip, timeout');
 const headset=new OfflineAudioContext(2,48000*3,48000);
 const crew=new ArcadeAudio();
 crew.mix=createMixer(headset,false);crew.announcerOn=true;crew.muted=false;
 crew.announce('R01');await crew.booth;await Promise.resolve();
 check(crew.speech.radio?.playback?.source?.buffer===await crew.booth,'radio in mixer');
 crew.announce('R22',false);
 check(crew.speech.radio?.playback?.source?.buffer===await crew.booth,'low priority radio');
 const headsetPCM=(await headset.startRendering()).getChannelData(0);
 const maxSample=x=>x.reduce((a,b)=>Math.max(a,Math.abs(b)),0);
 const radioPeak=maxSample(headsetPCM);
 check(radioPeak>.1&&radioPeak<1&&maxSample(headsetPCM.slice(96000))<.0001,'radio cutoff '+radioPeak);
 log('PASS radio peak '+radioPeak.toFixed(3)+' and clear countdown');
 const ac=new OfflineAudioContext(2,48000*6,48000);
 const mix=new ArcadeAudio();
 mix.mix=createMixer(ac,false);mix.musicOn=mix.announcerOn=true;mix.muted=false;
 for(const key of ['count3','count2','count1','countGo','Checkpoint!','Final lap!','Time’s up!','victory','champion','lapBest','courseBest','enterName','thanks']){
   mix.announce(key);
   await Promise.all(mix.callBuffers.values());
   check(mix.speech.announcer?.playback?.source?.buffer.duration>1&&!mix.booth,'separate announcer '+key);
   mix.stopVoice();
 }
 check(mix.callBuffers.size===13,'thirteen race announcements');
 log('PASS thirteen race announcements and interruption');
 await mix.prepareFinishCues(ac);
 mix.playFinish(false,true);mix.announce('victory');await mix.playFinishMusic('win','victory');
 check(mix.theme?.loop,'Victory Lane decoded');
 check(mix.speech.announcer?.playback?.source&&!mix.booth,'victory announcer');
 const data=await ac.startRendering();
 const peak=data.getChannelData(0).reduce((a,b)=>Math.max(a,Math.abs(b)),0);
 check(peak>0&&peak<=1,'audio peak '+peak);
 const championshipAudio=new ArcadeAudio();
 const finale=new OfflineAudioContext(2,44100,44100);
 championshipAudio.mix=createMixer(finale,false);
 await championshipAudio.playFinishMusic('championship');
 const theme=championshipAudio.theme;
 check(theme?.loop&&theme.buffer.duration>120&&championshipAudio.championTheme,'What a Ride decoded');
 championshipAudio.championshipMusic();
 check(championshipAudio.theme===theme,'What a Ride continues');
 championshipAudio.stopBGM();
 check(!championshipAudio.theme,'championship audio cleanup');
 log('PASS What a Ride playback and cleanup');
 log('Announcer + victory peak '+peak.toFixed(3)+' • IndexedDB OK');
 let slowest=0;
 for(const c of circuits){
   g.selectCircuit(c);
   for(const mirror of [false,true]){
     g.setLayout(mirror);
     raceVoice.length=0;
     g.startRace();
     for(let i=0;i<600;i++)g.step(1/120);
     check(raceVoice.join()===['R01','R02','R03','R04','R05'][circuits.indexOf(c)]+',count3,count2,count1,countGo','rolling start '+raceVoice);
     g.keys.add('KeyZ');
     g.renderer.info.autoReset=false;
     await frame();
     const stats=[];
     for(let i=0;i<120;i++){
       g.renderer.info.reset();const t=performance.now();await frame();stats.push(performance.now()-t);
     }
     stats.sort((a,b)=>a-b);
     const draws=g.renderer.info.render.calls;
     g.renderer.info.autoReset=true;
     slowest=Math.max(slowest,stats[114]);
     log(c.id+(mirror?' M ':' S ')+Math.round(120000/stats.reduce((a,b)=>a+b))+'fps p95 '+stats[114].toFixed(1)+'ms '+draws+' draws');
     if(c!==harbour||!mirror)g.returnToTitle();
   }
 }
 const shot=document.createElement('canvas');
 shot.width=1600;shot.height=900;
 const ctx=shot.getContext('2d');
 const canvas=g.renderer.domElement;
 g.renderFrame(0);
 const h=canvas.width*9/16;
 ctx.drawImage(canvas,0,(canvas.height-h)/2,canvas.width,h,0,0,1600,900);
 const link=document.createElement('a');
 link.download='harbour-city.jpg';link.href=shot.toDataURL('image/jpeg',.94);
 link.textContent='Save Harbour City';link.style.cssText='position:fixed;left:40%;top:5%;z-index:9999;background:white;color:black;font:24px sans-serif';
 document.body.append(link);
 report.style.fontSize='11px';
 const summary=document.createElement('section');
 summary.innerText=report.textContent.split('IndexedDB OK').at(-1);
 summary.style.cssText='position:fixed;bottom:0;background:#112;color:white;left:0;z-index:9999';
 document.body.append(summary);
 log('PASS 120 launches, 10 grids, slowest p95 '+slowest.toFixed(1)+'ms');
}
test().catch(e=>log('FAIL '+e.message+' '+e.stack.slice(0,140)));
`);
  }
}]});
const files=result.output;
const html=files.find(f=>f.fileName==='index.html').source
.replace(/<script type="module" crossorigin src="[^"]+"><\/script>/,()=>'<script type="module">'+files.find(f=>f.type==='chunk').code.replaceAll('</script','<\\/script')+'</script>')
.replace(/<link rel="stylesheet" crossorigin href="[^"]+">/,()=>'<style>'+files.find(f=>f.fileName.endsWith('.css')).source+'</style>');
writeFileSync('Archive/CabinetTest.html',html);
