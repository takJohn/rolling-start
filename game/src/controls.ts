import {shifting,changeShifting,shiftHelp} from './shifter';
import type {Wheel} from './wheel';
import {startScroll,stopScroll} from './menuRepeat';
import { setButton } from './buttons';
import { layout, keyActions, type KeyAction, keyLabel, useLayout, bindKey, resetKeyboard } from './keyboard';
import { RacePad, PadSetup, TriggerSetup, steps, type PadPrompts } from './pad';
import { touchLevel, cycleTouchLevel, resetTouchLevel } from './touch';

function controller(keys: PadPrompts, look?: RacePad['lookStick']) {
  const xbox = keys.family === 'xbox';
  const ps = keys.family === 'playstation';
  const art = `<svg class="controller-art" viewBox="0 0 300 145" role="img" aria-label="Twin stick controller">
  <g fill="#183664" stroke="#86cbff" stroke-width="2">
    <path d="M49 23L56 8Q75 0 94 10L98 20M202 20L206 10Q225 0 244 8L251 23"/>
    <path fill="#e5f1ff" d="M47 21Q70 11 103 19H197Q230 11 253 21C275 28 293 129 270 136Q253 145 221 102L202 91H98L79 102Q47 145 30 136C7 129 25 28 47 21Z"/>
    <path fill="#091b3e" d="M80 22L101 65Q148 75 199 65L220 22L210 82Q212 105 188 103H112Q88 105 90 82Z"/>
    ${ps ? '<path d="M97 23H203L193 58H107Z"/>' : ''}
    <circle cx="${xbox ? 64 : 111}" cy="${xbox ? 55 : 86}" r="15"/><circle cx="189" cy="86" r="15"/>
    <path transform="translate(${xbox ? '47 31' : '0 0'})" fill="#0d2855" stroke="${xbox ? '#86cbff' : 'none'}" d="M58 36h12v13h13v12H70v13H58V61H45V49H58Z"/>
    <g fill="#081934" stroke="none"><circle cx="236" cy="37" r="9"/><circle cx="236" cy="73" r="9"/><circle cx="218" cy="55" r="9"/><circle cx="254" cy="55" r="9"/></g>
    ${ps ? `<path d="M236 32l5 9h-10Z" stroke="white"/><path d="M232 69l8 8m0-8-8 8" stroke="white"/>
    <circle cx="254" cy="55" r="4" stroke="white"/><rect x="214" y="51" width="8" height="8" stroke="white"/>` : xbox ? `
    <g text-anchor="middle" stroke="none" font-size="14" font-weight="bold">
      <text x="236" y="42" fill="white">Y</text><text x="236" y="78" fill="white">A</text>
      <text x="218" y="60" fill="white">X</text><text x="254" y="60" fill="white">B</text>
    </g>` : ''}
    <path d="M87 28v9m126-9v9" stroke="#16234a" stroke-width="4" stroke-linecap="round"/>
  </g></svg>`;
  if(!look)return art;
  const guide=(side:'Left'|'Right')=>{
    const steering=look==='Left'?'Right':'Left';
    const action=look===side?'Look around':side===steering?'Steer':'Off';
    return `<span><strong>${side==='Left'?'LS':'RS'}</strong>${action}</span>`;
  };
  return `<div class="stick-guide">${guide('Left')}${art}${guide('Right')}</div>`;

}

const neutralSlot=steps.length+8;
const reverseSlot=neutralSlot+1;
const padNames = ['Start / select','Back / look back','Practice / retry','Camera','Shift down','Shift up','Accelerate','Brake','Pause'];
const tabs = ['Keyboard','Controller','Touch','Wheel'];
const wheelTab=tabs.indexOf('Wheel');
export class Controls {
  private dialog=document.createElement('dialog');
  private content:HTMLElement;
  private tab=0;
  private capture?:KeyAction|number;
  private waiting=false;
  private active=false;
  private calibrating=false;
  private pedalReadout?:HTMLElement;
  private showPedals(){
    if(!this.pedalReadout)return;
    const line='Gas '+Math.round(this.pad.gas*100)+'%  ·  Brake '+Math.round(this.pad.brake*100)+'%';
    if(this.pedalReadout.textContent!==line)this.pedalReadout.textContent=line;
  }
  private message:HTMLElement;
  private body:HTMLElement;
  private tabButtons:HTMLButtonElement[];
  private reset:HTMLButtonElement;
  get open(){return this.dialog.open}
  constructor(private pad:RacePad,private changed:()=>void,private chime:(kind:'move'|'select')=>void,private testMotor:(()=>Promise<boolean>)|undefined,private wheel:Wheel){
    const d=this.dialog;
    d.id='controls';
    d.setAttribute('aria-labelledby','controls-heading');
    d.innerHTML=`<header><h2 id="controls-heading">Controls</h2><i class="checker"></i></header>
      <nav aria-label="Control settings"><kbd aria-label="Previous tab"></kbd>
        ${tabs.map(t=>'<button>'+t+'</button>').join('')}
        <kbd aria-label="Next tab"></kbd></nav>
      <div class="controls-content"><section></section><p role="status"></p></div>
      <footer><button>Reset defaults</button><button>Done</button></footer>`;
    this.content=d.querySelector('.controls-content')!;
    this.body=d.querySelector('section')!;
    this.message=d.querySelector('p')!;
    this.tabButtons=[...d.querySelectorAll<HTMLButtonElement>('nav button')];
    this.tabButtons[wheelTab].id="wheel-config";
    this.tabButtons.forEach((b,i)=>b.onclick=()=>this.selectTab(i));
    this.reset=d.querySelector('footer button')!;
    this.reset.onclick=()=>{
      this.chime('select');
      this.cancel();
      if(this.tab<2)changeShifting(true);
      if(this.tab===0)resetKeyboard();
      else if(this.tab===1)this.pad.reset();
      else resetTouchLevel();
      this.update();
      this.message.textContent=tabs[this.tab]+' defaults restored.';
    };
    d.querySelector<HTMLButtonElement>('footer button:last-child')!.onclick=()=>this.back();
    d.oncancel=e=>{e.preventDefault();this.back()};
    d.onkeydown=e=>{
      if(e.repeat&&['Enter',' ','NumpadEnter'].includes(e.key)){e.preventDefault();return}
      e.stopPropagation();
      if(e.key==='Escape'){e.preventDefault();if(!e.repeat)this.back();return}
      if(typeof this.capture==='string'){
        e.preventDefault();
        if(e.repeat||e.metaKey||e.altKey||e.ctrlKey)return;
        if(bindKey(this.capture,e.code)){this.chime('select');this.update()}
        else this.message.textContent=this.capture==='neutral'?'Choose an unused key. Repeat the binding to clear it.':'Reserved key. Try a letter, arrow, Shift or Space. Esc cancels.';
      } else if(e.key.startsWith('Arrow')){
        e.preventDefault();
        const y=Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp');
        if(e.repeat)return;
        this.navigate(Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft'),y,e.key);
      }
    };
    d.append(wheel.panel);
    wheel.panel.querySelector<HTMLButtonElement>('#wdone')!.onclick=()=>this.back();
    document.body.append(d);
  }
  show(touch:boolean){
    this.active=this.pad.connected;
    this.tab=this.pad.wheel?wheelTab:this.active?1:touch?2:0;
    this.render();
    this.dialog.showModal();
    this.content.scrollTop=0;
    this.tabButtons[this.tab].focus();
  }
  private directionFlash?:Animation;
  private flashDirection(el:HTMLElement){
    this.directionFlash?.cancel();
    const pressed={backgroundColor:'var(--gold)',color:'var(--ink)',borderColor:'var(--gold)'};
    this.directionFlash=el.animate([pressed,{...pressed,offset:.55},{}],220);
  }
  private cyclePreset(direction:number,keepHold=false){
    this.chime('move');
    const options=['Arrows','WASD','Custom'] as const;
    useLayout(options[(options.indexOf(layout.name)+direction+options.length)%options.length]);
    this.update(keepHold);
    const arrow=this.body.querySelector<HTMLButtonElement>(direction<0?'#prev-layout':'#next-layout')!;
    arrow.focus({preventScroll:true});
    this.flashDirection(arrow);
  }
  private stepTab(direction:number,keepHold=false){
    this.selectTab(this.tab+direction,keepHold);
    const hint=this.dialog.querySelectorAll<HTMLElement>('nav kbd')[direction<0?0:1];
    if(!hint.hidden)this.flashDirection(hint);
  }
  private selectTab(i:number,keepHold=false){
    if((i+tabs.length)%tabs.length!==this.tab)this.chime('move');
    this.cancel();
    this.tab=(i+tabs.length)%tabs.length;
    this.render(keepHold);
    this.tabButtons[this.tab].focus({preventScroll:true});
    this.content.scrollTop=0;
  }
  private cancel(){
    this.capture=undefined;
    this.calibrating=false;
    this.pad.setup=undefined;
  }
  private back(){
    this.chime('select');
    if(this.capture!==undefined||this.calibrating){this.cancel();this.render();return}
    stopScroll();
    this.wheel.show(false);
    this.dialog.close();
    this.changed();
  }
  private update(keepHold=false){
    this.cancel();this.changed();this.render(keepHold);
  }
  private navigate(x:number,y:number,source:string){
    const move=()=>this.move(x,y);
    startScroll(source,x||y,move,!!x);
    move();
  }
  private move(x:number,y:number){
    const el=document.activeElement as HTMLElement;
    const tabIndex=this.tabButtons.indexOf(el as HTMLButtonElement);
    if(tabIndex>=0 && x){this.stepTab(x,true);return}
    if(this.wheel.open&&x&&el.closest('#wheel-settings nav')){
      const tabs=[...this.wheel.panel.querySelectorAll<HTMLButtonElement>('nav button:enabled')];
      if(tabs.length>1){
        const next=tabs[(tabs.indexOf(el as HTMLButtonElement)+x+tabs.length)%tabs.length];
        this.chime('move');
        next.focus();next.click();
      }
      return;
    }
    if(this.wheel.open&&el instanceof HTMLSelectElement&&x){
      const index=el.selectedIndex+x;
      if(index>=0&&index<el.options.length){el.selectedIndex=index;el.dispatchEvent(new Event('change'))}
      return;
    }
    if(x && el.closest('.presets')){this.cyclePreset(x,true);return}
    if(x && el instanceof HTMLInputElement){
      if(x>0)el.stepUp();else el.stepDown();
      el.dispatchEvent(new Event('input'));
      return;
    }

    // Read the actual grid only on a navigation press. Landscape can have three columns.
    const rows:HTMLElement[][]=[[this.tabButtons[this.tab]]];
    let top=-Infinity;
    const panel=this.wheel.open?this.wheel.panel:this.body;
    for(const item of panel.querySelectorAll<HTMLElement>('button:enabled:not([hidden]),input,select')){
      const cell=item.closest('label,.presets')??item;
      // Compare rows in layout order even after a long list scrolls behind its tabs.
      const nextTop=cell.getBoundingClientRect().top+(cell.closest('#wbody')?.scrollTop??0);
      if(Math.abs(nextTop-top)>1)rows.push([]);
      rows[rows.length-1].push(item);
      top=nextTop;
    }
    if(!this.wheel.open)rows.push([...this.dialog.querySelectorAll<HTMLElement>(':scope > footer button:enabled')]);
    const current=tabIndex>=0?0:rows.findIndex(row=>row.includes(el));
    if(current<0){this.tabButtons[this.tab].focus();return}
    const column=Math.max(0,rows[current].indexOf(el));
    const target=rows[current+y];
    if(!target)return;
    const next=(y&&target.find(item=>item.matches('#wheel-settings nav [aria-pressed=true]')))
      ||target[y?Math.min(column,target.length-1):column+x];
    if(next){
      this.chime('move');
      next.focus({preventScroll:true});
      if(next===this.tabButtons[this.tab])this.content.scrollTop=0;
      else next.scrollIntoView({block:'nearest',inline:'nearest'});
    }
  }
  private render(keepHold=false){
    if(!keepHold)stopScroll();
    const focus=this.body.contains(document.activeElement)?(document.activeElement as HTMLElement).id:'';
    const showBumpers=this.pad.connected && !this.calibrating && this.capture===undefined;
    const physical=this.pad.shoulderLabels;
    this.dialog.querySelectorAll<HTMLElement>('nav kbd').forEach((el,i)=>{
      el.hidden=!showBumpers;
      el.style.visibility=this.pad.tabAvailable(i===0?4:5)?'visible':'hidden';
      if(showBumpers)setButton(el,i===0?physical.down:physical.up);
    });
    this.tabButtons.forEach((b,i)=>{
      b.setAttribute('aria-pressed',String(this.tab===i));
      b.tabIndex=this.tab===i?0:-1;
    });
    const isWheel=this.tab===wheelTab;
    this.dialog.classList.toggle('wheel-tab',isWheel);
    this.wheel.show(isWheel);
    if(isWheel)return;
    const isPad=this.tab===1;
    this.reset.disabled=isPad&&!this.pad.connected;
    this.dialog.querySelector('footer button:last-child')!.textContent=this.calibrating||this.capture!==undefined?'Cancel':'Done';
    this.pedalReadout=undefined;
    this.body.replaceChildren();
    const row=(id:string,name:string,label:string,fn:()=>void)=>{
      const b=document.createElement('button');
      b.id='bind-'+id;
      b.textContent=name;
      const key=document.createElement('kbd');
      key.textContent=label;
      b.append(key);
      b.onclick=()=>{this.chime('select');fn()};
      this.body.append(b);
      return b;
    };
    if(this.tab===2){
      row('touch','Steering sensitivity',['Normal','Quick','Fast'][touchLevel()],()=>{cycleTouchLevel();this.update()});
      this.message.textContent='Drag on the left to steer. Tap CAM to change view or hold to look back. In Manual, tap ▼ and slide from gas to brake to drift.';
    } else if(isPad&&this.pad.wheel){
      this.reset.disabled=true;
      row('wheel','Wheel active','Wheel',()=>this.selectTab(wheelTab));
      this.message.textContent='Experimental wheel profile active. Calibrate inputs and assign wheel buttons on the Wheel tab.';
    } else if(isPad&&!this.pad.connected){
      this.message.textContent='Connect a controller and press a button to begin.';
    } else if(this.calibrating){
      this.message.textContent=this.pad.calibrationPrompt()??'Release the controls';
    } else {
      if(!isPad){
        const group=document.createElement('div');
        group.className='presets';
        group.innerHTML=`<span>Keyboard layout</span>
          <button id="prev-layout" aria-label="Previous keyboard layout">‹</button>
          <strong>${layout.name}</strong>
          <button id="next-layout" aria-label="Next keyboard layout">›</button>`;
        group.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>this.cyclePreset(i?1:-1));
        this.body.append(group);
      } else {
        const stick=this.pad.dualStick?this.pad.lookStick:undefined;
        this.body.innerHTML=controller(this.pad.labels,stick);
        const pedals=row('triggers','Calibrate triggers','Start',()=>{
          this.capture=undefined;this.calibrating=true;this.pad.setup=new TriggerSetup();this.render();
        });
        pedals.style.gridColumn='1 / -1';
        this.pedalReadout=document.createElement('small');
        this.pedalReadout.className='stick-help';
        this.body.append(this.pedalReadout);
        this.showPedals();
        if(stick){
          const value=stick==='Off'?'Off':stick==='Right'?'RS · Right stick':'LS · Left stick';
          row('look-stick','360° look around',value,()=>{
            this.pad.cycleLookStick();this.update();
          });
          const hint=document.createElement('small');
          hint.className='stick-help';
          hint.textContent=stick==='Off'?'Use the camera buttons below or select a stick.':
            'Move the stick to look around. Release to centre.';
          this.body.append(hint);
        }
        for(const field of ['sensitivity','deadzone'] as const){
          const label=document.createElement('label');
          label.textContent=field==='sensitivity'?'Steering sensitivity':'Stick deadzone';
          const input=document.createElement('input'),out=document.createElement('output');
          input.id='tune-'+field;input.type='range';
          input.min=field==='sensitivity'?'50':'0';input.max=field==='sensitivity'?'150':'40';
          input.step=field==='sensitivity'?'5':'0.5';input.value=String(this.pad[field]);
          out.textContent=input.value+'%';
          input.oninput=()=>{this.chime('move');this.pad.tune(field,Number(input.value));out.textContent=input.value+'%'};
          label.append(out,input);this.body.append(label);
        }
        const vibration=row('vibration','Vibration',this.pad.vibration?'On':'Off',()=>{
          this.pad.toggleVibration();
          this.update();
        });
        vibration.setAttribute('aria-pressed',String(this.pad.vibration));
        if(this.pad.vibration && this.testMotor){
          const test=row('test-rumble','Test vibration','Test',async()=>{
            this.message.textContent='Testing vibration…';
            const ok=await this.testMotor!();
            if(test.isConnected)this.message.textContent=ok?'Vibration test complete.':'Vibration unavailable on this controller or browser.';
          });
        }
      }
      const mode=row('shifting','Manual shifting',shifting,()=>{changeShifting();this.update()});
      const help=document.createElement('small');
      help.className='stick-help';
      help.textContent=shiftHelp();
      this.body.prepend(mode,help);
      const direct=isPad&&shifting!=='Sequential';
      if(direct)help.textContent+=shifting==='H-Shifter · Hold'
        ? ' Tap Reverse at a stop. Select 1st to drive forward. Pause to retry.'
        : ' Hold Reverse at a stop. Release for neutral. Pause to retry.';
      const bind=(action:KeyAction|number,name:string,key:string)=>{
        const selected=action===this.capture;
        const button=row(String(action),name,selected?'…':key,()=>{
          this.capture=selected?undefined:action; this.waiting=true;this.render();
        });
        if(isPad&&!selected&&typeof action==='number'&&(action<steps.length||(action>=steps.length+4&&action<neutralSlot)))setButton(button.querySelector('kbd')!,key);
        button.classList.toggle('listening',selected);
      };
      if(isPad){
        if(direct){
          ['1st','2nd','3rd','4th'].forEach((name,i)=>bind(steps.length+4+i,name+' gear',this.pad.gearLabel(i)));
          bind(reverseSlot,'Reverse',this.pad.reverseLabel);
        }
        if(shifting==='H-Shifter · Hold')bind(neutralSlot,'Neutral (optional)',this.pad.neutralLabel);
        const names=direct?['Menu select','Menu back','Retry (AT)','Camera (AT)','Look back','Camera (MT)',...padNames.slice(6)]:padNames;
        steps.forEach(([,key],i)=>bind(i,names[i],this.pad.labels[key]));
        if(!this.pad.fallback){
          const heading=document.createElement('strong');
          heading.className='look-heading';
          heading.textContent='Optional camera buttons';
          this.body.append(heading);
          ['Look left','Look right','Look behind','Look forward'].forEach((name,i)=>
            bind(steps.length+i,name,this.pad.lookLabel(i)));
        }
        if(this.pad.fallback)row('raw','Calibrate controller','Start',()=>{
          this.capture=undefined;this.calibrating=true;this.pad.setup=new PadSetup();this.render();
        });
      }else for(const k of Object.keys(keyActions) as KeyAction[]){
        if(k==='neutral'&&shifting!=='H-Shifter · Hold')continue;
        const v=layout[k]||'—';bind(k,keyActions[k],keyLabel(typeof v==='string'?v:v[0]));
      }
      const gearCapture=typeof this.capture==='number'&&this.capture>=steps.length+4;
      const lookCapture=typeof this.capture==='number'&&this.capture>=steps.length;
      this.message.textContent=this.capture===reverseSlot?'Press a spare button for reverse. Back cancels.':
        this.capture===neutralSlot||this.capture==='neutral'?
        'Choose an unused '+(isPad?'button':'key')+'. Repeat the binding to clear it.':gearCapture?'Press a gear button to swap. Move left to cancel.':lookCapture?'Press a D-pad direction or spare button. Repeat the same binding to clear it. Back cancels.':this.capture!==undefined?
        (isPad?'Press a button or trigger. If triggers do not respond, use Calibrate triggers. Move left to cancel.':'Press a new key. Esc cancels.')+' Used bindings swap.':
        direct?'Gear bindings follow the four menu and action buttons. Changing a gear swaps only the two gears.':isPad?'Steer with the '+(this.pad.lookStick==='Left'?'right':'left')+' stick. Hold brake in Automatic or shift below 1st in Manual to reverse.':
        'Select an action to customise. Enter starts a race. Esc pauses.';
      if(!isPad && this.capture===undefined){
        const guide=document.createElement('small');
        guide.className='shortcuts';
        guide.textContent=(layout.name==='Custom'?'':'Z / X gas and brake · ')+(layout.name==='WASD'?'Q / E or ← / → shift · ':'')+'5–8 views · Hold brake in AT or shift below 1st in MT to reverse.';
        this.message.append(guide);
      }
    }
    if(focus)(document.getElementById(focus)??this.tabButtons[this.tab]).focus({preventScroll:true});
  }
  poll(){
    const p=this.pad;
    if(p.deviceChanged || this.active!==p.connected){
      this.active=p.connected;this.cancel();this.render();
      return;
    }
    if(this.calibrating){
      if(!p.setup){
        this.update();
        this.message.textContent='Calibration complete. Test gas and brake before racing.';
      }
      else this.message.textContent=p.calibrationPrompt()!;
      return;
    }
    this.showPedals();
    if(this.wheel.capturing||(this.wheel.open&&p.fallback))return;
    if(!p.connected||!document.hasFocus()||document.hidden)return;
    if(typeof this.capture==='number'){
      if(this.capture>=steps.length+4&&this.capture<neutralSlot){
        if(this.waiting){this.waiting=steps.some(([slot])=>p.held(slot));return}
        if(p.pressed(14)||p.pressed(15)||p.pressed(9)){this.back();return}
        const slot=p.gearSlots.find(i=>p.pressed(i));
        if(slot!==undefined&&p.bindGear(this.capture-steps.length-4,slot)){this.chime('select');this.update()}
        return;
      }
      if(this.capture>=steps.length){
        if(this.waiting){this.waiting=p.buttonDown>=0;return}
        if(p.pressed(1)||p.pressed(9)){this.back();return}
        if(p.buttonDown>=0){
          const bound=this.capture===reverseSlot?p.bindReverse(p.buttonDown):
            this.capture===neutralSlot?p.bindNeutral(p.buttonDown):p.bindLook(this.capture-steps.length,p.buttonDown,shifting!=='Sequential');
          if(bound){this.chime('select');this.update()}
          else {this.waiting=true;this.message.textContent='Already assigned. Try a spare button.'}
        }
        return;
      }
      if(this.waiting){this.waiting=steps.some(([slot])=>p.held(slot));return}
      if(p.pressed(14)||p.pressed(15)){this.back();return}
      const source=steps.findIndex(([slot])=>p.pressed(slot));
      if(source>=0){this.chime('select');p.swap(this.capture,source);this.update()}
      return;
    }
    if(this.capture===undefined && p.tabDirection){
      this.stepTab(p.tabDirection);
      return;
    }
    if(p.pressed(1)||p.pressed(9)){this.back();return}
    if(this.capture!==undefined)return;
    const el=document.activeElement;
    const x=Number(p.pressed(15))-Number(p.pressed(14));
    const y=Number(p.pressed(13))-Number(p.pressed(12));
    if(p.pressed(0) && el instanceof HTMLButtonElement)el.click();
    else if(y||x)this.navigate(y?0:x,y,'pad');
  }
}
