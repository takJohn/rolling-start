import {startScroll,stopScroll} from './menuRepeat';
import {version} from '../package.json';
import {booklet} from './credits';
import {actionKey} from './buttons';
import { speedUnit } from './units';

import type {ArcadeAudio,Channel} from './audio';

const channels:Channel[]=['master','music','engine','effects','voice'];
const shakeLevels=[1,.25,0];
const names=['Master','Music','Engine','Effects','Voices'];
type PitPage = 'main'|'settings'|'credits'|'updates'|'retire'|'restart';
export class PitMenu {
  private panel = document.createElement('dialog');
  private fromTitle = false;
  private shake=0;
  get shakeScale(){return shakeLevels[this.shake]}
  private changeShake(direction:number){
    this.shake=(this.shake+direction+3)%3;
    try{localStorage.setItem('rollingstart.shake',String(this.shake))}catch{ /* Session only */ }
    this.labels();
  }
  async toggleFullscreen(){
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch{
      // Embedded hosts can deny fullscreen even when the browser supports it.
      this.settings[7].querySelector('b')!.textContent='Unavailable';
    }
  }
  private championship=false;
  private page: PitPage = 'main';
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
    courses:readonly {id:string,name:string}[],
    private ghostEnabled:()=>boolean, toggleGhost:()=>void
  ) {
    this.panel.className='pit-menu';
    this.panel.setAttribute('aria-labelledby','pit-heading');
    this.panel.innerHTML = `
      <header><h2 id="pit-heading">Race paused</h2><span>Bluewater Park</span><span class="release-version">v${version}</span><i class="checker"></i></header>
      <div class="pit-body">
        <div class="pit-actions" data-page="main">
          <button>Resume ${actionKey('back')}</button><button>Restart race</button>
          <button>Controls <b>›</b></button><button>Settings <b>›</b></button>
          <button>Credits <b>›</b></button><button class="ghost-toggle" hidden>Ghost <b></b></button><button>Return to title</button>
        </div>
        <div class="pit-actions" data-page="restart" hidden>
          <p>Your progress in this race will be lost.</p>
          <button>Cancel</button><button>Restart race</button>
        </div>
        <div class="pit-actions" data-page="retire" hidden>
          <p>You’ll lose this run. Your personal bests will stay.</p>
          <button>Cancel</button><button>Retire</button>
        </div>
        <div class="pit-actions" data-page="settings" hidden>
          ${names.map(name=>`<button class="mix-row"><span>${name}</span><i data-step="-1">−</i><em></em><i data-step="1">+</i><b></b></button>`).join('')}
          <button>Speed units <b></b></button>
          <button>Camera shake <b></b></button>
          <button>Fullscreen <b></b></button>
          <button>Race HUD <b></b></button>
          <button>Back ${actionKey('back')}</button>
        </div>
        <div class="pit-actions" data-page="credits" hidden>${booklet(courses)}<button>Back ${actionKey('back')}</button></div>
        <div class="pit-actions" data-page="updates" hidden>
          <div class="liner release-notes">
            <small>Rival pace</small>
            <p>King, Nova and Cobalt have consistent top speeds across all five circuits. Rivals share your speed limit and can still pull ahead in a slipstream.</p>
            <small>Section Practice</small>
            <p>Each circuit remembers your last section. Look for your best time beside each section for the current layout and transmission. Choose Retry section to try again.</p>
            <small>Ghost controls</small>
            <p>Pause during Time Attack or Section Practice to turn your ghost on or off without restarting.</p>
            <small>Audio previews</small>
            <p>Adjust Engine, Effects or Voices to hear a sample. Music and mute shortcuts now show a separate message during the countdown.</p>
          </div>
          <button>Back ${actionKey('back')}</button>
        </div>
      </div>
      <footer class="disconnect-help" role="status">
        <svg aria-hidden="true" focusable="false" viewBox="0 0 32 28" fill="currentColor">
          <g transform="translate(0 3)">
            <path d="M9 2h14q5 0 6 6l2 9c1 5-4 6-7 3l-4-4h-8l-4 4c-3 3-8 2-7-3l2-9q1-6 6-6Z"/>
            <path stroke="#030d27" stroke-width="2.4" d="M6 9.5h8M10 5.5v8"/>
            <g fill="#030d27"><circle cx="21" cy="11" r="1.7"/><circle cx="25" cy="7.5" r="1.7"/></g>
          </g>
          <g stroke-linecap="round">
            <path stroke="#030d27" stroke-width="6" d="M7 2l18 24"/>
            <path stroke="currentColor" stroke-width="2.8" d="M7 2l18 24"/>
          </g>
        </svg>
        Controller disconnected
      </footer>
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
    [resume,()=>document.body.classList.contains('attack')||document.body.classList.contains('practising')?restart():this.confirmRestart(),controls,()=>this.pageTo('settings'),()=>document.body.classList.contains('practising')?changeSection():this.pageTo('credits'),()=>{toggleGhost();this.ghostLabel()},()=>this.championship?this.pageTo('retire'):quit()]
      .forEach((action,i)=>this.main[i].onclick=action);
    const retire=this.panel.querySelectorAll<HTMLButtonElement>('[data-page="retire"] button');
    retire[0].onclick=()=>this.goBack();
    retire[1].onclick=quit;
    const retry=this.panel.querySelectorAll<HTMLButtonElement>('[data-page="restart"] button');
    retry[0].onclick=()=>this.goBack();
    retry[1].onclick=restart;
    channels.forEach((channel,i)=>{
      this.settings[i].onclick=e=>{
        const target=e.target as HTMLElement;
        if(target?.dataset.step)this.adjust(i,Number(target.dataset.step));
        else if(target?.tagName==='EM'){
          const rect=target.getBoundingClientRect();
          this.audio.setVolume(channel,Math.round(20*(e.clientX-rect.left)/rect.width)/20);
        }else this.audio.toggleChannel(channel);
        this.previewChannel(channel);
        this.labels();
      };
    });
    this.settings[5].onclick=()=>{units();this.labels()};
    try{
      const saved=Number(localStorage.getItem('rollingstart.shake'));
      if(saved===1||saved===2)this.shake=saved;
    }catch{ /* Session only */ }
    this.settings[6].onclick=()=>this.changeShake(1);
    this.settings[7].hidden=!document.fullscreenEnabled;
    this.settings[7].onclick=()=>void this.toggleFullscreen();
    if(document.fullscreenEnabled)document.addEventListener('fullscreenchange',()=>this.labels());
    this.settings[8].onclick=()=>this.toggleHud();
    this.settings[9].onclick=()=>this.goBack();
    this.panel.querySelector<HTMLButtonElement>('[data-page="credits"] button')!.onclick=()=>this.goBack();
    this.panel.querySelector<HTMLButtonElement>('[data-page="updates"] button')!.onclick=()=>this.goBack();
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
  private ghostLabel(){
    const button=this.main[5],enabled=this.ghostEnabled();
    button.setAttribute('aria-pressed',String(enabled));
    button.querySelector('b')!.textContent=enabled?'On':'Off';
  }
  private previewTimer?:number;
  private stopSample(){
    if(this.previewTimer!==undefined)window.clearTimeout(this.previewTimer);
    this.previewTimer=undefined;
    if(this.sampleChannel==='voice')this.audio.stopMenuVoice();
    if(this.sampleChannel==='engine')this.audio.stopEnginePreview();
    this.sampleChannel=undefined;
  }
  private sampleChannel?:Channel;
  private previewChannel(channel:Channel){
    this.stopSample();
    if(!['effects','voice','engine'].includes(channel)||!this.audio.volume(channel))return;
    this.previewTimer=window.setTimeout(()=>{
      this.previewTimer=undefined;
      if(!this.open||this.page!=='settings'||!this.audio.volume(channel))return;
      this.sampleChannel=channel;
      if(channel==='effects')this.audio.menuChime('shift');
      if(channel==='engine')this.audio.previewEngine();
      if(channel==='voice')void this.audio.menuVoice('title');
    },channel==='effects'?250:380);
  }
  private hudHidden=false;
  toggleHud(){
    this.hudHidden=!this.hudHidden;
    document.body.classList.toggle('hide-race-hud',this.hudHidden);
    this.labels();
  }
  restoreHud(){if(this.hudHidden)this.toggleHud()}
  confirmRestart(){this.pageTo('restart')}
  private pageTo(page:PitPage,focus=0){
    this.stopSample();
    stopScroll();
    this.page=page;
    this.panel.classList.toggle('mixing',page==='settings');
    this.panel.classList.toggle('reading-updates',page==='updates');
    const practice=document.body.classList.contains('practising');
    const attack=document.body.classList.contains('attack');
    this.panel.querySelector('h2')!.textContent=page==='main'?(attack?'Time Attack':practice?'Practice paused':'Race paused'):page==='restart'?'Restart race?':page==='retire'?'Retire from championship?':page==='updates'?'What’s New':page;
    this.main[4].innerHTML=practice?'Change section <b>›</b>':'Credits <b>›</b>';
    this.main[5].hidden=!(attack||practice);
    if(!this.main[5].hidden)this.ghostLabel();
    this.main[6].textContent=attack?'End session':this.championship?'Retire':'Return to title';
    this.main[1].textContent=attack?'Restart session':practice?'Retry section':'Restart race';
    this.panel.querySelectorAll<HTMLElement>('[data-page]').forEach(el=>el.hidden=el.dataset.page!==page);
    this.actions=page==='main'?this.main.filter(row=>!row.hidden):page==='settings'?this.settings.filter(row=>!row.hidden):
      [...this.panel.querySelectorAll<HTMLButtonElement>(`[data-page="${page}"] button`)];
    if(page==='settings')this.labels();
    if(this.open)this.actions[focus].focus({preventScroll:true});
    this.panel.querySelector('.pit-body')!.scrollTop=0;
    if(page==='credits'||page==='updates')this.panel.querySelector(`[data-page="${page}"] .liner`)!.scrollTop=0;
  }
  private goBack(){
    if(this.fromTitle)this.hide();
    else if(this.page==='main')this.resume();
    else this.pageTo('main',this.page==='settings'?3:this.page==='restart'?1:this.page==='retire'?5:4);
  }
  back(){this.chime('select');this.goBack()}
  navigate(direction:number,select:boolean,horizontal=0,source?:string){
    if((this.page==='credits'||this.page==='updates') && direction){
      this.panel.querySelector(`[data-page="${this.page}"] .liner`)!.scrollBy(0,direction*100);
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
        this.previewChannel(channels[i]);
        this.labels();
        this.chime('move');
      }else if(i===5)this.settings[i].click();
      else if(i===6)this.changeShake(horizontal);
      else if(this.actions[i]===this.settings[7]||this.actions[i]===this.settings[8])this.actions[i].click();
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
    this.settings[6].querySelector('b')!.textContent=['Full','Reduced','Off'][this.shake];
    this.settings[7].querySelector('b')!.textContent=document.fullscreenElement?'On':'Off';
    this.settings[8].querySelector('b')!.textContent=this.hudHidden?'Off':'On';
  }
  updates(){this.show(true);this.pageTo('updates')}
  credits(){this.show(true);this.pageTo('credits')}
  clearDisconnect(){this.panel.classList.toggle('disconnected',false)}
  show(fromTitle=false,championship=false,disconnected=false){
    this.panel.classList.toggle('disconnected',disconnected);
    this.championship=championship;
    this.fromTitle=fromTitle;
    this.pageTo(fromTitle?'settings':'main');
    this.panel.showModal();
    this.actions[0].focus();
  }
  hide(){
    this.stopSample();
    stopScroll();
    this.panel.close();
  }
}
