// Exercise the real route definitions and HUD without constructing scenery.
const assert=require('node:assert/strict'),ts=require('typescript'),fs=require('fs');
const cache={'../package.json':require('../package.json'),three:require('three'),'./courseProps':{},'./fort':{},'./canyon':{},'./riviera':{},'./harbourScene':{},'./buttons':{},'./units':{}};
const document={querySelector:()=>null,createElement:()=>({setAttribute(k,v){this[k]=v}})};
function load(id){
  if(cache[id])return cache[id];
  const result=cache[id]={};
  const source=fs.readFileSync('src/'+id+'.ts','utf8');
  const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  new Function('exports','require','document',js)(result,load,document);
  return result;
}
const {bluewater,SpeedwayTrack}=load('track');
SpeedwayTrack.prototype.buildMeshes=()=>{};
const courses=[bluewater,load('cairn').cairn,load('redrock').redrock,load('coast').coast,load('harbour').harbour];
assert.deepEqual(courses.map(c=>c.laps),[8,6,4,2,1]);
const buttons=[];
let mirrored,selected;
const root={append:b=>buttons.push(b),classList:{toggle:(_,v)=>mirrored=v}};
const select=load('circuitPicker').buildPicker(root,courses,c=>selected=c);
assert.equal(buttons.length,courses.length);
const {ArcadeHUD,formatTime}=load('hud');
assert.equal(formatTime(159.45),'2:39.45');
assert.equal(formatTime(160.2),'2:40.20');
assert.equal(formatTime(7199/120),'0:59.99');
assert.equal(formatTime(7200/120),'1:00.00');
const hud=Object.create(ArcadeHUD.prototype);
const flags=new Set();
const banner={style:{setProperty(name,value){this[name]=value}},classList:{
  toggle:(name,on)=>on?flags.add(name):flags.delete(name),
  remove:name=>flags.delete(name),add:name=>flags.add(name)
}};
Object.assign(hud,{calloutEl:banner,calloutMainEl:{},calloutSubEl:{}});
for(const course of courses)for(const label of ['ARCADE RACE','MIRROR']){
  hud.showCallout(course,label,1550);
  assert(flags.has('course-intro'));
  assert.equal(hud.calloutMainEl.innerHTML,load('courseMarks').scopedMark(course.id,course.name,'race'));
  const svg=hud.calloutMainEl.innerHTML;
  const ids=[...svg.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,ids.length);
  for(const [,ref] of svg.matchAll(/(?:href="#|url\(#)([\w-]+)/g))
    assert(ref.startsWith('race-') && ids.includes(ref),ref);
  assert.match(svg,/class="course-trail"[^>]+href="#race-art"/);
  assert.match(svg,/mask="url\(#race-silhouette\)"[^>]*>\s*<rect class="course-glint"/);
  assert.doesNotMatch(load('courseMarks').scopedMark(course.id,course.name,'picker'),/course-(trail|glint)/);
  assert.equal(hud.calloutSubEl.textContent,label);
  assert.equal(banner.style['--intro-duration'],'1550ms');
  assert.equal(banner.style['--swipe-direction'],label==='MIRROR'?'-1':'1');
  hud.advanceCallout(1.32);
  assert(!flags.has('hidden'));
  hud.advanceCallout(.24);
  assert(flags.has('hidden'));
  hud.showCallout('3','',900);
  assert(!flags.has('course-intro') && flags.has('countdown') && !flags.has('hidden'));
  assert.equal(hud.calloutMainEl.textContent,'3');
}
console.log('Five course logos, both labels and countdown handoff passed.');
let labels=[],boxes=[],dots=[];
const ctx=new Proxy({
  fillText:(...a)=>labels.push(a),strokeRect:(...a)=>boxes.push(a),arc:(...a)=>dots.push(a)
},{get:(o,k)=>o[k]??(()=>{})});
Object.assign(hud,{hudEl:{classList:{toggle(){}}},minimapCanvas:{width:420},minimapCtx:ctx,mapBase:{getContext:()=>ctx}});
for(const [i,c] of courses.entries()){
  const track=new SpeedwayTrack({...c,scenery:()=>()=>{}});
  const b=buttons[i];
  assert(b.innerHTML.includes(c.name)&&b.innerHTML.includes(c.difficulty));
  assert(b.innerHTML.includes('<path')&&!/NaN|undefined|Infinity/.test(b.innerHTML));
  b.onclick({detail:0});
  assert.equal(selected,c);
  for(const mirror of [false,true]){
    track.setMirror(mirror);
    select(c,mirror);
    assert.equal(mirrored,mirror);
    assert.deepEqual(buttons.filter(x=>x['aria-pressed']==='true'),[b]);
    const player={totalDistance:track.totalLength+1,worldPos:track.sampleAt(1).pos,worldQuat:new cache.three.Quaternion()};
    const rival=d=>({totalDistance:d,visual:{root:{position:track.sampleAt(d).pos}}});
    const lapped=rival(track.totalLength-5);
    const draw=cars=>{
      labels=[];boxes=[];dots=[];
      hud.drawMinimap(track,player,cars);
      assert.equal(labels.length,cars.length?1:0);
      if(!cars.length)return;
      assert.equal(labels[0][0],'P1');
      const [x,y,w,h]=boxes[0];
      const px=hud.mapX(player.worldPos.z),py=hud.mapY(player.worldPos.x);
      assert(Math.abs(px-x-w/2)>=56||Math.abs(py-y-h/2)>=44);
      assert(x>=0&&y>=0&&x+w<=420&&y+h<=hud.minimapCanvas.height);
    };
    draw([]);
    draw([lapped]);
    assert.equal(labels[0][1],Math.max(36,Math.min(384,hud.mapX(player.worldPos.z))));
    for(let j=1;j<=100;j++){
      const lead=rival(track.totalLength*(1+j/100));
      draw(j%2?[lead,lapped]:[lapped,lead]);
      const marker=dots.find(a=>a[2]===12);
      const p=lead.visual.root.position;
      assert.deepEqual(marker.slice(0,2),[hud.mapX(p.z),hud.mapY(p.x)]);
    }
  }
  console.log(c.name,'selector, mirror, practice, leader changes and map edges passed');
}

// The nearby car can be a lap down. Only total race distance affects rank.
hud.posEl={};
hud.spotters=[-1,1].map(side=>({side,arrow:{dataset:{}}}));
const alerts=()=>hud.spotters.map(s=>s.arrow.dataset.level);
for(const direction of [-1,1]){
  const player={s:1,lateral:0,direction,totalDistance:1001};
  hud.updateTraffic(player,[
    {s:999,lateral:-2,totalDistance:999},
    {s:1,lateral:5,totalDistance:1001},
    {s:30,lateral:0,totalDistance:1030}
  ],1000);
  assert.equal(hud.posEl.textContent,'2');
  assert.deepEqual(alerts(),direction===1?['2','1']:['1','2']);
  hud.updateTraffic(player,[],1000);
  assert.deepEqual(alerts(),['0','0']);
}

const {circuitNeighbour}=load('circuitPicker');
for(const [dx,dy,expected] of [[1,0,[1,1,3,3]],[-1,0,[0,0,2,2]],[0,1,[2,3,2,3]],[0,-1,[0,1,0,1]]]){
  assert.deepEqual(courses.slice(0,4).map((_,i)=>circuitNeighbour(i,4,dx,dy)),expected);
}
assert(buttons[4].innerHTML.includes('05 · Master'));
assert.deepEqual(buttons.filter(b=>b.innerHTML.includes('harbour-crest')),[buttons[4]]);
for(const col of [0,1]){
  assert.equal(circuitNeighbour(2+col,6,0,1),4+col);
  assert.equal(circuitNeighbour(4+col,6,0,-1),2+col);
  assert.equal(circuitNeighbour(4+col,6,1-2*col,0),5-col);
}
for(const col of [0,1]){
  assert.equal(circuitNeighbour(2+col,5,0,1),4);
  assert.equal(circuitNeighbour(4,5,0,-1,col),2+col);
}
for(const dx of [-1,0,1])assert.equal(circuitNeighbour(4,5,dx,0),4);
assert.equal(circuitNeighbour(4,5,0,1),4);
console.log('Spatial selection and incomplete final row passed.');

// Title settings must never expose Resume or Restart. Use the same unit preference
// in the pause menu, including after the settings panel has closed.
const store=new Map();
global.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
cache['./physics']={MPS_TO_MPH:2.23694};
const units=cache['./units']=load('units');
function button(){
  const label={};
  return {style:{setProperty(){}},querySelector:()=>label,setAttribute(){},focus(){document.activeElement=this},click(){this.onclick({})}};
}
const timers=new Map();
let serial=0;
global.window={setTimeout(fn,delay){timers.set(++serial,{fn,delay});return serial},clearTimeout(id){timers.delete(id)}};
const main=Array.from({length:7},button),settings=Array.from({length:10},button);
const retire=[button(),button()];
const reading={updates:button(),credits:button()};
const scrolls={updates:0,credits:0};
const heading={};
const queryPanel=q=>{
  if(q==='h2')return heading;
  for(const page of Object.keys(reading)){
    if(q.includes('"'+page+'"'))return q.endsWith('button')?reading[page]:{
      set scrollTop(n){scrolls[page]=n},scrollBy(_,dy){scrolls[page]+=dy}
    };
  }
  return {};
};
const dialog={classList:{toggle(){}},addEventListener(){},setAttribute(){},querySelector:queryPanel,
  querySelectorAll:q=>q.includes('"main"')?main:q.includes('"settings"')?settings:q.includes('"retire"')?retire:
    q.includes('"updates"')?[reading.updates]:q.includes('"credits"')?[reading.credits]:[],
  showModal(){this.open=true},close(){this.open=false}};
document.body={appendChild(){},classList:{contains:()=>false,toggle(){}}};
document.createElement=()=>dialog;
const noop=()=>{},levels={};
const audio={volume:k=>levels[k]??1,setVolume:(k,v)=>levels[k]=v,toggleChannel:k=>levels[k]=audio.volume(k)?0:1};
let resumes=0,quits=0;
cache['./buttons']=load('buttons');
const {PitMenu}=load('pause');
const menu=new PitMenu(()=>{resumes++;menu.hide()},noop,()=>{quits++;menu.hide()},audio,units.toggleUnits,noop,noop,noop,courses);
assert(dialog.innerHTML.includes('v'+require('../package.json').version));
assert.match(dialog.innerHTML,/<footer class="disconnect-help" role="status">\s*<svg aria-hidden="true"[^>]*>[\s\S]*?stroke="currentColor"[\s\S]*?<\/svg>\s*Controller disconnected/);
menu.updates();
assert.equal(heading.textContent,'What’s New');
assert.equal(document.activeElement,reading.updates);
menu.navigate(1,false);
assert.deepEqual(scrolls,{updates:100,credits:0});
menu.navigate(0,true);
assert(!menu.open && !resumes);
menu.updates();
assert.equal(scrolls.updates,0);
menu.back();
menu.credits();
assert.equal(document.activeElement,reading.credits);
menu.navigate(1,false);
assert.deepEqual(scrolls,{updates:0,credits:100});
menu.back();
assert(!menu.open && !resumes);
console.log('What’s New, version, separate Credits scroll and dismissal passed.');
menu.show(true);
assert.equal(document.activeElement,settings[0]);
assert.equal(settings[5].querySelector().textContent,'MPH');
menu.navigate(1,false);
menu.navigate(1,false);
menu.navigate(0,false,-1);
assert.equal(levels.engine,.95);
assert.equal(settings[2].querySelector().textContent,'95%');
menu.navigate(0,true);
assert.equal(levels.engine,0);
for(let i=0;i<3;i++)menu.navigate(1,false);
menu.navigate(0,true);
assert.equal(settings[5].querySelector().textContent,'KM/H');
assert.equal(units.displaySpeed(50),180);
assert.equal(store.get('rollingstart.speedUnit'),'KM/H');
menu.back();
assert(!menu.open&&resumes===0);
menu.show();
main[3].click();
assert.equal(settings[5].querySelector().textContent,'KM/H');
settings[5].click();
assert.equal(units.displaySpeed(50),112);
assert(settings[7].hidden);
settings[6].focus();
menu.navigate(0,false,1);
assert.equal(menu.shakeScale,.25);
menu.navigate(0,true);
assert.equal(menu.shakeScale,0);
menu.navigate(0,false,-1);
assert.equal(store.get('rollingstart.shake'),'1');
menu.navigate(1,false);
assert.equal(document.activeElement,settings[8]);
settings[8].click();
assert.equal(settings[8].querySelector().textContent,'Off');
assert.equal(store.get('rollingstart.hudHidden'),'true');
settings[8].click();
assert.equal(store.get('rollingstart.hudHidden'),'false');
assert.equal(settings[8].querySelector().textContent,'On');
settings[9].click();
assert(menu.open&&document.activeElement===main[3]);
menu.back();
assert(!menu.open&&resumes===1);
console.log('Title and race settings, saved speed units and Back behaviour passed.');

menu.show(false,true);
main[6].click();
assert.equal(document.activeElement,retire[0]);
menu.back();
assert.equal(document.activeElement,main[6]);
assert.equal(quits,0);
main[6].click();
menu.navigate(1,false);
menu.navigate(0,true);
assert.equal(quits,1);
assert(!menu.open);
console.log('Championship retirement cancellation and confirmation passed.');

// Exercise real menu actions with deterministic hold timing.
const repeat=load('./menuRepeat');
function advance(delay){
 const matching=[...timers].filter(([,t])=>t.delay===delay);
 assert.equal(matching.length,1);
 const [id,timer]=matching[0];
 assert.equal(timer.delay,delay);
 timers.delete(id);timer.fn();
}
menu.show();
const arrow=key=>dialog.onkeydown({key,preventDefault(){}});
arrow('ArrowDown');
assert.equal(document.activeElement,main[1]);
advance(340);advance(135);
assert.equal(document.activeElement,main[3]);
main[3].click();
assert.equal(timers.size,0);
arrow('ArrowUp');advance(340);
assert.equal(document.activeElement,settings[8]);
settings[2].focus();levels.engine=.5;
arrow('ArrowRight');advance(340);advance(135);
assert.equal(levels.engine,.65);
menu.navigate(0,false,-1,'pad');advance(340);advance(135);
assert.equal(levels.engine,.5);
menu.hide();
assert.equal(timers.size,0);
function moduleFor(name){
 const mod={};
 new Function('exports','require','document',ts.transpileModule(fs.readFileSync('src/'+name+'.ts','utf8'),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
 }).outputText)(mod,id=>id==='../package.json'?require(id):id==='./courseStorage'?load('courseStorage'):id==='./menuRepeat'?repeat:id==='./pad'?load('pad'):id==='./practice'?{practiceSections:()=>Array(5)}:{},document);
 return mod;
}
const front=Object.assign(Object.create(moduleFor('front').Front.prototype),{
 list:{children:Array(14)},game:{sound:noop},highlight:noop,launchDelay:0,
});
assert.equal(bluewater.id,'bluewater');
let courseId=bluewater.id;
front.game.track=()=>({course:{id:courseId}});
front.game.voice=noop;front.show=page=>front.page=page;
front.lastSections=new Map();front.index=3;front.page='section';front.input(0,0,true,false);
courseId='coast';front.chooseSection(true);assert.equal(front.sectionIndex,0);
courseId='bluewater';front.lastSections.clear();front.chooseSection(true);assert.equal(front.sectionIndex,3);
store.set('rollingstart.lastSection.777','99');front.chooseSection(true);assert.equal(front.sectionIndex,0);
front.page='settings';
let opened;
front.game.updates=()=>opened='updates';
front.game.credits=()=>opened='credits';
front.index=3;
front.input(0,0,true,false);
front.openUpdates();
assert.equal(opened,'credits');
front.page='title';front.openUpdates();
assert.equal(opened,'credits');
front.page='mode';
front.openUpdates();
assert.equal(opened,'updates');

for(const page of ['mode','settings','section','gear'])for(const source of ['pad','ArrowDown']){
 front.page=page;front.index=0;
 front.input(0,1,false,false,source);
 assert.equal(front.index,1);
 advance(340);advance(135);
 assert.equal(front.index,3);
 repeat.stopScroll(source);
 assert.equal(timers.size,0);
}
const scores=Object.create(moduleFor('scores').Scores.prototype);
let filter=0;
scores.browsing=(_,dy)=>filter+=dy;
scores.poll({pressed:i=>i===13},{},0);
advance(340);advance(135);
assert.equal(filter,3);
repeat.stopScroll('pad');
const controls=Object.assign(Object.create(moduleFor('controls').Controls.prototype),{
 wheel:{open:false,capturing:false},pad:{pressed:i=>i===12,connected:true},active:true,move:(_,dy)=>filter+=dy
});
document.hasFocus=()=>true;
controls.poll();
advance(340);advance(135);
assert.equal(filter,0);
for(const x of [-1,1]){
 const key=x<0?'ArrowLeft':'ArrowRight';
 for(const page of ['mode','settings','section','gear']){
  front.page=page;front.index=5;
  front.input(x,0,false,false,key);
  advance(340);advance(135);
  assert.equal(front.index,5+3*x);
  repeat.stopScroll(key);
 }
 front.page='course';let moves=0;
 front.game.move=d=>moves+=d;
 front.input(x,0,false,false,'pad');
 front.loading=true;advance(340);front.loading=false;advance(135);
 assert.equal(front.pending,undefined);assert.equal(moves,2*x);
 repeat.stopScroll('pad-x');
 for(const item of [scores,controls]){
  let total=0;
  item.browsing=item.move=d=>total+=d;
  const pad={pressed:i=>i===(x>0?15:14),connected:true};
  item.pad=pad;item.poll(pad,{},0);
  repeat.stopScroll('pad');
  advance(340);advance(135);
  assert.equal(total,3*x);
  repeat.stopScroll('pad-x');
  assert.equal(timers.size,0);
 }
}
front.input(1,0,false,false,'ArrowRight');
document.hidden=true;
advance(340);
assert.equal(timers.size,0);
delete global.window;
console.log('Menu repeat, pause, settings, records, controls and focus loss passed.');

let changed;
document.fullscreenEnabled=true;
document.addEventListener=(name,handler)=>{if(name==='fullscreenchange')changed=handler};
document.documentElement={requestFullscreen(){document.fullscreenElement=this;changed()}};
document.exitFullscreen=()=>{document.fullscreenElement=null;changed()};
const desktop=new PitMenu(noop,noop,noop,audio,noop,noop,noop,noop,courses);
desktop.show(true);
assert.equal(desktop.shakeScale,.25);
assert(!settings[7].hidden);
settings[7].click();
assert.equal(settings[7].querySelector().textContent,'On');
settings[7].click();
assert.equal(settings[7].querySelector().textContent,'Off');
desktop.hide();
console.log('Camera shake persistence, fullscreen state and unsupported browser navigation passed.');

let disconnected=false;
dialog.classList.toggle=(name,on)=>{if(name==='disconnected')disconnected=on};
desktop.show(false,false,true);
assert(disconnected && desktop.open);
desktop.clearDisconnect();
assert(!disconnected && desktop.open);
desktop.hide();
desktop.show();
assert(!disconnected);
desktop.hide();
console.log('Disconnect notice clears on reconnection without resuming the race.');

let restarts=0;
let ghostOn=true;
const guard=new PitMenu(noop,()=>{restarts++;guard.hide()},noop,audio,noop,noop,noop,noop,courses,()=>ghostOn,()=>{ghostOn=!ghostOn});
for(const championship of [false,true]){
 guard.show(false,championship);
 main[1].click();
 assert(!guard.open);
 assert.equal(restarts,1+Number(championship));
}
for(const mode of ['attack','practising']){
 document.body.classList.contains=name=>name===mode;
 guard.show();
 assert(!main[5].hidden);
 if(mode==='practising')assert.equal(main[1].textContent,'Retry section');
 const before=ghostOn;
 main[5].click();assert.notEqual(ghostOn,before);assert(guard.open);
 assert.equal(main[5].querySelector().textContent,ghostOn?'On':'Off');
 main[1].click();
 assert(!guard.open);
}
assert.equal(restarts,4);
global.window={clearTimeout:id=>timers.delete(id),setTimeout(fn,delay){timers.set(++serial,{fn,delay});return serial}};
let previews=0;
audio.menuChime=k=>{assert.equal(k,'shift');previews++};
guard.show(true);
settings[3].focus();
guard.navigate(0,false,-1);guard.navigate(0,false,-1);
advance(250);assert.equal(previews,1);
settings[3].click();assert.equal(timers.size,0);
const samples=[];
audio.previewEngine=()=>samples.push('engine');
audio.stopEnginePreview=()=>samples.push('stop engine');
audio.menuVoice=line=>samples.push(line);
audio.stopMenuVoice=()=>samples.push('stop voice');
settings[2].focus();guard.navigate(0,false,-1);guard.navigate(0,false,-1);
advance(380);assert.deepEqual(samples,['engine']);
settings[4].focus();guard.navigate(0,false,-1);advance(380);
assert.deepEqual(samples,['engine','stop engine','title']);
guard.navigate(0,false,-1);guard.hide();assert.equal(timers.size,0);
assert.deepEqual(samples,['engine','stop engine','title','stop voice']);
delete global.window;
console.log('HUD, instant restarts and retries and debounced effects preview passed.');

// Course titles must fit without the browser having to honour SVG textLength.
const marks=load('courseMarks');
for(const [id,name,wide] of [['cairn','Fort Cairn',marks.cairnLintel],['coast','Crescent Bay',marks.bayGantry]]){
  for(const svg of [wide(),...['picker','race','ending','loading','attack','score'].map(scope=>marks.scopedMark(id,name,scope))]){
    assert.ok(svg.includes(`aria-label="${name}"`));
    assert.doesNotMatch(svg,/<text\b|undefined|NaN/);
    assert.ok((svg.match(/<path transform="translate\(/g)||[]).length>=name.replace(' ','').length);
  }
}

let hiddenOnLoad;
document.body.classList.toggle=(name,value)=>{if(name==='hide-race-hud')hiddenOnLoad=value};
const restoredMenu=()=>new PitMenu(noop,noop,noop,audio,units.toggleUnits,noop,noop,noop,courses);
store.set('rollingstart.hudHidden','true');
const restored=restoredMenu();
assert.equal(hiddenOnLoad,true);
restored.toggleHud();
assert.equal(hiddenOnLoad,false);
assert.equal(store.get('rollingstart.hudHidden'),'false');
store.delete('rollingstart.hudHidden');
restoredMenu();
assert.equal(hiddenOnLoad,false);
global.localStorage={getItem(){throw Error('Blocked')},setItem(){throw Error('Blocked')}};
restoredMenu().toggleHud();
assert.equal(hiddenOnLoad,true);
console.log('Race HUD reload, default and blocked storage passed.');
