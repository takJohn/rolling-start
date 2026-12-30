const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const out={};
new Function('exports',ts.transpileModule(fs.readFileSync('src/championship.ts','utf8'),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText)(out);
const {field,Championship,classify,standings,YOU}=out;
let value;
global.localStorage={getItem:()=>value,setItem:(_,v)=>value=v};
const cars=field.slice(0,39).map(id=>({id,totalDistance:id*10}));
for(let i=0;i<40;i++){
 const order=classify(cars,385-10*i,false);
 assert.equal(order.indexOf(YOU),i);

}
let cup=new Championship();
for(const gear of ['AT','MT'])for(const mirror of [false,true]){
 const before=value;
 cup.start(gear,mirror);
 for(let i=0;i<5;i++){
   assert.equal(value,before);
   assert.equal(new Championship().active,undefined);
   assert.equal(cup.active.rounds.length,i);
   cup.finish(classify(cars,400,false));
 }
 assert.equal(standings(cup.active)[0].id,YOU);
 assert.deepEqual(Object.keys(JSON.parse(value)),['records']);
}
assert.equal(Object.keys(new Championship().records).length,4);
cup.start('AT',false);
cup.finish(classify(cars,400,false));
cup.finish(classify(cars,375,false));
assert.equal(standings(cup.active)[0].id,38);
cup.finish(classify(cars,400,true));
assert.equal(standings(cup.active).find(r=>r.id===YOU).total,94);
value=JSON.stringify({saved:cup.active,records:cup.records});
const legacy=new Championship();
assert.equal(legacy.active,undefined);
assert.deepEqual(legacy.records,cup.records);
value='bad';assert(!new Championship().persistent);
console.log('All 40 finishing places, four championship variants, countback, timeout and reload passed');

// Run the actual standings renderer with motion disabled, exercising manual scrolling.
let reducedMotion=true;
const worldApi={},buttons={},repeat={},podium={},credits={};
new Function('exports',ts.transpileModule(fs.readFileSync('src/menuRepeat.ts','utf8'),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText)(repeat);
new Function('exports',ts.transpileModule(fs.readFileSync('src/buttons.ts','utf8'),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText)(buttons);
const liveries=field.map(id=>({number:id,sponsor:'Driver'+id,primary:'#fff'}));
new Function('exports','require','matchMedia',ts.transpileModule(fs.readFileSync('src/world.ts','utf8'),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText)(worldApi,id=>id==='./podium'?podium:id==='./credits'?credits:id==='./menuRepeat'?repeat:id==='./buttons'?buttons:id==='./championship'?out:id==='./carMesh'?{PLAYER_LIVERY:liveries[YOU],AI_LIVERIES:liveries}:{},()=>({matches:reducedMotion}));
const list={children:[]},backButton={};
const board=Object.assign(Object.create(worldApi.World.prototype),{
 cup,courses:Array(5).fill({name:'Circuit'}),
 root:{classList:{add(){}},querySelectorAll:()=>[],querySelector:s=>{if(s==='.menu-back')return backButton;assert.equal(s,'ol');return list}},
 draw(title,subtitle,html,choices,back,turn){
   this.html=html;this.turn=turn;this.choices=choices;this.back=back;
   if(!turn)return;
   list.innerHTML=html.match(/<ol[^>]*>(.*?)<\/ol>/)[1];
 }
});
const show=rounds=>{
 cup.active={gear:'AT',mirror:false,rounds};
 board.board(()=>{},()=>{},()=>{});
};
show([[...field,-1]]);
assert.match(board.html,/P40 <b>0 pts/);
assert.match(board.html,/50 pts behind Driver0/);
assert.equal((list.innerHTML.match(/place-cup/g)||[]).length,3);
const initial=list.innerHTML;
assert.match(initial,/cup-row you pinned below[^>]*><i>40/);
assert(!board.html.includes('<nav>'));
board.turn(-1);assert.equal(list.innerHTML,initial);
for(let i=0;i<=30;i++){
 assert.equal((list.innerHTML.match(/<li /g)||[]).length,i===30?10:11);
 assert(list.innerHTML.startsWith('<li '));
 assert.equal(list.innerHTML.match(/<i>(\d+)<\/i>/)[1],String(i+1).padStart(2,'0'));
 assert.equal((list.innerHTML.match(/>YOU</g)||[]).length,1);
 assert.equal(list.innerHTML.includes('you pinned'),i<30);
 assert.match(list.innerHTML,/YOU.*DNF/);
 board.turn(1);
}
assert.match(list.innerHTML,/<i>31<\/i>/);
for(let i=0;i<30;i++)board.turn(-1);
assert.equal(list.innerHTML,initial);
show([[YOU,...field.slice(0,39)],[0,YOU,...field.slice(1,39)]]);
assert.match(board.html,/Tied with Driver0/);
assert.match(board.html,/Grid P40/);
assert.match(list.innerHTML,/cup-row you" data-change="-1"/);
assert.match(list.innerHTML,/earned">\+44<\/span><b>94/);
show([[0,YOU,...field.slice(1,39)],[YOU,...field.slice(0,39)]]);
assert.match(board.html,/Leading on countback/);
assert.match(list.innerHTML,/cup-row you" data-change="1"/);
board.turn(1);
assert.match(list.innerHTML,/^<li class="cup-row you pinned above"/);
assert.equal((list.innerHTML.match(/>YOU</g)||[]).length,1);
board.turn(-1);
assert(!list.innerHTML.includes('pinned'));
console.log('Manual scrolling, pinned player, DNF, gaps, ties, rank movement and cumulative scores passed');

// Drive the same repeat timer as the keyboard, D-pad and vertical stick.
const timers=new Map();
let serial=0;
global.window={setTimeout(fn,delay){timers.set(++serial,{fn,delay});return serial},clearTimeout(id){timers.delete(id)}};
global.document={hidden:false};
const fire=delay=>{
 assert.equal(timers.size,1);
 const [id,timer]=timers.entries().next().value;
 assert.equal(timer.delay,delay);
 timers.delete(id);timer.fn();
};
board.sound=()=>{};
const top=()=>Number(list.innerHTML.replace(/^<li class="cup-row you pinned above".*?<\/li>/,'').match(/<i>(\d+)<\/i>/)[1]);
for(const pad of [false,true]){
 const down=pad?'pad':'ArrowDown',up=pad?'pad':'ArrowUp';
 board.input(0,1,false,false,down);
 assert.equal(top(),2);
 repeat.stopScroll(down);
 assert.equal(timers.size,0);
 board.input(0,1,false,false,down);
 repeat.stopScroll('pad',1);
 fire(340);fire(135);
 assert.equal(top(),5);
 board.input(0,-1,false,false,up);
 if(!pad)repeat.stopScroll(down);
 fire(340);fire(135);
 assert.equal(top(),2);
 fire(135);fire(135);
 assert.equal(top(),1);assert.equal(timers.size,0);
}
// A mid-field driver can cross both edges without ever being duplicated.
const middle=field.slice(0,39);
middle.splice(17,0,YOU);
show([middle]);
for(let start=0;start<=30;start++){
 assert.equal((list.innerHTML.match(/>YOU</g)||[]).length,1);
 assert.equal(list.innerHTML.includes('pinned below'),start<8);
 assert.equal(list.innerHTML.includes('pinned above'),start>17);
 if(start>17)assert(list.innerHTML.startsWith('<li class="cup-row you pinned above"'));
 board.turn(1);
}
board.root.querySelectorAll=()=>Array.from({length:3},()=>({classList:{toggle(){}}}));
board.index=0;
board.input(1,0,false,false,'pad');fire(340);assert.equal(board.index,2);
board.input(-1,0,false,false,'ArrowLeft');fire(340);assert.equal(board.index,0);
repeat.stopScroll('ArrowLeft');
delete global.window;delete global.document;
console.log('Single taps, hold repeat, release, reversal and top limit passed');
let picked;
board.sound=()=>{};
board.menu(m=>picked=m,()=>picked='back');
const labels=()=>board.choices.map(([label])=>label);
assert.deepEqual(labels(),['Standard','Mirror']);
assert(!board.html.includes('Circuit'));
assert(board.html.includes(buttons.backLabel()));
assert.match(board.html,/key-controls">Esc/);
assert.match(board.html,/data-pad="back"/);
board.choices[0][1]();assert.equal(picked,false);
board.choices[1][1]();assert.equal(picked,true);
backButton.onclick();assert.equal(picked,'back');
let exits=0,next=0;
board.board(()=>next++,()=>exits++,()=>{});
assert.deepEqual(labels(),['Next round','Retire']);
board.turn(1);
const scrolled=list.innerHTML;
board.choices[1][1]();
assert.deepEqual(labels(),['Cancel','Retire']);
board.choices[0][1]();
assert.equal(list.innerHTML,scrolled);
board.back();
assert.deepEqual(labels(),['Cancel','Retire']);
board.back();
assert.equal(exits,0);
board.choices[0][1]();
assert.equal(next,1);
board.choices[1][1]();board.choices[1][1]();
assert.equal(exits,1);
show(Array(5).fill(field));
assert.deepEqual(labels(),['Victory drive']);
console.log('Records only, legacy data, retirement confirmation and final actions passed');

// Run the actual five-second formation without loading scenery or GPU assets.
const T=require('three');
const modules={three:T,'./courseProps':{},'./fort':{},'./canyon':{},'./riviera':{},'./harbourScene':{},'./carPaint':{}};
function load(id){
 if(modules[id])return modules[id];
 const result=modules[id]={};
 const js=ts.transpileModule(fs.readFileSync('src/'+id+'.ts','utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
 }).outputText;
 new Function('exports','require',js)(result,load);
 return result;
}
const {SpeedwayTrack,bluewater}=load('./track');
SpeedwayTrack.prototype.buildMeshes=()=>{};
const physics=load('./physics'),carMesh=load('./carMesh');
carMesh.createStockCarMesh=()=>({root:new T.Group(),damage:{reset(){}},brakeLights:{color:new T.Color()},setCrash(){}});
Object.assign(credits,load('./credits'));
board.courses=['bluewater','cairn','redrock','coast','harbour'].map(id=>({id,name:id}));
const strip={style:{}},header={};
board.root.querySelector=q=>q==='header'?header:q==='.drive-credits > div'?strip:list;
board.scene=()=>({});
let cast,tick;
podium.parade=(_,cars,cb)=>{cast=cars;tick=cb};
const order=(...first)=>first.concat(field.filter(i=>!first.includes(i)));
for(const best of [[5,2,7],[YOU,5,2],[2,YOU,5],[5,2,YOU]]){
 reducedMotion=best.includes(YOU);
 const rounds=[...Array(4).fill(order(...best)),order(9,10,11,...best)];
 cup.active={gear:'AT',mirror:false,rounds};
 let finished=0,thanks=0;
 board.board(()=>finished++,()=>assert.fail(),()=>{},()=>thanks++);
 assert.deepEqual(labels(),['Victory drive']);
 board.choices[0][1]();
 assert.deepEqual(cast.map(car=>car.number),best);
 assert.deepEqual(labels(),['Skip']);
 for(const row of credits.driveCredits)assert(board.html.includes(row.name));
 assert(!board.html.includes('Cannon Shot')&&!board.html.includes('Full Throttle'));
 const menu=credits.booklet(board.courses);
 assert.doesNotMatch(menu,/Cannon Shot|Time Over|Finish Line/);
 for(const song of ['Ready to Roll','What a Ride',...Object.values(credits.tracks),'Victory Lane','One More Run'])
  assert(menu.includes(song));
 tick(4);assert.equal(header.hidden,true);
 tick(8);assert.equal(strip.style.transform,'translate3d(0,25%,0)');
 tick(9);assert.equal(strip.style.transform,reducedMotion?'translate3d(0,25%,0)':'translate3d(0,10%,0)');
 tick(18);assert.equal(strip.style.transform,'translate3d(0,-125%,0)');
 for(const text of [menu,board.html])assert(text.includes('Produced by')&&text.includes('XCH LONDON LIMITED'));
 tick(27);assert.equal(thanks,0);
 tick(28);tick(31);assert.equal(thanks,1);assert.equal(finished,0);
 tick(32);assert.equal(finished,1);
}
console.log('Overall podium including player P1, P2, P3 and outside top three, credits and automatic exit passed');
const pack=new (load('./ai').AIPackManager)(),player=new physics.PlayerCarPhysics();
const expected=field.slice(0,YOU).reverse().concat(YOU);
assert.deepEqual(expected.slice(0,3).map(id=>carMesh.AI_LIVERIES[id].sponsor),['KING','NOVA','COBALT']);
function verifyGrid(){
 const grid=[...pack.cars,{id:YOU,totalDistance:player.totalDistance}].sort((a,b)=>b.totalDistance-a.totalDistance);
 assert.deepEqual(grid.map(c=>c.id),expected);
 assert.equal(new Set(grid.map(c=>c.totalDistance)).size,40);
}
for(const course of [bluewater,load('./cairn').cairn,load('./redrock').redrock,load('./coast').coast,load('./harbour').harbour]){
 const track=new SpeedwayTrack({...course,scenery:()=>()=>{}});
 for(const mirror of [false,true])for(const gear of ['AT','MT']){
  track.setMirror(mirror);
  for(const seed of [.16,.73]){
   pack.resetForRollingStart(track,seed,physics.GRID_DISTANCE);
   player.resetForRollingStart(track,gear,physics.GRID_DISTANCE);
   verifyGrid();
   for(let tick=0;tick<600;tick++){
    player.update(1/120,{throttle:true,selectedGear:4},track,true,0);
    pack.update(1/120,track,player,false);
   }
   verifyGrid();
  }
 }
}
console.log('All 40 drivers held their slots at reset and green across 40 rolling starts');
