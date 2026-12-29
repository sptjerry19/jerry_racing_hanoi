import {
  BufferAttribute, BufferGeometry, Color, Group, type Material, Mesh, MeshStandardMaterial,
  RepeatWrapping, ShapeUtils, SRGBColorSpace, Texture, Vector2,
} from 'three';
import { Floats } from '../../core/Floats';
import { litWindows } from '../night';
import type { SignLook } from '../SignPen';

/** World position: x east, z south, metres. */
export type Spot = [x: number, z: number];
export type Ring = Spot[];
type Paint = string | Color;

/** A well-known place modelled by hand. It replaces the plain blocks of the map inside `clear`. */
export interface Landmark3D {
  id: string;
  name: string;
  /** Middle, for the distance that picks the level of detail. */
  x: number; z: number;
  /** Outlines within which the map's own blocks, signs and shop fronts are left out. */
  clear: Ring[];
  /** Seen from the road close by: up to about 15 000 triangles and 5 materials. Signs belong here only. */
  near: (kit: Kit) => void;
  /** Seen from far away: the same outline against the sky with a few hundred triangles. */
  far: (kit: Kit) => void;
}

interface SkinOptions {
  /** Metres covered by one repeat, across and up. */
  size: [number, number];
  /** Canvas size, powers of two, 512 or less unless it carries lettering. */
  px?: [number, number];
  draw: (c: CanvasRenderingContext2D, width: number, height: number) => void;
  roughness?: number; metalness?: number; env?: number;
  /** Nobody lives behind it: no lit windows at night. */
  dark?: boolean;
}
const skins = new Map<string, Material>();
/** Facades that have a material but no picture yet, while `later` is on. */
const undrawn = new Map<Material, () => void>();
let later = false;
/** Run `build` without drawing the new facades it asks for: call `drawSkin` for each of its materials afterwards. Spreads the work over frames. */
export function skinsLater(build: () => void): void { later = true; try { build(); } finally { later = false; } }
/** Draw a facade that was put off. False when there was nothing to do. */
export function drawSkin(m: Material): boolean { const draw = undrawn.get(m); if (!draw) return false; undrawn.delete(m); draw(); return true; }
/** A drawn facade, shared by name: walls get UVs in metres, so windows keep their real size. Vertex colours tint it. */
export function skin(name: string, options: SkinOptions): Material {
  let m = skins.get(name);
  if (m) return m;
  const [w, h] = options.px ?? [512, 512], canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const map = new Texture(canvas);
  map.wrapS = map.wrapT = RepeatWrapping; map.repeat.set(1 / options.size[0], 1 / options.size[1]);
  map.colorSpace = SRGBColorSpace; map.anisotropy = 16;
  m = new MeshStandardMaterial({ map, vertexColors: true, roughness: options.roughness ?? 0.85, metalness: options.metalness ?? 0, envMapIntensity: options.env ?? 1 });
  if (!options.dark) litWindows(m as MeshStandardMaterial, null, (options.roughness ?? 1) < 0.3);
  skins.set(name, m);
  const draw = () => { options.draw(canvas.getContext('2d')!, w, h); map.needsUpdate = true; };
  if (later) undrawn.set(m, draw); else draw();
  return m;
}
const plain = (name: string, roughness: number, metalness: number, env = 1): Material => {
  let m = skins.get(name);
  if (!m) skins.set(name, m = new MeshStandardMaterial({ vertexColors: true, roughness, metalness, envMapIntensity: env, side: 2 }));
  return m;
};
/** Untextured materials, coloured per surface. Prefer these: they are shared by every landmark. */
export const matt = (): Material => plain('matt', 0.9, 0);
export const metal = (): Material => plain('metal', 0.4, 0.6);
export const glass = (): Material => plain('glass', 0.12, 0.4, 1.6);

class Bucket { readonly position = new Floats(); readonly normal = new Floats(); readonly uv = new Floats(); readonly colour = new Floats(); }
/** Colours by their text: reading one is slow, and a landmark names the same few thousands of times. */
const paints = new Map<string, Color>();
const paintOf = (p: Paint): Color => { if (typeof p !== 'string') return p; let c = paints.get(p); if (!c) paints.set(p, c = new Color(p)); return c; };
/** What a kit writes on: SignPen or a sheet of the landmark's own. */
interface Pen { board(text: string, look: SignLook, at: { x: number; y: number; z: number; nx: number; nz: number }, height: number): void }

/** Collects the surfaces of one landmark, one mesh per material. Rings may run either way round. */
export class Kit {
  private readonly buckets = new Map<Material, Bucket>();
  /** `pen` takes the lettering; null at the far level. */
  constructor(private readonly pen: Pen | null) {}
  /** Materials used so far. */
  get materials(): Material[] { return [...this.buckets.keys()]; }

  /** Triangle with a flat normal. Corners anticlockwise seen from outside, as [x, y, z, u, v]. */
  tri(a: number[], b: number[], c: number[], material: Material, colour: Paint = '#fff'): this {
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const size = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (size < 1e-9) return this;
    nx /= size; ny /= size; nz /= size;
    let k = this.buckets.get(material); if (!k) this.buckets.set(material, k = new Bucket());
    const { r, g, b: blue } = paintOf(colour);
    for (const p of [a, b, c]) { k.position.push3(p[0], p[1], p[2]); k.normal.push3(nx, ny, nz); k.uv.push2(p[3] ?? p[0], p[4] ?? p[2]); k.colour.push3(r, g, blue); }
    return this;
  }
  /** Four corners anticlockwise seen from outside. */
  quad(a: number[], b: number[], c: number[], d: number[], material: Material, colour?: Paint): this { return this.tri(a, b, c, material, colour).tri(a, c, d, material, colour); }

  /** Upright walls round a ring, or along an open line (then the outside is to its left walking with x east and z south drawn downwards; use both ways round if unsure). */
  walls(ring: Ring, y0: number, y1: number, material: Material, colour?: Paint, open = false): this { return this.loft(open ? ring : outward(ring), y0, open ? ring : outward(ring), y1, material, colour, open); }
  /** Sloping walls from one ring up to another with as many corners in the same order. Heights may differ per corner. */
  loft(low: Ring, y0: number | number[], high: Ring, y1: number | number[], material: Material, colour?: Paint, open = false): this {
    if (!open && area(low) < 0) { low = [...low].reverse(); high = [...high].reverse(); if (Array.isArray(y0)) y0 = [...y0].reverse(); if (Array.isArray(y1)) y1 = [...y1].reverse(); }
    const at = (y: number | number[], i: number) => typeof y === 'number' ? y : y[i], n = low.length;
    let run = 0;
    for (let i = 0; i < n - (open ? 1 : 0); i++) {
      const j = (i + 1) % n, size = Math.hypot(low[j][0] - low[i][0], low[j][1] - low[i][1]) || Math.hypot(high[j][0] - high[i][0], high[j][1] - high[i][1]);
      const p = (r: Ring, y: number | number[], k: number, u: number) => [r[k][0], at(y, k), r[k][1], u, at(y, k)];
      this.quad(p(low, y0, j, run + size), p(low, y0, i, run), p(high, y1, i, run), p(high, y1, j, run + size), material, colour);
      run += size;
    }
    return this;
  }
  /** Level surface over a ring, facing up or down. */
  cap(ring: Ring, y: number, material: Material, colour?: Paint, down = false): this {
    const r = outward(ring);
    for (const [a, b, c] of convex4(r) ? [[0, 1, 2], [0, 2, 3]] : ShapeUtils.triangulateShape(r.map(([x, z]) => new Vector2(x, z)), [])) {
      const p = (i: number) => [r[i][0], y, r[i][1]];
      if (down) this.tri(p(a), p(b), p(c), material, colour); else this.tri(p(a), p(c), p(b), material, colour);
    }
    return this;
  }
  /** Block with walls and a flat roof. */
  prism(ring: Ring, y0: number, y1: number, wall: Material, colour?: Paint, roof: Material = matt(), roofColour: Paint = '#9b9b96'): this { return this.walls(ring, y0, y1, wall, colour).cap(ring, y1, roof, roofColour); }
  /** Block of `width` across and `depth` along the direction `turn` (0 faces +z, larger turns left, as a car's heading). */
  box(x: number, z: number, turn: number, width: number, depth: number, y0: number, y1: number, wall: Material, colour?: Paint, roof?: Material, roofColour?: Paint): this {
    return this.prism(rect(x, z, turn, width, depth), y0, y1, wall, colour, roof ?? matt(), roofColour ?? colour ?? '#9b9b96');
  }
  /** Curved surface: `at(u, v)` for u and v from 0 to 1. `matt()`, `metal()` and `glass()` show both faces. */
  sheet(nu: number, nv: number, at: (u: number, v: number) => [x: number, y: number, z: number], material: Material, colour?: Paint): this {
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) this.quad(at(i / nu, j / nv), at((i + 1) / nu, j / nv), at((i + 1) / nu, (j + 1) / nv), at(i / nu, (j + 1) / nv), material, colour);
    return this;
  }
  /** Board with a text, facing (nx, nz), its middle at height y. Real names only. */
  sign(text: string, look: SignLook, at: { x: number; y: number; z: number; nx: number; nz: number }, height: number): this { this.pen?.board(text, look, at, height); return this; }

  finish(shadow: boolean): Group {
    const group = new Group();
    for (const [material, b] of this.buckets) {
      const g = new BufferGeometry();
      for (const [name, data, size] of [['position', b.position, 3], ['normal', b.normal, 3], ['uv', b.uv, 2], ['color', b.colour, 3]] as const) g.setAttribute(name, new BufferAttribute(data.take(), size));
      g.computeBoundingSphere();
      const mesh = new Mesh(g, material);
      mesh.castShadow = shadow; mesh.receiveShadow = shadow; mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
    return group;
  }
}

export const area = (r: Ring): number => r.reduce((sum, [x, z], i) => { const [p, q] = r[(i + 1) % r.length]; return sum + x * q - p * z; }, 0) / 2;
const outward = (r: Ring): Ring => area(r) < 0 ? [...r].reverse() : r;
export const middle = (r: Ring): Spot => [r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length];
/** Four corners without a dent, in the order `outward` gives: most caps, and much quicker to cut than the general case. */
const convex4 = (r: Ring): boolean => r.length === 4 && r.every(([x, z], i) => { const a = r[(i + 1) % 4], b = r[(i + 2) % 4]; return (a[0] - x) * (b[1] - a[1]) - (a[1] - z) * (b[0] - a[0]) > 0; });
/** Rectangle: `width` across and `depth` along the direction `turn`. */
export const rect = (x: number, z: number, turn: number, width: number, depth: number): Ring =>
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const p = a * width / 2, q = b * depth / 2; return [x - Math.cos(turn) * p + Math.sin(turn) * q, z + Math.sin(turn) * p + Math.cos(turn) * q]; });
export const circle = (x: number, z: number, radius: number, n = 32, stretch = 1, turn = 0): Ring =>
  Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI, p = Math.cos(a) * radius, q = Math.sin(a) * radius * stretch; return [x + p * Math.cos(turn) + q * Math.sin(turn), z - p * Math.sin(turn) + q * Math.cos(turn)]; });
/** Move the corners towards the middle: 1 keeps the ring, 0.5 halves it. */
export const scaled = (r: Ring, k: number, about: Spot = middle(r)): Ring => r.map(([x, z]) => [about[0] + (x - about[0]) * k, about[1] + (z - about[1]) * k]);
/** Move every wall by `by` metres, out if positive. For corners that are not too sharp. */
export function offset(ring: Ring, by: number): Ring {
  const r = outward(ring), n = r.length;
  const normal = (i: number): Spot => { const a = r[i], b = r[(i + 1) % n], size = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / size, -(b[0] - a[0]) / size]; };
  return r.map(([x, z], i) => { const a = normal((i + n - 1) % n), b = normal(i), k = by / Math.max(0.3, 1 + a[0] * b[0] + a[1] * b[1]); return [x + (a[0] + b[0]) * k, z + (a[1] + b[1]) * k]; });
}
export function inside([x, z]: Spot, r: Ring): boolean {
  let hit = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > z !== r[j][1] > z && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) hit = !hit;
  return hit;
}
