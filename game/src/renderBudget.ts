// Keep HUD at CSS resolution. Adjust only the 3D buffer after sustained misses.
// At 60 Hz a missed refresh costs ~33 ms. Higher-refresh displays can also
// alternate short and long frames, so use the whole window as well.
export class RenderBudget {
  private samples = 0;
  private time = 0;
  private misses = 0;
  private stable = 0;
  private scale = 1;
  private ceiling = 1;
  resize(w:number, h:number, dpr:number, touch=false) {
    // Keep phone sharpness, cap high-DPI tablets at a 1080p workload.
    const pixels=touch ? 1920*1080 : 2560*1440;
    this.ceiling = Math.min(dpr, 2, Math.sqrt(pixels/(w*h)));
    this.samples = this.misses = this.time = this.stable = 0;
    return this.ceiling*this.scale;
  }
  sample(dt:number) {
    if (dt <= 0 || dt >= .1) return;
    this.time += dt;
    this.samples++;
    if (dt > .021) this.misses++;
    if (this.time < 1.5) return;
    const mean = this.time/this.samples;
    const slow = mean > .0178 || (mean > .0169 && this.misses > .04*this.samples);
    this.stable = !slow && mean < .017 && this.misses <= 1 ? this.stable+1 : 0;
    this.time = this.samples = this.misses = 0;
    const next = slow ? Math.max(.55,this.scale-.12) :
      this.stable >= 6 ? Math.min(1,this.scale+.06) : this.scale;
    if (next === this.scale) return;
    this.stable = 0;
    this.scale = next;
    return next*this.ceiling;
  }
}
