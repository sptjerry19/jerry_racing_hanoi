import type { Material } from 'three';
import { facade, lay, parapet, reach, type Place, side } from './north-kit';
import { circle, type Kit, matt, offset, type Ring, scaled } from './kit';

// Facades shared by many buildings: drawn on white, so the colour given to the wall becomes the colour of the building.
/** Single windows in a plain wall. */
export const punched = (): Material => facade('n-punched', { floor: 3.4, bay: 2.6, wall: '#fff', glass: '#51616b' }, (box, { pane }) => {
  box(0.2, 0.2, 0.8, 0.8, '#f4f4f0'); box(0.24, 0.24, 0.48, 0.76, pane()); box(0.52, 0.24, 0.76, 0.76, pane()); box(0.17, 0.14, 0.83, 0.2, '#d8d8d4'); box(0, 0, 1, 0.03, '#e6e6e2');
});
/** A band of glass on every storey. */
export const ribbon = (): Material => facade('n-ribbon', { floor: 3.7, bay: 1.7, bays: 8, wall: '#fff', glass: '#66808f', shine: 0.3 }, (box, { pane }) => {
  box(0, 0.32, 1, 0.74, pane()); box(0, 0.32, 0.06, 0.74, '#b9c0c3'); box(0, 0.72, 1, 0.75, '#a6adb0'); box(0, 0, 0.02, 0.28, '#dcdedd'); box(0, 0.02, 1, 0.04, '#d6d8d6');
});
/** Glass from floor to ceiling, tinted by the wall colour. */
export const curtain = (): Material => facade('n-curtain', { floor: 3.8, bay: 1.5, bays: 10, wall: '#c4ced2', glass: '#b9c8cf', shine: 0.85 }, (box, { pane, random }) => {
  box(0, 0.26, 1, 0.96, pane(random() < 0.12 ? 0.2 : 0.08)); box(0, 0, 1, 0.24, '#9fb0b8'); box(0, 0.24, 1, 0.27, '#e2e9ec'); box(0, 0, 0.08, 1, '#e4eaec');
});
/** Flats: a window, then a balcony in shade behind its rail. */
export const flats = (): Material => facade('n-flats', { floor: 3.3, bay: 7.2, bays: 3, wall: '#fff', glass: '#4a5a64' }, (box, { pane, random }) => {
  box(0, 0, 1, 0.05, '#dfe0dc'); box(0.05, 0.24, 0.17, 0.8, pane()); box(0.2, 0.24, 0.32, 0.8, pane()); box(0.05, 0.18, 0.32, 0.22, '#d2d3cf');
  box(0.4, 0.06, 0.94, 0.94, '#5a5f61'); box(0.44, 0.1, 0.6, 0.8, pane()); box(0.66, 0.1, 0.9, 0.8, pane()); box(0.4, 0.06, 0.94, 0.34, random() < 0.5 ? '#c4c8c8' : '#aeb5b7'); box(0.4, 0.33, 0.94, 0.36, '#e9eae8'); box(0.62, 0.06, 0.64, 0.94, '#d9dad6');
});

/** Open concrete frame: thin slabs, round columns standing just inside their edge, nothing in between. */
export function frameOpen(kit: Kit, ring: Ring, y0: number, y1: number, storey: number, step: number, sidesEach: number): void {
  const slab = '#a29c92';
  for (let y = y0 + storey; y <= y1 + 0.1; y += storey) kit.walls(ring, y - 0.45, y, matt(), slab).cap(ring, y, matt(), slab).cap(ring, y - 0.45, matt(), '#7f7a72', true);
  for (const [a, b] of sides(offset(ring, -1.2))) {
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let i = 0; i < n; i++) kit.walls(circle(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, 0.65, sidesEach), y0, y1, matt(), '#bfbab1');
  }
}

/** A plain block with a low wall round its roof and a machine room on it. */
export function block(kit: Kit, ring: Ring, y0: number, y1: number, skin: Material, colour: string, rim = colour): void {
  kit.prism(ring, y0, y1, skin, colour, matt(), '#a5a7a2'); parapet(kit, ring, y1, y1 + 1.2, matt(), rim);
}
export const machines = (kit: Kit, ring: Ring, y: number, up: number, colour = '#c9cac6', share = 0.45): void => { kit.prism(scaled(ring, share), y, y + up, matt(), colour, matt(), '#8f918d'); };
/** Flats: `skin` on the long walls, a plainer one on the short ends. */
export function dwelling(kit: Kit, ring: Ring, y0: number, y1: number, long: string, short: string, longer = 14): void {
  sides(ring).forEach(l => kit.walls(l, y0, y1, reach(l) > longer ? flats() : punched(), reach(l) > longer ? long : short, true));
  kit.cap(ring, y1, matt(), '#a5a7a2'); parapet(kit, ring, y1, y1 + 1.4, matt(), short);
}
/** Every wall of a ring as an open line facing outwards. */
export const sides = (ring: Ring): Ring[] => { const r = [...ring]; if (r.reduce((sum, [x, z], i) => { const [p, q] = r[(i + 1) % r.length]; return sum + x * q - p * z; }, 0) < 0) r.reverse(); return r.map((a, i) => [a, r[(i + 1) % r.length]]); };
/** Upright strips at equal steps along a wall. */
export function strips(kit: Kit, line: Ring, step: number, width: number, y0: number, y1: number, out: number, colour: string, skin = matt()): void {
  const l = reach(line), n = Math.max(1, Math.round(l / step));
  for (let i = 0; i <= n; i++) { const m = Math.min(l - width, Math.max(0, l * i / n - width / 2)); lay(kit, line, m, m + width, y0, y1, out, skin, colour, true); }
}
/** Posts and beams standing open on a roof. */
export function openFrame(kit: Kit, ring: Ring, y0: number, y1: number, step: number, colour: string, thick = 0.8): void {
  for (const l of sides(ring)) {
    const inner = [...l].reverse() as Ring;
    strips(kit, l, step, thick, y0, y1, 0.05, colour); for (const m of [l, inner]) kit.walls(m, y1 - thick, y1, matt(), colour, true);
  }
  kit.loft(ring, y1, offset(ring, -thick), y1, matt(), colour);
}
/** Half-round gable over a bay: `r` its radius, `deep` how far it runs back. */
export function arch(kit: Kit, at: Place, r: number, deep: number, colour: string, dark: string): void {
  const n = 10, tx = at.nz, tz = -at.nx, p = (a: number, k: number, back: number): [number, number, number] => [at.x + tx * Math.cos(a) * r * k - at.nx * back, at.y + Math.sin(a) * r * k, at.z + tz * Math.cos(a) * r * k - at.nz * back];
  for (let i = 0; i < n; i++) {
    const a = Math.PI * i / n, b = Math.PI * (i + 1) / n;
    kit.quad(p(a, 1, 0), p(b, 1, 0), p(b, 0.72, 0), p(a, 0.72, 0), matt(), colour).quad(p(a, 1, deep), p(b, 1, deep), p(b, 1, 0), p(a, 1, 0), matt(), colour).tri(p(a, 0.72, 0.4), p(b, 0.72, 0.4), [at.x - at.nx * 0.4, at.y, at.z - at.nz * 0.4], matt(), dark);
  }
}
/** The wall that looks at the road, for a building on the right of the way south and for one on the left. */
export const frontRight = (r: Ring): Ring => side(r, 0.8, -0.6), frontLeft = (r: Ring): Ring => side(r, -0.8, 0.6);
