import type { Material } from 'three';
import { Track, trackData } from '../../track/Track';
import { type Kit, type Landmark3D, matt, type Ring, type Spot } from './kit';

/** Helpers for what is placed in road coordinates: the bridge, the flyover and what crosses them. */
let road: Track | undefined;
export const track = (): Track => road ??= new Track(trackData);
export const deckY = (s: number): number => track().deckY(s);
/** World point at (s, d) and height y. */
export function at(s: number, d: number, y: number): number[] { const p = track().route.toWorld(s, d); return [p.x, y, p.z]; }
export const ground = (s: number, d: number): Spot => { const p = track().route.toWorld(s, d); return [p.x, p.z]; };
/** Outline along the road from s0 to s1, `half` metres each side of d. */
export function along(s0: number, s1: number, d: number, half: number, step = 30): Ring {
  const n = Math.max(1, Math.ceil((s1 - s0) / step)), s = Array.from({ length: n + 1 }, (_, i) => s0 + (s1 - s0) * i / n);
  return [...s.map(v => ground(v, d - half)), ...s.reverse().map(v => ground(v, d + half))];
}

/** A square bar from a to b, `w` metres thick. `ends` closes it. */
export function beam(kit: Kit, a: number[], b: number[], w: number, material: Material, colour: string, ends = false): void {
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  // Two directions square to the bar.
  const flat = Math.hypot(ux, uz), [px, pz] = flat < 1e-6 ? [1, 0] : [-uz / flat, ux / flat], length = Math.hypot(ux, uy, uz) || 1;
  const q = [(uy * pz) / length, (uz * px - ux * pz) / length, (-uy * px) / length], h = w / 2;
  const corner = (p: number[], i: number, j: number) => [p[0] + px * i * h + q[0] * j * h, p[1] + q[1] * j * h, p[2] + pz * i * h + q[2] * j * h];
  const round = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  for (let k = 0; k < 4; k++) { const [i, j] = round[k], [m, n] = round[(k + 1) % 4]; kit.quad(corner(a, i, j), corner(a, m, n), corner(b, m, n), corner(b, i, j), material, colour); }
  if (ends) for (const p of [a, b]) { const c = round.map(([i, j]) => corner(p, i, j)); kit.quad(c[0], c[1], c[2], c[3], material, colour); }
}

/** A surface that follows the road: `profile` is [d, height] pairs, heights counted from `base(s)`. */
export function sweep(kit: Kit, s0: number, s1: number, profile: [number, number][], base: (s: number) => number, material: Material, colour: string, step = 14): void {
  const n = Math.max(1, Math.ceil((s1 - s0) / step - 1e-6));
  for (let i = 0; i < n; i++) {
    const a = s0 + (s1 - s0) * i / n, b = s0 + (s1 - s0) * (i + 1) / n, ya = base(a), yb = base(b);
    for (let k = 0; k + 1 < profile.length; k++) { const [d0, h0] = profile[k], [d1, h1] = profile[k + 1]; kit.quad(at(a, d0, ya + h0), at(b, d0, yb + h0), at(b, d1, yb + h1), at(a, d1, ya + h1), material, colour); }
  }
}
/** A box standing along the road: from d0 to d1 across, s0 to s1 along, y0 to y1 up. */
export function crate(kit: Kit, s0: number, s1: number, d0: number, d1: number, y0: number, y1: number, material: Material, colour: string, roof = colour): void {
  const ring: Ring = [ground(s0, d0), ground(s0, d1), ground(s1, d1), ground(s1, d0)];
  kit.walls(ring, y0, y1, material, colour).cap(ring, y1, matt(), roof).cap(ring, y0, matt(), colour, true);
}
/** A pier across the road with round ends: `half` metres each side of d = 0, `thick` along the road. */
export function roundPier(kit: Kit, s: number, half: number, thick: number, y0: number, y1: number, material: Material, colour: string, sides = 6): void {
  const r = thick / 2, ring: Ring = [];
  for (const end of [1, -1]) for (let i = 0; i <= sides; i++) { const a = Math.PI * i / sides; ring.push(ground(s + Math.cos(a) * r * end, end * (half - r + Math.sin(a) * r))); }
  kit.walls(ring, y0, y1, material, colour).cap(ring, y1, matt(), colour);
}

/** A landmark of one stretch of road, with one model that is built near and a plainer one far off. */
export function stretch(id: string, name: string, s0: number, s1: number, clear: Ring[], build: (kit: Kit, near: boolean) => void): Landmark3D {
  const [x, z] = ground((s0 + s1) / 2, 0);
  return { id, name, x, z, clear, near: kit => build(kit, true), far: kit => build(kit, false) };
}
