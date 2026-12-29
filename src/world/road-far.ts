import { BufferGeometry, Float32BufferAttribute, Color, Mesh, MeshStandardMaterial } from 'three';
import type { Track } from '../track/Track';
import { plainUnder } from './road-deck';

/** Metres between two cross-sections, and between two piers that are drawn. */
const STEP = 25, PIER = 75;
const TAR = new Color('#55565a'), CONCRETE = new Color('#9c9a93');
let material: MeshStandardMaterial | null = null;

/** The road between `a` and `b` as it is seen from far off: a few faces in one mesh, its corners counted from `origin`. */
export function farRoad(track: Track, a: number, b: number, origin: { x: number; z: number }): Mesh {
  const { route, data } = track, { deck, ground } = data, position: number[] = [], colour: number[] = [];
  const out = deck.halfWidth + deck.rail, under = plainUnder(track);
  const at = (s: number, d: number, y: number) => { const p = route.toWorld(s, d); return [p.x - origin.x, y, p.z - origin.z]; };
  const quad = (c: Color, p: number[], q: number[], r: number[], t: number[]) => { for (const v of [p, q, r, q, t, r]) { position.push(v[0], v[1], v[2]); colour.push(c.r, c.g, c.b); } };
  const n = Math.max(1, Math.ceil((b - a) / STEP));
  for (let i = 0; i < n; i++) {
    const s = a + (b - a) * i / n, e = a + (b - a) * (i + 1) / n, y = track.deckY(s), z = track.deckY(e), mid = (s + e) / 2;
    const girders = under.some(([c, d]) => mid >= c && mid <= d), bank = track.deckY(mid) < deck.fill;
    const foot = (h: number) => bank ? -0.1 : girders ? h - deck.thickness : h - 0.35;
    quad(TAR, at(s, -deck.halfWidth, y), at(s, deck.halfWidth, y), at(e, -deck.halfWidth, z), at(e, deck.halfWidth, z));
    for (const side of [1, -1]) {
      const [p, q] = side > 0 ? [s, e] : [e, s], [u, v] = side > 0 ? [y, z] : [z, y];
      quad(CONCRETE, at(p, side * out, u + deck.barrier), at(p, side * out, foot(u)), at(q, side * out, v + deck.barrier), at(q, side * out, foot(v)));
      // The parapet seen from the road, on the far side.
      quad(CONCRETE, at(q, side * deck.halfWidth, v + deck.barrier), at(q, side * deck.halfWidth, v), at(p, side * deck.halfWidth, u + deck.barrier), at(p, side * deck.halfWidth, u));
    }
    if (!bank && girders) quad(CONCRETE, at(s, out, foot(y)), at(s, -out, foot(y)), at(e, out, foot(z)), at(e, -out, foot(z)));
    if (track.roadAt(mid)) for (const side of [1, -1]) {
      const [d0, d1] = side > 0 ? [track.medianEdge(side, mid), ground.roadOuter] : [-ground.roadOuter, -track.medianEdge(side, mid)];
      quad(TAR, at(s, d0, 0.002), at(s, d1, 0.002), at(e, d0, 0.002), at(e, d1, 0.002));
    }
  }
  let last = -Infinity;
  for (const s of track.piers) {
    if (s < a || s >= b || s - last < PIER - 1 || !under.some(([c, d]) => s >= c && s <= d)) continue;
    last = s;
    const top = track.deckY(s) - deck.thickness, ring = [[-1.2, -1.75], [1.2, -1.75], [1.2, 1.75], [-1.2, 1.75]];
    ring.forEach(([ds, d], k) => { const [es, e] = ring[(k + 1) % 4]; quad(CONCRETE, at(s + es, e, top), at(s + es, e, 0), at(s + ds, d, top), at(s + ds, d, 0)); });
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3)); g.setAttribute('color', new Float32BufferAttribute(colour, 3));
  g.computeVertexNormals();
  const mesh = new Mesh(g, material ??= new MeshStandardMaterial({ vertexColors: true, roughness: 0.93 }));
  mesh.name = 'road-far'; mesh.position.set(origin.x, 0, origin.z); mesh.receiveShadow = false; mesh.matrixAutoUpdate = false; mesh.updateMatrix();
  return mesh;
}
