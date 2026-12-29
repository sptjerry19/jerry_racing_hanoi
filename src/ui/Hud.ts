import { type Level, streets, type Track } from '../track/Track';
import type { Command } from '../core/DriveInput';
import type { Vehicle } from '../vehicle/Vehicle';

const LEVELS: Record<Level, string> = { deck: 'Trên cao', ramp: 'Dốc dẫn', ground: 'Đường dưới' };

/** The small map: pixels per metre, and metres of road drawn each way from the car. */
const MAP = { scale: 0.055, reach: 4500 };

/** Speed, gear, level, 0-100 time and a small map. */
export class Hud {
  private readonly root = document.createElement('div');
  private readonly map: CanvasRenderingContext2D;
  /** Landmarks marked on the small map. */
  dots: { x: number; z: number }[] = [];
  private toastTimer = 0;
  private launch = 0;
  private launching = false;

  constructor(private readonly track: Track, command: (c: Command) => void) {
    this.root.id = 'hud';
    this.root.innerHTML = `
      <div class="info"><b data-street></b><span data-near></span><span class="small"><i data-car></i> · <i data-level></i> <i data-launch></i></span><span class="small" data-sky></span></div>
      <div class="cruise" data-cruise hidden>
        <p><b>Đang ngắm cảnh</b> <span data-sight></span></p>
        <div><button data-do="slower" aria-label="Chậm lại">− <kbd>S</kbd></button><output data-cruise-speed></output><button data-do="faster" aria-label="Nhanh hơn">+ <kbd>W</kbd></button>
        <button data-do="camera">Đổi góc quay <kbd>C</kbd></button><button data-do="cruise" class="main">Tôi cầm lái <kbd>P</kbd></button></div>
      </div>
      <div class="enter" data-enter>
        <p class="song" data-song hidden><button data-do="lastSong" aria-label="Bài trước">⏮</button><button data-do="music" data-play aria-label="Phát hoặc dừng nhạc">⏵</button><button data-do="nextSong" aria-label="Bài sau">⏭</button><span data-title></span></p>
        <button data-do="menu">Bảng chọn <kbd>Esc</kbd></button><button data-do="cruise" data-go>Đi ngắm cảnh <kbd>P</kbd></button>
      </div>
      <canvas class="map" width="180" height="360"></canvas>
      <div class="dial"><div class="rpm"><i data-rpm></i></div><span data-gear></span><strong data-speed>0</strong><small>km/h</small></div>
      <div class="toast" data-toast role="status"></div>`;
    document.body.append(this.root);
    this.map = this.root.querySelector('canvas')!.getContext('2d')!;
    for (const b of this.root.querySelectorAll<HTMLButtonElement>('[data-do]')) b.addEventListener('click', () => { b.blur(); command(b.dataset.do as Command); });
  }

  private el(name: string): HTMLElement { return this.root.querySelector(`[data-${name}]`)!; }
  setCar(name: string): void { this.el('car').textContent = name; }
  toast(text: string): void {
    const box = this.el('toast');
    box.textContent = text; box.classList.add('on');
    clearTimeout(this.toastTimer); this.toastTimer = window.setTimeout(() => box.classList.remove('on'), 1600);
  }
  /** Sightseeing bar: speed in km/h and the landmark coming up, or null when the player drives. */
  cruise(state: { kmh: number; sight: string } | null): void {
    this.el('cruise').hidden = !state; this.el('go').hidden = !!state;
    this.root.classList.toggle('sightseeing', !!state);
    if (!state) return;
    this.set('cruise-speed', `${state.kmh} km/h`); this.set('sight', state.sight);
  }
  /** While the menu is open only messages are left of the HUD. */
  set covered(on: boolean) { this.root.classList.toggle('covered', on); }
  /** Time of day and weather, "17:05 · Mưa". */
  sky(text: string): void { this.set('sky', text); }
  /** The song that plays, or null when there are none. */
  song(title: string | null, playing: boolean): void { this.el('song').hidden = title === null; this.set('title', title ?? ''); this.set('play', playing ? '⏸' : '⏵'); }
  private set(name: string, text: string): void { const e = this.el(name); if (e.textContent !== text) e.textContent = text; }
  resetLaunch(): void { this.launching = false; this.launch = 0; }

  update(car: Vehicle, dt: number): void {
    const kmh = car.speed * 3.6;
    if (kmh < 0.5) { this.launching = true; this.launch = 0; }
    else if (this.launching) {
      this.launch += dt;
      if (kmh >= 100) { this.launching = false; this.el('launch').textContent = `· 0–100: ${this.launch.toFixed(1).replace('.', ',')} s`; }
      else if (this.launch > 20) this.launching = false;
    }
    this.el('speed').textContent = String(Math.round(kmh));
    this.el('gear').textContent = car.forwardSpeed < -0.5 ? 'R' : kmh < 0.5 ? 'N' : String(car.gear);
    this.set('level', LEVELS[car.level]);
    this.set('street', streets.along.findLast(a => a.s <= car.s)?.name ?? streets.along[0].name);
    const corner = [...streets.crossings, ...streets.corners].reduce((a, b) => Math.abs(b.s - car.s) < Math.abs(a.s - car.s) ? b : a);
    this.set('near', Math.abs(corner.s - car.s) < 110 ? `Ngang ${corner.name}` : '');
    const share = car.rpm / car.spec.redline;
    this.el('rpm').style.transform = `scaleX(${share.toFixed(3)})`;
    this.el('rpm').classList.toggle('hot', share > 0.9);
    // The small map shows the part of the line round the car, north up: the whole of it would be too small to read.
    const c = this.map, { track } = this, { from, to } = track.route, X = (x: number) => 90 + (x - car.x) * MAP.scale, Z = (z: number) => 180 + (z - car.z) * MAP.scale;
    c.clearRect(0, 0, 180, 360); c.lineCap = 'round';
    for (const [width, colour] of [[11, 'rgba(10,14,18,.55)'], [5, '#e8edf0']] as const) {
      c.lineWidth = width; c.strokeStyle = colour; c.beginPath();
      for (let s = Math.max(from, car.s - MAP.reach), end = Math.min(to, car.s + MAP.reach); ; s = Math.min(end, s + 40)) { const f = track.route.frame(s); c.lineTo(X(f.x), Z(f.z)); if (s >= end) break; }
      c.stroke();
    }
    c.fillStyle = '#ffd23f'; c.strokeStyle = '#1b2329'; c.lineWidth = 2;
    for (const p of this.dots) { c.beginPath(); c.arc(X(p.x), Z(p.z), 5, 0, 7); c.fill(); c.stroke(); }
    c.save(); c.translate(X(car.x), Z(car.z)); c.rotate(Math.PI - car.heading);
    c.fillStyle = '#ff5a1f'; c.strokeStyle = '#fff'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, -12); c.lineTo(8, 9); c.lineTo(-8, 9); c.closePath(); c.fill(); c.stroke(); c.restore();
  }
}
