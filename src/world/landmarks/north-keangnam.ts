import { facade, facing, landmark, lay, ledges, letters, piece, push, reach, spot } from './north-kit';
import { circle, type Kit, type Landmark3D, matt, metal, offset, rect, type Ring, scaled, type Spot } from './kit';

/** Outlines from OpenStreetMap (ways 1327061626 to 1327061636), walls facing outwards. */
const SE: Ring = [[90.8, -2.2], [81.9, 5.6], [60.4, 23.2], [31.7, 44.2], [16.2, 54.5]];
const SW: Ring = [[16.2, 54.5], [11.6, 45.9], [6.7, 36.5], [1.9, 40.4], [-3.7, 32.9], [-11.8, 24.8]];
const NW: Ring = [[-11.8, 24.8], [-2.3, 16.3], [9.6, 6.3], [21.9, -3.9], [37.8, -14.9], [49, -22.6], [62.4, -31.6]];
const NE: Ring = [[62.4, -31.6], [67.8, -22.3], [72.9, -13.6], [76.3, -16.5], [84.6, -8.4], [90.8, -2.2]];
/** Unit vectors: along the tower away from the road, and across it to the south-east. */
const ALONG: Spot = [0.796, -0.605], ACROSS: Spot = [0.605, 0.796], TURN = Math.atan2(ALONG[0], ALONG[1]);
const at = (along: number, across: number): Spot => [39.4 + ALONG[0] * along + ACROSS[0] * across, 11.3 + ALONG[1] * along + ACROSS[1] * across];
const NARROW = '900 72px "Arial Narrow", "Segoe UI", sans-serif';
/** Heights: roof 328.6 m and tip 349 m as published; the rest measured on photographs against them. */
const STOREY = 4.2, SETBACK = 225, ROOF = 317, CROWN = 328.6, TIP = 349, STEP = 3.2;

const finned = () => facade('kn-fin', { floor: STOREY, bay: 1.5, rows: 8, bays: 16, wall: '#33677f', glass: '#5590a6', shine: 0.85 }, (box, { pane, random }) => {
  box(0, 0.3, 1, 0.93, pane(random() < 0.12 ? 0.16 : 0.05)); box(0, 0.05, 1, 0.3, '#2f6076'); box(0, 0.93, 1, 1, '#c3d3da'); box(0, 0, 1, 0.05, '#173a50'); box(0, 0, 0.07, 0.93, '#1f4c68');
});
const smooth = () => facade('kn-smooth', { floor: STOREY, bay: 1.5, rows: 8, bays: 16, wall: '#2a5c71', glass: '#427d95', shine: 0.9 }, (box, { pane, random }) => {
  box(0, 0.28, 1, 0.92, pane(random() < 0.1 ? 0.15 : 0.045)); box(0, 0, 1, 0.28, '#265468'); box(0, 0.92, 1, 1, '#386c81'); box(0, 0, 0.1, 1, '#4f86a3');
});

function tower(kit: Kit, close: boolean): void {
  const fin = finned(), flat = smooth(), dark = '#17303f', louvre = '#b18b7d';
  const inwards = (line: Ring, k: number): Ring => line.map(([x, z]) => [x + ACROSS[0] * k, z + ACROSS[1] * k]);
  // Above the setback both long walls stand 3.2 m further in; the ends keep their fold.
  const se = inwards(SE, -STEP), nw = inwards(NW, STEP), end = (line: Ring, a: Ring, b: Ring): Ring => [a[a.length - 1], ...line.slice(1, -1), b[0]];
  const upper = { se, sw: end(SW, se, nw), nw, ne: end(NE, nw, se) }, lower = { se: SE, sw: SW, nw: NW, ne: NE };
  for (const [ring, y0, y1] of [[lower, 0, SETBACK], [upper, SETBACK, ROOF]] as const) {
    for (const line of [ring.se, ring.nw]) {
      const l = reach(line);
      kit.walls(piece(line, 0, l * 0.18), y0, y1, fin, '#fff', true).walls(piece(line, l * 0.18, l * 0.82), y0, y1, flat, '#fff', true).walls(piece(line, l * 0.82, l), y0, y1, fin, '#fff', true);
      // The dark joint up the middle, between two bright lines.
      lay(kit, line, l / 2 - 0.9, l / 2 + 0.9, y0, y1, 0.12, matt(), dark);
      if (close) for (const m of [-1.05, 1.05]) lay(kit, line, l / 2 + m - 0.16, l / 2 + m + 0.16, y0, y1, 0.3, metal(), '#cfdbe0', true);
      const band = y0 ? 272 : 222;
      for (const [a, b] of [[0.18, 0.5], [0.5, 0.82]]) lay(kit, line, l * a + (a === 0.5 ? 1.2 : 0), l * b - (b === 0.5 ? 1.2 : 0), band - 3, band + 3, 0.18, matt(), louvre);
      if (close) for (const [a, b] of [[0, 0.18], [0.82, 1]]) ledges(kit, piece(line, l * a, l * b), y0 ? y0 : STOREY, y1 - 1, STOREY, 0.45, 0.28, metal(), '#b7c8d0');
    }
    for (const line of [ring.sw, ring.ne]) { kit.walls(line, y0, y1, fin, '#eef6fa', true); if (close) ledges(kit, line, y0 ? y0 : STOREY, y1 - 1, STOREY, 0.45, 0.28, metal(), '#c3d2d9'); }
    const all: Ring = [...ring.se, ...ring.sw.slice(1), ...ring.nw.slice(1), ...ring.ne.slice(1, -1)];
    kit.cap(all, y1, matt(), '#6f8088');
  }
  // Crown: glass screens, higher at the ends of the slabs and on the side of the road.
  const screen = (line: Ring, a: number, b: number, top: number) => { const p = piece(line, a, b); kit.walls(p, ROOF, top, flat, '#c4d8e2', true).walls(push([...p].reverse(), 0.4), ROOF, top, matt(), '#5d8297', true).loft(p, top, push(p, -0.4), top, metal(), '#cfdde4', true); };
  screen(nw, 0, reach(nw), 325.4); screen(se, 0, reach(se), 320.8);
  const block = (x: number, y: number, long: number, deep: number, top: number) => { const [cx, cz] = at(x, y); kit.box(cx, cz, TURN, deep, long, ROOF - 0.5, top, flat, '#d3e6ef', matt(), '#6b8593'); };
  block(-34.5, -7.6, 23, 13.6, CROWN); block(41, -7.6, 12, 12.6, 327.4); block(-38.6, 7.6, 15, 12.4, 323.6); block(39, 7.6, 12, 13.2, 323.6);
  const room = (x: number, y: number, long: number, deep: number, top: number, colour: string) => { const [cx, cz] = at(x, y); kit.box(cx, cz, TURN, deep, long, ROOF, top, matt(), colour, matt(), '#b3aca0'); };
  room(-14, 3, 17, 9, 325.2, '#cfc6b8'); room(15, 1, 22, 11, 326, '#cfc6b8');
  const [hx, hz] = at(14, 1); kit.box(hx, hz, TURN, 17, 26, 326, 327.2, matt(), '#c4bbad');
  // Mast in the fold of the end that looks over the road, held by four white brackets.
  const [mx, mz]: Spot = [3.1, 41.4], shaft = (r0: number, y0: number, r1: number, y1: number, n = 6) => kit.loft(circle(mx, mz, r0, n), y0, circle(mx, mz, r1, n), y1, metal(), '#eef1f2');
  shaft(0.75, 308, 0.6, 334); shaft(0.42, 334, 0.12, TIP);
  for (const y of [311.5, 316.3, 321.1, 325.9]) kit.box(mx, mz, TURN, 6.4, 3.6, y, y + 0.7, metal(), '#f4f6f6').cap(rect(mx, mz, TURN, 6.4, 3.6), y, metal(), '#d5dadc', true);
  if (close) for (let i = 0; i < 6; i++) { const y = 326 + i * 1.7, [x, z] = at(-46 + (i % 2), -2.2); kit.box((x + mx) / 2, (z + mz) / 2, TURN, 0.25, 2.6, y, y + 0.25, metal(), '#e3e7e8'); }
  letters(kit, 'LANDMARK 72', spot(nw, 0.5, 318.8, 1.1), 6, '#dfe2e2', NARROW);
  if (close) {
    const [cx, cz] = at(4, -5); kit.box(cx, cz, TURN, 3, 4, ROOF, 330, matt(), '#e4e4e0'); kit.box(cx, cz, TURN + 0.5, 1, 15, 330.4, 331.4, metal(), '#eceeee');
    // Entrance on the plaza, under a wide canopy.
    const door: Ring = [SW[0], SW[1]], p = spot(door, 0.5, 0, 0), turn = Math.atan2(p.nx, p.nz);
    kit.box(p.x + p.nx * 5, p.z + p.nz * 5, turn, 21, 11, 9, 10, metal(), '#c9ced0').cap(rect(p.x + p.nx * 5, p.z + p.nz * 5, turn, 21, 11), 9, matt(), '#7f878a', true);
    for (const r of [-9, 9]) kit.box(p.x + p.nx * 9.6 + p.nz * r, p.z + p.nz * 9.6 - p.nx * r, turn, 0.8, 0.8, 0, 9, matt(), '#d9dbda');
    letters(kit, 'LANDMARK 72', spot(door, 0.5, 11.4, 4), 1.9, '#f1e7c6', NARROW);
    lay(kit, door, 1, 9, 0, 7, 0.5, matt(), '#cfd2d1', true); lay(kit, door, 2.4, 7.6, 0, 5, 0.6, matt(), '#26323a');
  }
}

const A: Ring = facing([[22.7, -178], [16.5, -173.2], [15.8, -166.8], [14.7, -152.1], [15.6, -139.2], [18, -126.4], [22.2, -126], [22.5, -123.1], [32, -125.7], [38.6, -128.2], [43.8, -131.1], [46.5, -133.5], [44.6, -136.9], [45.8, -137.7], [41.7, -145.6], [44.2, -147.4], [50.7, -141.4], [54.9, -139.7], [60.1, -144.7], [65.6, -151.8], [70.3, -159.7], [69.4, -163.4], [60.3, -168.2], [49, -172.6], [37.4, -175.8], [27.9, -177.3]]);
const B: Ring = facing([[-61.6, -112.3], [-67.8, -107.5], [-68.9, -97], [-69.6, -86.5], [-68.7, -73.5], [-66.3, -60.7], [-62.6, -60.4], [-61, -56.5], [-45.7, -62.5], [-40.5, -65.4], [-37.8, -67.8], [-39.7, -71.2], [-38.5, -72], [-42.6, -79.9], [-40.1, -81.7], [-33.6, -75.7], [-29.4, -74], [-24.2, -79.1], [-18.7, -86.1], [-14, -94.1], [-15.7, -96], [-24, -102.5], [-35.2, -106.9], [-46.9, -110.1], [-55.3, -111.5]]);
/** The two long curved walls of a tower of flats: the corners they run between, in ring order. */
const line = (ring: Ring, from: Spot, to: Spot): Ring => {
  const near = ([x, z]: Spot) => ring.reduce((best, p, i) => Math.hypot(p[0] - x, p[1] - z) < Math.hypot(ring[best][0] - x, ring[best][1] - z) ? i : best, 0), out: Ring = [];
  for (let i = near(from), end = near(to); ; i = (i + 1) % ring.length) { out.push(ring[i]); if (i === end) return out; }
};
const HOMES = [
  { ring: A, walls: [line(A, [18, -126.4], [16.5, -173.2]), line(A, [27.9, -177.3], [69.4, -163.4])], inner: [line(A, [46.5, -133.5], [22.5, -123.1]), line(A, [70.3, -159.7], [54.9, -139.7])] },
  { ring: B, walls: [line(B, [-66.3, -60.7], [-67.8, -107.5]), line(B, [-55.3, -111.5], [-15.7, -96])], inner: [line(B, [-37.8, -67.8], [-61, -56.5]), line(B, [-14, -94.1], [-29.4, -74])] },
];
const PODIUM_N: Ring = [[15.4, -162.7], [-53.2, -111.1], [-46.9, -110.1], [-24, -102.5], [-12.2, -95.6], [22.2, -125.2], [18, -126.4], [14.7, -152.1]];
const PODIUM_S: Ring = [[-17.4, -88.3], [-29.4, -74], [-40.1, -81.7], [-38.5, -72], [-45.7, -62.5], [-59.5, -55], [-52, -45.3], [-16.7, 0.6], [-3.7, 17.5], [9.6, 6.3], [37.8, -14.9], [2.5, -61.9]];
const CARS: Ring = [[93.7, -4.5], [108.4, 14.3], [112.8, 19.8], [108, 23.5], [114.7, 31.9], [74.8, 63.3], [70.4, 57.7], [53.8, 70.8], [47.1, 62], [32.5, 43.6], [60.4, 23.2], [90.8, -2.2]];

const blue = () => facade('kn-blue', { floor: 5.2, bay: 1.8, rows: 4, bays: 8, wall: '#2c5a8a', glass: '#2a4a60', shine: 0.75 }, (box, { pane }) => { box(0, 0.42, 1, 1, pane(0.06)); box(0, 0, 1, 0.42, '#3a6ea2'); box(0, 0, 0.06, 1, '#3d78b8'); box(0, 0.4, 1, 0.43, '#8fb3d3'); });

function homes(kit: Kit, close: boolean): void {
  const storey = 3.95, base = 38, roof = 204, top = 211.6;
  const band = facade('kn-band', { floor: storey, bay: 1.6, rows: 6, bays: 10, wall: '#f1f2ef', glass: '#5d8494', shine: 0.35 }, (box, { pane }) => { box(0, 0.1, 1, 0.58, pane()); box(0, 0.1, 0.05, 0.58, '#33505c'); box(0, 0.57, 1, 0.6, '#c9cecb'); box(0, 0.78, 1, 0.79, '#d5d7d3'); });
  const balcony = facade('kn-balcony', { floor: storey, bay: 5.4, rows: 4, bays: 1, wall: '#d8cfbd', glass: '#4b5a60' }, (box, { pane }) => {
    for (const u of [0.02, 0.62]) { box(u, 0.06, u + 0.36, 0.92, '#8f887b'); box(u + 0.05, 0.12, u + 0.31, 0.78, pane()); box(u, 0.06, u + 0.36, 0.34, '#a9a294'); for (let i = 0; i < 6; i++) box(u + i * 0.06, 0.06, u + i * 0.06 + 0.012, 0.36, '#6f6a60'); }
    box(0.44, 0, 0.47, 1, '#a79d8a'); box(0, 0.94, 1, 1, '#efece3'); box(0.5, 0.2, 0.58, 0.4, '#efefeb');
  });
  for (const { ring, walls, inner } of HOMES) {
    kit.walls(offset(ring, 0.5), 7.5, base, blue()).cap(offset(ring, 0.5), base, matt(), '#dfe2e0').walls(ring, base, roof, band).cap(ring, roof, matt(), '#b9bab4');
    kit.walls(offset(ring, -2.2), 0, 7.5, matt(), '#27323a').cap(offset(ring, 0.5), 7.5, matt(), '#c6c9c8', true);
    for (const wall of walls) {
      const l = reach(wall);
      for (const [a, b] of [[0.17, 0.29], [0.62, 0.74]]) { lay(kit, wall, l * a, l * b, base, roof, 0.12, balcony, '#fff'); lay(kit, wall, l * a, l * b, 116, 120, 0.25, matt(), '#d9d0bf'); }
      // Grey screen round the roof machines, open where the balconies run up.
      for (const [a, b, colour] of [[0.03, 0.17, '#8d9293'], [0.17, 0.2, '#e4e6e3'], [0.2, 0.62, '#8d9293'], [0.62, 0.65, '#e4e6e3'], [0.65, 0.97, '#8d9293']] as const) { const p = push(piece(wall, l * a, l * b), -1); kit.walls(p, roof, top, matt(), colour, true); }
      if (close) for (let m = 1.5; m < l; m += 6.4) lay(kit, wall, m, m + 1.1, 0, 7.5, 0.3, matt(), '#eef0ee', true);
      if (close) ledges(kit, wall, base + storey * 0.6, roof, storey, 0.22, 0.12, matt(), '#fafaf7');
    }
    for (const wall of inner) { const l = reach(wall); lay(kit, wall, l * 0.35, l * 0.6, base, roof, 0.12, balcony, '#f3f0ea'); kit.walls(push(piece(wall, l * 0.1, l * 0.9), -1), roof, top - 0.6, matt(), '#8d9293', true); }
    kit.prism(scaled(ring, 0.45), roof, 208.5, matt(), '#c8cac5');
  }
  // Newer photographs (2021) show the builder's name on the tower beside the road.
  letters(kit, 'Keangnam', spot(HOMES[1].walls[0], 0.5, 208, 0.4), 4.2, '#f4e9cf');
  if (close) {
    const crane = (x: number, z: number, turn: number) => { kit.box(x, z, turn, 1.1, 1.1, 208, 216, matt(), '#e9ebea').box(x, z, turn, 0.9, 13, 216, 217, matt(), '#eef0ef'); };
    crane(-42, -88, 0.4); crane(36, -158, 1.2);
  }
}

function podium(kit: Kit, close: boolean): void {
  const stone = facade('kn-stone', { floor: 6, bay: 2.4, rows: 4, bays: 10, wall: '#d4d4cf', glass: '#3a4248' }, (box, { random }) => {
    box(0, 0, 1, 0.012, '#b0b0aa'); box(0, 0.5, 1, 0.512, '#bcbcb6'); box(0, 0, 0.02, 1, '#bcbcb6');
    if (random() < 0.24) for (const u of random() < 0.6 ? [0.2, 0.62] : [0.4]) box(u, 0.2, u + 0.2, 0.85, '#434a4e');
  });
  // Shopping podium: pale stone, its top edge falling away from tower B.
  const edge = (ring: Ring, y: (p: Spot) => number) => kit.walls(ring, 0, 26, stone).cap(ring, 26, matt(), '#9ca391').loft(ring, 26, ring, ring.map(y), stone);
  const to = (p: Spot, q: Spot) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  edge(PODIUM_N, p => 33 - 6 * Math.min(1, to(p, [-53, -111]) / 85)); edge(PODIUM_S, p => 33.5 - 6 * Math.min(1, to(p, [-59, -55]) / 85));
  kit.prism(CARS, 0, 27, stone, '#fff', matt(), '#a7aaa5');
  const front = facing(PODIUM_S), plaza = line(front, [-3.7, 17.5], [-59.5, -55]), l = reach(plaza), back = line(facing(PODIUM_N), [-53.2, -111.1], [15.4, -162.7]);
  lay(kit, plaza, 5, 15, 5, 27, 0.25, blue(), '#dff2ff'); lay(kit, plaza, l - 24, l - 14, 14, 26, 0.2, matt(), '#8b9091');
  lay(kit, plaza, 16, l - 13, 6.5, 9, 0.2, matt(), '#8f9391'); lay(kit, plaza, 16, l - 13, 0, 5.2, 0.2, matt(), '#3b4347'); lay(kit, plaza, 15, l - 12, 5.2, 6.4, 2.2, matt(), '#e6e6e1', true);
  letters(kit, 'Keangnam Palace Landmark', spot(back, 0.4, 25, 0.4), 1.7, '#a58d56');
  const lot = facing(CARS), yard = line(lot, [53.8, 70.8], [32.5, 43.6]); lay(kit, yard, 2, 12, 6, 26, 0.25, blue(), '#e4f4ff'); lay(kit, yard, 0, reach(yard), 0, 5, 0.2, matt(), '#30383c');
  if (close) {
    for (let m = 17; m < l - 13; m += 5.6) lay(kit, plaza, m, m + 0.8, 0, 5.2, 0.7, matt(), '#eceeec', true);
    // Garden and pool on the roof.
    kit.prism(rect(0, -20, TURN, 12, 24), 26, 26.4, matt(), '#e9e6dc', matt(), '#2f9ec4'); kit.prism(rect(-22, -40, TURN, 22, 24), 26, 26.6, matt(), '#6e7f5c', matt(), '#5f8a4c'); kit.prism(rect(-18, -112, TURN, 14, 30), 26, 27.2, matt(), '#6e7f5c', matt(), '#587f49');
  }
}

export const KEANGNAM: Landmark3D[] = [
  landmark('keangnam-tower', 'Keangnam Landmark 72', [facing([...SE, ...SW.slice(1), ...NW.slice(1), ...NE.slice(1, -1)])], tower),
  landmark('keangnam-homes', 'Keangnam: hai tháp căn hộ', [A, B], homes),
  landmark('keangnam-podium', 'Keangnam: trung tâm thương mại', [PODIUM_N, PODIUM_S, CARS, rect(26, -67, 0, 10, 10)], podium),
];
