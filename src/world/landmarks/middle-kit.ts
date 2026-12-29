import { DoubleSide, type MeshStandardMaterial } from 'three';
import { mulberry32 } from '../../core/rng';
import { glass, inside, type Kit, matt, metal, type Ring, skin, type Spot } from './kit';

// Phạm Hùng and Khuất Duy Tiến run dead straight from s 2300 to 4000, so a place beside them is a plain sum.
const TURN = 0.65, SIN = Math.sin(TURN), COS = Math.cos(TURN);
/** World position of a place given along and beside this straight stretch of the road; under a metre off the true centre line. */
export const sd = (s: number, d: number): Spot => [614.635 + (s - 2900) * SIN - d * COS, 940.859 + (s - 2900) * COS + d * SIN];
/** Rectangle between two stations and two distances from the centre line. */
export const plot = (s0: number, s1: number, d0: number, d1: number): Ring => [sd(s0, d0), sd(s1, d0), sd(s1, d1), sd(s0, d1)];
export const ring = (points: [s: number, d: number][]): Ring => points.map(([s, d]) => sd(s, d));
/** Heading of the road, for `rect` and `Kit.box`: depth then runs along it. */
export const ALONG = TURN;

type Draw = (c: CanvasRenderingContext2D, width: number, height: number, box: (colour: string, x: number, y: number, w: number, h: number) => void) => void;
/** A drawn surface whose UVs count tiles instead of metres, for `clad` and `strip`. `glow` lifts it out of the shade by that share of its own colour. */
export function tile(name: string, px: [number, number], draw: Draw, look: { roughness?: number; metalness?: number; env?: number; both?: boolean; size?: [number, number]; glow?: number } = {}): MeshStandardMaterial {
  const m = skin(`middle ${name}`, { size: [1, 1], px, ...look, draw: (c, w, h) => draw(c, w, h, (colour, x, y, a, b) => { c.fillStyle = colour; c.fillRect(x, y, a, b); }) }) as MeshStandardMaterial;
  if (look.both) m.side = DoubleSide;
  if (look.glow) { m.emissive.set('#fff'); m.emissiveMap = m.map; m.emissiveIntensity = look.glow; }
  return m;
}

/** Walls whose bays and floors come out whole on every side. A ring may run either way round. */
export function clad(k: Kit, r: Ring, y0: number, y1: number, material: MeshStandardMaterial, bay: number, floor: number, colour?: string): void {
  const area = r.reduce((sum, [x, z], i) => { const [p, q] = r[(i + 1) % r.length]; return sum + x * q - p * z; }, 0), c = area < 0 ? [...r].reverse() : r, rows = Math.max(1, Math.round((y1 - y0) / floor));
  c.forEach((a, i) => {
    const b = c[(i + 1) % c.length], bays = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / bay));
    k.quad([b[0], y0, b[1], bays, 0], [a[0], y0, a[1], 0, 0], [a[0], y1, a[1], 0, rows], [b[0], y1, b[1], bays, rows], material, colour);
  });
}
/** Surface between two lines of as many points, `u` tiles along and `v` across. Shows the side from which `low` runs right to left; `flip` turns it over. */
export function strip(k: Kit, low: number[][], high: number[][], material: MeshStandardMaterial, u: number, v: number, colour?: string, flip = false): void {
  for (let i = 0; i + 1 < low.length; i++) {
    const p = (r: number[][], j: number, w: number) => [r[j][0], r[j][1], r[j][2], j / (low.length - 1) * u, w];
    const q = [p(low, i + 1, 0), p(low, i, 0), p(high, i, v), p(high, i + 1, v)]; if (flip) q.reverse();
    k.quad(q[0], q[1], q[2], q[3], material, colour);
  }
}

/** Ground layers for `Kit.cap`, pulled towards the eye one after the other so that they never flicker on top of each other. */
const ground = (name: string, n: number, draw: Draw, look?: Parameters<typeof tile>[3]) => (): MeshStandardMaterial => {
  const m = tile(name, [256, 256], draw, { size: [8, 8], ...look }); m.polygonOffset = true; m.polygonOffsetFactor = -n; m.polygonOffsetUnits = -n * 4;
  return m;
};
const speckle = (seed: number, base: string, dots: string[], n: number, size: number): Draw => (_c, w, h, box) => { const r = mulberry32(seed); box(base, 0, 0, w, h); for (let i = 0; i < n; i++) box(dots[i % dots.length], r() * w, r() * h, size * (0.5 + r()), size * (0.5 + r())); };
const grass = speckle(5, '#7b9756', ['#80a05a', '#76924f', '#849f5e', '#718d4d'], 2600, 4);
export const lawn = ground('lawn', 1, grass, { roughness: 1 });
/** Beds of grass laid into paving. */
export const turf = ground('turf', 5, grass, { roughness: 1 });
export const paving = ground('paving', 2, (c, w, h, box) => { speckle(6, '#b9b4a9', ['#beb9ae', '#b4afa4'], 500, 9)(c, w, h, box); for (let i = 0; i < 8; i++) { box('#a5a096', 0, i * 32, w, 1); box('#a5a096', i * 32, 0, 1, h); } });
/** One large slab of the square: rings of brick round a dark drain. Repeats every 10.4 m. */
export const slabs = ground('slabs', 3, (_c, w, h, box) => { ['#d9b3a2', '#d3c08e', '#c4b083', '#d6c596', '#c0ab7e', '#d2bf90'].forEach((v, i) => box(v, i * 21, i * 21, w - i * 42, h - i * 42)); box('#6a625a', w / 2 - 9, h / 2 - 9, 18, 18); });
export const asphalt = ground('asphalt', 3, speckle(7, '#66686a', ['#6a6c6e', '#626466', '#6d6f71'], 1500, 3), { roughness: 0.95 });
export const pond = ground('pond', 4, speckle(8, '#4b6a5c', ['#527263', '#456455'], 60, 40), { roughness: 0.1, metalness: 0.1, env: 1.3 });

/** Coarse lathe: 6 sides through [height, radius] steps, closed at both ends. */
function lathe(k: Kit, x: number, z: number, steps: [y: number, r: number][], n: number, turn: number, colour: string, material = matt(), rough = 0): void {
  const p = ([y, r0]: [number, number], i: number) => { const a = turn + i / n * 2 * Math.PI, r = r0 * (1 + rough * Math.sin(turn * 9 + i % n * 2.4 + y * 1.7)); return [x + Math.sin(a) * r, y, z + Math.cos(a) * r]; };
  for (let j = 0; j + 1 < steps.length; j++) for (let i = 0; i < n; i++) k.quad(p(steps[j], i), p(steps[j], i + 1), p(steps[j + 1], i + 1), p(steps[j + 1], i), material, colour);
}
export const post = (k: Kit, x: number, z: number, y0: number, y1: number, r0: number, r1 = r0, colour = '#8f979d', n = 6, material = metal()): void => lathe(k, x, z, [[y0, r0], [y1, r1], [y1, 0]], n, 0, colour, material);

const LEAVES = ['#5c7d42', '#6b8a49', '#54733d', '#7a9650', '#648346'];
/** Leafy tree of `h` metres: about 60 triangles, or 30 when `plain`. */
export function tree(k: Kit, x: number, z: number, h: number, number: number, plain = false): void {
  const seed = Math.abs(Math.round(number));
  const r = h * (0.3 + seed % 7 * 0.015), low = h * 0.28, colour = LEAVES[seed % LEAVES.length], turn = seed * 0.7;
  if (plain) { lathe(k, x, z, [[low * 0.7, r * 0.6], [h * 0.6, r * 1.05], [h * 0.9, r * 0.5], [h, 0]], 5, turn, colour, matt(), 0.12); return; }
  lathe(k, x, z, [[0, 0.2], [low + 0.5, 0.13]], 3, turn, '#6f6152');
  lathe(k, x, z, [[low, r * 0.3], [low + h * 0.16, r * 0.95], [h * 0.68, r], [h * 0.92, r * 0.55], [h, 0]], 7, turn, colour, matt(), 0.16);
}
/** Royal palm: about 45 triangles. */
export function palm(k: Kit, x: number, z: number, h: number, seed: number): void {
  lathe(k, x, z, [[0, 0.26], [h, 0.14]], 4, seed, '#a39a88');
  for (let i = 0; i < 8; i++) {
    const a = seed + i * 0.785, long = 2.6 + (seed * 7 + i) % 3 * 0.35, s = Math.sin(a), c = Math.cos(a), rise = i % 2 ? 0.9 : 0.3;
    const at = (f: number, y: number, w: number) => [x + s * long * f - c * w, y, z + c * long * f + s * w], y = h + rise;
    k.quad(at(0, h, -0.1), at(0, h, 0.1), at(0.55, y, 0.42), at(0.55, y, -0.42), matt(), i % 2 ? '#5f8142' : '#6d8f4b').tri(at(0.55, y, -0.42), at(0.55, y, 0.42), at(1, y - 1.5, 0), matt(), '#587a3e');
  }
}
/** Flagpole with a red flag blowing along (fx, fz). */
export function flag(k: Kit, x: number, z: number, h: number, size: number, fx: number, fz: number, star = false): void {
  post(k, x, z, 0, h, 0.1, 0.06, '#d5d9db', 4);
  const p = (u: number, y: number) => [x + fx * u * size - fz * Math.sin(u * 5) * 0.22 * size, h - 0.2 - y * size * 0.66 - u * size * 0.18, z + fz * u * size + fx * Math.sin(u * 5) * 0.22 * size];
  for (let i = 0; i < 3; i++) k.quad(p(i / 3, 1), p((i + 1) / 3, 1), p((i + 1) / 3, 0), p(i / 3, 0), matt(), '#d3201f');
  if (star) for (const side of [1, -1]) for (let i = 0; i < 5; i++) {
    const q = (a: number, r: number) => { const u = 0.5 + Math.sin(a) * r, [X, Y, Z] = p(u, 0.5 - Math.cos(a) * r * 1.5); return [X - fz * 0.05 * side, Y, Z + fx * 0.05 * side]; }, a = i * 1.2566;
    k.tri(q(a, 0.24), q(a + 2.5133, 0.09), q(a - 2.5133, 0.09), matt(), '#f8d21c');
  }
}
/** Park lamp with four white globes, as along Phạm Hùng. */
export function globeLamp(k: Kit, x: number, z: number): void {
  post(k, x, z, 0, 5, 0.12, 0.08, '#2f3436', 5);
  for (const [dx, dz, y] of [[0, 0, 5.3], [0.7, 0, 4.7], [-0.35, 0.6, 4.7], [-0.35, -0.6, 4.7]]) lathe(k, x + dx, z + dz, [[y - 0.3, 0], [y, 0.3], [y + 0.3, 0]], 6, 0, '#f3f1ea');
}
/** Scatters places over a stretch of ground, about `gap` metres apart, away from everything in `avoid`. */
export function scatter(s0: number, s1: number, d0: number, d1: number, gap: number, seed: number, avoid: Ring[], put: (x: number, z: number, n: number, d: number) => void): void {
  const r = mulberry32(seed);
  for (let s = s0; s < s1; s += gap) for (let d = d0; d < d1; d += gap) {
    const p = sd(s + r() * gap * 0.85, d + r() * gap * 0.85), n = Math.floor(r() * 997);
    if (r() < 0.86 && !avoid.some(a => inside(p, a))) put(p[0], p[1], n, d);
  }
}
/** Parked car, 4.4 m along `turn`. */
export function car(k: Kit, x: number, z: number, turn: number, n: number): void {
  const colour = ['#c9cccd', '#5d646a', '#9aa1a5', '#8d3a34', '#b8bcbe'][n % 5];
  k.box(x, z, turn, 1.8, 4.4, 0.3, 0.95, matt(), colour).box(x, z, turn, 1.6, 2.3, 0.95, 1.45, glass(), '#5b6971', matt(), colour);
}
/** Low iron railing on posts with a clipped hedge behind it, from s0 to s1 at distance d. */
export function railing(k: Kit, s0: number, s1: number, d: number): void {
  const [x, z] = sd((s0 + s1) / 2, d), long = s1 - s0, [u, v] = sd((s0 + s1) / 2, d + 1.6);
  for (const y of [0.45, 1.05, 1.65]) k.box(x, z, ALONG, 0.06, long, y, y + 0.07, matt(), '#3b4244');
  for (let i = 0; i <= long / 3; i++) k.box(...sd(s0 + i * 3, d), ALONG, 0.14, 0.14, 0, 1.85, matt(), '#3b4244');
  k.box(u, v, ALONG, 1.3, long, 0, 0.75, matt(), '#55763f');
}
