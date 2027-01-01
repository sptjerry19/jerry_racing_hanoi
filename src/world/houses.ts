import { BufferGeometry, Color, Float32BufferAttribute, type Material, Mesh, MeshStandardMaterial, RepeatWrapping, CanvasTexture, SRGBColorSpace } from 'three';
import { KINDS } from './facades';

/** Same squares as the houses of CityView, metres. */
const CHUNK = 450;
/** Houses lower than `tall` get a lived-in roof. */
const ROOF = { tall: 25, parapet: 0.85, tinShare: 0.42 };
const TIN = ['#9c5546', '#a4604f', '#8a4d43', '#8f979b', '#9aa0a1', '#7c8b93', '#5f8672', '#6d8fa6', '#a8998a'].map(c => new Color(c));
const TILES = ['#b0523f', '#a84d3e', '#bb6148'].map(c => new Color(c));
const PLASTER = ['#d8d2c4', '#cfcac0', '#e2dccb', '#c4c2ba', '#d9cdb4'].map(c => new Color(c));
const STEEL = new Color('#cdd3d6'), FRAME = new Color('#7b8084'), SLAB = new Color('#a9a7a0'), LINING = new Color('#e4e4dd'), LEAF = new Color('#5f7d45');

/** Growing triangle lists. `u` of the texture runs across the ribs of tin; 0 is a plain surface. */
export class Pen {
  readonly position: number[] = []; readonly normal: number[] = []; readonly uv: number[] = []; readonly colour: number[] = [];
}
/** A pen's triangles as one mesh, of the material of all roofs. */
export function meshOf(pen: Pen): Mesh {
  const g = new BufferGeometry();
  for (const [name, data, size] of [['position', pen.position, 3], ['normal', pen.normal, 3], ['uv', pen.uv, 2], ['color', pen.colour, 3]] as const) g.setAttribute(name, new Float32BufferAttribute(data, size));
  const mesh = new Mesh(g, roofMaterial());
  mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
  return mesh;
}
/** A house's own frame: `a` along its long side, `b` across, y up from the roof. */
class Frame {
  constructor(private readonly pen: Pen, private readonly x: number, private readonly y: number, private readonly z: number, private readonly ax: number, private readonly az: number) {}
  /** Four corners [a, y, b], anticlockwise from outside. `rib`: tin with its ribs running from the first corner to the fourth. */
  face(q: [number, number, number][], colour: Color, rib = false): void {
    const { pen, ax, az } = this, w = q.map(([a, y, b]) => [this.x + ax * a - az * b, this.y + y, this.z + az * a + ax * b]);
    const e = [0, 1, 2].map(i => w[1][i] - w[0][i]), f = [0, 1, 2].map(i => w[3][i] - w[0][i]);
    let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    const size = Math.hypot(...n) || 1, wide = rib ? Math.hypot(...e) : 0;
    n = n.map(v => v / size);
    for (const i of [0, 1, 2, 0, 2, 3]) { pen.position.push(...w[i]); pen.normal.push(...n); pen.uv.push(i === 1 || i === 2 ? wide : 0, 0); pen.colour.push(colour.r, colour.g, colour.b); }
  }
  box(a: number, b: number, y: number, w: number, d: number, h: number, colour: Color, top = colour): void {
    const [a0, a1, b0, b1, y1] = [a - w / 2, a + w / 2, b - d / 2, b + d / 2, y + h];
    this.face([[a0, y, b1], [a1, y, b1], [a1, y1, b1], [a0, y1, b1]], colour); this.face([[a1, y, b0], [a0, y, b0], [a0, y1, b0], [a1, y1, b0]], colour);
    this.face([[a1, y, b1], [a1, y, b0], [a1, y1, b0], [a1, y1, b1]], colour); this.face([[a0, y, b0], [a0, y, b1], [a0, y1, b1], [a0, y1, b0]], colour);
    this.face([[a0, y1, b1], [a1, y1, b1], [a1, y1, b0], [a0, y1, b0]], top);
  }
  /** Lying steel tank on a stand, along a. */
  tank(a: number, b: number, y: number): void {
    const r = 0.52, long = 0.85, mid = y + 1.15, n = 8;
    this.box(a, b, y, 1.2, 0.7, 0.62, FRAME);
    const at = (i: number): [number, number] => { const t = i / n * Math.PI * 2; return [Math.cos(t) * r, Math.sin(t) * r]; };
    for (let i = 0; i < n; i++) {
      const [b0, y0] = at(i), [b1, y1] = at(i + 1);
      this.face([[a + long, mid + y0, b + b0], [a - long, mid + y0, b + b0], [a - long, mid + y1, b + b1], [a + long, mid + y1, b + b1]], STEEL);
      if (i % 2) continue;
      const [b2, y2] = at(i + 2);
      for (const s of [1, -1]) { const e = a + s * long, q: [number, number, number][] = [[e + s * 0.12, mid, b], [e, mid + y0, b + b0], [e, mid + y1, b + b1], [e, mid + y2, b + b2]]; this.face(s > 0 ? [q[0], q[3], q[2], q[1]] : q, STEEL); }
    }
  }
}

interface Box { x: number; z: number; ax: number; az: number; long: number; wide: number; fill: number }
/** Smallest upright box along one of the walls. */
function boxOf(p: number[]): Box {
  let best: Box | null = null, area = 0;
  const n = p.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) area += (p[j * 2] * p[i * 2 + 1] - p[i * 2] * p[j * 2 + 1]) / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, dx = p[j * 2] - p[i * 2], dz = p[j * 2 + 1] - p[i * 2 + 1], size = Math.hypot(dx, dz);
    if (size < 1) continue;
    const ax = dx / size, az = dz / size;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (let k = 0; k < n; k++) { const a = p[k * 2] * ax + p[k * 2 + 1] * az, b = -p[k * 2] * az + p[k * 2 + 1] * ax; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const la = a1 - a0, lb = b1 - b0, a = (a0 + a1) / 2, b = (b0 + b1) / 2;
    if (best && la * lb >= best.long * best.wide) continue;
    const middle = { x: a * ax - b * az, z: a * az + b * ax, fill: Math.abs(area) / (la * lb) };
    best = la >= lb ? { ...middle, ax, az, long: la, wide: lb } : { ...middle, ax: -az, az: ax, long: lb, wide: la };
  }
  return best!;
}

function dress(pen: Pen, [kindIndex, , top, seed, ...ring]: number[]): void {
  const kind = KINDS[kindIndex], o = boxOf(ring);
  if (!o || o.wide < 2.6) return;
  const f = new Frame(pen, o.x, top, o.z, o.ax, o.az), L = o.long / 2, W = o.wide / 2, square = o.fill > 0.88, dice = (seed * 7919 % 1000) / 1000, wall = PLASTER[seed % PLASTER.length];
  /** Two slopes with the ridge along the house, on gables of height `rise`, standing `up` above the roof. */
  const gable = (up: number, rise: number, over: number, colour: Color, ends: Color | null, long = L, shift = 0) => {
    for (const s of [1, -1]) {
      const eave: [number, number, number][] = [[shift + s * -(long + over), up, s * (W + over)], [shift + s * (long + over), up, s * (W + over)], [shift + s * (long + over), up + rise, 0], [shift + s * -(long + over), up + rise, 0]];
      f.face(eave, colour, true); f.face([eave[1], eave[0], eave[3], eave[2]], LINING);
      if (ends) { const a = shift + s * long, q: [number, number, number][] = [[a, 0, W], [a, 0, -W], [a, up + rise, 0], [a, up + rise, 0]]; f.face(s > 0 ? q : [q[1], q[0], q[2], q[2]], ends); }
    }
  };
  if (kind === 'hall' && square) { gable(0.05, Math.min(3.2, W * 0.22), 0.4, TIN[3 + seed % 5], wall); return; }
  if (kind === 'public' && square && o.wide < 24) {
    // Schools and offices of the state: hipped roof of red tiles.
    const r = Math.min(3.6, W * 0.5), e = 0.6, h = Math.max(0, L - W), c = TILES[seed % TILES.length];
    for (const s of [1, -1]) {
      f.face([[-s * (L + e), 0.05, s * (W + e)], [s * (L + e), 0.05, s * (W + e)], [s * h, r, 0], [-s * h, r, 0]], c, true);
      f.face([[s * (L + e), 0.05, s * (W + e)], [s * (L + e), 0.05, -s * (W + e)], [s * h, r, 0], [s * h, r, 0]], c, true);
    }
    return;
  }
  // A wall round the edge of the flat roof.
  const n = ring.length / 2, own = new Frame(pen, 0, top, 0, 1, 0);
  let area = 0; for (let i = 0, j = n - 1; i < n; j = i++) area += ring[j * 2] * ring[i * 2 + 1] - ring[i * 2] * ring[j * 2 + 1];
  for (let i = 0; i < n; i++) {
    const [p, q] = area > 0 ? [i, (i + 1) % n] : [(i + 1) % n, i], [x0, z0, x1, z1] = [ring[p * 2], ring[p * 2 + 1], ring[q * 2], ring[q * 2 + 1]], size = Math.hypot(x1 - x0, z1 - z0);
    if (size < 0.8) continue;
    const ix = -(z1 - z0) / size * 0.18, iz = (x1 - x0) / size * 0.18, h = ROOF.parapet;
    own.face([[x1, 0, z1], [x0, 0, z0], [x0, h, z0], [x1, h, z1]], wall);
    own.face([[x0 + ix, 0, z0 + iz], [x1 + ix, 0, z1 + iz], [x1 + ix, h, z1 + iz], [x0 + ix, h, z0 + iz]], wall);
    own.face([[x1, h, z1], [x0, h, z0], [x0 + ix, h, z0 + iz], [x1 + ix, h, z1 + iz]], SLAB);
  }
  if (!square) { if (W > 4) { f.box(0, 0, 0, 3.2, 3, 2.5, wall, SLAB); f.tank(0, 0, 2.5); } return; }
  const end = seed % 2 ? 1 : -1, head = Math.min(3.4, o.long * 0.4), across = Math.min(2.6, o.wide - 0.8), side = across < o.wide - 1.4 ? (W - across / 2 - 0.2) * (seed % 3 - 1) : 0;
  if (dice < ROOF.tinShare && o.wide < 14) {
    // "Chống nóng": tin on a light steel frame over the terrace.
    const up = 1.7 + seed % 4 * 0.2, colour = TIN[seed % TIN.length], long = L * (seed % 3 ? 1 : 0.62), shift = (L - long) * end;
    if (o.wide > 6) gable(up, W * 0.24, 0.25, colour, null, long, shift);
    else {
      const rise = 0.5 + W * 0.12, s = seed % 5 > 2 ? 1 : -1, c: [number, number, number][] = [[shift - s * (long + 0.2), up, s * (W + 0.2)], [shift + s * (long + 0.2), up, s * (W + 0.2)], [shift + s * (long + 0.2), up + rise, -s * (W + 0.2)], [shift - s * (long + 0.2), up + rise, -s * (W + 0.2)]];
      f.face(c, colour, true); f.face([c[1], c[0], c[3], c[2]], LINING);
    }
    for (const a of [-1, 1]) for (const b of [-1, 1]) f.box(shift + a * (long - 0.15), b * (W - 0.12), 0, 0.09, 0.09, up + 0.1, FRAME);
    if (long < L) f.tank(-end * (L - 1.3), side * 0.5, 0);
    return;
  }
  // Stair head with a water tank on it, sometimes plants on the terrace.
  f.box(end * (L - head / 2 - 0.2), side, 0, head, across, 2.45, wall, SLAB);
  if (dice < 0.9) f.tank(end * (L - head / 2 - 0.2), side, 2.45);
  if (dice > 0.7 && o.long > 9) for (let i = 0; i < 3; i++) f.box(-end * (L - 1 - i * 1.3), (seed % 2 ? 1 : -1) * (W - 0.6), 0, 0.9, 0.5, 0.9 + i * 0.2, LEAF);
}

let sheet: MeshStandardMaterial | null = null;
/** Material of all roofs: ribs of tin where the texture is used, plain colour elsewhere. */
export function roofMaterial(): Material {
  if (sheet) return sheet;
  const canvas = document.createElement('canvas'); canvas.width = 32; canvas.height = 1;
  const c = canvas.getContext('2d')!;
  for (let i = 0; i < 32; i++) { const v = i ? 224 + 31 * Math.cos(i / 32 * Math.PI * 2) : 255; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(i, 0, 1, 1); }
  const map = new CanvasTexture(canvas); map.wrapS = RepeatWrapping; map.repeat.set(1 / 0.6, 1); map.colorSpace = SRGBColorSpace; map.anisotropy = 8;
  return sheet = new MeshStandardMaterial({ map, vertexColors: true, roughness: 0.8 });
}
/** One piece of roof-tops: all the buildings whose first corner lies in the same square of 450 m, as in CityView. */
export interface RoofPiece { key: string; mesh: Mesh }
/**
 * What stands on the roofs of low houses: tin roofs, stair heads, steel tanks, parapets, red tiled roofs.
 * Decided by each building's seed, so the same house always looks the same. About 60 triangles a house, one mesh a piece.
 *
 * Works on any part of the city: a loader of tiles calls it with the buildings of one tile and adds the meshes with that tile.
 * Reads nothing but `buildings`, and no house depends on another, so the order of the tiles does not matter.
 * `keep(x, z)` is asked with the middle of each house; false leaves it out: landmarks, or houses too far from the road to be seen from above.
 * Free a piece with `mesh.geometry.dispose()`; the material is shared.
 */
export function roofs(city: { buildings: number[][] }, keep: (x: number, z: number) => boolean): RoofPiece[] {
  const pens = new Map<string, Pen>();
  for (const b of city.buildings) {
    if (b[2] > ROOF.tall) continue;
    let x = 0, z = 0; for (let i = 4; i < b.length; i += 2) { x += b[i]; z += b[i + 1]; }
    x /= (b.length - 4) / 2; z /= (b.length - 4) / 2;
    if (!keep(x, z)) continue;
    const key = `${Math.floor(b[4] / CHUNK)},${Math.floor(b[5] / CHUNK)}`;
    let pen = pens.get(key); if (!pen) pens.set(key, pen = new Pen());
    dress(pen, b);
  }
  return [...pens].filter(([, p]) => p.position.length).map(([key, pen]) => ({ key, mesh: meshOf(pen) }));
}
