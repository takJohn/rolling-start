// Waveform-similarity overlap-add. Advance the song clock faster, but always
// copy samples at their original rate. Both channels use the same splice.
export const LAP_TEMPO=2**(1/12);
const ramp=.85;
export function lapExtraTime(t:number){
  return t<=0?0:(LAP_TEMPO-1)*(t<ramp?t*t/(2*ramp):t-ramp/2);
}

export class LapStretch {
  private hop:number;
  private overlap:number;
  private radius:number;
  private windows:Float32Array<ArrayBuffer>[];
  private tails:Float32Array[];
  private fade:Float32Array;
  private frames=0;
  readonly length:number;
  constructor(private song:AudioBuffer,private start:number){
    const rate=song.sampleRate;
    this.hop=Math.round(.032*rate);
    this.length=this.hop*3;
    this.overlap=Math.round(.016*rate);
    this.radius=Math.round(.007*rate);
    this.fade=Float32Array.from({length:this.overlap},(_,i)=>.5-.5*Math.cos(Math.PI*i/this.overlap));
    this.windows=Array.from({length:song.numberOfChannels},()=>new Float32Array(this.hop+this.overlap+2*this.radius));
    this.tails=this.windows.map(()=>new Float32Array(this.overlap));
  }
  private match(){
    const a=this.tails[0],b=this.tails[1]??a;
    const x=this.windows[0],y=this.windows[1]??x;
    let best=this.radius,minimum=Infinity;
    // Search coarsely, then refine to a single sample. Penalise timing drift
    // so a sustained note cannot pull the song away from its beat.
    const scan=(lo:number,hi:number,step:number,stride:number)=>{
      for(let j=lo;j<=hi;j+=step){
        let error=0,energy=1e-8;
        for(let i=0;i<a.length;i+=stride){
          const l=x[j+i],r=y[j+i],dl=l-a[i],dr=r-b[i];
          error+=dl*dl+dr*dr;
          energy+=l*l+r*r+a[i]*a[i]+b[i]*b[i];
        }
        const score=error/energy+.04*((j-this.radius)/this.radius)**2;
        if(score<minimum){minimum=score;best=j}
      }
    };
    scan(0,2*this.radius,4,8);
    minimum=Infinity;
    scan(Math.max(0,best-4),Math.min(2*this.radius,best+4),1,2);
    return best;
  }
  render(out:AudioBuffer){
    const rate=this.song.sampleRate,n=this.song.length;
    for(let pos=0;pos<this.length;pos+=this.hop){
      const t=this.frames/rate;
      const extra=lapExtraTime(t);
      const target=this.start+this.frames+Math.round(extra*rate);
      const from=((target-this.radius)%n+n)%n;
      for(let c=0;c<this.windows.length;c++){
        const w=this.windows[c];
        this.song.copyFromChannel(w,c,from);
        if(from+w.length>n)this.song.copyFromChannel(w.subarray(n-from),c,0);
      }
      const at=this.frames?this.match():this.radius;
      for(let c=0;c<this.windows.length;c++){
        const w=this.windows[c],tail=this.tails[c],dest=out.getChannelData(c);
        dest.set(w.subarray(at,at+this.hop),pos);
        if(this.frames)for(let i=0;i<this.overlap;i++){
          dest[pos+i]=tail[i]+this.fade[i]*(dest[pos+i]-tail[i]);
        }
        tail.set(w.subarray(at+this.hop,at+this.hop+this.overlap));
      }
      this.frames+=this.hop;
    }
  }
}

// Queue short blocks on the existing race audio clock. Suspension in the
// pause menu freezes the queue too. No second decoded track or per-frame work.
export function stretchLap(ctx:AudioContext,source:AudioBufferSourceNode,level:GainNode,started:number){
  const song=source.buffer!;
  const rate=song.sampleRate;
  const first=Math.ceil((ctx.currentTime+.12)*rate)/rate;
  const stretch=new LapStretch(song,Math.round((first-started)*rate));
  const pending=new Set<AudioBufferSourceNode>();
  let next=first;
  const queue=()=>{
    const block=ctx.createBuffer(song.numberOfChannels,stretch.length,rate);
    stretch.render(block);
    const node=ctx.createBufferSource();
    node.buffer=block;
    node.connect(level);
    node.onended=()=>{
      if(pending.delete(node))queue();
    };
    pending.add(node);
    next=Math.max(next,ctx.currentTime);
    node.start(next);
    next+=block.duration;
  };
  // Spread the initial half-second of lookahead across several frames.
  // Once primed, each completed block schedules its own replacement.
  let timer:number|undefined;
  const prime=()=>{
    queue();
    if(pending.size<5)timer=globalThis.setTimeout(prime,25);
  };
  prime();
  source.stop(first);
  return (when:number)=>{
    globalThis.clearTimeout(timer);
    for(const node of pending){
      node.onended=null;
      node.stop(when);
    }
    pending.clear();
  };
}
