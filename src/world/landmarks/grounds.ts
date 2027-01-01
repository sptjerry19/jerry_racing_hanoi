import { Color } from 'three';
import type { Stand } from '../street-kit';
import { CARS } from '../street-things';
import type { Grown } from './middle-kit';
import { museumGrown } from './middle-museum';
import { nccGrown } from './middle-ncc';
import { townGrown } from './middle-towers';

/** Heights of the models in street-leaves.ts at size 1, metres. */
const HIGH: Record<string, number> = { dome: 7.6, tall: 11.4, scrub: 1.9, royal: 7 };
/** Greens of single trees, over the colour of their kind. */
const SHADES = [[1, 1, 0.92], [0.86, 0.92, 0.86], [1.06, 1.02, 0.86], [0.92, 0.98, 0.9], [0.8, 0.88, 0.8]].map(c => new Color(...c as [number, number, number]));
const DOMES = ['dome', 'dome2', 'dome3'];
/** Side of the squares that the grounds are handed over in, metres: what is out of reach is left out square by square. */
const CELL = 120;

/** Trees, palms and parked cars on the grounds of the landmarks, by the pools of the street's crowd, in squares. */
export function grounds(): Record<string, Stand[]>[] {
  const cells = new Map<string, Record<string, Stand[]>>();
  const put = (g: Grown) => {
    const cell = `${Math.floor(g.x / CELL)},${Math.floor(g.z / CELL)}`, held = cells.get(cell) ?? {}; cells.set(cell, held);
    if (g.what === 'hedge') { (held.hedge ??= []).push({ x: g.x, z: g.z, turn: g.turn, size: 1.25, tall: 0.95 }); return; }
    const key = g.what === 'shrub' ? 'scrub' : g.what === 'car' ? 'car' : g.what === 'palm' ? 'royal' : g.h < 7.4 ? DOMES[g.n % 3] : 'tall', high = HIGH[(key.startsWith('dome') ? 'dome' : key)];
    // Trunks of palms grow, their heads do not: they are made taller, not bigger.
    const stand: Stand = g.what === 'car' ? { x: g.x, z: g.z, turn: g.turn, wash: CARS[g.n % CARS.length] } : g.what === 'palm' ? { x: g.x, z: g.z, turn: g.turn, tall: g.h / high } : { x: g.x, z: g.z, turn: g.turn, size: g.h / high, tall: 0.94 + g.n % 5 * 0.03, wash: SHADES[g.n % SHADES.length] };
    (held[key] ??= []).push(stand);
  };
  museumGrown(put); nccGrown(put); townGrown(put);
  return [...cells.values()];
}
