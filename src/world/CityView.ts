import { Color, type Material, MeshStandardMaterial, type Scene, ShapeUtils, Vector2 } from 'three';
import { cleared } from './landmarks';
import { Batch, flat, nameSigns } from './tilesMesh';
import { SignSheet } from './tilesSigns';

/** A name on a wall: text, kind of place, middle of the wall, the way it faces, its width, height of the house. */
export interface Sign { t: string; k: string; x: number; z: number; nx: number; nz: number; w: number; h: number; row?: number }
/** A place worth pointing out. `s`, `d` are its place along the road. */
export interface Landmark { t: string; x: number; z: number; h: number; s: number; d: number; v: number }
/** public/map/base.json: the part of the surroundings that is always there. Houses come with their tiles (TilesView). */
export interface Base {
  streets: { w: number; p: number[] }[];
  water: number[][];
  green: number[][];
  /** Names on towers. */
  signs: Sign[];
  /** Low houses on the road without a known name: x, z, direction, width. */
  fronts: number[][];
  labels: Landmark[];
  /** Towers by the first station of their tile. Kind, base, top, seed 0-999, then x, z of each corner. */
  towers: Record<string, number[][]>;
}
/** With the blocks that have a corner within 120 m of the centre line (public/map/roadside.json), for keeping street life out of them. */
export interface City extends Base { buildings: number[][] }

/** Pushes flat layers apart in depth, so they do not flicker far away. */
export const layer = (n: number) => ({ polygonOffset: true, polygonOffsetFactor: n, polygonOffsetUnits: n * 4 });

/** Side streets, water, parks and the names on the towers. */
export function buildCity(scene: Scene, city: Base): void {
  const area = (shapes: number[][], y: number, material: Material) => {
    const b = new Batch(), white = new Color(1, 1, 1);
    for (const corners of shapes) {
      const ring: Vector2[] = [];
      for (let i = 0; i < corners.length; i += 2) ring.push(new Vector2(corners[i], corners[i + 1]));
      flat(b, ShapeUtils.area(ring) < 0 ? ring.reverse() : ring, y, white, true);
    }
    if (!b.empty) scene.add(b.mesh(material, false));
  };
  area(city.green, -0.045, new MeshStandardMaterial({ color: '#6f8f55', roughness: 1, ...layer(3) }));
  area(city.water, -0.035, new MeshStandardMaterial({ color: '#47707a', roughness: 0.12, metalness: 0.1, ...layer(2) }));
  const tar = new Batch(), grey = new Color('#6e7072');
  for (const { w, p } of city.streets) for (let i = 0; i + 3 < p.length; i += 2) {
    const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], size = Math.hypot(dx, dz);
    if (size < 0.1) continue;
    const fx = dx / size, fz = dz / size, h = w / 2, lap = Math.min(h * 0.5, 3);
    const corner = (end: number, side: number) => [p[i] + (end ? dx : 0) + fx * (end ? lap : -lap) - fz * h * side, p[i + 1] + (end ? dz : 0) + fz * (end ? lap : -lap) + fx * h * side];
    for (const [e, s] of [[0, -1], [0, 1], [1, -1], [0, 1], [1, 1], [1, -1]]) { const [x, z] = corner(e, s); tar.point(x, -0.02, z, 0, 1, 0, 0, 0, grey); }
  }
  scene.add(tar.mesh(new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, ...layer(1), side: 2 }), false));
  const names = new SignSheet();
  nameSigns(names, city.signs.filter(s => !cleared([s.x - s.nx, s.z - s.nz])));
  const boards = names.finish();
  if (boards) scene.add(boards);
}
