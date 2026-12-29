import { facing, landmark, lay, letters, parapet, piece, reach, side, spot } from './north-kit';
import { block, curtain, dwelling, flats, frontRight, machines, openFrame, punched, ribbon, sides, strips } from './north-skins';
import { circle, type Kit, type Landmark3D, matt, offset, rect, type Ring, scaled, type Spot } from './kit';

/** Walls that meet the road square on near Mỹ Đình, where it runs almost due south. */
const E: Spot = [1, 0.13], W: Spot = [-1, -0.13];

const ELITE: Ring = [[-525.3, -1492.4], [-566.4, -1499.6], [-559.8, -1542.2], [-473.1, -1528.7], [-481.2, -1485]];
/** Capital Elite: white uprights over grey flats, a dark stone base and an open white frame on the roof. */
function elite(kit: Kit, close: boolean): void {
  const tower = facing([[-481.2, -1485], [-525.3, -1492.4], [-519.4, -1535.9], [-474.6, -1528.9]]), white = '#f3f4f2';
  block(kit, offset(ELITE, -1.4), 0, 36, ribbon(), '#6d6f70', '#5d5f60'); kit.prism(tower, 36, 119, flats(), '#d9dcdc', matt(), '#a3a5a2');
  for (const l of sides(tower)) { strips(kit, l, close ? 5.4 : 10.8, 1.5, 36, 128, 0.5, white); lay(kit, l, 0, reach(l), 35.6, 37.4, 0.9, matt(), '#c5b89c', true); if (close) strips(kit, l, 10.8, 1.2, 0, 36, 0.4, '#85827c'); }
  openFrame(kit, tower, 119, 128, 5.4, white, 1.2); machines(kit, tower, 119, 5, '#8e9698', 0.6);
  letters(kit, 'CAPITAL ELITE', spot(side(tower, ...E), 0.5, 32, 0.6), 2, '#e8dcbc');
  letters(kit, 'Anavelle Suites', spot(side(tower, ...E), 0.5, 129.8, 0.6), 2.6, '#24384f');
}

const BIG_BASE: Ring = [[-488, -1601.1], [-491.7, -1572.9], [-495.6, -1547.6], [-471.4, -1543.9], [-467.5, -1568.8], [-463.3, -1596.2], [-459.2, -1620.7], [-484.1, -1624.4]];
/** BIG Tower: twin cream blocks with a white middle strip and a flared iron crown. */
function big(kit: Kit, close: boolean): void {
  const cream = '#f0dfb2', skin = punched();
  block(kit, offset(BIG_BASE, -0.7), 0, 13.6, ribbon(), '#a89a92', '#8c5b4c');
  for (const ring of [[[-491.7, -1572.9], [-495.6, -1547.6], [-471.4, -1543.9], [-467.5, -1568.8]], [[-488, -1601.1], [-463.3, -1596.2], [-459.2, -1620.7], [-484.1, -1624.4]]] as Ring[]) {
    const r = facing(offset(ring, -1.8)); block(kit, r, 13.6, 64.6, skin, cream, '#efe5c8');
    for (const l of sides(r)) { const m = reach(l); lay(kit, l, m * 0.36, m * 0.64, 13.6, 67.5, 0.7, skin, '#fbfbf8', true); if (close) { strips(kit, l, m / 5, 0.6, 13.6, 64, 0.3, '#f7ecc9'); for (const y of [57, 64]) lay(kit, l, 0, m, y, y + 0.7, 1, matt(), '#e6d3a0', true); } }
    // Crown of bars leaning out, tied by a rail.
    const top = offset(r, 1.4), low = offset(r, -1.6);
    for (const [i, l] of sides(low).entries()) { const up = sides(top)[i], n = close ? 12 : 6, at = (line: Ring, t: number): Spot => [line[0][0] + (line[1][0] - line[0][0]) * t, line[0][1] + (line[1][1] - line[0][1]) * t]; for (let k = 0; k <= n; k++) { const t = k / n * 0.97; kit.loft([at(l, t), at(l, t + 0.03)], 65, [at(up, t), at(up, t + 0.03)], 74, matt(), '#8b7f6b', true); } }
    kit.walls(top, 73.4, 74.4, matt(), '#8b7f6b').walls([...top].reverse(), 73.4, 74.4, matt(), '#8b7f6b', true); machines(kit, r, 65, 4.5, '#cfc3a2', 0.4);
  }
  // The shop's red band along the face to the road.
  lay(kit, [[-459.2, -1620.7], [-463.3, -1596.2], [-467.5, -1568.8], [-471.4, -1543.9]], 1, 76, 7.4, 11.8, -0.5, matt(), '#d3202a');
  const front = side(BIG_BASE, ...E), at = spot([[-471.4, -1543.9], [-459.2, -1620.7]], 0.5, 0, 0.9), face = { ...at, nx: 0.988, nz: 0.157 };
  letters(kit, 'BIG TOWER', { ...face, y: 15.8 }, 2.4, '#c8322b');
  if (close && reach(front)) kit.sign('MediaMart', { back: '#d3202a', front: '#ffffff' }, { ...face, y: 9.6, x: face.x + 0.6 }, 2.6);
}

const POST: Ring = facing([[-395.7, -1528.1], [-402.3, -1488.4], [-369.9, -1483.1], [-363.2, -1522.8]]);
function post(kit: Kit, close: boolean): void {
  const front = side(POST, ...W), l = reach(front);
  block(kit, POST, 0, 35.5, ribbon(), '#eef0ef'); lay(kit, front, 0.15, l * 0.6, 0, 34, 0.5, curtain(), '#6fa3cc', true); if (close) strips(kit, front, 2.6, 0.3, 6, 34, 1, '#46545f');
  openFrame(kit, scaled(POST, 0.7), 35.5, 40, 5, '#e3e6e6', 0.5); letters(kit, 'VIETNAM POST', spot(front, 0.55, 37.4, 0.3), 1.9, '#e0a020');
}

const IDMC: Ring = [[-421.6, -1332.1], [-413.8, -1383.6], [-344.9, -1373.3], [-325.5, -1370.5], [-332.8, -1318.5], [-352.7, -1321.8]];
/** IDMC Mỹ Đình: a white block under a red roof whose round corner meets the junction, a gridded tower behind. */
function idmc(kit: Kit, close: boolean): void {
  const white = '#e9e8f0', band = ribbon(), corner = circle(-411.5, -1340.5, 9.5, 28), low = facing([[-420.4, -1340], [-413.8, -1383.6], [-344.9, -1373.3], [-352.7, -1321.8], [-411, -1330.9]]);
  kit.walls(low, 0, 25.3, band, white).walls(corner, 0, 25.3, band, '#dcdbe4').cap(low, 25.3, matt(), '#a8544a');
  const roof = scaled(offset(low, 2.6), 1); kit.prism(roof, 26.4, 27.2, matt(), '#f0f0f2', matt(), '#b4564a').cap(roof, 26.4, matt(), '#cfd0d2', true); kit.prism(offset(low, -2), 25.3, 26.4, matt(), '#59646b', matt(), '#59646b');
  const wing: Ring = facing([[-352.7, -1321.8], [-344.9, -1373.3], [-325.5, -1370.5], [-332.8, -1318.5]]); block(kit, wing, 0, 34, band, white);
  const tower = scaled(rect(-347, -1346, 0.155, 38, 44), 1); kit.prism(offset(tower, -1.6), 34, 38, curtain(), '#4e5f69', matt(), '#a3a5a2').prism(tower, 38, 73, curtain(), '#66747a', matt(), '#a3a5a2').cap(tower, 38, matt(), '#c9c2b4', true);
  for (const l of sides(tower)) { strips(kit, l, close ? 2.9 : 5.8, 0.75, 38, 75, 0.6, '#ddd6c8'); for (let y = 38; y < 76; y += 7.3) lay(kit, l, 0, reach(l), y, y + 0.8, 0.7, matt(), '#ddd6c8', true); }
  const front = side(low, ...W); letters(kit, 'TOYOTA MỸ ĐÌNH', spot(front, 0.5, 23.2, 0.4), 1.8, '#c4262c'); if (close) lay(kit, front, reach(front) * 0.2, reach(front) * 0.8, 0, 4.6, 0.3, matt(), '#2c353b');
}

const DREAM: Ring = facing([[-320.3, -1587.7], [-320.6, -1585.2], [-328, -1586.4], [-334.3, -1547.5], [-313.7, -1544.2], [-312.3, -1553.1], [-305.3, -1556], [-303, -1551.6], [-304.4, -1542.7], [-283.2, -1539.3], [-276.8, -1578.6], [-283.2, -1579.6], [-282.9, -1581.7], [-296.7, -1583.9], [-298.6, -1571.4], [-306.9, -1570.3], [-308.5, -1572.9], [-306.6, -1585.5]]), DREAM_BASE: Ring = [[-327.6, -1588.8], [-334.3, -1547.5], [-283.2, -1539.3], [-276.5, -1580.6]];
function dreamland(kit: Kit): void {
  kit.prism(offset(DREAM_BASE, 0.4), 0, 25.3, curtain(), '#5b666c', matt(), '#a3a5a2'); dwelling(kit, DREAM, 25.3, 117, '#f2f3f1', '#777d82', 10); machines(kit, DREAM, 117, 3.1, '#e6e7e5', 0.6);
}

const EPIC: Ring = facing([[-294.7, -1458.3], [-265.9, -1453.7], [-261.6, -1480], [-271.1, -1481.5], [-268.8, -1495.3], [-236.6, -1490.2], [-233.1, -1512.2], [-286.9, -1520.8], [-289.9, -1501.9], [-287.7, -1501.5]]);
/** Epic Tower: tan grid drawn tight over dark glass, a lighter band on top. */
function epic(kit: Kit, close: boolean): void {
  block(kit, EPIC, 0, 105, curtain(), '#8d8474', '#b39c78');
  for (const l of sides(EPIC)) { if (reach(l) > 6) strips(kit, l, close ? 2.7 : 6, 0.6, 5, 106, 0.4, '#b39c78'); lay(kit, l, 0, reach(l), 97, 98, 0.6, matt(), '#c5ae88', true); }
  machines(kit, EPIC, 105, 4, '#7d6a55', 0.5);
}

const DUYTAN: Ring = facing([[-260.7, -1563.8], [-224.1, -1557.8], [-228.6, -1530.3], [-265.3, -1536.3]]);
/** IDMC Duy Tân: a white blade over dark glass, small windows scattered, a brown belt between the two. */
function duyTan(kit: Kit, close: boolean): void {
  kit.prism(DUYTAN, 0, 38, curtain(), '#5d6a72', matt(), '#999').walls(offset(DUYTAN, 0.2), 38, 42.3, matt(), '#7a4a35'); block(kit, DUYTAN, 42.3, 98, matt(), '#f0f1f1');
  sides(DUYTAN).forEach((l, s) => { const n = reach(l); for (let i = 0; i < (close ? n * 1.7 : n * 0.6); i++) { const m = 1.2 + (i * 5.3 + s) % (n - 4), y = 44 + Math.floor((i * 7.77 + s * 3) % 15) * 3.5; lay(kit, l, m, m + (i % 3 ? 1.2 : 2.4), y, y + 1.9, 0.08, matt(), '#5c6b76'); } lay(kit, l, 0, 2.2, 0, 98, 0.3, matt(), '#f5f6f6', true); });
}

const AN_BINH: Ring = [[-702.7, -1540.2], [-663.4, -1556.4], [-641, -1502.6], [-662.1, -1493.9], [-675.5, -1526], [-693.7, -1518.5]], PLAZA_1: Ring = [[-866.1, -1547.9], [-827.8, -1578.4], [-816.6, -1564.6], [-825.3, -1557.7], [-821, -1552.4], [-812.3, -1559.3], [-801.5, -1545.7], [-840.3, -1514.9], [-851.1, -1528.3], [-843, -1534.7], [-847.3, -1540.1], [-855, -1534]];
const PLAZA_2: Ring = [[-697.8, -1442.6], [-690.1, -1441.5], [-689.7, -1444.1], [-655.5, -1439.5], [-655.9, -1436.7], [-647.9, -1435.6], [-650.3, -1418], [-670.3, -1420.7], [-670.7, -1417.9], [-665, -1417.1], [-668.4, -1392], [-663.3, -1391.3], [-663.1, -1392.9], [-655.1, -1391.9], [-657.1, -1377.4], [-666.9, -1378.7], [-667.6, -1373.7], [-697.5, -1377.7], [-696.8, -1383], [-706.7, -1384.3], [-704.7, -1399.3], [-697.5, -1398.3], [-697.8, -1396], [-690.9, -1395], [-687.4, -1420.6], [-681.9, -1419.8], [-681.4, -1423.6], [-700.1, -1426.2]];
const HILL_A: Ring = [[-729.7, -1500.4], [-706.7, -1469.3], [-698.9, -1475], [-700.7, -1477.3], [-691.4, -1484.1], [-693.7, -1487.2], [-691.5, -1488.8], [-706.3, -1508.9], [-718.9, -1504.1], [-721, -1506.9]], HILL_B: Ring = [[-687.8, -1481.7], [-677.2, -1487.7], [-642.6, -1482.8], [-646, -1458.8], [-690.2, -1465.1]], GREEN: Ring = [[-617.6, -1474.2], [-625.3, -1423.1], [-598.3, -1419.2], [-590.7, -1470.3]];
/** The flats behind Mỹ Đình bus station, seen over the lower houses. */
function myDinh(kit: Kit, close: boolean): void {
  const each = (ring: Ring, base: number, top: number, colour: string, end: string, foot: string) => { kit.prism(offset(ring, 0.3), 0, base, curtain(), foot, matt(), '#a3a5a2'); dwelling(kit, ring, base, top, colour, end, 9); machines(kit, ring, top, 4, end, 0.35); };
  each(AN_BINH, 17, 107, '#efe9db', '#e6dcc4', '#7c8b92'); each(PLAZA_1, 17, 86.5, '#ece4d4', '#d9b49c', '#8d857a'); each(PLAZA_2, 14, 96.7, '#d9c9b6', '#a98d82', '#8e4b3d'); each(HILL_A, 17, 86.5, '#f0f0ed', '#e6e7e5', '#4f7fae'); each(HILL_B, 17, 100, '#f0f0ed', '#e6e7e5', '#4f7fae'); each(GREEN, 17, 103.5, '#f5f5f2', '#eeefec', '#9aa2a4');
  // Tan piers climbing past the roofs of the two Mỹ Đình Plaza blocks.
  for (const [ring, top] of [[PLAZA_1, 86.5], [PLAZA_2, 96.7]] as const) for (const l of sides(ring)) if (reach(l) > 9) strips(kit, l, close ? 9 : 18, 1.6, 14, top + 3, 0.5, '#b89c7c');
  if (close) letters(kit, 'MỸ ĐÌNH PLAZA 2', spot(side(PLAZA_2, 1, 0.1), 0.5, 93, 0.6), 1.8, '#f0ece4');
}

const THE_SUN: Ring = facing([[-390.4, 132.7], [-370.9, 160], [-339.8, 138], [-359.4, 110.7]]);
function theSun(kit: Kit, close: boolean): void {
  kit.prism(offset(THE_SUN, 0.4), 0, 20, curtain(), '#454a4f', matt(), '#888'); kit.prism(THE_SUN, 20, 119, punched(), '#f6ecda', matt(), '#a3a5a2'); openFrame(kit, THE_SUN, 119, 124, 6, '#f4ecdd', 0.9); machines(kit, THE_SUN, 119, 3.4, '#e4dbc9');
  for (const l of sides(THE_SUN)) if (close) strips(kit, l, 7.2, 1, 20, 119, 0.4, '#f8f1e4');
}

const TELECOM: Ring = facing([[74.5, -361.8], [80.7, -353.5], [86.3, -357.6], [91.4, -350.8], [84.4, -345.7], [91.4, -336.3], [95.5, -339.4], [98.7, -335.2], [133.1, -360.7], [130.4, -364.3], [136.8, -369], [128.7, -379.8], [123, -375.6], [119.1, -380.7], [122.5, -383.3], [115.6, -392.6], [111.4, -389.5], [109.7, -391.7], [77.7, -368], [79.5, -365.5]]), THAI_NAM: Ring = [[58.2, -346], [19.6, -316.5], [32.2, -300.5], [35.1, -301.4], [37.8, -298.7], [41.3, -296.8], [45.2, -296], [49.3, -296.4], [55.3, -298.5], [58.2, -296.2], [82.7, -314.4]];
/** Cục Viễn thông: tan uprights and dark glass under a radio mast; in front the curved Thái Nam building. */
function telecom(kit: Kit, close: boolean): void {
  kit.prism(TELECOM, 0, 96.7, curtain(), '#56585a', matt(), '#99968b');
  for (const l of sides(TELECOM)) { const n = reach(l); if (n < 12) kit.walls(offsetLine(l), 0, 98.5, matt(), '#d8bb78', true); else strips(kit, l, n / 4, 2.6, 0, 98.5, 0.6, '#d8bb78'); }
  kit.prism(rect(105, -365, 0.63, 16, 20), 96.7, 101, matt(), '#d8bb78', matt(), '#99968b');
  for (const [w, y0, y1] of [[2.4, 101, 112], [1.6, 112, 122], [0.8, 122, 131]]) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) kit.box(105 + a * w / 2, -365 + b * w / 2, 0, 0.22, 0.22, y0, y1, matt(), '#eef0f0');
  for (let y = 101; y < 131; y += 2.6) kit.box(105, -365, 0, y > 122 ? 0.8 : y > 112 ? 1.6 : 2.4, y > 122 ? 0.8 : y > 112 ? 1.6 : 2.4, y, y + 0.16, matt(), '#eef0f0');
  kit.prism(THAI_NAM, 0, 38.9, curtain(), '#6b93a8', matt(), '#9fa3a2'); parapet(kit, THAI_NAM, 38.9, 41, matt(), '#dfe4e6'); for (const l of sides(THAI_NAM)) if (reach(l) > 3) strips(kit, l, close ? 2.4 : 7, 0.4, 4, 39, 0.7, '#e8ecee');
}
const offsetLine = ([a, b]: Ring): Ring => { const l = reach([a, b]), nx = (b[1] - a[1]) / l * 0.1, nz = -(b[0] - a[0]) / l * 0.1; return [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz]]; };

const BORDER: Ring = facing([[277.6, 252.9], [259.5, 266.7], [259.1, 296.9], [247.1, 306.2], [219.4, 297.5], [202, 309.8], [202.5, 314.5], [213, 327.7], [240.2, 336.5], [248.2, 338.4], [244.7, 340.9], [245.3, 371.1], [256.6, 385.9], [275.5, 371.5], [276.3, 342.3], [287.8, 333.4], [316.9, 340.3], [333.8, 326.4], [323, 311], [293.8, 303.6], [289.6, 298.5], [290.5, 268.7]]);
/** Offices of the state: the outline and height are known, the walls are a guess in the manner of their neighbours. */
function office(ring: Ring, top: number, foot: number, colour: string, name: string, face: Spot) {
  return (kit: Kit, close: boolean): void => {
    kit.prism(offset(ring, 0.4), 0, foot, curtain(), '#50606a', matt(), '#a3a5a2'); block(kit, ring, foot, top, ribbon(), colour); machines(kit, ring, top, 4, colour, 0.35);
    for (const l of sides(ring)) { if (reach(l) > 8) strips(kit, l, close ? 5.1 : 10.2, 0.8, foot, top + 1, 0.5, colour); lay(kit, l, 0, reach(l), foot - 0.6, foot + 0.6, 1, matt(), colour, true); }
    if (close) letters(kit, name, spot(side(ring, ...face), 0.5, foot + 2.2, 1.2), 1.5, '#b3202a');
  };
}
const AUDIT: Ring = [[535.2, 34.4], [550.6, 58.1], [600.7, 25.9], [585.2, 2.2]];
const FARM_BASE: Ring = [[-179.9, -1220.6], [-123.7, -1212.5], [-135.4, -1132.8], [-144.5, -1134.1], [-145.4, -1127.7], [-186.3, -1133.6], [-184.9, -1143], [-191.1, -1143.9]], FARM: Ring = [[-174, -1204.4], [-175.5, -1195.1], [-176.6, -1189.2], [-178.1, -1179.8], [-137.9, -1173.6], [-136.5, -1182.8], [-135.3, -1188.9], [-133.9, -1198.2], [-148.9, -1200.5]];
function farming(kit: Kit, close: boolean): void { block(kit, FARM_BASE, 0, 14.5, ribbon(), '#dcdcd6'); office(FARM, 95, 15.1, '#e4e2da', 'BỘ NÔNG NGHIỆP VÀ MÔI TRƯỜNG', W)(kit, close); }

/** Bộ Nội vụ: cream-white blocks climbing in steps, tall green glass in the middle, a porch on columns. */
const HOME_BASE: Ring = facing([[-4.3, -1171.9], [-88.3, -1185.4], [-92.9, -1156.1], [-96.1, -1136.7], [-77.9, -1133.8], [-76.3, -1143.4], [-67.5, -1141.9], [-69, -1132.7], [-52.8, -1130.1], [-49, -1153.3], [-9.9, -1147]]);
const HOME: [Ring, number][] = [
  [[[-87.2, -1165.7], [-64.3, -1162], [-60.4, -1161.5], [-62.2, -1149.8], [-50, -1147.6], [-52.8, -1130.1], [-69, -1132.7], [-67.5, -1141.9], [-76.3, -1143.4], [-77.9, -1133.8], [-96.1, -1136.7], [-92.9, -1156.1], [-87.9, -1161.1]], 51], [[[-83.6, -1165.1], [-85.4, -1155], [-66.1, -1151.6], [-64.3, -1162]], 57.8],
  [[[-74.2, -1163.6], [-72.6, -1173.7], [-62, -1172], [-61.4, -1175.8], [-44.9, -1173.3], [-47.4, -1157], [-53.7, -1148.6], [-62.2, -1149.8], [-60.4, -1161.5]], 44.2], [[[-70.8, -1173.4], [-70.3, -1176.6], [-87.8, -1179.3], [-90.6, -1161.5], [-87.2, -1165.7], [-74.2, -1163.6]], 40.8],
];
function home(kit: Kit, close: boolean): void {
  const cream = '#f1eee4', skin = punched(), sheet = curtain();
  block(kit, offset(HOME_BASE, 0.4), 0, 8.3, skin, cream); kit.prism(circle(-24.7, -1154.1, 15, 28), 0, 11.5, skin, cream, matt(), '#b9695c');
  // Every other block a little back, so that walls in one line do not lie in one plane.
  for (const [i, [raw, top]] of HOME.entries()) { const ring = i % 2 ? offset(raw, -0.6) : raw; block(kit, ring, 8.3, top, skin, cream); for (const l of sides(ring)) { const n = reach(l); if (n > 14) { lay(kit, l, n / 2 - 2.2, n / 2 + 2.2, 8.3, top - 4, 0.25, sheet, '#4f9a98'); lay(kit, l, 0, n, top - 0.4, top + 0.8, 0.8, matt(), '#faf8f0', true); } } }
  const front = side(HOME_BASE, 0.15, -1), l = reach(front); lay(kit, front, l * 0.3, l * 0.62, 6.6, 8, 9, matt(), cream, true); if (close) for (let i = 0; i < 6; i++) { const p = spot(front, 0.32 + i * 0.056, 0, 8); kit.box(p.x, p.z, 0.16, 1, 1, 0, 6.6, matt(), '#faf8f0'); }
  const seal = spot(side(HOME[3][0], 0.15, -1), 0.5, 38, 0.6), disc = (r: number, out: number, colour: string) => { for (let i = 0; i < 16; i++) { const p = (k: number): number[] => [seal.x + seal.nx * out + seal.nz * Math.cos(k * Math.PI / 8) * r, seal.y + Math.sin(k * Math.PI / 8) * r, seal.z + seal.nz * out - seal.nx * Math.cos(k * Math.PI / 8) * r]; kit.tri([seal.x + seal.nx * out, seal.y, seal.z + seal.nz * out], p(i), p(i + 1), matt(), colour); } };
  disc(1.9, 0, '#e2b33c'); disc(1.5, 0.05, '#c9281f');
}

const WEST_BASE: Ring = [[181, 544.7], [211.4, 521.3], [238.5, 556.1], [252.5, 574.2], [201.2, 613.3], [192.2, 601.6], [166.2, 621.5], [141.5, 589.7], [132.4, 596.8], [118, 578.3], [173.7, 535.3]];
/** Vinhomes West Point: cream slabs, grey stripes with round corners, a thin plate over the roof. */
function westPoint(kit: Kit, close: boolean): void {
  block(kit, offset(WEST_BASE, 0.4), 0, 13.6, ribbon(), '#efe2cc');
  for (const [ring, foot, top, name] of [
    [[[173.7, 535.3], [118, 578.3], [132.4, 596.8], [188.1, 553.8]], 13.6, 132.6, 'W2'], [[[187.3, 595.2], [201.2, 613.3], [252.5, 574.2], [238.5, 556.1]], 13.6, 132.6, 'W1'], [[[98.7, 597.1], [80, 611.1], [125.7, 671.2], [144.4, 657.2]], 0, 120.5, 'W3'],
  ] as [Ring, number, number, string][]) {
    block(kit, ring, foot, top, punched(), '#f6e6c8'); kit.prism(offset(ring, 0.9), top + 2.4, top + 3.2, matt(), '#cbbda4', matt(), '#8b8d8c').cap(offset(ring, 0.9), top + 2.4, matt(), '#a2947d', true); kit.prism(offset(ring, -2), top, top + 2.4, matt(), '#9a8f7e', matt(), '#888');
    for (const l of sides(ring)) { const n = reach(l); if (n > 26) strips(kit, l, close ? 7.2 : 14.4, 1.2, foot, top, 0.45, '#fbefd8'); else { for (const t of [0.14, 0.72]) lay(kit, l, n * t, n * (t + 0.14), foot, top, 0.3, matt(), '#94836e', true); letters(kit, name, spot(l, 0.5, 17, 0.6), 3, '#3d4144'); } }
  }
}

const SKY: [Ring, number][] = [
  [[[-332, -385.7], [-318.1, -367.9], [-306.7, -353.3], [-256.3, -392.3], [-261.6, -399], [-267.8, -394.2], [-275.9, -404.6], [-302.5, -384.1], [-307.5, -390.5], [-303.7, -393.4], [-310.6, -402.3]], 134],
  [[[-276.3, -350.8], [-294, -337.1], [-261.1, -295.1], [-189.6, -350.4], [-195.1, -357.5], [-192.5, -361.6], [-200.6, -372], [-217.3, -359.2], [-258.2, -327.6]], 151], [[[-169.4, -335.4], [-129.4, -284.7], [-68.1, -332.5], [-82.1, -350.2], [-126.8, -315.3], [-152.8, -348.3]], 151],
];
const SKY_BASE: Ring = [[-306.7, -353.3], [-294, -337.1], [-276.3, -350.8], [-258.2, -327.6], [-217.3, -359.2], [-234.3, -380.9], [-242.5, -374.6], [-256.3, -392.3]];
/** Vinhomes Skylake: white end walls, grey flats in shade between them, open frames on the roofs. */
function skylake(kit: Kit, close: boolean): void {
  kit.prism(offset(SKY_BASE, 0.4), 0, 10.2, ribbon(), '#d8d3c8', matt(), '#7f9a6c');
  for (const [raw, top] of SKY) {
    const ring = facing(raw); kit.cap(ring, top - 7, matt(), '#a3a5a2');
    for (const l of sides(ring)) { const n = reach(l), long = n > 24; kit.walls(l, 0, top - 7, long ? flats() : punched(), long ? '#b4b9bb' : '#f3f4f3', true); if (long) { strips(kit, piece(l, 3.4, n - 3.4), close ? 7.2 : 21.6, 0.9, 0, top - 7, 0.4, '#e3e6e6'); for (const m of [0, n - 3.4]) lay(kit, l, m, m + 3.4, 0, top, 0.5, matt(), '#f6f7f6', true); } }
    openFrame(kit, ring, top - 7, top, close ? 7.2 : 99, '#eff1f0', 0.9); machines(kit, ring, top - 7, 4.4, '#9ea3a4', 0.4);
  }
}

const SUDICO: Ring = facing([[-474.6, 40.8], [-449, 75.6], [-427.6, 60.1], [-453.2, 25.3]]);
/** Sudico: a cream neoclassical block on a dark stone foot, under a grey mansard. */
function sudico(kit: Kit, close: boolean): void {
  const cream = '#f0ddb6', slate = '#76797d', skin = punched();
  kit.prism(offset(SUDICO, 0.7), 0, 12, skin, '#4e3a32', matt(), '#4e3a32').walls(SUDICO, 12, 58, skin, cream).cap(SUDICO, 58, matt(), cream); const top = offset(SUDICO, -1.6);
  kit.loft(offset(SUDICO, 0.5), 58, top, 63.5, matt(), slate).walls(top, 63.5, 68, skin, cream).loft(offset(top, 0.5), 68, offset(top, -3.4), 76, matt(), slate).cap(offset(top, -3.4), 76, matt(), slate);
  for (const l of sides(SUDICO)) { const n = reach(l); lay(kit, l, n / 2 - 4.5, n / 2 + 4.5, 13, 67, 0.8, skin, '#f7f0e0', true); for (const y of [12, 49, 57]) lay(kit, l, 0, n, y, y + 1, 0.9, matt(), '#fbf6ea', true); if (close) strips(kit, l, 5.2, 0.7, 12, 57, 0.4, '#faf4e6'); }
  if (close) letters(kit, 'TÒA NHÀ SUDICO', spot(frontRight(SUDICO), 0.5, 13.8, 1.1), 1.5, '#f0d9a0');
}

export const BLOCKS: Landmark3D[] = [
  landmark('capital-elite', 'Capital Elite', [ELITE], elite),
  landmark('big-tower', 'BIG Tower', [BIG_BASE], big),
  landmark('vietnam-post', 'Vietnam Post', [POST], post),
  landmark('idmc-my-dinh', 'IDMC Mỹ Đình (Toyota Mỹ Đình)', [IDMC], idmc),
  landmark('dreamland', 'Dreamland Bonanza', [DREAM_BASE], dreamland),
  landmark('epic-tower', 'Epic Tower', [EPIC, rect(-266, -1487, 0.16, 26, 40)], epic),
  landmark('idmc-duy-tan', 'IDMC Duy Tân', [DUYTAN], duyTan),
  landmark('my-dinh-flats', 'Mỹ Đình Plaza, An Bình Plaza, The Garden Hill', [AN_BINH, PLAZA_1, PLAZA_2, HILL_A, HILL_B, GREEN], myDinh),
  landmark('the-sun', 'The Sun Mễ Trì', [THE_SUN], theSun),
  landmark('cuc-vien-thong', 'Cục Viễn thông', [TELECOM, THAI_NAM], telecom),
  landmark('xuat-nhap-canh', 'Cục Quản lý xuất nhập cảnh', [BORDER], office(BORDER, 80, 12, '#e2ddd0', 'CỤC QUẢN LÝ XUẤT NHẬP CẢNH', [-0.8, 0.6])),
  landmark('kiem-toan', 'Kiểm toán Nhà nước', [AUDIT], office(AUDIT, 76, 12, '#e6e0d2', 'KIỂM TOÁN NHÀ NƯỚC', [-0.8, 0.6])),
  landmark('bo-nong-nghiep', 'Bộ Nông nghiệp và Môi trường', [FARM_BASE], farming),
  landmark('bo-noi-vu', 'Bộ Nội vụ', [HOME_BASE, circle(-24.7, -1154.1, 16, 12), rect(-44, -1146, 0, 8, 8)], home),
  landmark('west-point', 'Vinhomes West Point', [WEST_BASE, [[98.7, 597.1], [80, 611.1], [125.7, 671.2], [144.4, 657.2]]], westPoint),
  landmark('skylake', 'Vinhomes Skylake', [...SKY.map(([r]) => r), SKY_BASE, rect(-121, -328, 0, 12, 12)], skylake),
  landmark('sudico', 'Tòa nhà Sudico', [SUDICO], sudico),
];
