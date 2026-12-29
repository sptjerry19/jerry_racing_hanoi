import { Group, InstancedMesh, Matrix4, Mesh, Points, type Object3D, type Scene } from 'three';
import type { Job, Jobs } from '../core/Jobs';
import type { Track } from '../track/Track';
import type { LampPiece, Lamps } from './lamps';
import { drawDeck } from './road-deck';
import { farRoad } from './road-far';
import { drawFurniture } from './road-furniture';
import { drawGround } from './road-ground';
import { RoadPens } from './road-pens';

/** Length of one piece of road, and how near the viewer it is built, built at once after a jump, and dropped again; metres of station. */
const LENGTH = 500, NEAR = 700, AT_ONCE = 500, DROP = 1100, JUMP = 200;

interface Chunk { a: number; b: number; lo: number; hi: number; far: Mesh; group: Group | null; lamps: LampPiece | null; job: Job | null }

/**
 * The road in detail only round the viewer: built a piece at a time, a few milliseconds per frame, and given back when
 * it lies far behind. Everywhere else a plain far version stands. The corners of each piece are counted from its own
 * middle, so that nothing trembles far from the start.
 */
export class RoadChunks {
  private readonly chunks: Chunk[] = [];
  private last = NaN;

  constructor(private readonly track: Track, private readonly scene: Scene, private readonly lamps: Lamps) {
    const { from, to } = track.route, first = Math.floor(from / LENGTH), end = Math.ceil(to / LENGTH);
    for (let k = first; k < end; k++) {
      const a = Math.max(from, k * LENGTH), b = Math.min(to, (k + 1) * LENGTH), far = farRoad(track, a, b, this.middle(a, b));
      scene.add(far);
      this.chunks.push({ a, b, lo: k === first ? -Infinity : k * LENGTH, hi: k === end - 1 ? Infinity : (k + 1) * LENGTH, far, group: null, lamps: null, job: null });
    }
  }

  /** How many pieces stand in detail. */
  get built(): number { return this.chunks.filter(c => c.group).length; }

  /** The viewer is at station `s`. After a jump what lies close is built before this returns. */
  roam(s: number, jobs: Jobs): void {
    const jumped = !(Math.abs(s - this.last) < JUMP);
    this.last = s;
    const gap = (c: Chunk) => Math.max(c.a - s, s - c.b, 0), wanted: Chunk[] = [];
    for (const c of this.chunks) {
      const g = gap(c);
      if (g > DROP && (c.group || c.job)) this.drop(c);
      else if (g <= NEAR && !c.group) wanted.push(c);
    }
    for (const c of wanted.sort((p, q) => gap(p) - gap(q))) {
      const now = jumped && gap(c) <= AT_ONCE;
      if (!c.job) { c.job = this.build(c); if (!now) jobs.add(c.job, true); }
      if (now) while (!c.job!.next().done);
    }
  }

  private middle(a: number, b: number): { x: number; z: number } { const f = this.track.route.frame((a + b) / 2); return { x: Math.round(f.x), z: Math.round(f.z) }; }

  private *build(c: Chunk): Job {
    const { track } = this, group = new Group(), pens = new RoadPens(track.route, c.lo, c.hi);
    const steps = [drawDeck(group, track, pens), drawGround(track, pens), pens.finish(group)];
    // A piece that is no longer wanted gives up between two steps.
    const own = () => c.group === null && c.job !== null;
    for (const step of steps) while (!step.next().done) { yield; if (!own()) return discard(group); }
    drawFurniture(group, track, c.lo, c.hi);
    yield; if (!own()) return discard(group);
    const lamps = this.lamps.piece(track, c.lo, c.hi);
    yield; if (!own()) return discard(group);
    group.add(lamps.group);
    anchor(group, this.middle(c.a, c.b));
    this.scene.add(group);
    this.lamps.add(lamps);
    c.group = group; c.lamps = lamps; c.far.visible = false; c.job = null;
  }

  private drop(c: Chunk): void {
    if (c.lamps) this.lamps.remove(c.lamps);
    if (c.group) { this.scene.remove(c.group); discard(c.group); }
    c.group = null; c.lamps = null; c.job = null; c.far.visible = true;
  }
}

/** Gives back what a piece holds. Materials, and the geometries that are repeated, are shared and stay. */
function discard(group: Group): void {
  group.traverse(o => {
    if (o instanceof InstancedMesh) o.dispose();
    else if (o instanceof Mesh || o instanceof Points) o.geometry.dispose();
  });
}

/** Count every corner from `origin` and put the whole piece there: far from the middle of the world the eye would see it shake. */
function anchor(group: Group, { x, z }: { x: number; z: number }): void {
  const m = new Matrix4(), move = (o: Object3D) => {
    if (o instanceof InstancedMesh) {
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); m.elements[12] -= x; m.elements[14] -= z; o.setMatrixAt(i, m); }
      o.computeBoundingSphere();
    } else if (o instanceof Mesh || o instanceof Points) {
      if (o.position.x || o.position.z) { o.position.x -= x; o.position.z -= z; o.updateMatrix(); }
      else o.geometry.translate(-x, 0, -z);
    }
  };
  group.traverse(move);
  group.position.set(x, 0, z);
  group.updateMatrixWorld(true);
}
