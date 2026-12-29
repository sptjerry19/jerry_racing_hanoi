import { Color, type MeshStandardMaterial as Standard, MeshStandardMaterial, type Object3D, Scene, ShapeUtils, SpotLight, type InstancedMesh, type Sphere, Vector2, type WebGLRenderer } from 'three';
import setup from '../config/sky.json';
import type { Jobs } from '../core/Jobs';
import type { Track } from '../track/Track';
import { type Base, buildCity, layer } from './CityView';
import { Lamps } from './lamps';
import { addLandmarks } from './landmarks';
import { nightfall } from './night';
import { Rain } from './rain';
import { RoadChunks } from './road-chunks';
import { roadMaterials, RoadPens } from './road-pens';
import { drawSigns } from './road-signs';
import { drawLand, openCuts } from './road-underpass';
import type { Sky } from './sky-state';
import { soaked, SkyView } from './SkyView';
import { Batch, flat, materials } from './tilesMesh';

export { ownUnderside } from './road-deck';

/** How near its poles and arms have to be to be drawn, metres. */
const SIGNS = 2000;
interface Water { areas: { name: string; ring: number[]; holes?: number[][] }[] }

/** The car as the sky and the lamps see it. */
export interface Rider { x: number; y: number; z: number; s: number; heading: number; vx: number; vz: number; /** 0 open sky, 1 under the elevated road. */ covered: number; inside: boolean }

/** Picture of a Track, built from the same numbers the collisions use, with its light and weather. */
export class WorldView {
  readonly scene = new Scene();
  readonly sky: SkyView;
  private readonly lamps: Lamps;
  private readonly chunks: RoadChunks;
  /** Parts of the signs that are hidden when far off. */
  private readonly signs: { o: Object3D; sphere: Sphere }[] = [];
  private readonly rain = new Rain();
  private readonly beam = new SpotLight('#fff2dc', 0, 170, 0.55, 1, 1.5);
  /** Road surfaces that turn dark and shiny in the rain, with how they look dry. */
  private readonly soak: { m: Standard; share: number; roughness: number; dry: Color }[] = [];
  private wet = -1;
  private readonly drops = new Color();
  private cover = 0;

  constructor(private readonly track: Track, private readonly renderer: WebGLRenderer) {
    // Every light and every kind of weather is there from the beginning: a light that comes later makes all shaders compile again.
    this.sky = new SkyView(this.scene, renderer);
    this.lamps = new Lamps(this.scene);
    this.road();
    this.chunks = new RoadChunks(track, this.scene, this.lamps);
    this.scene.add(this.rain.mesh, this.beam, this.beam.target);
  }

  /** Add what is always there around the road, once its file has arrived. */
  addCity(city: Base): void {
    buildCity(this.scene, openCuts(city)); addLandmarks(this.scene);
    this.water().catch(e => console.warn('water.json:', e));
  }

  /** Keep the road in detail round the station `s` of the viewer; `jobs` spreads the building over frames. */
  roam(s: number, jobs: Jobs): void { this.chunks.roam(s, jobs); }

  /** Keep the shadows and the sky around the viewer. */
  follow(x: number, y: number, z: number): void {
    this.sky.follow(x, y, z);
    for (const { o, sphere } of this.signs) o.visible = Math.hypot(sphere.center.x - x, sphere.center.z - z) < SIGNS + sphere.radius;
  }

  /** The rivers and lakes of public/map/water.json, when the map has that file: calm water under the sky, one mesh. */
  private async water(): Promise<void> {
    const reply = await fetch(`${import.meta.env.BASE_URL}map/water.json`);
    // A server without the file may answer with the page of the game.
    if (!reply.ok || !reply.headers.get('content-type')?.includes('json')) return;
    const { areas } = await reply.json() as Water, batch = new Batch(), white = new Color(1, 1, 1);
    const points = (flat: number[]) => Array.from({ length: flat.length / 2 }, (_, i) => new Vector2(flat[i * 2], flat[i * 2 + 1]));
    const turned = (ring: Vector2[], clockwise: boolean) => ShapeUtils.area(ring) < 0 === clockwise ? ring : ring.reverse();
    for (const area of areas) {
      const ring = turned(points(area.ring), false), holes = (area.holes ?? []).map(h => turned(points(h), true));
      if (!holes.length) { flat(batch, ring, -0.035, white, true); continue; }
      const all = [ring, ...holes].flat();
      for (const [a, b, c] of ShapeUtils.triangulateShape(ring, holes)) flat(batch, turned([all[a], all[b], all[c]], false), -0.035, white, true);
    }
    if (!batch.empty) this.scene.add(batch.mesh(new MeshStandardMaterial({ color: '#47707a', roughness: 0.12, metalness: 0.1, ...layer(2) }), false));
  }

  /** Put the light and the weather on everything. `scale`: pixels that a metre fills at one metre from the camera. */
  weather(sky: Sky, dt: number, car: Rider, scale: number): void {
    this.sky.update(sky, dt); this.renderer.toneMappingExposure = sky.exposure;
    nightfall.value = sky.rooms * 0.95;
    materials().fronts.emissiveIntensity = sky.rooms * 0.75;
    this.lamps.update(sky.lit, Math.min(1, sky.gloom * 0.8), sky.wet, car, scale);
    this.cover += (car.covered - this.cover) * Math.min(1, dt * 5);
    this.drops.setRGB(...sky.haze).multiplyScalar(1.15).addScalar(0.05 + sky.flash * 0.5);
    this.rain.update(dt, sky.rain * (1 - this.cover), sky.wind, car.vx, car.vz, car.inside, this.drops);
    const sin = Math.sin(car.heading), cos = Math.cos(car.heading), { beam } = this;
    beam.position.set(car.x + sin * 1.9, car.y + 0.75, car.z + cos * 1.9); beam.target.position.set(car.x + sin * 40, car.y - 0.9, car.z + cos * 40);
    beam.intensity = sky.lit * setup.lamps.beam;
    if (Math.abs(sky.wet - this.wet) > 0.004) {
      this.wet = sky.wet;
      for (const { m, share, roughness, dry } of this.soak) { m.roughness = soaked(roughness, sky.wet, share); m.color.copy(dry).multiplyScalar(1 - setup.wet.dark * sky.wet * share); }
    }
  }

  /** What is there from the start whatever the viewer does: the land, the streets that dive or fly near the junctions, the signs. */
  private road(): void {
    const { scene, track } = this, pens = new RoadPens(track.route);
    drawLand(scene, track, pens, new MeshStandardMaterial({ color: '#a5a294', roughness: 1, ...layer(5) }));
    for (const step = pens.finish(scene); !step.next().done;);
    const stage = new Scene();
    drawSigns(stage, track);
    for (const o of stage.children) {
      const mesh = o as InstancedMesh;
      if (mesh.isInstancedMesh) this.signs.push({ o, sphere: mesh.boundingSphere!.clone() });
    }
    scene.add(...stage.children);
    const materials = roadMaterials();
    for (const [name, share] of [['tar', 1], ['shoulder', 1], ['white', 0.8], ['joint', 1], ['concrete', 0.45], ['paving', 0.7]] as const) { const m = materials[name]; this.soak.push({ m, share, roughness: m.roughness, dry: m.color.clone() }); }
  }
}
