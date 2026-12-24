import {formatTime} from './hud';
import {backLabel} from './buttons';
import {mark,paints} from './courseMarks';
import {routeDrawing,loadingPoster} from './postcard';
import type {SpeedwayTrack} from './track';
import './showcase.css';

export class Showcase {
  readonly root=document.createElement('section');
  private current='';
  private direction=1;
  private currentMode=-1;
  private reduced=matchMedia('(prefers-reduced-motion: reduce)');
  constructor(move:(x:number)=>void,mirror:()=>void,confirm:()=>void,back:()=>void){
    const root=this.root;
    root.id='showcase';
    root.hidden=true;
    root.innerHTML=`
      <div class="stage-title"><i></i>Course Select</div>
      <button class="menu-back">${backLabel()}</button>
      <div class="stage-mark" aria-live="polite"></div>
      <button class="stage-prev" aria-label="Previous course">❮</button>
      <button class="stage-next" aria-label="Next course">❯</button>
      <div class="stage-chart"><div class="outline"></div></div>
      <div class="stage-best" hidden></div>
      <div class="stage-facts"></div>
      <nav aria-label="Course actions">
        <div class="stage-steps"></div>
        <button class="stage-flip"><kbd class="key-controls">T</kbd><kbd class="pad-controls" data-pad="camera">△</kbd> Mirror <b></b></button>
        <button class="stage-ok"><kbd class="key-controls">Enter</kbd><kbd class="pad-controls" data-pad="confirm">A</kbd> Confirm ›</button>
      </nav>
      <div class="stage-wipe"></div>`;
    const buttons=root.querySelectorAll('button');
    [back,()=>move(-1),()=>move(1),mirror,confirm].forEach((fn,i)=>buttons[i].onclick=fn);
    let swipe:{id:number,x:number}|undefined;
    root.onpointerdown=e=>{
      if(e.pointerType==='touch' && e.isPrimary && !(e.target as Element).closest('button'))
        swipe={id:e.pointerId,x:e.clientX};
    };
    root.onpointercancel=e=>{if(swipe?.id===e.pointerId)swipe=undefined};
    root.onpointerup=e=>{
      if(!swipe||e.pointerId!==swipe.id)return;
      const dx=e.clientX-swipe.x;
      swipe=undefined;
      if(Math.abs(dx)>55)move(dx<0?1:-1);
    };
  }
  private get(key:string){return this.root.querySelector<HTMLElement>('.'+key)!}
  cover(direction:number,destination?:SpeedwayTrack['course']){
    const wipe=this.get('stage-wipe');
    wipe.innerHTML=destination?loadingPoster(destination):'';
    this.direction=direction;
    this.root.classList.add('switching');
    this.root.style.setProperty('--slide',direction*7+'vw');
  }
  private request=0;
  draw(track:SpeedwayTrack,index:number,mode:number,bestTime:(gear:'AT'|'MT',mode:number)=>Promise<number>){
    const request=++this.request;
    const best=this.get('stage-best');
    best.hidden=true;
    if(mode===0||mode===1){
      void Promise.all([bestTime('AT',mode),bestTime('MT',mode)]).then(times=>{
        if(request!==this.request||!times.some(Number.isFinite))return;
        best.textContent=mode===1?'Best lap':'Best race';
        times.forEach((time,i)=>{
          if(!Number.isFinite(time))return;
          const label=document.createElement('span');
          label.textContent=(i?'MT  ':'AT  ')+formatTime(time);
          best.append(label);
        });
        best.hidden=false;
      });
    }
    const {course:c}=track;
    const flip=track.direction<0;
    const [accent,mid,ink]=paints[c.id];
    this.get('stage-wipe').replaceChildren();
    this.root.classList.remove('switching');
    const different=this.current!==c.id||this.root.hidden;
    this.root.hidden=false;
    if(different){
      this.root.style.setProperty('--accent',accent);
      this.root.style.setProperty('--tone',mid);
      this.root.style.setProperty('--shade',ink);
      this.root.dataset.id=c.id;
      this.get('stage-title').querySelector('i')!.textContent='0'+(index+1);
      this.current=c.id;
      this.get('stage-steps').innerHTML=Array.from({length:5},(_,i)=>`<i class="${index===i?'here':''}">0${i+1}</i>`).join('');
      this.get('stage-mark').innerHTML=mark(c.id,c.name);
      routeDrawing(this.get('outline'),c);
      if(!this.reduced.matches){
        for(const part of ['stage-mark','stage-facts','stage-chart'])
          this.get(part).animate([{opacity:0,transform:'translateX('+this.direction*8+'vw)'},{opacity:1,transform:'none'}],{duration:330,easing:'cubic-bezier(.18,.82,.2,1)'});
      }
    }
    this.root.classList.toggle('flipped',flip);
    this.get('stage-flip').setAttribute('aria-pressed',String(flip));
    this.get('stage-flip').querySelector('b')!.textContent=flip?'On':'Off';
    if(!different && this.currentMode===mode)return;
    this.currentMode=mode;
    const laps=mode===1?'∞ Laps':mode===2?'Practice':c.laps+(c.laps===1?' Lap':' Laps');
    this.get('stage-facts').innerHTML=`<strong>${c.difficulty}</strong><span>${(track.totalLength/1000).toFixed(2)} km</span><span>${laps}</span>`;
  }
}
