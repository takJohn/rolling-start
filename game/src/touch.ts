// Adapted from @creativedrewy's touch wheel and pedals (rolling-start#1).
const defaultLevel=1; // Quick
let level=defaultLevel;
try {
  const saved=localStorage.getItem('rollingstart.touch');
  if(saved==='0'||saved==='1'||saved==='2')level=Number(saved);
} catch {}
export function touchLevel(){return level}
function setTouchLevel(value:number){
  level=value;
  try {localStorage.setItem('rollingstart.touch',String(level))} catch {}
}
export function cycleTouchLevel(){setTouchLevel((level+1)%3)}
export function resetTouchLevel(){setTouchLevel(defaultLevel)}

export function steering(origin:number,x:number,width:number,height:number,setting=level){
  // Reserve space for a thumb at the screen edge. Use the same travel in
  // both directions and let short swipes near the bezel reach full lock.
  const normal=Math.min(145, Math.min(width,height)*.21)*[1,.8,.62][setting];
  const travel=Math.min(normal,Math.max(1,origin*.8));
  const n=(x-origin)/travel;
  const a=Math.min(1,Math.max(0,(Math.abs(n)-.055)/.945));
  return Math.sign(n)*a*(.65+.35*a);
}

// Bridge the gap between pedals for a rolling thumb. The other pedal
// always wins on direct contact, even inside the release margin.
export function pedalAt(x:number,y:number,rects:DOMRect[],previous=-1){
  const inside=(r:DOMRect,pad:number)=>x>=r.left-pad && x<=r.right+pad && y>=r.top-pad && y<=r.bottom+pad;
  const hit=rects.findIndex(r=>inside(r,0));
  if(hit>=0)return hit;
  if(previous>=0 && inside(rects[previous],10))return previous;
  let best=-1, distance=10;
  rects.forEach((r,i)=>{
    const d=Math.hypot(Math.max(r.left-x,0,x-r.right),Math.max(r.top-y,0,y-r.bottom));
    if(d<distance){distance=d;best=i}
  });
  return best;
}

export class TouchControls {
  enabled=false;
  steer?:number;
  private mode='';
  private wheelId?:number;
  private origin=0;
  private layer=document.getElementById('touch-layer')!;
  private wheel=this.layer.querySelector<SVGElement>('.t-wheel svg')!;
  private pedals=[...this.layer.querySelectorAll<HTMLElement>('[data-pedal]')];
  private bounds?:DOMRect[];
  private pedal(x:number,y:number,previous?:HTMLElement|null){
    this.bounds??=this.pedals.map(p=>p.getBoundingClientRect());
    return this.pedals[pedalAt(x,y,this.bounds,previous?this.pedals.indexOf(previous):-1)];
  }
  private held=new Map<number,HTMLElement|null>();
  private camPointer?:number;
  private camStart=0;
  get lookingBack(){return this.camPointer!==undefined && performance.now()-this.camStart>=180}
  get gas(){return this.pedals[1].classList.contains('on')}
  get brake(){return this.pedals[0].classList.contains('on')}

  constructor(private action:(key:string)=>void){
    const enable=()=>{this.enabled=true;document.body.classList.add('touch-ui')};
    if(window.matchMedia('(pointer: coarse)').matches)enable();
    window.addEventListener('pointerdown',e=>{if(!this.enabled && e.pointerType==='touch')enable()},true);
    this.layer.addEventListener('pointerdown',e=>{
      e.preventDefault();
      if(this.mode==='runout'){this.action('Enter');return}
      const el=(e.target as Element).closest<HTMLElement>('[data-key],[data-pedal]') ?? this.pedal(e.clientX,e.clientY);
      if(!el && (e.clientX>=innerWidth*.45 || this.wheelId!==undefined))return;
      try{this.layer.setPointerCapture(e.pointerId)}catch{}
      if(el){
        this.hold(e.pointerId,el);
        if(el.dataset.key==='KeyC'){
          if(this.camPointer===undefined){
            this.camPointer=e.pointerId;
            this.camStart=performance.now();
          }
        }else if(el.dataset.key)this.action(el.dataset.key);
      }else{
        this.wheelId=e.pointerId;
        this.origin=e.clientX;
        this.steer=0;
        this.layer.classList.add('steering');
      }
    });
    this.layer.addEventListener('pointermove',e=>{
      if(e.pointerId===this.wheelId){
        this.steer=steering(this.origin,e.clientX,innerWidth,innerHeight);
        this.wheel.style.transform='rotate('+this.steer*150+'deg)';
      }else if(this.held.has(e.pointerId) && !this.held.get(e.pointerId)?.dataset.key){
        const pedal=this.pedal(e.clientX,e.clientY,this.held.get(e.pointerId));
        this.hold(e.pointerId,pedal??null);
      }
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'] as const)
      this.layer.addEventListener(type,e=>this.end(e.pointerId,type==='pointerup'));
    let landscape=innerWidth>innerHeight;
    window.addEventListener('resize',()=>{
      this.bounds=undefined;
      // Some browsers only dispatch resize on rotation. Browser chrome
      // changing height alone should never interrupt a held pedal.
      if(landscape!==(innerWidth>innerHeight))this.clear();
      landscape=innerWidth>innerHeight;
    });
    window.addEventListener('blur',()=>this.clear());
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.clear()});
    screen.orientation?.addEventListener?.('change',()=>this.clear());
  }

  private hold(id:number,el:HTMLElement|null){
    const prev=this.held.get(id);
    if(prev===el)return;
    this.held.set(id,el);
    if(prev && ![...this.held.values()].includes(prev))prev.classList.remove('on');
    if(el?.dataset.pedal==='KeyX' && !this.brake)this.action('KeyX');
    el?.classList.add('on');
  }
  private end(id:number,released=false){
    if(id===this.camPointer){
      const tap=released && !this.lookingBack;
      this.camPointer=undefined;
      if(tap)this.action('KeyC');
    }
    if(id===this.wheelId){
      this.steer=this.wheelId=undefined;
      this.layer.classList.remove('steering');
      this.wheel.style.transform='rotate(0deg)';
    }
    if(this.held.has(id)){this.hold(id,null);this.held.delete(id)}
  }
  clear(){
    this.bounds=undefined;
    if(this.wheelId!==undefined)this.end(this.wheelId);
    for(const id of this.held.keys())this.end(id);
  }
  sync(phase:string,blocked:boolean,manual:boolean,practice:boolean){
    const next=blocked || !this.enabled ? '' : phase==='runout' ? 'runout' :
      phase==='racing'||phase==='countdown' ? (manual?'mt':'at')+(practice?'-practice':'') : '';
    if(next===this.mode)return;
    this.clear();
    this.mode=next;
    this.layer.classList.toggle('show',!!next);
    this.layer.classList.toggle('runout',next==='runout');
    this.layer.classList.toggle('mt',manual);
    this.layer.classList.toggle('practice',practice);
  }
}
