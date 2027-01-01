import { Color, type BufferGeometry, Group, InstancedBufferAttribute, InstancedMesh, type Material, Matrix4, type PerspectiveCamera, Quaternion, Vector3 } from 'three';
import type { Stand } from './street-kit';
import { SEEN } from './street-plan';

/** Things drawn from one geometry, the ones of `key`, shown to a viewer between `from` and `to` metres. */
export interface Pool { key: string; geometry: BufferGeometry; material: Material; from: number; to: number; shadow: boolean }
interface Kept extends Pool { mesh: InstancedMesh; room: number }
/** The stands of one chunk, ready to copy, with a circle round them. */
interface Batch { x: number; z: number; r: number; at: Record<string, { stands: Stand[]; matrices: Float32Array; colours: Float32Array }> }

/**
 * Everything repeated along the road, one draw call a pool: the pools are filled again as the viewer moves,
 * with what is in reach and in view. So a tree changes its model by its own distance, not a whole street at once.
 * Chunks of the road hand their stands in and take them back.
 */
export class Crowd extends Group {
  private readonly pools: Kept[];
  private readonly batches = new Map<number, Batch>();
  private readonly at = new Vector3(Infinity);
  private readonly gaze = new Vector3();
  private fov = 0;
  private stale = false;

  constructor(pools: Pool[]) {
    super();
    this.pools = pools.map(p => { const kept = { ...p, mesh: null as unknown as InstancedMesh, room: 0 }; this.resize(kept, 512); return kept; });
    this.matrixAutoUpdate = false;
  }

  private resize(p: Kept, room: number): void {
    if (p.mesh) { this.remove(p.mesh); p.mesh.dispose(); }
    const mesh = new InstancedMesh(p.geometry, p.material, room);
    mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(room * 3), 3);
    mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false; mesh.castShadow = p.shadow; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
    this.add(mesh);
    p.mesh = mesh; p.room = room;
  }

  /** Stands of one chunk, by the key of their pools. */
  put(id: number, stands: Record<string, Stand[]>): void {
    const m = new Matrix4(), turn = new Quaternion(), up = new Vector3(0, 1, 0), white = new Color(1, 1, 1), at: Batch['at'] = {};
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [key, list] of Object.entries(stands)) {
      const matrices = new Float32Array(list.length * 16), colours = new Float32Array(list.length * 3);
      list.forEach((q, i) => {
        const size = q.size ?? 1;
        m.compose(new Vector3(q.x, q.y ?? 0, q.z), turn.setFromAxisAngle(up, q.turn), new Vector3(size, size * (q.tall ?? 1), size)).toArray(matrices, i * 16);
        (q.wash ?? white).toArray(colours, i * 3);
        x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z);
      });
      at[key] = { stands: list, matrices, colours };
    }
    this.batches.set(id, { x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, z1 - z0) / 2, at });
    for (const p of this.pools) { const n = this.total(p.key); if (n > p.room) this.resize(p, Math.ceil(n * 1.5)); }
    this.stale = true;
  }
  drop(id: number): void { if (this.batches.delete(id)) this.stale = true; }
  private total(key: string): number { let n = 0; for (const b of this.batches.values()) n += b.at[key]?.stands.length ?? 0; return n; }
  /** How many stands are held, and room for how many instances. */
  get held(): { stands: number; room: number } { return { stands: this.pools.reduce((n, p) => n + this.total(p.key), 0), room: this.pools.reduce((n, p) => n + p.room, 0) }; }

  /** Fill the pools for a camera. */
  fill(camera: PerspectiveCamera): void {
    const e = camera.matrixWorld.elements, x = e[12], z = e[14], size = Math.hypot(e[8], e[10]) || 1, fx = -e[8] / size, fz = -e[10] / size;
    if (!this.stale && Math.hypot(x - this.at.x, z - this.at.z) < SEEN.step && fx * this.gaze.x + fz * this.gaze.z > 0.994 && camera.fov === this.fov) return;
    this.at.set(x, 0, z); this.gaze.set(fx, 0, fz); this.fov = camera.fov; this.stale = false;
    // Half the width of the view, with room for what turns into it before the next filling.
    const edge = Math.cos(Math.min(Math.PI, Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect) + 0.2));
    for (const p of this.pools) {
      const { mesh } = p, to = mesh.instanceMatrix.array as Float32Array, tint = mesh.instanceColor!.array as Float32Array;
      let n = 0;
      for (const batch of this.batches.values()) {
        const held = batch.at[p.key];
        if (!held || Math.hypot(batch.x - x, batch.z - z) > p.to + batch.r) continue;
        const { stands, matrices, colours } = held;
        for (let i = 0; i < stands.length; i++) {
          const q = stands[i], dx = q.x - x, dz = q.z - z, far = Math.hypot(dx, dz);
          if (far < p.from || far >= p.to || (far > SEEN.around && dx * fx + dz * fz < edge * far)) continue;
          for (let k = 0; k < 16; k++) to[n * 16 + k] = matrices[i * 16 + k];
          for (let k = 0; k < 3; k++) tint[n * 3 + k] = colours[i * 3 + k];
          n++;
        }
      }
      mesh.count = n; mesh.visible = n > 0;
      // Only what is shown goes to the graphics card, not the room for more.
      for (const [list, size] of [[mesh.instanceMatrix, 16], [mesh.instanceColor!, 3]] as const) { list.clearUpdateRanges(); if (n) { list.addUpdateRange(0, n * size); list.needsUpdate = true; } }
    }
  }
}
