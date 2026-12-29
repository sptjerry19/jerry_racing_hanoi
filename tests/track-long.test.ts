import { describe, expect, it } from 'vitest';
import handling from '../src/config/handling.json';
import { mulberry32 } from '../src/core/rng';
import { Track, trackData } from '../src/track/Track';
import { Autopilot, type CircuitName } from '../src/vehicle/Autopilot';
import { CARS } from '../src/vehicle/CarSpec';
import { idleControls, Vehicle } from '../src/vehicle/Vehicle';
import { longTrack } from './track-long';

const { step } = handling;
const car = (track: Track, s: number, d: number, dir: number, y: number) => { const c = new Vehicle(CARS.porsche, track); c.place(s, d, dir, y); return c; };

/**
 * Walks a point sideways from a lane until a wall stops it. Says where it got away instead: off the surface it was on,
 * or further out than the road goes there.
 */
function leaks(track: Track, s: number, lane: number, dir: number, y: number): string | null {
  const { deck, ground } = track.data, high = y > 1 || Math.abs(lane) < deck.halfWidth;
  for (let d = lane; Math.abs(d - lane) < 70; d += dir * 0.4) {
    if (track.wallContact({ s, d }, { s, d: lane }, y)) return null;
    // Below a viaduct the middle is free ground; a car there is still on the ground road.
    if (!high && d * Math.sign(lane) < 0) return null;
    const ramp = track.ramps.find(r => { const u = r.dir * (s - r.start); return d * r.side > deck.halfWidth && u >= 0 && u <= r.length && Math.abs(d) <= track.rampOuter(r, s) && Math.abs(track.rampY(r, s) - y) < 0.7; });
    const most = !high ? ground.halfWidth + 0.5 : ramp ? track.rampOuter(ramp, s) + 0.5 : deck.halfWidth + deck.rail + 0.5;
    if (Math.abs(d) > most) return `past d=${d.toFixed(1)}`;
    if (high && y > 1 && track.surface(s, d, y, 0.6).y < y - 0.7) return `drop at d=${d.toFixed(1)}`;
  }
  return 'no wall at all';
}

/** The checks that hold for any road: used for the made-up one and for the map's. */
function checks(name: string, track: Track) {
  const { from, to } = track.route, { deck, ground } = track.data;
  describe(name, () => {
    it('finds stations from end to end, the negative ones too, with and without a hint', () => {
      for (let s = from - 60; s <= to + 60; s += 97) for (const d of [-30, 0, 24]) {
        const p = track.route.toWorld(s, d), hinted = track.route.project(p.x, p.z, s + 9), alone = track.route.project(p.x, p.z);
        expect(hinted.s).toBeCloseTo(s, 3); expect(alone.s).toBeCloseTo(s, 3); expect(alone.d).toBeCloseTo(d, 3);
      }
    });
    it('keeps ground roads off the water and gives every one of them a way on or off', () => {
      for (const [a, b] of track.roads) {
        expect(b - a).toBeGreaterThan(150);
        for (const [w0, w1] of track.data.water) expect(b <= w0 || a >= w1).toBe(true);
        for (const [end, dir] of [[a, 1], [b, -1]]) for (const side of [1, -1]) {
          if (dir > 0 ? a <= from : b >= to) continue;
          expect(track.ramps.some(r => r.side === side && r.dir === dir && (r.start + r.dir * r.length - end) * dir > 0 && (r.start + r.dir * r.length - end) * dir < 1200), `ramp at ${end}, side ${side}`).toBe(true);
        }
      }
      for (const [a, b] of track.islands) expect(track.roads.some(([c, d]) => a >= c && b <= d)).toBe(true);
    });
    it('has no gap in its walls, on both levels, every 3 m from end to end', () => {
      const bad: string[] = [];
      for (let s = from + 2; s < to - 2; s += 3) {
        for (const side of [1, -1]) for (const out of [1, -1]) {
          const at = leaks(track, s, side * deck.laneOffsets[1], out, track.deckY(s));
          // Across the middle is the other carriageway, then its own outer barrier.
          if (at) bad.push(`deck s=${s} lane ${side} going ${out}: ${at}`);
        }
        if (track.roadAt(s)) for (const side of [1, -1]) for (const out of [1, -1]) {
          const at = leaks(track, s, side * ground.laneOffsets[1], out * side, 0);
          if (at) bad.push(`ground s=${s} side ${side} going ${out}: ${at}`);
        }
      }
      expect(bad.slice(0, 8), `${bad.length} places`).toEqual([]);
    }, 60000);
    it('ends every ground road with a wall across it', () => {
      for (const [a, b] of track.roads) for (const [end, dir] of [[a, -1], [b, 1]]) {
        if (dir < 0 ? a <= from : b >= to) continue;
        for (const side of [1, -1]) for (const d of [ground.laneOffsets[0], ground.laneOffsets[2], 32]) for (const kmh of [60, 300]) {
          const c = car(track, end - dir * 60, side * d, dir, 0);
          c.vx = Math.sin(c.heading) * kmh / 3.6; c.vz = Math.cos(c.heading) * kmh / 3.6;
          for (let t = 0; t < 4 && t * kmh / 3.6 < 120; t += step) {
            c.step(step, idleControls());
            if (c.level !== 'ramp' && c.y < 0.5 && (c.s - end) * dir > 0.5 && !track.onMain(c.s, c.d, c.y)) throw new Error(`past the end at ${end}: s=${c.s.toFixed(1)} d=${c.d.toFixed(1)}`);
          }
        }
      }
    });
    it('keeps a car driven hard into anything on the road', () => {
      for (let s = from + 40, i = 0; s < to - 40; s += 137, i++) for (const [lane, high] of [[6.45, true], [24.75, false]] as const) for (const turn of [30, -70]) {
        if (!high && !track.roadAt(s)) continue;
        const side = i % 2 ? 1 : -1, c = car(track, s, side * lane, side, high ? track.deckY(s) : 0);
        c.heading += turn * Math.PI / 180; c.vx = Math.sin(c.heading) * 60; c.vz = Math.cos(c.heading) * 60;
        for (let t = 0; t < 1.2; t += step) {
          c.step(step, { ...idleControls(), throttle: 1 });
          if (Math.abs(c.d) > ground.halfWidth + 0.5 || c.s < from - ground.overrun - 3 || c.s > to + ground.overrun + 3 || high && c.y < track.deckY(c.s) - 0.5 && !track.ramps.some(r => { const u = r.dir * (c.s - r.start); return u > 0 && u < r.length; }))
            throw new Error(`out from s=${s.toFixed(0)} ${high ? 'deck' : 'ground'} ${turn}: s=${c.s.toFixed(1)} d=${c.d.toFixed(1)} y=${c.y.toFixed(2)}`);
        }
      }
    }, 120000);
    it('puts the car back where it can drive on, from every place', () => {
      for (let s = from - 20; s <= to + 20; s += 29) for (const side of [1, -1]) for (const [d, y] of [[6, track.deckY(s)], [25, 0], [33, -0.0]] as const) {
        const c = new Vehicle(CARS.porsche, track);
        c.place(s, side * d, side, y);
        const main = track.onMain(c.s, c.d, c.y);
        c.recover(); c.step(step, idleControls());
        expect(c.impact, `hit at s=${s}, d=${side * d}`).toBe(0);
        expect(c.s).toBeGreaterThan(from); expect(c.s).toBeLessThan(to);
        if (main || !track.roadAt(Math.min(to - 26, Math.max(from + 26, s)))) expect(c.y).toBeCloseTo(track.deckY(c.s), 2);
        else { expect(c.y).toBe(0); expect(track.roadAt(c.s)).not.toBeNull(); }
      }
    });
    it('answers from its index exactly as from a scan of everything', () => {
      const all = new Track({ ...track.data, bucket: 1e7 }), random = mulberry32(5);
      for (let i = 0; i < 6000; i++) {
        const s = from - 50 + random() * (to - from + 100), d = (random() - 0.5) * 72, y = random() < 0.5 ? 0 : track.deckY(s), at = { s: s + (random() - 0.5) * 2, d: d + (random() - 0.5) * 2 };
        expect(track.wallContact({ s, d }, at, y)).toEqual(all.wallContact({ s, d }, at, y));
        expect(track.surface(s, d, y, 0.6)).toEqual(all.surface(s, d, y, 0.6));
        expect(track.medianEdge(d < 0 ? -1 : 1, s)).toBe(all.medianEdge(d < 0 ? -1 : 1, s));
        const near = (t: Track) => t.postsAt(s).filter(p => Math.abs(p.s - s) < 6).map(p => `${p.s} ${p.d}`).sort();
        expect(near(track)).toEqual(near(all));
      }
    });
    it.each(['deck', 'ground', 'tour'] as CircuitName[])('is driven from end to end and back by the %s circuit without a hit', circuit => {
      const from_ = Autopilot.start(track, circuit), c = car(track, from_.s, from_.d, from_.dir, from_.y);
      const pilot = new Autopilot(track, circuit, 200 / 3.6, c);
      let t = 0, y = c.y, jump = 0, least = c.s, most = c.s, air = 0;
      while (!pilot.laps && t < 3600) {
        c.step(step, pilot.drive(c)); t += step;
        jump = Math.max(jump, Math.abs(c.y - y)); y = c.y; if (!c.grounded) air++;
        least = Math.min(least, c.s); most = Math.max(most, c.s);
        if (c.impact) throw new Error(`hit at s=${c.s.toFixed(1)} d=${c.d.toFixed(1)} y=${c.y.toFixed(1)} after ${t.toFixed(0)} s`);
      }
      console.log(`lap ${name} ${circuit}: ${(t / 60).toFixed(1)} min, stations ${least.toFixed(0)}..${most.toFixed(0)}, off line ${pilot.worstOffset.toFixed(2)} m, step ${(jump * 100).toFixed(1)} cm, air ${air}`);
      expect(pilot.laps).toBe(1); expect(pilot.worstOffset).toBeLessThan(1.6); expect(jump).toBeLessThan(0.1); expect(air).toBe(0);
    }, 120000);
  });
}

checks('the made-up long road', longTrack());
checks('the road of the map', new Track(trackData));
