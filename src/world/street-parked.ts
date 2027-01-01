import { type BufferGeometry, MeshStandardMaterial } from 'three';
import setup from '../config/parked.json';
import { loadModel, Shrinker } from '../traffic/models';
import type { Pool } from './street-crowd';
import type { Stand } from './street-kit';
import { SEEN } from './street-plan';

/** A parked vehicle at three distances, from near to far. */
interface Parked { key: string; share: number; levels: BufferGeometry[]; reach: number[] }
/** The models of what stands at the kerb, by what they are to the layout. */
export type ParkedModels = Record<'car' | 'bike', Parked[]>;

/** Read the models of parked cars and scooters, thinned out beside the game. */
export async function loadParked(): Promise<ParkedModels> {
  const shrink = new Shrinker(), folder = `${import.meta.env.BASE_URL}models/street/`;
  const read = (what: 'car' | 'bike') => Promise.all(setup[what].map(async ({ file, share, triangles, reach }, i): Promise<Parked> => {
    const { parts: [{ levels }] } = await loadModel(file, shrink, folder, triangles);
    return { key: `${what}${i}`, share, levels, reach };
  }));
  try { return { car: await read('car'), bike: await read('bike') }; } finally { shrink.close(); }
}

/** One pool for each model and distance. Far ones throw no shadow: it would be smaller than a pixel of the shadow map. */
export const parkedPools = (models: ParkedModels): Pool[] => (['car', 'bike'] as const).flatMap(what => models[what].flatMap(({ key, levels, reach }) =>
  levels.map((geometry, k) => ({ key, geometry, material: enamel, from: k ? reach[k - 1] : 0, to: reach[k] ?? SEEN[what], shadow: k < 2 }))));

/** Share the stands of cars and scooters out among the models, always the same way for the same place. */
export function deal(models: ParkedModels, stands: Record<string, Stand[]>): void {
  for (const what of ['car', 'bike'] as const) {
    const list = stands[what]; if (!list) continue;
    delete stands[what];
    for (const p of list) {
      let dice = Math.abs(Math.sin(p.x * 12.9898 + p.z * 78.233) * 43758.5453) % 1, i = 0;
      while (i + 1 < models[what].length && dice >= models[what][i].share) dice -= models[what][i++].share;
      (stands[models[what][i].key] ??= []).push(p);
    }
  }
}

/** Lacquer, glass, rubber and chrome in one material: what a corner is, stands in its attribute `look` (see traffic/models.ts). */
const enamel = new MeshStandardMaterial({ vertexColors: true, side: 2 });
enamel.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 look; varying vec2 vLook;')
    // Only the lacquer takes the colour of the instance.
    .replace('#include <color_vertex>', 'vLook = look.xy;\nvColor = vec4(color, 1.0);\n#ifdef USE_INSTANCING_COLOR\nif (look.z > 0.5) vColor.rgb *= instanceColor.rgb;\n#endif');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vLook;')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vLook.x, 0.05, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vLook.y;');
};
enamel.customProgramCacheKey = () => 'parked';
