import { describe, expect, it } from 'vitest';
import setup from '../src/config/sky.json';
import { clockText, PHASES, SkyClock, sunAt, type Sky, WEATHERS } from '../src/world/sky-state';

const run = (sky: SkyClock, seconds: number, each: (t: number) => void = () => {}, dt = 0.05) => { for (let t = 0; t < seconds; t += dt) { sky.update(dt); each(t); } };
const bright = (s: Sky) => s.power + s.hemi;

describe('the clock', () => {
  it('goes round a day and a night in a few minutes', () => {
    const sky = new SkyClock(); let day = 0, night = 0, turns = 0, last = sky.hour;
    run(sky, 600, () => { if (sky.hour < last) turns++; last = sky.hour; if (sky.state.stars > 0 || sky.state.sunDir[1] < 0) night++; else day++; });
    expect(turns).toBeGreaterThanOrEqual(1); expect(day).toBeGreaterThan(night); expect(night / (day + night)).toBeGreaterThan(0.25);
  });
  it('runs forward to each part of the day within some seconds, and never backward', () => {
    const sky = new SkyClock(); sky.freeTime = false;
    for (const p of [...PHASES, ...PHASES]) { const from = sky.hour; let way = 0, last = from; sky.setPhase(p); run(sky, setup.rushSeconds + 0.2, () => { way += (sky.hour - last + 24) % 24; last = sky.hour; }); expect(sky.hour).toBeCloseTo(setup.phases[p].hour, 3); expect(way).toBeLessThan(24); }
  });
  it('stays where it was put', () => { const sky = new SkyClock(); sky.freeTime = false; sky.setPhase('night', true); run(sky, 120); expect(sky.hour).toBe(setup.phases.night.hour); });
  it('is written as people read it', () => { expect(clockText(17.09)).toBe('17:05'); expect(clockText(0)).toBe('00:00'); expect(clockText(23.999)).toBe('23:55'); });
  it('has the sun up at noon and down at night', () => { expect(sunAt(12)[1]).toBeGreaterThan(0.8); expect(sunAt(0)[1]).toBeLessThan(-0.8); expect(sunAt(7)[0]).toBeGreaterThan(0); expect(sunAt(17)[0]).toBeLessThan(0); });
});

describe('the weather', () => {
  it('shows every kind by itself within some minutes', () => {
    const sky = new SkyClock(), seen = new Set<string>(); run(sky, (setup.hold + 1) * setup.order.length, () => seen.add(sky.weather));
    expect([...seen].sort()).toEqual([...WEATHERS].sort());
  });
  it('changes softly, whenever it is told to', () => {
    const sky = new SkyClock(); sky.freeTime = false; let last = sky.state, worst = 0, t = 0;
    run(sky, 40, () => { t += 0.05; if (t > 3) { t = 0; sky.nextWeather(); } const now = sky.state; for (const k of ['cover', 'rain', 'wet', 'grey', 'power', 'hemi', 'exposure'] as const) worst = Math.max(worst, Math.abs(now[k] - last[k])); last = now; });
    expect(worst).toBeLessThan(0.06);
  });
  it('reaches rain within the time of the change and keeps what was picked', () => {
    const sky = new SkyClock(); sky.freeWeather = false; sky.setWeather('rain'); run(sky, setup.blend + 0.1); expect(sky.state.rain).toBeCloseTo(setup.weather.rain.rain, 5);
    run(sky, setup.hold * 3); expect(sky.weather).toBe('rain');
  });
  it('strikes lightning in a storm only', () => {
    const struck = (w: 'storm' | 'rain') => { const sky = new SkyClock(); sky.freeWeather = false; sky.setWeather(w, true); let n = 0; sky.onLightning = (delay, power) => { n++; expect(delay).toBeGreaterThan(0); expect(power).toBeLessThanOrEqual(1); }; run(sky, 60); return n; };
    expect(struck('storm')).toBeGreaterThan(4); expect(struck('rain')).toBe(0);
  });
});

describe('the light', () => {
  const at = (hour: number, weather: typeof WEATHERS[number] = 'clear') => { const sky = new SkyClock(); sky.hour = hour; sky.setWeather(weather, true); return sky.state; };
  it('is finite and never black at any hour in any weather', () => {
    for (const w of WEATHERS) for (let h = 0; h < 24; h += 0.25) { const s = at(h, w); for (const v of Object.values(s).flat()) if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true); expect(bright(s)).toBeGreaterThan(0.3); expect(Math.hypot(...s.lightDir)).toBeCloseTo(1, 1); expect(s.lightDir[1]).toBeGreaterThan(0.1); }
  });
  it('turns the lamps on at night and in bad weather, and off in the sun', () => { expect(at(12).lit).toBe(0); expect(at(21).lit).toBe(1); expect(at(12, 'storm').lit).toBeGreaterThan(0.8); expect(at(21).rooms).toBe(1); expect(at(12).rooms).toBe(0); });
  it('throws no shadows at the moment the sun gives way to the moon', () => { let worst = 0; for (let h = 0; h < 24; h += 0.01) { const a = at(h), b = at(h + 0.01); if (Math.hypot(...a.lightDir.map((v, i) => v - b.lightDir[i])) > 0.3) worst = Math.max(worst, a.power, b.power); } expect(worst).toBeLessThan(0.15); });
});
