import { BufferGeometry, CanvasTexture, DataTexture, Float32BufferAttribute, LinearFilter, Mesh, MeshStandardMaterial, RepeatWrapping, RGBAFormat, Vector4 } from 'three';
import { mulberry32 } from '../core/rng';
import type { Route } from '../track/Route';
import { type City, layer } from './CityView';
import { KINDS } from './facades';
import { LANDMARKS } from './landmarks';
import type { Lake, Segment } from './street-rules';
import { inGrounds } from './street-plan';

/** Side of a square of the land plan, how far from the centre line it reaches, and how far the houses are known, metres. */
const CELL = 2.5, REACH = 400, KNOWN = 115, MARGIN = 20;
/** Outer face of the wall along the game's own road. */
export const EDGE = 34.3;
/** Between the bare land (-0.06) and the parks (-0.045), both drawn elsewhere. */
const GROUND = -0.053;
const FREE = 0, HOUSE = 1, STREET = 2, WATER = 3, PARK = 4, MARK = 5;

/**
 * Land plan of the stretch s0..s1 in road coordinates: what stands where, and so what the empty ground is.
 * The map says little about the land between houses; the kinds of ground are the game's estimate from the distances.
 * Houses further from the road than about 120 m are not needed.
 */
export class Lots {
  private readonly from: number;
  private readonly across = REACH * 2 / CELL;
  private readonly along: number;
  private readonly use: Uint8Array;
  private readonly big: Uint8Array;
  private kind: Uint8Array | null = null;

  /** `wild`: no road runs beside, so the ground is fields from under the main road outwards. */
  constructor(private readonly route: Route, readonly s0: number, readonly s1: number, city: Pick<City, 'streets' | 'water' | 'green' | 'buildings'> & { lakes?: Lake[] }, readonly wild = false) {
    this.from = s0 - MARGIN; this.along = Math.ceil((s1 - s0 + 2 * MARGIN) / CELL);
    this.use = new Uint8Array(this.across * this.along); this.big = new Uint8Array(this.across * this.along);
    for (const g of city.green) this.area([g], PARK);
    for (const w of city.water) this.area([w], WATER);
    for (const l of city.lakes ?? []) this.area([l.ring, ...l.holes], WATER);
    for (const { w, p } of city.streets) for (let i = 0; i + 3 < p.length; i += 2) {
      const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], size = Math.hypot(dx, dz) || 1, nx = -dz / size * w / 2, nz = dx / size * w / 2, ex = dx / size * 2, ez = dz / size * 2;
      this.area([[p[i] + nx - ex, p[i + 1] + nz - ez, p[i + 2] + nx + ex, p[i + 3] + nz + ez, p[i + 2] - nx + ex, p[i + 3] - nz + ez, p[i] - nx - ex, p[i + 1] - nz - ez]], STREET);
    }
    for (const l of LANDMARKS) for (const r of l.clear) this.area([r.flat()], MARK);
    for (const b of city.buildings) this.area([b.slice(4)], HOUSE, KINDS[b[0]] !== 'tube');
  }

  /** Fill the squares inside the rings, even and odd: an island in a lake stays land. */
  private area(rings: number[][], use: number, big = false): void {
    const f = this.route.frame((this.s0 + this.s1) / 2), reach = REACH + this.s1 - this.s0;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < rings[0].length; i += 2) { x0 = Math.min(x0, rings[0][i]); x1 = Math.max(x1, rings[0][i]); z0 = Math.min(z0, rings[0][i + 1]); z1 = Math.max(z1, rings[0][i + 1]); }
    // By its box: a wide river may have no corner near.
    if (Math.hypot(Math.max(x0 - f.x, 0, f.x - x1), Math.max(z0 - f.z, 0, f.z - z1)) >= reach) return;
    let low = Infinity, high = -Infinity;
    const placed = rings.map(flat => {
      const p: number[] = [];
      for (let i = 0; i < flat.length; i += 2) {
        const q = this.route.project(flat[i], flat[i + 1], (this.s0 + this.s1) / 2), s = (q.s - this.from) / CELL;
        p.push(s, (q.d + REACH) / CELL); low = Math.min(low, s); high = Math.max(high, s);
      }
      return p;
    });
    for (let row = Math.max(0, Math.ceil(low - 0.5)); row <= Math.min(this.along - 1, high - 0.5); row++) {
      const cuts: number[] = [], s = row + 0.5;
      for (const p of placed) for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i] > s !== p[j] > s) cuts.push(p[i + 1] + (s - p[i]) / (p[j] - p[i]) * (p[j + 1] - p[i + 1]));
      cuts.sort((a, b) => a - b);
      for (let k = 0; k + 1 < cuts.length; k += 2) for (let c = Math.max(0, Math.ceil(cuts[k] - 0.5)); c <= Math.min(this.across - 1, cuts[k + 1] - 0.5); c++) { this.use[row * this.across + c] = use; if (big) this.big[row * this.across + c] = 1; }
    }
  }
  private at(s: number, d: number): number {
    const row = Math.floor((s - this.from) / CELL), c = Math.floor((d + REACH) / CELL);
    return row < 0 || row >= this.along || c < 0 || c >= this.across ? HOUSE : this.use[row * this.across + c];
  }
  /** True where a thing of radius r can stand beside the road: no house, street, water or landmark within it. `park`: parks will do too. */
  open(s: number, d: number, r: number, park = false): boolean {
    const n = Math.max(1, Math.ceil(r / CELL));
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { const u = this.at(s + a / n * r, d + b / n * r); if (u !== FREE && !(park && u === PARK)) return false; }
    return Math.abs(d) - r >= EDGE && Math.abs(d) + r < KNOWN;
  }

  /** True inside a park of the map. */
  park(s: number, d: number): boolean { return this.at(s, d) === PARK; }

  /** Squares to the nearest one for which `test` holds, up to 60. */
  private distance(test: (i: number) => boolean): Uint8Array {
    const { across: w, along: h } = this, out = new Uint8Array(w * h).fill(60);
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const i = r * w + c; if (test(i)) out[i] = 0; else { if (c) out[i] = Math.min(out[i], out[i - 1] + 1); if (r) out[i] = Math.min(out[i], out[i - w] + 1); } }
    for (let r = h - 1; r >= 0; r--) for (let c = w - 1; c >= 0; c--) { const i = r * w + c; if (c < w - 1) out[i] = Math.min(out[i], out[i + 1] + 1); if (r < h - 1) out[i] = Math.min(out[i], out[i + w] + 1); }
    return out;
  }

  /** Kind of ground on every square: paving, yards, grass and bare earth running into each other. Stops now and then. */
  *survey(): Generator<void, Uint8Array> {
    const { across: w, along: h, use, big } = this, house = this.distance(i => use[i] === HOUSE), tower = this.distance(i => use[i] === MARK || (use[i] === HOUSE && big[i] === 1)), street = this.distance(i => use[i] === STREET);
    const data = new Uint8Array(w * h);
    yield;
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
      if (!c && r && r % 32 === 0) yield;
      const i = r * w + c, s = this.from + (r + 0.5) * CELL, out = Math.abs((c + 0.5) * CELL - REACH), n = noise(s / 23, c / 9), m = noise(s / 9 + 40, c / 4);
      // Fields: plots of a few dozen metres, each grass or turned earth, their edges not quite straight.
      const field = noise(Math.floor((s + m * 9) / 55) * 7.3, Math.floor((c * CELL + n * 14) / 34) * 5.1) > 0.42 ? GRASS : EARTH;
      data[i] = use[i] === PARK ? GRASS : use[i] === WATER ? WET
        : this.wild ? (street[i] <= 1 ? PAVING : use[i] !== FREE || house[i] <= 1 || tower[i] <= 3 ? YARD : field)
        : out < EDGE + 3.5 + n * 2.5 || street[i] <= 1 ? PAVING
        : use[i] !== FREE || house[i] <= 1 + (m > 0.6 ? 1 : 0) || tower[i] <= 5 + n * 4 ? YARD
        : out > KNOWN ? (n > 0.56 ? GRASS : m > 0.5 ? YARD : EARTH)
        : house[i] <= 3 ? (m > 0.5 ? YARD : EARTH) : n > 0.36 ? GRASS : EARTH;
    }
    return this.kind = data;
  }
  private kinds(): Uint8Array {
    if (!this.kind) { const work = this.survey(); while (!work.next().done); }
    return this.kind!;
  }

  /** The ground beside the road for all its stretches as one mesh, open over the cuts of `holes`. */
  static ground(route: Route, lots: Lots[], holes: Segment[]): Mesh {
    const w = lots[0].across, from = lots[0].from, h = Math.ceil((lots.at(-1)!.s1 + MARGIN - from) / CELL), data = new Uint8Array(w * h * 4), kinds = lots.map(l => l.kinds());
    for (let r = 0, k = 0; r < h; r++) {
      const s = from + (r + 0.5) * CELL;
      while (k < lots.length - 1 && s >= lots[k].s1) k++;
      const row = Math.min(lots[k].along - 1, Math.max(0, Math.floor((s - lots[k].from) / CELL)));
      // One plain paving in the landmarks' grounds: their own lawns lie on it.
      for (let c = 0; c < w; c++) {
        const kind = inGrounds(s, (c + 0.5) * CELL - REACH) ? PAVING : kinds[k][row * w + c];
        if (kind !== WET) data[(r * w + c) * 4 + kind] = 255;
      }
    }
    const plot = new DataTexture(data, w, h, RGBAFormat); plot.minFilter = plot.magFilter = LinearFilter; plot.needsUpdate = true;
    const position: number[] = [], normal: number[] = [], plan: number[] = [];
    for (const { s0, s1, wild } of lots) for (const side of [1, -1]) for (const rows of [wild ? [0, EDGE, 60, 120, 220, REACH] : [EDGE - 0.1, 60, 120, 220, REACH]]) for (let n = Math.ceil((s1 - s0) / 20), i = 0; i < n; i++) for (let k = 0; k + 1 < rows.length; k++) {
      const at = (e: number, o: number) => { const s = s0 + (s1 - s0) * (i + e) / n, d = side * rows[k + o], p = route.toWorld(s, d); position.push(p.x, GROUND, p.z); normal.push(0, 1, 0); plan.push(s, d); };
      for (const [e, o] of side > 0 ? [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]] : [[0, 0], [1, 1], [0, 1], [0, 0], [1, 0], [1, 1]]) at(e, o);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(position, 3)); g.setAttribute('normal', new Float32BufferAttribute(normal, 3)); g.setAttribute('plan', new Float32BufferAttribute(plan, 2));
    const mesh = new Mesh(g, land(plot, from, h * CELL, holes));
    mesh.material.userData.plot = plot;
    mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
    return mesh;
  }
}
/** WET: no ground is drawn there, the water is. */
const PAVING = 0, YARD = 1, GRASS = 2, EARTH = 3, WET = 4;

const corner = (x: number, y: number) => mulberry32(x * 374761393 + y * 668265263 | 0)();
/** Smooth noise, 0 to 1. */
export function noise(x: number, y: number): number {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return (corner(i, j) * (1 - u) + corner(i + 1, j) * u) * (1 - v) + (corner(i, j + 1) * (1 - u) + corner(i + 1, j + 1) * u) * v;
}

let grainMap: CanvasTexture | null = null;
/** Red: paving bricks. Green: slabs of concrete. Blue: tufts. 4 m a side. */
function grains(): CanvasTexture {
  if (grainMap) return grainMap;
  const size = 512, canvas = document.createElement('canvas'), random = mulberry32(9); canvas.width = canvas.height = size;
  const c = canvas.getContext('2d')!, image = c.createImageData(size, size), brick = new Float32Array(16 * 32).map(() => random()), tuft = new Float32Array(size * size);
  for (let i = 0; i < 9000; i++) { const x = Math.floor(random() * size), y = Math.floor(random() * size), v = random(), n = 4 + Math.floor(random() * 9); for (let k = 0; k < n; k++) tuft[((y + k) % size) * size + (x + (k >> 2)) % size] = v; }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const row = y >> 4, bx = x + row % 2 * 16 & 511, i = (y * size + x) * 4, joint = (y & 15) < 2 || (bx & 31) < 2;
    image.data[i] = joint ? 105 : 170 + brick[row * 16 + (bx >> 5)] * 60 + random() * 14;
    image.data[i + 1] = ((y & 255) < 3 || (x & 255) < 3 ? 140 : 188) + random() * 34; image.data[i + 2] = 120 + tuft[y * size + x] * 110 + random() * 20; image.data[i + 3] = 255;
  }
  c.putImageData(image, 0, 0);
  grainMap = new CanvasTexture(canvas); grainMap.wrapS = grainMap.wrapT = RepeatWrapping; grainMap.anisotropy = 16;
  return grainMap;
}
/** The plan says which of the four grounds shows, the grains draw it. */
function land(plot: DataTexture, from: number, long: number, holes: Segment[]): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ roughness: 1, ...layer(4) });
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { plot: { value: plot }, grains: { value: grains() }, start: { value: from }, extent: { value: long }, holes: { value: holes.map(c => new Vector4(c.ax, c.az, c.bx, c.bz)) }, halves: { value: holes.map(c => c.half) } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 plan; varying vec2 vPlan; varying vec2 vWorld;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlan = plan; vWorld = position.xz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D plot, grains; uniform float start, extent; varying vec2 vPlan; varying vec2 vWorld;
      uniform vec4 holes[${holes.length}]; uniform float halves[${holes.length}];`).replace('#include <color_fragment>', `
      for (int i = 0; i < ${holes.length}; i++) {
        vec2 a = holes[i].xy, along = holes[i].zw - a, p = vWorld - a; float t = dot(p, along) / dot(along, along);
        if (t > -0.03 && t < 1.03 && length(p - along * t) < halves[i]) discard;
      }
      vec3 fine = texture2D(grains, vPlan * 0.25).rgb, wide = texture2D(grains, vPlan.yx * 0.021).rgb, vast = texture2D(grains, vPlan * 0.0043).rgb;
      vec4 use = texture2D(plot, vec2((vPlan.y + ${REACH}.0) / ${2 * REACH}.0 + (wide.b - 0.6) * 0.006, (vPlan.x - start) / extent));
      // Well inside water nothing is drawn; at the shore the ground runs on under the water.
      if (dot(use, vec4(1.0)) < 0.02) discard;
      use /= dot(use, vec4(1.0));
      diffuseColor.rgb = use.r * vec3(0.37, 0.27, 0.235) * fine.r * 1.35 * (0.57 + 0.5 * vast.b)
        + use.g * vec3(0.34, 0.33, 0.305) * fine.g * 1.1 * (0.72 + 0.45 * wide.b)
        + use.b * mix(vec3(0.17, 0.225, 0.085), vec3(0.30, 0.285, 0.13), smoothstep(0.42, 0.68, wide.b * 0.6 + vast.b * 0.4)) * fine.b * 1.35
        + use.a * mix(vec3(0.34, 0.26, 0.18), vec3(0.25, 0.25, 0.14), smoothstep(0.45, 0.7, wide.b)) * (0.55 + 0.4 * fine.b + 0.2 * fine.g);`);
  };
  m.customProgramCacheKey = () => `street-land-${holes.length}`;
  return m;
}
