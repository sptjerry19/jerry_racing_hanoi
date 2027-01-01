import { Group, type Material, type Mesh, type Object3D, type Scene, type Texture } from 'three';
import view from '../config/view.json';
import type { Job, Jobs } from '../core/Jobs';
import type { Base, Sign } from './CityView';
import type { Route } from '../track/Route';
import { roofs } from './houses';
import { cleared } from './landmarks';
import { RELIEF, reliefs, takenBy } from './relief';
import { cutOff } from './street-kit';
import { BLOCKS, type Detail, FULL, gapTo, type Manifest, MASS, NONE, reachFor, type TileInfo, urgency, wanted } from './tiles';
import { Loader, pauseAfter } from './tilesLoad';
import { blocksOf, joined, massOf, nameSigns, shopsOf } from './tilesMesh';
import { dropSheet, SignSheet } from './tilesSigns';
import type { Solids } from './tilesSolid';

interface TileFile { buildings: number[][]; signs: Sign[]; fronts: number[][] }
interface Tile {
  info: TileInfo; data?: TileFile; now: Detail; goal: Detail; busy: boolean;
  /** Towers as plain blocks, always there while the textured ones are not. */
  towers?: Mesh; mass?: Mesh | null; blocks?: Group; full?: Group; signs?: Mesh | null;
  /** When full detail was first asked for, ms. */
  asked: number;
  /** Already counted as late on this approach. */
  late: boolean;
}
const middle = (b: number[]): [number, number] => { let x = 0, z = 0; for (let i = 4; i < b.length; i += 2) { x += b[i]; z += b[i + 1]; } return [x * 2 / (b.length - 4), z * 2 / (b.length - 4)]; };
/** Houses whose roofs are built in one go. */
const SLICE = 30;
const ROOT = `${import.meta.env.BASE_URL}map/`;

/** Ask for a file until it comes. */
async function steady<T>(url: string): Promise<T> {
  for (let tries = 1; ; tries++) {
    try {
      const answer = await fetch(url, { cache: 'no-cache', signal: AbortSignal.timeout(view.load.timeout * 1000) });
      if (!answer.ok) throw new Error(String(answer.status));
      return await answer.json() as T;
    } catch (error) { console.info(`map: ${url} failed (${error}), attempt ${tries}`); }
    await new Promise(r => setTimeout(r, pauseAfter(tries) * 1000));
  }
}

/** Keeps the houses round the car on the screen: loads their tiles, builds them a little per frame, and frees what lies far behind. */
export class TilesView {
  manifest?: Manifest;
  /** Every tile that should show full detail does. */
  ready = false;
  /** Nothing is left to load or build here. */
  settled = false;
  /** Tiles in full detail, and how many there should be. */
  progress: [number, number] = [0, 1];
  /** Tiles that the car came within 100 m of before they had their facades. */
  late = 0;
  /** Seconds from wanting full detail to seeing it, one per tile. */
  readonly delays: number[] = [];
  private tiles: Tile[] = [];
  private delay = 0.5;
  private building = 0;
  readonly loader = new Loader(ROOT, () => this.manifest!.version, (file, data) => this.got(file, data as TileFile));

  constructor(private readonly scene: Scene, private readonly jobs: Jobs, private readonly solids: Solids, private readonly route: Route, private readonly upload: (t: Texture) => void) {}

  /** Get the list of tiles and what is always there. */
  async open(): Promise<Base> {
    const manifest = await steady<Manifest>(`${ROOT}manifest.json`), city = await steady<Base>(`${ROOT}${manifest.base.file}?v=${manifest.version}`);
    this.tiles = manifest.tiles.map(info => ({ info, now: NONE, goal: NONE, busy: false, asked: 0, late: false }));
    this.manifest = manifest;
    for (const t of this.tiles) if (city.towers[t.info.s]) this.jobs.add(this.skyline(t, city.towers[t.info.s]));
    return city;
  }
  /** Blocks beside the road. Not needed to drive, so nobody waits for them. */
  async roadside(): Promise<number[][]> {
    const { roadside, version } = this.manifest!;
    return (await steady<{ buildings: number[][] }>(`${ROOT}${roadside.file}?v=${version}`)).buildings;
  }

  /** Every frame, with the viewer's station, direction of travel along the road and speed in m/s. */
  update(at: { s: number; dir: number }, speed: number, look: { blocks: number; mass: number }, now: number): void {
    if (!this.manifest) return;
    const { length } = this.manifest, reach = reachFor(look, speed, this.delay), files: { file: string; rank: number }[] = [], raise: { tile: Tile; rank: number }[] = [];
    let full = 0, asked = 0; this.settled = true;
    for (const t of this.tiles) {
      const goal = t.goal = wanted(t.info.s, length, at, t.now, reach), { gap, ahead } = gapTo(t.info.s, length, at.s, at.dir);
      if (goal === FULL) { asked++; if (t.now === FULL) full++; else if (!t.asked) t.asked = now; } else t.asked = 0;
      if (gap > 200) t.late = false; else if (!t.late && ahead && gap < 100 && t.now < BLOCKS) { t.late = true; this.late++; }
      if (goal === NONE) { if (t.data && !t.busy) this.drop(t); continue; }
      if (goal === t.now) continue;
      this.settled = false;
      const rank = urgency(t.info.s, length, at);
      if (!t.data) files.push({ file: t.info.file, rank }); else if (!t.busy) raise.push({ tile: t, rank });
    }
    this.ready = full === asked; this.progress = [full, asked];
    this.loader.update(files.sort((a, b) => a.rank - b.rank).map(f => f.file), now);
    // Two at a time, so that the order can still change as the car moves.
    raise.sort((a, b) => a.rank - b.rank);
    for (const { tile, rank } of raise) { if (this.building >= 2) break; tile.busy = true; this.building++; this.jobs.add(this.change(tile), rank < view.load.ahead); }
  }

  private got(file: string, data: TileFile): void {
    const t = this.tiles.find(t => t.info.file === file)!;
    // Hand-made landmarks stand in for the map's blocks.
    t.data = {
      buildings: data.buildings.filter(b => !cleared(middle(b))),
      signs: data.signs.filter(s => !cleared([s.x - s.nx, s.z - s.nz])), fronts: data.fronts.filter(([x, z, nx, nz]) => !cleared([x - nx, z - nz])),
    };
    this.solids.set(t.info.s, t.data.buildings.map(b => ({ ring: b.slice(4), base: b[1], top: b[2] })));
  }

  private *skyline(t: Tile, towers: number[][]): Job {
    const mesh = massOf(towers.filter(b => !cleared(middle(b))));
    if (mesh) { t.towers = mesh; mesh.name = 'tile-towers'; mesh.visible = t.now < BLOCKS; this.scene.add(mesh); }
    yield;
  }

  /** Bring a tile to the detail it should have. What it showed before stays until the new part stands. */
  private *change(t: Tile): Job {
    try {
      const { goal } = t, { buildings, signs, fronts } = t.data!, group = (parts: (Object3D | null)[]) => { const g = new Group(); for (const p of parts) if (p) g.add(p); g.matrixAutoUpdate = false; g.name = 'tile'; this.scene.add(g); return g; };
      if (goal === MASS && !t.mass) { const low = buildings.filter(b => b[2] <= view.tiles.tall); t.mass = massOf(low); if (t.mass) this.scene.add(t.mass); }
      if (goal >= BLOCKS && !t.blocks) { t.blocks = group(blocksOf(buildings)); if (t.now < BLOCKS) this.show(t, BLOCKS); yield; }
      if (goal === FULL && !t.full) {
        const sheet = new SignSheet();
        nameSigns(sheet, signs);
        const shops = shopsOf(sheet, fronts), tops: Mesh[] = [], fine: Mesh[] = [];
        yield;
        const near = (x: number, z: number) => Math.abs(this.route.project(x, z, t.info.s).d) < view.tiles.roofs;
        for (let i = 0; i < buildings.length; i += SLICE) { tops.push(...roofs({ buildings: buildings.slice(i, i + SLICE) }, near).map(p => p.mesh)); yield; }
        const taken = takenBy(signs, fronts), road = (x: number, z: number) => { const { s, d } = this.route.project(x, z, t.info.s), p = this.route.toWorld(s, 0); return { far: Math.abs(d), x: p.x, z: p.z }; };
        for (const m of reliefs(buildings, taken, road)) { if (m) fine.push(m); yield; }
        const relief = joined(fine), spot = this.route.toWorld(t.info.s + this.manifest!.length / 2, 0); relief?.geometry.translate(-spot.x, 0, -spot.z);
        t.signs = sheet.finish();
        if (t.signs) { yield; this.upload((t.signs.material as Material & { map: Texture }).map); yield; }
        t.full = group([shops, t.signs, joined(tops), relief && cutOff(spot, [relief], RELIEF)]);
      }
      this.show(t, goal);
      if (goal === FULL) {
        const seconds = t.asked ? (performance.now() - t.asked) / 1000 : 0;
        if (seconds) { this.delays.push(seconds); this.delay += (seconds - this.delay) * 0.2; }
      }
    } catch (error) {
      // Leave the tile as it is instead of trying the same again every frame.
      console.error(error); t.now = t.goal;
    } finally { t.busy = false; this.building--; }
  }
  private show(t: Tile, detail: Detail): void {
    t.now = detail;
    if (t.towers) t.towers.visible = detail < BLOCKS;
    if (detail < FULL && t.full) { this.free(t.full); t.full = undefined; if (t.signs) dropSheet(t.signs); t.signs = undefined; }
    if (detail < BLOCKS && t.blocks) { this.free(t.blocks); t.blocks = undefined; }
    if (detail !== MASS && t.mass !== undefined) { if (t.mass) this.free(t.mass); t.mass = undefined; }
  }
  private drop(t: Tile): void { this.show(t, NONE); t.data = undefined; this.solids.delete(t.info.s); }
  /** Materials are shared; only the tile's own geometry goes. */
  private free(o: Object3D): void {
    this.scene.remove(o);
    o.traverse(m => { if ('geometry' in m) (m as Mesh).geometry.dispose(); });
  }
}
