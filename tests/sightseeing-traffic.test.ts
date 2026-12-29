import { describe, expect, it } from 'vitest';
import { all, summary } from './sight-runs';

describe('sightseeing in traffic', () => {
  // SIGHT=full runs every start in both amounts, otherwise each start in one of the two.
  it('looks before it moves over: no wall, and hardly anybody touched', () => {
    const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env;
    const list = all(!env?.SIGHT), wrong = list.filter(o => o.wall || o.hit);
    console.log('FEEL sightseeing', summary(list), wrong.map(o => `${o.amount} ${o.start.name} d=${o.start.d}: ${o.wall ?? o.hit}`).join(' | '));
    expect(list.filter(o => o.wall).map(o => o.start.name)).toEqual([]);
    // Left over: setting off between the lanes in the middle of the traffic that turns round, and merging after the turn at an end.
    expect(wrong.length).toBeLessThanOrEqual(list.length * 0.03);
    // It still gets on: ramps are taken and nobody waits for ever.
    expect(list.reduce((n, o) => n + o.ramps, 0)).toBeGreaterThan(list.length * 0.25);
    expect(list.filter(o => o.stood > 45).map(o => o.start.name)).toEqual([]);
  }, 900000);
});
