import handling from '../config/handling.json';
import { approach, clamp, damp, lerp, smooth } from '../core/math';
import type { Level, Track } from '../track/Track';
import type { CarSpec } from './CarSpec';

export interface Controls { throttle: number; brake: number; /** -1 right to 1 left. */ steer: number; handbrake: boolean }
export const idleControls = (): Controls => ({ throttle: 0, brake: 0, steer: 0, handbrake: false });

/** What the picture, the sound and the HUD need; copied each step so rendering can interpolate. */
export interface Pose { x: number; y: number; z: number; heading: number; pitch: number; wheelTurn: number; steer: number }

/**
 * Car on a multi-level road: bicycle model with load transfer and saturating tyres,
 * automatic gearbox, and the road height of the level it is on.
 * Forward is (sin heading, cos heading) in (x, z); positive steer and yaw turn left.
 */
export class Vehicle {
  x = 0; y = 0; z = 0; heading = 0; pitch = 0;
  vx = 0; vz = 0; vy = 0; yaw = 0;
  steer = 0; gear = 1; rpm = 900; wheelTurn = 0;
  grounded = true;
  level: Level = 'ground';
  s = 0; d = 0;
  /** Forward and leftward acceleration, smoothed; used for load transfer and body lean. */
  accelForward = 0; accelLeft = 0;
  /** 0 to 1: how hard the tyres slide. */
  slide = 0;
  braking = false;
  /** Speed lost in the last wall hit (m/s), cleared by the reader. */
  impact = 0;
  private shift = 0;
  /** Side force each axle can still give, over what it gives at rest: less when unloaded or busy pushing the car. Smoothed. */
  private sideFront = 1; private sideRear = 1;

  constructor(readonly spec: CarSpec, readonly track: Track) {}

  /** Signed speed along the car, m/s. */
  get forwardSpeed(): number { return this.vx * Math.sin(this.heading) + this.vz * Math.cos(this.heading); }
  get speed(): number { return Math.hypot(this.vx, this.vz); }
  get wheelbase(): number { return this.spec.frontAxle + this.spec.rearAxle; }
  /** The model's middle lies between the axles; the simulation's lies at the centre of mass. */
  pose(): Pose {
    const back = (this.spec.frontAxle - this.spec.rearAxle) / 2;
    return {
      x: this.x + Math.sin(this.heading) * back, y: this.y, z: this.z + Math.cos(this.heading) * back,
      heading: this.heading, pitch: this.pitch, wheelTurn: this.wheelTurn, steer: this.steer,
    };
  }

  /** Put the car at rest at a station. `dir` 1 faces increasing s. */
  place(s: number, d: number, dir: number, y: number): void {
    const at = this.track.route.toWorld(s, d);
    this.x = at.x; this.z = at.z; this.heading = at.heading + (dir < 0 ? Math.PI : 0);
    this.vx = this.vz = this.vy = this.yaw = this.steer = this.accelForward = this.accelLeft = this.slide = this.impact = this.shift = 0; this.sideFront = this.sideRear = 1;
    this.s = s; this.d = d; this.gear = 1; this.grounded = true;
    const surface = this.track.surface(s, d, y, handling.stepUp);
    this.y = surface.y; this.level = surface.level; this.pitch = 0;
  }

  /** Take over the place and the motion of another car: a swap on the move. */
  adopt(from: Vehicle): void {
    const { x, y, z, heading, pitch, vx, vz, vy, yaw, wheelTurn, grounded, level, s, d } = from, { spec } = this;
    Object.assign(this, { x, y, z, heading, pitch, vx, vz, vy, yaw, wheelTurn, grounded, level, s, d });
    // Same middle of the body, though the centre of mass lies elsewhere.
    const shift = (from.spec.frontAxle - from.spec.rearAxle - spec.frontAxle + spec.rearAxle) / 2;
    this.x += Math.sin(heading) * shift; this.z += Math.cos(heading) * shift;
    this.steer = clamp(from.steer, -this.steerLimit(), this.steerLimit());
    this.gear = 1;
    while (this.gear < spec.gears.length && this.rpmIn(this.gear, this.speed) > spec.redline * 0.97) this.gear++;
    this.rpm = clamp(this.rpmIn(this.gear, this.speed), spec.idle, spec.redline);
  }

  /**
   * Back onto the nearest lane, facing the way traffic runs there: of the main road (`main`) or of the ground road,
   * by default the one the car belongs to. Where there is no ground road it is the main road.
   */
  recover(main = this.track.onMain(this.s, this.d, this.y)): void {
    const { track } = this, { deck, ground, turnaround } = track.data, { from, to } = track.route;
    const side = this.d >= 0 ? 1 : -1;
    let s = clamp(this.s, from + turnaround.radius, to - turnaround.radius);
    const road = main ? null : track.roadAt(s), up = !road;
    // Clear of the walls at the ends of the ground road.
    if (road) s = clamp(s, road[0] + END, road[1] - END);
    this.place(s, side * (up ? deck.laneOffsets[1] : ground.laneOffsets[1]), side, up ? track.deckY(s) : 0);
  }

  /**
   * How much more the tyres hold sideways at this speed than real ones would. With real grip the nose comes round ever more
   * slowly the faster the car goes; this lets it turn at speed much as it does in town. Braking and pulling stay as they are.
   */
  private hold(speed: number): number {
    const { fastGrip, fastFrom, fastTo } = handling;
    return lerp(1, fastGrip, smooth((Math.abs(speed) - fastFrom) / (fastTo - fastFrom)));
  }
  /** Steering angle that holds a bend (1/m, positive left) at this speed: geometry plus what the tyres slip. */
  steerFor(bend: number, speed: number): number {
    const { spec } = this, shape = handling.tireShape, share = bend * speed * speed / handling.gravity / this.hold(speed);
    const slip = (grip: number, stiff: number, side: number) => Math.tan(Math.asin(clamp(share / (grip * side), -0.9, 0.9)) / shape) / stiff;
    return Math.atan(this.wheelbase * bend) + slip(spec.gripFront, spec.stiffFront, this.sideFront) - slip(spec.gripRear, spec.stiffRear, this.sideRear);
  }
  /** Steering angle at full input. Drivers use less of the tyres the faster they go, and so does a held key. */
  steerLimit(): number {
    const v = Math.abs(this.forwardSpeed), { sideLow, sideHigh, sideFrom, sideTo } = handling;
    const side = lerp(sideLow, sideHigh, smooth((v - sideFrom) / (sideTo - sideFrom))) * handling.gravity * this.hold(v);
    return Math.min(handling.maxSteer, this.steerFor(side / Math.max(1, v * v), v));
  }

  step(dt: number, input: Controls): void {
    const { spec } = this, g = handling.gravity, m = spec.mass, a = spec.frontAxle, b = spec.rearAxle, L = a + b;
    const sin = Math.sin(this.heading), cos = Math.cos(this.heading);
    const u = this.vx * sin + this.vz * cos;          // forward
    const w = this.vx * cos - this.vz * sin;          // left
    const speed = Math.abs(u);

    const wanted = clamp(input.steer, -1, 1) * (input.handbrake ? Math.max(this.steerLimit(), 0.3) : this.steerLimit());
    this.steer = approach(this.steer, wanted, (Math.abs(wanted) < Math.abs(this.steer) ? handling.steerReturn : handling.steerRate) * handling.maxSteer * dt);
    this.updateGear(dt, speed);

    let forceForward = 0, forceLeft = 0, moment = 0;
    this.braking = false;
    if (this.grounded) {
      const lift = spec.downforce * u * u;
      const transfer = m * this.accelForward * spec.cgHeight / L;
      const loadFront = Math.max(0.1 * m * g, m * g * b / L + lift * 0.45 - transfer);
      const loadRear = Math.max(0.1 * m * g, m * g * a / L + lift * 0.55 + transfer);
      const maxFront = spec.gripFront * loadFront, maxRear = spec.gripRear * loadRear;

      let driveFront = 0, driveRear = 0, brakeFront = 0, brakeRear = 0;
      const reversing = input.brake > 0 && input.throttle <= 0 && u < 0.6;
      if (reversing) {
        driveRear = -input.brake * handling.reverseForce * clamp((handling.reverseMax + u) / 2, 0, 1);
      } else {
        const drive = input.throttle * this.engineForce(speed);
        if (u < -0.5 && drive > 0) { brakeFront = input.throttle * maxFront * 0.7; brakeRear = input.throttle * maxRear * 0.5; }
        else {
          driveFront = Math.min(drive * spec.frontDrive, maxFront * handling.tractionLimit);
          driveRear = Math.min(drive * (1 - spec.frontDrive), maxRear * handling.tractionLimit);
        }
        if (input.brake > 0) {
          this.braking = true;
          brakeFront += input.brake * maxFront * handling.brakeGrip;
          brakeRear += input.brake * maxRear * handling.brakeGrip * (1 - handling.brakeFront) / 0.42;
          brakeRear = Math.min(brakeRear, maxRear * handling.brakeGrip);
        } else if (input.throttle <= 0) brakeRear += handling.engineBrake * m * clamp(speed / 8, 0, 1);
      }
      if (input.handbrake) brakeRear = Math.max(brakeRear, maxRear * 0.6);
      // A brake never pushes the car the other way within a step.
      const stopping = brakeFront + brakeRear, most = m * speed / dt;
      if (stopping > most) { brakeFront *= most / stopping; brakeRear *= most / stopping; }
      const way = Math.sign(u);
      const alongFront = clamp(driveFront - way * brakeFront, -maxFront, maxFront), alongRear = clamp(driveRear - way * brakeRear, -maxRear, maxRear);

      const hold = this.hold(u), roll = Math.max(speed, 3), turn = this.steer * (u < 0 ? -1 : 1);
      const slipFront = Math.atan2(w + a * this.yaw, roll) - turn, slipRear = Math.atan2(w - b * this.yaw, roll);
      const spare = (max: number, along: number) => Math.sqrt(Math.max(0.05, 1 - (along / max) ** 2));
      this.sideFront = damp(this.sideFront, loadFront / (m * g * b / L) * spare(maxFront, alongFront), 10, dt);
      this.sideRear = damp(this.sideRear, loadRear / (m * g * a / L) * spare(maxRear, alongRear), 10, dt);
      const sideways = (slip: number, stiff: number, max: number, along: number) =>
        -hold * max * spare(max, along) * Math.sin(handling.tireShape * Math.atan(stiff * slip));
      const leftFront = sideways(slipFront, spec.stiffFront, maxFront, alongFront);
      const leftRear = sideways(slipRear, spec.stiffRear, maxRear * (input.handbrake ? handling.handbrakeGrip : 1), input.handbrake ? 0 : alongRear);

      const cs = Math.cos(this.steer), sn = Math.sin(this.steer);
      forceForward = alongFront * cs - leftFront * sn + alongRear
        - 0.6 * spec.dragArea * u * speed - way * Math.min(handling.rollingResistance * m * g, most)
        + m * g * Math.sin(-this.pitch);
      forceLeft = leftFront * cs + alongFront * sn + leftRear;
      moment = a * (leftFront * cs + alongFront * sn) - b * leftRear;

      // Stability control: hold the yaw rate near what the steering asks for.
      if (!input.handbrake && speed > 6) {
        const ask = clamp(u * Math.tan(this.steer) / (L * (1 + 0.0012 * u * u)), -hold * spec.gripFront * g / speed, hold * spec.gripFront * g / speed);
        const error = this.yaw - ask, excess = Math.sign(error) * Math.max(0, Math.abs(error) - handling.stabilityFree);
        moment -= handling.stabilityGain * excess * spec.inertia;
      }
      const slipping = Math.max(Math.abs(slipRear), Math.abs(slipFront) - 0.04) - 0.1;
      this.slide = damp(this.slide, speed > 4 ? clamp(slipping * 6 + (input.handbrake ? 0.5 : 0), 0, 1) : 0, 12, dt);
    } else this.slide = damp(this.slide, 0, 12, dt);

    this.accelForward = damp(this.accelForward, forceForward / m, 10, dt);
    this.accelLeft = damp(this.accelLeft, forceLeft / m, 10, dt);
    this.vx += (forceForward * sin + forceLeft * cos) / m * dt;
    this.vz += (forceForward * cos - forceLeft * sin) / m * dt;
    this.yaw += moment / spec.inertia * dt;

    // Tyre slip angles are meaningless near standstill: follow the wheels instead.
    const slow = this.grounded ? 1 - clamp((speed - 1.5) / 3.5, 0, 1) : 0;
    if (slow > 0) {
      const f = this.vx * sin + this.vz * cos, l = this.vx * cos - this.vz * sin;
      const yaw = f * Math.tan(this.steer) / L, k = slow * (1 - Math.exp(-14 * dt));
      this.yaw = lerp(this.yaw, yaw, k);
      const l2 = lerp(l, b * yaw, k);
      this.vx = f * sin + l2 * cos; this.vz = f * cos - l2 * sin;
      if (input.throttle <= 0 && input.brake <= 0 && Math.abs(f) < 0.15) { this.vx = this.vz = this.yaw = 0; }
    }

    this.heading += this.yaw * dt;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.wheelTurn += u / spec.wheelRadius * dt;
    this.collide();
    this.follow(dt);
  }

  private engineForce(speed: number): number {
    if (this.shift > 0) return 0;
    const { spec } = this, ratio = spec.gears[this.gear - 1] * spec.final;
    const rpm = Math.max(speed / spec.wheelRadius * ratio * 60 / (2 * Math.PI), handling.launchRpm);
    if (rpm > spec.redline * 1.02) return 0;
    const torque = Math.min(spec.peakTorque, spec.peakPower / (rpm * 2 * Math.PI / 60));
    return torque * ratio * 0.9 / spec.wheelRadius;
  }

  private rpmIn(gear: number, speed: number): number { return speed / this.spec.wheelRadius * this.spec.gears[gear - 1] * this.spec.final * 60 / (2 * Math.PI); }
  private updateGear(dt: number, speed: number): void {
    const { spec } = this;
    this.shift = Math.max(0, this.shift - dt);
    if (this.shift === 0) {
      if (this.gear < spec.gears.length && this.rpmIn(this.gear, speed) > spec.redline * 0.97) { this.gear++; this.shift = handling.shiftTime; }
      else if (this.gear > 1 && this.rpmIn(this.gear - 1, speed) < spec.redline * 0.72) { this.gear--; this.shift = handling.shiftTime / 2; }
    }
    this.rpm = damp(this.rpm, clamp(this.rpmIn(this.gear, speed), spec.idle, spec.redline), 18, dt);
  }

  /** Follow the road height under both axles, or fall. */
  private follow(dt: number): void {
    const { track, spec } = this;
    const here = track.route.project(this.x, this.z, this.s);
    this.s = here.s; this.d = here.d;
    const under = (forward: number) => {
      const p = track.route.project(this.x + Math.sin(this.heading) * forward, this.z + Math.cos(this.heading) * forward, this.s);
      return track.surface(p.s, p.d, this.y + Math.sin(this.pitch) * forward, handling.stepUp).y;
    };
    const front = under(spec.frontAxle), rear = under(-spec.rearAxle);
    const road = rear + (front - rear) * spec.rearAxle / this.wheelbase;
    const falling = this.y + this.vy * dt - handling.gravity * dt * dt;
    if (falling > road + 0.03) {
      this.grounded = false;
      this.vy -= handling.gravity * dt;
      this.y += this.vy * dt;
    } else {
      this.vy = this.grounded ? (road - this.y) / dt : 0;
      // A car that rolls over a crest leaves the road only when gravity cannot hold it there.
      this.vy = clamp(this.vy, -12, 12);
      this.y = road; this.grounded = true;
      this.pitch = damp(this.pitch, Math.atan2(front - rear, this.wheelbase), 25, dt);
    }
    this.level = track.surface(this.s, this.d, this.y, handling.stepUp).level;
  }

  /** Push the car out of walls and posts, with an impulse at the point of contact. */
  private collide(): void {
    const { track, spec } = this, sin = Math.sin(this.heading), cos = Math.cos(this.heading);
    const shift = (spec.frontAxle - spec.rearAxle) / 2;
    const centre = track.route.project(this.x, this.z, this.s);
    let deepest = 0, px = 0, pz = 0;
    for (const f of [spec.halfLength, 0, -spec.halfLength]) for (const l of [spec.halfWidth, -spec.halfWidth]) {
      const rx = sin * (f + shift) + cos * l, rz = cos * (f + shift) - sin * l;
      const corner = track.route.project(this.x + rx, this.z + rz, centre.s);
      const hit = track.wallContact(corner, centre, this.y);
      if (!hit) continue;
      this.strike(rx, rz, hit.nx, hit.nz);
      if (hit.depth > deepest) { deepest = hit.depth; px = hit.nx; pz = hit.nz; }
    }
    for (const post of track.postsAt(centre.s)) {
      if (this.y + 0.4 < post.y0 || this.y + 0.4 > post.y1) continue;
      const dx = post.x - this.x, dz = post.z - this.z;
      if (Math.abs(dx) > 5 || Math.abs(dz) > 5) continue;
      const f = dx * sin + dz * cos - shift, l = dx * cos - dz * sin;
      const nf = clamp(f, -spec.halfLength, spec.halfLength), nl = clamp(l, -spec.halfWidth, spec.halfWidth);
      let of = nf - f, ol = nl - l, gap = Math.hypot(of, ol);
      if (gap >= post.radius) continue;
      if (gap < 1e-6) { of = -Math.sign(f); ol = 0; gap = 1; }
      of /= gap; ol /= gap;
      const nx = sin * of + cos * ol, nz = cos * of - sin * ol;
      this.strike(sin * (nf + shift) + cos * nl, cos * (nf + shift) - sin * nl, nx, nz);
      const depth = post.radius - gap;
      if (depth > deepest) { deepest = depth; px = nx; pz = nz; }
    }
    if (deepest > 0) {
      const push = Math.min(deepest, handling.wallPushPerStep + this.speed * handling.step);
      this.x += px * push; this.z += pz * push;
    }
  }

  /** Blow at a point of the body from something that may move and give way; `n` points at the car. Returns the impulse the car got. */
  strike(rx: number, rz: number, nx: number, nz: number, other = WALL): { x: number; z: number } | null {
    const { mass, inertia } = this.spec;
    // Velocity of the contact point; yaw is about +y, so it adds (yaw * rz, -yaw * rx).
    const cx = this.vx + this.yaw * rz - other.vx, cz = this.vz - this.yaw * rx - other.vz;
    const into = cx * nx + cz * nz;
    if (into >= 0) return null;
    const arm = rz * nx - rx * nz;
    const j = -(1 + other.bounce) * into / (1 / mass + 1 / other.mass + arm * arm / inertia);
    const tx = -nz, tz = nx, along = cx * tx + cz * tz, armT = rz * tx - rx * tz;
    const jt = clamp(-along / (1 / mass + 1 / other.mass + armT * armT / inertia), -handling.wallFriction * j, handling.wallFriction * j);
    const ix = nx * j + tx * jt, iz = nz * j + tz * jt;
    this.vx += ix / mass; this.vz += iz / mass;
    this.yaw += (rz * ix - rx * iz) / inertia;
    this.impact = Math.max(this.impact, -into / (1 + mass / other.mass));
    return { x: ix, z: iz };
  }
}
/** Metres that a car put back on the ground road keeps from where it ends. */
const END = 6;
/** What cannot be moved. */
const WALL = { vx: 0, vz: 0, mass: Infinity, bounce: handling.wallBounce };
