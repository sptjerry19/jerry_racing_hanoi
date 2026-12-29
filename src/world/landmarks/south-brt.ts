import { glass, type Kit, type Landmark3D, matt, metal, rect, type Spot } from './kit';

/**
 * Stops of bus rapid transit line 01 in the middle of Lê Văn Lương and Tố Hữu. That they stand in front of HUD Tower and between Viwaseen and
 * HH2 is seen in photographs of those buildings; places and sizes are judged from the gap between the carriageways on the map.
 */
const TURN = Math.atan2(0.8, -0.6); // the two streets run alike
/** Raised platform with glass sides under a flat white roof, 34 m along the street. */
function stop(kit: Kit, [x, z]: Spot, name: string, near: boolean): void {
  const at = (u: number, v: number): Spot => [x + Math.sin(TURN) * u - Math.cos(TURN) * v, z + Math.cos(TURN) * u + Math.sin(TURN) * v];
  kit.box(x, z, TURN, 4, 34, 0, 0.9, matt(), '#b9b6ae').box(x, z, TURN, 5, 33, 4.1, 4.5, matt(), '#f1f3f2');
  if (!near) return;
  for (let u = -15; u <= 15; u += 5) for (const v of [-1.7, 1.7]) kit.box(...at(u, v), TURN, 0.18, 0.18, 0.9, 4.1, metal(), '#d3d8d9');
  for (const v of [-1.75, 1.75]) for (let u = -15; u < 15; u += 5) { const a = at(u + 0.8, v), b = at(u + 4.2, v); kit.quad([a[0], 0.9, a[1]], [b[0], 0.9, b[1]], [b[0], 3.1, b[1]], [a[0], 3.1, a[1]], glass(), '#9fc3bf'); }
  kit.box(x, z, TURN, 5.1, 33.1, 3.75, 4.1, matt(), '#1b9a5a');
  for (const o of [-1, 1]) { const p = at(o * 16.7, 0); kit.sign(`BRT ${name}`, { back: '#1b9a5a', front: '#ffffff' }, { x: p[0], y: 3.5, z: p[1], nx: Math.sin(TURN) * o, nz: Math.cos(TURN) * o }, 0.7); }
}
/** Covered footbridge with stairs along the pavement at both ends. */
function footbridge(kit: Kit, a: Spot, b: Spot, near: boolean): void {
  const size = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / size, uz = (b[1] - a[1]) / size, turn = Math.atan2(ux, uz), mid: Spot = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], teal = '#2f9c9a';
  kit.box(...mid, turn, 3.2, size, 5.2, 5.8, matt(), '#c3c8c7');
  kit.sheet(near ? 6 : 2, 1, (u, v) => { const w = (u - 0.5) * 3.8, s = (v - 0.5) * (size + 1); return [mid[0] + ux * s - uz * w, 8.4 + 0.7 * Math.sin(Math.PI * u), mid[1] + uz * s + ux * w]; }, metal(), teal);
  for (const k of [-1.55, 1.55]) kit.quad([a[0] - uz * k, 5.8, a[1] + ux * k], [b[0] - uz * k, 5.8, b[1] + ux * k], [b[0] - uz * k, 6.9, b[1] + ux * k], [a[0] - uz * k, 6.9, a[1] + ux * k], matt(), '#dfe5e4');
  for (const p of [a, mid, b]) kit.box(...p, turn, 1, 1, 0, 5.2, matt(), '#b9bdbb');
  if (near) for (let s = 0; s <= size; s += 4) for (const k of [-1.5, 1.5]) kit.box(a[0] + ux * s - uz * k, a[1] + uz * s + ux * k, turn, 0.12, 0.12, 5.8, 8.5, metal(), '#8fb9b7');
  for (const p of [a, b]) for (const o of [-1, 1]) {
    const q = (u: number, w: number, y: number) => [p[0] - uz * o * u + ux * w, y, p[1] + ux * o * u + uz * w];
    kit.quad(q(1.5, -1, 5.7), q(1.5, 1, 5.7), q(12, 1, 0), q(12, -1, 0), matt(), '#a9adab');
    for (const w of [-1, 1]) kit.quad(q(1.5, w, 5.4), q(12, w, 0), q(12, w, 1), q(1.5, w, 6.8), matt(), teal);
  }
}
const place = (id: string, name: string, at: Spot, bridge?: [Spot, Spot]): Landmark3D => {
  const build = (kit: Kit, near: boolean) => { stop(kit, at, name, near); if (bridge) footbridge(kit, ...bridge, near); };
  return { id, name: `Nhà chờ BRT ${name}`, x: at[0], z: at[1], clear: [rect(at[0], at[1], TURN, 5, 34)], near: kit => build(kit, true), far: kit => build(kit, false) };
};
export const BRT: Landmark3D[] = [
  place('brt-le-van-luong', 'LÊ VĂN LƯƠNG', [1754, 1594]),
  place('brt-to-huu', 'TỐ HỮU', [1124, 2112], [[1134.5, 2083], [1155.5, 2111.5]]),
];
