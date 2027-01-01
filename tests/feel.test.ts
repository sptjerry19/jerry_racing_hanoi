import { describe, expect, it } from 'vitest';
import handling from '../src/config/handling.json';
import { KeySteer } from '../src/core/KeySteer';
import { clamp } from '../src/core/math';
import { Track, trackData } from '../src/track/Track';
import { RoadAssist } from '../src/vehicle/assist';
import { CAR_IDS, CARS } from '../src/vehicle/CarSpec';
import { Vehicle } from '../src/vehicle/Vehicle';

const DT = handling.step, G = handling.gravity;
const road = new Track(trackData);
const flat = new Track({ ...trackData, start: { x: 0, z: 0, heading: 0 }, from: 0, to: 30000, roads: [[0, 30000]], water: [], segments: [{ length: 30000, radius: 0 }], ramps: [], deck: { ...trackData.deck, heights: [[0, 8], [30000, 8]] } });
const rolling = (id: typeof CAR_IDS[number], track: Track, s: number, d: number, kmh: number, y: number) => {
  const car = new Vehicle(CARS[id], track); car.place(s, d, 1, y);
  car.vx = Math.sin(car.heading) * kmh / 3.6; car.vz = Math.cos(car.heading) * kmh / 3.6;
  return car;
};

/** Sideways push of a held key, m/s2, as somebody who has driven for a while expects it. */
const push = (v: number) => 0.6 * G * (1 + (handling.fastGrip - 1) * clamp((v - handling.fastFrom) / (handling.fastTo - handling.fastFrom), 0, 1));

describe.each(CAR_IDS)('%s on the keyboard', id => {
  it.each([40, 60, 100, 150, 200])('answers a held key smoothly and settles at once when it is let go, at %i km/h', kmh => {
    const car = rolling(id, flat, 5000, 21, kmh, 0), keys = new KeySteer();
    let most = 0, early = 0, after = 0, slip = 0;
    for (let t = 0; t < 1.6; t += DT) {
      car.step(DT, { throttle: 0.2, brake: 0, steer: keys.update(t < 0.8 ? 1 : 0, car.speed, DT), handbrake: false });
      const g = Math.abs(car.accelLeft) / G;
      most = Math.max(most, g); if (t < 0.15) early = g; if (t > 1.25) after = Math.max(after, g);
      slip = Math.max(slip, Math.abs(Math.atan2(car.vx * Math.cos(car.heading) - car.vz * Math.sin(car.heading), car.forwardSpeed)));
    }
    console.log(`FEEL ${id} ${kmh}: most ${most.toFixed(2)} g, first 0.15 s ${early.toFixed(2)} g, 0.45 s after release ${after.toFixed(2)} g, slip ${(slip * 57.3).toFixed(1)} deg`);
    // Faster than in town the tyres hold more, and the answer comes sooner; it still builds up and does not jump.
    expect(early).toBeLessThan(kmh >= 100 ? 0.45 : 0.25);
    expect(most).toBeGreaterThan(0.35); expect(most).toBeLessThan(kmh >= 100 ? 1.8 : 1.05);
    expect(after).toBeLessThan(kmh >= 100 ? 0.11 : 0.08);
    expect(slip).toBeLessThan(0.09);
  });
  it.each([100, 140, 180, 220, 260, 300])('still turns when it goes fast: a key held for a second takes it over a whole lane, both ways, at %i km/h', kmh => {
    for (const key of [1, -1]) for (const throttle of [0, 1]) for (const [hold, least] of [[0.4, 0.7], [1, 4]]) {
      const car = rolling(id, flat, 12000, 23, kmh, 0), keys = new KeySteer(), assist = new RoadAssist();
      let slip = 0;
      for (let t = 0; t < hold + 0.7; t += DT) {
        const held = t < hold ? key : 0;
        car.step(DT, { throttle, brake: 0, steer: assist.update(car, held, keys.update(held, car.speed, DT)), handbrake: false });
        slip = Math.max(slip, Math.abs(Math.atan2(car.vx * Math.cos(car.heading) - car.vz * Math.sin(car.heading), car.forwardSpeed)));
      }
      const moved = (23 - car.d) * key;
      expect(moved, `${key > 0 ? 'left' : 'right'}, ${hold} s, throttle ${throttle}`).toBeGreaterThan(least); expect(moved).toBeLessThan(9.5); expect(slip).toBeLessThan(0.06); expect(car.impact).toBe(0);
    }
  });
  it('turns at speed much as it does in town: no lazier in the first half second, and the nose comes round nearly as fast', () => {
    const turn = (kmh: number) => {
      const car = rolling(id, flat, 12000, 23, kmh, 0), keys = new KeySteer(), assist = new RoadAssist();
      let most = 0;
      for (let t = 0; t < 0.5; t += DT) { car.step(DT, { throttle: 0.3, brake: 0, steer: assist.update(car, 1, keys.update(1, car.speed, DT)), handbrake: false }); most = Math.max(most, car.yaw); }
      return { yaw: most, moved: 23 - car.d };
    };
    const town = turn(60);
    for (const [kmh, share] of [[100, 0.85], [150, 0.65], [200, 0.55], [250, 0.45]]) {
      const fast = turn(kmh);
      expect(fast.yaw / town.yaw, `${kmh} km/h`).toBeGreaterThan(share); expect(fast.moved, `${kmh} km/h`).toBeGreaterThan(town.moved);
    }
  });
  it.each([60, 70, 75, 80, 90, 120])('comes back in line after a key held for a second, also where the extra grip sets in, at %i km/h', kmh => {
    const car = rolling(id, flat, 12000, 23, kmh, 0), keys = new KeySteer(), assist = new RoadAssist();
    for (let t = 0; t < 3; t += DT) { const key = t < 1 ? 1 : 0; car.step(DT, { throttle: 0.3, brake: 0, steer: assist.update(car, key, keys.update(key, car.speed, DT)), handbrake: false }); }
    expect(23 - car.d).toBeLessThan(9.5); expect(Math.abs(car.heading)).toBeLessThan(0.03); expect(car.impact).toBe(0);
  });
  it('follows the bends of the road with no key held, on every level', () => {
    for (const kmh of [60, 100, 150]) for (const [d, high] of [[6.45, true], [24.8, false]] as const) {
      const car = rolling(id, road, 150, d, kmh, high ? road.deckY(150) : 0);
      const assist = new RoadAssist();
      let worst = 0;
      while (car.s < 5900) {
        const lack = kmh / 3.6 - car.speed;
        car.step(DT, { throttle: clamp(lack, 0, 1), brake: 0, steer: assist.update(car, 0, 0), handbrake: false });
        worst = Math.max(worst, Math.abs(car.d - d));
      }
      console.log(`FEEL ${id} hands off ${kmh} km/h ${high ? 'deck' : 'ground'}: drifts ${worst.toFixed(1)} m over 5.7 km`);
      expect(worst).toBeLessThan(kmh > 120 ? 2 : 1);
    }
  });
  it.each([60, 100, 150, 200].flatMap(kmh => [0.7, 1, 1.3].map(answer => [kmh, answer])))('lets a person with 0.25 s reaction change lane and stay there at %i km/h, who takes the car for %f as quick as it is', (kmh, answer) => {
    const car = rolling(id, road, 300, 2.7, kmh, road.deckY(300)), keys = new KeySteer(), assist = new RoadAssist();
    const trace: string[] = [];
    // They know how the car answers, within a third, and which keys they are about to press.
    const wanted: number[] = []; let presses = 0, last = 0, worst = 0, t = 0;
    for (; t < 12; t += DT) {
      const goal = 6.45, frame = road.route.frame(car.s), v = car.speed;
      const away = -(car.vx * Math.cos(frame.heading) - car.vz * Math.sin(frame.heading));          // speed to the right
      // Where the car will be when the next key counts, and the way it needs to straighten after that.
      let d = car.d, pace = away;
      for (const k of wanted.slice(-Math.round(0.25 / DT))) { pace = k ? clamp(pace - k * answer * push(v) * DT, -handling.crossing, handling.crossing) : pace * (1 - DT / 0.35); d += pace * DT; }
      const miss = goal - (d + pace * 0.35);
      wanted.push(miss > 0.8 ? -1 : miss < -0.8 ? 1 : 0);
      const key = wanted[Math.max(0, wanted.length - 1 - Math.round(0.25 / DT))];
      if (key !== last) trace.push(`${t.toFixed(1)}s ${key < 0 ? 'R' : key ? 'L' : '-'} d${car.d.toFixed(1)}`);
      if (key && key !== last) presses++; last = key;
      const steer = assist.update(car, key, keys.update(key, v, DT));
      car.step(DT, { throttle: clamp(kmh / 3.6 - v, 0, 1), brake: 0, steer, handbrake: false });
      if (t > 4) worst = Math.max(worst, Math.abs(car.d - goal));
    }
    console.log(`FEEL ${id} lane change ${kmh}: ${presses} presses, off by ${worst.toFixed(2)} m afterwards: ${trace.join(', ')}`);
    expect(worst).toBeLessThan(1.4); expect(presses).toBeLessThan(6);
  });
  it('stays put after a tap on the key while accelerating flat out', () => {
    // From a second of driving at full throttle, as a player would do it.
    const car = rolling(id, road, 1070, 6.45, 60, road.deckY(1070)), keys = new KeySteer(), assist = new RoadAssist();
    for (let t = 0; t < 1; t += DT) car.step(DT, { throttle: 1, brake: 0, steer: assist.update(car, 0, 0), handbrake: false });
    const before = car.d, trace: string[] = []; let settled = 0, worst = 0;
    for (let i = 0; i < 9 / DT; i++) {
      const t = i * DT, key = t < 0.4 ? 1 : 0;
      car.step(DT, { throttle: 1, brake: 0, steer: assist.update(car, key, keys.update(key, car.speed, DT)), handbrake: false });
      if (Math.abs(t - 1.8) < DT / 2) settled = car.d;
      if (t > 1.8) worst = Math.max(worst, Math.abs(car.d - settled));
      if (i % 60 === 0) trace.push(`${t.toFixed(1)}s ${Math.round(car.speed * 3.6)}km/h d${car.d.toFixed(2)}`);
    }
    console.log(`FEEL ${id} tap flat out: drifts ${worst.toFixed(2)} m: ${trace.join(', ')}`);
    expect(worst).toBeLessThan(0.6); expect(settled).toBeLessThan(before - 0.1);
  });
});
