import { type BufferGeometry, Euler, InstancedMesh, type Material, Matrix4, Quaternion, type Object3D, Vector3 } from 'three';
import type { Route } from '../track/Route';

/** Where a repeated object stands: station, metres right of the centre line, height. `turn` is relative to the road. */
export type Place = { s: number; d: number; y: number; scale?: [number, number, number]; turn?: number };

/** One instanced mesh per 500 m of road, so what is out of sight is skipped. */
export const placer = (scene: Object3D, route: Route) => (geometry: BufferGeometry, material: Material, places: Place[], cast = true): void => {
  const stretches = new Map<number, Place[]>();
  for (const p of places) { const k = Math.floor(p.s / 500), list = stretches.get(k); if (list) list.push(p); else stretches.set(k, [p]); }
  for (const list of stretches.values()) {
    const mesh = new InstancedMesh(geometry, material, list.length), m = new Matrix4();
    list.forEach((p, i) => {
      const at = route.toWorld(p.s, p.d);
      mesh.setMatrixAt(i, m.compose(new Vector3(at.x, p.y, at.z), new Quaternion().setFromEuler(new Euler(0, at.heading + (p.turn ?? 0), 0)), new Vector3(...(p.scale ?? [1, 1, 1]))));
    });
    mesh.castShadow = cast; mesh.receiveShadow = true; mesh.computeBoundingSphere();
    scene.add(mesh);
  }
};
