import handling from '../config/handling.json';
import { clamp, wrapAngle } from '../core/math';
import type { Vehicle } from './Vehicle';

/**
 * Steering help for keys: while no steering key is held, the car runs along the road and stays
 * at the distance from the middle that it had when it straightened out. It lets go when the car
 * points somewhere else on purpose.
 */
export class RoadAssist {
  private keep: number | null = null;
  /** Steering that the bend of the road itself needs here, -1 to 1. */
  private bend = 0;

  /**
   * Steering input, -1 to 1, from the wheel position `wheel` that the held key gives (`key` -1, 0 or 1).
   * Call every step. A held key steers relative to the road, so left goes left in a right-hand bend too. Steering back towards the road direction gets the help too, so it is never slower than letting go.
   */
  update(car: Vehicle, key: number, wheel: number): number {
    const help = this.help(car, key !== 0);
    if (key === 0) return clamp(wheel + help, -1, 1);
    const steer = clamp(wheel + this.bend, -1, 1);
    return help * key > 0 ? key * Math.max(steer * key, Math.abs(help)) : steer;
  }

  private help(car: Vehicle, held: boolean): number {
    const v = car.forwardSpeed;
    this.bend = 0;
    if (held) this.keep = null;
    if (v < 5 || !car.grounded) { this.keep = null; return 0; }
    const { route } = car.track, here = route.frame(car.s).heading;
    const dir = Math.cos(car.heading - here) >= 0 ? 1 : -1, back = dir < 0 ? Math.PI : 0;
    const error = wrapAngle(here + back - car.heading);
    if (Math.abs(error) > handling.assistMaxAngle) { this.keep = null; return 0; }
    const next = route.frame(car.s + dir * v * handling.assistTime).heading, limit = car.steerLimit();
    this.bend = car.steerFor(wrapAngle(next - here) / (handling.assistTime * v), v) / limit;
    if (!held && this.keep === null && Math.abs(error) < 0.012) this.keep = car.d;
    // Aim a little across the road to get back to the kept distance; more than a lane's worth is not ours to fix.
    const off = this.keep === null ? 0 : (car.d - this.keep) * dir;
    if (Math.abs(off) > 2.5) this.keep = null;
    const ahead = next + back + clamp(off / (v * 1.3 + 4), -0.05, 0.05);
    const turnRate = wrapAngle(ahead - car.heading) / handling.assistTime;
    return clamp(car.steerFor(turnRate / v, v) / limit, -1, 1);
  }
}
