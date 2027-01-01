import { type Kit, type Landmark3D, matt, metal, middle, offset, type Ring } from './kit';
import { heading, hipRoof, place, shaft } from './linhdam-kit';
import { busYard } from './phapvan';
import { OUTLINES as O } from './phapvan-outlines';
import { band, edges, FLATS, GRID, pier, podium } from './south-parts';
import { precinct, temple } from './temples';

/** Places beside the stretch at ground level, Pháp Vân to Lĩnh Nam, s 10300 to 15700. Heights without a source are estimates. */
function towers(kit: Kit, near: boolean, list: [ring: Ring, floors: number, tint: string][]): void {
  for (const [ring, floors, tint] of list) shaft(kit, near, { ring, y1: floors * 3.35, skin: floors > 30 ? GRID : FLATS, tint, base: 10 });
}
/** Temple grounds: a low wall and tiled halls. */
function grounds(kit: Kit, near: boolean, ring: Ring, halls: number): void {
  temple(kit, ring, halls, near);
  if (near) precinct(kit, ring);
}

export const PHAPVAN_SOUTH: Landmark3D[] = [
  place('den-chua-phap-van', 'Chùa, đình và nhà thờ Pháp Vân', [O.chuaPhapVan, O.dinhPhapVan, O.nhaTho], (kit, near) => {
    grounds(kit, near, O.chuaPhapVan, 3); grounds(kit, near, O.dinhPhapVan, 2);
    kit.walls(offset(O.nhaTho, -9), 0, 9, matt(), '#e6dcc4'); hipRoof(kit, offset(O.nhaTho, -9), 9, 5);
    // Buttresses with tall windows between them.
    if (near) for (const e of edges(offset(O.nhaTho, -9))) for (let i = 0, n = Math.max(1, Math.round(e.size / 4)); i < n; i++) { pier(kit, e, (i + 0.06) / n, 0.5, 0.45, 0, 7.6, '#d9cdb2'); if (e.size > 6) { pier(kit, e, (i + 0.55) / n, 1.5, 0.08, 2.2, 7, '#f0e8d6'); pier(kit, e, (i + 0.55) / n, 1.1, 0.12, 2.5, 6.7, '#2d3a42'); } }
  }),
  place('chua-tu-ky', 'Chùa Tứ Kỳ', [O.chuaTuKy], (kit, near) => grounds(kit, near, O.chuaTuKy, 2)),
  place('ben-xe-yen-so', 'Bến xe Yên Sở', [O.yenSo], (kit, near) => busYard(kit, near, O.yenSo, 90)),
  place('hateco-hoang-mai', 'Hateco Hoàng Mai', [O.hatecoA, O.hatecoB], (kit, near) => towers(kit, near, [[O.hatecoA, 25, '#efece4'], [O.hatecoB, 25, '#efece4']])),
  place('gamuda-leparc', 'LePARC by Gamuda', [O.leparc], (kit, near) => {
    // Low commercial blocks; their fronts were not seen, so they carry no names.
    if (near) podium(kit, O.leparc, 13.2, '#d8d2c4', true); else kit.prism(O.leparc, 0, 13.2, matt(), '#c9c4b8');
    band(kit, O.leparc, 0.8, 13.2, 14.4, '#e8e4da');
  }),
  place('den-so-thuong', 'Đình Sở Thượng, chùa Hưng Phúc', [O.dinhSoThuong, O.chuaHungPhuc], (kit, near) => { grounds(kit, near, O.dinhSoThuong, 2); grounds(kit, near, O.chuaHungPhuc, 2); }),
  place('dang-kiem-29-32d', 'Trung tâm Đăng kiểm 29-32D', [O.dangKiem], (kit, near) => {
    kit.walls(O.dangKiem, 0, 6, metal(), '#b9bfc2'); hipRoof(kit, O.dangKiem, 6, 2.2, '#6f8a9c');
    if (near) for (const e of edges(O.dangKiem)) for (let i = 0, n = Math.round(e.size / 6); i <= n; i++) pier(kit, e, Math.min(0.97, Math.max(0.03, i / n)), 0.4, 0.3, 0, 6, '#7d858a');
  }),
  place('the-one-the-two', 'The ONE, The TWO Residence', [O.theOne, O.theTwo], (kit, near) => towers(kit, near, [[O.theOne, 26, '#efe9dc'], [O.theTwo, 30, '#efe9dc']])),
  place('toa-abc-linh-nam', 'Tòa A, B, C', [O.toaA, O.toaB, O.toaC], (kit, near) => towers(kit, near, [[O.toaA, 33, '#eceae4'], [O.toaB, 35, '#eceae4'], [O.toaC, 31, '#eceae4']])),
  place('chua-khuyen-luong', 'Chùa Khuyến Lương', [O.khuyenLuong], (kit, near) => grounds(kit, near, O.khuyenLuong, 4)),
  place('nha-may-nuoc-nam-du', 'Nhà máy nước Nam Dư', [O.namDu], (kit, near) => {
    const [x, z] = middle(O.namDu), turn = heading(O.namDu);
    for (let i = -1; i <= 1; i++) kit.box(x + i * 45, z, turn, 32, 60, 0, 4.5, matt(), '#bcb9ae', matt(), '#8d9a94');
    if (near) kit.box(x, z + 55, turn, 40, 14, 0, 9, matt(), '#d9cfb4', matt(), '#9c5037');
  }),
];
