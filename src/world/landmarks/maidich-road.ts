import { Color, type Material, type MeshStandardMaterial } from 'three';
import { nightfall } from '../night';
import { ownUnderside } from '../road-deck';
import { at, beam, crate, deckY, stretch, sweep, track } from './thanglong-kit';
import { glass, type Kit, type Landmark3D, matt, metal, rect, type Ring, type Spot } from './kit';

/**
 * The junction of Mai Dịch: the old flyover painted cream yellow, the two steel flyovers of 2024 beside it, and the
 * viaduct of metro line 3 across the top with Đại học Quốc gia station.
 */
export const NAME = 'Cầu vượt Mai Dịch';
ownUnderside.add(NAME);
export const FLYOVER = [-878, -303] as const;
const CREAM = '#f3e3a8', PIER = '#eed78c', SHADE = '#d3c28a', STEEL = '#8e9ea6', PLATE = '#6d7b83', TAR = '#4c4d51';
/** The share of its own colour the cream gives off, so that it does not turn olive in the shade below. */
const LIFT = 0.22;
let paint: MeshStandardMaterial | undefined;
/** The shader of `matt` (so nothing new is compiled). */
function cream(): Material {
  if (!paint) {
    paint = (matt() as MeshStandardMaterial).clone(); paint.emissive = new Color(CREAM); paint.emissiveIntensity = LIFT;
    // By day only: after dark it would glow.
    paint.onBeforeRender = () => { paint!.emissiveIntensity = LIFT * (1 - nightfall.value); };
  }
  return paint;
}
/** Steel flyovers: real width 7.75 m each; here they must stay over the strip between the deck and the ground road. */
export const STEEL_FLYOVER = { inner: 12.25, outer: 15.3, depth: 1.1 };

/** Stations of [a, b] where `ok` holds, as stretches. */
function where(a: number, b: number, ok: (s: number) => boolean): [number, number][] {
  const out: [number, number][] = []; let from: number | null = null;
  for (let s = a; s <= b; s++) {
    if (ok(s) && from === null) from = s;
    if (from !== null && (!ok(s) || s + 1 > b)) { if (s - from > 3) out.push([from, s]); from = null; }
  }
  return out;
}

function flyover(kit: Kit, s0: number, s1: number, near: boolean): void {
  const { fill, thickness } = track().data.deck, skin = near ? cream() : matt();
  // The painted edge girder, and below the low ends the painted face of the bank.
  for (const side of [1, -1]) {
    const d = side * 12.1;
    for (const [a, b] of where(s0, s1, s => deckY(s) >= fill)) sweep(kit, a, b, [[d, -thickness], [d, 0.3]], deckY, skin, CREAM, near ? 14 : 40);
    for (const [a, b] of where(s0, s1, s => deckY(s) < fill && deckY(s) > 0.3)) sweep(kit, a, b, [[d, 0.3]], deckY, skin, CREAM, near ? 14 : 40), face(kit, a, b, d, skin);
  }
  if (!near) { for (const s of pierStations(s0, s1)) crate(kit, s - 1.1, s + 1.1, -1.6, 1.6, 0, deckY(s) - 1.9, skin, PIER); return; }
  for (const [a, b] of where(s0, s1, s => deckY(s) >= fill)) {
    sweep(kit, a, b, [[-12.1, -thickness], [-11, -0.35], [11, -0.35], [12.1, -thickness]], deckY, skin, SHADE);
    for (const d of [-7, -2.4, 2.4, 7]) sweep(kit, a, b, [[d - 0.45, -0.35], [d - 0.45, -thickness], [d + 0.45, -thickness], [d + 0.45, -0.35]], deckY, skin, CREAM);
    for (const s of [a, b]) kit.quad(at(s, -11.5, -0.1), at(s, 11.5, -0.1), at(s, 11.5, deckY(s) - 0.35), at(s, -11.5, deckY(s) - 0.35), skin, PIER);
  }
  // Columns that flare into the cap under the girders.
  for (const s of pierStations(s0, s1)) {
    const top = deckY(s) - thickness, neck = Math.max(0, top - 2);
    crate(kit, s - 1.1, s + 1.1, -1.6, 1.6, 0, neck, skin, PIER);
    for (const [ds, way] of [[-1.1, 1], [1.1, -1]]) kit.quad(at(s + ds, -1.6, neck), at(s + ds, 1.6, neck), at(s + ds * 0.9, 8.6 * way, top - 0.55), at(s + ds * 0.9, -8.6 * way, top - 0.55), skin, PIER);
    for (const side of [1, -1]) kit.quad(at(s - 1.1, side * 1.6, neck), at(s + 1.1, side * 1.6, neck), at(s + 1, side * 8.6, top - 0.55), at(s - 1, side * 8.6, top - 0.55), skin, SHADE);
    crate(kit, s - 1, s + 1, -8.6, 8.6, top - 0.55, top, skin, PIER);
  }
}
/** Painted face of the bank under the low ends, from the girder's foot to the ground. */
function face(kit: Kit, a: number, b: number, d: number, skin: Material): void {
  const n = Math.ceil((b - a) / 14);
  for (let i = 0; i < n; i++) { const s = a + (b - a) * i / n, e = a + (b - a) * (i + 1) / n; kit.quad(at(s, d, -0.05), at(e, d, -0.05), at(e, d, deckY(e) + 0.3), at(s, d, deckY(s) + 0.3), skin, PIER); }
}
/** The piers of the road itself, so that the picture stands where the collision posts are. */
export const pierStations = (s0: number, s1: number): number[] => track().piers.filter(s => s >= s0 && s < s1);

/** One steel flyover with its own thin columns. */
function steel(kit: Kit, s0: number, s1: number, side: number, near: boolean): void {
  const { inner, outer, depth } = STEEL_FLYOVER, d0 = side * inner, d1 = side * outer, mid = (d0 + d1) / 2;
  for (const [a, b] of where(s0, s1, s => steelFits(s, side))) {
    const low = (s: number) => Math.max(deckY(s) - depth, 0);
    sweep(kit, a, b, [[d0, 0.02], [d1, 0.02]], deckY, matt(), TAR, near ? 14 : 40);
    for (const d of [d0, d1]) sweep(kit, a, b, [[d, 0], [d, 0.95]], deckY, matt(), STEEL, near ? 14 : 40);
    sweep(kit, a, b, [[d0, 0], [d0, -depth]], deckY, matt(), PLATE, near ? 14 : 40); sweep(kit, a, b, [[d1, 0], [d1, -depth]], deckY, matt(), PLATE, near ? 14 : 40);
    sweep(kit, a, b, [[d0, -depth], [d1, -depth]], deckY, matt(), '#545e65', near ? 14 : 40);
    if (near) for (const d of [d0, d1]) for (let s = a; s < b; s += 14) beam(kit, at(s, d, deckY(s) + 1.25), at(Math.min(b, s + 14), d, deckY(Math.min(b, s + 14)) + 1.25), 0.09, metal(), '#d5d9da');
    for (let s = Math.ceil(a / 30) * 30; s < b; s += 30) if (deckY(s) > 2 && columnFits(s, side) && low(s) > 0.5) crate(kit, s - 0.45, s + 0.45, mid - 0.5, mid + 0.5, 0, low(s), matt(), STEEL);
  }
}
/** Only over the strip in the middle, or high enough for what drives below where the ground road is widened into it. */
export const steelFits = (s: number, side: number): boolean => deckY(s) > 0.4 && (track().medianEdge(side, s) > 15.25 || deckY(s) - STEEL_FLYOVER.depth > 4.7);
/** No column in a gap for turning, nor where the ground road is widened under the steel. */
export const columnFits = (s: number, side: number): boolean => track().medianEdge(side, s) > 15 && !track().data.openings.some(o => s > o.s0 - 2 && s < o.s1 + 2);

/** Where the metro crosses: it runs east and west along z = LINE (OpenStreetMap), over the ring road. */
export const METRO = { z: -2186, west: -720, east: 90, under: 12, deep: 1.7, half: 5, clear: 38 };
/** Places of its columns: every 30 m or so, none within `clear` metres of the middle of the ring road. */
export function metroColumns(): number[] {
  const out: number[] = [];
  for (let x = METRO.west + 8; x < METRO.east; x += 31) if (Math.abs(track().route.project(x, METRO.z, -600).d) > METRO.clear) out.push(x);
  const cross = crossing();
  for (const x of [cross - METRO.clear - 1, cross + METRO.clear + 1]) if (!out.some(o => Math.abs(o - x) < 9)) out.push(x);
  return out.filter(x => Math.abs(x - cross) > METRO.clear);
}
/** World x where the line passes the middle of the road. */
export function crossing(): number {
  let x = -350;
  for (let i = 0; i < 8; i++) x += track().route.project(x, METRO.z, -600).d;
  return x;
}
function viaduct(kit: Kit, x0: number, x1: number, near: boolean): void {
  const { z, under, deep, half } = METRO, top = under + deep, concrete = '#bdbab0';
  const quad = (a: number[], b: number[], colour: string) => kit.quad([x0, a[1], z + a[0]], [x1, a[1], z + a[0]], [x1, b[1], z + b[0]], [x0, b[1], z + b[0]], matt(), colour);
  const profile = [[-half, top], [-half, top - 0.35], [-2.6, under], [2.6, under], [half, top - 0.35], [half, top]];
  profile.slice(1).forEach((p, i) => quad(profile[i], p, i === 2 ? '#8d8a82' : concrete));
  quad([-half, top], [half, top], '#8f8b82');
  for (const side of [1, -1]) quad([side * half, top], [side * half, top + 1.2], '#c9cdcf');
  if (near) for (const k of [-2.7, -1.3, 1.3, 2.7]) quad([k - 0.07, top + 0.12], [k + 0.07, top + 0.12], '#5d554b');
}
function column(kit: Kit, x: number): void {
  const { z, under } = METRO, box = (w: number, d: number): Ring => rect(x, z, 0, w, d);
  kit.walls(box(2.2, 2.6), 0, under - 2, matt(), '#c6c2b7').loft(box(2.2, 2.6), under - 2, box(2.4, 6), under - 0.6, matt(), '#c6c2b7').walls(box(2.4, 6), under - 0.6, under, matt(), '#c6c2b7').cap(box(2.4, 6), under, matt(), '#b0aca2');
}
/** Đại học Quốc gia station: platforms under a low curved roof. Outline and heights from the map (8 to 22.5 m). */
export const STATION: Ring = [[-172, -2206], [-57, -2206], [-57, -2170], [-172, -2170]];
function station(kit: Kit, near: boolean): void {
  const z = METRO.z, x0 = -171, x1 = -58, wall = '#e4e2da';
  const slab = (v: number, y0: number, y1: number, colour: string) => { const r: Ring = [[x0, z - v], [x1, z - v], [x1, z + v], [x0, z + v]]; kit.walls(r, y0, y1, matt(), colour).cap(r, y1, matt(), colour).cap(r, y0, matt(), colour, true); };
  for (let x = x0 + 8; x < x1; x += 19) kit.box(x, z, 0, 2.4, 3, 0, 8, matt(), '#c6c2b7');
  slab(11, 8, 9, '#cfccc2'); slab(8.5, 9, 12, wall); slab(12, 12, 13.6, '#d9d7cf');
  for (const side of [-1, 1]) {
    const v = z + side * 11.6;
    kit.quad([x0, 13.6, v], [x1, 13.6, v], [x1, 17.6, v], [x0, 17.6, v], glass(), '#8fa6ac');
    if (near) for (let x = x0; x <= x1; x += 6.5) kit.box(x, v, 0, 0.3, 0.35, 13.6, 18, matt(), wall);
    // Curved roof, one half.
    const arc = [[12.4, 17.6], [11.6, 19.8], [8.5, 21.5], [4.5, 22.3], [0, 22.5]];
    arc.slice(1).forEach(([b, h], i) => kit.quad([x0 - 1, arc[i][1], z + side * arc[i][0]], [x1 + 1, arc[i][1], z + side * arc[i][0]], [x1 + 1, h, z + side * b], [x0 - 1, h, z + side * b], metal(), i ? '#b4bbbd' : '#d7dcdd'));
    if (near) for (const x of [x0 + 28, x1 - 28]) kit.sign('GA ĐẠI HỌC QUỐC GIA', { back: '#eef0ee', front: '#1b4f9a' }, { x, y: 12.8, z: z + side * 12.05, nx: 0, nz: side }, 1.1);
  }
}

const middleOf = (spot: Spot) => ({ x: spot[0], z: spot[1] });
export const MAIDICH_ROAD: Landmark3D[] = [
  ...[[-878, -730], [-730, -590], [-590, -450], [-450, -303]].map(([a, b], i): Landmark3D =>
    stretch(`maidich-cau-${i}`, NAME, a, b, [], (kit, near) => { flyover(kit, a, b, near); for (const side of [1, -1]) steel(kit, a, b, side, near); })),
  {
    id: 'maidich-metro', name: 'Đường sắt Nhổn - ga Hà Nội', ...middleOf([-350, METRO.z]), clear: [],
    near: kit => { viaduct(kit, METRO.west, -171, true); viaduct(kit, -58, METRO.east, true); viaduct(kit, -171, -58, false); for (const x of metroColumns()) if (x < -175 || x > -54) column(kit, x); },
    far: kit => { viaduct(kit, METRO.west, METRO.east, false); for (const x of metroColumns()) if (x < -175 || x > -54) kit.box(x, METRO.z, 0, 2.2, 2.6, 0, METRO.under, matt(), '#c6c2b7'); },
  },
  { id: 'ga-dai-hoc-quoc-gia', name: 'Ga Đại học Quốc gia', ...middleOf([-115, METRO.z]), clear: [STATION], near: kit => station(kit, true), far: kit => station(kit, false) },
];
