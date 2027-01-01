import type { MeshStandardMaterial } from 'three';
import { mulberry32 } from '../../core/rng';
import { glass, type Kit, type Landmark3D, matt, metal, middle, offset, type Ring, scaled, type Spot } from './kit';
import { ALONG, asphalt, car, clad, palm, paving, plot, post, type Put, ring, sd, tile, tree } from './middle-kit';
import { OUTLINES } from './middle-outlines';

type Name = keyof typeof OUTLINES;
type Skin = () => MeshStandardMaterial;
const outline = (name: Name): Ring => ring(OUTLINES[name] as [number, number][]);
const O = sd(0, 0), AHEAD = sd(1, 0).map((v, i) => v - O[i]) as Spot, RIGHT = sd(0, 1).map((v, i) => v - O[i]) as Spot;

/** Skin of four bays by four floors, a bay 64 px wide. `cell` draws the n-th one; `r` is a fixed random number. */
type Box = (colour: string, x: number, y: number, w: number, h: number) => void;
const facade = (name: string, cell: (box: Box, x: number, y: number, r: number, n: number) => void, look?: Parameters<typeof tile>[3]): Skin => () => tile(name, [256, 256], (_c, _w, _h, box) => {
  const random = mulberry32(name.length * 7 + 3); for (let n = 0; n < 16; n++) cell(box, n % 4 * 64, (n >> 2) * 64, random(), n);
}, look);
const pane = (r: number): string => `rgb(${50 + r * 38 | 0},${64 + r * 40 | 0},${76 + r * 42 | 0})`;

const cream = facade('cream flats', (box, x, y, r, n) => { box('#e3d6b4', x, y, 64, 64); if (n % 2) { box('#86785e', x + 6, y + 12, 52, 44); box(pane(r), x + 12, y + 14, 40, 26); box('#eadfc0', x + 5, y + 40, 54, 16); } else { box('#efe5c9', x + 13, y + 14, 38, 36); box(pane(r), x + 16, y + 17, 32, 30); box('#d9ceb0', x + 31, y + 17, 2, 30); } box('#cbbd98', x, y + 61, 64, 3); });
const frame = facade('white frame', (box, x, y, r) => { box('#d6d6d2', x, y, 64, 64); box('#bbbcba', x, y + 58, 64, 6); box(pane(r), x + 14, y + 12, 38, 38); box('#aab0b2', x + 32, y + 12, 2, 38); });
/** Thăng Long Number One: white floors as unbroken bands, green-grey glass between, one dark recess in four bays. */
const bands = facade('white bands', (box, x, y, r, n) => { const dark = n % 4 === 1; box('#e2e1db', x, y, 64, 64); box(dark ? '#3b423f' : `rgb(${72 + r * 30 | 0},${88 + r * 30 | 0},${86 + r * 26 | 0})`, x, y + 14, 64, 34); box('#aeb3ae', x + 30, y + 14, 3, 34); if (dark) box('#5a615d', x + 6, y + 40, 52, 8); else box('#e2e1db', x, y + 14, 4, 34); });
/** D'Capitale: warm white walls, one bay in four a darker upright strip. */
const grid = facade('cream grid', (box, x, y, r, n) => { const strip = n % 4 === 2; box(strip ? '#a2937a' : '#dbd5c6', x, y, 64, 64); for (const i of [0, 32]) { box(pane(r), x + i + 5, y + 10, 21, 40); box('#b3ac9a', x + i + 5, y + 38, 21, 3); } box(strip ? '#b3a58b' : '#e9e4d6', x, y + 56, 64, 8); box('#9c9481', x + 62, y, 2, 64); });
/** The Summit, unfinished: dark glass between bare concrete floors, a few panes standing open. */
const raw = facade('raw concrete', (box, x, y, r) => { box('#8f9294', x, y, 64, 64); box(`rgb(${44 + r * 18 | 0},${58 + r * 22 | 0},${74 + r * 26 | 0})`, x + 2, y + 12, 60, 46); box('#aeb0b1', x + 31, y + 12, 3, 46); if (r > 0.82) box('#b9c4cc', x + 8, y + 16, 16, 22); });
/** Its front to Trần Duy Hưng: a glass shaft braced by great crosses, between flanks of grey triangles. */
const lattice = () => tile('summit lattice', [256, 512], (c, w, h, box) => {
  box('#8b8e91', 0, 0, w, h); box('#31435a', 48, 0, w - 96, h);
  for (let y = 0; y < h; y += 46) box('#56687d', 48, y, w - 96, 2);
  for (let x = 48; x < w - 48; x += 32) box('#56687d', x, 0, 2, h);
  c.fillStyle = '#b9bcbe'; for (const [x, s] of [[0, 1], [w, -1]]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + s * 48, h / 2); c.lineTo(x, h); c.fill(); }
  c.strokeStyle = '#c9ced1'; c.lineWidth = 5; c.beginPath(); c.moveTo(48, 0); c.lineTo(w - 48, h); c.moveTo(w - 48, 0); c.lineTo(48, h); c.stroke();
}, { roughness: 0.25, metalness: 0.25, env: 1.2 });
/** Mandarin Garden: white bands and glass balconies with ochre floors here and there. */
const ochre = facade('ochre floors', (box, x, y, r, n) => { box('#dfdbd0', x, y, 64, 64); box(pane(r), x + 4, y + 12, 56, 32); box('#93aba5', x + 4, y + 36, 56, 8); if (n % 4 === 3) box('#c2a468', x, y, 14, 64); box(n % 4 > 1 ? '#c9ab6e' : '#e6e2d8', x, y + 56, 64, 8); });
/** Its end walls: a patchwork of upright ochre, brown and white panels. */
const patchwork = facade('ochre patchwork', (box, x, y, _r, n) => { for (let i = 0; i < 4; i++) box(['#a97b49', '#cdc2ab', '#95673f', '#b9995f', '#dbd4c4'][(i * 2 + n * 3 + (n >> 2)) % 5], x + i * 16, y, 16, 64); });
/** Roygent Parks: pale stone piers, every other bay a dark upright strip. */
const hotel = facade('stone hotel', (box, x, y, r, n) => { box('#c6c1b7', x, y, 64, 64); if (n % 2) { box('#3b3836', x + 7, y, 50, 64); box(pane(r), x + 11, y + 14, 42, 34); } else box('#4a4745', x + 17, y + 14, 30, 36); box('#aaa59b', x, y + 61, 64, 3); });
/** Taisei Square: a flat curtain of reflecting blue glass, ruled by black floor lines. */
const mirror = facade('mirror glass', (box, x, y, r) => { box(`rgb(${70 + r * 26 | 0},${106 + r * 30 | 0},${136 + r * 34 | 0})`, x, y, 64, 64); box('#111a22', x, y + 55, 64, 9); for (const i of [0, 32]) box('#31485a', x + i, y, 2, 64); }, { roughness: 0.12, metalness: 0.45, env: 1.6 });
const pillars = facade('white pillars', (box, x, y, r) => { box('#dcdad3', x, y, 64, 64); box('#3c4246', x + 8, y + 4, 48, 56); box(pane(r), x + 11, y + 14, 42, 34); box('#a9a59b', x + 8, y + 50, 48, 7); });
const night = facade('dark glass', (box, x, y, r) => { box('#1f2f3c', x, y, 64, 64); box(`rgb(${44 + r * 26 | 0},${72 + r * 34 | 0},${94 + r * 40 | 0})`, x + 1, y + 4, 62, 42); box('#8fa2ab', x, y + 48, 64, 5); box('#16222c', x, y, 2, 64); }, { roughness: 0.14, metalness: 0.4, env: 1.5 });
const blue = facade('blue glass', (box, x, y, r) => { box('#35637c', x, y, 64, 64); box(`rgb(${60 + r * 40 | 0},${112 + r * 40 | 0},${145 + r * 40 | 0})`, x + 2, y + 6, 60, 44); box('#2f5468', x, y + 52, 64, 3); }, { roughness: 0.16, metalness: 0.35, env: 1.5 });
const stone = facade('cream stone', (box, x, y, r) => { box('#d0c6b1', x, y, 64, 64); box('#afa590', x + 14, y + 10, 38, 44); box(`rgb(${50 + r * 30 | 0},${88 + r * 30 | 0},${120 + r * 30 | 0})`, x + 17, y + 12, 32, 40); box('#bdb29c', x, y + 62, 64, 2); });
const shops = facade('shop floor', (box, x, y, r) => { box('#cbc5b8', x, y, 64, 64); box(pane(0.4 + r * 0.6), x + 5, y + 10, 54, 46); box('#dedad0', x + 31, y + 10, 2, 46); });

interface Tower {
  id: Name; name: string; floors: number; height: number;
  skin: Skin; bay: number;
  /** Lowest storeys: their height, how far they stand out and their skin. */
  base?: [height: number, out: number, skin?: Skin];
  trim: string;
  /** What stands on the roof, and near by the bars and blocks of the walls. */
  crown?: (k: Kit, r: Ring, h: number, close: boolean) => void;
  /** Name under the roof on the sides that face the road, back along it (north) or ahead (south). */
  sign?: { text: string; back: string; front: string; height: number; sides: ('road' | 'north' | 'south')[] };
}

/** The longest, outermost edge of an outline that faces a given way. */
function edge(name: Name, side: 'road' | 'north' | 'south'): { x: number; z: number; nx: number; nz: number } {
  const left = OUTLINES[name][0][1] < 0, [v, sign] = side === 'road' ? [RIGHT, left ? 1 : -1] : [AHEAD, side === 'south' ? 1 : -1], w = [v[0] * sign, v[1] * sign], r = offset(outline(name), 0);
  const sides = r.map(([x, z], i) => { const [p, q] = r[(i + 1) % r.length], long = Math.hypot(p - x, q - z), at = { x: (x + p) / 2, z: (z + q) / 2, nx: (q - z) / long, nz: (x - p) / long }; return { at, facing: at.nx * w[0] + at.nz * w[1], rank: long + (at.x * w[0] + at.z * w[1]) * 0.6 }; });
  return sides.filter(s => s.facing > 0.75).reduce((a, b) => b.rank > a.rank ? b : a).at;
}
/** Upright bars standing out of the walls, about `gap` metres apart. */
function fins(k: Kit, outer: Ring, y0: number, y1: number, gap: number, deep: number, wide: number, colour: string): void {
  const r = offset(outer, 0);
  r.forEach(([x, z], i) => {
    const [p, q] = r[(i + 1) % r.length], long = Math.hypot(p - x, q - z), ux = (p - x) / long, uz = (q - z) / long, n = Math.round(long / gap), w = wide / 2;
    for (let j = 0; j <= n; j++) {
      const f = n ? w + j / n * (long - wide) : long / 2, at = (along: number, out: number): Spot => [x + ux * (f + along) + uz * out, z + uz * (f + along) - ux * out], bar = [at(-w, 0), at(-w, deep), at(w, deep), at(w, 0)];
      k.walls(bar, y0, y1, matt(), colour, true).cap(bar, y1, matt(), colour);
    }
  });
}
function tower(k: Kit, t: Tower, close: boolean): void {
  const r = outline(t.id), [low, out, skin] = t.base ?? [0, 0], h = t.height, floor = (h - low) / (t.floors - Math.round(low / 4.5)), rim = offset(r, 0.35);
  if (low) { const b = offset(r, out); clad(k, b, 0, low, (skin ?? shops)(), 16, 16); k.cap(b, low, matt(), '#a9a69e'); }
  clad(k, r, low, h, t.skin(), t.bay * 4, floor * 4);
  k.walls(rim, h - 0.6, h + 1.3, matt(), t.trim).cap(rim, h + 1.3, matt(), '#a7a59f');
  if (t.crown) t.crown(k, r, h + 1.3, close); else k.prism(scaled(r, 0.45), h + 1.3, h + 5, matt(), t.trim);
  if (t.sign && close) for (const side of t.sign.sides) { const e = edge(t.id, side); k.sign(t.sign.text, t.sign, { ...e, x: e.x + e.nx * 0.5, z: e.z + e.nz * 0.5, y: h - 1 - t.sign.height / 2 }, t.sign.height); }
}

const block = (k: Kit, s: number, d: number, across: number, along: number, y0: number, y1: number, colour: string): Kit => k.box(...sd(s, d), ALONG, across, along, y0, y1, matt(), colour);
const capitale = (id: Name, floors: number, height: number, podium = true): Tower => ({
  id, name: `Vinhomes D'Capitale ${id.toUpperCase()}`, floors, height, skin: grid, bay: 6.4, base: podium ? [12, 2] : undefined, trim: '#c4bfb4',
  // The scalloped crown: a row of small arches along the roof.
  crown: (k, outer, h, close) => {
    k.prism(scaled(outer, 0.6), h, h + 4.5, matt(), '#b0aba0'); if (!close) return;
    const r = offset(outer, 0.2);
    r.forEach(([x, z], i) => {
      const [p, q] = r[(i + 1) % r.length], n = Math.max(1, Math.round(Math.hypot(p - x, q - z) / 6)), at = (f: number, up: number) => [x + (p - x) * f / n, h - 0.1 + up * 2.6, z + (q - z) * f / n], rise = (a: number) => Math.sin(a / 5 * Math.PI);
      for (let j = 0; j < n; j++) for (let a = 0; a < 5; a++) k.quad(at(j + a / 5, 0), at(j + (a + 1) / 5, 0), at(j + (a + 1) / 5, rise(a + 1)), at(j + a / 5, rise(a)), matt(), '#c9c5ba');
    });
  },
});
const flats = (id: Name, name: string, floors: number): Tower => ({
  id, name, floors, height: floors * 3.35, skin: cream, bay: 4, base: [8, 0.8], trim: '#d6c8a6',
  crown: (k, r, h) => { k.prism(scaled(r, 0.7), h, h + 3, matt(), '#cfc09a').prism(scaled(r, 0.4), h + 3, h + 7, matt(), '#c6b68c'); },
});
/** `ends` are the walls with the patchwork. */
const mandarin = (id: Name, floors: number, ...ends: Parameters<typeof plot>[]): Tower => ({
  id, name: 'Mandarin Garden', floors, height: floors * 3.6, skin: ochre, bay: 5, trim: '#b3935a',
  crown: (k, r, h) => { k.prism(scaled(r, 0.4), h, h + 4, matt(), '#c6b99c'); for (const e of ends) { clad(k, plot(...e), 7, h + 1.2, patchwork(), 14, 14.4); k.cap(plot(...e), h + 1.2, matt(), '#b3935a'); } },
});
/** Corner tower of Mandarin Garden: a higher stair, the owner's name over the front that looks at the crossing, a round glass shop at its foot. */
function cornerTower(k: Kit, _r: Ring, h: number, close: boolean): void {
  block(k, 3730, -494, 14, 26, h, h + 4, '#b0a695'); k.prism(ring([[3684, -513], [3691, -520], [3700, -512], [3693, -505]]), h, h + 3.6, matt(), '#a99a80');
  clad(k, plot(3747.8, 3749.6, -503.9, -482.9), 7, h, patchwork(), 14, 14.4);
  if (!close) return;
  const [x, z] = sd(3706, -492.4), [nx, nz] = [0, 1].map(i => (RIGHT[i] - AHEAD[i]) / Math.SQRT2);
  k.sign('HÒA PHÁT', { back: '#dcd8cc', front: '#1f4e9c' }, { x, z, y: h + 2.1, nx, nz }, 3.8);
  const shop: Ring = Array.from({ length: 24 }, (_, i) => { const u = Math.cos(i * Math.PI / 12) * 25, v = Math.sin(i * Math.PI / 12) * 15; return sd(3699 + u * 0.74 - v * 0.67, -499.6 + u * 0.67 + v * 0.74); });
  clad(k, shop, 0, 14, tile('mandarin glass', [128, 128], (_c, w, y, box) => { box('#79b0a4', 0, 0, w, y); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) box(['#8fbfb3', '#80b2a6', '#9ccabf'][(i + j) % 3], i * 32 + 2, j * 43 + 2, 29, 39); }, { roughness: 0.2, env: 1.4 }), 8, 14);
  k.cap(shop, 14, matt(), '#b5c3bc');
}
/** Vimeco on Phạm Hùng: corner blocks a little higher than the middle, two small houses on the roof, a round bay beside the entrance. */
function vimeco(k: Kit, r: Ring, h: number, close: boolean): void {
  for (const s of [2901.6, 2925.6]) for (const d of [-74.6, -91]) block(k, s, d, 7.4, 7.4, h, h + 2.4, '#d9caa2');
  for (const s of [2908, 2919]) k.box(...sd(s, -83), ALONG, 8, 6, h, h + 5.4, matt(), '#c8b78f', matt(), '#8d6f53');
  if (!close) return;
  fins(k, r, 13, h, 10.5, 1, 3.4, '#dccfa9');
  const bay: Ring = Array.from({ length: 16 }, (_, i) => sd(2928 + Math.cos(i * Math.PI / 8) * 7, -71 + Math.sin(i * Math.PI / 8) * 7));
  clad(k, bay, 0, 13.4, shops(), 16, 16); k.cap(bay, 13.4, matt(), '#7d9a5c');
}

const NUMBER_ONE = { text: 'THĂNG LONG NUMBER ONE', back: '#dcdbd5', front: '#174a94' };
const TOWERS: Tower[] = [
  { id: 'numberOneA', name: 'Thăng Long Number One A', floors: 40, height: 146, skin: bands, bay: 5.6, base: [12, 6], trim: '#e6e5df',
    crown: (k, r, h, close) => { k.prism(scaled(r, 0.62), h, h + 4.7, matt(), '#d6d5cf'); if (close) fins(k, r, 12, h + 2.5, 21, 0.9, 1.5, '#e6e5df'); }, sign: { ...NUMBER_ONE, height: 3.4, sides: ['road', 'north', 'south'] } },
  { id: 'numberOneB', name: 'Thăng Long Number One B', floors: 40, height: 146, skin: bands, bay: 5.6, base: [12, 4], trim: '#e6e5df',
    crown: (k, r, h, close) => { for (const [s, d] of [[3589, 98], [3570, 73]]) block(k, s, d, 18, 16, h, h + 4.7, '#d6d5cf'); if (close) fins(k, r, 12, h + 2.5, 15, 0.9, 1.5, '#e6e5df'); }, sign: { ...NUMBER_ONE, height: 2.8, sides: ['road', 'north', 'south'] } },
  { id: 'taisei', name: 'Taisei Square Hà Nội', floors: 20, height: 87.9, skin: mirror, bay: 3.6, base: [9, 0.4, night], trim: '#151d24', crown: (k, r, h) => { k.prism(scaled(r, 0.6), h, h + 4, matt(), '#59646b'); }, sign: { text: 'TAISEI SQUARE', back: '#1f2d38', front: '#ffffff', height: 2.4, sides: ['road', 'north'] } },
  { id: 'roygent', name: 'Roygent Parks Hanoi', floors: 24, height: 91.5, skin: hotel, bay: 3.8, base: [9, 0.6], trim: '#b5b0a6', sign: { text: 'ROYGENT PARKS', back: '#5a5650', front: '#f7ecd2', height: 2.2, sides: ['road'] } },
  { id: 'vinata', name: 'Vinata Tower', floors: 31, height: 102, skin: pillars, bay: 4.2, base: [13, 0.5], trim: '#dcdad3',
    crown: (k, r, h, close) => { k.prism(scaled(r, 0.5), h, h + 2.7, matt(), '#c3bfb4'); if (close) { fins(k, r, 13, h + 2, 12, 0.6, 1.4, '#e0ded7'); k.walls(offset(r, 0.7), h + 1.9, h + 2.7, matt(), '#e0ded7'); } }, sign: { text: 'VINATA TOWER', back: '#dcdad3', front: '#7a2f1f', height: 2.2, sides: ['road'] } },
  { id: 'vimeco', name: 'Tòa nhà Vimeco Phạm Hùng', floors: 25, height: 88, skin: cream, bay: 4, base: [13, 3.2], trim: '#cbb98e', crown: vimeco, sign: { text: 'VIMECO', back: '#8b2a1f', front: '#fff3d6', height: 2.4, sides: ['road'] } },
  flats('ct1', 'Tòa nhà CT1 Vimeco', 25), flats('ct2', 'Tòa nhà CT2 Vimeco', 27), flats('ct3', 'Tòa nhà CT3 Vimeco', 25),
  { id: 'ct4', name: 'Tòa nhà CT4 Vimeco', floors: 39, height: 144.6, skin: frame, bay: 3.4, base: [22, 1.6], trim: '#cbcbc7',
    // Dark brown shafts climb every side and stand up above the roof.
    crown: (k, r, h, close) => { k.prism(scaled(r, 0.66), h, h + 4, matt(), '#c1c1bc'); for (const s of [3050, 3083]) for (const d of [-329.6, -362.6]) block(k, s, d, 2.4, 6.5, 22, h + 4, '#5a4a3c'); for (const s of [3033, 3099.6]) block(k, s, -346, 6, 2, 22, h + 2.5, '#5a4a3c'); if (close) fins(k, offset(r, 1.6), 0, 22, 8, 0.8, 1.6, '#bdbcb6'); } },
  capitale('c1', 39, 142), capitale('c2', 45, 158), capitale('c3', 41, 148), capitale('c5', 45, 165), capitale('c6', 42, 158, false), capitale('c7', 42, 158, false),
  { ...mandarin('mandarinA', 24), crown: cornerTower },
  mandarin('mandarinB1', 26, [3678.6, 3711.4, -546.5, -544.9]), mandarin('mandarinB2', 29, [3676.6, 3678.2, -614.9, -588]), mandarin('mandarinB3', 27, [3745.4, 3746.8, -616.5, -575]),
  mandarin('mandarinC1', 27, [3772.6, 3774.2, -616.6, -573.2]), mandarin('mandarinC2', 29, [3841, 3842.4, -615.8, -586]), mandarin('mandarinC3', 26, [3811.5, 3840, -544.8, -543.2]),
  mandarin('mandarinD1', 20, [3772.8, 3774.4, -523.2, -481]), mandarin('mandarinD2', 25, [3842, 3843.4, -524, -488.4]),
  { id: 'charmvit', name: 'Charmvit Tower', floors: 27, height: 100, skin: night, bay: 3.4, base: [12, 0.5, night], trim: '#b09a7a',
    // Tan stone frames the two ends of the dark glass slab.
    crown: (k, r, h) => { k.prism(scaled(r, 0.5), h, h + 5, matt(), '#5d6f78'); for (const d of [-560.5, -486.5]) for (const s of [3411, 3443.6]) block(k, s, d, 7, 2.6, 0, h + 1.5, '#b09a7a'); }, sign: { text: 'CHARMVIT TOWER', back: '#21485d', front: '#ffffff', height: 2.8, sides: ['road', 'north'] } },
  // Topped out but unfinished and closed (July 2026): no name on it.
  { id: 'summit', name: 'The Summit', floors: 35, height: 119, skin: raw, bay: 3.4, base: [12, 0.8, raw], trim: '#96999a',
    crown: (k, r, h) => { for (const [s, d] of [[3290, -552], [3301, -540]]) block(k, s, d, 9, 8, h, h + 2.7, '#8d8b86'); clad(k, plot(3313.4, 3315.7, -555.5, -529.8), 12, h - 1.3, lattice(), 25.7, (h - 13.3) / 3); } },
  { id: 'vpi', name: 'VPI Tower', floors: 19, height: 78, skin: blue, bay: 3.6, base: [10, 1], trim: '#a9b8bd' },
  flats('t34', '34T Hoàng Đạo Thúy', 34), flats('t24a', '24T1 Trung Hòa Nhân Chính', 24), flats('t24b', '24T2 Trung Hòa Nhân Chính', 24),
  flats('t29a', '29T1 Trung Hòa Nhân Chính', 29), flats('t29b', '29T2 Trung Hòa Nhân Chính', 29), flats('t25a', '25T1 Trung Hòa Nhân Chính', 25), flats('t25b', '25T2 Trung Hòa Nhân Chính', 25),
  ...(['t17a', 't17b', 't17c', 't17d', 't17e', 't17f'] as const).map(id => flats(id, '17T Trung Hòa Nhân Chính', 17)),
];

/** Viglacera's round-cornered head office: blue glass, cream stone climbing it in steps, a flat dish on top. */
function viglacera(k: Kit, close: boolean): void {
  const r = outline('viglacera'), h = 66, [x, z] = middle(r);
  clad(k, r, 0, h, blue(), 12, 14.6); k.cap(r, h, matt(), '#b9b2a2').walls(offset(r, 0.3), h - 1.2, h + 1.4, matt(), '#d0c6b1');
  // The four flat fronts between the round corners of the outline.
  for (const i of [2, 5, 8, 11]) {
    const a = r[i], b = r[(i + 1) % r.length], long = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / long, uz = (b[1] - a[1]) / long, away = Math.sign(uz * ((a[0] + b[0]) / 2 - x) - ux * ((a[1] + b[1]) / 2 - z)), nx = uz * away, nz = -ux * away;
    const at = (w: number, out: number): Spot => [a[0] + ux * (long / 2 + w) + nx * out, a[1] + uz * (long / 2 + w) + nz * out];
    // Three steps on either side of a glass slot in the middle of each front.
    for (const side of [-1, 1]) for (const [w0, w1, top] of [[3, 5.8, h + 1.4], [5.8, 8.4, h * 0.8], [8.4, 10.8, h * 0.64]]) { const f: Ring = [at(side * w0, -1), at(side * w1, -1), at(side * w1, 0.9), at(side * w0, 0.9)]; clad(k, f, 0, top, stone(), 12.8, 14.6); k.cap(f, top, matt(), '#d0c6b1'); }
    if (close) { const [p, q] = at(0, 1.1); k.sign('VIGLACERA', { back: '#d0c6b1', front: '#1c5fb0' }, { x: p, z: q, y: h - 0.1, nx, nz }, 2.8); }
  }
  const dish = (n: number): Ring => Array.from({ length: 20 }, (_, i) => [x + Math.cos(i * Math.PI / 10) * n, z + Math.sin(i * Math.PI / 10) * n]);
  k.walls(dish(9.5), h, h + 4, glass(), '#7d98a6').loft(dish(10), h + 4, dish(13), h + 5, metal(), '#b9bdbc').cap(dish(10), h + 4, matt(), '#b9bdbc', true).loft(dish(13), h + 5, dish(12.4), h + 5.8, metal(), '#cfd2d0').cap(dish(12.4), h + 5.8, matt(), '#b3b6b4');
}

/** GO! Thăng Long (Big C until December 2025): a low white box, its front to Trần Duy Hưng wrapped in red and white, rows of parking roofs before it. */
function mall(k: Kit, close: boolean): void {
  const r = outline('go'), h = 13, front = 3256.6, red = '#c9181f', white = '#e4e4e0', c = (s: number, d: number, y: number) => { const [x, z] = sd(s, d); return [x, y, z]; };
  k.prism(r, 0, h, matt(), '#d8d8d4', matt(), '#bfc2c0').walls(offset(r, 0.25), h - 0.6, h + 0.9, matt(), white).prism(plot(3172, 3238, -262, -164), h, h + 2.2, matt(), '#c8cbc9', matt(), '#aebcc1');
  k.quad(c(front, -262, 4.2), c(front, -166, 4.2), c(front, -166, h), c(front, -262, h), matt(), red);
  for (const d of [-253, -245, -190, -182, -174]) k.quad(c(front + 0.15, d, 4.2), c(front + 0.15, d + 3.6, 4.2), c(front + 0.15, d + 5, h), c(front + 0.15, d + 1.4, h), matt(), white);
  k.prism(plot(front, front + 3, -232, -201), 4.1, h + 2.4, matt(), red);
  for (const [d0, d1] of [[-266, -258], [-170, -162]]) k.prism(plot(front - 1, front + 2.2, d0, d1), 0, h + 1.8, matt(), white).prism(plot(front - 1, front + 2.5, d0 - 0.3, d1 + 0.3), h + 0.6, h + 2, matt(), red);
  k.prism(plot(front, front + 6.5, -258, -170), 3.5, 4.1, matt(), red, matt(), '#d2d2ce').cap(plot(front, front + 6.5, -258, -170), 3.5, matt(), white, true).cap(plot(front - 8, 3318, -286, -134), 0.012, asphalt());
  if (!close) return;
  const [x, z] = sd(front + 3.1, -216.5), look = { back: red, front: '#ffffff' }; k.sign('GO! Thăng Long', look, { x, y: 9.4, z, nx: AHEAD[0], nz: AHEAD[1] }, 4.2);
  // The side towards the ring road: windows on two floors and the name.
  const [u, v] = sd(3203, -142.2); k.sign('GO! Thăng Long', look, { x: u, y: 9.6, z: v, nx: RIGHT[0], nz: RIGHT[1] }, 3.6);
  for (let i = 0; i < 10; i++) for (const y of i < 2 || i > 7 ? [0.6, 6.4] : [0.6]) k.box(...sd(3156 + i * 10.4, -142.8), ALONG, 0.8, 7, y, y + 3.2, glass(), '#4e626d');
  for (let i = 0; i < 11; i++) k.box(...sd(front, -253.6 + i * 7.9), ALONG, 7.2, 0.5, 0, 3.4, glass(), '#587080');
  for (let i = 0; i < 6; i++) k.box(...sd(3165 + i * 14, -270), ALONG, 5, 7, h, h + 1.8, metal(), '#aeb4b5');
  for (let i = 0; i < 8; i++) for (const e of [0, 6.2]) {
    const d = -274 + i * 15.5 + e;
    k.quad(c(3268, d, 2.6), c(3306, d, 2.6), c(3306, d + 5.4, 3), c(3268, d + 5.4, 3), matt(), '#d9dbd9');
    for (let j = 0; j < 4; j++) post(k, ...sd(3270 + j * 11.5, d + 2.7), 0, 2.8, 0.09, 0.09, '#9ba2a4', 4);
  }
}
/** Trees and parked cars round the mall and before the office of Viglacera. */
export function townGrown(put: Put): void {
  for (let i = 0; i < 8; i++) for (const e of [0, 6.2]) for (let j = 0; j < 12; j++) if ((i * 5 + j * 3 + (e ? 1 : 0)) % 4) car(put, ...sd(3270 + j * 3, -274 + i * 15.5 + e + 2.6), ALONG + Math.PI / 2, i + j * 2);
  for (let i = 0; i < 10; i++) { tree(put, ...sd(3313, -278 + i * 14.4), 7.5, i * 7 + 2); if (i < 7) tree(put, ...sd(3262 + i * 8, -141), 8, i * 5 + 1); }
  for (let i = 0; i < 5; i++) palm(put, ...sd(3152 + i * 20, -134), 7, i * 3);
  for (let i = 0; i < 8; i++) tree(put, ...sd(3428 + i * 8, 142), 7, i * 9);
}

/** Vincom Center, the base under towers C6 and C7: teal glass behind tall golden shards. */
function vincom(k: Kit, close: boolean): void {
  const r = offset(outline('vincom'), 0), h = 24;
  clad(k, r, 0, h, tile('vincom glass', [128, 128], (_c, w, y, box) => { box('#3f6a71', 0, 0, w, y); for (let i = 0; i < 4; i++) { box('#5d8e94', i * 32 + 2, 4, 28, 56); box('#4c7a82', i * 32 + 2, 66, 28, 58); } }, { roughness: 0.25, env: 1.2 }), 16, 8);
  k.cap(r, h, matt(), '#a9a69d').walls(offset(r, 0.5), h - 1, h + 1.2, matt(), '#c9c4b7');
  r.forEach(([x, z], i) => {
    const [p, q] = r[(i + 1) % r.length], long = Math.hypot(p - x, q - z), n = Math.max(1, Math.round(long / 9.5)), at = (f: number, y: number, out = 0.5) => { const g = Math.min(1, f / n); return [x + (p - x) * g + (q - z) / long * out, y, z + (q - z) * g - (p - x) / long * out]; };
    for (let j = 0; j < n; j++) { const up = j % 2, y = up ? 6 : h - 1; k.tri(at(j, y), at(j + 1, y), at(j + 0.5, up ? h - 2 : 8), matt(), up ? '#c78a26' : '#b67a1e'); if (close) k.tri(at(j + 0.35, h - 1, 0.7), at(j + 1.3, h - 1, 0.7), at(j + 0.9, 11, 0.7), matt(), '#d79f42'); }
  });
  if (close) for (const side of ['north', 'road'] as const) { const e = edge('vincom', side); k.sign('VINCOM CENTER', { back: '#b51f24', front: '#ffffff' }, { ...e, x: e.x + e.nx * 0.9, z: e.z + e.nz * 0.9, y: h - 2.6 }, 3.6); }
}

/** Hotel and offices behind Charmvit, on the low building they share. */
function grandPlaza(k: Kit, close: boolean): void {
  const low = outline('grandPodium'), high = plot(3410.2, 3444, -614.4, -564), h = 104;
  clad(k, low, 0, 12, shops(), 16, 16); k.cap(low, 12, matt(), '#a3a6a4'); clad(k, high, 12, h, night(), 14, 14);
  k.cap(high, h, matt(), '#8b979d').walls(offset(high, 0.4), h - 1, h + 1.6, matt(), '#5d7480').prism(scaled(high, 0.5), h, h + 5, matt(), '#6f838d');
  if (close) { const [x, z] = sd(3409.6, -589); k.sign('GRAND PLAZA', { back: '#1d3442', front: '#ffe3a0' }, { x, z, y: h - 3.2, nx: -AHEAD[0], nz: -AHEAD[1] }, 3); }
}

const place = (id: string, name: string, at: Name, clear: Ring, build: (k: Kit, close: boolean) => void): Landmark3D => { const [x, z] = middle(outline(at)); return { id, name, x, z, clear: [clear], near: k => build(k, true), far: k => build(k, false) }; };
/** Towers and malls from Trần Duy Hưng to Khuất Duy Tiến. Outlines from OpenStreetMap; sources of heights and floors in data/register/middle.csv. */
export const TOWNSCAPE: Landmark3D[] = [
  place('viglacera', 'Trụ sở Viglacera', 'viglacera', offset(outline('viglacera'), 3), (k, close) => { viglacera(k, close); if (close) { k.cap(plot(3425, 3490, 140, 205), 0.012, paving());  } }),
  place('go-thang-long', 'GO! Thăng Long', 'go', offset(outline('go'), 6), mall),
  place('vincom', 'Vincom Center Trần Duy Hưng', 'vincom', offset(outline('vincom'), 2), vincom),
  place('grand-plaza', 'Grand Plaza Hanoi', 'grandPodium', offset(outline('grandPodium'), 1), grandPlaza),
  ...TOWERS.map(t => place(t.id, t.name, t.id, offset(outline(t.id), 1), (k, close) => tower(k, t, close))),
];
// The map draws Mandarin B and C each as one block whose middle falls in the yard between their wings.
for (const [id, s] of [['mandarinB1', 3710], ['mandarinC1', 3810]] as const) TOWNSCAPE.find(l => l.id === id)!.clear.push(plot(s - 5, s + 5, -589, -579));
