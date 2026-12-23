// Race time drives the cooldowns so a pause never queues up stale commentary.
type Incident = 'wreck' | 'spin' | 'wall';
type Extra = Incident | 'drift' | 'passes' | 'clock';
interface RaceEvents {
  incident?: Incident;
  radioBusy?: boolean;
  drifting?: boolean;
  cleanDrive?: boolean;
  checkpoint?: boolean;
  lap: number;
  totalLaps: number;
  metresToLine: number;
  timeLeft: number; // Before any extension on this tick.
  lapCompleted: boolean;
  leadGap?: number;
  rearGap?:number;
  rearGain?:number;

  draft?: number;
  draftTarget?: number;
  lapLength?: number;
}

export class Commentary {
  private defended=false;
  private push=false;
  private prevSectorDelta=0;
  private nextSectorLap=1;
  private variant=0;
  constructor(private readonly raceNumber=0){}
  private pick(...keys:string[]){return keys[(this.raceNumber+this.variant++)%keys.length]}

  // Keep the event cooldowns independent of which recorded take is played.
  radio(event:string,rank:number,finalLap:boolean,checkpointAhead:boolean,insideOpen:boolean){
    switch(event){
      case 'Into the top ten!':return 'R09';
      case 'Into the top three!':return rank===2?'R12':'R11';
      case 'And you take the lead!':return this.pick('R13','R14');
      case 'Two laps to go!':return this.pick('R33','R34');
      case 'Halfway there! Keep pushing!':return 'R31';
      case 'Halfway home! You lead the field!':return 'R32';
      case 'draft':return insideOpen?'R17':this.towCalls>1?'R18':'R16';
      case 'tuck':return 'R19';
      case 'getDraft':return 'R20';
      case 'wreck':return finalLap?'R27':this.pick('R27','R30');
      case 'spin':return 'R28';
      case 'wall':return this.pick('R26','R29');
      case 'clock':return checkpointAhead?'R36':'R35';
      case 'passes':return this.pick('R06','R07','R08');
      case 'drift':return rank===1?'R15':'R08';
      case 'closing':return rank===1?'R43':this.pick('R39','R42');
      default:return event;
    }
  }
  finishRadio(rank:number,gap:number){
    if(rank===1)return gap<10?'R49':this.pick('R44','R45','R46','R47','R48');
    if(rank===2)return gap<10?'R50':'R51';
    if(rank===3)return 'R52';
    return rank<=10?'R53':rank<=25?'R54':'R55';
  }
  sector(lap:number,delta:number|undefined){
    const change=(delta??0)-this.prevSectorDelta;
    this.prevSectorDelta=delta??0;
    if(delta===undefined||lap<this.nextSectorLap||change>-.15)return '';
    this.nextSectorLap=lap+2;
    return delta<-.2?'R60':change<-.75?'R62':this.pick('R61','R63');
  }
  newLap(){this.prevSectorDelta=0}
  startPosition(rank:number){
    this.rank=this.best=this.pending=rank;
    this.leadCalled=rank===1;
  }
  private rank = 40;
  private best = 40;
  private pending = 40;
  private since = 0;
  private next = 4;
  private nextLead = 4;
  private closing = false;
  private halfway = false;
  private leadCalled = false;
  private towSince?: number;
  private nextTow = 6;
  private towCalls = 0;
  private hintGiven = false;
  private target = -1;
  private targetSince = 0;
  private lastContact = -60;
  private extras = new Set<Extra>();
  private nextExtra = 4;
  private nextIncident = 0;
  private incidents = 0;
  private impact?: Incident;
  private impactAt = 0;
  private spinAt?: number;
  private spinCalled=false;
  private slidingSince?: number;
  private passStart = -10;
  private gained = 0;
  private previousTime = Infinity;

  // Track events even while the channel is busy. Only an impact waits briefly
  // for the crash sound, so a later bounce cannot generate a second message.
  private situation(t:number, race:RaceEvents, contact:boolean, gained:number): Extra | undefined {
    const low = this.previousTime > 8 && race.timeLeft <= 8;
    this.previousTime = race.timeLeft;
    const exit = !race.drifting && this.slidingSince !== undefined && t-this.slidingSince >= .85;
    if (race.drifting && race.cleanDrive && !contact) this.slidingSince ??= t;
    else this.slidingSince = undefined;
    if (contact || gained < 0 || t-this.passStart > 3) this.gained = 0;
    if (gained > 0 && !contact) {
      if (!this.gained) this.passStart=t;
      this.gained+=gained;
    }
    const surge=this.gained>=3;
    if(surge)this.gained=0;

    if (race.incident && race.incident!=='spin' && t>=this.nextIncident && this.incidents<2) {
      if (!this.impact) this.impactAt=t;
      if (!this.impact || race.incident==='wreck' || this.impact==='wall') this.impact=race.incident;
    }
    if (this.impact && t-this.impactAt>=.32) {
      const incident=this.impact;
      this.impact=undefined;
      this.nextIncident=t+3;
      return incident;
    }
    if (low && !race.checkpoint) return 'clock';
    if (!race.cleanDrive || t-this.lastContact<1 || this.impact) return;
    if (exit) return 'drift';
    if (surge) return 'passes';
  }

  private say(t: number, line: string) {
    this.next = t + 5;
    this.nextLead = t + 3.5;
    return line;
  }

  private lapLine(lap: number, total: number, rank: number) {
    if (lap === total) return 'Final lap!';
    if (lap === total - 1) return 'Two laps to go!';
    if (lap === total / 2 + 1) return rank === 1 ? 'Halfway home! You lead the field!' : 'Halfway there! Keep pushing!';
    return '';
  }

  lap(lap: number, total: number, t: number, rank: number) {
    const line = this.lapLine(lap, total, rank);
    if (!line) return '';
    return this.say(t, line);
  }

  finish(timedOut: boolean, rank: number,gap=Infinity) {
    if (timedOut) return 'Time’s up!';
    if (rank === 1) return 'victory';
    return this.finishRadio(rank,gap);
  }

  update(t: number, rank: number, contact: boolean, race?: RaceEvents) {
    if (contact) this.lastContact = t;
    // Only offer encouragement in a sustained tow. A continuous tow is
    // one opportunity, regardless of how long the player stays tucked in.
    const draft = race?.draft ?? 0;
    const target = race?.cleanDrive && !race.drifting && !contact && !draft && rank > 1
      ? race.draftTarget ?? -1 : -1;
    if (target !== this.target) {
      this.target = target;
      this.targetSince = t;
    }
    if (draft < .28 || contact) this.towSince = undefined;
    else if (draft >= .5) this.towSince ??= t;

    // Only credit a position after it sticks. Track it even during quiet periods
    // so a missed pass never gets announced several seconds down the road.
    if (rank !== this.pending) {
      this.pending = rank;
      this.since = t;
    }
    const best = this.best;
    const changed = rank !== this.rank && t - this.since >= .4;
    // A spin has a single onset. Keep it through checkpoint cooldowns and
    // busy radio frames, independently of optional chatter and prior wall hits.
    if(race?.incident==='spin' && !this.spinCalled){
      this.spinAt=t;
      this.impact=undefined;
      this.nextIncident=t+3;
    }
    const extra = race && this.extras.size < 4 ? this.situation(t,race,contact,changed ? this.rank-rank : 0) : undefined;
    if (changed) {
      this.rank = rank;
      this.best = Math.min(best, rank);
    }

    if (race) {
      const {lap, totalLaps, metresToLine, lapCompleted} = race;
      if (lap > totalLaps) return '';
      if (lapCompleted) {
        const line = this.lap(lap, totalLaps, t, rank);
        if (line) return line;
      }
      if (race.checkpoint && !lapCompleted) return this.say(t, 'Checkpoint!');
      if(this.spinAt!==undefined){
        const age=t-this.spinAt;
        if(age>3)this.spinAt=undefined;
        else if(age>=.32 && !race.radioBusy && race.timeLeft>1 &&
                (lap<totalLaps || metresToLine>120)){
          this.spinAt=undefined;
          this.spinCalled=true;
          this.extras.add('spin');
          this.nextExtra=t+15;
          this.nextIncident=t+30;
          this.incidents++;
          return this.say(t,'spin');
        }else return '';
      }
      // Wait for an imminent lap call so it cannot cut off the takeover.
      if (metresToLine < 210 && lap < totalLaps && this.lapLine(lap + 1, totalLaps, rank)) return '';
    }

    // Wait out other calls without expiring the first lead announcement.
    // Require both confirmed and live first place, and call it once per race.
    if (!this.leadCalled && this.rank === 1 && rank === 1 && t >= this.nextLead) {
      this.leadCalled = true;
      return this.say(t, 'And you take the lead!');
    }

    if (race) {
      const {lap, totalLaps, metresToLine, timeLeft, lapCompleted} = race;
      // A single-lap race has no intermediate stripe to cue the booth.
      if (totalLaps===1 && race.lapLength && !this.halfway &&
          metresToLine<=race.lapLength*.5 && metresToLine>race.lapLength*.46 &&
          t>=this.next && timeLeft>4) {
        this.halfway=true;
        return this.say(t,rank===1?'Halfway home! You lead the field!':'Halfway there! Keep pushing!');
      }
      // Only build suspense when the leaders really are nose to tail.
      if (!this.closing && lap === totalLaps && rank <= 2 && (race.leadGap ?? Infinity) < 10 &&
          metresToLine < 335 && metresToLine > 260 && t >= this.next && timeLeft > 4) {
        this.closing = true;
        return this.say(t, 'closing');
      }
      // Leave room for the flag or a lap announcement, even at drafting speed.
      if (metresToLine < 350 && (lap === totalLaps || this.lapLine(lap + 1, totalLaps, rank))) return '';
      if (timeLeft <= 3.5 && !lapCompleted) return '';
    }

    if (t < this.next) return '';
    if (t-this.lastContact >= 1 && changed && rank < best && rank > 1 && rank <= 3 && best > 3) return this.say(t, 'Into the top three!');
    if (t-this.lastContact >= 1 && changed && rank > 1 && rank < best && rank <= 10 && best > 10) return this.say(t, 'Into the top ten!');
    if (race && changed && rank===5 && best>5 && t-this.lastContact>=1)return this.say(t,'R10');
    if (race && changed && rank===2 && best===3 && t-this.lastContact>=1)return this.say(t,'R12');
    if (t < this.nextExtra || race?.checkpoint || race?.lapCompleted) return '';
    if (extra && !this.extras.has(extra)) {
      this.extras.add(extra);
      this.nextExtra=t+15;
      if (extra==='wall' || extra==='wreck') {
        this.incidents++;
        this.nextIncident=t+30;
      }
      return extra;
    }
    if (t-this.lastContact<1)return '';
    if(race?.cleanDrive && !race.drifting && race.timeLeft>6){
      if(!this.defended && (race.rearGap??Infinity)<12 && t>14){
        this.defended=true;
        this.nextExtra=t+15;
        return this.say(t,(race.rearGain??0)>3?'R23':this.pick('R21','R22','R24'));
      }
      if(!this.push && race.lap===race.totalLaps && race.metresToLine<950 && race.metresToLine>700){
        this.push=true;
        this.nextExtra=t+15;
        return this.say(t,rank===1?'R37':rank===2?'R40':this.pick('R38','R41'));
      }
      if(rank===1 && !this.defended && (race.rearGap??0)>30 && (race.rearGain??0)<-3 && t>20){
        this.defended=true;
        this.nextExtra=t+15;
        return this.say(t,'R25');
      }
    }
    if(rank===1)return '';
    if (this.towSince !== undefined && t - this.towSince >= .55 && draft >= .45 &&
        t >= this.nextTow && this.towCalls < 2 && !race?.lapCompleted) {
      this.towSince = Infinity;
      this.towCalls++;
      this.nextTow = t + 45;
      this.nextExtra = t + 15;
      // Leave milestone and lead cooldowns untouched.
      return 'draft';
    }
    if (!this.hintGiven && !this.towCalls && target >= 0 && t >= 6 &&
        t - this.targetSince >= .25 && race && race.timeLeft > 8) {
      this.hintGiven = true;
      // Leave room for a successful tow to be acknowledged immediately afterwards.
      this.next = t + 2.4;
      return Math.random() < .5 ? 'tuck' : 'getDraft';
    }
    return '';
  }
}
