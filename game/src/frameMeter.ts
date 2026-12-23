import type {WebGLRenderer} from 'three';

// Opt-in only. Measure requestAnimationFrame intervals, including missed
// refreshes. Renderer counters cover both the shadow map and the colour pass.
export class FrameMeter {
  private readonly panel=document.createElement('div');
  private times:number[]=[];
  private last=0;
  private duration=0;
  private calls=0;
  private triangles=0;
  constructor(private renderer:WebGLRenderer){
    this.panel.style.cssText='position:fixed;z-index:9999;left:50%;bottom:calc(5px + env(safe-area-inset-bottom));transform:translateX(-50%);pointer-events:none;white-space:pre;text-align:center;background:#051932dd;color:#f4ffff;border-top:2px solid #54e4e8;padding:4px 9px;font:bold clamp(10px,1.1vw,14px)/1.35 monospace';
    this.panel.textContent='Measuring frames…';
    document.body.appendChild(this.panel);
  }
  stop(){this.panel.remove()}
  sample(now:number){
    const dt=this.last?now-this.last:0,info=this.renderer.info.render;
    this.last=now;
    if(dt<=0||document.hidden)return;
    this.times.push(dt);
    this.duration+=dt;
    this.calls+=info.calls;
    this.triangles+=info.triangles;
    if(this.duration<1000)return;
    const n=this.times.length;
    const fps=n*1000/this.duration;
    const p95=this.times.sort((a,b)=>a-b)[Math.ceil(.95*n)-1];
    const {width,height}=this.renderer.domElement;
    this.panel.textContent=`${fps.toFixed(1)} FPS   P95 ${p95.toFixed(1)} ms   ${width}×${height}\n${Math.round(this.calls/n)} draws   ${Math.round(this.triangles/n/1000)}k triangles`;
    this.times.length=this.calls=this.triangles=this.duration=0;
  }
  reset(){this.last=this.times.length=this.calls=this.triangles=this.duration=0}
}
