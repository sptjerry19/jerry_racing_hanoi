import { area, circle, glass, inside, type Kit, type Landmark3D, matt, metal, middle, offset, rect, type Ring, scaled, type Spot } from './kit';
import { OUTLINES as O } from './south-outlines';
import { balconies, band, block, CURTAIN, edges, face, facadeSkin, FLATS, GRID, LOGGIA, on, onRoof, onWall, pier, podium, RIBBON, roofTop, type Skin, towards } from './south-parts';

/**
 * Towers of Khuất Duy Tiến - Nguyễn Xiển and the streets behind them, s 4000 to 6700. Outlines: OpenStreetMap. Heights, looks and their
 * sources: data/register/south.csv.
 */
type Edge = ReturnType<typeof edges>[number];
/** Directions seen from a building: the ring road for those on its left and right, then along it. */
const ROAD_L: Spot = [-0.8, 0.6], ROAD_R: Spot = [0.8, -0.6], SOUTH: Spot = [0.6, 0.8], NORTH: Spot = [-0.6, -0.8];
const TURN = Math.atan2(0.595, 0.803);

// Facades drawn after photographs of one building each.
const STRIPES = facadeSkin('south-stripes', { bays: [['win', 2.5], ['win', 2.5], ['wall', 0.6], ['balcony', 3], ['balcony', 3], ['wall', 0.6], ['win', 2.5]], wall: ['#f6f6f4', '#9c948c'], rail: '#8c8782' });
const SMALL = facadeSkin('south-small', { bays: [['win', 2.6], ['wall', 0.8], ['win', 2.6], ['wall', 1.6]] });
const CHECK = facadeSkin('south-check', { bays: [['win', 2.3], ['balcony', 2.9], ['win', 2.3], ['wall', 0.9]], wall: ['#ffffff', '#e8d9d4', '#f7f1ee', '#efe2dd'], rail: '#f3f0ee', floor: 3.2 });
const SAIL = facadeSkin('south-sail', { bays: [['glass', 6], ['glass', 6]], floor: 3.7, floors: 4, pane: '#567f9b', roughness: 0.14, metalness: 0.45, env: 1.7 });
const TEAL = facadeSkin('south-teal', { bays: [['glass', 5], ['glass', 5]], floor: 3.2, floors: 4, pane: '#1f5871', roughness: 0.16, metalness: 0.4, env: 1.6 });
const DASHES = facadeSkin('south-dashes', { bays: [['win', 2.2], ['fin', 0.45], ['win', 2.2], ['wall', 0.7], ['balcony', 2.6], ['fin', 0.45]], wall: ['#8b7674', '#7e6a69'], rail: '#6f5d5c' });
const SPARSE = facadeSkin('south-sparse', { bays: [['wall', 0.9], ['tall', 1.5], ['wall', 1.1], ['tall', 1.5], ['tall', 1.5], ['wall', 1.6]], floor: 3.5, pane: '#3f6b58' });

/** A run of glass (or another skin) standing out from an edge, `t` at its middle. */
function strip(kit: Kit, e: Edge, t: number, width: number, y0: number, y1: number, s: Skin, tint = '#fff', out = 0.3): void {
  const h = width / 2 / e.size, t0 = Math.max(0.004, t - h), t1 = Math.min(0.996, t + h), a = on(e, t0, out), b = on(e, t1, out), p = on(e, t0), q = on(e, t1);
  face(kit, a, b, y0, y1, s, tint);
  for (const [m, n] of [[p, a], [b, q]] as const) kit.quad([n[0], y0, n[1]], [m[0], y0, m[1]], [m[0], y1, m[1]], [n[0], y1, n[1]], matt(), '#dfe1e0');
  kit.quad([p[0], y1, p[1]], [q[0], y1, q[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], matt(), '#cfd1d0');
}
interface Tower {
  ring: Ring; y1: number; skin: Skin; tint?: string; floor?: number;
  /** Shops at the foot, up to this height, with the stone colour of their columns. */
  base?: number; baseRing?: Ring; stone?: string; pane?: string;
  /** Colour of the parapet. */
  top?: string; parapet?: number;
  /** Real balconies on edges longer than 8 m: colours of slab and rail. */
  ledges?: [slab: string, rail: string];
  /** Upright fins on long edges: metres apart, colour. */
  fins?: [step: number, colour: string];
}
/** One tower: foot, shaft and roof. The far model keeps the shaft and a plain foot. */
function tower(kit: Kit, near: boolean, t: Tower): void {
  const y0 = t.base ?? 0, tint = t.tint ?? '#fff', n = Math.round((t.y1 - y0) / (t.floor ?? t.skin.floor)), floor = (t.y1 - y0) / n;
  if (y0) { const r = t.baseRing ?? t.ring; if (near) podium(kit, r, y0, t.stone ?? '#cfcac0', true, t.pane); else kit.prism(r, 0, y0, matt(), '#5f6569', matt(), t.stone ?? '#cfcac0'); }
  block(kit, { ring: t.ring, y0, y1: t.y1, skin: t.skin, tint, floor });
  roofTop(kit, t.ring, t.y1, t.top ?? tint, TURN, t.parapet); // at both levels, so the skyline does not jump
  if (!near) return;
  for (const e of edges(t.ring)) {
    if (t.ledges && e.size > 8) for (let i = 0, k = Math.max(1, Math.floor(e.size / 13)); i < k; i++) balconies(kit, e, (i + 0.5) / k - 1.9 / e.size, (i + 0.5) / k + 1.9 / e.size, y0 + floor, n - 1, floor, t.ledges[0], t.ledges[1], 0.9);
    if (t.fins && e.size > 9) for (let i = 1, k = Math.round(e.size / t.fins[0]); i < k; i++) pier(kit, e, i / k, 0.45, 0.6, y0, t.y1 + 1, t.fins[1]);
  }
}
/** Pergola or billboard frame over the roof edge. */
function frame(kit: Kit, ring: Ring, y: number, high: number, colour: string): void {
  const r = offset(ring, -0.4); kit.walls(r, y + high - 0.6, y + high, metal(), colour);
  for (const e of edges(r)) for (let i = 0, k = Math.max(1, Math.round(e.size / 6)); i < k; i++) { const [x, z] = on(e, i / k); kit.box(x, z, TURN, 0.35, 0.35, y, y + high - 0.5, metal(), colour); }
}
/** Flat bar just outside a wall, between two points that need not be level. */
function bar(kit: Kit, a: number[], b: number[], nx: number, nz: number, width: number, colour: string): void {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], c = [dy * nz, dz * nx - dx * nz, -dy * nx], k = width / 2 / (Math.hypot(...c) || 1), o = 0.25;
  const p = (q: number[], s: number) => [q[0] + c[0] * k * s + nx * o, q[1] + c[1] * k * s, q[2] + c[2] * k * s + nz * o];
  kit.quad(p(a, -1), p(b, -1), p(b, 1), p(a, 1), metal(), colour);
}

/** HUD Tower's shafts: one corner is cut by a facet that narrows at a third of the height and widens again. `cut` is the middle of that facet's edge on the map. */
function sail(kit: Kit, ring: Ring, cut: Spot, y1: number, near: boolean, name?: string): void {
  const r = area(ring) < 0 ? [...ring].reverse() : ring, n = r.length, at = (k: number) => r[(k + n) % n];
  const away = (k: number) => Math.hypot((at(k)[0] + at(k + 1)[0]) / 2 - cut[0], (at(k)[1] + at(k + 1)[1]) / 2 - cut[1]), i = r.reduce((best, _, k) => away(k) < away(best) ? k : best, 0);
  const [a, p, q, b] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  const d1 = [p[0] - a[0], p[1] - a[1]], d2 = [q[0] - b[0], q[1] - b[1]], t = ((b[0] - a[0]) * d2[1] - (b[1] - a[1]) * d2[0]) / (d1[0] * d2[1] - d1[1] * d2[0]), v: Spot = [a[0] + d1[0] * t, a[1] + d1[1] * t];
  const share = (y: number) => { const h = y / y1, k = h < 0.33 ? 1 - h / 0.33 : (h - 0.33) / 0.67; return h < 0.33 ? 0.34 + 0.46 * k * k : 0.34 + 0.66 * k ** 1.25; };
  const mix = (c: Spot, k: number): Spot => [v[0] + (c[0] - v[0]) * k, v[1] + (c[1] - v[1]) * k], len = (m: Spot, o: Spot) => Math.hypot(m[0] - o[0], m[1] - o[1]);
  const size = len(p, q), nx = (q[1] - p[1]) / size, nz = -(q[0] - p[0]) / size, steps = near ? 14 : 5, s = SAIL.make(), top = y1 + 4, w = (m: Spot, h: number, u: number) => [m[0], h, m[1], u, h];
  for (let k = 0; k < steps; k++) {
    const y = k / steps * top, z = (k + 1) / steps * top, [pl, ph, ql, qh] = [mix(p, share(y)), mix(p, share(z)), mix(q, share(y)), mix(q, share(z))];
    kit.quad(w(pl, y, len(a, pl)), w(a, y, 0), w(a, z, 0), w(ph, z, len(a, ph)), s).quad(w(b, y, 0), w(ql, y, -len(b, ql)), w(qh, z, -len(b, qh)), w(b, z, 0), s);
    kit.quad(w(ql, y, len(pl, ql) / 2), w(pl, y, -len(pl, ql) / 2), w(ph, z, -len(ph, qh) / 2), w(qh, z, len(ph, qh) / 2), s, '#c6d6cf');
    if (near) for (const [m, o] of [[pl, ph], [ql, qh]]) bar(kit, [m[0], y, m[1]], [o[0], z, o[1]], nx, nz, 0.7, '#e6ecef');
  }
  for (let k = 2; k < n; k++) face(kit, at(i + k), at(i + k + 1), 0, top, SAIL);
  kit.cap(r, y1, matt(), '#8d9496');
  if (!near) return;
  // Diagonal braces of the crown.
  const c = (o: Spot, y: number) => { const m = mix(o, share(y)); return [m[0], y, m[1]]; };
  for (const [y, z] of [[y1 - 16, y1 - 6], [y1 - 6, y1 + 4]]) for (const [m, o] of [[c(p, y), c(q, z)], [c(q, y), c(p, z)], [c(p, y), c(q, y)]]) bar(kit, m, o, nx, nz, 0.35, '#dfe6ea');
  if (name) kit.sign(name, { back: '#567f9b', front: '#ffffff' }, { x: (p[0] + q[0]) / 2 + nx * 0.6, y: y1 - 1.5, z: (p[1] + q[1]) / 2 + nz * 0.6, nx, nz }, 3);
}

/** The towers of this stretch. */
export const TOWERS: Landmark3D[] = [];
/** Register a landmark; `keys` are the outlines it replaces, `also` any further ground it covers. */
function add(id: string, name: string, keys: (keyof typeof O)[], build: (kit: Kit, near: boolean) => void, also: Ring[] = []): void {
  const [x, z] = middle(keys.map(k => middle(O[k])));
  // The map leaves a block out when the mean of its corners is inside: with a hollow outline that point can lie outside it.
  const hollow = keys.map(k => O[k]).filter(r => !inside(middle(r), r)).map(r => rect(...middle(r), 0, 6, 6));
  TOWERS.push({ id, name, x, z, clear: [...keys.map(k => O[k]), ...hollow, ...also], near: kit => build(kit, true), far: kit => build(kit, false) });
}

add('ban-co-yeu', 'Tháp đôi Ban Cơ yếu Chính phủ', ['coYeu', 'coYeuA', 'coYeuB'], (kit, near) => {
  if (near) podium(kit, O.coYeu, 14, '#f0f1ef', true, '#8d9fae', 6); else kit.prism(O.coYeu, 0, 14, matt(), '#4c5963', matt(), '#a8a49b');
  for (const r of [O.coYeuA, O.coYeuB]) {
    block(kit, { ring: r, y0: 14, y1: 88, skin: STRIPES, floor: 3.2 });
    roofTop(kit, r, 88, '#f2f2f0', TURN, 2.2);
    if (near) { for (const d of [ROAD_L, SOUTH, NORTH]) balconies(kit, towards(r, d), 0.42, 0.58, 17.2, 22, 3.2, '#d8d5d0', '#8c8782', 0.9); }
  }
});
add('licogi-13', 'Licogi 13 Tower', ['licogi', 'licogiA', 'licogiB', 'jsc34'], (kit, near) => {
  tower(kit, near, { ring: O.licogi, y1: 90, skin: SMALL, tint: '#f1dfc6', base: 13, stone: '#7a5d48', top: '#efe0c8', parapet: 2.5 });
  const road = towards(O.licogi, ROAD_L), south = towards(O.licogi, SOUTH), north = towards(O.licogi, NORTH);
  // Bowed glass on the road side up to the fifteenth floor, golden ribs above it.
  const bow = (u: number, y: number): [number, number, number] => { const [x, z] = on(road, 0.14 + u * 0.72, 0.4 + 3 * Math.sin(Math.PI * u) * Math.min(1, (54 - y) / 14 + 0.25)); return [x, y, z]; };
  kit.sheet(near ? 12 : 4, near ? 10 : 2, (u, w) => bow(u, 5 + w * 49), glass(), '#495866');
  if (near) for (let y = 8; y < 54; y += 3.4) for (let i = 0; i < 12; i++) { const a = bow(i / 12, y), b = bow((i + 1) / 12, y), o = 0.15; kit.quad([a[0] + road.nx * o, y, a[2] + road.nz * o], [b[0] + road.nx * o, y, b[2] + road.nz * o], [b[0] + road.nx * o, y + 0.3, b[2] + road.nz * o], [a[0] + road.nx * o, y + 0.3, a[2] + road.nz * o], metal(), '#cfdcdc'); }
  for (const e of [road, south, north]) {
    const y = e === road ? 55 : 13, w = Math.min(7, e.size * 0.3); strip(kit, e, 0.5, w, y, 90, GRID, '#c7ad86', 0.5);
    if (near) for (const k of [-1, -0.33, 0.33, 1]) pier(kit, e, 0.5 + k * w / 2 / e.size, 0.5, 1.1, y, 92, '#c79a4e');
  }
  if (near) for (const e of [south, north, road]) onRoof(kit, e, 'LICOGI 13', { back: '#5b6166', front: '#ffffff' }, 91, 3.4);
  for (const r of [O.licogiA, O.licogiB]) tower(kit, near, { ring: r, y1: 56, skin: LOGGIA, tint: '#f7f1e6', top: '#f3ece0', ledges: ['#efe9dd', '#e4ddd0'] });
  tower(kit, near, { ring: O.jsc34, y1: 60, skin: FLATS, tint: '#efb6a2', top: '#e5a593', base: 7, stone: '#cfa08e' });
});
add('viet-duc-complex', 'Việt Đức Complex', ['vietDucA', 'vietDucB', 'vietDucC', 'vietDucD'], (kit, near) => {
  for (const [r, y1] of [[O.vietDucA, 79], [O.vietDucB, 79], [O.vietDucC, 91], [O.vietDucD, 91]] as const) tower(kit, near, { ring: r, y1, skin: GRID, tint: '#f3eee6', base: 13, stone: '#6d5142', top: '#eee8de', parapet: 2.4 });
  // Glass vault over the passage between the two front towers.
  const a: Spot = [1688, 1838], b: Spot = [1667, 1854], u = [b[0] - a[0], b[1] - a[1]], s = Math.hypot(u[0], u[1]), n = [-u[1] / s, u[0] / s], k = n[0] * SOUTH[0] + n[1] * SOUTH[1] < 0 ? -26 : 26;
  kit.sheet(near ? 10 : 4, near ? 5 : 1, (i, j) => [a[0] + u[0] * i + n[0] * j * k, Math.sin(Math.PI * i) * 9 + 1, a[1] + u[1] * i + n[1] * j * k], glass(), '#4f8fc0');
  if (near) for (const e of [towards(O.vietDucA, NORTH), towards(O.vietDucB, ROAD_L)]) onRoof(kit, e, 'VIỆT ĐỨC COMPLEX', { back: '#efe9df', front: '#c8202a' }, 80, 2.6);
});
add('vicem-comatce', 'Vicem Comatce Tower', ['comatce', 'comatceA', 'comatceB'], (kit, near) => {
  if (near) podium(kit, O.comatce, 25, '#c8bba6', true, '#9fb3c0'); else kit.prism(O.comatce, 0, 25, matt(), '#66727a', matt(), '#a8a49b');
  for (const r of [O.comatceA, O.comatceB]) { block(kit, { ring: r, y0: 25, y1: 73, skin: FLATS, tint: '#e9e2d4' }); roofTop(kit, r, 73, '#e2dac9', TURN); }
});
add('hud-tower', 'HUD Tower', ['hudA', 'hudB', 'hudLink'], (kit, near) => {
  sail(kit, O.hudA, [1771.2, 1634.8], 121, near, 'HUD TOWER'); sail(kit, O.hudB, [1811.6, 1690.9], 102, near);
  const link = scaled(O.hudLink, 0.96), e = towards(link, ROAD_L), f = towards(O.hudA, ROAD_L);
  block(kit, { ring: link, y1: 98, skin: SAIL, tint: '#b9cfe0', roof: '#8d9496' });
  if (!near) return;
  for (const y of [44, 88]) strip(kit, e, 0.5, 15, y, y + 2.4, CURTAIN, '#ffffff', 0.5); // open floors with white soffits
  for (const [t, w, y, h] of [[0.72, 1, 56, 7], [0.98, 1, 56, 7], [0.85, 4.5, 59, 1.1]]) pier(kit, f, t, w, 0.5, y, y + h, '#f4f6f6'); // the white H
  kit.box(...on(e, 0.5, 9), TURN, 13, 46, 6.2, 6.9, matt(), '#c9d3d8'); // canopy over the entrance
  for (const t of [-0.7, 0.1, 0.9, 1.7]) kit.box(...on(e, t, 14), TURN, 0.7, 0.7, 0, 6.2, metal(), '#aab4b9');
});
add('times-tower', 'Times Tower', ['timesA', 'timesB'], (kit, near) => {
  for (const r of [O.timesA, O.timesB]) {
    tower(kit, near, { ring: r, y1: 92, skin: FLATS, tint: '#f8f7f2', base: 22, baseRing: offset(r, 0.9), stone: '#6a4a3a', pane: '#c4cbd0', top: '#f3f2ec', parapet: 3 });
    if (near) for (let y = 25.2; y < 92; y += 3.3) band(kit, r, 0.45, y, y + 0.35, '#f4f3ee');
  }
  if (near) onWall(kit, towards(O.timesA, NORTH), 'TIMES TOWER', { back: '#6a4a3a', front: '#ffffff' }, 18.5, 2.4, 0.5, 1.6);
});
add('golden-west', 'Golden West', ['goldenWest'], (kit, near) => {
  tower(kit, near, { ring: O.goldenWest, y1: 92, skin: LOGGIA, tint: '#f8f3e8', base: 13, stone: '#b59a78', top: '#f6f1e6', parapet: 3.4, fins: [6.5, '#fbf8f0'] });
  if (near) for (const d of [ROAD_L, SOUTH]) onWall(kit, towards(O.goldenWest, d), 'GOLDEN WEST', { back: '#8a6b45', front: '#fff3d6' }, 10.8, 1.9, 0.5, 1);
});
add('handiresco', 'Handiresco', ['handiresco'], (kit, near) => tower(kit, near, { ring: O.handiresco, y1: 85, skin: FLATS, tint: '#e3e4e3', base: 9, stone: '#a7a39a' }));

add('viwaseen-tower', 'Viwaseen Tower', ['viwaseenAll', 'viwaseen', 'viwaseenLow', 'lilama'], (kit, near) => {
  const beige = '#e6d9c4', e = towards(O.viwaseen, SOUTH);
  tower(kit, near, { ring: O.viwaseen, y1: 90, skin: RIBBON, tint: beige, base: 13, baseRing: offset(O.viwaseen, 1.5), stone: '#4d4a4b', top: beige, parapet: 1.2 });
  tower(kit, near, { ring: O.viwaseenLow, y1: 64, skin: FLATS, tint: '#efe6d6', top: '#ebe1d0' });
  for (const [w, y, o] of [[15, 74, 0.9], [9.5, 90, 1.8], [4.5, 97, 2.6]]) strip(kit, e, 0.5, w, 13, y, CURTAIN, '#7fb4dc', o);
  if (near) {
    for (const k of [-1, 1]) { pier(kit, e, 0.5 + k * 7.8 / e.size, 0.9, 1.7, 13, 78, '#aeb4b6'); pier(kit, e, 0.5 + k * 5 / e.size, 0.8, 2.6, 13, 93, '#aeb4b6'); }
    const c = middle(O.viwaseen); kit.prism(circle(c[0], c[1], 9, 8), 90, 95, RIBBON.make(), beige);
    onWall(kit, e, 'VIWASEEN TOWER', { back: '#4d4a4b', front: '#ffffff' }, 10.6, 1.9, 0.5, 2.4); onWall(kit, towards(O.viwaseen, ROAD_R), 'VIWASEEN', { back: beige, front: '#1f5ea8' }, 87.5, 2.2, 0.5, 0.6);
  }
  tower(kit, near, { ring: O.lilama, y1: 62, skin: TEAL, tint: '#a9d4c8', base: 11, stone: '#c9bda4', top: '#f3f2ec', parapet: 4, fins: [3.2, '#f2f3ef'] });
  if (near) onWall(kit, towards(O.lilama, SOUTH), 'LILAMA 10', { back: '#f3f2ec', front: '#1f57a5' }, 63.8, 2.4, 0.5, 0.8);
});
add('hh2-bac-ha', 'HH2 Bắc Hà', ['hh2', 'hh2A', 'hh2B', 'hh2Link'], (kit, near) => {
  if (near) podium(kit, offset(O.hh2, 0.5), 19, '#b98b3e', true, '#c9d0cf'); else kit.prism(O.hh2, 0, 19, matt(), '#8a7347', matt(), '#a8a49b');
  for (const r of [O.hh2A, O.hh2B]) { block(kit, { ring: r, y0: 19, y1: 92, skin: FLATS, tint: '#f4e7cf' }); roofTop(kit, r, 92, '#f5ecd9', TURN, 2.4); }
  block(kit, { ring: O.hh2Link, y0: 19, y1: 75, skin: GRID, tint: '#dba62b' });
  if (!near) return;
  // Rounded white balconies on the outer corners.
  for (const r of [O.hh2A, O.hh2B]) {
    const c = middle(r), away = (p: Spot) => Math.hypot(p[0] - c[0], p[1] - c[1]);
    for (const p of [...r].sort((a, b) => away(b) - away(a)).slice(0, 3)) for (let y = 22.3; y < 91; y += 3.3) { const o = circle(c[0] + (p[0] - c[0]) * 0.93, c[1] + (p[1] - c[1]) * 0.93, 2.9, 10); kit.walls(o, y - 0.2, y + 1, matt(), '#f7f5ef').cap(o, y, matt(), '#d9d6cd').cap(o, y - 0.2, matt(), '#d9d6cd', true); }
  }
  for (const d of [NORTH, ROAD_R]) onWall(kit, towards(O.hh2, d), 'HH2 BẮC HÀ', { back: '#b98b3e', front: '#ffffff' }, 16.6, 2, 0.5, 1.5);
});
const C37_FOOT: Ring = [[1010.5, 2228.1], [1026.5, 2249.6], [1159.1, 2153], [1143.3, 2131.4]];
add('c37-bac-ha', 'C37 Bắc Hà', ['c37A', 'c37B'], (kit, near) => {
  const foot = C37_FOOT;
  block(kit, { ring: foot, y1: 20, skin: RIBBON, tint: '#e6ddca', floor: 4 }); if (near) band(kit, foot, 0.7, 19.4, 20.6, '#efe8d9');
  for (const r of [O.c37A, O.c37B]) {
    const up = scaled(r, 0.97); block(kit, { ring: up, y0: 20, y1: 88, skin: LOGGIA, tint: '#e3dccf' }); roofTop(kit, up, 88, '#e0d9cb', TURN);
    if (!near) continue;
    for (const e of edges(up)) if (e.size > 14) for (const t of [0.02, 0.35, 0.65, 0.98]) pier(kit, e, t, 1.4, 0.7, 20, 90, '#d5cdbd');
  }
  if (near) for (const d of [NORTH, SOUTH]) onWall(kit, towards(foot, d), 'BẮC HÀ C37 TOWER', { back: '#e6ddca', front: '#b0281e' }, 17.6, 2.1, 0.75, 1.1);
}, [C37_FOOT]);
add('tay-ha-tower', 'Tây Hà Tower', ['tayHa'], (kit, near) => {
  tower(kit, near, { ring: O.tayHa, y1: 86, skin: GRID, tint: '#f0ded2', base: 19, baseRing: offset(O.tayHa, 1), stone: '#5a4537', pane: '#a8a39c', top: '#ead8cb', parapet: 1.4 });
  frame(kit, offset(O.tayHa, 1), 86, 5, '#caa68b');
  if (near) { for (const d of [ROAD_R, SOUTH]) onWall(kit, towards(O.tayHa, d), 'TÂY HÀ TOWER', { back: '#caa68b', front: '#7a2418' }, 89.6, 2.5, 0.5, 0.9); }
}, [rect(990, 2280, 0, 6, 6)]); // the map's own simplified block has its middle in the notch

add('the-legend', 'The Legend Tower', ['legend', 'leciva'], (kit, near) => {
  tower(kit, near, { ring: O.legend, y1: 100, skin: LOGGIA, tint: '#e6e7e6', base: 21, baseRing: offset(O.legend, 1), stone: '#7f9a94', pane: '#9fd2c4', top: '#dfe1e0', parapet: 1.4, fins: [7.5, '#f0f1f0'] });
  for (const e of edges(O.legend)) if (e.size > 16) strip(kit, e, 0.5, 4.2, 21, 100, TEAL, '#9fc4d4', 0.7); // blue-green glass up the middle
  tower(kit, near, { ring: O.leciva, y1: 112, skin: GRID, tint: '#f5efe4', base: 17, stone: '#3d3f42', pane: '#8d979e', top: '#f1ebe0', parapet: 3 });
  for (const e of edges(O.leciva)) for (const t of e.size > 40 ? [0.16, 0.38, 0.62, 0.84] : [0.5]) strip(kit, e, t, 3.2, 17, 112, TEAL, '#6d747c', 0.25);
  frame(kit, O.legend, 101, 4.5, '#d9dcdc');
  if (!near) return; for (const d of [ROAD_L, SOUTH]) onWall(kit, towards(O.legend, d), 'THE LEGEND', { back: '#e6e7e6', front: '#8a6a2a' }, 96.5, 3, 0.5, 0.8);
  onWall(kit, towards(O.leciva, SOUTH), 'VIHA LECIVA', { back: '#3d3f42', front: '#f1d48a' }, 14.6, 2, 0.5, 1);
});
add('stellar-garden', 'Stellar Garden', ['stellar', 'stellarA', 'stellarB', 'legacy'], (kit, near) => {
  if (near) podium(kit, O.stellar, 22, '#6a7077', true, '#c3d0d8'); else kit.prism(O.stellar, 0, 22, matt(), '#77828a', matt(), '#8b8a85');
  for (const [r, y] of [[O.stellarA, 100], [O.stellarB, 94]] as const) { block(kit, { ring: r, y0: 22, y1: y, skin: GRID, tint: '#e4e6e6' }); roofTop(kit, r, y, '#dadddd', TURN, 2.6);
    if (near) { for (const e of edges(r)) if (e.size > 14) for (const t of [0.12, 0.88]) strip(kit, e, t, 1.8, 22, y, TEAL, '#b4c3cc', 0.25); } }
  tower(kit, near, { ring: O.legacy, y1: 82, skin: GRID, tint: '#f6f5f1', base: 17, stone: '#7d5f49', pane: '#9aa9b2', top: '#f1f0eb', parapet: 2.6 });
  if (!near) return;
  for (const e of edges(O.legacy)) if (e.size > 14) strip(kit, e, 0.5, 3, 17, 80, TEAL, '#b4c3cc', 0.3);
  onWall(kit, towards(O.stellar, ROAD_L), 'STELLAR GARDEN', { back: '#6a7077', front: '#fff0c4' }, 19.4, 2.2, 0.5, 1); onWall(kit, towards(O.legacy, ROAD_L), 'THE LEGACY', { back: '#7d5f49', front: '#ffffff' }, 14.6, 1.9, 0.5, 1);
});
add('imperia-garden', 'Imperia Garden', ['imperiaA', 'imperiaB', 'imperiaCD'], (kit, near) => {
  for (const [r, y1] of [[O.imperiaA, 120], [O.imperiaB, 100], [O.imperiaCD, 94]] as const) {
    tower(kit, near, { ring: r, y1, skin: GRID, tint: '#f7f7f4', base: 13, stone: '#8f9498', pane: '#a5b7c2', top: '#f1f2ef', parapet: 3.2, fins: [9, '#ffffff'] });
    for (const e of edges(r)) if (e.size > 18) for (const t of [0.25, 0.75]) strip(kit, e, t, 2.6, 13, y1, TEAL, '#8fa7b8', 0.25);
  }
  if (near) onRoof(kit, towards(O.imperiaA, ROAD_L), 'IMPERIA GARDEN', { back: '#f1f2ef', front: '#9c7a34' }, 122, 3);
});
add('thong-nhat-complex', 'Thống Nhất Complex', ['thongNhatA', 'thongNhatB', 'ntHH1', 'ntHH2'], (kit, near) => {
  for (const r of [O.thongNhatA, O.thongNhatB]) tower(kit, near, { ring: r, y1: 84, skin: FLATS, tint: '#f6f4ef', base: 13, stone: '#8b8278' });
  for (const r of [O.ntHH1, O.ntHH2]) tower(kit, near, { ring: r, y1: 100, skin: GRID, tint: '#efe5d3', base: 14, stone: '#5d6468', pane: '#9fb3bd', top: '#eadfcb', parapet: 2.6 });
});
add('goldseason', 'TNR GoldSeason', ['seasonSpring', 'seasonAutumn', 'seasonSummer2', 'seasonFive'], (kit, near) => {
  for (const [r, y1] of [[O.seasonSpring, 92], [O.seasonAutumn, 116], [O.seasonSummer2, 116], [O.seasonFive, 116]] as const) {
    tower(kit, near, { ring: r, y1: y1 - 4, skin: CHECK, base: 22, stone: '#6b4f3f', pane: '#5f9fc4', top: '#f7f4f1', parapet: 4 });
    // Dark blue glass climbs the corners in runs of eight or nine floors.
    for (const e of edges(r)) for (const [t, y0] of [[0.12, 22], [0.88, 36]]) for (let y = y0; y < y1 - 12; y += 34) strip(kit, e, t, e.size * 0.18, y, Math.min(y + 27, y1 - 8), TEAL, '#d5ecf5', 0.35);
  }
  if (!near) return;
  for (const [r, d] of [[O.seasonAutumn, ROAD_L], [O.seasonSummer2, SOUTH]] as const) onRoof(kit, towards(r, d), 'TNR GOLDSEASON', { back: '#f3f1ee', front: '#c5202b' }, 115, 3.4);
  onWall(kit, towards(O.seasonSpring, ROAD_L), 'GOLDSEASON', { back: '#6b4f3f', front: '#f3d58a' }, 19.6, 2.4, 0.5, 1);
});
add('hapulico', 'Hapulico Complex', ['hapulico24', 'hapulico21A', 'hapulico21B', 'hapulico17A', 'hapulico17B', 'hapulico17C'], (kit, near) => {
  tower(kit, near, { ring: O.hapulico24, y1: 84, skin: FLATS, tint: '#f6f3ec', base: 14, stone: '#4b4a4b', top: '#e2c9a0', parapet: 2.4 });
  for (const r of [O.hapulico21A, O.hapulico21B]) tower(kit, near, { ring: r, y1: 73, skin: FLATS, tint: '#f7f5f0', base: 9, stone: '#8d8a83' });
  for (const r of [O.hapulico17A, O.hapulico17B, O.hapulico17C]) tower(kit, near, { ring: r, y1: 60, skin: FLATS, tint: '#f2e6cd', base: 9, stone: '#a08d6f' });
  if (near) onWall(kit, towards(O.hapulico24, ROAD_L), 'HAPULICO COMPLEX', { back: '#4b4a4b', front: '#ffffff' }, 11.6, 1.9, 0.5, 1);
});
add('bohemia', 'Bohemia Residence', ['bohemia'], (kit, near) => {
  tower(kit, near, { ring: O.bohemia, y1: 111, skin: DASHES, base: 17, stone: '#26282b', pane: '#76828b', top: '#7b6867', parapet: 3 });
  if (near) onRoof(kit, towards(O.bohemia, ROAD_L), 'VINACONEX', { back: '#6e5d5c', front: '#3f8de0' }, 113, 3.2);
});
add('gold-tower', 'Gold Tower', ['goldTower'], (kit, near) => {
  const [r, up, cap] = [O.goldTower, scaled(O.goldTower, 0.88), scaled(O.goldTower, 0.7)], cream = '#f6f2e7';
  block(kit, { ring: r, y1: 40, skin: CURTAIN, tint: '#8fabc2', floor: 4 });
  block(kit, { ring: up, y0: 40, y1: 106, skin: LOGGIA, tint: '#f9f5ea' }); block(kit, { ring: cap, y0: 106, y1: 114, skin: GRID, tint: '#f9f5ea' });
  roofTop(kit, up, 106, cream, TURN); roofTop(kit, cap, 114, cream, TURN, 2);
  if (!near) return;
  for (const e of edges(r)) for (let i = 0, k = Math.round(e.size / 6); i <= k; i++) pier(kit, e, Math.min(0.99, Math.max(0.01, i / k)), 0.35, 0.4, 0, 40.5, '#cdd3d6');
  for (let y = 8; y < 41; y += 8) band(kit, r, 0.45, y, y + 0.5, '#e2e5e6');
  for (const d of [ROAD_L, SOUTH]) for (const [t, y] of [[0.2, 8.6], [0.5, 10], [0.8, 8.6]]) { const e = towards(r, d); pier(kit, e, t, e.size * 0.24, 0.75, y, y + 6, '#c4262b'); }
  for (const e of edges(up)) for (const t of [0.2, 0.5, 0.8]) { balconies(kit, e, t - 2 / e.size, t + 2 / e.size, 43.3, 19, 3.3, '#efeade', '#e2ddd0', 1); for (const k of [-2.4, 2.4]) pier(kit, e, t + k / e.size, 0.5, 1.2, 40, 108, '#fbf8ef'); }
  for (const d of [ROAD_L, SOUTH]) onRoof(kit, towards(cap, d), 'HOÀNG HUY', { back: '#f3efe4', front: '#2c2f38' }, 115, 2.8);
  onWall(kit, towards(r, SOUTH), 'GOLD TOWER', { back: '#3c454c', front: '#f1c75b' }, 36.5, 2.6, 0.5, 1);
});
add('golden-land', 'Golden Land', ['goldenLandA', 'goldenLandB', 'goldenLandC'], (kit, near) => {
  for (const [r, y1] of [[O.goldenLandA, 86], [O.goldenLandB, 86], [O.goldenLandC, 83]] as const) {
    tower(kit, near, { ring: r, y1: y1 - 2, skin: GRID, tint: '#f9f9f7', base: 17, baseRing: offset(r, 0.8), stone: '#3b3f44', pane: '#8596a2', top: '#f4f5f3', parapet: 2 });
    for (const e of edges(r)) for (const t of e.size > 30 ? [0.06, 0.5, 0.94] : [0.5]) strip(kit, e, t, t === 0.5 ? 4.4 : 3, 17, y1 - 2, TEAL, '#7fa3c4', 0.35);
  }
  if (near) for (const d of [SOUTH, ROAD_L]) onWall(kit, towards(O.goldenLandB, d), 'GOLDEN LAND', { back: '#3b3f44', front: '#f1c75b' }, 14.4, 2.2, 0.5, 1.8);
});

add('zen-tower', 'Zen Tower', ['zen'], (kit, near) => {
  const dark = '#565d67', white = '#f4f4f1', r = O.zen, up = offset(r, -0.8), road = towards(r, ROAD_L), e = towards(up, ROAD_L);
  kit.prism(r, 0, 17, matt(), '#8c929b'); // grey shop floors under signs
  for (const y of [1, 10, 13.8]) band(kit, r, 0.12, y, y + 1.6, '#2e3a46');
  pier(kit, road, 0.5, road.size * 0.96, 0.6, 3.6, 8.8, '#e8711f'); // the orange shop front, seen from afar too
  block(kit, { ring: up, y0: 17, y1: 50, skin: SPARSE, tint: white, floor: 3.4 });
  pier(kit, e, 0.82, e.size * 0.34, 0.25, 17, 51.5, white); // the end without windows
  roofTop(kit, up, 50, white, TURN, 1.8);
  if (!near) return;
  band(kit, r, 0.5, 12.6, 13.6, '#e8e9e7'); band(kit, r, 0.35, 16.6, 17.5, dark);
  for (let i = 0; i <= 6; i++) pier(kit, road, Math.min(0.985, Math.max(0.015, i / 6)), 0.7, 0.4, 0, 12.6, dark);
  onWall(kit, road, 'ZEN TOWER', { back: dark, front: '#e2322c' }, 15.1, 2.2, 0.4, 0.7); onWall(kit, road, 'SIÊU THỊ THÀNH ĐÔ', { back: '#e8711f', front: '#ffffff' }, 6.2, 2.6, 0.5, 0.9);
  onWall(kit, towards(r, SOUTH), 'ZEN TOWER', { back: dark, front: '#e2322c' }, 15.1, 2, 0.5, 0.7);
});
add('constrexim-8', 'Tòa nhà Constrexim 8', ['constrexim'], (kit, near) => {
  // Eight-sided shaft: the outline with its corners cut.
  const r = O.constrexim, cut = (p: Spot, q: Spot): Spot => { const k = Math.min(0.3, 5 / Math.hypot(q[0] - p[0], q[1] - p[1])); return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; };
  const up: Ring = r.flatMap((p, i) => [cut(p, r[(i + 3) % 4]), cut(p, r[(i + 1) % 4])]), crown = scaled(up, 0.62);
  tower(kit, near, { ring: up, y1: 60, skin: SMALL, tint: '#d8e2d2', base: 18, baseRing: r, stone: '#4c5357', pane: '#8b98a0', top: '#cfdac8', parapet: 1 });
  kit.loft(offset(up, 1.2), 61, crown, 66, matt(), '#a9b8a6').cap(crown, 66, matt(), '#a9b8a6');
  if (!near) return;
  for (const d of [ROAD_R, SOUTH]) onWall(kit, towards(up, d), 'CONSTREXIM 8', { back: '#d8e2d2', front: '#1e4f9c' }, 57.5, 2.2, 0.5, 0.6);
  onWall(kit, towards(r, ROAD_R), 'TÒA NHÀ CONSTREXIM 8', { back: '#4c5357', front: '#ffffff' }, 15.6, 1.8, 0.5, 1);
});
add('hoc-vien-khxh', 'Học viện Khoa học Xã hội', ['academy', 'academyW', 'academyE', 'h10'], (kit, near) => {
  const cream = '#efe6d2', name = 'HỌC VIỆN KHOA HỌC XÃ HỘI', look = { back: cream, front: '#b01f24' };
  if (near) podium(kit, O.academy, 7.5, '#c9b48e', true); else kit.prism(O.academy, 0, 7.5, matt(), '#8c8a80');
  block(kit, { ring: O.academy, y0: 7.5, y1: 36, skin: RIBBON, tint: cream });
  for (const r of [O.academyW, O.academyE]) { block(kit, { ring: r, y0: 36, y1: 43, skin: RIBBON, tint: cream }); roofTop(kit, r, 43, '#e8dcc2', TURN); }
  tower(kit, near, { ring: O.h10, y1: 58, skin: FLATS, tint: '#ead7bd', base: 5, stone: '#a7977f' });
  if (near) { onWall(kit, towards(O.academy, NORTH), name, look, 38, 2.4, 0.5, 0.7); onWall(kit, towards(O.academyE, ROAD_R), name, look, 41, 1, 0.5, 0.7); }
});
add('five-star-garden', 'Five Star Garden', ['starA', 'starB'], (kit, near) => {
  for (const [whole, a, b] of [[O.starA, O.starA1, O.starA2], [O.starB, O.starB1, O.starB2]]) {
    if (near) podium(kit, offset(whole, 0.8), 18, '#3f4347', true, '#8b98a0'); else kit.prism(whole, 0, 18, matt(), '#454b50', matt(), '#8b8a85');
    block(kit, { ring: whole, y0: 18, y1: 86, skin: GRID, tint: '#f6f6f3' });
    for (const r of [a, b]) {
      block(kit, { ring: r, y0: 86, y1: 111, skin: GRID, tint: '#f6f6f3' });
      for (const e of edges(r)) if (e.size > 20) for (const t of [0.12, 0.5, 0.88]) strip(kit, e, t, 2.6, 18, 111, TEAL, '#a9c8dc', 0.3);
      roofTop(kit, r, 111, '#f1f1ee', TURN, 3);
    }
  }
  if (near) for (const r of [O.starA1, O.starB2]) onRoof(kit, towards(r, [-1, 0]), 'FIVE STAR GARDEN', { back: '#f1f1ee', front: '#b8922f' }, 113, 3);
});
add('royal-city-r1', 'Royal City R1', ['royal'], (kit, near) => {
  tower(kit, near, { ring: O.royal, y1: 131, skin: GRID, tint: '#f7f1e3', base: 16, stone: '#e8dcc4', top: '#f5eedf', parapet: 3 });
  if (near) for (const y of [16, 48, 96, 126]) band(kit, O.royal, 0.9, y, y + 1.1, '#fbf6ea');
});
add('nha-o-bo-cong-an', 'Nhà ở xã hội Bộ Công an', ['boCongAn'], (kit, near) => tower(kit, near, { ring: O.boCongAn, y1: 70, skin: FLATS, tint: '#f3ead8', base: 7, stone: '#a99c86' }));
add('dream-home', 'Dream Home', ['dreamHome'], (kit, near) => tower(kit, near, { ring: O.dreamHome, y1: 58, skin: FLATS, tint: '#f4f2ec', base: 9, stone: '#8f8a80' }));
