import { type Mesh, Scene } from 'three';
import { expect, it } from 'vitest';
import view from '../src/config/view.json';
import { Jobs } from '../src/core/Jobs';
import { LandmarkView } from '../src/world/landmarks';
import { Kit, type Landmark3D, matt, metal, rect } from '../src/world/landmarks/kit';

/** Stand-in places beside a straight road along z, 100 m apart, with near models of about 10 000 triangles. */
const places = (count: number): Landmark3D[] => Array.from({ length: count }, (_, i) => {
  const x = i % 2 ? 60 : -60, z = i * 100;
  return {
    id: `p${i}`, name: `Place ${i}`, x, z, clear: [rect(x, z, 0, 30, 30)],
    near: kit => { kit.box(x, z, 0, 30, 30, 0, 60, matt(), '#aabbcc'); kit.sheet(70, 70, (u, v) => [x + u * 20, 60 + Math.sin(u * 6) * v * 3, z + v * 20], metal(), i % 3 ? '#fff' : '#ccd'); },
    far: kit => { kit.box(x, z, 0, 30, 30, 0, 60, matt(), '#aabbcc'); },
  };
});

it('builds near models as the car comes, shows one model of each place at a time, and frees them behind', () => {
  const list = places(60), scene = new Scene(), jobs = new Jobs(), models = new LandmarkView(list);
  let freed = 0, most = 0, swaps = 0;
  expect(models.update(0, 0, 1, jobs, () => {})).toBe(false);
  models.open(scene);
  while (!models.ready) { models.update(0, 0, 1, jobs, () => {}); jobs.run(5); }
  const seen = new Map<number, boolean>();
  for (let z = 0; z < 5900; z += 4) {
    models.update(0, z, 1, jobs, () => {}); jobs.run(3);
    for (const g of scene.children.filter(o => o.name === 'landmark-near')) for (const m of g.children as Mesh[]) if (!m.userData.watched) { m.userData.watched = true; m.geometry.addEventListener('dispose', () => freed++); }
    list.forEach((_, i) => {
      const { far, near } = models.seen(i);
      expect(far !== near).toBe(true);
      if (seen.has(i) && seen.get(i) !== near) swaps++;
      seen.set(i, near);
    });
    most = Math.max(most, scene.children.filter(o => o.name === 'landmark-near').length);
  }
  expect(swaps).toBeGreaterThan(60); expect(swaps).toBeLessThanOrEqual(120);            // near once, far once
  expect(freed).toBeGreaterThan(80); expect(most).toBeLessThan(2 * (view.landmarks.near + view.landmarks.hold + view.landmarks.keep + 70) / 100 + 3);
});

it('lays caps the right way up and over the whole ring, whichever way it runs and whatever its shape', () => {
  const dent: [number, number][] = [[0, 0], [10, 0], [2, 2], [0, 10]], shapes: [[number, number][], number][] = [[[[0, 0], [10, 0], [10, 6], [0, 6]], 60], [dent, 20], [[[0, 0], [8, 0], [10, 5], [5, 9], [-1, 5]], 69.5]];
  for (const [ring, size] of shapes) for (const r of [ring, [...ring].reverse()]) for (const down of [false, true]) {
    const g = (new Kit(null).cap(r, 5, matt(), '#fff', down).finish(false).children[0] as Mesh).geometry, p = g.getAttribute('position'), n = g.getAttribute('normal');
    let covered = 0;
    for (let i = 0; i < p.count; i += 3) {
      expect(n.getY(i)).toBeCloseTo(down ? -1 : 1, 6);
      covered += Math.abs((p.getX(i + 1) - p.getX(i)) * (p.getZ(i + 2) - p.getZ(i)) - (p.getX(i + 2) - p.getX(i)) * (p.getZ(i + 1) - p.getZ(i))) / 2;
    }
    expect(covered).toBeCloseTo(size, 4);
  }
});
