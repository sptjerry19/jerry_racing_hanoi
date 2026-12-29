/** Work cut into short pieces: each `yield` is a place where a frame may be drawn. */
export type Job = Generator<void, void, void>;

/** Runs long work a few milliseconds per frame, the urgent first, then in the order it came. */
export class Jobs {
  /** Longest single piece so far, ms. */
  worst = 0;
  private readonly urgent: Job[] = [];
  private readonly later: Job[] = [];
  constructor(private readonly now: () => number = () => performance.now()) {}

  get idle(): boolean { return !this.urgent.length && !this.later.length; }
  /** `urgent`: before everything that is not. */
  add(job: Job, urgent = false): void { (urgent ? this.urgent : this.later).push(job); }

  /** Work for about `ms`; always does at least one piece. A job that throws is dropped and reported, the others go on. */
  run(ms: number): void {
    const until = this.now() + ms;
    while (!this.idle) {
      const queue = this.urgent.length ? this.urgent : this.later, job = queue[0], from = this.now();
      let done: boolean | undefined = true;
      try { done = job.next().done; } catch (e) { console.error(e); }
      if (done) queue.splice(queue.indexOf(job), 1);
      const at = this.now();
      this.worst = Math.max(this.worst, at - from);
      if (at >= until) return;
    }
  }
}
