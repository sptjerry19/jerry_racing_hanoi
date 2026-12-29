import { facade, facing, landmark, lay, ledges, letters, piece, push, reach, side, spot } from './north-kit';
import { arch, block, curtain, frontRight, frameOpen, machines, openFrame, punched, ribbon, sides, strips } from './north-skins';
import { circle, type Kit, type Landmark3D, matt, middle, offset, rect, type Ring, scaled, type Spot } from './kit';

/** Bến xe Mỹ Đình: long white eaves over a gallery, two salmon stair towers, letters standing on the roof. */
const STATION: Ring = [[-680.1, -1249.1], [-666.3, -1247.3], [-656.5, -1308.7], [-582.6, -1298.4], [-593.5, -1230], [-560.3, -1224.6], [-549.9, -1306.6], [-667.9, -1323.6]];
function station(kit: Kit, close: boolean): void {
  const cream = '#e9e2cf', white = '#eef0ec', front = side(STATION, 1, 0.13), l = reach(front), dark = '#2b3033', eaves = 12.8, skin = punched();
  for (const line of sides(STATION)) {
    const face = line[0][0] === front[0][0] && line[0][1] === front[0][1];
    kit.walls(line, 0, 10.4, face ? matt() : skin, face ? dark : cream, true);
    // The underside of the eaves curves up and out.
    const reachOut = face ? 5 : 2.2, curve = [[0, 9.8], [0.35, 10.6], [0.72, 11.6], [1, eaves]].map(([k, y]) => [push(line, reachOut * k), y] as const);
    for (let i = 0; i < 3; i++) kit.loft(curve[i][0], curve[i][1], curve[i + 1][0], curve[i + 1][1], matt(), white, true);
    kit.walls(curve[3][0], eaves, eaves + 0.55, matt(), '#fafbf8', true).loft(curve[3][0], eaves + 0.55, push(line, -5), 14.6, matt(), '#7d8076', true);
  }
  kit.cap(STATION, 14.4, matt(), '#8b8d84');
  // Two storeys of the front: a slab over the doors, a gallery with square columns above it.
  lay(kit, front, 0, l, 4.7, 5.9, 4.2, matt(), cream, true); lay(kit, front, 0, l, 5.9, 6.7, 0.6, matt(), cream, true); lay(kit, front, 0, l, 9.4, 10.1, 0.6, matt(), cream, true);
  lay(kit, front, l * 0.36, l * 0.64, 4.6, 6.1, 6.2, matt(), '#f0ebdc', true);
  strips(kit, front, 5.2, 0.7, 5.9, 10, 0.55, cream); strips(kit, front, 5.2, 0.8, 0, 4.7, 0.4, cream);
  for (const t of [0.23, 0.77]) {
    const { x, z } = spot(front, t, 0, 1.6), at = spot(front, t, 0, 4.9);
    kit.prism(circle(x, z, 3.4, 20), 0, 10.9, matt(), '#e2a184', matt(), '#c98a70');
    if (close) kit.box(at.x - at.nx * 0.2 + at.nz * 1.6, at.z - at.nz * 0.2 - at.nx * 1.6, Math.atan2(at.nx, at.nz), 0.9, 0.7, 2, 9.8, matt(), '#30363a');
  }
  letters(kit, 'BẾN XE KHÁCH MỸ ĐÌNH', spot(front, 0.5, 15.4, 3.6), 2.5, '#7c1f22', '900 72px "Arial Black", "Segoe UI", sans-serif');
  if (!close) return;
  for (let m = l * 0.24; m < l * 0.76; m += 2.6) lay(kit, front, m, m + 0.12, 13.2, 14.6, 3.4, matt(), '#6d6f70', true);
  // Round grilles of the gallery.
  for (const t of [0.06, 0.335, 0.5, 0.665, 0.94]) {
    const p = spot(front, t, 8.1, 0.62), ring = (r: number, k: number, colour: string) => { for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, b = a + Math.PI / 8, q = (w: number, s: number): number[] => [p.x + p.nz * Math.cos(w) * s, p.y + Math.sin(w) * s, p.z - p.nx * Math.cos(w) * s]; kit.quad(q(a, r), q(b, r), q(b, k), q(a, k), matt(), colour); } };
    lay(kit, front, l * t - 1.7, l * t - 1.5, 6, 10, 0.6, matt(), cream, true); lay(kit, front, l * t + 1.5, l * t + 1.7, 6, 10, 0.6, matt(), cream, true); ring(1.3, 1.08, '#efe9da'); ring(0.7, 0.5, '#efe9da');
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4, c = Math.cos(a) * 1.2, s = Math.sin(a) * 1.2, w = 0.06; kit.quad([p.x + p.nz * c, p.y + s - w, p.z - p.nx * c], [p.x + p.nz * c, p.y + s + w, p.z - p.nx * c], [p.x - p.nz * c, p.y - s + w, p.z + p.nx * c], [p.x - p.nz * c, p.y - s - w, p.z + p.nx * c], matt(), '#efe9da'); }
  }
  const pole = spot(front, 0.5, 0, 14); kit.box(pole.x, pole.z, 0, 0.16, 0.16, 0, 14, matt(), '#dfe1e0').quad([pole.x, 11.8, pole.z], [pole.x + 0.5, 11.8, pole.z - 3], [pole.x + 0.5, 13.8, pole.z - 3], [pole.x, 13.8, pole.z], matt(), '#cf2a22');
  ['#d83a34', '#e9c23b', '#3b8f4e', '#e68fb0', '#3e78c4', '#e9c23b', '#d83a34', '#3b8f4e'].forEach((colour, i) => { const p = spot(front, 0.38 + i * 0.034, 6.1, 6); kit.quad([p.x, 6.8, p.z], [p.x + p.nz * 0.9, 6.7, p.z - p.nx * 0.9], [p.x + p.nz * 0.9, 7.7, p.z - p.nx * 0.9], [p.x, 7.9, p.z], matt(), colour); });
  kit.sign('BẾN XE KHÁCH MỸ ĐÌNH', { back: '#12161c', front: '#ff6a4a' }, spot(front, 0.5, 3.9, 6.3), 1);
  // City buses waiting in the yard.
  const turn = Math.atan2(front[1][0] - front[0][0], front[1][1] - front[0][1]);
  for (const t of [0.08, 0.27, 0.73, 0.92]) { const p = spot(front, t, 0, 11); kit.box(p.x, p.z, turn, 2.5, 11.5, 0.4, 1.5, matt(), '#3f97c9').box(p.x, p.z, turn, 2.46, 11.4, 1.5, 2.5, matt(), '#20292f').box(p.x, p.z, turn, 2.5, 11.5, 2.5, 3.1, matt(), '#4aa5d6', matt(), '#dfe6e8'); }
}

/** Sông Đà: twin pink towers under dark mansards, red-brown feet, a five-sided hall between them. */
const SD_A: Ring = facing([[-271, -57.1], [-303.7, -30.5], [-322.6, -53.5], [-290, -80.1]]), SD_B: Ring = facing([[-313.8, -133.5], [-289.9, -151.4], [-267.1, -121.2], [-291, -103.4]]);
const SD_C: Ring = [[-290, -80.1], [-291, -103.4], [-272.4, -117.3], [-262, -103.5], [-264, -71.1], [-275.4, -62.4]];
function songDa(kit: Kit, close: boolean): void {
  const pink = '#efcdb8', trim = '#f6e2d2', slate = '#4b4a4e', brick = '#96503f', skin = punched();
  for (const ring of [SD_A, SD_B]) {
    const inner = offset(ring, -2.4), [mx, mz] = middle(ring);
    kit.walls(offset(ring, 0.8), 0, 20, skin, brick).cap(offset(ring, 0.8), 20, matt(), brick).walls(ring, 20, 82, skin, pink).cap(ring, 82, matt(), trim).walls(inner, 82, 91, skin, pink);
    kit.loft(offset(inner, 0.6), 91, offset(inner, -4.4), 104, matt(), slate).cap(offset(inner, 0.6), 91, matt(), trim, true).cap(offset(inner, -4.4), 104, matt(), '#67686a');
    for (const [x, z] of scaled(ring, 0.8)) {
      const turn = Math.atan2(ring[1][0] - ring[0][0], ring[1][1] - ring[0][1]), foot = rect(x, z, turn, 7.4, 7.4);
      kit.prism(foot, 82, 85, matt(), trim, matt(), trim).loft(rect(x, z, turn, 7.8, 7.8), 85, rect(x, z, turn, 4.6, 4.6), 91.5, matt(), slate).cap(rect(x, z, turn, 4.6, 4.6), 91.5, matt(), slate);
      if (close) for (const q of [0, 1, 2, 3]) { const a = turn + q * Math.PI / 2; kit.box(x + Math.sin(a) * 3.4, z + Math.cos(a) * 3.4, a, 2, 1.4, 85, 89, matt(), trim); }
    }
    for (const line of sides(ring)) {
      const l = reach(line), half = 5.2;
      lay(kit, line, l / 2 - half, l / 2 + half, 20, 92.5, 1, skin, '#f2d5c2', true);
      const outer = push(piece(line, l / 2 - half, l / 2 + half), 1), back = push(piece(line, l / 2 - half, l / 2 + half), -2.6);
      kit.walls([back[0], outer[0]], 82, 92.5, matt(), pink, true).walls([outer[1], back[1]], 82, 92.5, matt(), pink, true);
      arch(kit, spot(line, 0.5, 92.5, 1.3), half + 0.4, 5.4, trim, '#a98d7e');
      lay(kit, line, 0, l, 81, 82.2, 0.8, matt(), trim, true); lay(kit, line, 0, l, 19.2, 20.4, 1.3, matt(), trim, true);
      if (close) { strips(kit, line, 5.2, 0.8, 20, 81, 0.4, trim); lay(kit, line, l / 2 - half - 0.5, l / 2 + half + 0.5, 78, 79.2, 1.6, matt(), trim, true); lay(kit, line, l / 2 - half - 0.5, l / 2 + half + 0.5, 84, 85, 2.2, matt(), trim, true); lay(kit, line, 0, l, 70.6, 71.2, 0.6, matt(), trim, true); }
    }
    kit.prism(rect(mx, mz, 0.9, 7, 7), 104, 106, matt(), slate, matt(), slate);
    letters(kit, 'SÔNG ĐÀ', { ...spot(frontRight(offset(inner, -4.4)), 0.5, 106, 0), nx: 0.8, nz: -0.6 }, 3, '#2f6fb0');
  }
  kit.walls(offset(SD_C, 0.5), 0, 9, skin, brick).cap(offset(SD_C, 0.5), 9, matt(), brick); block(kit, SD_C, 9, 22, skin, pink, trim);
  const hall = side(SD_C, 1, 0), l = reach(hall);
  letters(kit, 'TÒA NHÀ SÔNG ĐÀ', spot(hall, 0.5, 24.6, 0.4), 1.8, '#2f6fb0'); lay(kit, hall, l * 0.25, l * 0.75, 5, 6.2, 5, matt(), '#7d3f31', true); lay(kit, hall, l * 0.3, l * 0.7, 0, 5, 0.7, matt(), '#2c3134');
  lay(kit, hall, l * 0.2, l * 0.8, 15, 19, 0.6, matt(), '#53616a');
}

/** VNPT Net: bowed silver walls between two round stair towers with gold caps. */
const NET: Ring = facing([[-400.6, -274.4], [-396.2, -272], [-391.9, -268.6], [-388.6, -264.8], [-384.1, -258.7], [-381.7, -253.6], [-380.4, -248.2], [-383.7, -236], [-389.4, -236.3], [-399.2, -239.4], [-405.4, -243.7], [-410, -249], [-413.6, -255.5], [-416.1, -262.3], [-416.6, -267.8], [-411, -276]]);
const NET_BASE: Ring = [[-434.7, -253.1], [-411.1, -222.1], [-389.4, -236.3], [-379, -240], [-374.3, -251.9], [-396.4, -281.5], [-404.9, -275.2], [-416.5, -272.2], [-416.6, -267.8]];
function vnpt(kit: Kit, close: boolean): void {
  const silver = '#d7dadd', skin = ribbon(), top = 67;
  kit.prism(NET_BASE, 0, 17, skin, '#b4b8bb', matt(), '#9a9c9b').walls(NET, 17, top, skin, silver).cap(NET, top, matt(), '#a9aba9');
  for (const [x, z] of [[-383.4, -238.8], [-411, -273.4]] as Spot[]) {
    kit.walls(circle(x, z, 5.4, 24), 0, top, skin, '#eceef0'); kit.loft(circle(x, z, 5.5, 24), top - 2.6, circle(x, z, 7.4, 24), top + 1, matt(), '#a98a4d').walls(circle(x, z, 7.4, 24), top + 1, top + 2.6, matt(), '#c2a364').cap(circle(x, z, 7.4, 24), top + 2.6, matt(), '#8f8462');
    if (close) for (let y = 19; y < top - 3; y += 3.7) kit.walls(circle(x, z, 5.65, 24), y, y + 1.3, matt(), '#f1f3f4');
  }
  // Plain grey piers beside the stair towers and a cornice along the bowed walls.
  for (const line of [NET.slice(0), [...NET.slice(-1), NET[0]]]) for (const at of [0.06, 0.4, 0.62]) { const l = reach(line); if (l > 30) lay(kit, line, l * at, l * at + 3.2, 17, top + 1.2, 0.5, matt(), '#bfc3c7', true); }
  kit.walls(offset(NET, 0.6), top, top + 1.2, matt(), '#cfd2d4').cap(offset(NET, 0.6), top, matt(), '#bfc2c3', true); machines(kit, NET, top, 4);
  const front = frontRight(NET_BASE), l = reach(front); lay(kit, front, l * 0.38, l * 0.62, 4, 15, 0.4, matt(), '#dfe2e3', true); lay(kit, front, l * 0.3, l * 0.7, 3.6, 4.6, 5, matt(), '#cdd1d3', true);
  if (close) { for (let y = 6; y < 14; y += 1.3) lay(kit, front, l * 0.39, l * 0.61, y, y + 0.5, 0.5, matt(), '#9ea5a9'); letters(kit, 'VNPT NET', spot(front, 0.5, 15.9, 0.6), 1.5, '#1f5ca8'); }
}

/** Handico: two white stone pylons with a sheet of blue glass between them, cut to a V at the top. */
const HANDICO: Ring = facing([[-209.4, 12.3], [-202.1, 12.9], [-193.6, 6.5], [-189.5, 6.6], [-183, 14.7], [-184.5, 15.9], [-184.5, 19.3], [-180.1, 24.4], [-191.3, 34.2], [-225.8, 30.1], [-235.4, 17.2], [-229, 12.4], [-228.3, 9.3], [-230.2, 8.9], [-221.2, 2.4], [-216.4, 2.8]]);
function handico(kit: Kit, close: boolean): void {
  const stone = '#e8e9e8', blue = '#4a9fe0', wall = punched(), sheet = curtain(), top = 139.5, notch = 119;
  const height = ([x, z]: Spot): number => z < 8 ? top : z < 12.5 && x !== -209.4 ? 133 : x > -215 && x < -200 && z < 14 ? 122 : 130;
  const n = HANDICO.length;
  HANDICO.forEach((a, i) => {
    const b = HANDICO[(i + 1) % n], line: Ring = [a, b], inner = Math.min(a[1], b[1]) < 13 && Math.max(a[0], b[0]) <= -193.6 && Math.min(a[0], b[0]) >= -216.4, short = reach(line) < 4;
    const skin = inner || short ? sheet : wall, colour = inner || short ? blue : stone;
    kit.loft(line, 0, line, [height(a), height(b)], skin, colour, true).loft([b, a], notch, [b, a], [height(b), height(a)], matt(), '#c9cccd', true);
  });
  kit.cap(HANDICO, notch, matt(), '#a3a6a6');
  const face: Ring = facing([[-216.4, 2.8], [-193.6, 6.5], [-202.1, 12.9], [-209.4, 12.3]]), front = side(face, -0.15, -1);
  kit.walls(front, 0, notch, sheet, blue, true).cap(face, notch + 0.05, matt(), '#bfc3c4');
  // Two small bridges across the cut, and the horizontal belt low on the glass.
  for (const y of [120.5, 125]) lay(kit, front, reach(front) * 0.3, reach(front) * 0.7, y, y + 1.6, -4, matt(), '#eceeee', true);
  lay(kit, front, 0, reach(front), 25, 29, 0.25, matt(), '#d9dcdd', true); lay(kit, front, reach(front) * 0.3, reach(front) * 0.7, 21, 25, 0.25, matt(), '#eceeee', true);
  if (close) { for (let y = 34; y < notch; y += 15.2) lay(kit, front, 0, reach(front), y, y + 0.35, 0.3, matt(), '#bcd9ee', true); strips(kit, front, 5.7, 0.3, 29, notch, 0.35, '#a9d0ec'); }
  for (const [x, z, turn] of [[-240.5, 20.5, 0.65], [-176, 24.5, -0.75]]) { const wing = rect(x, z, turn, 14, 17); block(kit, wing, 0, 23, sheet, '#9fb4c0', stone); lay(kit, side(wing, 0, -1), 0, 3.4, 0, 23.4, 0.3, matt(), stone, true); lay(kit, side(wing, 0, -1), 0, 14, 20, 23.4, 0.3, matt(), stone, true); }
  for (const x of [-230.2, -183]) letters(kit, 'HANDICO', spot(sides(HANDICO).find(([a, b]) => (a[0] === x || b[0] === x) && reach([a, b]) > 8)!, 0.5, 127.5, 0.4), 1.5, '#2d5f9e');
  lay(kit, front, 1, reach(front) - 1, 5.6, 7, 3.4, matt(), '#eff1f1', true); if (close) letters(kit, 'HANDICO TOWER', spot(front, 0.5, 8.1, 3.4), 1.4, '#f4f6f6');
}

/** Tháp CEO (Tasco): grey panels and window bands, a dark joint, a flat roof plate, white fins round the podium. */
const CEO_BASE: Ring = [[-134.6, 124.1], [-109.9, 104.7], [-106.2, 103.4], [-102.8, 103.1], [-99.2, 103.4], [-94.5, 105.3], [-64.5, 144.5], [-63.6, 147.4], [-64.3, 151], [-67.7, 154.9], [-72.1, 158.6], [-93.3, 175.7]];
const CEO: Ring = facing([[-131.6, 124.9], [-126.7, 126.2], [-93.6, 168.3], [-92.7, 173.1], [-89.9, 168.1], [-67.7, 150.1], [-66.4, 146.3], [-79.9, 129.9], [-79.7, 124.6], [-83.2, 120.1], [-89, 118.6], [-100, 104.9], [-102.8, 104.8], [-126.1, 122.9]]);
function ceo(kit: Kit, close: boolean): void {
  const sheet = curtain();
  const skin = facade('n-ceo', { floor: 3.7, bay: 1.9, bays: 8, wall: '#fff', glass: '#64798a', shine: 0.3 }, (box, { pane }) => { box(0.04, 0.36, 0.96, 0.72, pane()); box(0, 0.34, 1, 0.36, '#c9ced2'); box(0, 0, 0.02, 1, '#d9dcde'); });
  kit.prism(CEO_BASE, 0, 20, sheet, '#53646d', matt(), '#a9aaa7').walls(CEO, 20, 108, skin, '#d3d6da').cap(CEO, 108, matt(), '#9fa2a2');
  if (close) for (const line of sides(CEO_BASE)) ledges(kit, line, 5, 19, 2.8, 1, 0.9, matt(), '#eceeee');
  else for (const y of [8, 14, 19]) kit.walls(offset(CEO_BASE, 0.5), y, y + 1.2, matt(), '#eceeee');
  const front = frontRight(CEO), l = reach(front), end = side(CEO, -0.6, -0.8);
  // The solid grey bay that runs up the face to the road.
  lay(kit, front, l * 0.4, l * 0.5, 20, 108, 0.7, matt(), '#b4b8bd', true);
  lay(kit, front, l - 2.4, l - 0.2, 20, 108, 0.2, matt(), '#26343d'); lay(kit, end, 0.2, 2.6, 20, 108, 0.2, matt(), '#26343d');
  const plate = scaled(rect(-99.5, 138.5, Math.atan2(0.62, 0.785), 43, 53), 1); kit.walls(plate, 110.6, 111.6, matt(), '#d9dcde').cap(plate, 111.6, matt(), '#8e9292').cap(plate, 110.6, matt(), '#8a9093', true); kit.prism(scaled(CEO, 0.8), 108, 110.6, sheet, '#5d707a', matt(), '#999');
  letters(kit, 'CEO TOWER', spot(end, 0.62, 105.4, 0.7), 2.8, '#2b64a8'); letters(kit, 'CEO TOWER', spot(front, 0.35, 105.4, 0.7), 2.6, '#2b64a8');
  [...'TASCO'].forEach((c, i) => letters(kit, c, spot(end, 0.12, 100 - i * 4.4, 0.7), 3, '#2b64a8'));
  letters(kit, 'FECON', spot(front, 0.68, 24, 0.6), 2.4, '#d5432e');
}

/** Apex Tower: left unfinished. Green glass hung nearly to the top, the floor over the stone base still open, bare concrete standing above the joint. */
const APEX: Ring = facing([[-52.7, 181.7], [-73.6, 198.3], [-40.8, 239.2], [-19.9, 222.7]]);
function apex(kit: Kit, close: boolean): void {
  const sheet = curtain(), dark = '#2a373a', slab = '#aaa49a', body = offset(APEX, -1.4);
  block(kit, offset(APEX, 0.6), 0, 19, punched(), '#d9c5a4'); frameOpen(kit, body, 19, 23.4, 4.4, 8, close ? 8 : 4); kit.prism(scaled(APEX, 0.35), 19, 23, matt(), '#6f6a62');
  block(kit, body, 23.4, 100, sheet, '#7fb3ad', '#5f8f8b');
  for (const line of [frontRight(APEX), side(APEX, -0.8, 0.6)]) {
    const l = reach(line);
    lay(kit, line, l / 2 - 3, l / 2 + 3, 23.4, 100, 0.4, matt(), dark, true);
    for (const m of [-2.8, -0.4, 2]) lay(kit, line, l / 2 + m, l / 2 + m + 0.8, 82, 110, 1, matt(), slab, true);
    for (let y = 87; y < 111; y += 4.4) lay(kit, line, l / 2 - 3, l / 2 + 3, y, y + 0.45, 1.1, matt(), slab, true);
    if (close) { ledges(kit, piece(line, l / 2 - 1.4, l / 2 + 1.4), 25, 80, 1.9, 1, 0.25, matt(), '#75898b'); const wall = push(line, -1.4); for (let i = 0; i < 60; i++) { const m = 2 + (i * 7.7) % (l - 6), y = 25 + (i * 13.1) % 68; if (Math.abs(m - l / 2) > 4.5) lay(kit, wall, m, m + 0.3, y, y + 6, 0.3, matt(), '#e6efee', true); } }
    lay(kit, line, l / 2 - 5, l / 2 + 5, 0, 6, 0.8, matt(), dark);
  }
  machines(kit, APEX, 100, 4, '#8f8a81', 0.6);
}

/** Vicem: the bare frame of 31 storeys, topped out in 2015 and never clad. */
const VICEM: Ring = facing([[150.9, 162.7], [130.6, 135.3], [96.1, 160.7], [116.4, 188]]), VICEM_BASE: Ring = [[96.1, 160.7], [116.4, 188], [150.9, 162.7], [177.4, 142.5], [156.9, 115.3], [130.6, 135.3]];
function vicem(kit: Kit, close: boolean): void {
  const body = offset(VICEM, -0.8), core = '#8f8a81', round = close ? 8 : 4;
  frameOpen(kit, VICEM_BASE, 0, 21.75, 4.35, 8.6, round); frameOpen(kit, body, 21.75, 135, 4.35, 8.6, round);
  kit.prism(scaled(VICEM, 0.42), 0, 139, matt(), core, matt(), core);
  if (close) openFrame(kit, body, 135, 137.4, 8.6, '#aaa49a', 0.5);
}

/** Sunshine Center: two dark glass towers with bronze lines on one tall base, a helipad on the nearer. */
const SUN_BASE: Ring = [[-574.1, -1439.4], [-507.6, -1428.1], [-500.3, -1470.3], [-566.8, -1481.7]], SUN_W: Ring = [[-550.9, -1435.5], [-543.6, -1477.7], [-566.8, -1481.7], [-574.1, -1439.4]], SUN_E: Ring = [[-529.5, -1431.9], [-507.6, -1428.1], [-500.3, -1470.3], [-522.3, -1474.1]];
function sunshine(kit: Kit, close: boolean): void {
  const sheet = curtain(), tint = '#54707f', bronze = '#a58a5f';
  kit.walls(SUN_BASE, 0, 62, sheet, tint).loft(SUN_BASE, 62, offset(SUN_BASE, 1.3), 66, sheet, tint).cap(offset(SUN_BASE, 1.3), 66, matt(), '#6c7678');
  kit.prism(rect(-537, -1454, 0.17, 18, 30), 66, 138, sheet, '#46606d', matt(), '#6c7678');
  for (const ring of [SUN_W, SUN_E]) {
    kit.prism(ring, 66, 141, sheet, tint, matt(), '#6c7678'); openFrame(kit, ring, 141, 145, 6, bronze, 0.6);
    for (const l of sides(ring)) if (close) strips(kit, l, 5.4, 0.35, 66, 144, 0.35, bronze); else strips(kit, l, 12, 0.4, 66, 141, 0.3, bronze);
  }
  if (close) for (const l of sides(SUN_BASE)) strips(kit, l, 5.4, 0.35, 0, 62, 0.35, bronze);
  // Helipad on a gold funnel.
  kit.loft(circle(-556, -1457, 7, 8), 141, circle(-556, -1457, 13, 8), 148.6, matt(), '#b99a62').walls(circle(-556, -1457, 13.4, 8), 148.6, 150, matt(), '#8f979a').cap(circle(-556, -1457, 13.4, 8), 150, matt(), '#7e8486');
  const front = side(SUN_BASE, 1, 0.15); lay(kit, front, reach(front) * 0.3, reach(front) * 0.7, 6, 7.2, 5, matt(), bronze, true); if (close) letters(kit, 'SUNSHINE CENTER', spot(front, 0.5, 8.4, 5), 1.6, '#f3e7c8');
}

/** FLC Complex: a broad slab, beige grey, with a dark window band on every storey and letters on the roof. */
const FLC: Ring = facing([[-545.9, -1161.2], [-549.1, -1139.5], [-566.4, -1142], [-607.7, -1130.7], [-602, -1169.4]]);
function flc(kit: Kit, close: boolean): void {
  const tint = '#cbc6ba', skin = ribbon();
  kit.prism(offset(FLC, 1.2), 0, 21, curtain(), '#6f8791', matt(), '#a3a29a'); block(kit, FLC, 21, 145, skin, tint);
  for (const l of sides(FLC)) if (close) strips(kit, l, 6.8, 0.7, 21, 145, 0.35, '#d8d3c7'); else if (reach(l) > 15) strips(kit, l, 13.6, 0.9, 21, 145, 0.3, '#d8d3c7');
  machines(kit, FLC, 145, 4, '#b7b2a6');
  letters(kit, 'FLC COMPLEX', spot(side(FLC, 0.2, -1), 0.5, 149, 0.2), 4.4, '#2b66a6'); letters(kit, 'FLC', spot(side(FLC, 1, 0.1), 0.5, 149, 0.2), 4.4, '#2b66a6');
  if (close) letters(kit, 'FLC COMPLEX', spot(side(FLC, 1, 0.1), 0.5, 18.6, 1.6), 1.8, '#f2f4f4');
}

export const OFFICES: Landmark3D[] = [
  landmark('ben-xe-my-dinh', 'Bến xe Mỹ Đình', [STATION, rect(-620, -1274, 0, 60, 60)], station),
  landmark('song-da', 'Tòa nhà Sông Đà', [SD_A, SD_B, SD_C], songDa),
  landmark('vnpt-net', 'VNPT Net', [NET_BASE, NET], vnpt),
  landmark('handico', 'Tháp Handico', [HANDICO], handico),
  landmark('ceo-tower', 'Tháp CEO', [CEO_BASE], ceo),
  landmark('apex', 'Apex Tower', [APEX], apex),
  landmark('vicem', 'Vicem Tower', [VICEM_BASE], vicem),
  landmark('sunshine-center', 'Sunshine Center', [SUN_BASE], sunshine),
  landmark('flc-complex', 'FLC Complex', [FLC], flc),
];
