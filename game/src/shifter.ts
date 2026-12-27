const modes = ['Sequential','H-Shifter · Hold','H-Shifter · Neutral'] as const;
const key='rollingstart.shifter';
export let shifting:typeof modes[number]='Sequential';
try { shifting=modes.find(mode=>mode===localStorage.getItem(key))??'Sequential' } catch { /* Session only */ }

export function changeShifting(reset=false){
  shifting=reset?'Sequential':modes[(modes.indexOf(shifting)+1)%modes.length];
  try { localStorage.setItem(key,shifting) } catch { /* Session only */ }
}
export function shiftHelp(){
  return shifting==='Sequential'?'Shift up or down one gear at a time.':
    shifting==='H-Shifter · Hold'?'Tap a gear to keep it engaged. Bind Neutral below to coast until you select a gear.':
    'Hold a gear to drive. Release to coast in neutral.';
}

// Prefer the newest press while two gates overlap, then fall back to the one still held.
export class GearSelector {
  private last=0;
  select(pressed:number|undefined,held:number){
    if(pressed)this.last=pressed;
    if(shifting==='H-Shifter · Neutral'){
      if(!(held & (1<<this.last)))this.last=held?31-Math.clz32(held):0;
      return this.last;
    }
    return pressed;
  }
}
