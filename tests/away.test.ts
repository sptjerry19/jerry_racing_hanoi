import { expect, it } from 'vitest';
import handling from '../src/config/handling.json';
import { Track, trackData } from '../src/track/Track';
import { type Body, Traffic } from '../src/traffic/Traffic';
import { Autopilot, CALM } from '../src/vehicle/Autopilot';
import { CARS } from '../src/vehicle/CarSpec';
import { Vehicle } from '../src/vehicle/Vehicle';

const DT = handling.step, track = new Track(trackData);
const bodies: Body[] = [{ kind: 'car', length: 4.5, width: 1.9 }, { kind: 'car', length: 11, width: 2.5 }, { kind: 'bike', length: 1.9, width: 0.75 }];

it.each([30, 100, 200])('drives on for a player who leaves at %i km/h, and runs into nothing', kmh => {
  for (const s of [-3000, 1000, 4300, 9000]) for (const d of [3.125, 6.875]) {
    const car = new Vehicle(CARS.porsche, track), traffic = new Traffic(track, bodies, 1); car.place(s, d, 1, track.deckY(s)); traffic.fill('normal'); traffic.clear(car);
    car.vx = Math.sin(car.heading) * kmh / 3.6; car.vz = Math.cos(car.heading) * kmh / 3.6;
    const speed = Math.min(100, kmh) / 3.6, pilot = new Autopilot(track, Autopilot.join(track, car)!, speed, car, { ...CALM, brake: 1 }).ease(car);
    for (let t = 0; t < 12; t += DT) { pilot.topSpeed = Math.min(speed, traffic.freeSpeed(car)); car.step(DT, pilot.drive(car, traffic, DT)); traffic.step(DT, car); }
    expect(car.impact, `from s ${s}, d ${d}`).toBe(0); expect(car.s - s).toBeGreaterThan(40);
  }
}, 60000);
