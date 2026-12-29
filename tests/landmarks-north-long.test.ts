import type { Mesh } from 'three';
import { expect, it } from 'vitest';
import view from '../src/config/view.json';
import { Track, trackData } from '../src/track/Track';
import { inside, Kit, type Landmark3D, type Spot } from '../src/world/landmarks/kit';
import { LANDMARKS } from '../src/world/landmarks';
import { MAIDICH } from '../src/world/landmarks/maidich';
import { PHAMVANDONG } from '../src/world/landmarks/phamvandong';
import { GIRDERS, PHAMVANDONG_VIADUCT, PIER, VIADUCT } from '../src/world/landmarks/phamvandong-viaduct';
import { THANGLONG } from '../src/world/landmarks/thanglong';
import { plainUnder } from '../src/world/road-deck';

// A canvas that takes any drawing call: facades and letters are painted when a model is built.
const pen = new Proxy({} as Record<string, unknown>, { get: (o, k) => k === 'measureText' ? (t: string) => ({ width: t.length * 40 }) : k in o ? o[k as string] : () => ({ addColorStop() {} }), set: (o, k, v) => { o[k as string] = v; return true; } });
(globalThis as { document?: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };

const track = new Track(trackData);
const MINE: Landmark3D[] = [...THANGLONG, ...MAIDICH, ...PHAMVANDONG];
const size = (l: Landmark3D, near: boolean) => {
  const kit = new Kit(near ? { board: () => {} } : null);
  (near ? l.near : l.far)(kit);
  const meshes = kit.finish(false).children as Mesh[];
  return { meshes, triangles: meshes.reduce((n, m) => n + m.geometry.getAttribute('position').count / 3, 0) };
};
const built = MINE.map(l => ({ l, near: size(l, true), far: size(l, false) }));

it('stays within the limits of one place', () => {
  for (const { l, near, far } of built) {
    expect(near.triangles, `${l.id} near`).toBeLessThanOrEqual(15000);
    expect(far.triangles, `${l.id} far`).toBeLessThanOrEqual(1200);
    expect(near.triangles, l.id).toBeGreaterThan(0);
    for (const m of near.meshes) expect((m.geometry.getAttribute('position').array as Float32Array).every(Number.isFinite), l.id).toBe(true);
  }
  console.log('near triangles', built.map(b => `${b.l.id}:${b.near.triangles}/${b.far.triangles}`).join(' '));
});

it('keeps within the budget from anywhere on the stretch', () => {
  const reach = view.landmarks.near * view.quality.high.landmarks + 60 + view.landmarks.hold;
  let most = 0, calls = 0, at = 0;
  for (let s = -9220; s <= 0; s += 50) {
    const p = track.route.toWorld(s, 6), seen = built.filter(b => Math.hypot(b.l.x - p.x, b.l.z - p.z) < reach);
    const triangles = built.reduce((n, b) => n + (seen.includes(b) ? b.near.triangles : b.far.triangles), 0), meshes = seen.reduce((n, b) => n + b.near.meshes.length, 0);
    if (triangles > most) { most = triangles; at = s; }
    calls = Math.max(calls, meshes);
  }
  console.log(`worst: ${most} triangles at s ${at}, ${calls} near meshes`);
  expect(most).toBeLessThan(300000);
  expect(calls).toBeLessThan(120);
});

it('leaves the road free: nothing in the air a car drives through', () => {
  const bad: string[] = [];
  for (const { l, near } of built) for (const m of near.meshes) {
    const p = m.geometry.getAttribute('position');
    // Corners, middles of edges and the middle of every triangle.
    for (let i = 0; i < p.count; i += 3) for (const [a, b, c] of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [1 / 3, 1 / 3, 1 / 3]]) {
      const mix = (k: 'getX' | 'getY' | 'getZ') => p[k](i) * a + p[k](i + 1) * b + p[k](i + 2) * c, x = mix('getX'), y = mix('getY'), z = mix('getZ');
      if (y > 30) continue;
      const { s, d } = track.route.project(x, z);
      if (s < -9220 || s > 13 || Math.abs(d) > 34) continue;
      const deck = track.deckY(s);
      const onDeck = Math.abs(d) < 11.4 && y > deck + 0.15 && y < deck + 4.5;
      // The ground road, beside the strip in the middle and the walls of the main road, where there is one.
      const onGround = !!track.roadAt(s) && Math.abs(d) > Math.max(12.15, track.medianEdge(Math.sign(d) || 1, s) + 0.05) && y > 0.2 && y < 4.6;
      if (onDeck || onGround) bad.push(`${l.id} s ${s.toFixed(0)} d ${d.toFixed(1)} y ${y.toFixed(1)}`);
    }
  }
  expect([...new Set(bad)].slice(0, 12)).toEqual([]);
});

it('takes the underside of the two bridges over from the road', () => {
  const plain = plainUnder(track);
  for (const [a, b] of [[-9220, -5920], VIADUCT, [-878, -303]]) expect(plain.filter(([c, d]) => Math.min(b, d) - Math.max(a, c) > 1)).toEqual([]);
  expect(plain.some(([c, d]) => c < 1000 && d > 1000)).toBe(true);
});

it('clears ground that no other landmark clears', () => {
  const overlaps: string[] = [];
  const points = (ring: Spot[]): Spot[] => ring.flatMap((p, i) => { const q = ring[(i + 1) % ring.length]; return [[p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25], [p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]] as Spot[]; });
  const middle = (r: Spot[]): Spot => [r.reduce((n, p) => n + p[0], 0) / r.length, r.reduce((n, p) => n + p[1], 0) / r.length];
  const shrunk = (r: Spot[]): Spot[] => { const [x, z] = middle(r); return r.map(([a, b]) => { const l = Math.hypot(a - x, b - z) || 1, k = Math.max(0, 1 - 1.5 / l); return [x + (a - x) * k, z + (b - z) * k]; }); };
  const same = (a: Landmark3D, b: Landmark3D) => a.name === b.name;
  for (const a of MINE) for (const b of LANDMARKS) {
    if (a === b || same(a, b)) continue;
    for (const p of a.clear) for (const q of b.clear) if (points(shrunk(p)).some(v => inside(v, q))) overlaps.push(`${a.id} in ${b.id}`);
  }
  expect([...new Set(overlaps)]).toEqual([]);
});

it('stands what is not a bridge at least 35.5 m from the middle of the road', () => {
  const near: string[] = [];
  for (const l of [...PHAMVANDONG.filter(x => !PHAMVANDONG_VIADUCT.includes(x)), ...MAIDICH.filter(x => !x.id.startsWith('maidich') && x.id !== 'ga-dai-hoc-quoc-gia')]) for (const m of size(l, true).meshes) {
    const p = m.geometry.getAttribute('position');
    for (let i = 0; i < p.count; i++) { const { d } = track.route.project(p.getX(i), p.getZ(i)); if (Math.abs(d) < 35.5) { near.push(`${l.id} d ${d.toFixed(1)}`); break; } }
  }
  expect([...new Set(near)]).toEqual([]);
});

it('stands a column of Phạm Văn Đồng round every collision post, and nothing wider at car height', () => {
  const [w, t] = PIER.column, piers = track.piers.filter(s => s >= VIADUCT[0] && s < VIADUCT[1]);
  const posts = track.posts.filter(p => p.s >= VIADUCT[0] && p.s < VIADUCT[1] && piers.includes(p.s));
  expect(piers.length).toBeGreaterThan(80);
  for (const p of posts) { expect(Math.abs(p.d) + p.radius).toBeLessThanOrEqual(w + 0.1); expect(p.radius).toBeLessThanOrEqual(t + 0.1); }
  const low: number[] = [], found = new Set<number>();
  for (const l of PHAMVANDONG_VIADUCT) for (const m of size(l, true).meshes) {
    const v = m.geometry.getAttribute('position');
    for (let i = 0; i < v.count; i++) {
      const { s, d } = track.route.project(v.getX(i), v.getZ(i));
      // Feet of the columns, on piers high enough to have one.
      if (v.getY(i) > 0.05 || track.deckY(s) < 6) continue;
      const pier = piers.find(q => Math.abs(q - s) < t + 0.3);
      if (pier !== undefined) { found.add(pier); low.push(Math.abs(d)); }
    }
  }
  expect(found.size).toBe(piers.filter(s => track.deckY(s) >= 6.1).length);
  expect(Math.max(...low)).toBeLessThanOrEqual(w + 0.05);
  expect(Math.max(...GIRDERS.map(Math.abs))).toBeLessThan(track.data.deck.halfWidth);
});
