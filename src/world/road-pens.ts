import { type BufferGeometry, type Material, Mesh, MeshStandardMaterial, type Object3D } from 'three';
import type { Route } from '../track/Route';
import { MeshPen } from './sweep';
import { grain } from './textures';

/** Paint lies on the asphalt: pull it towards the eye so it does not flicker. */
const paint = (color: string, lift = 2) => new MeshStandardMaterial({ color, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -lift, polygonOffsetUnits: -lift });
const makeMaterials = () => ({
  tar: new MeshStandardMaterial({ map: grain(98, 26, 6, [1.02, 1, 0.97]), roughness: 0.95 }),
  shoulder: new MeshStandardMaterial({ map: grain(134, 22, 6, [1.03, 1, 0.95]), roughness: 0.95 }),
  concrete: new MeshStandardMaterial({ map: grain(158, 22, 9, [1.02, 1, 0.95]), roughness: 0.92 }),
  paving: new MeshStandardMaterial({ map: grain(150, 26, 4, [1.06, 0.99, 0.92]), roughness: 1 }),
  grass: new MeshStandardMaterial({ map: grain(110, 60, 3, [0.92, 1, 0.6]), roughness: 1 }),
  hedge: new MeshStandardMaterial({ map: grain(84, 90, 1.6, [0.72, 1, 0.5]), roughness: 1 }),
  white: paint('#e4e3dc'), red: paint('#b5352b'), joint: paint('#2b2d30', 1),
  glow: new MeshStandardMaterial({ color: '#000', emissive: '#ff9c3f', emissiveIntensity: 1.6 }),
});
let shared: ReturnType<typeof makeMaterials> | null = null;
/** The materials of the road, one set for every piece of it. */
export const roadMaterials = () => shared ??= makeMaterials();
/** One pen per material of the road: everything drawn with a pen becomes one mesh. */
export class RoadPens {
  readonly tar: MeshPen; readonly shoulder: MeshPen; readonly concrete: MeshPen; readonly paving: MeshPen; readonly grass: MeshPen; readonly hedge: MeshPen;
  readonly white: MeshPen; readonly red: MeshPen; readonly joint: MeshPen; readonly glow: MeshPen;
  readonly materials = roadMaterials();

  /** `lo`, `hi`: the stations of the piece these pens draw. */
  constructor(route: Route, lo?: number, hi?: number) {
    const pen = () => new MeshPen(route, lo, hi);
    this.tar = pen(); this.shoulder = pen(); this.concrete = pen(); this.paving = pen(); this.grass = pen(); this.hedge = pen();
    this.white = pen(); this.red = pen(); this.joint = pen(); this.glow = pen();
  }

  /** Makes the meshes, one for each material that was drawn with; `yield` between them. */
  *finish(scene: Object3D): Generator<void, void, void> {
    for (const name of Object.keys(this.materials) as (keyof RoadPens['materials'])[]) {
      if (this[name].empty) continue;
      still(scene, this[name].build(), this.materials[name], name === 'tar' || name === 'concrete' || name === 'hedge');
      yield;
    }
  }
}

/** Adds a mesh that never moves. */
export function still(scene: Object3D, geometry: BufferGeometry, material: Material, cast = false, receive = true): Mesh {
  const m = new Mesh(geometry, material);
  m.castShadow = cast; m.receiveShadow = receive; m.matrixAutoUpdate = false; m.updateMatrix();
  scene.add(m);
  return m;
}
