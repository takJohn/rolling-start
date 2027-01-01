import {storageCourse} from './courseStorage';
import {RaceScreen} from './screenWakeLock';
import {drivingSound} from './drivingSound';
import {Split} from './split';
import {parade} from './podium';
import {lanPaintOrder} from './lanGrid';
import {Lan} from './lan';
declare const __LAN__:boolean;
import {installScrollCues} from './scrollCues';
import {Wheel} from './wheel';
import {startScroll,stopScroll} from './menuRepeat';
import {EndCredits} from './endCredits';
import {Attract,type CreditCamera} from './attract';
import {Tour} from './tour';
import {disposeTrack} from './disposeTrack';
import {Scores} from './scores';
import {showAttackResults} from './attackResults';
import {Attack,recordKey} from './attack';
import {Front} from './front';
import {FrameMeter} from './frameMeter';
import { crowdLevel } from './terraces';
import { canSalute } from './cannon';
import { button, keycap, setButton, plainKey } from './buttons';
import { GearSelector, shifting } from './shifter';
import { gearKeys, layout, switchLayout, keyLabel } from './keyboard';
import {brakeBloom} from './bloom';
import { Commentary } from './commentary';
import { RenderBudget } from './renderBudget';
import { Daylight } from './daylight';
import { RaceHaptics } from './haptics';
import { FinishSequence } from './finish';
import { Controls } from './controls';
import { RacePad } from './pad';
import { RaceTiming } from './timing';
import { displaySpeed, speedUnit, toggleUnits } from './units';
import { PitMenu } from './pause';
import * as THREE from 'three';
import { AIPackManager } from './ai';
import { ArcadeAudio } from './audio';
import { RaceEffects } from './raceEffects';
import { createStockCarMesh, PLAYER_LIVERY, AI_LIVERIES, batchRivals } from './carMesh';
import { ArcadeHUD, formatDelta, formatOrdinal, formatTime } from './hud';
import { InputState, MPS_TO_MPH, PlayerCarPhysics, TransmissionMode, ROLLING_START_SECONDS, GRID_DISTANCE, TOP_KPH } from './physics';
import { SpeedwayTrack, bluewater } from './track';
import { cairn } from './cairn';
import { ridgeCrowd } from './ridgeLandmarks';
import { redrock } from './redrock';

import { coast } from './coast';
import {Championship,classify,standings,YOU} from './championship';
import {World} from './world';
import { harbour } from './harbour';
const circuits = [bluewater,cairn,redrock,coast,harbour];

type GamePhase = 'title' | 'countdown' | 'racing' | 'runout' | 'finished';
type CameraMode = 0 | 1 | 2 | 3; // 0: Chase Close, 1: Chase Far, 2: Bumper, 3: Hood/Roof
const CAMERA_NAMES = ['CHASE CAM', 'WIDE CHASE', 'BUMPER CAM', 'HOOD CAM'] as const;


import { TouchControls } from './touch';
// Keep save errors separate from lap, countdown and finish announcements.
function warnSave(record:string){
  const host=document.querySelector('dialog[open]')??document.body;
  const message=document.createElement('div');
  message.className='save-warning';
  message.setAttribute('role','status');
  message.textContent=record+' • Session only. Browser storage unavailable.';
  document.querySelector('.save-warning')?.remove();
  host.append(message);
  window.setTimeout(()=>message.remove(),5000);
}

class RollingStartGame {
  private lan?:Lan;
  private splitScreen?:Split;
  private secondEffects?:RaceEffects;
  private secondCar?:ReturnType<typeof createStockCarMesh>;
  private multiplayerParade=(paints:number[],won:boolean,done:()=>void)=>{
    this.stopRaceAudio();
    const podium=paints.map(id=>id===0?PLAYER_LIVERY:AI_LIVERIES[id-1]);
    this.audio.championshipMusic();
    if(won)this.audio.resultVoice('champion');
    const cleanup=parade({renderer:this.renderer,scene:this.scene,track:this.track,daylight:this.daylight},
      podium,time=>{if(time>=16)done()});
    return ()=>{cleanup();this.stopRaceAudio()};
  };
  private splitMenu(){
    stopScroll();
    this.keys.clear();this.touch.clear();this.haptics.stop();this.wheel.stop();
    this.titleScreen.classList.add('hidden');
    this.splitScreen=new Split({
      courses:circuits,audio:this.audio,celebrate:this.multiplayerParade,
      prepare:(course,mirror,king)=>{
        this.audio.stopMenuVoice();this.audio.setMenuMusic(false);this.audio.stopPreview();this.audio.unlock();
        this.phase='title';this.practice=this.attack=false;
        this.selectCircuit(circuits[course]);this.setLayout(mirror);
        this.playerVisual.bodyGroup.rotation.set(0,0,0);
        this.playerVisual.bodyGroup.position.y=0;
        if(!this.secondCar){
          this.secondCar=createStockCarMesh(PLAYER_LIVERY);
        }
        this.secondCar.setLivery(AI_LIVERIES[king?AI_LIVERIES.length-1:0]);
        this.secondEffects??=new RaceEffects();
        this.secondEffects.reset();
        this.scene.add(this.secondEffects.group);
        this.secondCar.damage.reset();
        this.scene.add(this.secondCar.root);
        this.glow(this.playerVisual,this.aiPack.cars,false,this.track.harbour);
        this.lastFrameTime=performance.now();
        return {scene:this.scene,renderer:this.renderer,daylight:this.daylight,track:this.track,
          pack:this.aiPack,effects:[this.particles,this.secondEffects],fleet:this.updateFleet,cars:[this.playerVisual,this.secondCar]};
      },
      stop:()=>this.stopRaceAudio(),
      exit:()=>{
        this.splitScreen=undefined;
        this.secondCar?.root.removeFromParent();
        this.secondEffects?.group.removeFromParent();
        this.audio.setPaused(false);this.rearmPad=true;
        this.returnToTitle();this.front.show('multiplayer');
      }
    },circuits.indexOf(this.track.course),this.track.direction===-1);
  }
  private setLanPaint(slot:number,drivers:{paint:number}[]){
    const order=lanPaintOrder(drivers);
    // Lan.apply renders field index zero in the local player's rival mesh.
    [order[0],order[slot]]=[order[slot],order[0]];
    order.forEach((paint,i)=>{
      const visual=i===0?this.playerVisual:this.aiPack.cars[i-1].visual;
      visual.setLivery(paint===0?PLAYER_LIVERY:AI_LIVERIES[paint-1]);
    });
  }
  private readonly touch = new TouchControls(code=>{
    if (this.pause.open) return;
    if (this.phase==='runout') return this.showResults();
    if (this.phase!=='racing' && this.phase!=='countdown') return;
    switch(code){
      case 'KeyX': this.brakeTap=true; break;
      case 'KeyA': this.shiftDownQueued=true; break;
      case 'KeyS': this.shiftUpQueued=true; break;
      case 'Escape': this.pauseRace(); break;
      case 'KeyD': if(this.attack)this.restart();else if(this.practice) this.resetCorner(); break;
      case 'KeyC': this.changeCamera(); break;
    }
  });
  private readonly daylight: Daylight;
  private readonly glow: ReturnType<typeof brakeBloom>;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;

  private track: SpeedwayTrack;
  private tracks = new Map<string,SpeedwayTrack>();
  private salutePending = false;
  private readonly player = new PlayerCarPhysics();
  private readonly playerVisual = createStockCarMesh(PLAYER_LIVERY);
  private readonly aiPack = new AIPackManager(this.playerVisual.damage);
  private readonly updateFleet = batchRivals(this.aiPack.group,this.aiPack.cars);
  private readonly particles = new RaceEffects();
  private readonly hud = new ArcadeHUD();
  private readonly audio = new ArcadeAudio();

  private commentary = new Commentary();
  private raceNumber=0;
  private victoryRadio='';
  private timeoutRadio=0;
  private rearGap=Infinity;
  private rearGain=0;
  private sampleTrafficAt=0;
  private readonly timing = new RaceTiming(true,warnSave);
  private readonly finish = new FinishSequence();
  private completedRace = false;
  private readonly raceScreen = new RaceScreen();
  private phase: GamePhase = 'title';
  private transmission: TransmissionMode = 'AT';
  private lookingBack = false;
  private cameraMode: CameraMode = 0;
  private drivingCamera: CameraMode = 0;
  private changeCamera(mode = ((this.cameraMode+1)%4) as CameraMode){
    this.drivingCamera=this.cameraMode=mode;
    try{localStorage.setItem('rollingstart.camera',String(mode))}catch{ /* Session only */ }
    if(this.phase==='racing')this.hud.showCallout(CAMERA_NAMES[mode],'',850,'subtle');
  }

  private audioNoticeTimer?:number;
  private audioNotice(message:string){
    if(this.phase==='racing')this.hud.showCallout(message,'',850,'subtle');
    if(this.phase!=='countdown')return;
    // The central callout belongs to the start lights until GO.
    document.body.dataset.audioNotice=message;
    clearTimeout(this.audioNoticeTimer);
    this.audioNoticeTimer=window.setTimeout(()=>{delete document.body.dataset.audioNotice},850);
  }
  private countdownTimer = 0;
  private needsFourth = false;
  private lastCountdownStep = -1;
  private raceTimer = 45.0;
  private totalRaceTime = 0;
  private currentLapTime = 0;
  private attractAngle = 0;
  private demoRace=new Attract(new PlayerCarPhysics());
  private readonly bump = new THREE.Vector3();
  private readonly bumpVelocity = new THREE.Vector3();
  private incidentView = 0;
  private flightView = 0;
  private flightSide = 0;
  private travelYaw = 0;
  private followingTurn = false;
  private exitYaw = 0;
  private exitTime = 0;
  private slideView = 0;
  private roll = 0;
  private rollSpeed = 0;
  private heave = 0;
  private roadPitch = 0;
  private pitch = 0;
  private pitchSpeed = 0;
  private brakeTap = false;
  private lastDirection = 0;
  private practice = false;
  private peakSlip = 0;
  private cornerStart = 0;
  private cornerMinimum = Infinity;
  private readonly balance = document.getElementById('balance')!;
  private readonly sectionClock=document.createElement('b');
  private readonly sectionTarget=document.createElement('span');
  private readonly split = document.getElementById('practice-split')!;
  private practiceHit = false;
  private cornerScored = false;
  private readonly cue = document.getElementById('practice-cue')!;
  private readonly lastRun = document.getElementById('practice-last')!;
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  private readonly haptics = new RaceHaptics();
  private readonly pad = new RacePad();
  private readonly wheel = new Wheel();
  private readonly controls = new Controls(this.pad,()=>{
    this.refreshKeyboard();
    this.refreshPad();
  },kind=>this.audio.menuChime(kind),()=>this.haptics.test(),this.wheel);
  private showControls(){
    if(!this.pause.open)this.audio.menuChime('select');
    this.keys.clear();
    document.getElementById('pad-config')!.blur();
    this.controls.show(this.touch.enabled);
  }
  private readonly keys = new Set<string>();
  private selectedGear?: number;
  private selector=new GearSelector();
  private neutralLatched=false;
  private get direct(){
    return this.transmission==='MT' && shifting!=='Sequential' && (!this.touch.enabled||this.pad.connected);
  }
  private get directPad(){return this.direct && this.pad.connected && !this.pad.wheel}
  private get fourthKey(){
    if(this.directPad)return this.pad.gearLabel(3);
    if(this.pad.wheel&&this.direct)return 'Gear 4';
    return this.pad.connected?this.pad.labels.up:this.touch.enabled?'▲':keyLabel(layout.gear4);
  }
  private blockedGearButtons=0;
  private gearButton(i:number){return this.pad.wheel?21+i:this.pad.gearSlots[i]}
  private gearInput(){
    if(!this.direct||shifting!=='H-Shifter · Hold')this.neutralLatched=false;
    if(!this.direct||this.phase==='title')return this.selectedGear;
    if(this.selectedGear===-1){
      this.neutralLatched=false;
      return -1;
    }
    if(shifting==='H-Shifter · Hold'){
      if(this.selectedGear!==undefined)this.neutralLatched=this.selectedGear===0;
      else if(this.neutralLatched&&(this.shiftDownQueued||this.shiftUpQueued)){
        this.neutralLatched=false;
        if(this.shiftDownQueued&&this.player.canChangeDirection)return -1;
      }
      if(this.neutralLatched)return 0;
    }
    let held=0;
    for(let i=0;i<4;i++){
      const slot=this.gearButton(i);
      if(!this.pad.held(slot))this.blockedGearButtons&=~(1<<slot);
      if(this.keys.has(layout[gearKeys[i]]) || (this.pad.connected && this.pad.held(slot) && !(this.blockedGearButtons&(1<<slot))))
        held|=1<<(i+1);
    }
    // A gated wheel shifter can already be in position when the countdown begins.
    const pressed=this.selectedGear??(this.pad.wheel&&held?31-Math.clz32(held):undefined);
    const gear=this.selector.select(pressed,held);
    if(gear===0 && this.directPad && this.pad.held(26) && this.player.reversing)return -1;
    if(gear===0 && ((this.pad.wheel&&this.pad.held(4))||layout.down.some(code=>this.keys.has(code))) &&
       (this.player.reversing||this.player.canChangeDirection))return -1;
    return gear;
  }
  private shiftUpQueued = false;
  private shiftDownQueued = false;

  // UI overlays
  private readonly titleScreen = document.getElementById('title-screen')!;
  private readonly finishScreen = document.getElementById('finish-screen')!;
  private readonly finishHeader = document.getElementById('finish-header')!;
  private readonly finishPosition = document.getElementById('finish-position')!;
  private readonly statTotalTime = document.getElementById('stat-total-time')!;
  private readonly statBestLap = document.getElementById('stat-best-lap')!;
  private readonly statTopSpeed = document.getElementById('stat-top-speed')!;

  private accumulator = 0;
  private readonly ending=new EndCredits(circuits,(shot,split)=>this.creditScene(shot,split));
  private readonly pause = new PitMenu(
    () => this.resumeRace(),
    () => { this.resumeRace(); this.restart(); },
    () => this.attack?this.endAttack():this.returnToTitle(),
    this.audio,
    () => this.switchUnits(),
    () => this.showControls(),
    kind => this.audio.menuChime(kind),
    () => this.returnToTitle(true),circuits,()=>this.ghostOn,()=>this.toggleGhost()
  );
  private meter?:FrameMeter;
  private readonly budget = new RenderBudget();
  private bufferWidth = 0;
  private bufferHeight = 0;
  private bufferDpr = 0;
  private resizeBuffer() {
    // Mobile browser chrome can change the canvas independently of innerHeight.
    const {width:w, height:h} = this.renderer.domElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio;
    if (!w || !h) return false;
    if (w === this.bufferWidth && h === this.bufferHeight && dpr === this.bufferDpr) return false;
    this.bufferWidth = w;
    this.bufferHeight = h;
    this.bufferDpr = dpr;
    this.camera.aspect = w/h;
    this.camera.updateProjectionMatrix();
    this.renderer.setDrawingBufferSize(w,h,this.budget.resize(w,h,dpr,this.touch.enabled));
    return true;
  }
  private lastFrameTime = 0;

  private front!:Front;
  private attack=false;
  private solo=new Attack(warnSave);
  private cup=new Championship();
  private world=new World(this.cup,circuits,ok=>this.audio.menuChime(ok?'select':'move'),()=>({renderer:this.renderer,scene:this.scene,track:this.track,daylight:this.daylight}));
  private championshipMenu(){
    this.world.menu(mirror=>{
      this.world.close();
      this.selectCircuit(bluewater);
      this.setLayout(mirror);
      this.front.show('gear');
      this.audio.previewCourse(this.track.course.id);
      if(mirror)void this.audio.menuVoice('mirror');
    },()=>{this.world.close();this.audio.stopMenuVoice()});
    this.refreshPad();
  }
  private nextRound(){
    const s=this.cup.active!;
    this.world.close();
    this.stopRaceAudio();
    this.phase='title';
    this.selectCircuit(circuits[s.rounds.length]);
    if((this.track.direction===-1)!==s.mirror)this.setLayout(s.mirror);
    this.setTransmission(s.gear);
    this.attack=false;
    this.startRace();
  }
  private roundTable(){
    const s=this.cup.active!,final=s.rounds.length===5;
    const exit=()=>{this.world.close();this.returnToTitle()};
    if(final&&standings(s)[0].id===YOU)this.audio.resultVoice('champion');
    this.world.board(final?exit:()=>this.nextRound(),exit,
      ()=>this.audio.championshipMusic(),()=>this.audio.resultVoice('thanks'));
    if(!final&&this.phase==='finished'&&this.completedRace){
      const rows=standings(s),me=rows.findIndex(row=>row.id===YOU);
      const gap=rows[0].total-rows[me].total;
      if(me===0||gap<=6*(5-s.rounds.length))this.audio.announce(me===0?'R15':s.rounds.length===4?'R39':'R40',false);
    }
  }
  private scores=new Scores(ok=>this.audio.menuChime(ok?'select':'move'),warnSave);
  private get recordId(){return recordKey(this.track.course.id,this.track.direction===-1,this.transmission,this.attack)}
  private endAttack(){
    this.resumeRace();
    this.solo.hideGhost();
    this.phase='finished';
    this.stopRaceAudio();
    this.hud.setVisible(false);
    showAttackResults(this.solo.results(),this.track,this.transmission,
      displaySpeed(this.player.topSpeedMph/MPS_TO_MPH)+' '+speedUnit());
    this.openFinishMenu();
  }
  private ghostOn=true;
  private toggleGhost(){
    this.ghostOn=!this.ghostOn;
    this.solo.setGhostEnabled(this.ghostOn);
    try{localStorage.setItem('rollingstart.ghost',this.ghostOn?'on':'off')}catch{}
  }
  private tour=new Tour();
  private preview(next:SpeedwayTrack['course'],direction=1){
    if(next===this.track.course)return;
    this.front.preview(next.name,()=>this.selectCircuit(next),direction,this.tracks.has(next.id)?undefined:next);
  }
  constructor() {
    const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    if(new URLSearchParams(location.search).get('perf')==='1')this.meter=new FrameMeter(this.renderer);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.glow = brakeBloom(this.scene);
    this.scene.background = new THREE.Color(0x1b7eff);
    this.scene.fog = new THREE.Fog(0xb6ddf9, 200, 1100);

    this.camera = new THREE.PerspectiveCamera(64, 1, 0.3, 1800);

    // World objects
    const first = circuits.find(c => c.id === document.documentElement.dataset.circuit) ?? bluewater;
    this.track = new SpeedwayTrack(first);
    this.track.onTrainHorn=(lap,direction)=>this.audio.trainHorn(lap,direction);
    this.tracks.set(this.track.course.id,this.track);
    this.scene.add(this.track.group);
    this.scene.add(this.playerVisual.root);
    this.scene.add(this.aiPack.group);
    this.scene.add(this.particles.group);
    this.daylight = new Daylight(this.renderer, this.scene, this.track.group, [this.playerVisual.root, this.aiPack.group]);


    this.showCircuit(false);
    this.bindEvents();
    try{
      if(localStorage.getItem('rollingstart.transmission')==='MT')this.setTransmission('MT');
    }catch{ /* Storage can be disabled in embedded games. */ }
    try{
      const camera=localStorage.getItem('rollingstart.camera');
      if(camera && /^[0-3]$/.test(camera))this.drivingCamera=Number(camera) as CameraMode;
    }catch{ /* Session only */ }
    try{this.ghostOn=localStorage.getItem('rollingstart.ghost')!=='off'}catch{}
    this.front=new Front({
      course:()=>this.track.course.name+' • '+(this.front?.mode===1?'∞':this.track.course.laps)+' LAP'+(this.front?.mode!==1&&this.track.course.laps===1?'':'S'),
      mirror:()=>this.track.direction===-1,manual:()=>this.transmission==='MT',
      sectionBest:async section=>{
        const gear=this.transmission;
        const time=await this.solo.savedTime(this.sectionKey(section),true);
        return Number.isFinite(time)?gear+' '+formatTime(time):'';
      },
      bestTime:(gear,mode)=>{
        const c=this.track.course,mirror=this.track.direction===-1;
        return mode===1?this.solo.savedTime(recordKey(c.id,mirror,gear,true)):
          Promise.resolve(Math.min(
            this.scores.bestTime(recordKey(c.id,mirror,gear,false)),
            this.timing.savedTime(gear,c.laps,mirror,c.recordId??c.id,c.checkpoints?.length)
          ));
      },
      track:()=>this.track,stage:()=>circuits.indexOf(this.track.course),
      mirrorCourse:()=>this.toggleCourse(),
      resetCourse:()=>this.selectCircuit(bluewater),
      voice:line=>{
        if(!line)return this.audio.stopMenuVoice();
        if(line==='automatic'||line==='manual'){
          this.audio.prepareRadio();
          this.audio.prepareCourseMusic(this.track.course.id);
          this.prepareGrid();
        }
        void this.audio.menuVoice(line);
      },
      music:active=>this.audio.setMenuMusic(active),
      enter:continuing=>{
        this.tour.reset();
        if(!continuing)this.audio.previewCourse(this.track.course.id);
      },
      leave:()=>this.audio.stopPreview(),
      move:x=>this.moveCircuit(x),next:()=>this.moveCircuit(1),
      courseCount:circuits.length,
      startDemo:()=>this.demoRace.start(this.track,this.aiPack),
      stopDemo:()=>{this.attractAngle=0;this.resetWorld()},
      sound:ok=>this.audio.menuChime(ok?(this.front.confirmingGear?'shift':'select'):'move'),
      ghost:()=>this.ghostOn,toggleGhost:()=>this.toggleGhost(),
      updates:()=>this.pause.updates(),
      credits:()=>this.pause.credits(),
      world:()=>this.championshipMenu(),
      split:()=>this.splitMenu(),
      records:()=>this.scores.browse(circuits,circuits.indexOf(this.track.course),this.track.direction===-1,this.transmission),
      race:(mode,manual)=>{
        this.setTransmission(manual?'MT':'AT');
        try{localStorage.setItem('rollingstart.transmission',this.transmission)}catch{ /* Session only */ }
        this.attack=mode===1;
        if(mode===5)this.cup.start(this.transmission,this.track.direction===-1);
        this.startRace(mode===2);
      }
    });
    // Some browsers need a keyboard or pointer gesture to resume Web Audio.
    const wake = (event:Event) => {
      if(!event.isTrusted)return;
      if(this.splitScreen){this.audio.unlock();return}
      if(this.lan){this.audio.unlock();return}
      if(this.phase==='title'){
        this.audio.primeAudio();
        if(this.front.courseMusic)this.audio.resumePreview();
        else this.audio.setMenuMusic(true);
      }else if(!this.pause.open)this.audio.unlock();
    };
    window.addEventListener('pointerdown', wake, true);
    window.addEventListener('pointerdown',()=>stopScroll(),true);
    window.addEventListener('pointerup', wake, true);
    window.addEventListener('keydown', wake, true);
    if(typeof __LAN__!=='undefined'&&__LAN__){
      this.titleScreen.classList.add('hidden');
      this.lan=new Lan(circuits,{
        prepareMusic:id=>this.audio.prepareCourseMusic(id),
        silenceDriver:()=>this.audio.updateEngine(0,0,0,false),
        input:()=>this.readInput(),unlock:()=>this.audio.unlock(),controls:()=>this.showControls(),
        stop:()=>{
          this.lan!.markers.reset();
          this.stopRaceAudio();this.haptics.stop();this.wheel.stop();this.hud.setVisible(false);
          this.phase='title';this.touch.clear();this.keys.clear();
        },
        results:()=>{
          this.stopRaceAudio();this.haptics.stop();this.wheel.stop();this.hud.setVisible(false);
          this.lan!.markers.reset();this.phase='finished';
        },
        finish:()=>{this.audio.playFinish(false);this.haptics.stop();this.wheel.stop()},
        music:()=>void this.audio.playFinishMusic('attack'),
        celebrate:this.multiplayerParade,
        load:s=>{
          this.phase='title';this.selectCircuit(circuits[s.course]);this.setLayout(s.mirror);
          this.setTransmission(s.drivers[s.index].gear);
          this.setLanPaint(s.index,s.drivers);
          this.lan!.markers.load(this.scene,this.aiPack.cars,s.drivers,s.index);
          this.hud.lanMarkers=this.lan!.markers;
          this.keys.clear();this.touch.clear();this.startRace();
          this.renderFrame(0);
        }
      });
    }
    // World construction time is not a simulation tick.
    this.lastFrameTime = performance.now();
    this.loop(this.lastFrameTime);
    // Exclude the first shader compilation and texture uploads as well.
    this.lastFrameTime = performance.now();
  }

  private resetWorld(start?:number): void {
    this.track.salute?.(true);
    this.track.roadside?.reset();
    this.haptics.stop();
    this.wheel.stop();
    this.bump.setScalar(0);
    this.bumpVelocity.setScalar(0);
    this.flightView = this.flightSide = this.incidentView = 0;
    this.followingTurn = false;
    this.exitYaw = this.exitTime = 0;
    this.heave = this.roadPitch = this.travelYaw = this.slideView = 0;
    this.roll = this.rollSpeed = this.pitch = this.pitchSpeed = 0;
    this.particles.reset();
    this.neutralLatched=false;
    this.player.resetForRollingStart(this.track, this.transmission, start);
    this.aiPack.resetForRollingStart(this.track, this.practice || this.attack ? 0 : Math.random(), start);
    document.body.classList.toggle('practising', this.practice);
    for (const car of this.aiPack.cars) car.visual.root.visible = !this.practice;
    this.syncPlayerVisual();
    // First load, course changes, mirror switches and race restarts.
    this.resizeBuffer();
  }

  private lastCorner?: {result:string, angle:number, minimum:number, exit:number};
  private showCornerSpeeds() {
    const run = this.lastCorner;
    if (run) this.lastRun.textContent = run.result + '  /  ' + run.angle + '°  /  ' +
      displaySpeed(run.minimum) + ' MIN  /  ' + displaySpeed(run.exit) + ' ' + speedUnit() + ' EXIT';
  }
  private changeKeyboard() {
    this.keys.clear();
    switchLayout();
    this.refreshKeyboard();
  }
  private refreshKeyboard() {
    const toggle = document.getElementById('keyboard-toggle')!;
    toggle.dataset.layout = layout.name;
    const extras=[layout.camera,layout.back,'Esc','KeyK'];
    document.querySelectorAll('.title-controls.key-controls > div:last-child kbd').forEach((el,i)=>el.textContent=keyLabel(extras[i]));
    toggle.querySelector('b')!.textContent=layout.name;
    const next = layout.name === 'Arrows' ? 'WASD' : 'Arrows';
    toggle.setAttribute('aria-label', 'Keyboard layout: ' + layout.name + '. Switch to ' + next + ' (K)');
    for (const el of document.querySelectorAll('#btn-practice .key-controls'))
      el.textContent = keyLabel(layout.practice);
    const labels = [layout.gas,layout.brake,layout.left,layout.right,layout.down[0],layout.up[0]];
    document.querySelectorAll('.drive-keys kbd').forEach((el,i)=>el.textContent=keyLabel(labels[i]));
    toggle.title='Switch to '+next+' (K)';
  }

  private moveCircuit(direction:number){
    const index=circuits.indexOf(this.track.course);
    if(!this.front.demo)this.audio.menuChime('move');
    this.preview(circuits[(index+direction+circuits.length)%circuits.length],direction);
  }

  private selectCircuit(next: SpeedwayTrack['course']) {
    if (this.phase !== 'title') return;
    const mirror = this.track.direction === -1;
    if (next === this.track.course) return;
    this.tour.reset();
    const firstVisit=!this.tracks.has(next.id);
    const track=this.loadCircuit(next);
    this.scene.remove(this.track.group);
    this.track = track;
    this.scene.add(track.group);
    this.showCircuit(mirror);
    // Upload the new scenery and compile its visible materials during
    // course selection, before the rolling start clock can advance.
    if (firstVisit) this.renderFrame(0);
    this.lastFrameTime = performance.now();
  }

  private readonly prepared = new WeakSet<SpeedwayTrack>();

  // Use the existing transmission confirmation. Never wait for GPU work
  // on the countdown clock or step the simulation to prime a camera view.
  private prepareGrid(){
    const track=this.track;
    this.hud.prepareMinimap(track);
    if(this.prepared.has(track))return;
    const active=()=>track===this.track && this.front.confirmingGear;
    requestAnimationFrame(()=>{
      if(!active())return;
      const materials=this.renderer.compile(this.scene,this.camera);
      const maps=new Set<THREE.Texture>();
      for(const mat of materials){
        if('map' in mat && mat.map instanceof THREE.Texture && !(mat.map instanceof THREE.VideoTexture))
          maps.add(mat.map);
      }
      const textures=maps.values();
      let audioReady=!track.coast;
      const warm=()=>{
        if(!active())return;
        const until=performance.now()+1.5;
        do{
          if(!audioReady){
            audioReady=this.audio.prepareBayAudio();
            continue;
          }
          const next=textures.next();
          if(next.done){
            this.prepared.add(track);
            return;
          }
          this.renderer.initTexture(next.value);
        }while(performance.now()<until);
        requestAnimationFrame(warm);
      };
      requestAnimationFrame(warm);
    });
  }

  private loadCircuit(next:SpeedwayTrack['course']){
    let track = this.tracks.get(next.id);
    if (!track) {
      track = new SpeedwayTrack(next);
      track.onTrainHorn=(lap,direction)=>this.audio.trainHorn(lap,direction);
      this.daylight.prepare(track.group);
    }
    this.tracks.delete(next.id);
    this.tracks.set(next.id,track);
    if(this.tracks.size>2){
      const oldest=[...this.tracks.values()].find(t=>t!==track&&t!==this.track)!;
      this.tracks.delete(oldest.course.id);
      disposeTrack(oldest.group,[this.scene,track.group]);
    }
    return track;
  }

  private showCircuit(mirror:boolean) {
    const next = this.track.course;
    const laps = document.getElementById('stage-laps')!;
    laps.textContent = next.laps+(next.laps===1?' LAP':' LAPS');
    laps.setAttribute('aria-label',next.name+', '+next.laps+(next.laps===1?' lap':' laps'));
    this.setLayout(mirror);
  }

  private toggleCourse() {
    if (this.phase !== 'title') return;
    this.audio.menuChime('select');
    this.setLayout(this.track.direction === 1);
  }

  private setSky(track:SpeedwayTrack){
    const late = !!track.course.lateSun;
    this.daylight.setSky(track.sunDirection,late,track.canyon,track.coast,track.harbour);
    this.scene.fog!.color.setHex(track.harbour ? 0x304667 : track.coast ? 0xd9dfe9 : late ? 0xf3c7ac : track.canyon ? 0xb4cce1 : 0xb6ddf9);
    (this.scene.background as THREE.Color).setHex(track.harbour ? 0x253858 : late ? 0xffdfa6 : 0x1b7eff);
  }

  private setLayout(mirror:boolean) {
    this.track.setMirror(mirror);

    this.setSky(this.track);
    const button = document.getElementById('course-toggle')!;
    button.setAttribute('aria-pressed',String(mirror));
    button.querySelector('b')!.textContent = mirror ? 'On' : 'Off';
    const name = this.track.course.name + (mirror ? ' · Mirror' : '');
    document.querySelector('.pit-menu header span')!.textContent = name;
    document.getElementById('results-course')!.textContent = name.toUpperCase();
    this.renderer.domElement.setAttribute('aria-label', name + ' race');
    this.resetWorld();
    if(this.front?.demo)this.demoRace.start(this.track,this.aiPack);
  }

  private switchUnits() {
    if (!this.pause.open) this.audio.menuChime('select');
    toggleUnits();
    this.refreshUnits();
  }
  private refreshUnits() {
    const unit = speedUnit();
    document.querySelector('.speed-unit')!.textContent = unit;
    for (const mode of ['AT','MT'] as const) {
      document.querySelector('[data-mode="'+mode+'"] .limit')!.textContent =
        displaySpeed(TOP_KPH[mode]/3.6) + ' ' + unit;
    }
    this.showCornerSpeeds();
  }

  private titleSettings() {
    if(this.phase!=='title'||this.pause.open)return;
    this.audio.menuChime('select');
    this.pause.show(true);
  }

  private pauseRace(disconnected=false): void {
    if(this.splitScreen)return this.splitScreen.pause();
    if(this.lan){
      if(!this.lan.blocked)this.lan.pause();
      this.keys.clear();this.touch.clear();this.haptics.stop();this.wheel.stop();
      return;
    }
    if (this.pause.open || (this.phase !== 'racing' && this.phase !== 'countdown')) return;
    this.keys.clear();
    this.selectedGear = undefined;
    this.brakeTap = this.shiftUpQueued = this.shiftDownQueued = false;
    this.haptics.stop();
    this.wheel.stop();
    this.audio.setPaused(true);
    this.touch.clear();
    this.pause.show(false,!!this.cup.active,disconnected);
  }

  private resumeRace(): void {
    this.pause.hide();
    this.lastFrameTime = performance.now();
    this.audio.setPaused(false);
  }

  private returnToTitle(sections=false): void {
    this.cup.active=undefined;
    this.stopRaceAudio();
    if (this.pause.open) this.resumeRace();
    this.audio.idleRaceAudio();
    this.solo.hide();this.attack=false;
    this.practice = false;
    this.completedRace = false;
    this.finish.hide();
    this.finishScreen.classList.add('hidden');
    this.phase = 'title';
    this.cameraMode = 0;
    this.resetWorld();
    this.hud.setVisible(false);
    this.titleScreen.classList.remove('hidden');
    if(sections){
      this.front.chooseSection();
      this.audio.previewCourse(this.track.course.id);
    }else this.front.show('title');
  }

  private restart() {
    if(this.lan)return;
    if (this.practice) this.resetCorner();
    else this.startRace();
  }

  private sectionKey(section:{entry:number,exit:number}){
    return ['rollingstart','practice',storageCourse(this.track.course.id),this.track.direction,this.transmission,section.entry,section.exit,'v1'].join('.');
  }
  private resetCorner() {
    const section=this.front.section;
    this.resetWorld(section.start);
    const car=this.player;
    car.setPracticeLaunch(this.track,section.speed,section.offset);
    this.totalRaceTime = 0;
    this.syncPlayerVisual();
    const key=this.sectionKey(section);
    this.solo.hide();
    this.solo.start(key,this.ghostOn,this.playerVisual.root,car,true);
    document.querySelector('#practice-readout strong')!.textContent=section.name.toUpperCase();
    this.split.replaceChildren(this.sectionClock,this.sectionTarget);
    this.lastCorner=undefined;
    this.cornerStart = 0;
    this.cornerMinimum = Infinity;
    this.cornerScored = false;
    this.peakSlip = this.currentLapTime = 0;
    this.selectedGear = undefined;
    this.practiceHit = this.brakeTap = this.shiftDownQueued = this.shiftUpQueued = false;
    this.hud.setVisible(true);
    this.updatePracticeCue();
  }

  private sectionCue(distance:number,entry:number,exit:number){
    if(distance<entry-60)return 'Build speed  ·  Choose your line';
    if(distance>exit-60)return 'Exit ahead';
    // Sample the mirrored road itself so linked turns and straights get local cues.
    const ahead=this.track.sampleAt(distance+Math.min(55,exit-distance),true).curvature;
    const now=this.track.sampleAt(distance,true).curvature;
    if(Math.abs(ahead)<.001)return Math.abs(now)<.001?'Straight  ·  Build speed':'Unwind the steering';
    const side=ahead>0?'right':'left';
    if(now*ahead<0&&Math.abs(now)>.001)return 'Switch '+side;
    if(Math.abs(ahead)>.009&&this.player.speed>65)return 'Brake  ·  Turn '+side;
    return Math.abs(now)<.001?'Get ready  ·  '+side+' ahead':'Turn '+side+'  ·  Balance throttle';
  }

  private updatePracticeCue() {
    const car = this.player;
    const retry = this.pad.connected ? this.pad.labels.retry : this.touch.enabled ? 'TAP' : keyLabel(layout.practice);
    const slip = THREE.MathUtils.radToDeg(car.driftAngle + Math.atan2(car.lateralVel, Math.max(15, car.speed)));
    this.balance.style.setProperty('--tail', THREE.MathUtils.clamp(slip, -47, 47).toFixed(1) + '%');
    this.balance.style.setProperty('--wheel', (car.steerInput * 47).toFixed(1) + '%');
    const manual = car.transmission === 'MT';
    const up = this.direct ? this.fourthKey : this.pad.connected ? this.pad.labels.up : this.touch.enabled ? '▲' : keyLabel(layout.up[0]);
    const {entry,exit,coached}=this.front.section;
    const distance = car.totalDistance;
    const reverse = distance >= (this.track.course.practiceReversal ?? Infinity);
    const turn = (this.track.direction === 1) !== reverse ? 'left' : 'right';
    const bend=this.track.course.switchback;
    if(!this.cornerScored){
      const running=this.cornerStart>0;
      const remaining=Math.max(0,Math.ceil((running?exit:entry)-distance));
      const clock=running?formatTime(this.currentLapTime-this.cornerStart):remaining+' m';
      const target=running?'Exit '+remaining+' m':'To entry';
      const label=target+(Number.isFinite(this.solo.pb)?'\nPB '+formatTime(this.solo.pb):'');
      if(this.sectionClock.textContent!==clock)this.sectionClock.textContent=clock;
      if(this.sectionTarget.textContent!==label)this.sectionTarget.textContent=label;
    }
    const cue = this.cornerScored ? (this.directPad?'Pause to retry or change section':this.touch.enabled&&!this.pad.connected?'Retry  /  Pause to change section':retry+'  Retry  /  Pause to change section')
      : !coached ? this.sectionCue(distance,entry,exit)
      : this.track.harbour && bend ? (
      distance < bend.brake ? 'Set up wide  ·  Brake ahead'
      : distance < bend.apex-45 ? (manual ? 'Brake  ·  Select 2nd' : 'Brake  ·  Turn '+turn)
      : distance < bend.apex+30 ? 'Hold '+turn+'  ·  Balance throttle'
      : !reverse ? 'Unwind and accelerate'
      : distance < 6450 ? 'Brake  ·  Switch '+turn
      : distance < 6570 ? 'Hold '+turn+'  ·  Catch the slide' : 'Unwind and accelerate'
    ) : this.track.coast && bend ? (
      distance < bend.brake-28 ? 'Vineyard hairpin  ·  Set up wide'
      : distance < bend.brake+50 ? 'Brake at the 100 board'
      : distance < bend.apex-60 ? (manual ? 'Brake  ·  Select 2nd' : 'Brake  ·  Turn '+turn)
      : distance < bend.apex+35 ? 'Hold '+turn+'  ·  Catch the slide' : 'Unwind and accelerate'
    ) : this.track.canyon && bend ? (
      // The 100 board is 20 m after the conservative braking point.
      // Name it before the 200 board arrives so the driver can prepare.
      distance < bend.brake-150 ? 'Gorge Hairpin  ·  Cross the truss bridge'
      : distance < bend.brake+20 ? 'Brake at the 100 board'
      : distance < bend.apex-85 && car.speed>56 ? (manual ? 'Brake  ·  Drop to 2nd' : 'Brake  ·  Turn '+turn)
      : distance < bend.apex ? 'Hold '+turn+'  ·  Catch the slide'
      : manual && car.gear<4 ? up+'  Back to 4th' : 'Unwind and accelerate'
    ) : bend ? (
      distance < bend.brake-115 ? 'Pine S  ·  Follow the long ' + (this.track.direction===1?'right':'left')
      : distance < bend.brake-18 ? 'Brake at the red boards'
      : distance < bend.apex && car.speed>70 ? (manual && car.gear===4?'Brake  ·  Select 3rd':'Brake  ·  Turn '+turn)
      : distance < bend.apex ? 'Turn '+turn+'  ·  Feed in power'
      : distance < bend.exit-12 ? 'Unwind the steering'
      : manual && car.gear===3 && car.speed>68 ? up+'  Back to 4th'
      : distance < exit-70 ? 'Sweep '+(this.track.direction===1?'right':'left')+'  ·  Hold gas'
      : 'Straighten and accelerate'
    ) : distance < entry-35 ? 'Hold gas  ·  Final bend ahead' 
      : manual && car.gear === 4 && car.isDrifting && car.frontSlip > .45 && car.lateralVel * this.track.direction > 2
        ? 'Running wide  ·  Ease off the gas'
      : car.frontSlip > .55 && !car.isDrifting && car.lateralVel > 1 ? 'Running wide  ·  Lift or tap the brake'
      : manual && car.gear < 4 && car.isDrifting && Math.abs(car.driftAngle) > .24 ? up + '  Back to 4th  ·  Hold the slide'
      : car.isDrifting ? (car.driftAngle > 0 ? 'Tap right to catch  ·  Left to hold' : 'Tap left to catch  ·  Right to hold')
      : this.peakSlip > 0 ? (distance < exit-65 ? 'Feed in ' + turn + ' steering  ·  Hold gas' : 'Straighten and accelerate')
      : distance < entry ? (manual ? 'Get ready  ·  Downshift at the bend' : 'Get ready  ·  Brake at the bend')
      : manual ? 'Shift down  ·  Tap brake  ·  Turn ' + turn : 'Tap brake and turn ' + turn;
    if (this.cue.textContent !== cue) {
      if(cue.startsWith(up+'  '))this.cue.replaceChildren(this.pad.connected?button(up):keycap(up),cue.slice(up.length));
      else this.cue.textContent=cue;
    }
    if (!this.lastCorner&&!this.cornerScored) {
      if(this.directPad){this.lastRun.textContent='PAUSE TO RETRY OR CHANGE SECTION';return}
      const hint = retry + '  RETRY   /   ' + (this.pad.connected ? this.pad.labels.pause : this.touch.enabled ? 'Ⅱ' : 'ESC') + '  MENU';
      if (this.lastRun.textContent !== hint) {
        if(this.pad.connected)this.lastRun.replaceChildren(button(retry),'  RETRY   /   ',button(this.pad.labels.pause),'  MENU');
        else if(this.touch.enabled)this.lastRun.textContent=hint;
        else this.lastRun.replaceChildren(keycap(retry),'  RETRY   /   ',keycap('ESC'),'  MENU');
      }
    }
  }

  private setTransmission(mode:TransmissionMode){
    const btnAT = document.getElementById('btn-at')!;
    const btnMT = document.getElementById('btn-mt')!;
    this.transmission = mode;
    this.titleScreen.classList.toggle('manual',mode==='MT');
    btnAT.setAttribute('aria-pressed',String(mode==='AT'));
    btnMT.setAttribute('aria-pressed',String(mode==='MT'));
    btnAT.classList.toggle('active', mode === 'AT');
    btnMT.classList.toggle('active', mode === 'MT');
  }

  private startRace(practice = false): void {
    this.cameraMode=this.drivingCamera;
    if ((this.phase === 'title' && this.front.page!=='gear') || this.phase === 'finished')
      this.audio.menuChime('select');
    this.audio.stopMenuVoice();
    this.audio.setMenuMusic(false);
    this.audio.stopPreview();
    this.practice = practice;
    this.salutePending = false;
    this.completedRace = false;
    this.finish.time = 0;
    this.lookingBack = false;
    this.finish.hide();
    this.selectedGear = undefined;
    this.brakeTap = this.shiftUpQueued = this.shiftDownQueued = false;
    this.accumulator = 0;
    this.lastFrameTime = performance.now();
    this.audio.unlock();
    this.titleScreen.classList.add('hidden');
    this.finishScreen.classList.add('hidden');
    this.hud.setVisible(true);

    if (!practice) this.resetWorld(GRID_DISTANCE);
    this.phase = 'countdown';
    // A gamepad alone may never deliver a browser activation gesture.
    window.setTimeout(()=>{
      if((this.phase==='countdown'||this.phase==='racing') && !document.hidden &&
          this.audio.raceAudioBlocked)this.audioNotice('TAP OR CLICK FOR SOUND');
    },900);
    if(!practice&&!this.lan){
      this.hud.showCallout(this.track.course,this.attack?'TIME ATTACK':this.cup.active?'WORLD • ROUND '+(this.cup.active.rounds.length+1)+'/5'+(this.track.direction===-1?' • MIRROR':''):this.track.direction===-1?'MIRROR':'ARCADE RACE',1550);
    }
    this.countdownTimer = ROLLING_START_SECONDS;
    this.needsFourth = false;
    this.lastCountdownStep = Math.ceil(this.countdownTimer);
    this.raceTimer = this.track.course.initialTime ?? 45;
    this.totalRaceTime = 0;
    this.currentLapTime = 0;


    this.commentary = new Commentary(this.raceNumber++);
    if(this.cup.active)this.commentary.startPosition(this.aiPack.getPlayerRank(this.player));
    this.victoryRadio='';
    this.timeoutRadio=0;
    this.rearGap=Infinity;
    this.sampleTrafficAt=0;
    this.hud.showSplit(null);
    if(this.lan){
      this.hud.showCallout(this.track.course,this.lan.raceLabel,1550);
      this.audio.startBGM(this.track.course.id,this.track.direction);
      return;
    }
    if(this.attack){
      this.solo.start(this.recordId,this.ghostOn,this.playerVisual.root,this.player);
      this.raceTimer=0;
      this.audio.startBGM(this.track.course.id,this.track.direction);
      this.audio.announce('R57');
      if(this.track.technical)this.renderFrame(0);
      return;
    }
    this.timing.start(this.transmission, this.player.totalLaps, this.track.direction === -1, (this.cup.active?'world.':'')+storageCourse(this.track.course.recordId ?? this.track.course.id), this.track.course.checkpoints?.length);
    this.audio.startBGM(this.track.course.id,this.track.direction);
    if (!practice && this.track.salute) this.audio.prepareSalute();
    if (practice) {
      this.phase = 'racing';
      this.resetCorner();
      return;
    }
    if (this.track.technical) {
      // Prepare the treetop view before the five-second clock runs.
      this.renderFrame(0);
      this.lastFrameTime = performance.now();
    }
    const intro:Record<number,string>={8:'R01',6:'R02',4:'R03',2:'R04',1:'R05'};
    if(intro[this.player.totalLaps])this.audio.announce(intro[this.player.totalLaps]);
  }

  private finishRace(timedOut: boolean): void {
    this.haptics.stop();
    this.wheel.stop();
    this.completedRace = !timedOut;
    this.phase = timedOut ? 'finished' : 'runout';
    this.selectedGear = undefined;
    this.brakeTap = this.shiftUpQueued = this.shiftDownQueued = false;
    // Championship rounds have their own records and no Arcade initials table.
    const boardBest=this.cup.active ? Infinity : this.scores.bestTime(this.recordId);
    const {improved,fasterLap}=this.timing.finish(timedOut, this.transmission, boardBest);
    const record=improved?'courseBest':fasterLap?'lapBest':undefined;
    if (timedOut) this.stopRaceAudio();

    const rank = this.aiPack.getPlayerRank(this.player);
    if(this.cup.active)this.cup.finish(classify(this.aiPack.cars,this.player.totalDistance,timedOut));
    this.finishHeader.textContent = timedOut ? 'TIME OVER!' : rank === 1 ? 'VICTORY!' : 'FINISH!';
    this.finishPosition.textContent = formatOrdinal(rank);
    this.statTotalTime.previousElementSibling!.textContent = timedOut
      ? 'Time • ' + this.timing.completedLaps + '/' + this.player.totalLaps + (this.player.totalLaps===1?' lap':' laps')
      : 'Total time';
    this.statTotalTime.textContent = formatTime(this.totalRaceTime);
    this.statBestLap.textContent =
      this.timing.bestLap < Infinity ? formatTime(this.timing.bestLap) : '--:--.--';
    this.statTopSpeed.textContent = `${displaySpeed(this.player.topSpeedMph / MPS_TO_MPH)} ${speedUnit()}`;

    this.salutePending = false;
    this.track.salute?.(true);
    const gap=Math.abs(this.player.totalDistance-Math.max(...this.aiPack.cars.map(c=>c.totalDistance)));
    const finishCall=this.commentary.finish(timedOut,rank,gap);
    if(!timedOut&&rank===1)this.victoryRadio=this.commentary.finishRadio(rank,gap);
    if (timedOut){
      this.openFinishMenu();
      this.timeoutRadio=5;
    }
    else this.finish.start(this.player, formatOrdinal(rank), this.pad.connected && this.pad.labels.confirm, this.touch.enabled, rank === 1);
    this.hud.setVisible(false);
    if(!timedOut){
      this.audio.fadeFinish();
      void this.audio.playFinishMusic(rank===1?'win':'finish',finishCall);
    }
    this.audio.playFinish(timedOut, rank===1);
    this.audio.announce(finishCall);
    if(!timedOut && record)this.audio.finishRecord(finishCall,record);
  }

  private stopRaceAudio(preserveFinish=false) {
    this.audio.stopBGM(preserveFinish);
    this.audio.updateEngine(0, 0, 0, false);
  }

  private showResults() {
    this.phase = 'finished';
    this.finish.hide();
    this.stopRaceAudio(true);
    this.openFinishMenu();
  }

  private readonly resultsNext=document.getElementById('btn-results-next')!;
  private resultsGasReady=false;

  private openFinishMenu() {
    this.finishScreen.setAttribute('aria-labelledby',this.attack?'attack-title':'finish-header finish-position');
    if(this.attack)void this.audio.playFinishMusic('attack');
    else if(!this.completedRace)void this.audio.playFinishMusic('timeout');
    this.resultsGasReady=false;
    this.finishScreen.classList.remove('hidden');
    this.resultsNext.focus({preventScroll:true});
  }

  private continueResults() {
    if(this.finishScreen.classList.contains('hidden'))return;
    this.audio.menuChime('select');
    this.finishScreen.classList.add('hidden');
    this.timeoutRadio=0;
    this.audio.resultVoice();
    if(this.cup.active)return this.roundTable();
    const time=this.attack?this.solo.fastest:this.completedRace?this.totalRaceTime:Infinity;
    let signedOff=false;
    const timedOut=!this.attack&&!this.completedRace;
    const leaderboard=()=>this.scores.show(this.recordId,{
      id:this.track.course.id,name:this.track.course.name,mirror:this.track.direction===-1,
      gear:this.transmission,attack:this.attack
    },time,title=>{
      if(title){
        this.audio.menuChime('select');
        this.returnToTitle();
        if(!signedOff)void this.audio.menuVoice(timedOut?'gameOver':'goodbye');
      }else this.startRace();
    },entering=>this.audio.resultVoice(entering?'enterName':undefined));
    if(this.completedRace&&!this.attack&&this.track.harbour){
      this.resultsGasReady=false;
      this.ending.show(()=>{
        this.creditShot=undefined;
        this.camera.clearViewOffset();
        leaderboard();
      },()=>this.audio.menuChime('select'),()=>{
        signedOff=true;
        this.audio.resultVoice('thanks');
      });
    }
    else leaderboard();
  }

  private bindEvents(): void {
    document.getElementById('pad-config')!.onclick=()=>this.showControls();
    const syncViewport = () => {
      // Resizing clears the canvas, and the paused loop skips rendering.
      if (this.resizeBuffer() && this.pause.open) this.renderer.render(this.scene, this.camera);
    };
    window.addEventListener('resize', syncViewport);
    window.addEventListener('pageshow', syncViewport);
    if (typeof ResizeObserver !== 'undefined')
      new ResizeObserver(syncViewport).observe(this.renderer.domElement);

    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if(this.splitScreen&&code!=='F8'){
        if(!e.metaKey&&!e.altKey&&!e.ctrlKey){e.preventDefault();this.splitScreen.key(code,true,e.repeat)}
        return;
      }
      if(this.lan?.blocked){
        if(code==='Escape'&&!e.repeat&&!this.controls.open)this.lan.pause();
        return;
      }
      if(code==='KeyF' && !e.metaKey && !e.altKey && !e.ctrlKey && !e.shiftKey &&
          !this.controls.open && !this.scores.open && !this.ending.open && document.fullscreenEnabled &&
          !Object.values(layout).flat().includes(code)){
        e.preventDefault();
        if(!e.repeat)void this.pause.toggleFullscreen();
        return;
      }
      if(code==='F8'&&!e.metaKey&&!e.altKey&&!e.ctrlKey){
        e.preventDefault();
        if(!e.repeat){
          if(this.meter){this.meter.stop();this.meter=undefined}
          else this.meter=new FrameMeter(this.renderer);
        }
        return;
      }
      if(this.world.open){
        e.preventDefault();
        if(!e.repeat)this.world.input(+(code==='ArrowRight')-+(code==='ArrowLeft'),+(code==='ArrowDown')-+(code==='ArrowUp'),
          ['Enter','Space','NumpadEnter'].includes(code),code==='Escape',code);
        return;
      }
      if (this.ending.open || this.scores.open || this.controls.open || this.pause.open || e.metaKey || e.altKey || e.ctrlKey) return;
      if(this.phase==='title' && this.front.page==='mode' && code==='KeyW'){
        e.preventDefault();
        if(!e.repeat)this.front.openUpdates();
        return;
      }
      if(this.phase==='title' && (code.startsWith('Arrow')||['Enter','NumpadEnter','Space','Escape'].includes(code))){
        e.preventDefault();
        // Keep held throttle through confirmation, without carrying menu steering or braking into the race.
        if (!e.repeat && code === layout.gas) this.keys.add(code);
        if(!e.repeat)this.front.input(+(code==='ArrowRight')-+(code==='ArrowLeft'),+(code==='ArrowDown')-+(code==='ArrowUp'),
          ['Enter','Space','NumpadEnter'].includes(code),code==='Escape',code);
        return;
      }
      if(this.phase==='title'&&code==='Tab'){
        e.preventDefault();
        if(!e.repeat)this.front.input(0,e.shiftKey?-1:1,false,false);
        return;
      }
      if (this.phase === 'runout' && ['Enter','NumpadEnter','Space','Escape'].includes(code)) {
        e.preventDefault();
        if (!e.repeat) this.showResults();
        return;
      }
      if (this.phase === 'finished') {
        if (code === 'ArrowUp' || code === 'ArrowDown') {
          e.preventDefault();
          return;
        }
        if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') {
          e.preventDefault();
          if (!e.repeat) this.continueResults();
          return;
        }
        if (code !== layout.music && code !== layout.mute) return;
      }
      if(code==='KeyH' && !e.shiftKey && (this.phase==='racing'||this.phase==='countdown') &&
          !Object.values(layout).flat().includes(code)){
        e.preventDefault();
        if(!e.repeat)this.pause.toggleHud();
        return;
      }
      if (code === 'Escape' && !e.repeat) {
        e.preventDefault();
        this.pauseRace();
        return;
      }
      if (this.phase==='title' && (code==='Digit1'||code==='Digit2')) {
        if(!e.repeat&&!this.front.confirmingGear){setTrans(code==='Digit1'?'AT':'MT');this.front.selectGear(code==='Digit2')}
        return;
      }
      if (this.phase === 'title' && code === 'KeyT') {
        if (!e.repeat)this.front.mirror();
        return;
      }
      if (this.phase === 'title' && code === 'KeyK') {
        if (!e.repeat) { this.audio.menuChime('select'); this.changeKeyboard(); }
        return;
      }

      if (code === 'Enter' && e.target instanceof HTMLButtonElement) {
        if (!e.target.matches('.trans-btn')) return;
        e.preventDefault();
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (e.repeat) return;
      this.keys.add(code);
      if (code === layout.left || code === layout.right) this.lastDirection = code === layout.left ? -1 : 1;
      // Keep a quick tap even when both keyboard events land between physics ticks.
      if (((layout.name!=='Custom' && code === 'KeyX') || code === layout.brake) && this.phase === 'racing') this.brakeTap = true;

      if (code === layout.practice && (this.phase === 'title' || this.practice)) {
        if (this.practice) this.resetCorner();
        else this.front.chooseSection(true);

      } else if (code===layout.neutral && this.direct && shifting==='H-Shifter · Hold') {
        this.selectedGear=0;
      } else if (this.transmission === 'MT' && (this.phase === 'racing' || this.phase === 'countdown') && gearKeys.some(k=>layout[k]===code)) {
        this.selectedGear = gearKeys.findIndex(k=>layout[k]===code)+1;
      } else if (/^Digit[5-8]$/.test(code) && (this.phase === 'racing' || this.phase === 'countdown')) {
        this.changeCamera(((Number(code.slice(-1)) - 3) % 4) as CameraMode);
      } else if (code === layout.camera && (this.phase === 'racing' || this.phase === 'countdown')) {
        this.changeCamera();
      } else if (code === layout.music && this.phase !== 'title') {
        const on = this.audio.toggleMusic();
        this.audioNotice(on ? 'MUSIC ON' : 'MUSIC OFF');
      } else if (code === layout.mute) {
        const muted = this.audio.toggleMute();
        this.audioNotice(muted ? 'AUDIO MUTED' : 'AUDIO ON');
      } else if (code === layout.restart && (this.phase === 'racing' || this.phase === 'countdown')) {
        this.restart();
      } else if (layout.up.includes(code)) {
        this.shiftUpQueued = true;
      } else if (layout.down.includes(code)) {
        this.shiftDownQueued = true;
      }
    });

    window.addEventListener('keyup', (e) => {
      if(this.splitScreen)return this.splitScreen.key(e.code,false);
      stopScroll(e.code||e.key);
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      stopScroll();
      this.rearmPad=true;
      this.resultsGasReady=false;
      this.scores.resetControls();
      this.pauseRace();
      this.keys.clear();
      this.selectedGear = undefined;
      this.brakeTap = this.shiftUpQueued = this.shiftDownQueued = false;
    });

    window.addEventListener('pagehide', () => this.raceScreen.update(false));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.raceScreen.update(false);
      this.audio.syncVisibility();
      if(document.hidden){stopScroll();this.audio.stopMenuVoice();this.rearmPad=true;this.audio.setMenuMusic(false);this.audio.stopPreview();this.pauseRace()}
      else if(!this.splitScreen&&this.phase==='title'){
        if(this.front.courseMusic)this.audio.previewCourse(this.track.course.id);
        else this.audio.setMenuMusic(true);
      }
    });

    // Only deliberate pointer movement should sound when a menu appears.
    let hovered: Element | null = null;
    const option = (target: EventTarget | null) => target instanceof Element
      ? target.closest('#title-screen button, #finish-screen button, .score-choices button, .pit-menu button, .pit-menu a, #controls button:enabled, #controls input') : null;
    document.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch' || (!this.pause.open && this.phase !== 'title' && this.phase !== 'finished')) return;
      const next = option(e.target);
      if (this.phase === 'finished' && next instanceof HTMLButtonElement) {
        if (next !== document.activeElement) {
          next.focus({preventScroll:true});
          this.audio.menuChime('move');
        }
        return;
      }
      if (next && next !== hovered) this.audio.menuChime('move');
      hovered = next;
    });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Tab') return;
      const before = document.activeElement;
      requestAnimationFrame(() => {
        if (before !== document.activeElement && option(document.activeElement)) this.audio.menuChime('move');
      });
    });

    // Title screen transmission toggle buttons
    document.getElementById('course-toggle')!.onclick = e => {
      if (e.detail > 0) (e.currentTarget as HTMLElement).blur();
      this.toggleCourse();
    };
    const btnAT = document.getElementById('btn-at')!;
    const btnMT = document.getElementById('btn-mt')!;
    this.refreshUnits();
    this.refreshKeyboard();
    const keyboardToggle = document.getElementById('keyboard-toggle')!;
    keyboardToggle.onclick = e => {
      if (e.detail > 0) keyboardToggle.blur();
      this.audio.menuChime('select');
      this.changeKeyboard();
    };
    document.getElementById('btn-settings')!.onclick=e=>{
      if(e.detail>0)(e.currentTarget as HTMLElement).blur();
      this.titleSettings();
    };
    const setTrans = (mode: TransmissionMode, confirm = false) => {
      if (confirm || mode !== this.transmission) this.audio.menuChime(confirm ? 'select' : 'move');
      this.setTransmission(mode);
    };
    btnAT.addEventListener('click', e => setTrans('AT', e.isTrusted));
    btnMT.addEventListener('click', e => setTrans('MT', e.isTrusted));

    document.getElementById('btn-practice')!.addEventListener('click', () => this.front.chooseSection(true));
    document.getElementById('btn-start')!.addEventListener('click', () => this.startRace());
    this.resultsNext.addEventListener('click',()=>this.continueResults());
  }

  private refreshPad(){
      const pad=this.pad;
      for (const el of document.querySelectorAll<HTMLElement>('[data-pad]')) {
        setButton(el,pad.labels[el.dataset.pad as keyof typeof pad.labels]);
      }
      for(const el of document.querySelectorAll<HTMLElement>('.track-subtitle .pad-controls:not([data-pad]), .pit-menu footer .pad-controls kbd:not([data-pad])'))
        setButton(el,el.textContent!);
      this.finish.setPrompt(pad.connected && pad.labels.confirm, this.touch.enabled);
      document.body.classList.toggle('gamepad', pad.connected);
      document.querySelectorAll<HTMLElement>('.start-btn kbd').forEach(el =>
        pad.connected ? setButton(el,pad.labels.confirm) : plainKey(el,'Enter ↵'));
  }

  private rearmPad=false;
  private pollController() {
    const pad = this.pad;
    const previous = pad.connected;
    const previousLabels = pad.labels;
    let pads: (Gamepad | null)[] = [];
    try { pads = navigator.getGamepads?.() ?? []; } catch { /* Restricted iframe */ }
    // Hidden tabs can stop polling entirely. Sample held buttons once on
    // return so the focus gesture cannot resume a race or accept initials.
    const focused=!document.hidden && document.hasFocus();
    const ready=focused && !this.rearmPad;
    this.rearmPad=!focused;
    const inputs=this.wheel.poll(pads,ready);

    const activePad = pad.poll(inputs,ready,this.wheel.open);
    // A held menu confirm must be released before it can engage a face-button gear.
    if(!ready||this.pause.open||this.controls.open||this.phase==='title'){
      this.blockedGearButtons=0;
      if(!pad.wheel)for(let i=0;i<4;i++)if(pad.held(i))this.blockedGearButtons|=1<<i;
    }
    this.haptics.connect(ready && pad.vibration ? activePad : undefined);
    if (previous !== pad.connected || previousLabels !== pad.labels) {
      this.refreshPad();
      if(pad.connected)this.pause.clearDisconnect();
    }
    const active=ready&&pad.connected&&!pad.deviceChanged;
    stopScroll('pad',active?+pad.held(13)-+pad.held(12):0);
    stopScroll('pad-x',active?+pad.held(15)-+pad.held(14):0);
    if(this.controls.open){this.controls.poll();return}
    if(this.lan?.blocked){
      if(active)this.lan.navigate(+pad.pressed(15)-+pad.pressed(14),+pad.pressed(13)-+pad.pressed(12),
        pad.pressed(0),pad.pressed(1),pad.pressed(9),pad.tabDirection);
      return;
    }
    // A replacement pad can already have Confirm held. Require a fresh
    // press before resuming, skipping the finish or starting another race.
    if(pad.deviceChanged||!ready)this.resultsGasReady=false;
    if(this.scores.open&&(pad.deviceChanged||!ready))this.scores.resetControls();
    if (pad.deviceChanged && this.phase !== 'title') {
      if (previous) this.pauseRace(!pad.connected);
      pad.steer = pad.gas = pad.brake = 0;
      return;
    }
    if (!pad.connected || !ready) {
      pad.steer = pad.gas = pad.brake = 0;
      return;
    }
    const confirm = pad.pressed(0) || pad.pressed(9);
    if(this.world.open){
      this.world.input(+pad.pressed(15)-+pad.pressed(14),+pad.pressed(13)-+pad.pressed(12),confirm,pad.pressed(1),'pad');
      return;
    }
    if(this.ending.open){
      if(pad.gas<.2)this.resultsGasReady=true;
      if(confirm||pad.pressed(1)||(this.resultsGasReady&&pad.gas>.55))this.ending.finish();
      return;
    }
    if(this.scores.open){
      if(activePad)this.scores.poll(pad,activePad,performance.now());
      return;
    }
    if (this.pause.open) {
      if (pad.pressed(9) || pad.pressed(1)) this.pause.back();
      else {
        const dy=+pad.pressed(13)-+pad.pressed(12);
        if(dy&&!pad.pressed(0))startScroll('pad',dy,()=>this.pause.navigate(dy,false));
        this.pause.navigate(dy,pad.pressed(0),dy?0:+pad.pressed(15)-+pad.pressed(14),'pad');
      }
      return;
    }
    if (this.phase === 'runout') {
      if (confirm) this.showResults();
      return;
    }
    if (this.phase === 'finished') {
      if(pad.gas<.2)this.resultsGasReady=true;
      if(confirm||(this.resultsGasReady&&pad.gas>.55))this.continueResults();
      return;
    }
    if (this.phase === 'title') {
      const dx=Number(pad.pressed(15))-Number(pad.pressed(14));
      const dy=Number(pad.pressed(13))-Number(pad.pressed(12));
      if(this.front.page==='mode'&&pad.pressed(3))return this.front.openUpdates();
      if((this.front.page==='course'||this.front.page==='section')&&pad.pressed(3))return this.front.mirror();
      if(this.front.confirmingGear)return;
      if(this.front.page==='gear'&&pad.tabDirection){
        document.getElementById(pad.tabDirection<0?'btn-at':'btn-mt')!.click();
        this.front.selectGear(pad.tabDirection>0);return;
      }
      if(dx||dy||confirm||pad.pressed(1))this.front.input(dx,dy,confirm,pad.pressed(1),'pad');
      return;
    }
    if (pad.pressed(9)) return this.pauseRace();
    if(this.direct){
      for(let i=0;i<4;i++)if(pad.pressed(this.gearButton(i)))this.selectedGear=i+1;
      if(shifting==='H-Shifter · Hold'&&pad.pressed(25))this.selectedGear=0;
      if(this.directPad){
        if(pad.pressed(5))this.changeCamera();
        // Require a fresh press at low speed. Holding a menu direction or braking
        // through the reverse threshold must never select reverse by itself.
        if(pad.pressed(26)&&this.player.canChangeDirection)this.selectedGear=-1;
        return;
      }
    }
    if ((this.attack||this.practice) && pad.pressed(2)) return this.restart();
    if (pad.pressed(3)) {
      this.changeCamera();
    }
    if (pad.pressed(4)) this.shiftDownQueued = true;
    if (pad.pressed(5)) this.shiftUpQueued = true;
  }

  private get gas() { return this.keys.has(layout.gas) || (layout.name!=='Custom' && this.keys.has('KeyZ')) || this.touch.gas ? 1 : this.pad.gas; }
  private get brake() { return this.brakeTap || this.keys.has(layout.brake) || (layout.name!=='Custom' && this.keys.has('KeyX')) || this.touch.brake ? 1 : this.pad.brake; }

  private readInput(): InputState {
    // While holding the corner key, tapping the other key countersteers.
    // Releasing it immediately hands steering back to the original key.
    const left = this.keys.has(layout.left), right = this.keys.has(layout.right);
    const input: InputState = {
      throttle: this.gas > .05, brake: this.brake > .05,
      gasAmount: this.gas, brakeAmount: this.brake,
      steerAxis: left && right ? this.lastDirection : left || right ? undefined : this.touch.steer ?? this.pad.steer,
      left, right,
      selectedGear: this.gearInput(),
      shiftUpPressed: this.shiftUpQueued,
      shiftDownPressed: this.shiftDownQueued,
    };
    this.selectedGear = undefined;
    this.brakeTap = this.shiftUpQueued = this.shiftDownQueued = false;
    return input;
  }

  private syncPlayerVisual(): void {
    this.playerVisual.setCrash(this.player.crash);
    this.playerVisual.root.position.copy(this.player.worldPos);
    this.playerVisual.root.quaternion.copy(this.player.worldQuat);

    // Front wheel steering angle & subtle body roll
    for (const wheel of this.playerVisual.frontWheels) {
      wheel.rotation.y = -this.player.wheelAngle;
    }
    this.playerVisual.bodyGroup.position.y = this.heave;
    this.playerVisual.bodyGroup.rotation.set(this.pitch + this.roadPitch, 0, this.roll);
    const braking = this.phase === 'racing' && this.brake > .05 &&
      !(this.transmission === 'AT' && this.player.reversing);
    this.playerVisual.brakeLights.color.setHex(braking ? 0xff2222 : 0x881111);

    // The bumper lens crosses the chassis on the way out. Reveal the car
    // only once the raised lens is clear and the roof is below the frame.
    this.playerVisual.root.visible = !this.lookingBack && (this.gridFlyover > (this.track.technical ? .15 : 0) || this.cameraMode !== 2 || this.incidentView >= .26 || (this.isFinishShot() && this.finish.blend >= .22));
  }

  private get gridFlyover() {
    return this.phase === 'countdown' && !this.reducedMotion.matches
      ? THREE.MathUtils.smootherstep(this.countdownTimer, 2.4, ROLLING_START_SECONDS) : 0;
  }

  private isFinishShot() {
    return this.completedRace && (this.finish.blend > 0)
      && !this.reducedMotion.matches;
  }

  private readonly cameraOffset = new THREE.Vector3();
  private glanceYaw = 0;

  private updateGlance(dt:number) {
    if((this.phase!=='racing'&&this.phase!=='countdown')||this.lookingBack||this.player.crash.active||this.player.spinning){
      this.glanceYaw=0;
      return;
    }
    const target=this.pad.lookYaw || 0;
    // Take the short route across the rear seam. Release always restores
    // the live driving camera, including its normal corner and drift lead.
    if(!target&&!this.glanceYaw)return;
    const diff=target-this.glanceYaw;
    const arc=Math.atan2(Math.sin(diff),Math.cos(diff));
    const step=arc*(1-Math.exp(-dt*(target?18:28)));
    this.glanceYaw+=this.reducedMotion.matches?arc:THREE.MathUtils.clamp(step,-20*dt,20*dt);
    this.glanceYaw=Math.atan2(Math.sin(this.glanceYaw),Math.cos(this.glanceYaw));
    if(!target&&Math.abs(this.glanceYaw)<.005)this.glanceYaw=0;
  }

  private updateCamera(dt: number): void {
    if (this.phase === 'finished' && !this.completedRace) return;
    this.lookingBack = (this.phase === 'racing' || this.phase === 'countdown')
      && !this.player.crash.active && !this.player.spinning
      && (this.keys.has(layout.back) || this.pad.held(this.directPad?4:1) || this.touch.lookingBack);
    this.updateGlance(dt);
    // Short chassis tremor. Integrate distance in physics, sample here so
    // frame rate and changing engine speed cannot reset the phase.
    const d = this.player.totalDistance;
    const shake = this.reducedMotion.matches ? 0 : this.pause.shakeScale;
    const strength = this.phase === 'title' ? 0 : shake *
      THREE.MathUtils.smoothstep(this.player.speed, 23, 90) *
      (1 + .45 * THREE.MathUtils.smoothstep(Math.abs(this.player.lateral),12.65,13.9));
    const ripple = d*1.17 + .55*Math.sin(d*.19);
    this.heave = strength * (.012*Math.sin(ripple) + .006*Math.sin(d*1.47) + .003*Math.sin(d*.93));
    this.roadPitch = strength * (.0025*Math.cos(ripple) + .0015*Math.cos(d*1.47));
    const finishing = this.isFinishShot();
    if (finishing && this.finish.blend === 1) return this.finish.frame(this.camera, this.player, this.track, this.aiPack.cars);
    if (this.phase === 'title') {
      this.attractAngle += dt * .55;
      const sample = this.track.sampleAt(this.player.s);
      const portrait = this.camera.aspect < 1.1;
      const swing = Math.sin(this.attractAngle);
      const margin = Math.max(0, .96/this.camera.aspect - 1);
      this.camera.position.copy(this.player.worldPos)
        .addScaledVector(sample.right, 4.1*swing)
        .addScaledVector(sample.up, 1.8 + .45*Math.cos(this.attractAngle))
        .addScaledVector(sample.tangent, -6.2 + 2.3*swing*swing - margin*4);
      this.camera.up.copy(sample.up);
      this.camera.lookAt(this.player.worldPos.clone().addScaledVector(sample.up,.95)
        .addScaledVector(sample.right,portrait ? 0 : -2.15).addScaledVector(sample.tangent,1.2));
      this.camera.fov = 56;
      this.camera.updateProjectionMatrix();
      return;
    }

    // Spring the sprung mass separately from the wheel hubs. Positive x
    // rotation raises the nose (local -Z), so braking drives pitch negative.
    const car = this.player;
    const slipAngle = car.driftAngle + Math.atan2(car.lateralVel, Math.max(15, car.speed));
    const turnLoad = THREE.MathUtils.lerp(car.steerInput, -Math.sin(slipAngle) * 1.55, car.rearSlip);
    const rollTarget = .061 * turnLoad * Math.min(1, car.speed / 55);
    const pitchTarget = -.049 * car.frontLoad + .008 * car.gasAmount * (1 - car.rearSlip);
    for (let left = dt; left > 0; left -= 1/120) {
      const h = Math.min(left, 1/120);
      this.pitchSpeed += ((pitchTarget - this.pitch) * 480 - this.pitchSpeed * 30) * h;
      this.rollSpeed += ((rollTarget - this.roll) * 295 - this.rollSpeed * 22) * h;
      this.pitch += this.pitchSpeed * h;
      this.roll += this.rollSpeed * h;
    }
    const technical = this.track.technical;
    const sample = this.track.sampleAt(this.player.s);
    const speedRatio = THREE.MathUtils.clamp(this.player.speed / 92, 0, 1);

    // The racing model moves residual chassis yaw from heading into driftAngle.
    // Carry that angle through the handoff, then ease back to the road frame.
    if (this.followingTurn && !car.maneuvering) {
      this.exitYaw = car.direction * car.driftAngle;
      this.exitTime = 0;
    }
    this.followingTurn = car.maneuvering;
    if (car.maneuvering) this.exitYaw = 0;
    const carry = this.exitYaw * (1 - THREE.MathUtils.smootherstep(this.exitTime,0,.52));
    this.exitTime += dt;
    const cameraYaw = car.travelHeading + carry;

    // Follow the path of the tyres, independently of the body sliding sideways.
    // Ease into the limits so changing lateral direction never pins the view.
    const travel = car.maneuvering ? 0 : car.direction * .15 * Math.tanh(car.lateralVel / (.15 * Math.max(45, car.speed)));
    this.travelYaw = THREE.MathUtils.damp(this.travelYaw, travel, 4.6, dt);
    // Give the outside rear tyre room in frame. Slow the return so a quick
    // left-right correction moves the front wheels without swinging the view.
    const slip = this.reducedMotion.matches ? 0 :
      car.direction * Math.tanh(slipAngle * Math.sqrt(car.rearSlip) * 2.4);
    this.slideView = THREE.MathUtils.damp(this.slideView, slip, Math.abs(slip) < Math.abs(this.slideView) ? 3.6 : 5.8, dt);
    const extension = Math.abs(this.slideView);
    // Start swinging behind the car while the camera is still descending.
    // Overlap the two curves so neither the eye nor the aim stops at the flank.
    const flyover = this.lookingBack ? 0 : this.gridFlyover;
    const sweepIn = this.phase === 'countdown' && !this.reducedMotion.matches && this.cameraMode === 0
      ? THREE.MathUtils.smootherstep(this.countdownTimer, 1.15, 3.95) : 0;
    // Dynamic arcade FOV widens as you approach 200 MPH!
    const targetFov = [58,53,65,59][this.cameraMode] + speedRatio * 5 +
      (car.isDrafting && !this.reducedMotion.matches ? 1.2 : 0) - sweepIn * 5;
    if (finishing) this.camera.fov = this.finish.driveFov ?? this.camera.fov;
    if (technical && this.phase === 'countdown' && this.countdownTimer === ROLLING_START_SECONDS)
      this.camera.fov = targetFov;
    if (flyover) this.camera.fov = THREE.MathUtils.lerp(targetFov, 61.5, flyover);
    else this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
    this.camera.updateProjectionMatrix();

    // On narrow screens keep room for the whole chassis at full lock.
    const narrow = this.track.canyon || this.track.coast || this.track.harbour
      ? (1-THREE.MathUtils.smoothstep(this.camera.aspect,.46,(this.track.coast || this.track.harbour)?1.15:.92))*THREE.MathUtils.smoothstep(car.speed,7,28) : 0;
    let desiredPos: THREE.Vector3;
    let lookTarget: THREE.Vector3;
    let bonnetUp: THREE.Vector3 | undefined;

    if (this.cameraMode === 0) {
      // Leave a strip of tarmac below the rear tyres, even under braking.
      desiredPos = this.player.worldPos
        .clone()
        .addScaledVector(sample.tangent, -6.04 - narrow*1.65 - .32 * (1-speedRatio) - .62 * extension + sweepIn * (technical ? -.65 : 1.18) - Math.max(0, 1.54 - this.camera.aspect) * 2.85)
        .addScaledVector(sample.up, 2.31 + .51 * extension - sweepIn * .68)
        .addScaledVector(sample.right, -this.travelYaw * 5.5 + 1.12 * this.slideView + (technical ? 3.55 : 4.25) * sweepIn * this.track.direction);
      lookTarget = this.player.worldPos
        .clone()
        .addScaledVector(sample.tangent, 13 - 12.4 * sweepIn)
        .addScaledVector(sample.up, -.02 + .21 * extension + 1.07 * sweepIn);
    } else if (this.cameraMode === 1) {
      // Wide Chase Far
      desiredPos = this.player.worldPos
        .clone()
        .addScaledVector(sample.tangent, -12.7 - .35 * extension)
        .addScaledVector(sample.up, 5.8)
        .addScaledVector(sample.right, -this.travelYaw * 12 + .7 * this.slideView);
      lookTarget = this.player.worldPos
        .clone()
        .addScaledVector(sample.tangent, 21)
        .addScaledVector(sample.up, .32);
    } else if (this.cameraMode === 3) {
      // Follow chassis yaw, pitch and roll. Leave road vibration on the
      // visible bonnet so it cannot shake the driver's view.
      const mount = car.worldQuat.clone().multiply(new THREE.Quaternion().setFromEuler(
        new THREE.Euler(this.pitch, 0, this.roll)));
      bonnetUp = new THREE.Vector3(0,1,0).applyQuaternion(mount);
      desiredPos = new THREE.Vector3(0,1.55,-.32).applyQuaternion(mount);
      lookTarget = new THREE.Vector3(0,-2.75,-32).applyQuaternion(mount);
      if (cameraYaw) {
        desiredPos.applyAxisAngle(sample.up,-cameraYaw);
        lookTarget.applyAxisAngle(sample.up,-cameraYaw);
      }
      desiredPos.add(car.worldPos);
      lookTarget.add(desiredPos);
    } else {
      const localYaw = car.direction*car.driftAngle - carry;
      const forward = sample.tangent.clone().applyAxisAngle(sample.up,localYaw);
      const heading = this.reducedMotion.matches ? 0 : localYaw * .46;
      desiredPos = car.worldPos.clone().addScaledVector(forward,2.21).addScaledVector(sample.up,.84);
      lookTarget = desiredPos.clone().addScaledVector(sample.tangent, 32 * Math.cos(heading))
        .addScaledVector(sample.right, -32 * Math.sin(heading) + 6 * this.travelYaw)
        .addScaledVector(sample.up, -1.1 + (this.reducedMotion.matches ? 0 : 9 * this.pitch));
    }

    if (!bonnetUp) {
      // Look into the bend early, keeping the player anchored during countersteer.
      // Fade the road preview at walking pace and when facing across the
      // road. Neither the direction sign nor a landmark should steer a U-turn.
      const preview = technical ? THREE.MathUtils.smoothstep(car.speed, 7, 28) * Math.cos(cameraYaw)**2 : 1;
      const ahead = this.track.sampleAt(this.player.s + 24 * car.direction);
      const offsetAhead = ahead.pos.sub(sample.pos);
      if (technical) {
        lookTarget.addScaledVector(sample.up,offsetAhead.dot(sample.up)*.55*preview);
      }
      const sweep = offsetAhead.dot(sample.right) * Math.cos(cameraYaw) * preview;
      lookTarget.addScaledVector(sample.right, THREE.MathUtils.clamp(sweep, -4, 4)
        * [ .53, 1.1, .72 ][this.cameraMode]);
    }

    if (this.cameraMode < 2) {
      lookTarget.addScaledVector(sample.right, -1.9 * this.slideView + this.travelYaw * (this.cameraMode === 0 ? 9.7 : 15));
    }
    // Keep a single continuous pullback across a spin, flight and rebounds.
    // Advance in seconds so a second impact can reverse the return in place.
    const incident = car.spinning || car.crash.active;
    this.incidentView = THREE.MathUtils.clamp(this.incidentView + (incident ? dt / .34 : -dt / .52), 0, 1);
    const onboard = this.cameraMode >= 2;
    // A single outward move for the flight. Hold through the first
    // touchdown, then ease back while the suspension is settling.
    if (technical) {
      const airborne = car.crash.active && car.crash.time < car.crash.duration + .09;
      this.flightView = THREE.MathUtils.clamp(this.flightView + (airborne ? dt/.32 : -dt/.72),0,1);
      this.flightSide = THREE.MathUtils.damp(this.flightSide,airborne ? -car.crash.side : 0,8,dt);
    }
    if (onboard ? this.incidentView > 0 : technical ? this.flightView > 0 : car.crash.active) {
      const lift = car.crash.height;
      const travel = THREE.MathUtils.smoothstep(this.incidentView, 0, 1);
      const weight = onboard ? (this.cameraMode === 2 ? THREE.MathUtils.smoothstep(this.incidentView,.22,1) : travel)
        : technical ? THREE.MathUtils.smootherstep(this.flightView,0,1) : THREE.MathUtils.smootherstep(lift,0,1.8);
      const wide = this.cameraMode === 1;
      const side = onboard || (this.reducedMotion.matches && technical) ? 0 : technical ? this.flightSide : -car.crash.side * 1.25;
      const target = car.worldPos.clone().addScaledVector(sample.tangent,3.6)
        .addScaledVector(sample.up, .5+.76*lift);
      desiredPos.lerp(car.worldPos.clone().addScaledVector(sample.tangent,wide?-14:-10)
        .addScaledVector(sample.up,(wide?5.8:3.2)+.36*lift)
        .addScaledVector(sample.right,side),weight);
      if (onboard) {
        // Rise over the roof before moving behind it. Follow the initial
        // launch vertically, then widen out to keep the landing in sight.
        const rise = THREE.MathUtils.smoothstep(this.incidentView, 0, .45);
        const clearance = (this.cameraMode === 2 ? 2.45 : 1.35) * rise * (1 - weight);
        desiredPos.addScaledVector(sample.up, clearance + lift * (1 - weight));
        lookTarget.sub(desiredPos).normalize().lerp(target.sub(desiredPos).normalize(),weight).add(desiredPos);
      } else {
        lookTarget.lerp(target,weight);
      }
    }
    if (cameraYaw) {
      for (const point of [desiredPos, lookTarget]) {
        point.sub(car.worldPos).applyAxisAngle(sample.up,cameraYaw).add(car.worldPos);
      }
    }
    // Keep the chase camera inside the barrier during a tight U-turn.
    const incidentChase = (this.track.canyon || this.track.coast || this.track.harbour) && onboard && this.incidentView > 0;
    if (technical && (!onboard || incidentChase)) {
      // Use the barrier at the eye, not the tangent at the front axle.
      // On the Pine S these differ by nearly two metres in wide chase.
      const behind = this.cameraOffset.subVectors(desiredPos, car.worldPos).dot(sample.tangent);
      let road = this.track.sampleAt(car.s + behind);
      // At a small radius the outer lane covers a longer arc than the centre.
      // Refine the nearest road frame before applying the existing soft limit.
      if((this.track.coast || this.track.harbour) && Math.abs(road.curvature)>.01){
        const refine=THREE.MathUtils.smoothstep(Math.abs(road.curvature),.01,.02);
        for(let i=0;i<3;i++){
          const offset=this.cameraOffset.subVectors(desiredPos, road.pos);
          const scale=Math.max(.4,1-road.curvature*offset.dot(road.right));
          road=this.track.sampleAt(road.s+refine*offset.dot(road.tangent)/scale);
        }
      }
      const lateral = this.cameraOffset.subVectors(desiredPos, road.pos).dot(road.right);
      const margin = this.track.wallAt(road.s) - .85;
      const excess = Math.abs(lateral) - margin;
      if (excess > -1) {
        const correction = excess >= 1 ? excess : .25*(excess+1)**2;
        desiredPos.addScaledVector(road.right,-Math.sign(lateral)*correction);
        if (incidentChase) {
          // Onboard pullbacks aim one unit ahead. Translate the target too
          // so a small wall correction cannot whip the view sideways.
          lookTarget.addScaledVector(road.right,-Math.sign(lateral)*correction);
        } else {
          const turn = THREE.MathUtils.smoothstep(correction,0,6);
          desiredPos.addScaledVector(road.up,turn*(this.cameraMode===1?1.25:2.9));
          lookTarget.lerp(car.worldPos.clone().addScaledVector(sample.up,.85),turn*(this.track.harbour && car.maneuvering ? .38 : .87));
        }
      }
      // At the Vineyard hairpin the inside kerb climbs across the sightline
      // even when the wide camera itself is still above the asphalt.
      if (this.track.coast && !onboard) {
        const distance = Math.abs(car.s - this.track.course.switchback!.apex);
        const inside = -car.lateral * this.track.direction;
        const weight = (1-THREE.MathUtils.smootherstep(distance, 12, 75))
          * THREE.MathUtils.smootherstep(inside, 5, this.track.wallAt(car.s)-2.8);
        if (weight > 0) {
          const focus = car.worldPos.clone().addScaledVector(sample.up,.65);
          const from = focus.clone().sub(desiredPos).normalize();
          const aim = lookTarget.sub(desiredPos);
          desiredPos.addScaledVector(sample.up, weight * (this.cameraMode === 0 ? 2.85 : 4.2));
          // Keep the chassis at the same screen height through the lift.
          const to = focus.sub(desiredPos).normalize();
          aim.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(from,to)).add(desiredPos);
        }
      }
    } else if ((car.maneuvering || carry) && this.cameraMode < 2) {
      const offset = this.cameraOffset.subVectors(desiredPos, car.worldPos).dot(sample.right);
      const room = this.track.wallAt(car.s) - .65 - Math.sign(offset)*car.lateral;
      if (Math.abs(offset) > room) {
        const weight = 1 - Math.max(.04,room/Math.abs(offset));
        desiredPos.lerp(car.worldPos,weight).addScaledVector(sample.up,weight*6);
      }
    }
    // Translate both points together to avoid pitching the horizon.
    const rise = this.heave * [-.18,-.08,.20,0][this.cameraMode];
    desiredPos.addScaledVector(sample.up, rise);
    lookTarget.addScaledVector(sample.up, rise);
    // Damped impact in the road frame. Translate the eye and target equally
    // so even overlapping contacts cannot introduce camera yaw or pitch.
    if (!shake) {
      this.bump.setScalar(0);
      this.bumpVelocity.setScalar(0);
    } else if (this.bumpVelocity.lengthSq() + this.bump.lengthSq() > 1e-8) {
      const decay = Math.exp(-22 * dt);
      const c = Math.cos(40 * dt) * decay, s = Math.sin(40 * dt) * decay / 40;
      const old = this.bump.clone();
      this.bump.multiplyScalar(c + 22 * s).addScaledVector(this.bumpVelocity, s);
      this.bumpVelocity.multiplyScalar(c - 22 * s).addScaledVector(old, -2084 * s);
      const offset = sample.right.clone().multiplyScalar(this.bump.x)
        .addScaledVector(sample.up, this.bump.y).addScaledVector(sample.tangent, this.bump.z);
      desiredPos.addScaledVector(offset,shake);
      lookTarget.addScaledVector(offset,shake);
    }

    // Keep wide chase and the incident pullback below the toll signs.
    // Ease down before the first canopy and back up after the last one.
    if (this.track.harbour && car.s>9100 && car.s<9800) {
      const rows=this.track.course.hall!.rows;
      const eyeS=car.s+this.cameraOffset.subVectors(desiredPos, car.worldPos).dot(sample.tangent);
      const road=this.track.sampleAt(eyeS);
      const height=this.cameraOffset.subVectors(desiredPos, road.pos).dot(road.up);
      const first=rows[0][0],last=rows[rows.length-1][0];
      const cover=THREE.MathUtils.smoothstep(eyeS,first-68,first-14)*
        (1-THREE.MathUtils.smoothstep(eyeS,last+12,last+64));
      if (height>4.8)desiredPos.addScaledVector(road.up,(4.8-height)*cover);
    }

    // Keep the forward camera springs running during a glance. Aim back
    // along the road even when the chassis is sliding across it.
    if (this.lookingBack) {
      desiredPos.copy(car.worldPos).addScaledVector(sample.up, 2.05);
      lookTarget.copy(sample.tangent).applyAxisAngle(sample.up, car.travelHeading)
        .multiplyScalar(-20).add(desiredPos).addScaledVector(sample.up, -2.65);
      this.camera.position.copy(desiredPos);
      this.camera.up.copy(sample.up);
      this.camera.lookAt(lookTarget);
      return;
    }

    if(this.glanceYaw){
      const yaw=-this.glanceYaw;
      const weight=THREE.MathUtils.smoothstep(Math.abs(yaw),0,Math.PI/2);
      if(onboard){
        // Rise clear of the bonnet when looking across the car or backwards.
        lookTarget.sub(desiredPos).applyAxisAngle(sample.up,yaw);
        desiredPos.lerp(car.worldPos,weight).addScaledVector(sample.up,2.05*weight);
        lookTarget.add(desiredPos);
      }else{
        // Orbit the car in the banked road frame. Pull the eye in at the
        // outside rail so a side glance can't put the camera behind a wall.
        desiredPos.sub(car.worldPos).applyAxisAngle(sample.up,yaw);
        const across=desiredPos.dot(sample.right);
        const eyeS=car.s+desiredPos.dot(sample.tangent);
        const edge=Math.min(this.track.wallAt(car.s),this.track.wallAt(eyeS))-.55;
        const room=Math.max(0,edge-Math.sign(across)*car.lateral);
        if(Math.abs(across)>room){
          const height=desiredPos.dot(sample.up);
          const scale=room/Math.abs(across);
          desiredPos.multiplyScalar(scale).addScaledVector(sample.up,(1-scale)*Math.max(height,2.4));
        }
        desiredPos.add(car.worldPos);
        lookTarget.sub(car.worldPos).applyAxisAngle(sample.up,yaw)
          .multiplyScalar(1-weight).addScaledVector(sample.up,.85*weight).add(car.worldPos);
      }
    }

    // Follow in track space so the camera distance is independent of speed and frame rate.
    this.camera.position.copy(desiredPos);

    // Subtle banked horizon tilt so banking feels visceral
    const camUp = bonnetUp ?? new THREE.Vector3(0, 1, 0).lerp(sample.up, this.cameraMode < 2 ? .55 - .2 * extension : .68).normalize();
    if (narrow && !onboard) {
      // Reduce only the horizontal lead. Preserve the crest preview and
      // chase pitch by measuring the offset in the banked camera frame.
      const across = car.worldPos.clone().addScaledVector(sample.up,.7)
        .sub(desiredPos).cross(camUp).normalize();
      const lead = lookTarget.clone().sub(desiredPos).dot(across);
      lookTarget.addScaledVector(across,-.87*narrow*lead*(1-THREE.MathUtils.smoothstep(Math.abs(this.glanceYaw),0,1)));
    }
    if (flyover) {
      const lift = technical ? THREE.MathUtils.smootherstep(this.countdownTimer,2.6,5) : 0;
      // Travel along the bend and settle behind the last row before
      // descending. A straight chord here would cross the player roof.
      const approach = technical ? THREE.MathUtils.smootherstep(this.countdownTimer,2.65,4.15) : 1;
      const road = this.track.sampleAt(car.s + (technical ? -10 + 35*approach - 36*lift : 32));
      const aim = this.track.sampleAt(car.s + 52.6);
      const flyPosition = road.pos.addScaledVector(road.right, -5 * this.track.direction)
        .addScaledVector(road.up,11.68);
      const flyTarget = aim.pos.addScaledVector(aim.up,1.1);
      if (technical) {
        flyPosition.addScaledVector(road.right,7.5*(1-approach)*this.track.direction);
        flyTarget.lerp(car.worldPos.clone().addScaledVector(sample.up,1.05)
          .addScaledVector(sample.tangent,6),1-approach);
      }
      if (lift) {
        // Start over the treetops facing along the gorge. Ease onto the
        // formation's moving line before the common chase-camera handoff.
        const [x,y,z,tx,ty,tz]=this.track.course.introView ?? [161,139,486,78,38,228];
        flyPosition.lerp(new THREE.Vector3(x*this.track.direction,y,z),lift);
        flyTarget.lerp(new THREE.Vector3(tx*this.track.direction,ty,tz),lift);
      }
      if (technical) flyPosition.y += 13 * Math.sin(lift*Math.PI);
      // Pan from the moving flyover eye so the intro clock and descent
      // continue uninterrupted while the driver looks around.
      if(this.glanceYaw)flyTarget.sub(flyPosition).applyAxisAngle(road.up,-this.glanceYaw).add(flyPosition);
      if (technical && this.cameraMode === 2) {
        // Clear the nose while still high, then settle to bumper height.
        const descent = THREE.MathUtils.smootherstep(flyover,.16,.74);
        const height = flyPosition.clone().sub(desiredPos).dot(sample.up);
        this.camera.position.lerp(flyPosition,descent)
          .addScaledVector(sample.up,height*(flyover-descent));
      } else this.camera.position.lerp(flyPosition,flyover);
      lookTarget.lerp(flyTarget,flyover);
      camUp.lerp(new THREE.Vector3(0,1,0).lerp(road.up, .55), flyover).normalize();
    }
    this.camera.up.copy(camUp);
    this.camera.lookAt(lookTarget);
    if (finishing) this.finish.transition(this.camera, car, this.track, this.aiPack.cars, onboard);
  }

  private lanFrame(elapsed:number){
    const lan=this.lan!,f=lan.frame;
    if(!f||!lan.racing||document.hidden)return;
    const oldLap=this.player.lap,oldTime=this.countdownTimer;
    lan.apply(this.player,this.aiPack.cars,this.track);
    this.totalRaceTime=Math.max(0,f.time);this.currentLapTime=f.lapTime;
    this.raceTimer=f.limit-f.time;
    this.countdownTimer=Math.max(0,-f.time);
    this.hud.advanceCallout(elapsed);
    if(f.time<0){
      const step=Math.ceil(-f.time);
      if(step<=3&&step!==this.lastCountdownStep){
        this.lastCountdownStep=step;this.audio.playBeep(false);this.audio.announce('count'+step);
        this.hud.showCallout(String(step),'',950);
      }
      if(step<=3)this.updateCountdownHint(this.gas>.05);
      this.needsFourth=this.transmission==='MT'&&step===1&&(this.player.neutral||this.player.gear<4);
    }else{
      this.phase='racing';
      if(oldTime>0){this.hud.showCallout('GO!','',650);this.audio.playBeep(true);this.audio.announce('countGo')}
      if(f.finished){
        if(!lan.previousFinish)this.hud.showCallout('FINISH!',formatOrdinal(lan.rank),2200);
        lan.previousFinish=true;
      }else if(this.player.lap>oldLap){
        const final=this.player.lap===this.player.totalLaps;
        this.hud.showCallout(final?'FINAL LAP!':'LAP '+this.player.lap,lan.raceLabel,1300);
        this.audio.playCheckpointJingle();if(final)this.audio.startFinalLap();
      }
    }
    const force=lan.impact;
    if(force>.1)this.audio.playCollision(force,'contact');
    if(!f.finished)this.haptics.update(elapsed,this.player,force,false);
    this.particles.update(elapsed,this.player,this.track,force,false);
    this.renderFrame(elapsed);
    document.getElementById('hud-pos')!.textContent=String(lan.rank);
    const timer=document.getElementById('hud-timer')!;
    timer.style.visibility=this.raceTimer>60?'hidden':'';
  }

  private loop = (now: number): void => {
    requestAnimationFrame(this.loop);
    const playing = this.splitScreen ? this.splitScreen.racing
      : this.lan ? this.lan.racing && !this.lan.frame?.finished
      : (this.phase === 'countdown' || this.phase === 'racing') && !this.pause.open && !this.controls.open;
    this.raceScreen.update(playing && !document.hidden);

    if(this.splitScreen){
      const dt=Math.max(0,Math.min(.1,(now-this.lastFrameTime)/1000));
      this.lastFrameTime=now;
      const ratio=this.budget.sample(dt);
      if(ratio)this.renderer.setPixelRatio(ratio);
      const info=this.renderer.info;
      if(this.meter){info.autoReset=false;info.reset()}
      this.splitScreen.frame(dt);
      if(this.meter){
        info.autoReset=true;
        if(info.render.calls)this.meter.sample(now);else this.meter.reset();
      }
      return;
    }
    this.pollController();
    if(this.splitScreen)return;
    if(this.wheel.armed && (this.phase!=='racing'||this.pause.open||this.controls.open))this.wheel.stop();
    if(this.scores.open)this.scores.repeatLetter(performance.now());
    this.touch.sync(this.phase, !!this.lan?.blocked || this.pause.open || this.pad.connected, this.transmission==='MT', this.practice||this.attack);
    const elapsed = Math.max(0, Math.min(.1, (now-this.lastFrameTime)/1000));
    // The first animation timestamp can predate construction or a race reset.
    this.lastFrameTime = Math.max(this.lastFrameTime, now);
    if(this.lan){this.lanFrame(elapsed);return}
    if(this.ending.open){
      if(!document.hidden){
        this.ending.tick(elapsed);
        if(this.ending.open)this.runCredits(elapsed);
      }
      this.meter?.reset();
      return;
    }
    if (this.pause.open||this.scores.open||this.world.open){this.meter?.reset();return}
    if(this.phase==='title'&&!this.controls.open&&!document.hidden)this.front.tick(elapsed);
    const dt = 1/120;
    this.accumulator += elapsed;
    while (this.accumulator >= dt) {
      this.step(dt);
      this.accumulator -= dt;
    }
    if (!document.hidden) {
      const ratio = this.budget.sample(elapsed);
      if (ratio) this.renderer.setPixelRatio(ratio);
    }
    if(this.meter){
      const info=this.renderer.info;
      info.autoReset=false;
      info.reset();
      this.renderFrame(elapsed);
      info.autoReset=true;
      if(document.hidden)this.meter.reset();
      else this.meter.sample(now);
    }else this.renderFrame(elapsed);
  }

  // Borrow the fleet and renderer, never the player's timing or record key.
  private creditShot?:CreditCamera;
  private creditSplit=false;
  private creditTime=0;
  private shotTime=0;
  private creditScene(shot:CreditCamera,split:boolean){
    if(shot.start!==undefined){
      this.particles.reset();
      this.demoRace.start(this.track,this.aiPack,shot.start);
      this.creditTime=0;
    }
    this.shotTime=0;
    this.creditShot=shot;
    this.creditSplit=split;
    // The animation loop renders once after tick, including on cuts.
  }

  private runCredits(elapsed:number){
    const track=this.track;
    this.shotTime+=elapsed;
    this.creditTime+=elapsed;
    while(this.creditTime>=1/120){
      this.demoRace.step(1/120,track,this.aiPack);
      this.creditTime-=1/120;
    }
    // Shift the optical centre into the visible half of the split cards.
    const w=this.bufferWidth,h=this.bufferHeight;
    if(this.creditSplit&&w&&h)this.camera.setViewOffset(w,h,w>h?-w*.24:0,w>h?0:h*.33,w,h);
    else if(this.camera.view?.enabled)this.camera.clearViewOffset();
    this.renderDemo(track,elapsed,this.creditShot);
  }

  private renderDemo(track:SpeedwayTrack,elapsed:number,shot?:CreditCamera){
    this.aiPack.syncVisuals(track);
    const car=this.demoRace.frame(this.camera,track,this.aiPack,this.reducedMotion.matches,shot,this.shotTime);
    const focus=car.visual.root.position;
    track.updateScenery(elapsed,car.s,0,focus);
    track.shutter.value=this.reducedMotion.matches?0:car.speed*.0052;
    this.playerVisual.root.visible=false;
    this.daylight.follow(focus,track.sampleAt(car.s).tangent);
    this.updateFleet(this.camera,track,false,this.daylight);
    this.glow(this.playerVisual,this.aiPack.cars,true,track.harbour);
    this.renderer.render(this.scene,this.camera);
  }

  private readonly noRivals: readonly never[] = [];
  private renderFrame(elapsed:number):void {
    if (this.salutePending && canSalute(this.phase, this.practice, this.player, this.track.tunnelEntry)) {
      this.salutePending = false;
      this.track.salute?.(false);
      this.audio.salute(this.track.direction === -1);
    }
    if(this.phase==='title'&&this.front?.demo)return this.renderDemo(this.track,elapsed);
    if(this.phase==='title'&&this.front?.page==='course'){
      this.tour.frame(this.camera,this.track,elapsed,this.reducedMotion.matches);
      const {s,focus}=this.tour;
      this.track.updateScenery(elapsed,s,0,focus);
      this.track.shutter.value=0;
      this.playerVisual.root.visible=this.aiPack.group.visible=false;
      this.glow(this.playerVisual,this.aiPack.cars,false,this.track.harbour);
      this.daylight.follow(focus,this.track.sampleAt(s).tangent);
      this.renderer.render(this.scene,this.camera);
      return;
    }
    this.track.updateScenery(elapsed,this.player.s,
      this.phase==='racing' && !this.practice ? this.player.lap : 0,this.player.worldPos);
    if (this.track.harbour) this.audio.harbourTrackside(this.track);
    if (this.track.coast) this.audio.bayTrackside(this.track, this.player.worldPos, this.player.s,
      this.player.speed, elapsed, this.phase === 'racing' && !this.practice ? this.player.lap : 0,
      this.phase === 'countdown' || this.phase === 'racing' || this.phase === 'runout');
    this.track.shutter.value = this.reducedMotion.matches || this.phase === 'finished'
      ? 0 : this.player.speed * .0052;
    const shade = this.track.tunnelShade(this.player.s);
    const sTrack = this.player.s;
    if(this.track.canyon && (this.phase==='racing'||this.phase==='runout')){
      const unit=this.track.course.metresPerUnit??1;
      this.audio.ridgeTrackside(sTrack/unit,this.player.speed,
        this.player.worldPos.x*this.track.direction/unit,this.player.worldPos.z/unit,this.track.railSound);
    }
    const stands = this.track.harbour ? Math.max(
      1-THREE.MathUtils.smoothstep(Math.min(sTrack,this.track.totalLength-sTrack),270,410),
      // The festival spills along both pavements, with louder groups at the paper showers.
      THREE.MathUtils.smoothstep(Math.min(sTrack-5010,5870-sTrack),0,95) *
        (.58+.32*(1-THREE.MathUtils.smoothstep(Math.min(Math.abs(sTrack-5140),Math.abs(sTrack-5320),Math.abs(sTrack-5640)),12,86)))
    ) : this.track.coast ? 1-THREE.MathUtils.smoothstep(Math.min(sTrack,this.track.totalLength-sTrack)/(this.track.course.metresPerUnit??1),125,245) : this.track.canyon ? ridgeCrowd(sTrack,this.track.totalLength,this.track.course.metresPerUnit) : this.track.highland ? crowdLevel(sTrack,this.track.totalLength) : 1 - THREE.MathUtils.smoothstep(Math.min(sTrack - 399, 1203 - sTrack), 0, 105);
    this.audio.trackside(this.phase === 'racing' || this.phase === 'countdown' || this.phase === 'runout'
      ? stands : 0, shade, this.player.isDrifting, this.player.driftAngle);
    this.playerVisual.setWheelTravel(this.player.totalDistance, this.player.speed, shade, this.track, this.player.lateral, this.isFinishShot() || this.phase === 'runout' ? this.player.totalDistance : this.player.wheelDistance);
    if (!this.practice && !this.attack) {
      this.aiPack.syncVisuals(this.track);
      if (this.completedRace && (this.phase === 'runout' || this.phase === 'finished') &&
          this.finish.separateRunout(this.track,this.player,this.aiPack.cars)) {
        this.aiPack.syncVisuals(this.track);
      }
    }
    if (this.phase === 'racing' || this.phase === 'countdown') {
      if (!this.lan && !this.practice && !this.attack) this.timing.live(this.currentLapTime);
      this.hud.update(this.player, this.raceTimer,
        this.currentLapTime, this.track, this.practice || this.attack ? this.noRivals : this.aiPack.cars);
      if (this.needsFourth && ((!this.player.neutral && this.player.gear === 4) || this.totalRaceTime >= 2.5)) this.needsFourth = false;
      const stopped = this.transmission === 'MT' && this.phase === 'racing' && this.player.canChangeDirection && (this.directPad || this.player.neutral || this.player.gear === 1);
      const reverse = this.player.reversing;
      let key=this.fourthKey;
      if(stopped){
        if(this.direct&&reverse)key=this.directPad?this.pad.gearLabel(0):this.pad.wheel?'Gear 1':keyLabel(layout.gear1);
        else if(this.directPad)key=this.pad.reverseLabel;
        else if(this.pad.connected)key=reverse?this.pad.labels.up:this.pad.labels.down;
        else key=this.touch.enabled?(reverse?'▲':'▼'):keyLabel(reverse?layout.up[0]:layout.down[0]);
      }
      this.hud.startShiftHint(stopped || this.needsFourth, key,
        stopped ? (reverse ? 'Forward' : this.directPad&&shifting==='H-Shifter · Neutral'?'Hold for reverse':'Reverse') : 'Shift to 4th', this.pad.connected);
      if(this.attack)this.solo.render(this.phase==='racing');
      if(this.practice){
        if(this.cornerStart&&!this.cornerScored)this.solo.renderGhost();
        this.updatePracticeCue();
      }
      drivingSound(this.audio,this.player,this.track,this.gas,this.brake);
    }
    if (this.phase === 'runout') {
      this.audio.updateEngine(this.player.rpm, this.player.speed*MPS_TO_MPH, 0, true, {
        throttle:true, brake:false, gasAmount:1, gear:this.player.gear, overRev:this.player.overRev, draft:0,
        steering:0, curb:false, tunnel:this.track.tunnelShade(this.player.s)
      });
    }
    this.updateCamera(elapsed);
    this.syncPlayerVisual();
    this.daylight.follow(this.player.worldPos, this.track.sampleAt(this.player.s).tangent);
    this.updateFleet(this.camera,this.track,this.practice||this.attack,this.daylight);
    this.lan?.markers.update(this.camera,this.bufferHeight);
    this.glow(this.playerVisual,this.aiPack.cars,this.aiPack.group.visible,this.track.harbour);
    this.renderer.render(this.scene, this.camera);
  };

  // Refresh the gas hint on input changes without restarting the digit animation.
  private countdownHint = '';
  private updateCountdownHint(throttle:boolean) {
    const hint = throttle ? 'ready' : this.pad.connected ? 'pad:'+this.pad.labels.gas
      : this.touch.enabled ? 'touch' : 'key:'+layout.gas;
    if (hint === this.countdownHint) return;
    this.countdownHint = hint;
    if (throttle) this.hud.setCalloutSub('GET READY!');
    else if (this.pad.connected) this.hud.setCalloutSub(button(this.pad.labels.gas));
    else if (this.touch.enabled) this.hud.setCalloutSub('HOLD GAS');
    else {
      const keys = document.createElement('span');
      keys.append(keycap(keyLabel(layout.gas)));
      if (layout.name !== 'Custom') keys.append(' OR ',keycap('Z'));
      this.hud.setCalloutSub(keys);
    }
  }

  private insideClear(){
    const car=this.player;
    const bend=this.track.sampleAt(car.s+car.speed*1.3,true).curvature;
    if(Math.abs(bend)<.003||car.speed<45)return false;
    const lane=car.lateral+Math.sign(bend)*3.6;
    if(Math.abs(lane)>this.track.halfWidthAt(car.s)-2)return false;
    return !this.aiPack.cars.some(other=>{
      const gap=this.track.wrapS(other.s-car.s);
      return (gap<55||gap>this.track.totalLength-12)&&Math.abs(other.lateral-lane)<3;
    });
  }

  private step(dt: number): void {
    if(this.phase==='finished'&&this.timeoutRadio>0){
      this.timeoutRadio-=dt;
      if(this.timeoutRadio<=0)this.audio.resultVoice('R56');
    }
    if (this.phase === 'runout' || (this.phase === 'finished' && this.completedRace)) {
      const fading = this.finish.shouldFade;
      this.player.crash.step(dt);
      this.aiPack.updateRunout(dt, this.track, this.player, this.finish.runoutSpeed);
      const interval = this.finish.advance(dt, this.player, this.track, this.aiPack.cars);
      this.particles.update(interval, this.player, this.track, 0, false);
      if (this.phase === 'finished') return;
      if(this.victoryRadio && this.finish.time>=4 && !this.audio.recordBusy){
        this.audio.announce(this.victoryRadio,false);
        this.victoryRadio='';
      }
      if (!fading && this.finish.shouldFade) this.audio.fadeFinish();
      if (this.finish.complete) this.showResults();
      return;
    }
    this.hud.advanceCallout(dt);
    const input = this.readInput();

    if (this.phase === 'title') {
      if(this.front?.page==='course')return;
      if(this.front?.demo)return this.demoRace.step(dt,this.track,this.aiPack);
      // The logo and menus retain the rolling formation.
      this.player.update(dt, input, this.track, true, 0);
      this.aiPack.update(dt, this.track, this.player, false);
      return;
    }

    if (this.phase === 'countdown') {
      this.countdownTimer -= dt;
      const step = Math.ceil(this.countdownTimer - 1e-8);
      if (step !== this.lastCountdownStep && step >= 1 && step <= 3) {
        this.lastCountdownStep = step;
        this.hud.showCallout(String(step),'',900);
        this.countdownHint = '';
        this.audio.playBeep(false);
        this.audio.announce('count'+step);
      }

      this.player.update(dt, input, this.track, true, 0);
      if(!this.attack)this.aiPack.update(dt, this.track, this.player, false);

      if (step >= 1 && step <= 3) this.updateCountdownHint(input.throttle);
      this.needsFourth = this.transmission === 'MT' && this.countdownTimer <= 1.000001 && (this.player.neutral || this.player.gear < 4);
      if (this.countdownTimer <= 1e-8) {
        this.phase = 'racing';
        // Replace the grid sample with the pose at the timing line.
        if(this.attack)this.solo.beginSection(this.player);
        this.hud.showCallout('GO!', '', 650);
        this.audio.playBeep(true);
        this.audio.announce('countGo');
      }

      return;
    }

    if (this.phase === 'racing') {
      const wasAirborne = this.player.crash.flying;
      const wasSpinning = this.player.spinning;
      const beforeSide = this.player.lateralVel, beforeSpeed = this.player.speed;
      const aiResult = this.practice || this.attack ? { draftTarget: -1, draftFactor: 0, playerCollisionIntensity: 0 } : this.aiPack.update(dt, this.track, this.player, true);
      const sideHit = this.player.lateralVel - beforeSide;
      const speedHit = this.player.speed - beforeSpeed;
      const previousDistance = this.player.totalDistance;
      const physEvents = this.player.update(dt, input, this.track, false, aiResult.draftFactor);

      // Timers
      this.currentLapTime += dt;
      if (!this.practice && !this.attack) {
        this.raceTimer -= dt;
        this.totalRaceTime += dt;
      }

      // Collisions & sparks
      const landing = this.player.crash.touch;
      const hitIntensity = Math.max(physEvents.wallHitIntensity, aiResult.playerCollisionIntensity, landing);
      if (!this.practice && !this.attack) for (let i=0;i<this.aiPack.impactCount;i++) {
        const hit = this.aiPack.impacts[i];
        const ds = Math.abs(hit.s-this.player.s);
        const distance = Math.hypot(Math.min(ds,this.track.totalLength-ds),hit.lateral-this.player.lateral);
        if (distance>110) continue;
        const near = hit.force*(1-THREE.MathUtils.smoothstep(distance,6,105));
        this.particles.wreck(hit.s,hit.lateral,hit.speed,hit.force,this.track,
          distance<58 && !this.reducedMotion.matches,hit.secondary);
        if(hit.secondary) this.audio.playCollision(near,'rival');
        if(distance<32 && !this.reducedMotion.matches){
          const kick = near*(1-distance/32)*(this.cameraMode<2?3.6:1.65);
          this.bumpVelocity.x += Math.sign(this.player.lateral-hit.lateral)*kick;
          this.bumpVelocity.y -= kick*.75;
          this.bumpVelocity.clampLength(0,8);
        }
      }
      const wreck = this.aiPack.wallStrike;
      if (wreck && !this.practice && !this.attack) {
        this.particles.barrier(wreck.s,wreck.lateral,wreck.speed,this.track);
        const separation = Math.abs(wreck.s-this.player.s);
        const gap = Math.min(separation, this.track.totalLength-separation);
        if (gap<90) this.audio.playCollision(.57*(1-gap/100),'rival');
      }
      const wallSide=physEvents.pillarSide??Math.sign(this.player.lateral);
      if (physEvents.wallHitIntensity > 0) {
        const corner = THREE.MathUtils.clamp(wallSide * Math.sin(this.player.driftAngle) * 16,-2.12,2.12);
        this.playerVisual.damage.contact(wallSide*this.player.direction,0,physEvents.wallHitIntensity,corner);
      }
      const perfectShift = physEvents.perfectShift && hitIntensity <= .1;
      if(this.wheel.armed){
        const car=this.player;
        this.wheel.drive(this.pad.steer,car.crash.flying?0:car.speed,Math.max(car.frontScrub,car.rearSlip),
          Math.abs(car.lateral)>this.track.halfWidthAt(car.s),
          hitIntensity*(physEvents.wallHitIntensity?-wallSide:Math.sign(sideHit)));
      }
      this.haptics.update(dt, this.player, hitIntensity, perfectShift);
      if (perfectShift) {
        this.audio.playPerfectShift(this.player.gear);
        this.hud.flashGear(this.player.gear);
      }
      if (hitIntensity > 0.1) {
        if (!this.reducedMotion.matches) {
          const side = landing ? 0 : physEvents.wallHitIntensity ? wallSide : -Math.sign(sideHit);
          const kick = hitIntensity * (this.cameraMode < 2 ? 5 : 2.5);
          this.bumpVelocity.x += side * kick;
          this.bumpVelocity.y -= (landing ? 1.25 : .72) * kick;
          if (!side && !landing) this.bumpVelocity.z -= Math.sign(speedHit) * kick;
          this.bumpVelocity.clampLength(0, this.player.crash.flying ? 8 : 6);
        }
        const launched = !wasAirborne && this.player.crash.flying;
        this.audio.playCollision(hitIntensity, launched ? 'wreck' : landing === hitIntensity ? 'landing' : 'contact',
          physEvents.wallHitIntensity ? wallSide : 0);
      }
      if (!this.practice && !this.attack) this.particles.rivalSlides(dt,this.aiPack.cars,this.player,this.track);
      this.particles.update(dt, this.player, this.track, Math.max(physEvents.wallHitIntensity,aiResult.playerCollisionIntensity),
        physEvents.wallHitIntensity > 0,physEvents.pillarSide);

      if(this.attack){
        const prior=this.solo.pb;
        const sessionBest=this.solo.fastest;
        const improved=this.solo.step(this.player,physEvents.checkpointReached,physEvents.lapCompleted);
        if(physEvents.lapCompleted){
          this.hud.showCallout(improved?'NEW BEST!':'LAP '+this.solo.count,formatTime(this.solo.lastLap),1400);
          this.currentLapTime=0;
          this.audio.playCheckpointJingle();
          this.commentary.newLap();
          // One voice per lap. The announcer owns records, the crew handles feedback.
          if(improved){
            const gain=prior-this.solo.lastLap;
            this.audio.announce(!Number.isFinite(prior)||this.solo.count%2?'lapBest':gain>1?'R64':'R59');
          }else if(this.solo.count>1&&this.solo.lastLap<sessionBest)this.audio.announce('R58',false);
        }else if(physEvents.checkpointReached){
          const cue=this.commentary.sector(this.solo.count+1,this.solo.splitDelta);
          if(cue)this.audio.announce(cue,false);
        }
        return;
      }
      if (this.practice) {
        const car = this.player;
        if(this.cornerScored)return;
        // A run-up may cross the lap stripe. Keep both gates on one continuous axis.
        const distance = car.totalDistance;
        const {entry,exit}=this.front.section;
        if (distance >= entry && car.isDrifting) {
          const slip = car.driftAngle + Math.atan2(car.lateralVel, car.speed);
          this.peakSlip = Math.max(this.peakSlip, Math.abs(THREE.MathUtils.radToDeg(slip)));
        }
        // Interpolate both gates so a higher frame rate cannot win a split.
        const gate = (s: number) => this.currentLapTime - dt * (distance - s) / Math.max(.00001, distance - previousDistance);
        if(car.wrongWay||car.reversing||distance<previousDistance){
          this.cornerScored=true;
          this.lastRun.textContent='';
          this.solo.hideGhost();
          this.split.textContent='Run cancelled';
          return;
        }
        if (car.spinning) this.practiceHit = true;
        if(previousDistance<entry&&distance>=entry){
          this.cornerStart=gate(entry);
          this.solo.beginSection(car);
        }else if(this.cornerStart&&distance<exit){
          this.solo.step(car,false,false,this.currentLapTime-this.cornerStart);
        }
        if (distance >= entry && !this.cornerScored) this.cornerMinimum = Math.min(this.cornerMinimum, car.speed);
        this.practiceHit ||= physEvents.wallHitIntensity > 0 || !!physEvents.pillarSide;
        if (distance >= exit && !this.cornerScored) {
          this.cornerScored = true;
          const elapsed = gate(exit) - this.cornerStart;
          const delta=elapsed-this.solo.pb;
          if(!this.practiceHit)this.solo.step(car,false,true,elapsed);
          this.solo.hideGhost();
          const clock=document.createElement('b');
          clock.textContent=formatTime(elapsed);
          const comparison=document.createElement('span');
          comparison.textContent=this.practiceHit?'Contact':!Number.isFinite(delta)?'First clean run':
            delta<0?'New best  '+formatDelta(delta):formatDelta(delta)+' vs best';
          if(!this.practiceHit&&Number.isFinite(delta))comparison.className=delta<0?'gain':delta>0?'loss':'';
          this.split.replaceChildren(clock,comparison);
          const result = this.practiceHit ? 'MISS' : this.peakSlip ? 'DRIFT' : 'GRIP';
          this.lastCorner = {result, angle:Math.round(this.peakSlip), minimum:this.cornerMinimum, exit:car.speed};
          this.showCornerSpeeds();
        }
        return;
      }

      const rank = this.aiPack.getPlayerRank(this.player);
      // Sample the nearest pursuing rival five times a second without changing AI.
      if(this.totalRaceTime>=this.sampleTrafficAt){
        this.sampleTrafficAt=this.totalRaceTime+.2;
        this.rearGap=Infinity;
        for(const car of this.aiPack.cars){
          const distance=this.player.totalDistance-car.totalDistance;
          if(distance>0 && distance<this.rearGap){
            this.rearGap=distance;
            this.rearGain=car.speed-this.player.speed;
          }
        }
      }
      const call = this.commentary.update(this.totalRaceTime, rank, hitIntensity > 0, {
          lap: this.player.lap, totalLaps: this.player.totalLaps,
          lapLength: this.track.totalLength,
          radioBusy:this.audio.radioBusy,
          incident: !wasSpinning && this.player.spinning ? 'spin'
            : (!wasAirborne && this.player.crash.flying) || aiResult.playerCollisionIntensity >= .55
            || (physEvents.pillarSide && physEvents.wallHitIntensity >= .5) ? 'wreck'
            : !physEvents.pillarSide && physEvents.wallHitIntensity >= .35 ? 'wall' : undefined,
          drifting: this.player.isDrifting,
          cleanDrive: !this.player.spinning && !this.player.crash.active && !this.player.wrongWay && this.player.speed > 50,
          checkpoint: physEvents.checkpointReached,
          draftTarget: input.throttle && !input.brake && !this.player.isDrafting && aiResult.draftFactor === 0
            ? aiResult.draftTarget : -1,
          draft: input.throttle && !input.brake && !physEvents.checkpointReached
            ? Math.min(aiResult.draftFactor, this.player.draftStrength) : 0,
          metresToLine: this.track.totalLength - this.player.s, timeLeft: this.raceTimer,
          lapCompleted: physEvents.lapCompleted,
          rearGap:this.rearGap,rearGain:this.rearGain,
          leadGap: rank <= 2 && this.player.lap === this.player.totalLaps && this.track.totalLength - this.player.s < 340
            ? Math.abs(this.player.totalDistance - Math.max(...this.aiPack.cars.map(car => car.totalDistance))) : undefined,
        });

      // Checkpoint bonus
      if (physEvents.checkpointReached) {
        const delta = this.timing.split(this.totalRaceTime);
        const bonus = this.track.course.bonuses[this.player.checkpointsCleared-1];
        if (this.track.canyon || this.track.coast || this.track.harbour) this.hud.showSplit(delta);
        this.raceTimer += bonus;
        const sub = delta !== null
          ? `+${bonus}s  ·  ${formatDelta(delta)} VS BEST`
          : `TIME EXTENSION  +${bonus}s`;
        this.hud.showCallout('CHECKPOINT!', sub, 1350, delta !== null && delta <= 0 ? 'flash-fast' : 'flash');
        this.audio.playCheckpointJingle();
      }

      // Lap completion
      if (physEvents.lapCompleted) {
        const delta = this.timing.split(this.totalRaceTime, this.currentLapTime);
        this.currentLapTime = 0;

        if (this.player.lap > this.player.totalLaps) {
          this.finishRace(false);
        } else {
          const bonus = this.track.course.bonuses[1];
          if (this.track.canyon || this.track.coast || this.track.harbour) this.hud.showSplit(delta);
          this.raceTimer += bonus;
          const finalLap = this.player.lap === this.player.totalLaps;
          if (finalLap) {
            this.salutePending = !!this.track.salute && !this.practice;
            this.audio.startFinalLap();
          }
          const main = finalLap ? 'FINAL LAP!' : `LAP ${this.player.lap} / ${this.player.totalLaps}`;
          const sub = delta !== null
            ? `+${bonus}s  ·  ${formatDelta(delta)} VS BEST`
            : `TIME EXTENSION  +${bonus}s`;
          this.hud.showCallout(main, sub, finalLap ? 1850 : 1400, delta !== null && delta <= 0 ? 'flash-fast' : 'flash');
          this.audio.playCheckpointJingle();
        }
      }

      // Schedule the voice after this tick’s checkpoint or lap chime.
      if(call){
        const line=this.commentary.radio(call,rank,this.player.lap===this.player.totalLaps,
          !this.player.checkpointPassed,call==='draft'&&this.insideClear());
        this.audio.announce(line,physEvents.checkpointReached||physEvents.lapCompleted||call==='And you take the lead!');
      }

      // Time over check
      if (this.raceTimer <= 0 && this.phase === 'racing') {
        this.raceTimer = 0;
        this.finishRace(true);
      }

    }

  }
}

new RollingStartGame();
installScrollCues();
document.getElementById('boot')?.remove();
performance.mark('rolling-start-ready');
