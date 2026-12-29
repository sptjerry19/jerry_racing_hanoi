import { CanvasTexture, Color, type Material, MeshStandardMaterial, type Texture } from 'three';
import { mulberry32 } from '../../core/rng';
import { area, type Kit, type Landmark3D, matt, middle, offset, type Ring, skin, type Spot } from './kit';

/** One model for both levels of detail: `close` is false for the far one. */
export function landmark(id: string, name: string, clear: Ring[], build: (kit: Kit, close: boolean) => void): Landmark3D {
  const [x, z] = middle(clear.flat());
  return { id, name, x, z, clear, near: k => build(k, true), far: k => build(k, false) };
}

export interface FacadeLook {
  /** Height of a storey and width of a bay, metres. */
  floor: number; bay: number;
  wall: string; glass: string;
  /** Storeys and bays before the drawing repeats. */
  rows?: number; bays?: number;
  /** 0 plaster to 1 curtain wall. */
  shine?: number;
}
/** Paints a rectangle of the bay: u from left to right, v from floor to ceiling, both 0 to 1. */
export type Brush = (u0: number, v0: number, u1: number, v1: number, colour: string) => void;
interface Bay { pane: (spread?: number) => string; random: () => number; row: number; bay: number }
/** A facade drawn bay by bay. `pane` gives the glass colour, a little different each time. */
export function facade(name: string, look: FacadeLook, draw: (box: Brush, cell: Bay) => void): Material {
  const { floor, bay, rows = 6, bays = 6, shine = 0 } = look, glass = new Color(look.glass), c0 = new Color();
  return skin(name, {
    size: [bay * bays, floor * rows], roughness: 0.85 - 0.62 * shine, metalness: 0.3 * shine, env: 1 + 0.4 * shine,
    draw: (c, w, h) => {
      const random = mulberry32([...name].reduce((a, s) => a * 31 + s.charCodeAt(0) | 0, 7)), bw = w / bays, bh = h / rows;
      c.fillStyle = look.wall; c.fillRect(0, 0, w, h);
      for (let row = 0; row < rows; row++) for (let i = 0; i < bays; i++) draw(
        (u0, v0, u1, v1, colour) => { c.fillStyle = colour; c.fillRect((i + u0) * bw, (row + 1 - v1) * bh, (u1 - u0) * bw, (v1 - v0) * bh); },
        { row, bay: i, random, pane: (spread = 0.07) => `#${c0.copy(glass).offsetHSL((random() - 0.5) * 0.02, 0, (random() - 0.5) * 2 * spread).getHexString()}` },
      );
    },
  });
}

/** The ring in the order Kit.walls wants for open lines: pieces of it then face outwards. */
export const facing = (r: Ring): Ring => area(r) < 0 ? [...r].reverse() : r;
const span = (a: Spot, b: Spot): number => Math.hypot(b[0] - a[0], b[1] - a[1]);
const normal = (a: Spot, b: Spot): Spot => { const l = span(a, b) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; };
export const reach = (line: Ring): number => line.slice(1).reduce((sum, p, i) => sum + span(line[i], p), 0);
/** The piece of an open line between two distances along it. */
export function piece(line: Ring, from: number, to: number): Ring {
  const out: Ring = []; let run = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i], b = line[i + 1], l = span(a, b), at = (m: number): Spot => [a[0] + (b[0] - a[0]) * m / l, a[1] + (b[1] - a[1]) * m / l];
    if (run + l > from && run < to) { if (!out.length) out.push(at(Math.max(0, from - run))); out.push(at(Math.min(l, to - run))); }
    run += l;
  }
  return out;
}
/** Move an open line outwards by `by` metres. */
export function push(line: Ring, by: number): Ring {
  return line.map(([x, z], i) => {
    const a = normal(line[Math.max(0, i - 1)], line[Math.max(1, i)]), b = i + 1 < line.length ? normal(line[i], line[i + 1]) : a, k = by / Math.max(0.4, 1 + a[0] * b[0] + a[1] * b[1]);
    return [x + (a[0] + b[0]) * k, z + (a[1] + b[1]) * k];
  });
}
/** The wall of a ring that looks most in the direction (x, z), as an open line. */
export function side(ring: Ring, x: number, z: number): Ring {
  const r = facing(ring); let best = 0, top = -Infinity;
  r.forEach((a, i) => { const b = r[(i + 1) % r.length], [nx, nz] = normal(a, b), score = (nx * x + nz * z) * Math.min(12, span(a, b)); if (score > top) { top = score; best = i; } });
  return [r[best], r[(best + 1) % r.length]];
}
/** A place on an open line, `t` from 0 to 1, for lettering; `out` metres in front of the wall. */
export function spot(line: Ring, t: number, y: number, out = 0.3): Place {
  const l = reach(line), at = Math.min(l - 0.02, Math.max(0.01, l * t)), [a, b] = piece(line, at - 0.01, at + 0.01), [nx, nz] = normal(a, b);
  return { x: a[0] + nx * out, y, z: a[1] + nz * out, nx, nz };
}
export interface Place { x: number; y: number; z: number; nx: number; nz: number }

/** A slab laid on a wall between two distances along it, standing out by `out`. `edges` closes its sides. */
export function lay(kit: Kit, line: Ring, from: number, to: number, y0: number, y1: number, out: number, material: Material, colour: string, edges = false): void {
  const inner = piece(line, from, to), outer = push(inner, out), n = inner.length - 1;
  if (n < 1) return;
  kit.walls(outer, y0, y1, material, colour, true);
  if (!edges) return;
  kit.loft(outer, y1, inner, y1, matt(), colour, true).loft(inner, y0, outer, y0, matt(), colour, true);
  kit.walls([inner[0], outer[0]], y0, y1, matt(), colour, true).walls([outer[n], inner[n]], y0, y1, matt(), colour, true);
}
/** Thin ledges on every storey, seen from below and in front. */
export function ledges(kit: Kit, line: Ring, y0: number, y1: number, step: number, out: number, thick: number, material: Material, colour: string): void {
  const outer = push(line, out);
  for (let y = y0; y <= y1; y += step) kit.loft(line, y, outer, y, material, colour, true).walls(outer, y, y + thick, material, colour, true);
}
/** Low wall round a roof, `thick` metres deep. */
export function parapet(kit: Kit, ring: Ring, y0: number, y1: number, material: Material, colour?: string, thick = 0.5): void {
  const inner = offset(ring, -thick), outer = facing(ring);
  kit.walls(outer, y0, y1, material, colour).walls([...inner].reverse(), y0, y1, matt(), colour ?? '#cfcfca', true).loft(outer, y1, inner, y1, matt(), colour ?? '#cfcfca');
}

const WIDTH = 2048, HEIGHT = 1024, FONT = 72, ROW = 100;
let sheet: { c: CanvasRenderingContext2D; map: Texture; material: Material; x: number; y: number } | null = null;
const written = new Map<string, [u0: number, u1: number, v0: number, v1: number, aspect: number]>();
/** Free-standing letters without a board, such as those on a roof. `height` is that of a capital. */
export function letters(kit: Kit, text: string, at: Place, height: number, colour: string, font = '800 72px "Segoe UI", system-ui, sans-serif'): void {
  if (!sheet) {
    const canvas = document.createElement('canvas'); canvas.width = WIDTH; canvas.height = HEIGHT;
    const c = canvas.getContext('2d')!, map = new CanvasTexture(canvas);
    c.fillStyle = '#000'; c.fillRect(0, 0, WIDTH, HEIGHT); map.anisotropy = 16;
    sheet = { c, map, x: 0, y: 0, material: new MeshStandardMaterial({ alphaMap: map, vertexColors: true, transparent: true, alphaTest: 0.05, depthWrite: false, roughness: 0.6, side: 2 }) };
  }
  let cell = written.get(font + text);
  if (!cell) {
    const { c } = sheet;
    c.font = font; c.fillStyle = '#fff'; c.textBaseline = 'alphabetic';
    const w = Math.ceil(c.measureText(text).width) + 12;
    if (sheet.x + w > WIDTH) { sheet.x = 0; sheet.y += ROW; }
    if (sheet.y + ROW > HEIGHT) { console.warn('north: no room for lettering', text); return; }
    c.fillText(text, sheet.x + 6, sheet.y + ROW - 20);
    cell = [sheet.x / WIDTH, (sheet.x + w) / WIDTH, 1 - (sheet.y + ROW) / HEIGHT, 1 - sheet.y / HEIGHT, w / ROW];
    written.set(font + text, cell); sheet.x += w; sheet.map.needsUpdate = true;
  }
  const [u0, u1, v0, v1, aspect] = cell, full = height * ROW / (FONT * 0.7), half = full * aspect / 2, low = at.y - height / 2 - full * 0.2;
  for (const [back, shade] of [[0.35, 0.45], [0, 1]]) {
    const x = at.x - at.nx * back, z = at.z - at.nz * back, p = (r: number, up: number, u: number, v: number) => [x + at.nz * half * r, low + full * up, z - at.nx * half * r, u, v];
    kit.quad(p(-1, 0, u0, v0), p(1, 0, u1, v0), p(1, 1, u1, v1), p(-1, 1, u0, v1), sheet.material, new Color(colour).multiplyScalar(shade));
  }
}
