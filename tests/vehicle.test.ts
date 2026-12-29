import { describe, expect, it } from 'vitest';
import handling from '../src/config/handling.json';
import { Track, trackData } from '../src/track/Track';
import { CAR_IDS, CARS } from '../src/vehicle/CarSpec';
import { type Controls, idleControls, Vehicle } from '../src/vehicle/Vehicle';

const DT = handling.step;
/** Same road without bends or hills, long enough for a top-speed run. */
const flat = new Track({ ...trackData, start: { x: 0, z: 0, heading: 0 }, from: 0, to: 30000, roads: [[0, 30000]], water: [], segments: [{ length: 30000, radius: 0 }], ramps: [], deck: { ...trackData.deck, heights: [[0, 8], [30000, 8]] } });
const road = new Track(trackData);
const input = (part: Partial<Controls>): Controls => ({ ...idleControls(), ...part });
const run = (car: Vehicle, seconds: number, controls: Controls, each?: () => void) => {
  for (let t = 0; t < seconds; t += DT) { car.step(DT, controls); each?.(); }
};
const finite = (car: Vehicle) => [car.x, car.y, car.z, car.heading, car.vx, car.vz, car.yaw].every(Number.isFinite);

describe.each(CAR_IDS)('%s', id => {
  const fresh = (track = flat, s = 50, d = 6.45) => { const car = new Vehicle(CARS[id], track); car.place(s, d, 1, track.deckY(s)); return car; };

  it('stands still when nobody touches it', () => {
    const car = fresh(), { x, z } = car;
    run(car, 5, idleControls());
    expect(Math.hypot(car.x - x, car.z - z)).toBeLessThan(0.01);
  });
  it('reaches 100 km/h and top speed like a fast road car, in a straight line', () => {
    const car = fresh();
    let hundred = 0, t = 0;
    run(car, 60, input({ throttle: 1 }), () => { t += DT; if (!hundred && car.speed >= 100 / 3.6) hundred = t; });
    console.log(id, '0-100', hundred.toFixed(2), 's, top', (car.speed * 3.6).toFixed(0), 'km/h, gear', car.gear);
    expect(hundred).toBeGreaterThan(2.3); expect(hundred).toBeLessThan(4);
    expect(car.speed * 3.6).toBeGreaterThan(280); expect(car.speed * 3.6).toBeLessThan(370);
    expect(car.d).toBeCloseTo(6.45, 2);
  });
  it('stops from 100 km/h in 28 to 45 m and then backs up slowly', () => {
    const car = fresh();
    run(car, 8, input({ throttle: 1 }));
    while (car.speed > 100 / 3.6) car.step(DT, input({ brake: 1 }));
    const s = car.s;
    while (car.forwardSpeed > 0.5) car.step(DT, input({ brake: 1 }));
    console.log(id, 'braking 100-0', (car.s - s).toFixed(1), 'm');
    expect(car.s - s).toBeGreaterThan(28); expect(car.s - s).toBeLessThan(45);
    run(car, 6, input({ brake: 1 }));
    expect(car.forwardSpeed).toBeLessThan(-3); expect(car.forwardSpeed).toBeGreaterThan(-handling.reverseMax - 0.5);
  });
  it('turns left for left, and does not spin at full lock on the keyboard at any speed', () => {
    for (const kmh of [20, 60, 120, 200]) {
      const car = fresh(flat, 5000, 0);
      car.y = 0; car.place(5000, 21, 1, 0);
      car.vz = kmh / 3.6;
      let worst = 0, turned = 0;
      run(car, 1.2, input({ steer: 1, throttle: 0.4 }), () => {
        const left = car.vx * Math.cos(car.heading) - car.vz * Math.sin(car.heading);
        worst = Math.max(worst, Math.abs(Math.atan2(left, Math.max(1, car.forwardSpeed)))); turned = car.heading;
      });
      expect(turned).toBeGreaterThan(0.1);
      expect(worst).toBeLessThan(0.35);
    }
  });
  it('slides with the handbrake and can be caught again', () => {
    const car = fresh(flat, 5000, 0); car.place(5000, 21, 1, 0); car.vz = 25;
    run(car, 0.6, input({ steer: 1, handbrake: true }));
    expect(car.slide).toBeGreaterThan(0.3);
    run(car, 3, input({ throttle: 0.2 }));
    expect(car.slide).toBeLessThan(0.2); expect(Math.abs(car.yaw)).toBeLessThan(0.15);
  });
  it('never gets through a wall or changes level, at any angle and speed', () => {
    for (const kmh of [30, 100, 200, 300]) for (const angle of [5, 20, 45, 90]) for (const side of [1, -1]) for (const s of [200, 2100, 3300]) {
      const car = fresh(road, s, 6.45 * side);
      car.heading -= angle * Math.PI / 180 * side;         // towards the outer barrier
      car.vx = Math.sin(car.heading) * kmh / 3.6; car.vz = Math.cos(car.heading) * kmh / 3.6;
      run(car, 1.5, input({ throttle: 1 }));
      expect(finite(car)).toBe(true);
      expect(car.y).toBeGreaterThan(road.deckY(car.s) - 0.5);
      expect(Math.abs(car.d)).toBeLessThan(12);
      expect(car.speed).toBeLessThan(kmh / 3.6 + 18); // 1.5 s of full throttle adds up to 17 m/s
    }
  });
  it('stops at a pier', () => {
    const car = new Vehicle(CARS[id], road); car.place(1400, 5, 1, 0);
    let hit = 0;
    run(car, 4, input({ throttle: 1 }), () => { hit = Math.max(hit, car.impact); });
    expect(hit).toBeGreaterThan(3); expect(car.y).toBe(0);
  });
  it('comes back to the level it was on after a reset', () => {
    const car = fresh(road, 1000, 9); car.recover();
    expect(car.y).toBeCloseTo(road.deckY(1000), 2);
    car.place(1000, 3, 1, 0); car.recover(); expect(car.y).toBe(0);
  });
});
