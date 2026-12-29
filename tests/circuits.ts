import { describe, expect, it } from 'vitest';
import handling from '../src/config/handling.json';
import { Track, trackData } from '../src/track/Track';
import { Autopilot, CALM, type CircuitName } from '../src/vehicle/Autopilot';
import { type CarId, CARS } from '../src/vehicle/CarSpec';
import { Vehicle } from '../src/vehicle/Vehicle';

const track = new Track(trackData);
const names: CircuitName[] = ['deck', 'ground', 'tour'];

export const drives = (id: CarId) => describe(`${id} drives a whole lap`, () => {
  for (const name of names) for (const kmh of [30, 60, 100, 200]) {
    it.concurrent(`${name} at up to ${kmh} km/h without a hit, a drop or a wrong level`, () => {
      const car = new Vehicle(CARS[id], track), from = Autopilot.start(track, name);
      car.place(from.s, from.d, from.dir, from.y);
      const pilot = new Autopilot(track, name, kmh / 3.6, car);
      const seen = new Set<string>();
      let t = 0, jump = 0, air = 0, y = car.y;
      // Long enough for a lap of the whole road at the speed asked for; corners keep it under 100 km/h on the way.
      const limit = 80000 / (Math.min(kmh, 90) / 3.6);
      let astray = 0;
      while (!pilot.laps && t < limit) {
        car.step(handling.step, pilot.drive(car)); t += handling.step;
        // At the north end the elevated road comes down to the ground, and the way back runs over it.
        seen.add(car.level);
        // The ground road circuit goes up only where its road ends: its link ramps lie within 900 m of that.
        const road = track.roadAt(car.s);
        if (name === 'ground' && car.level === 'deck' && road && car.s > road[0] + 900 && car.s < road[1] - 900) astray++;
        jump = Math.max(jump, Math.abs(car.y - y)); y = car.y; if (!car.grounded) air++;
        if (car.impact) throw new Error(`hit at s=${car.s.toFixed(1)} d=${car.d.toFixed(1)} y=${car.y.toFixed(1)} after ${t.toFixed(1)} s, ${(car.speed * 3.6).toFixed(0)} km/h`);
      }
      console.log(id, name, kmh, `lap ${t.toFixed(0)} s, off line ${pilot.worstOffset.toFixed(2)} m, step ${(jump * 100).toFixed(1)} cm, air ${air}`);
      expect(pilot.laps).toBe(1);
      expect([...seen].sort()).toEqual({ deck: ['deck'], ground: ['deck', 'ground', 'ramp'], tour: ['deck', 'ground', 'ramp'] }[name]);
      expect(astray).toBe(0);
      expect(jump).toBeLessThan(0.05 + kmh / 3.6 * 0.12 * handling.step);
      expect(pilot.worstOffset).toBeLessThan(1.6);
    }, 600000);
  }
  it.concurrent('takes passengers on the tour without rough moves', () => {
    const car = new Vehicle(CARS[id], track); car.place(1000, 6.45, 1, track.deckY(1000));
    const pilot = new Autopilot(track, 'tour', 50 / 3.6, car, CALM);
    let side = 0, along = 0;
    for (let t = 0; t < 700; t += handling.step) {
      car.step(handling.step, pilot.drive(car));
      side = Math.max(side, Math.abs(car.accelLeft)); along = Math.max(along, Math.abs(car.accelForward));
      expect(car.impact).toBe(0);
    }
    console.log(id, `lap calm: sideways ${(side / 9.81).toFixed(2)} g, along ${(along / 9.81).toFixed(2)} g`);
    expect(side).toBeLessThan(3); expect(along).toBeLessThan(4);
  }, 60000);
});
