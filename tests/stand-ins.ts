import { Track, trackData } from '../src/track/Track';
import { type Landmark3D, matt, metal, rect, skin } from '../src/world/landmarks/kit';

/**
 * As many places as the finished map is to have, each as heavy as the limits allow: 15 000 triangles, two facades of
 * its own, a sign. To see how the game carries them, put `export { STAND_INS as NORTH } from '../../../tests/stand-ins';`
 * into src/world/landmarks/north.ts, build, run tools/perf.mjs, and put the file back.
 */
export const STAND_INS: Landmark3D[] = Array.from({ length: 60 }, (_, i) => {
  const { x, z, heading } = new Track(trackData).route.toWorld(50 + i * 102, (i % 2 ? 1 : -1) * (70 + i % 5 * 40)), tall = 20 + i * 37 % 160;
  const face = (k: number) => skin(`stand-in ${i} ${k}`, { size: [12, 12], draw: (c, w, h) => { c.fillStyle = `hsl(${i * 47 + k * 20},30%,60%)`; c.fillRect(0, 0, w, h); c.fillStyle = '#234'; for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) c.fillRect(a * w / 16 + 4, b * h / 16 + 4, w / 16 - 8, h / 16 - 12); } });
  return {
    id: `stand-in-${i}`, name: `Stand-in ${i}`, x, z, clear: [rect(x, z, heading, 50, 50)],
    near: kit => {
      kit.box(x, z, heading, 44, 44, 0, 15, face(0)); kit.box(x, z, heading, 30, 30, 15, tall + 15, face(1));
      for (let k = 0; k < 900; k++) kit.box(x + (k % 30 - 15) * 1.4, z + (Math.floor(k / 30) - 15) * 1.4, heading, 0.4, 0.4, 15, 16 + k % 5, matt(), k % 2 ? '#d8d2c4' : '#8f979b');
      kit.sheet(44, 44, (u, v) => [x + u * 30 - 15, tall + 16 + Math.sin(u * 6) * v * 3, z + v * 30 - 15], metal(), '#ccd');
      kit.sign(`TÒA NHÀ THỬ ${i}`, { back: '#12263f', front: '#fff' }, { x: x + Math.sin(heading) * 22, y: 12, z: z + Math.cos(heading) * 22, nx: Math.sin(heading), nz: Math.cos(heading) }, 3);
    },
    far: kit => { kit.box(x, z, heading, 44, 44, 0, 15, matt(), '#99a'); kit.box(x, z, heading, 30, 30, 15, tall + 15, matt(), '#99a'); },
  };
});
