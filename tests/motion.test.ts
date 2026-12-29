import { describe, expect, it } from 'vitest';
import handling from '../src/config/handling.json';
import view from '../src/config/view.json';
import { Track, trackData } from '../src/track/Track';
import { RoadAssist } from '../src/vehicle/assist';
import { Autopilot } from '../src/vehicle/Autopilot';
import { CAR_IDS, CARS } from '../src/vehicle/CarSpec';
import { type Controls, idleControls, Vehicle } from '../src/vehicle/Vehicle';

const DT = handling.step, track = new Track(trackData);
const input = (part: Partial<Controls>): Controls => ({ ...idleControls(), ...part });
/** A car rolling at a place, `angle` degrees off the road direction towards the right. */
const rolling = (id: typeof CAR_IDS[number], s: number, d: number, dir: number, y: number, kmh: number, angle = 0) => {
  const car = new Vehicle(CARS[id], track); car.place(s, d, dir, y);
  car.heading -= angle * Math.PI / 180; car.vx = Math.sin(car.heading) * kmh / 3.6; car.vz = Math.cos(car.heading) * kmh / 3.6;
  return car;
};

describe.each(CAR_IDS)('%s', id => {
  const other = CARS[CAR_IDS.find(c => c !== id)!];

  it('swaps for the other car on the move: same place, speed and level, no kick', () => {
    for (const [s, d, high] of [[1000, 6.45, true], [1500, 24.8, false], [4200, 10.1, true], [3300, -6.45, true]] as const) for (const kmh of [0, 60, 200]) {
      const dir = d < 0 ? -1 : 1, old = rolling(id, s, d, dir, high ? track.deckY(s) : 0, kmh), assist = new RoadAssist();
      for (let t = 0; t < 0.5; t += DT) old.step(DT, input({ throttle: kmh ? 0.3 : 0, steer: assist.update(old, 0, 0) }));
      const car = new Vehicle(other, track), a = old.pose(); car.adopt(old); const b = car.pose();
      expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(1e-6);
      expect(car.speed).toBeCloseTo(old.speed, 6); expect(car.level).toBe(old.level);
      let rough = 0; const v = car.speed;
      const ride = (c: Vehicle, a: RoadAssist) => { let most = 0; for (let t = 0; t < 2; t += DT) { c.step(DT, input({ throttle: kmh ? 0.2 : 0, steer: a.update(c, 0, 0) })); most = Math.max(most, Math.abs(c.accelLeft)); } return most; };
      rough = ride(car, assist) - ride(old, new RoadAssist());
      expect(car.level).toBe(old.level); expect(car.impact).toBe(0); expect(rough).toBeLessThan(0.8); expect(Math.abs(car.speed - v)).toBeLessThan(12);
      expect(car.rpm).toBeLessThanOrEqual(other.redline * 1.02);
    }
  });

  it('is stopped by every wall of the road below, the ramps and the ends at 300 km/h', () => {
    const inside = (car: Vehicle) => Math.abs(car.d) <= trackData.ground.halfWidth && car.s > track.route.from - trackData.ground.overrun - 1 && car.s < track.route.to + trackData.ground.overrun + 1;
    for (const angle of [-80, -40, -12, 12, 40, 80]) for (const s of [250, 1700, 2800, 4300, 5700]) for (const side of [1, -1]) {
      const car = rolling(id, s, side * 24.8, side, 0, 300, angle);
      for (let t = 0; t < 1.5; t += DT) { car.step(DT, input({ throttle: 1 })); if (!inside(car) || car.y > 0.5 && car.level === 'ground' || car.level === 'deck' || !Number.isFinite(car.x)) throw new Error(`out at s=${car.s.toFixed(1)} d=${car.d.toFixed(1)} y=${car.y.toFixed(1)} from s=${s}, side ${side}, ${angle} degrees`); }
    }
    for (const ramp of track.ramps) for (const down of [true, false]) for (const angle of [-20, -6, 6, 20]) {
      const u = down ? 110 : 270, s = ramp.start + ramp.dir * u, dir = down ? ramp.dir : -ramp.dir, car = rolling(id, s, ramp.side * 15.7, dir, track.rampY(ramp, s), 300, angle);
      for (let t = 0; t < 0.6; t += DT) {
        car.step(DT, input({}));
        const along = ramp.dir * (car.s - ramp.start);
        if (along > trackData.ramp.gap + 4 && along < ramp.length - 4 && (car.level !== 'ramp' || Math.abs(car.y - track.rampY(ramp, car.s)) > 0.8 && car.grounded)) throw new Error(`left the ramp at s=${car.s.toFixed(1)} d=${car.d.toFixed(1)} y=${car.y.toFixed(1)}, ${angle} degrees`);
      }
    }
    for (const [s, dir] of [[track.route.to - 60, 1], [track.route.from + 60, -1]] as const) {
      const road = track.roadAt(s) !== null;
      const low = rolling(id, s, dir * 24.8, dir, 0, 300), high = rolling(id, s, dir * 6.45, dir, track.deckY(s), 300);
      // Both ends of the main road are turning discs; a ground road beside them stops at its own wall.
      for (let t = 0; t < 2; t += DT) {
        if (road) low.step(DT, input({ throttle: 1 })); high.step(DT, input({ throttle: 1 }));
        expect(inside(low)).toBe(true); expect(inside(high)).toBe(true); expect(high.level).toBe('deck'); expect(Math.abs(high.y - (high.level === 'deck' ? track.deckY(high.s) : 0))).toBeLessThan(0.3);
      }
    }
  });

  it('runs over the borders between tiles no rougher than anywhere else', () => {
    for (const [name, kmh] of [['deck', 100], ['deck', 250], ['ground', 100]] as const) {
      const car = rolling(id, 150, name === 'deck' ? 6.45 : 24.8, 1, name === 'deck' ? track.deckY(150) : 0, kmh), pilot = new Autopilot(track, name, kmh / 3.6, car);
      let border = 0, between = 0, up = car.vy, side = 0, turn = 0;
      while (car.s < 5900) {
        car.step(DT, pilot.drive(car));
        const jolt = Math.max(Math.abs(car.vy - up), Math.abs(car.accelLeft - side), Math.abs(car.yaw - turn) * 10), far = car.s % view.tiles.length;
        up = car.vy; side = car.accelLeft; turn = car.yaw;
        if (car.s < 200) continue;
        if (far < 3 || far > view.tiles.length - 3) border = Math.max(border, jolt); else between = Math.max(between, jolt);
        expect(car.impact).toBe(0);
      }
      console.log(`FEEL ${id} ${name} ${kmh}: jolt per step ${border.toFixed(3)} at tile borders, ${between.toFixed(3)} between`);
      expect(border).toBeLessThan(between * 1.25 + 0.02); expect(border).toBeLessThan(0.6);
    }
  });
});
