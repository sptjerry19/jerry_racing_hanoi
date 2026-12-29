import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { DriveCamera, keepOut } from '../src/camera/DriveCamera';
import handling from '../src/config/handling.json';
import { Track, trackData } from '../src/track/Track';
import { Autopilot, CALM } from '../src/vehicle/Autopilot';
import { CARS } from '../src/vehicle/CarSpec';
import { Vehicle } from '../src/vehicle/Vehicle';
import { outlines } from '../src/world/landmarks';
import { Solids } from '../src/world/tilesSolid';
import { base, whole } from './map-files';

const track = new Track(trackData), { ground, deck } = trackData;
const solids = new Solids();
solids.set('houses', whole.buildings.map(b => ({ ring: b.slice(4), base: b[1], top: b[2] })));
solids.set('landmarks', outlines());
/** Inside a house or landmark, inside the elevated road, or under the ground. */
const buried = (p: Vector3, s: number) => {
  const at = track.route.project(p.x, p.z, s), top = track.deckY(at.s);
  return Math.abs(at.d) > ground.halfWidth + 0.6 && solids.hit(p.x, p.y, p.z, 0) || p.y < 0.2 || Math.abs(at.d) < deck.halfWidth && at.s > track.route.from && at.s < track.route.to && p.y < top && p.y > top - deck.thickness;
};

it('films the whole tour without entering a building or the road, and without jumping between cuts', () => {
  const car = new Vehicle(CARS.porsche, track), at = Autopilot.start(track, 'tour'), camera = new DriveCamera(), last = new Vector3(), rel = new Vector3();
  car.place(at.s, at.d, at.dir, at.y);
  const pilot = new Autopilot(track, 'tour', 60 / 3.6, car, CALM), levels = new Set<string>();
  camera.film = true; camera.snap(car.pose());
  let frames = 0, jumps = 0, t = 0;
  while (!pilot.laps && t < 8000) {
    for (let i = 0; i < 4; i++) car.step(handling.step, pilot.drive(car));
    const dt = handling.step * 4; t += dt; frames++; levels.add(car.level);
    const sight = base.labels.filter(l => Math.hypot(l.x - car.x, l.z - car.z) < 600).sort((a, b) => b.v - a.v)[0] ?? null;
    camera.update(car.pose(), { speed: car.speed, slip: 0, accelForward: car.accelForward, back: false, sight }, dt, p => keepOut(p, car, track, solids));
    const p = camera.camera.position;
    if (buried(p, car.s)) throw new Error(`camera inside something at ${p.toArray().map(v => v.toFixed(1))}, car s=${car.s.toFixed(0)} d=${car.d.toFixed(1)} ${car.level}`);
    rel.set(p.x - car.x, p.y - car.y, p.z - car.z);
    if (frames > 1 && rel.distanceTo(last) > 1.5) jumps++;
    last.copy(rel);
  }
  console.log(`FEEL sightseeing: ${(t / 60).toFixed(0)} min, ${jumps} cuts or jumps in ${frames} frames`);
  expect(pilot.laps).toBe(1); expect([...levels].sort()).toEqual(['deck', 'ground', 'ramp']);
  expect(jumps).toBeLessThan(t / 9);                              // a cut about every 12 s
}, 600000);

it('keeps a camera that the player swings round out of the houses, from every place on the road', () => {
  let near = 0;
  for (let s = track.route.from; s < track.route.to; s += 40) for (const [d, high] of [[10.5, true], [-10.5, true], [28.3, false], [-28.3, false]] as const) {
    if (!high && !track.roadAt(s)) continue;
    const car = new Vehicle(CARS.lamborghini, track); car.place(s, d, Math.sign(d), high ? track.deckY(s) : 0);
    for (let a = 0; a < 6.2; a += 0.4) for (const [r, up] of [[6, 1.8], [14, 5], [22, 14], [22, 24]]) {
      const p = new Vector3(car.x + Math.sin(a) * r, car.y + up, car.z + Math.cos(a) * r), wish = p.clone();
      keepOut(p, car, track, solids);
      expect(buried(p, car.s)).toBe(false);
      if (p.distanceTo(wish) > 1) near++;
    }
  }
  expect(near).toBeGreaterThan(0);
});
