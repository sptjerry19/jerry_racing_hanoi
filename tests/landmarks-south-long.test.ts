import { type BufferGeometry, type Mesh } from 'three';
import { beforeAll, expect, it } from 'vitest';
import { LANDMARKS } from '../src/world/landmarks';
import { inside, Kit, type Landmark3D, type Ring, skinsLater } from '../src/world/landmarks/kit';
import { SOUTH_LONG } from '../src/world/landmarks/linhdam-south-long';
import { INTERCHANGE, RAMP } from '../src/world/landmarks/phapvan';
import { ENDS, PIERS, THANH_TRI_SECTION, THANHTRI } from '../src/world/landmarks/thanhtri';
import { TRACK } from '../src/world/landmarks/thanhtri-parts';
import { ownUnderside, plainUnder } from '../src/world/road-deck';

beforeAll(() => { globalThis.document ??= { createElement: () => ({ getContext: () => null }) } as unknown as Document; });

/** Corners of a model, and its triangles. */
function build(l: Landmark3D, level: 'near' | 'far'): { points: { s: number; d: number; y: number }[]; triangles: number; meshes: number } {
  const kit = new Kit(null);
  skinsLater(() => l[level](kit));
  const meshes = kit.finish(false).children as Mesh<BufferGeometry>[], points: { s: number; d: number; y: number }[] = [];
  let triangles = 0, hint: number | undefined;
  for (const m of meshes) {
    const p = m.geometry.getAttribute('position');
    triangles += p.count / 3;
    for (let i = 0; i < p.count; i++) { const q = TRACK.route.project(p.getX(i), p.getZ(i), hint); hint = q.s; points.push({ s: q.s, d: q.d, y: p.getY(i) }); }
  }
  return { points, triangles, meshes: meshes.length };
}
const places = () => SOUTH_LONG.filter(l => !l.id.startsWith('thanh-tri'));

it('keeps every place outside the road, or above it', () => {
  for (const l of places()) {
    const { points } = build(l, 'near'), ramp = l.id === 'nut-giao-phap-van';
    const bad = points.filter(p => ramp
      // Beside the elevated road a ramp may hang over the median strip or pass high over the ground road.
      ? Math.abs(p.d) < 11.8 || Math.abs(p.d) > 19.6 && Math.abs(p.d) < 34.5 && p.y < 3.9
      : Math.abs(p.d) < 35.5);
    expect(bad.slice(0, 3).map(p => `${l.id} s ${p.s.toFixed(0)} d ${p.d.toFixed(1)} y ${p.y.toFixed(1)}`)).toEqual([]);
  }
});

it('leaves the lanes of Cầu Thanh Trì free and hangs its girders under them', () => {
  expect(ownUnderside.has(THANH_TRI_SECTION)).toBe(true);
  expect(plainUnder(TRACK).filter(([a, b]) => a < ENDS[1] && b > ENDS[0])).toEqual([]);
  for (const l of THANHTRI) for (const p of build(l, 'near').points)
    if (Math.abs(p.d) < 11.45 && p.y > Math.max(-0.05, TRACK.deckY(p.s) - 0.4)) throw new Error(`${l.id}: s ${p.s.toFixed(0)} d ${p.d.toFixed(2)} y ${p.y.toFixed(2)}`);
});

it('stands the bridge on piers from one bank to the other, wide apart over the water', () => {
  const [a, b] = ENDS;
  expect(b - a).toBeGreaterThan(3000);
  expect(PIERS.length).toBeGreaterThan(40);
  for (let i = 1; i < PIERS.length; i++) expect(PIERS[i] - PIERS[i - 1]).toBeLessThanOrEqual(130);
  expect(Math.max(...PIERS.slice(1).map((s, i) => s - PIERS[i]))).toBe(130);
});

it('stays within the sizes a model may have', () => {
  for (const l of SOUTH_LONG) {
    const near = build(l, 'near'), far = build(l, 'far');
    expect.soft(near.triangles, `${l.id} near`).toBeLessThanOrEqual(15000);
    expect.soft(far.triangles, `${l.id} far`).toBeLessThanOrEqual(3000);
    expect.soft(near.meshes, `${l.id} materials`).toBeLessThanOrEqual(6);
  }
});

it('does not let two places stand in each other', () => {
  const corners = (r: Ring) => r.flatMap(([x, z], i) => { const [p, q] = r[(i + 1) % r.length]; return [0, 0.25, 0.5, 0.75].map((t): [number, number] => [x + (p - x) * t, z + (q - z) * t]); });
  const bad: string[] = [];
  for (const a of SOUTH_LONG) for (const b of LANDMARKS) if (a !== b && !(a.id.startsWith('thanh-tri') && b.id.startsWith('thanh-tri'))) {
    if (a.clear.some(r => corners(r).some(p => b.clear.some(o => inside(p, o))))) bad.push(`${a.id} in ${b.id}`);
  }
  expect(bad).toEqual([]);
});

it('reports the sizes, and what the ramps leave out', () => {
  const rows = SOUTH_LONG.map(l => `${l.id} ${build(l, 'near').triangles}/${build(l, 'far').triangles}/${build(l, 'near').meshes}`);
  console.log(rows.join(' | '));
  console.log(INTERCHANGE.map(r => `${r.filter(p => p.drawn).length}/${r.length} pts, top ${Math.max(...r.map(p => p.y)).toFixed(1)} end ${r[r.length - 1].y.toFixed(1)}`).join(' ; '), RAMP.half);
});
