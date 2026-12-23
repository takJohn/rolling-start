import {startScroll,stopScroll} from './menuRepeat';
import {booklet} from './credits';
import {actionKey} from './buttons';
import { speedUnit } from './units';

import type {ArcadeAudio,Channel} from './audio';

const channels:Channel[]=['master','music','engine','effects','voice'];
const names=['Master','Music','Engine','Effects','Voices'];
export class PitMenu {
  private panel = document.createElement('dialog');
  private fromTitle = false;
  private championship=false;
  private page: 'main'|'settings'|'credits'|'retire' = 'main';
  private main: HTMLButtonElement[];
  private settings: HTMLButtonElement[];
  private actions: HTMLButtonElement[];
  constructor(
    private resume: () => void,
    restart: () => void,
    quit: () => void,
    private audio: ArcadeAudio,
    units: () => void,
    controls: () => void,
    private chime: (kind: 'move' | 'select') => void,
    changeSection:()=>void,
    courses:readonly {id:string,name:string}[]
  ) {
    this.panel.className='pit-menu';
    this.panel.setAttribute('aria-labelledby','pit-heading');
    this.panel.innerHTML = `
      <header><h2 id="pit-heading">Race paused</h2><span>Bluewater Park</span><i class="checker"></i></header>
      <div class="pit-body">
        <div class="pit-actions" data-page="main">
          <button>Resume ${actionKey('back')}</button><button>Restart race</button>
          <button>Controls <b>›</b></button><button>Settings <b>›</b></button>
          <button>Credits <b>›</b></button><button>Return to title</button>
        </div>
        <div class="pit-actions" data-page="retire" hidden>
          <p>You’ll lose this run. Your personal bests will stay.</p>
          <button>Cancel</button><button>Retire</button>
        </div>
        <div class="pit-actions" data-page="settings" hidden>
          ${names.map(name=>`<button class="mix-row"><span>${name}</span><i data-step="-1">−</i><em></em><i data-step="1">+</i><b></b></button>`).join('')}
          <button>Speed units <b></b></button>
          <button>Back ${actionKey('back')}</button>
        </div>
        <div class="pit-actions" data-page="credits" hidden>${booklet(courses)}<button>Back ${actionKey('back')}</button></div>
      </div>
      <footer class="standard-help"><span class="key-controls"><kbd>↑ ↓</kbd> Navigate　 <kbd>Enter</kbd> Select</span>
      <span class="pad-controls"><kbd>↑ ↓</kbd> Navigate　 <kbd data-pad="confirm">✕</kbd> Select</span></footer>
      <footer class="mix-help"><span class="key-controls"><kbd>← →</kbd> Adjust　 <kbd>Enter</kbd> Mute / Select</span>
      <span class="pad-controls"><kbd>← →</kbd> Adjust　 <kbd data-pad="confirm">✕</kbd> Mute / Select</span></footer>`;
    const notices = document.querySelector<HTMLTemplateElement>('#software-notices');
    if (notices) {
      // Keep the packaged licences verbatim. Only blank lines separate paragraphs.
      const copy = notices.content.cloneNode(true) as DocumentFragment;
      copy.querySelectorAll('.software-notice').forEach(block=>{
        const paragraphs=(block.textContent??'').trim().split(/\r?\n[ \t]*\r?\n+/);
        block.replaceWith(...paragraphs.map(text=>{
          const paragraph=document.createElement('p');
          paragraph.className='software-notice';
          paragraph.textContent=text;
          return paragraph;
        }));
      });
      this.panel.querySelector('.liner')!.append(copy);
    }
    this.main=[...this.panel.querySelectorAll<HTMLButtonElement>('[data-page="main"] button')];
    this.settings=[...this.panel.querySelectorAll<HTMLButtonElement>('[data-page="settings"] button')];
    this.actions=this.main;
    [resume,restart,controls,()=>this.pageTo('settings'),()=>document.body.classList.contains('practising')?changeSection():this.pageTo('credits'),()=>this.championship?this.pageTo('retire'):quit()]
      .forEach((action,i)=>this.main[i].onclick=action);
    const retire=this.panel.querySelectorAll<HTMLButtonElement>('[data-page="retire"] button');
    retire[0].onclick=()=>this.goBack();
    retire[1].onclick=quit;
    channels.forEach((channel,i)=>{
      this.settings[i].onclick=e=>{
        const target=e.target as HTMLElement;
        if(target?.dataset.step)this.adjust(i,Number(target.dataset.step));
        else if(target?.tagName==='EM'){
          const rect=target.getBoundingClientRect();
          this.audio.setVolume(channel,Math.round(20*(e.clientX-rect.left)/rect.width)/20);
        }else this.audio.toggleChannel(channel);
        this.labels();
      };
    });
    this.settings[5].onclick=()=>{units();this.labels()};
    this.settings[6].onclick=()=>this.goBack();
    this.panel.querySelector<HTMLButtonElement>('[data-page="credits"] button')!.onclick=()=>this.goBack();
    this.panel.oncancel=e=>{e.preventDefault();this.back()};
    this.panel.addEventListener('click',e=>{
      if(e.target instanceof Element && e.target.closest('button,a'))this.chime('select');
    },true);
    this.panel.onkeydown=e=>{
      if(e.repeat&&['Enter',' ','NumpadEnter'].includes(e.key)){e.preventDefault();return}
      if(this.page==='settings'&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){
        e.preventDefault();
        if(!e.repeat)this.navigate(0,false,e.key==='ArrowRight'?1:-1,e.key);
        return;
      }
      if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
      e.preventDefault();
      if(e.repeat)return;
      const dir=e.key==='ArrowDown'?1:-1;
      startScroll(e.key,dir,()=>this.navigate(dir,false));
      this.navigate(dir,false);
    };
    document.body.appendChild(this.panel);
  }
  private pageTo(page:'main'|'settings'|'credits'|'retire',focus=0){
    stopScroll();
    this.page=page;
    this.panel.classList.toggle('mixing',page==='settings');
    const practice=document.body.classList.contains('practising');
    const attack=document.body.classList.contains('attack');
    this.panel.querySelector('h2')!.textContent=page==='main'?(attack?'Time Attack':practice?'Practice paused':'Race paused'):page==='retire'?'Retire from championship?':page;
    this.main[4].innerHTML=practice?'Change section <b>›</b>':'Credits <b>›</b>';
    this.main[5].textContent=attack?'End session':this.championship?'Retire':'Return to title';
    this.main[1].textContent=attack?'Restart session':practice?'Retry corner':'Restart race';
    this.panel.querySelectorAll<HTMLElement>('[data-page]').forEach(el=>el.hidden=el.dataset.page!==page);
    this.actions=page==='main'?this.main:page==='settings'?this.settings:
      [...this.panel.querySelectorAll<HTMLButtonElement>(`[data-page="${page}"] button`)];
    if(page==='settings')this.labels();
    if(this.open)this.actions[focus].focus({preventScroll:true});
    this.panel.querySelector('.pit-body')!.scrollTop=0;
    this.panel.querySelector('.liner')!.scrollTop=0;
  }
  private goBack(){
    if(this.fromTitle)this.hide();
    else if(this.page==='main')this.resume();
    else this.pageTo('main',this.page==='settings'?3:this.page==='retire'?5:4);
  }
  back(){this.chime('select');this.goBack()}
  navigate(direction:number,select:boolean,horizontal=0,source?:string){
    if(this.page==='credits' && direction){
      this.panel.querySelector('.liner')!.scrollBy(0,direction*100);
      return;
    }
    const i=this.actions.indexOf(document.activeElement as HTMLButtonElement);
    if(select)this.actions[Math.max(0,i)].click();
    else if(horizontal&&this.page==='settings'&&i>=0){
      if(source&&(i<channels.length||i===5))startScroll(source,horizontal,()=>{
        if(document.activeElement!==this.actions[i])return stopScroll();
        this.navigate(0,false,horizontal);
      },true);
      if(i<channels.length){
        this.adjust(i,horizontal);
        this.labels();
        this.chime('move');
      }else if(i===5)this.settings[i].click();
    }else if(direction){
      this.chime('move');
      this.actions[i<0?0:(i+direction+this.actions.length)%this.actions.length].focus();
    }
  }
  get open(){return this.panel.open}
  private adjust(index:number,direction:number){
    const channel=channels[index];
    this.audio.setVolume(channel,(Math.round(this.audio.volume(channel)*20)+direction)/20);
  }
  private labels(){
    channels.forEach((channel,i)=>{
      const level=this.audio.volume(channel);
      const text=level?Math.round(level*100)+'%':'Off';
      const row=this.settings[i];
      row.style.setProperty('--level',level*100+'%');
      row.setAttribute('aria-pressed',String(level>0));
      row.setAttribute('aria-label',names[i]+' '+text);
      row.querySelector('b')!.textContent=text;
    });
    this.settings[5].querySelector('b')!.textContent=speedUnit();
  }
  credits(){this.show(true);this.pageTo('credits')}
  show(fromTitle=false,championship=false){
    this.championship=championship;
    this.fromTitle=fromTitle;
    this.pageTo(fromTitle?'settings':'main');
    this.panel.showModal();
    this.actions[0].focus();
  }
  hide(){
    stopScroll();
    this.panel.close();
  }
}
