import {formatTime} from './hud';
import {markerColor} from './lanMarkers';

type Entry={name:string;paint:number};
type Standing=Entry & {human:boolean;total:number;number:string};

// Never change Championship points, countback or overall positions for the parade.
export function victoryOrder<T extends Standing>(table:T[]){
  return [...table.filter(r=>r.human),...table.filter(r=>!r.human)].slice(0,3);
}

export function showWinners(host:HTMLElement,drivers:Entry[],order:number[],
  time:(index:number)=>number|null|undefined,table?:Standing[],final=false){
  host.innerHTML='';
  const line=(tag:string,text:string,paint?:number)=>{
    const el=document.createElement(tag);
    el.textContent=text;
    if(paint!==undefined)el.style.borderLeft='6px solid '+markerColor(paint);
    host.append(el);
  };
  if(table){
    const players=table.filter(r=>r.human);
    const best=players[0];
    if(!best)return;
    if(!best.total)line('strong','No points scored');
    else line('strong',(final?'Champion':'Leader')+'  /  '+best.name+'  ·  '+best.total+' PTS');
    for(const p of players)line('span',p.name+'   #'+(table.indexOf(p)+1)+' overall   ·   '+p.total+' pts',p.paint);
    return;
  }
  const players=order.filter(j=>j<drivers.length);
  const first=players.find(j=>time(j)!=null);
  line('strong',first===undefined?'No finishers':'Winner  /  '+drivers[first].name+'  ·  '+formatTime(time(first)!));
  for(const j of players){
    const t=time(j);
    const gap=t==null?'DNF':j===first?'WINNER':'+'+(t-time(first!)!).toFixed(3)+' s';
    line('span',drivers[j].name+'   '+(t==null?'':'#'+(order.indexOf(j)+1)+' overall   ·   ')+gap,drivers[j].paint);
  }
}
