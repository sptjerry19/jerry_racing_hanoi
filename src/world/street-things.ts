import { Color } from 'three';
import { Shape } from './street-kit';

const once = <T>(make: () => T): (() => T) => { let made: T | undefined; return () => made ??= make(); };
/** The same for things that come in a few sorts: `key` names the sort. Drawing one anew for every place would hold up the picture. */
const sorts = <A extends unknown[]>(key: (...of: A) => string, make: (...of: A) => Shape): ((...of: A) => Shape) => { const made = new Map<string, Shape>(); return (...of) => { const k = key(...of); let m = made.get(k); if (!m) made.set(k, m = make(...of)); return m; }; };
const BLUE = '#2f6fb5', STEEL = '#a7adaf', DARK = '#26282a', CONCRETE = '#b3b0a7';
const wheel = (s: Shape, z: number, r: number, w: number, x = 0) => s.tint(DARK).bar([x - w / 2, r, z], [x + w / 2, r, z], r, r, 8, true);

/** Colours of parked motorbikes and cars, roughly as often as they are seen in press photographs of the road. */
export const BIKES = ['#a32020', '#1f2326', '#e9e9e6', '#7d8287', '#1f2326', '#31518a', '#c7c9c8', '#5b2d24'].map(c => new Color(c));
export const CARS = ['#eceeed', '#eceeed', '#1b1d20', '#b9bdc0', '#7d8286', '#9c1f24', '#eceeed', '#2b3a55', '#3f7f86'].map(c => new Color(c));

/** Scooter on its stand, front to +z, 1.85 m. White parts take the instance's colour. This one and `car` only stand in when the models of street-parked.ts can not be read. */
export const bike = once(() => {
  const s = new Shape();
  for (const z of [0.66, -0.62]) { wheel(s, z, 0.25, 0.09); s.tint(STEEL).bar([-0.06, 0.25, z], [0.06, 0.25, z], 0.09, 0.09, 6, true); }
  // Narrow and open: a tail over the back wheel, a low floor, the leg shield, and the fork bare in front of it.
  s.tint('#fff').slab([[-0.86, 0.6], [-0.3, 0.42], [-0.06, 0.46], [-0.1, 0.72], [-0.86, 0.74]], 0.27);
  s.slab([[0.3, 0.34], [0.42, 0.42], [0.46, 0.98], [0.36, 1.02]], 0.34); s.box(0, 0.48, 0.67, 0.12, 0.07, 0.36); s.box(0, 0.98, 0.42, 0.24, 0.14, 0.16);
  s.tint(DARK).box(0, 0.27, 0.12, 0.3, 0.08, 0.46).box(0, 0.2, -0.28, 0.2, 0.22, 0.42).slab([[-0.74, 0.74], [-0.08, 0.72], [-0.1, 0.83], [-0.72, 0.85]], 0.22);
  s.box(0, 1.07, 0.4, 0.62, 0.05, 0.06).box(0, 0.62, -0.88, 0.17, 0.11, 0.05);
  s.tint(STEEL).bar([0.07, 0.25, 0.66], [0.07, 1.02, 0.42], 0.025, 0.025, 3).bar([-0.07, 0.25, 0.66], [-0.07, 1.02, 0.42], 0.025, 0.025, 3).bar([0.14, 0.3, -0.3], [0.14, 0.34, -0.82], 0.045, 0.045, 4, true);
  s.bar([0.26, 1.09, 0.4], [0.34, 1.26, 0.38], 0.012, 0.012, 3).bar([-0.26, 1.09, 0.4], [-0.34, 1.26, 0.38], 0.012, 0.012, 3).tint(DARK).box(0.35, 1.24, 0.38, 0.11, 0.07, 0.03).box(-0.35, 1.24, 0.38, 0.11, 0.07, 0.03);
  return s;
});
/** Family car, front to +z, 4.3 m. */
export const car = once(() => {
  const s = new Shape();
  for (const z of [1.3, -1.3]) for (const x of [0.76, -0.76]) wheel(s, z, 0.32, 0.2, x);
  s.tint('#fff').slab([[-2.1, 0.32], [2.08, 0.3], [2.14, 0.62], [1.95, 0.8], [1.05, 0.94], [-2, 1], [-2.15, 0.72]], 1.74);
  s.tint('#39424a').slab([[1.05, 0.93], [0.28, 1.4], [-1.25, 1.44], [-1.95, 0.98]], 1.5); s.tint('#fff').slab([[0.28, 1.4], [0.2, 1.47], [-1.15, 1.5], [-1.25, 1.44]], 1.42);
  s.tint('#d8dde0').box(0.62, 0.6, 2.08, 0.34, 0.14, 0.08).box(-0.62, 0.6, 2.08, 0.34, 0.14, 0.08); s.tint('#8f2020').box(0.68, 0.72, -2.1, 0.26, 0.16, 0.08).box(-0.68, 0.72, -2.1, 0.26, 0.16, 0.08);
  return s;
});
/** Low plastic table with stools round it, as at every "trà đá" of the city. */
export const stools = once(() => {
  const s = new Shape();
  /** Moulded plastic: a round seat with a rim, on four legs that stand apart, tied by a ring. */
  const seat = (x: number, z: number, c: string, r: number, h: number) => {
    s.tint(c).bar([x, h - 0.045, z], [x, h, z], r, r * 0.97, 10, true);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.785, u = Math.cos(a), v = Math.sin(a); s.bar([x + u * r * 1.05, 0, z + v * r * 1.05], [x + u * r * 0.8, h - 0.04, z + v * r * 0.8], 0.02, 0.028, 4); }
    s.bar([x, h * 0.45, z], [x, h * 0.45 + 0.03, z], r * 0.93, r * 0.9, 8);
  };
  seat(0, 0, BLUE, 0.3, 0.45);
  // Glasses of iced tea, a teapot, and a jar of sunflower seeds.
  for (const [x, z] of [[0.13, 0.08], [-0.08, 0.14]]) s.tint('#c99a55').bar([x, 0.45, z], [x, 0.56, z], 0.028, 0.036, 6, true);
  s.tint('#e9e4d6').bar([-0.07, 0.45, -0.08], [-0.07, 0.55, -0.08], 0.075, 0.05, 8, true).bar([-0.13, 0.48, -0.08], [-0.2, 0.55, -0.08], 0.014, 0.01, 4).tint('#b8322c').bar([0.12, 0.45, -0.13], [0.12, 0.54, -0.13], 0.045, 0.045, 8, true);
  seat(0.62, 0.1, BLUE, 0.15, 0.25); seat(-0.6, 0.2, BLUE, 0.15, 0.25); seat(0.1, 0.62, '#b8322c', 0.15, 0.25); seat(-0.2, -0.58, BLUE, 0.15, 0.25); seat(0.5, -0.5, BLUE, 0.15, 0.25);
  return s;
});
/** Tea stall: a tarpaulin that sags between its poles, over a counter with jars. */
export const stall = sorts(cloth => cloth, (cloth: string): Shape => {
  const s = new Shape().tint(STEEL);
  for (const x of [-1.4, 1.4]) { for (const z of [-1, 1]) s.bar([x, 0, z], [x, z > 0 ? 2.06 : 2.4, z], 0.022, 0.022, 6); s.bar([x, 2.4, -1], [x, 2.06, 1], 0.018, 0.018, 5); }
  for (const z of [-1, 1]) s.bar([-1.4, z > 0 ? 2.06 : 2.4, z], [1.4, z > 0 ? 2.06 : 2.4, z], 0.018, 0.018, 5);
  // Cloth: 8 by 4 pieces, hanging a little, with a scalloped border in front.
  const top = (i: number, j: number): [number, number, number] => { const u = i / 8, v = j / 4, sag = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.1; return [-1.7 + u * 3.4, 2.02 + v * 0.43 - sag, 1.35 - v * 2.55]; };
  s.tint(cloth); for (let i = 0; i < 8; i++) { for (let j = 0; j < 4; j++) s.face(top(i, j), top(i + 1, j), top(i + 1, j + 1), top(i, j + 1)); const [a, y, z] = top(i, 0), [b] = top(i + 1, 0), m = (a + b) / 2; s.face([a, y - 0.2, z + 0.01], [m, y - 0.27, z + 0.01], [m, y, z], [a, y, z]).face([m, y - 0.27, z + 0.01], [b, y - 0.2, z + 0.01], [b, y, z], [m, y, z]); }
  s.tint('#8a5a3c').box(0, 0.06, -0.3, 1.62, 0.63, 0.52).tint('#6f452d').box(0, 0.69, -0.3, 1.78, 0.05, 0.66).box(0, 0, -0.3, 1.5, 0.06, 0.46).tint('#7a4c32'); for (const x of [-0.54, 0, 0.54]) s.box(x, 0.12, -0.035, 0.46, 0.5, 0.02);
  for (const [x, c, h] of [[-0.62, '#c9563f', 0.24], [-0.38, '#d9b25a', 0.24], [-0.14, '#e8e4d8', 0.2], [0.1, '#6f8f5a', 0.24], [0.5, '#c9563f', 0.18]] as const) s.tint(c).bar([x, 0.74, -0.3], [x, 0.74 + h, -0.3], 0.085, 0.085, 9).tint('#b7352c').bar([x, 0.74 + h, -0.3], [x, 0.78 + h, -0.3], 0.07, 0.066, 9, true);
  return s.tint('#cfd3d2').bar([0.3, 0.74, -0.16], [0.3, 0.98, -0.16], 0.075, 0.055, 9, true);
});
/** Canvas or tin awning over a shop front, `w` wide, coming out along +z from the wall at z 0. */
export const awning = (w: number, cloth: string, stripe: string): Shape => {
  const s = new Shape(), n = Math.max(2, Math.round(w / 0.6)), step = w / n;
  for (let i = 0; i < n; i++) {
    const a = -w / 2 + i * step, b = a + step;
    s.tint(i % 2 ? cloth : stripe).face([a, 2.62, 1.05], [b, 2.62, 1.05], [b, 3, 0.2], [a, 3, 0.2]).face([a, 2.45, 1.06], [b, 2.45, 1.06], [b, 2.62, 1.05], [a, 2.62, 1.05]);
  }
  return s;
};
/** Big cream sunshade of a pavement stall, on a round foot, with ribs and a hanging border. */
export const sunshade = once(() => {
  const s = new Shape().tint('#6b6f70').bar([0, 0, 0], [0, 0.09, 0], 0.28, 0.24, 10, true).tint(STEEL).bar([0, 0.09, 0], [0, 2.52, 0], 0.024, 0.02, 7), n = 10;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, m = (a + b) / 2, at = (r: number, y: number, t: number) => s.corner(Math.cos(t) * r, y, Math.sin(t) * r, Math.cos(m) * 0.4, 0.9, Math.sin(m) * 0.4);
    s.tint(i % 2 ? '#e5dcc2' : '#d8cba8');
    at(0, 2.62, a); at(0.85, 2.4, b); at(0.85, 2.4, a);
    at(0.85, 2.4, a); at(0.85, 2.4, b); at(1.5, 2.08, b); at(0.85, 2.4, a); at(1.5, 2.08, b); at(1.5, 2.08, a);
    at(1.5, 2.08, a); at(1.5, 2.08, b); at(1.51, 1.9, b); at(1.5, 2.08, a); at(1.51, 1.9, b); at(1.51, 1.9, a);
    if (i % 2) s.tint(STEEL).bar([0, 1.75, 0], [Math.cos(a) * 0.85, 2.38, Math.sin(a) * 0.85], 0.008, 0.008, 3);
  }
  return s;
});
/** Green bin of the city's cleaners: a tapering body with a rim, a sloping lid with its grip, and two wheels. */
export const bin = once(() => {
  const s = new Shape().tint('#2f7d53'), ring = (y: number, w: number, d: number, z: number): [number, number, number][] => [[-w, y, z + d], [w, y, z + d], [w, y, z - d], [-w, y, z - d]], low = ring(0.12, 0.21, 0.23, 0.02), high = ring(0.86, 0.28, 0.31, 0);
  for (let i = 0; i < 4; i++) s.face(low[i], low[(i + 1) % 4], high[(i + 1) % 4], high[i]);
  for (const x of [-0.12, 0.12]) s.box(x, 0.2, 0.262, 0.03, 0.5, 0.03, 0.04);
  s.box(0, 0.83, 0, 0.62, 0.06, 0.68).tint('#276846').slab([[-0.33, 0.89], [0.35, 0.89], [0.36, 0.92], [0.05, 1.0], [-0.33, 1.0]], 0.6).tint('#1f5439').box(0, 0.91, 0.36, 0.26, 0.03, 0.05).bar([-0.24, 0.97, -0.38], [0.24, 0.97, -0.38], 0.018, 0.018, 6);
  for (const x of [-0.25, 0.25]) s.tint(DARK).bar([x - 0.03, 0.11, -0.22], [x + 0.03, 0.11, -0.22], 0.11, 0.11, 12, true).tint(STEEL).bar([x - 0.035, 0.11, -0.22], [x + 0.035, 0.11, -0.22], 0.04, 0.04, 8, true);
  return s.tint(DARK).box(0, 0, 0.18, 0.4, 0.12, 0.06);
});
/** Red bricks round the foot of a pavement tree. */
export const treePit = once(() => {
  const s = new Shape().tint('#a9593f');
  for (const k of [-1, 1]) s.box(k * 0.62, 0, 0, 0.14, 0.13, 1.38).box(0, 0, k * 0.62, 1.1, 0.13, 0.14);
  return s.tint('#7d6a52').face([-0.56, 0.06, 0.56], [0.56, 0.06, 0.56], [0.56, 0.06, -0.56], [-0.56, 0.06, -0.56]);
});
/** Concrete pole of the low-voltage net: arms, insulators, a meter box. `loaded`: with a transformer. */
export const pole = sorts(loaded => String(loaded), (loaded: boolean): Shape => {
  const s = new Shape().tint(CONCRETE).bar([0, 0, 0], [0, 8.6, 0], 0.17, 0.1, 10, true).tint('#9b978c').bar([0, 0, 0], [0, 0.16, 0], 0.3, 0.26, 10, true).tint('#7d8285').box(0, 7.7, 0.11, 1.5, 0.08, 0.08).box(0, 6.9, 0.12, 1, 0.07, 0.07);
  for (const k of [-1, 1]) s.bar([k * 0.5, 7.7, 0.11], [0, 7.25, 0.11], 0.018, 0.018, 4);
  // Insulators: two skirts on a pin.
  for (const x of [-0.65, 0, 0.65]) s.tint('#6b4a3a').bar([x, 7.78, 0.08], [x, 7.83, 0.08], 0.055, 0.03, 7).bar([x, 7.83, 0.08], [x, 7.89, 0.08], 0.05, 0.028, 7).bar([x, 7.89, 0.08], [x, 7.95, 0.08], 0.034, 0.022, 7, true);
  // Meter boxes with their glass, the bands that hold them, and the bundle of cables going up.
  for (const [x, y, z, w, h, d] of [[0.24, 2.3, 0, 0.26, 0.55, 0.4], [-0.24, 2.9, 0.05, 0.22, 0.4, 0.36]]) { s.tint('#9aa0a0').box(x, y, z, w, h, d).tint('#7b8182').box(x, y + h, z, w + 0.05, 0.03, d + 0.05).tint('#3c464b').box(x + Math.sign(x) * (w / 2 + 0.006), y + h * 0.5, z, 0.012, h * 0.32, d * 0.6); }
  s.tint('#62686a'); for (const y of [2.45, 2.75, 3.05, 5.2, 6.4]) s.bar([0, y, 0], [0, y + 0.04, 0], 0.168 - y * 0.0075, 0.168 - y * 0.0075, 10);
  s.tint('#2b2d2e').bar([0.05, 2.9, 0.16], [0.03, 6.8, 0.13], 0.03, 0.03, 5).bar([-0.05, 3.3, 0.16], [-0.04, 6.8, 0.13], 0.022, 0.022, 5);
  if (loaded) {
    // Transformer: a tank between rows of cooling fins, three bushings on the lid.
    s.tint('#8b9594').box(0.65, 5, 0, 0.62, 1.05, 0.62).box(0.65, 6.05, 0, 0.7, 0.05, 0.7).tint('#7d8285').box(0.4, 4.85, 0, 1.5, 0.12, 0.9);
    for (let i = 0; i < 5; i++) for (const k of [-1, 1]) s.tint('#838d8c').box(0.45 + i * 0.1, 5.12, k * 0.38, 0.03, 0.8, 0.16);
    for (const x of [0.45, 0.65, 0.85]) s.tint('#6b4a3a').bar([x, 6.1, 0], [x, 6.38, 0], 0.05, 0.03, 7, true);
  }
  return s;
});
/** Hanging line between two points as a thin cross of strips, `sag` metres deep in the middle. */
export function wire(s: Shape, a: [number, number, number], b: [number, number, number], sag: number, r: number, steps: number): void {
  const at = (t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t], size = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = (b[2] - a[2]) / size * r, nz = -(b[0] - a[0]) / size * r;
  for (let i = 0; i < steps; i++) {
    const p = at(i / steps), q = at((i + 1) / steps);
    s.face([p[0], p[1] - r, p[2]], [q[0], q[1] - r, q[2]], [q[0], q[1] + r, q[2]], [p[0], p[1] + r, p[2]]); s.face([p[0] - nx, p[1], p[2] - nz], [q[0] - nx, q[1], q[2] - nz], [q[0] + nx, q[1], q[2] + nz], [p[0] + nx, p[1], p[2] + nz]);
  }
}

/** Heights of the three arms of a high-voltage pole, and how far their ends reach out. */
export const ARMS: [y: number, out: number][] = [[24.5, 3.1], [28, 2.8], [31.5, 2.4]];
/** Tapered steel pole of the 110 kV line. */
export const monopole = once(() => {
  const s = new Shape().tint('#cfd8d2').bar([0, 0, 0], [0, 35, 0], 0.62, 0.26, 10).tint('#b9b6ac').box(0, 0, 0, 2, 0.45, 2);
  for (const [y, out] of ARMS) for (const k of [-1, 1]) { s.tint('#cfd8d2').bar([0, y - 0.3, 0], [k * out, y, 0], 0.16, 0.07, 5); s.tint('#7f5646').bar([k * out, y, 0], [k * out, y - 1.2, 0], 0.08, 0.08, 5); }
  return s;
});
/** Older lattice tower of the same line. */
export const lattice = once(() => {
  const s = new Shape().tint('#8d9698'), half = (y: number) => y < 22 ? 2.1 - y * 0.068 : 0.6 - (y - 22) * 0.02, r = 0.055, levels = [0, 4.5, 8.5, 12, 15.2, 18, 20.4, 22.4, 24.5, 26.2, 28, 29.8, 31.5, 34];
  for (let i = 0; i + 1 < levels.length; i++) {
    const [y0, y1] = [levels[i], levels[i + 1]], a = half(y0), b = half(y1);
    for (const [cx, cz, dx, dz] of [[1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1], [1, -1, 1, 1]]) {
      s.bar([cx * a, y0, cz * a], [cx * b, y1, cz * b], r * 1.5, r * 1.5, 3); s.bar([cx * a, y0, cz * a], [dx * b, y1, dz * b], r * 0.8, r * 0.8, 3); s.bar([dx * a, y0, dz * a], [cx * b, y1, cz * b], r * 0.8, r * 0.8, 3);
    }
  }
  for (const [y, out] of ARMS) for (const k of [-1, 1]) { for (const z of [-0.5, 0.5]) s.tint('#8d9698').bar([k * 0.5, y, z], [k * out, y, 0], r, r, 3).bar([k * 0.5, y + 1.3, z], [k * out, y, 0], r, r, 3); s.tint('#7f5646').bar([k * out, y, 0], [k * out, y - 1.2, 0], 0.08, 0.08, 4); }
  s.tint('#b9b6ac'); for (const x of [-2.1, 2.1]) for (const z of [-2.1, 2.1]) s.box(x, 0, z, 0.8, 0.5, 0.8);
  return s;
});

/** Entrance of the pedestrian tunnel, stairs going down along +z: tiled walls, windows, flat roof. 10 m long. */
export const tunnelMouth = once(() => {
  const s = new Shape(), w = 2.4, long = 10;
  s.tint('#8b8a84').box(0, 0, 0, w + 0.4, 0.18, long + 0.6);
  for (const x of [-1, 1]) { s.tint('#cbbd9f').box(x * w / 2, 0.18, 0, 0.18, 1.05, long); s.tint('#54646b').box(x * w / 2, 1.23, 0, 0.06, 1.25, long); for (const z of [-0.49, -0.17, 0.17, 0.49]) s.tint('#7e2f2a').box(x * w / 2, 0.18, z * long, 0.26, 2.3, 0.42); }
  s.tint('#cbbd9f').box(0, 0.18, long / 2, w, 1.05, 0.18).tint('#54646b').box(0, 1.23, long / 2, w, 1.25, 0.06);
  s.tint('#3a3c3d').box(0, 0.18, -long / 2 + 0.7, w - 0.4, 0.04, 1.2).tint('#5d5a55').box(0, 0.19, 1, w - 0.3, 0.5, long - 3);
  return s.tint('#c3c5c4').box(0, 2.48, 0, w + 0.7, 0.32, long + 0.9);
});
/** Bus shelter open to -x: a curved roof on three posts with brackets, glass and a lit panel behind, a slatted bench. 5 m along z. */
export const shelter = once(() => {
  const s = new Shape().tint('#58666f'), roof = (t: number): [number, number] => [0.95 - t * 1.7, 2.52 + Math.sin(t * Math.PI * 0.62) * 0.26];
  for (const z of [-2.2, 0, 2.2]) s.bar([0.62, 0, z], [0.62, 2.62, z], 0.05, 0.05, 8).box(0.62, 0, z, 0.2, 0.03, 0.2).bar([0.62, 2.1, z], [-0.1, 2.66, z], 0.025, 0.02, 5);
  s.tint('#2c6a9e'); for (let i = 0; i < 6; i++) { const [x0, y0] = roof(i / 6), [x1, y1] = roof((i + 1) / 6); s.face([x0, y0, -2.5], [x0, y0, 2.5], [x1, y1, 2.5], [x1, y1, -2.5]).face([x0, y0 - 0.06, 2.5], [x0, y0 - 0.06, -2.5], [x1, y1 - 0.06, -2.5], [x1, y1 - 0.06, 2.5]); for (const z of [-2.5, 2.5]) s.face([x0, y0 - 0.06, z], [x1, y1 - 0.06, z], [x1, y1, z], [x0, y0, z]); }
  const [xf, yf] = roof(1); s.tint('#24557f').box(xf, yf - 0.13, 0, 0.04, 0.16, 5);
  s.tint('#b9ccd2').box(0.66, 0.45, -1.1, 0.015, 1.7, 2.06).tint('#58666f').box(0.66, 0.4, -1.1, 0.05, 0.05, 2.14).box(0.66, 2.15, -1.1, 0.05, 0.05, 2.14).box(0.66, 0.35, 1.1, 0.13, 1.85, 1.9).tint('#d9d4c6').box(0.585, 0.44, 1.1, 0.02, 1.67, 1.72);
  s.tint(STEEL); for (let i = 0; i < 5; i++) s.box(0.16 + i * 0.075, 0.43, 0, 0.055, 0.03, 3.6); for (const z of [-1.5, 0, 1.5]) s.box(0.31, 0, z, 0.06, 0.4, 0.06).box(0.31, 0.39, z, 0.36, 0.04, 0.05);
  return s;
});
/** Billboard on one tall leg, faces +z and -z, 12 x 6 m, middle of the board at 13.1 m. The text goes on with a SignPen. */
export const billboard = once(() => {
  const s = new Shape().tint('#31568c').bar([0, 0, 0], [0, 10, 0], 0.45, 0.4, 10).tint('#6d7377').box(0, 10, 0, 12.2, 6.2, 0.7);
  for (const x of [-4, 0, 4]) for (const k of [-1, 1]) s.bar([x, 16.1, 0], [x, 16.9, k * 1.6], 0.03, 0.03, 3).box(x, 16.8, k * 1.7, 0.5, 0.12, 0.3);
  return s;
});

export type Fence = 'rail' | 'hoarding' | 'wall';
/** Galvanized, green, blue and rusty tin, as building sites are closed off. */
const TIN = [['#40705c', '#4a7d68'], ['#8d9698', '#9ba3a4'], ['#46718c', '#527e98'], ['#7d8a80', '#8a968c']];
const PAINTS = [['#d8cba6', '#b9ab88'], ['#cfcbc0', '#aaa69c'], ['#d9bd84', '#b59a68']];
/** Three metres of fence along z: iron rails on a stone foot, a tin hoarding of a building site, or a painted wall. `paint` picks the colour. */
export const fence = sorts((kind: Fence, paint?: number) => `${kind} ${(paint ?? 0) % 12}`, (kind: Fence, paint: number = 0): Shape => {
  const s = new Shape();
  if (kind === 'hoarding') {
    const [a, b] = TIN[paint % TIN.length];
    // Trapezoid ribs of the sheet, and the rail that holds it.
    for (let i = 0; i < 12; i++) { const z = -1.5 + i * 0.25, line = [[0, 0], [0, 0.12], [0.035, 0.15], [0.035, 0.22], [0, 0.25]]; for (let k = 0; k < 4; k++) { const [x0, a0] = line[k], [x1, a1] = line[k + 1]; s.tint((i >> 1) % 2 ? a : b).face([x0, 0.35, z + a0], [x1, 0.35, z + a1], [x1, 2.25, z + a1], [x0, 2.25, z + a0]); } }
    s.tint('#6d7475').box(-0.03, 0.8, 0, 0.04, 0.05, 3).box(-0.03, 1.9, 0, 0.04, 0.05, 3);
    return s.tint('#a5a198').box(0, 0, 0, 0.14, 0.35, 3).tint('#6d7475').box(0.06, 0, -1.5, 0.07, 2.3, 0.07);
  }
  if (kind === 'wall') {
    const [wall, cope] = PAINTS[paint % PAINTS.length];
    // A damp foot under the paint, piers, and a capping.
    return s.tint('#8f8a7c').box(0, 0, 0, 0.2, 0.4, 3).tint(wall).box(0, 0.4, 0, 0.18, 1.5, 3).tint(cope).box(0, 1.9, 0, 0.3, 0.12, 3).box(0, 0, -1.5, 0.36, 2.15, 0.36);
  }
  s.tint('#c2b083').box(0, 0, 0, 0.26, 0.65, 3).tint('#cdbb8c').box(0, 0, -1.5, 0.42, 2.25, 0.42).box(0, 2.25, -1.5, 0.52, 0.12, 0.52).box(0, 2.37, -1.5, 0.3, 0.1, 0.3).box(0, 0.65, 0, 0.34, 0.06, 3).tint('#4c5653');
  for (const y of [0.85, 1.85]) s.box(0, y, 0, 0.05, 0.05, 3);
  // Square bars with a pointed tip.
  for (let z = -1.15; z < 1.3; z += 0.24) s.bar([0, 0.7, z], [0, 2.02, z], 0.018, 0.018, 4).bar([0, 2.02, z], [0, 2.14, z], 0.032, 0.002, 4);
  return s;
});
