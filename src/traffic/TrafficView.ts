import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, type PerspectiveCamera, PlaneGeometry, Points, Quaternion, ShaderMaterial, Euler, type Texture, Vector3,
} from 'three';
import setup from '../config/traffic.json';
import type { Model } from './models';
import type { Mover, Placed, Traffic } from './Traffic';

/** Most of one model drawn at one distance. */
const MOST = 160, LIGHTS = 900;
const palette = (list: string[]) => list.map(c => new Color(c));
const COLOURS = palette(setup.colours), BIKES = palette(setup.bikes), CLOTHES = palette(setup.clothes);
const glow = { lit: { value: 0 } };

interface Level { mesh: InstancedMesh; paint: InstancedBufferAttribute; cloth: InstancedBufferAttribute; state: InstancedBufferAttribute }
interface Drawn { levels: Level[][]; count: number[]; model: Model }

/** Draws the traffic: every model once per distance for all its cars, with lights, brake lights and turning wheels. */
export class TrafficView {
  readonly root = new Group();
  private readonly drawn: Drawn[];
  private readonly shadows: InstancedMesh;
  private readonly beams: InstancedMesh;
  private readonly lamps: Points<BufferGeometry, ShaderMaterial>;

  constructor(models: Model[]) {
    this.root.name = 'traffic';
    this.drawn = models.map(model => ({
      model, count: [0, 0, 0],
      levels: [0, 1, 2].map(k => model.parts.map(({ map, levels }) => {
        const g = new InstancedBufferGeometry(); g.index = levels[k].index; for (const name of Object.keys(levels[k].attributes)) g.setAttribute(name, levels[k].getAttribute(name));
        const add = (name: string) => { const a = new InstancedBufferAttribute(new Float32Array(MOST * 3), 3); a.setUsage(DynamicDrawUsage); g.setAttribute(name, a); return a; };
        const paint = add('paint'), cloth = add('cloth'), state = add('state'), mesh = new InstancedMesh(g, surface(map), MOST);
        mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = k === 0; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.instanceMatrix.setUsage(DynamicDrawUsage);
        this.root.add(mesh);
        return { mesh, paint, cloth, state };
      })),
    }));
    const flat = (map: Texture, look: object, order: number, name: string) => {
      const g = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m = new InstancedMesh(g, new MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, ...look }), MOST * 2);
      m.count = 0; m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = order; m.name = name; m.instanceMatrix.setUsage(DynamicDrawUsage); this.root.add(m); return m;
    };
    this.shadows = flat(patch('shadow'), { opacity: 0.55 }, 1, 'traffic-shadows'); this.beams = flat(patch('beam'), { color: '#ffe9c4', blending: AdditiveBlending }, 2, 'traffic-beams');
    const g = new BufferGeometry();
    for (const [name, size] of [['position', 3], ['tint', 3]] as const) { const a = new BufferAttribute(new Float32Array(LIGHTS * size), size); a.setUsage(DynamicDrawUsage); g.setAttribute(name, a); }
    this.lamps = new Points(g, halo()); this.lamps.frustumCulled = false; this.lamps.matrixAutoUpdate = false; this.lamps.renderOrder = 3; this.root.add(this.lamps);
  }

  /** Put every car within `reach` metres where it was `ago` seconds before now. `scale`: pixels that a metre fills at one metre from the camera. */
  update(traffic: Traffic, camera: PerspectiveCamera, s: number, reach: number, ago: number, lit: number, haze: number, scale: number): void {
    const e = camera.matrixWorld.elements, eye = { x: e[12], z: e[14], s }, fx = -e[8], fz = -e[10], flat = Math.hypot(fx, fz) || 1, edge = Math.cos(Math.min(1.5, Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect) + 0.12));
    const { near, middle, bike, shadow } = setup.reach, { position, tint } = this.lamps.geometry.attributes, spots = position.array as Float32Array, tints = tint.array as Float32Array, uniforms = this.lamps.material.uniforms;
    let dark = 0, beams = 0, points = 0;
    for (const d of this.drawn) d.count.fill(0);
    glow.lit.value = lit; uniforms.power.value = lit; uniforms.haze.value = haze; uniforms.scale.value = scale;
    traffic.near(eye, reach, m => {
      traffic.place(m, ago, at);
      const dx = at.x - eye.x, dz = at.z - eye.z, far = Math.hypot(dx, dz), small = m.body.kind === 'bike', ahead = (dx * fx + dz * fz) / flat;
      // Kept behind the camera only where their shadows may be seen.
      if (far > reach || (small && far > reach * bike) || (far > shadow && ahead < edge * far) || (ahead < -12 && far > 16)) return;
      const d = this.drawn[m.model], k = far < near * (small ? 0.8 : 1) ? 0 : far < middle * (small ? 0.7 : 1) ? 1 : 2, i = d.count[k];
      if (i >= MOST) return;
      d.count[k]++;
      turn.setFromEuler(euler.set(-at.pitch, at.heading, small && m.stunned === null ? m.slip * 0.09 : 0, 'YXZ')); matrix.compose(place.set(at.x, at.y, at.z), turn, one);
      const braking = m.accel < -0.9 || (m.v < 0.3 && m.stunned === null) ? 1 : 0;
      for (const { mesh, paint, cloth, state } of d.levels[k]) {
        matrix.toArray(mesh.instanceMatrix.array, i * 16);
        (small ? pick(BIKES, m.tint[0]) : pick(COLOURS, m.tint[0])).toArray(paint.array as Float32Array, i * 3); pick(CLOTHES, m.tint[1]).toArray(cloth.array as Float32Array, i * 3);
        state.setXYZ(i, m.roll - m.v * ago, braking, 0);
      }
      const { length, width } = m.body, sin = Math.sin(at.heading), cos = Math.cos(at.heading);
      if (far < 130 && dark < MOST * 2) this.shadows.setMatrixAt(dark++, matrix.compose(place.set(at.x, at.y + 0.03, at.z), turn, size.set(width * 1.75, 1, length * 1.3)));
      if (lit < 0.02) return;
      if (far < 260 && ahead > -20 && beams < MOST * 2) this.beams.setMatrixAt(beams++, matrix.compose(place.set(at.x + sin * (length / 2 + 6.2), at.y + 0.035 + Math.sin(at.pitch) * (length / 2 + 6.2), at.z + cos * (length / 2 + 6.2)), turn, size.set(small ? 3.4 : 6.5, 1, 12.5)));
      // White lamps on what comes, red ones on what goes.
      const coming = sin * dx + cos * dz < 0, end = coming ? length / 2 + 0.04 : -length / 2 - 0.04, up = d.model.height * (small ? 0.5 : length > 6 ? 0.28 : 0.46);
      for (const side of small ? [0] : [0.36, -0.36]) {
        if (points >= LIGHTS) return;
        const o = points++ * 3, c = coming ? WHITE : braking ? BRAKE : RED;
        spots[o] = at.x + sin * end + cos * side * width; spots[o + 1] = at.y + up + Math.sin(at.pitch) * end; spots[o + 2] = at.z + cos * end - sin * side * width; tints[o] = c[0]; tints[o + 1] = c[1]; tints[o + 2] = c[2];
      }
    });
    for (const d of this.drawn) d.levels.forEach((parts, k) => { for (const { mesh, paint, cloth, state } of parts) { const n = mesh.count = d.count[k]; mesh.visible = n > 0; if (n) for (const a of [mesh.instanceMatrix, paint, cloth, state]) upload(a, n); } });
    for (const [mesh, n] of [[this.shadows, dark], [this.beams, beams]] as const) { mesh.count = n; mesh.visible = n > 0; if (n) upload(mesh.instanceMatrix, n); }
    (this.beams.material as MeshBasicMaterial).color.set('#ffe9c4').multiplyScalar(lit * 0.42);
    this.lamps.visible = points > 0; this.lamps.geometry.setDrawRange(0, points); if (points) { upload(position as BufferAttribute, points); upload(tint as BufferAttribute, points); }
  }
  /** Show one of everything, so that all shaders can be prepared before the cars come. */
  rehearse(): void { for (const d of this.drawn) for (const l of d.levels) for (const { mesh } of l) { mesh.count = 1; mesh.visible = true; } for (const m of [this.shadows, this.beams]) { m.count = 1; m.visible = true; } this.lamps.visible = true; }
}
const at = {} as Placed, place = new Vector3(), size = new Vector3(), one = new Vector3(1, 1, 1), turn = new Quaternion(), euler = new Euler(), matrix = new Matrix4();
const WHITE = [1, 0.93, 0.8], RED = [0.6, 0.03, 0.02], BRAKE = [1.3, 0.07, 0.04];
const pick = (list: Color[], t: number): Color => list[Math.min(list.length - 1, Math.floor(t * list.length))];
/** Send only what is used to the graphics card. */
function upload(a: BufferAttribute, n: number): void { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
export type { Mover };

/** One material for paint, glass, tyres and lamps: what a corner is, stands in its attributes. */
function surface(map: Texture | null): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ map, vertexColors: true, side: 2 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, glow);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 look; attribute vec2 hub; attribute vec3 paint, cloth, state; varying vec4 vLook; varying float vBrake;
vec2 rolled(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif (hub.x > 0.0) objectNormal.yz = rolled(objectNormal.yz, state.x / hub.x);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nif (hub.x > 0.0) transformed.yz = rolled(transformed.yz - hub, state.x / hub.x) + hub;\nvLook = look; vBrake = state.y;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= look.z > 1.5 ? cloth : look.z > 0.5 ? paint : vec3(1.0);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float lit; varying vec4 vLook; varying float vBrake;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vLook.x, 0.05, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vLook.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vLook.w > 0.5 ? vec3(0.9, 0.95, 1.0) * (0.25 + lit * 3.0) : vLook.w < -0.5 ? vec3(1.0, 0.05, 0.02) * (0.12 + lit * 0.9 + vBrake * 2.2) : vec3(0.0);');
  };
  m.customProgramCacheKey = () => 'traffic';
  return m;
}
function halo(): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { power: { value: 0 }, haze: { value: 0 }, scale: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec3 tint; uniform float scale, haze; varying vec3 colour;
      void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); float far = -p.z; colour = tint * exp(-far * mix(0.0014, 0.009, haze));
        gl_Position = projectionMatrix * p; gl_PointSize = clamp(scale * mix(1.1, 2.4, haze) / far, 2.0, 160.0); }`,
    fragmentShader: /* glsl */`
      uniform float power; varying vec3 colour;
      void main(){ float r = length(gl_PointCoord - 0.5) * 2.0, a = pow(max(0.0, 1.0 - r), 3.0) * 0.5 + exp(-r * r * 30.0);
        gl_FragColor = vec4(colour * a * power, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
/** Soft pictures laid on the road: the dark under a car, and what its lamps throw ahead. */
function patch(kind: 'shadow' | 'beam'): CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
  const c = canvas.getContext('2d')!;
  if (kind === 'shadow') { c.filter = 'blur(5px)'; c.fillRect(14, 9, 36, 46); } else {
    // The near end is the upper one.
    const image = c.createImageData(64, 64);
    for (let i = 0; i < 4096; i++) { const x = (i % 64 + 0.5) / 32 - 1, y = ((i >> 6) + 0.5) / 64, wide = 0.45 + y * 0.5, v = Math.max(0, 1 - (x / wide) ** 2) ** 1.5 * Math.min(1, y * 6) * (1 - y) ** 1.5 * 255; image.data.set([v, v, v, 255], i * 4); }
    c.putImageData(image, 0, 0);
  }
  return new CanvasTexture(canvas);
}
