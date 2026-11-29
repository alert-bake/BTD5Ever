export const GAME_TIMING = Object.freeze({ simulationHz: 30, renderHz: 60, maxCatchUpTicks: 5 });

/**
 * Timer-driven fixed-step scheduler.
 * Simulation and rendering have separate rates; neither uses requestAnimationFrame.
 */
export class GameScheduler {
  constructor({ simulationHz = 30, renderHz = 60, maxCatchUpTicks = 5, onTick, onFrame }) {
    if (!(simulationHz > 0) || !(renderHz > 0)) throw new RangeError("Scheduler rates must be positive");
    this.step = 1 / simulationHz;
    this.frameMs = 1000 / renderHz;
    this.maxCatchUpTicks = maxCatchUpTicks;
    this.onTick = onTick;
    this.onFrame = onFrame;
    this.timer = null;
    this.running = false;
    this.lastTime = 0;
    this.nextFrameAt = 0;
    this.accumulator = 0;
    this.handleVisibility = this.handleVisibility.bind(this);
  }

  start() {
    if (this.running) return;
    this.running = true;
    document.addEventListener("visibilitychange", this.handleVisibility);
    this.resetClock();
    this.pump();
  }

  stop() {
    this.running = false;
    clearTimeout(this.timer);
    this.timer = null;
    document.removeEventListener("visibilitychange", this.handleVisibility);
  }

  resetClock() {
    const now = performance.now();
    this.lastTime = now;
    this.nextFrameAt = now + this.frameMs;
    this.accumulator = 0;
  }

  handleVisibility() {
    clearTimeout(this.timer);
    this.timer = null;
    if (!this.running) return;
    if (document.hidden) return;
    this.resetClock();
    this.pump();
  }

  pump() {
    if (!this.running || document.hidden) return;

    const now = performance.now();
    const elapsed = Math.min((now - this.lastTime) / 1000, 0.25);
    this.lastTime = now;
    this.accumulator += elapsed;

    let ticks = 0;
    while (this.accumulator >= this.step && ticks < this.maxCatchUpTicks) {
      this.onTick(this.step);
      this.accumulator -= this.step;
      ticks++;
    }

    // Drop excess whole ticks after a severe stall; never enter a spiral of death.
    if (this.accumulator >= this.step) this.accumulator %= this.step;

    this.onFrame(this.accumulator / this.step, elapsed);

    this.nextFrameAt += this.frameMs;
    const afterFrame = performance.now();
    if (afterFrame - this.nextFrameAt > this.frameMs * 2) {
      this.nextFrameAt = afterFrame + this.frameMs;
    }
    this.timer = setTimeout(() => this.pump(), Math.max(0, this.nextFrameAt - afterFrame));
  }
}
