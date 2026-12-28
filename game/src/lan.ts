import {showWinners,victoryOrder} from './multiplayerResults';
import {scopedMark} from './courseMarks';
import {LanMarkers,playerID,accents} from './lanMarkers';
import type {InputState,PlayerCarPhysics} from './physics';
import type {SpeedwayTrack} from './track';
import type {AICar} from './ai';
import {formatTime,formatOrdinal} from './hud';

type Car=[number,number,number,number,number,number[]|null];
type Frame={time:number;limit:number;cars:Car[];mine:Partial<PlayerCarPhysics>;order:number[];numbers:string[];times:(number|null)[];finished:boolean;impact:number;lapTime:number};
type Driver={name:string;grid:number;paint:number;gear:'AT'|'MT';number:string;ready:boolean;loaded:boolean;retired:boolean};
type Standing={paint:number;name:string;number:string;human:boolean;total:number;place:number;earned:number};
type State={championship:boolean;completed:number;table?:Standing[];id:string;index:number;round:number;host:boolean;course:number;mirror:boolean;urls:string[];phase:'lobby'|'loading'|'race'|'results';drivers:Driver[];race?:Frame};
type Callbacks={prepareMusic:(id:string)=>void;silenceDriver:()=>void;finish:()=>void;music:()=>void;results:()=>void;celebrate:(paint:number[],won:boolean,done:()=>void)=>()=>void;load:(s:State)=>void;input:()=>InputState;unlock:()=>void;stop:()=>void;controls:()=>void};
// Match the host's driver-name rules. The room code changes on each launch.
const transmissionKey=(name:string)=>'rollingstart.lan.transmission.'+
 name.replace(/[^a-zA-Z0-9 _-]/g,'').trim().slice(0,12).toLowerCase();
const sessionGears=new Map<string,Driver['gear']>();
function lastTransmission(name:string):Driver['gear']{
 const key=transmissionKey(name);
 const pending=sessionGears.get(key);
 if(pending)return pending;
 try{
  const saved=localStorage.getItem(key);
  return saved==='MT'?'MT':'AT';
 }catch{return 'AT'}
}
function rememberTransmission(driver:Driver){
 const key=transmissionKey(driver.name);
 try{
  localStorage.setItem(key,driver.gear);
  sessionGears.delete(key);
 }catch{sessionGears.set(key,driver.gear)}
}
const css=`
#lan .series{color:var(--gold);font:italic 900 clamp(15px,2.3vmin,23px)/1.1 var(--display);text-transform:uppercase}
#lan .list>div.human{border-left:4px solid var(--paint);background:#103974}
#lan .list>div.human.me{background:#1653ac;color:#fff577;box-shadow:none}
#lan .list>div.human span:last-child{color:var(--gold)}
#lan #lan-table{margin-left:auto}
#lan .roster .bar{gap:8px}
#lan .bar button{font-size:14px;min-height:36px}
#lan .roster .list.cup{max-height:min(48vh,480px)}
#lan .champion{display:grid;gap:7px;position:absolute;top:5%;left:50%;transform:translateX(-50%);text-align:center;width:94%;text-shadow:0 3px 6px #000,0 0 16px #000}
#lan .champion h2{color:var(--gold);font-size:clamp(28px,6vmin,64px);-webkit-text-stroke:4px #07112d;paint-order:stroke fill}
#lan.celebrating,#lan.celebrating:before{background:none}
#lan.celebrating article{display:none}
#lan #lan-skip{position:absolute;bottom:6%;right:5%}
@media(max-height:540px) and (orientation:landscape){
 #lan .setup #lan-mode{min-height:36px}
 #lan .series{font-size:14px}
 #lan .roster .list.cup{max-height:36vh}
}

@media(max-height:540px) and (orientation:landscape){
  #hud #minimap,#hud.ridge #minimap{width:min(19vw,31vh)}
}
#lan{position:fixed;inset:0;z-index:800;overflow:auto;overscroll-behavior:contain;display:flex;isolation:isolate;
 background:radial-gradient(ellipse at 20% 0%,#126ed6,transparent 62%),linear-gradient(135deg,#062c80,#020d30 80%);
 padding:max(14px,3vh,env(safe-area-inset-top)) max(4vw,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(4vw,env(safe-area-inset-left));
 font:700 clamp(14px,1.8vmin,18px)/1.35 var(--sans);color:white}
#lan:before{content:"";position:fixed;inset:0;z-index:-1;background:repeating-linear-gradient(115deg,transparent 0 44px,#68cfff09 45px 50px),linear-gradient(115deg,transparent 68%,#288aff18 68% 70%,transparent 70% 71%,#288aff16 71% 90%,transparent 90%)}
#lan [hidden],#lan[hidden],#lan-network[hidden],#lan-error:empty{display:none!important}
#lan article{width:min(100%,1030px);margin:auto;display:grid;gap:14px;min-width:0}
#lan article:has(#lan-entry:not([hidden])),#lan article:has(#lan-menu:not([hidden])){max-width:600px}
#lan header{display:flex;align-items:center;gap:16px;justify-content:space-between}
#lan h1{width:clamp(132px,24vh,224px);line-height:1;white-space:nowrap;font:italic 900 18px/1 var(--display)}
#lan h1 svg{width:100%;display:block}
#lan header:after{content:"";order:1;height:18px;flex:1;transform:skew(-18deg);background:repeating-conic-gradient(#fff4 0 25%,transparent 0 50%) 0 0/18px 18px;mask-image:linear-gradient(90deg,transparent,#000)}
#lan header b,#lan h2{font:italic 1000 clamp(22px,3.7vmin,36px)/1.1 var(--display);letter-spacing:-.03em;text-transform:uppercase;text-shadow:2px 3px #03102d}
#lan header b{color:var(--gold);order:2}
#lan section{background:#041537f7;box-shadow:0 14px 36px #0004;border-top:4px solid var(--gold);padding:clamp(16px,3vmin,32px);display:grid;gap:16px;min-width:0}
#lan button,#lan input,#lan select{font:800 16px var(--sans);padding:.65em .85em;border:1px solid #578dd2;background:#10366c;color:white;border-radius:4px;min-height:44px;min-width:0;max-width:100%;text-transform:none}
#lan button:not(:disabled):hover,#lan :focus-visible{outline:2px solid white;outline-offset:2px}
#lan .pad-focus:focus{outline:3px solid #fff;outline-offset:3px;box-shadow:0 0 0 6px #1986ff}
#lan button.primary{color:#061335;background:linear-gradient(#fff455,#ffd000);border-color:#ffed85;font:italic 1000 19px/1 var(--display);text-transform:uppercase;box-shadow:inset 0 -3px #d39504}
#lan button:disabled{opacity:.53;cursor:default}
#lan input{user-select:text;-webkit-user-select:text;background:white;color:var(--ink);flex:1}
#lan form,#lan .row,#lan .bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
#lan .bar{justify-content:space-between}
#lan .note,#lan-info{color:#bbd8ff}
#lan .eyebrow,#lan label,#lan .bar small{color:var(--ice);text-transform:uppercase;font:900 12px/1.3 var(--sans);letter-spacing:.11em}
#lan-entry h2{font-size:clamp(32px,6vmin,52px)}
#lan-entry form{display:grid;grid-template-columns:minmax(0,1fr) auto}
#lan-entry label{grid-column:1/-1}
#lan-entry .note{border-top:1px solid #274675;padding-top:14px}
#lan .setup{display:grid;gap:9px;align-content:start;min-width:0}
#lan .setup select{flex:1;width:100%}
#lan .setup .row{flex-wrap:nowrap}
#lan-course-mark{display:grid;place-items:center;background:repeating-linear-gradient(-45deg,#fff1 0 2px,transparent 2px 12px),linear-gradient(125deg,#164ca3,#071e54);overflow:hidden;border-bottom:3px solid #45caff}
#lan-course-mark svg{height:clamp(100px,17vh,170px);max-width:100%;width:100%}
#lan .board{display:grid;grid-template-columns:minmax(260px,35%) minmax(0,1fr);gap:clamp(14px,3vmin,32px)}
#lan .board:has(.setup[hidden]){grid-template-columns:minmax(0,1fr)}
#lan .roster{min-width:0}
#lan .roster .bar{margin-bottom:12px}
#lan .list{max-height:44vh;overflow:auto;overscroll-behavior:contain}
#lan .list>div{display:grid;grid-template-columns:3.1em minmax(0,1fr) auto auto;gap:.65em;align-items:center;padding:.65em .55em;border-top:1px solid #2d518a;font-variant-numeric:tabular-nums;background:#0a2454}
#lan .list>div.me{background:#124695;box-shadow:inset 4px 0 var(--gold)}
#lan .list b{color:var(--gold);font-style:italic}
#lan .list span:first-of-type{overflow-wrap:anywhere}
#lan .list em{background:var(--paint);color:#021330;display:inline-block;margin-right:.55em;padding:.12em .38em;transform:skew(-9deg);font-weight:1000}
#lan .list .ready{color:#76ffb1}
#lan .list .waiting{color:#ffdc77}
#lan .actions{border-top:1px solid #31558e;padding-top:14px}
#lan .actions .primary{min-width:140px}
#lan-leave{margin-left:auto}
#lan-links{border-top:1px solid #31558e;padding-top:12px}
#lan summary{cursor:pointer;color:var(--ice);font-weight:900}
#lan .invite{display:flex;align-items:center;gap:20px;margin-top:12px}
#lan .invite img{width:148px;height:148px;flex:none}
#lan .invite>div{min-width:0}
#lan .url{user-select:text;-webkit-user-select:text;overflow-wrap:anywhere;color:var(--gold);margin:8px 0;font-weight:800}
#lan-error{background:#621632;color:white;padding:12px}
#lan-network{position:fixed;left:50%;top:24%;z-index:805;background:#061337;color:var(--gold);padding:14px;transform:translateX(-50%);pointer-events:none}
@media(min-width:900px) and (min-height:541px){
 #lan-room:has(#lan-links:not([hidden])){grid-template-columns:35% minmax(0,1fr);column-gap:28px}
 #lan-room:has(#lan-links:not([hidden])) .board{display:contents}
 #lan-room:has(#lan-links:not([hidden])) .setup{grid-column:1;grid-row:1/3}
 #lan-room:has(#lan-links:not([hidden])) .roster{grid-column:2;grid-row:1}
 #lan-room:has(#lan-links:not([hidden])) #lan-links{grid-column:2;grid-row:2}
 #lan-room:has(#lan-links:not([hidden])) :is(#lan-info,.actions){grid-column:1/-1}
 #lan .invite{gap:14px}
 #lan .invite button{padding:.5em .6em;font-size:14px}
}
@media(max-width:710px) and (orientation:portrait),(max-width:615px){
 #lan .board{grid-template-columns:minmax(0,1fr)}
 #lan-course-mark svg{height:84px}
 #lan-entry form{grid-template-columns:1fr}
 #lan .invite{flex-direction:column;align-items:start}
 #lan .list>div{font-size:13px;gap:.35em}
 #lan .actions button{flex:auto;min-width:0!important}
 #lan .list{max-height:32vh}
}
@media(max-height:540px) and (orientation:landscape){
 #lan{padding-top:6px;padding-bottom:8px}
 #lan article,#lan section,#lan .setup{gap:6px}
 #lan section{padding:10px 14px}
 #lan h1{width:100px;font-size:14px}
 #lan h2,#lan header b{font-size:21px}
 #lan-course-mark{display:none}
 #lan .board{grid-template-columns:minmax(232px,36%) minmax(0,1fr);gap:14px}
 #lan .list{max-height:25vh}
 #lan .list>div{font-size:13px;padding:.42em .5em}
 #lan button,#lan select{padding:.45em .55em;font-size:14px;min-height:40px}
 #lan .actions,#lan-links{padding-top:6px}
 #lan .actions .primary{font-size:16px;min-width:106px}
 #lan .setup label{font-size:10px}
 #lan .roster .bar{margin-bottom:5px}
}
`;
export class Lan {
 readonly markers=new LanMarkers();
 private root=document.createElement('div');
 private warning=document.createElement('div');
 private state?:State;
 private previous?:Frame;
 private received=0;
 private pending:Record<string,unknown>[]=[];
 private loaded=-1;
 private lastView='';
 private menu=false;
 private showingTable=false;
 private paradeStop?:()=>void;
 get raceLabel(){return this.state?.championship?'CHAMPIONSHIP · ROUND '+(this.state.course+1)+'/5':'LAN RACE'}
 previousFinish=false;
 private finishUntil=0;
 private resultsShown=false;
 private endParade(standings=false){
  const replay=!!this.paradeStop&&standings;
  this.paradeStop?.();this.paradeStop=undefined;
  this.root.classList.remove('celebrating');
  this.el('parade').hidden=true;
  if(replay)this.game.music();
 }
 private celebrate(s:State){
  if(!s.table?.some(p=>p.human&&p.total>0)||s.completed!==5||this.paradeStop)return;
  const top=victoryOrder(s.table),winner=top[0];
  this.el('winner').textContent=playerID(winner)+' · '+winner.name+' #'+winner.number+' · '+winner.total+' pts';
  this.el('podium').textContent=top.map(r=>'#'+(s.table!.indexOf(r)+1)+' overall · '+r.name).join('     /     ');
  this.paradeStop=this.game.celebrate(top.map(r=>r.paint),winner.paint===s.drivers[s.index].paint,()=>this.endParade(true));
  this.el('parade').hidden=false;
  this.root.classList.add('celebrating');
 }
 private listening=false;
 private lastImpact=0;
 private lastOk=performance.now();
 private el<T extends HTMLElement=HTMLElement>(name:string){return this.root.querySelector<T>('#lan-'+name)!}
 get racing(){return this.root.hidden&&(this.state?.phase==='race'||(this.state?.phase==='results'&&!this.resultsShown))}
 get blocked(){return !this.root.hidden}
 get frame(){return this.state?.race}
 get index(){return this.state?.index??0}
 get rank(){return (this.frame?.order.indexOf(this.index)??0)+1}
 get impact(){const n=this.lastImpact;this.lastImpact=0;return n}
 private inviteIndex=0;
 private shownCourse=-1;
 private showInvite(){
  const urls=this.state?.urls??[];
  const url=urls[this.inviteIndex];
  this.el('qr').hidden=this.el('copy').hidden=!url;
  this.el('next').hidden=urls.length<2;
  this.el('url').textContent=url??'Connect the host to Wi-Fi or Ethernet and restart it.';
  this.el('copy').textContent='Copy link';
  if(url)this.el<HTMLImageElement>('qr').src='join-'+this.inviteIndex+'.svg';
 }
 constructor(private courses:readonly {name:string;id:string}[],private game:Callbacks){
  const style=document.createElement('style');style.textContent=css;document.head.append(style);
  this.warning.id='lan-network';this.warning.hidden=true;this.warning.textContent='Reconnecting to host…';
  this.root.id='lan';this.root.innerHTML=`<article>
   <header><h1 id="lan-logo" aria-label="Rolling Start"></h1><b>LAN Race</b></header>
   <section id="lan-entry">
    <div class="eyebrow">2–8 drivers · 40 cars · Local network</div>
    <h2>Join the grid</h2>
    <form><label for="lan-name">Driver name</label><input id="lan-name" maxlength="12" required placeholder="Enter your name" autocomplete="off">
    <button class="primary">Join lobby</button></form>
    <p class="note" id="lan-guide"></p>
    <div class="invite" id="lan-phone" hidden>
     <img id="lan-phone-code" alt="Scan to open the lobby on your phone">
     <div><div class="eyebrow">Scan to join</div><p>Connect to the same Wi-Fi and scan with your phone camera. No install needed.</p></div>
    </div>
   </section>
   <section id="lan-room" hidden>
    <div class="mp-podium" id="lan-summary" hidden></div>
    <div class="series" id="lan-series" hidden></div>
    <div class="board">
     <div class="setup" id="lan-setup">
      <div id="lan-course-mark"></div>
      <select id="lan-mode" aria-label="Race mode"><option value="single">Single Race</option><option value="cup">Championship</option></select>
      <label for="lan-course">Course</label>
      <div class="row"><select id="lan-course"></select><button id="lan-mirror">Mirror off</button></div>
      <label for="lan-gear">Your transmission</label>
      <select id="lan-gear"><option value="AT">Automatic</option><option value="MT">Manual</option></select>
     </div>
     <div class="roster"><div class="bar"><h2 id="lan-head"></h2><small id="lan-count"></small>
      <button id="lan-table" hidden>Standings</button></div>
      <div class="list" id="lan-list"></div></div>
    </div>
    <p id="lan-info" role="status"></p>
    <div class="row actions"><button id="lan-ready" class="primary">Ready</button><button id="lan-start" class="primary">Start race</button>
    <button id="lan-controls">Controls</button><button id="lan-reset" class="primary">Return to lobby</button><button id="lan-change" hidden>Change course</button><button id="lan-lobby" hidden>Return to lobby</button><button id="lan-victory" hidden>Victory drive</button>
    <button id="lan-end" hidden>End championship</button><button id="lan-leave">Leave</button></div>
    <details id="lan-links"><summary>Invite drivers</summary>
     <div class="invite"><img id="lan-qr" alt="Scan to join this LAN race">
      <div><p id="lan-instructions">Join the same Wi-Fi, then scan this code or open the link in a browser. No installation needed.</p>
       <div class="url" id="lan-url"></div><div class="row"><button id="lan-copy">Copy link</button><button id="lan-next">Other address</button></div>
      </div></div></details>
   </section>
   <section id="lan-menu" hidden><h2>Race in progress</h2><p>Other drivers are still racing. Your car will brake while this menu is open.</p>
    <div class="row"><button id="lan-return" class="primary">Resume</button><button id="lan-retire">Retire from race</button></div></section>
   <p role="status" id="lan-error"></p></article>
   <div id="lan-parade" hidden><div class="champion"><h2>LAN Champion</h2>
    <strong id="lan-winner"></strong><span id="lan-podium"></span></div>
    <button id="lan-skip">View standings</button></div>`;
  document.body.append(this.root,this.warning);
  const logo=document.querySelector('.game-title svg');
  if(logo)this.el('logo').append(logo.cloneNode(true));
  else this.el('logo').textContent='Rolling Start';
  const local=['127.0.0.1','localhost'].includes(location.hostname);
  this.el('guide').textContent=local
    ?'The first driver to join chooses the mode and starts each race. Keep the server running on this computer.'
    :'The first driver starts the race. On a phone, turn sideways to race. Drag on the left to steer and use the pedals on the right.';
  if(local){
   const code=this.el<HTMLImageElement>('phone-code');
   code.onload=()=>this.el('phone').hidden=false;
   code.onerror=()=>this.el('guide').textContent='Connect this computer to Wi-Fi or Ethernet and restart the LAN host to invite other drivers.';
   code.src='join-0.svg';
  }
  this.el<HTMLDetailsElement>('links').open=local&&innerHeight>540;
  this.el('next').onclick=()=>{
   this.inviteIndex=(this.inviteIndex+1)%this.state!.urls.length;
   this.showInvite();
  };
  this.el('copy').onclick=async()=>{
   const el=this.el('url');
   try{
    await navigator.clipboard.writeText(el.textContent!);
    this.el('copy').textContent='Copied!';
   }catch{
    window.getSelection()?.selectAllChildren(el);
    this.el('copy').textContent='Link selected';
   }
  };
  const course=this.el<HTMLSelectElement>('course'),gear=this.el<HTMLSelectElement>('gear');
  courses.forEach((c,i)=>course.add(new Option(c.name,String(i))));
  this.root.querySelector('form')!.onsubmit=e=>{
   e.preventDefault();this.game.unlock();
   const name=this.el<HTMLInputElement>('name').value;
   gear.value=lastTransmission(name);
   this.send('join',{name,gear:gear.value});
  };
  const mode=this.el<HTMLSelectElement>('mode');
  mode.onchange=()=>this.send('mode',{championship:mode.value==='cup'});
  this.el('table').onclick=()=>{
   this.showingTable=!this.showingTable;this.el('list').scrollTop=0;this.draw(this.state!);
  };
  this.el('victory').onclick=()=>this.celebrate(this.state!);
  this.el('skip').onclick=()=>this.endParade(true);
  this.el('end').onclick=()=>{
   if(confirm('End the championship for everyone and clear the standings?'))this.send('endCup');
  };
  course.onchange=()=>this.send('course',{course:course.selectedIndex,mirror:this.state?.mirror});
  this.el('mirror').onclick=()=>this.send('course',{course:course.selectedIndex,mirror:!this.state?.mirror});
  this.el('ready').onclick=()=>this.send('ready',{ready:!this.state?.drivers[this.index]?.ready,gear:gear.value});
  this.el('start').onclick=()=>this.send('start');
  this.el('controls').onclick=()=>this.game.controls();
  this.el('reset').onclick=()=>this.send(this.state?.phase==='results'&&(!this.state.championship||this.state.completed===5)?'rematch':'reset');
  this.el('change').onclick=()=>this.send('changeCourse');
  this.el('lobby').onclick=()=>this.send('reset');
  this.el('return').onclick=()=>this.pause();
  this.el('retire').onclick=()=>{this.menu=false;this.send('retire')};
  this.el('leave').onclick=()=>this.send('leave');
  window.addEventListener('pagehide',()=>{
   if(this.state)void fetch('sync',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({id:this.state.id,action:'leave'})}).catch(()=>{});
  });
 }
 pause(){
  if(this.state?.phase!=='race'||this.frame?.finished||this.state.drivers[this.index].retired)return;
  this.menu=!this.menu;this.draw(this.state);
 }
 navigate(dx:number,dy:number,confirm:boolean,back:boolean,start:boolean,page:number){
  if(!this.blocked||!(dx||dy||confirm||back||start||page))return;
  if(this.paradeStop){if(confirm||back||start)this.endParade();return}
  if(this.menu&&(back||start)){this.pause();return}
  if(this.state?.phase==='loading')return;
  const focus=(el:HTMLElement)=>{
   el.classList.add('pad-focus');
   el.focus({preventScroll:true});
   el.scrollIntoView({block:'nearest',inline:'nearest'});
  };
  if(back){
   if(this.showingTable&&!this.el('table').hidden)this.el('table').click();
   else if(this.el<HTMLDetailsElement>('links').open){
    this.el<HTMLDetailsElement>('links').open=false;
    if(!this.el('links').hidden)focus(this.el('links').querySelector('summary')!);
   }
   return;
  }
  const list=this.el('list');
  if(page&&list.clientHeight){list.scrollTop+=page*list.clientHeight*.85;return}
  const items=[...this.root.querySelectorAll<HTMLElement>('button:enabled,select:enabled,summary')]
    .filter(el=>el.getClientRects().length);
  if(!items.length)return;
  const entry=!this.state;
  const primary=items.find(el=>el.id==='lan-start'||(this.state?.phase==='results'&&el.id==='lan-reset'))??
   items.find(el=>el.id==='lan-ready'||el.id==='lan-return')??(entry?items[0]:undefined);
  if(start&&primary){primary.click();return}
  const index=items.findIndex(el=>el===document.activeElement);
  const current=items[index]??items[0];
  if(current instanceof HTMLSelectElement&&(dx||confirm)){
   focus(current);
   current.selectedIndex=(current.selectedIndex+(dx||1)+current.length)%current.length;
   current.dispatchEvent(new Event('change',{bubbles:true}));
  }else if(dx||dy){
   const step=dy||dx;
   focus(index<0?items[0]:items[(index+step+items.length)%items.length]);
  }else if(confirm){
   // Never accept a destructive action just because the previous menu closed.
   const target=index<0?primary:current;
   if(target){focus(target);target.click()}
  }
 }
 private send(action:string,data:Record<string,unknown>={}){
  this.pending.push({action,...data,round:this.state?.round});
  if(!this.listening)void this.poll();
 }
 private async poll(){
  this.listening=true;
  const start=performance.now();
  const cmd=this.pending.shift()??{action:'poll',round:this.state?.round};
  const input=this.racing&&!this.frame?.finished&&!document.hidden?this.game.input():{park:true,brakeAmount:1};
  const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),3500);
  try{
   const res=await fetch('sync',{method:'POST',headers:{'Content-Type':'application/json'},signal:abort.signal,
    body:JSON.stringify({...cmd,id:this.state?.id,input})});
   if(!res.ok)throw Error('Host unavailable');
   const s=await res.json() as State&{error?:string;left?:boolean};
   this.lastOk=performance.now();this.warning.hidden=true;
   if(s.error||s.left){
    this.endParade();this.game.stop();this.state=undefined;this.pending=[];this.loaded=-1;this.lastView='';
    this.root.hidden=false;this.el('entry').hidden=false;this.el('room').hidden=this.el('menu').hidden=true;
    this.el('error').textContent=s.error??'';return;
   }
   this.el('error').textContent='';
   const changed=s.phase!==this.state?.phase||s.round!==this.state?.round;
   if(changed){
    if(s.phase!=='results'){this.finishUntil=0;this.previousFinish=false;this.resultsShown=false}
    this.endParade();this.showingTable=s.phase==='results'&&s.championship;
    this.el('list').scrollTop=0;this.root.scrollTop=0;
   }
   const me=s.drivers[s.index];
   if(s.phase==='lobby'&&(changed||s.course!==this.state?.course))
    this.game.prepareMusic(this.courses[s.course].id);
   if(me.ready&&!this.state?.drivers[this.state.index]?.ready)rememberTransmission(me);
   this.previous=this.state?.race;this.state=s;this.received=this.lastOk;
   if(s.race)this.lastImpact=Math.max(this.lastImpact,s.race.impact);
   if(s.phase==='lobby'&&this.loaded!==-1){this.game.stop();this.loaded=-1;this.menu=false}
   if(s.phase==='loading'&&this.loaded!==s.round){
    this.game.load(s);this.loaded=s.round;this.menu=false;
   }
   if(s.phase==='loading'&&!s.drivers[s.index].loaded)this.send('loaded');
   if(s.race?.finished&&!this.finishUntil){
    this.finishUntil=performance.now()+1800;
    this.game.finish();
   }
   if(s.phase==='results'&&performance.now()<this.finishUntil){
    this.root.hidden=true;this.lastView='';return;
   }
   this.draw(s);
   if(!this.resultsShown&&s.phase==='results'){
    this.resultsShown=true;
    this.game.results();
    if(s.championship&&s.completed<this.courses.length)this.game.prepareMusic(this.courses[s.completed].id);
    if(s.completed===5)this.celebrate(s);
    if(!this.paradeStop)this.game.music();
   }
  }catch(e){
   if(!this.state)this.el('error').textContent='Cannot reach the host. Check Wi-Fi and try again.';
   else if(performance.now()-this.lastOk>1000)this.warning.hidden=false;
   console.warn('LAN sync',e);
  }finally{
   clearTimeout(timeout);
   if(this.state||this.pending.length){
    const interval=this.pending.length?0:this.state?.phase==='race'?1000/40:this.state?.phase==='loading'?100:300;
    setTimeout(()=>void this.poll(),Math.max(0,interval-(performance.now()-start)));
   }else this.listening=false;
  }
 }
 private draw(s:State){
  const me=s.drivers[s.index],frame=s.race,room=s.phase==='lobby',loading=s.phase==='loading';
  const driving=s.phase==='race'&&!me.retired;
  if(!driving)this.menu=false;
  // No further render frames update the local motor while waiting or paused.
  if(this.root.hidden&&(!driving||this.menu))this.game.silenceDriver();
  this.root.hidden=driving&&!this.menu;
  if(this.root.hidden){this.lastView='';return}
  this.el('entry').hidden=true;this.el('menu').hidden=!this.menu;this.el('room').hidden=this.menu;
  if(this.menu)return;
  const results=s.phase==='results',series=s.championship,locked=series&&s.completed>0;
  const final=results&&s.completed===5;
  const table=this.showingTable&&s.table?.length?s.table:undefined;
  const key=JSON.stringify([s.phase,s.round,series,s.completed,!!table,s.drivers,s.host,s.course,s.mirror,frame?.order,frame?.times]);
  if(key===this.lastView)return;
  this.lastView=key;
  const summary=this.el('summary');
  summary.hidden=!results;
  if(results&&frame)showWinners(summary,s.drivers.map(d=>({...d,name:playerID(d)+' '+d.name})),frame.order,
    j=>frame.times[frame.order.indexOf(j)],table?.map(r=>({...r,name:r.human?playerID(r)+' '+r.name:r.name})),final);
  this.el('setup').hidden=!room;
  this.el('links').hidden=!room||!s.host||locked;
  const mode=this.el<HTMLSelectElement>('mode');
  mode.value=series?'cup':'single';mode.disabled=!s.host||locked;
  this.el('series').hidden=!series;
  this.el('series').textContent=this.raceLabel+' · '+this.courses[s.course].name+(s.mirror?' · Mirror':'');
  this.el('table').hidden=!s.table?.length;
  this.el('table').textContent=table?(room?'Starting grid':'Race results'):'Standings';
  this.el('end').hidden=!room||!locked||!s.host;
  this.el('victory').hidden=!final||!s.table?.some(p=>p.human&&p.total>0);
  if(room&&s.host&&!this.el('url').textContent)this.showInvite();
  if(room&&this.shownCourse!==s.course){
   const c=this.courses[s.course];
   this.el('course-mark').innerHTML=scopedMark(c.id,c.name,'lobby');
   this.shownCourse=s.course;
  }
  this.el<HTMLSelectElement>('course').selectedIndex=s.course;
  this.el<HTMLSelectElement>('course').disabled=!s.host||!room||series;
  this.el<HTMLButtonElement>('mirror').disabled=!s.host||!room||locked;
  this.el('mirror').textContent=s.mirror?'Mirror on':'Mirror off';
  const gear=this.el<HTMLSelectElement>('gear');gear.disabled=!room||me.ready;
  if(me.ready)gear.value=me.gear;
  const ready=s.drivers.filter(d=>d.ready).length;
  const canStart=(s.drivers.length>=2||locked)&&ready===s.drivers.length;
  this.el('count').textContent=room?ready+'/'+s.drivers.length+' ready · '+(40-s.drivers.length)+' CPU':table?'Round / Total':'';
  this.el('head').textContent=table?(final?'Final standings':'Standings'):room?'Starting grid':
   loading?'Loading grid…':results?'Race results':me.retired?'Retired':'Finish • '+formatOrdinal(this.rank);
  const list=this.el('list');list.classList.toggle('cup',!!table);list.replaceChildren();
  const row=(cells:string[],mine:boolean)=>{
   const div=document.createElement('div');if(mine)div.className='me';
   cells.forEach((text,i)=>div.append(Object.assign(document.createElement(i?'span':'b'),{textContent:text})));
   list.append(div);return div;
  };
  const highlight=(div:HTMLElement,paint:number)=>{
   div.classList.add('human');div.style.setProperty('--paint',accents[paint]);
  };
  if(table){
   table.forEach((r,i)=>{
    const div=row([String(i+1),(r.human?playerID(r)+' · ':'')+r.name+' #'+r.number,
     r.place===41?'DNF':'+'+r.earned,r.total+' pts'],r.paint===me.paint);
    if(r.human)highlight(div,r.paint);
   });
  }else if(frame){
   frame.order.forEach((j,i)=>{
    const d=s.drivers[j],time=frame.times[i];
    if(!d&&i>=3&&s.phase!=='results')return;
    const div=row([String(i+1),d?playerID(d)+' · '+d.name:'CPU','#'+frame.numbers[j],time!=null?formatTime(time):results&&!d?'Classified':d?.retired||results?'DNF':'Racing'],j===s.index);
    if(d)highlight(div,d.paint);
   });
  }else{
   const grid=[...s.drivers].sort((a,b)=>a.grid-b.grid);
   for(const d of grid){
    const status=loading?(d.loaded?'Loaded':'Loading'):d.ready?'Ready':'Waiting';
    const div=row([formatOrdinal(d.grid).split(' ')[0],d.name+' #'+d.number+(d===me?' · You':'')+(d===s.drivers[0]?' · Host':''),d.gear,status],d===me);
    const badge=document.createElement('em');
    badge.style.setProperty('--paint',accents[d.paint]);
    badge.textContent=playerID(d);
    div.children[1].prepend(badge);
    div.children[3].className=(loading?d.loaded:d.ready)?'ready':'waiting';
   }
  }
  this.el('ready').hidden=!room;this.el('ready').textContent=me.ready?'Not ready':'Ready';
  this.el('ready').classList.toggle('primary',!me.ready);
  this.el('start').classList.toggle('primary',canStart);
  this.el('controls').hidden=!room;
  this.el('start').hidden=!room||!s.host;
  this.el<HTMLButtonElement>('start').disabled=!canStart;
  this.el('reset').hidden=!s.host||room||(series&&!results);
  this.el('reset').textContent=results?(series&&!final?'Next round':'Race again'):'Return to lobby';
  this.el('change').hidden=!results||series||!s.host;
  this.el('lobby').hidden=!results||!s.host||(series&&!final);
  this.el('start').textContent=series?'Start round '+(s.course+1):'Start race';
  const hint=locked&&s.drivers.length===1&&!me.ready?'You can finish the series with 39 CPUs. Press Ready to continue.':
   s.drivers.length===1&&!locked?'Invite another driver to race. You need at least two players.':
   canStart?(s.host?'Everyone is ready. Start the race!':'Everyone is ready. Waiting for '+s.drivers[0].name+' to start.'):
   me.ready?'Waiting for '+s.drivers.filter(d=>!d.ready).map(d=>d.name).join(', ')+'.':
   series?(locked?'Previous finish sets your position behind the CPUs. Choose transmission and press Ready.':'Five courses, one points table. Humans start behind the CPUs. Choose transmission and press Ready.'):
   s.host?'Choose a course and transmission, then press Ready.':'Choose your transmission and press Ready. '+s.drivers[0].name+' starts the race.';
  const rank=s.table?.findIndex(r=>r.paint===me.paint)??-1;
  const score=rank>=0&&s.table?'You · '+formatOrdinal(rank+1)+' · '+s.table[rank].total+' pts. ':'';
  const next=final&&s.table?'Overall champion · '+s.table[0].name+' #'+s.table[0].number:
   results&&series?'Next · '+this.courses[s.completed].name+(s.host?'':' · Waiting for the host'):'';
  this.el('info').textContent=room?(table?score:'')+hint:
   loading?'Waiting for every driver to load the course.':results?(series?score+next:(s.host?'Race again keeps this course. Guests confirm with Ready.':'Waiting for the host to choose the next race.')):'Waiting for the other drivers to finish.';

 }
 apply(player:PlayerCarPhysics,cars:AICar[],track:SpeedwayTrack){
  const f=this.frame!,old=this.previous;
  const span=old?f.time-old.time:0;
  const alpha=span>0&&span<.2?Math.min(1,(performance.now()-this.received)/(span*1000)):1;
  this.markers.sync(this.state!.drivers,f.order,f.times);
  Object.assign(player,f.mine);
  for(let j=0;j<40;j++){
   const data=f.cars[j],prev=old?.cars[j]??data;
   const car=j===this.index?player:cars[(j||this.index)-1];
   car.totalDistance=prev[0]+(data[0]-prev[0])*alpha;
   car.s=track.wrapS(car.totalDistance);
   car.lateral=prev[1]+(data[1]-prev[1])*alpha;
   car.speed=data[3];
   const crash=data[5];
   if(crash)[car.crash.time,car.crash.duration,car.crash.side,car.crash.pitch]=crash;
   else car.crash.reset();
   if(car!==player){
    const rival=car as AICar,delta=data[2]-prev[2];
    rival.slip=prev[2]+Math.atan2(Math.sin(delta),Math.cos(delta))*alpha;
    rival.visual.brakeLights.color.setHex(data[4]?0xff3425:0x881111);
   }
  }
  player.syncTransform(track);
 }
}
