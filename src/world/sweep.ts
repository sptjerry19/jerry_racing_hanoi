import { BufferGeometry, Float32BufferAttribute } from 'three';
import type { Route } from '../track/Route';

export type Along = (s: number) => number;
/** Cross-section point: metres right of the centre line, and height. */
export type ProfilePoint = [d: number | Along, y: number | Along];
const at = (v: number | Along, s: number): number => typeof v === 'number' ? v : v(s);

/** Collects quads into one flat-shaded mesh. UVs are in metres. */
export class MeshPen {
  private readonly position: number[] = [];
  private readonly uv: number[] = [];
  /** Only what lies between the stations `lo` and `hi` is drawn: one piece of a long road. */
  constructor(private readonly route: Route, readonly lo = -Infinity, readonly hi = Infinity) {}

  /** Whether a station belongs to this piece. */
  has(s: number): boolean { return s >= this.lo && s < this.hi; }

  /** Pull a cross-section along the road. Listed left to right, the surface faces up. */
  sweep(s0: number, s1: number, profile: ProfilePoint[], step = 5): this {
    s0 = Math.max(s0, this.lo); s1 = Math.min(s1, this.hi);
    if (s1 <= s0) return this;
    const n = Math.max(1, Math.ceil((s1 - s0) / step));
    const row = (i: number) => {
      const s = s0 + (s1 - s0) * i / n;
      let run = 0, last: [number, number] | null = null;
      return profile.map(([d, y]) => {
        const across = at(d, s), height = at(y, s);
        if (last) run += Math.hypot(across - last[0], height - last[1]);
        last = [across, height];
        const p = this.route.toWorld(s, across);
        return [p.x, height, p.z, run, s];
      });
    };
    let a = row(0);
    for (let i = 1; i <= n; i++) {
      const b = row(i);
      for (let k = 0; k < profile.length - 1; k++) this.quad(a[k], a[k + 1], b[k], b[k + 1]);
      a = b;
    }
    return this;
  }
  /** The same on the left or right side of the road: the profile is given for the right, from the middle outwards. */
  side(side: number, s0: number, s1: number, profile: ProfilePoint[], step = 5): this {
    return this.sweep(s0, s1, side > 0 ? profile : profile.map(([d, y]): ProfilePoint => [s => -at(d, s), y]).reverse(), step);
  }
  /** Flat strip between two offsets on one side. */
  strip(side: number, s0: number, s1: number, d0: number | Along, d1: number | Along, y: number | Along, step = 5): this {
    return this.side(side, s0, s1, [[d0, y], [d1, y]], step);
  }
  /** Strip across the road, square to it, seen from the side `facing` (1: from larger s). */
  wall(s: number, d0: number, d1: number, y0: number, y1: number, facing: number): this {
    if (!this.has(s)) return this;
    const [a, b] = d0 < d1 === facing > 0 ? [d1, d0] : [d0, d1];
    const corner = (d: number, y: number) => { const p = this.route.toWorld(s, d); return [p.x, y, p.z, d, y]; };
    this.quad(corner(a, y0), corner(b, y0), corner(a, y1), corner(b, y1));
    return this;
  }
  /** Low block standing on the road: four sides and a top. */
  block(s0: number, s1: number, d0: number, d1: number, y0: number, y1: number): this {
    const [l, r] = d0 < d1 ? [d0, d1] : [d1, d0];
    this.sweep(s0, s1, [[l, y0], [l, y1], [r, y1], [r, y0]]);
    return this.wall(s0, l, r, y0, y1, -1).wall(s1, l, r, y0, y1, 1);
  }
  /** Flat convex shape from corners in road coordinates [s, d], clockwise as seen on a map with d to the right and s upwards. */
  patch(corners: [number, number][], y: number | Along): this {
    if (!this.has(corners[0][0])) return this;
    const p = corners.map(([s, d]) => { const w = this.route.toWorld(s, d); return [w.x, at(y, s), w.z, d, s]; });
    for (let i = 1; i + 1 < p.length; i++) this.triangle(p[0], p[i + 1], p[i]);
    return this;
  }
  /** Corners as [x, y, z, u, v]: left, right, then the same two further along. */
  quad(a: number[], b: number[], c: number[], d: number[]): void { this.triangle(a, b, c); this.triangle(b, d, c); }
  get empty(): boolean { return !this.position.length; }
  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.position, 3));
    g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2));
    g.computeVertexNormals();
    return g;
  }
  private triangle(...corners: number[][]): void { for (const p of corners) { this.position.push(p[0], p[1], p[2]); this.uv.push(p[3], p[4]); } }
}
