import view from '../config/view.json';

export interface LoadStats { requests: number; bytes: number; errors: number; /** Reasons of the last failures. */ failures: string[]; /** Seconds from asking to having, one per file. */ delays: number[] }
type Fetch = (url: string, options: { signal: AbortSignal }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;
interface Entry { tries: number; asked: number; /** Do not ask again before this time, ms. */ after: number; stop: AbortController | null; limit: number }

/** Seconds to wait after failure number `tries` (1 is the first). */
export const pauseAfter = (tries: number): number => view.load.retry[Math.min(tries, view.load.retry.length) - 1];

/**
 * Fetches files in order of urgency, a few at a time. A failed or silent one is asked for again after a pause,
 * as long as somebody wants it. Driven by `update`, so nothing runs by itself.
 */
export class Loader {
  readonly stats: LoadStats = { requests: 0, bytes: 0, errors: 0, failures: [], delays: [] };
  private readonly entries = new Map<string, Entry>();
  constructor(private readonly root: string, private readonly version: () => string, private readonly got: (file: string, data: unknown) => void, private readonly fetcher: Fetch = (url, o) => fetch(url, o)) {}

  /** Files wanted now, the most urgent first. Whatever is not listed any more is given up. */
  update(files: string[], now: number): void {
    const keep = new Set(files);
    for (const [file, e] of this.entries) {
      if (e.stop && now > e.limit) this.fail(file, e, now, 'no answer');
      if (!keep.has(file)) { e.stop?.abort(); this.entries.delete(file); }
    }
    let running = 0;
    for (const e of this.entries.values()) if (e.stop) running++;
    for (const file of files) {
      let e = this.entries.get(file);
      if (!e) this.entries.set(file, e = { tries: 0, asked: now, after: 0, stop: null, limit: 0 });
      if (e.stop || now < e.after || running >= view.load.parallel) continue;
      running++; this.ask(file, e, now);
    }
  }

  private ask(file: string, e: Entry, now: number): void {
    const stop = e.stop = new AbortController();
    e.limit = now + view.load.timeout * 1000;
    this.stats.requests++;
    const current = () => this.entries.get(file) === e && e.stop === stop;
    this.fetcher(`${this.root}${file}?v=${this.version()}`, { signal: stop.signal }).then(answer => {
      if (!answer.ok) throw new Error(String(answer.status));
      return answer.json();
    }).then(data => {
      if (!current()) return;
      this.entries.delete(file);
      this.stats.delays.push((this.clock() - e.asked) / 1000);
      this.got(file, data);
    }).catch(error => { if (current()) this.fail(file, e, this.clock(), String(error)); });
  }
  private fail(file: string, e: Entry, now: number, why: string): void {
    e.stop?.abort(); e.stop = null; e.tries++; e.after = now + pauseAfter(e.tries) * 1000;
    this.stats.errors++; this.stats.failures = [...this.stats.failures.slice(-4), `${file}: ${why}`];
    console.info(`map: ${file} failed (${why}), attempt ${e.tries}`);
  }
  /** Same clock as the `now` given to `update`. */
  clock: () => number = () => performance.now();
}
