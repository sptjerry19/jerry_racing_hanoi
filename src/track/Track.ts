import map from '../config/route.json';
import junction from '../config/junctions.json';
import shape from '../config/track.json';
import { clamp, smooth } from '../core/math';
import { Route, type RouteSegment } from './Route';

export type Level = 'deck' | 'ramp' | 'ground';
/** Goes from the deck at `start` down to the ground, `length` metres along the road in direction `dir`, `width` between its walls. `to`: places on the exit sign. */
export interface Ramp { side: number; start: number; dir: number; length: number; width: number; to: string[] }
/** Gap in the strip under the viaduct, for streets or for turning back. `turning`: sides whose road has an extra lane for it. */
export interface Opening { s0: number; s1: number; name: string; turning: number[] }
/** Wall along the road: at offset d(s) between s0 and s1, solid from y0(s) to y1(s). */
export interface SideWall { s0: number; s1: number; d: (s: number) => number; y0: (s: number) => number; y1: (s: number) => number; look: 'barrier' | 'none' }
export interface Post { s: number; d: number; x: number; z: number; radius: number; y0: number; y1: number }
/** Street lamp or traffic light at the edge of the ground road. */
export interface Pole { kind: 'lamp' | 'signal'; s: number; side: number }
/** Round end of the deck. `dir` is the way it opens away from the road. */
export interface Turnaround { s: number; dir: number; radius: number; y: number }
/** Contact of one point with a wall: depth in metres and the way out, in world x and z. */
export interface Contact { depth: number; nx: number; nz: number }

export interface TrackData extends Omit<typeof shape, '_note' | 'poles' | 'roads' | 'sections' | 'water'> {
  pole: typeof shape.poles;
  /** Stations of the two ends of the main road. `start` is the frame at `from`. */
  from: number;
  to: number;
  start: { x: number; z: number; heading: number };
  segments: RouteSegment[];
  ramps: Ramp[];
  openings: Opening[];
  poles: Pole[];
  /** Stretches with a ground road beside the main road, sorted. */
  roads: [number, number][];
  sections: Section[];
  /** Where the ground under the road is river or lake. */
  water: [number, number][];
  /** Length of the slots of the index of walls and posts, metres. */
  bucket?: number;
}
/** One stretch of the structure. "river": a bridge over water, with no ground below. */
export interface Section { s0: number; s1: number; kind: 'viaduct' | 'flyover' | 'grade' | 'bridge' | 'river'; name: string; look?: string }
/** Wall across the ground road where it ends. `dir`: the side the road lies on (1: larger s). From `inner` to `outer` metres off the middle, both sides. */
export interface CrossWall { s: number; dir: number; inner: number; outer: number; y0: number; y1: number }

/** What lies along the road, by slots of station, so that a look-up does not grow with the length. */
class Bins<T> {
  private readonly slots = new Map<number, T[]>();
  private static readonly none: never[] = [];
  constructor(private readonly size: number) {}
  add(item: T, s0: number, s1: number): void {
    for (let i = Math.floor(s0 / this.size), to = Math.floor(s1 / this.size); i <= to; i++) { const slot = this.slots.get(i); if (slot) slot.push(item); else this.slots.set(i, [item]); }
  }
  at(s: number): readonly T[] { return this.slots.get(Math.floor(s / this.size)) ?? Bins.none; }
}

/** Ground road stretches that reach an end of the main road stop this far short of it, unless the deck is high enough to turn round under it. */
const SHORT = 80;
/** A ramp of the game's own, where a ground road ends and the map has none: shortest length, and metres of run per metre of height after the gore. */
const LINK = { least: 180, run: 25, near: 900 };

/** Everything a car can stand on or hit, in road coordinates. No rendering. */
export class Track {
  readonly route: Route;
  readonly walls: SideWall[] = [];
  readonly crosses: CrossWall[] = [];
  readonly posts: Post[] = [];
  /** Discs at both ends of the main road, for turning back. */
  readonly turnarounds: Turnaround[] = [];
  /** The map's ramps with a road at their foot, and the game's own where a ground road would end with no way on. */
  readonly ramps: Ramp[];
  /** The ends of the main road, a metre inside `route.from` and `route.to`. */
  readonly deckStart: number;
  readonly deckEnd: number;
  /** First station from 0 on where the deck stands on piers. */
  readonly fillEnd: number;
  /** Stretches on piers, and the rest: at ground level or on a bank. Together they cover the road. */
  readonly raised: [number, number][] = [];
  readonly banks: [number, number][] = [];
  /** Stretches that really have a ground road. */
  readonly roads: [number, number][];
  /** Stations of the piers, and of the expansion joints among them. */
  readonly piers: number[] = [];
  readonly joints: number[] = [];
  /** Kerbed strips between the ground roads, with hedges and piers: [s0, s1]. */
  readonly islands: [number, number][] = [];
  /** Per side, stretches where the strip is narrow because a ramp or a turning lane needs the room. */
  private readonly pockets: Record<number, Bins<[number, number]>>;
  private readonly wallBins: Bins<SideWall>;
  private readonly crossBins: Bins<CrossWall>;
  private readonly postBins: Bins<Post>;
  private readonly rampBins: Bins<Ramp>;
  private readonly islandBins: Bins<[number, number]>;

  constructor(readonly data: TrackData) {
    this.route = new Route(data.segments, data.start, data.from);
    const { deck, turnaround: { radius }, ground, piers, median } = data, size = data.bucket ?? 50, { from, to } = this.route;
    this.wallBins = new Bins(size); this.crossBins = new Bins(size); this.postBins = new Bins(size); this.rampBins = new Bins(size); this.islandBins = new Bins(size);
    this.pockets = { [1]: new Bins(size), [-1]: new Bins(size) };
    this.deckStart = from + 1; this.deckEnd = to - 1;

    let run = from, high = this.deckY(from) >= deck.fill;
    for (let s = Math.ceil(from) + 1; s <= to; s++) if (this.deckY(s) >= deck.fill !== high) { (high ? this.raised : this.banks).push([run, s]); run = s; high = !high; }
    (high ? this.raised : this.banks).push([run, to]);
    let fill = Math.max(0, from);
    while (fill < to && this.deckY(fill) < deck.fill) fill++;
    this.fillEnd = fill;

    this.roads = groundRoads(data, s => this.deckY(s));
    this.ramps = this.allRamps();
    const reach = Math.sqrt(radius ** 2 - deck.halfWidth ** 2) - 1;
    this.turnarounds.push({ s: from - reach, dir: -1, radius, y: this.deckY(from) }, { s: to + reach, dir: 1, radius, y: this.deckY(to) });

    const top = (s: number) => this.deckY(s) + deck.barrier, under = (s: number) => this.deckY(s) < deck.fill ? -1 : this.deckY(s) - deck.thickness;
    /** A ground road that runs to an end of the route goes on a little past it. */
    const past = this.roads.map(([a, b]): [number, number] => [a <= from ? a - ground.overrun : a, b >= to ? b + ground.overrun : b]);
    for (const side of [1, -1]) {
      let at = this.deckStart;
      const gaps = this.ramps.filter(r => r.side === side).map(r => this.span(r, 0, data.ramp.gap)).sort((a, b) => a[0] - b[0]);
      for (const [a, b] of [...gaps, [this.deckEnd, this.deckEnd]]) {
        if (a > at) this.wall({ s0: at, s1: a, d: () => side * deck.halfWidth, y0: under, y1: top, look: 'barrier' });
        at = Math.max(at, b);
      }
      this.wall({ s0: from + deck.medianMargin, s1: to - deck.medianMargin, d: () => side * deck.medianHalf, y0: under, y1: top, look: 'none' });
      for (const [s0, s1] of past) this.wall({ s0, s1, d: () => side * ground.halfWidth, y0: () => -1, y1: () => 3, look: 'none' });
    }
    for (const [a, b] of past) for (const [s, dir] of [[a, 1], [b, -1]]) {
      // Under a low deck its own barriers close the middle; under a high one the wall goes right across.
      const y = this.deckY(s), open = y >= deck.fill, cross = { s, dir, inner: open ? 0 : deck.halfWidth, outer: ground.halfWidth, y0: -1, y1: open ? Math.min(3, y - deck.thickness) : 3 };
      this.crosses.push(cross); this.crossBins.add(cross, s - 3, s + 3);
    }
    for (const s of [from + deck.medianMargin, to - deck.medianMargin]) this.post(s, 0, deck.medianHalf, under(s), top(s));

    for (const ramp of this.ramps) {
      const y = (s: number) => this.rampY(ramp, s), rail = (s: number) => y(s) + deck.barrier, foot = (s: number) => y(s) - 0.6;
      const inner = ramp.side * (deck.halfWidth + data.ramp.wallInset), outer = (s: number) => ramp.side * this.rampOuter(ramp, s);
      const [a, b] = this.span(ramp, 0, ramp.length), [c, d] = this.span(ramp, data.ramp.gap, ramp.length);
      this.rampBins.add(ramp, a, b);
      this.wall({ s0: a, s1: b, d: outer, y0: foot, y1: rail, look: 'none' });
      this.wall({ s0: c, s1: d, d: () => inner, y0: foot, y1: rail, look: 'none' });
      // Below the ramp nobody drives, except where a street or a turning place passes under it.
      for (const [s0, s1] of this.closed(a, b)) this.wall({ s0, s1, d: outer, y0: () => -1, y1: foot, look: 'none' });
      const gore = ramp.start + ramp.dir * data.ramp.gap, end = ramp.start + ramp.dir * ramp.length;
      this.post(gore, inner, 0.45, under(gore), top(gore));
      this.post(end, inner, 0.3, 0, deck.barrier);
      this.post(end, ramp.side * (deck.halfWidth + ramp.width), 0.3, 0, deck.barrier);
      this.pocket(ramp.side, this.span(ramp, 0, ramp.length + median.merge));
    }
    // A bare test road without ramps has no strip either.
    if (this.ramps.length) for (const [a, b] of this.roads) this.islands.push(...this.closed(a + SHORT, b - SHORT));
    for (const i of this.islands) this.islandBins.add(i, i[0] - 3, i[1] + 3);
    for (const o of data.openings) for (const side of o.turning) this.pocket(side, side > 0 ? [o.s0 - median.pocket, o.s1] : [o.s0, o.s1 + median.pocket]);

    if (this.ramps.length) for (const p of data.poles) this.post(p.s, p.side * data.pole.offset, data.pole.radius, 0, 6);

    this.placePiers();
    for (const s of this.piers) for (const side of [1, -1]) this.post(s, side * (piers.across - piers.radius), piers.radius, 0, under(s));
    for (const t of this.turnarounds) if (t.y >= deck.fill) this.post(t.s, 0, 1.6, 0, t.y - deck.thickness);
  }

  /** The stretches between a and b that no opening cuts. */
  closed(a: number, b: number): [number, number][] {
    const out: [number, number][] = [];
    for (const o of this.data.openings) if (o.s1 > a && o.s0 < b) { if (o.s0 > a) out.push([a, o.s0]); a = o.s1; }
    if (b > a) out.push([a, b]);
    return out;
  }

  /** The stretch of ground road at a station, or null. */
  roadAt(s: number): [number, number] | null { return this.roads.find(([a, b]) => s >= a && s <= b) ?? null; }
  sectionAt(s: number): Section | null { return this.data.sections.find(x => s >= x.s0 && s < x.s1) ?? null; }
  /** Whether a car there belongs to the main road: up on the deck, or between its barriers where it lies low. */
  onMain(s: number, d: number, y: number): boolean {
    const high = this.deckY(s);
    return high > 1 ? y > 0.5 * high : Math.abs(d) < this.data.deck.halfWidth + this.data.deck.rail;
  }
  /** Walls and posts that a car at station `s` can reach. */
  wallsAt(s: number): readonly SideWall[] { return this.wallBins.at(s); }
  postsAt(s: number): readonly Post[] { return this.postBins.at(s); }

  /** The map's ramps whose foot has a road, then ramps at those ends of ground roads that the map leaves without a way on or off. */
  private allRamps(): Ramp[] {
    const { data } = this, ramps = data.ramps.filter(r => this.roadAt(r.start + r.dir * r.length));
    if (!data.ramps.length) return ramps;
    const { from, to } = this.route;
    for (const [a, b] of this.roads) for (const [end, dir] of [[a, 1], [b, -1]]) {
      // A road that runs out at an end of the route is turned round on, under the deck.
      if (dir > 0 ? a <= from : b >= to) continue;
      for (const side of [1, -1]) {
        const served = ramps.some(r => r.side === side && r.dir === dir && (r.start + r.dir * r.length - end) * dir > 0 && (r.start + r.dir * r.length - end) * dir < LINK.near);
        if (served) continue;
        let top = end + dir * 5, length = LINK.least;
        for (let i = 0; i < 8; i++) {
          length = Math.max(LINK.least, data.ramp.gap + LINK.run * Math.max(this.deckY(top), this.deckY(top + dir * length / 2), this.deckY(top + dir * length)));
          const taken = ramps.find(r => { if (r.side !== side) return false; const [c, d] = this.span(r, 0, r.length); return d > Math.min(top, top + dir * length) - 40 && c < Math.max(top, top + dir * length) + 40; });
          if (!taken) break;
          top = this.span(taken, 0, taken.length)[dir > 0 ? 1 : 0] + dir * 41;
        }
        const foot = top + dir * length;
        if (foot > a && foot < b) ramps.push({ side, start: top, dir, length, width: data.ramp.wide, to: [] });
      }
    }
    return ramps;
  }

  /** Equal spans both ways from the joint seen on photographs, stretched or cut short where a street passes. */
  private placePiers(): void {
    const { spacing, longest, anchor, joint, clear } = this.data.piers, zones: [number, number][] = [], { from, to } = this.route, { fill } = this.data.deck;
    for (const o of this.data.openings) {
      const last = zones.at(-1);
      if (last && o.s0 - last[1] < 12) last[1] = o.s1 + clear; else zones.push([o.s0 - clear, o.s1 + clear]);
    }
    const start = clamp(anchor, from, to), found: [number, number][] = [[start, 0]];
    for (const dir of [1, -1]) for (let s = start, i = dir; ; i += dir) {
      const before = s;
      s += dir * spacing;
      const zone = zones.find(([a, b]) => s > a && s < b);
      if (zone) { const [near, far] = dir > 0 ? zone : [zone[1], zone[0]]; s = Math.abs(far - before) <= longest || Math.abs(near - before) < 8 ? far : near; }
      if (dir > 0 ? s > to : s < from) break;
      found.push([s, i]);
    }
    for (const [s, i] of found.sort((a, b) => a[0] - b[0])) if (this.deckY(s) >= fill) { this.piers.push(s); if (i % joint === 0) this.joints.push(s); }
  }
  /** Number of expansion joints before a station: it changes when a car rolls over one. */
  jointsBefore(s: number): number {
    let low = 0, high = this.joints.length;
    while (low < high) { const middle = (low + high) >> 1; if (this.joints[middle] < s) low = middle + 1; else high = middle; }
    return low;
  }

  /** Metres from the top of a ramp to where it stands on a bank instead of girders; 0 when it lies low all the way. */
  bankFrom(ramp: Ramp): number { let u = ramp.length; while (u > 0 && this.rampY(ramp, ramp.start + ramp.dir * u) < this.data.deck.fill) u--; return u; }

  /** Half width of the strip under the viaduct on one side: where the ground road begins. */
  medianEdge(side: number, s: number): number {
    const { half, pocketHalf, taper } = this.data.median;
    let open = 0;
    for (const [a, b] of this.pockets[side].at(s)) open = Math.max(open, smooth(1 - Math.max(a - s, s - b) / taper));
    return half + (pocketHalf - half) * open;
  }

  /** Height of the elevated road surface. */
  deckY(s: number): number { return heightAt(this.data.deck.heights, s); }
  rampY(ramp: Ramp, s: number): number {
    return this.deckY(s) * (1 - smooth((ramp.dir * (s - ramp.start) - this.data.ramp.gap) / (ramp.length - this.data.ramp.gap)));
  }
  /** Outer edge of a ramp, as a distance from the centre line. */
  rampOuter(ramp: Ramp, s: number): number {
    return this.data.deck.halfWidth + ramp.width * smooth(ramp.dir * (s - ramp.start) / this.data.ramp.taper);
  }

  /** The surface a car at height `y` rests on: the highest one that is not above its reach. */
  surface(s: number, d: number, y: number, reach: number): { y: number; level: Level } {
    let best = 0, level: Level = 'ground';
    const take = (height: number, name: Level) => { if (height <= y + reach && (height > best || height === best && height === 0)) { best = height; level = name; } };
    const { halfWidth } = this.data.deck;
    const across = Math.abs(d);
    // Where the main road lies on the ground it is still the main road.
    if (s >= this.deckStart - 1 && s <= this.route.to && across <= halfWidth) { const h = this.deckY(s); if (h <= y + reach) { best = h; level = 'deck'; } }
    for (const t of this.turnarounds) if (Math.hypot(s - t.s, d) <= t.radius) take(t.y, 'deck');
    for (const ramp of this.rampBins.at(s)) {
      const along = ramp.dir * (s - ramp.start);
      if (d * ramp.side > halfWidth && along >= 0 && along <= ramp.length && across <= this.rampOuter(ramp, s)) take(this.rampY(ramp, s), 'ramp');
    }
    return { y: best, level };
  }

  /** Test one corner of a car against the walls. `from` is the car's centre, which tells the side it is on. */
  wallContact(corner: { s: number; d: number }, from: { s: number; d: number }, y: number): Contact | null {
    const { s, d } = corner, middle = y + 0.4;
    let best: Contact | null = null;
    const hit = (depth: number, ns: number, nd: number) => {
      if (depth <= 0 || (best && depth <= best.depth)) return;
      const h = this.route.frame(s).heading, size = Math.hypot(ns, nd);
      ns /= size; nd /= size;
      best = { depth, nx: Math.sin(h) * ns - Math.cos(h) * nd, nz: Math.cos(h) * ns + Math.sin(h) * nd };
    };
    for (const w of this.wallBins.at(s)) {
      if (s < w.s0 || s > w.s1) continue;
      const at = w.d(s), side = Math.sign(from.d - w.d(clamp(from.s, w.s0, w.s1))) || 1;
      const depth = (at - d) * side;
      if (depth <= 0 || depth > 2.6 || middle < w.y0(s) || middle > w.y1(s)) continue;
      const slope = (w.d(Math.min(w.s1, s + 0.5)) - w.d(Math.max(w.s0, s - 0.5)));
      hit(depth, -slope * side, side);
    }
    for (const c of this.crossBins.at(s)) {
      const depth = (c.s - s) * c.dir, across = Math.abs(d);
      if (depth <= 0 || depth > 2.6 || (from.s - c.s) * c.dir <= 0 || across < c.inner || across > c.outer || middle < c.y0 || middle > c.y1) continue;
      hit(depth, c.dir, 0);
    }
    const { median, deck } = this.data;
    if (middle < median.height + 0.05) for (const [a, b] of this.islandBins.at(s)) {
      const across = Math.abs(d);
      if (s < a || s > b || (across < deck.halfWidth + deck.rail && this.deckY(s) < deck.fill)) continue;
      const beside = this.medianEdge(Math.sign(d) || 1, s) - across, end = Math.min(s - a, b - s);
      if (beside <= Math.min(end, 2.6)) hit(beside, 0, d); else if (end <= 2.6) hit(end, s - a < b - s ? -1 : 1, 0);
    }
    for (const t of this.turnarounds) {
      if ((s - (t.dir < 0 ? this.deckStart : this.deckEnd)) * t.dir <= 0 || Math.abs(middle - t.y) > 2) continue;
      const out = Math.hypot(s - t.s, d);
      hit(out - t.radius, -(s - t.s), -d);
    }
    return best;
  }

  private span(ramp: Ramp, from: number, to: number): [number, number] {
    const a = ramp.start + ramp.dir * from, b = ramp.start + ramp.dir * to;
    return a < b ? [a, b] : [b, a];
  }
  private wall(w: SideWall): void { this.walls.push(w); this.wallBins.add(w, w.s0, w.s1); }
  private pocket(side: number, span: [number, number]): void { const { taper } = this.data.median; this.pockets[side].add(span, span[0] - taper, span[1] + taper); }
  private post(s: number, d: number, radius: number, y0: number, y1: number): void {
    const { x, z } = this.route.toWorld(s, d), p = { s, d, x, z, radius, y0, y1 };
    this.posts.push(p); this.postBins.add(p, s - 8, s + 8);
  }
}

/** The stretches of ground road of a track: not over water, short of an end where the deck is too low to turn round under. */
function groundRoads(data: Pick<TrackData, 'roads' | 'water' | 'from' | 'to' | 'deck'>, deckY: (s: number) => number): [number, number][] {
  const { from, to, deck } = data;
  let out: [number, number][] = data.roads.map(([a, b]): [number, number] => [Math.max(a, from), Math.min(b, to)]);
  for (const [w0, w1] of data.water) out = out.flatMap(([a, b]): [number, number][] => w1 <= a || w0 >= b ? [[a, b]] : [[a, w0], [w1, b]]);
  for (const r of out) {
    if (r[0] <= from && deckY(from) < deck.fill) r[0] = from + SHORT;
    if (r[1] >= to && deckY(to) < deck.fill) r[1] = to - SHORT;
  }
  return out.filter(([a, b]) => b - a > 150).sort((p, q) => p[0] - q[0]);
}

/** Height between the given [station, height] points, eased; level before the first and after the last. */
function heightAt(points: number[][], s: number): number {
  let low = 0, high = points.length - 1;
  if (s >= points[high][0]) return points[high][1];
  while (low + 1 < high) { const middle = (low + high) >> 1; if (points[middle][0] > s) high = middle; else low = middle; }
  const [a, ya] = points[low], [b, yb] = points[high];
  return ya + (yb - ya) * smooth((s - a) / (b - a));
}

/** Lamps at even spacing along the ground roads, but not in the mouth of a street; a traffic light at each stop line of the ring road. */
function poles(roads: [number, number][]): Pole[] {
  const { spacing } = shape.poles, out: Pole[] = [];
  for (const side of [1, -1]) {
    for (const [a, b] of roads) for (let s = spacing / 2 + Math.ceil((a - spacing / 2) / spacing) * spacing; s < b; s += spacing) if (!map.mouths.some(m => m.side === side && s > m.s0 - 1.5 && s < m.s1 + 1.5)) out.push({ kind: 'lamp', s, side });
    for (const s of stops(side)) if (roads.some(([a, b]) => s >= a && s <= b)) out.push({ kind: 'signal', s, side });
  }
  return out;
}
/** Where traffic on one side of the ring road waits: before each junction with lights, but once for two crossings close together. */
function stops(side: number): number[] {
  const lit = map.openings.filter(o => junction.signals.some(s => s > o.s0 && s < o.s1)), near = (o: { s0: number; s1: number }) => side > 0 ? o.s0 : -o.s1, far = (o: { s0: number; s1: number }) => side > 0 ? o.s1 : -o.s0;
  return lit.filter(o => !lit.some(p => p !== o && near(p) < near(o) && near(o) - far(p) < junction.stop.group)).map(o => side * (near(o) - junction.stop.before));
}

/** What the files may leave out: then the line begins at 0 and has its ground road all the way. */
const line = map as typeof map & { from?: number; to?: number }, extra = shape as typeof shape & { roads?: [number, number][]; sections?: Section[]; water?: [number, number][] };
const from = line.from ?? 0, to = line.to ?? from + map.curvature.length * map.step;
const layout = { from, to, deck: shape.deck, roads: extra.roads ?? [[from, to] as [number, number]], water: extra.water ?? [], sections: extra.sections ?? [{ s0: from, s1: to, kind: 'viaduct', name: 'Vành đai 3' } as Section] };

/** Ring Road 3 from Thang Long bridge to Thanh Tri bridge: line, ramps, openings and names from OpenStreetMap, the rest from track.json. */
export const trackData: TrackData = {
  ...shape, ...layout, start: map.start, ramps: map.ramps, pole: shape.poles, poles: poles(groundRoads(layout, s => heightAt(shape.deck.heights, s))),
  // Five lanes or more on the map: three straight on, and room to wait for the turn.
  openings: map.openings.map(({ s0, s1, name }) => ({ s0, s1, name, turning: [1, -1].filter(side => map.arrows.some(a => a.side === side && a.lanes.length >= 5 && a.s > s0 - 12 && a.s < s1 + 12)) })),
  segments: map.curvature.map(k => ({ length: map.step, radius: k ? 1 / k : 0 })),
};
/** Street names by station. */
export const streets = { along: map.along, crossings: map.crossings, corners: map.corners };
/** What joins the ground road at its edge, painted lane arrows (left to right as the driver sees them) the underpasses beside it and the flyovers further off. */
export const junctions = { mouths: map.mouths, arrows: map.arrows, underpasses: map.underpasses, flyovers: map.flyovers };
