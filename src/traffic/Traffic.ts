import setup from '../config/traffic.json';
import { approach, clamp, lerp, wrapAngle } from '../core/math';
import { mulberry32 } from '../core/rng';
import type { Track } from '../track/Track';
import type { Vehicle } from '../vehicle/Vehicle';
import { type Arc, Loop, type LaneRule, type Spot, turnAt } from './Loop';

export type Amount = keyof typeof setup.amounts;
export const AMOUNTS = Object.keys(setup.amounts) as Amount[];
export type Kind = 'car' | 'bike';
/** Size of a model on the road, metres. */
export interface Body { kind: Kind; length: number; width: number }

/** One car or motorbike. `u` runs along its lane; everything else is relative to it. */
export interface Mover {
  id: number; model: number; body: Body; lane: number;
  u: number; v: number;
  /** Speed its driver likes, m/s. */
  want: number;
  /** Metres to the right of the lane's middle, and how fast that changes. */
  shift: number; slip: number;
  /** Where in the lane it likes to be. */
  habit: number;
  /** Turned off the direction of the lane, radians to the left: after a crash. */
  turn: number; spin: number;
  accel: number; roll: number;
  /** Seconds until it looks for a faster lane again. */
  wait: number;
  /** After a crash: seconds it has stood still, or null while it drives. */
  stunned: number | null;
  /** Two numbers from 0 to 1 for its colours. */
  tint: [number, number];
}
export interface Placed extends Spot { pitch: number }

const { driver, pass, crash, room } = setup;
/** A player that has moved this far since the last step has been put down somewhere else, metres. */
const JUMP = 300;

/**
 * Cars and motorbikes round the player, both ways and on both levels. Each lane is a closed loop, and only the part of it
 * within `window` metres of the player holds vehicles: who leaves it is taken off, and others come in at its ends, out of
 * sight. So there are as many at every place, however long the road. They keep their distance, change lanes, give way to
 * the player and can be hit. No three.js, no DOM.
 */
export class Traffic {
  readonly loops: Loop[];
  /** By lane, sorted by `u`. */
  readonly lanes: Mover[][];
  /** False while a tool drives by itself: they neither see nor touch the player. */
  solid = true;
  private readonly random: () => number;
  private amount: Amount = 'none';
  private time = 0;
  private steps = 0;
  /** The player's station, as last seen. */
  private at = 0;
  private ids = 0;
  /** The player, once seen: whoever fills the road keeps clear of it. */
  private player: Vehicle | null = null;
  /** Lanes a vehicle may change between: one level, one kind, one stretch of road. */
  private readonly groups: number[][] = [];

  constructor(track: Track, private readonly bodies: Body[], seed: number, rules: LaneRule[] = setup.lanes as LaneRule[]) {
    this.random = mulberry32(seed);
    const kinds = new Set(bodies.map(b => b.kind));
    const used = rules.filter(r => kinds.has(r.kind)), radii = used.filter(r => r.level === 'ground').map(r => r.d);
    const ends = (dir: number) => track.turnarounds.find(t => t.dir === dir)!.s;
    this.loops = used.filter(r => r.level === 'deck').map(r => new Loop(track, r, [track.route.from, track.route.to], [ends(-1), ends(1)]));
    if (radii.length) for (const [a, b] of track.roads) {
      const turns: [number, number] = [turnAt(track, a, -1, radii), turnAt(track, b, 1, radii)];
      for (const r of used) if (r.level === 'ground') this.loops.push(new Loop(track, r, [a, b], turns));
    }
    this.lanes = this.loops.map(() => []);
    const groups = new Map<string, number[]>();
    this.loops.forEach(({ rule, span }, i) => { const key = `${rule.level} ${rule.kind} ${span[0]}`, g = groups.get(key); if (g) g.push(i); else groups.set(key, [i]); });
    this.groups.push(...groups.values());
  }

  get count(): number { return this.lanes.reduce((n, l) => n + l.length, 0); }

  /** Fill the road round the player anew. */
  fill(amount: Amount): void {
    if (amount === this.amount) return;
    this.amount = amount;
    this.populate();
    if (this.player) this.clear(this.player);
  }

  /** Metres of lane to one vehicle. */
  private spacing(loop: Loop): number { return loop.rule.gap / setup.amounts[this.amount]; }
  private quota(loop: Loop, arc: Arc): number { return this.amount === 'none' ? 0 : Math.floor(arc.metres / this.spacing(loop)); }

  private make(lane: number, id: number): Mover {
    const { random } = this, { rule } = this.loops[lane], models = this.bodies.flatMap((b, i) => b.kind === rule.kind ? [i] : []);
    const model = models[Math.floor(random() * models.length)], habit = (random() * 2 - 1) * (rule.kind === 'bike' ? driver.wanderBike : driver.wander);
    return {
      id, model, body: this.bodies[model], lane, u: 0, v: 0, want: lerp(rule.kmh[0], rule.kmh[1], random()) / 3.6, shift: habit, slip: 0, habit,
      turn: 0, spin: 0, accel: 0, roll: random() * 6, wait: random() * pass.cooldown, stunned: null, tint: [random(), random()],
    };
  }

  /** Everyone afresh, evenly over what is near. */
  private populate(): void {
    this.ids = 0;
    this.loops.forEach((loop, lane) => {
      const list: Mover[] = this.lanes[lane] = [];
      for (const arc of loop.window(this.at, setup.window)) {
        const n = this.quota(loop, arc); if (!n) continue;
        const longest = Math.max(...this.bodies.map(b => b.kind === loop.rule.kind ? b.length : 0));
        const stretch = arc.length / n, spread = Math.max(0, Math.min(0.6, 1 - (longest + driver.standoff * 1.5) / stretch));
        for (let i = 0; i < n; i++) {
          const m = this.make(lane, this.ids++);
          // Each has its own stretch, and leaves room for the longest at its end.
          m.u = (arc.start + (i + 0.15 + this.random() * spread) * stretch) % loop.length;
          m.v = Math.min(m.want, loop.limitAt(m.u)) * 0.9;
          list.push(m);
        }
      }
      list.sort((a, b) => a.u - b.u);
    });
  }

  /** Take off who has left the window, and let others in at its ends, for one group of lanes. */
  private tend(group: number[]): void {
    const spare: number[] = [], open: { lane: number; arc: Arc; near: number; far: number; lack: number; first?: Mover; last?: Mover }[] = [], pace: number[] = [];
    let lack = 0;
    for (const lane of group) {
      const loop = this.loops[lane];
      const ends = loop.window(this.at, setup.window).map(arc => ({ lane, arc, near: arc.length, far: 0, lack: this.quota(loop, arc), first: undefined as Mover | undefined, last: undefined as Mover | undefined }));
      this.lanes[lane] = this.lanes[lane].filter(m => {
        for (const e of ends) {
          const along = loop.ahead(e.arc.start, m.u);
          if (along > e.arc.length) continue;
          e.lack--;
          if (along <= e.near) { e.near = along; e.first = m; }
          if (along >= e.far) { e.far = along; e.last = m; }
          return true;
        }
        spare.push(m.id);
        return false;
      });
      pace[lane] = this.lanes[lane].reduce((sum, m) => sum + m.v, 0) / (this.lanes[lane].length || 1);
      for (const e of ends) { lack += e.lack; if (e.lack > 0 && e.arc.length < loop.length) open.push(e); }
    }
    // Those who changed lanes are counted by group: the group does not grow. Both ends are tried: which one is the way in
    // depends on how fast the player goes.
    for (const e of open.sort((a, b) => b.lack - a.lack)) for (const [gap, other, upstream] of [[e.near, e.first, true], [e.arc.length - e.far, e.last, false]] as const) {
      if (lack <= 0) return;
      const loop = this.loops[e.lane], m = this.make(e.lane, spare.at(-1) ?? this.ids);
      const room = gap - (other ? (other.body.length + m.body.length) / 2 : 0) - Math.min(this.spacing(loop) * 0.6, 30);
      if (room < 0) continue;
      if (spare.pop() === undefined) this.ids++;
      const inside = m.body.length / 2 + this.random() * Math.min(room, 20);
      m.u = (e.arc.start + (upstream ? inside : e.arc.length - inside)) % loop.length;
      // At the pace of its lane: one that takes its speed from the last to come in would grow into a jam there.
      m.v = Math.min(m.want, loop.limitAt(m.u), pace[e.lane] || m.want);
      const list = this.lanes[e.lane], i = list.findIndex(q => q.u > m.u);
      list.splice(i < 0 ? list.length : i, 0, m);
      lack--;
    }
  }

  /** Advance by a fixed step; `player` is pushed when they touch. */
  step(step: number, player: Vehicle): void {
    this.player = player;
    this.time += step; this.steps++;
    if (Math.abs(player.s - this.at) > JUMP) this.clear(player);
    this.at = player.s;
    // One group of lanes a step: the window moves less than a metre in between.
    if (this.groups.length) this.tend(this.groups[this.steps % this.groups.length]);
    const slower: [Mover, number, number][] = [];
    for (let lane = 0; lane < this.lanes.length; lane++) {
      const list = this.lanes[lane], loop = this.loops[lane], n = list.length;
      if (!n) continue;
      const seen = this.solid ? this.sight(loop, player) : null, [here, there] = [1, -1].map(side => loop.along(player.s, side)), { far: reach } = setup;
      for (let i = 0; i < n; i++) {
        const m = list[i], next = list[(i + 1) % n], a = Math.abs(m.u - here), b = Math.abs(m.u - there);
        // Those far away take one long step instead of four, each in its turn.
        const close = Math.min(a, loop.length - a) < reach || Math.min(b, loop.length - b) < reach;
        if (!close && (m.id + this.steps) % 4) continue;
        const dt = close ? step : step * 4;
        const ahead = n > 1 ? loop.ahead(m.u, next.u) - (m.body.length + next.body.length) / 2 : Infinity;
        if (m.stunned !== null) { this.slide(m, next, ahead, loop, dt); continue; }
        let gap = ahead, lead = next.v, off = driver.standoff;
        if (seen) {
          const far = loop.ahead(m.u, seen.u);
          if (far < 160 && Math.abs(seen.across - m.shift) < m.body.width / 2 + seen.half + 0.25) {
            const free = far - m.body.length / 2 - seen.reach;
            if (free - driver.behindPlayer < gap - off) { gap = free; lead = seen.v; off = driver.behindPlayer; }
          }
        }
        this.follow(m, loop, gap, lead, off, dt);
        if ((m.wait -= dt) < 0) { m.wait = pass.every * (0.7 + this.random() * 0.6); if (gap < 14 + m.v * 2.2 && lead < m.want * pass.slower) slower.push([m, lane, lead]); }
      }
      // A blow can push one back past the next; the end of the loop moves one from the back to the front.
      for (let i = 1; i < list.length; i++) if (list[i].u < list[i - 1].u) [list[i - 1], list[i]] = [list[i], list[i - 1]];
      while (list.length && list.at(-1)!.u >= loop.length) { const m = list.pop()!; m.u -= loop.length; list.unshift(m); }
    }
    for (const [m, lane, lead] of slower) this.overtake(m, lane, lead, player);
    if (this.solid) this.touch(player);
  }

  /** Where the player is, seen from a lane: distance along it, metres right of its middle, speed along it, and half the room it takes. */
  private sight(loop: Loop, player: Vehicle): { u: number; across: number; v: number; half: number; reach: number } | null {
    if ((player.level === 'deck') !== (loop.rule.level === 'deck')) return null;
    const u = loop.find(player); if (u === null) return null;
    const at = loop.at(u), dx = player.x - at.x, dz = player.z - at.z, sin = Math.sin(at.heading), cos = Math.cos(at.heading), across = -dx * cos + dz * sin;
    if (Math.abs(across) > 6) return null;
    const skew = Math.abs(Math.sin(player.heading - at.heading)), { halfLength: l, halfWidth: w } = player.spec;
    return { u, across, v: player.vx * sin + player.vz * cos, half: w + (l - w) * skew, reach: l + (w - l) * skew };
  }

  /** Intelligent driver model: as fast as liked, with a gap that grows with speed. */
  private follow(m: Mover, loop: Loop, gap: number, lead: number, off: number, dt: number): void {
    // Who has an empty road goes a little faster, or all would end up in one long queue behind the slowest.
    const [more, from, full] = driver.hurry, top = Math.min(m.want * (1 + more * clamp((gap - from) / (full - from), 0, 1)), loop.limitAt(m.u)), wish = off + Math.max(0, m.v * (m.body.kind === 'bike' ? driver.headwayBike : driver.headway) + m.v * (m.v - lead) / (2 * Math.sqrt(driver.gain * driver.comfort)));
    const push = driver.gain * (1 - (m.v / top) ** 4 - (wish / Math.max(gap, 0.3)) ** 2);
    m.accel = clamp(push, m.v > top + 1 ? -driver.comfort * 1.5 : -driver.hardest, driver.gain);
    if (gap < 40 && push < m.accel) m.accel = Math.max(push, -driver.hardest);
    m.v = Math.max(0, m.v + m.accel * dt);
    if (m.v < 0.05 && m.accel <= 0) m.v = 0;
    // Back to its place in the lane, but only by driving there.
    const goal = m.habit + (m.body.kind === 'bike' ? Math.sin(this.time * 0.35 + m.id) * 0.25 : 0);
    const aim = clamp((goal - m.shift) * 0.8, -driver.glide, driver.glide) * Math.min(1, m.v / 6);
    m.slip = approach(m.slip, aim, dt * 2); m.shift += m.slip * dt;
    m.turn = approach(m.turn, 0, dt * 0.12 * m.v);
    m.u += m.v * dt; m.roll += m.v * dt;
  }

  /** Slides after a hit until it stands, gets over it, and drives on. */
  private slide(m: Mover, next: Mover, ahead: number, loop: Loop, dt: number): void {
    const speed = Math.hypot(m.v, m.slip), slow = Math.max(0, speed - crash.slide * dt) / (speed || 1), before = m.shift;
    m.accel = 0; m.v *= slow; m.slip *= slow;
    if (m.v < 0) m.v *= 0.96;
    m.u += m.v * dt; m.roll += m.v * dt;
    const [a, b] = loop.rule.edge, half = m.body.width / 2;
    m.shift = clamp(m.shift + m.slip * dt, Math.min(before, a + half - loop.rule.d), Math.max(before, b - half - loop.rule.d));
    if (m.shift === before) m.slip = 0;
    m.turn = wrapAngle(m.turn + m.spin * dt); m.spin = approach(m.spin, 0, crash.spin * dt);
    // Pushed into the one in front, it passes the blow on.
    if (ahead < 0.2 && m.v > next.v) {
      if (Math.abs(next.shift - m.shift) < half + next.body.width / 2) { const both = (m.v + next.v) / 2; if (m.v - next.v > 2) next.stunned = 0; next.v = both + 0.3; m.v = both - 0.3; } else m.v = Math.min(m.v, next.v);
    }
    if (speed < 0.2) { m.v = Math.max(0, m.v); m.slip = 0; m.stunned = (m.stunned ?? 0) + dt; if (m.stunned > crash.rest) { m.stunned = null; m.spin = 0; m.wait = pass.cooldown; } }
  }

  /** Move to the next lane when it is faster and has room. */
  private overtake(m: Mover, lane: number, lead: number, player: Vehicle): void {
    const from = this.loops[lane], { rule } = from, here = from.at(m.u), nimble = rule.kind === 'bike' ? 0.45 : 1;
    if (!from.straight(here.s, pass.ends) || Math.abs(m.shift - m.habit) > 0.6) return;
    for (let other = 0; other < this.loops.length; other++) {
      const to = this.loops[other];
      if (other === lane || to.rule.level !== rule.level || to.rule.kind !== rule.kind || to.span[0] !== from.span[0]) continue;
      const u = to.along(here.s, here.d > 0 ? 1 : -1), list = this.lanes[other], n = list.length;
      let i = list.findIndex(q => q.u > u); if (i < 0) i = n;
      if (n) {
        const front = list[i % n], rear = list[(i + n - 1) % n], half = (q: Mover) => (q.body.length + m.body.length) / 2;
        const before = to.ahead(u, front.u) - half(front), behind = to.ahead(rear.u, u) - half(rear);
        if (before < (pass.front + m.v * pass.reaction * 0.8) * nimble || behind < (pass.rear + rear.v * pass.reaction) * nimble || (front.v < lead + 1.5 && before < 60)) continue;
      }
      const seen = this.solid ? this.sight(to, player) : null;
      if (seen && Math.abs(seen.across) < 2.8) { const ahead = to.ahead(u, seen.u), behind = to.ahead(seen.u, u); if ((ahead < 30 && seen.v < lead + 1.5) || ahead < 12 || behind < 9 + seen.v * 1.2) continue; }
      const mine = this.lanes[lane]; mine.splice(mine.indexOf(m), 1); list.splice(i, 0, m);
      m.shift += rule.d - to.rule.d; m.u = u; m.lane = other; m.wait = pass.cooldown;
      return;
    }
  }

  /** Position in the world, `ago` seconds back. */
  place(m: Mover, ago = 0, out: Placed = {} as Placed): Placed {
    const at = this.loops[m.lane].at(m.u - m.v * ago, out) as Placed, shift = m.shift - m.slip * ago;
    at.x -= Math.cos(at.heading) * shift; at.z += Math.sin(at.heading) * shift;
    at.heading += m.turn - m.spin * ago - (m.stunned === null && m.v > 0.5 ? Math.atan2(m.slip, Math.max(m.v, 3)) : 0);
    return at;
  }

  /** All within `reach` metres along the road of a point, on any lane. `s`: its station, roughly. */
  near({ x, z, s }: { x: number; z: number; s: number }, reach: number, each: (m: Mover) => void): void {
    this.loops.forEach((loop, lane) => {
      const list = this.lanes[lane]; if (!list.length) return;
      const spots = loop.passes(x, z, s), n = list.length;
      for (const [k, u] of spots.entries()) {
        // Near the ends the two sides of the road meet in the turn: each takes half of it.
        const other = spots.length > 1 ? spots[1 - k] : null, back = Math.min(reach, (other === null ? loop.length : loop.ahead(other, u)) / 2), front = Math.min(reach, (other === null ? loop.length : loop.ahead(u, other)) / 2), start = u - back, end = u + front;
        let lo = 0, hi = n;
        while (lo < hi) { const middle = (lo + hi) >> 1; if (list[middle].u < start) lo = middle + 1; else hi = middle; }
        for (let i = lo; i < n && list[i].u <= end; i++) each(list[i]);
        // Across the seam of the loop.
        if (start < 0) for (let i = n - 1; i >= 0 && list[i].u > loop.length + start; i--) each(list[i]);
        if (end > loop.length) for (let i = 0; i < n && list[i].u < end - loop.length; i++) each(list[i]);
      }
    });
  }

  /** Make room where the player has just been put down; when that is far from before, fill the road there first. */
  clear(player: Vehicle): void {
    const jumped = Math.abs(player.s - this.at) > JUMP;
    this.at = player.s; this.player = player;
    if (jumped) this.populate();
    this.loops.forEach((loop, lane) => {
      const seen = this.sight(loop, player), list = this.lanes[lane]; if (!seen || Math.abs(seen.across) > 3 || list.length < 3) return;
      const inWay = list.filter(m => loop.ahead(seen.u, m.u) < room.ahead || loop.ahead(m.u, seen.u) < room.behind);
      const whole = loop.window(this.at, setup.window)[0]?.length === loop.length;
      for (const m of inWay) {
        list.splice(list.indexOf(m), 1);
        // On a long lane others come in at the ends of the window; a short one is all there is, so move them on.
        if (!whole) continue;
        let best = 0, size = 0;
        list.forEach((q, i) => { const g = loop.ahead(q.u, list[(i + 1) % list.length].u), middle = (q.u + g / 2) % loop.length; if (g > size && Math.min(loop.ahead(seen.u, middle), loop.ahead(middle, seen.u)) > 150) { size = g; best = i; } });
        if (size < 20) continue;
        m.u = (list[best].u + size / 2) % loop.length; m.v = Math.min(m.want, loop.limitAt(m.u)) * 0.8; m.stunned = null; m.slip = m.turn = m.spin = 0; m.shift = m.habit;
        const i = list.findIndex(q => q.u > m.u); list.splice(i < 0 ? list.length : i, 0, m);
      }
    });
  }

  /** Speed at which a car that drives itself still stops behind what is in front of it, m/s. Below 0: brake. */
  freeSpeed(player: Vehicle): number {
    let free = Infinity;
    const sin = Math.sin(player.heading), cos = Math.cos(player.heading);
    this.near(player, 75, m => {
      const p = this.place(m), dx = p.x - player.x, dz = p.z - player.z, ahead = dx * sin + dz * cos, left = dx * cos - dz * sin;
      if (Math.abs(p.y - player.y) > 2 || ahead < 1 || Math.abs(left) > m.body.width / 2 + player.spec.halfWidth + 0.35 + ahead * 0.012) return;
      const gap = ahead - m.body.length / 2 - player.spec.halfLength, along = m.v * Math.cos(p.heading - player.heading);
      free = Math.min(free, gap < 5 ? along + (gap - 5) : along + (gap - 5) * 0.45);
    });
    return Math.max(-3, free);
  }

  /** Boxes that overlap push each other apart, with an impulse by their masses. */
  private touch(player: Vehicle): void {
    const { spec } = player, shift = (spec.frontAxle - spec.rearAxle) / 2;
    this.near(player, 14, m => {
      const at = this.place(m, 0, scratch);
      if (Math.abs(at.y - player.y) > 2) return;
      const ps = Math.sin(player.heading), pc = Math.cos(player.heading), cx = player.x + ps * shift, cz = player.z + pc * shift;
      const hit = overlap(cx, cz, player.heading, spec.halfLength, spec.halfWidth, at.x, at.z, at.heading, m.body.length / 2, m.body.width / 2);
      if (!hit) return;
      const { nx, nz, depth, px, pz } = hit, lane = this.loops[m.lane].at(m.u, scratch).heading, ls = Math.sin(lane), lc = Math.cos(lane);
      const vx = ls * m.v - lc * m.slip, vz = lc * m.v + ls * m.slip, mass = m.body.kind === 'bike' ? crash.bikeMass : crash.massPerSquareMetre * m.body.length * m.body.width;
      const j = player.strike(px - player.x, pz - player.z, nx, nz, { vx, vz, mass, bounce: crash.bounce });
      // Both give way, the lighter one more.
      const share = mass / (mass + spec.mass), out = depth * 0.6;
      player.x += nx * out * share; player.z += nz * out * share;
      m.u -= (nx * ls + nz * lc) * out * (1 - share); m.shift -= (-nx * lc + nz * ls) * out * (1 - share);
      if (!j) return;
      const ix = -j.x / mass, iz = -j.z / mass, rx = px - at.x, rz = pz - at.z;
      m.v += ix * ls + iz * lc; m.slip += -ix * lc + iz * ls;
      m.spin = clamp(m.spin + (rz * ix - rx * iz) / ((m.body.length ** 2 + m.body.width ** 2) / 12), -4, 4);
      // A light touch is not worth stopping for.
      if (m.stunned !== null || Math.hypot(ix, iz) > 0.8) m.stunned = 0;
    });
  }
}
const scratch = {} as Placed;

/** Two boxes seen from above: the way out for the first, and where they meet. */
export function overlap(ax: number, az: number, ah: number, al: number, aw: number, bx: number, bz: number, bh: number, bl: number, bw: number): { nx: number; nz: number; depth: number; px: number; pz: number } | null {
  const dx = ax - bx, dz = az - bz;
  if (Math.hypot(dx, dz) > Math.hypot(al, aw) + Math.hypot(bl, bw)) return null;
  const axes = [ah, ah + Math.PI / 2, bh, bh + Math.PI / 2], turn = ah - bh;
  let depth = Infinity, nx = 0, nz = 0;
  for (let i = 0; i < 4; i++) {
    const x = Math.sin(axes[i]), z = Math.cos(axes[i]), c = Math.abs(Math.cos(turn)), s = Math.abs(Math.sin(turn));
    const reach = i < 2 ? (i ? aw + bl * s + bw * c : al + bl * c + bw * s) : (i === 2 ? bl + al * c + aw * s : bw + al * s + aw * c);
    const at = dx * x + dz * z, over = reach - Math.abs(at);
    if (over <= 0) return null;
    if (over < depth) { depth = over; const k = at < 0 ? -1 : 1; nx = x * k; nz = z * k; }
  }
  // Corners of each that lie in the other; their mean is where they press.
  let px = 0, pz = 0, n = 0;
  for (const [x, z, h, l, w, ox, oz, oh, ol, ow] of [[ax, az, ah, al, aw, bx, bz, bh, bl, bw], [bx, bz, bh, bl, bw, ax, az, ah, al, aw]]) for (const f of [l, -l]) for (const g of [w, -w]) {
    const cx = x + Math.sin(h) * f + Math.cos(h) * g, cz = z + Math.cos(h) * f - Math.sin(h) * g, ex = cx - ox, ez = cz - oz;
    if (Math.abs(ex * Math.sin(oh) + ez * Math.cos(oh)) <= ol + 0.02 && Math.abs(ex * Math.cos(oh) - ez * Math.sin(oh)) <= ow + 0.02) { px += cx; pz += cz; n++; }
  }
  return n ? { nx, nz, depth, px: px / n, pz: pz / n } : { nx, nz, depth, px: (ax + bx) / 2, pz: (az + bz) / 2 };
}
