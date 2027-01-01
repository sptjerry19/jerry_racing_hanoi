import { type Kit, type Landmark3D, matt, middle, offset, type Ring, type Spot } from './kit';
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
  // The ridge follows the longest wall, whichever way that runs.
  const eaves = offset(ring, 1.2), [x, z] = middle(ring), h = heading(ring), u = Math.sin(h), v = Math.cos(h);
  const ridge: Ring = eaves.map(([a, b]) => { const along = ((a - x) * u + (b - z) * v) * 0.45, across = ((a - x) * v - (b - z) * u) * 0.12; return [x + along * u + across * v, z + along * v - across * u]; });
  kit.loft(eaves, y, ridge, y + rise, matt(), colour).cap(ridge, y + rise, matt(), colour);
}
