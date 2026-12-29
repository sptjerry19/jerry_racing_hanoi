import { Color } from 'three';
import { Shape } from './street-kit';

const once = <T>(make: () => T): (() => T) => { let made: T | undefined; return () => made ??= make(); };
const BLUE = '#2f6fb5', STEEL = '#a7adaf', DARK = '#26282a', CONCRETE = '#b3b0a7';
const wheel = (s: Shape, z: number, r: number, w: number, x = 0) => s.tint(DARK).bar([x - w / 2, r, z], [x + w / 2, r, z], r, r, 8, true);

/** Colours of parked motorbikes and cars, roughly as often as they are seen in press photographs of the road. */
export const BIKES = ['#a32020', '#1f2326', '#e9e9e6', '#7d8287', '#1f2326', '#31518a', '#c7c9c8', '#5b2d24'].map(c => new Color(c));
export const CARS = ['#eceeed', '#eceeed', '#1b1d20', '#b9bdc0', '#7d8286', '#9c1f24', '#eceeed', '#2b3a55', '#3f7f86'].map(c => new Color(c));

/** Scooter on its stand, front to +z, 1.85 m. White parts take the instance's colour. */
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
/** The scooter on the move with one or two people on it. Bright green is their clothes, dyed by the game; see tools/traffic-models.mjs. */
export const riders = (n: 1 | 2): Shape => {
  const s = new Shape().put(bike(), 0, 0, 0), CLOTH = '#00ff00', SKIN = '#b98a6a', TROUSERS = '#2c313a', HELMETS = ['#c8ccd0', '#8c2b2b'];
  for (let i = 0; i < n; i++) {
    const z = -0.2 - i * 0.36, up = 0.84 + i * 0.03;
    s.tint(CLOTH).bar([0, up, z], [0, up + 0.52, z + 0.07], 0.17, 0.2, 7, true).bar([-0.2, up + 0.47, z + 0.06], [0.2, up + 0.47, z + 0.06], 0.075, 0.075, 6, true);
    s.tint(SKIN).bar([0, up + 0.5, z + 0.07], [0, up + 0.72, z + 0.11], 0.06, 0.08, 6);
    // Helmet: a low drum with a rounded top, and its peak.
    s.tint(HELMETS[i]).bar([0, up + 0.66, z + 0.1], [0, up + 0.8, z + 0.09], 0.135, 0.13, 9, true).bar([0, up + 0.8, z + 0.09], [0, up + 0.87, z + 0.085], 0.13, 0.06, 9, true).tint('#2a2c2e').box(0, up + 0.7, z + 0.25, 0.2, 0.025, 0.12);
    for (const k of [-1, 1]) {
      const hand: [number, number, number] = i ? [k * 0.16, up + 0.2, z + 0.3] : [k * 0.29, 1.1, 0.36], elbow: [number, number, number] = [k * 0.29, up + 0.22, z + (i ? 0.08 : 0.24)];
      s.tint(CLOTH).bar([k * 0.21, up + 0.47, z + 0.06], elbow, 0.06, 0.05, 5).tint(SKIN).bar(elbow, hand, 0.042, 0.035, 5, true);
      const knee: [number, number, number] = [k * (i ? 0.25 : 0.17), up - 0.08, z + 0.42], foot: [number, number, number] = [k * (i ? 0.22 : 0.13), i ? 0.36 : 0.4, z + (i ? 0.24 : 0.38)];
      s.tint(TROUSERS).bar([k * 0.1, up + 0.03, z + 0.02], knee, 0.09, 0.075, 6, true).bar(knee, foot, 0.07, 0.05, 5).tint('#201d1b').box(foot[0], foot[1] - 0.07, foot[2] + 0.06, 0.09, 0.07, 0.24);
    }
  }
  // Lamps, which the parked ones do without.
  return s.tint('#d8dde0').box(0, 1.0, 0.505, 0.16, 0.09, 0.03).tint('#8f2020').box(0, 0.7, -0.875, 0.16, 0.08, 0.03);
};
/** Family car, front to +z, 4.3 m. */
export const car = once(() => {
  const s = new Shape();
  for (const z of [1.3, -1.3]) for (const x of [0.76, -0.76]) wheel(s, z, 0.32, 0.2, x);
  s.tint('#fff').slab([[-2.1, 0.32], [2.08, 0.3], [2.14, 0.62], [1.95, 0.8], [1.05, 0.94], [-2, 1], [-2.15, 0.72]], 1.74);
  s.tint('#39424a').slab([[1.05, 0.93], [0.28, 1.4], [-1.25, 1.44], [-1.95, 0.98]], 1.5); s.tint('#fff').slab([[0.28, 1.4], [0.2, 1.47], [-1.15, 1.5], [-1.25, 1.44]], 1.42);
  s.tint('#d8dde0').box(0.62, 0.6, 2.08, 0.34, 0.14, 0.08).box(-0.62, 0.6, 2.08, 0.34, 0.14, 0.08); s.tint('#8f2020').box(0.68, 0.72, -2.1, 0.26, 0.16, 0.08).box(-0.68, 0.72, -2.1, 0.26, 0.16, 0.08);
  return s;
});
/** A rounded car drawn from cross-sections: place along it, half width, sill, shoulder and roof. Between shoulder and roof is glass where the roof is high enough. */
interface Hull { sections: [z: number, half: number, sill: number, shoulder: number, roof: number][]; /** Half width of the roof over that of the body. */ narrow: number; wheels: [front: number, back: number, radius: number]; /** Posts between the windows. */ posts: number[]; lampY: [front: number, back: number] }
const HULLS: Record<'sedan' | 'suv' | 'van', Hull> = {
  sedan: { narrow: 0.76, wheels: [1.38, -1.32, 0.32], posts: [0.02, -1.0], lampY: [0.62, 0.74], sections: [[2.24, 0.62, 0.34, 0.6, 0.62], [2.14, 0.8, 0.24, 0.7, 0.72], [1.7, 0.88, 0.2, 0.8, 0.83], [0.95, 0.89, 0.19, 0.9, 0.95], [0.3, 0.89, 0.19, 0.93, 1.37], [-0.2, 0.89, 0.19, 0.94, 1.46], [-0.75, 0.89, 0.19, 0.95, 1.43], [-1.45, 0.88, 0.2, 0.97, 1.08], [-1.95, 0.85, 0.22, 0.98, 1.02], [-2.2, 0.76, 0.32, 0.86, 0.9]] },
  suv: { narrow: 0.82, wheels: [1.36, -1.34, 0.36], posts: [0.1, -0.95], lampY: [0.8, 0.95], sections: [[2.2, 0.7, 0.42, 0.8, 0.83], [2.1, 0.88, 0.3, 0.92, 0.95], [1.6, 0.93, 0.27, 1.02, 1.06], [1.0, 0.94, 0.26, 1.08, 1.14], [0.45, 0.94, 0.26, 1.1, 1.6], [-0.1, 0.94, 0.26, 1.11, 1.71], [-1.5, 0.93, 0.27, 1.13, 1.68], [-1.95, 0.91, 0.28, 1.13, 1.45], [-2.16, 0.86, 0.36, 1.08, 1.12]] },
  van: { narrow: 0.86, wheels: [1.75, -1.6, 0.35], posts: [0.95, 0, -0.95, -1.9], lampY: [0.85, 1.0], sections: [[2.78, 0.76, 0.42, 0.95, 0.98], [2.66, 0.94, 0.3, 1.08, 1.12], [2.15, 0.99, 0.26, 1.22, 1.32], [1.5, 1.0, 0.25, 1.24, 2.1], [0.9, 1.0, 0.25, 1.24, 2.3], [-2.5, 1.0, 0.25, 1.24, 2.32], [-2.76, 0.97, 0.3, 1.24, 2.18], [-2.82, 0.94, 0.36, 1.2, 1.26]] },
};
export type CityCar = keyof typeof HULLS;
/** Cars of the moving traffic, front to +z; written to public/traffic by tools/traffic-models.mjs. */
export const cityCar = (kind: CityCar): Shape => {
  const s = new Shape(), { sections, narrow, wheels: [zf, zr, r], posts, lampY } = HULLS[kind], n = sections.length;
  type P = [number, number, number];
  // Half a cross-section from the middle of the floor up to the middle of the roof.
  const ring = ([z, w, a, b, c]: Hull['sections'][number]): P[] => { const top = c - b > 0.2 ? w * narrow : w * 0.9, bow = Math.min(0.06, (c - b) * 0.5); return [[0, a, z], [w * 0.86, a, z], [w * 0.99, a + (b - a) * 0.35, z], [w, a + (b - a) * 0.75, z], [w * 0.95, b, z], [top, c - bow, z], [top * 0.6, c, z], [0, c + bow * 0.2, z]]; };
  const grid = sections.map(ring), m = grid[0].length, normals = grid.map((g, i) => g.map((_, j) => {
    const a = grid[Math.max(0, i - 1)][j], b = grid[Math.min(n - 1, i + 1)][j], c = g[Math.max(0, j - 1)], d = g[Math.min(m - 1, j + 1)], u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
    const x = u[1] * v[2] - u[2] * v[1], y = u[2] * v[0] - u[0] * v[2], z = u[0] * v[1] - u[1] * v[0], size = Math.hypot(x, y, z) || 1;
    return [-x / size, -y / size, -z / size] as P;
  }));
  const quad = (i: number, j: number, k: number, colour: string) => {
    s.tint(colour);
    const at = (p: number, q: number) => { const [x, y, z] = grid[p][q], [a, b, c] = normals[p][q]; s.corner(x * k, y, z, a * k, b, c); }, round = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]];
    for (const [p, q] of k > 0 ? round : [...round].reverse()) at(p, q);
  };
  for (let i = 0; i + 1 < n; i++) {
    const high = (q: number) => sections[q][4] - sections[q][3] > 0.2, cabin = high(i) || high(i + 1), slope = high(i) !== high(i + 1);
    for (const k of [1, -1]) for (let j = 0; j + 1 < m; j++) quad(i, j, k, j === 0 ? DARK : j === 1 ? '#3a3d40' : cabin && (j === 4 || (slope && j > 4)) ? '#161b20' : '#fff');
  }
  // Nose and tail are flat.
  for (const [g, dir] of [[grid[0], 1], [grid[n - 1], -1]] as const) for (let j = 1; j + 1 < m; j++) {
    s.tint(j < 2 ? '#26282a' : '#fff');
    const [[a, b, z], [c, d]] = [g[j], g[j + 1]], corners = [[-a, b], [a, b], [c, d], [-a, b], [c, d], [-c, d]]; for (const [x, y] of dir > 0 ? corners : corners.reverse()) s.corner(x, y, z, 0, 0, dir);
  }
  s.tint('#1d2124').box(0, sections[0][3] - 0.07, sections[0][0], sections[0][1] * 1.1, 0.12, 0.03);
  const wide = (z: number) => { let i = 0; while (i + 2 < n && sections[i + 1][0] > z) i++; const [p, q] = [sections[i], sections[i + 1]], t = (p[0] - z) / (p[0] - q[0]); return p.map((v, k) => v + (q[k] - v) * t) as Hull['sections'][number]; };
  for (const z of posts) for (const k of [1, -1]) { const [, w, , b, c] = wide(z); s.tint('#1d2124').bar([k * w * 0.955, b, z], [k * (w * narrow + 0.012), c - 0.06, z - 0.03], 0.035, 0.035, 4); }
  for (const z of [zf, zr]) for (const k of [1, -1]) { const [, w] = wide(z); s.tint(DARK).bar([k * (w - 0.3), r, z], [k * (w + 0.004), r, z], r * 1.17, r * 1.17, 14, true); wheel(s, z, r, 0.2, k * (w - 0.08)); s.tint(STEEL).bar([k * (w - 0.04), r, z], [k * (w + 0.026), r, z], r * 0.64, r * 0.58, 9, true); }
  const [front, back] = [sections[1], sections[n - 2]];
  for (const k of [1, -1]) {
    s.tint('#d8dde0').box(k * front[1] * 0.76, lampY[0], sections[0][0] - 0.05, front[1] * 0.38, 0.13, 0.1); s.tint('#8f2020').box(k * back[1] * 0.78, lampY[1] - (kind === 'sedan' ? 0.02 : 0.05), sections[n - 1][0] + 0.03, back[1] * 0.3, kind === 'sedan' ? 0.13 : 0.26, 0.09);
    const [, w, , b] = wide(zf - 0.75); s.tint('#fff').box(k * (w + 0.09), b + 0.02, zf - 0.75, 0.2, 0.13, 0.09);
  }
  s.tint('#e9e9e4').box(0, sections[0][2] + 0.1, sections[0][0] - 0.005, 0.46, 0.11, 0.03).box(0, sections[n - 1][2] + 0.18, sections[n - 1][0] - 0.005, 0.46, 0.11, 0.03);
  return s;
};
/** Low plastic table with stools round it, as at every "trà đá" of the city. */
export const stools = once(() => {
  const s = new Shape(), stool = (x: number, z: number, c: string) => { s.tint(c).box(x, 0.2, z, 0.27, 0.05, 0.27); for (const a of [-0.1, 0.1]) s.box(x + a, 0, z, 0.05, 0.2, 0.25); };
  s.tint(BLUE).box(0, 0.4, 0, 0.6, 0.05, 0.45); for (const x of [-0.24, 0.24]) s.box(x, 0, 0, 0.05, 0.4, 0.38);
  s.tint('#d9c08a').box(0.1, 0.45, 0.05, 0.1, 0.13, 0.1).box(-0.12, 0.45, -0.05, 0.1, 0.13, 0.1);
  stool(0.62, 0.1, BLUE); stool(-0.6, 0.2, BLUE); stool(0.1, 0.62, '#b8322c'); stool(-0.2, -0.58, BLUE); stool(0.5, -0.5, BLUE);
  return s;
});
/** Tea stall: tarpaulin on poles over a counter with jars. */
export const stall = (cloth: string): Shape => {
  const s = new Shape().tint(STEEL);
  for (const x of [-1.4, 1.4]) for (const z of [-1, 1]) s.bar([x, 0, z], [x, z > 0 ? 2.1 : 2.4, z], 0.025, 0.025, 4);
  s.tint(cloth).face([-1.7, 2.02, 1.35], [1.7, 2.02, 1.35], [1.7, 2.45, -1.2], [-1.7, 2.45, -1.2]).face([-1.7, 1.75, 1.36], [1.7, 1.75, 1.36], [1.7, 2.02, 1.35], [-1.7, 2.02, 1.35]);
  s.tint('#8a5a3c').box(0, 0, -0.3, 1.7, 0.75, 0.6); for (const [x, c] of [[-0.6, '#c9563f'], [-0.35, '#d9b25a'], [-0.1, '#e8e4d8'], [0.2, '#6f8f5a'], [0.5, '#c9563f']] as const) s.tint(c).box(x, 0.75, -0.3, 0.16, 0.24, 0.16);
  return s;
};
/** Canvas or tin awning over a shop front, `w` wide, coming out along +z from the wall at z 0. */
export const awning = (w: number, cloth: string, stripe: string): Shape => {
  const s = new Shape(), n = Math.max(2, Math.round(w / 0.6)), step = w / n;
  for (let i = 0; i < n; i++) {
    const a = -w / 2 + i * step, b = a + step;
    s.tint(i % 2 ? cloth : stripe).face([a, 2.62, 1.05], [b, 2.62, 1.05], [b, 3, 0.2], [a, 3, 0.2]).face([a, 2.45, 1.06], [b, 2.45, 1.06], [b, 2.62, 1.05], [a, 2.62, 1.05]);
  }
  return s;
};
/** Big cream sunshade of a pavement stall. */
export const sunshade = once(() => {
  const s = new Shape().tint(STEEL).bar([0, 0, 0], [0, 2.5, 0], 0.03, 0.03, 4).tint('#e5dcc2');
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, b = (i + 1) / 8 * Math.PI * 2, m = (a + b) / 2; for (const [r, y, t] of [[0, 2.6, a], [1.5, 2.05, b], [1.5, 2.05, a]]) s.corner(Math.cos(t) * r, y, Math.sin(t) * r, Math.cos(m) * 0.35, 0.9, Math.sin(m) * 0.35); }
  return s;
});
export const bin = once(() => new Shape().tint('#2f7d53').box(0, 0.12, 0, 0.55, 0.75, 0.6, 0.06).tint('#276846').box(0, 0.87, 0.06, 0.6, 0.08, 0.66).tint(DARK).box(0, 0, -0.2, 0.6, 0.16, 0.16));
/** Red bricks round the foot of a pavement tree. */
export const treePit = once(() => {
  const s = new Shape().tint('#a9593f');
  for (const k of [-1, 1]) s.box(k * 0.62, 0, 0, 0.14, 0.13, 1.38).box(0, 0, k * 0.62, 1.1, 0.13, 0.14);
  return s.tint('#7d6a52').face([-0.56, 0.06, 0.56], [0.56, 0.06, 0.56], [0.56, 0.06, -0.56], [-0.56, 0.06, -0.56]);
});
/** Concrete pole of the low-voltage net: arms, insulators, a meter box. `loaded`: with a transformer. */
export const pole = (loaded: boolean): Shape => {
  const s = new Shape().tint(CONCRETE).bar([0, 0, 0], [0, 8.6, 0], 0.17, 0.1, 6).tint('#7d8285').box(0, 7.7, 0, 1.5, 0.09, 0.09).box(0, 6.9, 0, 1, 0.08, 0.08);
  for (const x of [-0.65, 0, 0.65]) s.tint('#6b4a3a').box(x, 7.79, 0, 0.09, 0.16, 0.09);
  s.tint('#9aa0a0').box(0.22, 2.3, 0, 0.3, 0.55, 0.4).box(-0.22, 2.9, 0.05, 0.26, 0.4, 0.36);
  if (loaded) s.tint('#8b9594').box(0.65, 5, 0, 0.85, 1.1, 0.8).tint('#7d8285').box(0.4, 4.85, 0, 1.5, 0.12, 0.9);
  return s;
};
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
/** Bus shelter open to -x: roof on three posts, back wall of glass, bench. 5 m along z. */
export const shelter = once(() => {
  const s = new Shape().tint('#58666f');
  for (const z of [-2.2, 0, 2.2]) s.bar([0.55, 0, z], [0.55, 2.5, z], 0.05, 0.05, 5);
  s.tint('#2c6a9e').box(0.1, 2.5, 0, 1.7, 0.12, 5).tint('#b9ccd2').box(0.6, 0.5, -1.1, 0.04, 1.7, 2.1).tint('#d9d4c6').box(0.6, 0.4, 1.1, 0.1, 1.8, 1.9);
  return s.tint(STEEL).box(0.3, 0.42, 0, 0.35, 0.06, 3.6).box(0.3, 0, -1.5, 0.08, 0.42, 0.08).box(0.3, 0, 1.5, 0.08, 0.42, 0.08);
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
export const fence = (kind: Fence, paint = 0): Shape => {
  const s = new Shape();
  if (kind === 'hoarding') {
    const [a, b] = TIN[paint % TIN.length];
    for (let i = 0; i < 6; i++) { const z = -1.5 + i * 0.5; s.tint(i % 2 ? a : b).face([0, 0.35, z], [0, 0.35, z + 0.5], [0, 2.25, z + 0.5], [0, 2.25, z]); }
    return s.tint('#a5a198').box(0, 0, 0, 0.14, 0.35, 3).tint('#6d7475').box(0.06, 0, -1.5, 0.07, 2.3, 0.07);
  }
  if (kind === 'wall') {
    const [wall, cope] = PAINTS[paint % PAINTS.length];
    // A damp foot under the paint, piers, and a capping.
    return s.tint('#8f8a7c').box(0, 0, 0, 0.2, 0.4, 3).tint(wall).box(0, 0.4, 0, 0.18, 1.5, 3).tint(cope).box(0, 1.9, 0, 0.3, 0.12, 3).box(0, 0, -1.5, 0.36, 2.15, 0.36);
  }
  s.tint('#c2b083').box(0, 0, 0, 0.26, 0.65, 3).tint('#cdbb8c').box(0, 0, -1.5, 0.42, 2.25, 0.42).box(0, 2.25, -1.5, 0.52, 0.12, 0.52).tint('#4c5653');
  for (const y of [0.85, 1.85]) s.box(0, y, 0, 0.05, 0.05, 3);
  for (let z = -1.15; z < 1.3; z += 0.28) s.face([0, 0.65, z], [0, 0.65, z + 0.05], [0, 2.1, z + 0.05], [0, 2.1, z]);
  return s;
};
