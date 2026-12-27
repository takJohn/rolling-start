// Browser IDs vary by driver. These labels never change the input mapping.
const prompts = {
  playstation: {family:'playstation', confirm:'✕', back:'○', retry:'□', camera:'△', gas:'R2', brake:'L2', down:'L1', up:'R1', pause:'Options'},
  xbox: {family:'xbox', confirm:'A', back:'B', retry:'X', camera:'Y', gas:'RT', brake:'LT', down:'LB', up:'RB', pause:'Menu'},
  generic: {family:'generic', confirm:'Bottom', back:'Right', retry:'Left', camera:'Top', gas:'RT', brake:'LT', down:'LB', up:'RB', pause:'Start'},
};
export type PadPrompts = typeof prompts.generic;

export function promptsFor(id = ''): PadPrompts {
  if (/dual[ -]?(sense|shock)|playstation|\bps[345]\b|sony|(?:^|vendor:\s*|vid_)0?54c(?:-|\b|_)/i.test(id)) return prompts.playstation;
  if (/x[ -]?box|xinput|(?:^|vendor:\s*|vid_)0?45e(?:-|\b|_)/i.test(id)) return prompts.xbox;
  return prompts.generic;
}

// Map raw button numbers to the same logical slots the race and menus use.
export const steps = [
  [0,'confirm'], [1,'back'], [2,'retry'], [3,'camera'], [4,'down'],
  [5,'up'], [7,'gas'], [6,'brake'], [9,'pause'],
] as const;
type Binding = {button:number} | {axis:number, rest:number, end:number};
function value(pad:Gamepad, binding:Binding) {
  if ('button' in binding) return pad.buttons[binding.button]?.value ?? 0;
  const {axis,rest,end} = binding;
  return Math.min(1, Math.max(0, ((pad.axes[axis] ?? rest)-rest)/(end-rest)));
}

export class PadSetup {
  private rest?: number[];
  private bindings: Binding[] = [];
  private releasing = false;
  prompt(labels:PadPrompts) {
    if (!this.rest || this.releasing) return 'Release the control';
    const [,key] = steps[this.bindings.length];
    const action = {confirm:'start', back:'look back', retry:'retry', camera:'camera',
      down:'shift down', up:'shift up', gas:'gas', brake:'brake', pause:'pause'}[key];
    const verb = key === 'gas' || key === 'brake' ? 'Fully press' : 'Press';
    return (this.bindings.length+1)+' / '+steps.length+' · '+verb+' '+labels[key]+' for '+action;
  }
  sample(pad:Gamepad) {
    if (!this.rest) {
      if (pad.buttons.some(b => b.pressed || b.value > .15)) return;
      this.rest = Array.from(pad.axes);
      return;
    }
    if (this.releasing) {
      if (pad.buttons.some(b => b.pressed || b.value > .15) ||
          this.bindings.some(b => value(pad,b) > .15)) return;
      this.releasing = false;
      if (this.bindings.length === steps.length) return this.bindings;
      return;
    }
    const [slot] = steps[this.bindings.length];
    let binding: Binding | undefined;
    if (slot === 6 || slot === 7) {
      // Separate triggers can rest at -1, 0 or +1. Ignore the steering stick.
      const i = pad.axes.findIndex((v,i) => i >= 2 && Math.abs(v-this.rest![i]) > .65);
      if (i >= 0) binding = {axis:i,rest:this.rest[i],end:pad.axes[i] > this.rest[i] ? 1 : -1};
    }
    const button = pad.buttons.findIndex(b => b.pressed || b.value > .55);
    if (!binding && button >= 0) binding = {button};
    if (!binding) return;
    for (const used of this.bindings) {
      if ('button' in used && 'button' in binding && used.button === binding.button) return;
      if ('axis' in used && 'axis' in binding && used.axis === binding.axis && used.end === binding.end) return;
    }
    this.bindings.push(binding);
    this.releasing = true;
  }
}

function raw(p:Gamepad|null): p is Gamepad {
  return !!p?.connected && !p.mapping && p.axes.length >= 2 && p.buttons.length >= 4;
}

function readBindings(key:string, pad:Gamepad): Binding[] | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (Array.isArray(data) && data.length === steps.length && data.every(b =>
      b && typeof b === 'object' && ('button' in b
        ? Number.isInteger(b.button) && !!pad.buttons[b.button]
        : Number.isInteger(b.axis) && b.axis >= 2 && b.axis < pad.axes.length &&
          Number.isFinite(b.rest) && Math.abs(b.rest) <= 1 && (b.end === 1 || b.end === -1) &&
          Math.abs(b.end-b.rest) > .65)) &&
        new Set(data.map(b=>'button' in b?'b'+b.button:'a'+b.axis+':'+b.end)).size===steps.length) return data;
  } catch { /* Storage can be disabled. */ }
}

// Standard Gamepad layout. Triggers are analogue even before the digital click.
export class RacePad {
  // Signed angle from forward. Raw devices may use these axes for pedals.
  lookYaw = 0;
  lookButtons=[-1,-1,-1,-1]; // left, right, behind, forward
  lookStick:'Right'|'Left'|'Off'='Right';
  dualStick=false;
  buttonDown=-1;
  cycleLookStick(){
    this.lookStick=this.lookStick==='Right'?'Left':this.lookStick==='Left'?'Off':'Right';
    this.store();
  }
  private neutralButton=-1;
  private reverseOverride=-1;
  private buttonCount=0;
  private reverseButton=-1;
  private updateReverse(){
    // Keep older camera and neutral assignments intact if Down is already taken.
    const available=(i:number)=>i<this.buttonCount&&i!==this.neutralButton&&this.spareButton(i);
    this.reverseButton=[this.reverseOverride,13,12,11,10,8].find(available)??-1;
  }
  get reverseLabel(){return this.buttonLabel(this.reverseButton)}
  bindReverse(button:number){
    if(button>=this.buttonCount||button===this.neutralButton||!this.spareButton(button))return false;
    this.reverseOverride=button;
    this.store();
    return true;
  }
  private spareButton(button:number){
    if(button<0||this.wheel||this.lookButtons.includes(button))return false;
    if(this.bindings)return !this.bindings.some(b=>'button' in b&&b.button===button);
    return button!==14&&button!==15&&!steps.some(([slot])=>slot===button);
  }
  bindNeutral(button:number){
    if(button===this.reverseButton||!this.spareButton(button))return false;
    this.neutralButton=this.neutralButton===button?-1:button;
    this.store();
    return true;
  }
  get neutralLabel(){return this.buttonLabel(this.neutralButton)}
  bindLook(index:number,button:number,protectReverse=false){
    if(protectReverse&&button===this.reverseButton)return false;
    if(button===this.reverseOverride||button===this.neutralButton||button<0||index<0||index>=4||this.wheel||this.fallback||
       steps.some(([slot])=>slot===button))return false;
    const old=this.lookButtons.indexOf(button);
    if(old>=0)this.lookButtons[old]=this.lookButtons[index];
    this.lookButtons[index]=old===index?-1:button;
    this.store();
    return true;
  }
  lookLabel(index:number){
    return this.buttonLabel(this.lookButtons[index]);
  }
  private buttonLabel(button:number){
    return button<0?'—':({8:'View',10:'LS',11:'RS',12:'D-pad ↑',13:'D-pad ↓',14:'D-pad ←',15:'D-pad →'} as Record<number,string>)[button]??'B'+(button+1);
  }
  steer = 0;
  gas = 0;
  brake = 0;
  connected = false;
  deviceChanged = false;
  labels = prompts.generic;
  fallback = false;
  setup?: PadSetup;
  private bindings?: Binding[];
  private storageKey = '';
  private deviceId = '';

  gearSlots=[2,0,3,1];
  gearLabel(index:number){return this.labels[steps[this.gearSlots[index]][1]]}
  bindGear(index:number,slot:number){
    const other=this.gearSlots.indexOf(slot);
    if(other<0)return false;
    this.gearSlots[other]=this.gearSlots[index];
    this.gearSlots[index]=slot;
    this.store();
    return true;
  }
  private order = steps.map((_,i)=>i);
  sensitivity = 100;
  deadzone = 9.5;
  vibration = true;
  private get prefsKey(){ return this.storageKey+'.preferences' }
  private refreshLabels(){
    const physical = promptsFor(this.deviceId);
    this.labels = {...physical};
    steps.forEach(([,key],i)=>this.labels[key]=physical[steps[this.order[i]][1]]);
  }
  private store(){
    this.updateReverse();
    this.refreshLabels();
    try {
      localStorage.setItem(this.prefsKey, JSON.stringify({reverseOverride:this.reverseOverride,neutralButton:this.neutralButton,gearSlots:this.gearSlots,lookStick:this.lookStick,lookButtons:this.lookButtons,order:this.order,sensitivity:this.sensitivity,deadzone:this.deadzone,vibration:this.vibration}));
    } catch { /* Session only */ }
  }
  private load(buttonCount:number){
    this.buttonCount=buttonCount;
    this.lookButtons.fill(-1);
    this.lookStick='Right';
    this.neutralButton=-1;
    this.reverseOverride=-1;
    this.gearSlots=[2,0,3,1];
    this.order=steps.map((_,i)=>i);
    this.deadzone=9.5;
    this.sensitivity=100;
    this.vibration=true;
    try {
      const cfg=JSON.parse(localStorage.getItem(this.prefsKey)??'null');
      if(Array.isArray(cfg?.gearSlots)&&cfg.gearSlots.length===4&&this.gearSlots.every(i=>cfg.gearSlots.includes(i)))
        this.gearSlots=cfg.gearSlots;
      if(cfg && Array.isArray(cfg.order) && cfg.order.length===steps.length &&
          this.order.every(i=>cfg.order.includes(i)))this.order=cfg.order;
      if(!this.fallback&&Array.isArray(cfg?.lookButtons)&&cfg.lookButtons.length===4&&
        cfg.lookButtons.every((v:number,i:number)=>v===-1||(Number.isInteger(v)&&v>=0&&v<buttonCount&&
          !steps.some(([slot])=>slot===v)&&cfg.lookButtons.indexOf(v)===i)))this.lookButtons=cfg.lookButtons;
      if(Number.isInteger(cfg?.neutralButton)&&cfg.neutralButton<buttonCount&&this.spareButton(cfg.neutralButton))
        this.neutralButton=cfg.neutralButton;
      if(Number.isInteger(cfg?.reverseOverride)&&cfg.reverseOverride<buttonCount&&
         cfg.reverseOverride!==this.neutralButton&&this.spareButton(cfg.reverseOverride))
        this.reverseOverride=cfg.reverseOverride;
      if(this.dualStick&&(cfg?.lookStick==='Left'||cfg?.lookStick==='Off'))this.lookStick=cfg.lookStick;
      if(typeof cfg?.vibration==='boolean')this.vibration=cfg.vibration;
      if(Number.isFinite(cfg?.deadzone) && cfg.deadzone>=0 && cfg.deadzone<=40)this.deadzone=cfg.deadzone;
      if(Number.isFinite(cfg?.sensitivity) && cfg.sensitivity>=50 && cfg.sensitivity<=150)this.sensitivity=cfg.sensitivity;
    } catch { /* Session only */ }
    this.updateReverse();
    this.refreshLabels();
  }
  toggleVibration(){
    this.vibration=!this.vibration;
    this.store();
  }
  tune(field:'deadzone'|'sensitivity', n:number){
    this[field]=field==='deadzone'?Math.max(0,Math.min(40,n)):Math.max(50,Math.min(150,n));
    this.store();
  }
  swap(a:number,b:number){
    // Move the held state with the binding. The button that completed a
    // swap must not immediately confirm, cancel or pause on the next poll.
    const first=1<<steps[a][0],second=1<<steps[b][0];
    if(Boolean(this.previous&first)!==Boolean(this.previous&second))this.previous^=first|second;
    [this.order[a],this.order[b]]=[this.order[b],this.order[a]];
    this.store();
  }
  reset(){
    this.save();
    this.neutralButton=-1;
    this.reverseOverride=-1;
    this.gearSlots=[2,0,3,1];
    this.order=steps.map((_,i)=>i);
    this.deadzone=9.5; this.sensitivity=100; this.vibration=true;
    this.lookStick='Right';this.lookButtons.fill(-1);
    this.store();
  }
  calibrationPrompt(){return this.setup?.prompt(promptsFor(this.deviceId))}

  save(bindings?: Binding[]) {
    this.bindings = bindings;
    this.updateReverse();
    if(this.neutralButton>=0&&!this.spareButton(this.neutralButton)){this.neutralButton=-1;this.store()}
    this.setup = undefined;
    try {
      if (bindings) localStorage.setItem(this.storageKey, JSON.stringify(bindings));
      else localStorage.removeItem(this.storageKey);
    } catch { /* The layout still works for this session. */ }
  }
  // Track bumpers before driving remaps so swapping gears never moves menu shortcuts.
  private bumpers = 0;
  tabDirection = 0;
  // Confirm, Back and Pause take precedence over optional tab shortcuts.
  tabAvailable(side:4|5){
    return this.order[0]!==side && this.order[1]!==side && this.order[8]!==side;
  }
  get wheel(){return this.deviceId==='Rolling Start wheel'}
  get shoulderLabels(){return promptsFor(this.deviceId)}
  private previous = 0;
  private edges = 0;
  private index = -1;

  held(button: number) { return Boolean(this.previous & (1 << button)); }
  pressed(button: number) { return Boolean(this.edges & (1 << button)); }

  poll(pads: (Gamepad | null)[], focused=true, wheelPreview=false) {
    const pad = pads.find(p => p?.connected && p.mapping === 'standard' && p.index === this.index)
      ?? pads.find(p => p?.connected && p.mapping === 'standard')
      ?? pads.find(p => raw(p) && this.fallback && p.index === this.index && p.id === this.deviceId)
      ?? pads.find(p => raw(p) && (p.buttons.some(b => b.pressed) ||
        Math.abs(p.axes[0]) > .6 || Math.abs(p.axes[1]) > .6));
    this.connected = !!pad;
    const id = pad?.id ?? '';
    const fallback = !!pad && !pad.mapping;
    this.deviceChanged = id !== this.deviceId || fallback !== this.fallback || (pad?.index ?? -1) !== this.index;
    if (this.deviceChanged) {
      this.previous = this.bumpers = 0;
      this.setup = undefined;
      this.fallback = fallback;
      this.bindings = undefined;
      this.deviceId = id;
      if (pad) {
        this.storageKey = JSON.stringify([fallback?'rolling-start-pad-v1':'rolling-start-standard-v1',id,pad.axes.length,pad.buttons.length]);
        if(fallback)this.bindings = readBindings(this.storageKey,pad);
        this.dualStick=!this.wheel&&!fallback&&pad.axes.length>=4;
        if(this.wheel){
          this.gearSlots=[2,0,3,1];
          this.order=steps.map((_,i)=>i);
          this.labels={...prompts.generic,gas:'Gas',brake:'Brake',down:'Shift down',up:'Shift up',confirm:'Select',back:'Back',pause:'Pause'};
          this.vibration=false;
        }else this.load(pad.buttons.length);
      } else this.labels = prompts.generic;
    }
    this.buttonDown=-1;
    this.tabDirection = 0;
    this.lookYaw = this.steer = this.gas = this.brake = this.edges = 0;
    if (!pad) {
      this.index = -1;
      this.previous = 0;
      return;
    }

    this.index = pad.index;
    let down = 0, bumpers = 0;
    if (this.setup) {
      this.previous = 0;
      if (!focused) return pad;
      const result = this.setup.sample(pad);
      if (result) this.save(result);
      return pad;
    }
    for (let i=0; i<steps.length; i++) {
      const slot = steps[i][0], physical = this.order[i];
      const button = pad.buttons[steps[physical][0]];
      const v = this.bindings ? value(pad,this.bindings[physical]) : button?.value ?? 0;
      if (slot===7) this.gas=v;
      else if (slot===6) this.brake=v;
      if (this.bindings ? v>.5 : button?.pressed || v>.5) {
        down |= 1 << slot;
        if (physical===4 || physical===5) bumpers |= 1 << physical;
      }
    }
    if(this.wheel)for(let i=21;i<=24;i++)if(pad.buttons[i]?.pressed)down|=1<<i;
    const neutral=pad.buttons[this.wheel?25:this.neutralButton];
    if(neutral&&(neutral.pressed||neutral.value>.5))down|=1<<25;
    // Sample the physical button before stick movement is translated into menu arrows.
    const reverse=!this.wheel&&pad.buttons[this.reverseButton];
    if(reverse&&(reverse.pressed||reverse.value>.5))down|=1<<26;
    const tapped=bumpers & ~this.bumpers;
    this.tabDirection=Number(!!(tapped & 32) && this.tabAvailable(5))-Number(!!(tapped & 16) && this.tabAvailable(4));
    this.bumpers=bumpers;
    if (!this.bindings) for(let i=12;i<16;i++) if(pad.buttons[i]?.pressed)down |= 1<<i;
    const swap=this.dualStick&&this.lookStick==='Left';
    const axis = pad.axes[swap?2:0] ?? 0;
    const dead=this.deadzone/100;
    const travel=Math.min(1,Math.max(0,(Math.abs(axis)-dead)/(1-dead)));
    const x=Math.pow(travel,100/this.sensitivity);
    // Physical arrows remain menu inputs even if assigned to glances.
    const direction = Number(!!(down & (1<<15))&&!this.lookButtons.includes(15))
      - Number(!!(down & (1<<14))&&!this.lookButtons.includes(14));
    this.steer = this.wheel ? axis : direction || Math.sign(axis) * x * (.65 + .35 * x);
    // Turning the rim or pressing a pedal during setup must not change tabs.
    if(!wheelPreview){
      if (pad.axes[0] < -.6) down |= 1<<14;
      if (pad.axes[0] > .6) down |= 1<<15;
      if ((pad.axes[1] ?? 0) < -.6) down |= 1<<12;
      if ((pad.axes[1] ?? 0) > .6) down |= 1<<13;
    }
    this.edges = down & ~this.previous;
    this.previous = down;
    if (!focused) {
      this.tabDirection=this.edges=this.steer=this.gas=this.brake=0;
      return pad;
    }
    this.buttonDown=pad.buttons.findIndex(b=>b.pressed||b.value>.5);
    const look=(i:number)=>{
      const button=pad.buttons[this.wheel?17+i:this.lookButtons[i]];
      return Number(!!button&&(button.pressed||button.value>.5));
    };
    const left=look(0),right=look(1),behind=look(2),forward=look(3);
    if(left||right||behind||forward){
      if(left!==right||behind!==forward)this.lookYaw=Math.atan2(right-left,forward-behind);
    }else if(this.dualStick&&this.lookStick!=='Off'){
      const x=pad.axes[swap?0:2], y=pad.axes[swap?1:3];
      const strength=Math.min(1,Math.max(0,(Math.hypot(x,y)-.18)/.72));
      if(strength>0){
        const angle=Math.atan2(x,-y);
        // Keep the rear direction continuous as the stick crosses straight down.
        const gain=strength*strength*(3-2*strength);
        this.lookYaw=angle*gain+Math.sign(angle)*(1-gain)*Math.PI*Math.max(0,Math.abs(angle)*2/Math.PI-1);
      }
    }
    if(this.wheel)return pad;
    const pedal = (v:number) => Math.max(0, (v - .025) / .975);
    this.gas = pedal(this.gas);
    this.brake = pedal(this.brake);
    return pad;
  }
}
