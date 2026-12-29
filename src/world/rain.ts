import { Color, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Float32BufferAttribute, Mesh, ShaderMaterial, Vector3 } from 'three';
import setup from '../config/sky.json';
import { mulberry32 } from '../core/rng';

const { drops, box, fall, width, length } = setup.rain;

/** Falling rain round the viewer: one draw call. The drops keep their place in the world, so driving on makes them slant. */
export class Rain {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly fallen = new Vector3();
  private readonly speed = new Vector3();
  private readonly size = new Vector3(...box as [number, number, number]);

  constructor() {
    const g = new InstancedBufferGeometry(), random = mulberry32(5), at = new Float32Array(drops * 4);
    for (let i = 0; i < at.length; i++) at[i] = random();
    g.setAttribute('position', new Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('drop', new InstancedBufferAttribute(at, 4)); g.instanceCount = 0;
    this.mesh = new Mesh(g, new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide,
      uniforms: { fallen: { value: this.fallen }, box: { value: this.size }, path: { value: new Vector3(0, -1, 0) }, tint: { value: new Color() }, near: { value: 1 }, wide: { value: width } },
      vertexShader: /* glsl */`
        attribute vec4 drop; uniform vec3 fallen, box, path; uniform float near, wide; varying float seen; varying float across;
        void main(){
          vec3 p = cameraPosition + mod(drop.xyz * box + fallen - cameraPosition, box) - box * 0.5;
          vec3 eye = p - cameraPosition; float far = length(eye);
          vec3 side = normalize(cross(path, eye) + vec3(1e-5));
          // Never thinner than a hair on the screen, but fainter instead.
          float w = max(wide, far * 0.0011);
          seen = smoothstep(near, near + 1.5, far) * (1.0 - smoothstep(box.x * 0.3, box.x * 0.5, far)) * (0.35 + 0.65 * drop.w) * wide / w; across = position.x;
          gl_Position = projectionMatrix * viewMatrix * vec4(p + side * position.x * w - path * position.y, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 tint; varying float seen; varying float across;
        void main(){ gl_FragColor = vec4(tint, seen * (1.0 - across * across) * 0.75);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.name = 'rain'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.matrixAutoUpdate = false;
  }

  /** `amount` 0 to 1; `wind` m/s; `vx`, `vz` how the viewer moves; `inside`: seen from within the car, which keeps the nearest drops out. */
  update(dt: number, amount: number, wind: number, vx: number, vz: number, inside: boolean, light: Color): void {
    const { uniforms } = this.mesh.material, n = Math.round(drops * amount);
    this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0;
    if (!n) return;
    this.speed.set(wind * 1.1, -fall, wind * 0.6);
    this.fallen.addScaledVector(this.speed, dt);
    for (const k of ['x', 'y', 'z'] as const) this.fallen[k] %= this.size[k];
    // The streak a passing drop leaves in the eye.
    (uniforms.path.value as Vector3).copy(this.speed).sub(new Vector3(vx, 0, vz)).multiplyScalar(length).clampLength(0.3, 1.5);
    uniforms.near.value = inside ? 2.6 : 1.8; (uniforms.tint.value as Color).copy(light);
  }
}
