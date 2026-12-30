// OpenFFBoard single-axis PID layout (usb_hid_1ffb_desc.c, ffb_defs.h).
// Never send generic PID packets to an unknown wheel. Never reset the base,
// change global gain, or use an infinite effect. Each start expires in 75 ms.
type Report={reportId:number,items:{reportCount:number,reportSize:number}[]};
export interface Base {
  vendorId:number; productId:number; productName?:string; opened?:boolean;
  collections:{inputReports?:Report[],outputReports:Report[],featureReports:Report[]}[];
  open():Promise<void>; close():Promise<void>;
  sendReport(id:number,data:Uint8Array):Promise<void>;
  sendFeatureReport(id:number,data:Uint8Array):Promise<void>;
  receiveFeatureReport(id:number):Promise<DataView>;
}
interface HID extends EventTarget {
  requestDevice(options:{filters:typeof filter[]}):Promise<Base[]>;
}
const filter={vendorId:0x1209,productId:0xffb0};
export function hid(){return (navigator as Navigator & {hid?:HID}).hid}
export function supported(d:Base){
  const size=(reports:Report[],id:number)=>reports.find(r=>r.reportId===id)?.items.reduce((n,i)=>n+i.reportCount*i.reportSize,0);
  return d.vendorId===filter.vendorId && d.productId===filter.productId &&
    d.collections.some(({outputReports:o,featureReports:f})=>
      size(o,1)===136 && size(o,5)===24 && size(o,10)===24 && size(o,11)===8 &&
      size(f,17)===24 && size(f,18)===32);
}
export async function chooseBase(){
  const [base]=await hid()!.requestDevice({filters:[filter]});
  if(!base||!supported(base))throw Error('Select a compatible single-axis OpenFFBoard base.');
  return base;
}
export class Force {
  protected slot=0;
  private pending=false;
  private running=false;
  private serial=0;
  private last=-Infinity;
  private previous=0;
  private kick=0;
  private closed=false;
  direction=0;
  constructor(readonly base:Base,private fault:()=>void,private readonly profile={cap:8,test:.015,surface:0}){}
  private write(id:number,...data:number[]){return this.base.sendReport(id,Uint8Array.from(data))}
  async init(){
    if(!supported(this.base))throw Error('Unsupported wheel report layout.');
    await this.base.open();
    await this.base.sendFeatureReport(17,Uint8Array.of(1,0,0));
    const r=await this.base.receiveFeatureReport(18);
    // WebHID includes the report ID for numbered feature reports.
    if(r.byteLength!==5||r.getUint8(0)!==18||r.getUint8(2)!==1||!r.getUint8(1))throw Error('No free effect slot.');
    this.slot=r.getUint8(1);
    await this.write(1,this.slot,1,75,0,0,0,0,0,0,0,255,0,3,0x28,0x23,0,0);
    await this.write(5,this.slot,0,0);
  }
  protected setLevel(n:number){return this.write(5,this.slot,n&255,n>>8)}
  protected start(){return this.write(10,this.slot,1,1)}
  protected halt(){return this.write(10,this.slot,3,0)}
  protected release(){return this.write(11,this.slot)}
  private async pulse(amount:number){
    if(!this.slot||this.pending||this.closed||!Number.isFinite(amount))return false;
    const ticket=this.serial;
    this.pending=true;
    try{
      const limit=this.profile.cap/100;
      const n=Math.round(32767*Math.min(limit,Math.max(-limit,amount)));
      await this.setLevel(n);
      if(ticket!==this.serial)return false;
      this.running=true;
      await this.start();
      return ticket===this.serial;
    }catch{if(!this.closed)this.fault();return false}
    finally{this.pending=false}
  }
  test(){this.direction=0;return this.pulse(this.profile.test)}
  stop(){
    if(!this.pending&&!this.running)return;
    this.serial++;
    this.previous=this.kick=0;
    this.last=-Infinity;
    if(!this.running)return;
    this.running=false;
    void this.halt().catch(()=>{if(!this.closed)this.fault()});
  }
  async close(){
    this.closed=true;
    this.stop();
    if(this.slot)await this.release().catch(()=>{});
    await this.base.close().catch(()=>{});
  }
  drive(now:number,steer:number,speed:number,slip:number,kerb:boolean,impact:number,strength:number,texture:number){
    if(!this.direction||strength<=0||speed<1||!Number.isFinite(steer+speed+slip+impact+strength+texture)){this.stop();return}
    if(Math.abs(impact)>Math.abs(this.kick))this.kick=impact;
    if(this.pending||now-this.last<20)return;
    const dt=Math.max(.02,Math.min(.08,(now-this.last)/1000));
    const damping=now-this.last>100?0:(steer-this.previous)*.035/dt;
    this.previous=steer;
    this.last=now;
    const load=Math.min(1,speed/40)*(1-.7*Math.min(1,Math.abs(slip)));
    // Small speed-dependent surface ripple on the direct-drive profile.
    const surface=this.profile.surface*Math.min(speed/55,1)*Math.sin(now*.051);
    const road=(kerb?.16*Math.sin(now*.088):surface)+this.kick*.42;
    this.kick*=.58;
    const force=-(load*steer+Math.max(-.25,Math.min(.25,damping)))+road*texture/100;
    void this.pulse(this.direction*Math.max(-1,Math.min(1,force))*Math.min(strength,this.profile.cap)/100);
  }
}
