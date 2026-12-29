import setup from '../config/sky.json';
import { clamp, lerp, smooth } from '../core/math';
import { mulberry32 } from '../core/rng';

export type WeatherId = keyof typeof setup.weather;
export type PhaseId = keyof typeof setup.phases;
export const WEATHERS = Object.keys(setup.weather) as WeatherId[];
export const PHASES = Object.keys(setup.phases) as PhaseId[];
export const weatherName = (w: WeatherId): string => setup.weather[w].name;
export const phaseName = (p: PhaseId): string => setup.phases[p].name;
/** Linear red, green, blue. */
export type RGB = [number, number, number];
type Air = Omit<typeof setup.weather.clear, 'name'>;
const AIR = Object.keys(setup.weather.clear).filter(k => k !== 'name') as (keyof Air)[];
const COLOURS = ['high', 'haze', 'low', 'sun', 'hemiSky', 'hemiGround'] as const;
const NUMBERS = ['power', 'hemi', 'env', 'exposure', 'stars'] as const;
type Light = Record<typeof COLOURS[number], RGB> & Record<typeof NUMBERS[number], number>;

const linear = (hex: string): RGB => [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }) as RGB;
const mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const KEYS = setup.light.map(k => ({ ...k, ...Object.fromEntries(COLOURS.map(c => [c, linear(k[c])])) })) as unknown as (Light & { up: number })[];

/** Direction to the sun: up in the east at 6, high in the south at noon, down in the west at 18. x east, y up, z south. */
export function sunAt(hour: number): RGB {
  const a = (hour - 6) / 12 * Math.PI, tilt = 0.4;
  return [Math.cos(a), Math.sin(a) * Math.cos(tilt), Math.sin(a) * Math.sin(tilt)];
}
/** Colours and strengths of the light for a height of the sun (sine of its angle). */
function lightAt(up: number): Light {
  const i = clamp(KEYS.findIndex(k => k.up > up), up >= KEYS.at(-1)!.up ? KEYS.length - 1 : 1, KEYS.length - 1), a = KEYS[i - 1], b = KEYS[i], t = clamp((up - a.up) / (b.up - a.up), 0, 1), out = {} as Light;
  for (const c of COLOURS) out[c] = mix(a[c], b[c], t);
  for (const n of NUMBERS) out[n] = lerp(a[n], b[n], t);
  return out;
}

/** Everything the picture and the sound need to know of the sky now. */
export interface Sky extends Light, Air {
  hour: number;
  /** Towards the sun, wherever it is. */
  sunDir: RGB;
  /** Towards what gives the light with shadows: the sun, or the moon at night. */
  lightDir: RGB;
  /** 0 to 1: street lamps, headlights and windows. */
  lit: number;
  /** 0 to 1: lights in the houses. */
  rooms: number;
  /** 0 to 1: a lightning flash. */
  flash: number;
}
/** Where the moon stands all night. */
export const MOON: RGB = [0.46, 0.7, -0.55];

/** The clock and the weather of the game. Runs by itself, or holds what the player picked. */
export class SkyClock {
  hour = setup.startHour;
  weather: WeatherId = setup.order[0] as WeatherId;
  /** The weather changes by itself. */
  freeWeather = true;
  /** The hours pass by themselves. */
  freeTime = true;
  /** Called with each flash of lightning: seconds until the thunder, and how loud, 0 to 1. */
  onLightning: ((delay: number, power: number) => void) | null = null;
  private air: Air = { ...setup.weather.clear };
  private from: Air = this.air;
  private blend = 1;
  private held = 0;
  private step = 0;
  /** Hours still to run through quickly to the time the player asked for. */
  private rush = 0;
  private pace = 0;
  private flash = 0;
  private strike = 4;
  private readonly random = mulberry32(20);

  setWeather(w: WeatherId, now = false): void {
    this.weather = w; this.held = 0; this.from = { ...this.air }; this.blend = now ? 1 : 0;
    if (now) this.air = { ...setup.weather[w] };
  }
  nextWeather(): WeatherId { this.setWeather(WEATHERS[(WEATHERS.indexOf(this.weather) + 1) % WEATHERS.length]); return this.weather; }
  /** Run forward to a part of the day; `now` jumps there. */
  setPhase(p: PhaseId, now = false): void {
    const { hour } = setup.phases[p];
    if (now) { this.hour = hour; this.rush = 0; return; }
    this.rush = (hour - this.hour + 24) % 24; this.pace = this.rush / setup.rushSeconds;
  }
  /** The part of the day that comes next. */
  nextPhase(): PhaseId {
    const at = (this.hour + this.rush) % 24, p = PHASES.find(q => setup.phases[q].hour > at + 0.05) ?? PHASES[0];
    this.setPhase(p); return p;
  }

  /** `flowing` false: finish what is changing, but let nothing begin by itself. */
  update(dt: number, flowing = true): void {
    if (this.rush > 0) { const by = Math.min(this.rush, this.pace * dt); this.rush -= by; this.hour += by; }
    else if (this.freeTime && flowing) this.hour += dt * 24 / (setup.dayMinutes * 60) * (sunAt(this.hour)[1] < -0.12 ? setup.nightSpeed : 1);
    this.hour %= 24;
    if (this.freeWeather && flowing && (this.held += dt) > setup.hold) { this.step = (this.step + 1) % setup.order.length; this.setWeather(setup.order[this.step] as WeatherId); }
    if (this.blend < 1) {
      this.blend = Math.min(1, this.blend + dt / setup.blend);
      const t = smooth(this.blend), to = setup.weather[this.weather];
      this.air = Object.fromEntries(AIR.map(k => [k, lerp(this.from[k], to[k], t)])) as unknown as Air;
    }
    this.flash = Math.max(0, this.flash - dt * 4.5);
    if (this.air.storm > 0.6 && (this.strike -= dt) < 0) {
      const power = 0.45 + this.random() * 0.55;
      this.flash = power; this.onLightning?.(0.4 + (1 - power) * 4, power);
      // Now and then a second flash right behind the first.
      this.strike = this.random() < 0.35 ? 0.16 : 3 + this.random() * 7;
    }
  }

  get state(): Sky {
    const { air, hour } = this, sunDir = sunAt(hour), up = sunDir[1], l = lightAt(up);
    // Under cloud the sky loses its colour, but not its brightness.
    const dull = (c: RGB): RGB => { const v = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15; return mix(c, [v * 0.97, v, v * 1.05], air.grey).map(x => x * (1 - 0.28 * air.gloom)) as RGB; };
    const { on, full } = setup.lamps, dark = smooth((on - up) / (on - full)), lamps = Math.max(dark, smooth((air.gloom - 0.3) / 0.6));
    // Low light would throw shadows without end.
    const lifted = up < -0.02 ? MOON : ((d: RGB): RGB => { const y = Math.max(d[1], 0.13), n = Math.hypot(d[0], y, d[2]); return [d[0] / n, y / n, d[2] / n]; })(sunDir);
    return {
      ...l, ...air, hour, sunDir, lightDir: lifted, high: dull(l.high), haze: dull(l.haze), low: dull(l.low), hemiSky: dull(l.hemiSky),
      power: l.power * air.shine, hemi: l.hemi * air.fill, env: l.env * lerp(1, air.fill, 0.7), stars: l.stars * clamp(1 - air.cover, 0, 1), lit: lamps, rooms: Math.max(dark, 0.3 * air.gloom), flash: this.flash,
    };
  }
}
/** 17:05 */
export const clockText = (hour: number): string => { const m = Math.floor(hour * 60 / 5) * 5; return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
