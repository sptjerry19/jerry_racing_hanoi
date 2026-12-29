import { type Kit, type Landmark3D, matt, middle, offset, type Ring, type Spot } from './kit';
import { heading, place, shaft, toRoad } from './linhdam-kit';
import { LAKE_BANKS, OUTLINES as O } from './linhdam-outlines';
import { band, block, edges, face, facadeSkin, FLATS, on, onWall, pier, SHOPS, towards } from './south-parts';
import { at } from './thanhtri-parts';

/** Linh Đàm: the HH slabs, VP6, the Mường Thanh hotel, VP2, VP3, VP5 and the banks of the lake, s 8500 to 9900. */
const HH = facadeSkin('linhdam-hh', { bays: [['slot', 1.7], ['win', 1.5], ['wall', 0.7], ['slot', 1.7], ['win', 1.5], ['wall', 0.7]], floor: 3.2, pane: '#2f3a44' });
const VP6 = facadeSkin('linhdam-vp6', { bays: [['wall', 1.4], ['win', 2.2], ['wall', 1.4], ['slot', 1.2], ['wall', 0.6]], floor: 3.5, pane: '#46525c' });

/** A square tower with a slot cut into the middle of each side. */
function notched(ring: Ring, deep: number, wide: number): Ring {
  return edges(ring).flatMap(e => {
    const t = wide / 2 / e.size;
    return [e.a, on(e, 0.5 - t), on(e, 0.5 - t, -deep), on(e, 0.5 + t, -deep), on(e, 0.5 + t)] as Spot[];
  });
}
function hh(kit: Kit, ring: Ring, y1: number, near: boolean): void {
  const r = notched(ring, 6, 7), tint = '#f6f4ec';
  block(kit, { ring: r, y1, skin: HH, tint, floor: y1 / Math.round(y1 / 3.8), plain: 6.5 });
  band(kit, ring, -6.2, y1, y1 + 4.5, '#cfccc2'); // the lift and tank storey
  for (const e of edges(ring)) for (const t of [0.14, 0.86]) { const [x, z] = on(e, t, -4); kit.box(x, z, heading(ring), 8, 6, y1, y1 + 3.2, matt(), '#dddad1'); }
  if (!near) return;
  for (const e of edges(ring)) for (const t of [0.015, 0.34, 0.66, 0.985]) pier(kit, e, t, 0.9, 0.35, 0, y1 + 1.4, '#e3e0d8');
  band(kit, r, 0.4, 14.5, 15.6, '#b9b4a9');
  for (const e of edges(ring)) face(kit, on(e, 0.02, 0.5), on(e, 0.42, 0.5), 0, 4.6, SHOPS);
}
const towers: [keyof typeof O, number][] = [['hh1a', 159], ['hh1b', 159], ['hh1c', 155], ['hh2a', 155], ['hh2b', 155], ['hh2c', 155], ['hh3a', 155], ['hh3b', 155], ['hh3c', 155], ['hh4a', 135], ['hh4b', 135], ['hh4c', 135]];

/** White shaft with upright strips of pink brown and a small curved crown. */
function vp6(kit: Kit, near: boolean): void {
  const r = O.vp6, road = towards(r, toRoad(r, at(9520, 0)));
  shaft(kit, near, { ring: r, y1: 138, skin: VP6, tint: '#f4f1ec', base: 14, stone: '#cfc8bd', parapet: 2 });
  for (const e of edges(r)) if (e.size > 9) for (const t of e.size > 24 ? [0.2, 0.42, 0.78] : [0.35]) pier(kit, e, t, Math.min(3.2, e.size * 0.12), 0.4, 14, 134, '#b7877a');
  // The crown: a low vault over the middle of the roof.
  const half = Math.min(9, road.size * 0.3), depth = 10;
  kit.sheet(near ? 10 : 4, 1, (u, v) => {
    const [x, z] = on(road, 0.5 + (u - 0.5) * 2 * half / road.size, -3 - v * depth);
    return [x, 139.5 + Math.sin(u * Math.PI) * 4.2, z];
  }, matt(), '#eeeae4');
}

function muongThanh(kit: Kit, near: boolean): void {
  const r = O.muongThanh, road = towards(r, toRoad(r, at(8828, 0))), black = '#26262a', wood = '#8a4a2a';
  kit.prism(r, 0, 16, matt(), black, matt(), '#777570');
  shaft(kit, near, { ring: offset(r, -2.5), y1: 68, skin: FLATS, tint: '#e9e2d5', base: 16.01, stone: black, parapet: 2.4 });
  for (const e of edges(r)) if (e.size > 7) {
    // Brown wood louvres between the black stone.
    for (const [a, b] of [[0.08, 0.34], [0.66, 0.92]]) for (let t = a; t <= b; t += (near ? 0.55 : 2.2) / e.size) pier(kit, e, t, near ? 0.18 : 1, 0.45, 5, 15, wood);
  }
  if (!near) return;
  face(kit, on(road, 0.36, 0.2), on(road, 0.64, 0.2), 0, 4.6, SHOPS);
  onWall(kit, road, 'MƯỜNG THANH', { back: black, front: '#f4f4f2' }, 6, 1.7, 0.5, 0.7);
}

/** The sloped stone bank of Hồ Linh Đàm with its kerb and path. */
function bank(kit: Kit, run: Ring): void {
  const out = (i: number, by: number): Spot => {
    const a = run[Math.max(0, i - 1)], b = run[Math.min(run.length - 1, i + 1)], k = by / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
    return [run[i][0] + (b[1] - a[1]) * k, run[i][1] - (b[0] - a[0]) * k];
  };
  const line = (by: number) => run.map((_, i) => out(i, by));
  const strip = (p: number, h0: number, q: number, h1: number, colour: string) => kit.loft(line(p), h0, line(q), h1, matt(), colour, true);
  strip(-0.3, -0.1, 3.6, 1.3, '#6f6f6b'); strip(3.6, 1.3, 3.8, 1.75, '#9a9890'); strip(3.8, 1.75, 4.3, 1.75, '#aaa89f'); strip(4.3, 1.3, 7, 1.3, '#8d8980'); strip(7, 1.3, 8.4, 0, '#5f7a45');
}

export const LINHDAM: Landmark3D[] = [
  place('hh-linh-dam', 'HH Linh Đàm', towers.map(([k]) => O[k]), (kit, near) => { for (const [k, y1] of towers) hh(kit, O[k], y1, near); }),
  place('vp6-linh-dam', 'VP6 Linh Đàm', [O.vp6], vp6),
  place('muong-thanh-linh-dam', 'Khách sạn Mường Thanh', [O.muongThanh], muongThanh),
  place('vp235-linh-dam', 'VP2, VP3, VP5 Linh Đàm', [O.vp2, O.vp3, O.vp5], (kit, near) => {
    for (const [r, y1] of [[O.vp2, 82], [O.vp3, 106], [O.vp5, 100]] as const) shaft(kit, near, { ring: r, y1, skin: FLATS, tint: '#efeae0', base: 8 });
  }),
  // The shore's runs are a few hundred triangles: the same model near and far.
  ...LAKE_BANKS.filter(r => r.length > 2).map((run, i): Landmark3D => {
    const [x, z] = middle(run), draw = (kit: Kit) => bank(kit, run);
    return { id: `ho-linh-dam-${i + 1}`, name: 'Hồ Linh Đàm', x, z, clear: [], near: draw, far: draw };
  }),
];
