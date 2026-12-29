import { type Kit, type Landmark3D, glass, matt, metal, type Ring, skin, type Spot } from './kit';
import { OUTLINES } from './south-outlines';

/**
 * Metro line 2A (Cát Linh - Hà Đông) above Nguyễn Trãi. Line, stations and exits: OpenStreetMap. The top level of the junction is
 * published as "about 18 m"; the station's underside (8 m) and roof (22.5 m) are map values. Everything else is judged from photographs.
 */
const LINE: Spot[] = [
  [601.9, 3910.7], [769, 3767.1], [857.6, 3694.3], [1006.7, 3576.1], [1041.6, 3547], [1075.4, 3523.1], [1330.9, 3330.3], [2143.7, 2723.8], [2452.9, 2489.7], [2524.4, 2433.6], [2604.7, 2374.9],
  [2684.5, 2320.1], [2917.7, 2154.1], [2956.5, 2128.1], [3119.1, 2012], [3269.2, 1906.8], [3381.7, 1825.9], [3407.8, 1805.5], [3441.1, 1772.4], [3468.1, 1736.8], [3485.1, 1708.4], [3498.8, 1673.2], [3506.8, 1641.9], [3513.7, 1603.1], [3514, 1552.8],
];
const RUN = LINE.map(() => 0);
for (let i = 1; i < LINE.length; i++) RUN[i] = RUN[i - 1] + Math.hypot(LINE[i][0] - LINE[i - 1][0], LINE[i][1] - LINE[i - 1][1]);
const END = RUN[RUN.length - 1];
/** Metres along the line where it crosses the ring road's centre line. */
const CROSS = 1793.3;
/** Track deck in stations and over the ring road. Its underside, 1.9 m lower, stays above 16 m wherever cars drive (|d| < 34). */
const LOW = 15, HIGH = 18, DEPTH = 1.9;
const STATIONS = [{ at: 451.2, key: 'gaPhungKhoang' as const, id: 'ga-phung-khoang', name: 'Phùng Khoang', plain: 'PHUNG KHOANG STATION' }, { at: 1936, key: 'gaVanhDai3' as const, id: 'ga-vanh-dai-3', name: 'Vành Đai 3', plain: 'VANH DAI 3 STATION' }, { at: 2958.4, key: 'gaThuongDinh' as const, id: 'ga-thuong-dinh', name: 'Thượng Đình', plain: 'THUONG DINH STATION' }];
const HALF = 50.5;

/** Climb from 0 to 1 at an even grade with short rounded ends. */
const climb = (t: number) => { const a = 0.22, k = 2 * a * (1 - a); return t <= 0 ? 0 : t >= 1 ? 1 : t < a ? t * t / k : t > 1 - a ? 1 - (1 - t) ** 2 / k : (t - a / 2) / (1 - a); };
const deckY = (r: number) => LOW + (HIGH - LOW) * (r < CROSS ? climb((r - 1480) / (CROSS - 36 - 1480)) : climb((1936 - HALF - r) / (1936 - HALF - CROSS - 36)));
interface Frame { x: number; z: number; tx: number; tz: number }
function frame(r: number): Frame {
  let i = 1; while (i < LINE.length - 1 && RUN[i] < r) i++;
  const [a, b] = [LINE[i - 1], LINE[i]], size = RUN[i] - RUN[i - 1], t = (r - RUN[i - 1]) / size;
  return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, tx: (b[0] - a[0]) / size, tz: (b[1] - a[1]) / size };
}
/** World place `u` metres along the line from the frame, `v` metres to its right (south-east side of Nguyễn Trãi). */
const put = (f: Frame, u: number, v: number, y: number): number[] => [f.x + f.tx * u - f.tz * v, y, f.z + f.tz * u + f.tx * v];
const ring = (f: Frame, u0: number, u1: number, v0: number, v1: number): Ring => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => { const p = put(f, u, v, 0); return [p[0], p[2]]; });

const concrete = () => skin('metro-concrete', { dark: true, size: [12, 6], px: [512, 256], roughness: 0.95, draw: (c, W, H) => {
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) { const x = i * 97 % W, h = 30 + i * 53 % 170; c.fillStyle = `rgba(70,62,50,${0.02 + i % 5 * 0.012})`; c.fillRect(x, i % 3 ? 0 : H - h, 4 + i % 9 * 3, h); }
  c.fillStyle = 'rgba(40,40,40,.22)'; for (const x of [0, W / 2]) c.fillRect(x, 0, 1.5, H);
} });
/** Noise barrier: grey sheet panels between posts, one repeat 6 m long and the barrier's own height. */
const barrier = () => skin('metro-barrier', { dark: true, size: [6, 1.3], px: [512, 128], roughness: 0.5, metalness: 0.3, draw: (c, W, H) => {
  c.fillStyle = '#b9c0c6'; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 6; i++) { const x = i * W / 6; c.fillStyle = i % 2 ? '#c6ccd1' : '#aeb7be'; c.fillRect(x + 7, 10, W / 6 - 14, H - 24); c.fillStyle = '#eceff0'; c.fillRect(x, 0, 6, H); c.fillStyle = '#7d868d'; c.fillRect(x + 6, 0, 2, H); }
  c.fillStyle = '#e4e7e8'; c.fillRect(0, 0, W, 7); c.fillStyle = '#8d8f8c'; c.fillRect(0, H - 12, W, 12);
} });
/** Stainless body with the green bands of the line 2A trains; one repeat is one car, 19 m by 3.8 m. */
const carSide = () => skin('metro-car', { size: [19, 3.8], px: [1024, 256], roughness: 0.35, metalness: 0.45, env: 1.3, draw: (c, W, H) => {
  const m = W / 19, box = (colour: string, x: number, y: number, w: number, h: number) => { c.fillStyle = colour; c.fillRect(x * m, H - (y + h) * m * 1.25, w * m, h * m * 1.25); };
  box('#c9cdcf', 0, 0, 19, 3.8); box('#0f9d4e', 0, 3.2, 19, 0.6); box('#17a457', 0, 0.75, 19, 0.28); box('#6d7478', 0, 0, 19, 0.22);
  for (let i = 0; i < 4; i++) { const x = 1.7 + i * 4.75; box('#8b9296', x - 0.75, 0.25, 1.5, 2.55); for (const k of [-0.68, 0.04]) { box('#dfe2e3', x + k, 0.3, 0.64, 2.45); box('#26323a', x + k + 0.12, 1.25, 0.4, 1.2); } }
  for (let i = 0; i < 3; i++) box('#222d35', 2.9 + i * 4.75, 1.25, 2.35, 1.15);
  box('#222d35', 0.15, 1.25, 0.6, 1.15); box('#222d35', 18.2, 1.25, 0.65, 1.15);
} });
/** Gold louvres in front of the concourse. */
const louvre = () => skin('metro-louvre', { dark: true, size: [6, 5.4], px: [512, 512], roughness: 0.55, metalness: 0.2, draw: (c, W, H) => {
  c.fillStyle = '#7d6234'; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 27; i++) { c.fillStyle = i % 2 ? '#c5a158' : '#d2b069'; c.fillRect(0, i * H / 27, W, H / 27 - 6); }
  for (let i = 0; i < 16; i++) { c.fillStyle = '#efe0b0'; c.fillRect(i * 131 % W, Math.floor(i * 7 % 27) * H / 27, 60 + i * 37 % 90, H / 27 - 7); }
} });

/** Girder, tracks and noise barriers between two places on the line. */
function viaduct(kit: Kit, r0: number, r1: number, near: boolean): void {
  const cuts = [r0, ...RUN.filter(r => r > r0 + 1 && r < r1 - 1), r1], stops = new Set(cuts);
  for (let r = Math.ceil(r0 / 12) * 12; r < r1; r += 12) if (r > 1470 && r < 1890) stops.add(r);
  const list = [...stops].sort((a, b) => a - b);
  // Sections as [across, below the deck]; the underside drops beside the two tall piers of the junction.
  const profile = (r: number): [number, number][] => { const e = Math.abs(Math.abs(r - CROSS) - 37.3), depth = DEPTH + (e < 3 ? 0.7 * (1 - e / 3) : 0); return [[-4.65, 0], [-4.65, -0.28], [-2.75, -0.6], [-2.15, -depth], [2.15, -depth], [2.75, -0.6], [4.65, -0.28], [4.65, 0]]; };
  for (let i = 0; i + 1 < list.length; i++) {
    const [a, b] = [list[i], list[i + 1]], fa = frame(a + 0.01), fb = frame(b - 0.01), ya = deckY(a), yb = deckY(b), pa = profile(a), pb = profile(b);
    for (let k = 0; k + 1 < pa.length; k++) {
      const q = (f: Frame, y: number, [v, h]: [number, number], u: number, w: number) => [...put(f, 0, v, y + h), u, w];
      kit.quad(q(fa, ya, pa[k], a, k * 1.6), q(fb, yb, pb[k], b, k * 1.6), q(fb, yb, pb[k + 1], b, k * 1.6 + 1.6), q(fa, ya, pa[k + 1], a, k * 1.6 + 1.6), concrete(), '#c3bfb4');
    }
    const flat = (v0: number, v1: number, h: number, colour: string) => kit.quad(put(fa, 0, v0, ya + h), put(fa, 0, v1, ya + h), put(fb, 0, v1, yb + h), put(fb, 0, v0, yb + h), matt(), colour);
    flat(-4.65, 4.65, 0, '#8f8b82');
    for (const side of [-1, 1]) {
      const v = side * 4.6;
      for (const o of [0, -0.12 * side]) { const p = [[...put(fa, 0, v + o, ya), a, 0], [...put(fb, 0, v + o, yb), b, 0], [...put(fb, 0, v + o, yb + 1.3), b, 1.3], [...put(fa, 0, v + o, ya + 1.3), a, 1.3]]; if (side * (o ? -1 : 1) > 0) kit.quad(p[1], p[0], p[3], p[2], barrier()); else kit.quad(p[0], p[1], p[2], p[3], barrier()); }
      if (near) { flat(side * 2 - 1.2, side * 2 + 1.2, 0.18, '#77695a'); for (const k of [-0.72, 0.72]) flat(side * 2 + k - 0.06, side * 2 + k + 0.06, 0.36, '#b9b4ab'); flat(side * 0.35 - 0.16, side * 0.35 + 0.16, 0.45, '#d8a92c'); }
    }
  }
}
/** Rectangular column that flares into a head under the girder. */
function column(kit: Kit, r: number, near: boolean, junction = false): void {
  const f = frame(r), top = deckY(r) - (junction ? 2.55 : DEPTH), u = junction ? 1.25 : 1, v = junction ? 1.7 : 1.35;
  const at = (k: number, y: number) => [[-u, -v * k], [u, -v * k], [u, v * k], [-u, v * k]].map(([p, q]) => put(f, p, q, y));
  const levels: [number, number][] = [[0, 1], [top - 2.3, 1], [top - 0.7, 1.72], [top, 1.72]];
  for (let i = 0; i + 1 < levels.length; i++) { const a = at(levels[i][1], levels[i][0]), b = at(levels[i + 1][1], levels[i + 1][0]); for (let k = 0; k < 4; k++) { const n = (k + 1) % 4, w = k % 2 ? 2.7 : 2; kit.quad([...a[n], w, levels[i][0]], [...a[k], 0, levels[i][0]], [...b[k], 0, levels[i + 1][0]], [...b[n], w, levels[i + 1][0]], concrete(), '#cbc7bc'); } }
  if (!near) return;
  const foot = ring(f, -u - 0.04, u + 0.04, -v - 0.04, v + 0.04);
  if (junction) for (let i = 0; i < 6; i++) kit.walls(foot, i * 0.3, i * 0.3 + 0.3, matt(), i % 2 ? '#26272a' : '#e2b01f'); else kit.walls(foot, 0, 2.6, matt(), '#dcc593');
}
/** Places of the columns between two stations: every 30 m, but none on the ring road (see the report: the nearest real ones stand inside it). */
const columns = (r0: number, r1: number): number[] => {
  const list: number[] = [];
  for (let r = CROSS - 37.3 - 30 * Math.floor((CROSS - 37.3) / 30); r < END; r += 30) list.push(r > CROSS - 30 ? r + 14.6 : r);
  return list.filter(r => r >= r0 && r < r1 && Math.abs(r - CROSS) > 38 && STATIONS.every(s => Math.abs(r - s.at) > HALF + 4));
};
/** Four cars of 19 m. */
function train(kit: Kit, first: number, near: boolean): void {
  for (let i = 0; i < 4; i++) {
    const r = first + i * 19.7 + 9.5, f = frame(r), y0 = deckY(r) + 0.95, tilt = (deckY(r + 9) - deckY(r - 9)) / 18, v = 2, w = 1.4;
    const p = (u: number, q: number, y: number) => put(f, u, v + q, y0 + y + u * tilt), uv = (a: number[], u: number, h: number) => [...a, u, h];
    const nose = (end: number) => i === (end < 0 ? 0 : 3) ? 1.3 : 0;
    const a = -9.5 + nose(-1), b = 9.5 - nose(1);
    kit.quad(uv(p(a, w, 0), 0, 0), uv(p(b, w, 0), 19, 0), uv(p(b, w, 3), 19, 3), uv(p(a, w, 3), 0, 3), carSide());
    kit.quad(uv(p(b, -w, 0), 19, 0), uv(p(a, -w, 0), 0, 0), uv(p(a, -w, 3), 0, 3), uv(p(b, -w, 3), 19, 3), carSide());
    for (const side of [-1, 1]) kit.quad(p(a, side * w, 3), p(b, side * w, 3), p(b, side * 0.8, 3.65), p(a, side * 0.8, 3.65), matt(), '#129a4e');
    kit.quad(p(a, -0.8, 3.65), p(b, -0.8, 3.65), p(b, 0.8, 3.65), p(a, 0.8, 3.65), matt(), '#a9aeb0');
    if (near) for (const u of [-6, 0, 6]) kit.quad(p(u - 1.6, -0.6, 3.95), p(u + 1.6, -0.6, 3.95), p(u + 1.6, 0.6, 3.95), p(u - 1.6, 0.6, 3.95), matt(), '#8f9699').quad(p(u - 1.6, w - 0.8, 3.65), p(u + 1.6, w - 0.8, 3.65), p(u + 1.6, w - 0.8, 3.95), p(u - 1.6, w - 0.8, 3.95), matt(), '#8f9699');
    for (const end of [-1, 1]) {
      const u = end < 0 ? a : b;
      if (!nose(end)) { kit.quad(p(u, -w, 0), p(u, w, 0), p(u, 0.8, 3.65), p(u, -0.8, 3.65), matt(), '#3a4146'); continue; }
      // Sloping green nose with a dark windscreen.
      const t = u + end * 1.3, m = u + end * 0.95, h = u + end * 0.25;
      kit.quad(p(t, -1.2, 0), p(t, 1.2, 0), p(m, 1.15, 1.35), p(m, -1.15, 1.35), matt(), '#0f9d4e').quad(p(m, -1.15, 1.35), p(m, 1.15, 1.35), p(h, 1, 3.1), p(h, -1, 3.1), glass(), '#1c252b').quad(p(h, -1, 3.1), p(h, 1, 3.1), p(u, 0.8, 3.65), p(u, -0.8, 3.65), matt(), '#0f9d4e');
      for (const side of [-1, 1]) {
        kit.quad(p(u, side * w, 0), p(t, side * 1.2, 0), p(m, side * 1.15, 1.35), p(u, side * w, 1.35), matt(), '#0f9d4e').quad(p(u, side * w, 1.35), p(m, side * 1.15, 1.35), p(h, side, 3.1), p(u, side * w, 3), matt(), '#0f9d4e').tri(p(u, side * w, 3), p(h, side, 3.1), p(u, side * 0.8, 3.65), matt(), '#0f9d4e');
        if (near) kit.quad(p(t + end * 0.02, side * 0.6, 0.55), p(t + end * 0.02, side * 1.1, 0.55), p(m + end * 0.14, side * 1.08, 1.05), p(m + end * 0.14, side * 0.62, 1.05), glass(), '#f4f7f8');
      }
    }
  }
}

/** Roof shell across the station: [across, height], one side; mirrored for the other. */
const SHELL: Spot[] = [[10.9, 16.2], [12, 17.5], [12.4, 19], [11.9, 20.4], [10.3, 21.4], [7, 22.1], [3, 22.45], [0, 22.5]];
/** Elevated station: columns with wide arms, concourse behind gold louvres, platforms under a curved grey roof. */
function station(kit: Kit, s: typeof STATIONS[number], near: boolean): void {
  const f = frame(s.at), wall = '#e9e7e0', p = (u: number, v: number, y: number) => put(f, u, v, y);
  const slab = (u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, colour: string) => { const r = ring(f, u0, u1, v0, v1); kit.walls(r, y0, y1, matt(), colour).cap(r, y1, matt(), colour).cap(r, y0, matt(), colour, true); };
  viaduct(kit, s.at - HALF, s.at + HALF, false);
  for (let u = -HALF + 6; u < HALF; u += 12.7) {
    kit.prism(ring(f, u - 1, u + 1, -2, 2), 0, 5.6, concrete(), '#cbc7bc');
    kit.loft(ring(f, u - 1, u + 1, -2, 2), 5.6, ring(f, u - 1, u + 1, -11.6, 11.6), 7.1, concrete(), '#c3bfb4').walls(ring(f, u - 1, u + 1, -11.6, 11.6), 7.1, 7.7, concrete(), '#c3bfb4');
  }
  slab(-HALF, HALF, -12.9, 12.9, 7.7, 8.5, '#dedcd5');
  slab(-HALF + 1, HALF - 1, -9.4, 9.4, 8.5, 13.1, wall);
  slab(-HALF, HALF, -10.4, -4.7, 13.1, 16, wall); slab(-HALF, HALF, 4.7, 10.4, 13.1, 16, wall);
  for (const side of [-1, 1]) {
    for (const [u0, u1] of [[-HALF, -9], [9, HALF]]) {
      const q = (u: number, y: number) => [...p(u, side * 10.6, y), u, y - 9]; // gold screen
      if (side > 0) kit.quad(q(u0, 9), q(u1, 9), q(u1, 14.4), q(u0, 14.4), louvre()); else kit.quad(q(u1, 9), q(u0, 9), q(u0, 14.4), q(u1, 14.4), louvre());
      if (side > 0) kit.quad(q(u1, 9), q(u0, 9), q(u0, 14.4), q(u1, 14.4), louvre()); else kit.quad(q(u0, 9), q(u1, 9), q(u1, 14.4), q(u0, 14.4), louvre());
    }
    // Curved shell: its lower edge starts further back than the crown, so the open ends lean out.
    const end = (y: number) => HALF - 0.5 - 6 * (1 - Math.min(1, (y - 16.2) / 4.6)) + 2, n = near ? 26 : 1;
    for (let k = 0; k + 1 < SHELL.length; k++) {
      const [[v0, y0], [v1, y1]] = [SHELL[k], SHELL[k + 1]], e0 = end(y0), e1 = end(y1);
      for (let i = 0; i < n; i++) { const a = i / n * 2 - 1, b = (i + 1) / n * 2 - 1; kit.quad(p(a * e0, side * v0, y0), p(b * e0, side * v0, y0), p(b * e1, side * v1, y1), p(a * e1, side * v1, y1), metal(), near && k < 4 && i % 2 ? '#9fa19d' : k < 4 ? '#aeb0ab' : '#b9bbb6'); }
      if (near) for (const o of [-1, 1]) kit.quad(p(o * e0, side * v0, y0), p(o * e1, side * v1, y1), p(o * e1, side * (v1 * 0.95), y1 - 0.75), p(o * e0, side * (v0 * 0.95), y0 + 0.05), matt(), '#d3d4d0');
    }
    if (!near) continue;
    kit.quad(p(-HALF, side * 12.8, 8.5), p(HALF, side * 12.8, 8.5), p(HALF, side * 12.8, 9.6), p(-HALF, side * 12.8, 9.6), glass(), '#a9b8b6');
    slab(-HALF, HALF, side * 12.8 - 0.05, side * 12.8 + 0.05, 9.6, 9.68, '#8d9394');
    for (let u = -HALF + 5; u < HALF; u += 9) slab(u - 0.2, u + 0.2, side * 10 - 0.2, side * 10 + 0.2, 16, 21.3, '#e3e4e1');
    for (const o of [-1, 1]) {
      // White and gold triangles beside the mouth, as on every station of the line.
      const u = o * (HALF + 0.05), w = 5.2 / 3, h = 4 / 3, q = (i: number, j: number) => p(u, side * (4.9 + i * w), 16 + j * h);
      kit.quad(q(0, 0), q(3, 0), q(3, 3), q(0, 3), matt(), '#f3f1ea');
      const v = o * (HALF + 0.12), t = (i: number, j: number) => p(v, side * (4.9 + i * w), 16 + j * h);
      for (const [a, b, c] of [[[0, 0], [1, 0.4], [0.35, 1]], [[1, 0.4], [2, 0], [1.6, 1]], [[2, 0], [3, 0.2], [2.7, 1.1]], [[0.35, 1], [1.6, 1], [0.9, 2]], [[1.6, 1], [2.7, 1.1], [2.2, 2]], [[0, 1.6], [0.9, 2], [0, 3]], [[0.9, 2], [2.2, 2], [1.5, 3]], [[2.2, 2], [3, 1.7], [3, 2.8]]]) kit.tri(t(a[0], a[1]), t(b[0], b[1]), t(c[0], c[1]), matt(), '#e8b942');
      const [bx, , bz] = p(o * (HALF + 0.1), side * 7.5, 0);
      kit.sign(`GA ${s.name.toUpperCase()}`, { back: '#e9e7e0', front: '#1c3f9c' }, { x: bx, y: 14.9, z: bz, nx: f.tx * o, nz: f.tz * o }, 0.95);
      const [x, , z] = p(o * 34, side * 12.35, 0), n = { nx: -f.tz * side, nz: f.tx * side };
      kit.sign(`GA ${s.name.toUpperCase()}`, { back: '#a9aba7', front: '#1c3f9c' }, { x, y: 19.7, z, ...n }, 2.7);
      kit.sign(s.plain, { back: '#a9aba7', front: '#1c3f9c' }, { x, y: 17.8, z, ...n }, 1);
    }
  }
  kit.quad(p(-HALF, -11.4, 19.9), p(HALF, -11.4, 19.9), p(HALF, 0, 22.2), p(-HALF, 0, 22.2), matt(), '#77746a').quad(p(-HALF, 11.4, 19.9), p(HALF, 11.4, 19.9), p(HALF, 0, 22.2), p(-HALF, 0, 22.2), matt(), '#77746a');
}
/** Covered stairs from the pavement to the concourse. `foot` is the exit on the map, `dir` the way they climb along the line, `join` the concourse edge they reach. */
function exit(kit: Kit, s: typeof STATIONS[number], foot: Spot, dir: number, near: boolean): void {
  const f = frame(s.at), dx = foot[0] - f.x, dz = foot[1] - f.z, u0 = dx * f.tx + dz * f.tz, v = -dx * f.tz + dz * f.tx, side = Math.sign(v), climbTo = 16, w = 2.6, n = near ? 10 : 2;
  const p = (u: number, q: number, y: number) => put(f, u0 + dir * u, v + q, y), floor = (u: number) => Math.min(8.5, Math.max(0, (u - 1) * 8.5 / (climbTo - 1)));
  for (let i = 0; i < n; i++) {
    const a = i / n * climbTo, b = (i + 1) / n * climbTo;
    kit.quad(p(a, -w, floor(a) + 0.05), p(b, -w, floor(b) + 0.05), p(b, w, floor(b) + 0.05), p(a, w, floor(a) + 0.05), matt(), '#6e6c68');
    for (const o of [-1, 1]) kit.quad(p(a, o * w, Math.max(0, floor(a) - 1.1)), p(b, o * w, Math.max(0, floor(b) - 1.1)), p(b, o * w, floor(b) + 1.15), p(a, o * w, floor(a) + 1.15), matt(), '#dfddd7');
    // Barrel roof: grey sheet, turquoise at the mouth.
    const arc = near ? 8 : 3, q = (u: number, k: number) => { const t = Math.PI * k / arc, r = u < 1.7 ? 3.5 : 2.95; return p(u - (u < 0.1 ? 1.2 * Math.sin(t) : 0), -Math.cos(t) * r, floor(u) + 2.3 + Math.sin(t) * (u < 1.7 ? 2 : 1.7)); };
    for (let k = 0; k < arc; k++) kit.quad(q(a, k), q(b, k), q(b, k + 1), q(a, k + 1), i ? metal() : glass(), i ? (i % 2 ? '#a3aaa8' : '#b0b7b4') : '#2b8f92');
  }
  if (near) for (const u of [0.6, 5, 9.5, 14]) for (const o of [-1, 1]) { const c = p(u, o * w, 0); kit.box(c[0], c[2], Math.atan2(f.tx, f.tz), 0.22, 0.22, Math.max(0, floor(u) - 0.5), floor(u) + 2.4, matt(), '#6f7a7c'); }
  // Bridge from the head of the stairs over the carriageway to the concourse.
  const g = frame(s.at), a = u0 + dir * climbTo, edge = side * 12.9, r = ring(g, Math.min(a, a + dir * 4), Math.max(a, a + dir * 4), Math.min(edge, v + side * w), Math.max(edge, v + side * w));
  kit.walls(r, 7.7, 8.5, matt(), '#d5d3cc').cap(r, 8.5, matt(), '#a9a7a0').cap(r, 7.7, matt(), '#bdbab2', true).walls(r, 8.5, 9.6, glass(), '#a9b8b6').walls(r, 11.3, 11.6, matt(), '#8fa3a2').cap(r, 11.6, matt(), '#7f9b9c').cap(r, 11.3, matt(), '#8fa3a2', true);
  const c = put(g, a + dir * 2, v, 0); kit.box(c[0], c[2], Math.atan2(g.tx, g.tz), 1.4, 1.4, 0, 7.7, matt(), '#cbc7bc');
}

const around = (r: number) => { const { x, z } = frame(r); return { x, z }; };
/** Stretches of line between stations: name, from, to. */
const STRETCHES: [id: string, from: number, to: number][] = [['tay', 0, 451.2 - HALF], ['trung-van', 451.2 + HALF, 1000], ['phung-khoang', 1000, 1560], ['vanh-dai-3', 1560, 1936 - HALF], ['thuong-dinh', 1936 + HALF, 2440], ['nga-tu-so', 2440, 2958.4 - HALF], ['dong', 2958.4 + HALF, END]];
const EXITS: [Spot, number][] = [[[2067.3, 2736.1], 1], [[2126.3, 2702.8], -1], [[2156.3, 2743.2], -1], [[2107, 2791.7], 1]];

export const METRO: Landmark3D[] = [
  ...STRETCHES.map(([id, from, to]): Landmark3D => {
    const build = (kit: Kit, near: boolean) => {
      viaduct(kit, from, to, near);
      for (const r of columns(from, to)) column(kit, r, near);
      // The nearest columns of the real junction stand between the lanes of the ring road; here one span carries the line across.
      if (id === 'vanh-dai-3') { for (const o of [-1, 1]) column(kit, CROSS + o * 37.3, near, true); train(kit, CROSS - 30, near); }
    };
    return { id: `metro-2a-${id}`, name: 'Đường sắt Cát Linh - Hà Đông', ...around(id === 'vanh-dai-3' ? CROSS : (from + to) / 2), clear: [], near: kit => build(kit, true), far: kit => build(kit, false) };
  }),
  ...STATIONS.map((s): Landmark3D => {
    const build = (kit: Kit, near: boolean) => { station(kit, s, near); if (s.key === 'gaVanhDai3') for (const [foot, dir] of EXITS) exit(kit, s, foot, dir, near); };
    return { id: s.id, name: `Ga ${s.name}`, ...around(s.at), clear: [OUTLINES[s.key]], near: kit => build(kit, true), far: kit => build(kit, false) };
  }),
];
