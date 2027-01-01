export interface GameLoopOptions {
  fixedDt: () => number;
  maxFrameDt: () => number;
  step: (dt: number) => void;
  /** `seen` is false for a frame that nobody will see: the browser has stopped drawing the page. */
  render: (alpha: number, frameDt: number, seen: boolean) => void;
  /** Read input devices that send no events. Runs on every display refresh, also on those that `maxFps` skips. */
  poll?: (now: number) => void;
  /** Cap on rendered frames per second. Skipped time is simulated with the next frame. */
  maxFps?: () => number;
}

/** Decide which display refreshes to render so the average stays at or below fps. */
export class FrameLimiter {
  private next = -Infinity;
  /** True when a frame is due at this display timestamp (ms). */
  due(now: number, fps: number): boolean {
    if (now < this.next - JITTER_MS) return false;
    // Re-anchor on a hit, so a 60 Hz screen that runs a hair fast never drops a frame.
    this.next = (Math.abs(now - this.next) <= JITTER_MS || now - this.next > 1000 / fps ? now : this.next) + 1000 / fps;
    return true;
  }
}
/** Display timestamps wander around the refresh interval by up to this much. */
const JITTER_MS = 2;

/** Milliseconds without a frame of the screen after which the heartbeat takes over. */
const SILENCE_MS = 60;

/** Fixed-timestep accumulator; physics is independent of render framerate. */
export class GameLoop {
  alpha = 0;
  /** Nhân với frameDt thực: hit-stop và chậm hình cuối pha bóng. */
  timeScale = 1;
  private acc = 0;
  private raf = 0;
  private last = 0;
  /** When the screen last asked for a frame. */
  private shown = 0;
  private running = false;
  private readonly limiter = new FrameLimiter();
  constructor(private o: GameLoopOptions) {}

  /** Advance by a real frame time (seconds). Returns the number of fixed steps run. */
  advance(frameDt: number): number {
    const dt = this.o.fixedDt();
    this.acc += Math.min(Math.max(frameDt, 0), this.o.maxFrameDt()) * this.timeScale;
    let n = 0;
    while (this.acc >= dt - 1e-9) {
      this.o.step(dt);
      this.acc -= dt;
      n++;
    }
    if (this.acc < 0) this.acc = 0;
    this.alpha = this.acc / dt;
    return n;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = this.shown = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(tick); this.shown = performance.now();
      this.o.poll?.(now);
      if (this.o.maxFps && !this.limiter.due(now, this.o.maxFps())) return;
      this.frame(now, true);
    };
    this.raf = requestAnimationFrame(tick);
  }

  /** Call again and again while the player is elsewhere: runs a frame when the browser has stopped asking for them. */
  beat(): void {
    const now = performance.now();
    if (this.running && now - this.shown > SILENCE_MS) this.frame(now, false);
  }

  private frame(now: number, seen: boolean): void {
    // The time stamp of a frame of the screen may lie a little before the last beat.
    const frameDt = Math.max(0, now - this.last) / 1000;
    this.last = Math.max(this.last, now);
    this.advance(frameDt);
    this.o.render(this.alpha, frameDt, seen);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }
}
