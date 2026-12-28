import {showWinners,victoryOrder} from './multiplayerResults';
import {Race,type Driver} from '../lan/race.mjs';
import {LanChampionship,rounds} from '../lan/championship.mjs';
import {RacePad,promptsFor,rawXbox} from './pad';
import {drivingSound} from './drivingSound';
import {layouts,savedLayout,Seat,sameDevice} from './splitInput';
import {SplitView,type SplitWorld} from './splitView';
import {formatTime} from './hud';
import {AI_LIVERIES} from './carMesh';
import {keyLabel,layout} from './keyboard';
import {King} from './king';
import {kingPaint,markerColor} from './lanMarkers';
import type {ArcadeAudio} from './audio';
import type {SpeedwayTrack} from './track';
import './split.css';

type Callbacks={
  courses:SpeedwayTrack['course'][];audio:ArcadeAudio;
  prepare:(course:number,mirror:boolean,king:boolean)=>SplitWorld;
  celebrate:(paints:number[],won:boolean,done:()=>void)=>()=>void;
  stop:()=>void;exit:()=>void;
};
type Page='setup'|'race'|'pause'|'results'|'parade';
const cameras=['Chase','Far','Bumper','Bonnet'];
export class Split {
  private panel=document.createElement('div');
  private seats=[new Seat(),new Seat()];
  private layout=savedLayout();
  private series=false;
  private challenge=false;
  private secondGear:Driver['gear']='AT';
  private joinPads=new Map<number,RacePad>();
  private setOpponent(king:boolean,device?:Gamepad){
    const d=this.drivers[1];
    if(!this.challenge)this.secondGear=d.gear;
    this.challenge=king;
    this.seats[1].device=device;
    Object.assign(d,king?{paint:kingPaint,name:'King',gear:'MT'}:
      {paint:1,name:'P2',gear:this.secondGear});
    this.selection=0;
    this.menu();
  }
  private spare(p:Gamepad){
    const first=this.seats[0].device;
    return !first||!sameDevice(first,p);
  }
  // Poll every spare independently, including the first Start press that
  // makes a second controller visible to the browser.
  private joinRequest(active:boolean){
    let joining:Gamepad|undefined;
    for(const d of this.devices){
      let pad=this.joinPads.get(d.index);
      if(!pad)this.joinPads.set(d.index,pad=new RacePad());
      pad.poll([d],active);
      if(this.spare(d)&&pad.pressed(9))joining??=d;
    }
    return joining;
  }
  private cup=new LanChampionship();
  private keys=new Set<string>();
  private taps=new Set<string>();
  private page:Page='setup';
  get racing(){return this.page==='race'}
  private selection=0;
  private actions:((dir:number)=>void)[]=[];
  private adjustable=new Set<number>();
  private menuPad=new RacePad();
  private devices:Gamepad[]=[];
  private race?:Race;
  private view?:SplitView;
  private acc=0;
  private pendingTick=false;
  private drivers:Driver[]=[0,1].map(paint=>({paint,name:'P'+(paint+1),gear:'AT',grid:40-paint,retired:false,impact:0,lapStart:0,
    input:{left:false,right:false,throttle:false,brake:false,shiftUpPressed:false,shiftDownPressed:false}}));
  private finishHold=0;
  private endDrive?:()=>void;
  private victoryDrive(){
    const top=victoryOrder(this.cup.table),winner=top[0];
    this.page='parade';
    this.panel.hidden=false;
    this.panel.classList.toggle('parade',true);
    this.panel.innerHTML='<article><small></small><h2></h2><button>View standings</button></article>';
    this.panel.querySelector('small')!.textContent='SPLIT SCREEN  /  CHAMPION';
    this.panel.querySelector('h2')!.textContent=winner.name+'   ·   '+winner.total+' PTS';
    const done=()=>{
      if(!this.endDrive)return;
      this.endDrive();this.endDrive=undefined;
      this.panel.classList.toggle('parade',false);
      this.showResults();
    };
    this.panel.querySelector('button')!.onclick=done;
    this.endDrive=this.game.celebrate(top.map(p=>p.paint),winner.paint!==kingPaint,done);
  }
  private showResults(){
    this.open('results');
    void this.game.audio.playFinishMusic('attack');
  }
  private ready=false;
  private manualDevices=false;
  private lastW=0;
  private lastH=0;
  constructor(private game:Callbacks,private course:number,private mirror:boolean){
    this.panel.id='split-menu';
    document.body.append(this.panel);
    this.detect();
    this.seats[0].device=this.devices[0];
    this.setOpponent(true);
  }
  private detect(){
    let devices:Gamepad[]=[];
    try{devices=Array.from(navigator.getGamepads()).filter((p):p is Gamepad=>!!p?.connected&&(p.mapping==='standard'||rawXbox(p)))}catch{}
    const changed=devices.length!==this.devices.length||devices.some((d,i)=>!sameDevice(d,this.devices[i]));
    if(changed)for(const index of this.joinPads.keys())
      if(!devices.some(p=>p.index===index))this.joinPads.delete(index);
    this.devices=devices;
    return changed;
  }
  private changeDevice(i:number,dir:number){
    this.manualDevices=true;
    const seat=this.seats[i],other=this.seats[1-i];
    const choices=[undefined,...this.devices];
    const n=seat.device?choices.findIndex(p=>p&&sameDevice(p,seat.device!)):0;
    const next=n<0?undefined:choices[(n+dir+choices.length)%choices.length];
    if(next&&other.device&&sameDevice(next,other.device))other.device=seat.device&&n>0?seat.device:undefined;
    seat.device=next;
  }
  private disconnected(s:Seat){
    const device=s.device;
    return !!device&&!this.devices.some(d=>sameDevice(d,device));
  }
  private missing(){
    return this.seats.findIndex(s=>this.disconnected(s));
  }
  private get shared(){return !this.challenge&&!this.seats.some(s=>s.device)}
  private menu(){
    const setup=this.page==='setup',paused=this.page==='pause',results=this.page==='results';
    const missing=this.missing(),course=this.game.courses[this.course];
    if(setup||results){
      const next=this.series?(setup?0:this.cup.completed%rounds):this.course;
      this.game.audio.prepareCourseMusic(this.game.courses[next].id);
    }
    this.panel.hidden=false;
    this.panel.classList.toggle('paused',paused);
    this.panel.innerHTML=`<article><small></small><h2></h2>${results?'<div class="mp-podium"></div>':''}<div class="split-rows"></div><nav></nav><p></p></article>`;
    const el=(name:string)=>this.panel.querySelector<HTMLElement>(name)!;
    el('small').textContent=setup?(this.challenge?'LOCAL  /  P1 VS KING #1  +  38 CPU':'LOCAL  /  2 PLAYERS  +  38 CPU'):course.name+(this.series?'   /   ROUND '+(this.cup.completed+(results?0:1))+' OF '+rounds:'');
    el('h2').textContent=setup?'Split Screen':paused?'Paused':this.series?this.cup.completed===rounds?'Final standings':'Championship':'Race results';
    const nav=el('nav');
    this.actions=[];
    this.adjustable.clear();
    const row=(title:string,value:string,action:(d:number)=>void,team=-1,adjustable=true)=>{
      const index=this.actions.push(action)-1;
      const b=document.createElement('button');
      b.textContent=title;
      if(team===kingPaint&&setup)b.className='king-seat';
      if(value&&adjustable)this.adjustable.add(index);
      if(value){
        const v=document.createElement('b');v.textContent=adjustable?'‹  '+value+'  ›':value;b.append(v);
      }
      if(team>=0)b.style.borderLeft='7px solid '+markerColor(team);
      b.onclick=e=>{
        this.selection=index;
        const valueArea=b.querySelector('b')?.getBoundingClientRect();
        this.run(valueArea&&e.detail&&e.clientX<valueArea.left+valueArea.width*.5?-1:1);
      };
      nav.append(b);
    };
    const change=(f:(d:number)=>void)=>(d:number)=>{f(d);this.menu()};
    const exit=()=>{this.view?.close();this.panel.remove();this.game.exit()};
    if(results){
      const race=this.race!,snapshot=race.snapshot(0);
      const order=snapshot.order.filter(j=>j>=2||race.finish.has(j)).concat(snapshot.order.filter(j=>j<2&&!race.finish.has(j)));
      showWinners(el('.mp-podium'),this.drivers,order,j=>race.finish.get(j),this.series?this.cup.table:undefined,this.cup.completed===rounds);
      const rows=this.series?this.cup.table.map(r=>[r.name,r.human?r.paint:-1,r.total+' PTS',r.place===41?'DNF':'+'+r.earned] as const):
        order.map(j=>[j<2?this.drivers[j].name:AI_LIVERIES[j-1-Number(this.challenge)].sponsor,j<2?this.drivers[j].paint:-1,race.finish.has(j)?formatTime(race.finish.get(j)!):j<2?'DNF':'Classified','#'+snapshot.numbers[j]] as const);
      rows.forEach(([name,team,value,note],i)=>{
        const div=document.createElement('div');
        if(team>=0)div.style.color=markerColor(team);
        div.innerHTML='<b>'+(i+1)+'</b><span></span><span>'+note+'</span><b>'+value+'</b>';
        div.querySelector('span')!.textContent=name;
        el('.split-rows').append(div);
      });
      const summary=this.drivers.map((d,i)=>d.name+'  '+(race.finish.has(i)?'#'+(order.indexOf(i)+1)+'  '+formatTime(race.finish.get(i)!):'DNF'));
      el('p').textContent=summary.join('     /     ')+'     •     ← →  Options    ↑ ↓  Standings';
      if(this.series&&this.cup.completed<rounds)row('Next race','',()=>{this.course=this.cup.completed;this.start()});
      else row('Race again','',()=>{this.cup=new LanChampionship();if(this.series)this.course=0;this.start()});
      row(this.series?'Setup':'Change course','',()=>{this.game.stop();this.cup=new LanChampionship();this.open('setup')});
      row('Exit to menu','',exit);
    }else{
      if(setup){
        row('Start race',this.challenge?'Vs King':'P2 ready',()=>{
          if(missing<0){if(this.series)this.course=0;this.start()}
        },-1,false);
        if(this.challenge){
          const spare=this.devices.find(p=>this.spare(p));
          row('King #1','P2 press Start to join',()=>this.setOpponent(false,spare),kingPaint,false);
        }

        row('Event',this.series?'Championship':'Single Race',change(()=>this.series=!this.series));
        if(!this.series)row('Circuit',course.name,change(d=>this.course=(this.course+d+this.game.courses.length)%this.game.courses.length));
        row('Mirror',this.mirror?'On':'Off',change(()=>this.mirror=!this.mirror));
      }else row('Resume','',()=>this.resume());
      row('Layout',this.layout,change(d=>{
        this.layout=layouts[(layouts.indexOf(this.layout)+d+3)%3];
        try{localStorage.setItem('rollingstart.split.layout',this.layout)}catch{}
        this.view?.render(this.layout,this.seats,0);
      }));
      this.seats.forEach((s,i)=>{
        if(this.challenge&&i===1){
          if(paused)row('King camera',cameras[s.camera],change(dir=>{s.camera=(s.camera+dir+4)%4;this.view?.render(this.layout,this.seats,0)}),kingPaint);
          return;
        }
        const d=s.device;
        row('P'+(i+1)+' input',d?(this.disconnected(s)?'Disconnected':'Pad '+(d.index+1)+' · '+({playstation:'PS',xbox:'Xbox',generic:'Gamepad'}[promptsFor(d.id).family])):this.shared?i?'WASD':'Arrows':'Keyboard',
          change(dir=>this.changeDevice(i,dir)),i);
        if(setup)row('P'+(i+1)+' transmission',this.drivers[i].gear==='AT'?'Automatic':'Manual',change(()=>this.drivers[i].gear=this.drivers[i].gear==='AT'?'MT':'AT'),i);
        else row('Camera',cameras[s.camera],change(dir=>{s.camera=(s.camera+dir+4)%4;this.view?.render(this.layout,this.seats,0)}),i);
      });
      if(setup){
        if(!this.challenge)row('P2 leave','Race King instead',()=>this.setOpponent(true),1,false);
      }else row('Restart race','',()=>{if(missing<0)this.start(true)});
      row(setup?'Back':'Exit to menu','',exit);
      const second=this.seats[1].device;
      const leave=second?'P2   '+promptsFor(second.id).back+' to leave':'J to leave';
      el('p').textContent=missing>=0?'P'+(missing+1)+' disconnected. Reconnect or change input.':this.challenge?
        setup?'Player 2, press Start on the second controller.\nDualSense   Options     •     Xbox   Menu     •     Keyboard   J':'Start / Esc  Pause':this.shared?
        'P1   Arrows  ·  , and . to shift  ·  / camera\nP2   WASD  ·  Q and E to shift  ·  C camera':
        [setup?'P1   Start race':'Start / Esc  Pause',this.seats.some(s=>!s.device)?keyLabel(layout.camera)+'  Camera':'',setup?leave:''].filter(Boolean).join('     •     ');
    }
    this.selection=Math.min(this.selection,this.actions.length-1);
    this.highlight();
  }
  private highlight(){
    this.panel.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===this.selection)));
    this.panel.querySelector('button[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
  }
  private run(dir:number){
    this.game.audio.menuChime('select');
    this.actions[this.selection](dir);
  }
  private open(page:Page){
    this.pendingTick=false;
    this.page=page;this.selection=0;this.keys.clear();this.taps.clear();
    if(page==='race'){
      this.panel.hidden=true;this.seats.forEach(s=>s.arm());
    }else this.menu();
  }
  pause(){
    if(this.page!=='race'||this.finishHold>0)return;
    this.keys.clear();this.taps.clear();this.ready=false;
    this.game.audio.setPaused(true);
    this.open('pause');
  }
  private resume(){
    if(this.missing()>=0)return;
    this.game.audio.setPaused(false);this.open('race');
  }
  private navigate(dx:number,dy:number,confirm:boolean,back:boolean){
    if(back){
      if(this.page==='pause')this.resume();
      else if(this.page==='results')this.actions[this.actions.length-2](1);
      else this.actions[this.actions.length-1]!(1);
    }else if(this.page==='results'&&dy){
      this.panel.querySelector('.split-rows')!.scrollBy(0,dy*90);
    }else if(dy||(dx&&this.page==='results')){
      this.selection=(this.selection+(dy||dx)+this.actions.length)%this.actions.length;
      this.game.audio.menuChime('move');this.highlight();
    }else if(confirm||dx){
      if(confirm||this.adjustable.has(this.selection))this.run(dx||1);
    }
  }
  key(code:string,down:boolean,repeat=false){
    if(this.page==='parade'){
      if(down&&!repeat&&['Enter','Escape','Space'].includes(code))this.panel.querySelector('button')!.click();
      return;
    }
    if(!down){this.keys.delete(code);return}
    if(this.page==='race'){
      if(!repeat&&code==='Escape')return this.pause();
      this.keys.add(code);if(!repeat)this.taps.add(code);
    }else if(!repeat){
      if(this.page==='setup'&&code==='KeyJ'){
        this.game.audio.menuChime('select');
        return this.setOpponent(!this.challenge);
      }
      this.navigate(+(code==='ArrowRight')-+(code==='ArrowLeft'),+(code==='ArrowDown')-+(code==='ArrowUp'),
        ['Enter','Space','NumpadEnter'].includes(code),code==='Escape');
    }
  }
  private start(restart=false){
    this.finishHold=0;
    this.view?.close();
    this.game.audio.setPaused(false);
    this.game.stop();
    if(!restart){
      if(this.series&&this.cup.completed)this.cup.grid(this.drivers);
      else{
        this.drivers[0].grid=Math.random()<.5?39:40;
        this.drivers[1].grid=79-this.drivers[0].grid;
      }
    }
    const world=this.game.prepare(this.course,this.mirror,this.challenge);
    this.race=new Race(this.drivers,this.course,this.mirror,this.challenge?{track:world.track,pack:world.pack,king:new King(world.track)}:world);
    this.view=new SplitView(world,this.race);
    this.seats.forEach(s=>s.reset());
    this.acc=0;this.open('race');
    this.game.audio.startBGM(world.track.course.id,world.track.direction);
    this.view.render(this.layout,this.seats,0);
    if(this.missing()>=0)this.pause();
  }
  frame(dt:number){
    const changed=this.detect(),focused=!document.hidden&&document.hasFocus();
    if(changed&&!this.manualDevices&&this.page==='setup'&&!this.seats[0].device&&this.challenge)
      this.seats[0].device=this.devices[0];
    const active=focused&&this.ready;
    this.ready=focused;
    // An unclaimed pad must never confirm a menu item while joining.
    this.menuPad.poll(this.page==='setup'&&this.missing()<0?[]:this.devices,active);
    for(const seat of this.seats)seat.poll(this.devices,active);
    if(this.page==='parade'){
      if(active&&[this.menuPad,...this.seats.map(s=>s.pad)].some(p=>!p.deviceChanged&&[0,1,9].some(k=>p.pressed(k))))this.panel.querySelector('button')!.click();
      return;
    }
    if(this.page==='setup'){
      const joining=this.joinRequest(active);
      if(this.challenge&&joining){
        this.game.audio.menuChime('select');
        return this.setOpponent(false,joining);
      }
      if(!this.challenge&&(this.disconnected(this.seats[1])||(!this.seats[1].pad.deviceChanged&&this.seats[1].pad.pressed(1)))){
        this.game.audio.menuChime('select');
        return this.setOpponent(true);
      }
    }
    if(this.page==='race'&&this.race?.done&&this.finishHold>0){
      this.finishHold-=dt;
      if(this.finishHold<=0)this.complete();
      return;
    }
    // The other driver can still be steering when a device disappears.
    if(this.page==='race'&&this.missing()>=0)return this.pause();
    if(this.page!=='race'){
      if(changed)this.menu();
      if(this.page==='pause'&&(innerWidth!==this.lastW||innerHeight!==this.lastH))this.view?.render(this.layout,this.seats,0);
      this.lastW=innerWidth;this.lastH=innerHeight;
      const p=[this.menuPad,...this.seats.map(s=>s.pad)].find(p=>!p.deviceChanged&&[0,1,9,12,13,14,15].some(k=>p.pressed(k)));
      if(this.page==='setup'&&active&&!changed){
        if(this.seats[0].pad.pressed(9)){this.selection=0;return this.run(1)}
        if(this.seats[1].pad.pressed(9))return;
      }
      if(active&&!changed&&p)this.navigate(+p.pressed(15)-+p.pressed(14),+p.pressed(13)-+p.pressed(12),p.pressed(0)||p.pressed(9),p.pressed(1));
      return;
    }
    if(!focused||this.seats.some(s=>s.pad.pressed(9)))return this.pause();
    const race=this.race!,audio=this.game.audio;
    this.acc+=dt;
    this.seats.forEach((s,i)=>{
      if(this.challenge&&i===1)return;
      const old=race.drivers[i].input;
      const next=s.read(this.keys,this.taps,this.shared,i,this.drivers[i].gear==='MT',race.players[i]);
      // A 144 or 240 Hz display can poll twice before the next physics tick.
      if(this.pendingTick){
        next.shiftUpPressed ||= old.shiftUpPressed;
        next.shiftDownPressed ||= old.shiftDownPressed;
        if(next.selectedGear===undefined||old.selectedGear===-1&&next.selectedGear===0)next.selectedGear=old.selectedGear;
      }
      race.drivers[i].input=next;
    });
    this.taps.clear();
    this.pendingTick=this.acc<1/120;
    const before=race.time,first=race.finish.has(0)||race.finish.has(1);
    while(this.acc>=1/120&&!race.done){race.tick();this.acc-=1/120}
    if(Math.floor(before)!==Math.floor(race.time)&&race.time<=.1&&race.time>=-3){
      audio.playBeep(race.time>=0);
      audio.announce(race.time>=0?'countGo':'count'+Math.ceil(-race.time));
    }
    race.players.forEach((p,i)=>{
      const {input,impact}=race.drivers[i];
      const active=!race.finish.has(i);
      drivingSound(audio,p,race.track,input.gasAmount??+!!input.throttle,
        input.brakeAmount??+!!input.brake,i,active);
      if(active&&impact>.1)audio.playCollision(impact,'contact',0,i);
    });
    this.view!.render(this.layout,this.seats,dt);
    this.drivers.forEach(d=>d.impact=0);
    const finished=race.finish.has(0)||race.finish.has(1);
    if(finished&&!first)audio.playFinish(false);
    if(race.done){
      if(race.finish.has(0)&&race.finish.has(1))this.finishHold=1.6;
      else this.complete();
    }
  }
  private complete(){
    this.game.stop();this.view!.close();this.view=undefined;
    if(this.series){
      this.cup.score(this.race!);
      if(this.cup.completed===rounds&&this.cup.table.some(r=>r.human&&r.total>0))return this.victoryDrive();
    }
    this.showResults();
  }
}
