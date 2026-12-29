// A made-up road of the long shape (see the contract of route.json and track.json): 28 km with negative stations,
// several stretches at ground level, ends of ground roads high and low, a river. It does not depend on the map.
import { type Ramp, Track, type TrackData, trackData } from '../src/track/Track';

const from = -9200, to = 19200, step = 20;
const heights = [[from, 9], [-6100, 9], [-5900, 0], [-5700, 0], [-5400, 8], [-1350, 8], [-1150, 0], [-900, 0], [-700, 7], [-450, 7], [-300, 0], [13, 0], [380, 8], [11350, 8], [11580, 0], [16050, 0], [16400, 12], [to, 12]];
const ramp = (side: number, start: number, dir: number, length: number): Ramp => ({ side, start, dir, length, width: 7, to: [] });

export const longData = (): TrackData => ({
  ...trackData, from, to, start: { x: 1000, z: -9000, heading: 0.1 },
  // Gentle bends both ways, and straights between them.
  segments: Array.from({ length: (to - from) / step }, (_, i) => ({ length: step, radius: [0, 2500, 0, -1800][Math.floor(i / 25) % 4] })),
  deck: { ...trackData.deck, heights },
  // Short of the bridges at both ends; a gap where the motorway runs alone past a junction; low and high ends.
  roads: [[-5900, 11700], [13300, 16100], [16500, 17600]],
  sections: [{ s0: from, s1: -5900, kind: 'river', name: 'Cầu thử' }, { s0: -5900, s1: to, kind: 'viaduct', name: 'Cầu cạn thử' }],
  water: [[-8800, -6300]],
  ramps: [ramp(1, -5000, 1, 400), ramp(1, -3200, -1, 400), ramp(-1, -5000, 1, 400), ramp(-1, -3200, -1, 400), ramp(1, -136, 1, 180), ramp(-1, -82, -1, 180), ramp(1, 9068, 1, 400), ramp(-1, 9090, -1, 400)],
  openings: [-4200, -2600, 1600, 4100, 8000].map(s => ({ s0: s - 14, s1: s + 14, name: '', turning: [] })),
  poles: [],
});
export const longTrack = (bucket?: number): Track => new Track({ ...longData(), bucket });
