import { ground, track } from './thanglong-kit';
import { middle, type Ring } from './kit';
import { side } from './north-kit';

/** The wall of a ring that looks at the ring road. */
export function toRoad(ring: Ring): Ring {
  const [x, z] = middle(ring), { s } = track().route.project(x, z), [rx, rz] = ground(s, 0), l = Math.hypot(rx - x, rz - z) || 1;
  return side(ring, (rx - x) / l, (rz - z) / l);
}
