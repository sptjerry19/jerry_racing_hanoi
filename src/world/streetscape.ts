import { BufferGeometry, Float32BufferAttribute, Group, InstancedMesh, LOD, Mesh, Scene, type MeshStandardMaterial, type Object3D, type PerspectiveCamera, type Texture } from 'three';
import type { Track } from '../track/Track';
import type { City } from './CityView';
import { SignPen } from './SignPen';
import { Crowd, type Pool } from './street-crowd';
import { cutOff, painted, repeat, Shape, solid, type Stand } from './street-kit';
import { hedge, leaves, tree, type TreeKind } from './street-leaves';
import { type Chunk, type Layout, StreetPlan, type Thing } from './street-layout';
import { Lots } from './street-lots';
import { LIFE, SEEN, STREAM } from './street-plan';
import { cuts, type Lake, type StreetCity } from './street-rules';
import * as things from './street-things';

/** Crown of a tree too far off for anything more: its height and half width. */
const BLOB: Partial<Record<TreeKind, [number, number]>> = { dome: [5.3, 2.7], dome2: [5.3, 2.7], dome3: [5.3, 2.7], tiers: [5.6, 2.4], palm: [3.6, 2], tall: [8, 3] };
const TREES: TreeKind[] = ['dome', 'dome2', 'dome3', 'tiers', 'palm', 'tall', 'scrub'];

interface Built { group: Group; own: { dispose(): void }[] }

/**
 * Trees, planting, ground and street life beside the road. Set dressing: nothing here can be hit.
 * Only the chunks of road round the camera stand: they are built a few milliseconds a frame, nearest first, and thrown
 * away far behind. A LOD only because the renderer asks every LOD to update itself before drawing.
 */
export class Streetscape extends LOD {
  /** Null until the water of the map has come. */
  private plan: StreetPlan | null = null;
  private readonly crowd: Crowd;
  private readonly built = new Map<number, Built>();
  private work: { chunk: Chunk; steps: Generator<void, void> } | null = null;
  private readonly hedge = hedge().geometry();
  private readonly holes = cuts();
  private station = 0;
  /** Everything round the camera stands. */
  ready = false;
  /** Longest single step of building so far, ms. */
  longest = 0;

  constructor(private readonly track: Track, city: StreetCity) {
    super();
    this.name = 'street';
    this.crowd = new Crowd(pools());
    this.crowd.name = 'street-crowd';
    this.add(this.crowd);
    this.samples(city);
    this.matrixAutoUpdate = false;
    if (city.lakes) this.begin(city);
    // Nothing is placed before it is known where the lakes are; a map without that file has none of its own.
    else void fetch(`${import.meta.env.BASE_URL}map/water.json`).then(r => r.ok ? r.json() as Promise<{ areas: Lake[] }> : { areas: [] }).catch(() => ({ areas: [] })).then(w => this.begin({ ...city, lakes: w.areas }));
  }

  private begin(city: StreetCity): void {
    this.plan = new StreetPlan(this.track, city);
    this.signs(this.plan);
  }

  override update(camera: PerspectiveCamera): void {
    const e = camera.matrixWorld.elements, x = e[12], z = e[14], { route } = this.track, last = route.frame(this.station);
    this.station = route.project(x, z, Math.hypot(x - last.x, z - last.z) < 300 ? this.station : undefined).s;
    this.tick(this.station, STREAM.budget);
    this.crowd.fill(camera);
  }

  /** Build towards what a viewer at station `s` should see, for about `budget` milliseconds; throw away what is far. */
  tick(s: number, budget: number): void {
    const { plan } = this;
    if (!plan) return;
    const away = (c: Chunk) => Math.max(0, c.s0 - s, s - c.s1), until = performance.now() + budget;
    for (const [index, built] of this.built) if (away(this.chunk(index)) > STREAM.keep) this.drop(index, built);
    if (this.work && away(this.work.chunk) > STREAM.keep) this.work = null;
    for (;;) {
      if (!this.work) {
        let next: Chunk | null = null;
        for (const c of plan.chunks) if (!this.built.has(c.index) && away(c) <= STREAM.reach && (!next || away(c) < away(next))) next = c;
        this.ready = !next;
        if (!next) return;
        this.work = { chunk: next, steps: this.make(next) };
      }
      const from = performance.now(), { done } = this.work.steps.next(), now = performance.now();
      this.longest = Math.max(this.longest, now - from);
      if (done) this.work = null;
      // Stop early when the next step would likely run over.
      if (now + (now - from) * 0.5 >= until) { this.ready = false; return; }
    }
  }

  /** Indices of the chunks that stand. */
  get standing(): number[] { return [...this.built.keys()].sort((a, b) => a - b); }
  get held(): { stands: number; room: number } { return this.crowd.held; }
  private chunk(index: number): Chunk { return this.plan!.chunks[index - this.plan!.chunks[0].index]; }

  private *make(chunk: Chunk): Generator<void, void> {
    const layout: Layout = yield* this.plan!.build(chunk), { route } = this.track, group = new Group(), own: Built['own'] = [];
    const add = (name: string, o: Object3D) => {
      o.name = `street-${name}`; group.add(o);
      o.traverse(c => { const m = c as Mesh; if (m.isMesh && m.geometry !== this.hedge) own.push(m.geometry); if ((c as InstancedMesh).isInstancedMesh) own.push(c as InstancedMesh); });
    };
    yield;
    for (const lots of layout.lots) {
      yield* lots.survey();
      yield;
      const ground = Lots.ground(route, [lots], this.holes), material = ground.material as MeshStandardMaterial;
      add('ground', ground);
      own.push(material, material.userData.plot as Texture);
      yield;
    }
    const middle = route.toWorld((chunk.s0 + chunk.s1) / 2, 0), small = new Shape(), fixed = new Shape(), stands: Record<string, Stand[]> = {}, hedges: Stand[] = [];
    let n = 0;
    for (const t of layout.things) {
      if (t.pool) (stands[t.pool] ??= []).push(t);
      else if (t.what === 'hedge') hedges.push(t);
      else if (t.shape) {
        if (t.fixed) fixed.put(t.shape, t.x, t.y ?? 0, t.z, t.turn); else small.put(t.shape, t.x - middle.x, t.y ?? 0, t.z - middle.z, t.turn);
        if (++n % 60 === 0) yield;
      }
    }
    for (const a of layout.awnings) small.put(things.awning(a.width, a.cloth, a.stripe), a.x - middle.x, 0, a.z - middle.z, a.turn);
    yield;
    for (const w of layout.wires) {
      if (w.fixed) things.wire(fixed.tint(w.colour), w.a, w.b, w.sag, w.r, w.steps);
      else things.wire(small.tint(w.colour), [w.a[0] - middle.x, w.a[1], w.a[2] - middle.z], [w.b[0] - middle.x, w.b[1], w.b[2] - middle.z], w.sag, w.r, w.steps);
      if (++n % 40 === 0) yield;
    }
    yield;
    if (!small.empty) add('small', cutOff(middle, [solid(small, painted)], LIFE.reach));
    yield;
    if (hedges.length) add('median', cutOff(middle, [repeat(this.hedge, leaves(), hedges, middle, false)], 520));
    if (!fixed.empty) { const mesh = solid(fixed, painted); mesh.matrixAutoUpdate = false; add('fixed', mesh); }
    // Far crowns of the same trees, for seeing them from a distance.
    const blobs = TREES.flatMap(kind => { const blob = BLOB[kind]; return blob ? (stands[kind] as Thing[] | undefined ?? []).map(t => { const size = t.size ?? 1, tall = t.tall ?? 1; return { x: t.x, z: t.z, turn: t.turn, y: blob[0] * size * tall, size: size * blob[1], tall: 0.95 * tall, wash: t.wash }; }) : []; });
    if (blobs.length) stands.blob = blobs;
    this.crowd.put(chunk.index, stands);
    group.updateMatrixWorld(true);
    this.add(group);
    this.built.set(chunk.index, { group, own });
  }

  private drop(index: number, { group, own }: Built): void {
    this.remove(group);
    for (const o of own) o.dispose();
    this.crowd.drop(index);
    this.built.delete(index);
  }

  /** The words of the whole road: few, and in one texture. */
  private signs(plan: StreetPlan): void {
    const pen = new SignPen(), stage = new Scene();
    for (const b of plan.boards) pen.board(b.text, b.look, b.at, b.height);
    pen.finish(stage);
    for (const o of [...stage.children]) { o.name = 'street-signs'; o.updateMatrixWorld(true); this.add(o); }
  }

  /** One of each material, too small to see, so that all shaders are prepared before the first chunk comes. */
  private samples(city: City): void {
    const tiny = () => { const g = new BufferGeometry(); for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]] as const) g.setAttribute(name, new Float32BufferAttribute(new Float32Array(3 * size), size)); return g; };
    const { route } = this.track, ground = Lots.ground(route, [new Lots(route, route.from, route.from + 10, { streets: [], water: [], green: [], buildings: city.buildings.slice(0, 0) })], this.holes);
    ground.geometry.setDrawRange(0, 0);
    const solidOne = new Mesh(tiny(), painted), row = new InstancedMesh(this.hedge, leaves(), 1);
    solidOne.castShadow = solidOne.receiveShadow = true; row.receiveShadow = true; row.count = 0;
    for (const o of [ground, solidOne, row]) { o.name = 'street-sample'; o.updateMatrixWorld(true); this.add(o); }
  }
}

/** Trees, motorbikes and cars, each model drawn once for the whole road. */
function pools(): Pool[] {
  const out: Pool[] = [];
  for (const kind of TREES) {
    const { near, far } = tree(kind);
    out.push({ key: kind, geometry: near.geometry(), material: leaves(), from: 0, to: SEEN.near, shadow: true },
      { key: kind, geometry: far.geometry(), material: leaves(), from: SEEN.near, to: SEEN.far, shadow: false });
  }
  const green = new Shape();
  green.tint('#60704a');
  const [top, bottom] = [[0, 1, 0], [0, -1, 0]], ring = [[1, 0, 0], [0, 0, -1], [-1, 0, 0], [0, 0, 1]];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % 4];
    for (const [p, q, r] of [[a, b, top], [b, a, bottom]]) for (const v of [p, q, r]) green.corner(v[0], v[1], v[2], v[0], v[1] * 0.8 + 0.25, v[2], 0.75, 0.25);
  });
  // Bushes are too low to be seen from further off: they have no blob.
  out.push({ key: 'blob', geometry: green.geometry(), material: leaves(), from: SEEN.far, to: SEEN.tree, shadow: false },
    { key: 'bike', geometry: things.bike().geometry(), material: painted, from: 0, to: SEEN.bike, shadow: true },
    { key: 'car', geometry: things.car().geometry(), material: painted, from: 0, to: SEEN.car, shadow: true });
  return out;
}

/** Adds the street life to the scene. It builds itself round whatever camera draws it. */
export function addStreetscape(scene: Scene, track: Track, city: StreetCity): Streetscape {
  const street = new Streetscape(track, city);
  scene.add(street);
  return street;
}
