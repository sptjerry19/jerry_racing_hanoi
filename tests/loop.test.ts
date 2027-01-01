import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameLoop } from '../src/core/GameLoop';

/** A loop on a clock and a screen that the test moves by hand. */
const setup = () => {
  let now = 1000, frame: ((t: number) => void) | null = null, simulated = 0; const drawn: boolean[] = [];
  vi.stubGlobal('performance', { now: () => now });
  vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => { frame = f; return 1; });
  vi.stubGlobal('cancelAnimationFrame', () => { frame = null; });
  const loop = new GameLoop({ fixedDt: () => 1 / 120, maxFrameDt: () => 0.1, step: dt => { simulated += dt; }, render: (_a, dt, seen) => { expect(dt).toBeGreaterThanOrEqual(0); drawn.push(seen); } });
  loop.start();
  return { loop, drawn, simulated: () => simulated, pass: (ms: number) => { now += ms; }, screen: (late = 0) => { const f = frame; frame = null; f?.(now - late); } };
};
afterEach(() => vi.unstubAllGlobals());

describe('game loop', () => {
  it('goes on by the heartbeat while the browser draws no frames, in real time and without drawing', () => {
    const { loop, drawn, simulated, pass } = setup();
    for (let t = 0; t < 10000; t += 40) { pass(40); loop.beat(); }
    expect(simulated()).toBeGreaterThan(9.7); expect(simulated()).toBeLessThan(10.1);
    expect(drawn.length).toBeGreaterThan(50); expect(drawn.every(seen => !seen)).toBe(true);
  });
  it('leaves the frames to the screen while it draws them, and counts no time twice', () => {
    const { loop, drawn, simulated, pass, screen } = setup();
    for (let i = 0; i < 300; i++) { pass(8); loop.beat(); pass(8); screen(3); }
    expect(drawn.every(seen => seen)).toBe(true);
    expect(simulated()).toBeGreaterThan(4.7); expect(simulated()).toBeLessThan(4.85);
  });
  it('stands still when it is stopped', () => {
    const { loop, simulated, pass } = setup();
    loop.stop(); pass(500); loop.beat();
    expect(simulated()).toBe(0);
  });
});
