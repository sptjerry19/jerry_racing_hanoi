import setup from '../config/autopilot.json';
import { approach, clamp, wrapAngle } from '../core/math';
import type { Ramp, Track } from '../track/Track';
import type { Traffic } from '../traffic/Traffic';
import { type Controls, type Vehicle } from './Vehicle';

/** `deck`: the elevated road only. `ground`: the road below only. `tour`: both, down and up every pair of ramps. */
export type CircuitName = 'deck' | 'ground' | 'tour';
interface Point { x: number; z: number; limit: number }
/** `main`: on the main road (or the upper half of a ramp), otherwise on the ground road. */
interface Spot { x: number; z: number; s: number; d: number; main: boolean }
/** Metres between two changes of level on the ground road: to get into the lane and out of it again. */
const WEAVE = 160;
const built = new WeakMap<Track, Partial<Record<CircuitName, Spot[]>>>();
/** What the pilot sees of the other vehicles. */
export type Others = Pick<Traffic, 'near' | 'place'>;

/** Closed driving line of one circuit, a point about every 2 m. */
export function circuit(track: Track, name: CircuitName): Spot[] {
  let of = built.get(track);
  if (!of) built.set(track, of = {});
  return of[name] ??= draw(track, name);
}

/** `passed`: ramps the line goes by without taking them. */
function draw(track: Track, name: CircuitName, passed?: ReadonlySet<Ramp>): Spot[] {
  const { route, data } = track, { from: first, to: last } = route;
  const stations: [number, number, boolean][] = [];
  const deck = data.deck.laneOffsets[1], road = data.ground.laneOffsets[1];
  const run = (from: number, to: number, d: number, main: boolean) => {
    const n = Math.max(1, Math.ceil(Math.abs(to - from) / 10));
    for (let i = 0; i <= n; i++) stations.push([from + (to - from) * i / n, d, main]);
  };
  /** Turn back at the end of the main road: swing right, then a wide left circle, all arcs of one radius. */
  const bulb = (centre: number, dir: number, lane: number, radius: number) => {
    const reach = Math.sqrt((2 * radius) ** 2 - (lane + radius) ** 2), swing = Math.asin(reach / (2 * radius));
    const arc: [number, number][] = [];
    for (let k = 0; k < 6; k++) { const t = swing * k / 6; arc.push([centre - dir * (reach - Math.sin(t) * radius), dir * (lane + (1 - Math.cos(t)) * radius)]); }
    for (const [s, d] of arc) stations.push([s, d, true]);
    const open = Math.PI / 2 + swing;
    for (let k = 0; k <= 24; k++) { const t = -open + 2 * open * k / 24; stations.push([centre + dir * Math.cos(t) * radius, -dir * Math.sin(t) * radius, true]); }
    for (const [s, d] of arc.reverse()) stations.push([s, -d, true]);
  };
  /** Plain half circle between the two ground roads. */
  const half = (centre: number, dir: number, radius: number) => {
    for (let k = 1; k < 18; k++) { const t = -Math.PI / 2 + Math.PI * k / 18; stations.push([centre + dir * Math.cos(t) * radius, -dir * Math.sin(t) * radius, false]); }
  };
  const { gap } = data.ramp;
  /** Centre of the turn at one end of the main road. */
  const turn = (dir: number) => track.turnarounds.find(t => t.dir === dir)!.s;
  for (const side of [1, -1]) {
    const start = side > 0 ? first : last, end = side > 0 ? last : first;
    const foot = (r: Ramp) => r.start + r.dir * r.length;
    const stretches = (side > 0 ? track.roads : [...track.roads].reverse()).map(([a, b]) => {
      const near = side > 0 ? a : b, far = side > 0 ? b : a;
      const inside = track.ramps.filter(r => !passed?.has(r) && r.side === side && foot(r) >= a && foot(r) <= b).sort((p, q) => (p.start - q.start) * side);
      // A ramp that falls in the direction of travel is a way down.
      return { fromEnd: near === start, toEnd: far === end, downs: inside.filter(r => r.dir === side), ups: inside.filter(r => r.dir !== side) };
    });
    const onward = (ups: Ramp[], at: number) => ups.filter(r => (foot(r) - at) * side >= WEAVE);
    /** Whether the car is on the ground road, and how far it has come. */
    let low = name === 'ground' && !!stretches[0]?.fromEnd && (stretches[0].toEnd || stretches[0].ups.length > 0);
    let at = low ? start - side * 35 : turn(-side) + side * 42;
    if (name !== 'deck') for (const { toEnd, downs, ups } of stretches) {
      for (;;) {
        if (!low) {
          const down = downs.find(r => (r.start - at) * side >= 0 && (toEnd || onward(ups, foot(r) + side * 10).length));
          if (!down) break;
          const middle = side * (data.deck.halfWidth + data.ramp.wallInset + down.width / 2), bottom = foot(down) + side * 10;
          run(at, down.start, side * deck, true); run(down.start + down.dir * gap * 0.75, (down.start + bottom) / 2, middle, true); run((down.start + bottom) / 2, bottom, middle, false);
          at = bottom; low = true;
        }
        const ways = onward(ups, at);
        // Sightseers take every pair; the ground road circuit stays below as long as it can.
        if (!ways.length || name === 'ground' && toEnd) break;
        const up = name === 'ground' ? ways[ways.length - 1] : ways[0], middle = side * (data.deck.halfWidth + data.ramp.wallInset + up.width / 2), bottom = foot(up) + side * 10;
        run(at + side * 70, bottom - side * 80, side * road, false); run(bottom, (bottom + up.start) / 2, middle, false); run((bottom + up.start) / 2, up.start + up.dir * gap * 0.75, middle, true);
        at = up.start; low = false;
      }
    }
    if (low) { run(at + (at === start - side * 35 ? 0 : side * 70), end + side * 35, side * road, false); half(end + side * 35, side, road); }
    else { run(at, turn(side) - side * 42, side * deck, true); bulb(turn(side), side, deck, 16); }
  }
  // Catmull-Rom through the stations, then even spacing.
  const p: Spot[] = stations.map(([s, d, main]) => ({ ...route.toWorld(s, d), s, d, main })), n = p.length, line: Spot[] = [];
  for (let i = 0; i < n; i++) {
    const [a, b, c, e] = [p[(i + n - 1) % n], p[i], p[(i + 1) % n], p[(i + 2) % n]];
    const size = Math.hypot(c.x - b.x, c.z - b.z), steps = Math.max(1, Math.round(size / 2));
    if (size < 0.01) continue;
    const span = (q: Spot, r: Spot) => Math.max(1, Math.hypot(r.x - q.x, r.z - q.z));
    // Tangents scaled by the spacing, so long and short pieces meet without a loop.
    const tb = { x: (c.x - a.x) / (span(a, b) + size) * size, z: (c.z - a.z) / (span(a, b) + size) * size };
    const tc = { x: (e.x - b.x) / (span(c, e) + size) * size, z: (e.z - b.z) / (span(c, e) + size) * size };
    for (let k = 0; k < steps; k++) {
      const t = k / steps, t2 = t * t, t3 = t2 * t, h1 = 2 * t3 - 3 * t2 + 1, h2 = t3 - 2 * t2 + t, h3 = 3 * t2 - 2 * t3, h4 = t3 - t2;
      line.push({ x: h1 * b.x + h2 * tb.x + h3 * c.x + h4 * tc.x, z: h1 * b.z + h2 * tb.z + h3 * c.z + h4 * tc.z, s: b.s + (c.s - b.s) * t, d: b.d + (c.d - b.d) * t, main: b.main });
    }
  }
  if (name !== 'ground') return line;
  // The ground road circuit begins on the ground.
  const begin = line.findIndex((q, i) => Math.abs(Math.abs(q.d) - road) < 0.1 && line.slice(i, i + 40).every(r => !r.main));
  return begin > 0 ? [...line.slice(begin), ...line.slice(0, begin)] : line;
}

/** How hard the driver uses the car, m/s2, and the pedals' limits. */
export interface Style { side: number; braking: number; throttle: number; brake: number }
export const BRISK: Style = { side: 4.2, braking: 5, throttle: 1, brake: 1 };
/** For passengers looking out of the window. */
export const CALM: Style = { side: 1.7, braking: 1.3, throttle: 0.28, brake: 0.35 };

/** Drives a circuit by itself, from wherever the car is. */
export class Autopilot {
  /** Laps finished: times it came past the point where it started. */
  laps = 0;
  /** Largest distance from the driving line so far, metres. */
  worstOffset = 0;
  private line!: Point[];
  private spots!: Spot[];
  private index = 0;
  private driven = 0;
  /** Station offset the car keeps to instead of the line's, while it may not move over; null on the line. */
  private keep: number | null = null;
  /** Most speed while looking for a gap, m/s. */
  private cap = Infinity;
  /** Seconds it has stood waiting for one. */
  private waited = 0;
  private clock = 0;
  /** Metres left to the last place where it can still move over to the last way up. */
  private last = Infinity;
  /** Ramps it could not get to in time. */
  private readonly passed = new Set<Ramp>();

  constructor(private readonly track: Track, readonly name: CircuitName, /** m/s, may be changed on the way. */ public topSpeed: number, car: Vehicle, private readonly style: Style = BRISK) {
    this.follow(circuit(track, name), car);
  }

  /** Take up a line at the place nearest the car, with the speed each of its points allows. */
  private follow(raw: Spot[], car: Vehicle): void {
    const n = raw.length, { side, braking } = this.style;
    this.spots = raw;
    this.line = raw.map((p, i) => {
      const a = raw[(i + n - 4) % n], b = raw[(i + 4) % n];
      const bend = Math.abs(wrapAngle(Math.atan2(b.x - p.x, b.z - p.z) - Math.atan2(p.x - a.x, p.z - a.z))) / Math.max(1, Math.hypot(b.x - a.x, b.z - a.z) / 2);
      return { ...p, limit: Math.sqrt(side / Math.max(bend, 1e-5)) };
    });
    for (let i = 2 * n - 1; i >= 0; i--) {
      const p = this.line[i % n], next = this.line[(i + 1) % n];
      p.limit = Math.min(p.limit, Math.sqrt(next.limit ** 2 + 2 * braking * Math.hypot(next.x - p.x, next.z - p.z)));
    }
    this.index = nearestSpot(raw, car).index;
  }

  /** Take over a car in full flight: from where it is across the road it moves over to the line bit by bit, not at one go. */
  ease(car: Vehicle): this { this.keep = car.d; return this; }

  /** Where to put a car that starts the circuit. */
  static start(track: Track, name: CircuitName): { s: number; d: number; dir: number; y: number } {
    const [{ s, d, main }] = circuit(track, name);
    return { s, d, dir: 1, y: main ? track.deckY(s) : 0 };
  }

  /** The circuit a car can join from where it is, or null when it stands off every line or faces the other way. */
  static join(track: Track, car: Vehicle): CircuitName | null {
    if (stranded(track, car)) return null;
    for (const name of ['tour', 'deck', 'ground'] as const) {
      const line = circuit(track, name), { index, distance } = nearestSpot(line, car);
      const a = line[index], b = line[(index + 1) % line.length];
      // Lanes of the two levels lie side by side in plan, 12 to 20 m from the middle: only the ramps join them.
      if (distance < 9 && Math.cos(Math.atan2(b.x - a.x, b.z - a.z) - car.heading) > 0.8 && a.main === track.onMain(car.s, car.d, car.y)) return name;
    }
    return null;
  }
  /** Station some metres ahead on the line, to choose what to look at. */
  ahead(metres: number): Spot { return this.spots[(this.index + Math.round(metres / 2)) % this.spots.length]; }

  /**
   * Before any sideways move: is there a gap? Without one the car keeps where it is, lets the others by, stops short of a
   * wall or a gore, and passes a ramp it can no longer get to. `others`: the traffic it must not run into.
   */
  private look(car: Vehicle, others: Others, dt: number): void {
    const { track } = this, road = track.route.frame(car.s).heading, dir = Math.cos(car.heading - road) >= 0 ? 1 : -1;
    this.waited = car.speed < 1 && this.cap < setup.creep ? this.waited + dt : car.speed > setup.creep ? 0 : this.waited;
    this.cap = Infinity;
    // In the turns at the ends the line crosses the whole road in one sweep: nothing to hold on to there.
    if (track.turnarounds.some(t => Math.abs(car.s - t.s) < 120)) {
      // In the sweep itself the line crosses the whole road; where it runs along it again, a lane is joined as anywhere.
      this.keep = null;
      this.giveWay(car, others, true, dir);
      return;
    }
    this.last = Infinity;
    this.passBy(car, dir);
    this.gap(car, others, dir, dt);
    // Still not across and no other way up: wait short of this one.
    this.cap = Math.min(this.cap, Math.sqrt(2 * this.style.braking * Math.max(0, this.last)));
    this.giveWay(car, others, false, dir);
  }

  /** The look itself, for a move from one place across the road to another. */
  private gap(car: Vehicle, others: Others, dir: number, dt: number): void {
    const { route } = this.track;
    const near = this.ahead(8).d, far = this.ahead(setup.ahead).d, here = this.keep ?? car.d;
    const goal = Math.abs(far - car.d) > Math.abs(near - car.d) ? far : near;
    // A wall between the car and the line (it set off beside a ramp): stay in the lane until the line comes back.
    if (Math.abs(near - car.d) > 2.5) for (let d = car.d; Math.abs(near - d) > 1; d += Math.sign(near - d)) if (!this.open(car, car.s, d)) { this.keep = here; this.stopShort(car, this.room(car, dir, here)); return; }
    if (Math.abs(goal - car.d) < 1.2) { if (this.keep !== null && Math.abs(near - this.keep) < 0.3) this.keep = null; else if (this.keep !== null) this.keep = approach(this.keep, near, setup.sideways * dt); return; }
    const { halfWidth, halfLength } = car.spec, low = Math.min(car.d, goal), high = Math.max(car.d, goal), patience = Math.max(setup.least, 1 - this.waited / setup.patience);
    let slowest = Infinity;
    others.near(car, 120, m => {
      const p = others.place(m);
      if (Math.abs(p.y - car.y) > 2) return;
      const at = route.project(p.x, p.z, p.s), aside = m.body.width / 2 + halfWidth + setup.margin;
      if (at.d < low - aside || at.d > high + aside) return;
      // Further from where the car is going than the car itself: it is being left behind.
      if (Math.abs(at.d - goal) > Math.abs(car.d - goal) + 0.6) return;
      const along = (at.s - car.s) * dir, length = m.body.length / 2 + halfLength;
      // Ahead or behind in the car's own lane: freeSpeed and the others' own driving see to those.
      if (Math.abs(at.d - car.d) < aside - setup.margin && Math.abs(along) > length + 0.5) return;
      const speed = m.v * Math.cos(p.heading - car.heading), closing = along < 0 ? speed - car.speed : car.speed - speed;
      const room = length + setup.room * patience + Math.max(0, closing) * Math.max(setup.atLeast, setup.seconds * patience);
      if (Math.abs(along) < room) slowest = Math.min(slowest, Math.max(0, speed));
    });
    if (slowest === Infinity) {
      if (this.keep === null) return;
      this.keep = approach(this.keep, near, setup.sideways * dt);
      if (Math.abs(near - this.keep) < 0.3) this.keep = null;
      return;
    }
    const room = this.room(car, dir, here);
    // No room left at all: the line is the only way out.
    if (room === 0) { this.keep = null; this.cap = setup.creep; return; }
    this.keep = here;
    this.cap = Math.max(setup.creep, slowest - setup.let);
    this.stopShort(car, room);
  }

  /** Metres along the road, up to 80, for which the car can stay `d` aside. */
  private room(car: Vehicle, dir: number, d: number): number {
    let room = 0;
    while (room < 80 && this.open(car, car.s + dir * (room + 4), d)) room += 4;
    return room;
  }
  /** Come to a stand before that room runs out. */
  private stopShort(car: Vehicle, room: number): void {
    if (room < 80) this.cap = Math.min(this.cap, Math.sqrt(2 * this.style.braking * Math.max(0, room - 16)));
  }

  /**
   * Stop for whoever will be on the next stretch of the car's way when it gets there: traffic that turns round across the
   * road and, with `all` (in the sweep at an end of the road), everybody. Their own lanes say where they will be.
   */
  private giveWay(car: Vehicle, others: Others, all: boolean, dir: number): void {
    if (!all && this.waited > setup.patience) return;
    const sin = Math.sin(car.heading), cos = Math.cos(car.heading);
    others.near(car, 70, m => {
      const now = others.place(m), along = (now.x - car.x) * sin + (now.z - car.z) * cos;
      if (Math.abs(now.y - car.y) > 2) return;
      // Who follows in the car's own lane looks after itself.
      if (along < -car.spec.halfLength - m.body.length / 2 && Math.abs((now.x - car.x) * cos - (now.z - car.z) * sin) < 1.6) return;
      const close = car.spec.halfWidth + m.body.width / 2 + setup.margin;
      // At an end of the road, one coming from behind must have time to brake as well.
      const late = [-setup.slack, 0, setup.slack];
      if (all && along < 0) for (let k = 2; k * setup.slack <= setup.join * Math.max(setup.least, 1 - this.waited / setup.patience); k++) late.push(k * setup.slack);
      // Will it pass through where the car is now? Then standing here is no help.
      let first = Infinity;
      for (let t = 0; t <= 3 && first === Infinity; t += 0.5) if (this.covers(others.place(m, -t), m.body.length, car, close)) first = 0;
      for (let metres = 2; metres <= setup.way && first === Infinity; metres += 2) {
        const t = metres / Math.max(3, car.speed), on = this.keep === null ? this.ahead(metres) : this.track.route.toWorld(car.s + dir * metres, this.keep);
        // The car may get there a little sooner or later than at this speed.
        for (const off of late) {
          const p = others.place(m, -Math.max(0, t + off));
          // Along the road, one way or the other, is what the look for a gap sees to.
          if (!all && Math.abs(Math.sin(p.heading - this.track.route.frame(p.s).heading)) < 0.25) continue;
          if (this.covers(p, m.body.length, on, close)) first = metres;
        }
      }
      // Already in its way: better out of it than standing there.
      if (first > 4 && first < Infinity) this.cap = Math.min(this.cap, Math.sqrt(2 * this.style.braking * Math.max(0, first - 8)));
    });
  }

  /** Whether a vehicle there, `length` long, comes within `close` of a point. A long body is a row of places. */
  private covers(p: { x: number; z: number; heading: number }, length: number, on: { x: number; z: number }, close: number): boolean {
    for (let a = -length / 2; a <= length / 2; a += length / 4) if (Math.hypot(p.x + Math.sin(p.heading) * a - on.x, p.z + Math.cos(p.heading) * a - on.z) < close) return true;
    return false;
  }

  /** Whether a car fits at station `s`, `d` metres aside: no wall, island or post. */
  private open(car: Vehicle, s: number, d: number): boolean {
    const { track } = this, half = car.spec.halfWidth + 0.1, y = track.surface(s, d, car.y, 0.6).y;
    return !track.wallContact({ s, d: d + half }, { s, d }, y) && !track.wallContact({ s, d: d - half }, { s, d }, y)
      && !track.postsAt(s).some(p => Math.abs(p.s - s) < 3 && y + 0.4 > p.y0 && y + 0.4 < p.y1 && Math.abs(p.d - d) < p.radius + half);
  }

  /** A ramp the line takes but the car is too far aside to reach any more: draw the line past it. */
  private passBy(car: Vehicle, dir: number): void {
    const lineD = this.ahead(0).d;
    if (this.name === 'deck' || car.level === 'ramp' || this.keep === null && Math.abs(lineD - car.d) < 2.5 || lineD * car.d < 0) return;
    const { deck, ramp } = this.track.data;
    for (const r of this.track.ramps) {
      if (r.side !== dir || car.d * dir < 0 || this.passed.has(r)) continue;
      const down = r.dir === dir, foot = r.start + r.dir * r.length;
      // From the last place to move over to the far end of the ramp, in metres of travel.
      const from = down ? r.start + dir * setup.downBy : foot - dir * setup.upBy, to = down ? foot : r.start;
      if ((car.s - from) * dir < 0 || (car.s - to) * dir > 0) continue;
      const middle = deck.halfWidth + ramp.wallInset + r.width / 2;
      // Still on the main road above a way down, or still out on the ground road beside a way up.
      if (down ? car.level !== 'deck' || Math.abs(car.d) > deck.halfWidth : car.level !== 'ground' || Math.abs(car.d) < middle + 1.5) continue;
      // The last way up of this road cannot be passed: there the car waits for its gap.
      const road = !down && this.track.roadAt(foot);
      if (road && road[dir > 0 ? 1 : 0] !== (dir > 0 ? this.track.route.to : this.track.route.from)
        && !this.track.ramps.some(q => q !== r && q.side === dir && q.dir !== dir && (q.start + q.dir * q.length - foot) * dir > 0 && this.track.roadAt(q.start + q.dir * q.length) === road)) {
        if (this.keep !== null) this.last = (from - car.s) * dir;
        continue;
      }
      this.passed.add(r);
      this.keep = null;
      this.follow(draw(this.track, this.name, this.passed), car);
      return;
    }
  }

  drive(car: Vehicle, others?: Others, dt = 1 / 120): Controls {
    const n = this.line.length, distance = (i: number) => Math.hypot(this.line[i].x - car.x, this.line[i].z - car.z);
    for (let k = 0; k < 40 && distance((this.index + 1) % n) <= distance(this.index); k++) {
      this.index = (this.index + 1) % n;
      if (++this.driven % n === 0) this.laps++;
    }
    const here = this.line[this.index], after = this.line[(this.index + 1) % n], h = Math.atan2(after.x - here.x, after.z - here.z);
    this.worstOffset = Math.max(this.worstOffset, Math.abs((car.x - here.x) * Math.cos(h) - (car.z - here.z) * Math.sin(h)));
    const v = car.speed, reach = 5 + v * 0.45;
    let i = this.index;
    while (distance(i) < reach) { i = (i + 1) % n; if (i === this.index) break; }
    // Ten looks a second are plenty.
    if (others && (this.clock -= dt) <= 0) { this.clock += 0.1; this.look(car, others, 0.1); }
    else if (!others) { this.keep = null; this.cap = Infinity; }
    const spot = this.spots[i], target = this.keep === null ? this.line[i] : this.track.route.toWorld(spot.s, this.keep), angle = wrapAngle(Math.atan2(target.x - car.x, target.z - car.z) - car.heading);
    const wheel = car.steerFor(2 * Math.sin(angle) / reach, v);
    const error = Math.min(here.limit, this.topSpeed, this.cap) - v;
    return {
      steer: clamp(wheel / car.steerLimit(), -1, 1),
      throttle: clamp(error * 0.5 + 0.08, 0, this.style.throttle),
      brake: v > 1 ? clamp(-error * 0.35 - 0.1, 0, this.style.brake) : 0,
      handbrake: false,
    };
  }
}

/** On the ground road past its last way up: it ends further on, and no line goes there. */
export function stranded(track: Track, car: Vehicle): boolean {
  const road = track.roadAt(car.s);
  if (!road || track.onMain(car.s, car.d, car.y) || car.level !== 'ground') return false;
  const side = car.d >= 0 ? 1 : -1, end = road[side > 0 ? 1 : 0];
  if (end === (side > 0 ? track.route.to : track.route.from)) return false;
  return !track.ramps.some(r => r.side === side && r.dir !== side && track.roadAt(r.start + r.dir * r.length) === road && (r.start + r.dir * r.length - car.s) * side > setup.upBy);
}

function nearestSpot(line: Spot[], car: { x: number; z: number }): { index: number; distance: number } {
  let index = 0, distance = Infinity;
  line.forEach((p, i) => { const q = Math.hypot(p.x - car.x, p.z - car.z); if (q < distance) { distance = q; index = i; } });
  return { index, distance };
}
