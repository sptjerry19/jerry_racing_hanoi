import { BufferAttribute, BufferGeometry, Color, type Material, Mesh, MeshStandardMaterial, ShapeUtils, Vector2 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Floats } from '../core/Floats';
import type { Sign } from './CityView';
import { facade, KINDS, type Kind, roofColour, shopFronts, wallColour } from './facades';
import { litWindows } from './night';
import type { SignLook } from './SignPen';
import type { SignSheet } from './tilesSigns';

/** Triangles with a normal, a place on the texture and a colour per corner. */
export class Batch {
  private readonly position = new Floats();
  private readonly normal = new Floats();
  private readonly uv = new Floats();
  private readonly colour = new Floats();
  get empty(): boolean { return this.position.size === 0; }
  point(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, c: Color): void {
    this.position.push3(x, y, z); this.normal.push3(nx, ny, nz); this.uv.push2(u, v); this.colour.push3(c.r, c.g, c.b);
  }
  mesh(material: Material, shadow: boolean): Mesh {
    const g = new BufferGeometry();
    for (const [name, data, size] of [['position', this.position, 3], ['normal', this.normal, 3], ['uv', this.uv, 2], ['color', this.colour, 3]] as const) g.setAttribute(name, new BufferAttribute(data.take(), size));
    g.computeBoundingSphere();
    const m = new Mesh(g, material);
    m.castShadow = shadow; m.receiveShadow = true; m.matrixAutoUpdate = false;
    return m;
  }
}

/** Rooms with a light of their own in one repeat of a facade, across and up. */
const ROOMS: Record<Kind, [number, number]> = { tube: [8, 4], flats: [4, 4], glass: [4, 4], public: [8, 4], block: [8, 4], hall: [6, 4] };

interface Materials { walls: Record<Kind, Material>; /** Colour of a facade seen from far away. */ tint: Record<Kind, Color>; plain: Material; fronts: MeshStandardMaterial }
let made: Materials | null = null;
/** Shared by all tiles; drawn once. */
export function materials(): Materials {
  if (made) return made;
  const walls = {} as Record<Kind, Material>, tint = {} as Record<Kind, Color>;
  for (const k of KINDS) {
    const map = facade(k);
    walls[k] = litWindows(new MeshStandardMaterial({ map, vertexColors: true, roughness: k === 'glass' ? 0.22 : 0.85, metalness: k === 'glass' ? 0.35 : 0, envMapIntensity: k === 'glass' ? 1.6 : 1 }), ROOMS[k], k === 'glass');
    tint[k] = average(map.image as HTMLCanvasElement);
  }
  const shops = shopFronts();
  return made = {
    walls, tint, plain: litWindows(new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), [1 / 3.6, 1 / 3.4]), fronts: new MeshStandardMaterial({ map: shops, emissiveMap: shops, emissive: '#ffe2b8', emissiveIntensity: 0, vertexColors: true, roughness: 0.6 }),
  };
}
function average(image: HTMLCanvasElement): Color {
  const n = 32, canvas = document.createElement('canvas'); canvas.width = canvas.height = n;
  const c = canvas.getContext('2d', { willReadFrequently: true })!, sum = new Color(0, 0, 0), one = new Color();
  c.drawImage(image, 0, 0, n, n);
  const { data } = c.getImageData(0, 0, n, n);
  for (let i = 0; i < data.length; i += 4) sum.add(one.setRGB(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255, 'srgb'));
  return sum.multiplyScalar(1 / (n * n));
}

const corners = (flat: number[]): Vector2[] => {
  const ring: Vector2[] = [];
  for (let i = 4; i < flat.length; i += 2) ring.push(new Vector2(flat[i], flat[i + 1]));
  return ShapeUtils.area(ring) < 0 ? ring.reverse() : ring;
};
function walls(b: Batch, ring: Vector2[], base: number, top: number, run: number, colour: Color): void {
  ring.forEach((a, i) => {
    const c = ring[(i + 1) % ring.length], size = a.distanceTo(c) || 1, nx = (c.y - a.y) / size, nz = -(c.x - a.x) / size;
    b.point(a.x, base, a.y, nx, 0, nz, run, base, colour); b.point(a.x, top, a.y, nx, 0, nz, run, top, colour); b.point(c.x, top, c.y, nx, 0, nz, run + size, top, colour);
    b.point(a.x, base, a.y, nx, 0, nz, run, base, colour); b.point(c.x, top, c.y, nx, 0, nz, run + size, top, colour); b.point(c.x, base, c.y, nx, 0, nz, run + size, base, colour);
    run += size;
  });
}
/** Level surface facing up. */
export function flat(b: Batch, ring: Vector2[], y: number, colour: Color, metres = false): void {
  for (const [i, j, k] of ShapeUtils.triangulateShape(ring, [])) for (const p of [ring[i], ring[k], ring[j]]) b.point(p.x, y, p.y, 0, 1, 0, metres ? p.x : 0, metres ? p.y : 0, colour);
}

/** Houses as plain coloured blocks: one mesh. The colour is that of the textured block seen from far away. */
export function massOf(buildings: number[][]): Mesh | null {
  const { tint, plain } = materials(), b = new Batch(), paint = new Color();
  for (const flatRing of buildings) {
    const [kindIndex, base, top, seed] = flatRing, kind = KINDS[kindIndex], ring = corners(flatRing);
    walls(b, ring, base, top, 0, paint.copy(wallColour(kind, seed)).multiply(tint[kind]));
    flat(b, ring, top, roofColour(kind, seed, top));
  }
  return b.empty ? null : b.mesh(plain, false);
}
/** Houses with drawn facades in real size: one mesh per kind of house, and the roofs. */
export function blocksOf(buildings: number[][]): Mesh[] {
  const made = materials(), sides = new Map<Kind, Batch>(), roofs = new Batch();
  for (const flatRing of buildings) {
    const [kindIndex, base, top, seed] = flatRing, kind = KINDS[kindIndex], ring = corners(flatRing);
    let b = sides.get(kind); if (!b) sides.set(kind, b = new Batch());
    walls(b, ring, base, top, seed % 5 * 3.2, wallColour(kind, seed));
    flat(roofs, ring, top, roofColour(kind, seed, top));
  }
  const meshes = [...sides].map(([k, b]) => b.mesh(made.walls[k], true));
  return roofs.empty ? meshes : [...meshes, roofs.mesh(made.plain, true)];
}

/** Several small meshes of one material as one. */
export function joined(meshes: Mesh[]): Mesh | null {
  if (meshes.length < 2) return meshes[0] ?? null;
  const m = new Mesh(mergeGeometries(meshes.map(m => m.geometry)), meshes[0].material);
  m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false;
  return m;
}

const LOOKS: Record<string, SignLook> = {
  bank: { back: '#0b4ea2', front: '#fff' }, cafe: { back: '#4a2f1f', front: '#ffe9c4' }, restaurant: { back: '#b3211d', front: '#fff4d6' }, fast_food: { back: '#d43a1c', front: '#fff' },
  pharmacy: { back: '#0c8a4a', front: '#fff' }, hospital: { back: '#f4f8fb', front: '#0b5fa8' }, clinic: { back: '#f4f8fb', front: '#0b7f86' }, school: { back: '#f2c230', front: '#7a1712' },
  hotel: { back: '#6b1f3a', front: '#ffe2a8' }, convenience: { back: '#e0661a', front: '#fff' }, supermarket: { back: '#c61f2b', front: '#fff' }, fuel: { back: '#1a3f8f', front: '#ffdf3d' },
  house: { back: '#7a1d1b', front: '#ffe9b0' },
};
const TOWERS: SignLook[] = [{ back: '#12263f', front: '#fff' }, { back: '#7c1620', front: '#fff' }, { back: '#0f4f57', front: '#fff' }, { back: '#1d1f24', front: '#ffd98a' }, { back: '#f3f5f6', front: '#163d74' }];
const SHOPS: SignLook[] = [LOOKS.restaurant, LOOKS.pharmacy, LOOKS.bank, LOOKS.convenience, { back: '#f5c518', front: '#a3120c' }, { back: '#fff', front: '#c1121f' }, LOOKS.cafe, { back: '#b0197e', front: '#fff' }];
/** Set dressing for houses the map has no name for: kinds of shop, never a business name. */
const TRADES = ['PHỞ BÒ', 'BÚN CHẢ', 'CƠM RANG', 'TRÀ ĐÁ', 'CÀ PHÊ', 'TẠP HÓA', 'NHÀ THUỐC', 'CẮT TÓC NAM NỮ', 'RỬA XE', 'SỬA XE MÁY', 'ĐIỆN THOẠI', 'VĂN PHÒNG PHẨM', 'QUẦN ÁO', 'GIÀY DÉP', 'HOA TƯƠI', 'BÁNH MÌ', 'TRÀ SỮA', 'BIA HƠI',
  'LẨU NƯỚNG', 'KARAOKE', 'NHÀ NGHỈ', 'PHOTOCOPY', 'ĐIỆN NƯỚC', 'NỘI THẤT', 'GẠO SẠCH', 'TRÁI CÂY', 'NHA KHOA', 'KÍNH MẮT', 'GIẶT LÀ', 'XÔI CHÈ', 'BÚN BÒ', 'MÁY TÍNH', 'ĐỒ GIA DỤNG', 'NHÀ ĐẤT', 'VẬT LIỆU XÂY DỰNG', 'ÁO CƯỚI'];

/** Names on walls, as the map has them. */
export function nameSigns(pen: SignSheet, signs: Sign[]): void {
  for (const s of signs) {
    const seed = Math.abs(Math.round(s.x * 7 + s.z * 3));
    if (s.k === 'tower') {
      const look = TOWERS[[...s.t].reduce((a, c) => a + c.charCodeAt(0), 0) % TOWERS.length];
      const height = Math.min(6.5, Math.max(1.6, s.w * 0.86 / pen.aspect(s.t, look)));
      pen.board(s.t, look, { ...s, y: s.h - height / 2 - 1.2 }, height);
      continue;
    }
    const look = LOOKS[s.k] ?? SHOPS[seed % SHOPS.length], aspect = pen.aspect(s.t, look);
    const height = Math.min(s.k !== 'house' ? 1.3 : s.w > 25 ? 3.6 : 1.7, Math.max(0.55, s.w * 0.92 / aspect)), y = Math.min(s.h - height / 2 - 0.3, s.k === 'house' && s.w > 25 ? Infinity : 3 + height / 2 + (s.row ?? 0) * 1.45);
    pen.board(s.t, look, { ...s, y }, height);
    // A second board sticking out of the wall, for people driving along it.
    const small = Math.min(0.95, 4.2 / aspect), out = small * aspect / 2 + 0.3, side = s.w / 2 - 0.3;
    pen.board(s.t, look, { x: s.x + s.nx * out + s.nz * side, y: y + 1.6, z: s.z + s.nz * out - s.nx * side, nx: s.nz, nz: -s.nx }, small, true);
  }
}
/** Shop fronts of houses without a known name, with a trade written over them. */
export function shopsOf(pen: SignSheet, fronts: number[][]): Mesh | null {
  const b = new Batch(), white = new Color(1, 1, 1);
  for (const [x, z, nx, nz, w] of fronts) {
    const seed = Math.abs(Math.round(x * 13 + z * 7)), half = w * 0.46, tile = seed % 4;
    const at = (r: number, y: number) => b.point(x + nx * 0.18 + nz * half * r, y, z + nz * 0.18 - nx * half * r, nx, 0, nz, (tile + (r + 1) / 2) / 4, y / 3, white);
    at(-1, 0); at(1, 0); at(1, 3); at(-1, 0); at(1, 3); at(-1, 3);
    const text = TRADES[(seed >> 2) % TRADES.length], look = SHOPS[(seed >> 3) % SHOPS.length], height = Math.min(1.15, w * 0.9 / pen.aspect(text, look));
    pen.board(text, look, { x, z, nx, nz, y: 3.65 }, height);
  }
  return b.empty ? null : b.mesh(materials().fronts, false);
}
