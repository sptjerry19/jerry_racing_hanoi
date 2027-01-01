import { type BufferAttribute, DataTexture, IcosahedronGeometry, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, RGBAFormat, SRGBColorSpace } from 'three';
import { mulberry32 } from '../core/rng';
import { Shape } from './street-kit';

/** Quarters of the leaf picture: big hanging leaves, fine leaves in a flat spray, a palm frond, and a closed wall of leaves. */
const CELL = { broad: [0, 0.5, 0.5, 1], fine: [0.5, 0.5, 1, 1], frond: [0, 0, 0.5, 0.5], full: [0.52, 0.02, 0.98, 0.48] } as const satisfies Record<string, [number, number, number, number]>;
type Cell = keyof typeof CELL;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

function leafPicture(): DataTexture {
  const size = 1024, half = size / 2, canvas = document.createElement('canvas'), random = mulberry32(5);
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d', { willReadFrequently: true })!;
  /** One leaf from its stalk: the half away from the light is darker, the rib between them pale. */
  const leaf = (x: number, y: number, long: number, wide: number, turn: number, light: number) => {
    c.save(); c.translate(x, y); c.rotate(turn);
    for (const side of [1, -1]) { const l = light * (side > 0 ? 1 : 0.84); c.fillStyle = `rgb(${l * 0.98},${l},${l * 0.84})`; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(long * 0.42, -wide * side, long, 0); c.lineTo(0, 0); c.fill(); }
    c.strokeStyle = 'rgba(255,255,220,.22)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, 0); c.lineTo(long * 0.9, 0); c.stroke(); c.restore();
  };
  const twig = (x: number, y: number, a: number, long: number, wide: number) => { c.strokeStyle = 'rgb(112,104,84)'; c.lineWidth = wide; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * long, y + Math.sin(a) * long); c.stroke(); };
  const within = (x: number, y: number, draw: () => void) => { c.save(); c.beginPath(); c.rect(x, y, half, half); c.clip(); c.translate(x, y); draw(); c.restore(); };
  // A bough: twigs spread from the middle, each ending in a rosette of long leaves. The ones drawn last lie on top and are lightest.
  within(0, 0, () => {
    const ends = Array.from({ length: 74 }, (_, i) => { const a = i * GOLDEN + random() * 0.5, r = Math.sqrt((i + 0.5) / 74) * 196 * (0.88 + 0.2 * Math.sin(a * 3 + 1)); return [half / 2 + Math.cos(a) * r, half / 2 + Math.sin(a) * r - 8, a, r]; });
    for (const [, , a, r] of ends) twig(half / 2, half / 2, a, r * 0.95, 2.5);
    ends.sort(() => random() - 0.5).forEach(([x, y, a], i) => { const n = 7 + Math.floor(random() * 3), off = random() * 6; for (let k = 0; k < n; k++) leaf(x, y, 34 + random() * 18, 10 + random() * 3, off + k / n * 6.283 + Math.cos(a) * 0.3, 128 + i * 1.25 + random() * 40); });
  });
  within(half, 0, () => {
    for (let k = 0; k < 15; k++) { const a = k / 15 * 6.283; twig(half / 2, half / 2, a, 170 + 34 * Math.sin(a * 5), 2.5); }
    for (let i = 0; i < 1500; i++) {
      const a = random() * 7, r = Math.sqrt(random()) * (186 + 42 * Math.sin(a * 5));
      leaf(half / 2 + Math.cos(a) * r, half / 2 + Math.sin(a) * r, 15 + random() * 10, 5.5, random() * 7, 128 + i * 0.045 + random() * 60);
    }
  });
  within(0, half, () => {
    c.fillStyle = 'rgb(196,190,120)'; c.fillRect(0, half / 2 - 5, half, 10);
    for (let x = 6; x < half - 10; x += 7) for (const s of [1, -1]) leaf(x, half / 2, 208 * Math.sin(Math.PI * Math.min(1, 0.22 + x / half * 0.8)) + 14, 7, s * (1.0 - x / half * 0.45), 135 + random() * 90);
  });
  within(half, half, () => { c.fillStyle = 'rgb(86,96,70)'; c.fillRect(0, 0, half, half); for (let i = 0; i < 3600; i++) leaf(random() * half, random() * half, 24 + random() * 16, 8, random() * 7, 112 + i * 0.02 + random() * 60); });
  // A grey spot in the middle of the closed quarter: bark takes its colour from that one point.
  c.fillStyle = 'rgb(168,162,154)'; c.fillRect(half * 1.5 - 8, half * 1.5 - 8, 16, 16);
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
  /** Trunk with a flared foot, leaning a little on its way up through the given points. */
  trunk(points: [x: number, y: number, z: number, r: number][], colour: string, sides = 8): this {
    const [[x, y, z, r]] = points;
    if (sides > 4) { this.bark([x, y, z], [x, y + 0.14, z], r * 1.75, r * 1.3, colour, sides); this.bark([x, y + 0.14, z], [x + (points[1][0] - x) * 0.12, y + 0.55, z + (points[1][2] - z) * 0.12], r * 1.3, r, colour, sides); }
    for (let i = 0; i + 1 < points.length; i++) { const [a, b, c, p] = points[i], [d, e, f, q] = points[i + 1], up = i || sides <= 4 ? 0 : 0.5; this.bark([a + (d - a) * up / (e - b), b + up, c + (f - c) * up / (e - b)], [d, e, f], p, q, colour, sides); }
    return this;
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

export type TreeKind = 'dome' | 'dome2' | 'dome3' | 'tiers' | 'palm' | 'royal' | 'tall' | 'scrub';
/** A kind of tree: a near model of 500 to 1100 triangles, all leaves and no solid shapes, and one of about 150 for further off. */
export interface Tree { near: Shape; far: Shape }

/**
 * Dense dark crown on a clear trunk, leaves hanging in bunches: the pavement tree of Phạm Hùng (hoa sữa, sấu).
 * Several clumps round the top of the trunk, differently in each shape, so that the outline is uneven and not a ball.
 */
function dome(seed: number): Tree {
  const near = new Plant(), far = new Plant(), random = mulberry32(seed), turn = random() * 6.3;
  const fork = 3.1 + random() * 0.6;
  const bow = 0.12 + random() * 0.12, bark = '#b5a48f';
  near.trunk([[0, 0, 0, 0.17], [bow, fork * 0.55, bow * 0.6, 0.145], [0.05, fork + 0.6, 0, 0.11]], bark); far.trunk([[0, 0, 0, 0.17], [0.05, fork + 0.6, 0, 0.12]], bark, 3);
  const clumps = [[0, 5.5 + random() * 0.5, 0, 1.75]];
  for (let i = 0; i < 3; i++) { const a = turn + i * 2.1 + random() * 0.7, out = 1.25 + random() * 0.55; clumps.push([Math.cos(a) * out, 4.1 + random() * 1.5, Math.sin(a) * out, 1.15 + random() * 0.45]); }
  clumps.push([(random() - 0.5) * 1.4, 6.7 + random() * 0.7, (random() - 0.5) * 1.4, 0.9 + random() * 0.3]);
  clumps.forEach(([x, y, z, r], i) => {
    if (i < 4) { const mx = 0.05 + (x - 0.05) * 0.55, my = fork + (y - fork) * 0.38, mz = z * 0.55; near.bark([0.05, fork + 0.1, 0], [mx, my, mz], 0.085, 0.06, bark, 5).bark([mx, my, mz], [x, y + r * 0.3, z], 0.06, 0.025, bark, 4); }
    // Shaded boughs inside, light ones over them: the depth of the crown comes from leaves alone.
    near.tint('#6c7b50').crown(x, y - r * 0.06, z, r * 0.56, r * 0.5, Math.round(r * 7), r * 1.05, 'broad', random);
    near.tint(i % 2 ? '#8a9a63' : '#97a56b').crown(x, y, z, r, r * 0.88, Math.round(r * 19), r * 0.92, 'broad', random);
    outskirts(far, x, y, z, r, r * 0.88, i % 2 ? '#8b9b62' : '#97a76c', '#74845a', 'broad', random);
  });
  return { near, far };
}
/** A clump of a crown seen from further off: a dark heart, with a few big boughs that hide it and break its outline. */
function outskirts(p: Plant, x: number, y: number, z: number, rx: number, ry: number, light: string, dark: string, cell: Cell, random: () => number): void {
  p.tint(dark).core(x, y, z, rx * 0.74, ry * 0.72, 0);
  p.tint(light).crown(x, y, z, rx, ry, Math.max(5, Math.round(rx * 6)), rx * 1.5, cell, random);
}
/** Level tiers round a straight trunk: bàng Đài Loan (Terminalia mantaly), as in the median of Dương Đình Nghệ. */
function tiers(): Tree {
  const near = new Plant(), far = new Plant(), random = mulberry32(32), [u0, v0, u1, v1] = CELL.fine;
  near.trunk([[0, 0, 0, 0.14], [0, 8.6, 0, 0.04]], '#b3a894', 7); far.bark([0, 0, 0], [0, 8.4, 0], 0.15, 0.05, '#c0b5a0', 3);
  for (const [y, r, n] of [[3.3, 3.1, 12], [4.7, 2.8, 11], [6, 2.2, 10], [7.2, 1.6, 8], [8.3, 0.9, 6]]) {
    for (let i = 0; i < n; i++) {
      const a = (i + random() * 0.5) / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), w = r * 0.72, lift = random() * 0.45 - 0.1;
      const at = (out: number, side: number) => near.corner(c * out - s * side, y + lift + (out < r / 2 ? 0 : 0.4), s * out + c * side, c * 0.3, 0.9, s * 0.3, side > 0 ? u1 : u0, out > r / 2 ? v1 : v0);
      near.tint(i % 2 ? '#a3b774' : '#8fa564');
      at(0.05, -w); at(0.05, w); at(r * 1.08, w); at(0.05, -w); at(r * 1.08, w); at(r * 1.08, -w);
      // Twigs standing up from the tier: seen from the side it is more than a line.
      const q = r * (0.45 + random() * 0.4), h = 0.34 + random() * 0.16, up = (e: number, f: number) => near.corner(c * q - s * e * w * 0.7, y + lift + 0.12 + f * h, s * q + c * e * w * 0.7, c * 0.4, 0.8, s * 0.4, e > 0 ? u1 : u0, f > 0 ? v1 - 0.12 : v0 + 0.12);
      up(-1, -1); up(1, -1); up(1, 1); up(-1, -1); up(1, 1); up(-1, 1);
      if (i % 2 === 0) near.bark([0, y - 0.35, 0], [c * r * 0.8, y + 0.15, s * r * 0.8], 0.04, 0.02, '#b3a894', 3);
    }
    far.tint('#6d7f4a').core(0, y + 0.15, 0, r * 0.62, 0.3, 0);
    far.tint('#95a96a'); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), w = r * 0.75, at = (out: number, side: number) => far.corner(c * out - s * side, y + (out < r / 2 ? 0.05 : 0.42), s * out + c * side, c * 0.3, 0.9, s * 0.3, side > 0 ? u1 : u0, out > r / 2 ? v1 : v0); at(0, -w); at(0, w); at(r * 1.08, w); at(0, -w); at(r * 1.08, w); at(r * 1.08, -w); }
  }
  return { near, far };
}
/** Fronds that rise from the head of a palm at height `top` and bend down under their own weight, folded along the rib. */
function frond(p: Plant, top: number, a: number, rise: number, long: number, wide: number, steps: number, fold: number): void {
  const c = Math.cos(a), s = Math.sin(a), row: [number, number][] = [], [u0, v0, u1, v1] = CELL.frond, vm = (v0 + v1) / 2;
  for (let k = 0; k <= steps; k++) { const t = k / steps; row.push([long * t * Math.cos(rise * 0.7), top + long * (Math.sin(rise) * t - 0.62 * t * t * (1.15 - rise * 0.35))]); }
  for (let k = 0; k < steps; k++) for (const side of fold ? [-1, 1] : [0]) {
    // Two halves that hang from the rib like a roof, or one flat strip for far away.
    const at = (j: number, e: number) => { const w = side ? (e ? side : 0) : e ? 1 : -1; p.corner(c * row[j][0] - s * w * wide, row[j][1] - (side && e ? fold : 0), s * row[j][0] + c * w * wide, c * 0.4 - s * side * 0.45, 0.75, s * 0.4 + c * side * 0.45, u0 + (u1 - u0) * j / steps, w ? w > 0 ? v1 : v0 : vm); };
    at(k, 0); at(k, 1); at(k + 1, 1); at(k, 0); at(k + 1, 1); at(k + 1, 0);
  }
}
/** Date palm: chà là, round the green corners at Mễ Trì. */
function palm(): Tree {
  const near = new Plant(), far = new Plant(), random = mulberry32(33);
  // The trunk is ringed with the stumps of old fronds.
  for (let i = 0; i < 9; i++) near.bark([0, i * 0.34, 0], [0, i * 0.34 + 0.36, 0], 0.25 + (i ? 0 : 0.08), 0.31, i % 2 ? '#74624a' : '#7d6a50', 9);
  near.bark([0, 2.9, 0], [0, 3.35, 0], 0.27, 0.4, '#6f5d43', 9);
  far.bark([0, 0, 0], [0, 3.3, 0], 0.3, 0.3, '#7d6a50', 4);
  for (let i = 0; i < 34; i++) { near.tint(i > 30 ? '#98875a' : i % 5 ? '#7f9455' : '#8f9a5c'); frond(near, 3.2, i * GOLDEN, 1.3 - i * 0.044, 2.9 + random() * 0.5, 0.62, 5, 0.2); }
  far.tint('#74884e'); for (let i = 0; i < 12; i++) frond(far, 3.2, i * GOLDEN, 1.15 - i * 0.1, 3, 0.8, 2, 0);
  return { near, far };
}
/** Royal palm: cau vua, beside the avenues of the convention center and the museum. 7 m of smooth trunk, a green shaft, then the fronds. */
function royal(): Tree {
  const near = new Plant(), far = new Plant(), random = mulberry32(37);
  near.trunk([[0, 0, 0, 0.2], [0, 1.6, 0, 0.24], [0, 4.2, 0, 0.21], [0, 6, 0, 0.15]], '#b7b2a6', 10).bark([0, 6, 0], [0, 7.05, 0], 0.17, 0.1, '#7f9a5a', 10);
  far.bark([0, 0, 0], [0, 6.2, 0], 0.23, 0.16, '#b7b2a6', 4).bark([0, 6.2, 0], [0, 7.05, 0], 0.17, 0.1, '#7f9a5a', 4);
  for (let i = 0; i < 17; i++) { near.tint(i % 4 ? '#7d9753' : '#8ca25f'); frond(near, 7, i * GOLDEN, 1.35 - i * 0.075, 2.8 + random() * 0.5, 0.6, 5, 0.28); }
  far.tint('#758b4f'); for (let i = 0; i < 9; i++) frond(far, 7, i * GOLDEN, 1.25 - i * 0.13, 3, 0.75, 2, 0);
  return { near, far };
}
/** Taller open tree of yards and parks, several crowns on one trunk. */
function tall(): Tree {
  const near = new Plant(), far = new Plant(), random = mulberry32(34);
  const bark = '#a99680';
  near.trunk([[0, 0, 0, 0.24], [-0.08, 3, 0.06, 0.19], [0.2, 6, 0, 0.14]], bark, 9); far.trunk([[0, 0, 0, 0.24], [0.2, 6, 0, 0.15]], bark, 3);
  for (const [x, y, z, r, n] of [[0.1, 9.6, 0.2, 2.3, 46], [1.8, 7.4, 0.6, 1.9, 36], [-1.5, 7.1, 1.1, 1.8, 34], [-0.3, 6.8, -1.8, 1.9, 36]]) {
    near.bark([0.1, 4.6, 0], [x * 0.6, y - 1.2, z * 0.6], 0.1, 0.07, bark, 5).bark([x * 0.6, y - 1.2, z * 0.6], [x, y + r * 0.3, z], 0.07, 0.025, bark, 4);
    near.tint('#6a794f').crown(x, y, z, r * 0.58, r * 0.55, Math.round(n * 0.36), 2.1, 'fine', random); near.tint('#91a168').crown(x, y, z, r, r * 0.95, n, 1.8, 'fine', random);
    outskirts(far, x, y, z, r, r * 0.95, '#90a269', '#74845a', 'fine', random);
  }
  return { near, far };
}
/** Bushes of a plot nobody tends. */
function scrub(): Tree {
  const near = new Plant(), far = new Plant(), random = mulberry32(35);
  for (const [x, z, r] of [[0, 0, 1.3], [1.4, 0.5, 0.9], [-1.1, 0.9, 0.95]]) {
    near.tint('#56653e').crown(x, r * 0.5, z, r * 0.6, r * 0.6, 8, 1.4, x ? 'fine' : 'broad', random); near.tint('#8d9c60').crown(x, r * 0.62, z, r, r * 0.95, 22, 1.25, x ? 'fine' : 'broad', random); outskirts(far, x, r * 0.55, z, r, r * 0.9, '#8d9d64', '#74845a', 'fine', random);
  }
  return { near, far };
}
const FOREST: Partial<Record<TreeKind, Tree>> = {}, PLANT: Record<TreeKind, () => Tree> = { dome: () => dome(31), dome2: () => dome(47), dome3: () => dome(58), tiers, palm, royal, tall, scrub };
export const tree = (kind: TreeKind): Tree => FOREST[kind] ??= PLANT[kind]();

/** Crown of a tree too far off for anything more: a leafy lump of radius 1. */
export const lump = (): Shape => new Plant().tint('#849563').core(0, 0, 0, 1, 1, 0);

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
