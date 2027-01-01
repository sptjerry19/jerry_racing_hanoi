import { Color, type Mesh } from 'three';
import setup from '../config/relief.json';
import type { Sign } from './CityView';
import { KINDS, type Piece, piecesOf, TILE, wallColour } from './facades';
import { meshOf, Pen } from './houses';

const IRON = new Color('#565b5d'), CREAM = new Color('#e9e3d2'), SLAB = new Color('#d9d5ca'), WHITE = new Color('#eceeed'), GRILLE = new Color('#8f9698'), DARK = new Color('#3c4042');

/** One wall of a house: `along` metres from its first corner, y up, `out` metres away from it. */
class Wall {
  constructor(private readonly pen: Pen, private readonly x: number, private readonly z: number, private readonly ax: number, private readonly az: number) {}
  private at(a: number, y: number, out: number): [number, number, number] { return [this.x + this.ax * a + this.az * out, y, this.z + this.az * a - this.ax * out]; }
  /** Rectangle through three of its corners, anticlockwise from outside. */
  private face(p: [number, number, number][], n: [number, number, number], c: Color): void {
    for (const i of [0, 1, 2, 0, 2, 3]) { this.pen.position.push(...p[i]); this.pen.normal.push(...n); this.pen.uv.push(0, 0); this.pen.colour.push(c.r, c.g, c.b); }
  }
  /** Box on the wall without the side that nobody sees. `from`: where it begins, off the wall. */
  box(a: number, y: number, w: number, h: number, out: number, c: Color, from = 0): void {
    const b = a + w, top = y + h, p = (u: number, v: number, o: number) => this.at(u, v, o), { ax, az } = this;
    this.face([p(b, y, out), p(a, y, out), p(a, top, out), p(b, top, out)], [az, 0, -ax], c);
    this.face([p(a, y, out), p(a, y, from), p(a, top, from), p(a, top, out)], [-ax, 0, -az], c); this.face([p(b, y, from), p(b, y, out), p(b, top, out), p(b, top, from)], [ax, 0, az], c);
    this.face([p(b, top, out), p(a, top, out), p(a, top, from), p(b, top, from)], [0, 1, 0], c); this.face([p(a, y, out), p(b, y, out), p(b, y, from), p(a, y, from)], [0, -1, 0], c);
  }
  /** Thin upright bar: seen from the front, and from both sides. */
  bar(a: number, y: number, h: number, out: number, c: Color, r = 0.014): void {
    const p = (u: number, v: number, o: number) => this.at(u, v, o), { ax, az } = this, top = y + h;
    this.face([p(a + r, y, out), p(a - r, y, out), p(a - r, top, out), p(a + r, top, out)], [az, 0, -ax], c);
    this.face([p(a, y, out + r), p(a, y, out - r), p(a, top, out - r), p(a, top, out + r)], [-ax, 0, -az], c); this.face([p(a, y, out - r), p(a, y, out + r), p(a, top, out + r), p(a, top, out - r)], [ax, 0, az], c);
  }
}

function build(w: Wall, { what, h, w: wide }: Piece, a: number, y: number, dice: number, paint: Color): void {
  const { out } = setup;
  if (what === 'window') {
    w.box(a - 0.12, y - 0.16, wide + 0.24, 0.1, out.sill, SLAB);
    // "Ô văng": the small concrete roof over a window; the others have a ledge.
    if (dice < setup.hoods) w.box(a - 0.2, y + h + 0.1, wide + 0.4, 0.08, out.hood, SLAB); else w.box(a - 0.1, y + h + 0.05, wide + 0.2, 0.1, out.sill * 0.7, SLAB);
  } else if (what === 'cooler') {
    w.box(a, y, wide, h, out.cooler, WHITE, 0.06); w.box(a + 0.1, y + 0.07, 0.42, 0.42, out.cooler + 0.012, GRILLE, out.cooler);
    for (const x of [a + 0.12, a + wide - 0.16]) w.box(x, y - 0.05, 0.04, 0.05, out.cooler, DARK);
  } else if (what === 'band') w.box(a, y, wide, h, out.band, paint);
  else if (what === 'pier') w.box(a, y, wide, h, out.band * 1.5, paint);
  else if (what === 'cage') { w.box(a, y, wide, 0.17, out.cage, SLAB); w.box(a, y + h, wide, 0.05, out.cage, GRILLE); for (let x = 0; x < 5; x++) w.bar(a + 0.03 + x * (wide - 0.06) / 4, y + 0.17, h - 0.17, out.cage - 0.02, GRILLE, 0.02); w.box(a, y + 1.1, wide, 0.04, out.cage, GRILLE, out.cage - 0.04); }
  else if (what === 'parapet') {
    // A solid breast: front and two cheeks round an open balcony.
    const deep = out.balcony * (0.75 + dice * 0.35), t = 0.1;
    w.box(a, y, wide, 0.14, deep, SLAB); w.box(a, y + 0.14, wide, h - 0.14, deep, paint, deep - t); for (const x of [a, a + wide - t]) w.box(x, y + 0.14, t, h - 0.14, deep - t, paint);
    w.box(a - 0.03, y + h, wide + 0.06, 0.05, deep + 0.03, SLAB, deep - t - 0.03);
  } else {
    const deep = out.balcony * (0.8 + dice * 0.4), c = what === 'rail' ? IRON : CREAM, r = what === 'rail' ? 0.014 : 0.035, n = Math.round(wide / (what === 'rail' ? 0.24 : 0.32)), m = Math.max(2, Math.round(deep / 0.4));
    w.box(a, y, wide, 0.17, deep, SLAB);
    for (let i = 0; i <= n; i++) w.bar(a + 0.05 + i * (wide - 0.1) / n, y + 0.17, h - 0.17, deep - 0.06, c, r);
    for (const x of [a + 0.05, a + wide - 0.05]) { for (let i = 1; i < m; i++) w.bar(x, y + 0.17, h - 0.17, (deep - 0.06) * i / m, c, r); w.box(x - 0.03, y + h - 0.05, 0.06, 0.05, deep - 0.06, c); }
    w.box(a, y + h - 0.05, wide, 0.06, deep - 0.02, c, deep - 0.1);
  }
}

/** Metres from the middle of a tile up to which its relief is to be seen: it is too small for more. */
export const RELIEF = setup.seen;

/** Corners made at a time: about 2 ms of work. */
const PIECE = 9000;

/** A board or shop front on a wall, which nothing may grow through. */
interface Taken { x: number; z: number; nx: number; nz: number; half: number; low: number; high: number }
/** What the signs and shop fronts of a tile cover. Names stand at the top of towers and of wide houses (nameSigns in tilesMesh.ts), the others over the ground floor. */
export function takenBy(signs: Sign[], fronts: number[][]): Taken[] {
  return [...signs.map(s => ({ x: s.x, z: s.z, nx: s.nx, nz: s.nz, half: s.w / 2 + 0.4, ...(s.k === 'tower' ? { low: s.h - 9, high: s.h + 1 } : s.k === 'house' && s.w > 25 ? { low: s.h - 4.4, high: s.h } : { low: 0, high: 6.4 + (s.row ?? 0) * 1.45 }) })), ...fronts.map(([x, z, nx, nz, w]) => ({ x, z, nx, nz, half: w / 2 + 0.2, low: 0, high: 4.5 }))];
}

/**
 * Balconies, window sills and hoods, coolers and cages of the houses near the road, over their picture on the wall.
 * `near(x, z)` gives how far a place is from the middle of the road and the way there; walls that face away are left flat.
 * Comes in pieces of about `PIECE` corners, so that the work can be spread over frames; null after houses with nothing on them.
 */
export function* reliefs(buildings: number[][], taken: Taken[], near: (x: number, z: number) => { far: number; x: number; z: number }): Generator<Mesh | null, void, void> {
  let pen = new Pen(), walls = 0;
  for (const b of buildings) {
    const [kindIndex, base, top, seed] = b, kind = KINDS[kindIndex], pieces = piecesOf(kind), [tile, high] = TILE[kind], paint = wallColour(kind, seed), n = (b.length - 4) / 2;
    if (!pieces.length) continue;
    // The same way round, and the same run along the walls, as in tilesMesh.ts: the pieces must meet their picture.
    let ring = Array.from({ length: n }, (_, i) => [b[4 + i * 2], b[5 + i * 2]]);
    if (ring.reduce((sum, [x, z], i) => { const [p, q] = ring[(i + 1) % n]; return sum + x * q - p * z; }, 0) < 0) ring = ring.reverse();
    let run = seed % 5 * 3.2;
    for (let i = 0; i < n; i++) {
      const [x, z] = ring[i], [p, q] = ring[(i + 1) % n], size = Math.hypot(p - x, q - z) || 1, ax = (p - x) / size, az = (q - z) / size, start = run;
      run += size;
      if (size < 2) continue;
      const mx = (x + p) / 2, mz = (z + q) / 2, road = near(mx, mz);
      if (road.far > setup.reach || (road.x - mx) * az - (road.z - mz) * ax < -0.25 * road.far) continue;
      const wall = new Wall(pen, x, z, ax, az), here = taken.filter(t => t.nx * az - t.nz * ax > 0.9 && Math.abs((t.x - x) * az - (t.z - z) * ax) < 1.2).map(t => ({ ...t, a: (t.x - x) * ax + (t.z - z) * az }));
      for (let k = Math.floor(start / tile); k * tile < run; k++) for (let up = Math.floor(base / high); up * high < Math.min(top, setup.high); up++) for (const piece of pieces) {
        const y = up * high + piece.y; let a = k * tile + piece.x - start, w = piece.w;
        // Bands run on to the corner; everything else is there whole or not at all.
        if (piece.what === 'band') { const end = Math.min(size, a + w); a = Math.max(0, a); w = end - a; if (w < 0.3) continue; }
        if (a < 0.06 && piece.what !== 'band' || a + w > size - 0.06 && piece.what !== 'band' || y < base + 0.3 || y + piece.h > top - 0.15) continue;
        const low = y - base < 2.6; if (low && piece.what !== 'window' && piece.what !== 'cooler') continue;
        if (here.some(t => a < t.a + t.half && a + w > t.a - t.half && y - 0.3 < t.high && y + piece.h > t.low)) continue;
        const dice = Math.abs(Math.sin(seed * 12.9898 + k * 78.233 + up * 37.719 + piece.x * 4.1 + (piece.what === 'window' ? 0 : piece.y)) * 43758.5453) % 1;
        build(wall, piece, a, y, dice, paint);
      }
      if (pen.position.length > PIECE * 3) { yield meshOf(pen); pen = new Pen(); walls = 0; }
    }
    if ((walls += n) > 60) { yield pen.position.length ? meshOf(pen) : null; pen = new Pen(); walls = 0; }
  }
  if (pen.position.length) yield meshOf(pen);
}
