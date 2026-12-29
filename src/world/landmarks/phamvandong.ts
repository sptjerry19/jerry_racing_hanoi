import { PHAMVANDONG_VIADUCT } from './phamvandong-viaduct';
import { ground } from './thanglong-kit';
import { circle, type Kit, type Landmark3D, matt, offset, type Ring, type Spot } from './kit';
import { facade, landmark, lay, parapet, reach, side, spot } from './north-kit';
import { machines, punched, sides } from './north-skins';
import { C4, FRASER } from './phamvandong-outlines';
import { BLOCKS } from './phamvandong-blocks';
import { TOWERS } from './phamvandong-towers';

/** Công viên Hòa Bình: the white dove monument at the corner by the road, the obelisk, and the gate of white ribs on the far side. */
export const DOVE: Spot = [212, -5592], OBELISK: Spot = [412, -5104];
const WHITE = '#f4f3ee';
function dove(kit: Kit, near: boolean): void {
  const [x, z] = DOVE, n = near ? 24 : 10;
  kit.walls(circle(x, z, 16, n), 0, 0.6, matt(), '#cfcdc4').cap(circle(x, z, 16, n), 0.55, matt(), '#6f9499');
  // The wings lie across the line of sight from the corner of the two streets.
  const ux = 0.6, uz = 0.8, p = (u: number, v: number, y: number): number[] => [x + ux * u - uz * v, y, z + uz * u + ux * v];
  const needle = (r: number): Ring => [[-r, -r], [r, -r], [r, r], [-r, r]].map(([u, v]) => { const q = p(u, v, 0); return [q[0], q[2]]; });
  kit.loft(needle(1.5), 0.6, needle(0.55), 20, matt(), WHITE).loft(needle(0.55), 20, needle(0.08), 29, matt(), WHITE);
  for (const way of [1, -1]) {
    const k = near ? 8 : 3;
    const edge = (t: number, lower: boolean, v: number) => p(way * (0.6 + 17 * t), v, lower ? 9 + 5.5 * t ** 1.6 : 12.8 + 2.2 * t ** 1.6);
    for (let i = 0; i < k; i++) {
      const a = i / k, b = (i + 1) / k;
      for (const v of [0.45, -0.45]) kit.quad(edge(a, true, v), edge(b, true, v), edge(b, false, v), edge(a, false, v), matt(), WHITE);
      for (const lower of [true, false]) kit.quad(edge(a, lower, 0.45), edge(b, lower, 0.45), edge(b, lower, -0.45), edge(a, lower, -0.45), matt(), '#dddcd5');
    }
  }
}
function obelisk(kit: Kit, near: boolean): void {
  const [x, z] = OBELISK, n = near ? 20 : 6;
  kit.cap(circle(x, z, 24, n), 0.12, matt(), '#c9a79c');
  kit.walls(circle(x, z, 5, n), 0.1, 1.6, matt(), '#d8d5cc').cap(circle(x, z, 5, n), 1.6, matt(), '#c9c6bd');
  kit.loft(circle(x, z, 1.7, 4), 1.6, circle(x, z, 0.75, 4), 30, matt(), WHITE).loft(circle(x, z, 0.75, 4), 30, circle(x, z, 0.1, 4), 33, matt(), WHITE);
}
/** Two sets of five curved concrete ribs joined by cables, and the name on a black stone. */
export const GATE = { s: -3884, d: -546 };
function gate(kit: Kit, near: boolean): void {
  const { s, d } = GATE, p = (along: number, across: number, y: number): number[] => { const [x, z] = ground(s + along, d + across); return [x, y, z]; };
  const k = near ? 8 : 3;
  for (const way of [1, -1]) for (let r = 0; r < (near ? 5 : 3); r++) {
    const foot = 8 + r * (near ? 2.1 : 4.2), edge = (t: number, inner: boolean) => foot + 6.5 * t * t - (inner ? 0.85 * (1 - 0.5 * t) : 0);
    for (let i = 0; i < k; i++) {
      const a = i / k, b = (i + 1) / k;
      for (const across of [-0.45, 0.45]) kit.quad(p(way * edge(a, false), across, 15 * a), p(way * edge(b, false), across, 15 * b), p(way * edge(b, true), across, 15 * b), p(way * edge(a, true), across, 15 * a), matt(), WHITE);
      for (const inner of [false, true]) kit.quad(p(way * edge(a, inner), -0.45, 15 * a), p(way * edge(b, inner), -0.45, 15 * b), p(way * edge(b, inner), 0.45, 15 * b), p(way * edge(a, inner), 0.45, 15 * a), matt(), '#d9d8d1');
    }
  }
  if (!near) return;
  for (const y of [8.2, 9.6, 11]) for (let i = 0; i < 8; i++) { const a = i / 8 * 2 - 1, b = (i + 1) / 8 * 2 - 1, sag = (u: number) => y - 1.6 * (1 - u * u); kit.quad(p(a * 12, 0, sag(a)), p(b * 12, 0, sag(b)), p(b * 12, 0, sag(b) + 0.1), p(a * 12, 0, sag(a) + 0.1), matt(), '#55585a'); }
  // The stone faces away from the road, where one comes in.
  const stone: Ring = [ground(s - 7, d - 4), ground(s + 7, d - 4), ground(s + 7, d - 3.2), ground(s - 7, d - 3.2)];
  kit.prism(stone, 0, 3.2, matt(), '#23262a', matt(), '#23262a');
  const [x, z] = ground(s, d - 4.1), [ox, oz] = ground(s, d - 5.1);
  kit.sign('CÔNG VIÊN HÒA BÌNH', { back: '#23262a', front: '#f4f3ee' }, { x, y: 1.8, z, nx: ox - x, nz: oz - z }, 1.5);
}

/** Fraser Residence: white with a dark band of glass on every storey, its name on the roof. 27 storeys, read off a photograph. */
export const FRASER_TOP = 96;
function fraser(kit: Kit, near: boolean): void {
  const skin = facade('p-fraser', { floor: 3.5, bay: 2.4, wall: '#f1f0ec', glass: '#2a3035', shine: 0.25 }, (box, { pane }) => { box(0, 0.42, 1, 1, '#22272c'); box(0.03, 0.46, 0.97, 0.96, pane(0.03)); box(0, 0.38, 1, 0.42, '#c9cbc8'); });
  const [ring] = FRASER;
  kit.walls(ring, 0, FRASER_TOP, skin).cap(ring, FRASER_TOP, matt(), '#a5a7a2');
  parapet(kit, ring, FRASER_TOP, FRASER_TOP + 1.6, matt(), '#f1f0ec'); machines(kit, ring, FRASER_TOP, 4.5, '#e4e3de');
  if (near) for (const line of sides(ring)) if (reach(line) > 14) lay(kit, line, reach(line) * 0.47, reach(line) * 0.53, 0, FRASER_TOP + 1.6, 0.5, matt(), '#f1f0ec', true);
  for (const [dx, dz] of [[-0.64, 0.77], [-0.77, -0.64]]) kit.sign('FRASER RESIDENCE', { back: '#1b1d20', front: '#f4f4f0' }, spot(side(ring, dx, dz), 0.5, FRASER_TOP + 3.8, 0.5), 3.6);
}
/** The cream block of twelve storeys with a green roof that stands before it. */
function c4(kit: Kit, near: boolean): void {
  const [ring] = C4, cream = '#ead9a8';
  kit.walls(ring, 0, 41, punched(), cream).loft(offset(ring, 0.6), 41, offset(ring, -5), 44, matt(), '#5f8f6f').cap(offset(ring, -5), 44, matt(), '#6a9a78');
  if (near) for (const line of sides(ring)) lay(kit, line, 0, reach(line), 40.2, 41, 0.6, matt(), '#f6ecc8', true);
}

export const PHAMVANDONG: Landmark3D[] = [...PHAMVANDONG_VIADUCT, 
  landmark('hoa-binh-bo-cau', 'Công viên Hòa Bình', [circle(...DOVE, 18, 16)], dove),
  landmark('hoa-binh-thap', 'Công viên Hòa Bình', [circle(...OBELISK, 25, 16)], obelisk),
  landmark('hoa-binh-cong', 'Công viên Hòa Bình', [[ground(GATE.s - 20, GATE.d - 6), ground(GATE.s + 20, GATE.d - 6), ground(GATE.s + 20, GATE.d + 3), ground(GATE.s - 20, GATE.d + 3)]], gate),
  landmark('fraser-residence', 'Fraser Residence', FRASER, fraser),
  landmark('c4-xuan-dinh', 'Nhà C4 Xuân Đỉnh', C4, c4),
  ...TOWERS,
  ...BLOCKS,
];
