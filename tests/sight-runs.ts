import handling from '../src/config/handling.json';
import { Track, trackData } from '../src/track/Track';
import { type Amount, type Body, Traffic } from '../src/traffic/Traffic';
import { Autopilot, CALM, stranded } from '../src/vehicle/Autopilot';
import { CARS } from '../src/vehicle/CarSpec';
import { Vehicle } from '../src/vehicle/Vehicle';

/** Sightseeing in traffic, the way Game.ts runs it: many starts over the whole road, fixed seeds. */
export const DT = handling.step, track = new Track(trackData);
const bodies: Body[] = [{ kind: 'car', length: 4.5, width: 1.9 }, { kind: 'car', length: 11, width: 2.5 }, { kind: 'bike', length: 1.9, width: 0.75 }];
export interface Start { name: string; s: number; d: number; dir: number; high: boolean; seconds: number }
export interface Outcome { start: Start; amount: Amount; wall: string | null; hit: string | null; metres: number; stood: number; ramps: number }

export function starts(): Start[] {
  const out: Start[] = [], { from, to } = track.route;
  const add = (name: string, s: number, d: number, dir: number, high: boolean, seconds: number) => {
    if (s < from + 60 || s > to - 60 || !high && !track.roadAt(s)) return;
    out.push({ name, s, d: dir * d, dir, high, seconds });
  };
  // Shortly before every ramp, in the lane the tour uses: the sideways move away and back again.
  for (const r of track.ramps) {
    const down = r.dir === r.side, foot = r.start + r.dir * r.length;
    add(`${down ? 'down' : 'up'} ramp ${Math.round(r.start)}`, down ? r.start - r.side * 180 : foot - r.side * 260, down ? 6.875 : 24.75, r.side, down, 60);
  }
  // From the other lanes, spread over the road.
  for (const dir of [1, -1]) for (let i = 0; i < 6; i++) {
    const s = from + 700 + (to - from - 1400) * (i + (dir > 0 ? 0.25 : 0.75)) / 6;
    for (const [d, high] of [[3.4, true], [10.4, true], [21.25, false], [28.3, false]] as const) add(`lane ${d} at ${Math.round(s)}`, s, d, dir, high, 20);
  }
  // Up to the turns at both ends, on both levels.
  for (const dir of [1, -1]) for (const high of [true, false]) {
    const road = high ? [from, to] : track.roads[0], end = dir > 0 ? road[1] : road[0];
    add(`${high ? 'deck' : 'ground'} end ${dir}`, end - dir * 450, high ? 6.875 : 24.75, dir, high, 60);
  }
  return out;
}

export function drive(start: Start, amount: Amount, seed: number): Outcome {
  const car = new Vehicle(CARS.porsche, track), t = new Traffic(track, bodies, seed);
  car.place(start.s, start.d, start.dir, start.high ? track.deckY(start.s) : 0);
  car.vx = Math.sin(car.heading) * 30 / 3.6; car.vz = Math.cos(car.heading) * 30 / 3.6;
  t.fill(amount); t.clear(car);
  // Those already on the way get a moment to take their places round the car.
  let name = Autopilot.join(track, car);
  if (!name) { car.recover(stranded(track, car) || undefined); t.clear(car); name = Autopilot.join(track, car) ?? 'deck'; }
  const pilot = new Autopilot(track, name, 50 / 3.6, car, CALM);
  const out: Outcome = { start, amount, wall: null, hit: null, metres: 0, stood: 0, ramps: 0 };
  let level = car.level;
  for (let i = 0; i < start.seconds / DT; i++) {
    pilot.topSpeed = Math.min(50 / 3.6, t.freeSpeed(car));
    car.impact = 0; car.step(DT, pilot.drive(car, t, DT));
    const where = () => `${(i * DT).toFixed(1)} s, s=${car.s.toFixed(0)} d=${car.d.toFixed(1)} ${car.level} ${(car.speed * 3.6).toFixed(0)} km/h`;
    if (car.impact) out.wall ??= where();
    car.impact = 0; t.step(DT, car);
    if (car.impact) out.hit ??= where();
    out.metres += car.speed * DT; if (car.speed < 0.5) out.stood += DT;
    if (car.level !== level) { if (car.level === 'ramp') out.ramps++; level = car.level; }
  }
  return out;
}

/** Every start in normal and busy traffic, or with `half` each start in one of the two. */
export function all(half = false, seed = 100): Outcome[] {
  const out: Outcome[] = [];
  starts().forEach((s, i) => (['normal', 'busy'] as const).forEach((a, k) => { if (!half || (i + k) % 2 === 0) out.push(drive(s, a, seed + i * 2 + k)); }));
  return out;
}

export function summary(list: Outcome[]): string {
  const n = (f: (o: Outcome) => unknown) => list.filter(f).length, sum = (f: (o: Outcome) => number) => list.reduce((a, o) => a + f(o), 0);
  return `runs ${list.length}, wall ${n(o => o.wall)}, vehicle ${n(o => o.hit)} (ramps ${n(o => o.start.name.includes('ramp') && (o.wall || o.hit))}, other lanes ${n(o => o.start.name.startsWith('lane') && (o.wall || o.hit))}), ` +
    `km ${(sum(o => o.metres) / 1000).toFixed(1)}, standing ${sum(o => o.stood).toFixed(0)} s, ramp entries ${sum(o => o.ramps)}`;
}
