import {LanChampionship,rounds} from './championship.mjs';
import {randomUUID,randomInt} from 'node:crypto';
import {Race,numbers} from './race.mjs';
const clamp=(x,min,max)=>Number.isFinite(x)?Math.max(min,Math.min(x,max)):0;
export class Room {
 members=[];
 phase='lobby';
 championship=false;
 cup=null;
 round=0;
 course=0;
 mirror=false;
 race=null;
 constructor(urls){this.urls=urls}
 drawGrid(){
  if(this.cup?.completed){this.cup.grid(this.members);return}
  const positions=this.members.map((_,i)=>40-i);
  // Rejection sampling gives every legal grid equal odds (at most 8 drivers).
  // A single waiting driver has no alternative position yet.
  do{
   for(let i=positions.length-1;i>0;i--){
    const j=randomInt(i+1);
    [positions[i],positions[j]]=[positions[j],positions[i]];
   }
  }while(positions.length>1&&this.members.some((d,i)=>d.lastGrid===positions[i]));
  this.members.forEach((d,i)=>d.grid=positions[i]);
 }
 reset(){
  this.phase='lobby';this.race=null;
  this.members=this.members.filter(d=>!d.gone);
  if(!this.members.length){this.cup=null;this.championship=false;this.course=0;this.mirror=false}
  for(const d of this.members)d.ready=d.loaded=d.retired=false;
  this.drawGrid();
 }
 advance(now){
  for(const d of this.members){
   const age=now-d.seen;
   if(age>500)d.input={park:true};
   if(age>(this.phase==='loading'?45000:12000))d.gone=d.retired=true;
  }
  if(!this.members.some(d=>!d.gone)){this.reset();return}
  if(this.phase==='lobby'&&this.members.some(d=>d.gone)){
   this.members=this.members.filter(d=>!d.gone);
   this.drawGrid();
  }
  if(this.phase==='loading'){
   if(this.members.some(d=>d.gone)){this.reset();return}
   if(this.members.every(d=>d.loaded)){
    if(this.championship)this.cup??=new LanChampionship();
    this.race=new Race(this.members,this.course,this.mirror);
    for(const d of this.members)d.lastGrid=d.grid;
    this.phase='race';this.next=now+400;
   }
  }
  if(this.phase!=='race')return;
  let budget=30;
  while(now>=this.next&&budget--){
   this.race.tick();
   this.next+=1000/120;
   if(this.race.done){
    this.cup?.score(this.race);
    this.phase='results';break;
   }
  }
  if(now-this.next>250)this.next=now;
 }
 exchange(msg,now){
  this.advance(now);
  const {action,id}=msg;
  let d=this.members.find(m=>m.id===id&&!m.gone);
  if(action==='join'&&!d){
   if(this.cup)return {error:'Championship in progress. Join when the series ends.'};
   if(this.phase!=='lobby')return {error:'Race in progress. Join when the lobby reopens.'};
   if(this.members.length>=8)return {error:'All eight driver slots are taken.'};
   const name=String(msg.name??'').replace(/[^a-zA-Z0-9 _-]/g,'').trim().slice(0,12);
   if(!name)return {error:'Enter a driver name using letters or numbers.'};
   d={id:randomUUID(),name,gear:msg.gear==='MT'?'MT':'AT',ready:false,loaded:false};
   d.paint=0;
   while(this.members.some(m=>m.paint===d.paint))d.paint++;
   this.members.push(d);
   this.drawGrid();
  }
  if(!d)return {error:'Session ended. Join again.'};
  d.seen=now;
  const host=this.members.find(m=>!m.gone)===d;
  if(action==='leave'){d.gone=d.retired=true;this.advance(now);return {left:true}}
  if(host&&msg.round===this.round){
   if(this.phase==='results'&&(!this.cup||this.cup.completed===rounds)&&
      (action==='rematch'||(action==='changeCourse'&&!this.championship))){
    if(this.cup){this.cup=null;this.course=0}
    if(action==='changeCourse')this.course=(this.course+1)%rounds;
    this.reset();
    d.ready=action==='rematch';
   }
   if(action==='reset'&&this.phase!=='lobby'&&(!this.championship||this.phase==='results')){
    if(this.cup){
     if(this.cup.completed===rounds){this.cup=null;this.course=0}
     else this.course=this.cup.completed;
    }
    this.reset();
   }
   if(action==='endCup'&&this.cup&&this.phase==='lobby'){
    this.cup=null;this.championship=false;this.course=0;this.reset();
   }
  }
  if(this.phase==='lobby'){
   if(host&&!this.cup&&action==='mode'&&typeof msg.championship==='boolean'){
    this.championship=msg.championship;
    if(this.championship)this.course=0;
    this.members.forEach(m=>m.ready=false);
   }
   if(host&&!this.cup&&action==='course'&&Number.isInteger(msg.course)&&msg.course>=0&&msg.course<rounds&&(!this.championship||msg.course===0)){
    this.course=msg.course;this.mirror=!!msg.mirror;
    this.members.forEach(m=>m.ready=false);
   }
   if(action==='ready'){d.ready=!!msg.ready;d.gear=msg.gear==='MT'?'MT':'AT'}
   if(host&&action==='start'&&(this.members.length>=2||this.cup)&&this.members.every(m=>m.ready)){
    this.round++;this.phase='loading';this.members.forEach(m=>m.loaded=false);
   }
  }
  if(msg.round===this.round){
   if(this.phase==='loading'&&action==='loaded')d.loaded=true;
   if(this.phase==='race'){
    if(action==='retire')d.retired=true;
    const u=msg.input;
    if(u&&typeof u==='object'){
     const gas=clamp(u.gasAmount,0,1),brake=clamp(u.brakeAmount,0,1);
     d.input={park:u.park===true,gasAmount:gas,brakeAmount:brake,throttle:gas>.05,brake:brake>.05,
      steerAxis:clamp(u.steerAxis??(Number(!!u.right)-Number(!!u.left)),-1,1),
      shiftDownPressed:!!u.shiftDownPressed||d.input.shiftDownPressed,
      shiftUpPressed:!!u.shiftUpPressed||d.input.shiftUpPressed,
      selectedGear:[-1,0,1,2,3,4].includes(u.selectedGear)?u.selectedGear:undefined};
    }
   }
  }
  const index=this.members.indexOf(d);
  return {id:d.id,index,host,phase:this.phase,round:this.round,course:this.course,mirror:this.mirror,
   championship:this.championship,completed:this.cup?.completed??0,
   table:this.cup&&(this.phase==='lobby'||this.phase==='results')?this.cup.table:undefined,
   urls:this.phase==='lobby'?this.urls:undefined,
   drivers:this.members.map(m=>({name:m.name,gear:m.gear,paint:m.paint,grid:m.grid,number:numbers[m.paint],ready:m.ready,loaded:m.loaded,retired:!!m.retired})),
   race:this.race?.snapshot(index)};
 }
}
