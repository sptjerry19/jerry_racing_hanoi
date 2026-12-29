import view from '../config/view.json';
import { clamp } from '../core/math';

/** How much of a tile is shown: nothing, plain blocks, textured blocks, everything with signs and shop fronts. */
export const NONE = 0, MASS = 1, BLOCKS = 2, FULL = 3;
export type Detail = 0 | 1 | 2 | 3;

/** One piece of the city: the houses whose middle lies between stations `s` and `s + length`. */
export interface TileInfo {
  s: number; file: string; bytes: number;
  buildings: number; towers: number; signs: number; fronts: number;
  /** x0, z0, x1, z1. */
  bounds: number[]; top: number;
}
export type StartLevel = 'deck' | 'ground';
/** A place to set off from, on each level in both directions. `s` is the place itself. */
export interface StartPlace { name: string; s: number; from: { level: StartLevel; dir: number; s: number; d: number }[] }
/** public/map/manifest.json, written by tools/map/tiles.py. */
export interface Manifest { source: string; url: string; date: string; version: string; length: number; base: { file: string; bytes: number }; roadside: { file: string; bytes: number }; tiles: TileInfo[]; starts: StartPlace[] }

/** Distances along the road up to which each amount of detail is wanted, metres. */
export interface Reach { ahead: number; behind: number; blocks: number; mass: number; hold: number }
/** Look further ahead at speed: `delay` is the measured time from asking for a tile to seeing it, seconds. */
export function reachFor(look: { blocks: number; mass: number }, speed: number, delay: number): Reach {
  const { ahead, behind, aheadMost, spare, hold } = view.load, full = clamp(ahead + speed * (delay + spare), ahead, aheadMost), blocks = Math.max(look.blocks, full + view.tiles.length);
  return { ahead: full, behind, blocks, mass: Math.max(look.mass, blocks + view.tiles.length), hold };
}
/** Metres from station `s` to a tile, 0 inside it; `ahead` tells the side for travel in direction `dir`. */
export function gapTo(from: number, length: number, s: number, dir: number): { gap: number; ahead: boolean } {
  return s < from ? { gap: from - s, ahead: dir > 0 } : s > from + length ? { gap: s - from - length, ahead: dir < 0 } : { gap: 0, ahead: true };
}

/**
 * Detail that a tile should have now. It rises as soon as the tile is near enough, and falls only
 * `hold` metres further out, so driving to and fro over a limit does not build the same houses again.
 */
export function wanted(from: number, length: number, at: { s: number; dir: number }, now: Detail, reach: Reach): Detail {
  const { gap, ahead } = gapTo(from, length, at.s, at.dir);
  const limits = [0, reach.mass, reach.blocks, ahead ? reach.ahead : reach.behind];
  for (const level of [FULL, BLOCKS, MASS] as const) if (gap <= limits[level] + (now >= level ? reach.hold : 0)) return level;
  return NONE;
}
/** Smaller is more urgent: near first, and what lies ahead before what has been passed. */
export function urgency(from: number, length: number, at: { s: number; dir: number }): number {
  const { gap, ahead } = gapTo(from, length, at.s, at.dir);
  return ahead ? gap : gap * 2 + 1;
}
