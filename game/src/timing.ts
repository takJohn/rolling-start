import {storageCourse} from './courseStorage';
import { formatTime } from './hud';
import type { TransmissionMode } from './physics';

// Keep checkpoint splits for the saved race record and show only whole laps.
export class RaceTiming {
  private readonly session = new Map<string, number[]>();
  private key = '';
  private readonly lapsByCourse = new Map<string, number>();
  private previousLap = Infinity;
  private readonly lapRecord = document.createElement('div');
  private best: number[] = [];
  private splits: number[] = [];
  private readonly board = document.getElementById('lap-board')!;
  private readonly results = document.getElementById('lap-results')!;
  private readonly record = document.createElement('div');
  private rows: HTMLLIElement[] = [];
  private completed = 0;
  get completedLaps() { return this.completed; }
  private fastest = -1;
  bestLap = Infinity;

  constructor(private readonly saveRecords = true,private warnSave?:(record:string)=>void) {
    this.record.className = 'stat-row';
    this.lapRecord.className = 'stat-row';
    document.querySelector('.finish-stats')!.append(this.record, this.lapRecord);
  }

  savedTime(mode:TransmissionMode,laps:number,mirror:boolean,course:string,gates=1){
    const key=['rollingstart',storageCourse(course),laps+'laps','v1',mode].join('.')+(mirror?'.mirror':'');
    const session=this.session.get(key)?.at(-1)??Infinity;
    try{
      const times=JSON.parse(localStorage.getItem(key)??'null');
      if(Array.isArray(times)&&times.length===laps*(gates+1)&&
          times.every((n,i)=>Number.isFinite(n)&&n>(times[i-1]??0)))return Math.min(times.at(-1),session);
    }catch{ /* Session only */ }
    return session;
  }
  private stride = 2;
  start(mode: TransmissionMode, laps: number, mirror = false, course = "bluewater", gates = 1) {
    this.stride = gates + 1;
    this.completed = 0;
    this.fastest = -1;
    this.bestLap = Infinity;
    this.results.replaceChildren();
    this.rows = Array.from({length:laps}, (_,i)=>{
      const row = document.createElement('li');
      row.innerHTML = `<b>${i+1}</b><span>–:––.––</span>`;
      return row;
    });
    this.board.replaceChildren(...this.rows);
    this.rows[0].className = 'current';
    // Preserve original local records from before Mirror was introduced.
    this.key = `rollingstart.${storageCourse(course)}.${laps}laps.v1.` + mode + (mirror ? '.mirror' : '');
    this.splits = [];
    this.best = this.session.get(this.key) ?? [];
    try {
      const saved = JSON.parse(localStorage.getItem(this.key) || 'null');
      if (Array.isArray(saved) && saved.length === laps*this.stride &&
          saved.every((v,i) => Number.isFinite(v) && v > (saved[i-1] || 0)) &&
          (!this.best.length || saved.at(-1)<this.best.at(-1)!)) this.best = saved;
    } catch { /* Storage may be disabled for offline games. */ }
    this.previousLap = this.lapsByCourse.get(this.key) ?? Infinity;
    try {
      const lap = Number(localStorage.getItem(this.key + '.lap'));
      if (lap > 0 && Number.isFinite(lap)) this.previousLap = Math.min(lap, this.previousLap);
    } catch { /* Session only */ }
    // A saved race contains cumulative checkpoint and finish splits.
    for (let i=this.stride-1; i<this.best.length; i+=this.stride)
      this.previousLap = Math.min(this.previousLap, this.best[i] - (this.best[i-this.stride] ?? 0));
    if (Number.isFinite(this.previousLap)) this.lapsByCourse.set(this.key, this.previousLap);
  }

  private saveLap(seconds: number) {
    if (!(seconds > 0 && Number.isFinite(seconds))) return;
    this.lapsByCourse.set(this.key, seconds);
    try {
      if (this.saveRecords) localStorage.setItem(this.key + '.lap', String(seconds));
    } catch { this.warnSave?.('Lap record') }
  }

  live(seconds: number) {
    const cell = this.rows[this.completed]?.lastElementChild;
    if (!cell) return;
    const time = formatTime(seconds);
    if (cell.textContent !== time) cell.textContent = time;
  }

  split(time: number, lapTime?: number): number | null {
    const idx = this.splits.length;
    const delta = idx < this.best.length ? time - this.best[idx] : null;
    this.splits.push(time);
    if (lapTime === undefined) return delta;
    this.live(lapTime);
    const row = this.rows[this.completed];
    row.className = 'done';
    if (lapTime < this.bestLap) {
      this.rows[this.fastest]?.classList.remove('fastest');
      this.fastest = this.completed;
      this.bestLap = lapTime;
      if (lapTime < this.previousLap) this.saveLap(lapTime);
      row.classList.add('fastest');
    }
    this.rows[++this.completed]?.classList.add('current');
    return delta;
  }

  finish(timeout: boolean, mode: TransmissionMode, boardBest = Infinity) {
    // Only completed laps count.
    this.results.replaceChildren(...this.rows.slice(0,this.completed).map(row=>row.cloneNode(true)));
    // A course revision may reset splits while keeping the local top five.
    // Keep useful splits, but only announce a time that beats both records.
    const previous = Math.min(boardBest, this.best.at(-1) ?? Infinity);
    const total = this.splits.at(-1) ?? Infinity;
    const complete = !timeout && this.splits.length === this.rows.length*this.stride;
    const improved = complete && total < previous;
    if (complete && total < (this.best.at(-1) ?? Infinity)) {
      if (this.previousLap <= this.bestLap) this.saveLap(this.previousLap);
      this.best = this.splits;
      this.session.set(this.key, this.best);
      try { if (this.saveRecords) localStorage.setItem(this.key, JSON.stringify(this.best)); } catch { this.warnSave?.('Race record') }
    }
    const label = document.createElement('span');
    const value = document.createElement('span');
    label.textContent = mode + (improved ? ' • New best!' : ' • Race best');
    value.textContent = improved ? formatTime(total) : Number.isFinite(previous) ? formatTime(previous) : '—';
    this.record.className = improved ? 'stat-row personal-best' : 'stat-row';
    this.record.replaceChildren(label, value);
    const lap = this.lapsByCourse.get(this.key);
    const title = document.createElement('span'), time = document.createElement('span');
    const fasterLap = this.bestLap < this.previousLap - 1e-8;
    this.lapRecord.className = fasterLap ? 'stat-row personal-best' : 'stat-row';
    title.textContent = mode + (fasterLap ? ' • New lap best!' : ' • Lap record');
    time.textContent = lap ? formatTime(lap) : '—';
    this.lapRecord.replaceChildren(title,time);
    return {improved,fasterLap};
  }
}
