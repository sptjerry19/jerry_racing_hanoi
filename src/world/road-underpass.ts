import { BufferGeometry, Float32BufferAttribute, type Material, type Scene, ShapeUtils, Vector2 } from 'three';
import setup from '../config/junctions.json';
import { clamp, smooth } from '../core/math';
import { junctions, type Track } from '../track/Track';
import { type RoadPens, still } from './road-pens';

type Row = { x: number; z: number; rx: number; rz: number; u: number };
const LAND = -0.06, TUNNEL = 14, HEADROOM = 5;
/** Height of a flyover, the depth of its slab and the length of each of its two slopes, metres. */
const OVER = 6, SLAB = 1, SLOPE = 90;

/** Outlines of the open cuts, flat x, z, `margin` metres beyond their walls: whatever covers the ground there must leave them open. */
export function cutOutlines(margin: number): number[][] {
  const sizes: Record<string, { width: number; open: number }> = setup.underpasses;
  return junctions.underpasses.flatMap(({ name, arms }) => arms.map(arm => {
    const { width, open } = sizes[name], half = width / 2 + margin, rows = follow(arm, 6).filter(r => r.u <= open);
    return [...rows.map(r => [r.x + r.rx * half, r.z + r.rz * half]), ...rows.reverse().map(r => [r.x - r.rx * half, r.z - r.rz * half])].flat();
  }));
}

type P = [number, number];
/** The part of a polygon on the left of a-b (`keep` 1) or on its right (-1). */
function half(poly: P[], [ax, az]: P, [bx, bz]: P, keep: number): P[] {
  const side = ([x, z]: P) => ((bx - ax) * (z - az) - (bz - az) * (x - ax)) * keep, out: P[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length], u = side(p), v = side(q);
    if (u >= 0) out.push(p);
    if (u * v < 0) out.push([p[0] + (q[0] - p[0]) * u / (u - v), p[1] + (q[1] - p[1]) * u / (u - v)]);
  });
  return out;
}

/**
 * The flat layers of the surroundings with the underpasses left open: parks and water are cut back,
 * streets that run beside a cut are narrowed to its wall. The layers come with the map and know nothing of the cuts.
 */
export function openCuts<T extends { streets: { w: number; p: number[] }[]; water: number[][]; green: number[][] }>(city: T): T {
  // Each cut as a few four-cornered pieces, all wound the same way, and as the lines down their middles.
  const sizes: Record<string, { width: number; open: number }> = setup.underpasses;
  const pieces: P[][] = [], middles: { a: P; b: P; half: number }[] = [];
  for (const { name, arms } of junctions.underpasses) for (const arm of arms) {
    const { width, open } = sizes[name], h = width / 2 + 0.35, all = follow(arm, 6), rows = all.filter(r => r.u <= open), step = 5;
    for (let i = 0; i < rows.length - 1; i += step) {
      const a = rows[i], b = rows[Math.min(rows.length - 1, i + step)];
      middles.push({ a: [a.x, a.z], b: [b.x, b.z], half: h });
      pieces.push([[a.x + a.rx * h, a.z + a.rz * h], [b.x + b.rx * h, b.z + b.rz * h], [b.x - b.rx * h, b.z - b.rz * h], [a.x - a.rx * h, a.z - a.rz * h]]);
    }
  }
  const area = (flat: number[]): number[][] => {
    let parts: P[][] = [Array.from({ length: flat.length / 2 }, (_, i): P => [flat[i * 2], flat[i * 2 + 1]])];
    for (const cut of pieces) {
      const turn = half([cut[2]], cut[0], cut[1], 1).length ? 1 : -1;
      parts = parts.flatMap(part => {
        if (!cut.some((_, i) => half(part, cut[i], cut[(i + 1) % 4], turn).length < 3)) {
          // What lies outside one edge but inside those before it: the pieces do not overlap.
          let rest = part;
          return cut.flatMap((a, i) => { const b = cut[(i + 1) % 4], out = half(rest, a, b, -turn); rest = half(rest, a, b, turn); return out.length > 2 ? [out] : []; });
        }
        return [part];
      });
    }
    return parts.map(part => part.flat());
  };
  const streets = city.streets.flatMap(({ w, p }) => {
    const out: { w: number; p: number[] }[] = [];
    for (let i = 0; i + 3 < p.length; i += 2) {
      const [x, z, x1, z1] = p.slice(i, i + 4), n = Math.max(1, Math.ceil(Math.hypot(x1 - x, z1 - z) / 6));
      const room = (px: number, pz: number) => Math.min(w, ...middles.map(({ a, b, half: h }) => {
        const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        return 2 * (Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t) - h);
      }));
      // The picture runs each piece a few metres past its ends: look that far too.
      const lap = 3 / (Math.hypot(x1 - x, z1 - z) || 1);
      const widths = Array.from({ length: n }, (_, k) => Math.min(...[k / n - lap, k / n, (k + 0.5) / n, (k + 1) / n, (k + 1) / n + lap].map(u => room(x + (x1 - x) * u, z + (z1 - z) * u))));
      if (widths.every(v => v === w)) { out.push({ w, p: [x, z, x1, z1] }); continue; }
      widths.forEach((v, k) => { if (v > 2) out.push({ w: v, p: [x + (x1 - x) * k / n, z + (z1 - z) * k / n, x + (x1 - x) * (k + 1) / n, z + (z1 - z) * (k + 1) / n] }); });
    }
    return out;
  });
  return { ...city, streets, green: city.green.flatMap(area), water: city.water.flatMap(area) };
}

/** The streets that dive under the junctions beside the ring road, seen from above: open cuts, walls and the dark mouths. Returns their outlines. */
function drawUnderpasses(pens: RoadPens): Vector2[][] {
  const holes: Vector2[][] = [], sizes: Record<string, { width: number; open: number; depth: number }> = setup.underpasses;
  for (const { name, arms } of junctions.underpasses) for (const flat of arms) {
    const { width, open, depth } = sizes[name], half = width / 2, rows = follow(flat, 6), length = Math.min(open, rows.at(-1)!.u);
    const floor = (u: number) => Math.min(-0.012, -depth * (1 - u / length));
    const at = (r: Row, across: number, y: number) => [r.x + r.rx * across, y, r.z + r.rz * across, across + y, r.u];
    // Wall and parapet on both sides, seen from the road and from outside.
    const wall = [[half, -99], [half, 0.9], [half + 0.35, 0.9], [half + 0.35, -0.1]];
    for (let i = 0; i + 1 < rows.length; i++) {
      const a = rows[i], b = rows[i + 1], ya = floor(a.u), yb = floor(b.u);
      pens.tar.quad(at(a, -half, ya), at(a, half, ya), at(b, -half, yb), at(b, half, yb));
      if (b.u > length) continue;
      for (let k = 0; k < 3; k++) {
        const [[d, y], [e, z]] = [wall[k], wall[k + 1]], low = (v: number, u: number) => v === -99 ? floor(u) : v;
        pens.concrete.quad(at(a, d, low(y, a.u)), at(a, e, low(z, a.u)), at(b, d, low(y, b.u)), at(b, e, low(z, b.u)));
        pens.concrete.quad(at(a, -e, low(z, a.u)), at(a, -d, low(y, a.u)), at(b, -e, low(z, b.u)), at(b, -d, low(y, b.u)));
      }
    }
    // The mouth: a beam over it, and the first metres of the tunnel with its yellow lamps.
    const first = rows[0], back: Row = { ...first, x: first.x - (rows[1].x - first.x) / (rows[1].u || 1) * TUNNEL, z: first.z - (rows[1].z - first.z) / (rows[1].u || 1) * TUNNEL }, roof = HEADROOM - depth;
    const box = (pen: RoadPens['tar'], d0: number, y0: number, d1: number, y1: number) => pen.quad(at(back, d0, y0), at(back, d1, y1), at(first, d0, y0), at(first, d1, y1));
    box(pens.tar, -half, -depth, half, -depth);
    box(pens.joint, half, -depth, half, roof); box(pens.joint, half, roof, -half, roof); box(pens.joint, -half, roof, -half, -depth);
    for (const d of [-half * 0.55, half * 0.55]) box(pens.glow, d + 0.15, roof - 0.05, d - 0.15, roof - 0.05);
    pens.joint.quad(at(back, half, -depth), at(back, -half, -depth), at(back, half, roof), at(back, -half, roof));
    const face = (y0: number, y1: number, side: number) => pens.concrete.quad(at(first, side * (half + 0.35), y0), at(first, -side * (half + 0.35), y0), at(first, side * (half + 0.35), y1), at(first, -side * (half + 0.35), y1));
    face(roof, 0.9, 1); face(-0.1, 0.9, -1);
    const cut = rows.filter(r => r.u <= length);
    holes.push([...cut.map(r => new Vector2(r.x + r.rx * (half + 0.1), r.z + r.rz * (half + 0.1))), ...cut.reverse().map(r => new Vector2(r.x - r.rx * (half + 0.1), r.z - r.rz * (half + 0.1)))]);
  }
  return holes;
}

/** The long bridges of the streets around, raised on columns. Nobody drives there. */
function drawFlyovers(pens: RoadPens): void {
  for (const { p, w, piers } of junctions.flyovers) {
    const rows = follow(p, 6), length = rows.at(-1)!.u, half = w / 2, out = half + 0.3;
    const y = (u: number) => 0.02 + OVER * smooth(u / SLOPE) * smooth((length - u) / SLOPE);
    const at = (r: Row, across: number, up: number) => [r.x + r.rx * across, up, r.z + r.rz * across, across + up, r.u];
    for (let i = 0; i + 1 < rows.length; i++) {
      const a = rows[i], b = rows[i + 1], ya = y(a.u), yb = y(b.u), low = (v: number) => Math.max(-0.05, v - SLAB);
      pens.tar.quad(at(a, -half, ya), at(a, half, ya), at(b, -half, yb), at(b, half, yb));
      for (const side of [1, -1]) {
        // Parapet: inner face, top and outer face; listed so that each looks away from the concrete.
        const wall = [[half, 0], [half, 0.9], [out, 0.9], [out, -SLAB]];
        for (let k = 0; k < 3; k++) {
          const [[d, up], [e, to]] = side > 0 ? [wall[k], wall[k + 1]] : [wall[k + 1], wall[k]];
          pens.concrete.quad(at(a, side * d, Math.max(-0.05, ya + up)), at(a, side * e, Math.max(-0.05, ya + to)), at(b, side * d, Math.max(-0.05, yb + up)), at(b, side * e, Math.max(-0.05, yb + to)));
        }
      }
      pens.concrete.quad(at(a, out, low(ya)), at(a, -out, low(ya)), at(b, out, low(yb)), at(b, -out, low(yb)));
    }
    for (let i = 0; i < piers.length; i += 2) {
      const r = rows.reduce((best, row) => Math.hypot(row.x - piers[i], row.z - piers[i + 1]) < Math.hypot(best.x - piers[i], best.z - piers[i + 1]) ? row : best), top = y(r.u) - SLAB;
      const corner = (dx: number, dz: number, up: number) => [piers[i] + dx, up, piers[i + 1] + dz, dx + dz, up];
      if (top > 1) for (const [[a, b], [c, d]] of [[[-1, -1], [-1, 1]], [[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1, -1]]])
        pens.concrete.quad(corner(a * 0.7, b * 0.7, 0), corner(c * 0.7, d * 0.7, 0), corner(a * 0.7, b * 0.7, top), corner(c * 0.7, d * 0.7, top));
    }
  }
}

/** Side of a square of land, and how far the land goes on past the road, metres. */
const CELL = 1000, FAR = 4500;

/**
 * Bare land to the horizon, with the cuts left out, and the flyovers and underpasses drawn with the pens. The land is
 * squares, not two huge triangles: far from the origin those would not lie where they should.
 */
export function drawLand(scene: Scene, track: Track, pens: RoadPens, material: Material): void {
  drawFlyovers(pens);
  const holes = drawUnderpasses(pens), { route } = track;
  const box = (points: { x: number; y: number }[], margin: number) => {
    const xs = points.map(p => p.x), ys = points.map(p => p.y);
    return { x0: Math.floor((Math.min(...xs) - margin) / CELL), x1: Math.ceil((Math.max(...xs) + margin) / CELL), z0: Math.floor((Math.min(...ys) - margin) / CELL), z1: Math.ceil((Math.max(...ys) + margin) / CELL) };
  };
  const line: Vector2[] = [];
  for (let s = route.from; s < route.to + 200; s += 200) { const f = route.frame(Math.min(s, route.to)); line.push(new Vector2(f.x, f.z)); }
  const all = box(line, FAR), cut = holes.length ? box(holes.flat(), 0) : { x0: 0, x1: 0, z0: 0, z1: 0 }, position: number[] = [];
  const put = (...corners: Vector2[]) => { for (const p of corners) position.push(p.x, LAND, p.y); };
  const at = (i: number, k: number) => new Vector2(i * CELL, k * CELL);
  for (let i = all.x0; i < all.x1; i++) for (let k = all.z0; k < all.z1; k++) {
    if (i >= cut.x0 && i < cut.x1 && k >= cut.z0 && k < cut.z1) continue;
    put(at(i, k), at(i + 1, k + 1), at(i + 1, k), at(i, k), at(i, k + 1), at(i + 1, k + 1));
  }
  if (holes.length) {
    // The squares with the cuts are one piece, with a corner wherever a neighbour has one.
    const rim: Vector2[] = [];
    for (let i = cut.x0; i < cut.x1; i++) rim.push(at(i, cut.z0));
    for (let k = cut.z0; k < cut.z1; k++) rim.push(at(cut.x1, k));
    for (let i = cut.x1; i > cut.x0; i--) rim.push(at(i, cut.z1));
    for (let k = cut.z1; k > cut.z0; k--) rim.push(at(cut.x0, k));
    for (const h of holes) if (ShapeUtils.area(h) > 0) h.reverse();
    const points = [rim, ...holes].flat();
    for (const [a, b, c] of ShapeUtils.triangulateShape(rim, holes)) put(points[a], points[c], points[b]);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3)); g.computeVertexNormals();
  still(scene, g, material);
}

/** A flat x, z list as evenly spaced rows with the direction to their right. */
function follow(flat: number[], step: number): Row[] {
  const p: { x: number; z: number; u: number }[] = [];
  for (let i = 0; i < flat.length; i += 2) p.push({ x: flat[i], z: flat[i + 1], u: i ? p.at(-1)!.u + Math.hypot(flat[i] - flat[i - 2], flat[i + 1] - flat[i - 1]) : 0 });
  const total = p.at(-1)!.u, n = Math.max(2, Math.round(total / step));
  const at = (u: number) => { const i = Math.max(1, p.findIndex(q => q.u >= u - 1e-6)), a = p[i - 1], b = p[i], t = (u - a.u) / (b.u - a.u); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }; };
  return Array.from({ length: n + 1 }, (_, i) => {
    const u = total * i / n, a = at(Math.max(0, u - 3)), b = at(Math.min(total, u + 3)), size = Math.hypot(b.x - a.x, b.z - a.z);
    return { ...at(u), rx: -(b.z - a.z) / size, rz: (b.x - a.x) / size, u };
  });
}
