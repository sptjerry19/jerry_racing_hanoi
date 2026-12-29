import { describe, expect, it, vi } from 'vitest';
import { type Job, Jobs } from '../src/core/Jobs';
import { FrameWatch, pickQuality, type Quality } from '../src/core/Quality';

describe('picture quality', () => {
  it('takes the best setting that fits the time of a frame', () => {
    const times = (high: number, medium: number) => (q: Quality) => ({ high, medium, low: 99 })[q];
    expect(pickQuality(times(6, 4), 10)).toBe('high'); expect(pickQuality(times(16, 9), 10)).toBe('medium'); expect(pickQuality(times(40, 25), 10)).toBe('low');
  });
  it('notices lasting slowness, not a single hitch', () => {
    const run = (ms: (i: number) => number) => { const w = new FrameWatch(21, 5); for (let i = 0; i < 1200; i++) if (w.add(ms(i))) return true; return false; };
    expect(run(() => 16.7)).toBe(false); expect(run(i => i % 40 ? 16.7 : 120)).toBe(false); expect(run(() => 33)).toBe(true); expect(run(i => i % 2 ? 16.7 : 33)).toBe(true);
  });
});

describe('work spread over frames', () => {
  const clocked = () => { let now = 0; return { jobs: new Jobs(() => now), *piece(n: number, ms: number, log: string[], name: string): Job { for (let i = 0; i < n; i++) { now += ms; log.push(`${name}${i}`); yield; } } }; };
  it('stops when the time is used up and goes on in the next frame', () => {
    const { jobs, piece } = clocked(), log: string[] = [];
    jobs.add(piece(5, 2, log, 'a')); jobs.add(piece(1, 2, log, 'b'));
    jobs.run(3.5); expect(log).toEqual(['a0', 'a1']);
    jobs.run(3.5); jobs.run(100); expect(log.at(-1)).toBe('b0'); expect(jobs.idle).toBe(true); expect(jobs.worst).toBe(2);
  });
  it('lets urgent work go first and survives work that fails', () => {
    const { jobs, piece } = clocked(), log: string[] = [], quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    jobs.add(piece(1, 1, log, 'a')); jobs.add((function* (): Job { throw new Error('broken'); })(), true); jobs.add(piece(1, 1, log, 'c'), true);
    jobs.run(100);
    expect(log).toEqual(['c0', 'a0']); expect(quiet).toHaveBeenCalledOnce(); quiet.mockRestore();
  });
});
