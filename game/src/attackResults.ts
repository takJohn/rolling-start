import type {Attack} from './attack';
import type {SpeedwayTrack} from './track';
import {scopedMark,paints} from './courseMarks';
import {formatDelta,formatTime} from './hud';
import './attackResults.css';

export function showAttackResults(run:ReturnType<Attack['results']>,track:SpeedwayTrack,gear:string,speed:string){
  const {course:{id,name},direction}=track;
  const {sectors,number,previous,reference,count,fastest,pb}=run;
  const root=document.getElementById('attack-results')!;
  const [accent,mid,deep]=paints[id];
  root.style.setProperty('--accent',accent);
  root.style.setProperty('--mid',mid);
  root.style.setProperty('--deep',deep);
  const time=(t:number)=>Number.isFinite(t)?formatTime(t):'—';
  const delta=(t:number,other?:number)=>{
    if(other===undefined)return '<td>—</td>';
    const d=t-other;
    return '<td class="'+(d<0?'gain':d>0?'loss':'')+'">'+formatDelta(d)+'</td>';
  };
  const label=previous!==undefined?'Prior PB':reference!==undefined?'Lap 1':'';
  const status=!count?'No full laps':previous===undefined?'First personal best':
    fastest<previous?'New personal best':fastest===previous?'Matched best':'Session best';
  const detail=!count||fastest>pb?'Personal best　<b>'+time(pb)+'</b>':
    reference!==undefined&&fastest<reference?'Faster by　<b>'+formatDelta(reference-fastest).slice(1)+'</b>':
    'Lap '+number+' of '+count;
  const rows=sectors.map(({time:t,comparison},i)=>
    '<tr><th scope="row">S'+(i+1)+'</th><td>'+time(t)+'</td>'+
    (label?'<td>'+time(comparison??Infinity)+'</td>'+delta(t,comparison):'')+'</tr>').join('');
  root.innerHTML=`
    <header><b id="attack-title">Time Attack</b><span>${direction===-1?'Mirror':'Standard'}　/　${gear==='MT'?'Manual':'Automatic'}</span></header>
    <div class="ta-summary">
      <div class="ta-logo">${scopedMark(id,name,'attack')}</div>
      <h2>${status}</h2>
      <strong>${time(fastest)}</strong>
      <p>${detail}</p>
    </div>
    <div class="ta-sheet">
      ${count?`<h3>Fastest lap　<span>#${number}</span></h3>
      <table aria-label="Fastest lap sector times">
        <thead><tr><th>Sector</th><th>Time</th>${label?'<th>'+label+'</th><th>Delta</th>':''}</tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr><th>Lap</th><td>${time(fastest)}</td>${label?'<td>'+time(reference!)+'</td>'+delta(fastest,reference):''}</tr></tfoot>
      </table>`:'<h3>Session ended</h3><p>Complete a lap to see your sector times.</p>'}
    </div>
    <footer><span>${count} ${count===1?'lap':'laps'}</span><span>Top speed　<b>${speed}</b></span></footer>`;
}
