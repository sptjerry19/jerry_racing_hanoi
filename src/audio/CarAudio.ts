import { clamp } from '../core/math';

/** Overtones of the engine: few and falling fast, so it hums and never buzzes. */
const HUM = [1, 0.42, 0.16, 0.05];

/** Synthesised engine, tyres, wind, rain and thunder. No sound files. */
export class CarAudio {
  muted = false;
  /** Loudness 0 to 1 of the car, and of the weather. */
  engineLevel = 0.5; natureLevel = 0.6;
  private ctx?: BaseAudioContext;
  private master!: GainNode;
  private tones: OscillatorNode[] = [];
  private filter!: BiquadFilterNode;
  private engine!: GainNode;
  private skid!: GainNode;
  private wind!: GainNode;
  private rain!: GainNode;
  private noise!: AudioBuffer;
  private voice = 3;

  /** Call from a key press or click; browsers keep sound off until then. */
  unlock(): void {
    if (this.ctx) { if (this.ctx instanceof AudioContext && this.ctx.state !== 'running') void this.ctx.resume(); return; }
    try { this.build(new AudioContext()); } catch { this.ctx = undefined; }
  }
  /** Set the voices up on a context. Public for measuring the sound without a loudspeaker. */
  build(c: BaseAudioContext): void {
    this.ctx = c;
    this.master = c.createGain(); this.master.gain.value = 0; this.master.connect(c.destination);
    this.filter = c.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.Q.value = 0.4;
    this.engine = c.createGain(); this.engine.gain.value = 0;
    this.filter.connect(this.engine); this.engine.connect(this.master);
    const hum = c.createPeriodicWave(new Float32Array(HUM.length + 1), new Float32Array([0, ...HUM]));
    for (const level of [0.7, 0.45]) {
      const o = c.createOscillator(), g = c.createGain();
      o.setPeriodicWave(hum); g.gain.value = level; o.connect(g); g.connect(this.filter); o.start(); this.tones.push(o);
    }
    this.noise = c.createBuffer(1, c.sampleRate * 4, c.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.skid = this.band('bandpass', 900, 1.2); this.wind = this.band('lowpass', 260, 0.3); this.rain = this.band('lowpass', 1300, 0.2);
  }
  setVoice(firing: number): void { this.voice = firing; }

  /** `calm` turns the engine down, for sightseeing. `rain` 0 to 1. */
  update(rpm: number, throttle: number, slide: number, speed: number, calm = false, rain = 0): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, set = (p: AudioParam, v: number, k = 0.06) => p.setTargetAtTime(v, t, k);
    // Half the firing rate: a low, round note. The second voice lies a shade off the octave below and gives it width.
    const hz = rpm / 60 * this.voice / 2, { engineLevel: car, natureLevel: air } = this;
    set(this.tones[0].frequency, hz); set(this.tones[1].frequency, hz / 2 * 1.003);
    set(this.filter.frequency, 220 + rpm * 0.05 + throttle * 260, 0.12);
    set(this.engine.gain, (0.1 + throttle * 0.13 + rpm / 9000 * 0.05) * (calm ? 0.35 : 1) * car, 0.1);
    set(this.skid.gain, slide * 0.16 * car); set(this.wind.gain, clamp(speed / 90, 0, 1) ** 2 * 0.4 * air, 0.2); set(this.rain.gain, rain * 0.16 * air, 0.4);
    set(this.master.gain, this.muted ? 0 : 0.8);
  }
  /** An expansion joint under the wheels: a soft thud, felt more than heard. */
  thud(strength: number): void {
    if (!this.ctx || this.muted) return;
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
    o.frequency.setValueAtTime(78, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16 * strength * this.engineLevel, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.16);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.18);
  }
  /** A wall or a post, m/s. */
  hit(strength: number): void { this.burst(300 + strength * 60, clamp(strength / 14, 0.05, 0.9) * Math.sqrt(this.engineLevel), 0, 0.004, 0.35); }
  /** `delay` seconds after the flash; `power` 0 to 1. */
  thunder(delay: number, power: number): void { this.burst(110 + power * 170, (0.25 + power * 0.75) * 1.5 * this.natureLevel, delay, 0.05 + (1 - power) * 0.5, 2.6 + (1 - power) * 2); }

  private burst(hz: number, level: number, delay: number, rise: number, fade: number): void {
    if (!this.ctx || this.muted || level < 0.002) return;
    const c = this.ctx, source = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + delay;
    source.buffer = this.noise; source.loop = true; f.type = 'lowpass'; f.frequency.value = hz;
    g.gain.setValueAtTime(0.0008, t); g.gain.exponentialRampToValueAtTime(level, t + rise); g.gain.exponentialRampToValueAtTime(0.0008, t + rise + fade);
    source.connect(f); f.connect(g); g.connect(this.master); source.start(t, Math.random() * 3); source.stop(t + rise + fade + 0.05);
  }
  private band(type: BiquadFilterType, hz: number, q: number): GainNode {
    const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true; f.type = type; f.frequency.value = hz; f.Q.value = q; g.gain.value = 0;
    s.connect(f); f.connect(g); g.connect(this.master); s.start();
    return g;
  }
}
