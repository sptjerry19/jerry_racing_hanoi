import { describe, expect, it } from 'vitest';
import handling from '../src/config/handling.json';
import { Track, trackData } from '../src/track/Track';
import { RoadAssist } from '../src/vehicle/assist';
import { CAR_IDS, CARS } from '../src/vehicle/CarSpec';
import { Vehicle } from '../src/vehicle/Vehicle';
import { manifest } from './map-files';

const track = new Track(trackData), places = manifest.starts;

it('has the fourteen places along the whole road, north to south, in both directions, and below wherever there is a road', () => {
  expect(places.map(p => p.name)).toEqual(['Cầu Thăng Long', 'Phạm Văn Đồng', 'Hoàng Quốc Việt', 'Mai Dịch', 'Bến xe Mỹ Đình', 'Keangnam', 'Trung tâm Hội nghị Quốc gia', 'Trung Hòa', 'Khuất Duy Tiến', 'Nguyễn Trãi', 'Linh Đàm', 'Pháp Vân', 'Yên Sở', 'Cầu Thanh Trì']);
  expect(places.map(p => p.s)).toEqual(places.map(p => p.s).sort((a, b) => a - b));
  expect(places[0].s - track.route.from).toBeLessThan(2500); expect(track.route.to - places.at(-1)!.s).toBeLessThan(2500);
  for (const p of places) expect(p.from.map(f => `${f.level}${f.dir}`).sort(), p.name).toEqual(track.roadAt(p.s) ? ['deck-1', 'deck1', 'ground-1', 'ground1'] : ['deck-1', 'deck1']);
});

it('starts where the road is straight', () => {
  for (const p of places) for (const f of p.from) expect(Math.abs(track.route.frame(f.s + f.dir * 40).curvature), `${p.name} ${f.level} ${f.dir}`).toBeLessThan(1 / 500);
});

describe.each(places)('$name', ({ s: place, from }) => {
  it.each(from)('$level, direction $dir: free road, right level, and off it goes', ({ level, dir, s, d }) => {
    for (const id of CAR_IDS) {
      const car = new Vehicle(CARS[id], track), assist = new RoadAssist();
      car.place(s, d, dir, level === 'deck' ? track.deckY(s) : 0);
      expect(car.level).toBe(level); expect(Math.abs(s - place)).toBeLessThan(400);
      for (let t = 0; t < 4; t += handling.step) { car.step(handling.step, { throttle: 0.7, brake: 0, steer: assist.update(car, 0, 0), handbrake: false }); expect(car.impact).toBe(0); }
      expect(car.level).toBe(level); expect((car.s - s) * dir).toBeGreaterThan(25);
    }
  });
});

it('puts the car back on the level it was on, everywhere along the road and on the ramps', () => {
  for (let s = track.route.from - 20; s <= track.route.to + 20; s += 35) for (const side of [1, -1]) {
    const car = new Vehicle(CARS.porsche, track);
    car.place(s, side * 25, side, 0); car.recover();
    // Where there is no ground road the car is put on the main road.
    if (track.roadAt(Math.min(track.route.to - 30, Math.max(track.route.from + 30, s)))) { expect(car.level).toBe('ground'); expect(car.y).toBe(0); }
    else { expect(car.level).toBe('deck'); expect(car.y).toBeCloseTo(track.deckY(car.s), 6); }
    car.place(s, side * 6, side, track.deckY(s)); if (car.level !== 'deck') continue;
    car.recover(); expect(car.level).toBe('deck'); expect(car.y).toBeCloseTo(track.deckY(car.s), 6);
  }
  for (const ramp of track.ramps) for (const u of [120, 160, 240, 270].filter(u => u < ramp.length - 5)) {
    const s = ramp.start + ramp.dir * u, y = track.rampY(ramp, s), car = new Vehicle(CARS.porsche, track);
    car.place(s, ramp.side * 15.7, ramp.side, y); expect(car.level).toBe('ramp');
    car.recover(); expect(car.level).toBe(track.deckY(s) > 1 && y > track.deckY(s) / 2 || !track.roadAt(s) ? 'deck' : 'ground');
  }
});
