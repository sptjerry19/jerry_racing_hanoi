import { glass, type Kit, type Landmark3D, matt, metal, type Ring, type Spot } from './kit';
import { ALONG, asphalt, clad, flag, hedgerow, lawn, palm, paving, plot, pond, post, type Put, railing, ring, scatter, sd, shrub, slabs, strip, tile, tree, turf } from './middle-kit';

// National Convention Center (gmp, 2006). Plan: OpenStreetMap way/208251764; walls 215 x 113.5 m and the 53.25 m top are published figures;
// the wave, its thirteen columns a side and the steps of the raised hall are read off photographs.
// `t` runs from the front edge of the side roofs (towards Đại lộ Thăng Long) to the back, `a` from the axis towards Phạm Hùng.
const FRONT = 3010.3, AXIS = 351.5, EDGE = 78, WALL = 56.75, LENGTH = 216.4, STEP = 15.8, FIRST = 13.4, COLUMN = 66;
const at = (t: number, a: number): Spot => sd(FRONT - t, AXIS - a);
const p3 = (t: number, a: number, y: number): number[] => { const [x, z] = at(t, a); return [x, y, z]; };
const valley = (i: number): number => FIRST + STEP * i;
/** Height of the low roof: valleys over the columns, crests between them, and half a stretched wave at either end. */
function low(t: number): number {
  const last = valley(12), x = t < FIRST ? (FIRST - t) / FIRST / 2 : t > last ? (t - last) / (LENGTH - last) / 2 : (t - FIRST) / STEP;
  return 17 + 5 * ((1 - Math.cos(2 * Math.PI * x)) / 2) ** 0.85;
}
/** Curve through crests and valleys given as [wave number, height]. */
const curve = (keys: [number, number][]) => (t: number): number => {
  const w = (t - FIRST) / STEP, i = Math.max(1, keys.findIndex(([k]) => k >= w)), [a, h] = keys[i - 1], [b, g] = keys[i], f = Math.min(1, Math.max(0, (w - a) / (b - a)));
  return h + (g - h) * (1 - Math.cos(Math.PI * f)) / 2;
};
/** The two steps of the hall roof: the wide one climbs to a cliff, the narrow one stands on it and falls away to the back. */
const PEAK = 9.1, wide = { half: 32, from: 4.45, to: 11.6, y: curve([[4.45, 21.4], [5.4, 30], [6, 27], [6.5, 30.5], [7, 27], [7.5, 30.5], [8, 27], [PEAK, 39.5], [PEAK + 1e-4, 33], [10.2, 24], [10.85, 27], [11.6, 21]]) };
const narrow = { half: 20.5, from: PEAK, to: 13.6, y: curve([[PEAK, 53.2], [9.35, 52.4], [10.55, 29.5], [11.3, 31.5], [12.1, 25.5], [13, 21.5], [13.6, 22]]) };

const roofSkin = () => tile('ncc roof', [256, 256], (_c, w, h, box) => {
  box('#97917f', 0, 0, w, h);
  for (let i = 0; i < 8; i++) { box('#7d796d', i * 32, 0, 3, h); box('#a49f90', i * 32 + 3, 0, 3, h); }
  for (let i = 0; i < 4; i++) box('#878273', 0, i * 64, w, 3);
}, { roughness: 0.75, metalness: 0.1, env: 0.8 });
const soffitSkin = () => tile('ncc soffit', [256, 256], (_c, w, h, box) => {
  box('#e6e2d6', 0, 0, w, h);
  for (let i = 1; i < 6; i++) box('#c9c4b7', i * 43, 0, 1, h);
  for (let i = 0; i < 6; i++) box('#c9c4b7', 0, i * 43, w, 1);
  box('#6d7276', 0, 0, 13, h); box('#9aa0a3', 13, 0, 4, h);
}, { glow: 0.3 });
const greenGlass = () => tile('ncc green glass', [256, 256], (c, w, h, box) => {
  ['#7fae9e', '#8ab7a7', '#76a595', '#97bfb1'].forEach((v, i) => { for (let j = 0; j < 4; j++) box(v, ((i * 3 + j) % 4) * 64, j * 64, 64, 64); });
  c.strokeStyle = '#b9cdc4'; c.lineWidth = 4; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, h); c.moveTo(0, i * 64); c.lineTo(w, i * 64); c.stroke(); }
}, { roughness: 0.25, metalness: 0.15, env: 1.4, both: true });
const claddingSkin = () => tile('ncc cladding', [256, 256], (c, w, h, box) => {
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) box(['#a9a593', '#b4b09f', '#a19e8f', '#bbb8a8'][(i * 3 + j * 2) % 4], i * 64, j * 64, 64, 64);
  c.strokeStyle = '#8b897e'; c.lineWidth = 3; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, h); c.moveTo(0, i * 64); c.lineTo(w, i * 64); c.stroke(); }
}, { roughness: 0.5, both: true });
const wallSkin = () => tile('ncc wall', [512, 512], (_c, w, h, box) => {
  // One bay between two columns: two rows of six tall openings, most of them behind dark red shutters.
  box('#e2ddcf', 0, 0, w, h);
  for (let y = 0; y < h; y += 26) box('#d3cdbd', 0, y, w, 2);
  for (let x = 0; x < w; x += 64) box('#d8d2c3', x, 0, 1, h);
  for (const [y, tall] of [[92, 150], [330, 160]]) for (let i = 0; i < 6; i++) { const x = 34 + i * 79; box('#cfc8b6', x - 5, y - 5, 50, tall + 10); box(i === 1 && y > 200 ? '#39444c' : '#6a2622', x, y, 40, tall); box('#57201d', x + 19, y, 2, tall); }
});
const facadeSkin = () => tile('ncc glass front', [256, 512], (_c, w, h, box) => {
  box('#33434f', 0, 0, w, h);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) box(['#41586a', '#4d6779', '#3a4f60', '#577486'][(i * 5 + j * 3) % 4], i * 64 + 4, j * 73 + 4, 58, 67);
  for (let i = 0; i < 4; i++) box('#8f999f', i * 64, 0, 4, h);
}, { roughness: 0.12, metalness: 0.4, env: 1.6, both: true });
const louvre = () => tile('ncc louvre', [64, 256], (_c, w, h, box) => { box('#8c9191', 0, 0, w, h); for (let i = 0; i < 12; i++) box('#dcd8cb', 0, i * 21.3, w, 11); box('#6c7172', 0, 0, 4, h); }, { both: true });

/** Roof sheet from t0 to t1 between two lines along the building: top, soffit and the white band round its rim. */
function roof(k: Kit, y: (t: number) => number, t0: number, t1: number, a0: number, a1: number, step: number, rim: [front: boolean, back: boolean, left: boolean, right: boolean], under = true): void {
  const n = Math.max(2, Math.round((t1 - t0) / step)), ts = Array.from({ length: n + 1 }, (_, i) => t0 + (t1 - t0) * i / n), line = (a: number, by: number) => ts.map(t => p3(t, a, y(t) + by));
  const u = (t1 - t0) * 1.15 / 8, v = Math.abs(a1 - a0) / 8;
  strip(k, line(a1, 0), line(a0, 0), roofSkin(), u, v, '#cbc6b6');
  if (under) { const ribs = (a1 - a0) / 5.2, turn = (l: number[][], r: number[][]) => { for (let i = 0; i < n; i++) k.quad([...l[i], 0, i * 0.4], [...l[i + 1], 0, i * 0.4 + 0.4], [...r[i + 1], ribs, i * 0.4 + 0.4], [...r[i], ribs, i * 0.4], soffitSkin()); }; turn(line(a1, -0.8), line(a0, -0.8)); }
  const band = (p: number[][], q: number[][]) => strip(k, p, q, matt() as never, 1, 1, '#eeece5');
  if (rim[2]) band(line(a0, -0.85), line(a0, 0.12)); if (rim[3]) band(line(a1, -0.85), line(a1, 0.12));
  for (const [on, t] of [[rim[0], t0], [rim[1], t1]] as const) if (on) band([p3(t, a0, y(t) - 0.85), p3(t, a1, y(t) - 0.85)], [p3(t, a0, y(t) + 0.12), p3(t, a1, y(t) + 0.12)]);
}
/** Upright wall under a roof line along the building. */
function gable(k: Kit, a: number, w0: number, w1: number, base: (t: number) => number, top: (t: number) => number, material: Parameters<typeof strip>[3], colour?: string): void {
  const t0 = valley(w0), t1 = valley(w1), n = Math.round((t1 - t0) / 1.6);
  for (let i = 0; i < n; i++) {
    const t = t0 + (t1 - t0) * i / n, q = t0 + (t1 - t0) * (i + 1) / n, c = (s: number, y: number) => [...p3(s, a, y), s / 8, y / 8];
    if (top(t) > base(t) + 0.05 || top(q) > base(q) + 0.05) k.quad(c(t, base(t)), c(q, base(q)), c(q, Math.max(base(q), top(q))), c(t, Math.max(base(t), top(t))), material, colour);
  }
}
/** Slim column with the glass funnel that spreads under each valley and shows as an oval light in the roof. */
function column(k: Kit, t: number, a: number, y: number): void {
  const [x, z] = at(t, a);
  post(k, x, z, 0, y - 1.8, 0.85, 0.7, '#87919a', 8, matt());
  const oval = (r: number, i: number, h: number) => p3(t + Math.sin(i * Math.PI / 5) * r * 0.75, a + Math.cos(i * Math.PI / 5) * r * 1.25, h);
  for (let i = 0; i < 10; i++) {
    k.quad(oval(0.6, i, y - 2.4), oval(0.6, i + 1, y - 2.4), oval(2.3, i + 1, y - 0.7), oval(2.3, i, y - 0.7), glass(), '#cfe0dd');
    k.tri(oval(0, 0, y + 1), oval(2.2, i, y + 0.75), oval(2.2, i + 1, y + 0.75), glass(), '#a9c4c4');
    k.quad(oval(2.5, i, y), oval(2.5, i + 1, y), oval(2.2, i + 1, y + 0.8), oval(2.2, i, y + 0.8), matt(), '#eeece5');
  }
}

function building(k: Kit, close: boolean): void {
  const step = close ? 1.35 : 3.95, zero = () => 0, soffit = (t: number) => low(t) - 0.9;
  // Side roofs, the bay that steps forward over the entrance and the one at the back.
  roof(k, low, 0, FIRST, -EDGE, -38.3, step, [true, false, true, false], close); roof(k, low, 0, FIRST, 38.3, EDGE, step, [true, false, false, true], close);
  roof(k, low, FIRST, valley(12), -EDGE, EDGE, step, [false, false, true, true], close);
  roof(k, low, valley(12), LENGTH, -EDGE, -46, step, [false, true, true, false], close); roof(k, low, valley(12), LENGTH, 46, EDGE, step, [false, true, false, true], close);
  const porch = (t: number) => t < -2.4 ? 18.4 + 5.4 * Math.sin(Math.min(1, (-2.4 - t) / 13.8) * Math.PI / 2) ** 1.6 : 18.4 + 5.2 * ((1 - Math.cos(2 * Math.PI * (t + 2.4) / STEP)) / 2) ** 0.85 - 1.2 * Math.max(0, t / FIRST);
  roof(k, porch, -16.2, FIRST, -38.3, 38.3, step, [true, false, true, true], close);
  const rear = (t: number) => low(valley(12) - (t - valley(12)) % STEP);
  roof(k, rear, valley(12), 232, -46, 46, step, [false, true, true, true], close);
  // The hall: green glass between the low roof and the wide step, pale cladding under the narrow one, a louvred front on top.
  roof(k, wide.y, valley(wide.from), valley(PEAK), -wide.half, wide.half, step, [false, true, true, true], close);
  roof(k, wide.y, valley(PEAK) + 0.01, valley(wide.to), -wide.half, wide.half, step, [false, false, true, true], close);
  roof(k, narrow.y, valley(PEAK) - 1.2, valley(narrow.to), -narrow.half, narrow.half, step, [true, false, true, true], close);
  for (const side of [1, -1]) { gable(k, side * (wide.half - 1), wide.from, wide.to, low, wide.y, greenGlass()); gable(k, side * (narrow.half - 0.8), narrow.from, narrow.to, t => Math.max(low(t), wide.y(t) - 0.3), narrow.y, claddingSkin()); }
  const cliff = (t: number, half: number, y0: number, y1: number, m: Parameters<typeof strip>[3]) => strip(k, [p3(t, -half, y0), p3(t, half, y0)], [p3(t, -half, y1), p3(t, half, y1)], m, half / 2, 1);
  cliff(valley(PEAK) - 0.6, narrow.half - 0.4, 38.5, 52.6, louvre()); cliff(valley(PEAK) + 0.6, wide.half - 1, 32, 39, louvre());
  // Stone walls behind the columns, dark glass above them up to the waves.
  const body = (t0: number, t1: number, a: number): Ring => [at(t0, -a), at(t0, a), at(t1, a), at(t1, -a)];
  clad(k, body(FIRST + 1, 203, WALL), 0, 12.8, wallSkin(), STEP, 12.8); k.cap(body(FIRST + 1, 203, WALL), 12.8, matt(), '#c9c4b6');
  for (const side of [1, -1]) gable(k, side * (WALL - 5), 0, 12, () => 12.8, soffit, facadeSkin());
  cliff(FIRST, WALL - 5, 12.8, 18, facadeSkin()); cliff(202, WALL - 5, 12.8, 18, facadeSkin());
  // Entrance: a glass wall of 70 m between two blocks of pale stone.
  strip(k, [p3(9, -36, 0.9), p3(9, 36, 0.9)], [p3(9, -36, 22.4), p3(9, 36, 22.4)], facadeSkin(), 9, 2.6);
  for (const side of [1, -1]) { const block = [at(2, side * 36.5), at(2, side * 60), at(FIRST + 2, side * 60), at(FIRST + 2, side * 36.5)]; k.prism(block, 0, 12.8, matt(), '#ddd6c5', matt(), '#c9c4b6'); }
  if (!close) { k.walls([at(20, -40), at(20, 40), at(190, 40), at(190, -40)], zero(), 17, matt(), '#3f4b54'); return; }
  for (let i = 0; i <= 12; i++) for (const side of [1, -1]) { column(k, valley(i), side * COLUMN, 17); if (i > 0 && i < 4) column(k, valley(i), side * 32, 17); }
  for (const side of [1, -1]) column(k, -2.4, side * 33, 18.4);
  // Dark slots in the low roof and lights along the crests of the raised one.
  const slot = (y: (t: number) => number, w: number, a0: number, a1: number, long: number, colour: string) => { for (let i = -2; i < 2; i++) { const t = valley(w) + i * long / 4, q = t + long / 4; k.quad(p3(t, a1, y(t) + 0.12), p3(q, a1, y(q) + 0.12), p3(q, a0, y(q) + 0.12), p3(t, a0, y(t) + 0.12), matt(), colour); } };
  for (const w of [3.5, 5.5, 9.5, 11.5]) for (const side of [1, -1]) slot(low, w, side > 0 ? 40 : -60, side > 0 ? 60 : -40, 5, '#5c6266');
  for (const w of [2.5, 6.5, 7.5]) for (const a of [-24, 6]) slot(w < 4 ? low : wide.y, w, a, a + 18, 1.6, '#f4f6f4');
  slot(wide.y, 4.9, -20, 20, 5, '#5c6266');
  // Doors, the steps and the name in gold letters.
  strip(k, [p3(7.5, -21, 0.9), p3(7.5, 21, 0.9)], [p3(7.5, -21, 4.8), p3(7.5, 21, 4.8)], facadeSkin(), 12, 0.6, '#cfdce2');
  strip(k, [p3(7.5, -21, 4.8), p3(7.5, 21, 4.8)], [p3(9, -21, 4.9), p3(9, 21, 4.9)], metal() as never, 1, 1, '#b9c0c3');
  for (let i = 0; i < 3; i++) k.prism([at(-34 + i * 1.2, -37), at(-34 + i * 1.2, 37), at(9, 37), at(9, -37)], i * 0.3, 0.3 + i * 0.3, matt(), '#cfc3a2', matt(), '#d8cda9');
  const [nx, nz] = [Math.sin(ALONG), Math.cos(ALONG)], [x, z] = at(2, 48.3);
  k.sign('TRUNG TÂM HỘI NGHỊ QUỐC GIA\nNATIONAL CONVENTION CENTER', { back: '#8f918c', front: '#d8b25a' }, { x, y: 8.6, z, nx, nz }, 3.1);
}

/** Lawns beside the building, the ring road, the square with its basins, pergolas and flags. */
function forecourt(k: Kit, close: boolean): void {
  k.cap(plot(2747, 3248, 238, 466), 0.004, paving(), '#d9d4c8');
  for (const [s0, s1, d0, d1] of [[2752, 3240, 240, 247.5], [2752, 3240, 251, 258.5], [2752, 3240, 446, 453.5], [2752, 3240, 457, 464.5], [2747, 2756, 238, 466], [3056, 3066, 240, 314], [3056, 3066, 391, 466], [3238, 3248, 238, 466]]) k.cap(plot(s0, s1, d0, d1), 0.02, asphalt());
  for (const d of [247.5, 453.5]) k.cap(plot(2758, 3236, d, d + 3.5), 0.035, turf());
  const brick = '#b5654e'; for (const [d0, d1] of [[258.5, 262.5], [442, 446]]) k.cap(plot(2758, 3236, d0, d1), 0.03, paving(), brick);
  for (let i = 0; i < 13; i++) for (const [d0, d1] of [[264, 279], [424, 439]]) if (i !== 6) k.cap(plot(2797 + i * STEP, 2797 + i * STEP + 11, d0, d1), 0.036, turf(), '#e9f2d8');
  // The square: pink and yellow paving in squares of ten metres.
  for (let i = 0; i < 7; i++) for (let j = 0; j < 8; j++) { const c = (di: number, dj: number) => { const [x, z] = sd(3070 + (i + di) * 10.4, 312 + (j + dj) * 10.4); return [x, 0.024, z, (i + di) * 8, (j + dj) * 8]; }; k.quad(c(0, 1), c(1, 1), c(1, 0), c(0, 0), slabs()); }
  for (const [d0, d1] of [[277.6, 302.6], [404, 430]]) { k.cap(plot(3074, 3138, d0, d1), 0.032, pond(), '#c9d6a8'); if (close) for (const r of [plot(3073, 3074, d0, d1), plot(3138, 3139, d0, d1), plot(3074, 3138, d0 - 1, d0), plot(3074, 3138, d1, d1 + 1)]) k.prism(r, 0, 0.7, matt(), '#cfcabd'); }
  k.cap(plot(3167, 3199, 313.5, 394), 0.032, pond());
  for (const [d0, d1] of [[270.6, 310.3], [397.5, 436.3]]) k.cap(plot(3159, 3234.5, d0, d1), 0.034, turf(), '#eef7dc');
  if (!close) return;
  for (const s of [3156.7, 3204, 3212]) for (let i = 0; i < 8; i++) k.cap(plot(s, s + 5.7, 323.5 + i * 8, 328.9 + i * 8), 0.036, turf(), '#e4efd2');
  // Two rows of flags, and the steel pergolas that repeat the wave of the roof.
  for (const d of [307, 400]) for (let i = 0; i < 17; i++) { const [x, z] = sd(3074 + i * 4.1, d); flag(k, x, z, 11, 2.6, SIDE[0], SIDE[1]); }
  for (const d of [269.5, 304.5, 402, 437]) {
    const top = (s: number) => 4.4 + Math.sin((s - 3070) / 72 * Math.PI * 14), n = 56;
    for (const e of [-2, 2]) for (let i = 0; i < n; i++) { const s = 3070 + i * 72 / n, q = s + 72 / n, c = (v: number, y: number) => { const [x, z] = sd(v, d + e); return [x, y, z]; }; k.quad(c(s, top(s)), c(q, top(q)), c(q, top(q) + 0.35), c(s, top(s) + 0.35), metal(), '#c3cacc'); }
    for (let i = 0; i < 24; i++) { const s = 3071.5 + i * 3, c = (e: number, by: number, y: number) => { const [x, z] = sd(s + by, d + e); return [x, y, z]; }; k.quad(c(-2.4, 0, top(s) + 0.3), c(2.4, 0, top(s) + 0.3), c(2.4, 0.5, top(s) + 0.3), c(-2.4, 0.5, top(s) + 0.3), metal(), '#d7dcdc'); if (i % 4 === 0) { const [x, z] = sd(s, d); post(k, x, z, 0, top(s) + 0.2, 0.13, 0.13, '#aab2b5', 4); } }
  }
  for (const s of [3067, 3145]) for (const d of [273, 304, 402, 434]) { const [x, z] = sd(s, d); k.box(x, z, ALONG, 7, 4.5, 0, 3.6, glass(), '#a9c9bd', metal(), '#b8c1c1'); }
  for (const side of [1, -1]) { const [x, z] = at(-38, side * 46); flag(k, x, z, 16, 5, SIDE[0], SIDE[1], true); }
  // Clipped trees in pots beside the steps.
  for (const [t, a] of [[-30, 39], [-18, 39], [-6, 39], [-30, -39], [-18, -39], [-6, -39], [-33, 22], [-33, -22]]) { const [x, z] = at(t, a); post(k, x, z, 0, 1, 0.9, 0.9, '#8a4a38', 6, matt()); for (let i = 0; i < 3; i++) post(k, x, z, 1.6 + i * 1.5, 2.6 + i * 1.5, 1.6 - i * 0.4, 0.5, '#3f5c35', 6, matt()); }
}
/** What grows on the grounds: street trees along the ring road, palms down the avenue, and the wood of the park. */
export function nccGrown(put: Put): void {
  parkGrown(put, 2747, 3058, 31);
  hedgerow(put, 3067, 3156, 37.8);
  scatter(3064, 3242, 44, 236, 8.6, 47, SOUTH_KEEP, (x, z, n) => tree(put, x, z, 7 + n % 40 / 11, n));
  for (let i = 0; i < 24; i++) for (const d of [249.2, 455.2, 266, 437.5]) { const [x, z] = sd(2766 + i * 12.2, d); if (d < 260 || d > 450 || (i < 23 && i % 2 === 0)) tree(put, x, z, d < 260 || d > 450 ? 6 : 5, i * 13 + Math.round(d)); }
  for (let i = 0; i < 9; i++) for (const d of [273, 308, 400, 434]) { const [x, z] = sd(3160 + i * 9, d); palm(put, x, z, 7.5, i + d); }
}
const SIDE = sd(1, 0).map((v, i) => (v - sd(0, 0)[i]) * 0.8 + (sd(0, 1)[i] - sd(0, 0)[i]) * 0.6) as Spot;

/** Lakes of the park between Phạm Hùng and the convention center, as [s, d] from OpenStreetMap ways 208253467, 208253465 and 208251793. */
const LAKES: Ring[] = [
  ring([[2742, 198], [2743, 179], [2733, 179], [2727, 180], [2722, 186], [2716, 193], [2709, 195], [2701, 195], [2695, 193], [2690, 188], [2689, 182], [2689, 175], [2689, 160], [2658, 162], [2658, 150], [2656, 144], [2647, 141], [2640, 146], [2642, 160], [2634, 167], [2628, 164], [2619, 159], [2605, 161], [2599, 165], [2593, 168], [2590, 178], [2594, 187], [2601, 190], [2612, 185], [2619, 184], [2629, 185], [2635, 194], [2636, 201], [2631, 209], [2627, 219], [2627, 231], [2630, 237], [2647, 242], [2645, 233], [2646, 224], [2652, 213], [2658, 209], [2665, 206], [2673, 206], [2681, 209], [2687, 216], [2694, 223], [2703, 225], [2710, 224], [2717, 222], [2722, 217], [2726, 206], [2731, 198]]),
  ring([[2769, 194], [2769, 178], [2775, 181], [2782, 186], [2792, 185], [2799, 181], [2813, 179], [2823, 175], [2829, 168], [2832, 157], [2833, 150], [2834, 144], [2839, 137], [2850, 137], [2854, 142], [2858, 147], [2862, 154], [2864, 160], [2863, 169], [2855, 179], [2850, 183], [2844, 187], [2835, 190], [2825, 193], [2815, 194], [2806, 194], [2799, 195], [2792, 197], [2779, 194]]),
  ring([[3210, 237], [3157, 237], [3154, 231], [3159, 219], [3162, 213], [3158, 200], [3157, 193], [3155, 187], [3152, 178], [3149, 172], [3145, 167], [3140, 163], [3125, 162], [3118, 163], [3110, 166], [3102, 167], [3092, 167], [3078, 172], [3069, 174], [3062, 171], [3061, 163], [3062, 155], [3070, 151], [3077, 148], [3085, 143], [3091, 144], [3100, 145], [3109, 143], [3116, 139], [3124, 133], [3133, 135], [3136, 141], [3139, 149], [3145, 151], [3152, 150], [3162, 151], [3166, 156], [3173, 162], [3184, 163], [3190, 161], [3202, 154], [3211, 164], [3197, 171], [3191, 175], [3184, 178], [3178, 186], [3174, 195], [3176, 205], [3189, 213], [3198, 212], [3203, 208], [3207, 203], [3212, 199], [3218, 197], [3229, 200], [3235, 208], [3236, 214], [3235, 220], [3233, 227], [3221, 230], [3214, 233]]),
];
/** Internal roads: past the museum and through the park, then across it between the lakes and in front of the square. */
const ROADS: [number, number, number, number][] = [[2404, 3062, 103, 111], [2743, 2751, 38, 240], [3054, 3062, 38, 240]];
/** Kept clear of trees: the museum with its forecourt. */
const MUSEUM_PLOT = [plot(2474, 2618, 36, 240)];
const SOLAR: [number, number, number, number] = [2902, 2956, 146, 204];
/** Kept clear in the southern park: the lake, the car park and the corner cut off by the slip road. */
const SOUTH_KEEP = [LAKES[2], plot(3050, 3168, 48, 98), ring([[3140, 30], [3260, 30], [3260, 180]])];
/** Stretches where the park is open lawn with a few young trees, so that the convention center and the museum show from the road. */
const VISTAS: [number, number][] = [[2440, 2650], [2800, 3000]];
const open = (s: number): boolean => VISTAS.some(([a, b]) => s > a && s < b);
/** Station of a world place beside this straight stretch: the reverse of `sd`. */
const station = (x: number, z: number): number => 2900 + (x - 614.635) * Math.sin(ALONG) + (z - 940.859) * Math.cos(ALONG);
/** The park is one large wood today; it is split by its cross roads so that each part has its own level of detail. */
export function park(k: Kit, close: boolean, s0: number, s1: number, seed: number): void {
  k.cap(plot(s0, s1, 37.5, 238), 0, lawn());
  const lakes = LAKES.filter(l => l.some(([x, z]) => station(x, z) > s0 && station(x, z) < s1));
  for (const l of lakes) k.cap(l, 0.03, pond());
  for (const [a, b, c, d] of ROADS) if (a < s1 && b > s0) { const from = Math.max(a, s0), to = Math.min(b, s1); if (b - a > 20) { k.cap(plot(from, to, c - 4, c), 0.02, paving(), '#b5654e'); k.cap(plot(from, to, d, d + 4), 0.02, paving(), '#b5654e'); } k.cap(plot(from, to, c, d), b - a > 20 ? 0.03 : 0.026, asphalt()); }
  k.cap(plot(s0, s1, 38.5, 42), 0.02, paving(), '#b5654e');
  if (!close) return;
  // Railings and a hedge along the road, lamps along the internal road.
  for (const [a, b] of fenced(s0, s1)) railing(k, a, b, 37.8);
  for (let s = s0 + 12; s < s1; s += 30) { const [x, z] = sd(s, 101.5); post(k, x, z, 0, 8, 0.12, 0.07, '#7f888c', 4); const [u, v] = sd(s, 103); k.box(u, v, ALONG, 3, 0.3, 7.9, 8.1, matt(), '#aab0b2'); }
}
/** Where the railing along the road stands between two stations: it leaves out the gates. */
function fenced(s0: number, s1: number): [number, number][] {
  const gates = [[2531, 2561], [2738, 2756], [3049, 3067]], stops = [s0, ...gates.flat().filter(g => g > s0 && g < s1), s1];
  return stops.slice(1).map((b, i): [number, number] => [stops[i], b]).filter(([p, q]) => !gates.some(([a, b]) => p >= a && q <= b));
}
/** The trees, shrubs and hedges of one stretch of the park. */
export function parkGrown(put: Put, s0: number, s1: number, seed: number): void {
  const avoid = [...LAKES, ...MUSEUM_PLOT, ...ROADS.map(([a, b, c, d]) => plot(a - 5, b + 5, c - 5, d + 5)), plot(SOLAR[0] - 4, SOLAR[1] + 4, SOLAR[2] - 4, SOLAR[3] + 4), plot(2694, 2748, 44, 97), plot(3060, 3170, 48, 98)];
  scatter(s0 + 3, s1 - 3, 44, 236, 8.6, seed, avoid, (x, z, n, d) => {
    const clear = open(station(x, z));
    // Trees by the road are young and low; the old wood stands further in.
    if (!clear || n % 6 === 0) tree(put, x, z, clear ? 3.2 + n % 7 / 5 : d < 75 ? 5 + n % 40 / 24 : 7 + n % 40 / 11, n);
  });
  // Clipped round shrubs on the open lawns, as in photographs of the grounds.
  for (const [a, b] of VISTAS) for (let s = a + 6; s < b; s += 11) if (s > s0 && s < s1 && (s < 2524 || s > 2570)) for (const d of [58, 96]) shrub(put, ...sd(s, d), 1.7, s + d);
  for (const [a, b] of fenced(s0, s1)) hedgerow(put, a, b, 37.8);
}
/** Four slanting fields of solar panels in the wood (seen from the air in 2010 and 2026). */
function solar(k: Kit): void {
  const [s0, s1, d0, d1] = SOLAR;
  for (let i = 0; i < 4; i++) { const w = (d1 - d0) / 4, c = (s: number, d: number, y: number) => { const [x, z] = sd(s, d); return [x, y, z]; }, a = d0 + i * w, shift = i % 2 * 9; k.quad(c(s1 - shift, a, 3), c(s1 - shift, a + w - 1, 3), c(s0 + 9 - shift, a + w - 1, 6), c(s0 + 9 - shift, a, 6), metal(), '#8f979b'); for (const s of [s0 + 14, s1 - 14]) { const [x, z] = sd(s, a + w / 2); post(k, x, z, 0, 3.4, 0.2, 0.2, '#9aa2a4', 4); } }
}
/** Sports hall beside the road; the map's 25 m come from an automatic estimate, pictures from the air show a low pale shed. */
function sportsHall(k: Kit, close: boolean): void {
  const r = plot(2700, 2742, 50, 91), y = close ? 6.5 : 7.5; k.walls(r, 0, y, matt(), '#b9c1c2');
  const n = close ? 10 : 4, line = (s: number, by = 0) => Array.from({ length: n + 1 }, (_, i) => { const [x, z] = sd(s, 91 - i / n * 41); return [x, y + Math.sin(i / n * Math.PI) * 3.5 + by, z]; });
  strip(k, line(2742.6), line(2699.4), matt() as never, 1, 1, '#c3c9c8'); strip(k, line(2699.4), line(2742.6), matt() as never, 1, 1, '#c3c9c8');
  for (const s of [2700, 2742]) for (let i = 0; i < n; i++) { const l = line(s); k.quad([l[i][0], y, l[i][2]], [l[i + 1][0], y, l[i + 1][2]], l[i + 1], l[i], matt(), '#d3d9d8'); }
  if (close) { const [x, z] = sd(2721, 50); k.sign('Citi Sport Avenue', { back: '#1d5d8f', front: '#fff' }, { x, y: 5, z, nx: Math.cos(ALONG), nz: -Math.sin(ALONG) }, 1.6); }
}

const [cx, cz] = sd(2902, AXIS), [px, pz] = sd(2905, 140), [qx, qz] = sd(3140, 140);
export const NCC: Landmark3D[] = [
  { id: 'ncc', name: 'Trung tâm Hội nghị Quốc gia', x: cx, z: cz, clear: [plot(2752, 3240, 262, 450)], near: k => { building(k, true); forecourt(k, true); }, far: k => { building(k, false); forecourt(k, false); } },
  { id: 'park-middle', name: 'Công viên Trung tâm Hội nghị Quốc gia', x: px, z: pz, clear: [plot(2694, 2748, 45, 96)], near: k => { park(k, true, 2747, 3058, 31); solar(k); sportsHall(k, true); }, far: k => { park(k, false, 2747, 3058, 31); solar(k); sportsHall(k, false); } },
  { id: 'park-south', name: 'Công viên hồ Trung tâm Hội nghị Quốc gia', x: qx, z: qz, clear: [], near: k => southPark(k, true), far: k => southPark(k, false) },
];
/** The southern lake; the slip road to Đại lộ Thăng Long cuts the corner off. */
function southPark(k: Kit, close: boolean): void {
  const land = ring([[3058, 37.5], [3158, 37.5], [3246, 150], [3246, 238], [3058, 238]]);
  k.cap(land, 0, lawn()); k.cap(LAKES[2], 0.03, pond());
  k.cap(plot(3062, 3165, 50, 96), 0.02, asphalt()); k.cap(plot(3058, 3156, 38.5, 42), 0.02, paving(), '#b5654e');
  if (!close) return;
  railing(k, 3067, 3156, 37.8);
}
