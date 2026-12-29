import { describe, expect, it, vi } from 'vitest';
import { junctions, streets, Track, trackData } from '../src/track/Track';
import { LANDMARKS } from '../src/world/landmarks';
import { discs, layOut, StreetPlan, type Thing } from '../src/world/street-layout';
import { Streetscape } from '../src/world/streetscape';
import { GROUNDS, STREAM, TREE_ROW } from '../src/world/street-plan';
import { cuts, type Lake } from '../src/world/street-rules';
import { base, manifest, mapFile, type TileFile, whole } from './map-files';

const track = new Track(trackData), { route } = track;
const lakes = mapFile<{ areas: Lake[] }>('water.json').areas;
const city = { ...base, buildings: mapFile<TileFile>(manifest.roadside.file).buildings, lakes };
const layout = layOut(track, city), ground = layout.things.filter(t => t.what !== 'hedge'), hedges = layout.things.filter(t => t.what === 'hedge');

/** Distance from a point to a piece of line. */
const gap = (x: number, z: number, ax: number, az: number, bx: number, bz: number) => {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
};
/** Outlines, with their box, to test discs against. */
const outline = (p: number[]) => {
  const xs = p.filter((_, i) => !(i % 2)), zs = p.filter((_, i) => i % 2);
  return { p, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
};
const touches = ({ p, x0, x1, z0, z1 }: ReturnType<typeof outline>, x: number, z: number, r: number): boolean => {
  if (x < x0 - r || x > x1 + r || z < z0 - r || z > z1 + r) return false;
  let inside = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if (gap(x, z, p[j], p[j + 1], p[i], p[i + 1]) < r - 1e-6) return true;
    if (p[i + 1] > z !== p[j + 1] > z && x < p[i] + (z - p[i + 1]) / (p[j + 1] - p[i + 1]) * (p[j] - p[i])) inside = !inside;
  }
  return inside;
};
/** Outlines by the squares their boxes cover: most things are near none. */
const squares = (all: number[][]) => {
  const cells = new Map<string, ReturnType<typeof outline>[]>(), CELL = 50, MARGIN = 8;
  for (const o of all.map(outline)) for (let i = Math.floor((o.x0 - MARGIN) / CELL); i <= Math.floor((o.x1 + MARGIN) / CELL); i++) for (let j = Math.floor((o.z0 - MARGIN) / CELL); j <= Math.floor((o.z1 + MARGIN) / CELL); j++) { const key = `${i},${j}`; cells.set(key, [...cells.get(key) ?? [], o]); }
  return (x: number, z: number) => cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? [];
};
/** What stands there, with where each disc of it lies, for a list of offenders. */
const offenders = (list: Thing[], bad: (x: number, z: number, t: Thing) => boolean): string[] =>
  list.filter(t => discs(t).some(([x, z]) => bad(x, z, t))).map(t => { const q = route.project(t.x, t.z); return `${t.what} s=${q.s.toFixed(0)} d=${q.d.toFixed(1)}`; });

describe('the things beside the road', () => {
  it('are there, the same every time', () => {
    const count = (what: string) => layout.things.filter(t => t.what === what).length;
    expect(count('dome')).toBeGreaterThan(1000); expect(count('bike')).toBeGreaterThan(200); expect(count('hedge')).toBeGreaterThan(1500);
    for (const what of ['palm', 'tiers', 'tall', 'scrub', 'fence', 'pole', 'car', 'shelter', 'tunnel', 'billboard', 'mast', 'stall', 'stools', 'pit']) expect(count(what), what).toBeGreaterThan(0);
    const again = layOut(track, city).things, key = (t: Thing) => `${t.what} ${t.x.toFixed(3)} ${t.z.toFixed(3)} ${t.turn.toFixed(3)}`;
    expect(again.map(key)).toEqual(layout.things.map(key));
  });
  it('leave every lane of the ring road free', () => {
    expect(offenders(ground, (x, z, t) => Math.abs(route.project(x, z).d) - t.r < 30.3 - 1e-6)).toEqual([]);
  });
  it('stay out of the mouths of side streets and off the zebra crossings', () => {
    expect(offenders(ground, (x, z, t) => {
      const { s, d } = route.project(x, z), side = Math.sign(d);
      if (Math.abs(d) - t.r >= 36) return false;
      return junctions.mouths.some(m => m.side === side && s > m.s0 - t.r + 1e-6 && s < m.s1 + t.r - 1e-6) || streets.crossings.some(c => Math.abs(s - c.s) < c.width / 2 + t.r);
    })).toEqual([]);
  });
  it('stand on no side street; only a parked car may be at its kerb, well away from the ring road', () => {
    const ways = city.streets.flatMap(({ w, p }) => Array.from({ length: p.length / 2 - 1 }, (_, i) => [...p.slice(i * 2, i * 2 + 4), w / 2])), near = squares(ways.map(a => a.slice(0, 4)));
    const halves = new Map(ways.map(a => [a.slice(0, 4).join(), a[4]]));
    const on = (x: number, z: number, r: number) => near(x, z).some(({ p }) => gap(x, z, p[0], p[1], p[2], p[3]) < halves.get(p.join())! + r - 1e-6);
    expect(offenders(ground.filter(t => !t.kerb), (x, z, t) => on(x, z, t.r))).toEqual([]);
    expect(offenders(ground.filter(t => t.kerb), (x, z) => Math.abs(route.project(x, z).d) < 36)).toEqual([]);
  });
  it('stand in no building, no landmark or its grounds, and no water', () => {
    const near = squares([...whole.buildings.map(b => b.slice(4)), ...city.water, ...LANDMARKS.flatMap(l => l.clear.map(r => r.flat()))]);
    expect(offenders(ground, (x, z, t) => near(x, z).some(o => touches(o, x, z, t.r)))).toEqual([]);
    // The lakes and rivers of water.json, with their islands.
    expect(lakes.length).toBeGreaterThan(10);
    const shores = lakes.map(l => ({ shore: outline(l.ring), islands: l.holes.map(outline) }));
    const wet = (x: number, z: number, r: number) => shores.some(({ shore, islands }) => touches(shore, x, z, r) && !islands.some(i => touches(i, x, z, 0) && !i.p.some((_, k) => !(k % 2) && gap(x, z, i.p[k], i.p[k + 1], i.p[(k + 2) % i.p.length], i.p[(k + 3) % i.p.length]) < r - 1e-6)));
    // The clipped hedge is on the road's own kerbed island, which carries it over the lake.
    expect(offenders(layout.things.filter(t => t.what !== 'hedge'), (x, z, t) => wet(x, z, t.r))).toEqual([]);
  });
  it('stand on no open cut of an underpass', () => {
    const holes = cuts();
    expect(holes.length).toBeGreaterThan(10);
    expect(offenders(layout.things, (x, z, t) => holes.some(c => gap(x, z, c.ax, c.az, c.bx, c.bz) < c.half + t.r - 1e-6))).toEqual([]);
  });
  it('keep the hedges on the kerbed island: none in an opening, none near a lane', () => {
    expect(offenders(hedges, (x, z, t) => {
      const { s, d } = route.project(x, z), side = Math.sign(d);
      return Math.abs(d) + t.r > track.medianEdge(side, s) - 0.3 || !track.islands.some(([a, b]) => s > a && s < b) || trackData.openings.some(o => s > o.s0 - 1 && s < o.s1 + 1);
    })).toEqual([]);
  });
  it('hang no cable low over the road', () => {
    for (const w of layout.wires) for (let i = 0; i <= w.steps; i++) {
      const k = i / w.steps, x = w.a[0] + (w.b[0] - w.a[0]) * k, z = w.a[2] + (w.b[2] - w.a[2]) * k, y = w.a[1] + (w.b[1] - w.a[1]) * k - w.sag * 4 * k * (1 - k);
      if (y < 4.4) expect(Math.abs(route.project(x, z).d)).toBeGreaterThan(34);
    }
  });
  it('leave the grounds of the convention center and the museum open to view', () => {
    const inside = layout.things.filter(t => { const { s, d } = route.project(t.x, t.z); return d > 0 && s > GROUNDS.s0 && s < GROUNDS.s1; });
    const of = (...what: string[]) => inside.filter(t => what.includes(t.what));
    expect(of('fence', 'stall', 'scrub', 'billboard')).toEqual([]);
    // Trees only in the row on the pavement, and few of them.
    const trees = of('dome', 'tiers', 'tall', 'palm');
    expect(offenders(trees, (x, z) => route.project(x, z).d > TREE_ROW + 1)).toEqual([]);
    expect(trees.length).toBeGreaterThan(10); expect(trees.length).toBeLessThan((GROUNDS.s1 - GROUNDS.s0) / 18);
  });
  it('hang their awnings on shop fronts, clear of the lanes', () => {
    expect(layout.awnings.length).toBeGreaterThan(100);
    for (const a of layout.awnings) {
      expect(city.fronts.some(([x, z, nx, nz]) => Math.hypot(a.x - x, a.z - z) < 0.1 && Math.abs(Math.atan2(nx, nz) - a.turn) < 1e-6)).toBe(true);
      expect(Math.abs(route.project(a.x + Math.sin(a.turn) * 1.06, a.z + Math.cos(a.turn) * 1.06).d)).toBeGreaterThan(30.3);
    }
  });
  it('are not thinned out to nothing by these rules', () => {
    // A pavement tree at least every 30 m on average, on each side.
    const beside = track.roads.reduce((n, [a, b]) => n + b - a, 0);
    for (const side of [1, -1]) expect(layout.things.filter(t => t.what === 'pit' && Math.sign(route.project(t.x, t.z).d) === side).length).toBeGreaterThan(beside / 30);
  });
  it('are fields, bushes and scattered trees where no road runs beside, on both banks of both rivers', () => {
    const off = layout.things.filter(t => { const { s, d } = route.project(t.x, t.z); return !track.roadAt(s) && Math.abs(d) < 130 && s > route.from + 1 && s < route.to - 1 && !track.roads.some(([a, b]) => s > a - 40 && s < b + 40); });
    expect(off.filter(t => !['dome', 'tall', 'scrub'].includes(t.what)).map(t => t.what)).toEqual([]);
    const [a, b] = track.roads[0], length = a - route.from + route.to - b;
    // Some, but far from a wood: between one and eight to every 10 m of road.
    expect(off.length).toBeGreaterThan(length / 10); expect(off.length).toBeLessThan(length * 0.8);
    for (const [from, to] of [[route.from, -7890], [-7120, a], [b, 17885], [18345, route.to]]) expect(off.filter(t => { const { s } = route.project(t.x, t.z); return s > from && s < to; }).length, `${from}`).toBeGreaterThan(5);
  });
});

/** Enough of a canvas for the pictures the street life draws in code. */
const context = new Proxy({} as Record<string, unknown>, { get: (made, name: string) => made[name] ?? (name === 'measureText' ? () => ({ width: 100 }) : name === 'createImageData' || name === 'getImageData' ? (...a: number[]) => ({ data: new Uint8ClampedArray((a.at(-2) || 1) * (a.at(-1) || 1) * 4) }) : name.startsWith('create') ? () => ({ addColorStop() {} }) : () => {}), set: (made, name: string, value) => { made[name] = value; return true; } });
vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => context }) });

describe('the street life built chunk by chunk', () => {
  const key = (t: Thing) => `${t.what} ${t.x.toFixed(3)} ${t.z.toFixed(3)} ${t.turn.toFixed(3)}`;
  const run = <T>(work: Generator<void, T>): T => { let step = work.next(); while (!step.done) step = work.next(); return step.value; };

  it('covers the road from end to end, and a chunk comes out the same whatever was built before', () => {
    const plan = new StreetPlan(track, city), { chunks } = plan;
    expect(chunks[0].s0).toBe(route.from); expect(chunks.at(-1)!.s1).toBe(route.to);
    chunks.forEach((c, i) => { if (i) expect(c.s0).toBe(chunks[i - 1].s1); });
    const at = (s: number) => chunks.find(c => s >= c.s0 && s < c.s1)!;
    for (const s of [-3000, 400, 3100, 9000, 15000]) {
      const first = run(new StreetPlan(track, city).build(at(s))).things.map(key);
      run(plan.build(at(s + 300)));
      expect(run(plan.build(at(s))).things.map(key), `${s}`).toEqual(first);
      expect(first.length).toBeGreaterThan(20);
    }
  });

  it('stands only round the viewer, however far one drives, and holds no more for it', () => {
    const street = new Streetscape(track, city);
    const settle = (s: number) => { do street.tick(s, 50); while (!street.ready); };
    let most = 0, room = 0, meshes = 0; const times: number[] = [];
    const count = () => { let n = 0; street.traverse(() => n++); return n; };
    settle(3000);
    const before = { standing: street.standing, stands: street.held.stands };
    for (let s = route.from; s <= route.to; s += 250) {
      const from = performance.now(); settle(s); times.push(performance.now() - from);
      most = Math.max(most, street.standing.length); room = Math.max(room, street.held.room); meshes = Math.max(meshes, count());
      for (const index of street.standing) expect(Math.abs((index + 0.5) * 300 - s)).toBeLessThan(STREAM.keep + 300);
    }
    console.log(`FEEL street: at most ${most} chunks, ${meshes} objects, room for ${room} instances; longest step ${street.longest.toFixed(1)} ms`);
    expect(most).toBeLessThanOrEqual(Math.ceil(2 * STREAM.keep / 300) + 1); expect(meshes).toBeLessThan(most * 12 + 30);
    // Back where it was: the same chunks and as many things.
    settle(20000); settle(3000);
    expect(street.standing).toEqual(before.standing); expect(street.held.stands).toBe(before.stands);
  }, 120000);
});
