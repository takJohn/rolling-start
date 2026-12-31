import {startScroll,stopScroll,HOLD_DELAY,HOLD_INTERVAL} from './menuRepeat';
import {recordKey} from './attack';
import {actionKey,backLabel} from './buttons';
import {formatTime} from './hud';
import {scopedMark,paints} from './courseMarks';
import type {RacePad} from './pad';
import {layout} from './keyboard';
import './scores.css';

type Row={name:string,time:number};
type EventInfo={id:string,name:string,mirror:boolean,gear:string,attack:boolean};
const tables=new Map<string,Row[]>();
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

export class Scores{
  private panel=document.createElement('dialog');
  private initials='AAA';
  private letters=[0,0,0];
  private cursor=0;
  private save?:()=>void;
  private done:(title:boolean)=>void=()=>{};
  private board=()=>{};
  private slots:HTMLButtonElement[]=[];
  private armed=false;
  private gasReady=false;
  private brakeReady=false;
  private turn=0;
  private hold?:{source:string,dir:number,next:number};
  private repeatAt=0;
  private heldSince=0;
  get open(){return this.panel.open}
  private get(selector:string){return this.panel.querySelector<HTMLElement>(selector)!}
  constructor(private sound:(ok:boolean)=>void,private warnSave?:(record:string)=>void){
    try{
      const name=localStorage.getItem('rollingstart.initials');
      if(name && /^[A-Z0-9]{3}$/.test(name))this.initials=name;
    }catch{ /* Session only */ }
    this.panel.id='scores';
    this.panel.setAttribute('aria-labelledby','score-heading');
    this.panel.innerHTML=`
      <div class="score-screen">
        <header><b></b><span></span><button class="record-back menu-back">${backLabel()}</button></header>
        <section class="score-event">
          <div class="score-logo"></div><div class="record-filters"></div>
          <div class="score-result"><strong></strong><div><small></small><time></time></div></div>
        </section>
        <section class="score-main">
          <h2 id="score-heading"></h2>
          <div class="score-reels" aria-label="Initials"></div>
          <ol aria-label="Local top five"></ol><div class="record-empty"></div>
          <div class="score-actions"><button class="score-skip">${actionKey('back')} Skip</button>
            <button class="score-ok">${actionKey('confirm')}<kbd class="pedal">Gas</kbd> <span class="save-label"></span></button></div>
          <div class="score-choices" role="group" aria-label="After the race">
            <button id="btn-restart">Race Again</button>
            <button id="btn-finish-title">Return to Title</button>
          </div>
        </section>
        <footer></footer>
      </div>`;
    for(let i=0;i<3;i++){
      const slot=document.createElement('button');
      slot.innerHTML='<i>▲</i><b></b><i>▼</i>';
      slot.onpointerdown=e=>{
        if(!this.save||!e.isPrimary||e.button!==0)return;
        slot.setPointerCapture(e.pointerId);
        this.guide('keyboard');
        this.cursor=i;
        const box=slot.getBoundingClientRect();
        this.startHold('pointer'+e.pointerId,e.clientY>box.top+box.height/2?1:-1);
      };
      slot.onpointerup=slot.onpointercancel=slot.onlostpointercapture=e=>this.releaseHold('pointer'+e.pointerId);
      // Keyboard and assistive clicks have no preceding pointer action.
      slot.onclick=e=>{
        if(e.detail||!this.save)return;
        this.hold=undefined;this.cursor=i;this.input(0,-1,false);
      };
      this.slots.push(slot);
      this.get('.score-reels').append(slot);
    }
    this.get('.score-skip').onclick=()=>this.skip();
    this.get('#btn-restart').onclick=()=>this.finish(false);
    this.get('#btn-finish-title').onclick=()=>this.finish(true);
    this.get('.score-ok').onclick=()=>this.input(0,0,true);
    this.get('.record-back').onclick=()=>this.skip();
    this.panel.oncancel=e=>{e.preventDefault();this.skip()};
    this.panel.onkeydown=e=>{
      if(e.metaKey||e.ctrlKey||e.altKey||e.key==='Escape'||e.key==='Tab')return;
      if(this.browsing){
        e.stopPropagation();
        e.preventDefault();
        const ok=e.key==='Enter'||e.key===' ';
        const y=+(e.key==='ArrowDown')-+(e.key==='ArrowUp');
        if(e.repeat)return;
        const x=+(e.key==='ArrowRight')-+(e.key==='ArrowLeft');
        if(x)startScroll(e.key,x,()=>this.input(x,0,false),true);
        if(y)startScroll(e.key,y,()=>this.input(0,y,false));
        if(ok&&e.target===this.get('.record-back'))return this.skip();
        return this.input(+(e.key==='ArrowRight')-+(e.key==='ArrowLeft'),
          +(e.key==='ArrowDown')-+(e.key==='ArrowUp'),ok,e.key==='Backspace');
      }
      this.guide('keyboard');
      e.stopPropagation();
      e.preventDefault();
      if(e.repeat)return;
      stopScroll();
      if(!this.save){
        if(e.repeat)return;
        const right=e.key==='ArrowRight'||e.code===layout.right;
        const left=e.key==='ArrowLeft'||e.code===layout.left;
        return this.input(+right-+left,0,e.key==='Enter'||e.key===' ');
      }
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        const x=e.key==='ArrowRight'?1:-1;
        startScroll(e.key,x,()=>this.input(x,0,false),true);
        return this.input(x,0,false);
      }
      if(e.key==='ArrowUp'||e.key==='ArrowDown'){
        this.startHold(e.key,e.key==='ArrowUp'?-1:1);
        return;
      }
      if(/^[a-z0-9]$/i.test(e.key)){
        this.hold=undefined;
        this.letters[this.cursor]=alphabet.indexOf(e.key.toUpperCase());
        this.cursor=Math.min(2,this.cursor+1);
        this.sound(true);this.draw();return;
      }
      if(e.key==='Backspace')return this.back();
      const ok=e.key==='Enter'||e.key===' ';
      if(ok&&e.target===this.get('.score-skip'))return this.skip();
      this.input(+(e.key==='ArrowRight')-+(e.key==='ArrowLeft'),
        +(e.key==='ArrowDown')-+(e.key==='ArrowUp'),ok);
    };
    this.panel.onkeyup=e=>this.releaseHold(e.key);
    document.body.append(this.panel);
  }
  private skip(){
    stopScroll();
    if(this.browsing)return this.browsing(0,0,false,true);
    if(!this.save)return;
    this.sound(true);
    this.save=undefined;
    this.get('.score-result strong').textContent='';
    this.board();
  }
  private finish(title:boolean){
    this.panel.close();
    this.done(title);
  }
  private back(){
    stopScroll();
    this.hold=undefined;
    this.cursor=Math.max(0,this.cursor-1);
    this.sound(false);this.draw();
  }
  private guide(kind:string){
    if(this.panel.dataset.controls===kind)return;
    this.panel.dataset.controls=kind;
    const wheel=kind==='wheel';
    this.get('footer').textContent=this.save?
      wheel?'Steer  ◀ ▶  Letter     •     Brake  Back':
      kind==='pad'?'Hold ▲ ▼  Scroll     •     ◀ ▶  Position':
      'Type or hold ▲ ▼     •     ◀ ▶  Position':
      wheel?'Steer  ◀ ▶  Choose     •     Gas  Select':
      kind==='pad'?'Local top five     •     ◀ ▶  Choose     •     Confirm  Select':
      'Local top five     •     ◀ ▶  Choose     •     Enter  Select';
  }
  private startHold(source:string,dir:number,now=performance.now()){
    stopScroll();
    this.input(0,dir,false);
    this.hold={source,dir,next:now+HOLD_DELAY};
  }
  private releaseHold(source:string){
    if(this.hold?.source===source)this.hold=undefined;
  }
  repeatLetter(now:number){
    const h=this.hold;
    if(!h||!this.save||now<h.next)return;
    h.next=now+HOLD_INTERVAL;
    this.input(0,h.dir,false);
  }
  resetControls(){
    stopScroll();
    this.hold=undefined;
    this.armed=this.gasReady=this.brakeReady=false;
    this.turn=0;
  }
  poll(pad:RacePad,device:Gamepad,now:number){
    const confirm=pad.pressed(0)||pad.pressed(9);
    if(this.browsing){
      const y=+pad.pressed(13)-+pad.pressed(12);
      const x=+pad.pressed(15)-+pad.pressed(14);
      if(confirm||pad.pressed(1))stopScroll();
      else if(x)startScroll('pad',x,()=>this.input(x,0,false),true);
      else if(y)startScroll('pad',y,()=>this.input(0,y,false));
      return this.browsing(x,y,confirm,pad.pressed(1));
    }
    const wheel=/wheel|driving force|g(25|27|29|920|923)|thrustmaster|fanatec|moza|simagic|t150|t300/i.test(device.id);
    const axis=device.axes[0]??0;
    const gas=this.gasReady&&pad.gas>.55;
    const brake=this.brakeReady&&pad.brake>.55;
    if(pad.gas<.2)this.gasReady=true;
    if(pad.brake<.2)this.brakeReady=true;
    if(gas)this.gasReady=false;
    if(brake)this.brakeReady=false;
    if(gas||brake||((wheel||pad.fallback)&&Math.abs(axis)>.18))this.guide('wheel');
    else if(this.panel.dataset.controls==='auto')this.guide(wheel?'wheel':'pad');
    if(pad.pressed(1))return this.skip();
    if(!this.save){
      if(Math.abs(axis)<.1)this.armed=true;
      const steering=wheel||pad.fallback||this.panel.dataset.controls==='wheel';
      if(confirm||gas)this.input(0,0,true);
      else if(steering&&Math.abs(axis)>=.1){
        if(this.armed&&Math.abs(axis)>.18)this.input(Math.sign(axis),0,false);
      }else this.input(+pad.pressed(15)-+pad.pressed(14),0,false);
      return;
    }
    // Require a centred wheel after the finish and after each accepted letter.
    if(Math.abs(axis)<.10){this.armed=true;this.turn=0}
    if(brake||gas||confirm){
      this.turn=0;this.armed=false;
      if(brake)return this.back();
      return this.input(0,0,true);
    }
    const steering=wheel||pad.fallback||this.panel.dataset.controls==='wheel';
    if(steering&&!this.armed&&Math.abs(axis)>=.10)return;
    if(steering&&this.armed&&Math.abs(axis)>.18){
      const dir=Math.sign(axis);
      if(this.turn!==dir){
        this.turn=dir;this.heldSince=now;this.repeatAt=now+420;
      }else if(now<this.repeatAt)return;
      else this.repeatAt=now+(now-this.heldSince>1200?85:155);
      this.hold=undefined;
      return this.input(0,-dir,false);
    }
    // Raw wheel pedal axes can look like a vertical stick. Use only real
    // D-pad buttons on those devices, never an unmapped pedal as a direction.
    const x=wheel&&Math.abs(axis)>=.1?0:+pad.pressed(15)-+pad.pressed(14);
    const y=wheel?0:+pad.pressed(13)-+pad.pressed(12);
    if(this.hold?.source==='pad' && (wheel||+pad.held(13)-+pad.held(12)!==this.hold.dir))this.releaseHold('pad');
    if(x||y)this.guide('pad');
    if(x){
      startScroll('pad',x,()=>this.input(x,0,false),true);
      this.input(x,0,false);
    }
    else if(y)this.startHold('pad',y,now);
  }
  input(x:number,y:number,ok:boolean,back=false){
    if(ok||back)stopScroll();
    if(this.browsing)return this.browsing(x,y,ok,back);
    if(back)return this.skip();
    if(!this.save){
      if(ok)this.finish(document.activeElement===this.get('#btn-finish-title'));
      else if(x){
        const target=this.get(x<0?'#btn-restart':'#btn-finish-title');
        if(document.activeElement!==target){
          this.sound(false);
          target.focus({preventScroll:true});
        }
      }
      return;
    }
    if(!ok&&!x&&!y)return;
    if(ok||x)this.hold=undefined;
    if(ok){
      this.sound(true);
      if(this.cursor<2){this.cursor++;this.draw();return}
      const save=this.save;this.save=undefined;save();
      return;
    }
    this.sound(false);
    this.cursor=(this.cursor+x+3)%3;
    this.letters[this.cursor]=(this.letters[this.cursor]-y+alphabet.length)%alphabet.length;
    this.draw();
  }
  private draw(){
    this.slots.forEach((b,i)=>{
      const letter=alphabet[this.letters[i]];
      b.querySelector('b')!.textContent=letter;
      b.setAttribute('aria-label','Initial '+(i+1)+', '+letter);
      b.setAttribute('aria-pressed',String(this.cursor===i));
    });
    this.get('.save-label').textContent=this.cursor<2?'Next letter':'Save initials';
  }
  private read(key:string){
    let rows=tables.get(key)??[];
    try{
      const old=JSON.parse(localStorage.getItem(key)||'null');
      if(Array.isArray(old)&&!tables.has(key))rows=old.filter(r=>typeof r?.name==='string'&&/^[A-Z0-9]{3}$/.test(r.name)&&Number.isFinite(r.time)&&r.time>0).sort((a,b)=>a.time-b.time).slice(0,5);
    }catch{}
    return rows;
  }
  bestTime(key:string){
    return this.read(key)[0]?.time ?? Infinity;
  }
  private theme(event:EventInfo){
    const [accent,mid,ink]=paints[event.id];
    this.panel.style.setProperty('--accent',accent);
    this.panel.style.setProperty('--mid',mid);
    this.panel.style.setProperty('--deep',ink);
    this.get('header b').textContent=event.attack?'Time Attack':'Arcade Race';
    this.get('header span').textContent=(event.mirror?'Mirror':'Standard')+'  /  '+(event.gear==='AT'?'Automatic':'Manual');
    const logo=this.get('.score-logo');
    if(logo.dataset.course!==event.id){
      logo.dataset.course=event.id;
      logo.innerHTML=scopedMark(event.id,event.name,'score');
    }
  }
  private renderRows(rows:Row[],row?:Row){
    this.get('ol').replaceChildren(...Array.from({length:5},(_,i)=>{
      const li=document.createElement('li');
      const r=rows[i];
      li.innerHTML='<em>0'+(i+1)+'</em><b></b><time></time>';
      li.querySelector('b')!.textContent=r?.name??'–––';
      li.querySelector('time')!.textContent=r?formatTime(r.time):'–:––.––';
      if(r&&r===row){li.className='new-time';li.setAttribute('aria-current','true')}
      return li;
    }));
  }
  private browsing?: (x:number,y:number,ok:boolean,back:boolean)=>void;
  browse(courses:readonly {id:string,name:string}[],stage:number,mirror:boolean,gear:string){
    this.resetControls();
    this.get('ol').setAttribute('aria-live','polite');
    this.panel.dataset.view='records';
    this.panel.dataset.controls='auto';
    const filters=this.get('.record-filters');
    let selected=0, attack=false;
    const draw=()=>{
      const {id,name}=courses[stage];
      this.theme({id,name,mirror,gear,attack});
      this.get('header b').textContent='Local records';
      this.get('header span').textContent=attack?'Fastest lap':'Race time';
      this.get('h2').textContent='Best times';
      const values=[name,attack?'Time Attack':'Arcade Race',mirror?'Mirror':'Standard',gear==='AT'?'Automatic':'Manual'];
      values.forEach((value,i)=>filters.children[i].querySelector('b')!.textContent=value);
      const rows=this.read(recordKey(id,mirror,gear,attack));
      this.renderRows(rows);
      this.get('ol').setAttribute('aria-label',values.join(', ')+', local top five');
      this.get('.record-empty').textContent=rows.length?'':'No times recorded';
    };
    const focus=()=>{
      (filters.children[selected] as HTMLElement).focus({preventScroll:true});
    };
    this.browsing=(x,y,ok,back)=>{
      if(back){
        stopScroll();
        this.browsing=undefined;
        this.sound(true);
        this.panel.close();
        return;
      }
      if(!x&&!y&&!ok)return;
      this.sound(ok);
      if(y)selected=(selected+y+4)%4;
      else{
        if(selected===0)stage=(stage+(x||1)+courses.length)%courses.length;
        if(selected===1)attack=!attack;
        if(selected===2)mirror=!mirror;
        if(selected===3)gear=gear==='AT'?'MT':'AT';
        draw();
      }
      focus();
    };
    filters.replaceChildren(...['Course','Mode','Layout','Gearbox'].map((label,i)=>{
      const button=document.createElement('button');
      button.innerHTML='<small>'+label+'</small><i aria-hidden="true">◀</i><b></b><i aria-hidden="true">▶</i>';
      button.onfocus=()=>{selected=i};
      button.onclick=e=>{
        selected=i;
        const rect=button.getBoundingClientRect();
        this.input(e.detail&&e.clientX<rect.left+rect.width*.45?-1:1,0,false);
      };
      return button;
    }));
    this.get('footer').textContent='▲ ▼  Select     •     ◀ ▶  Change';
    draw();
    this.panel.showModal();
    focus();
  }
  show(key:string,event:EventInfo,time:number,done:(title:boolean)=>void,entry:(active:boolean)=>void){
    this.get('ol').removeAttribute('aria-live');
    this.get('ol').setAttribute('aria-label','Local top five');
    this.done=done;
    this.resetControls();
    this.cursor=0;this.letters=Array.from(this.initials,c=>alphabet.indexOf(c));
    let rows=this.read(key);
    const row={name:'',time};
    const rank=rows.filter(r=>r.time<=time).length+1;
    const qualifies=Number.isFinite(time)&&time>0&&rank<=5;
    this.theme(event);
    this.get('.score-result strong').textContent=qualifies?'#'+rank:'';
    this.get('.score-result small').textContent=event.attack?'Best lap':'Race time';
    this.get('time').textContent=Number.isFinite(time)?formatTime(time):'–:––.––';
    this.get('#btn-restart').textContent=event.attack?'Retry':'Race Again';
    this.board=()=>{
      this.resetControls();
      entry(false);
      this.panel.dataset.view='board';
      this.get('h2').textContent='Best times';
      this.renderRows(rows,row);
      const kind=this.panel.dataset.controls??'keyboard';
      this.panel.dataset.controls='';this.guide(kind);
      if(this.open)this.get('#btn-restart').focus({preventScroll:true});
    };
    this.save=qualifies?()=>{
      row.name=this.letters.map(n=>alphabet[n]).join('');
      rows=[...rows.slice(0,rank-1),row,...rows.slice(rank-1)].slice(0,5);
      tables.set(key,rows);
      try{localStorage.setItem(key,JSON.stringify(rows))}catch{this.warnSave?.('Leaderboard entry')}
      this.initials=row.name;
      try{localStorage.setItem('rollingstart.initials',this.initials)}catch{ /* Session only */ }
      this.board();
    }:undefined;
    this.panel.dataset.controls='';
    if(qualifies){
      this.panel.dataset.view='entry';
      this.get('h2').textContent='Enter your name';
      entry(true);
      this.guide('keyboard');this.draw();
    }else this.board();
    this.panel.dataset.controls='auto';
    this.panel.showModal();
    this.get(qualifies?'.score-ok':'#btn-restart').focus({preventScroll:true});
  }
}
