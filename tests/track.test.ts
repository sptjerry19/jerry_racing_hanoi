import { describe, expect, it } from 'vitest';
import handling from '../src/config/handling.json';
import { junctions, type Ramp, Track, trackData } from '../src/track/Track';
import { CAR_IDS, CARS } from '../src/vehicle/CarSpec';
import { idleControls, Vehicle } from '../src/vehicle/Vehicle';

const track = new Track(trackData), { from, to } = track.route;
/** The stretch the game had before the road grew. */
const OLD = 6180;

describe('route', () => {
  it('finds the station it made a point from, along the whole road and past its ends', () => {
    for (let s = from - 60; s <= to + 60; s += 13) for (const d of [-34, -12, 0, 6.5, 30]) {
      const p = track.route.toWorld(s, d), q = track.route.project(p.x, p.z, s + 9);
      expect(q.s).toBeCloseTo(s, 4);
      expect(q.d).toBeCloseTo(d, 4);
      expect(track.route.project(p.x, p.z).s).toBeCloseTo(s, 4);
    }
  });
  it('has no jump in place or direction between segments', () => {
    for (let s = from; s < to; s += 1) {
      const a = track.route.frame(s), b = track.route.frame(s + 1);
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeCloseTo(1, 3);
      // The heading turns no faster than the bend there: the sharpest of the map's is about 400 m.
      expect(Math.abs(a.heading - b.heading)).toBeLessThanOrEqual(Math.max(Math.abs(a.curvature), Math.abs(b.curvature)) + 1e-9);
    }
  });
});

const place = (id: typeof CAR_IDS[number], s: number, d: number, dir: number, y: number) => { const car = new Vehicle(CARS[id], track); car.place(s, d, dir, y); return car; };
const middle = (ramp: Ramp) => ramp.side * (trackData.deck.halfWidth + ramp.width / 2);

describe('levels', () => {
  it('keeps a car under the deck on the ground, and a car on the deck up there', () => {
    for (let s = from + 30; s < to - 30; s += 20) {
      if (!track.roadAt(s) || track.deckY(s) < 2 || track.ramps.some(r => Math.abs(s - r.start) < r.length && r.side > 0)) continue;
      expect(track.surface(s, 6, 0, 0.6)).toEqual({ y: 0, level: 'ground' });
      expect(track.surface(s, 6, track.deckY(s), 0.6)).toEqual({ y: track.deckY(s), level: 'deck' });
    }
  });
  it('rises from the ground and comes down again without a step, at 5% at most', () => {
    let y = 0, most = 0;
    for (let s = from; s < to; s += 0.5) {
      const at = track.surface(s, 6, y, 0.6).y;
      expect(Math.abs(at - y)).toBeLessThan(0.025);
      y = at; most = Math.max(most, y);
    }
    expect(most).toBeGreaterThan(8);
  });
  it('joins each ramp to the deck at the top and to the ground at the foot, with no step', () => {
    expect(track.ramps.filter(r => r.start > 0 && r.start < OLD)).toHaveLength(8);
    for (const ramp of track.ramps) {
      let y = track.deckY(ramp.start + ramp.dir * 40);
      for (let u = 41; u <= ramp.length; u += 1) {
        const s = ramp.start + ramp.dir * u, at = track.surface(s, ramp.side * 15.5, y, 0.6);
        expect(Math.abs(at.y - y)).toBeLessThan(0.12);
        y = at.y;
      }
      expect(y).toBeLessThan(0.02);
    }
  });
  it('leaves room for a truck wherever the ground road passes below', () => {
    // Further out the heights are estimates of the map, with low crossings under its flyovers.
    for (const o of trackData.openings.filter(o => o.s0 > 0 && o.s0 < OLD)) for (let s = o.s0; s <= o.s1; s += 1) {
      // The first street passes below the slope: the map says 4 m there.
      expect(track.deckY(s) - trackData.deck.thickness).toBeGreaterThan(s < 300 ? 4 : 4.75);
      for (const ramp of track.ramps) { const u = ramp.dir * (s - ramp.start); if (u > 0 && u < ramp.length) expect(track.rampY(ramp, s) - 1.6).toBeGreaterThan(4.75); }
    }
  });
});

describe('piers and lanes', () => {
  const piers = track.posts.filter(p => p.y0 === 0 && p.radius > 1);
  it('keeps every pier inside the strip under the viaduct', () => {
    expect(piers.length).toBeGreaterThan(300);
    for (const p of piers) {
      if (p.s > from && p.s < to) expect(Math.abs(p.d) + p.radius).toBeLessThan(trackData.median.pocketHalf - 0.4);
      for (const lane of trackData.ground.laneOffsets) expect(Math.abs(Math.abs(p.d) - lane)).toBeGreaterThan(p.radius + 1.8);
    }
  });
  it('keeps every pier out of the streets that cross and the places to turn back', () => {
    for (const s of track.piers) for (const o of trackData.openings) expect(s > o.s0 - 1.3 && s < o.s1 + 1.3).toBe(false);
  });
  it('spaces them like the real spans', () => {
    // Further out the map has street mouths over 150 m wide, which the spans have to cross.
    const here = track.piers.filter(s => s > 200 && s < OLD), gaps = here.slice(1).map((s, i) => s - here[i]);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(trackData.piers.longest);
    expect([...gaps].sort((a, b) => a - b)[gaps.length >> 1]).toBeCloseTo(trackData.piers.spacing, 5);
  });
  it('has the junction of Mễ Trì and Dương Đình Nghệ, and a way out at both sides of it', () => {
    const o = trackData.openings.find(o => o.s0 < 1602 && o.s1 > 1628)!;
    expect(o.name).toContain('Mễ Trì'); expect(o.name).toContain('Dương Đình Nghệ');
    for (const side of [1, -1]) expect(junctions.mouths.filter(m => m.side === side && m.s0 > 1590 && m.s1 < 1640)).toHaveLength(2);
  });
});

describe.each(CAR_IDS)('%s', id => {
  const { step } = handling, speeds = [30, 60, 100];
  it('is put back on the level it was on, clear of every wall, all along the road', () => {
    const levels: [number, (s: number) => number][] = [[1, s => track.deckY(s)], [-1, s => track.deckY(s)], [1, () => 0], [-1, () => 0]];
    levels.forEach(([side, y], k) => {
      for (let s = from - 40; s < to + 40; s += 23) {
        // The ground road, where there is one, away from its ends.
        if (k > 1 && !(track.roadAt(s - 40) && track.roadAt(s + 40))) continue;
        const car = place(id, s, side * (k < 2 ? 10 : 29), side, y(s)), high = k < 2;
        car.recover();
        const back = car.s;
        car.step(step, idleControls());
        expect(car.y).toBeCloseTo(high ? track.deckY(back) : 0, 1);
        if (k > 1) expect(car.level).toBe('ground');
        expect(car.impact).toBe(0);
      }
    });
    for (const ramp of track.ramps) for (let u = 5; u < ramp.length; u += 11) {
      const s = ramp.start + ramp.dir * u, y = track.rampY(ramp, s), car = place(id, s, middle(ramp), ramp.side, y);
      car.recover(); car.step(step, idleControls());
      expect(car.impact).toBe(0);
      expect(Math.min(car.y, Math.abs(car.y - track.deckY(car.s)))).toBeLessThan(0.05);
    }
  });
  // The old stretch in every way; the whole road in track-long.test.ts.
  it('stays on its level whatever wall it is driven into, every 40 m, both ways', () => {
    for (const kmh of speeds) for (const dir of [1, -1]) for (const [d, high] of [[2.6, 1], [9.5, 1], [23, 0]]) for (const turn of [35, -35]) {
      for (let s = 330 + kmh % 7 * 5; s < OLD - 60; s += 40) {
        const side = dir, car = place(id, s, side * d, dir, high ? track.deckY(s) : 0);
        car.heading += turn * Math.PI / 180;
        car.vx = Math.sin(car.heading) * kmh / 3.6; car.vz = Math.cos(car.heading) * kmh / 3.6;
        let y = car.y, jump = 0;
        for (let t = 0; t < 1.6; t += step) {
          car.step(step, { ...idleControls(), throttle: 0.6 }); jump = Math.max(jump, Math.abs(car.y - y)); y = car.y;
          if (!high && car.y > 0 && car.level === 'deck') throw new Error(`up from the ground at s=${car.s.toFixed(1)} d=${car.d.toFixed(1)}`);
          if (high && car.y < Math.min(track.deckY(car.s), ...track.ramps.map(r => { const u = r.dir * (car.s - r.start); return u > 0 && u < r.length ? track.rampY(r, car.s) : 99; })) - 0.3) throw new Error(`fell at s=${car.s.toFixed(1)} d=${car.d.toFixed(1)} y=${car.y.toFixed(1)}`);
        }
        expect(jump).toBeLessThan(0.08);
        expect(Math.abs(car.d)).toBeLessThan(high ? trackData.deck.halfWidth + 9 : trackData.ground.halfWidth);
      }
    }
  }, 120000);
  it('cannot leave a ramp sideways, up or down', () => {
    for (const ramp of track.ramps) for (const kmh of speeds) for (const dir of [1, -1]) for (const turn of [40, -40]) for (let u = 100; u < ramp.length - 30; u += 20) {
      const s = ramp.start + ramp.dir * u, car = place(id, s, middle(ramp), dir, track.rampY(ramp, s));
      car.heading += turn * Math.PI / 180;
      car.vx = Math.sin(car.heading) * kmh / 3.6; car.vz = Math.cos(car.heading) * kmh / 3.6;
      for (let t = 0; t < 1; t += step) {
        car.step(step, idleControls());
        const along = ramp.dir * (car.s - ramp.start);
        if (along > trackData.ramp.gap + 3 && along < ramp.length - 3 && Math.abs(car.y - track.rampY(ramp, car.s)) > 0.3) throw new Error(`off the ramp at s=${car.s.toFixed(1)} d=${car.d.toFixed(1)} y=${car.y.toFixed(2)} from u=${u}`);
      }
    }
  }, 120000);
  it('stops at the strip under the viaduct and passes through its openings', () => {
    for (const side of [1, -1]) for (const kmh of speeds) for (let s = 340; s < OLD - 40; s += 31) {
      const car = place(id, s, side * 22, side, 0), across = car.heading + side * Math.PI / 2, open = trackData.openings.find(o => s > o.s0 + 2.5 && s < o.s1 - 2.5);
      car.heading = across; car.vx = Math.sin(across) * kmh / 3.6; car.vz = Math.cos(across) * kmh / 3.6;
      for (let t = 0; t < 1.5; t += step) car.step(step, idleControls());
      expect(car.y).toBe(0);
      if (!open && !trackData.openings.some(o => s > o.s0 - 5 && s < o.s1 + 5)) expect(car.d * side).toBeGreaterThan(trackData.median.pocketHalf);
    }
    // Further out some of the map's ramps come down inside a street's mouth.
    for (const o of trackData.openings.filter(o => o.s0 > 0 && o.s0 < OLD)) {
      const s = (o.s0 + o.s1) / 2, car = place(id, s, 22, 1, 0), across = car.heading + Math.PI / 2;
      car.heading = across; car.vx = Math.sin(across) * 12; car.vz = Math.cos(across) * 12;
      for (let t = 0; t < 3; t += step) { car.step(step, idleControls()); if (car.impact) throw new Error(`hit in the opening at ${s}, d=${car.d.toFixed(1)}`); }
      expect(car.d).toBeLessThan(-8);
    }
  }, 120000);
});
