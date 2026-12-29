import { circle, type Kit, type Landmark3D, matt, middle, offset, type Ring, scaled } from './kit';
import { landmark, lay, ledges, parapet, piece, reach, spot } from './north-kit';
import { curtain, flats, machines, punched, ribbon, sides, strips } from './north-skins';
import { BAC_HA, LEADVISORS, MM_MEGA, MOIT, THE_NINE, VHC } from './phamvandong-outlines';
import { toRoad } from './phamvandong-road';

/** Offices and shops at the road side of Phạm Văn Đồng. Heights from the map's storeys where it has them. */
function vhc(kit: Kit, near: boolean): void {
  const [ring] = VHC, top = 52;
  kit.walls(ring, 0, top, ribbon(), '#c3ccd1').cap(ring, top, matt(), '#a5a7a2'); parapet(kit, ring, top, top + 1.5, matt(), '#dfe3e4'); machines(kit, ring, top, 4);
  const front = toRoad(ring);
  if (near) { lay(kit, front, 0, reach(front), 4.4, 5.6, 2.4, matt(), '#e6e8e8', true); kit.sign('VHC TOWER', { back: '#e6e8e8', front: '#1f4f8f' }, spot(front, 0.5, top - 2.4, 0.5), 2.6); }
}
/** Leadvisors Tower: a pair of glass blocks of 25 storeys over one base. */
function leadvisors(kit: Kit, near: boolean): void {
  const sheet = curtain(), top = 92;
  const half = (x0: number, x1: number): Ring => [[x0, -3662], [x0, -3642], [x1, -3649], [x1, -3662]];
  kit.walls(LEADVISORS[0], 0, 16, sheet, '#8f9ea6').cap(LEADVISORS[0], 16, matt(), '#a9aba7');
  for (const ring of [half(-186, -160), half(-153, -127)]) {
    kit.walls(ring, 16, top, sheet, '#6d93ab').cap(ring, top, matt(), '#8f9496'); parapet(kit, ring, top, top + 2.2, matt(), '#dce2e4');
    for (const line of sides(ring)) if (near) strips(kit, line, 7, 0.35, 16, top + 2.2, 0.3, '#dce2e4');
  }
  kit.walls(half(-160, -153), 16, 84, sheet, '#40525e').cap(half(-160, -153), 84, matt(), '#8f9496');
  if (near) kit.sign('LEADVISORS TOWER', { back: '#40525e', front: '#ffffff' }, spot(toRoad(LEADVISORS[0]), 0.5, 12.5, 0.5), 2);
}
/** Bộ Công Thương: a government block. Its height was not found: eleven storeys are a guess. */
function moit(kit: Kit, near: boolean): void {
  const [ring] = MOIT, top = 40, cream = '#e6dcc0';
  kit.walls(ring, 0, top, punched(), cream).cap(ring, top, matt(), '#a5a7a2'); parapet(kit, ring, top, top + 1.4, matt(), '#f1ead4');
  kit.prism(scaled(ring, 0.5), top, top + 4, punched(), cream, matt(), '#9b5a48');
  const front = toRoad(ring), l = reach(front);
  lay(kit, front, l * 0.3, l * 0.7, 0, top + 2.6, 0.9, matt(), '#efe6cc', true);
  if (!near) return;
  strips(kit, piece(front, l * 0.3, l * 0.7), 4, 0.6, 5, top, 1.4, '#f6efda');
  lay(kit, front, l * 0.35, l * 0.65, 4, 5, 4.5, matt(), '#d9d2bc', true);
  kit.sign('BỘ CÔNG THƯƠNG', { back: '#f1ead4', front: '#a4231c' }, spot(front, 0.5, 6.4, 1.6), 1.3);
  const at = spot(front, 0.5, top + 5, 1); kit.box(at.x, at.z, 0, 0.2, 0.2, top, top + 9, matt(), '#c9cccd').quad([at.x, top + 6.6, at.z], [at.x + 2.6, top + 6.6, at.z], [at.x + 2.6, top + 8.8, at.z], [at.x, top + 8.8, at.z], matt(), '#cf2a22');
}
/** Bắc Hà Lucky: a slab of flats of 19 storeys right at the road. */
function bacHa(kit: Kit, near: boolean): void {
  const [ring] = BAC_HA, top = 66;
  kit.walls(ring, 0, 14, punched(), '#b98f74');
  for (const line of sides(ring)) kit.walls(line, 14, top, reach(line) > 30 ? flats() : punched(), '#e8dcc6', true);
  kit.cap(ring, top, matt(), '#a5a7a2'); parapet(kit, ring, top, top + 1.5, matt(), '#b98f74'); machines(kit, ring, top, 4.5, '#d8cbb4');
  for (const line of sides(ring)) if (reach(line) > 30) { if (near) ledges(kit, line, 14, 15, 2, 1.2, 0.9, matt(), '#efe6d4'); strips(kit, line, reach(line) / 3, 1, 14, top + 1.5, 0.45, '#c9a78b'); }
}
/** AEON at The Nine: a wide base with the supermarket and one tower. Storeys are not mapped. */
function theNine(kit: Kit, near: boolean): void {
  const [ring] = THE_NINE, tower = scaled(ring, 0.6), top = 90;
  kit.walls(ring, 0, 19, ribbon(), '#e3e1da').cap(ring, 19, matt(), '#a9aba7');
  kit.walls(tower, 19, top, flats(), '#e5e1d6').cap(tower, top, matt(), '#a5a7a2'); parapet(kit, tower, top, top + 1.5, matt(), '#d5d0c2'); machines(kit, tower, top, 4);
  const front = toRoad(ring);
  lay(kit, front, reach(front) * 0.18, reach(front) * 0.82, 12, 17, 0.6, matt(), '#a6216f', true);
  kit.sign('AEON', { back: '#a6216f', front: '#ffffff' }, spot(front, 0.5, 14.5, 0.9), 4);
  if (near) lay(kit, front, 0, reach(front), 4.4, 5.4, 3, matt(), '#cfd1cc', true);
}
/** MM Mega Market Thăng Long, the old Metro: one long low hall behind its car park. Its colours were not found. */
function mmMega(kit: Kit, near: boolean): void {
  const [ring] = MM_MEGA, top = 11;
  kit.walls(ring, 0, top, matt(), '#dcddd8').cap(ring, top, matt(), '#b4b8b8').walls(offset(ring, 0.3), top - 1.6, top + 0.6, matt(), '#33568c');
  const front = toRoad(ring);
  kit.sign('MM MEGA MARKET', { back: '#dcddd8', front: '#173e86' }, spot(front, 0.5, 6.6, 0.6), 4);
  if (near) { lay(kit, front, reach(front) * 0.3, reach(front) * 0.7, 3.6, 4.4, 3.5, matt(), '#c7c9c4', true); const [x, z] = middle(ring); for (let i = -2; i <= 2; i++) kit.walls(circle(x + i * 14, z, 2.2, 8), top, top + 1.4, matt(), '#c2c5c2').cap(circle(x + i * 14, z, 2.2, 8), top + 1.4, matt(), '#999c9a'); }
}

export const BLOCKS: Landmark3D[] = [
  landmark('vhc-tower', 'VHC Tower', VHC, vhc),
  landmark('leadvisors', 'Tòa nhà Leadvisors', LEADVISORS, leadvisors),
  landmark('bo-cong-thuong', 'Bộ Công Thương', MOIT, moit),
  landmark('bac-ha-lucky', 'Tòa nhà Bắc Hà Lucky', BAC_HA, bacHa),
  landmark('aeon-the-nine', 'AEON The Nine', THE_NINE, theNine),
  landmark('mm-mega-thang-long', 'MM Mega Market Thăng Long', MM_MEGA, mmMega),
];
