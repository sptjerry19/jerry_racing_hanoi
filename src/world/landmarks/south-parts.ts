import type { Material } from 'three';
import { mulberry32 } from '../../core/rng';
import type { SignLook } from '../SignPen';
import { area, glass, inside, type Kit, matt, metal, middle, offset, rect, type Ring, scaled, skin, type Spot } from './kit';

/** What fills one bay of a facade, repeated on every floor. */
type Bay = 'wall' | 'win' | 'wide' | 'slot' | 'tall' | 'balcony' | 'glass' | 'joint' | 'fin';
interface FacadeOptions {
  bays: [kind: Bay, metres: number][];
  floor?: number; floors?: number;
  /** Wall colour per floor of the tile, bottom up. Keep near white where the building brings its own tint. */
  wall?: string[]; pane?: string; rail?: string; slab?: string;
  roughness?: number; metalness?: number; env?: number;
}
/** A drawn facade with its smallest repeat, so that walls can carry whole bays and whole floors. */
export interface Skin { make: () => Material; bay: number; floor: number }

/** Facade drawn bay by bay. Deterministic: the curtains, plants and air conditioners depend on the name only. */
export function facadeSkin(name: string, o: FacadeOptions): Skin {
  const floor = o.floor ?? 3.3, floors = o.floors ?? 4, width = o.bays.reduce((a, b) => a + b[1], 0);
  const draw = (c: CanvasRenderingContext2D, W: number, H: number) => {
    const random = mulberry32([...name].reduce((a, ch) => a * 31 + ch.charCodeAt(0) | 0, 7)), kx = W / width, ky = H / floors / floor;
    const pane = o.pane ?? '#3d4c5a', rail = o.rail ?? '#e9ebea';
    for (let f = 0; f < floors; f++) {
      const walls = o.wall ?? ['#ffffff'], base = H - f * floor * ky;
      const box = (colour: string, x: number, y: number, w: number, h: number) => { c.fillStyle = colour; c.fillRect(x * kx, base - (y + h) * ky, Math.max(1.2, w * kx), Math.max(1.2, h * ky)); };
      const window = (x: number, y: number, w: number, h: number) => {
        box('rgba(40,40,45,.35)', x - 0.1, y - 0.12, w + 0.2, h + 0.22); box('#f4f5f4', x - 0.07, y - 0.07, w + 0.14, h + 0.14); box(pane, x, y, w, h);
        if (random() < 0.45) box(['#8f8f88', '#a79c88', '#77818a', '#b9b5ab'][random() * 4 | 0], x, y + h * (0.15 + random() * 0.5), w * (random() < 0.5 ? 0.5 : 1), h * 0.35);
        box('rgba(190,215,235,.30)', x, y + h * 0.62, w, h * 0.38);
        for (let i = 1; i < Math.round(w / 0.8); i++) box('#dfe2e2', x + w * i / Math.round(w / 0.8) - 0.03, y, 0.06, h);
      };
      box(walls[f % walls.length], 0, 0, width, floor + 0.02);
      for (let i = 0; i < 9; i++) box(`rgba(70,65,55,${random() * 0.05})`, random() * width, 0, 0.2 + random() * 0.7, floor);
      let x = 0;
      for (const [kind, w] of o.bays) {
        if (kind === 'win') window(x + w * 0.2, 0.95, w * 0.6, 1.5);
        else if (kind === 'wide') window(x + w * 0.08, 0.85, w * 0.84, 1.75);
        else if (kind === 'slot') window(x + w * 0.5 - 0.3, 0.7, 0.6, 1.9);
        else if (kind === 'tall') window(x + w * 0.2, 0.35, w * 0.6, floor - 0.6);
        else if (kind === 'balcony') {
          box('#6d7174', x + 0.08, 0, w - 0.16, floor - 0.25); box('#4a4e53', x + 0.08, floor - 0.95, w - 0.16, 0.7); window(x + w * 0.16, 0.15, w * 0.5, 2.2);
          if (random() < 0.4) box(['#b9574b', '#4f7fae', '#d8b04a', '#e9e9e9', '#83a67a'][random() * 5 | 0], x + w * (0.2 + random() * 0.4), 1.1, 0.5, 0.75);
          box(rail, x + 0.05, 0.1, w - 0.1, 1.05); box('rgba(30,35,40,.28)', x + 0.05, 1.13, w - 0.1, 0.07);
          if (random() < 0.5) for (let i = 0; i < 5; i++) box(['#5d7d44', '#6f9150', '#4d6b3a'][i % 3], x + w * (0.1 + random() * 0.7), 1.05 + random() * 0.15, 0.35, 0.2 + random() * 0.5);
        } else if (kind === 'glass') {
          for (let i = 0, n = Math.max(1, Math.round(w / 1.25)); i < n; i++) { const v = random() * 0.22; box(pane, x + w * i / n, 0, w / n, floor); box(`rgba(205,228,245,${v})`, x + w * i / n, 0.75, w / n, floor - 1); box('rgba(225,232,236,.55)', x + w * i / n, 0, 0.055, floor); }
          box('rgba(20,28,38,.35)', x, 0, w, 0.7); box('rgba(230,238,242,.5)', x, 0.7, w, 0.06);
        } else if (kind === 'joint') box('rgba(45,45,50,.55)', x, 0, w, floor);
        else if (kind === 'fin') { box('#ffffff', x, 0, w, floor); box('rgba(40,40,45,.4)', x + w - 0.08, 0, 0.14, floor); }
        x += w;
      }
      if (o.slab) { box(o.slab, 0, 0, width, 0.22); box('rgba(40,40,45,.3)', 0, -0.06, width, 0.08); }
    }
  };
  const make = () => skin(name, { size: [width, floor * floors], draw, roughness: o.roughness ?? 0.85, metalness: o.metalness, env: o.env });
  return { make, bay: width, floor };
}

/** Walls over one edge from `a` to `b` (outside as in `edges`), carrying whole bays and floors of `floor` metres. */
export function face(kit: Kit, a: Spot, b: Spot, y0: number, y1: number, s: Skin, tint = '#fff', floor = s.floor): void {
  const size = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(size / s.bay * 2)) / 2 * s.bay, v = (y1 - y0) / floor * s.floor;
  kit.quad([b[0], y0, b[1], n, 0], [a[0], y0, a[1], 0, 0], [a[0], y1, a[1], 0, v], [b[0], y1, b[1], n, v], s.make(), tint);
}
/** Edges of a ring, each with its outward direction and length. */
export function edges(ring: Ring): { a: Spot; b: Spot; nx: number; nz: number; size: number }[] {
  const r = area(ring) < 0 ? [...ring].reverse() : ring;
  return r.map((a, i) => { const b = r[(i + 1) % r.length], size = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { a, b, nx: (b[1] - a[1]) / size, nz: -(b[0] - a[0]) / size, size }; });
}
/** The edge that shows the most towards a direction. */
export const towards = (ring: Ring, [x, z]: Spot) => edges(ring).reduce((p, q) => (q.nx * x + q.nz * z) * q.size > (p.nx * x + p.nz * z) * p.size ? q : p);
/** A point on an edge, `t` from 0 to 1 along it and `out` metres in front. */
export const on = (e: { a: Spot; b: Spot; nx: number; nz: number }, t: number, out = 0): Spot => [e.a[0] + (e.b[0] - e.a[0]) * t + e.nx * out, e.a[1] + (e.b[1] - e.a[1]) * t + e.nz * out];

interface Block {
  ring: Ring; y0?: number; y1: number; skin: Skin; tint?: string; floor?: number;
  /** Walls shorter than this stay plain. */
  plain?: number; roof?: string;
}
/** A block whose walls carry whole windows; short returns are plain. */
export function block(kit: Kit, { ring, y0 = 0, y1, skin: s, tint = '#fff', floor, plain = 2.4, roof = '#a5a39c' }: Block): void {
  for (const e of edges(ring)) if (e.size < plain) kit.quad([e.b[0], y0, e.b[1]], [e.a[0], y0, e.a[1]], [e.a[0], y1, e.a[1]], [e.b[0], y1, e.b[1]], matt(), tint); else face(kit, e.a, e.b, y0, y1, s, tint, floor);
  kit.cap(ring, y1, matt(), roof);
}
/** Flat band standing out from the walls: cornice, floor slab or parapet. */
export function band(kit: Kit, ring: Ring, out: number, y0: number, y1: number, colour: string): void {
  const r = offset(ring, out); kit.walls(r, y0, y1, matt(), colour).cap(r, y1, matt(), colour).cap(r, y0, matt(), colour, true);
}
/** Parapet, lift houses and tanks on a flat roof. */
export function roofTop(kit: Kit, ring: Ring, y: number, colour: string, turn: number, high = 1.6): void {
  band(kit, ring, 0.35, y - 0.5, y + 0.1, colour); kit.walls(offset(ring, 0.1), y, y + high, matt(), colour).walls(offset(ring, -0.3), y, y + high, matt(), colour);
  const [x, z] = middle(ring), random = mulberry32(Math.round(Math.abs(x + z)));
  for (let i = 0; i < 4; i++) {
    const p: Spot = [x + (random() - 0.5) * 16, z + (random() - 0.5) * 16], w = 4 + random() * 4;
    if (rect(p[0], p[1], turn, w + 2, w + 2).every(q => inside(q, ring))) kit.box(p[0], p[1], turn, w, w * 0.8, y, y + 2.5 + random() * 2.5, matt(), i % 2 ? colour : '#b7b5ae');
  }
}
/** Floor slabs with a railing in front of part of an edge. */
export function balconies(kit: Kit, e: ReturnType<typeof edges>[number], t0: number, t1: number, y0: number, floors: number, floor: number, slab: string, rail: string, depth = 1.1): void {
  const p = on(e, t0), q = on(e, t1), r = on(e, t1, depth), s = on(e, t0, depth);
  for (let f = 0; f < floors; f++) {
    const y = y0 + f * floor;
    kit.quad([p[0], y, p[1]], [q[0], y, q[1]], [r[0], y, r[1]], [s[0], y, s[1]], matt(), slab);
    for (const [a, b] of [[p, s], [s, r], [r, q]] as const) kit.quad([a[0], y - 0.15, a[1]], [b[0], y - 0.15, b[1]], [b[0], y + 1.05, b[1]], [a[0], y + 1.05, a[1]], matt(), rail);
  }
}
/** Upright piece standing out from an edge: pier, fin or glass strip. */
export function pier(kit: Kit, e: ReturnType<typeof edges>[number], t: number, width: number, depth: number, y0: number, y1: number, colour: string, material = matt()): void {
  const h = width / 2 / e.size, p = on(e, t - h), q = on(e, t + h), r = on(e, t + h, depth), s = on(e, t - h, depth);
  for (const [a, b] of [[p, s], [s, r], [r, q]] as const) kit.quad([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], material, colour);
  kit.quad([p[0], y1, p[1]], [q[0], y1, q[1]], [r[0], y1, r[1]], [s[0], y1, s[1]], material, colour);
}
/** Shops and offices at the foot: dark glass between stone columns under a frieze. */
export function podium(kit: Kit, ring: Ring, y1: number, stone: string, near: boolean, glassTint = '#fff', step = 7): void {
  block(kit, { ring, y1, skin: SHOPS, tint: glassTint, floor: y1 / Math.max(1, Math.round(y1 / 4.4)), plain: 3 });
  band(kit, ring, 0.5, y1 - 1.1, y1 + 0.5, stone);
  if (near) for (const e of edges(ring)) if (e.size > step) for (let i = 0, n = Math.round(e.size / step); i <= n; i++) pier(kit, e, Math.min(1 - 0.7 / e.size, Math.max(0.7 / e.size, i / n)), 1.3, 0.55, 0, y1 - 1, stone);
}
/** Lettering on a wall. */
export function onWall(kit: Kit, e: ReturnType<typeof edges>[number], text: string, look: SignLook, y: number, height: number, t = 0.5, out = 0.4): void {
  const [x, z] = on(e, t, out); kit.sign(text, look, { x, y, z, nx: e.nx, nz: e.nz }, height);
}
/** Lettering standing on the roof edge on a steel frame. */
export function onRoof(kit: Kit, e: ReturnType<typeof edges>[number], text: string, look: SignLook, y: number, height: number, t = 0.5): void {
  onWall(kit, e, text, look, y + 1.2 + height / 2, height, t, -0.6);
  const half = Math.min(e.size * 0.45, height * text.length * 0.3);
  for (const k of [-0.9, -0.3, 0.3, 0.9]) pier(kit, e, t + half * k / e.size, 0.25, -1.2, y, y + 1.2 + height, '#6f7478', metal());
}
export const pane = glass;
export const shrink = (r: Ring, by: number): Ring => by < 4 ? offset(r, -by) : scaled(r, 1 - by / 40);

/** Shared facades. Real buildings give the rhythm and colours; see data/register/south.csv. */
export const SHOPS = facadeSkin('south-shops', { bays: [['glass', 3.5], ['glass', 3.5]], floor: 4.4, floors: 2, pane: '#33424e', roughness: 0.25, metalness: 0.25, env: 1.4 });
export const CURTAIN = facadeSkin('south-curtain', { bays: [['glass', 6], ['glass', 6]], floor: 3.8, floors: 4, pane: '#8fa5b5', roughness: 0.2, metalness: 0.4, env: 1.6 });
/** Flats with a loggia between bedroom windows. */
export const FLATS = facadeSkin('south-flats', { bays: [['win', 2.6], ['balcony', 3.4], ['win', 2.4], ['joint', 0.35], ['win', 2.4], ['balcony', 3.4], ['win', 2.6]], slab: '#e3e1db' });
/** Close regular windows, few balconies. */
export const GRID = facadeSkin('south-grid', { bays: [['win', 2.4], ['win', 2.4], ['balcony', 2.8], ['win', 2.4], ['win', 2.4]], rail: '#dfe3e4' });
/** Deep loggias side by side with hardly any wall. */
export const LOGGIA = facadeSkin('south-loggia', { bays: [['win', 2.2], ['balcony', 3.2], ['balcony', 3.2], ['fin', 0.6], ['balcony', 3.2]], rail: '#d9d6cd', slab: '#efede6' });
/** Office floors: ribbon windows between solid bands. */
export const RIBBON = facadeSkin('south-ribbon', { bays: [['wide', 4], ['wide', 4], ['wide', 4]], pane: '#2f6f9e', floor: 3.4 });
