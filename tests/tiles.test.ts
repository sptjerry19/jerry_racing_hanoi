import { describe, expect, it } from 'vitest';
import route from '../src/config/route.json';
import view from '../src/config/view.json';
import { LOOKS, QUALITIES } from '../src/core/Quality';
import { Track, trackData } from '../src/track/Track';
import { BLOCKS, type Detail, FULL, gapTo, MASS, NONE, reachFor, urgency, wanted } from '../src/world/tiles';
import { Loader } from '../src/world/tilesLoad';
import { base, manifest, mapFile, type TileFile, whole } from './map-files';

const reach = reachFor(LOOKS.high, 0, 0), LENGTH = view.tiles.length;
const at = (s: number, dir = 1) => ({ s, dir });

describe('which tiles to show', () => {
  it('wants full detail 300 m ahead and 150 m behind, then textured houses, then plain ones, then nothing', () => {
    const level = (from: number, dir = 1) => wanted(from, LENGTH, at(2000, dir), NONE, reach);
    expect(level(2000)).toBe(FULL); expect(level(2300)).toBe(FULL); expect(level(2400)).toBe(BLOCKS);
    expect(level(1800)).toBe(FULL); expect(level(1700)).toBe(BLOCKS);
    expect(level(1700, -1)).toBe(FULL); expect(level(2300, -1)).toBe(BLOCKS);       // the other way round when driving back
    expect(level(3200)).toBe(BLOCKS); expect(level(3300)).toBe(MASS); expect(level(4400)).toBe(MASS); expect(level(4500)).toBe(NONE);
  });
  it('lets go later than it takes, so a car that rocks on a limit builds nothing twice', () => {
    for (const from of [2300, 3200, 4400]) {
      let now: Detail = NONE, changes = 0;
      for (let i = 0; i < 400; i++) {
        const next = wanted(from, LENGTH, at(2000 + Math.sin(i / 9) * view.load.hold * 0.45), now, reach);
        if (next !== now) changes++; now = next;
      }
      expect(changes).toBeLessThanOrEqual(2);
    }
    expect(wanted(2300, LENGTH, at(1950), FULL, reach)).toBe(FULL); expect(wanted(2300, LENGTH, at(1930), FULL, reach)).toBe(BLOCKS);
  });
  it('goes through every tile in order over the whole road, and drops them all behind it', () => {
    const now = new Map<number, Detail>(manifest.tiles.map(t => [t.s, NONE])); let most = 0;
    for (let s = 0; s <= 6180; s += 5) {
      let full = 0;
      for (const t of manifest.tiles) { const next = wanted(t.s, LENGTH, at(s), now.get(t.s)!, reach); now.set(t.s, next); if (next === FULL) full++; }
      most = Math.max(most, full);
      for (const t of manifest.tiles) if (gapTo(t.s, LENGTH, s, 1).ahead && gapTo(t.s, LENGTH, s, 1).gap <= view.load.ahead) expect(now.get(t.s)).toBe(FULL);
    }
    expect(most).toBeLessThanOrEqual(8);
    expect(now.get(0)).toBe(NONE);
  });
  it('looks further ahead at speed and when loading is slow, within bounds, and keeps the levels in order', () => {
    expect(reachFor(LOOKS.low, 83, 0.5).ahead).toBeGreaterThan(reachFor(LOOKS.low, 14, 0.5).ahead);
    expect(reachFor(LOOKS.low, 83, 2).ahead).toBeGreaterThan(reachFor(LOOKS.low, 83, 0.5).ahead);
    for (const q of QUALITIES) for (const v of [0, 30, 90]) for (const delay of [0, 1, 30]) {
      const r = reachFor(LOOKS[q], v, delay);
      expect(r.ahead).toBeLessThanOrEqual(view.load.aheadMost); expect(r.blocks).toBeGreaterThan(r.ahead); expect(r.mass).toBeGreaterThan(r.blocks);
    }
  });
  it('puts what lies ahead before what has been passed', () => {
    const order = (dir: number) => [1700, 1800, 2000, 2100, 2200].sort((a, b) => urgency(a, LENGTH, at(2050, dir)) - urgency(b, LENGTH, at(2050, dir)));
    expect(order(1)).toEqual([2000, 2100, 2200, 1800, 1700]); expect(order(-1)).toEqual([2000, 2100, 1800, 1700, 2200]);
  });
});

describe('the files of the map', () => {
  it('hold every building, sign and shop front of city.json once (run tools/map/tiles.py after build_map.py)', () => {
    const all = manifest.tiles.map(t => mapFile<TileFile>(t.file)), sum = (f: (t: TileFile) => number) => all.reduce((a, t) => a + f(t), 0);
    expect(sum(t => t.buildings.length)).toBe(whole.buildings.length);
    expect(sum(t => t.fronts.length)).toBe(whole.fronts.length);
    expect(sum(t => t.signs.length) + base.signs.length).toBe(whole.signs.length);
    manifest.tiles.forEach((t, i) => { expect(all[i].buildings.length).toBe(t.buildings); expect(all[i].signs.length).toBe(t.signs); });
    expect(Object.values(base.towers).flat().length).toBe(whole.buildings.filter(b => b[2] > view.tiles.tall).length);
  });
  it('offer the centre line that the game drives on', () => { expect(mapFile('route.json')).toEqual(route); });
  it('list the blocks beside the road apart, and only those', () => {
    const { route } = new Track(trackData), near = (b: number[]) => { let d = Infinity; for (let i = 4; i < b.length; i += 2) d = Math.min(d, Math.abs(route.project(b[i], b[i + 1]).d)); return d; };
    const beside = mapFile<{ buildings: number[][] }>(manifest.roadside.file).buildings;
    expect(beside.length).toBeGreaterThan(100);
    for (const b of beside) expect(near(b)).toBeLessThan(121);
    expect(whole.buildings.filter(b => near(b) < 119).length).toBeLessThanOrEqual(beside.length);
  });
  it('put a house in the tile whose stretch of road it stands at', () => {
    const { route } = new Track(trackData);
    for (const t of manifest.tiles) for (const b of mapFile<TileFile>(t.file).buildings.slice(0, 6)) {
      let x = 0, z = 0; const n = (b.length - 4) / 2;
      for (let i = 4; i < b.length; i += 2) { x += b[i] / n; z += b[i + 1] / n; }
      const near = route.project(x, z);
      if (Math.abs(near.d) > 300) continue;                       // far off, two stations can be equally near
      expect(near.s).toBeGreaterThan(t.s - 3); expect(near.s).toBeLessThan(t.s + LENGTH + 3);
    }
  });
});

describe('loading', () => {
  const answer = (data: unknown, ok = true) => ({ ok, status: ok ? 200 : 503, json: async () => data });
  const settle = () => new Promise(r => setTimeout(r, 0));
  const loader = (fetcher: ConstructorParameters<typeof Loader>[3]) => {
    const got: string[] = [], l = new Loader('map/', () => 'v1', f => got.push(f), fetcher); let now = 0;
    l.clock = () => now;
    return { l, got, async tick(files: string[], ms = 0) { now += ms; l.update(files, now); await settle(); } };
  };
  it('asks for a few files at a time, the most urgent first', async () => {
    const asked: string[] = [], open: (() => void)[] = [];
    const { l, got, tick } = loader(url => { asked.push(url); return new Promise(r => open.push(() => r(answer({})))); });
    const files = ['a', 'b', 'c', 'd', 'e', 'f'];
    await tick(files);
    expect(asked).toEqual(['map/a?v=v1', 'map/b?v=v1', 'map/c?v=v1', 'map/d?v=v1']);
    open[1](); await settle(); expect(got).toEqual(['b']);
    await tick(files.filter(f => f !== 'b')); expect(asked.at(-1)).toBe('map/e?v=v1');
    expect(l.stats.requests).toBe(5);
  });
  it('tries a failed file again after a pause, and again, until it comes', async () => {
    let left = 3;
    const { l, got, tick } = loader(async () => left-- > 0 ? answer(null, false) : answer({}));
    await tick(['a']); expect(l.stats.errors).toBe(1);
    await tick(['a'], 100); expect(l.stats.requests).toBe(1);       // too early
    for (let i = 0; i < 60 && !got.length; i++) await tick(['a'], 250);
    expect(got).toEqual(['a']); expect(l.stats.errors).toBe(3); expect(l.stats.requests).toBe(4);
    expect(l.stats.delays[0]).toBeGreaterThan(3);
  });
  it('gives up on a silent server and asks again; a late answer is not taken twice', async () => {
    const open: (() => void)[] = [];
    const { l, got, tick } = loader(() => new Promise(r => open.push(() => r(answer({})))));
    await tick(['a']); await tick(['a'], view.load.timeout * 1000 + 1); expect(l.stats.errors).toBe(1);
    await tick(['a'], 1000); expect(open.length).toBe(2);
    open[0](); await settle(); expect(got).toEqual([]);
    open[1](); await settle(); expect(got).toEqual(['a']);
  });
  it('stops a request that nobody wants any more', async () => {
    let stopped = false;
    const { got, tick } = loader((_, { signal }) => new Promise(r => { signal.addEventListener('abort', () => { stopped = true; r(answer({})); }); }));
    await tick(['a']); await tick([]);
    expect(stopped).toBe(true); expect(got).toEqual([]);
  });
});
