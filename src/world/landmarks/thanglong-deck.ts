import type { MeshStandardMaterial } from 'three';
import { along, at, beam, crate, deckY, stretch, sweep, track } from './thanglong-kit';
import { type Kit, type Landmark3D, matt } from './kit';

/** What a driver sees on the upper deck of Cầu Thăng Long, and the girder spans at both ends of the steel truss. */
export const NAME = 'Cầu Thăng Long';
/** Ends of the bridge and of its truss: 15 spans of 112 m (published), placed where OpenStreetMap splits the ways. */
export const BRIDGE = [-9220, -5920] as const, TRUSS = [-8336, -6656] as const;
/** Lamps stand this far apart on both edges, and this far from the middle. */
export const LAMPS = { spacing: 35, d: 12.2, height: 8.8 };

export const CONCRETE = '#aaa699', SOFFIT = '#8f8d85';
const POLE = '#a9b0ad', HEAD = '#3fa866', RAIL = '#e4e6e2', YELLOW = '#e8b526';

let paint: MeshStandardMaterial | undefined;
/** Road paint: the shader of `matt` (so nothing new is compiled), drawn in front of the tar. */
const roadPaint = (): MeshStandardMaterial => {
  if (!paint) { paint = (matt() as MeshStandardMaterial).clone(); paint.polygonOffset = true; paint.polygonOffsetFactor = paint.polygonOffsetUnits = -8; }
  return paint;
};

/** A single-arm lamp with a green head, standing outside the parapet. */
function lamp(kit: Kit, s: number, side: number, banner: boolean): void {
  const y = deckY(s), p = (d: number, h: number) => at(s, side * d, y + h), { d, height } = LAMPS;
  beam(kit, p(d, -0.5), p(d, height), 0.2, matt(), POLE);
  beam(kit, p(d, height), p(d - 0.55, height + 0.7), 0.13, matt(), POLE);
  beam(kit, p(d - 0.55, height + 0.7), p(d - 1.7, height + 0.85), 0.13, matt(), POLE);
  beam(kit, p(d - 1.6, height + 0.82), p(d - 2.55, height + 0.76), 0.34, matt(), HEAD, true);
  // Banner plates, without the words that change with the season.
  if (banner) for (const [low, high, colour] of [[3.4, 5.3, side > 0 ? '#1f8f86' : '#c4443a'], [2.2, 3.2, '#e8eae6']] as const) kit.quad(p(d + 0.45, low), p(d - 0.45, low), p(d - 0.45, high), p(d + 0.45, high), matt(), colour);
}

/** Lamps, the metal rail on the parapets and the yellow lines beside the middle, from s0 to s1. */
export function furniture(kit: Kit, s0: number, s1: number): void {
  const step = LAMPS.spacing;
  for (let s = Math.ceil(s0 / step) * step; s < s1; s += step) for (const side of [1, -1]) lamp(kit, s, side, Math.round(s / step) % 2 === 0);
  for (const side of [1, -1]) {
    const d = side * 11.95, n = Math.ceil((s1 - s0) / 14);
    for (let i = 0; i < n; i++) { const a = s0 + (s1 - s0) * i / n, b = s0 + (s1 - s0) * (i + 1) / n; beam(kit, at(a, d, deckY(a) + 1.45), at(b, d, deckY(b) + 1.45), 0.1, matt(), RAIL); }
    for (let s = Math.ceil(s0 / 2) * 2; s < s1; s += 2) { const y = deckY(s); kit.quad(at(s - 0.04, d, y + 0.95), at(s + 0.04, d, y + 0.95), at(s + 0.04, d, y + 1.45), at(s - 0.04, d, y + 1.45), matt(), RAIL); }
    sweep(kit, s0, s1, [[side * 1.14, 0.02], [side * 1.36, 0.02]], deckY, roadPaint(), YELLOW);
  }
}

/** Approach spans: four concrete girders on pairs of rectangular columns, 33 m apart (published). */
export const APPROACH = 33;
/** Stations of the approach piers in [s0, s1), counted from the end of the truss. */
function approachPiers(s0: number, s1: number, from: number): number[] {
  const way = from === TRUSS[0] ? -1 : 1, out: number[] = [];
  for (let k = 1; k < 40; k++) { const s = from + way * k * APPROACH; if (s >= s0 && s < s1) out.push(s); }
  return out;
}
function approach(kit: Kit, s0: number, s1: number, from: number, near: boolean): void {
  const { fill, thickness } = track().data.deck;
  for (const s of approachPiers(s0, s1, from)) {
    const under = deckY(s) - thickness;
    if (deckY(s) < fill) continue;
    if (under > 1.4) for (const d of [-5, 5]) crate(kit, s - 1, s + 1, d - 1.6, d + 1.6, -1, under - 0.8, matt(), CONCRETE);
    crate(kit, s - 1.2, s + 1.2, -10.8, 10.8, Math.max(0, under - 0.8), under, matt(), CONCRETE);
  }
  // Girders only where the engine leaves the underside to us; where the bank ends, close the middle.
  const spans: [number, number][] = [];
  let high = deckY(s0) >= fill, run = s0;
  for (let s = s0 + 1; s <= s1; s++) if (deckY(s) >= fill !== high) {
    if (high) spans.push([run, s]);
    kit.quad(at(s, -11.5, -0.1), at(s, 11.5, -0.1), at(s, 11.5, deckY(s) - 0.35), at(s, -11.5, deckY(s) - 0.35), matt(), CONCRETE);
    run = s; high = !high;
  }
  if (high) spans.push([run, s1]);
  for (const [a, b] of spans) {
    if (!near) { for (const d of [-8.5, 8.5]) sweep(kit, a, b, [[d, -thickness], [d, -0.35]], deckY, matt(), CONCRETE, 66); continue; }
    sweep(kit, a, b, [[-11.1, -0.35], [11.1, -0.35]], deckY, matt(), SOFFIT);
    for (const d of [-8.2, -3, 3, 8.2]) sweep(kit, a, b, [[d - 0.3, -0.35], [d - 0.3, -thickness], [d + 0.3, -thickness], [d + 0.3, -0.35]], deckY, matt(), CONCRETE);
  }
}

/** One model per four spans, so that only what is near is drawn. */
export function approaches(): Landmark3D[] {
  const out: Landmark3D[] = [];
  for (const [from, to, anchor, side] of [[BRIDGE[0], TRUSS[0], TRUSS[0], 'bac'], [TRUSS[1], BRIDGE[1], TRUSS[1], 'nam']] as const) {
    const n = Math.round((to - from) / (4 * APPROACH));
    for (let i = 0; i < n; i++) {
      const a = from + (to - from) * i / n, b = from + (to - from) * (i + 1) / n;
      out.push(stretch(`thanglong-dan-${side}-${i}`, NAME, a, b, [along(a, b, 0, 12.6)], (kit, near) => { approach(kit, a, b, anchor, near); if (near) furniture(kit, a, b); }));
    }
  }
  return out;
}
