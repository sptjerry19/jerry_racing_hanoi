import { type Kit, type Landmark3D, matt, middle, offset, type Ring, type Spot } from './kit';
import { TRACK } from './thanhtri-parts';
import { band, block, edges, podium, roofTop, type Skin } from './south-parts';

/** Directions seen from a building: the road for those on its left and right. */
export const toRoad = (ring: Ring, roadPoint: Spot): Spot => { const [x, z] = middle(ring), dx = roadPoint[0] - x, dz = roadPoint[1] - z, k = Math.hypot(dx, dz) || 1; return [dx / k, dz / k]; };
/** A place from its outlines: its middle is theirs, and `draw` gets `near`. */
export function place(id: string, name: string, clear: Ring[], draw: (kit: Kit, near: boolean) => void): Landmark3D {
  const [x, z] = middle(clear.map(middle));
  return { id, name, x, z, clear, near: kit => draw(kit, true), far: kit => draw(kit, false) };
}
export interface Shaft {
  ring: Ring; y1: number; skin: Skin; tint?: string;
  /** Height of the shop floors at the foot, and the colour of their stone. */
  base?: number; stone?: string;
  top?: string; parapet?: number; turn?: number;
}
/** Foot, shaft and roof of one block. */
export function shaft(kit: Kit, near: boolean, s: Shaft): void {
  const y0 = s.base ?? 0, tint = s.tint ?? '#fff', floors = Math.round((s.y1 - y0) / s.skin.floor), turn = s.turn ?? heading(s.ring);
  if (y0) { if (near) podium(kit, s.ring, y0, s.stone ?? '#c9c4ba', true); else kit.prism(s.ring, 0, y0, matt(), '#666d72'); }
  block(kit, { ring: s.ring, y0, y1: s.y1, skin: s.skin, tint, floor: (s.y1 - y0) / Math.max(1, floors) });
  if (near) roofTop(kit, s.ring, s.y1, s.top ?? tint, turn, s.parapet);
  else band(kit, s.ring, 0.3, s.y1, s.y1 + (s.parapet ?? 1.6), s.top ?? tint);
}
/** The way the longest wall of a ring runs, as a heading. */
export function heading(ring: Ring): number {
  const e = edges(ring).reduce((a, b) => b.size > a.size ? b : a);
  return Math.atan2(e.b[0] - e.a[0], e.b[1] - e.a[1]);
}
/** A tiled hip roof over a rectangle-like ring: eaves at `y`, ridge `rise` above. */
export function hipRoof(kit: Kit, ring: Ring, y: number, rise: number, colour = '#9c5037'): void {
  const eaves = offset(ring, 1.2), [x, z] = middle(ring), ridge: Ring = eaves.map(([a, b]) => [x + (a - x) * 0.45, z + (b - z) * 0.12]);
  kit.loft(eaves, y, ridge, y + rise, matt(), colour).cap(ridge, y + rise, matt(), colour);
}
/** A temple or village hall: low walls under tiled roofs inside its grounds. */
export function temple(kit: Kit, grounds: Ring, halls: number): void {
  const [x, z] = middle(grounds), size = Math.min(16, Math.sqrt(Math.abs(spread(grounds))) * 0.35);
  // Halls in a row along the road, their ridges across it, so that none reaches towards the lanes.
  const turn = TRACK.route.frame(TRACK.route.project(x, z).s).heading + Math.PI / 2;
  for (let i = 0; i < halls; i++) {
    const back = (i - (halls - 1) / 2) * size * 1.15, cx = x + Math.cos(turn) * back, cz = z - Math.sin(turn) * back;
    const ring: Ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const p = a * size * 0.4, q = b * size * 0.8; return [cx - Math.cos(turn) * p + Math.sin(turn) * q, cz + Math.sin(turn) * p + Math.cos(turn) * q]; });
    kit.walls(ring, 0, 4.2, matt(), '#d9b978'); hipRoof(kit, ring, 4.2, 3.4);
  }
}
const spread = (r: Ring): number => r.reduce((s, [x, z], i) => { const [p, q] = r[(i + 1) % r.length]; return s + x * q - p * z; }, 0) / 2;
