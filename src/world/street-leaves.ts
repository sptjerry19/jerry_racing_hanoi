import { type BufferAttribute, DataTexture, IcosahedronGeometry, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, RGBAFormat, SRGBColorSpace } from 'three';
import { mulberry32 } from '../core/rng';
import { Shape } from './street-kit';

/** Quarters of the leaf picture: big hanging leaves, fine leaves in a flat spray, a palm frond, and a closed wall of leaves. */
const CELL = { broad: [0, 0.5, 0.5, 1], fine: [0.5, 0.5, 1, 1], frond: [0, 0, 0.5, 0.5], full: [0.52, 0.02, 0.98, 0.48] } as const satisfies Record<string, [number, number, number, number]>;
type Cell = keyof typeof CELL;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

function leafPicture(): DataTexture {
  const size = 512, half = size / 2, canvas = document.createElement('canvas'), random = mulberry32(5);
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d', { willReadFrequently: true })!;
  const leaf = (x: number, y: number, long: number, wide: number, turn: number, light: number) => {
    c.save(); c.translate(x, y); c.rotate(turn);
    c.fillStyle = `rgb(${light * 0.98},${light},${light * 0.84})`; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(long * 0.45, -wide, long, 0); c.quadraticCurveTo(long * 0.45, wide, 0, 0); c.fill();
    c.strokeStyle = 'rgba(255,255,220,.25)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, 0); c.lineTo(long * 0.9, 0); c.stroke(); c.restore();
  };
  const within = (x: number, y: number, draw: () => void) => { c.save(); c.beginPath(); c.rect(x, y, half, half); c.clip(); c.translate(x, y); draw(); c.restore(); };
  within(0, 0, () => {
    for (let i = 0; i < 170; i++) {
      const a = random() * 7, r = Math.sqrt(random()) * 98, x = half / 2 + Math.cos(a) * r, y = half / 2 + Math.sin(a) * r - 6;
      const lean = Math.PI / 2 + (random() - 0.5) * 1.5; for (let k = 0; k < 4; k++) leaf(x + (k - 1.5) * 3, y + random() * 8, 14 + random() * 9, 5, lean + (random() - 0.5) * 1.1, 118 + random() * 120 - r * 0.2);
    }
  });
  within(half, 0, () => {
    for (let i = 0; i < 520; i++) {
      const a = random() * 7, r = Math.sqrt(random()) * (92 + 22 * Math.sin(a * 5));
      leaf(half / 2 + Math.cos(a) * r, half / 2 + Math.sin(a) * r, 9 + random() * 6, 3.6, random() * 7, 125 + random() * 110);
    }
  });
  within(0, half, () => {
    c.fillStyle = 'rgb(196,190,120)'; c.fillRect(0, half / 2 - 3, half, 6);
    for (let x = 4; x < half - 6; x += 5) for (const s of [1, -1]) leaf(x, half / 2, 104 * Math.sin(Math.PI * Math.min(1, 0.22 + x / half * 0.8)) + 8, 4, s * (1.0 - x / half * 0.45), 135 + random() * 90);
  });
  within(half, half, () => { c.fillStyle = 'rgb(86,96,70)'; c.fillRect(0, 0, half, half); for (let i = 0; i < 1500; i++) leaf(random() * half, random() * half, 14 + random() * 10, 5, random() * 7, 90 + random() * 130); });
  // A grey spot in the middle of the closed quarter: bark takes its colour from that one point.
  c.fillStyle = 'rgb(168,162,154)'; c.fillRect(half * 1.5 - 4, half * 1.5 - 4, 8, 8);
  // Colour under the holes, so that far leaves get no dark rim.
  const { data } = c.getImageData(0, 0, size, size), out = new Uint8Array(data.length);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const from = (y * size + x) * 4, to = ((size - 1 - y) * size + x) * 4, a = data[from + 3];
    if (a < 8) out.set([150, 160, 128, 0], to); else out.set(data.subarray(from, from + 4), to);
  }
  const t = new DataTexture(out, size, size, RGBAFormat);
  t.colorSpace = SRGBColorSpace; t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
let made: MeshStandardMaterial | null = null;
/** All leaves and trunks. Leaves are lit as if the crown were round, on both faces. */
export function leaves(): MeshStandardMaterial {
  if (made) return made;
  made = new MeshStandardMaterial({ map: leafPicture(), vertexColors: true, roughness: 0.85, alphaTest: 0.42, side: 2, envMapIntensity: 0.8 });
  made.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;'); };
  return made;
}

/** Bark uses the closed corner of the picture, small enough to show no leaves. */
const BARK: [number, number] = [0.75, 0.25];
class Plant extends Shape {
  bark(a: [number, number, number], b: [number, number, number], r0: number, r1: number, colour: string, sides = 6): this {
    return this.tint(colour).bar(a, b, r0, r1, sides);
  }
  override corner(x: number, y: number, z: number, nx: number, ny: number, nz: number, u = BARK[0], v = BARK[1]): void { super.corner(x, y, z, nx, ny, nz, u, v); }
  /** Closed dark mass inside a crown. */
  core(x: number, y: number, z: number, rx: number, ry: number, detail: number): this {
    const g = new IcosahedronGeometry(1, detail).getAttribute('position'), [u0, v0, u1, v1] = CELL.full;
    for (let i = 0; i < g.count; i++) {
      // The picture lies flat on each triangle, seen from the side it faces most.
      const t = i - i % 3, mean = (a: BufferAttribute['getX']) => Math.abs(a.call(g, t) + a.call(g, t + 1) + a.call(g, t + 2)), nx = g.getX(i), ny = g.getY(i), nz = g.getZ(i);
      const mx = mean(g.getX), my = mean(g.getY), mz = mean(g.getZ), [p, q] = my >= mx && my >= mz ? [nx, nz] : mx > mz ? [nz, ny] : [nx, ny];
      this.corner(x + nx * rx, y + ny * ry, z + nz * rx, nx, ny * 0.8 + 0.25, nz, u0 + (u1 - u0) * (p + 1) / 2, v0 + (v1 - v0) * (q + 1) / 2);
    }
    return this;
  }
  /** Sprays of leaves over an ellipsoid. */
  crown(x: number, y: number, z: number, rx: number, ry: number, count: number, spray: number, cell: Cell, random: () => number): this {
    const [u0, v0, u1, v1] = CELL[cell];
    for (let i = 0; i < count; i++) {
      const ny = 1 - (i + 0.5) / count * 1.84, r = Math.sqrt(Math.max(0, 1 - ny * ny)), a = i * GOLDEN, nx = Math.cos(a) * r, nz = Math.sin(a) * r;
      const swell = 0.8 + random() * 0.22, px = x + nx * rx * swell, py = y + ny * ry * swell, pz = z + nz * rx * swell, h = spray * (0.42 + random() * 0.18);
      // Across the crown, and hanging down over it.
      const t = random() * 0.9 - 0.45, ax = -Math.sin(a), az = Math.cos(a), down = Math.min(1, 0.25 + r), dx = nx * (1 - down * 0.55), dy = -down, dz = nz * (1 - down * 0.55);
      const ex = ax * Math.cos(t) + dx * Math.sin(t), ey = dy * Math.sin(t), ez = az * Math.cos(t) + dz * Math.sin(t), fx = dx * Math.cos(t) - ax * Math.sin(t), fy = dy * Math.cos(t), fz = dz * Math.cos(t) - az * Math.sin(t);
      const at = (s: number, w: number) => this.corner(px + (ex * s + fx * w) * h, py + (ey * s + fy * w) * h, pz + (ez * s + fz * w) * h, nx, ny * 0.75 + 0.3, nz, s > 0 ? u1 : u0, w > 0 ? v0 : v1);
      at(-1, -1); at(-1, 1); at(1, 1); at(-1, -1); at(1, 1); at(1, -1);
    }
    return this;
  }
}

export type TreeKind = 'dome' | 'dome2' | 'dome3' | 'tiers' | 'palm' | 'tall' | 'scrub';
/** A kind of tree: near model of about 350 triangles, and a closed outline for far away. */
export interface Tree { near: Shape; far: Shape }

/**
 * Dense dark crown on a clear trunk, leaves hanging in bunches: the pavement tree of Phạm Hùng (hoa sữa, sấu).
 * Several clumps round the top of the trunk, differently in each shape, so that the outline is uneven and not a ball.
 */
function dome(seed: number): Tree {
  const near = new Plant(), far = new Plant(), random = mulberry32(seed), turn = random() * 6.3;
  const fork = 3.1 + random() * 0.6;
  near.bark([0, 0, 0], [0.05, fork + 0.6, 0], 0.17, 0.11, '#c4b29c'); far.bark([0, 0, 0], [0, fork + 0.6, 0], 0.17, 0.12, '#c4b29c', 3);
  const clumps = [[0, 5.5 + random() * 0.5, 0, 1.75]];
  for (let i = 0; i < 3; i++) { const a = turn + i * 2.1 + random() * 0.7, out = 1.25 + random() * 0.55; clumps.push([Math.cos(a) * out, 4.1 + random() * 1.5, Math.sin(a) * out, 1.15 + random() * 0.45]); }
  clumps.push([(random() - 0.5) * 1.4, 6.7 + random() * 0.7, (random() - 0.5) * 1.4, 0.9 + random() * 0.3]);
  clumps.forEach(([x, y, z, r], i) => {
    if (i && i < 4) near.bark([0.05, fork, 0], [x, y - 0.3, z], 0.08, 0.04, '#c4b29c', 3);
    // A small dark heart only: a bigger one shows its flat sides between the leaves.
    near.tint('#66754a').core(x, y, z, r * 0.42, r * 0.38, 0);
    near.tint(i % 2 ? '#8a9a63' : '#97a56b').crown(x, y, z, r, r * 0.88, Math.round(r * 12), r * 1.05, 'broad', random);
    far.tint(i % 2 ? '#6f804f' : '#798957').core(x, y, z, r * 0.98, r * 0.84, 0);
  });
  return { near, far };
}
/** Level tiers round a straight trunk: bàng Đài Loan (Terminalia mantaly), as in the median of Dương Đình Nghệ. */
function tiers(): Tree {
  const near = new Plant(), far = new Plant(), random = mulberry32(32), [u0, v0, u1, v1] = CELL.fine;
  near.bark([0, 0, 0], [0, 8.6, 0], 0.15, 0.04, '#c0b5a0', 5); far.bark([0, 0, 0], [0, 8.4, 0], 0.15, 0.05, '#c0b5a0', 3);
  for (const [y, r, n] of [[3.3, 3.1, 9], [4.7, 2.8, 9], [6, 2.2, 8], [7.2, 1.6, 7], [8.3, 0.9, 6]]) {
    for (let i = 0; i < n; i++) {
      const a = (i + random() * 0.5) / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), w = r * 0.72, lift = random() * 0.45 - 0.1;
      const at = (out: number, side: number) => near.corner(c * out - s * side, y + lift + (out < r / 2 ? 0 : 0.4), s * out + c * side, c * 0.3, 0.9, s * 0.3, side > 0 ? u1 : u0, out > r / 2 ? v1 : v0);
      near.tint(i % 2 ? '#a3b774' : '#8fa564');
      at(0.05, -w); at(0.05, w); at(r * 1.08, w); at(0.05, -w); at(r * 1.08, w); at(r * 1.08, -w);
      if (i % 3 === 0) near.bark([0, y - 0.35, 0], [c * r * 0.8, y + 0.15, s * r * 0.8], 0.04, 0.02, '#c0b5a0', 3);
    }
    far.tint('#83975b').core(0, y + 0.15, 0, r * 0.92, 0.4, 0);
  }
  return { near, far };
}
/** Date palm: chà là, round the green corners at Mễ Trì. */
function palm(): Tree {
  const near = new Plant(), far = new Plant(), random = mulberry32(33), [u0, v0, u1, v1] = CELL.frond;
  near.bark([0, 0, 0], [0, 3, 0], 0.3, 0.24, '#7d6a50', 7); near.bark([0, 2.5, 0], [0, 3.3, 0], 0.24, 0.42, '#6f5d43', 7);
  far.bark([0, 0, 0], [0, 3.3, 0], 0.3, 0.3, '#7d6a50', 4);
  const frond = (p: Plant, a: number, rise: number, long: number, wide: number) => {
    const c = Math.cos(a), s = Math.sin(a), steps = p === near ? 4 : 2, row: [number, number][] = [];
    for (let k = 0; k <= steps; k++) { const t = k / steps; row.push([long * t * Math.cos(rise * 0.7), 3.2 + long * (Math.sin(rise) * t - 0.62 * t * t * (1.15 - rise * 0.35))]); }
    for (let k = 0; k < steps; k++) {
      const at = (j: number, side: number) => p.corner(c * row[j][0] - s * side * wide, row[j][1], s * row[j][0] + c * side * wide, c * 0.5, 0.75, s * 0.5, u0 + (u1 - u0) * j / steps, side > 0 ? v1 : v0);
      at(k, -1); at(k, 1); at(k + 1, 1); at(k, -1); at(k + 1, 1); at(k + 1, -1);
    }
  };
  for (let i = 0; i < 26; i++) { near.tint(i % 5 ? '#7f9455' : '#98975a'); frond(near, i * GOLDEN, 1.25 - i * 0.055, 2.9 + random() * 0.5, 0.62); }
  far.tint('#74884e'); for (let i = 0; i < 9; i++) frond(far, i * GOLDEN, 1 - i * 0.12, 3, 0.8);
  return { near, far };
}
/** Taller open tree of yards and parks, several crowns on one trunk. */
function tall(): Tree {
  const near = new Plant(), far = new Plant(), random = mulberry32(34);
  near.bark([0, 0, 0], [0.2, 6, 0], 0.24, 0.15, '#bda98e'); far.bark([0, 0, 0], [0.2, 6, 0], 0.24, 0.15, '#bda98e', 3);
  for (const [x, y, z, r, n] of [[0.1, 9.6, 0.2, 2.3, 26], [1.8, 7.4, 0.6, 1.9, 20], [-1.5, 7.1, 1.1, 1.8, 19], [-0.3, 6.8, -1.8, 1.9, 20]]) {
    near.bark([0.15, 5, 0], [x, y - 0.6, z], 0.1, 0.05, '#bda98e', 3);
    near.tint('#4f5e38').core(x, y, z, r * 0.7, r * 0.7, 0); near.tint('#91a168').crown(x, y, z, r, r * 0.95, n, 2.1, 'fine', random); far.tint('#788a56').core(x, y, z, r * 0.98, r * 0.95, 0);
  }
  return { near, far };
}
/** Bushes of a plot nobody tends. */
function scrub(): Tree {
  const near = new Plant(), far = new Plant(), random = mulberry32(35);
  for (const [x, z, r] of [[0, 0, 1.3], [1.4, 0.5, 0.9], [-1.1, 0.9, 0.95]]) {
    near.tint('#505f38').core(x, r * 0.5, z, r * 0.8, r * 0.75, 0); near.tint('#8d9c60').crown(x, r * 0.62, z, r, r * 0.95, 12, 1.5, x ? 'fine' : 'broad', random); far.tint('#73834f').core(x, r * 0.55, z, r, r * 0.9, 0);
  }
  return { near, far };
}
const FOREST: Partial<Record<TreeKind, Tree>> = {}, PLANT: Record<TreeKind, () => Tree> = { dome: () => dome(31), dome2: () => dome(47), dome3: () => dome(58), tiers, palm, tall, scrub };
export const tree = (kind: TreeKind): Tree => FOREST[kind] ??= PLANT[kind]();

/** Clipped hedge along +z, 2 m long, with leaves standing over its edges. */
export function hedge(): Shape {
  const p = new Plant(), random = mulberry32(36), [u0, v0, u1, v1] = CELL.full, w = 0.5, h = 0.55;
  const wall = (a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number], n: [number, number, number]) => {
    const at = (q: [number, number, number], u: number, v: number) => p.corner(...q, ...n, u, v);
    at(a, u0, v0); at(b, u1, v0); at(c, u1, v0 + (v1 - v0) * 0.45); at(a, u0, v0); at(c, u1, v0 + (v1 - v0) * 0.45); at(d, u0, v0 + (v1 - v0) * 0.45);
  };
  p.tint('#7c8c56');
  for (const s of [1, -1]) wall([s * w, 0, -1], [s * w, 0, 1], [s * w * 0.9, h, 1], [s * w * 0.9, h, -1], [s * 0.9, 0.4, 0]);
  wall([-w * 0.9, h, -1], [w * 0.9, h, -1], [w * 0.9, h, 1], [-w * 0.9, h, 1], [0, 1, 0]);
  p.tint('#91a068').crown(0, h * 0.7, 0, 0.42, 0.18, 9, 0.8, 'fine', random);
  return p;
}
