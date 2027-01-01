import type {LanMarkers} from './lanMarkers';
import { scopedMark } from './courseMarks';
import { setButton, plainKey } from './buttons';
import { AICar } from './ai';
import { displaySpeed } from './units';
import { PlayerCarPhysics } from './physics';
import { SpeedwayTrack } from './track';

const TAU = Math.PI * 2;
const DIAL_SWEEP = 216;
const REDLINE = 8;
const MAX_REVS = 9;

function setReadout(el: HTMLElement, value: string): void {
  if (el.textContent !== value) el.textContent = value;
}

// Impact has proportional figures. Reserve one digit per slot to keep both clocks still.
function setClock(el: HTMLElement, time: string, previous: string): string {
  if (time === previous) return time;
  if (previous.length !== time.length) {
    el.replaceChildren(...Array.from(time, char => {
      const slot = document.createElement('span');
      if (char !== '.' && char !== ':') slot.className = 'clock-digit';
      slot.textContent = char;
      return slot;
    }));
    return time;
  }
  for (let i = 0; i < time.length; i++) {
    if (time[i] !== previous[i]) el.children[i].firstChild!.nodeValue = time[i];
  }
  return time;
}

function drawDial(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d')!;
  ctx.scale(canvas.width / 228, canvas.height / 228);
  ctx.translate(114, 114);
  const angle = (rev: number) => ((rev / MAX_REVS - .5) * DIAL_SWEEP - 90) * Math.PI / 180;
  const arc = (r: number, from: number, to: number, color: string, width: number) => {
    ctx.beginPath();
    ctx.arc(0, 0, r, angle(from), angle(to));
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  const face = ctx.createLinearGradient(0, -112, 0, 90);
  face.addColorStop(0, '#193c70f5');
  face.addColorStop(.65, '#05122be6');
  face.addColorStop(1, '#020920c4');
  ctx.beginPath();
  ctx.arc(0, 0, 111, 0, TAU);
  ctx.fillStyle = face;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#081538';
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#e6f9ff';
  ctx.stroke();
  arc(96, 0, REDLINE, '#58deff', 4);
  arc(93, REDLINE, MAX_REVS, '#ff2827', 15);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 18px Arial, sans-serif';
  for (let tick = 0; tick <= MAX_REVS * 5; tick++) {
    const rev = tick / 5;
    const x = Math.cos(angle(rev));
    const y = Math.sin(angle(rev));
    const major = tick % 5 === 0;
    const inner = major ? 80 : 90;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = major ? 4 : 1.6;
    ctx.beginPath();
    ctx.moveTo(inner * x, inner * y);
    ctx.lineTo(100 * x, 100 * y);
    ctx.stroke();
    if (major) {
      ctx.fillStyle = rev >= REDLINE ? '#ff766d' : 'white';
      ctx.fillText(String(rev), x * 68, y * 68);
    }
  }
  ctx.font = 'bold 14px Arial, sans-serif';
  ctx.fillStyle = '#9cedff';
  ctx.fillText('RPM × 1000', 0, -35);
}

export class ArcadeHUD {
  private readonly hudEl = document.getElementById('hud')!;
  private readonly timerEl = document.getElementById('hud-timer')!;
  private readonly posEl = document.getElementById('hud-pos')!;
  private readonly board = document.getElementById('lap-board')!;
  private readonly lapEl = document.getElementById('hud-lap')!;
  private readonly lapTimeEl = document.getElementById('hud-laptime')!;
  private readonly speedEl = document.getElementById('hud-speed')!;
  private readonly startShift = document.getElementById('start-shift')!;
  private readonly gearEl = document.getElementById('hud-gear')!;
  private readonly transModeEl = document.getElementById('hud-trans-mode')!;
  private readonly shiftLight = document.getElementById('shift-light')!;
  private readonly needle = document.getElementById('tach-needle')!;

  private readonly calloutEl = document.getElementById('callout-banner')!;
  private readonly calloutMainEl = document.getElementById('callout-main')!;
  private readonly calloutSubEl = document.getElementById('callout-sub')!;
  private readonly airflow = document.getElementById('airflow')!;
  private airflowLevel = 0;

  lanMarkers?:LanMarkers;
  private readonly minimapCanvas = document.getElementById('minimap') as HTMLCanvasElement;
  private readonly minimapCtx = this.minimapCanvas.getContext('2d')!;
  private readonly mapBase = document.createElement('canvas');
  // Keep only the identity of the rendered map so evicted scenery can be collected.
  private mappedGroupId?: number;
  private mapScale = 1;
  private offsetX = 0;
  private offsetY = 0;
  private calloutSeconds = 0;

  private readonly spotters = [-1, 1].map(side => {
    const arrow = document.createElement('div');
    arrow.className = 'spotter ' + (side < 0 ? 'left' : 'right');
    arrow.setAttribute('aria-hidden','true');
    this.hudEl.append(arrow);
    return { side, arrow };
  });

  // Include adjacent lanes across the lap seam, even when lapping a car.
  private readonly wrongWay = document.getElementById('wrong-way')!;

  private lapText = '';

  private updateTraffic(player: PlayerCarPhysics, cars: readonly AICar[], length: number) {
    let rank = 1, left = 0, right = 0;
    for (const car of cars) {
      // Rank uses race distance. Proximity uses the nearest lap, even in reverse.
      if (car.totalDistance > player.totalDistance) rank++;
      const offset = player.direction * (car.lateral - player.lateral);
      const across = Math.abs(offset);
      if (across < .8 || across > 5.8) continue;
      const gap = car.s - player.s;
      const ds = player.direction * (gap - Math.round(gap / length) * length);
      if (ds > 2.6 || ds < -9) continue;
      const risk = ds > -4.6 && across < 3.8 ? 2 : 1;
      if (offset < 0) left = Math.max(left, risk);
      else right = Math.max(right, risk);
    }
    if (cars.length) setReadout(this.posEl, String(rank));
    for (const { side, arrow } of this.spotters) {
      const level = String(side < 0 ? left : right);
      if (arrow.dataset.level !== level) arrow.dataset.level = level;
    }
  }

  constructor() {
    drawDial(document.getElementById('rpm-bars') as HTMLCanvasElement);
  }

  public startShiftHint(show: boolean, key: string, label: string, controller=false) {
    if (this.startShift.hidden === show) this.startShift.hidden = !show;
    if (show) {
      const cap=this.startShift.firstElementChild as HTMLElement;
      if(controller)setButton(cap,key);
      else if(cap.dataset.button || cap.textContent!==key)plainKey(cap,key);
      setReadout(this.startShift.lastElementChild as HTMLElement, label);
    }
  }

  private gearFlash?: Animation;
  private gearGlow?: Animation;
  private flashGearNumber = 0;

  public flashGear(gear: number) {
    this.gearFlash?.cancel();
    this.gearGlow?.cancel();
    this.flashGearNumber = gear;
    // The light goes out on the upshift. Confirm engagement on the gear tile.
    this.gearGlow = this.gearEl.parentElement?.animate?.([
      { backgroundColor: 'var(--gold)', offset: 0 },
      { backgroundColor: '#63ffae', offset: .12 },
      { backgroundColor: '#63ffae', offset: .46 },
      { backgroundColor: 'var(--gold)' },
    ], 300);
    this.gearFlash = this.gearEl.animate?.([
      { color: '#00623d', textShadow: '0 0 .18em #99ffb8', offset: 0 },
      { color: '#00623d', textShadow: '0 0 .18em #99ffb8', offset: .45 },
      { color: 'var(--ink)', textShadow: 'none' },
    ], 300);
  }

  public setVisible(visible: boolean): void {
    if (!visible) { this.gearFlash?.cancel(); this.gearGlow?.cancel(); }
    this.startShift.hidden = true;
    this.hudEl.classList.toggle('hidden', !visible);
    this.calloutSeconds = 0;
    this.calloutEl.classList.add('hidden');
  }

  // Keep the last split legible after the brief centre banner clears.
  public showSplit(delta: number | null) {
    if (delta === null) {
      delete this.board.dataset.split;
      delete this.board.dataset.pace;
      return;
    }
    const value = formatDelta(delta);
    this.board.dataset.split = value;
    this.board.dataset.pace = value === '0.00s' ? 'even' : delta < 0 ? 'ahead' : 'behind';
  }

  public setCalloutSub(sub: string | HTMLElement) {
    if (typeof sub === 'string') this.calloutSubEl.textContent = sub;
    else this.calloutSubEl.replaceChildren('HOLD ',sub,' FOR GAS');
  }

  public showCallout(
    main: string | SpeedwayTrack['course'],
    sub: string | HTMLElement = '',
    durationMs = 1700,
    tone?: 'flash' | 'flash-fast' | 'subtle'
  ): void {
    const intro = typeof main !== 'string';
    this.calloutEl.classList.toggle('course-intro', intro);
    if (intro) {
      this.calloutEl.style.setProperty('--swipe-direction', sub === 'MIRROR' ? '-1' : '1');
      this.calloutEl.style.setProperty('--intro-duration', durationMs + 'ms');
      this.calloutMainEl.innerHTML = scopedMark(main.id, main.name, 'race');
    } else this.calloutMainEl.textContent = main;
    this.setCalloutSub(sub);
    this.calloutEl.classList.toggle('countdown', !intro && /^(?:[123]|GO!)$/.test(main));
    this.calloutEl.classList.toggle('flash', tone === 'flash' || tone === 'flash-fast');
    this.calloutEl.classList.toggle('fast', tone === 'flash-fast');
    this.calloutEl.classList.toggle('subtle', tone === 'subtle');
    this.calloutEl.classList.remove('hidden');
    this.calloutEl.style.animation = 'none';
    void this.calloutEl.offsetHeight;
    this.calloutEl.style.animation = '';

    this.calloutSeconds = durationMs / 1000;
  }

  // Count down in race time, so pausing cannot consume the start signal.
  public advanceCallout(dt: number) {
    if (this.calloutSeconds <= 0) return;
    this.calloutSeconds -= dt;
    if (this.calloutSeconds <= 0) this.calloutEl.classList.add('hidden');
  }

  public update(
    player: PlayerCarPhysics,
    timeLeft: number,
    lapTimeSec: number,
    track: SpeedwayTrack,
    aiCars: readonly AICar[]
  ): void {
    // Time Attack and Section Practice have their own timing panels.
    if (aiCars.length) {
      const clampedTime = Math.max(0, timeLeft);
      setReadout(this.timerEl, String(Math.ceil(clampedTime)));
      this.timerEl.classList.toggle('low-time', clampedTime <= 10);
      setReadout(this.lapEl, `${Math.min(player.lap, player.totalLaps)}/${player.totalLaps}`);
      this.lapEl.classList.toggle('final-lap', (track.course.id === 'redrock' || track.coast) && player.lap === player.totalLaps);
      this.lapText = setClock(this.lapTimeEl, formatTime(lapTimeSec), this.lapText);
    }
    const warn = player.wrongWay && !player.reversing && Math.cos(player.travelHeading) < -.35;
    if (this.wrongWay.hidden === warn) this.wrongWay.hidden = !warn;
    setReadout(this.speedEl, String(displaySpeed(player.speed)));
    if (this.gearFlash && (player.neutral || player.gear !== this.flashGearNumber)) {
      this.gearFlash.cancel();
      this.gearGlow?.cancel();
      this.gearFlash = undefined;
    }
    setReadout(this.gearEl, player.reversing ? 'R' : player.neutral ? 'N' : String(player.gear));
    setReadout(this.transModeEl, player.transmission);
    this.needle.style.transform = `rotate(${((player.rpm - .5) * DIAL_SWEEP).toFixed(1)}deg)`;
    const cue = player.shiftCue;
    if (this.shiftLight.dataset.cue !== cue) this.shiftLight.dataset.cue = cue;
    const level = Math.round(player.draftStrength * 20);
    if (level !== this.airflowLevel) {
      this.airflowLevel = level;
      // Add a little contrast over the last 15% of the tow, without restarting the trails.
      const peak = Math.max(0, (level - 17) / 3);
      this.airflow.style.opacity = level ? String(.24 + .028 * level + .19 * peak * peak) : '0';
      this.airflow.classList.toggle('active', level > 0);
    }
    this.updateTraffic(player, aiCars, track.totalLength);
    this.drawMinimap(track, player, aiCars);
  }

  // Rotate the track a quarter turn so the main straight runs to the right.
  private mapX(z: number): number { return this.offsetX - z * this.mapScale; }
  private mapY(x: number): number { return this.offsetY + x * this.mapScale; }

  private mapDirection = 0;
  prepareMinimap(track: SpeedwayTrack): void {
    if (this.mappedGroupId === track.group.id && this.mapDirection === track.direction) return;
    this.mappedGroupId = track.group.id;
    this.mapDirection = track.direction;
    const ridge = (track.course.id === 'redrock' || track.coast || track.harbour);
    this.hudEl.classList.toggle('ridge', ridge);
    this.minimapCanvas.height = ridge ? 332 : 264;
    const w = this.mapBase.width = this.minimapCanvas.width;
    const h = this.mapBase.height = this.minimapCanvas.height;
    const ctx = this.mapBase.getContext('2d')!;
    const { minX, maxX, minZ, maxZ } = track.bounds;
    this.mapScale = Math.min((w - 54) / (maxZ - minZ), (h - 54) / (maxX - minX));
    this.offsetX = (w + (maxZ + minZ) * this.mapScale) / 2;
    this.offsetY = (h - (maxX + minX) * this.mapScale) / 2;

    ctx.beginPath();
    for (const point of track.minimapPoints) ctx.lineTo(this.mapX(point.z), this.mapY(point.x));
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.fillStyle = '#0719403d';
    ctx.fill();
    const outline = (width: number, color: string) => {
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.stroke();
    };
    // At this map scale the two hairpin legs are only 27 pixels apart.
    const paintRoad = () => {
      outline(ridge ? 22 : 36, '#041027');
      outline(ridge ? 17 : 29, '#e2f9ff');
      outline(ridge ? 11 : 20, '#13366f');
    };
    paintRoad();

    const crossing = track.course.overpass;
    if (crossing) {
      ctx.beginPath();
      for(let d=-95;d<=95;d+=5) {
        const {x,z}=track.sampleAt(crossing+d).pos;
        ctx.lineTo(this.mapX(z),this.mapY(x));
      }
      paintRoad();
    }
    const start = track.minimapPoints[0];
    const finishX = Math.round(this.mapX(start.z));
    const finishY = Math.round(this.mapY(start.x));
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 4; j++) {
        ctx.fillStyle = (i + j) % 2 === 0 ? 'white' : '#010d2a';
        ctx.fillRect(finishX + 9 * (i - 1), finishY + 9 * (j - 2), 9, 9);
      }
    }
    if(track.course.checkpoints){
      for(const fraction of track.course.checkpoints){
        const gate=track.sampleAt(fraction*track.totalLength);
        ctx.save();
        ctx.translate(this.mapX(gate.pos.z),this.mapY(gate.pos.x));
        ctx.rotate(Math.atan2(gate.tangent.x,-gate.tangent.z));
        ctx.fillStyle='#041027'; ctx.fillRect(-6,-14,12,28);
        ctx.fillStyle='#13ff96'; ctx.fillRect(-3,-11,6,22);
        ctx.restore();
      }
      return;
    }
    const gate = track.sampleAt(track.checkpointS);
    const checkpoint = gate.pos;
    if (ridge) {
      ctx.save();
      ctx.translate(this.mapX(checkpoint.z), this.mapY(checkpoint.x));
      ctx.rotate(Math.atan2(gate.tangent.x, -gate.tangent.z));
      ctx.fillStyle = '#041027';
      ctx.fillRect(-7, -19, 14, 38);
      ctx.fillStyle = '#13ff96';
      ctx.fillRect(-4, -16, 8, 32);
      ctx.restore();
      return;
    }
    ctx.fillStyle = '#13ff96';
    ctx.fillRect(this.mapX(checkpoint.z) - 5, this.mapY(checkpoint.x) - 16, 10, 32);
  }

  private drawMinimap(track: SpeedwayTrack, player: PlayerCarPhysics, aiCars: readonly AICar[]): void {
    this.prepareMinimap(track);
    const ctx = this.minimapCtx;
    ctx.clearRect(0, 0, this.minimapCanvas.width, this.minimapCanvas.height);
    ctx.drawImage(this.mapBase, 0, 0);
    const ridge = (track.course.id === 'redrock' || track.coast || track.harbour);
    ctx.fillStyle = 'white';
    if (ridge) {
      ctx.strokeStyle = '#041027';
      ctx.lineWidth = 3;
    }
    // Match getPlayerRank across the line, including ties and lapped cars.
    let leader: AICar | undefined;
    let distance = player.totalDistance;
    for (const ai of aiCars) {
      if (ai.totalDistance > distance) {
        distance = ai.totalDistance;
        leader = ai;
      }
      const p = ai.visual.root.position;
      ctx.beginPath();
      ctx.arc(this.mapX(p.z), this.mapY(p.x), 6.5, 0, TAU);
      if (ridge) ctx.stroke();
      ctx.fill();
    }
    if (aiCars.length) {
      const p = leader ? leader.visual.root.position : player.worldPos;
      const x = this.mapX(p.z), y = this.mapY(p.x);
      const h = this.minimapCanvas.height;
      let bx = Math.max(36, Math.min(this.minimapCanvas.width - 36, x));
      // Prefer the side away from the player during a close pass.
      const px = this.mapX(player.worldPos.z), py = this.mapY(player.worldPos.x);
      const below = y < 78 || (y < h - 78 && Math.abs(px - x) < 60 && py < y - 8);
      const by = y + (below ? 51 : -51);
      if (Math.abs(bx - px) < 60 && Math.abs(by - py) < 46) {
        bx = px < this.minimapCanvas.width / 2 ? px + 60 : px - 60;
      }
      ctx.save();
      ctx.strokeStyle = '#031336';
      ctx.lineWidth = 5;
      ctx.fillStyle = '#ffdc22';
      ctx.beginPath();
      ctx.moveTo(x,y);
      ctx.lineTo(bx-12,by);
      ctx.lineTo(bx+12,by);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
      if (leader) {
        ctx.beginPath();
        ctx.arc(x,y,12,0,TAU);
        ctx.stroke();
        ctx.fill();
      }
      ctx.fillRect(bx-32,by-20,64,40);
      ctx.strokeRect(bx-32,by-20,64,40);
      ctx.fillStyle = '#031336';
      ctx.font = '900 34px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if(this.lanMarkers){
        // A crown denotes the leader. P1–P8 are fixed LAN player IDs.
        ctx.beginPath();ctx.moveTo(bx-18,by+11);ctx.lineTo(bx-22,by-10);
        ctx.lineTo(bx-10,by-2);ctx.lineTo(bx,by-14);ctx.lineTo(bx+10,by-2);
        ctx.lineTo(bx+22,by-10);ctx.lineTo(bx+18,by+11);ctx.fill();
      }else ctx.fillText('P1',bx,by+2);
      ctx.restore();
      this.lanMarkers?.drawMap(ctx,this.mapScale,this.offsetX,this.offsetY,px,py,bx,by);
    }
    if (ridge) {
      // Project the car's local -Z axis onto the same (-z, x) plane as the map.
      const {x,y,z,w} = player.worldQuat;
      ctx.save();
      ctx.translate(this.mapX(player.worldPos.z), this.mapY(player.worldPos.x));
      ctx.rotate(Math.atan2(-2*(x*z+w*y), 1-2*(x*x+y*y)));
      ctx.beginPath();
      ctx.moveTo(19,0);
      ctx.lineTo(-13,13);
      ctx.lineTo(-8,0);
      ctx.lineTo(-13,-13);
      ctx.closePath();
      ctx.lineJoin = 'round';
      ctx.lineWidth = 11;
      ctx.stroke();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#fff100';
      ctx.stroke();
      ctx.fillStyle = this.lanMarkers?.localColor ?? '#ff211b';
      ctx.fill();
      ctx.restore();
      return;
    }
    ctx.beginPath();
    ctx.arc(this.mapX(player.worldPos.z), this.mapY(player.worldPos.x), 14, 0, TAU);
    ctx.fillStyle = this.lanMarkers?.localColor ?? '#ff211b';
    ctx.fill();
    ctx.strokeStyle = '#fff100';
    ctx.lineWidth = 7;
    ctx.stroke();
  }
}

export function formatTime(sec: number): string {
  // Keep truncation between hundredths, allowing for binary rounding at exact boundaries.
  const hundredths = Math.floor(sec * 100 + 1e-7);
  const m = Math.floor(hundredths / 6000);
  const s = Math.floor(hundredths / 100) % 60;
  const cs = hundredths % 100;
  return `${m}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function formatDelta(deltaSec: number): string {
  const magnitude = Math.abs(deltaSec).toFixed(2);
  if (magnitude === '0.00') return '0.00s';
  return `${deltaSec < 0 ? '-' : '+'}${magnitude}s`;
}

export function formatOrdinal(rank: number): string {
  const mod100 = rank % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${rank}TH PLACE`;
  switch (rank % 10) {
    case 1: return `${rank}ST PLACE`;
    case 2: return `${rank}ND PLACE`;
    case 3: return `${rank}RD PLACE`;
    default: return `${rank}TH PLACE`;
  }
}
