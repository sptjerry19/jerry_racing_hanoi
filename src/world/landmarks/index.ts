import { type Group, Mesh, type MeshStandardMaterial, type Scene, type Texture } from 'three';
import view from '../../config/view.json';
import type { Job, Jobs } from '../../core/Jobs';
import type { Solid } from '../tilesSolid';
import { dropSheet, SignSheet } from '../tilesSigns';
import { FarModels } from './far';
import { drawSkin, inside, Kit, type Landmark3D, skinsLater, type Spot } from './kit';
import { SOUTH_LONG } from './linhdam-south-long';
import { MAIDICH } from './maidich';
import { MIDDLE } from './middle';
import { NORTH } from './north';
import { PHAMVANDONG } from './phamvandong';
import { SOUTH } from './south';
import { THANGLONG } from './thanglong';

export const LANDMARKS: Landmark3D[] = [...NORTH, ...MIDDLE, ...SOUTH, ...THANGLONG, ...MAIDICH, ...PHAMVANDONG, ...SOUTH_LONG];

/** True where a landmark's own model stands instead of the map's block. */
export const cleared = (p: Spot): boolean => LANDMARKS.some(l => l.clear.some(r => inside(p, r)));
/** The same outlines, for the camera to stay out of. */
export const outlines = (): Solid[] => LANDMARKS.flatMap(l => l.clear.map(r => ({ ring: r.flat(), base: 0, top: Infinity })));

interface Item { from: Landmark3D; /** Number of the plain model. */ far?: number; near?: Group; signs?: Mesh; busy: boolean; /** Height of the far model. */ top: number }

/** The hand-made places. Their plain models always stand; the near ones are built when the car comes close and freed behind it. */
export class LandmarkView {
  private readonly items: Item[];
  private scene?: Scene;
  private readonly plain = new FarModels();
  /** 0: plain models still to be made, 1: being put together, 2: standing. */
  private stage: 0 | 1 | 2 = 0;
  /** Models that use each drawn facade, so its picture leaves the graphics card with the last of them. */
  private readonly users = new Map<MeshStandardMaterial, number>();

  constructor(list: Landmark3D[]) { this.items = list.map(from => ({ from, busy: false, top: 0 })); }
  /** Where the models are to stand. Nothing is built before. */
  open(scene: Scene): void { this.scene = scene; }

  /** True when every place has at least its plain model. */
  get ready(): boolean { return this.stage === 2; }
  /** Which models of a place are to be seen, by its number in the list. */
  seen(place: number): { far: boolean; near: boolean } { const i = this.items[place]; return { far: i.far !== undefined && this.plain.shown(i.far), near: !!i.near?.visible }; }
  /** To compile before the start, so that near models come into view without a hitch. */
  get samples(): Scene { return this.plain.samples; }
  /** Near models that stand now. */
  get near(): number { return this.items.filter(i => i.near?.visible).length; }

  /**
   * Choose models for a viewer at (x, z). `scale` stretches the distances; `upload` sends a picture to the
   * graphics card ahead of its first use. True when nothing is left to build.
   */
  update(x: number, z: number, scale: number, jobs: Jobs, upload: (t: Texture) => void): boolean {
    if (!this.scene) return false;
    const { near, hold, keep } = view.landmarks;
    if (this.stage < 2) {
      for (const i of this.items) if (!i.busy && i.far === undefined) { i.busy = true; jobs.add(this.outline(i)); }
      if (!this.stage && this.items.every(i => i.far !== undefined)) { this.stage = 1; jobs.add(this.together(this.scene)); }
      return false;
    }
    let settled = true;
    for (const i of this.items) {
      if (i.busy) { settled = false; continue; }
      const away = Math.hypot(i.from.x - x, i.from.z - z), reach = near * scale + i.top;
      if (i.near) {
        // The model that stands keeps standing a little longer than it took to appear.
        const show = away < reach + (i.near.visible ? hold : 0);
        if (show !== i.near.visible) { i.near.visible = show; this.plain.show(i.far!, !show); }
        if (away > reach + hold + keep) this.drop(i);
      } else if (away < reach + hold / 2) { i.busy = true; settled = false; jobs.add(this.build(i, this.scene, upload)); }
    }
    return settled;
  }

  private *outline(i: Item): Job {
    const kit = new Kit(null);
    i.from.far(kit);
    for (const m of kit.materials as MeshStandardMaterial[]) if (m.map) { drawSkin(m); this.users.set(m, (this.users.get(m) ?? 0) + 1); }
    const group = kit.finish(false);
    for (const m of group.children as Mesh[]) { const { center, radius } = m.geometry.boundingSphere!; m.geometry.computeBoundingBox(); i.top = Math.max(i.top, Math.min(center.y + radius, m.geometry.boundingBox!.max.y)); }
    i.far = this.plain.add((group.children as Mesh[]).map(m => ({ material: m.material as MeshStandardMaterial, geometry: m.geometry }))); i.busy = false;
    yield;
  }
  private *together(scene: Scene): Job { yield* this.plain.build(scene); this.stage = 2; }
  private *build(i: Item, scene: Scene, upload: (t: Texture) => void): Job {
    const sheet = new SignSheet(), kit = new Kit(sheet);
    skinsLater(() => i.from.near(kit));
    yield;
    const drawn = (kit.materials as MeshStandardMaterial[]).filter(m => m.map);
    for (const m of drawn) {
      const users = this.users.get(m) ?? 0;
      this.users.set(m, users + 1);
      if (drawSkin(m)) yield;
      if (!users) { upload(m.map!); yield; }
    }
    const signs = sheet.finish();
    if (signs) { yield; upload((signs.material as MeshStandardMaterial).map!); yield; }
    const group = kit.finish(true);
    if (signs) { group.add(signs); i.signs = signs; }
    group.name = 'landmark-near'; scene.add(group);
    i.near = group; i.busy = false;
    group.visible = true; this.plain.show(i.far!, false);
  }
  private drop(i: Item): void {
    this.scene!.remove(i.near!);
    if (i.signs) { dropSheet(i.signs); i.near!.remove(i.signs); i.signs = undefined; }
    for (const m of i.near!.children as Mesh<Mesh['geometry'], MeshStandardMaterial>[]) {
      m.geometry.dispose();
      if (!m.material.map) continue;
      const left = this.users.get(m.material)! - 1;
      this.users.set(m.material, left);
      if (!left) m.material.map.dispose();
    }
    i.near = undefined;
  }
}
/** The landmarks of the game. Game drives them with `update`. */
export const landmarks = new LandmarkView(LANDMARKS);
export const addLandmarks = (scene: Scene): void => landmarks.open(scene);
