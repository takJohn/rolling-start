import {RacePad} from './pad';
import {GearSelector,shifting} from './shifter';
import {layout,gearKeys} from './keyboard';
import type {InputState,PlayerCarPhysics} from './physics';

export const layouts=['Horizontal','Vertical','Auto'] as const;
export type Layout=typeof layouts[number];
export function sideBySide(layout:Layout,w:number,h:number){
  // Stack the views on standard screens. Use side by side from 21:9 upwards.
  return layout==='Vertical'||(layout==='Auto'&&w*3>=h*7);
}
export function savedLayout():Layout{
  try{return layouts.find(v=>v===localStorage.getItem('rollingstart.split.layout'))??'Auto'}catch{return 'Auto'}
}
export type Device={index:number;id:string};
export function sameDevice(a:Device,b:Device){return a.index===b.index&&a.id===b.id}
export const arrows={gas:'ArrowUp',brake:'ArrowDown',left:'ArrowLeft',right:'ArrowRight',down:['Comma'],up:['Period'],camera:'Slash',back:'ShiftRight'};
export const wasd={gas:'KeyW',brake:'KeyS',left:'KeyA',right:'KeyD',down:['KeyQ'],up:['KeyE'],camera:'KeyC',back:'Space'};

export class Seat {
  device?:Device;
  pad=new RacePad();
  camera=0;
  look=false;
  private selector=new GearSelector();
  private neutral=false;
  private blocked=0;
  private source:(Gamepad|null)[]=[null];
  poll(pads:Gamepad[],focused:boolean){
    const d=this.device;
    this.source[0]=d?pads.find(p=>sameDevice(d,p))??null:null;
    this.pad.poll(this.source,focused,false,true);
    return !d||this.pad.connected;
  }
  reset(){
    this.neutral=false;
    this.selector=new GearSelector();
    this.arm();
  }
  arm(){
    this.blocked=0;
    for(let i=0;i<4;i++)if(this.pad.held(i))this.blocked|=1<<i;
  }
  read(keys:Set<string>,pressed:Set<string>,shared:boolean,index:number,manual:boolean,player:PlayerCarPhysics):InputState{
    const p=this.pad,keyboard=!this.device,k=shared?(index?wasd:arrows):layout;
    const held=(code:string)=>keyboard&&keys.has(code),tap=(code:string)=>keyboard&&pressed.has(code);
    const gas=held(k.gas)?1:p.gas,brake=held(k.brake)?1:p.brake;
    const direct=manual&&shifting!=='Sequential'&&!shared;
    if(tap(k.camera)||p.pressed(direct?5:3))this.camera=(this.camera+1)%4;
    this.look=held(k.back)||p.held(direct?4:1);
    const up=k.up.some(tap)||(!direct&&p.pressed(5));
    const down=k.down.some(tap)||(!direct&&p.pressed(4));
    let selectedGear:number|undefined;
    if(direct){
      let mask=0,gear:number|undefined;
      for(let i=0;i<4;i++){
        const slot=p.gearSlots[i],code=layout[gearKeys[i]];
        if(!p.held(slot))this.blocked&=~(1<<slot);
        if(held(code)||(p.held(slot)&&!(this.blocked&(1<<slot))))mask|=1<<(i+1);
        if(tap(code)||p.pressed(slot))gear=i+1;
      }
      const reverse=player.canChangeDirection&&p.pressed(26);
      if(gear||up||down||reverse)this.neutral=false;
      if(shifting==='H-Shifter · Hold'&&(tap(layout.neutral)||p.pressed(25)))this.neutral=true;
      selectedGear=this.neutral?0:this.selector.select(gear,mask);
      if(reverse||
        (selectedGear===0&&((player.reversing&&p.held(26))||((player.reversing||player.canChangeDirection)&&k.down.some(held)))))selectedGear=-1;
    }
    return {throttle:gas>.05,brake:brake>.05,gasAmount:gas,brakeAmount:brake,
      left:held(k.left),right:held(k.right),steerAxis:keyboard?undefined:p.steer,
      shiftUpPressed:up,shiftDownPressed:down,selectedGear};
  }
}
