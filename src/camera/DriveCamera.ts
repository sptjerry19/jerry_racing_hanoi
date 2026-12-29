import { PerspectiveCamera, Vector3 } from 'three';
import { clamp, damp, lerp, wrapAngle } from '../core/math';
import view from '../config/view.json';
import type { Track } from '../track/Track';
import type { Pose } from '../vehicle/Vehicle';
import type { Solids } from '../world/tilesSolid';

export const VIEWS = ['chase', 'far', 'hood', 'driver'] as const;
export type View = typeof VIEWS[number];
export const VIEW_NAMES: Record<View | 'film', string> = { chase: 'Sau xe', far: 'Xa', hood: 'Nắp capô', driver: 'Ghế lái', film: 'Điện ảnh' };
/** What the camera has to know besides the car's pose. */
export interface Scene { speed: number; slip: number; accelForward: number; back: boolean; /** A landmark to show. */ sight: { x: number; z: number; h: number } | null }

/** Position and target of a film shot in car axes: forward, left, up. `t` runs from 0 to 1. */
interface Shot { seconds: number; fov: number; eye: (t: number) => [number, number, number]; look: (t: number) => [number, number, number] }
const turn = (angle: number, r: number, up: number): [number, number, number] => [Math.cos(angle) * r, Math.sin(angle) * r, up];
const SHOTS: (Shot | 'sight')[] = [
  { seconds: 14, fov: 58, eye: t => turn(Math.PI + lerp(-0.45, 0.45, t), 9.5, 3.4), look: () => [7, 0, 1.6] },
  'sight',
  { seconds: 12, fov: 52, eye: t => [lerp(-30, -20, t), 0, lerp(13, 9, t)], look: () => [26, 0, 4] },
  { seconds: 12, fov: 50, eye: t => turn(lerp(2.5, 0.7, t), 6.2, lerp(1.1, 1.9, t)), look: () => [0, 0, 0.75] },
  'sight',
  { seconds: 10, fov: 55, eye: t => [lerp(10, 7, t), 1.6, 1.3], look: () => [0, 0, 1] },
  { seconds: 12, fov: 60, eye: t => turn(Math.PI - lerp(0.9, 0.2, t), 13, 5.5), look: () => [14, 0, 4] },
];

/** Moves a camera point near a car out of the elevated road, the houses and the landmarks. */
export function keepOut(p: Vector3, car: { x: number; y: number; z: number; s: number }, track: Track, solids: Solids): void {
  const { deck, ground } = track.data, { route } = track, edge = ground.halfWidth + 0.5, { clear } = view.camera;
  let at = route.project(p.x, p.z, car.s);
  // The car's own station tells its level: on the slope at the Mai Dich end the deck ahead is higher than the car.
  const high = car.y > track.deckY(car.s) * 0.6;
  if (!high && Math.abs(at.d) > edge) { const w = route.toWorld(at.s, Math.sign(at.d) * edge); p.x = w.x; p.z = w.z; at.d = Math.sign(at.d) * edge; }
  if (Math.abs(at.d) > edge) {
    const from = new Vector3(car.x, car.y + 1.2, car.z), free = solids.free(from, p, clear, (x, z) => Math.abs(route.project(x, z, car.s).d) <= edge);
    if (free < 1) { p.lerpVectors(from, p, free); at = route.project(p.x, p.z, car.s); }
  }
  // Under the deck, or over it where it is too low to get under.
  const under = track.deckY(at.s) - deck.thickness - 0.6;
  if (!high && Math.abs(at.d) < deck.halfWidth + 1.5) p.y = under > 0.35 ? Math.min(p.y, under) : Math.max(p.y, track.deckY(at.s) + deck.barrier);
  // Seen from a ramp, the deck beside it is a wall: rise over its edge, a little before reaching it.
  if (high && at.s > route.from && at.s < route.to) p.y = Math.max(p.y, track.deckY(at.s) + 0.5 - Math.max(0, Math.abs(at.d) - deck.halfWidth) * 1.6);
  p.y = Math.max(p.y, track.surface(at.s, at.d, high ? p.y : 0, 0.8).y + 0.35);
}

export class DriveCamera {
  readonly camera = new PerspectiveCamera(60, 1, 0.3, 6000);
  view: View = 'chase';
  /** Film mode: cuts between shots by itself. */
  film = false;
  /** Before the drive: circles slowly round the car, which stands right of the middle to leave room for the menu. */
  parked = false;
  /** The mouse turned the camera and it has not swung back yet. */
  get free(): boolean { return this.idle < this.patience; }
  private heading = 0;
  private height = 0;
  private shake = 0;
  private lag = 0;
  private yaw = 0;
  private lift = 0;
  private zoom = 1;
  private idle = Infinity;
  private shot = 0;
  private clock = 0;
  private nudge = 0;
  private round = 2.5;
  private readonly target = new Vector3();
  private readonly swing = { yaw: 0, lift: 0 };

  private get patience(): number { return this.film ? view.camera.filmBack : view.camera.back; }
  next(): View | 'film' {
    if (this.film && this.free) { this.idle = Infinity; return 'film'; }
    if (this.film) { this.shot = (this.shot + 1) % SHOTS.length; this.clock = 0; return 'film'; }
    this.yaw = this.lift = 0;
    return this.view = VIEWS[(VIEWS.indexOf(this.view) + 1) % VIEWS.length];
  }
  /** Jump behind the car, after a reset. */
  snap(pose: Pose): void { this.heading = pose.heading; this.height = pose.y; this.lag = this.shake = this.yaw = this.lift = this.clock = 0; this.idle = Infinity; }
  bump(amount: number): void { this.shake = Math.min(1, this.shake + amount); }
  /** Turn round the car (or the head, from inside), in radians. */
  drag(yaw: number, lift: number): void {
    // A mouse that is only brushed does not break off a film shot.
    if (this.film && !this.free) { this.nudge += Math.abs(yaw) + Math.abs(lift); if (this.nudge < view.camera.filmNudge) return; this.yaw = this.lift = 0; }
    this.nudge = 0;
    const inside = !this.film && (this.view === 'hood' || this.view === 'driver');
    this.yaw = inside ? clamp(this.yaw + yaw, -2.4, 2.4) : wrapAngle(this.yaw + yaw);
    this.lift = clamp(this.lift + lift, inside ? -0.6 : -0.22, inside ? 0.6 : 1.15);
    this.idle = 0;
  }
  /** Mouse wheel: below 1 comes closer. */
  scale(by: number): void { this.zoom = clamp(this.zoom * by, 0.6, 2.4); if (this.film) this.idle = Math.min(this.idle, 0); }

  /** `keepOut` moves a point that would lie inside the elevated road or a house. */
  update(pose: Pose, scene: Scene, dt: number, keepOut: (p: Vector3) => void): void {
    const { camera } = this, { speed } = scene;
    this.idle += dt; this.nudge = Math.max(0, this.nudge - dt * 0.1);
    // Follow where the car goes, not only where it points: a slide becomes visible.
    const want = pose.heading + clamp(scene.slip, -0.6, 0.6) * 0.45;
    this.heading += wrapAngle(want - this.heading) * (1 - Math.exp(-4.5 * dt));
    this.height = damp(this.height, pose.y, 14, dt);
    this.lag = damp(this.lag, clamp(scene.accelForward * 0.045, -0.5, 0.6), 4, dt);
    this.shake = damp(this.shake, 0, 7, dt);
    if (!this.free && (speed > 2 || this.film)) { this.yaw = damp(this.yaw, 0, 2.5, dt); this.lift = damp(this.lift, 0, 2.5, dt); }
    // The hand is not steady, the picture is.
    this.swing.yaw += wrapAngle(this.yaw - this.swing.yaw) * (1 - Math.exp(-16 * dt));
    this.swing.lift = damp(this.swing.lift, this.lift, 16, dt);
    if (this.parked) { this.turntable(pose, dt, keepOut); return; }
    if (this.film && !this.free) { this.filmShot(pose, scene, dt, keepOut); return; }
    const inside = !this.film && (this.view === 'hood' || this.view === 'driver'), { yaw, lift } = this.swing;
    const heading = (inside ? pose.heading : this.heading) + yaw + (scene.back ? Math.PI : 0), sin = Math.sin(heading), cos = Math.cos(heading);
    const jitter = () => (Math.random() - 0.5) * (this.shake * 0.25 + (speed > 40 ? (speed - 40) * 0.0002 : 0));
    let fov: number;
    if (inside) {
      const driver = this.view === 'driver', f = driver ? -0.36 : 0.35, l = driver ? 0.36 : 0, h = driver ? 1.06 : 1.22;
      const ch = Math.cos(pose.heading), sh = Math.sin(pose.heading), y = pose.y + h + Math.sin(pose.pitch) * f;
      camera.position.set(pose.x + sh * f + ch * l + jitter() * 0.3, y + jitter() * 0.3, pose.z + ch * f - sh * l);
      this.target.set(camera.position.x + sin * 20, y - 0.6 + Math.sin(pose.pitch) * 20 * Math.cos(yaw + (scene.back ? Math.PI : 0)) - Math.tan(lift) * 20, camera.position.z + cos * 20);
      fov = 66;
    } else {
      const far = this.view === 'far' || this.film, distance = ((far ? 9 : 6) + this.lag + speed * 0.008) * this.zoom, rise = Math.atan((far ? 2.4 : 1.5) / (far ? 9 : 6)) + lift;
      const out = Math.cos(rise) * distance, lead = 3.5 * Math.cos(yaw) * Math.max(0, 1 - Math.abs(lift));
      camera.position.set(pose.x - sin * out + jitter(), Math.max(pose.y + 0.45, this.height + 0.6 + Math.sin(rise) * distance * 1.05 - Math.sin(pose.pitch) * out * 0.8 * Math.cos(yaw)) + jitter(), pose.z - cos * out);
      keepOut(camera.position);
      this.target.set(pose.x + sin * lead, this.height + 0.95, pose.z + cos * lead);
      fov = 56;
    }
    this.lens(fov + clamp(speed / 90, 0, 1) * 18, inside ? 0.08 : 0.3, dt);
    camera.lookAt(this.target);
  }

  private turntable(pose: Pose, dt: number, keepOut: (p: Vector3) => void): void {
    const { camera, target } = this;
    this.round += dt * 0.09;
    const a = pose.heading + this.round, r = 6.9;
    camera.position.set(pose.x + Math.sin(a) * r, pose.y + 1.7 + Math.sin(this.round * 0.7) * 0.5, pose.z + Math.cos(a) * r);
    keepOut(camera.position);
    // Look past the car on its left as seen from here.
    const dx = pose.x - camera.position.x, dz = pose.z - camera.position.z, away = Math.hypot(dx, dz) || 1, aside = clamp((camera.aspect - 1) * 1.7, 0, 1.6);
    target.set(pose.x + dz / away * aside, pose.y + 0.95, pose.z - dx / away * aside);
    this.lens(50, 0.3, 10); camera.lookAt(target);
  }

  private filmShot(pose: Pose, { sight, speed }: Scene, dt: number, keepOut: (p: Vector3) => void): void {
    this.clock += dt;
    let shot = SHOTS[this.shot];
    const seconds = shot === 'sight' ? 13 : shot.seconds;
    if (this.clock > seconds || (shot === 'sight' && !sight)) { this.shot = (this.shot + 1) % SHOTS.length; this.clock = 0; shot = SHOTS[this.shot]; if (shot === 'sight' && !sight) { this.shot = (this.shot + 1) % SHOTS.length; shot = SHOTS[this.shot]; } }
    const { camera, target } = this, h = this.heading, sin = Math.sin(h), cos = Math.cos(h);
    const place = (v: Vector3, [f, l, up]: [number, number, number]) => v.set(pose.x + sin * f + cos * l, this.height + up, pose.z + cos * f - sin * l);
    if (shot === 'sight') {
      // Stand on the far side of the car and look past it at the landmark.
      const { x, z, h: tall } = sight!, dx = x - pose.x, dz = z - pose.z, away = Math.hypot(dx, dz), ux = dx / away, uz = dz / away;
      const smoothSide = 1 - Math.exp(-1.5 * dt), eye = new Vector3(pose.x - ux * 9, this.height + 1.7, pose.z - uz * 9);
      const look = new Vector3(pose.x + ux * 30, this.height + clamp(tall / away, 0, 1) * 30 * 0.42 + 1, pose.z + uz * 30);
      if (this.clock <= dt) { this.side.copy(eye).sub(place(new Vector3(), [0, 0, 0])); this.gaze.copy(look).sub(place(new Vector3(), [0, 0, 0])); }
      const base = place(new Vector3(), [0, 0, 0]);
      this.side.lerp(eye.sub(base), smoothSide); this.gaze.lerp(look.sub(base), smoothSide);
      camera.position.copy(base).add(this.side); target.copy(base).add(this.gaze);
      keepOut(camera.position);
      this.lens(64, 0.3, this.clock <= dt ? 10 : dt);
    } else {
      const t = clamp(this.clock / shot.seconds, 0, 1);
      place(camera.position, shot.eye(t)); keepOut(camera.position); place(target, shot.look(t));
      this.lens(shot.fov + clamp(speed / 90, 0, 1) * 8, 0.3, this.clock <= dt ? 10 : dt);
    }
    camera.lookAt(target);
  }
  private readonly side = new Vector3();
  private readonly gaze = new Vector3();

  private lens(fov: number, near: number, dt: number): void {
    const { camera } = this;
    if (Math.abs(fov - camera.fov) < 0.02 && near === camera.near) return;
    camera.fov = damp(camera.fov, fov, 5, dt); camera.near = near; camera.updateProjectionMatrix();
  }
}
