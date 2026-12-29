import { expect, it } from 'vitest';
import { Track, trackData } from '../src/track/Track';
import { Autopilot } from '../src/vehicle/Autopilot';
import { CARS } from '../src/vehicle/CarSpec';
import { Vehicle } from '../src/vehicle/Vehicle';

it('joins the drive from where the car is, and refuses when it stands wrong', () => {
  const track = new Track(trackData), at = (s: number, d: number, dir: number, high: boolean) => {
    const car = new Vehicle(CARS.porsche, track); car.place(s, d, dir, high ? track.deckY(s) : 0); return Autopilot.join(track, car);
  };
  expect(at(1000, 6.45, 1, true)).toBe('tour');
  expect(at(3400, 6.45, 1, true)).toBe('deck');
  expect(at(3400, 24.8, 1, false)).toBe('tour');
  expect(at(1000, 24.8, 1, false)).toBe('ground');
  expect(at(1000, -24.8, -1, false)).toBe('ground');
  expect(at(1000, 6.45, -1, true)).toBe(null);
  expect(at(1000, 2, 1, false)).toBe(null);
});
