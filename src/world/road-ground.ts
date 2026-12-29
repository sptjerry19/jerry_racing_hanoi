import setup from '../config/junctions.json';
import { junctions, type Track } from '../track/Track';
import type { RoadPens } from './road-pens';
import type { MeshPen } from './sweep';

const KERB = 0.15, HEDGE = 0.75, PAINT = 0.012;
/** Glyphs of the lane arrows, metres: x to the driver's right, y forward. Clockwise. */
type Shape = [number, number][];
const STEM: Shape = [[-0.09, 0], [-0.09, 2.6], [0.09, 2.6], [0.09, 0]];
const HEAD: Shape = [[-0.38, 2.5], [0, 4], [0.38, 2.5]];
const LEFT: Shape[] = [[[-0.09, 1.3], [-0.6, 1.9], [-0.6, 2.25], [-0.09, 1.65]], [[-0.55, 1.6], [-1.15, 2.2], [-0.55, 2.7]]];
const flip = (shapes: Shape[]): Shape[] => shapes.map(shape => shape.map(([x, y]): [number, number] => [-x, y]).reverse());

/**
 * The road below, where there is one: carriageways, the strip under the viaduct, pavements, street mouths and what is painted
 * on the ground. Draws what of it lies in the piece of the pens; `yield` marks places where a frame may be drawn.
 */
export function* drawGround(track: Track, pens: RoadPens): Generator<void, void, void> {
  const { data } = track, { ground, deck } = data, { overrun, roadOuter, halfWidth } = ground, { from: first, to: last } = track.route;
  const { tar, concrete, paving, grass, hedge, white, red } = pens, inner = deck.halfWidth + deck.rail;
  const low = (s: number) => track.deckY(s) < deck.fill;
  /** The stretches that reach into this piece. A road that runs to an end of the route goes on a little past it. */
  const roads = track.roads.map(([a, b]) => ({ a, b, from: a <= first ? a - overrun : a, to: b >= last ? b + overrun : b })).filter(r => r.to > tar.lo && r.from < tar.hi);
  if (!roads.length) return;
  for (const r of roads) {
    if (r.from < r.a) tar.sweep(r.from, r.a, [[-roadOuter, 0], [roadOuter, 0]]);
    if (r.to > r.b) tar.sweep(r.b, r.to, [[-roadOuter, 0], [roadOuter, 0]]);
  }
  const lo = Math.max(tar.lo, first - overrun), hi = Math.min(tar.hi, last + overrun);
  for (const o of data.openings) {
    if (o.s1 < lo || o.s0 > hi || !track.roadAt((o.s0 + o.s1) / 2)) continue;
    // Across the middle too, unless the main road lies there.
    if (low((o.s0 + o.s1) / 2)) for (const side of [1, -1]) tar.strip(side, o.s0, o.s1, inner, 20, 0.004);
    else tar.sweep(o.s0, o.s1, [[-20, 0.004], [20, 0.004]]);
  }

  for (const side of [1, -1]) {
    const ramps = track.ramps.filter(r => r.side === side && Math.max(r.start, r.start + r.dir * r.length) > lo - 20 && Math.min(r.start, r.start + r.dir * r.length) < hi + 20);
    const bank = new Map(ramps.map(r => [r, track.bankFrom(r)]));
    const along = (s: number) => ramps.map(ramp => ({ ramp, u: ramp.dir * (s - ramp.start) })).find(({ ramp, u }) => u >= 0 && u <= ramp.length);
    /** What the eye takes for the edge of the strip: the hedge, or the wall of a ramp standing on it. */
    const edge = (s: number) => { const at = along(s); return Math.max(track.medianEdge(side, s), at ? track.rampOuter(at.ramp, s) + 0.35 : 0); };
    for (const r of roads) tar.side(side, r.a, r.b, [[s => track.medianEdge(side, s) - 0.3, 0], [roadOuter, 0]]);
    yield;

    // The strip: not where a ramp comes down on its bank.
    const banks = ramps.map(r => [r.start + r.dir * bank.get(r)!, r.start + r.dir * (r.length + 0.1)].sort((a, b) => a - b));
    for (const [a, b] of track.islands) {
      if (b < lo - 20 || a > hi + 20) continue;
      let s0 = a;
      for (const [c, d] of [...banks.filter(([c, d]) => d > a && c < b).sort((p, q) => p[0] - q[0]), [b, b]]) {
        const s1 = Math.min(b, c);
        if (s1 - s0 > 1) {
          // Where the main road lies low the strip begins at its barrier, under piers it goes right across.
          for (const [p, q] of track.banks) if (q > s0 && p < s1) grass.side(side, Math.max(p, s0), Math.min(q, s1), [[inner, KERB], [s => edge(s) - 0.25, KERB]]);
          for (const [p, q] of track.raised) if (q > s0 && p < s1) grass.side(side, Math.max(p, s0), Math.min(q, s1), [[0, KERB], [s => edge(s) - 0.25, KERB]]);
          concrete.side(side, s0, s1, [[s => edge(s) - 0.25, KERB], [edge, KERB], [edge, 0]]);
          if (s1 - s0 > 9) hedge.side(side, s0 + 4, s1 - 4, [[s => edge(s) - 1.25, KERB], [s => edge(s) - 1.15, HEDGE], [s => edge(s) - 0.4, HEDGE], [s => edge(s) - 0.3, KERB]]);
        }
        s0 = Math.max(s0, d);
      }
      // Bare ground beside the bank of a ramp, inside its wall.
      for (const [c, d] of banks) if (d > a && c < b && !low(c)) grass.side(side, Math.max(a, c), Math.min(b, d), [[0, KERB], [inner, KERB]]);
      for (const [s, facing] of [[a, -1], [b, 1]]) {
        if (s < lo - 20 || s > hi + 20) continue;
        concrete.wall(s, side * (low(s) ? inner : 0), side * edge(s), 0, KERB, facing);
        if (along(s)) continue;
        for (let u = 0; u < 16; u += 1) {
          const p = facing < 0 ? s + u : s - u - 1;
          (u % 2 ? white : red).side(side, p, p + 1, [[q => edge(q) - 0.26, KERB + 0.005], [q => edge(q) + 0.01, KERB + 0.005], [q => edge(q) + 0.01, 0]]);
        }
      }
    }
    yield;

    // Pavement and its low edging, open at the streets that join.
    const mouths = junctions.mouths.filter(m => m.side === side).sort((a, b) => a.s0 - b.s0), lit = data.openings.filter(o => setup.signals.some(s => s > o.s0 && s < o.s1));
    for (const r of roads) {
      let s0 = r.from;
      for (const m of [...mouths.filter(m => m.s1 > r.from && m.s0 < r.to), { s0: r.to, s1: r.to, out: 0 }]) {
        if (m.s0 > s0) {
          paving.side(side, s0, m.s0, [[roadOuter, 0.02], [halfWidth, 0.02]]);
          concrete.side(side, s0, m.s0, [[roadOuter - 0.02, 0.02], [roadOuter, 0.05], [roadOuter + 0.25, 0.05]]);
          concrete.side(side, s0, m.s0, [[halfWidth, 0.02], [halfWidth, 0.3], [halfWidth + 0.22, 0.3], [halfWidth + 0.22, -0.1]]);
          paving.side(side, s0, m.s0, [[halfWidth + 0.22, 0], [halfWidth + 1.6, -0.03]]);
          white.strip(side, Math.max(s0, r.a), Math.min(m.s0, r.b), roadOuter - 0.4, roadOuter - 0.25, PAINT);
        }
        s0 = Math.max(s0, m.s1);
        if (m.s1 <= m.s0 || m.s1 < lo - 5 || m.s0 > hi + 5) continue;
        tar.strip(side, m.s0, m.s1, roadOuter, halfWidth + 2, 0.002);
        if (m.s1 - m.s0 > 8 && lit.some(o => m.s1 > o.s0 - 3 && m.s0 < o.s1 + 3)) for (let s = m.s0 + 0.4; s < m.s1 - 0.4; s += 0.9) white.strip(side, s, s + 0.45, roadOuter + 0.4, roadOuter + 3, PAINT);
      }
    }
    yield;

    // Lines: the innermost keeps to the strip, the others stay in place.
    const [dash, gap] = setup.groundDash;
    for (const r of roads) {
      const plain: [number, number][] = [];
      let at = r.a;
      for (const o of [...lit.filter(o => o.s1 > r.a && o.s0 < r.b), { s0: r.b, s1: r.b }]) { if (o.s0 - 2.5 > at) plain.push([at, o.s0 - 2.5]); at = o.s1 + 2.5; }
      for (const [a, b] of plain) for (let s = a + Math.max(0, Math.floor((lo - a) / (dash + gap)) - 1) * (dash + gap); s < Math.min(b, hi); s += dash + gap) {
        const middle = s + dash / 2, wide = track.medianEdge(side, middle) < 12.5 && !along(middle), beside = !!along(middle);
        for (const d of [...wide ? [16] : [], ...beside ? [] : [19.5], 23, 26.5]) white.strip(side, s, Math.min(b, s + dash), d - 0.075, d + 0.075, PAINT);
      }
      for (const [a, b] of track.closed(r.a, r.b)) white.strip(side, a, b, s => edge(s) + 0.3, s => edge(s) + 0.45, PAINT);
    }

    for (const pole of data.poles) if (pole.kind === 'signal' && pole.side === side) white.strip(side, pole.s - 0.2, pole.s + 0.2, s => edge(s) + 0.5, roadOuter - 0.4, PAINT);

    for (const a of junctions.arrows) if (a.side === side && a.s > lo - 60 && a.s < hi + 60 && track.roadAt(a.s)) drawArrows(white, track, side, a.lanes, data.openings.find(o => a.s > o.s0 - 14 && a.s < o.s1 + 14), a.s, edge);
    yield;
  }

  // Where the ground road ends, a wall of blocks across it.
  for (const c of track.crosses) {
    if (!tar.has(c.s)) continue;
    const [s0, s1] = c.dir > 0 ? [c.s - 0.45, c.s] : [c.s, c.s + 0.45];
    for (let i = -c.outer; i < c.outer - 1; i += 2) if (i + 1.96 > c.inner || i < -c.inner) (Math.round(i / 2) % 2 ? concrete : red).block(s0, s1, i, Math.min(c.outer, i + 1.96), 0, 0.9);
  }
}

/** The map's arrows, on the lanes the game has: spare lanes of the map in the middle are left out. */
function drawArrows(pen: MeshPen, track: Track, side: number, lanes: string[], opening: { s0: number; s1: number } | undefined, s: number, edge: (s: number) => number): void {
  const stop = opening ? (side > 0 ? opening.s0 : opening.s1) : s;
  for (const back of [9, 45]) {
    const at = stop - side * back, centres = [14, 17.75, 21.25, 24.75, 28.25].filter(d => d - 1.7 > edge(at) - 0.3);
    const cut = Math.max(0, lanes.length - centres.length), used = lanes.filter((_, i) => i < 2 || i >= 2 + cut), free = centres.length - used.length;
    used.forEach((text, i) => {
      const shapes: Shape[] = [];
      if (text.includes('through')) shapes.push(STEM, HEAD);
      if (text.includes('left')) shapes.push(...text.includes('through') ? [] : [STEM.map(([x, y]): [number, number] => [x, Math.min(y, 1.6)])], ...LEFT);
      if (text.includes('right')) shapes.push(...text.includes('through') ? [] : [STEM.map(([x, y]): [number, number] => [x, Math.min(y, 1.6)])], ...flip(LEFT));
      for (const shape of shapes) pen.patch(shape.map(([x, y]): [number, number] => [at + side * (y - 4), side * (centres[i + free] + x)]), PAINT);
    });
  }
}
