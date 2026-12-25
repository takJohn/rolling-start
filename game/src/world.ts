import {startScroll,stopScroll} from './menuRepeat';
import {driveCredits} from './credits';
import {parade,type ParadeScene} from './podium';
import {Championship,standings,YOU,points,type Season} from './championship';
import {AI_LIVERIES,PLAYER_LIVERY} from './carMesh';
import {backLabel} from './buttons';
import './world.css';

const driver=(id:number)=>id===YOU?PLAYER_LIVERY:AI_LIVERIES[id];
const name=(id:number)=>id===YOU?'YOU':driver(id).sponsor;
const layout=(s:Season)=>s.gear+' • '+(s.mirror?'Mirror':'Standard');
const trophy='<svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="gold"><stop stop-color="#e87a00"/><stop offset=".4" stop-color="#fffac2"/><stop offset=".7" stop-color="#ffc115"/><stop offset="1" stop-color="#e77800"/></linearGradient></defs><path fill="none" stroke="#ffca30" stroke-width="6" d="M30 16H7Q8 50 39 50M70 16H93Q92 50 61 50"/><path fill="url(#gold)" d="M21 6H79Q78 54 56 60V74L74 81V87H26V81L44 74V60Q22 54 21 6"/><path fill="#a94b09" d="M50 13L55 24L67 25L58 33L61 45L50 39L39 45L42 33L33 25L45 24Z"/><path fill="#fdf7b9" d="M19 89H81V96H19Z"/></svg>';
const cups=['#ffce32','#cfe9ff','#fa9553'].map((colour,i)=>
  '<svg class="place-cup" viewBox="0 0 32 32" role="img" aria-label="'+['Gold','Silver','Bronze'][i]+'">'+
  '<path fill="none" stroke="'+colour+'" stroke-width="3" d="M9 6H2Q2 17 13 17M23 6H30Q30 17 19 17"/>'+
  '<path fill="'+colour+'" d="M6 2H26Q26 18 18 20V25L25 27V30H7V27L14 25V20Q6 18 6 2"/>'+
  '<path fill="#fff" opacity=".7" d="M9 4H13L14 16Q10 14 9 4"/></svg>');
type Choice=[string,()=>void];
export class World {
  root=document.createElement('section');
  private index=0;
  private back=()=>{};
  private turn?:(dir:number)=>void;
  get open(){return !this.root.hidden}
  constructor(private cup:Championship,private courses:{id:string,name:string}[],private sound:(ok:boolean)=>void,private scene:()=>ParadeScene){
    this.root.id='world';this.root.hidden=true;
    document.body.append(this.root);
  }
  private cleanup?:()=>void;
  private reset(){
    stopScroll();
    this.cleanup?.();this.cleanup=undefined;
    this.root.classList.remove('ceremony','standings','cup-menu');
  }
  close(){this.reset();this.root.hidden=true;this.root.replaceChildren()}
  input(dx:number,dy:number,ok:boolean,back:boolean,source?:string){
    const buttons=this.root.querySelectorAll<HTMLButtonElement>('footer button');
    if(back){this.sound(true);this.back();return}
    if(ok){buttons[this.index]?.click();return}
    if(!dx&&!dy)return;
    if(!dy&&buttons.length===1)return;
    this.sound(false);
    if(dx&&!dy&&source)startScroll(source,dx,()=>this.input(dx,0,false,false),true);
    if(dy&&source)startScroll(source,dy,()=>this.turn?this.turn(dy):this.input(0,dy,false,false));
    if(this.turn&&dy)return this.turn(dy);
    this.index=(this.index+(dx||dy)+buttons.length)%buttons.length;
    buttons.forEach((b,i)=>b.classList.toggle('chosen',i===this.index));
  }
  private draw(title:string,subtitle:string,body:string,choices:Choice[],back:()=>void,turn?:(dir:number)=>void){
    this.reset();this.index=0;this.back=back;this.turn=turn;
    this.root.hidden=false;
    this.root.innerHTML='<article><header>'+trophy+'<div><small>Rolling Start  //  '+subtitle+'</small><h2>'+title+'</h2></div></header>'+body+'<footer></footer><small>'+(this.cup.persistent?'':'Session only • Storage unavailable')+'</small></article>';
    choices.forEach(([label,action],i)=>{
      const b=document.createElement('button');
      b.textContent=label;b.classList.toggle('chosen',i===0);
      b.onclick=()=>{this.sound(true);action()};
      this.root.querySelector('footer')!.append(b);
    });
  }
  menu(start:(mirror:boolean)=>void,exit:()=>void){
    const choices:Choice[]=[['Standard',()=>start(false)],['Mirror',()=>start(true)]];
    const records=['AT','MT','AT-M','MT-M'].map(id=>{
      const r=this.cup.records[id];
      return '<span>'+id.split('-')[0]+'<b>'+(r?'P'+r.place+' • '+r.total+' pts':'—')+'</b></span>';
    }).join('');
    this.draw('World Championship','Five rounds • 40 drivers',
      '<button class="menu-back">'+backLabel()+'</button>'+
      '<section class="cup-records"><small>Personal bests</small><aside>'+records+'</aside></section>',choices,exit);
    this.root.classList.add('cup-menu');
    this.root.querySelector<HTMLButtonElement>('.menu-back')!.onclick=()=>this.input(0,0,false,true);
  }
  board(next:()=>void,exit:()=>void,onPodium:()=>void,thanks=()=>{}){
    const s=this.cup.active!,rows=standings(s),n=s.rounds.length,final=n===5;
    const me=rows.findIndex(r=>r.id===YOU),player=rows[me];
    const caption=layout(s)+' • Round '+n+'/5';
    const size=10;
    const prior=n>1?standings({...s,rounds:s.rounds.slice(0,-1)}):[];
    const ranks=new Map(prior.map((r,i)=>[r.id,i]));
    const gap=rows[0].total-player.total;
    const lead=player.total-rows[1].total;
    const margin=me?(gap?gap+' pts behind '+name(rows[0].id):'Tied with '+name(rows[0].id)):
      (lead?'Leading by '+lead+' pts':'Leading on countback');
    const summary='<section class="cup-summary"><small>Your standing</small><strong>P'+(me+1)+' <b>'+player.total+' pts</b></strong><span>'+margin+'</span></section>';
    let first=0;
    const retire=()=>this.draw('Retire from championship?',caption,
      '<p>You’ll lose this run. Your personal bests will stay.</p>',
      [['Cancel',show],['Retire',exit]],show);
    const show=()=>{
      const drivers=rows.map(({id,total,places},rank)=>{
        const p=places[n-1],car=driver(id);
        const change=(ranks.get(id)??rank)-rank;
        const movement=change>0?'▲ '+change:change<0?'▼ '+(-change):'–';
        return '<li class="cup-row'+(id===YOU?' you':'')+'" data-change="'+change+'">'+
          '<i>'+String(rank+1).padStart(2,'0')+'</i><span class="medal">'+(cups[rank]??'')+'</span>'+
          '<em style="border-color:'+car.primary+'">#'+car.number+'</em><strong>'+name(id)+'</strong>'+
          '<span class="shift '+(change>0?'up':change<0?'down':'')+'">'+movement+'</span>'+
          '<span class="earned">'+(p===41?'DNF':'+'+points(p))+'</span><b>'+total+'</b></li>';
      });
      const data=()=>{
        const visible=drivers.slice(first,first+size);
        if(me<first)visible.unshift(drivers[me].replace('cup-row you','cup-row you pinned above'));
        else if(me>=first+size)visible.push(drivers[me].replace('cup-row you','cup-row you pinned below'));
        return visible.join('');
      };
      const turn=(d:number)=>{
        const nextFirst=Math.max(0,Math.min(rows.length-size,first+Math.sign(d)));
        if(first===nextFirst)return stopScroll();
        first=nextFirst;
        list.innerHTML=data();
        if(!reduced){
          for(const row of list.children){
            if(!row.classList.contains('pinned'))row.animate(
              [{transform:'translateY('+Math.sign(d)*100+'%)'},{transform:'none'}],
              {duration:125,easing:'ease-out'});
          }
        }
      };
      const labels='<section class="cup-row cup-labels"><span>Pos</span><span></span><span>Car</span><span>Driver</span><span>Move</span><span>Round</span><span>Total</span></section>';
      this.draw(final?'Final standings':'Standings',caption,summary+labels+
        '<ol aria-label="Championship standings">'+data()+'</ol>'+
        (final?'':'<p>Next • '+this.courses[n].name+' • Grid P40</p>'),
        final?[['Victory drive',ceremony]]:[['Next round',next],['Retire',retire]],final?ceremony:retire,turn);
      this.root.classList.add('standings');
      const list=this.root.querySelector('ol')!;
      const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
      const reveal=()=>{
        if(reduced)return;
        for(const row of list.children){
          const change=Number(row.getAttribute('data-change'));
          if(change)row.animate([
            {transform:'translateY('+Math.max(-size,Math.min(size,change))*100+'%)',opacity:.2},
            {transform:'translateY(0)',opacity:1}
          ],{duration:620,easing:'cubic-bezier(.2,.7,.2,1)'});
        }
      };
      reveal();
      // The list owns these handlers so closing the board releases them.
      let wheel=0,lastWheel=0,touchY=0;
      list.onwheel=e=>{
        if(e.ctrlKey||!e.deltaY)return;
        e.preventDefault();
        if(e.timeStamp-lastWheel>180)wheel=0;
        lastWheel=e.timeStamp;
        wheel+=e.deltaMode?Math.sign(e.deltaY)*40:e.deltaY;
        if(Math.abs(wheel)>=40){turn(wheel);wheel=0}
      };
      list.ontouchstart=e=>{touchY=e.touches[0].clientY};
      list.ontouchmove=e=>{
        if(e.touches.length!==1)return;
        const y=e.touches[0].clientY;
        if(Math.abs(touchY-y)>=list.clientHeight/size){turn(touchY-y);touchY=y}
      };
    };
    const ceremony=()=>{
      onPodium();
      const top=rows.slice(0,3).map(row=>({car:driver(row.id),label:name(row.id),points:row.total}));
      const description=top.map((w,i)=>(i+1)+'. '+w.label+' '+w.points+' points').join(', ');
      const roll=driveCredits.map(({role,name,detail})=>
        '<div><small>'+role+'</small><strong>'+name+'</strong>'+
        (detail?'<span>'+detail+'</span>':'')+'</div>').join('');
      this.draw(me===0?'World Champion!':'World Championship',layout(s)+' • Final',
        '<div class="stage" role="img" aria-label="'+description+'"></div>'+
        '<section class="drive-credits" aria-label="Credits"><div>'+roll+'</div></section><p>#42 • P'+(me+1)+' • '+player.total+' points</p>',
        [['Skip',next]],next);
      this.root.classList.add('ceremony');
      const header=this.root.querySelector('header')!;
      const strip=this.root.querySelector<HTMLElement>('.drive-credits > div')!;
      const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
      let signedOff=false;
      this.cleanup=parade(this.scene(),top.map(w=>w.car),time=>{
        // Each entry occupies half the viewport. Keep the roll on the parade clock
        // so switching tabs or pausing rendering never skips a credit.
        const elapsed=time-4;
        if(elapsed<0)return;
        header.hidden=true;
        const last=driveCredits.length-1;
        // Keep the four-second entrance and final hold within the 32-second drive.
        const position=elapsed<4?elapsed/4-1:Math.min(last,(elapsed-4)*last/20);
        if(position>=last&&!signedOff){signedOff=true;thanks()}
        if(elapsed>=28)return next();
        const offset=reduced?Math.max(0,Math.round(position)):position;
        strip.style.transform='translate3d(0,'+(25-50*offset)+'%,0)';
      });
    };
    show();
  }
}
