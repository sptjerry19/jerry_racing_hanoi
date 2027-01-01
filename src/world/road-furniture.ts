import { BoxGeometry, BufferGeometry, CubicBezierCurve3, CylinderGeometry, ExtrudeGeometry, LatheGeometry, MeshStandardMaterial, type Object3D, Shape, TubeGeometry, Vector2, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import setup from '../config/junctions.json';
import { clamp } from '../core/math';
import { junctions, type Track } from '../track/Track';
import { deckLampStations } from './lamps';
import { type Place, placer } from './placer';
import { ownUnderside } from './road-deck';

/** Depth of the curved head of a pier, metres. */
const HEAD = 3.6;
const box = (w: number, h: number, l: number, x: number, y: number, z: number) => new BoxGeometry(w, h, l).translate(x, y, z);
/** Turned round y through [radius, height] steps, sharp where a step is given twice. */
const turned = (steps: [r: number, y: number][], sides = 14): BufferGeometry => new LatheGeometry(steps.map(([r, y]) => new Vector2(r, y)), sides);
/** Tapered mast on a flange with its bolts, a wider foot with the door of the fuse box, and a collar on top. */
const mast = (radius: number, height: number): BufferGeometry[] => [
  turned([[radius * 2.1, 0], [radius * 2.1, 0.04], [radius * 2.1, 0.04], [radius * 1.35, 0.05], [radius * 1.35, 0.05], [radius * 1.35, 1.1], [radius * 1.02, 1.25], [radius * 0.62, height - 0.12], [radius * 0.62, height - 0.12], [radius * 0.8, height - 0.1], [radius * 0.8, height + 0.05], [0, height + 0.12]]),
  box(0.012, 0.42, radius * 1.2, radius * 1.3, 0.72, 0), ...[1, 3, 5, 7].map(i => box(0.05, 0.07, 0.05, Math.sin(i * Math.PI / 4) * radius * 1.75, 0.07, Math.cos(i * Math.PI / 4) * radius * 1.75)),
];
/** The same corner data for all, so that they can be merged. */
const merged = (parts: BufferGeometry[]): BufferGeometry => mergeGeometries(parts.map(p => p.index ? p.toNonIndexed() : p));

/** Middles of the three heads of a traffic light. */
const HEADS: [x: number, y: number, z: number][] = [[7, 6.1, -0.1], [3.4, 6.1, -0.1], [0, 3.3, -0.2]];
/** Housing on a back board, with a visor over each of the three lamps. The lamps look along -z. */
function signalHead(x: number, y: number, z: number): BufferGeometry[] {
  const visor = (up: number) => new CylinderGeometry(0.155, 0.155, 0.22, 14, 1, true, -Math.PI * 0.72, Math.PI * 1.44).rotateX(-Math.PI / 2).translate(x, y + up, z - 0.22), inner = (up: number) => { const g = visor(up).toNonIndexed(), p = g.getAttribute('position'), n = g.getAttribute('normal'); for (let i = 0; i < p.count; i += 3) for (const a of [p, n]) { const q = [0, 1, 2].map(k => a.getComponent(i + 1, k)); for (let k = 0; k < 3; k++) { a.setComponent(i + 1, k, a.getComponent(i + 2, k)); a.setComponent(i + 2, k, q[k]); } } for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); return g; };
  return [box(0.36, 1.12, 0.22, x, y, z), box(0.56, 1.36, 0.02, x, y, z + 0.08), ...[0.36, 0, -0.36].flatMap(up => [visor(up), inner(up)])];
}

/** Geometries and materials of the things beside the road, made once for every piece of it. */
function kit(track: Track) {
  const { data } = track, { deck } = data, { across, radius } = data.piers, wing = deck.halfWidth - 0.9, head = new Shape(), flat = across - radius;
  // One rounded column each, widening into a hammerhead under the girders.
  head.moveTo(across, -HEAD); head.quadraticCurveTo(across, -1.9, 4.6, -1.55); head.lineTo(wing, -1); head.lineTo(wing, 0);
  head.lineTo(-wing, 0); head.lineTo(-wing, -1); head.lineTo(-4.6, -1.55); head.quadraticCurveTo(-across, -1.9, -across, -HEAD);
  const arm = (x0: number, x1: number, y: number): BufferGeometry[] => {
    // A bent tube that leaves the mast upwards, and a flat lamp: housing, cooling ribs, and the pane below.
    const side = Math.sign(x1 - x0), tube = new TubeGeometry(new CubicBezierCurve3(new Vector3(x0, y - 0.55, 0), new Vector3(x0 + side * 0.25, y - 0.05, 0), new Vector3(x0 + side * 0.9, y + 0.02, 0), new Vector3(x1 - side * 0.25, y, 0)), 9, 0.042, 7), head = new Shape();
    head.moveTo(-0.4, -0.05); head.lineTo(0.4, -0.035); head.lineTo(0.4, 0.015); head.quadraticCurveTo(0.1, 0.075, -0.4, 0.05); head.lineTo(-0.4, -0.05);
    const lamp = new ExtrudeGeometry(head, { depth: 0.26, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1, curveSegments: 4 }).translate(0, 0, -0.13); if (side < 0) lamp.rotateY(Math.PI); lamp.translate(x1, y - 0.01, 0);
    return [tube, lamp, ...[0, 1, 2, 3].map(i => box(0.02, 0.05, 0.24, x1 - side * (0.05 + i * 0.07), y + 0.07, 0))];
  };
  const { height } = setup.deckLamps, low = setup.roadLamps.height;
  return {
    concrete: new MeshStandardMaterial({ color: '#b4b1a8', roughness: 0.9 }), steel: new MeshStandardMaterial({ color: '#8d9499', metalness: 0.4, roughness: 0.5 }),
    orange: new MeshStandardMaterial({ color: '#dd6a1f', roughness: 0.7 }), light: new MeshStandardMaterial({ color: '#e9e6d8', roughness: 0.4 }), dark: new MeshStandardMaterial({ color: '#3d4347', roughness: 0.6 }),
    lamps: ([['#e03a2a', 1.4, 0.36], ['#5a4a18', 0, 0], ['#174a2a', 0, -0.36]] as const).map(([colour, glow, up]) => ({
      material: new MeshStandardMaterial({ color: colour, emissive: colour, emissiveIntensity: glow }),
      geometry: mergeGeometries(HEADS.map(([x, y, z]) => new CylinderGeometry(0.13, 0.13, 0.05, 18).rotateX(Math.PI / 2).translate(x, y + up, z - 0.13))),
    })),
    heads: new ExtrudeGeometry(head, { depth: 2.4, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, -1.2),
    column: mergeGeometries([box(2 * flat, 1, 2 * radius, 0, 0.5, 0), new CylinderGeometry(radius, radius, 1, 28).translate(flat, 0.5, 0), new CylinderGeometry(radius, radius, 1, 28).translate(-flat, 0.5, 0)]),
    post: new CylinderGeometry(1, 1, 1, 24).translate(0, 0.5, 0), cube: box(1, 1, 1, 0, 0.5, 0),
    twin: merged([...mast(0.13, height), ...arm(0, 2.6, height), ...arm(0, -2.6, height)]),
    lamp: merged([...mast(0.12, low), ...arm(0, 2.4, low)]),
    signal: merged([...mast(0.14, 6.4), new CylinderGeometry(0.045, 0.085, 7.5, 10).rotateZ(-Math.PI / 2).translate(3.7, 6.1, 0), ...HEADS.flatMap(([x, y, z]) => signalHead(x, y, z)), box(0.2, 0.05, 0.3, 0, 3.5, -0.06), box(0.2, 0.05, 0.3, 0, 3.05, -0.06)]),
    cone: merged([box(0.62, 0.05, 0.62, 0, 0.025, 0), turned([[0.23, 0.05], [0.05, 0.88], [0.05, 0.88], [0, 0.9]], 18)]),
    bollard: turned([[0.14, 0], [0.14, 0.02], [0.075, 0.05], [0.075, 0.05], [0.062, 0.76], [0.05, 0.8], [0, 0.815]], 12), band: merged([0.44, 0.63].map(y => new CylinderGeometry(0.0705, 0.0715, 0.1, 12, 1, true).translate(0, y, 0))),
  };
}
const kits = new WeakMap<Track, ReturnType<typeof kit>>();

/** Piers, lamps, traffic lights, cones and the posts that close the side streets, between the stations `lo` and `hi`. */
export function drawFurniture(scene: Object3D, track: Track, lo: number, hi: number): void {
  const { data, route } = track, { from: first, to: last } = route, { deck, ramp: { gap } } = data, place = placer(scene, route);
  let k = kits.get(track);
  if (!k) kits.set(track, k = kit(track));
  const { concrete, steel, orange, light } = k;
  const here = (s: number) => s >= lo && s < hi;
  const put = (geometry: BufferGeometry, material: MeshStandardMaterial, places: Place[], cast?: boolean) => place(geometry, material, places.filter(p => here(p.s)), cast);

  const top = (s: number) => track.deckY(s) - deck.thickness, tall = (s: number) => Math.min(1, top(s) * 0.7 / HEAD);
  const own = track.data.sections.filter(x => ownUnderside.has(x.name)), river = track.data.sections.filter(x => x.kind === 'river');
  const piers = track.piers.filter(s => here(s) && !own.some(x => s >= x.s0 && s < x.s1)), wet = (s: number) => river.some(x => s >= x.s0 && s < x.s1);
  const dry = piers.filter(s => !wet(s));
  put(k.heads, concrete, dry.map(s => ({ s, d: 0, y: top(s), scale: [1, tall(s), 1] })));
  put(k.column, concrete, dry.map(s => ({ s, d: 0, y: 0, scale: [1, top(s) - HEAD * tall(s) + 0.02, 1] })));
  // In the water: two plain round columns with a beam.
  const inWater = piers.filter(wet), across = deck.halfWidth * 0.55;
  put(k.post, concrete, inWater.flatMap(s => [1, -1].map(side => ({ s, d: side * across, y: -1.5, scale: [1.3, top(s) + 0.3, 1.3] as [number, number, number] }))));
  put(k.cube, concrete, inWater.map(s => ({ s, d: 0, y: top(s) - 1.2, scale: [across * 2 + 3, 1.22, 2.4] })));
  // Ramps stand on two thin columns with a beam; those near the top hang on the deck's own piers.
  const legs: Place[] = [], beams: Place[] = [];
  for (const ramp of track.ramps) for (let u = gap, foot = track.bankFrom(ramp) - 6; u < foot; u += 26) {
    const s = ramp.start + ramp.dir * u, y = track.rampY(ramp, s) - 1.6, middle = ramp.side * (deck.halfWidth + ramp.width / 2 + 0.3);
    if (!here(s) || y < 1 || data.openings.some(o => s > o.s0 - 2 && s < o.s1 + 2)) continue;
    for (const k of [-1, 1]) legs.push({ s, d: middle + k * ramp.width * 0.27, y: 0, scale: [0.5, y - 0.7, 0.5] });
    beams.push({ s, d: middle, y: y - 0.7, scale: [ramp.width * 0.92, 0.72, 1.3] });
  }
  put(k.post, concrete, legs); put(k.cube, concrete, beams);
  place(k.post, concrete, track.turnarounds.filter(t => t.y >= deck.fill && here(clamp(t.s, first, last - 1))).map(t => ({ s: t.s, d: 0, y: 0, scale: [1.6, t.y - deck.thickness, 1.6] })));

  // Lamps: two arms on the middle wall of the deck, one arm at the edge of the road below. +x is left, +z forward.
  put(k.twin, steel, deckLampStations(track, lo, hi).map(s => ({ s, d: 0, y: track.deckY(s) + deck.barrier - 0.1 })));
  const at = (kind: string): Place[] => data.poles.filter(p => p.kind === kind).map(p => ({ s: p.s, d: p.side * data.pole.offset, y: 0, turn: p.side > 0 ? 0 : Math.PI }));
  put(k.lamp, steel, at('lamp'));

  // Traffic lights on a long arm, facing the traffic that comes.
  const lights = at('signal');
  put(k.signal, k.dark, lights);
  for (const l of k.lamps) put(l.geometry, l.material, lights, false);

  put(k.cone, orange, track.ramps.map(r => ({ s: r.start + r.dir * (gap - 1.5), d: r.side * (deck.halfWidth + 0.15), y: track.deckY(r.start + r.dir * gap) })));
  // Side streets cannot be driven: a row of posts says so.
  const posts: Place[] = [];
  for (const m of junctions.mouths) { if (m.s1 < lo || m.s0 >= hi || !track.roadAt(m.s0)) continue; const n = Math.max(2, Math.round((m.s1 - m.s0) / 1.7)); for (let i = 0; i <= n; i++) posts.push({ s: m.s0 + (m.s1 - m.s0) * i / n, d: m.side * (data.ground.halfWidth + 0.15), y: 0 }); }
  put(k.bollard, orange, posts);
  put(k.band, light, posts, false);
}
