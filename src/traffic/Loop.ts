import type { Track } from '../track/Track';
import type { Kind } from './Traffic';

/** One lane from src/config/traffic.json; it exists on both sides of the road. */
export interface LaneRule { level: 'deck' | 'ground'; d: number; turn: number; kind: Kind; kmh: [number, number]; gap: number; edge: [number, number] }
export interface Spot { x: number; y: number; z: number; heading: number; pitch: number; s: number; d: number }

const STEP = 5, SIDE = 2, BRAKING = 1.6;

/** A part of a lane: from `start`, `length` metres along it. `metres`: the lane it stands for, for counting vehicles. */
export interface Arc { start: number; length: number; metres: number }

/** Room left between a half circle and the end of its road, metres. */
const SPARE = 6;

/**
 * Where the ground lanes turn at one end of a road: the station nearest that end where a half circle of every radius
 * clears walls, posts and kerbs, and passes high enough under the deck. `dir`: 1 at the far end, -1 at the near one.
 */
export function turnAt(track: Track, end: number, dir: number, radii: number[]): number {
  const widest = Math.max(...radii), { deck } = track.data, headroom = deck.thickness + 2.4;
  const clear = (c: number) => radii.every(r => {
    for (let k = 0, n = Math.ceil(r * Math.PI / 2); k <= n; k++) {
      const t = -Math.PI / 2 + Math.PI * k / n, middle = { s: c + dir * Math.cos(t) * r, d: -dir * Math.sin(t) * r };
      for (const out of [r - 1.1, r + 1.1]) {
        const s = c + dir * Math.cos(t) * out, d = -dir * Math.sin(t) * out, p = track.route.toWorld(s, d);
        if (Math.abs(d) < deck.halfWidth + deck.rail && track.deckY(s) < headroom) return false;
        if (track.wallContact({ s, d }, middle, 0)) return false;
        if (track.postsAt(s).some(q => q.y0 < 0.4 && q.y1 > 0.4 && Math.hypot(q.x - p.x, q.z - p.z) < q.radius + 0.1)) return false;
      }
    }
    return true;
  });
  for (let c = end - dir * (widest + SPARE); Math.abs(c - end) < 1500; c -= dir * 5) if (clear(c)) return c;
  return end - dir * (widest + SPARE);
}

/**
 * A lane as a closed line: down one side of the road, round the end, back on the other side and round the other end. `u` is metres along it.
 * The deck has one for each rule, from end to end of the route; the ground has one for each rule and stretch of road.
 */
export class Loop {
  readonly length: number;
  private readonly x: number[] = []; private readonly y: number[] = []; private readonly z: number[] = [];
  private readonly s: number[] = []; private readonly d: number[] = []; private readonly u: number[] = [];
  private readonly limit: number[] = [];
  /** Index by metre, for finding a point quickly. */
  private readonly index: Int32Array;
  /** First point of the straight part on each side. */
  private readonly first: Record<number, number> = {};
  private readonly from: number; private readonly to: number;

  /** `span`: the stations of the road the lane belongs to. `ends`: where it turns, near the low and the high end of it. */
  constructor(private readonly track: Track, readonly rule: LaneRule, readonly span: [number, number], ends: [number, number]) {
    const { route } = track, deck = rule.level === 'deck', r = deck ? rule.turn : rule.d;
    const centre = (dir: number) => ends[dir > 0 ? 1 : 0];
    // On the elevated road a car swings out to the right before the turn; below there is room for a plain half circle.
    const reach = deck ? Math.sqrt((2 * r) ** 2 - (rule.d + r) ** 2) : 0, swing = Math.asin(reach / (2 * r));
    this.from = centre(-1) + reach; this.to = centre(1) - reach;
    const add = (s: number, d: number) => { const p = route.toWorld(s, d); this.x.push(p.x); this.z.push(p.z); this.y.push(deck ? track.deckY(s) : 0); this.s.push(s); this.d.push(d); };
    for (const dir of [1, -1]) {
      const [a, b] = dir > 0 ? [this.from, this.to] : [this.to, this.from], n = Math.ceil(Math.abs(b - a) / STEP), end = centre(dir);
      this.first[dir] = this.x.length;
      for (let i = 0; i < n; i++) add(a + (b - a) * i / n, dir * rule.d);
      const out: [number, number][] = [];
      if (deck) for (let k = 0, m = Math.ceil(swing * r / 1.5); k < m; k++) { const t = swing * k / m; out.push([end - dir * (reach - Math.sin(t) * r), dir * (rule.d + (1 - Math.cos(t)) * r)]); }
      for (const [s, d] of out) add(s, d);
      const open = Math.PI / 2 + swing, arc = Math.ceil(2 * open * r / 1.5);
      for (let k = 0; k <= arc - (deck ? 0 : 1); k++) { const t = -open + 2 * open * k / arc; add(end + dir * Math.cos(t) * r, -dir * Math.sin(t) * r); }
      for (const [s, d] of out.reverse().slice(0, -1)) add(s, -d);
    }
    const { x, z, u } = this, n = x.length; let at = 0;
    for (let i = 0; i < n; i++) { u.push(at); const j = (i + 1) % n; at += Math.hypot(x[j] - x[i], z[j] - z[i]); }
    this.length = at;
    for (let i = 0; i < n; i++) {
      const h = (n + i - 1) % n, j = (i + 1) % n, a = Math.atan2(x[i] - x[h], z[i] - z[h]), b = Math.atan2(x[j] - x[i], z[j] - z[i]), bend = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) / Math.max(1, Math.hypot(x[j] - x[h], z[j] - z[h]) / 2);
      this.limit.push(Math.sqrt(SIDE / Math.max(bend, 1e-4)));
    }
    for (let i = 2 * n - 1; i >= 0; i--) { const a = i % n, b = (i + 1) % n; this.limit[a] = Math.min(this.limit[a], Math.sqrt(this.limit[b] ** 2 + 2 * BRAKING * Math.hypot(x[b] - x[a], z[b] - z[a]))); }
    this.index = new Int32Array(Math.ceil(at) + 1);
    for (let i = 0, k = 0; k < this.index.length; k++) { while (i + 1 < n && u[i + 1] <= k) i++; this.index[k] = i; }
  }

  private wrap(u: number): number { return u >= this.length ? u - this.length : u < 0 ? u + this.length : u; }
  private segment(u: number): number { let i = this.index[Math.floor(u)]; while (i + 1 < this.u.length && this.u[i + 1] <= u) i++; return i; }
  /** Metres from `a` forward to `b`. */
  ahead(a: number, b: number): number { const g = b - a; return g < 0 ? g + this.length : g; }
  limitAt(u: number): number { return this.limit[this.segment(this.wrap(u))]; }

  at(u: number, out: Spot = {} as Spot): Spot {
    u = this.wrap(u);
    const { x, y, z, s, d } = this, n = x.length, i = this.segment(u), j = (i + 1) % n, k = (i + 2) % n, h = (i + n - 1) % n, size = (i + 1 < n ? this.u[i + 1] : this.length) - this.u[i], t = (u - this.u[i]) / size;
    out.x = x[i] + (x[j] - x[i]) * t; out.y = y[i] + (y[j] - y[i]) * t; out.z = z[i] + (z[j] - z[i]) * t; out.s = s[i] + (s[j] - s[i]) * t; out.d = d[i] + (d[j] - d[i]) * t;
    // Directions of the points, blended, so that a car does not turn in jerks.
    const ax = x[j] - x[h], az = z[j] - z[h], bx = x[k] - x[i], bz = z[k] - z[i], a = Math.hypot(ax, az), b = Math.hypot(bx, bz);
    out.heading = Math.atan2(ax / a * (1 - t) + bx / b * t, az / a * (1 - t) + bz / b * t);
    out.pitch = Math.atan2((y[j] - y[h]) / a * (1 - t) + (y[k] - y[i]) / b * t, 1);
    return out;
  }
  /**
   * The parts of the lane within `reach` metres of station `s`: none when the road is further off, all of a short one.
   * Near an end of the road the window stays `2 * reach` long, so that the same length of lane is near everywhere.
   */
  window(s: number, reach: number): Arc[] {
    const [a, b] = this.span;
    if (s < a - reach || s > b + reach) return [];
    if (b - a <= 2 * reach) return [{ start: 0, length: this.length, metres: this.length }];
    const c = Math.min(Math.max(s, a + reach), b - reach), low = c - reach, high = c + reach;
    const arc = (from: number, to: number, metres: number): Arc => ({ start: from, length: this.ahead(from, to), metres });
    // At an end both sides and the turn between them are one piece.
    if (low <= this.from) return [arc(this.along(high, -1), this.along(high, 1), 4 * reach)];
    if (high >= this.to) return [arc(this.along(low, 1), this.along(low, -1), 4 * reach)];
    return [arc(this.along(low, 1), this.along(high, 1), 2 * reach), arc(this.along(high, -1), this.along(low, -1), 2 * reach)];
  }
  /** True on the straight part, `margin` metres away from the turns. */
  straight(s: number, margin: number): boolean { return s > this.from + margin && s < this.to - margin; }
  /** Place on this lane level with a station of the road. */
  along(s: number, side: number): number {
    const [a, b] = side > 0 ? [this.from, this.to] : [this.to, this.from], n = Math.ceil(Math.abs(b - a) / STEP), k = Math.min(Math.max((s - a) / (b - a), 0), 1) * n, i = Math.min(Math.floor(k), n - 1), p = this.first[side] + i, q = (p + 1) % this.u.length;
    return this.u[p] + ((q ? this.u[q] : this.length) - this.u[p]) * (k - i);
  }
  /** Nearest place to a car, or null when it is far from the lane. */
  find(car: { x: number; z: number; s: number; d: number }): number | null {
    const side = car.d >= 0 ? 1 : -1;
    if (car.s > this.from && car.s < this.to) return Math.abs(car.d * side - this.rule.d) < 8 ? this.along(car.s, side) : null;
    return this.closest(car.x, car.z, car.s < this.from ? -1 : 1, 8);
  }
  /** Places level with a point of the map, one on each side of the road, or in the turn. */
  passes(px: number, pz: number, hint: number): number[] {
    const { s } = this.track.route.project(px, pz, hint);
    if (s > this.from && s < this.to) return [this.along(s, 1), this.along(s, -1)];
    const u = this.closest(px, pz, s < this.from ? -1 : 1, Infinity);
    return u === null ? [] : [u];
  }
  private closest(px: number, pz: number, end: number, most: number): number | null {
    // Points of the turn: from the end of one straight part to the beginning of the other.
    const straight = Math.ceil((this.to - this.from) / STEP), n = this.x.length, a = this.first[end] + straight - 1, b = end > 0 ? this.first[-1] + 1 : n;
    let best = most, found: number | null = null;
    for (let k = a; k <= b; k++) { const i = k % n, q = Math.hypot(this.x[i] - px, this.z[i] - pz); if (q < best) { best = q; found = i; } }
    if (found === null) return null;
    const j = (found + 1) % n, h = Math.atan2(this.x[j] - this.x[found], this.z[j] - this.z[found]);
    return this.wrap(this.u[found] + (px - this.x[found]) * Math.sin(h) + (pz - this.z[found]) * Math.cos(h));
  }
}
