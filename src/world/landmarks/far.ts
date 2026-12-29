import { BatchedMesh, type BufferGeometry, Matrix4, type Material, Scene } from 'three';
import type { Job } from '../../core/Jobs';
import { Kit } from './kit';

/** One surface of a plain model: what it is made of and its shape in world metres. */
export interface Part { material: Material; geometry: BufferGeometry }
const HERE = new Matrix4();

/** The plain models of all landmarks, drawn together: one draw call per material, whatever their number. */
export class FarModels {
  private readonly parts: Part[][] = [];
  /** One small mesh per material, drawn as the near models are. Batches use other shaders, so the near ones are compiled with these. */
  readonly samples = new Scene();
  private readonly drawn: { batch: BatchedMesh; at: number }[][] = [];

  /** Take a model in, before `build`. Returns the number to show and hide it by. */
  add(parts: Part[]): number { return this.parts.push(parts) - 1; }

  /** Put all models into the scene, shown. */
  *build(scene: Scene): Job {
    const groups = new Map<Material, { owner: number; geometry: BufferGeometry }[]>();
    this.parts.forEach((parts, owner) => { this.drawn[owner] = []; for (const { material, geometry } of parts) { const g = groups.get(material); if (g) g.push({ owner, geometry }); else groups.set(material, [{ owner, geometry }]); } });
    for (const [material, list] of groups) {
      const batch = new BatchedMesh(list.length, list.reduce((n, p) => n + p.geometry.getAttribute('position').count, 0), 0, material);
      for (const { owner, geometry } of list) {
        const at = batch.addInstance(batch.addGeometry(geometry));
        batch.setMatrixAt(at, HERE); this.drawn[owner].push({ batch, at });
        geometry.dispose();
      }
      this.samples.add(...new Kit(null).tri([0, 0, 0], [1, 0, 0], [0, 1, 0], material).finish(false).children);
      batch.name = 'landmark-far'; batch.matrixAutoUpdate = false;
      batch.sortObjects = false; batch.frustumCulled = false; // each model is still left out when it is out of view
      scene.add(batch);
      yield;
    }
    this.parts.length = 0;
  }
  show(model: number, visible: boolean): void { for (const { batch, at } of this.drawn[model]) batch.setVisibleAt(at, visible); }
  shown(model: number): boolean { return this.drawn[model]?.some(({ batch, at }) => batch.getVisibleAt(at)) ?? false; }
}
