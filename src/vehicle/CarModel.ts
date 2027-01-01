import { CanvasTexture, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshDepthMaterial, MeshStandardMaterial, type Object3D, PlaneGeometry } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { damp } from '../core/math';
import type { CarSpec } from './CarSpec';
import type { Pose } from './Vehicle';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
/** Puts the car a little further from the sun in the shadow map, more where the light only grazes it: its long flanks would throw stripes on themselves. */
const shade = new MeshDepthMaterial({ side: DoubleSide, polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 8 });

/** The visible car: body lean, steered and rolling wheels, brake lights. */
export class CarModel {
  readonly root = new Group();
  private readonly lean = new Group();
  private readonly wheels: { spin: Object3D; turn: Group; front: boolean }[] = [];
  private brakeLight?: MeshStandardMaterial;
  private glass?: MeshStandardMaterial;
  private headlight?: MeshStandardMaterial;
  /** Glow of the tail lights while not braking. */
  private tail = 0.15;
  /** Body on its springs: angle or height, and its speed. */
  private readonly pitch = { at: 0, speed: 0 };
  private readonly roll = { at: 0, speed: 0 };
  private readonly heave = { at: 0, speed: 0 };

  static async load(spec: CarSpec): Promise<CarModel> {
    const { scene } = await loader.loadAsync(import.meta.env.BASE_URL + spec.model);
    return new CarModel(scene);
  }

  private constructor(scene: Object3D) {
    this.root.rotation.order = 'YXZ';
    this.root.add(this.lean, contactShadow());
    const get = (name: string) => { const o = scene.getObjectByName(name); if (!o) throw new Error(`car model has no ${name}`); return o; };
    this.lean.add(get('Body'));
    for (const tag of ['FL', 'FR', 'RL', 'RR']) {
      const spin = get(`Wheel_${tag}`), turn = new Group();
      turn.position.copy(spin.position); turn.rotation.order = 'YXZ';
      const caliper = get(`Caliper_${tag}`);
      spin.position.set(0, 0, 0); caliper.position.set(0, 0, 0);
      turn.add(spin, caliper);
      this.root.add(turn);
      this.wheels.push({ spin, turn, front: tag[0] === 'F' });
    }
    this.root.traverse(o => {
      if (!(o instanceof Mesh) || !(o.material instanceof MeshStandardMaterial)) return;
      o.castShadow = o.material.name !== 'car_glass'; o.receiveShadow = true; o.customDepthMaterial = shade;
      if (o.material.name === 'car_taillight') { this.brakeLight = o.material; o.material.emissive.set('#ff1408'); }
      if (o.material.name === 'car_headlight') { this.headlight = o.material; o.material.emissive.set('#dfeaff'); o.material.emissiveIntensity = 0.8; }
      if (o.material.name === 'car_glass') { this.glass = o.material; o.material.transparent = true; o.material.depthWrite = false; }
    });
  }

  /** Smoked glass from outside, clear from the driver's seat. */
  setInside(inside: boolean): void { if (this.glass) this.glass.opacity = inside ? 0.06 : 0.62; }

  /** Lights on, 0 to 1. */
  lights(on: number): void { this.tail = 0.15 + on * 0.85; if (this.headlight) this.headlight.emissiveIntensity = 0.8 + on * 3.2; }

  /** A bump in the road, m/s. */
  bump(speed: number): void { this.heave.speed -= speed; }

  update(pose: Pose, accelForward: number, accelLeft: number, braking: boolean, dt: number): void {
    const { root, lean } = this;
    root.position.set(pose.x, pose.y, pose.z);
    root.rotation.set(-pose.pitch, pose.heading, 0);
    spring(this.pitch, -accelForward * 0.0034, 11, dt);
    spring(this.roll, accelLeft * 0.0052, 10, dt);
    spring(this.heave, 0, 14, dt);
    lean.rotation.set(this.pitch.at, 0, -this.roll.at); lean.position.y = this.heave.at;
    for (const w of this.wheels) { w.spin.rotation.x = pose.wheelTurn; if (w.front) w.turn.rotation.y = pose.steer; }
    if (this.brakeLight) this.brakeLight.emissiveIntensity = damp(this.brakeLight.emissiveIntensity, braking ? 2.6 : this.tail, 25, dt);
  }
}

/** Follow `goal` with a little overshoot, like a car body on dampers. */
function spring(state: { at: number; speed: number }, goal: number, stiffness: number, dt: number): void {
  for (let left = Math.min(dt, 0.1); left > 0; left -= 0.008) {
    const step = Math.min(left, 0.008);
    state.speed += ((goal - state.at) * stiffness * stiffness - state.speed * 2 * 0.42 * stiffness) * step;
    state.at += state.speed * step;
  }
}

/** Soft dark patch that keeps the car on the road where the sun's shadow does not reach. */
function contactShadow(): Mesh {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d')!;
  c.filter = 'blur(10px)'; c.fillStyle = '#000'; c.fillRect(30, 22, 68, 84);
  const mesh = new Mesh(new PlaneGeometry(3.4, 6.6), new MeshBasicMaterial({ map: new CanvasTexture(canvas), transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  mesh.rotation.x = -Math.PI / 2; mesh.position.y = 0.025; mesh.renderOrder = 1;
  return mesh;
}
