export const actions=['Select','Back / Look back','Retry','Camera','Shift down','Shift up','Pause','Up','Down','Left','Right'];
const slots=[0,1,2,3,4,5,9,12,13,14,15];
export const defaults={dead:2,curve:100,lock:100,gasDead:3,gasMax:100,brakeDead:3,brakeMax:100,strength:2,texture:50};
export type Tune=typeof defaults;
type Range={i:number,rest:number,end:number};
export type Profile={left:Range,right:Range,gas:Range,brake:Range,buttons:number[],tune:Tune};
export const identity=(p:Gamepad)=>JSON.stringify([p.id,p.axes.length,p.buttons.length,p.mapping]);
export const sample=(p:Gamepad)=>[...p.axes,...p.buttons.map(b=>b.value)];
export const clamp=(x:number)=>Math.max(0,Math.min(1,x));
export function capture(p:Gamepad,rest:number[],done:Range[]){
  const values=sample(p);
  const left=done[0];
  const move=values.map((end,i)=>({i,rest:rest[i],end})).filter(({i,end,rest})=>{
    if(done.length<2&&i>=p.axes.length)return false;
    if(Math.abs(end-rest)<.25)return false;
    if(done.length===1)return i===left.i&&(end-rest)*(left.end-rest)<0;
    if(done.length>1&&i===left.i)return false;
    return !done.some(r=>i===r.i&&(end-rest)*(r.end-rest)>0);
  }).sort((a,b)=>Math.abs(b.end-b.rest)-Math.abs(a.end-a.rest));
  if(!move.length)return;
  return move[0];
}
export function valid(p:Gamepad,c:Profile){
  const ranges=[c.left,c.right,c.gas,c.brake];
  return !!c.tune&&Array.isArray(c.buttons)&&ranges.every(r=>r&&Number.isInteger(r.i)&&r.i>=0&&r.i<p.axes.length+p.buttons.length&&
    Math.abs(r.end)<=1&&Math.abs(r.rest)<=1&&Math.abs(r.end-r.rest)>=.25)&&
    c.left.i===c.right.i&&c.left.i<p.axes.length&&c.left.rest===c.right.rest&&
    (c.left.end-c.left.rest)*(c.right.end-c.right.rest)<0&&
    c.gas.i!==c.left.i&&c.brake.i!==c.left.i&&
    (c.gas.i!==c.brake.i||(c.gas.end-c.gas.rest)*(c.brake.end-c.brake.rest)<0)&&
    c.buttons.length===slots.length&&c.buttons.every(i=>Number.isInteger(i)&&i>=-1&&i<p.buttons.length)&&
    Object.keys(defaults).every(k=>Number.isFinite(c.tune[k as keyof Tune]))&&
    c.tune.strength>=0&&c.tune.strength<=8&&c.tune.texture>=0&&c.tune.texture<=100&&
    c.tune.dead>=0&&c.tune.lock>c.tune.dead&&c.tune.curve>0&&
    c.tune.gasMax>c.tune.gasDead&&c.tune.brakeMax>c.tune.brakeDead;
}
export function response(v:number,t:Tune){
  return Math.sign(v)*Math.pow(clamp((Math.abs(v)*100-t.dead)/(t.lock-t.dead)),100/t.curve);
}
export function read(p:Gamepad,c:Profile){
  const t=c.tune;
  const value=(r:Range)=>r.i<p.axes.length?p.axes[r.i]:p.buttons[r.i-p.axes.length].value;
  const part=(r:Range)=>clamp((value(r)-r.rest)/(r.end-r.rest));
  const raw=part(c.right)-part(c.left);
  return {raw,steer:response(raw,t),gas:clamp((100*part(c.gas)-t.gasDead)/(t.gasMax-t.gasDead)),
    brake:clamp((100*part(c.brake)-t.brakeDead)/(t.brakeMax-t.brakeDead))};
}
// Feed the same menu, race, and initials paths as a pad. Never expose a pedal
// to menu navigation as a second stick, or duplicate a real device's rumble.
export function mapped(p:Gamepad,c:Profile){
  const {steer,gas,brake}=read(p,c);
  const buttons=Array.from({length:17},(_,i)=>{
    const value=i===7?gas:i===6?brake:p.buttons[c.buttons[slots.indexOf(i)]]?.value??0;
    return {value,pressed:value>.5,touched:value>0};
  });
  return {id:'Rolling Start wheel',index:p.index,connected:true,mapping:'standard',timestamp:p.timestamp,axes:[steer,0],buttons} as unknown as Gamepad;
}
