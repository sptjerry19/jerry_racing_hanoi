import { ownUnderside } from '../road-deck';
import { at, deckY, ground, stretch, sweep, track } from './thanglong-kit';
import { type Kit, type Landmark3D, matt, type Ring } from './kit';

/**
 * Under the elevated road of Phạm Văn Đồng (opened 2020): Super-T girders on one line of polygonal columns with a
 * wide flat T cap, unlike the flared piers of the southern viaduct.
 */
export const NAME = 'Đường trên cao Phạm Văn Đồng';
ownUnderside.add(NAME);
export const VIADUCT = [-5750, -1165] as const;
/** Metres. `column` is half across and half along: the collision posts of the track block |d| <= 1.75, 1.25 along. */
export const PIER = { column: [1.7, 1.2], corner: 0.55, cap: 10.8, capDeep: 1.1, haunch: 1.2, capThick: 1.1 };
/** Ten girders under the 24 m deck. */
export const GIRDERS = [-10.2, -7.93, -5.67, -3.4, -1.13, 1.13, 3.4, 5.67, 7.93, 10.2];
const CONCRETE = '#c3c0b6', SHADE = '#a8a59c', GIRDER = '#b4b1a8', SLAB = 0.35, CHUNKS = 11;

/** Eight corners of the column at station s. */
function column(s: number): Ring {
  const [w, t] = PIER.column, c = PIER.corner;
  return ([[t, w - c], [t - c, w], [c - t, w], [-t, w - c], [-t, c - w], [c - t, -w], [t - c, -w], [t, c - w]] as const).map(([ds, d]) => ground(s + ds, d));
}
/** A face across the road at station s, through [d, y] corners. */
const face = (kit: Kit, s: number, a: number[], b: number[], c: number[], d: number[], colour: string) => kit.quad(at(s, a[0], a[1]), at(s, b[0], b[1]), at(s, c[0], c[1]), at(s, d[0], d[1]), matt(), colour);

function pier(kit: Kit, s: number, near: boolean): void {
  const { cap, capDeep, haunch, capThick } = PIER, [w] = PIER.column;
  const top = deckY(s) - track().data.deck.thickness, soffit = Math.max(0, top - capDeep), neck = Math.max(0, soffit - haunch), tip = Math.max(0, top - 0.65);
  kit.walls(column(s), 0, neck, matt(), CONCRETE);
  // The head: two broad faces that spread from the column into the flat cap, and the sloped undersides of its arms.
  for (const e of [-capThick, capThick]) {
    face(kit, s + e, [-w, neck], [w, neck], [w + 1.3, soffit], [-w - 1.3, soffit], CONCRETE);
    face(kit, s + e, [-cap, tip], [cap, tip], [cap, top], [-cap, top], CONCRETE);
    face(kit, s + e, [-w - 1.3, soffit], [w + 1.3, soffit], [cap, tip], [-cap, tip], CONCRETE);
  }
  if (!near) return;
  for (const side of [-1, 1]) {
    const edge = [[w, neck], [w + 1.3, soffit], [cap, tip], [cap, top]];
    for (let i = 0; i + 1 < edge.length; i++) {
      const [d0, y0] = edge[i], [d1, y1] = edge[i + 1];
      kit.quad(at(s - capThick, side * d0, y0), at(s + capThick, side * d0, y0), at(s + capThick, side * d1, y1), at(s - capThick, side * d1, y1), matt(), SHADE);
    }
  }
  kit.cap([ground(s - capThick, -cap), ground(s - capThick, cap), ground(s + capThick, cap), ground(s + capThick, -cap)], top, matt(), CONCRETE);
}

/** Girders, soffit and piers from s0 to s1, where the road stands clear of the ground. */
function underside(kit: Kit, s0: number, s1: number, near: boolean): void {
  const { thickness, halfWidth, rail } = track().data.deck, out = halfWidth + rail - 0.9, step = near ? 14 : 45;
  for (const [from, to] of track().raised) {
    const a = Math.max(from, s0), b = Math.min(to, s1);
    if (b <= a) continue;
    sweep(kit, a, b, [[out, -SLAB], [-out, -SLAB]], deckY, matt(), SHADE, step);
    for (const d of near ? GIRDERS : [-10.2, 10.2]) sweep(kit, a, b, [[d + 0.6, -SLAB], [d + 0.4, -thickness], [d - 0.4, -thickness], [d - 0.6, -SLAB]], deckY, matt(), GIRDER, step);
    // The bank begins where the girders end.
    for (const s of [from, to]) if (s > VIADUCT[0] && s < VIADUCT[1] && s >= s0 && s < s1) face(kit, s, [-halfWidth - rail, -0.1], [halfWidth + rail, -0.1], [halfWidth + rail, deckY(s) - SLAB], [-halfWidth - rail, deckY(s) - SLAB], CONCRETE);
  }
  for (const s of track().piers) if (s >= s0 && s < s1) pier(kit, s, near);
}

export const PHAMVANDONG_VIADUCT: Landmark3D[] = Array.from({ length: CHUNKS }, (_, i) => {
  const length = (VIADUCT[1] - VIADUCT[0]) / CHUNKS, a = VIADUCT[0] + i * length, b = a + length;
  return stretch(`pvd-cau-${i}`, NAME, a, b, [], (kit, near) => underside(kit, a, b, near));
});
