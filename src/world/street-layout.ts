import { Color } from 'three';
import { mulberry32 } from '../core/rng';
import type { Track } from '../track/Track';
import type { City } from './CityView';
import { cleared } from './landmarks';
import type { SignLook } from './SignPen';
import type { Shape } from './street-kit';
import type { TreeKind } from './street-leaves';
import { EDGE, Lots, noise } from './street-lots';
import { BOARDS, GROUNDS, inGrounds, LIFE, MEDIAN, PALMS, POWER, SHELTERS, TREE_ROW, TUNNELS, VERGE } from './street-plan';
import { type Lake, rules, type StreetCity } from './street-rules';
import * as things from './street-things';

export type Spot = [number, number, number];
const TARPS = ['#c9702f', '#2f6fb5', '#4c7d53'];
/** Cloth and stripe of the awnings. */
const AWNINGS: [string, string][] = [['#2f6b9e', '#2f6b9e'], ['#3f7a57', '#e4ddc8'], ['#b5462f', '#e4ddc8'], ['#8c9294', '#7f8587'], ['#a2462f', '#a2462f'], ['#d9a23c', '#e4ddc8']];

/** One thing on the ground. Its footprint is a disc of radius `r`, drawn out to `long` metres along its own z. */
export interface Thing {
  what: string; x: number; z: number; turn: number; r: number; long: number;
  y?: number; size?: number; tall?: number; wash?: Color;
  /** Repeated from one geometry: a kind of tree, a motorbike or a car. */
  pool?: TreeKind | 'bike' | 'car';
  /** Or a shape of its own, merged with its neighbours; `fixed` ones are seen from any distance. */
  shape?: Shape; fixed?: boolean;
  /** A car at the kerb of a side street. */
  kerb?: boolean;
}
export interface Wire { a: Spot; b: Spot; sag: number; r: number; steps: number; fixed?: boolean; colour: string }
export interface Board { text: string; look: SignLook; at: { x: number; y: number; z: number; nx: number; nz: number }; height: number }
/** Over a shop front: on its wall, not on the ground. `turn` faces away from the wall. */
export interface Awning { x: number; z: number; turn: number; width: number; cloth: string; stripe: string }
export interface Layout { things: Thing[]; wires: Wire[]; boards: Board[]; lots: Lots[]; awnings: Awning[] }
/** One piece of the road that is laid out, built and thrown away as one. `roads`: its parts beside a ground road; `open`: the rest. */
export interface Chunk { index: number; s0: number; s1: number; roads: [number, number][]; open: [number, number][] }
type Box = [x0: number, z0: number, x1: number, z1: number];
type CityPart = Pick<City, 'streets' | 'water' | 'green' | 'fronts' | 'buildings'> & { lakes?: Lake[] };

/** Where the discs of a footprint lie. */
export function discs({ x, z, turn, r, long }: Pick<Thing, 'x' | 'z' | 'turn' | 'r' | 'long'>): [number, number][] {
  const half = Math.max(0, long / 2 - r), n = Math.ceil(half / r);
  return n ? Array.from({ length: 2 * n + 1 }, (_, i) => [x + Math.sin(turn) * half * (i - n) / n, z + Math.cos(turn) * half * (i - n) / n]) : [[x, z]];
}

const bounds = (p: number[]): Box => {
  const out: Box = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 2) { out[0] = Math.min(out[0], p[i]); out[1] = Math.min(out[1], p[i + 1]); out[2] = Math.max(out[2], p[i]); out[3] = Math.max(out[3], p[i + 1]); }
  return out;
};
/** Only what of the map lies round a point is looked at, so that a chunk costs the same however long the road is. */
function local(city: CityPart): (x: number, z: number, reach: number) => CityPart {
  const CELL = 400, index = <T>(list: T[], box: (item: T) => Box) => {
    const cells = new Map<string, number[]>();
    list.forEach((item, i) => {
      const [x0, z0, x1, z1] = box(item);
      for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++) for (let b = Math.floor(z0 / CELL); b <= Math.floor(z1 / CELL); b++) { const c = cells.get(`${a},${b}`); if (c) c.push(i); else cells.set(`${a},${b}`, [i]); }
    });
    return (x: number, z: number, reach: number): T[] => {
      const found = new Set<number>();
      for (let a = Math.floor((x - reach) / CELL); a <= Math.floor((x + reach) / CELL); a++) for (let b = Math.floor((z - reach) / CELL); b <= Math.floor((z + reach) / CELL); b++) for (const i of cells.get(`${a},${b}`) ?? []) found.add(i);
      // In the order of the files: the same every time.
      return [...found].sort((p, q) => p - q).map(i => list[i]);
    };
  };
  const streets = index(city.streets, q => bounds(q.p)), water = index(city.water, bounds), green = index(city.green, bounds), fronts = index(city.fronts, f => [f[0], f[1], f[0], f[1]]), buildings = index(city.buildings, b => bounds(b.slice(4))), lakes = index(city.lakes ?? [], l => bounds(l.ring));
  return (x, z, reach) => ({ streets: streets(x, z, reach), water: water(x, z, reach), green: green(x, z, reach), fronts: fronts(x, z, reach), buildings: buildings(x, z, reach), lakes: lakes(x, z, reach) });
}

/**
 * Places every tree, plant and small thing beside the road, without drawing anything, a chunk of the road at a time.
 * Needs of `city`: streets, water, green, fronts, and the buildings within about 120 m of the road.
 * The same chunk comes out the same every time, whatever was laid out before.
 */
export class StreetPlan {
  readonly chunks: Chunk[] = [];
  /** What stands at fixed places of the whole road: power lines, tunnel mouths, shelters and billboards, and their words. */
  readonly fixed: { s: number; thing?: Thing; wire?: Wire }[] = [];
  readonly boards: Board[] = [];
  private readonly rule: ReturnType<typeof rules>;
  private readonly around: ReturnType<typeof local>;

  constructor(readonly track: Track, city: StreetCity) {
    const { route } = track, size = LIFE.stretch;
    this.rule = rules(track, city);
    this.around = local({ ...city, green: [...city.green, ...palmCorners(track)] });
    for (let k = Math.floor(route.from / size); k * size < route.to; k++) {
      const s0 = Math.max(route.from, k * size), s1 = Math.min(route.to, (k + 1) * size);
      const roads = track.roads.map(([a, b]): [number, number] => [Math.max(a, s0), Math.min(b, s1)]).filter(([a, b]) => b > a);
      let at = s0; const open: [number, number][] = [];
      for (const [a, b] of [...roads, [s1, s1]]) { if (a > at) open.push([at, a]); at = Math.max(at, b); }
      this.chunks.push({ index: k, s0, s1, roads, open });
    }
    this.place();
  }

  private clear(t: Thing, hint?: number): boolean { return discs(t).every(([x, z]) => this.rule.spot(x, z, t.r, t.kerb, hint)); }

  private place(): void {
    const { track, fixed, boards } = this, { route } = track;
    const put = (t: Thing, s: number): boolean => { if (!track.roadAt(s) || !this.clear(t, s)) return false; fixed.push({ s, thing: t }); return true; };
    power(route, fixed, (s, d, r) => { const p = route.toWorld(s, d); return !!track.roadAt(s) && this.clear({ what: 'mast', x: p.x, z: p.z, turn: 0, r: Math.max(r, 2.4), long: 0 }, s); });
    for (const [s, side] of TUNNELS) {
      const at = route.toWorld(s, side * 32.1), far = 5.55;
      if (put({ what: 'tunnel', x: at.x, z: at.z, turn: at.heading, r: 1.45, long: 10.6, y: 0.02, shape: things.tunnelMouth(), fixed: true }, s))
        // The name stands over the stairs, at the end that traffic reaches last.
        boards.push({ text: 'HẦM DÀNH CHO NGƯỜI ĐI BỘ', look: { back: '#24406e', front: '#fff' }, at: { x: at.x - Math.sin(at.heading) * far, y: 2.72, z: at.z - Math.cos(at.heading) * far, nx: -Math.sin(at.heading), nz: -Math.cos(at.heading) }, height: 0.32 });
    }
    for (const [s, side] of SHELTERS) {
      const at = route.toWorld(s, side * 32.9), h = at.heading, x = at.x - Math.cos(h) * side * -0.72, z = at.z + Math.sin(h) * side * -0.72;
      if (put({ what: 'shelter', x: at.x, z: at.z, turn: side > 0 ? h + Math.PI : h, r: 0.9, long: 5, y: 0.02, shape: things.shelter(), fixed: true }, s))
        boards.push({ text: 'ĐIỂM DỪNG XE BUÝT', look: { back: '#2c6a9e', front: '#fff' }, at: { x, y: 2.75, z, nx: Math.cos(h) * side, nz: -Math.sin(h) * side }, height: 0.36 });
    }
    for (const [s, d] of BOARDS) {
      const at = route.toWorld(s, d), turn = at.heading + Math.sign(d) * -0.25;
      if (cleared([at.x, at.z]) || inGrounds(s, d) || !put({ what: 'billboard', x: at.x, z: at.z, turn, r: 0.5, long: 0, shape: things.billboard(), fixed: true }, s)) continue;
      for (const k of [1, -1]) boards.push({ text: 'LIÊN HỆ QUẢNG CÁO', look: k * s % 4 < 2 ? { back: '#b4232a', front: '#fff' } : { back: '#1c4f91', front: '#fff' }, at: { x: at.x + Math.sin(turn) * 0.2 * k, y: 13.1, z: at.z + Math.cos(turn) * 0.2 * k, nx: Math.sin(turn) * k, nz: Math.cos(turn) * k }, height: 1.75 });
    }
  }

  /** Lay one chunk out. It stops now and then, so that the work can be spread over frames. */
  *build({ index, s0, s1, roads, open }: Chunk): Generator<void, Layout> {
    const { track } = this, { route } = track, out: Layout = { things: [], wires: [], boards: [], lots: [], awnings: [] };
    const middle = route.frame((s0 + s1) / 2), city = this.around(middle.x, middle.z, (s1 - s0) / 2 + 420), random = mulberry32(100 + index);
    const put = (t: Thing, s: number): boolean => { if (!this.clear(t, s)) return false; out.things.push(t); return true; };
    // Each thing of the whole road belongs to the chunk of its station, those past the ends to the end ones.
    for (const f of this.fixed) if (Math.min(route.to - 1, Math.max(route.from, f.s)) >= s0 && Math.min(route.to - 1, Math.max(route.from, f.s)) < s1) { if (f.thing) out.things.push(f.thing); if (f.wire) out.wires.push(f.wire); }
    hedges(track, out, s0, s1);
    yield;
    const closed = (s: number, side: number, room: number) => this.rule.gap(s, side, room) || [...TUNNELS, ...SHELTERS].some(([t, k]) => k === side && Math.abs(s - t) < 6 + room);
    for (const [a, b] of roads) {
      const lots = new Lots(route, a, b, city);
      out.lots.push(lots);
      yield;
      yield* stretch(track, city, lots, out, put, closed, random);
    }
    // Where no road runs beside: fields, with bushes and a tree here and there; thicker in the parks of the map.
    for (const [a, b] of open) {
      const lots = new Lots(route, a, b, city, true);
      out.lots.push(lots);
      yield;
      for (const side of [1, -1]) {
        for (let s = a + 5; s < b; s += 11) for (let d = EDGE + 6; d < 112; d += 11) {
          const t = s + (random() - 0.5) * 9, o = side * (d + (random() - 0.5) * 9), dice = random(), park = lots.park(t, o), thick = noise(t / 70, o / 50);
          const tree = park ? 0.3 : 0.13 * thick, bush = park ? 0 : 0.3 * thick * thick;
          if (dice >= tree + bush || t < a || t >= b || !lots.open(t, o, 2.7, true)) continue;
          if (dice < tree) plant(route, put, random, random() < 0.6 ? 'dome' : 'tall', t, o, 0.55 + random() * 0.5); else plant(route, put, random, 'scrub', t, o, 0.6 + random() * 0.8);
        }
        yield;
      }
    }
    return out;
  }
}

/** The whole road at once: for tests. The game builds it chunk by chunk. */
export function layOut(track: Track, city: StreetCity): Layout {
  const plan = new StreetPlan(track, city), out: Layout = { things: [], wires: [], boards: [...plan.boards], lots: [], awnings: [] };
  for (const chunk of plan.chunks) {
    const work = plan.build(chunk);
    let step = work.next();
    while (!step.done) step = work.next();
    const { things: t, wires, lots, awnings } = step.value;
    out.things.push(...t); out.wires.push(...wires); out.lots.push(...lots); out.awnings.push(...awnings);
  }
  return out;
}

/** Green corners edged with palms, as outlines in the world. */
function palmCorners({ route }: Track): number[][] {
  const out: number[][] = [];
  for (const side of [1, -1]) for (const way of [1, -1]) out.push(([[0, 0], [PALMS.along, 0], [0, PALMS.out]]).flatMap(([a, b]) => { const p = route.toWorld(PALMS.s + way * (PALMS.half + a), side * (EDGE + 2 + b)); return [p.x, p.z]; }));
  return out;
}

/** High-voltage poles and their six lines. A pole gives way to whatever is in its place. */
function power(route: Track['route'], out: StreetPlan['fixed'], open: (s: number, d: number, r: number) => boolean): void {
  for (const line of POWER) {
    const at: { x: number; z: number; turn: number; s: number }[] = [], shape = line.kind === 'monopole' ? things.monopole() : things.lattice(), r = line.kind === 'monopole' ? 1.1 : 3;
    for (const s of line.s) {
      let place: [number, number] | null = null;
      for (const shift of [0, 12, -12, 24, -24, 40, -40]) for (let d = line.d; d < 66 && !place; d += 3) if (open(s + shift, line.side * d, r)) place = [s + shift, line.side * d];
      if (place) { const p = route.toWorld(...place); at.push({ x: p.x, z: p.z, turn: p.heading, s: place[0] }); }
    }
    if (line.end && open(line.end[0], line.end[1], r)) { const p = route.toWorld(...line.end); at.push({ x: p.x, z: p.z, turn: p.heading + 0.8, s: line.end[0] }); }
    at.forEach((p, i) => {
      const last = at[i - 1], next = at[i + 1];
      if (last && next) p.turn = Math.atan2(next.x - last.x, next.z - last.z);
      out.push({ s: p.s, thing: { what: 'mast', x: p.x, z: p.z, turn: p.turn, r, long: 0, shape, fixed: true } });
    });
    for (let i = 0; i + 1 < at.length; i++) for (const [y, reach] of things.ARMS) for (const k of [-1, 1]) {
      const end = (p: typeof at[number]): Spot => [p.x + Math.cos(p.turn) * reach * k, y - 1.2, p.z - Math.sin(p.turn) * reach * k];
      out.push({ s: at[i].s, wire: { a: end(at[i]), b: end(at[i + 1]), sag: 3.2, r: 0.03, steps: 10, fixed: true, colour: '#4b5052' } });
    }
  }
}

/** Clipped hedge on the kerbed island under the elevated road, broken at every opening. */
function hedges(track: Track, out: Layout, s0: number, s1: number): void {
  const { route, data } = track;
  for (const [a, b] of track.islands) {
    if (b < s0 || a > s1) continue;
    const from = Math.max(a + MEDIAN.mouth, route.from + MEDIAN.ends), to = Math.min(b - MEDIAN.mouth, route.to - MEDIAN.ends);
    // Every second metre of the road, counted from station 0.
    for (let s = Math.ceil((Math.max(from + 1, s0) - 1) / 2) * 2 + 1; s <= to - 1 && s < s1; s += 2) if (track.deckY(s) >= data.deck.fill) for (const side of [1, -1]) if (noise(s / 30, side * 7) > 0.2) {
      const p = route.toWorld(s, side * MEDIAN.hedge);
      out.things.push({ what: 'hedge', x: p.x, z: p.z, turn: p.heading + (((s % 4) + 4) % 4 < 2 ? 0 : Math.PI), r: 0.55, long: 2, y: MEDIAN.top, tall: 0.85 + noise(s / 5, side) * 0.4 });
    }
  }
}

function plant(route: Track['route'], put: (t: Thing, s: number) => boolean, random: () => number, kind: TreeKind, s: number, d: number, size: number): boolean {
  const p = route.toWorld(s, d), v = 0.8 + random() * 0.34, turn = random() * 6.3, tall = 0.9 + random() * 0.22, yellow = 0.93 + random() * 0.2;
  // The pavement tree comes in three shapes, so that a row does not repeat.
  const pool = kind === 'dome' ? (['dome', 'dome2', 'dome3'] as const)[Math.floor(random() * 3)] : kind;
  const r = kind === 'scrub' ? 1.3 * size : kind === 'palm' ? 0.45 : 0.22;
  return put({ what: kind, x: p.x, z: p.z, turn, r, long: 0, size, tall, wash: new Color(v * yellow, v, v * 0.92), pool }, s);
}

/** Everything small on one stretch of both sides. */
function* stretch(track: Track, city: CityPart, lots: Lots, out: Layout, put: (t: Thing, s: number) => boolean, closed: (s: number, side: number, room: number) => boolean, random: () => number): Generator<void, void> {
  const { route } = track, { s0, s1 } = lots, middle = (s0 + s1) / 2, pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)];
  const spot = (s: number, d: number) => route.toWorld(s, d);
  const add = (what: string, shape: Shape, r: number, s: number, d: number, turn = 0, y = 0, length = 0) => { const p = spot(s, d); return put({ what, x: p.x, z: p.z, turn: p.heading + turn, r, long: length, y, shape }, s); };
  const bike = (x: number, z: number, turn: number, s: number, y = 0) => put({ what: 'bike', x, z, turn, r: 0.35, long: 1.85, y, wash: pick(things.BIKES), pool: 'bike' }, s);
  const car = (x: number, z: number, turn: number, s: number, kerb = false) => put({ what: 'car', x, z, turn, r: 0.9, long: 4.3, wash: pick(things.CARS), pool: 'car', kerb }, s);

  for (const side of [1, -1]) {
    // The row of trees on the pavement.
    for (let s = Math.max(s0, route.from + 4); s < Math.min(s1, route.to - 4);) {
      const row = VERGE.find(v => s < v.to)!, dice = random(), inward = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      if (!closed(s, side, 1.5) && random() > 0.07) {
        let sum = 0; const kind = row.kinds.find(([, share]) => (sum += share) > dice)?.[0] ?? 'dome', size = row.size[0] + random() * (row.size[1] - row.size[0]);
        if (plant(route, put, random, kind, s, side * TREE_ROW, kind === 'tall' ? size * 0.72 : size)) add('pit', things.treePit(), 0.75, s, side * TREE_ROW, 0, 0.02);
      } else if (random() < 0.12 && !closed(s, side, 1)) add('bin', things.bin(), 0.4, s, side * 33.3, inward, 0.02);
      s += row.step * (0.85 + random() * 0.3) * (inGrounds(s, side) ? GROUNDS.thin : 1);
    }
    yield;
    // Fences along plots without a house near the road, with a stall under the trees here and there.
    for (let s = s0 + 1.5; s < s1;) {
      const empty = (t: number) => t < s1 && !inGrounds(t, side, 3) && !closed(t, side, 3) && lots.open(t, side * (EDGE + 5.6), 5) && lots.open(t, side * (EDGE + 16), 9);
      let end = s; while (empty(end)) end += 3;
      if (end - s > 20) {
        const dice = noise(s / 200, side * 3 + 9), kind: things.Fence | null = dice < 0.42 ? 'hoarding' : dice < 0.58 ? 'rail' : dice < 0.7 ? 'wall' : null, d = side * (EDGE + 5.5);
        // Each plot has its own tin or paint.
        const paint = Math.floor(noise(s / 37 + 3, side) * 7);
        if (kind) for (let t = s; t < end; t += 3) {
          if (Math.floor(t / 3) % 17 === 0) continue;
          const p = spot(t, d), shape = things.fence(kind, paint + Math.abs(Math.floor(t / 21) % 2));
          put({ what: 'fence', x: p.x, z: p.z, turn: p.heading, r: 0.25, long: 3, y: -0.05, shape, fixed: kind !== 'rail' }, t);
        }
        for (let t = s + 8; t < end - 6; t += 26 + random() * 40) if (random() < 0.5) {
          if (!add('stall', things.stall(pick(TARPS)), 1.5, t, side * (EDGE + 3), side > 0 ? Math.PI / 2 : -Math.PI / 2)) continue;
          add('stools', things.stools(), 0.8, t + 2.8, side * (EDGE + 2.2), random() * 3); add('stools', things.stools(), 0.8, t - 2.8, side * (EDGE + 2.6), random() * 3);
          for (let k = 0; k < 3; k++) { const p = spot(t + 5 + k * 0.75, side * (EDGE + 2.6)); bike(p.x, p.z, p.heading + Math.PI / 2 * side + random() * 0.2, t); }
        }
      }
      s = Math.max(end, s) + 3;
    }
    yield;
    // Cars in front of the big buildings, in rows of a few.
    for (let s = s0 + 2; s < s1; s += 2.7) for (const d of [41, 47.5]) {
      if (noise(s / 26, d + side * 50) > LIFE.forecourt || random() < 0.2 || closed(s, side, 3) || !lots.open(s, side * d, 2.6) || lots.open(s, side * (d + 14), 9)) continue;
      const p = spot(s, side * d); car(p.x, p.z, p.heading + (random() < 0.7 ? 1 : -1) * Math.PI / 2 + random() * 0.06, s);
    }
    yield;
    // Open land: single trees in yards, thickets where nobody builds.
    for (let s = s0 + 5; s < s1; s += 10) for (let d = EDGE + 8; d < 112; d += 10) {
      if (d === EDGE + 8 && s > s0 + 5 && Math.round((s - s0 - 5) / 10) % 8 === 0) yield;
      const t = s + (random() - 0.5) * 8, o = side * (d + (random() - 0.5) * 8), wild = lots.open(t, o, 9, true), dice = random();
      // Crowns reach past the trunk: stay a few metres clear of the grounds.
      if (inGrounds(t, o, 5)) continue;
      if (wild) { if (dice < LIFE.wild) plant(route, put, random, random() < 0.8 ? 'tall' : 'dome', t, o, 0.75 + random() * 0.4); else if (dice < LIFE.wild + LIFE.scrub * noise(s / 60, d / 40 + 5)) plant(route, put, random, 'scrub', t, o, 0.8 + random() * 0.9); }
      else if (dice < LIFE.yard && lots.open(t, o, 2.7, true)) plant(route, put, random, random() < 0.65 ? 'dome' : 'tall', t, o, 0.6 + random() * 0.4);
    }
    yield;
    // Date palms round the green corners at Mễ Trì.
    for (const way of [1, -1]) {
      const { along, out: deep, step } = PALMS, edges: [number, number, number, number][] = [[0, 0, along, 0], [along, 0, 0, deep], [0, deep, 0, 0]];
      for (const [a0, b0, a1, b1] of edges) for (let n = Math.round(Math.hypot(a1 - a0, b1 - b0) / step), i = 0; i < n; i++) {
        const s = PALMS.s + way * (PALMS.half + a0 + (a1 - a0) * i / n), d = side * (EDGE + 2.4 + b0 + (b1 - b0) * i / n);
        if (s >= s0 && s < s1 && lots.open(s, d, 1, true)) plant(route, put, random, 'palm', s, d, 0.9 + random() * 0.25);
      }
    }
  }

  // In front of the shops: motorbikes side by side, or low tables.
  const here = route.frame(middle);
  let done = 0;
  for (const [x, z, nx, nz, w] of city.fronts) {
    if (++done % 40 === 0) yield;
    if (Math.hypot(x - here.x, z - here.z) > lots.s1 - lots.s0 + 100) continue;
    const q = route.project(x, z, middle), far = Math.abs(q.d), dice = random();
    if (q.s < s0 || q.s >= s1) continue;
    // Houses at the very edge put them on the pavement of the ring road.
    const kerb = far < 37.6, gap = kerb ? far - 32.95 : 1.9, turn = Math.atan2(nx, nz), n = Math.floor(Math.min(w - 0.8, 7) / 0.7 * (0.5 + random() * 0.5));
    const place = (k: number): { x: number; z: number; s: number; y: number } | null => {
      const px = x + nx * gap + nz * k, pz = z + nz * gap - nx * k, p = route.project(px, pz, q.s);
      return kerb || lots.open(p.s, p.d, 0.9) ? { x: px, z: pz, s: p.s, y: kerb ? 0.02 : 0 } : null;
    };
    if (dice < LIFE.bikes) { const flip = random() < 0.5 ? Math.PI : 0; for (let k = 0; k < n; k++) { const p = place((k - (n - 1) / 2) * 0.7); if (p) bike(p.x, p.z, turn + flip + random() * 0.24 - 0.12, p.s, p.y); } }
    else if (dice < LIFE.bikes + LIFE.stools) for (const k of [-1.2, 1.2]) {
      const p = place(k);
      if (p && put({ what: 'stools', x: p.x, z: p.z, turn: random() * 3, r: 0.8, long: 0, y: p.y, shape: things.stools() }, p.s) && k > 0 && random() < 0.6) put({ what: 'sunshade', x: p.x, z: p.z, turn: 0, r: 0.1, long: 0, y: p.y, shape: things.sunshade() }, p.s);
    }
  }

  yield;
  // Awnings over about half of the shop fronts.
  for (const [x, z, nx, nz, w] of city.fronts) {
    const q = route.project(x, z, middle), dice = noise(x * 1.7, z * 1.7), look = AWNINGS[Math.floor(noise(z * 2.3, x * 2.3) * 997) % AWNINGS.length];
    if (Math.hypot(x - here.x, z - here.z) > lots.s1 - lots.s0 + 100 || q.s < s0 || q.s >= s1 || dice > LIFE.awnings || cleared([x - nx, z - nz]) || Math.abs(q.d) < 33.5) continue;
    out.awnings.push({ x: x + nx * 0.05, z: z + nz * 0.05, turn: Math.atan2(nx, nz), width: Math.min(w * 0.9, 6), cloth: look[0], stripe: look[1] });
  }

  yield;
  // Side streets: poles with bundles of cables, cars at the kerb.
  for (const { w, p } of city.streets) {
    if (++done % 12 === 0) yield;
    let walked = 12, last: Spot | null = null;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], size = Math.hypot(dx, dz) || 1, fx = dx / size, fz = dz / size;
      // Too far to matter; the spacing of the poles is still counted on, so that every chunk finds them at the same places.
      if (Math.hypot(p[i] - here.x, p[i + 1] - here.z) > 420 + size) {
        last = null;
        if (w <= LIFE.poles.widest) while (walked < size) walked += LIFE.poles.step;
        walked -= size; if (walked < 0) walked = LIFE.poles.step / 2;
        continue;
      }
      const on = (t: number, off: number) => { const x = p[i] + fx * t - fz * off, z = p[i + 1] + fz * t + fx * off, q = route.project(x, z, middle); return { x, z, s: q.s, d: Math.abs(q.d), in: q.s >= s0 && q.s < s1 }; };
      if (w <= LIFE.poles.widest) for (; walked < size; walked += LIFE.poles.step) {
        const a = on(walked, w / 2 + 0.5), turn = Math.atan2(fx, fz);
        if (!a.in || a.d < 37 || a.d > LIFE.poles.out || !put({ what: 'pole', x: a.x, z: a.z, turn, r: 0.2, long: 0, shape: things.pole(random() < 0.12) }, a.s)) { last = null; continue; }
        const top: Spot = [a.x, 7.75, a.z];
        if (last && Math.hypot(last[0] - top[0], last[2] - top[2]) < LIFE.poles.step * 1.4) for (const [y, side, r, sag] of [[0.1, 0.65, 0.025, 0.7], [0.1, -0.65, 0.025, 0.7], [-0.8, 0.2, 0.07, 1.1], [-1.2, 0.1, 0.09, 1.3], [-1.55, -0.1, 0.05, 1.7]]) {
          const shift = (q: Spot): Spot => [q[0] + fz * side, q[1] + y, q[2] - fx * side];
          out.wires.push({ a: shift(last), b: shift(top), sag, r, steps: 5, colour: '#1f2122' });
        }
        last = top;
      }
      walked -= size; if (walked < 0) walked = LIFE.poles.step / 2;
      if (w >= 5) for (let t = 5; t < size - 3; t += 6.2) { const k = random() < 0.5 ? 1 : -1, a = on(t, k * (w / 2 - 0.75)); if (random() < LIFE.kerb && a.in && a.d > 44 && a.d < 112) car(a.x, a.z, Math.atan2(fx, fz) + (k > 0 ? 0 : Math.PI), a.s, true); }
    }
  }
}
