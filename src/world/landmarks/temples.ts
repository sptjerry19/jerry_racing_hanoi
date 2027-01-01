import { type Kit, matt, middle, offset, type Ring, type Spot } from './kit';
import { edges, on, pier } from './south-parts';
import { TRACK } from './thanhtri-parts';

/** Halls and gates of village temples in the north: tiled roofs that sag and turn up at the corners, wooden columns, a low wall. Their shapes are typical ones, not surveyed. */
const TILES = ['#8c4a34', '#7f422f'], RIDGE = '#b9b2a2', WOOD = '#5b3322', PLASTER = '#d6b679', STONE = '#a9a499';
/** A place in the hall: `p` metres to its front, `q` along it. */
type At = (p: number, q: number) => Spot;

/** Curved hip roof over ±`a` by ±`b` metres. Above the eaves at `y` it rises by `rise`; the corners turn up. */
function tiled(kit: Kit, at: At, a: number, b: number, y: number, rise: number, near: boolean): void {
  const top = b * 0.6, rows = near ? 5 : 2, long = near ? 22 : 2, short = near ? 10 : 2;
  /** `e` runs along the eave from -1 to 1, `t` from the eave to the ridge. */
  const high = (e: number, t: number) => y + rise * (0.5 * t + 0.5 * t * t) + 0.75 * e ** 4 * (1 - t) ** 3;
  const place = (side: number, end: boolean) => (e: number, t: number): number[] => { const [x, z] = end ? at(e * a * (1 - t), side * (b + (top - b) * t)) : at(side * a * (1 - t), e * (b + (top - b) * t)); return [x, high(e, t), z]; };
  for (const end of [false, true]) for (const side of [1, -1]) {
    const f = place(side, end), n = end ? short : long, up = side > 0 !== end;
    for (let i = 0; i < n; i++) {
      const e0 = i / n * 2 - 1, e1 = (i + 1) / n * 2 - 1;
      for (let j = 0; j < rows; j++) { const q = [f(e0, j / rows), f(e1, j / rows), f(e1, (j + 1) / rows), f(e0, (j + 1) / rows)]; if (!up) q.reverse(); kit.quad(q[0], q[1], q[2], q[3], matt(), TILES[near ? i % 2 : 0]); }
      if (near) { const [p, q] = up ? [f(e0, 0), f(e1, 0)] : [f(e1, 0), f(e0, 0)], low = (c: number[]) => [c[0], c[1] - 0.2, c[2]]; kit.quad(low(p), low(q), q, p, matt(), WOOD); }
    }
  }
  if (!near) return;
  // Mortar over the ridge, turned up at both ends, and over the four hips.
  const bar = (c: number[], d: number[], w: number, h: number) => {
    const dx = d[0] - c[0], dz = d[2] - c[2], k = w / (Math.hypot(dx, dz) || 1), n = [-dz * k, dx * k], s = (p: number[], m: number, up: number) => [p[0] + n[0] * m, p[1] + up, p[2] + n[1] * m];
    kit.quad(s(c, 1, -0.1), s(d, 1, -0.1), s(d, 1, h), s(c, 1, h), matt(), RIDGE).quad(s(d, -1, -0.1), s(c, -1, -0.1), s(c, -1, h), s(d, -1, h), matt(), RIDGE).quad(s(c, 1, h), s(d, 1, h), s(d, -1, h), s(c, -1, h), matt(), RIDGE);
  };
  const crest = [-1.06, -0.94, -0.8, 0.8, 0.94, 1.06].map((e, i) => { const [x, z] = at(0, e * top); return [x, y + rise + [0.75, 0.25, 0, 0, 0.25, 0.75][i], z]; });
  for (let i = 0; i < 5; i++) bar(crest[i], crest[i + 1], 0.16, 0.42);
  for (const side of [1, -1]) for (const e of [1, -1]) { const f = place(side, false); for (let j = 0; j < rows; j++) bar(f(e, j / rows), f(e, (j + 1) / rows), 0.11, 0.2); }
}
/** Upright round post. */
function post(kit: Kit, [x, z]: Spot, r: number, y0: number, y1: number, colour: string): void {
  kit.walls(Array.from({ length: 7 }, (_, i): Spot => [x + Math.cos(i * 0.8976) * r, z + Math.sin(i * 0.8976) * r]), y0, y1, matt(), colour);
}
/** One hall of ±`a` by ±`b` metres: a stone step, a room behind a row of columns on both long sides, and the roof. */
function hall(kit: Kit, at: At, a: number, b: number, near: boolean): void {
  const ring = (p: number, q: number): Ring => [at(-p, -q), at(p, -q), at(p, q), at(-p, q)], y = 0.5, eaves = 4;
  kit.prism(ring(a + 0.5, b + 0.5), 0, y, matt(), STONE, matt(), '#8f7f70');
  kit.walls(ring(a - 1.7, b), y, eaves + 0.2, matt(), PLASTER);
  tiled(kit, at, a + 1.1, b + 1.1, eaves, a * 0.72, near);
  if (!near) return;
  const bays = 7, wide = 2 * b / bays;
  for (const side of [1, -1]) {
    for (let i = 0; i <= bays; i++) post(kit, at(side * (a - 0.2), -b + 0.25 + i * (2 * b - 0.5) / bays), 0.17, y, eaves, WOOD);
    const box = (q: number, w: number, y0: number, y1: number, colour: string, p: number, d = 0.1) => kit.prism([at(side * p, q - w / 2), at(side * (p + d), q - w / 2), at(side * (p + d), q + w / 2), at(side * p, q + w / 2)], y0, y1, matt(), colour, matt(), colour);
    box(0, 2 * b, eaves - 0.35, eaves + 0.15, WOOD, a - 0.28, 0.16);
    // Panelled doors in the middle bays, a round window beside them.
    for (let i = 1; i < bays - 1; i++) for (const k of [-0.25, 0.25]) { const q = -b + (i + 0.5 + k) * wide; box(q, wide * 0.44, y, 3.3, '#6d3b25', a - 1.7); box(q, wide * 0.32, y + 1.5, 3, '#3a2118', a - 1.6, 0.03); }
    for (const q of [-b + wide / 2, b - wide / 2]) { const c = (r: number, i: number, p: number) => { const g = i / 16 * Math.PI * 2, [x, z] = at(side * p, q + Math.cos(g) * r); return [x, 2.2 + Math.sin(g) * r, z]; }, m = at(side * (a - 1.66), q); for (let i = 0; i < 16; i++) { const f = side > 0 ? [i + 1, i] : [i, i + 1]; kit.tri([m[0], 2.2, m[1]], c(0.62, f[0], a - 1.66), c(0.62, f[1], a - 1.66), matt(), '#3a2118'); } }
  }
}
/** Halls in a row along the road, their ridges across it, so that none reaches towards the lanes. */
export function temple(kit: Kit, grounds: Ring, halls: number, near: boolean): void {
  const [x, z] = middle(grounds), size = Math.min(16, Math.sqrt(Math.abs(spread(grounds))) * 0.35), turn = TRACK.route.frame(TRACK.route.project(x, z).s).heading + Math.PI / 2;
  for (let i = 0; i < halls; i++) {
    const back = (i - (halls - 1) / 2) * size * 1.15, cx = x + Math.cos(turn) * back, cz = z - Math.sin(turn) * back;
    hall(kit, (p, q) => [cx - Math.cos(turn) * p + Math.sin(turn) * q, cz + Math.sin(turn) * p + Math.cos(turn) * q], size * 0.4, size * 0.8, near);
  }
}
const spread = (r: Ring): number => r.reduce((s, [x, z], i) => { const [p, q] = r[(i + 1) % r.length]; return s + x * q - p * z; }, 0) / 2;

/** Raised strip along both faces of a wall, open in the middle: the yard stays free. */
function rim(kit: Kit, ring: Ring, out: number, y0: number, y1: number, colour: string): void {
  const outer = offset(ring, out), inside = offset(ring, -out);
  kit.walls(outer, y0, y1, matt(), colour).walls(inside, y0, y1, matt(), colour).loft(outer, y1, inside, y1, matt(), colour);
}
/** The wall round the grounds, with a coping and capped posts, and a gate of three doors where it is nearest to the road. */
export function precinct(kit: Kit, ring: Ring): void {
  const inner = offset(ring, -1.5), sides = edges(inner), { route } = TRACK, [mx, mz] = middle(ring), s = route.project(mx, mz).s;
  kit.walls(inner, 0, 1.7, matt(), '#cdb27a'); rim(kit, inner, 0.14, 1.7, 1.86, RIDGE); rim(kit, inner, 0.08, 0, 0.35, STONE);
  for (const e of sides) for (let i = 0, n = Math.round(e.size / 6); i < n; i++) { const t = (i + 0.5) / n; pier(kit, e, t, 0.46, 0.3, 0, 2.15, '#c7a968'); pier(kit, e, t, 0.64, 0.38, 2.15, 2.3, RIDGE); }
  const far = (e: typeof sides[number]) => { const [x, z] = on(e, 0.5), here = route.project(x, z, s); return Math.abs(here.d); };
  const front = sides.filter(e => e.size > 9).sort((p, q) => far(p) - far(q))[0]; if (!front) return;
  const e = front, m = (v: number, out: number): Spot => on(e, 0.5 + v / e.size, out);
  const slab = (v: number, w: number, y0: number, y1: number, from: number, to: number, colour: string) => kit.prism([m(v - w / 2, from), m(v + w / 2, from), m(v + w / 2, to), m(v - w / 2, to)], y0, y1, matt(), colour, matt(), colour);
  for (const [v, h] of [[-4, 3.5], [-1.7, 5], [1.7, 5], [4, 3.5]]) { slab(v, 0.62, 0, h, -0.32, 0.45, PLASTER); slab(v, 0.82, h, h + 0.16, -0.42, 0.55, RIDGE); slab(v, 0.36, h + 0.16, h + 0.62, -0.16, 0.26, '#c7a968'); slab(v, 0.8, 0, 0.4, -0.4, 0.55, STONE); }
  for (const [v, w, h] of [[-2.85, 1.7, 2.5], [2.85, 1.7, 2.5], [0, 2.8, 3.4]]) { slab(v, w, h, h + 0.6, -0.15, 0.25, PLASTER); slab(v, w, 0, h, 0.02, 0.1, '#5f2e20'); slab(v, 0.05, 0.2, h - 0.1, 0.1, 0.13, '#2d1a13'); }
  tiled(kit, (p, q) => m(q, 0.05 + p), 0.95, 2.1, 4.1, 0.75, true);
}
