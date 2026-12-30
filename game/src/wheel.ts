import {shifting,changeShifting,shiftHelp} from './shifter';
import {hidBlocker,setup as setupCheck} from './gproCheck.js';
import {isPro,proLimit,logitechProduct,chooseLogitech,LogitechForce} from './logitechForce';
import {actions,assignButton,capture,defaults,identity,mapped,read,response,sample,valid,type Profile,type Tune} from './wheelInput';
import {Force,chooseBase,hid} from './wheelForce';

const steps=['Centre the wheel and release both pedals','Hold the wheel at full left lock','Hold the wheel at full right lock','Centre the wheel and fully press the accelerator','Release the accelerator and fully press the brake'];
const names=['Steering','Accelerator','Brake'];
const tuning:[keyof Tune,string,number,number][]=[
  ['dead','Centre dead zone',0,20],['lock','Full lock at',40,100],['curve','Sensitivity',50,150],
  ['gasDead','Accelerator dead zone',0,20],['gasMax','Full throttle at',40,100],
  ['brakeDead','Brake dead zone',0,20],['brakeMax','Full braking at',40,100],
  ['strength','Maximum force',0,8],['texture','Kerbs & impacts',0,100]
];
const presets=[['Precise',80,100],['Linear',100,100],['Arcade',115,70]] as const;
const key='rolling-start.wheel.';
const wheelID=/wheel|driving force|ffboard|g(25|27|29|920|923)|thrustmaster|fanatec|moza|simagic|t150|t300/i;
const label=(p:Gamepad)=>p.id||'Device '+(p.index+1);
const percent=(v:number)=>Math.round(v*100)+'%';
const markup=`
<div class="wdevice"><small>Experimental</small><select aria-label="Input device" id="wdevice"></select><strong id="wsignal"></strong></div>
<div class="wgrid"><aside>
<svg viewBox="-112 -110 224 211" aria-label="Steering preview">
 <path d="M-99 12 A100 100 0 1 1 99 12" fill="none" stroke="#4571ac" stroke-width="6" stroke-dasharray="2 7"/>
 <g id="wrim"><circle r="77" fill="none" stroke="#638aba" stroke-width="21"/><circle r="77" fill="none" stroke="#122b50" stroke-width="17"/>
 <path d="M-74 -9L-20 -2L0 15L20 -2L74 -9L72 9L20 23L8 74H-8L-20 23L-72 9Z" fill="#8ca9cf"/>
 <circle r="28" fill="#102750" stroke="#bfd6ef" stroke-width="3"/><path d="M-8 -88H8V-66H-8Z" fill="#ffdf14"/>
 <path d="M-14 8L-5 -8H5L-4 8ZM0 8L9 -8H18L9 8Z" fill="#ffdf14"/></g>
</svg>
${names.map(n=>'<div class="wgauge">'+n+'<output>0%</output><div><i></i></div></div>').join('')}
<p id="wraw"></p></aside>
<main><nav>${['Setup','Response','Buttons','Force'].map(n=>'<button>'+n+'</button>').join('')}</nav>
<div id="wbody"></div></main></div>
<footer><span id="wstatus" role="status"></span><button id="woff">Disable wheel</button><button id="wdone">Done</button></footer>`;

export class Wheel {
  readonly panel=document.createElement('div');
  private consumed=false;
  private el=<T extends HTMLElement=HTMLElement>(id:string)=>this.panel.querySelector<T>('#w'+id)!;
  private get body(){return this.el('body')}
  private get selector(){return this.el<HTMLSelectElement>('device')}
  private devices:Gamepad[]=[];
  private refresh=true;
  private explicitChoice=false;
  private lastFailure='';
  private selected?:Gamepad;
  private enabled='';
  private config?:Profile;
  private tab=0;
  private rest?:number[];
  private ranges:Profile['left'][]=[];
  private binding=-1;
  private released=false;
  private generation=0;
  private pairing=false;
  private tested=false;
  private message='';
  private temporary=false;
  private memory=new Map<string,Profile>();
  private force?:Force;
  private check?:HTMLElement;
  private disposeCheck?:()=>void;
  private clearCheck(){
    this.disposeCheck?.();this.disposeCheck=undefined;this.check=undefined;
  }
  private showCheck(){
    if(!this.check){
      this.check=document.createElement('div');
      this.disposeCheck=setupCheck(this.check,document.querySelector('.game-title svg'),()=>this.lastFailure);
    }
    this.body.append(this.check);
  }
  get open(){return !this.panel.hidden}
  get capturing(){return this.open&&(this.consumed||this.binding>=0||!!this.rest)}
  show(visible:boolean){
    if(this.open===visible)return;
    this.panel.hidden=!visible;
    if(!visible){this.clearCheck();this.explicitChoice=false}
    if(visible){this.tab=0;this.render();return}
    this.cancel();
    if(!this.force?.direction)this.disconnect();
    if(this.selected&&!this.active){this.refresh=true;this.selected=undefined}
  }
  get active(){return !!this.config&&!!this.selected&&this.enabled===identity(this.selected)}
  constructor(){
    const d=this.panel;
    d.id='wheel-settings';
    d.setAttribute('aria-label','Experimental wheel setup');
    d.innerHTML=markup;
    d.hidden=true;
    try{this.enabled=localStorage.getItem(key+'active')??''}catch{}
    this.selector.onchange=()=>{
      this.explicitChoice=true;
      this.disable();
      this.select(this.devices.find(p=>p.index===+this.selector.value));
    };
    this.el('off').onclick=()=>this.disable();
    d.querySelectorAll('nav button').forEach((b,i)=>b.addEventListener('click',()=>{
      if(this.tab===3&&!this.force?.direction)this.disconnect();
      this.cancel();this.tab=i;this.render();
    }));
    window.addEventListener('keydown',e=>{if(e.code==='F8')this.disconnect()});
    window.addEventListener('blur',()=>{if(!this.pairing&&this.force)this.disconnect()});
    window.addEventListener('pagehide',()=>this.disconnect());
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.disconnect()});
    const refresh=()=>{this.refresh=true};
    window.addEventListener('focus',refresh);
    window.addEventListener('gamepadconnected',refresh);
    hid()?.addEventListener('connect',refresh);
    window.addEventListener('gamepaddisconnected',e=>{
      refresh();
      if(e.gamepad.index===this.selected?.index)this.disconnect();
    });
    hid()?.addEventListener('disconnect',e=>{
      if(this.force&&(e as Event & {device:unknown}).device===this.force.base)this.disconnect('Base disconnected.');
    });
  }
  private cancel(){this.rest=undefined;this.ranges=[];this.binding=-1}
  private save(){
    try{
      if(this.selected&&this.config){
        this.memory.set(identity(this.selected),this.config);
        localStorage.setItem(key+identity(this.selected),JSON.stringify(this.config));
      }
      localStorage.setItem(key+'active',this.enabled);
    }catch{this.temporary=true}
  }
  private disable(){
    this.enabled='';this.cancel();this.disconnect();this.save();this.render();
  }
  private diagnosticModel(id:string){
    if(/0eb7(?:[ -]+|\s+Product:\s*)000[14]\b|clubsport\s*(?:wheel\s*)?base\s*v2\b/i.test(id))return 'Fanatec';
    if(/c24f|\bg29\b/i.test(id))return 'G29';
    if(/rs\s*50/i.test(id))return 'RS50';
    if(/c272|c268|pro racing wheel/i.test(id))return 'G PRO';
  }
  private select(p?:Gamepad){
    const keepCheck=this.open&&this.tab===3&&this.check&&!this.force&&!this.pairing;
    this.lastFailure='';
    if(!keepCheck)this.clearCheck();
    this.cancel();this.disconnect();this.selected=p;this.config=undefined;this.tab=keepCheck?3:0;
    if(p){
      this.selector.value=String(p.index);
      try{
        const profile=this.memory.get(identity(p))??JSON.parse(localStorage.getItem(key+identity(p))??'null');
        if(profile&&valid(p,profile)){
          while(profile.buttons.length<actions.length)profile.buttons.push(-1);
          this.config=profile;
        }
      }catch{}
    }
    if(this.open)this.render();
  }
  poll(pads:(Gamepad|null)[],ready:boolean){
    const devices=pads.filter((p):p is Gamepad=>!!p?.connected&&!!p.axes.length);
    const countChanged=this.devices.length!==devices.length;
    const changed=this.refresh||countChanged||devices.some((p,i)=>{
      const prev=this.devices[i];
      return p.index!==prev.index||p.id!==prev.id||p.mapping!==prev.mapping||
        p.axes.length!==prev.axes.length||p.buttons.length!==prev.buttons.length;
    });
    this.devices=devices;
    if(changed){
      this.refresh=false;
      this.selector.replaceChildren(...devices.map(p=>new Option(label(p),String(p.index))));
      if(!devices.length)this.selector.add(new Option('Connect a wheel and press a button',''));
      const known=devices.find(p=>identity(p)===this.enabled);
      const wheel=devices.find(p=>wheelID.test(p.id)||logitechProduct(p.id));
      const choice=known??wheel??devices[0];
      const previous=this.selected;
      const current=previous&&devices.find(p=>p.index===previous.index&&identity(p)===identity(previous));
      if(!current)this.explicitChoice=false;
      // Keep a deliberate selection and never interrupt calibration or a running wheel.
      const preferWheel=current&&!this.active&&!this.explicitChoice&&!this.capturing&&!this.rest&&
        (known||(!wheelID.test(current.id)&&!logitechProduct(current.id)&&wheel));
      if(!current||(preferWheel&&choice?.index!==current.index))this.select(choice);
      else this.selector.value=String(current.index);
    }
    if(countChanged&&this.selected&&isPro(logitechProduct(this.selected.id))){
      if(this.proCount()!==1&&(this.force||this.pairing))this.disconnect('Check wheel connection.');
      else if(this.open&&this.tab===3)this.render();
    }
    if(this.selected)this.selected=devices.find(p=>p.index===this.selected!.index);
    const p=this.selected;
    this.consumed=this.binding>=0;
    if(this.open){
      if(p&&ready&&this.binding>=0&&this.config){
        const i=p.buttons.findIndex(b=>b.pressed);
        if(i<0)this.released=true;
        else if(this.released){
          this.released=false;
          if(assignButton(p,this.config,this.binding,i)){
            this.binding=-1;this.save();this.render();
          }else this.note('Button already used for driving. Choose a spare button or menu direction.');
        }
      }
      this.preview();
    }
    if(!ready)this.stop();
    if(this.active&&p)return [mapped(p,this.config!)];
    return pads;
  }
  private rescan(){
    this.button('Refresh devices',()=>{
      this.refresh=true;
      let pads:(Gamepad|null)[];
      try{pads=navigator.getGamepads()}
      catch{this.note('Browser input access unavailable. Open Force for a browser report.');return}
      this.poll(pads,document.hasFocus());
      if(!this.devices.length)this.note('No inputs visible. Focus the game, press a wheel button, then check Force for a browser report.');
      else this.note(this.devices.length===1?'One input device detected. Check the selection above.':this.devices.length+' input devices detected. Select your wheel above.');
    });
  }
  private preview(){
    const p=this.selected;
    const v=p&&this.config?read(p,this.config):undefined;
    this.el('rim').setAttribute('transform','rotate('+((v?.raw??0)*140)+')');
    const values=[v?.steer??0,v?.gas??0,v?.brake??0];
    this.panel.querySelectorAll<HTMLElement>('.wgauge').forEach((g,i)=>{
      const x=values[i];
      g.querySelector('output')!.textContent=percent(x);
      const bar=g.querySelector('i')!;
      bar.style.width=percent(i?x:Math.abs(x)/2);
      bar.style.left=percent(i?0:.5+Math.min(0,x)/2);
    });
    const raw=p?[...Array.from(p.axes,(a,i)=>'A'+i+' '+a.toFixed(2)),
      ...p.buttons.flatMap((b,i)=>b.pressed?['B'+(i+1)]:[])].join('   '):'';
    if(this.el('raw').textContent!==raw)this.el('raw').textContent=raw;
    const dot=this.body.querySelector('circle');
    if(dot&&v){dot.setAttribute('cx',String(Math.abs(v.raw)*200));dot.setAttribute('cy',String(80-Math.abs(v.steer)*80))}
  }
  private button(name:string,fn:()=>void,primary=false){
    const b=document.createElement('button');b.textContent=name;b.onclick=fn;
    if(primary)b.className='wprimary';
    this.body.append(b);return b;
  }
  private note(text:string){this.el('status').textContent=text}
  private calibrate(){
    const p=this.selected!;
    if(!this.rest){
      if(p.buttons.some(b=>b.pressed)){this.note('Release all wheel buttons and pedals first.');return}
      this.rest=sample(p);this.render();return;
    }
    const r=capture(p,this.rest,this.ranges);
    if(!r){this.note('No matching movement. Hold the requested control and try again.');return}
    this.ranges.push(r);
    if(this.ranges.length===4){
      const [left,right,gas,brake]=this.ranges;
      // Recalibration can turn a previously assigned camera button into a pedal.
      const buttons=this.config?.buttons.map((button,i)=>{
        const input=p.axes.length+button;
        return i>=11&&button>=0&&(input===gas.i||input===brake.i)?-1:button;
      })??actions.map(()=>-1);
      const profile={left,right,gas,brake,buttons,tune:this.config?.tune??{...defaults}};
      if(!valid(p,profile)){this.cancel();this.render();this.note('Invalid range. Please recalibrate.');return}
      this.config=profile;this.enabled=identity(p);this.save();this.cancel();this.tab=0;
    }
    this.render();
  }
  private sliders(from:number,to:number,forceLimit=8){
    const tune=this.config!.tune;
    for(const [id,name,min,max] of tuning.slice(from,to)){
      const l=document.createElement('label');
      l.innerHTML=(id==='texture'&&forceLimit===proLimit?'Road, kerbs & impacts':name)+'<output></output><input type="range" min="'+min+'" max="'+max+'">';
      const input=l.querySelector('input')!;
      if(id==='strength')input.max=String(forceLimit);
      input.value=String(tune[id]);
      const update=()=>{
        l.querySelector('output')!.textContent=input.value+'%';
        this.body.querySelectorAll('.wpreset').forEach((b,i)=>{
          b.setAttribute('aria-pressed',String(tune.curve===presets[i][1]&&tune.lock===presets[i][2]));
        });
        const line=this.body.querySelector('polyline');
        if(line)line.setAttribute('points',Array.from({length:101},(_,i)=>[2*i,80-80*response(i/100,tune)].join(',')).join(' '));
      };
      input.oninput=()=>{tune[id]=+input.value;update();this.save()};
      this.body.append(l);update();
    }
  }
  private render(){
    const p=this.selected,c=this.config;
    this.el('signal').textContent=this.active?(this.armed?'● Force on':'● Active'):p?'Detected':'Offline';
    this.el('off').hidden=!this.active;
    const tabs=this.panel.querySelectorAll<HTMLButtonElement>('nav button');
    tabs.forEach((b,i)=>{
      b.disabled=i>0&&i!==3&&!c;
      b.setAttribute('aria-pressed',String(i===this.tab));
    });
    const focused=this.body.contains(document.activeElement)?document.activeElement:null;
    const index=focused?[...this.body.querySelectorAll('button,input')].indexOf(focused):-1;
    const scroll=this.tab===2&&this.body.querySelector('.wbind')?this.body.scrollTop:0;
    this.body.replaceChildren();this.body.scrollTop=0;
    this.note(this.temporary?'Settings are temporary.':this.active?(this.armed?'Feedback on. Press F8 to disconnect.':'Wheel settings saved in this browser.'):'Use the keyboard or mouse to set up your wheel.');
    if(this.tab===3&&(!p||!c)){
      this.showCheck();
      this.note('Wheel checks work without calibration. Use Setup for driving controls.');
      return;
    }
    if(!p){
      this.body.innerHTML='<h3>Connect your wheel</h3><p>Plug in the wheel, then press a button on it. If it doesn’t appear, check your system’s controller settings and try opening the game in its own browser tab.</p>';
      this.rescan();return;
    }
    if(!this.tab||!c){
      if(!c)this.note('Calibrate for driving controls. Compatibility checks are available in Force.');
      if(this.rest){
        const n=this.ranges.length+1;
        this.body.innerHTML='<small>CALIBRATION　'+(n+1)+' / 5</small><progress max="5" value="'+(n+1)+'"></progress><h3>'+steps[n]+'</h3><p>Keep it there while you capture the position.</p>';
        this.button('Capture position',()=>this.calibrate(),true).focus();
        this.button('Cancel',()=>{this.cancel();this.render()});
      }else{
        this.body.innerHTML='<h3>'+(c?'Check your inputs':'Calibrate your wheel')+'</h3><p>'+(c?'Check that the wheel centres at 0% and both pedals reach 100%. Adjust travel under Response and assign your paddles under Buttons.':'Centre the wheel and release both pedals, then capture each position in turn. Use one device for the wheel and both pedals.')+'</p>';
        if(c&&!this.active)this.button('Use saved setup',()=>{this.enabled=identity(p);this.save();this.render()},true);
        this.button(c?'Recalibrate':'Capture centre · 1 / 5',()=>{this.disconnect();this.calibrate()},!c);
        this.rescan();
        if(c)this.button('Tune response',()=>{tabs[1].focus();tabs[1].click()},this.active);
      }
    }else if(this.tab===1){
      this.body.innerHTML='<h3>Steering response</h3><svg class="wcurve" preserveAspectRatio="none" viewBox="-4 -4 208 88" aria-label="Steering input versus output"><path d="M0 80L200 0" stroke="#7894b9" stroke-dasharray="4 4"/><polyline fill="none" stroke="#72e8ff" stroke-width="2" vector-effect="non-scaling-stroke"/><circle r="3" fill="#ffdf14"/></svg><p>Higher sensitivity turns in faster. Lower full lock to use less wheel travel.</p>';
      for(const [name,curve,lock] of presets){
        const b=this.button(name,()=>{
          Object.assign(c.tune,{curve,lock});this.save();this.render();
        });
        b.classList.add('wpreset');
      }
      this.sliders(0,3);
      this.body.insertAdjacentHTML('beforeend','<h3>Pedal travel</h3>');
      this.sliders(3,7);
      this.button('Reset response',()=>{Object.assign(c.tune,defaults,{strength:c.tune.strength,texture:c.tune.texture});this.save();this.render()});
    }else if(this.tab===2){
      this.body.innerHTML='<h3>Wheel buttons</h3><p>Select an action and press a button. Use spare wheel buttons for gears 1–4. Repeat a gear or look binding to clear it.</p>';
      this.button('Manual shifting · '+shifting,()=>{this.cancel();changeShifting();this.render()}).classList.add('wbind');
      this.body.append(Object.assign(document.createElement('p'),{textContent:shiftHelp()}));
      actions.forEach((a,i)=>{
        if(i===19&&shifting!=='H-Shifter · Hold')return;
        const b=this.button(a,()=>{this.binding=this.binding===i?-1:i;this.released=false;this.render()},this.binding===i);
        b.classList.add('wbind');
        b.append(Object.assign(document.createElement('b'),{textContent:this.binding===i?'Listening…':c.buttons[i]<0?'—':'B'+(c.buttons[i]+1)}));
      });
      this.button('Clear buttons',()=>{c.buttons.fill(-1);this.cancel();this.save();this.render()});
      this.body.scrollTop=scroll;
    }else this.forcePanel(p);
    if(index>=0&&!this.rest){
      const items=this.body.querySelectorAll<HTMLElement>('button,input');
      const next=items[index]??tabs[this.tab];
      next.focus({preventScroll:true});
      next.scrollIntoView({block:'nearest'});
    }
  }
  private proCount(){return this.devices.filter(d=>isPro(logitechProduct(d.id))).length}
  private forcePanel(p:Gamepad){
    const f=this.force,pid=logitechProduct(p.id);
    const pro=isPro(pid);
    const limit=pro?proLimit:8;
    const board=/ffboard|1209.*ffb0/i.test(p.id);
    if(!board&&!pid){
      const model=this.diagnosticModel(p.id);
      if(model){
        this.showCheck();this.note(model+' · Steering input only. Force feedback is unavailable.');return;
      }
      this.body.innerHTML='<h3>Force feedback · Input only</h3><p>Experimental feedback supports OpenFFBoard (single axis), Logitech G920, G923 Xbox and G PRO in matching USB modes. Fanatec, RS50, G29 and TRUEFORCE are unsupported.</p><p>Steering and pedals still work through Setup.</p>';
      this.showCheck();
      return;
    }
    this.body.innerHTML='<h3>Force feedback · '+(f?.direction?'On':'Off')+'</h3><p>Experimental · '+(pid?'Logitech '+(pro?'G PRO · disable G923 compatibility mode':pid===0xc262?'G920':'G923 Xbox')+' · untested on hardware. Connect only one wheel in native PC mode.':'Single-axis OpenFFBoard only.')+' Secure the wheel, set a low hardware torque limit and close other driving apps. Keep the emergency stop within reach.</p>';
    if(this.message)this.note(this.message);
    const blocked=hidBlocker();
    if(!this.active)this.note('Activate your wheel in Setup first.');
    else if(blocked)this.note(blocked);
    else if(pro&&this.proCount()!==1)this.note('Connect only one G PRO before pairing.');
    else if(this.pairing)this.note('Connecting…');
    else if(!f)this.button(pid?'Connect Logitech':'Connect OpenFFBoard',()=>void this.pair(pid),true);
    else {
      if(!f.direction){
        this.body.insertAdjacentHTML('beforeend','<p>Hold the centred wheel. Test sends one brief '+(pro?'1':'1.5')+'% pulse. Only confirm if you clearly feel the direction.</p>');
        this.button('Test direction',async()=>{
          if(this.force!==f||!this.active||!this.open||this.tab!==3||document.hidden||!document.hasFocus())return;
          if(pro&&!(Math.abs(read(this.selected!,this.config!).raw)<=.05)){
            this.note('Centre the wheel before testing.');return;
          }
          this.tested=false;this.render();
          const ok=await f.test();
          if(this.force===f&&ok){this.tested=true;this.render()}
        },true);
        if(this.tested){
          for(const side of [-1,1])this.button(side<0?'Pulled left':'Pulled right',()=>{
            if(this.force!==f||!this.tested)return;
            f.direction=side;this.render();
          });
        }
      }
      this.button('Disconnect',()=>this.disconnect());
    }
    if(this.active&&!blocked)this.sliders(7,9,limit);
    this.body.insertAdjacentHTML('beforeend','<p>Command limit '+limit+'% (not measured torque). F8, loss of focus or unplugging disarms feedback. Reconnect to enable it again.</p>');
    if(!f&&!this.pairing&&(pid||blocked))this.showCheck();
  }
  private async pair(pid?:number){
    if(this.force||this.pairing||!this.active||(isPro(pid)&&this.proCount()!==1))return;
    const token=++this.generation;
    this.clearCheck();this.lastFailure='';
    this.pairing=true;this.message='';this.render();
    let f:Force|undefined;
    try{
      const fault=()=>{if(this.force===f)this.disconnect('Feedback stopped. Check the USB connection.')};
      f=pid?new LogitechForce(await chooseLogitech(pid),fault):new Force(await chooseBase(),fault);
      if(token!==this.generation||!this.open||this.tab!==3||document.hidden)return;
      await f.init();
      if(token!==this.generation||!this.open||this.tab!==3||document.hidden||!document.hasFocus()){
        if(token===this.generation)this.message=this.lastFailure='Setup stopped because the game lost focus.';
        await f.close();return;
      }
      this.force=f;
    }catch(error){
      if(f)await f.close();
      if(token===this.generation){
        const reason=error instanceof DOMException?error.name:error instanceof Error?error.message:'Unknown error';
        this.lastFailure=(f?'Feedback setup':'USB selection')+' · '+reason;
        this.message=this.lastFailure+' Steering remains available.';
      }
    }finally{
      if(token===this.generation){this.pairing=false;if(this.open)this.render()}
    }
  }
  private disconnect(reason=''){
    this.generation++;this.pairing=false;this.tested=false;this.message=reason;
    const f=this.force;this.force=undefined;
    if(f)void f.close();
    if(this.open&&this.tab===3)this.render();
    else if(this.open&&this.active)this.el('signal').textContent='● Active';
  }
  stop(){this.force?.stop()}
  drive(steer:number,speed:number,slip:number,kerb:boolean,hit:number){
    if(!this.force?.direction||!this.active||this.open||document.hidden||!document.hasFocus())return;
    const {strength,texture}=this.config!.tune;
    this.force.drive(performance.now(),steer,speed,slip,kerb,hit,strength,texture);
  }
  get armed(){return !!this.force?.direction}
}
