// Request once per visible stretch of gameplay. Respect OS denials and
// revocations instead of retrying every frame on battery saver.
export class RaceScreen {
  private active = false;
  private lock?: WakeLockSentinel;
  private generation = 0;

  update(active: boolean) {
    if (active === this.active) return;
    this.active = active;
    const generation = ++this.generation;
    if (!active) {
      void this.lock?.release().catch(() => {});
      this.lock = undefined;
    } else if (navigator.wakeLock) {
      void this.acquire(generation);
    }
  }

  private async acquire(generation: number) {
    try {
      const lock = await navigator.wakeLock.request('screen');
      // A pause, tab switch or restart may have happened during the request.
      if (generation !== this.generation) {
        await lock.release();
        return;
      }
      this.lock = lock;
      lock.addEventListener('release', () => {
        if (this.lock === lock) this.lock = undefined;
      }, {once: true});
    } catch {
      // Embedded pages and power-saving policies may deny the request.
    }
  }
}
