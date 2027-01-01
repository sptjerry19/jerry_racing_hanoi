import { circle, glass, type Kit, type Landmark3D, matt, metal, middle, type Ring, type Spot } from './kit';
import { heading, place, shaft, toRoad } from './linhdam-kit';
import { OUTLINES as O, RAMPS } from './phapvan-outlines';
import { band, block, edges, face, FLATS, on, onWall, pier, RIBBON, roofTop, SHOPS, towards } from './south-parts';
import { at, TRACK } from './thanhtri-parts';

/** Pháp Vân: the ramps of the interchange, Bến xe Nước Ngầm, the car showrooms and the towers, s 10300 to 11600. */
export const RAMP = { half: 3.5, thick: 1.2, barrier: 1, pier: 30, clear: 4.3, nearest: 15.4, foot: 36 };
/** One place along a ramp: station, offset of its middle from the road and height of its running surface. */
export interface RampPoint { s: number; d: number; x: number; z: number; y: number; /** False where it would stand in the ground road: left out. */ drawn: boolean }

/** A ramp resampled and given its heights: level with the elevated road while beside it, then down to the ground. */
export function profile(path: Ring): RampPoint[] {
  const points: Spot[] = [path[0]];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8));
    for (let k = 1; k <= n; k++) points.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  }
  const run = [0];
  for (let i = 1; i < points.length; i++) run.push(run[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  let hint: number | undefined;
  const placed = points.map(([x, z]) => { const p = TRACK.route.project(x, z, hint); hint = p.s; return { x, z, ...p }; });
  const leaves = placed.findIndex(p => Math.abs(p.d) >= RAMP.foot), from = leaves < 0 ? placed.length - 1 : leaves, high = TRACK.deckY(placed[from].s), end = run[run.length - 1];
  return placed.map((p, i) => {
    const y = i <= from ? TRACK.deckY(p.s) : high * (1 - (run[i] - run[from]) / Math.max(1, end - run[from]));
    let { d, x, z } = p;
    if (Math.abs(d) < RAMP.nearest) { d = (d < 0 ? -1 : 1) * RAMP.nearest; [x, z] = at(p.s, d); } // never over the lanes
    const away = Math.abs(d), drawn = away - RAMP.half >= RAMP.foot || y - RAMP.thick >= RAMP.clear || away <= RAMP.nearest + 0.6;
    return { s: p.s, d, x, z, y, drawn };
  });
}
/** The two edges of a ramp at point `i`, `by` metres from its middle. */
function sides(r: RampPoint[], i: number, by: number): [Spot, Spot] {
  const a = r[Math.max(0, i - 1)], b = r[Math.min(r.length - 1, i + 1)], k = by / (Math.hypot(b.x - a.x, b.z - a.z) || 1), nx = -(b.z - a.z) * k, nz = (b.x - a.x) * k;
  return [[r[i].x + nx, r[i].z + nz], [r[i].x - nx, r[i].z - nz]];
}
/** The four ramps of the interchange, each from the elevated road outwards. */
export const INTERCHANGE = Object.values(RAMPS).map(profile);

function flyover(kit: Kit, r: RampPoint[], near: boolean): void {
  const step = near ? 1 : 3, p3 = (p: Spot, y: number) => [p[0], y, p[1]];
  let since = RAMP.pier;
  for (let i = 0; i + 1 < r.length; i += step) {
    const j = Math.min(r.length - 1, i + step), a = r[i], b = r[j];
    since += Math.hypot(b.x - a.x, b.z - a.z);
    if (!a.drawn || !b.drawn) continue;
    const [al, ar] = sides(r, i, RAMP.half), [bl, br] = sides(r, j, RAMP.half);
    const low = (p: RampPoint) => p.y < 3 ? -0.1 : p.y - RAMP.thick;
    kit.quad(p3(al, a.y + 0.04), p3(ar, a.y + 0.04), p3(br, b.y + 0.04), p3(bl, b.y + 0.04), matt(), '#55565a');
    for (const [p, q] of [[al, bl], [ar, br]]) kit.quad(p3(p, low(a)), p3(q, low(b)), p3(q, b.y + RAMP.barrier), p3(p, a.y + RAMP.barrier), matt(), '#a8a59c');
    if (a.y >= 3) kit.quad(p3(al, low(a)), p3(ar, low(a)), p3(br, low(b)), p3(bl, low(b)), matt(), '#8e8b83');
    if (since >= RAMP.pier && a.y >= 3 && Math.abs(a.d) - RAMP.half >= RAMP.foot) {
      since = 0;
      const turn = Math.atan2(b.x - a.x, b.z - a.z);
      kit.box(a.x, a.z, turn, 2.2, 1.6, 0, a.y - RAMP.thick - 0.9, matt(), '#a29f96').box(a.x, a.z, turn, RAMP.half * 2, 2, a.y - RAMP.thick - 0.9, a.y - RAMP.thick, matt(), '#a29f96');
    }
  }
}
/** Ground the ramps take from the map's blocks: only well clear of the road, so that the camera is never pushed there. */
const footprints: Ring[] = INTERCHANGE.flatMap(r => {
  const runs: Ring[] = [];
  let from = -1;
  r.forEach((p, i) => {
    const out = Math.abs(p.d) >= 42;
    if (out && from < 0) from = i;
    if (from >= 0 && (!out || i === r.length - 1)) {
      const rows = r.slice(from, out ? i + 1 : i).map((_, k) => sides(r, from + k, 4.5));
      if (rows.length > 1) runs.push([...rows.map(x => x[0]), ...rows.map(x => x[1]).reverse()]);
      from = -1;
    }
  });
  return runs;
});

/** A coach seen from outside: body, a band of windows and a white roof. */
function coach(kit: Kit, x: number, z: number, turn: number, paint: string): void {
  kit.box(x, z, turn, 2.5, 11, 0.45, 1.6, matt(), paint).box(x, z, turn, 2.52, 10.9, 1.6, 2.75, glass(), '#4a5a66').box(x, z, turn, 2.5, 11, 2.75, 3.25, matt(), '#e8e8e4').box(x, z, turn, 2.2, 8, 0, 0.45, matt(), '#222222');
}
/** A bus station: paved yard, coaches in rows and the station hall with its canopy along the side away from the road. */
export function busYard(kit: Kit, near: boolean, yard: Ring, station: number): void {
  kit.cap(yard, 0.05, matt(), '#77746d');
  const [mx, mz] = middle(yard), road = TRACK.route.project(mx, mz), turn = TRACK.route.frame(road.s).heading, side = Math.sign(road.d), away = Math.abs(road.d);
  const spot = (along: number, out: number) => at(road.s + along, side * (away + out));
  const hall = [spot(-station / 2, 16), spot(station / 2, 16), spot(station / 2, 30), spot(-station / 2, 30)];
  block(kit, { ring: hall, y1: 9.9, skin: RIBBON, tint: '#e6e2d6' }); roofTop(kit, hall, 9.9, '#d5d0c2', turn, 1);
  const canopy = [spot(-station / 2, 8), spot(station / 2, 8), spot(station / 2, 16), spot(-station / 2, 16)];
  kit.cap(canopy, 4.6, matt(), '#b9c0c4').cap(canopy, 4.45, matt(), '#8f969a', true);
  const paints = ['#e9e9e6', '#c8452f', '#2f6fb0', '#e9e9e6', '#e0a93a'], half = station / 2;
  for (let row = -1, n = 0; row <= 0; row++) for (let a = -half; a <= half; a += near ? 4.6 : 13.8, n++) {
    const [x, z] = spot(a, row * 17 - 2);
    coach(kit, x, z, turn + Math.PI / 2, paints[n % paints.length]);
    if (near && n % 9 === 8) a += 4.6;
  }
  if (near) for (let a = -station / 2; a <= station / 2; a += 8) { const [x, z] = spot(a, 8.3); kit.box(x, z, turn, 0.3, 0.3, 0, 4.5, metal(), '#9aa0a4'); }
}

/** A white car showroom: glass below a white box. */
function showroom(kit: Kit, near: boolean, ring: Ring, name: string, look: { back: string; front: string }): void {
  const road = towards(ring, toRoad(ring, at(TRACK.route.project(...middle(ring)).s, 0)));
  kit.prism(ring, 0, 9.5, matt(), '#e7e7e3', matt(), '#b9b9b3');
  band(kit, ring, 0.25, 9.5, 10.4, '#7d8286');
  for (const e of edges(ring)) if (e.size > 10) face(kit, on(e, 0.04, 0.2), on(e, 0.96, 0.2), 0.3, 4.7, SHOPS);
  if (!near) return;
  for (const e of edges(ring)) if (e.size > 10) for (let i = 0, n = Math.round(e.size / 6); i <= n; i++) pier(kit, e, Math.min(0.97, Math.max(0.03, i / n)), 0.25, 0.3, 0, 4.8, '#f2f2ee');
  onWall(kit, road, name, look, 7.2, 1.7, 0.5, 0.4);
}
/** Opposite Nước Ngầm, as in a photograph of 2025: a white showroom, a grey louvred block and a Ford sign. Places estimated. */
const front = (s0: number, s1: number, d0: number, d1: number): Ring => [at(s0, -d0), at(s1, -d0), at(s1, -d1), at(s0, -d1)];
const THACO = front(10486, 10528, 42, 62), LOUVRES = front(10532, 10556, 44, 60);

function louvred(kit: Kit, near: boolean): void {
  kit.prism(LOUVRES, 0, 21, matt(), '#9d968a', matt(), '#7d786f');
  for (let y = 5; y < 20.5; y += near ? 0.9 : 3) band(kit, LOUVRES, 0.35, y, y + 0.28, '#c4beb2');
}

export const PHAPVAN: Landmark3D[] = [
  place('nut-giao-phap-van', 'Nút giao Pháp Vân', footprints, (kit, near) => { for (const r of INTERCHANGE) flyover(kit, r, near); }),
  place('ben-xe-nuoc-ngam', 'Bến xe Nước Ngầm', [O.nuocNgam], (kit, near) => busYard(kit, near, O.nuocNgam, 76)),
  place('showroom-nuoc-ngam', 'Showroom ô tô đối diện Nước Ngầm', [THACO, LOUVRES], (kit, near) => {
    showroom(kit, near, THACO, 'THACO', { back: '#f4f4f1', front: '#1d1d1f' });
    louvred(kit, near);
    const [x, z] = at(10482, -39), turn = TRACK.route.frame(10482).heading;
    kit.box(x, z, turn, 0.5, 0.5, 0, 12, metal(), '#c9cdd0');
    for (const way of [1, -1]) kit.sign('Ford', { back: '#1b3f8b', front: '#ffffff' }, { x: x + Math.sin(turn) * 0.3 * way, y: 12.8, z: z + Math.cos(turn) * 0.3 * way, nx: Math.sin(turn) * way, nz: Math.cos(turn) * way }, 2);
  }),
  place('toyota-phap-van', 'Toyota Pháp Vân', [O.toyota], (kit, near) => showroom(kit, near, O.toyota, 'TOYOTA', { back: '#f4f4f1', front: '#c5161d' })),
  place('phuong-dong-green-park', 'Phương Đông Green Park', [O.greenParkA, O.greenParkB], (kit, near) => { for (const ring of [O.greenParkA, O.greenParkB]) shaft(kit, near, { ring, y1: 98, skin: FLATS, tint: '#f3efe2', base: 9 }); }),
  place('south-tower', 'Chung cư South Tower', [O.southTower], (kit, near) => shaft(kit, near, { ring: O.southTower, y1: 80, skin: FLATS, tint: '#efece4', base: 8 })),
  place('nha-may-nuoc-phap-van', 'Nhà máy nước Pháp Vân', [O.waterworks], (kit, near) => {
    const [x, z] = middle(O.waterworks), turn = heading(O.waterworks);
    for (const [a, b] of [[-25, -25], [25, -25], [-25, 25]]) {
      const at = (r: number, n = near ? 56 : 14): Ring => circle(x + a, z + b, r, n);
      if (!near) { kit.prism(at(15), 0, 5.5, matt(), '#b9b6ac', matt(), '#8d9a94'); continue; }
      // A round tank: footing, ribs in the concrete, a rim, the lid rising to a vent in the middle, a handrail and a ladder.
      kit.prism(at(15.25), 0, 0.35, matt(), '#a19e95', matt(), '#a19e95').walls(at(15), 0.35, 5.2, matt(), '#b9b6ac').prism(at(15.2), 5.2, 5.5, matt(), '#c7c4ba', matt(), '#c7c4ba');
      kit.loft(at(14.8), 5.5, at(1.2), 6.5, matt(), '#8d9a94').prism(at(0.9, 12), 6.4, 7.2, matt(), '#a8b0ad', matt(), '#7d8783');
      for (let i = 0; i < 28; i++) { const g = (i + 0.5) / 28 * Math.PI * 2, u = x + a + Math.cos(g) * 15.05, v = z + b + Math.sin(g) * 15.05; kit.box(u, v, -g, 0.22, 0.4, 0.35, 5.2, matt(), '#aba89e'); kit.box(u, v, -g, 0.05, 0.05, 5.5, 6.5, metal(), '#8a9296'); }
      for (const y of [6, 6.5]) kit.walls(at(15.05), y - 0.03, y + 0.03, metal(), '#8a9296');
      for (const k of [-0.25, 0.25]) kit.box(x + a + k, z + b + 15.35, 0, 0.05, 0.05, 0.2, 6.5, metal(), '#7d858a'); for (let y = 0.5; y < 6; y += 0.35) kit.box(x + a, z + b + 15.35, 0, 0.5, 0.04, y, y + 0.04, metal(), '#7d858a');
    }
    kit.box(x + 25, z + 25, turn, 26, 16, 0, 8, matt(), '#d9cfb4', matt(), '#9c5037');
  }),
];
