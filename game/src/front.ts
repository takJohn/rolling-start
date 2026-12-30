import {storageCourse} from './courseStorage';
import {version} from '../package.json';
import {startScroll,stopScroll} from './menuRepeat';
import type {MenuLine} from './audio';
import {practiceSections,sectionMap} from './practice';
import {backLabel} from './buttons';
import {Showcase} from './showcase';
import type {SpeedwayTrack} from './track';
import './front.css';

type Page = 'title'|'mode'|'course'|'section'|'gear'|'settings'|'multiplayer'|'lan';
const modes=['Arcade Race','Time Attack','Section Practice','Records','Settings','World Championship','Multiplayer'];
const order=[0,5,1,2,6,3,4];
const headings={title:'',mode:'Select mode',course:'Select circuit',section:'Select section',gear:'Transmission',settings:'Settings',multiplayer:'Multiplayer',lan:'LAN Multiplayer'};
const previous:Record<Page,Page>={title:'title',mode:'title',course:'mode',section:'course',gear:'course',settings:'mode',multiplayer:'mode',lan:'multiplayer'};

export class Front {
  page:Page='title';
  get courseMusic(){return this.page==='course'||this.page==='section'||this.page==='gear'}
  mode=0;
  private sectionIndex=0;
  private readonly lastSections=new Map<string,number>();
  private sectionPreference(){
    return 'rollingstart.lastSection.'+storageCourse(this.game.track().course.id);
  }
  private restoreSection(){
    const key=this.sectionPreference();
    let index=this.lastSections.get(key);
    if(index===undefined)try{index=Number(localStorage.getItem(key))}catch{}
    return index!==undefined && Number.isInteger(index) && index>=0 &&
      index<practiceSections(this.game.track()).length?index:0;
  }
  private multiplayerIndex=0;
  private lanGuide=document.createElement('div');
  private chart=document.createElement('div');
  get section(){return practiceSections(this.game.track())[this.sectionIndex]}
  chooseSection(reset=false){
    if(this.loading){this.pending=()=>this.chooseSection(reset);return}
    this.mode=2;
    if(reset)this.sectionIndex=this.restoreSection();
    this.show('section');
  }
  private index=0;
  private idle=0;
  private launchDelay=0;
  get confirmingGear(){return this.launchDelay>0}
  demo=false;
  private clips=0;
  private loading=false;
  private pending?:()=>void;
  private root=document.createElement('section');
  private logo=document.querySelector<HTMLElement>('.game-title')!;
  private showcase:Showcase;
  private list=document.createElement('div');
  private caption=document.createElement('small');
  private back=document.createElement('button');
  private header=document.createElement('h2');
  private sectionCount=document.createElement('span');
  private footer=document.createElement('div');
  constructor(private game:{
    course:()=>string, mirror:()=>boolean, manual:()=>boolean, ghost:()=>boolean,
    sectionBest:(section:{entry:number,exit:number})=>Promise<string>,
    bestTime:(gear:'AT'|'MT',mode:number)=>Promise<number>,
    track:()=>SpeedwayTrack,stage:()=>number,mirrorCourse:()=>void,resetCourse:()=>void,
    voice:(line?:MenuLine)=>void,
    music:(active:boolean)=>void,enter:(resume:boolean)=>void,leave:()=>void, move:(x:number)=>void,next:()=>void,startDemo:()=>void,stopDemo:()=>void,courseCount:number, sound:(select:boolean)=>void,
    race:(mode:number,manual:boolean)=>void, toggleGhost:()=>void, updates:()=>void, credits:()=>void, world:()=>void, split:()=>void, records:()=>void
  }){
    this.root.id='front';
    const build=document.createElement('span');
    build.className='game-version';
    build.textContent='v'+version;
    const news=document.createElement('button');
    news.className='menu-news';
    news.innerHTML=`<span class="action-key" aria-hidden="true"><kbd class="key-controls">W</kbd><kbd class="pad-controls" data-pad="camera">Y</kbd></span>What’s New`;
    news.onclick=()=>this.openUpdates();
    this.root.append(build,news);
    this.showcase=new Showcase(x=>this.input(x,0,false,false),()=>this.mirror(),
      ()=>this.input(0,0,true,false),()=>this.input(0,0,false,true));
    this.back.className='menu-back';
    this.back.innerHTML=backLabel();
    this.back.onclick=()=>this.input(0,0,false,true);
    this.list.className='choices';
    this.footer.className='front-guide';
    this.footer.innerHTML='<span class="key-controls">← ↑ ↓ → &nbsp; Select　 Enter &nbsp; OK</span><span class="pad-controls">✥ &nbsp; Select　 <kbd data-pad="confirm">A</kbd> OK</span>';
    this.chart.className='section-chart';
    this.chart.setAttribute("aria-live","polite");
    this.lanGuide.className='lan-guide';
    this.lanGuide.innerHTML=`
      <p><b>Host a race</b>On one Mac or Windows PC, extract the LAN download and double-click Start LAN. Keep the host window open.</p>
      <p><b>Join a race</b>Connect to the same home network. Scan the host’s QR code or open their address in your browser. No install needed.</p>
      <p><b>Ready up</b>Choose your transmission and select Ready. The first driver to join picks the event and starts the race.</p>`;
    this.root.append(this.chart,this.logo,this.header,this.caption,this.showcase.root,this.lanGuide,this.list,this.back,this.footer);
    document.getElementById('title-screen')!.append(this.root);
    window.addEventListener('resize',()=>{
      if(this.page==='section'){
        this.fitSectionList();
        this.revealSection();
      }
    });
    this.show('title');
  }
  openUpdates(){
    if(this.page!=='mode'||this.loading)return;
    stopScroll();
    this.game.sound(true);
    this.game.updates();
  }
  mirror(){
    if(this.mode===5&&this.page==='gear')return;
    if(this.confirmingGear)return;
    if(this.loading){this.pending=()=>this.mirror();return}
    this.game.mirrorCourse();
    if(this.courseMusic){
      this.game.voice(this.game.mirror()?'mirror':undefined);
    }
    if(this.page==='course')this.refreshCourse();
    else if(this.page==='gear'||this.page==='section'){
      const selected=this.index;
      this.show(this.page);
      this.index=selected;
      this.highlight();
    }
  }
  selectGear(manual:boolean){
    if(this.confirmingGear||this.page!=='gear'||this.index===+manual)return;
    this.index=+manual;
    this.highlight();
  }
  private refreshCourse(){
    this.showcase.draw(this.game.track(),this.game.stage(),this.mode,this.game.bestTime);
  }
  private pageCaption(page:Page){
    if(page==='multiplayer')return '';
    if(page==='lan')return '2–8 players  /  40 cars  /  Local network';
    if(page==='title'||page==='mode'||page==='settings')return '';
    if(page==='section'||(page==='gear'&&this.mode===2)){
      return this.game.track().course.name+(this.game.mirror()?' • Mirror':'')+
        (page==='gear'?' / '+this.section.name:' / Section Practice');
    }
    return modes[this.mode]+'  /  '+this.game.course()+(page==='gear'&&this.game.mirror()?' • Mirror':'');
  }
  show(page:Page){
    stopScroll();
    const continuing=this.courseMusic;
    this.page=page;
    this.chart.hidden=page!=='section';
    this.lanGuide.hidden=page!=='lan';
    if(page==='section'&&!continuing)this.game.enter(false);
    if(continuing&&!this.courseMusic)this.game.leave();
    this.game.music(!this.courseMusic);
    this.idle=0;
    if(this.demo)this.game.stopDemo();
    this.demo=false;
    this.clips=0;
    this.root.dataset.page=page;
    this.footer.querySelector('.key-controls')!.textContent=page==='gear'?'← →   Select　 Enter   Race':'← ↑ ↓ →   Select　 Enter   OK';
    this.root.classList.remove('demo','cut');
    this.header.textContent=headings[page];
    if(page==='section')this.header.append(this.sectionCount);
    this.logo.hidden=page!=='title';
    if(page==='course'){
      this.refreshCourse();
      this.game.enter(continuing);
    }else this.showcase.root.hidden=true;
    this.back.hidden=this.footer.hidden=page==='title';
    this.caption.textContent=this.pageCaption(page);
    if(page==='section'||(page==='gear'&&this.mode===2)){
      this.footer.querySelector('.key-controls')!.textContent='↑ ↓   Select　 Enter   '+(page==='gear'?'Start':'OK');
    }
    const choices={
      multiplayer:['Split Screen','LAN Multiplayer'],
      lan:['Download LAN host ↗','Back to Multiplayer'],
      title:['Press Start'],mode:order.map(id=>modes[id]),course:[],section:page==='section'?practiceSections(this.game.track()).map(s=>s.name):[],
      gear:['Automatic','Manual'],settings:['Audio & display','Controls','Ghost  •  '+(this.game.ghost()?'On':'Off'),'Credits']
    }[page];
    this.index=page==='multiplayer'?this.multiplayerIndex:page==='section'?this.sectionIndex:page==='mode'?order.indexOf(this.mode):page==='gear'?+this.game.manual():0;
    this.list.replaceChildren(...choices.map((label,i)=>{
      const b=document.createElement('button');
      b.textContent=label;
      if(page==='multiplayer'){
        const detail=document.createElement('span');
        detail.textContent=i===0?'2 players on one screen or challenge King':'2–8 players on the same network';
        b.append(detail);
      }
      if(page==='section'){
        const section=practiceSections(this.game.track())[i];
        b.textContent=String(i+1).padStart(2,'0')+'　'+label;
        const metres=document.createElement('span');
        metres.textContent=Math.round(section.exit-section.entry)+' m';
        b.append(metres);
        const distance=metres.textContent;
        void this.game.sectionBest(section).then(best=>{
          if(best)metres.textContent='PB '+best+'\n'+distance;
        });
        b.onpointerenter=e=>{
          if(e.pointerType==='mouse'&&this.index!==i){this.index=i;this.highlight();this.game.sound(false)}
        };
      }
      if(page==='gear'){
        const speed=document.createElement('span');
        speed.textContent=document.querySelectorAll('.trans-desc .limit')[i].textContent;
        b.append(speed);
      }
      b.onclick=()=>{
        if(this.confirmingGear)return;
        if(page==='section'&&this.index!==i){this.index=i;this.highlight();this.game.sound(false);return}
        this.index=i;this.input(0,0,true,false);
      };
      return b;
    }));
    if(page==='section')this.fitSectionList();
    else this.list.style.rowGap='';
    this.highlight();
    if(page!=='title'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
      this.list.animate([{transform:'translateX(-8%)',opacity:.2},{transform:'none',opacity:1}],{duration:155});
  }
  private fitSectionList(){
    const list=this.list;
    list.style.rowGap='';
    const edge=list.clientHeight;
    if(!edge||list.scrollHeight<=edge+1)return;
    // If the fade falls in a gap, share the space needed for a preview
    // across the preceding gaps, keeping the button hit areas intact.
    const gap=parseFloat(getComputedStyle(list).rowGap);
    const rows=Array.from(list.children) as HTMLElement[];
    const next=rows.findIndex(row=>row.offsetTop>edge-18);
    if(next<1)return;
    const previous=rows[next-1];
    if(previous.offsetTop+previous.offsetHeight>edge+10)return;
    const spacing=gap-(rows[next].offsetTop+18-edge)/next;
    // On short screens keep the minimum gap and fade the preceding row instead.
    if(spacing>=4)list.style.rowGap=spacing+'px';
    else if(next>1)list.style.rowGap=gap+(edge-previous.offsetTop-previous.offsetHeight/2)/(next-1)+'px';
  }
  private revealSection(){
    const selected=this.list.children[this.index] as HTMLElement;
    if(!selected)return;
    const next=selected.nextElementSibling as HTMLElement|null;
    const top=selected.offsetTop, bottom=next?next.offsetTop+18:top+selected.offsetHeight+14;
    if(top<this.list.scrollTop)this.list.scrollTop=top;
    else if(bottom>this.list.scrollTop+this.list.clientHeight)this.list.scrollTop=Math.min(top,bottom-this.list.clientHeight);
  }
  private highlight(){
    if(this.page==='section'){
      this.sectionIndex=this.index;
      this.sectionCount.textContent=(this.index+1)+' / '+this.list.children.length;
      this.revealSection();
      this.chart.innerHTML=sectionMap(this.game.track(),this.section)+
        '<div><b>●</b> Entry　 <i>■</i> Exit<span class="touch-controls">　 Tap again to confirm</span></div>';
    }
    Array.from(this.list.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===this.index)));
  }
  preview(name:string,load:()=>void,direction:number,destination?:SpeedwayTrack['course']){
    if(this.loading)return;
    this.loading=true;
    if(this.page==='course'){
      this.game.voice();
      this.game.leave();
      this.showcase.cover(direction,destination);
    }
    if(!this.demo)this.caption.textContent='Loading  /  '+name;
    if(!this.demo)this.root.classList.add('loading');
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(!this.demo||!this.pending)load();
      this.root.classList.remove('cut');
      if(this.page==='course'){
        this.refreshCourse();
        this.game.enter(false);
      }
      this.loading=false;
      this.root.classList.remove('loading');
      if(!this.demo)this.caption.textContent=this.pageCaption(this.page);
      const queued=this.pending;
      this.pending=undefined;
      queued?.();
    }));
  }
  tick(dt:number){
    if(this.confirmingGear){
      this.launchDelay-=dt;
      if(this.launchDelay<=0){
        this.root.classList.remove('confirmed');
        this.game.race(this.mode,this.index===1);
      }
      return;
    }
    if(this.loading)return;
    if(this.page!=='title')return;
    this.idle+=dt;
    if(this.demo&&this.idle>=11.75)this.root.classList.add('cut');
    if(this.idle<12)return;
    this.idle=0;
    if(!this.demo){
      this.demo=true;
      this.clips=1;
      this.root.classList.add('demo');
      this.game.startDemo();
    }else if(this.clips>=this.game.courseCount){
      this.show('title');
    }else{
      this.clips++;
      this.game.next();
    }
  }
  input(x:number,y:number,ok:boolean,back:boolean,source?:string){
    if(this.confirmingGear)return;
    if(ok||back)stopScroll();
    else if(x&&source&&this.page!=='title')startScroll(source,x,()=>{
      if(!this.loading)this.input(x,0,false,false);
    },true);
    if(this.loading){
      if(!this.demo||ok||back)this.pending=()=>this.input(x,y,ok,back);
      return;
    }
    if(!this.demo)this.idle=0;
    if(back){this.game.voice();this.game.sound(true);if(this.mode===5&&this.page==='gear'){this.show('mode');return this.game.world()}this.show(this.page==='gear'&&this.mode===2?'section':previous[this.page]);return}
    if(x||y){
      if(this.page==='course'){if(x)this.game.move(x);return}
      if(!x&&y&&source&&this.page!=='title')startScroll(source,y,()=>this.input(0,y,false,false));
      const n=this.list.children.length;
      this.index=(this.index+(x||y)+n)%n;
      this.highlight();
      this.game.sound(false);
      return;
    }
    if(!ok)return;
    if(this.page!=='gear'&&!(this.page==='settings'&&this.index<2))this.game.sound(true);
    const click=(id:string)=>document.getElementById(id)!.click();
    switch(this.page){
      case 'title':
        this.game.voice(); // Cut short any goodbye on a fresh Start.
        // Only a fresh Start resets the circuit. Back and Retry keep the player's choice.
        this.mode=0;
        this.show('mode');
        return this.game.resetCourse();
      case 'mode':
        this.mode=order[this.index];
        this.game.voice((['arcade','attack','practice',undefined,undefined,'championship'] as const)[this.mode]);
        if(this.mode===6)return this.show('multiplayer');
        if(this.mode===3)return this.game.records();
        if(this.mode===5)return this.game.world();
        return this.show(this.mode===4?'settings':'course');
      case 'multiplayer':
        this.multiplayerIndex=this.index;
        if(this.index===0)return this.game.split();
        return this.show('lan');
      case 'lan':
        if(this.index===1)return this.show('multiplayer');
        window.open('https://github.com/takJohn/rolling-start/releases/latest','_blank','noopener,noreferrer');
        return;
      case 'settings':
        if(this.index===0)return click('btn-settings');
        if(this.index===1)return click('pad-config');
        if(this.index===3)return this.game.credits();
        this.game.toggleGhost();
        this.show('settings');this.index=2;this.highlight();return;
      case 'course':
        this.game.voice(this.mode===0?'racing':undefined);
        return this.mode===2?this.chooseSection(true):this.show('gear');
      case 'section':{
        this.game.voice();
        this.sectionIndex=this.index;
        const key=this.sectionPreference();
        this.lastSections.set(key,this.index);
        try{localStorage.setItem(key,String(this.index))}catch{}
        return this.show('gear');
      }
      case 'gear':
        // Leave time for the longer 1.07s Automatic take and its audio lead-in.
        this.launchDelay=1.2;
        this.highlight();
        this.root.classList.add('confirmed');
        this.game.sound(true);
        this.game.voice(this.index===1?'manual':'automatic');
    }
  }
}
