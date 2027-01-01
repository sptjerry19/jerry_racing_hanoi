import { CanvasTexture, Color, RepeatWrapping, SRGBColorSpace } from 'three';
import { mulberry32 } from '../core/rng';

/** Building kinds in the order of city.json. */
export const KINDS = ['tube', 'flats', 'glass', 'public', 'block', 'hall'] as const;
export type Kind = typeof KINDS[number];

/** Wall colours by kind. The map does not record real colours: these follow the mix seen in press photographs of the ring road. */
const WALLS: Record<Kind, string[]> = {
  tube: ['#f3ecd8', '#ece2c6', '#f5f3ec', '#e6dcc4', '#ddddd8', '#ecd9a6', '#e5c47e', '#d3dde0', '#e8cdb8', '#c9d6cc', '#f1ead9', '#d9b48e', '#cfd3d4', '#e9e2d3', '#c7d3dd', '#d6a184'],
  flats: ['#f1ece0', '#e8dcc6', '#dcc3a4', '#f4f2ed', '#d5dade', '#dfd9cc', '#d2ab8c', '#ebe3cc', '#cdd3d0'],
  glass: ['#7fa6c4', '#6f9bb0', '#8fb3b0', '#9aa9b8', '#a99a80', '#5f86a8'],
  public: ['#ecd08c', '#e8c677', '#f2e8cc', '#e2ba8a', '#ece7da'],
  block: ['#ece3d0', '#d6c6ae', '#dcdfe0', '#d0d9dd', '#dfc3a2', '#f0ebe0', '#c6cec2'],
  hall: ['#d3d9dc', '#c0ccd4', '#dcd2bf', '#b4c3ce'],
};
const ROOFS = ['#98604f', '#a3675a', '#76909c', '#8d9497', '#9b9c97', '#7b9385', '#aaa69c', '#a88067'];
const wall = Object.fromEntries(KINDS.map(k => [k, WALLS[k].map(c => new Color(c))])) as Record<Kind, Color[]>;
const roofs = ROOFS.map(c => new Color(c)), flat = new Color('#a3a39e');
/** `seed` 0 to 999 comes with each building, so its colour never changes. */
export const wallColour = (kind: Kind, seed: number): Color => wall[kind][seed % wall[kind].length];
export const roofColour = (kind: Kind, seed: number, height: number): Color => height > 24 || kind === 'glass' ? flat : kind === 'public' ? roofs[seed % 2] : roofs[(seed >> 2) % roofs.length];

/** Metres covered by one repeat of a facade, across and up. */
export const TILE: Record<Kind, [number, number]> = { tube: [32, 13.6], flats: [15, 13.6], glass: [12, 13.6], public: [16, 13.6], block: [16, 13.6], hall: [24, 13.6] };
/** Picture size of a facade: about 5 cm to the pixel for houses at the road, less for what stands further off. */
const PIXELS: Record<Kind, [number, number]> = { tube: [2048, 1024], flats: [1024, 1024], glass: [512, 512], public: [1024, 1024], block: [1024, 1024], hall: [512, 512] };

/**
 * Something drawn on a facade that stands out of the wall in truth, in metres from the lower left corner of the picture.
 * relief.ts builds these on the houses near the road, exactly over their picture.
 */
export interface Piece { what: 'window' | 'rail' | 'cream-rail' | 'parapet' | 'cage' | 'cooler' | 'band' | 'pier'; x: number; y: number; w: number; h: number }
const pieces: Partial<Record<Kind, Piece[]>> = {};
/** The pieces of a facade; there once its picture has been drawn. */
export const piecesOf = (kind: Kind): Piece[] => pieces[kind] ?? [];

/** Draws in metres: x from the left of the tile, y up from a floor. Everything is nearly white, so the wall colour shows through. */
class Elevation {
  constructor(readonly c: CanvasRenderingContext2D, private readonly px: number, private readonly py: number, readonly random: () => number) {}
  private base = 0;
  readonly pieces: Piece[] = [];
  /** Note a piece that stands out of the wall; y up from the floor in hand. */
  out(what: Piece['what'], x: number, y: number, w: number, h: number): void { this.pieces.push({ what, x, y: 4 * FLOOR - this.base + y, w, h }); }
  /** Work on floor `row` of four, counted from the top of the tile. */
  floor(row: number): void { this.base = (row + 1) * FLOOR; }
  box(colour: string, x: number, y: number, w: number, h: number): void { this.c.fillStyle = colour; this.c.fillRect(x * this.px, (this.base - y - h) * this.py, w * this.px, h * this.py); }
  /** Soft shade below an edge: what makes flat walls look built. */
  shade(x: number, y: number, w: number, h: number, dark = 0.3): void {
    const top = (this.base - y) * this.py, g = this.c.createLinearGradient(0, top, 0, top + h * this.py);
    g.addColorStop(0, `rgba(48,44,42,${dark})`); g.addColorStop(1, 'rgba(48,44,42,0)'); this.c.fillStyle = g; this.c.fillRect(x * this.px, top, w * this.px, h * this.py);
  }
  /** Glass: sky at the top, a curtain now and then. Kept away from black so that far windows do not flicker. */
  pane(x: number, y: number, w: number, h: number): void {
    const v = 86 + this.random() * 34, top = (this.base - y - h) * this.py, g = this.c.createLinearGradient(0, top, 0, top + h * this.py);
    g.addColorStop(0, `rgb(${v + 26},${v + 38},${v + 48})`); g.addColorStop(1, `rgb(${v - 14},${v - 8},${v})`); this.c.fillStyle = g; this.c.fillRect(x * this.px, top, w * this.px, h * this.py);
    if (this.random() < 0.3) this.box(['rgba(228,214,186,.75)', 'rgba(210,216,220,.7)', 'rgba(196,150,130,.6)'][Math.floor(this.random() * 3)], x, y + h * 0.25, w * (0.3 + this.random() * 0.5), h * 0.75);
    this.shade(x, y + h, w, h * 0.35, 0.45);
  }
  /** Window with frame, sill and `leaves` casements. */
  window(x: number, y: number, w: number, h: number, leaves = 2, frame = '#f7f6f2'): void {
    this.box(frame, x - 0.07, y - 0.07, w + 0.14, h + 0.14); this.pane(x, y, w, h);
    for (let i = 1; i < leaves; i++) this.box(frame, x + w * i / leaves - 0.035, y, 0.07, h);
    this.box('#fbfaf6', x - 0.12, y - 0.16, w + 0.24, 0.1); this.shade(x - 0.12, y - 0.16, w + 0.24, 0.22, 0.25);
    if (y > 0.8) this.out('window', x, y, w, h);
  }
  bars(colour: string, x: number, y: number, w: number, h: number, step: number): void { for (let i = 0; i <= w / step + 0.01; i++) this.box(colour, x + i * step - 0.02, y, 0.04, h); }
  /** Outdoor unit of an air conditioner on its bracket. */
  cooler(x: number, y: number): void { this.out('cooler', x, y, 0.82, 0.55); this.box('#eceeed', x, y, 0.82, 0.55); this.box('#a9afb1', x + 0.1, y + 0.07, 0.42, 0.42); this.box('#d4d8d8', x + 0.2, y + 0.17, 0.22, 0.22); this.shade(x, y, 0.82, 0.3, 0.35); }
  /** Steel cage hung in front of a window or balcony, with things kept in it. */
  cage(x: number, y: number, w: number, h: number): void {
    this.shade(x, y, w, 0.5, 0.4);
    if (this.random() < 0.6) this.box(['#b8695c', '#6f8fae', '#d0b56c', '#7d9668', '#dcdcd6'][Math.floor(this.random() * 5)], x + 0.15 + this.random() * w * 0.5, y + 0.05, 0.3 + this.random() * 0.5, 0.35 + this.random() * 0.5);
    this.bars('#b3b7b6', x, y, w, h, 0.17); for (const v of [0, 0.5, 1]) this.box('#a7abaa', x, y + (h - 0.05) * v, w, 0.05);
  }
  /** Streaks of rain and soot. */
  stains(wide: number, count: number): void { this.base = 4 * FLOOR; for (let i = 0; i < count; i++) this.shade(this.random() * wide, this.random() * 13.6, 0.1 + this.random() * 0.5, 0.8 + this.random() * 3, 0.05 + this.random() * 0.07); }
}
const FLOOR = 3.4;

/** Eight houses of 4 m side by side; three show only a side wall, as most neighbours in Hanoi do. */
function tubes(e: Elevation): void {
  const { random } = e, bays = ['balcony', 'blank', 'french', 'grid', 'blank', 'arch', 'balcony', 'loggia'], tint = ['#fff', '#eeece6', '#fbf0d8', '#eef3f3', '#e6e2da', '#fbe9dc', '#f2f2ea', '#f7ecd0'];
  for (let row = 0; row < 4; row++) {
    e.floor(row);
    bays.forEach((bay, i) => {
      const x = i * 4;
      e.box(tint[i], x, 0, 4, FLOOR);
      if (bay === 'blank') {
        e.box('rgba(120,112,102,.10)', x, 0, 4, 0.06);
        if (row % 2 === i % 2) e.window(x + 1.5, 1.6, 0.8, 0.9, 1, '#e4e4df');
        if (random() < 0.45) e.cooler(x + 2.7, 1.1);
        e.box('rgba(150,150,146,.8)', x + 0.5, 0, 0.11, FLOOR);
      } else if (bay === 'grid') {
        e.box('#dfe4e6', x + 0.35, 0.35, 3.3, 2.75);
        for (let k = 0; k < 3; k++) { e.pane(x + 0.45 + k * 1.06, 1.05, 0.98, 1.95); e.pane(x + 0.45 + k * 1.06, 0.45, 0.98, 0.5); }
        e.box('#f4f4f1', x, 0, 4, 0.22); e.shade(x, 0, 4, 0.3, 0.25);
      } else if (bay === 'loggia') {
        e.box('#bdb6aa', x + 0.3, 0.15, 3.4, 2.75); e.shade(x + 0.3, 2.9, 3.4, 1.4, 0.55); e.window(x + 0.7, 0.3, 1.1, 2.1, 2, '#8d6f55'); e.window(x + 2.2, 1, 1.1, 1.4, 2, '#8d6f55'); e.cage(x + 0.3, 0.15, 3.4, 2.75);
      } else {
        const frame = bay === 'french' ? '#7d5a41' : bay === 'arch' ? '#5d7a66' : '#f7f6f2';
        if (bay === 'arch') { e.box('#fbf8ee', x + 0.75, 0.2, 2.5, 2.7); e.window(x + 1, 0.25, 2, 2.3, 4, frame); e.box('#fffdf6', x + 0.6, 2.85, 2.8, 0.14); e.shade(x + 0.6, 2.85, 2.8, 0.3); }
        else { e.window(x + 0.55, 0.25, 1.35, 2.35, 2, frame); e.window(x + 2.35, 0.95, 1.1, 1.65, 2, frame); }
        e.shade(x + 0.1, 0.16, 3.8, 0.55, 0.42);
        // Balcony seen from the front: slab, rail, sometimes caged in or with a washing line.
        e.box('#f3f0e6', x + 0.1, 0, 3.8, 0.17);
        if (random() < 0.28) { e.cage(x + 0.15, 0.17, 3.7, 2.6); e.out('cage', x + 0.15, 0, 3.7, 2.8); }
        else { e.out(bay === 'arch' ? 'cream-rail' : 'rail', x + 0.1, 0, 3.8, 1.13); e.bars(bay === 'arch' ? '#e9e4d4' : '#6b6f70', x + 0.2, 0.17, 3.6, 0.92, bay === 'arch' ? 0.24 : 0.15); e.box(bay === 'arch' ? '#f3efe2' : '#565a5b', x + 0.12, 1.06, 3.76, 0.07); }
        if (random() < 0.35) e.cooler(x + 3.05, 2.45);
        if (random() < 0.3) for (let k = 0; k < 4; k++) e.box(['#7d9668', '#8aa371'][k % 2], x + 0.4 + k * 0.35, 0.9, 0.35, 0.25 + random() * 0.3);
      }
      e.box('rgba(70,62,56,.30)', x, 0, 0.05, FLOOR);
    });
  }
}
/** Two flats of 7.5 m a floor: living-room balcony, bedroom windows, a shaft for the coolers. */
function flats(e: Elevation): void {
  for (let row = 0; row < 4; row++) {
    e.floor(row);
    for (let i = 0; i < 2; i++) {
      const x = i * 7.5;
      e.box('rgba(150,144,134,.35)', x + 0.35, 0.1, 2.9, 3.1); e.shade(x + 0.35, 3.2, 2.9, 1.5, 0.45); e.pane(x + 0.6, 0.2, 2.4, 2.35); e.box('#e9e9e4', x + 1.76, 0.2, 0.08, 2.35);
      e.box('#f8f7f2', x + 0.25, 0, 3.1, 0.25); e.box('rgba(236,238,236,.94)', x + 0.3, 0.25, 3, 0.85); e.out('parapet', x + 0.25, 0, 3.1, 1.15); e.box('#c5c9c8', x + 0.25, 1.08, 3.1, 0.07); e.shade(x + 0.25, 0, 3.1, 0.35);
      if (e.random() < 0.4) e.box(['#c89084', '#8fa6bd', '#d6c48e', '#eceae4'][Math.floor(e.random() * 4)], x + 0.7 + e.random() * 1.6, 1.2, 0.5, 0.75);
      e.window(x + 4.05, 0.95, 1.35, 1.5, 2); e.window(x + 6.1, 0.95, 0.95, 1.5, 1);
      e.box('rgba(120,116,110,.28)', x + 3.45, 0, 0.32, FLOOR); if (e.random() < 0.7) e.cooler(x + 5.42, 0.3);
      e.box('rgba(90,84,78,.16)', x + 7.42, 0, 0.08, FLOOR);
    }
    e.box('rgba(130,124,114,.30)', 0, 0, 15, 0.07);
  }
}
/** Curtain wall: 1.5 m panes between floor bands, a few blinds down. Low contrast: towers are seen from kilometres away. */
function curtain(e: Elevation): void {
  for (let row = 0; row < 4; row++) {
    e.floor(row); e.box('#8596a3', 0, 0, 12, FLOOR);
    for (let i = 0; i < 8; i++) { const v = 178 + e.random() * 34; e.box(`rgb(${v},${v + 12},${v + 20})`, i * 1.5 + 0.04, 0.75, 1.42, 2.6); if (e.random() < 0.16) e.box('rgba(240,238,230,.45)', i * 1.5 + 0.04, 2, 1.42, 1.35); }
    e.box('#a9b8c2', 0, 0.06, 12, 0.63); e.box('#dfe6ea', 0, 0, 12, 0.07);
  }
}
/** Schools, ministries: deep windows in pairs between piers, a white band on every floor. */
function civic(e: Elevation): void {
  for (let row = 0; row < 4; row++) {
    e.floor(row);
    for (let i = 0; i < 4; i++) { const x = i * 4; e.out('pier', x, 0, 0.5, FLOOR); e.box('#fffaf0', x, 0, 0.5, FLOOR); e.box('rgba(80,70,60,.18)', x + 0.5, 0, 0.06, FLOOR); e.window(x + 0.95, 0.95, 1.2, 1.75, 2); e.window(x + 2.45, 0.95, 1.2, 1.75, 2); }
    e.out('band', 0, 0, 16, 0.38); e.box('#fffdf6', 0, 0, 16, 0.38); e.shade(0, 0, 16, 0.35, 0.3); e.box('#fdf9ec', 0, 2.95, 16, 0.12); e.shade(0, 2.95, 16, 0.25, 0.22);
  }
}
/** Older collective housing and small office blocks: caged-in balconies next to plain strips of windows. */
function blocks(e: Elevation): void {
  for (let row = 0; row < 4; row++) {
    e.floor(row);
    for (let i = 0; i < 4; i++) {
      const x = i * 4;
      if (i % 2) { e.box('rgba(140,132,122,.4)', x + 0.2, 0.1, 3.6, 2.9); e.shade(x + 0.2, 3, 3.6, 1.5, 0.45); e.window(x + 0.5, 0.2, 0.9, 2.1, 1, '#a99b86'); e.window(x + 1.8, 1, 1.5, 1.3, 2, '#a99b86'); e.out('parapet', x + 0.15, 0, 3.7, 0.98); e.box('#efece3', x + 0.15, 0, 3.7, 0.95); if (e.random() < 0.65) e.cage(x + 0.2, 0.9, 3.6, 2.05); }
      else { e.window(x + 0.5, 0.95, 1.3, 1.5, 2); e.window(x + 2.3, 0.95, 1.3, 1.5, 2); if (e.random() < 0.55) e.cooler(x + 1.6 + e.random() * 0.4, 0.15); }
      e.box('rgba(96,88,80,.18)', x, 0, 0.06, FLOOR);
    }
    e.box('#f4f1e8', 0, 0, 16, 0.14); e.shade(0, 0, 16, 0.3, 0.25);
  }
}
/** Sheds, markets, showrooms: ribbed cladding, a strip of windows on every second floor. */
function halls(e: Elevation): void {
  for (let row = 0; row < 4; row++) {
    e.floor(row); for (let x = 0; x < 24; x += 0.6) e.box('rgba(70,80,90,.10)', x, 0, 0.22, FLOOR);
    if (row % 2 === 0) for (let i = 0; i < 6; i++) e.window(i * 4 + 0.5, 1.5, 3, 1.1, 3, '#e8ebeb');
    e.box('rgba(90,96,100,.22)', 0, 0, 24, 0.08);
  }
}
const DRAW: Record<Kind, (e: Elevation) => void> = { tube: tubes, flats, glass: curtain, public: civic, block: blocks, hall: halls };

/** Facade drawn almost white, so the wall colour shows through; four floors of 3.4 m. */
export function facade(kind: Kind): CanvasTexture {
  const canvas = document.createElement('canvas'), [wide, high] = PIXELS[kind], [across, up] = TILE[kind];
  canvas.width = wide; canvas.height = high;
  const c = canvas.getContext('2d')!, e = new Elevation(c, wide / across, high / up, mulberry32(KINDS.indexOf(kind) + 11));
  c.fillStyle = '#fff'; c.fillRect(0, 0, wide, high);
  DRAW[kind](e);
  pieces[kind] = e.pieces;
  if (kind !== 'glass') e.stains(across, kind === 'flats' ? 30 : 90);
  const t = new CanvasTexture(canvas);
  t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(1 / across, 1 / up); t.colorSpace = SRGBColorSpace; t.anisotropy = 16;
  return t;
}

/** Four shop fronts side by side, 3 m high: glass showroom, blue shutter, grey shutter half up, open shop full of goods. */
export function shopFronts(): CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = 2048; canvas.height = 512;
  const c = canvas.getContext('2d')!, random = mulberry32(3);
  const box = (colour: string, x: number, y: number, w: number, h: number) => { c.fillStyle = colour; c.fillRect(x, y, w, h); };
  /** Shelves of packets, bottles and tins: small, unevenly filled and of muted colours, as goods look from the street. */
  const goods = (x: number, y: number, w: number, rows: number, high: number) => {
    for (let r = 0; r < rows; r++) {
      const floor = y + (r + 1) * high;
      box('#2f2a25', x, y + r * high, w, high); box('#a08c6c', x, floor - 7, w, 7);
      for (let k = x + 3; k < x + w - 14;) {
        const tall = random() < 0.3, s = tall ? 7 + random() * 5 : 12 + random() * 20, h = high * (tall ? 0.6 + random() * 0.25 : 0.2 + random() * 0.45), colour = `hsl(${random() * 360},${22 + random() * 40}%,${34 + random() * 36}%)`;
        if (random() < 0.9) { box(colour, k, floor - 7 - h, s, h); box('rgba(255,250,235,.55)', k + 1, floor - 7 - h * 0.62, s - 2, h * 0.18); if (tall) box(colour, k + s * 0.3, floor - 13 - h, s * 0.4, 6); }
        k += s + 2;
      }
    }
  };
  const lit = (x: number) => { const g = c.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#e9dcbc'); g.addColorStop(0.3, '#8a7c66'); g.addColorStop(1, '#332e29'); c.fillStyle = g; c.fillRect(x, 0, 512, 512); };
  // Showroom: a counter, two lit cases, posters, and the sky in the glass.
  lit(0); goods(24, 120, 200, 4, 70);
  for (const x of [262, 390]) { box('#d8d5cc', x, 130, 96, 170); box(`hsl(${random() * 360},35%,52%)`, x + 8, 138, 80, 104); box('#44403a', x + 14, 254, 68, 8); box('#44403a', x + 14, 274, 46, 6); }
  box('#5b4a3a', 250, 360, 236, 124); box('#c9b48d', 244, 350, 248, 12);
  const sky = c.createLinearGradient(0, 0, 420, 512); sky.addColorStop(0, 'rgba(190,212,226,.5)'); sky.addColorStop(0.5, 'rgba(120,140,150,.14)'); sky.addColorStop(1, 'rgba(190,205,212,.3)'); c.fillStyle = sky; c.fillRect(0, 0, 512, 512);
  for (const x of [0, 126, 252, 378, 503]) box('#b9bdbd', x, 0, 9, 512); box('#b9bdbd', 0, 92, 512, 8); box('#77797a', 0, 484, 512, 28); box('#dfe2e2', 236, 300, 6, 70); box('#dfe2e2', 268, 300, 6, 70);
  // Roller shutters: the second stands half open on a dim room with a motorbike's worth of clutter.
  for (const [x, colour, down] of [[512, '#56788f', 512], [1024, '#959a9b', 270]] as const) {
    lit(x); box('rgba(20,16,12,.45)', x, down, 512, 512 - down);
    if (down < 512) { goods(x + 30, 300, 180, 2, 88); box('#6e5a44', x + 290, 390, 160, 100); box('#8d3b33', x + 310, 330, 60, 60); }
    box(colour, x, 0, 512, down);
    for (let y = 0; y < down; y += 14) { box('rgba(0,0,0,.18)', x, y, 512, 4); box('rgba(255,255,255,.1)', x, y + 5, 512, 3); }
    for (let i = 0; i < 9; i++) box('rgba(60,45,30,.08)', x + random() * 480, random() * down * 0.6, 4 + random() * 26, 40 + random() * 160);
    box('#54585a', x, down - 16, 512, 16); box('#54585a', x, 0, 10, 512); box('#54585a', x + 502, 0, 10, 512); box('#54585a', x, 0, 512, 22);
  }
  // Open shop: deep shelves, goods spilling out to the front, things hung from the lintel.
  lit(1536); goods(1550, 90, 220, 4, 82); goods(1800, 130, 234, 3, 92);
  for (let x = 1560; x < 2020; x += 24 + random() * 22) box(`hsl(${random() * 360},${25 + random() * 30}%,${40 + random() * 30}%)`, x, 34, 18, 34 + random() * 62);
  for (const [x, w, h] of [[1556, 150, 92], [1712, 110, 64], [1950, 90, 118]]) { box('#7b6a55', x, 512 - h, w, h); goods(x + 4, 512 - h - 44, w - 8, 1, 44); }
  box('#2b2622', 1846, 210, 92, 302); box('#54585a', 1536, 0, 512, 34); box('#54585a', 1536, 0, 10, 512); box('#54585a', 2038, 0, 10, 512);
  const t = new CanvasTexture(canvas); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}
