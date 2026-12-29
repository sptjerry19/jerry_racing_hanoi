import { type Kit, type Landmark3D, matt, metal, offset, type Ring } from './kit';
import { heading, place, shaft, toRoad } from './linhdam-kit';
import { OUTLINES as O } from './linhdam-outlines';
import { band, block, edges, facadeSkin, FLATS, GRID, on, pier, podium, RIBBON, roofTop, type Skin, towards, face } from './south-parts';
import { at, TRACK } from './thanhtri-parts';

/** The end of Nguyễn Xiển: Eco-Green City, the city court, Bea Sky, then Kim Văn - Kim Lũ, s 6180 to 8200. */
// Kim Văn - Kim Lũ: cream with broad blue bands, one grey floor in eight (photograph of 2017).
const WINDOWS: [kind: 'win' | 'wall', metres: number][] = [['win', 2.2], ['wall', 0.5], ['win', 2.2], ['wall', 0.9]];
const floors = (colour: string) => ['#8f9599', ...Array<string>(7).fill(colour)];
const CREAM = facadeSkin('linhdam-cream', { bays: WINDOWS, floor: 3.4, floors: 8, wall: floors('#e9e5d3') });
const BLUE = facadeSkin('linhdam-blue', { bays: WINDOWS, floor: 3.4, floors: 8, wall: floors('#4f7597') });

/** A skin standing just off an edge between two shares of it. */
function inlay(kit: Kit, e: ReturnType<typeof edges>[number], t0: number, t1: number, y0: number, y1: number, s: Skin): void {
  face(kit, on(e, t0, 0.25), on(e, t1, 0.25), y0, y1, s, '#fff');
}
function ct12(kit: Kit, near: boolean): void {
  for (const r of [O.ct12a, O.ct12b, O.ct12c]) {
    const y1 = 168;
    block(kit, { ring: r, y1, skin: CREAM, floor: y1 / 45 });
    for (const e of edges(r)) {
      if (e.size > 18) for (const [a, b] of [[0.22, 0.4], [0.6, 0.78]]) inlay(kit, e, a, b, 6, y1, BLUE);
      else if (e.size > 7) inlay(kit, e, 0.36, 0.64, 6, y1, BLUE);
      if (near) pier(kit, e, 0.012, 0.6, 0.35, 0, y1, '#4f7597');
    }
    // The flat top steps in twice.
    band(kit, r, 0.4, y1, y1 + 1.2, '#e3dfce');
    kit.prism(offset(r, -5), y1, y1 + 4, matt(), '#e9e5d3').prism(offset(r, -11), y1 + 4, y1 + 6.5, matt(), '#d5d1c2');
    if (near) podium(kit, offset(r, 0.6), 6, '#b9b4a6', true);
  }
}
/** The rounded white and pale yellow towers beside them; one carries a blue sign on its roof. */
function vinaconex(kit: Kit, near: boolean): void {
  const b = O.kvB, road = towards(b, toRoad(b, at(8154, 0)));
  for (const [r, y1, tint] of [[b, 155, '#f4f3ee'], [O.kvC, 144, '#f2e8c4'], [O.kvD, 139, '#f4f3ee'], [O.kvCT11, 155, '#f2e8c4']] as [Ring, number, string][]) {
    shaft(kit, near, { ring: r, y1, skin: r === b ? GRID : FLATS, tint, base: 12, stone: '#b5ad9c', parapet: 2.5 });
    // Pale yellow runs up the other colour in the middle of the long walls.
    for (const e of edges(r)) if (e.size > 20) for (const t of [0.34, 0.66]) pier(kit, e, t, 2.4, 0.5, 12, y1 + 1, r === b ? '#ead9a0' : '#fbfaf5');
  }
  // The curved front: a half drum on the wall towards the road.
  const n = near ? 9 : 4, half = Math.min(13, road.size * 0.42);
  const front = (u: number, out = 0): [number, number] => on(road, 0.5 + Math.cos(Math.PI * (1 - u)) * half / road.size, Math.sin(Math.PI * u) * 4.2 + out);
  const s = GRID.make();
  for (let i = 0; i < n; i++) {
    const [p, q] = [front(i / n), front((i + 1) / n)], w = Math.hypot(q[0] - p[0], q[1] - p[1]);
    kit.quad([p[0], 12, p[1], 0, 0], [q[0], 12, q[1], w, 0], [q[0], 158, q[1], w, 146], [p[0], 158, p[1], 0, 146], s, '#f7f6f1');
    kit.tri([p[0], 158, p[1]], [q[0], 158, q[1]], [road.a[0] + (road.b[0] - road.a[0]) / 2, 158, road.a[1] + (road.b[1] - road.a[1]) / 2], matt(), '#cfccc2');
  }
  roofTop(kit, b, 155, '#eeece4', heading(b), 2);
  // The roof sign stands on the edge facing the northbound traveller, as in the photograph, and one on the other edge:
  // further back on the roof it would be hidden from the road below.
  const turn = TRACK.route.frame(8154).heading;
  for (const [s, d, way] of [[8176, -62, 1], [8131, -62, -1]]) {
    const [x, z] = at(s, d), [nx, nz] = [Math.sin(turn) * way, Math.cos(turn) * way];
    for (const k of [-10, -3.5, 3.5, 10]) kit.box(x + Math.cos(turn) * k, z - Math.sin(turn) * k, turn, 0.3, 0.3, 155, 159, metal(), '#6f7478');
    if (near) kit.sign('VINACONEX 2', { back: '#1d4f9e', front: '#ffffff' }, { x, y: 161.2, z, nx, nz }, 4.4);
    else kit.box(x, z, turn, 26, 0.4, 159, 163.4, matt(), '#1d4f9e');
  }
}
export const KIMVAN: Landmark3D[] = [
  place('eco-green-city', 'Eco-Green City', [O.ecoCT1, O.ecoCT2, O.ecoCT3, O.ecoCT4], (kit, near) => {
    // Colour of the facades not seen: left plain and light.
    for (const r of [O.ecoCT1, O.ecoCT2, O.ecoCT3, O.ecoCT4]) shaft(kit, near, { ring: r, y1: 120, skin: FLATS, tint: '#efece4', base: 22 });
  }),
  place('toa-an-ha-noi', 'Tòa án nhân dân Thành phố Hà Nội', [O.court], (kit, near) => {
    block(kit, { ring: O.court, y1: 26, skin: RIBBON, tint: '#eadfc6' });
    roofTop(kit, O.court, 26, '#e2d6ba', heading(O.court), 2);
    if (near) for (const e of edges(O.court)) if (e.size > 15) for (let i = 0, n = Math.round(e.size / 7); i <= n; i++) pier(kit, e, Math.min(0.98, Math.max(0.02, i / n)), 1, 0.7, 0, 26, '#f1e9d6');
  }),
  place('bea-sky', 'Chung cư Bea Sky', [O.beaSky], (kit, near) => shaft(kit, near, { ring: O.beaSky, y1: 92, skin: FLATS, tint: '#efece4', base: 10 })),
  place('ct12-kim-van', 'CT12 Kim Văn - Kim Lũ', [O.ct12a, O.ct12b, O.ct12c], ct12),
  place('kim-van-kim-lu', 'Kim Văn - Kim Lũ', [O.kvB, O.kvC, O.kvD, O.kvCT11], vinaconex),
];
