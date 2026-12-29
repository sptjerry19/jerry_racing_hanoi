import { AdditiveBlending, BoxGeometry, BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PointLight, Points, ShaderMaterial, type Scene, Vector3 } from 'three';
import junctions from '../config/junctions.json';
import setup from '../config/sky.json';
import type { Track } from '../track/Track';

/** A street lamp's head: world position, and the road below it. */
interface Head { x: number; y: number; z: number; s: number; d: number; road: number; high: boolean }
/** Sodium lamps below, as along most of the ring road; whiter ones on the elevated road. */
const LOW = new Color('#ffbd80'), HIGH = new Color('#ffd9a0');
/** Half the length and width of the light a lamp throws on the road, metres. */
const LONG = 17, WIDE = 7.5;

/** Where the lamps of the main road stand, between the stations `lo` and `hi`. */
export function deckLampStations(track: Track, lo: number, hi: number): number[] {
  const { from, spacing } = junctions.deckLamps, { route } = track, out: number[] = [];
  const start = from % spacing;
  for (let s = start + Math.ceil((Math.max(lo, route.from) - start) / spacing) * spacing; s < Math.min(hi, route.to - 20); s += spacing) out.push(s);
  return out;
}

/** Heads of the lamps drawn by road-furniture.ts, between the stations `lo` and `hi`. */
export function lampHeads(track: Track, lo: number, hi: number): Head[] {
  const { data, route } = track, { height } = junctions.deckLamps, heads: Head[] = [];
  const add = (s: number, d: number, road: number, up: number, high: boolean) => { const p = route.toWorld(s, d); heads.push({ x: p.x, z: p.z, y: up, s, d, road, high }); };
  for (const s of deckLampStations(track, lo, hi)) for (const d of [-2.6, 2.6]) add(s, d, track.deckY(s), track.deckY(s) + data.deck.barrier - 0.1 + height, true);
  for (const p of data.poles) if (p.kind === 'lamp' && p.s >= lo && p.s < hi) add(p.s, p.side * (data.pole.offset - 2.4), 0, junctions.roadLamps.height, false);
  return heads;
}

/** The lamps of one piece of the road. */
export interface LampPiece { group: Group; heads: Head[] }

/** Street lamps after dark: glowing heads, halos, pools of light on the road, and two real lights that travel with the car. */
export class Lamps {
  private readonly pieces = new Set<LampPiece>();
  private readonly glow: ShaderMaterial;
  private readonly pools: MeshBasicMaterial;
  private readonly bulbs = new MeshBasicMaterial({ color: '#fff', fog: true });
  private readonly bulb = new BoxGeometry(0.62, 0.05, 0.24);
  private readonly lights = [0, 1].map(() => new PointLight('#ffd0a0', 0, 60, 2));
  private on = 0;

  constructor(scene: Scene) {
    scene.add(...this.lights);
    this.glow = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { power: { value: 0 }, haze: { value: 0 }, scale: { value: 1 } },
      vertexShader: /* glsl */`
        attribute vec3 color; uniform float scale, haze; varying vec3 tint; varying float near;
        void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); float far = -p.z; tint = color; near = exp(-far * mix(0.0012, 0.009, haze));
          gl_Position = projectionMatrix * p; gl_PointSize = clamp(scale * mix(2.6, 6.5, haze) / far, 2.0, 420.0); }`,
      fragmentShader: /* glsl */`
        uniform float power, haze; varying vec3 tint; varying float near;
        void main(){ float r = length(gl_PointCoord - 0.5) * 2.0, a = pow(max(0.0, 1.0 - r), 3.0) * mix(0.55, 0.3, haze) + exp(-r * r * 60.0) * 0.9;
          gl_FragColor = vec4(tint * a * power * near, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.pools = new MeshBasicMaterial({ map: spot(), vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  }

  /** Makes the lamps between `lo` and `hi`; `add` puts them to work. */
  piece(track: Track, lo: number, hi: number): LampPiece {
    const heads = lampHeads(track, lo, hi), group = new Group(), n = heads.length;
    if (!n) return { group, heads };
    const m = new Matrix4(), bulbs = new InstancedMesh(this.bulb, this.bulbs, n), at: number[] = [], tint: number[] = [];
    heads.forEach((h, i) => {
      const { heading } = track.route.toWorld(h.s, h.d), colour = h.high ? HIGH : LOW;
      bulbs.setMatrixAt(i, m.makeRotationY(heading).setPosition(h.x, h.y - 0.1, h.z)); bulbs.setColorAt(i, colour);
      at.push(h.x, h.y - 0.15, h.z); tint.push(colour.r, colour.g, colour.b);
    });
    const cloud = new BufferGeometry();
    cloud.setAttribute('position', new Float32BufferAttribute(at, 3)); cloud.setAttribute('color', new Float32BufferAttribute(tint, 3));
    const halos = new Points(cloud, this.glow), pools = new Mesh(this.floor(track, heads), this.pools);
    for (const [name, o] of [['lamp-bulbs', bulbs], ['lamp-halos', halos], ['lamp-pools', pools]] as const) { o.name = name; group.add(o); }
    halos.renderOrder = 3; pools.renderOrder = 2;
    return { group, heads };
  }
  add(piece: LampPiece): void { piece.group.visible = this.on > 0.01; this.pieces.add(piece); }
  remove(piece: LampPiece): void { this.pieces.delete(piece); }

  /** The light on the road, following its bends and slopes. */
  private floor(track: Track, heads: Head[]): BufferGeometry {
    const position: number[] = [], uv: number[] = [], colour: number[] = [], STEPS = 5, g = new BufferGeometry();
    for (const h of heads) {
      if (track.data.openings.some(o => h.s > o.s0 - 4 && h.s < o.s1 + 4) && !h.high) continue;
      const tint = h.high ? HIGH : LOW, side = Math.sign(h.d);
      // Kept clear of the wall in the middle and the edge of the road.
      const middle = h.high ? side * track.data.deck.medianHalf + side * (WIDE + 0.2) * 0.75 : h.d - side * 2, half = h.high ? WIDE * 0.75 : WIDE;
      const corner = (i: number, r: number) => {
        const s = h.s + (i / STEPS * 2 - 1) * LONG, d = middle + r * half, p = track.route.toWorld(s, d);
        position.push(p.x, (h.high ? track.deckY(s) : 0) + 0.03, p.z); uv.push(i / STEPS, (r + 1) / 2); colour.push(tint.r, tint.g, tint.b);
      };
      for (let i = 0; i < STEPS; i++) for (const [a, r] of [[0, -1], [1, 1], [0, 1], [0, -1], [1, -1], [1, 1]]) corner(i + a, r);
    }
    for (const [name, data, size] of [['position', position, 3], ['uv', uv, 2], ['color', colour, 3]] as const) g.setAttribute(name, new Float32BufferAttribute(data, size));
    return g;
  }

  /** `on` 0 to 1; `haze` 0 to 1 how much rain or fog spreads the light; the car lights up under the lamps it passes. */
  update(on: number, haze: number, wet: number, car: { x: number; y: number; z: number; s: number }, high: number): void {
    this.on = on;
    for (const p of this.pieces) p.group.visible = on > 0.01;
    this.glow.uniforms.power.value = on; this.glow.uniforms.haze.value = haze; this.glow.uniforms.scale.value = high;
    this.bulbs.color.setScalar(on * 1.6);
    this.pools.color.setScalar(on * 0.3 * setup.lamps.pool * (1 - wet * 0.35));
    const near: Head[] = [];
    if (on > 0.01) for (const p of this.pieces) for (const h of p.heads) if (Math.abs(h.s - car.s) < 50 && Math.abs(h.road - car.y) < 3 && Math.hypot(h.x - car.x, h.z - car.z) < 46) near.push(h);
    near.sort((a, b) => away(a, car) - away(b, car));
    this.lights.forEach((l, i) => {
      const h = near[i];
      if (!h) { l.intensity = 0; return; }
      l.position.set(h.x, h.y - 0.4, h.z); l.color.copy(h.high ? HIGH : LOW);
      l.intensity = on * setup.lamps.point * Math.max(0, 1 - away(h, car) / 46) ** 1.2;
    });
  }
}
const away = (h: Head, car: { x: number; z: number }): number => Math.hypot(h.x - car.x, h.z - car.z);

/** Soft round spot. */
function spot(): CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d')!, image = c.createImageData(128, 128), v = new Vector3();
  for (let i = 0; i < 128 * 128; i++) {
    v.set((i % 128 + 0.5) / 64 - 1, ((i >> 7) + 0.5) / 64 - 1, 0);
    const a = Math.max(0, 1 - v.length()), light = 255 * a * a * (3 - 2 * a);
    image.data.set([light, light, light, 255], i * 4);
  }
  c.putImageData(image, 0, 0);
  return new CanvasTexture(canvas);
}
