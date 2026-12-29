import handling from '../config/handling.json';
import { approach, clamp } from './math';

/** Turns held keys into a steering wheel: it winds on over time, a little slower at speed, and springs back faster. */
export class KeySteer {
  private wheel = 0;
  /** `key` is -1, 0 or 1. Returns -1 to 1, fine near the middle. */
  update(key: number, speed: number, dt: number): number {
    const { keyWind, keyWindFast, keyBack, keyCurve } = handling, back = key === 0 || key * this.wheel < 0;
    const seconds = back ? keyBack : keyWind + (keyWindFast - keyWind) * clamp(speed / 35, 0, 1);
    this.wheel = approach(this.wheel, key, dt / seconds);
    return Math.sign(this.wheel) * Math.abs(this.wheel) ** keyCurve;
  }
}
