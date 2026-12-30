import {storageCourse} from './courseStorage';
import * as THREE from 'three';
import type {PlayerCarPhysics} from './physics';
import {formatTime,formatDelta} from './hud';

type Lap={time:number,ticks?:number,splits:number[],stride:number,frames:Float32Array};
const memory=new Map<string,Lap>();
const MAX_RECORDING_VALUES=27001*8; // 27,000 intervals plus the starting pose
let db:Promise<IDBDatabase>|undefined;
function database(){
  return db??=new Promise<IDBDatabase>((resolve,reject)=>{
    const request=indexedDB.open('rollingstart.ghosts',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('laps');
    request.onsuccess=()=>{
      const connection=request.result;
      connection.onversionchange=()=>{connection.close();db=undefined};
      connection.onclose=()=>{db=undefined};
      resolve(connection);
    };
    request.onerror=()=>reject(request.error);
  }).catch(error=>{db=undefined;throw error});
}
function valid(lap:Lap|undefined,practice:boolean):lap is Lap{
  if(!lap)return false;
  const {time,stride,frames,splits,ticks}=lap;
  if(!Number.isFinite(time)||time<=0||!Number.isSafeInteger(stride)||stride<4||
    !Number.isInteger(Math.log2(stride))||!(frames instanceof Float32Array)||
    frames.length<16||frames.length>MAX_RECORDING_VALUES||frames.length%8!==0||
    !Array.isArray(splits)||splits.at(-1)!==time||frames[7]!==0)return false;
  for(let i=0;i<splits.length;i++)
    if(!Number.isFinite(splits[i])||splits[i]<=(i?splits[i-1]:0))return false;
  // Older section records stored interpolated gate time only, within one
  // simulation tick of the recording duration.
  const duration=time*120, intervals=frames.length/8-1;
  if(ticks!==undefined){
    if(!Number.isSafeInteger(ticks)||Math.abs(duration-ticks)>1.000001||
      intervals!==Math.ceil(ticks/stride))return false;
  }else if(practice){
    if(duration<(intervals-1)*stride-1e-6||duration>intervals*stride+1.000001)return false;
  }else if(intervals!==Math.ceil(Math.round(duration)/stride))return false;
  for(let i=0;i<frames.length;i+=8){
    for(let j=i;j<i+8;j++)if(!Number.isFinite(frames[j]))return false;
    const norm=frames[i+3]**2+frames[i+4]**2+frames[i+5]**2+frames[i+6]**2;
    if(Math.abs(norm-1)>.001)return false;
  }
  return true;
}
// Some earlier builds saved a section time without any replay frames.
function sectionTime(record:Lap|number|undefined){
  if(typeof record==='number')return Number.isFinite(record)&&record>0?record:Infinity;
  return valid(record,true)?record.time:Infinity;
}
async function save(key:string,lap:Lap,practice:boolean){
  const transaction=(await database()).transaction('laps','readwrite');
  // A put can succeed and still be rolled back when the transaction commits.
  return new Promise<void>((resolve,reject)=>{
    transaction.oncomplete=()=>resolve();
    transaction.onabort=()=>reject(transaction.error);
    const store=transaction.objectStore('laps');
    const prior=store.get(key);
    prior.onsuccess=()=>{
      const best=practice?sectionTime(prior.result):valid(prior.result,false)?prior.result.time:Infinity;
      if(lap.time<best || (typeof prior.result==='number'&&lap.time===best)){
        try{store.put(lap,key)}catch(error){reject(error)}
      }
    };
  });
}
export function recordKey(course:string,mirror:boolean,gear:string,attack:boolean){
  return ['rollingstart',attack?'attack':'arcade',storageCourse(course),mirror?'mirror':'standard',gear,'v1'].join('.');
}
const GHOST_OPACITY=.5;
type CarPaint=THREE.MeshBasicMaterial|THREE.MeshPhongMaterial;

function ghostPaint(source:CarPaint){
  // Keep the actual livery, lighting and glass. Cloning leaves the player's
  // live damage shader behind, so limit the shell's additive sky reflection.
  const mat=source.clone();
  if(mat instanceof THREE.MeshPhongMaterial && mat.envMap)mat.reflectivity=.1;
  mat.transparent=true;
  mat.opacity=GHOST_OPACITY;
  mat.depthWrite=false;
  mat.forceSinglePass=true;
  return mat;
}

export class Attack {
  private key='';
  private best?:Lap;
  private furthest?:Float32Array;
  private useBest(lap?:Lap){
    this.best=lap;
    this.furthest=undefined;
    if(!lap)return;
    // Distances may decrease during a spin or reverse. Search the first
    // crossing, but interpolate between the two original recorded poses.
    const a=lap.frames;
    for(let i=1;i<a.length/8;i++){
      if(a[i*8+7]>=a[i*8-1])continue;
      const max=this.furthest=new Float32Array(a.length/8);
      for(let j=1;j<max.length;j++)max[j]=Math.max(max[j-1],a[j*8+7]);
      break;
    }
  }
  private splits:number[]=[];
  // Keep one recording buffer across retries. Saved laps own an exact-sized copy.
  private frames=new Float32Array(0);
  private used=0;
  private q=new THREE.Quaternion();
  private v=new THREE.Vector3();
  private ghost?:THREE.Object3D;
  private playerPosition?:THREE.Vector3;
  private paints:CarPaint[]=[];
  private panel=document.createElement('div');
  private fields=['lap','time','delta','best','sector','sectorTime','split','gap'].map(()=>document.createElement('b'));
  private delta='';
  splitDelta?:number;
  private last=0;
  private ticks=0;
  private stride=4;
  private progress=0;
  private startDistance=0;
  private enabled=false;
  time=0;
  count=0;
  fastest=Infinity;
  // Completed lap splits are immutable. Keep just the timing arrays, never extra ghosts.
  private prior?:number[];
  private first?:number[];
  private quickest?:number[];
  private quickestNumber=0;
  results(){
    const lap=this.quickest??[];
    const reference=this.prior??(this.count>1?this.first:undefined);
    const duration=(a:number[],i:number)=>Math.round(a[i]*120)-Math.round((a[i-1]??0)*120);
    const sectors=lap.map((_,i)=>({
      time:duration(lap,i)/120,
      comparison:reference?.length===lap.length?duration(reference,i)/120:undefined
    }));
    return {sectors,number:this.quickestNumber,previous:this.prior?.at(-1),
      reference:reference?.at(-1),count:this.count,fastest:this.fastest,pb:this.pb};
  }
  get lastLap(){return this.last}
  private practice=false;
  private timeOnly=Infinity;
  get pb(){return Math.min(this.timeOnly,this.best?.time??Infinity)}
  constructor(private warnSave?:(record:string)=>void){
    this.panel.id='attack-clock';
    const [lap,time,delta,best,sector,sectorTime,split,gap]=this.fields;
    const row=(kind:string,...items:(string|HTMLElement)[])=>{
      const el=document.createElement('div');
      el.className=kind;
      el.append(...items);
      return el;
    };
    const readings=document.createElement('div');
    readings.className='attack-readings';
    readings.append(
      row('attack-primary',time,delta),
      row('attack-reference','Best',best,sector,sectorTime),
      row('attack-split','Split',split,gap)
    );
    this.panel.append(row('instrument-title','Time Attack',lap),readings);
    split.parentElement!.hidden=true;
    document.querySelector('.hud-top')!.prepend(this.panel);
  }
  async savedTime(key:string,practice=false){
    const session=memory.get(key)?.time??Infinity;
    try{
      const request=(await database()).transaction('laps').objectStore('laps').get(key);
      return await new Promise<number>(resolve=>{
        request.onsuccess=()=>resolve(practice?Math.min(session,sectionTime(request.result)):
          valid(request.result,false)?Math.min(session,request.result.time):session);
        request.onerror=()=>resolve(session);
      });
    }catch{return session}
  }
  setGhostEnabled(enabled:boolean){
    this.enabled=enabled;
    if(!enabled)this.hideGhost();
  }
  hideGhost(){
    if(this.ghost)this.ghost.visible=false;
  }
  hide(){
    this.hideGhost();
    document.body.classList.remove('attack');
  }
  start(key:string,enabled:boolean,car:THREE.Object3D,p:PlayerCarPhysics,practice=false){
    this.practice=practice;
    this.timeOnly=Infinity;
    if(!practice)document.body.classList.add('attack');
    this.enabled=enabled;
    this.playerPosition=p.worldPos;
    this.key=key;
    this.time=this.last=this.count=this.ticks=0;
    this.delta='';this.stride=4;this.startDistance=p.totalDistance;this.progress=0;
    this.fastest=Infinity;
    this.splits=[];this.used=0;
    this.capture(p);
    this.useBest(memory.get(key));
    this.prior=this.best?.splits;
    this.first=this.quickest=undefined;
    this.quickestNumber=0;
    if(!this.ghost){
      this.ghost=car.clone();
      const paints=new Map<CarPaint,CarPaint>();
      // Draw the nearest surface into depth after scenery transparency, then
      // blend only that surface. Far wheels and backs of panels stay hidden.
      const depth=new THREE.MeshBasicMaterial({
        transparent:true,side:THREE.DoubleSide,colorWrite:false,depthWrite:true
      });
      depth.forceSinglePass=true;
      const surfaces:THREE.Mesh[]=[];
      this.ghost.traverse(o=>{
        if(o instanceof THREE.Mesh){
          // The ground shadow is a textured plane, not part of the chassis.
          if(o.geometry instanceof THREE.PlaneGeometry){o.visible=false;return}
          const source=o.material;
          if(!paints.has(source))paints.set(source,ghostPaint(source));
          surfaces.push(o);
          o.renderOrder=901;
          o.material=paints.get(source);
          o.castShadow=o.receiveShadow=false;
        }else if(o instanceof THREE.Sprite||o instanceof THREE.Light)o.visible=false;
      });
      for(const surface of surfaces){
        const mask=new THREE.Mesh(surface.geometry,depth);
        mask.renderOrder=900;
        surface.add(mask);
      }
      this.paints=Array.from(paints.values());
      car.parent!.add(this.ghost);
    }
    this.ghost.visible=false;
    database().then(db=>{
      const req=db.transaction('laps').objectStore('laps').get(key);
      req.onsuccess=()=>{
        const lap=req.result;
        if(this.key!==key)return;
        if(practice&&typeof lap==='number'){
          this.timeOnly=sectionTime(lap);
          if(this.timeOnly<(this.best?.time??Infinity))this.useBest();
          return;
        }
        if(!valid(lap,practice))return;
        if(!this.count)this.prior=lap.time<this.pb?lap.splits:this.prior;
        if(lap.time>=this.pb)return;
        this.useBest(lap);
        memory.set(key,lap);
      };
    }).catch(()=>{});
  }
  beginSection(p:PlayerCarPhysics){
    this.startDistance=p.totalDistance;
    this.used=0;
    this.capture(p);
  }
  private capture(p:PlayerCarPhysics){
    const a=p.worldPos,b=p.worldQuat;
    const i=this.used;
    if(i===this.frames.length){
      const next=new Float32Array(Math.min(MAX_RECORDING_VALUES,Math.max(2048*8,i*2)));
      next.set(this.frames);
      this.frames=next;
    }
    const f=this.frames;
    f[i]=a.x;f[i+1]=a.y;f[i+2]=a.z;
    f[i+3]=b.x;f[i+4]=b.y;f[i+5]=b.z;f[i+6]=b.w;
    f[i+7]=p.totalDistance-this.startDistance;
    this.used+=8;
  }
  step(p:PlayerCarPhysics,gate:boolean,finish:boolean,elapsed?:number){
    this.ticks++;
    this.time=elapsed??this.ticks/120;
    // Record at 30 Hz, independent of display rate. Bound stalled runs.
    this.progress=p.totalDistance-this.startDistance;
    if(this.ticks%this.stride===0){
      this.capture(p);
      if(this.used>=MAX_RECORDING_VALUES){
        // Keep every other pose in place. The destination trails the source.
        for(let i=16;i<this.used;i+=16)this.frames.copyWithin(i/2,i,i+8);
        this.used=(this.used+8)/2;
        this.stride*=2;
      }
    }
    if(!gate&&!finish)return false;
    const previous=this.best?.splits[this.splits.length];
    this.splitDelta=previous===undefined?undefined:this.time-previous;
    this.delta=previous===undefined?'':formatDelta(this.time-previous);
    this.splits.push(this.time);
    this.last=this.time;
    if(!finish)return false;
    const improved=this.time<this.pb || (!this.best&&this.time===this.timeOnly);
    if(!this.count)this.first=this.splits;
    if(this.time<this.fastest){
      this.fastest=this.time;
      this.quickest=this.splits;
      this.quickestNumber=this.count+1;
    }
    if(improved){
      if(this.ticks%this.stride)this.capture(p);
      const lap={time:this.time,ticks:this.ticks,splits:this.splits,stride:this.stride,frames:this.frames.slice(0,this.used)};
      this.useBest(lap);
      memory.set(this.key,lap);
      const label=this.practice?'Section time and ghost':'Time Attack lap and ghost';
      save(this.key,lap,this.practice).catch(()=>this.warnSave?.(label));
    }
    this.splits=[];this.used=0;this.startDistance=p.totalDistance;this.progress=0;this.stride=4;this.capture(p);
    this.count++;this.ticks=this.time=0;
    return improved;
  }
  private liveDelta(){
    if(!this.best||this.progress<=0)return '';
    const {frames:a,stride,time}=this.best;
    let lo=0,hi=a.length/8-1;
    if(hi<1)return '';
    while(hi-lo>1){
      const mid=(lo+hi)>>1;
      if((this.furthest?.[mid]??a[mid*8+7])<this.progress)lo=mid;
      else hi=mid;
    }
    const d=a[lo*8+7],span=a[hi*8+7]-d;
    const f=span>0?Math.min(1,(this.progress-d)/span):0;
    const t=lo*stride/120;
    return formatDelta(this.time-t-f*Math.min(stride/120,time-t));
  }
  render(running=true){
    this.setField(0,'Lap '+(this.count+1));
    this.setField(1,formatTime(this.time));
    this.setField(2,this.liveDelta());
    this.setField(3,this.best?formatTime(this.pb):'–:––.––');
    this.setField(4,'S'+(this.splits.length+1));
    this.setField(5,formatTime(this.time-(this.splits.at(-1)??0)));
    this.setField(6,this.last?formatTime(this.last):'');
    this.setField(7,this.delta);
    if(running)this.renderGhost();
    else this.hideGhost();
  }
  private setField(index:number,value:string){
    const el=this.fields[index];
    if(el.textContent===value)return;
    el.textContent=value;
    if(index===2||index===7){
      const tone=value.startsWith('-')?'gain':value.startsWith('+')?'loss':'';
      if(el.className!==tone)el.className=tone;
    }
    if(index===6)el.parentElement!.hidden=!value;
  }
  renderGhost(){
    const g=this.ghost!,a=this.best?.frames;
    g.visible=false;
    if(!this.enabled||!a?.length||this.time>=this.pb)return;
    const interval=this.best!.stride/120;
    // The finish may fall between two regular samples.
    const i=Math.min(a.length/8-2,Math.floor(this.ticks/this.best!.stride)),k=i*8;
    const span=k+16===a.length?this.pb-i*interval:interval;
    const t=THREE.MathUtils.clamp((this.time-i*interval)/span,0,1);
    g.position.fromArray(a,k).lerp(this.v.fromArray(a,k+8),t);
    g.quaternion.fromArray(a,k+3).slerp(this.q.fromArray(a,k+11),t);
    const separation=g.position.distanceTo(this.playerPosition!);
    const opacity=GHOST_OPACITY*THREE.MathUtils.smoothstep(separation,.6,4.8);
    for(const paint of this.paints)paint.opacity=opacity;
    g.visible=opacity>0;
  }
}
