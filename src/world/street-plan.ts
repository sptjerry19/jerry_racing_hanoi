import type { TreeKind } from './street-leaves';

/** What stands where along the ring road. Sources and certainty of every entry: data/register/street.csv. */

/** Trees of the pavement, by station: how often each kind stands there. The kinds are read off photographs, not surveyed. */
export const VERGE: { to: number; kinds: [TreeKind, number][]; size: [number, number]; step: number }[] = [
  { to: 3350, kinds: [['dome', 0.94], ['tiers', 0.06]], size: [0.86, 1.14], step: 8.4 },
  { to: 5260, kinds: [['dome', 0.7], ['tall', 0.18], ['tiers', 0.12]], size: [0.76, 1.06], step: 8 },
  { to: Infinity, kinds: [['dome', 0.82], ['tall', 0.1], ['tiers', 0.08]], size: [0.66, 0.96], step: 9 },
];
/** Metres right of the centre line of the row of trees, on both sides. */
export const TREE_ROW = 31.5;
/**
 * Grounds of the National Convention Center and of the Hanoi Museum, on the right of the road. The landmarks lay them out
 * themselves: no fences, yard trees, scrub, grass patches or billboards of ours there, and only every `thin`-th street tree.
 */
export const GROUNDS = { side: 1, s0: 2400, s1: 3250, thin: 3 };
/** True in those grounds. `room` widens the stretch at both ends. */
export const inGrounds = (s: number, d: number, room = 0): boolean => d * GROUNDS.side > 0 && s > GROUNDS.s0 - room && s < GROUNDS.s1 + room;
/** Junction whose four green corners are edged with date palms: Mễ Trì - Dương Đình Nghệ. */
export const PALMS = { s: 1602, half: 17, along: 38, out: 31, step: 5 };

/** The 110 kV line on the west side. `s`: stations tried first; a pole gives way to houses. */
export const POWER: { kind: 'monopole' | 'lattice'; side: 1 | -1; d: number; s: number[]; end?: [s: number, d: number] }[] = [
  { kind: 'monopole', side: 1, d: 38.5, s: [205, 390, 570, 745, 925, 1110, 1290, 1470, 1640], end: [1601, 112] },
  { kind: 'lattice', side: 1, d: 44, s: [3540, 3745, 3950, 4170, 4370, 4560, 4760, 4960, 5140] },
];
/** Entrances of the tunnel for walkers beside Mỹ Đình bus station. */
export const TUNNELS: [s: number, side: 1 | -1][] = [[352, 1], [352, -1]];
/** Shelters at places where buses do stop; the map has no stops here, so the exact spots are the game's. */
export const SHELTERS: [s: number, side: 1 | -1][] = [[440, 1], [540, -1], [1500, 1], [1890, -1], [2560, 1], [3880, 1], [4330, -1], [5120, -1], [5660, 1]];
/** Billboards on one leg. The first three are seen in photographs, their boards here carry no brand. */
export const BOARDS: [s: number, d: number][] = [[752, 46], [470, -44], [3790, -47], [1010, -48], [2380, 52], [2700, 56]];
/** Planting under the elevated road: half width of the grass, place of the hedge, free length at both ends. */
export const MEDIAN = { hedge: 10.4, ends: 60, mouth: 5, /** Height of the kerbed island it grows on. */ top: 0.15 };

/** Tuning of the still life. Shares are 0 to 1, distances metres. */
export const LIFE = {
  stretch: 300, reach: 360, /** Room each side of a zebra crossing. */ zebra: 2, /** Shop fronts with an awning. */ awnings: 0.55, /** Shops with a row of motorbikes, with stools. */ bikes: 0.72, stools: 0.2,
  /** Parked cars on forecourts and in side streets, per place. */ forecourt: 0.6, kerb: 0.24,
  /** Poles of the low-voltage net in side streets: spacing, widest street, how far from the ring road. */ poles: { step: 31, widest: 9, out: 112 },
  /** Trees and bushes per 10 m square of open land. */ yard: 0.2, wild: 0.16, scrub: 0.42,
};
/**
 * Distances from the camera, metres. Trees: whole up to `near`, plain crowns up to `far`, a blob up to `tree`.
 * `around`: kept behind the camera too, for their shadows.
 */
export const SEEN = { near: 85, far: 340, tree: 1500, bike: 160, car: 280, around: 70, step: 5 };
/**
 * What of the road stands: chunks within `reach` metres of station of the camera are built, and thrown away beyond
 * `keep`; `budget`: milliseconds of building in one frame.
 */
export const STREAM = { reach: SEEN.tree, keep: SEEN.tree + 350, budget: 5 };
