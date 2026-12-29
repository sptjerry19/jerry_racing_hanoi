import { clamp } from '../core/math';

/** A point of the centre line. Forward is (sin h, cos h) in (x, z); right is (-cos h, sin h). */
export interface Frame { x: number; z: number; heading: number; curvature: number }
export interface Station { s: number; d: number }
export interface RouteSegment { length: number; radius: number }
interface Piece { s: number; length: number; x: number; z: number; heading: number; curvature: number }
/** A run of coarse points of the line with a circle round them, for searching without a hint. */
interface Block { x: number; z: number; r: number; points: { x: number; z: number; s: number }[] }

const COARSE = 25, BLOCK = 32;

/**
 * Centre line made of straights and arcs. World x is east, z is south, y is up.
 * A place on the map is (s, d): metres along the line, and metres to the right of it.
 * Stations run from `from` to `to`; `start` is the frame at `from`. Beyond both ends the line runs on straight.
 */
export class Route {
  readonly to: number;
  /** Metres from `from` to `to`. */
  readonly length: number;
  private readonly pieces: Piece[] = [];
  private readonly blocks: Block[] = [];

  constructor(segments: RouteSegment[], start = { x: 0, z: 0, heading: 0 }, readonly from = 0) {
    let { x, z, heading } = start, s = from;
    const add = (length: number, curvature: number) => {
      const piece = { s, length, x, z, heading, curvature };
      this.pieces.push(piece);
      const end = at(piece, length);
      s += length; x = end.x; z = end.z; heading = end.heading;
    };
    for (const segment of segments) add(segment.length, segment.radius ? 1 / segment.radius : 0);
    this.to = s; this.length = s - from;
    add(1e6, 0);
    const points: Block['points'] = [];
    for (let p = from - 100; p <= this.to + 100; p += COARSE) { const f = this.frame(p); points.push({ x: f.x, z: f.z, s: p }); }
    for (let i = 0; i < points.length; i += BLOCK) {
      const run = points.slice(i, i + BLOCK), mx = run.reduce((a, p) => a + p.x, 0) / run.length, mz = run.reduce((a, p) => a + p.z, 0) / run.length;
      this.blocks.push({ x: mx, z: mz, r: Math.max(...run.map(p => Math.hypot(p.x - mx, p.z - mz))), points: run });
    }
  }

  frame(s: number): Frame {
    if (s < this.from) return at({ ...this.pieces[0], curvature: 0 }, s - this.from);
    let low = 0, high = this.pieces.length - 1;
    while (low < high) { const middle = (low + high + 1) >> 1; if (this.pieces[middle].s > s) high = middle - 1; else low = middle; }
    return at(this.pieces[low], s - this.pieces[low].s);
  }

  toWorld(s: number, d: number): { x: number; z: number; heading: number } {
    const f = this.frame(s);
    return { x: f.x - Math.cos(f.heading) * d, z: f.z + Math.sin(f.heading) * d, heading: f.heading };
  }

  /** Nearest station. `hint` is a nearby s, such as the last answer; without it the whole line is searched. */
  project(x: number, z: number, hint?: number): Station {
    let s = hint ?? this.search(x, z);
    for (let i = 0; i < 8; i++) {
      const f = this.frame(s), dx = x - f.x, dz = z - f.z;
      const along = dx * Math.sin(f.heading) + dz * Math.cos(f.heading);
      const d = -dx * Math.cos(f.heading) + dz * Math.sin(f.heading);
      const step = along / Math.max(0.2, 1 - f.curvature * d);
      s += clamp(step, -120, 120);
      if (Math.abs(step) < 1e-6) break;
    }
    const f = this.frame(s);
    return { s, d: -(x - f.x) * Math.cos(f.heading) + (z - f.z) * Math.sin(f.heading) };
  }

  private search(x: number, z: number): number {
    let best = 0, bestDistance = Infinity;
    const look = (b: Block) => { for (const p of b.points) { const q = Math.hypot(x - p.x, z - p.z); if (q < bestDistance) { bestDistance = q; best = p.s; } } };
    // The block that can hold the nearest point first: most others are then ruled out by their circles.
    const near = this.blocks.map(b => Math.hypot(x - b.x, z - b.z) - b.r);
    let first = 0;
    for (let i = 1; i < near.length; i++) if (near[i] < near[first]) first = i;
    look(this.blocks[first]);
    this.blocks.forEach((b, i) => { if (i !== first && near[i] < bestDistance) look(b); });
    return best;
  }
}

function at(p: Piece, t: number): Frame {
  if (!p.curvature) {
    return { x: p.x + Math.sin(p.heading) * t, z: p.z + Math.cos(p.heading) * t, heading: p.heading, curvature: 0 };
  }
  // The arc turns about a point `radius` to the right (to the left when negative).
  const r = 1 / p.curvature, heading = p.heading - t * p.curvature;
  const cx = p.x - Math.cos(p.heading) * r, cz = p.z + Math.sin(p.heading) * r;
  return { x: cx + Math.cos(heading) * r, z: cz - Math.sin(heading) * r, heading, curvature: p.curvature };
}
