import { ownUnderside } from '../road-deck';
import { along, at, beam, crate, deckY, ground, roundPier, stretch, sweep } from './thanglong-kit';
import { type Kit, type Landmark3D, matt, metal, type Ring } from './kit';
import { approaches, CONCRETE, furniture, NAME, SOFFIT, TRUSS } from './thanglong-deck';

/**
 * Cầu Thăng Long: the upper deck is the road; below it hangs the grey-green Warren truss with verticals, carrying the
 * railway and the two lanes for motorbikes. No steel rises above the road. Two yellow towers stand at the south end.
 */
ownUnderside.add(NAME);

/** Span of the truss (published) and panels in it (guessed from photographs). */
export const SPAN = 112, PANELS = 8;
/** Below the road surface: centre of the top chord; then the depth between chords. Published depth is 14.1 m, shortened to fit a deck at 20 m. */
export const CHORD = { top: 2.2, depth: 12 };
/** Middle of the two truss planes, edge of the motorbike lanes (17 m published, widened with the road above). */
const PLANE = 7, EDGE = 10.6;
const STEEL = '#b7c0b2', DARK = '#848d83', RAILING = '#e7e9e4';

function span(kit: Kit, s0: number, last: boolean, near: boolean): void {
  const step = SPAN / PANELS, top = (s: number) => deckY(s) - CHORD.top, low = (s: number) => deckY(s) - CHORD.top - CHORD.depth;
  const point = (i: number) => s0 + i * step;
  for (const side of [1, -1]) {
    const d = side * PLANE, t = (s: number) => at(s, d, top(s)), b = (s: number) => at(s, d, low(s));
    if (!near) {
      // Far off each member is one flat face.
      const bar = (a: number[], c: number[], wide: number) => { const level = Math.abs(a[1] - c[1]) < 1, [ux, uy, uz] = level ? [0, wide, 0] : [0.55, 0, 0.55]; kit.quad(a, c, [c[0] + ux, c[1] + uy, c[2] + uz], [a[0] + ux, a[1] + uy, a[2] + uz], matt(), STEEL); };
      bar(t(s0), t(s0 + SPAN), 1.1); bar(b(s0), b(s0 + SPAN), 1.1);
      for (let i = 0; i < PANELS; i++) { bar(b(point(i)), t(point(i)), 1); bar(i % 2 ? t(point(i)) : b(point(i)), i % 2 ? b(point(i + 1)) : t(point(i + 1)), 1); }
      continue;
    }
    for (let i = 0; i < PANELS; i++) {
      beam(kit, t(point(i)), t(point(i + 1)), 0.95, matt(), STEEL); beam(kit, b(point(i)), b(point(i + 1)), 0.95, matt(), STEEL);
      beam(kit, i % 2 ? t(point(i)) : b(point(i)), i % 2 ? b(point(i + 1)) : t(point(i + 1)), 0.72, matt(), STEEL);
    }
    for (let i = 0; i < PANELS + (last ? 1 : 0); i++) beam(kit, b(point(i)), t(point(i)), 0.55, matt(), STEEL);
    // The lane for motorbikes outside the truss: slab, edge girder and white picket railing.
    sweep(kit, s0, s0 + SPAN, [[side * (PLANE + 0.4), 0.55], [side * EDGE, 0.55], [side * EDGE, -0.05], [side * (PLANE + 0.4), -0.05]], low, matt(), SOFFIT, step);
    for (let i = 0; i < PANELS; i++) beam(kit, at(point(i), side * EDGE, low(point(i)) + 1.75), at(point(i + 1), side * EDGE, low(point(i + 1)) + 1.75), 0.12, matt(), RAILING);
    for (let s = s0; s < s0 + SPAN; s += 1.4) kit.quad(at(s, side * EDGE, low(s) + 0.55), at(s + 0.16, side * EDGE, low(s) + 0.55), at(s + 0.16, side * EDGE, low(s) + 1.75), at(s, side * EDGE, low(s) + 1.75), matt(), RAILING);
  }
  if (!near) {
    sweep(kit, s0, s0 + SPAN, [[-EDGE, 0.55], [-EDGE, -0.05], [EDGE, -0.05], [EDGE, 0.55]], low, matt(), SOFFIT, SPAN);
    for (const d of [-EDGE, EDGE]) sweep(kit, s0, s0 + SPAN, [[d, 0.55], [d, 1.75]], low, matt(), '#c9cdc6', SPAN);
    for (const d of [-11.3, 11.3]) sweep(kit, s0, s0 + SPAN, [[d, -1.4], [d, -0.35]], deckY, matt(), STEEL, SPAN);
    return;
  }
  // Under the road: soffit, stringers, the edge girders on their brackets and a floor beam at every panel point.
  sweep(kit, s0, s0 + SPAN, [[-11.1, -0.35], [11.1, -0.35]], deckY, matt(), DARK);
  for (const d of [-9.4, -4.8, -2.3, 2.3, 4.8, 9.4]) sweep(kit, s0, s0 + SPAN, [[d - 0.18, -0.35], [d - 0.18, -1.15], [d + 0.18, -1.15], [d + 0.18, -0.35]], deckY, matt(), DARK);
  for (const d of [-11.3, 11.3]) sweep(kit, s0, s0 + SPAN, [[d, -1.45], [d, -0.35]], deckY, matt(), STEEL);
  for (let i = 0; i < PANELS; i++) {
    const s = point(i);
    beam(kit, at(s, -PLANE, top(s)), at(s, PLANE, top(s)), 0.7, matt(), DARK);
    beam(kit, at(s, -EDGE, low(s) - 0.2), at(s, EDGE, low(s) - 0.2), 0.6, matt(), DARK);
    for (const side of [1, -1]) {
      beam(kit, at(s, side * PLANE, top(s) - 1.5), at(s, side * 11.2, deckY(s) - 1.2), 0.45, matt(), STEEL);
      beam(kit, at(s, side * PLANE, low(s) - 1.4), at(s, side * EDGE, low(s) - 0.1), 0.36, matt(), STEEL);
    }
  }
  // The railway: its floor and the two tracks.
  sweep(kit, s0, s0 + SPAN, [[-PLANE + 0.6, 0.45], [PLANE - 0.6, 0.45]], low, matt(), '#57544e');
  for (const t of [-2.6, 2.6]) for (const r of [-0.72, 0.72]) sweep(kit, s0, s0 + SPAN, [[t + r - 0.06, 0.66], [t + r + 0.06, 0.66]], low, metal(), '#9a948a');
}

/** Massive concrete pier with round ends under a joint of the truss. */
function pier(kit: Kit, s: number, near: boolean): void {
  const seat = deckY(s) - CHORD.top - CHORD.depth - 0.5;
  roundPier(kit, s, 9.6, 5, -1.5, seat - 0.9, matt(), CONCRETE, near ? 8 : 1);
  crate(kit, s - 2.9, s + 2.9, -10.2, 10.2, seat - 0.9, seat - 0.35, matt(), '#b6b2a5');
  if (near) for (const side of [1, -1]) crate(kit, s - 0.7, s + 0.7, side * PLANE - 0.7, side * PLANE + 0.7, seat - 0.35, seat + 0.05, matt(), '#55574f');
}

/** The two towers at the south (Từ Liêm) end: ochre shafts, aerials and banners. */
export const PYLON = { s: TRUSS[1], inner: 12.35, outer: 16.85, height: 21 };
function pylons(kit: Kit, near: boolean): void {
  const { s, inner, outer, height } = PYLON, y = deckY(s), ochre = '#d6b25c', trim = '#e8cd85', mid = (inner + outer) / 2;
  for (const side of [1, -1]) {
    const [d0, d1] = side > 0 ? [inner, outer] : [-outer, -inner], c = side * mid;
    crate(kit, s - 2.3, s + 2.3, d0, d1, -1.5, y - 2.5, matt(), CONCRETE);
    crate(kit, s - 2.1, s + 2.1, d0 + 0.15, d1 - 0.15, y - 2.5, y + height, matt(), ochre, '#8f8a78');
    for (const h of [-1.4, 4.2, height - 3.6, height - 0.3]) crate(kit, s - 2.45, s + 2.45, d0 - 0.2, d1 + 0.2, y + h, y + h + 0.55, matt(), trim);
    // A banner on the face that meets the traffic of each way, clear of the trim.
    for (const way of [1, -1]) {
      const face = s - way * 2.5, board = side > 0 ? '#1b7f86' : '#1f63b8';
      kit.quad(at(face, c - 1.75, y + 0.6), at(face, c + 1.75, y + 0.6), at(face, c + 1.75, y + 13.6), at(face, c - 1.75, y + 13.6), matt(), board);
      // A white dove, as on the banners of the photograph.
      const q = (u: number, h: number) => at(face - way * 0.04, c + way * u, y + h);
      kit.tri(q(-1.4, 8.9), q(0.1, 7.6), q(-0.1, 9.2), matt(), '#f4f6f2').tri(q(-0.1, 9.2), q(1.4, 10.6), q(0.5, 8.2), matt(), '#f4f6f2').tri(q(-0.1, 9.2), q(0.5, 8.2), q(0.1, 7.6), matt(), '#f4f6f2');
      if (near && side > 0) {
        const n = ground(face - way, c), f = ground(face, c), nx = n[0] - f[0], nz = n[1] - f[1], l = Math.hypot(nx, nz);
        const spot = (h: number) => { const p = at(face - way * 0.09, c, y + h); return { x: p[0], y: p[1], z: p[2], nx: nx / l, nz: nz / l }; };
        kit.sign('HÀ NỘI', { back: board, front: '#ffffff' }, spot(12.3), 1.3); kit.sign('CITY FOR PEACE', { back: board, front: '#ffffff' }, spot(2.2), 0.62);
      }
    }
    // Gilt ornament on a corbel, towards the road.
    const bead = (h: number, r: number, colour: string) => { const ring: Ring = Array.from({ length: 8 }, (_, i) => ground(s + Math.cos(i * Math.PI / 4) * r, side * (inner - 0.55) + Math.sin(i * Math.PI / 4) * r)); kit.walls(ring, y + h, y + h + r * 1.3, matt(), colour).cap(ring, y + h + r * 1.3, matt(), colour).cap(ring, y + h, matt(), colour, true); };
    bead(7.4, 0.85, trim); bead(8.5, 0.6, '#c9a227'); bead(9.3, 0.3, '#c9a227');
    // Lattice mast on the roof with aerial panels and a dish.
    const top = y + height, foot = 1.7, head = 0.9, rise = 8.5, leg = (i: number, j: number, h: number) => { const r = foot + (head - foot) * h / rise; return at(s + i * r, c + j * r, top + h); };
    const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    for (const [i, j] of corners) beam(kit, leg(i, j, 0), leg(i, j, rise), 0.16, metal(), '#c4c8ca');
    if (near) for (let h = 0; h < rise; h += 2.1) corners.forEach(([i, j], k) => { const [m, n] = corners[(k + 1) % 4]; beam(kit, leg(i, j, h), leg(m, n, Math.min(rise, h + 2.1)), 0.07, metal(), '#c4c8ca'); beam(kit, leg(i, j, h), leg(m, n, h), 0.07, metal(), '#b0463c'); });
    beam(kit, at(s, c, top + rise), at(s, c, top + rise + (side > 0 ? 6.5 : 4)), 0.1, metal(), '#c4c8ca');
    for (const [i, j] of corners) { beam(kit, at(s + i * 1.6, c + j * 1.6, top + rise - 1.5), at(s + i * 1.6, c + j * 1.6, top + rise + 0.9), 0.32, matt(), '#e9eaea', true); if (near) beam(kit, leg(i, j, rise - 0.4), at(s + i * 1.6, c + j * 1.6, top + rise - 0.3), 0.07, metal(), '#9ba0a2'); }
    if (near) { const dish: number[][] = Array.from({ length: 10 }, (_, i) => at(s - 1.9, c + side * 1.2 + Math.cos(i * Math.PI / 5) * 0.85, top + 3.4 + Math.sin(i * Math.PI / 5) * 0.85)); for (let i = 1; i < 9; i++) kit.tri(dish[0], dish[i], dish[i + 1], matt(), '#f0f1f0'); }
  }
}

const spans = Math.round((TRUSS[1] - TRUSS[0]) / SPAN);
export const THANGLONG: Landmark3D[] = [
  ...Array.from({ length: spans }, (_, i) => {
    const a = TRUSS[0] + i * SPAN, b = a + SPAN, last = i === spans - 1;
    return stretch(`thanglong-nhip-${i}`, NAME, a, b, [along(a, b, 0, 12.3)], (kit, near) => { span(kit, a, last, near); pier(kit, a, near); if (last) pier(kit, b, near); if (near) furniture(kit, a, b); });
  }),
  ...approaches(),
  stretch('thanglong-thap', NAME, PYLON.s - 4, PYLON.s + 4, [along(PYLON.s - 4, PYLON.s + 4, 0, 17.2)], pylons),
];
