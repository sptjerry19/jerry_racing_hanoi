import { MeshStandardMaterial, type WebGLProgramParametersWithUniforms } from 'three';
import { Track, trackData } from '../../track/Track';
import { nightfall } from '../night';
import { type Kit, matt, type Spot } from './kit';

/** The road as the game has it, for placing things by station and offset. */
export const TRACK = new Track(trackData);
export const at = (s: number, d: number): Spot => { const p = TRACK.route.toWorld(s, d); return [p.x, p.z]; };

/** Sizes of Cầu Thanh Trì, metres; sources and certainty in data/register/south-long.csv. */
export const BRIDGE = {
  /** Outer edge of the deck: 33.1 m wide in all. */
  half: 16.55, lane: 11.88, slab: 0.45,
  girder: 2.6, riverGirder: 2.8, haunch: 3.2, web: 7.6, pierAcross: 6, pierAlong: 3,
  span: 50, river: [17890, 18020, 18150, 18280], post: 4, lamp: 32,
};
export const CONCRETE = '#b9b4a8', BUFF = '#c6ad84', GREY = '#a7a9a8', ORANGE = '#b8673c', WHITE = '#dcd9d0', RED = '#a9433b', TAR = '#55565a';

/** Glass of the lantern globes: pale by day, lit after dark. */
export const GLOBE = new MeshStandardMaterial({ vertexColors: true, roughness: 0.25, side: 2 });
GLOBE.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
  shader.uniforms.nightfall = nightfall;
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float nightfall;')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.82, 0.55) * nightfall;');
};
GLOBE.customProgramCacheKey = () => 'thanhtri-globe';

/** A point of a cross-section: offset from the middle and height over the world's ground. */
export type Cut = [d: number, y: number];
/** A surface through cross-sections taken every `step` metres or less between `s0` and `s1`. */
export function ribbon(kit: Kit, s0: number, s1: number, step: number, cut: (s: number) => Cut[], colour: string): void {
  const n = Math.max(1, Math.ceil((s1 - s0) / step));
  let last: number[][] | null = null;
  for (let i = 0; i <= n; i++) {
    const s = s0 + (s1 - s0) * i / n, row = cut(s).map(([d, y]) => { const [x, z] = at(s, d); return [x, y, z]; });
    if (last) for (let k = 0; k + 1 < row.length; k++) kit.quad(last[k], last[k + 1], row[k + 1], row[k], matt(), colour);
    last = row;
  }
}
/** A block by station and offset: `across` wide and `along` long. */
export function stand(kit: Kit, s: number, d: number, across: number, along: number, y0: number, y1: number, colour: string): void {
  kit.box(...at(s, d), TRACK.route.frame(s).heading, across, along, y0, y1, matt(), colour);
}
