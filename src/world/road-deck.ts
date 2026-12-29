import { CylinderGeometry, type Object3D } from 'three';
import setup from '../config/junctions.json';
import { clamp } from '../core/math';
import type { Ramp, Track } from '../track/Track';
import { type RoadPens, still } from './road-pens';
import type { Along, ProfilePoint } from './sweep';

const GIRDERS = 10, SLAB = 0.35;

/** Sections whose underside (girders, soffit and piers) another file draws itself, by the `name` of the section. Fill it before the game is made. */
export const ownUnderside = new Set<string>();

/** The stretches on piers whose underside is drawn here. */
export function plainUnder(track: Track): [number, number][] {
  let out = track.raised;
  for (const x of track.data.sections) if (ownUnderside.has(x.name)) out = out.flatMap(([a, b]): [number, number][] => x.s1 <= a || x.s0 >= b ? [[a, b]] : [[a, x.s0] as [number, number], [x.s1, b] as [number, number]].filter(([c, d]) => d > c));
  return out;
}

/**
 * The main road: running surface, girders, parapets, median, markings, ramps and the discs for turning back at both ends.
 * Draws what of it lies in the piece of the pens; `yield` marks places where a frame may be drawn.
 */
export function* drawDeck(scene: Object3D, track: Track, pens: RoadPens): Generator<void, void, void> {
  const { data, route } = track, { from, to } = route, { deck } = data, { halfWidth, rail, barrier, medianHalf, lines: [edge, lane, outer] } = deck;
  const { tar, shoulder, concrete, white, joint } = pens;
  const y = (s: number) => track.deckY(s), up = (h: number): Along => s => y(s) + h, out = halfWidth + rail, under = plainUnder(track);
  tar.sweep(from, to, [[-outer, y], [outer, y]]);
  // Parapet with its lip, then the cantilever and the soffit between the girders.
  const parapet: ProfilePoint[] = [[halfWidth, y], [halfWidth + 0.08, up(barrier)], [halfWidth + 0.38, up(barrier)], [out + 0.04, up(0.1)], [out + 0.04, up(-SLAB)], [out - 0.9, up(-SLAB)]];
  for (const side of [1, -1]) {
    shoulder.strip(side, from, to, outer, halfWidth, y);
    for (const wall of track.walls) if (wall.look === 'barrier' && wall.d(wall.s0) * side > 0) concrete.side(side, wall.s0, wall.s1, parapet);
    // Where a ramp leaves, the lip stays under the join.
    for (const [a, b] of track.raised) concrete.side(side, a, b, [[out + 0.04, up(-0.02)], [out + 0.04, up(-SLAB)], [out - 0.9, up(-SLAB)]]);
    for (const [a, b] of track.banks) concrete.side(side, a, b, [[out, up(0.1)], [out, -0.1]]);
    // Two low walls with an open slot between them.
    concrete.side(side, from, to - deck.medianMargin, [[0, up(0.02)], [medianHalf - 0.32, up(0.02)], [medianHalf - 0.27, up(barrier - 0.1)], [medianHalf - 0.1, up(barrier - 0.1)], [medianHalf, y]]);
  }
  yield;
  for (const [a, b] of under) {
    concrete.sweep(a, b, [[out - 0.9, up(-SLAB)], [-(out - 0.9), up(-SLAB)]], 10);
    if (a > from) concrete.wall(a, -out, out, -0.1, y(a) - SLAB, 1);
    if (b < to) concrete.wall(b, -out, out, -0.1, y(b) - SLAB, -1);
    for (let i = 0; i < GIRDERS; i++) {
      const d = (i / (GIRDERS - 1) - 0.5) * 2 * (halfWidth - 1.3), low = up(-deck.thickness);
      concrete.sweep(a, b, [[d + 0.3, up(-SLAB)], [d + 0.3, low], [d - 0.3, low], [d - 0.3, up(-SLAB)]], 10);
    }
    yield;
  }
  const lo = Math.max(tar.lo, from), hi = Math.min(tar.hi, to);
  /** The first place of a row of places `step` apart, counted from `at`, that this piece can hold. */
  const first = (at: number, step: number, reach = 0) => at + Math.max(0, Math.floor((lo - reach - at) / step)) * step;
  for (let s = first(from + 2, 3.75, 1); s < Math.min(to - deck.medianMargin, hi); s += 3.75) concrete.sweep(s, s + 0.3, [[-medianHalf + 0.3, up(barrier - 0.2)], [medianHalf - 0.3, up(barrier - 0.2)]]);
  for (const s of track.joints) joint.sweep(s - 0.2, s + 0.2, [[-halfWidth, up(0.006)], [halfWidth, up(0.006)]]);
  yield;

  const [dash, gap] = setup.deckDash, paintY = up(0.012), start = from + 2, last = to - 14;
  for (const side of [1, -1]) {
    white.strip(side, start, last, edge - 0.1, edge + 0.1, paintY);
    // The line of the emergency lane is broken for 100 m before and after a ramp.
    const mouths = track.ramps.filter(r => r.side === side);
    const near = (s: number) => mouths.some(r => Math.abs(s - r.start) < 100), beside = (s: number) => mouths.some(r => { const u = r.dir * (s - r.start); return u > data.ramp.taper && u < data.ramp.gap; });
    for (let s = first(start, dash + gap, dash + gap); s < Math.min(last, hi); s += dash + gap) {
      white.strip(side, s, s + dash, lane - 0.075, lane + 0.075, paintY);
      if (beside(s + dash / 2)) continue;
      if (near(s)) for (let k = 0; k < dash + gap; k += 5) white.strip(side, s + k, s + k + 2.5, outer - 0.1, outer + 0.1, paintY);
      else white.strip(side, s, Math.min(last, s + dash + gap), outer - 0.1, outer + 0.1, paintY);
    }
    yield;
  }
  for (const ramp of track.ramps) {
    const end = ramp.start + ramp.dir * ramp.length;
    if (Math.max(ramp.start, end) < tar.lo || Math.min(ramp.start, end) > tar.hi) continue;
    drawRamp(track, ramp, pens);
    yield;
  }

  for (const t of track.turnarounds) {
    if (!tar.has(clamp(t.s, from, to - 1))) continue;
    const at = route.toWorld(t.s, 0), { materials } = pens, r1 = t.radius + 0.38;
    const disc = new CylinderGeometry(r1, r1, deck.thickness, 72), uv = disc.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * t.radius * 2, uv.getY(i) * t.radius * 2);
    const mesh = still(scene, disc, materials.concrete, true);
    mesh.material = [materials.concrete, materials.tar, materials.concrete];
    mesh.position.set(at.x, t.y - deck.thickness / 2 - 0.012, at.z); mesh.updateMatrix();
    const half = Math.PI - Math.asin(halfWidth / t.radius), n = 60, ring = [[t.radius, 0], [t.radius + 0.08, barrier], [r1, barrier], [r1, -0.5]];
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
      const corner = (step: number, [r, height]: number[]) => {
        const angle = -half + 2 * half * step / n, p = route.toWorld(t.s + t.dir * Math.cos(angle) * r, Math.sin(angle) * r);
        return [p.x, t.y + height, p.z, angle * r, height];
      };
      const [a, b] = t.dir > 0 ? [i + 1, i] : [i, i + 1];
      concrete.quad(corner(a, ring[k]), corner(a, ring[k + 1]), corner(b, ring[k]), corner(b, ring[k + 1]));
    }
  }
}

function drawRamp(track: Track, ramp: Ramp, { tar, concrete, white }: RoadPens): void {
  const { data } = track, { deck, ramp: { gap, taper } } = data, { side } = ramp, w = deck.halfWidth + deck.rail + 0.05, outer = deck.lines[2];
  const ry = (s: number) => track.rampY(ramp, s), edge = (s: number) => track.rampOuter(ramp, s), lift = (h: number): Along => s => ry(s) + h;
  const span = (u0: number, u1: number): [number, number] => { const a = ramp.start + ramp.dir * u0, b = ramp.start + ramp.dir * u1; return a < b ? [a, b] : [b, a]; };
  // On a bank near the ground, on girders above that.
  const bank = track.bankFrom(ramp);
  // The deck's own surface ends at its half width; the ramp starts there while both are level.
  tar.side(side, ...span(0, gap), [[deck.halfWidth, ry], [s => Math.max(deck.halfWidth, edge(s)), ry]], 4);
  tar.side(side, ...span(gap, ramp.length), [[w, ry], [edge, ry]], 4);
  const rail = (foot: Along): ProfilePoint[] => [[edge, ry], [s => edge(s) + 0.06, lift(deck.barrier)], [s => edge(s) + 0.35, lift(deck.barrier)], [s => edge(s) + 0.35, foot]];
  if (bank > 1) concrete.side(side, ...span(0, bank), [...rail(lift(-SLAB)), [s => edge(s) - 0.7, lift(-SLAB)]], 4);
  concrete.side(side, ...span(bank, ramp.length), rail(() => -0.1), 4);
  concrete.side(side, ...span(gap, ramp.length), [[w - 0.02, s => Math.min(ry(s), track.deckY(s) - SLAB)], [w - 0.02, lift(deck.barrier)], [w + 0.2, lift(deck.barrier)], [w + 0.2, ry]], 4);
  if (bank > taper) concrete.side(side, ...span(taper / 2, bank), [[s => edge(s) - 0.7, lift(-SLAB)], [deck.halfWidth, lift(-SLAB)]], 8);
  if (bank > taper) for (const share of [0.1, 0.5, 0.9]) {
    const d = (s: number) => deck.halfWidth + 0.8 + (edge(s) - deck.halfWidth - 1.6) * share;
    concrete.side(side, ...span(taper, bank), [[s => d(s) + 0.3, lift(-SLAB)], [s => d(s) + 0.3, lift(-1.6)], [s => d(s) - 0.3, lift(-1.6)], [s => d(s) - 0.3, lift(-SLAB)]], 8);
  }
  const end = ramp.start + ramp.dir * bank;
  if (bank > 1) concrete.wall(end, side * (deck.halfWidth - 0.5), side * (edge(end) + 0.35), -0.1, ry(end) - 0.1, -ramp.dir);

  white.side(side, ...span(20, ramp.length), [[s => edge(s) - 0.55, lift(0.012)], [s => edge(s) - 0.4, lift(0.012)]], 4);
  white.side(side, ...span(gap + 2, ramp.length), [[w + 0.55, lift(0.012)], [w + 0.7, lift(0.012)]], 4);
  // Hatched nose between the road and the ramp.
  const wide = (u: number) => (deck.halfWidth + 0.9 - outer) * Math.min(1, (u - taper) / (gap - taper));
  const at = (u: number, share: number): [number, number] => [ramp.start + ramp.dir * u, side * (outer + wide(u) * share)], height = (s: number) => track.deckY(s) + 0.014;
  const shape = (c: [number, number][]) => white.patch(side * ramp.dir > 0 ? c : c.reverse(), height);
  shape([at(taper, 0), at(gap, 0), [ramp.start + ramp.dir * gap, side * (outer + 0.2)], at(taper, 1)]);
  shape([at(taper, 1), at(gap, 0.94), at(gap, 1), at(taper, 1)]);
  for (let u = taper + 8; u < gap - 3; u += 3) shape([at(u + 1.6, 0), at(u + 2.6, 0), at(u + 1, 1), at(u, 1)]);
}
