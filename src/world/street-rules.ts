import setup from '../config/junctions.json';
import { junctions, streets, type Track } from '../track/Track';
import type { City } from './CityView';
import { LANDMARKS } from './landmarks';
import { LIFE } from './street-plan';

/** Things on the ground keep this far from the centre line: nearer is a lane. */
const LANES = 30.3;
/** Within this a side street or a crossing still opens into the ring road. */
const VERGE = 36;
const CELL = 40;

export interface Segment { ax: number; az: number; bx: number; bz: number; half: number }
/** The open cuts of the underpasses beside the ring road, as pieces of their middle lines. */
export function cuts(): Segment[] {
  const out: Segment[] = [], sizes: Record<string, { width: number; open: number }> = setup.underpasses;
  for (const { name, arms } of junctions.underpasses) for (const p of arms) {
    const { width, open } = sizes[name];
    for (let i = 0, u = 0; i + 3 < p.length && u < open; i += 2) {
      const size = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]) || 1, k = Math.min(1, (open - u) / size);
      out.push({ ax: p[i], az: p[i + 1], bx: p[i] + (p[i + 2] - p[i]) * k, bz: p[i + 1] + (p[i + 3] - p[i + 1]) * k, half: width / 2 + 0.35 });
      u += size;
    }
  }
  return out;
}
const from = (x: number, z: number, { ax, az, bx, bz }: Segment): number => {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
};

/** A lake or river of public/map/water.json: its shore, and the islands in it, as x, z pairs. */
export interface Lake { ring: number[]; holes: number[][] }
/** What of the map the street life looks at. */
export type StreetCity = City & { lakes?: Lake[] };

/** Shapes looked up by the squares they lie over. */
class Grid<T> {
  private readonly squares = new Map<string, T[]>();
  add(item: T, x0: number, z0: number, x1: number, z1: number): void {
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
      const key = `${i},${j}`, list = this.squares.get(key); if (list) list.push(item); else this.squares.set(key, [item]);
    }
  }
  near(x: number, z: number): T[] { return this.squares.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []; }
}

/**
 * Where a thing may stand. `spot` is one disc of its footprint.
 * `street`: a car parked at the kerb of that side street may stand on it.
 */
export function rules(track: Track, city: StreetCity) {
  const { route } = track, areas = new Grid<number[][]>(), ways = new Grid<Segment>(), holes = new Grid<Segment>(), margin = 6;
  const area = (p: number[], holes: number[][] = []) => {
    const xs = p.filter((_, i) => !(i % 2)), zs = p.filter((_, i) => i % 2);
    areas.add([p, ...holes], Math.min(...xs) - margin, Math.min(...zs) - margin, Math.max(...xs) + margin, Math.max(...zs) + margin);
  };
  const line = (grid: Grid<Segment>, s: Segment) => grid.add(s, Math.min(s.ax, s.bx) - s.half - margin, Math.min(s.az, s.bz) - s.half - margin, Math.max(s.ax, s.bx) + s.half + margin, Math.max(s.az, s.bz) + s.half + margin);
  for (const b of city.buildings) area(b.slice(4));
  for (const w of city.water) area(w);
  for (const l of city.lakes ?? []) area(l.ring, l.holes);
  for (const l of LANDMARKS) for (const r of l.clear) area(r.flat());
  for (const { w, p } of city.streets) for (let i = 0; i + 3 < p.length; i += 2) line(ways, { ax: p[i], az: p[i + 1], bx: p[i + 2], bz: p[i + 3], half: w / 2 });
  for (const c of cuts()) line(holes, c);

  // Even and odd over all the rings together: a place on an island is outside.
  const within = (rings: number[][], x: number, z: number, r: number): boolean => {
    let inside = false;
    for (const p of rings) for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      if (from(x, z, { ax: p[j], az: p[j + 1], bx: p[i], bz: p[i + 1], half: 0 }) < r) return true;
      if (p[i + 1] > z !== p[j + 1] > z && x < p[i] + (z - p[i + 1]) / (p[j + 1] - p[i + 1]) * (p[j] - p[i])) inside = !inside;
    }
    return inside;
  };
  /** True where the edge of the ring road is left open: a side street, a zebra crossing, a corner. */
  const gap = (s: number, side: number, r: number): boolean =>
    junctions.mouths.some(m => m.side === side && s > m.s0 - r && s < m.s1 + r)
    || streets.crossings.some(c => Math.abs(s - c.s) < c.width / 2 + LIFE.zebra + r)
    || streets.corners.some(c => c.side === side && Math.abs(s - c.s) < 6);
  return {
    gap,
    spot(x: number, z: number, r: number, kerb = false, hint?: number): boolean {
      const q = route.project(x, z, hint), d = Math.abs(q.d);
      if (d - r < LANES || (d - r < VERGE && gap(q.s, Math.sign(q.d), r))) return false;
      return (kerb || !ways.near(x, z).some(s => from(x, z, s) < s.half + r))
        && !holes.near(x, z).some(s => from(x, z, s) < s.half + r)
        && !areas.near(x, z).some(p => within(p, x, z, r));
    },
  };
}
