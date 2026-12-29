import { circle, type Kit, type Landmark3D, matt, offset, rect, type Ring, scaled } from './kit';
import { facing, landmark, lay, ledges, parapet, reach, side, spot } from './north-kit';
import { curtain, flats, machines, punched, sides, strips } from './north-skins';
import { INDOCHINA, UEB, VICTORY } from './phamvandong-outlines';
import { MAIDICH_ROAD } from './maidich-road';

/** Indochina Plaza Hà Nội: a tall beige oval of balconies, a second tower, a cream office slab, all on a white podium with a dark screen. */
const PODIUM: Ring = [[-205, -2162], [-205, -2066], [-82, -2066], [-82, -2118], [-115, -2162]];
/** Storeys as mapped (36, 32 and 16) at 3.3 m, above the podium's own height. */
const [TALL, SECOND, SLAB] = [119, 106, 58];
function indochina(kit: Kit, near: boolean): void {
  const [tall, second, slab] = INDOCHINA, white = '#ecebe6', beige = '#c4ab90', band = '#e6d9c6';
  kit.prism(PODIUM, 0, 19, punched(), white, matt(), '#b9bab4');
  for (const [ring, top] of [[tall, TALL], [second, SECOND]] as const) {
    kit.walls(ring, 19, top, flats(), beige).cap(ring, top, matt(), '#a89c8b');
    for (const line of sides(ring)) {
      if (near) { if (reach(line) > 2) ledges(kit, line, 23.6, top - 6, 6.6, 0.55, 0.7, matt(), band); } else if (reach(line) > 9) ledges(kit, line, 33, top - 6, 19.8, 0.5, 1, matt(), band);
    }
    // The crown: a ring of dark glazing under a white cap.
    kit.walls(offset(ring, -0.4), top, top + 4.4, curtain(), '#55616b').walls(offset(ring, 0.5), top + 4.4, top + 5.6, matt(), band).cap(offset(ring, 0.5), top + 5.6, matt(), '#9d968a');
  }
  kit.walls(slab, 19, SLAB, punched(), '#e9ddc4').cap(slab, SLAB, matt(), '#a7a89f'); parapet(kit, slab, SLAB, SLAB + 2, matt(), '#eee6d2');
  if (near) for (const line of sides(slab)) if (reach(line) > 12) strips(kit, line, 5, 0.5, 19, SLAB + 2, 0.35, '#efe7d4');
  machines(kit, slab, SLAB, 4, '#d9d3c4');
  // The big screen on the podium, towards the road.
  const front = side(PODIUM, -1, 0.2), l = reach(front);
  lay(kit, front, l * 0.45, l * 0.75, 19, 30, 1.2, matt(), '#15171a', true);
  if (near) { kit.sign('INDOCHINA PLAZA', { back: '#ecebe6', front: '#5a4b3c' }, spot(front, 0.6, 16.2, 0.5), 2.4); kit.sign('IPH', { back: '#ecebe6', front: '#3b3f45' }, spot(front, 0.2, 9, 0.5), 3); }
}

/** Victory, Elite and Happy Tower: three blocks of 30 storeys in a row. Their colour was not found. */
function towers(kit: Kit, near: boolean): void {
  for (const ring of VICTORY) {
    kit.walls(ring, 0, 14, punched(), '#d8d5cc').walls(ring, 14, 99, flats(), '#ddd8cc').cap(ring, 99, matt(), '#a5a7a2');
    parapet(kit, ring, 99, 100.6, matt(), '#e4e0d6'); machines(kit, ring, 99, 5, '#cfccc3');
    if (near) for (const line of sides(ring)) if (reach(line) > 16) strips(kit, line, 8, 0.6, 14, 100.6, 0.35, '#c7bcab');
  }
}

/** Nhà điều hành ĐHQGHN, 144 Xuân Thủy: a white tower of nine storeys under a grey mansard. Its place is estimated: the map has no outline for it. */
export const ADMIN: Ring = rect(-135, -2262, 0, 26, 19);
const HALL: Ring = rect(-108, -2262, 0, 24, 26);
function admin(kit: Kit, near: boolean): void {
  const white = '#f2f1ec', slate = '#565b61', skin = punched();
  kit.walls(ADMIN, 0, 33, skin, white).walls(offset(ADMIN, 0.7), 33, 34, matt(), white).cap(offset(ADMIN, 0.7), 34, matt(), white);
  kit.loft(offset(ADMIN, 0.2), 34, offset(ADMIN, -2.6), 38.5, matt(), slate).cap(offset(ADMIN, -2.6), 38.5, matt(), '#6b7077');
  kit.walls(HALL, 0, 10, skin, white).loft(offset(HALL, 0.6), 10, scaled(HALL, 0.45), 13, matt(), '#8c6a5c').cap(scaled(HALL, 0.45), 13, matt(), '#8c6a5c');
  const front = side(ADMIN, -1, 0);
  lay(kit, front, reach(front) * 0.36, reach(front) * 0.64, 0, 35.5, 0.7, matt(), white, true); lay(kit, front, reach(front) * 0.44, reach(front) * 0.56, 4, 31, 0.8, curtain(), '#8ea6b0', true);
  if (near) { kit.sign('ĐẠI HỌC QUỐC GIA HÀ NỘI', { back: '#f2f1ec', front: '#1d5b37' }, spot(front, 0.5, 33.3, 1), 0.9); const fountain = circle(-166, -2262, 7, 16); kit.walls(fountain, 0, 0.8, matt(), '#a4563f').cap(offset(fountain, -0.5), 0.7, matt(), '#6da7b8'); }
}

/** Trường Đại học Kinh tế (nhà E4): a red centre bay with louvres between white wings. */
function economics(kit: Kit, near: boolean): void {
  const [ring] = UEB, white = '#efede7', red = '#a8352c';
  kit.walls(ring, 0, 15, punched(), white).cap(ring, 15, matt(), '#a5a7a2'); parapet(kit, ring, 15, 16, matt(), white);
  const front = side(ring, -1, 0), l = reach(front);
  lay(kit, front, l * 0.36, l * 0.64, 0, 18, 0.9, matt(), red, true);
  if (!near) return;
  for (let y = 5.5; y < 16; y += 1.3) lay(kit, front, l * 0.4, l * 0.6, y, y + 0.35, 1.2, matt(), '#d98a7c', true);
  lay(kit, front, l * 0.3, l * 0.7, 4, 4.8, 3, matt(), white, true);
  kit.sign('TRƯỜNG ĐẠI HỌC KINH TẾ', { back: red, front: '#fdf6e8' }, spot(front, 0.5, 17, 1), 1.4);
}

export const MAIDICH: Landmark3D[] = [
  ...MAIDICH_ROAD,
  landmark('indochina-plaza', 'Indochina Plaza Hà Nội', [PODIUM], indochina),
  landmark('victory-elite-happy', 'Victory, Elite và Happy Tower', VICTORY.map(facing), towers),
  landmark('dhqg-144-xuan-thuy', 'Đại học Quốc gia Hà Nội', [ADMIN, HALL], admin),
  landmark('dh-kinh-te', 'Trường Đại học Kinh tế', UEB, economics),
];
