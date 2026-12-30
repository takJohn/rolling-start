import * as THREE from 'three';
import {markerColor,LanMarkers} from './lanMarkers';
import {displaySpeed,speedUnit} from './units';
import {formatTime} from './hud';
import {type Layout,type Seat,sideBySide} from './splitInput';
import type {RaceEffects} from './raceEffects';
import type {Race} from '../lan/race.mjs';
import type {Daylight} from './daylight';
import type {SpeedwayTrack} from './track';
import type {AIPackManager} from './ai';
import type {StockCarVisual,batchRivals} from './carMesh';

export type SplitWorld={
  scene:THREE.Scene;renderer:THREE.WebGLRenderer;daylight:Daylight;track:SpeedwayTrack;
  pack:AIPackManager;effects:RaceEffects[];fleet:ReturnType<typeof batchRivals>;cars:StockCarVisual[];
};

class View {
  camera=new THREE.PerspectiveCamera(60,1,.3,1800);
  markers=new LanMarkers();
  panel=document.createElement('section');
  private map=document.createElement('canvas');
  private ctx=this.map.getContext('2d')!;
  private path=new Path2D();
  private scale:number;
  private ox:number;
  private oy:number;
  private target=new THREE.Vector3();
  private forward=new THREE.Vector3();
  private labels:NodeListOf<HTMLElement>;
  constructor(private i:number,track:SpeedwayTrack,race:Race){
    this.panel.style.setProperty('--team',markerColor(race.drivers[i].paint));
    this.panel.innerHTML='<header><b>'+race.drivers[i].name+'</b><span></span><span></span></header><strong></strong><footer><span></span><span></span></footer><aside></aside>';
    this.labels=this.panel.querySelectorAll<HTMLElement>('span,strong,aside');
    this.map.width=380;this.map.height=262;
    this.panel.append(this.map);
    const {minX,maxX,minZ,maxZ}=track.bounds;
    this.scale=Math.min(334/(maxZ-minZ),216/(maxX-minX));
    this.ox=190+(maxZ+minZ)*this.scale/2;
    this.oy=131-(maxX+minX)*this.scale/2;
    for(const p of track.minimapPoints)this.path.lineTo(this.ox-p.z*this.scale,this.oy+p.x*this.scale);
    this.path.closePath();
  }
  private label(i:number,text:string){
    if(this.labels[i].textContent!==text)this.labels[i].textContent=text;
  }
  draw(world:SplitWorld,race:Race,seat:Seat,w:number,h:number,dt:number){
    const {i,camera,forward,target,ctx}=this;
    const {track,scene,daylight,pack,cars,renderer}=world;
    const p=race.players[i],mode=seat.camera,look=seat.look;
    const sample=track.sampleAt(p.s);
    forward.copy(sample.tangent).multiplyScalar(p.direction);
    if(look)forward.negate();
    else if(mode===3)forward.set(0,0,-1).applyQuaternion(p.worldQuat);
    else if(mode===2)forward.applyAxisAngle(sample.up,p.driftAngle*p.direction*.65);
    const narrow=Math.max(0,1.4-w/h);
    camera.aspect=w/h;
    camera.fov=(look?62:[58,53,65,59][mode])+Math.min(6,Math.abs(p.speed)*.06);
    camera.updateProjectionMatrix();
    camera.up.copy(sample.up);
    camera.position.copy(p.worldPos)
      .addScaledVector(forward,look?2.5:[-6.9-narrow*3,-12.7,2.2,.32][mode])
      .addScaledVector(sample.up,look?1.35:[2.5,5.8,.84,1.55][mode]);
    target.copy(p.worldPos).addScaledVector(forward,look?30:[13,21,32,32][mode]);
    camera.lookAt(target);
    cars[i].root.visible=!look&&mode!==2;
    cars[1-i].root.visible=true;
    // Advance course animation only once. Re-evaluate visibility for the second car.
    track.updateScenery(i?0:dt,p.s,race.time<0?0:p.lap,p.worldPos);
    daylight.follow(p.worldPos,sample.tangent);
    world.fleet(camera,track,false,daylight,pack.cars[race.proxyStart].visual);
    this.markers.tags[0].active=!race.finish.has(1-i);
    this.markers.update(camera,h);
    renderer.render(scene,camera);
    this.markers.tags[0].sprite.visible=false;
    const time=race.time,finish=race.finish.get(i);
    let rank=1;
    for(let j=0;j<race.field.length;j++){
      const other=race.finish.get(j);
      if(other!==undefined?other<(finish??Infinity):finish===undefined&&race.field[j].totalDistance>p.totalDistance)rank++;
    }
    this.label(0,rank+'/40');
    this.label(1,'LAP '+Math.min(p.lap,p.totalLaps)+'/'+p.totalLaps);
    this.labels[2].classList.toggle('finished',finish!==undefined);
    this.label(2,finish!==undefined?'FINISH!':time < -3?track.course.name:time<0?String(Math.ceil(-time)):time<.8?'GO!':'');
    this.label(3,race.drivers[i].gear+' '+(p.reversing?'R':p.neutral?'N':p.gear));
    this.label(4,displaySpeed(Math.abs(p.speed))+' '+speedUnit());
    this.label(5,finish!==undefined?'#'+rank+'  '+formatTime(finish):race.limit-time<=60?Math.ceil(race.limit-time)+' SEC':formatTime(Math.max(0,time-race.drivers[i].lapStart)));
    ctx.clearRect(0,0,380,262);
    ctx.strokeStyle='#041238';ctx.lineWidth=17;ctx.stroke(this.path);
    ctx.strokeStyle='white';ctx.lineWidth=7;ctx.stroke(this.path);
    for(let j=39;j>=2;j--){
      const pos=pack.cars[j-1-Number(!!race.king)].visual.root.position;
      ctx.beginPath();ctx.arc(this.ox-pos.z*this.scale,this.oy+pos.x*this.scale,5,0,Math.PI*2);
      ctx.fillStyle='#ffdf18';ctx.fill();
      ctx.strokeStyle='#041238';ctx.lineWidth=2;ctx.stroke();
    }
    // Give both players a visible colour even when they occupy the same map pixel.
    const x=this.ox-p.worldPos.z*this.scale,y=this.oy+p.worldPos.x*this.scale;
    const rival=race.players[1-i].worldPos;
    const dx=this.ox-rival.z*this.scale-x,dy=this.oy+rival.x*this.scale-y;
    const overlap=Math.hypot(dx,dy)<29;
    ctx.beginPath();ctx.arc(x+(overlap?0:dx),y+(overlap?0:dy),overlap?21:12,0,Math.PI*2);
    ctx.fillStyle=markerColor(race.drivers[1-i].paint);ctx.fill();ctx.strokeStyle='#041238';ctx.lineWidth=4;ctx.stroke();
    ctx.beginPath();ctx.arc(x,y,overlap?11:15,0,Math.PI*2);
    ctx.fillStyle=markerColor(race.drivers[i].paint);ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=4;ctx.stroke();
  }
}
export class SplitView {
  root=document.createElement('div');
  private views:View[];
  constructor(private world:SplitWorld,private race:Race){
    this.root.id='split-race';
    this.views=[0,1].map(i=>{
      const v=new View(i,world.track,race);
      v.markers.load(world.scene,[{visual:world.cars[1-i],crash:race.players[1-i].crash}],race.drivers,i);
      this.root.append(v.panel);
      return v;
    });
    document.body.append(this.root);
  }
  render(layout:Layout,seats:Seat[],dt:number){
    const {renderer,pack,cars,track}=this.world;
    const W=renderer.domElement.clientWidth,H=renderer.domElement.clientHeight;
    if(!W||!H)return;
    const vertical=sideBySide(layout,W,H);
    this.root.classList.toggle('vertical',vertical);
    pack.syncVisuals(track);
    for(let i=0;i<2;i++){
      const p=this.race.players[i],v=cars[i];
      if(dt)this.world.effects[i].update(dt,p,track,this.race.drivers[i].impact,false);
      v.root.position.copy(p.worldPos);v.root.quaternion.copy(p.worldQuat);
      v.setCrash(p.crash);
      v.setWheelTravel(p.totalDistance,p.speed,track.tunnelShade(p.s),track,p.lateral,p.wheelDistance);
      v.brakeLights.color.setHex(this.race.drivers[i].input.brake?0xff2222:0x881111);
      for(const wheel of v.frontWheels)wheel.rotation.y=-p.wheelAngle;
    }
    renderer.setScissorTest(true);
    try{
      this.views.forEach((v,i)=>{
        const x=vertical?i*Math.floor(W/2):0,y=vertical?0:(1-i)*Math.floor(H/2);
        const w=vertical?(i?W-x:Math.floor(W/2)):W,h=vertical?H:(i?Math.floor(H/2):H-y);
        renderer.setViewport(x,y,w,h);renderer.setScissor(x,y,w,h);
        v.draw(this.world,this.race,seats[i],w,h,dt);
      });
    }finally{
      renderer.setScissorTest(false);
      renderer.setViewport(0,0,W,H);
    }
  }
  close(){
    this.views.forEach(v=>v.markers.reset());
    this.root.remove();
  }
}
