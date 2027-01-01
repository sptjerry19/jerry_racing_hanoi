import { glass, type Kit, type Landmark3D, matt, metal, type Ring, type Spot } from './kit';
import { ALONG, asphalt, car, flag, globeLamp, palm, paving, plot, pond, post, type Put, sd, strip, tile, tree, turf } from './middle-kit';
import { park, parkGrown } from './middle-ncc';

// Hanoi Museum (gmp, 2010): three storeys that step outwards over a small ground floor. The map's 58 m outline is only the lowest step;
// the widths and heights below are scaled from the architects' section and site plan (roof 109 m square, top 30.7 m as in OpenStreetMap).
const S = 2546, D = 173.6;
/** Half width, base and top of each storey, from the bottom. */
const STOREYS: [half: number, y0: number, y1: number][] = [[30.4, 7.4, 13.4], [38.8, 13.4, 19.4], [47.2, 19.4, 25.6]];
const PANEL = 8.6, CORE = 21.9, FLOOR = 2.4;
const square = (half: number): Ring => plot(S - half, S + half, D - half, D + half);
/** Point on side 0 to 3 (towards the road, south, west, north), `u` metres along it and `out` metres from the centre. */
const face = (side: number, u: number, out: number): Spot => { const [a, b] = [[-1, 0], [0, 1], [1, 0], [0, -1]][side], [p, q] = [[0, 1], [1, 0], [0, -1], [-1, 0]][side]; return sd(S + b * out + q * u, D + a * out + p * u); };

const panel = () => tile('museum panel', [512, 256], (c, w, h, box) => {
  // Light metal lattice in front of the glass, dark double fins between two panels.
  box('#b3b5b0', 0, 0, w, h);
  c.strokeStyle = '#efeee8'; c.lineWidth = 4;
  for (let i = -16; i < 34; i++) { c.beginPath(); c.moveTo(i * 16, 0); c.lineTo(i * 16 + h, h); c.moveTo(i * 16, h); c.lineTo(i * 16 + h, 0); c.stroke(); }
  for (let i = 1; i < 6; i++) box('#c9cac5', 38 + i * 73, 0, 3, h);
  box('#c4c5c0', 0, 0, w, 7); box('#b3b5b1', 0, h - 6, w, 6);
  for (const x of [0, w - 38]) { box('#64696c', x, 0, 38, h); box('#8d9294', x + (x ? 0 : 30), 0, 8, h); }
}, { roughness: 0.6, metalness: 0.2, glow: 0.12 });
const shade = () => tile('museum louvres', [128, 256], (_c, w, h, box) => {
  box('#464b4e', 0, 0, w, h); for (let i = 0; i < 9; i++) box('#969b9c', 0, i * 28 + 4, w, 12); box('#7f8485', 0, 0, 7, h); box('#8b9091', 0, 0, w, 10); box('#8b9091', 0, h - 10, w, 10);
}, { both: true, roughness: 0.5, metalness: 0.2 });

function museum(k: Kit, close: boolean): void {
  // Terraces of dark granite, then the glazed ground floor deep under the first step.
  [[48.5, 0, 0.8], [40, 0.8, 1.6], [31.5, 1.6, FLOOR]].forEach(([half, y0, y1]) => k.prism(square(half), y0, y1, matt(), '#74767a', matt(), '#8d8e8f'));
  k.walls(square(CORE), FLOOR, 7.4, glass(), '#3e4a52');
  for (const [half, y0, y1] of STOREYS) {
    const inner = half - 8.4, r = square(half), n = Math.round(half * 2 / PANEL);
    // Dark underside from this storey's wall back to the one below.
    if (close) for (let i = 0; i < 4; i++) { const [a, b, c, d] = [face(i, -half, half), face(i, half, half), face(i, inner, inner), face(i, -inner, inner)]; k.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y0, c[1]], [d[0], y0, d[1]], matt(), '#6b7072'); } else k.cap(r, y0, matt(), '#6b7072', true);
    for (let i = 0; i < 4; i++) { const p = (u: number, y: number) => { const [x, z] = face(i, u, half); return [x, y, z]; }; strip(k, [p(-half, y0), p(half, y0)], [p(-half, y1), p(half, y1)], panel(), n, 1); strip(k, [p(half, y0), p(-half, y0)], [p(half, y1), p(-half, y1)], panel(), n, 1); }
    k.cap(r, y1, matt(), '#a8aaa7');
    if (close) for (let i = 0; i < 4; i++) for (let j = 0; j <= n; j++) { const [x, z] = face(i, -half + j * half * 2 / n, half + 0.12); k.box(x, z, ALONG + (i % 2 ? Math.PI / 2 : 0), 0.35, 0.8, y0, y1, matt(), '#6c7174'); }
  }
  // Brim: three tilted rows of louvres all round, and the low roof with its field of skylights.
  for (const [r0, r1, y0, y1] of [[46.4, 49.1, 26.2, 26.5], [49.4, 52, 26.6, 26.9], [52.3, 54.5, 27, 27.4]]) for (let i = 0; i < 4; i++) for (const lift of close ? [0, 0.22] : [0]) {
    const p = (u: number, r: number, y: number) => { const [x, z] = face(i, u, r); return [x, y + lift, z]; };
    strip(k, [p(-r0, r0, y0), p(r0, r0, y0)], [p(-r1, r1, y1), p(r1, r1, y1)], shade(), 44, 1, lift ? '#ffffff' : '#cfd3d2');
  }
  if (close) for (let i = 0; i < 4; i++) for (let j = 0; j <= 12; j++) { const u = -47 + j * 94 / 12, [a, b] = [face(i, u - 0.15, 46), face(i, u + 0.15, 46)], w = u * 54 / 47, [c, d] = [face(i, w + 0.15, 54), face(i, w - 0.15, 54)]; k.quad([a[0], 26, a[1]], [b[0], 26, b[1]], [c[0], 27.1, c[1]], [d[0], 27.1, d[1]], matt(), '#b7bbb9'); }
  k.walls(square(46.2), 25.6, 27.9, matt(), '#c4c6c2').cap(square(46.2), 27.9, matt(), '#c9cac5');
  k.loft(square(36.8), 27.9, square(29.5), 30.7, matt(), '#d3d4cf').cap(square(29.5), 30.7, matt(), '#b9bbb7');
  if (!close) return;
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) k.box(...sd(S + i * 8.2, D + j * 8.2), ALONG, 5, 5, 30.7, 31.1, glass(), '#dfe8ea', glass(), '#dfe8ea');
  // Tall granite piers and the doors of the entrance on the road side and at the back.
  for (const side of [0, 2]) {
    for (const u of [-15.2, -8.6, 8.6, 15.2]) { const [x, z] = face(side, u, 29.6); k.box(x, z, ALONG, 2.4, 1.5, FLOOR, 13.2, matt(), '#55595c'); }
    for (const u of [-11.9, 0, 11.9]) { const w = u ? 4.8 : 15.4, [a, b] = [face(side, u - w / 2, 28.9), face(side, u + w / 2, 28.9)]; strip(k, [[a[0], 8.2, a[1]], [b[0], 8.2, b[1]]], [[a[0], 13.2, a[1]], [b[0], 13.2, b[1]]], panel(), u ? 1 : 2, 1); }
    const [x, z] = face(side, 0, 23); k.box(x, z, ALONG, 3, 12, FLOOR, 6.4, glass(), '#a9bcc4', matt(), '#c9ccc8');
    for (let i = 0; i < 5; i++) { const [p, q] = face(side, 0, 50.5 - i * 4.6); k.box(p, q, ALONG, 5, 26, 0, 0.45 + i * 0.48, matt(), '#a7a8a6'); }
  }
  // Clipped hedges on the terraces.
  for (let i = 0; i < 4; i++) for (const [u, w] of [[-30, 26], [30, 26]]) { const [x, z] = face(i, u, 44.5); k.box(x, z, ALONG, i % 2 ? w : 2.4, i % 2 ? 2.4 : w, 0.8, 1.7, matt(), '#55763f'); }
}

/** From the gate on Phạm Hùng to the steps: name stone, flags, hedges, the basin with its fountain and rows of royal palms. */
function grounds(k: Kit, close: boolean): void {
  park(k, close, 2412, 2747, 23);
  k.cap(plot(2478, 2614, 111, 236), 0.012, paving(), '#cfd0cc');
  k.cap(plot(2512, 2580, 38, 103), 0.022, paving(), '#d8d6cf');
  for (const [s0, s1, d0, d1] of [[2484, 2508, 38.5, 100], [2584, 2608, 38.5, 100]]) k.cap(plot(s0, s1, d0, d1), 0.022, asphalt());
  for (const [s0, s1] of [[2525.5, 2535.5], [2559.5, 2569.5]]) k.cap(plot(s0, s1, 46, 100), 0.034, turf());
  k.cap(plot(2538.9, 2556.2, 64.4, 81.3), 0.04, pond(), '#a8d0d8');
  if (!close) return;
  for (const r of [plot(2538, 2539, 63.4, 82.2), plot(2556, 2557, 63.4, 82.2), plot(2539, 2556, 63.4, 64.4), plot(2539, 2556, 81.2, 82.2)]) k.prism(r, 0, 0.55, matt(), '#5f6366', matt(), '#7b7f81');
  for (let i = 0; i < 9; i++) { const [x, z] = sd(2542.5 + i % 3 * 5, 68 + Math.floor(i / 3) * 4.8), h = i === 4 ? 6.5 : 4.2; post(k, x, z, 0, h, 0.32, 0.04, '#dfeaee', 5, matt()); }
  for (const s of [2527, 2534, 2561, 2568]) for (const [a, b] of [[47, 60], [64, 82], [86, 99]]) k.prism(plot(s - 0.7, s + 0.7, a, b), 0, 1, matt(), '#55763f');
  for (const s of [2512, 2580]) for (let i = 0; i < 4; i++) globeLamp(k, ...sd(s, 52 + i * 14));
  // Three flags and the grey name stone beside the gate.
  const [x, z] = sd(2523, 40.5), turn = ALONG;
  k.box(x, z, turn, 1.2, 9, 0, 0.5, matt(), '#4d5154').box(x, z, turn, 0.9, 8.4, 0.5, 3.3, matt(), '#5b6063');
  const e = sd(0, -1).map((v, i) => v - sd(0, 0)[i]);
  k.sign('BẢO TÀNG HÀ NỘI\nHANOI MUSEUM', { back: '#5b6063', front: '#d8d2bf' }, { x: x + e[0] * 0.45, y: 1.95, z: z + e[1] * 0.45, nx: e[0], nz: e[1] }, 2.1);
  const [f, g] = sd(1, 0).map((v, i) => v - sd(0, 0)[i]);
  for (let i = 0; i < 3; i++) flag(k, ...sd(2526 + i * 4.8, 44.5), 14, 4, f, g, i === 1);
  for (const s of [2536, 2559]) k.box(...sd(s, 38.5), turn, 1.2, 1.2, 0, 3.2, matt(), '#5b6063');
}
/** Royal palms, trees and parked cars of the museum, and the wood of the park round it. */
export function museumGrown(put: Put): void {
  parkGrown(put, 2412, 2747, 23);
  for (const s of [2522, 2531, 2564, 2573]) for (let i = 0; i < 8; i++) palm(put, ...sd(s, 48 + i * 6.8), 7.5 + (i * 5 + s) % 3 * 0.6, i + s);
  for (const u of [-52, -46, 46, 52]) for (let i = 0; i < 5; i++) palm(put, ...sd(S + u, 113 + i * 2.4 * 5), 7 + (i + Math.abs(u)) % 3 * 0.6, i + u);
  for (const s of [2489, 2503, 2589, 2603]) for (let i = 0; i < 15; i++) if ((i * 7 + s) % 5) car(put, ...sd(s, 45 + i * 3.6), ALONG, i * 3 + s);
  for (let i = 0; i < 9; i++) for (const s of [2482, 2510.5, 2582, 2610]) tree(put, ...sd(s, 46 + i * 6.6), 6.5, i * 11 + s);
}

/** Palace of planning exhibitions behind the museum: a glazed hall under a wide flat roof with rounded edges and a shallow disc. Shape from the air (2010); its height is estimated. */
function exhibition(k: Kit, close: boolean): void {
  const [s0, s1, d0, d1] = [2554.6, 2615.4, 313.6, 415.8], top = 17;
  k.cap(plot(2470, 2640, 262, 470), -0.004, paving(), '#cfcdc4');
  k.prism(plot(s0 + 1, s1 - 1, d0 + 1, d1 - 1), 0, 1.4, matt(), '#b9b5aa', matt(), '#c6c2b7');
  k.walls(plot(s0 + 7, s1 - 7, d0 + 7, d1 - 7), 1.4, 13.5, glass(), '#5f7a86');
  const n = close ? 7 : 3, arc = Array.from({ length: n + 1 }, (_, i) => { const a = i / n * Math.PI / 2; return [Math.sin(a) * 3.4, Math.cos(a) * 5]; });
  for (let i = 0; i < n; i++) { const r = ([, w]: number[]) => plot(s0 - 5 + 5 - w, s1 + 5 - 5 + w, d0 - w, d1 + w); k.loft(r(arc[i]), 13.6 + arc[i][0], r(arc[i + 1]), 13.6 + arc[i + 1][0], metal(), '#d5d9d8'); }
  k.cap(plot(s0 - 5, s1 + 5, d0 - 5, d1 + 5), 13.6, matt(), '#c5c8c4', true).cap(plot(s0, s1, d0, d1), top, matt(), '#cfd2cf');
  const disc = (r: number): Ring => Array.from({ length: 24 }, (_, i) => sd(2585 + Math.cos(i * Math.PI / 12) * r, 364.7 + Math.sin(i * Math.PI / 12) * r));
  k.walls(disc(15), top, top + 1.8, glass(), '#8fa3a8').loft(disc(17), top + 1.8, disc(15), top + 2.6, metal(), '#dcdfde').cap(disc(15), top + 2.6, matt(), '#d3d6d3');
  if (!close) return;
  for (let i = 0; i <= 10; i++) for (const s of [s0 + 2, s1 - 2]) post(k, ...sd(s, d0 + 2 + i * 9.8), 1.4, 13.6, 0.55, 0.55, '#d8dad6', 8, matt());
  for (let i = 1; i < 6; i++) for (const d of [d0 + 2, d1 - 2]) post(k, ...sd(s0 + 2 + i * 9.5, d), 1.4, 13.6, 0.55, 0.55, '#d8dad6', 8, matt());
  for (let i = 0; i < 24; i++) k.box(...sd(s0 + 6.8, d0 + 9 + i * 3.65), ALONG, 0.15, 0.3, 1.4, 13.5, metal(), '#c3cacc').box(...sd(s1 - 6.8, d0 + 9 + i * 3.65), ALONG, 0.15, 0.3, 1.4, 13.5, metal(), '#c3cacc');
  for (let i = 0; i < 12; i++) k.box(...sd(s0 + 9 + i * 3.9, d0 + 6.8), ALONG, 0.3, 0.15, 1.4, 13.5, metal(), '#c3cacc');
}

const [x, z] = sd(S, D), [u, v] = sd(2585, 365);
export const MUSEUM: Landmark3D[] = [
  { id: 'hanoi-museum', name: 'Bảo tàng Hà Nội', x, z, clear: [plot(2486, 2606, 100, 236)], near: k => museum(k, true), far: k => museum(k, false) },
  { id: 'museum-park', name: 'Khuôn viên Bảo tàng Hà Nội', x: sd(2570, 120)[0], z: sd(2570, 120)[1], clear: [plot(2650, 2686, 60, 95)], near: k => grounds(k, true), far: k => grounds(k, false) },
  { id: 'planning-palace', name: 'Cung Triển lãm Quy hoạch Quốc gia', x: u, z: v, clear: [plot(2550, 2620, 308, 420)], near: k => exhibition(k, true), far: k => exhibition(k, false) },
];
