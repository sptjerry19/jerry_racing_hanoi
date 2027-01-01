import { Box3, BufferAttribute, BufferGeometry, Color, type Material, Matrix3, Matrix4, Mesh, type MeshStandardMaterial, type Object3D, type Texture, Vector3 } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import setup from '../config/traffic.json';
import { backwards, NOT_PAINT, NOT_WHEEL, ordersOf, type Part, partOf, scaleFor, WHEEL } from './names';
import type { Answer, Surface, Wish } from './shrink.worker';
import type { Body } from './Traffic';

/** Numbers per corner: place 3, direction 3, colour 3, look 4 (roughness, metal, paint 1 or cloth 2, lamp 1 front or -1 back), hub 2 (axle height and place), picture 2. */
export const STRIDE = 17;
/** A model from the folder, ready to be drawn many times. */
export interface Model { file: string; body: Body; height: number; /** Per picture on it (null: none), the geometry for near, middle and far. */ parts: { map: Texture | null; levels: BufferGeometry[] }[] }

const ROOT = `${import.meta.env.BASE_URL}traffic/`;
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

/** Names of the models in public/traffic. */
export async function modelFiles(): Promise<string[]> {
  const answer = await fetch(`${ROOT}list.json`, { cache: 'no-store' });
  return answer.ok ? (await answer.json() as string[]).filter(f => /\.glb$/i.test(f)).sort() : [];
}

interface Bucket { map: Texture | null; data: number[]; index: number[] }

/**
 * Read one file and make it fit for the road: nose to +z, wheels on the ground, a believable size, few triangles.
 * `folder` is where it lies and `triangles` how many each distance may have; both default to those of the traffic.
 */
export async function loadModel(file: string, shrink: Shrinker, folder = ROOT, triangles?: number[]): Promise<Model> {
  const { scene } = await loader.loadAsync(folder + encodeURIComponent(file)), orders = ordersOf(file), meshes: Mesh[] = [];
  scene.updateMatrixWorld(true);
  scene.traverseVisible(o => { if (o instanceof Mesh && (o.geometry as BufferGeometry).getAttribute('position')) meshes.push(o); });
  if (!meshes.length) throw new Error('no meshes');
  const box = new Box3(); for (const m of meshes) box.expandByObject(m, true);
  const size = box.getSize(new Vector3()), quarter = orders.quarterTurns ?? (size.x > size.z * 1.15 ? 1 : 0), long = quarter % 2 ? size.x : size.z, k = scaleFor(long, size.y, orders), middle = box.getCenter(new Vector3());
  // Turning by minus 90 degrees brings +x to +z.
  const fit = new Matrix4().makeRotationY(-quarter * Math.PI / 2).multiply(new Matrix4().makeScale(k, k, k)).multiply(new Matrix4().makeTranslation(-middle.x, -box.min.y, -middle.z));
  if (orders.quarterTurns === null && backwards(lampsAt(meshes, fit, 'head'), lampsAt(meshes, fit, 'tail'), long * k)) fit.premultiply(new Matrix4().makeRotationY(Math.PI));
  const body: Body = { kind: 'car', length: long * k, width: (quarter % 2 ? size.z : size.x) * k };
  if (body.width < 1.15 && body.length < 2.9) body.kind = 'bike';

  const paint = orders.keepColour ? null : paintOf(meshes), buckets = new Map<Texture | null, Bucket>(), hubs = new Map<Object3D, [number, number]>();
  const v = new Vector3(), tint = new Color(), white = new Color(1, 1, 1);
  for (const mesh of meshes) {
    const g = mesh.geometry as BufferGeometry, at = g.getAttribute('position'), normal = g.getAttribute('normal') ?? (g.computeVertexNormals(), g.getAttribute('normal')), colours = g.getAttribute('color'), uv = g.getAttribute('uv');
    const world = new Matrix4().multiplyMatrices(fit, mesh.matrixWorld), turned = new Matrix3().getNormalMatrix(world), mirrored = world.determinant() < 0, [hy, hz] = hubOf(mesh, fit, hubs);
    const list = Array.isArray(mesh.material) ? mesh.material as Material[] : [mesh.material as Material], order = g.index, total = order ? order.count : at.count;
    for (const { start, count, materialIndex } of g.groups.length && list.length > 1 ? g.groups : [{ start: 0, count: total, materialIndex: 0 }]) {
      const m = list[materialIndex ?? 0] as MeshStandardMaterial; if (!m) continue;
      const map = m.map ?? null, said = partOf(m.name), part: Part = m === paint ? 'paint' : said === 'paint' ? 'plain' : said, bucket = buckets.get(map) ?? { map, data: [], index: [] }; buckets.set(map, bucket);
      const seen = new Map<number, number>(), glass = part === 'glass' || (m.transparent && m.opacity < 0.9), colour = m.color ?? white;
      const look = [glass ? 0.06 : m.roughness ?? 0.6, glass ? 0 : m.metalness ?? 0, part === 'paint' ? 1 : part === 'cloth' ? 2 : 0, part === 'head' ? 1 : part === 'tail' ? -1 : 0];
      const corner = (i: number): number => {
        let n = seen.get(i); if (n !== undefined) return n;
        n = bucket.data.length / STRIDE; seen.set(i, n);
        v.fromBufferAttribute(at, i).applyMatrix4(world); bucket.data.push(v.x, v.y, v.z);
        v.fromBufferAttribute(normal, i).applyMatrix3(turned).normalize(); bucket.data.push(v.x, v.y, v.z);
        tint.copy(glass ? DARK : part === 'paint' && !map ? white : colour); if (colours && !glass) { tint.r *= colours.getX(i); tint.g *= colours.getY(i); tint.b *= colours.getZ(i); }
        bucket.data.push(tint.r, tint.g, tint.b, ...look, hy, hz, uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
        return n;
      };
      for (let i = start; i + 2 < Math.min(start + count, total); i += 3) { const [a, b, c] = [0, 1, 2].map(j => corner(order ? order.getX(i + j) : i + j)); bucket.index.push(a, mirrored ? c : b, mirrored ? b : c); }
      m.dispose();
    }
    g.dispose();
  }
  const sum = [...buckets.values()].reduce((n, b) => n + b.index.length / 3, 0), parts: Model['parts'] = [];
  for (const { map, data, index } of buckets.values()) {
    if (!index.length) continue;
    const share = index.length / 3 / sum, levels = await shrink.run({ data: new Float32Array(data), stride: STRIDE, index: new Uint32Array(index) }, (triangles ?? setup.triangles[body.kind]).map(n => Math.max(24, Math.round(n * share))));
    parts.push({ map, levels: levels.map(geometry) });
  }
  return { file, body, height: size.y * k, parts };
}
const DARK = new Color(0.012, 0.014, 0.018);

/** Middle of all lamps of one kind along the car, or null. */
function lampsAt(meshes: Mesh[], fit: Matrix4, kind: Part): number | null {
  const at = meshes.filter(m => !Array.isArray(m.material) && partOf((m.material as Material).name) === kind).map(m => new Box3().setFromObject(m, true).applyMatrix4(fit).getCenter(new Vector3()).z);
  return at.length ? at.reduce((a, b) => a + b, 0) / at.length : null;
}
/** The material of the bodywork: the one named so, or the plain one that covers most. */
function paintOf(meshes: Mesh[]): Material | null {
  const area = new Map<Material, number>(), a = new Vector3(), b = new Vector3(), c = new Vector3();
  for (const mesh of meshes) {
    const g = mesh.geometry as BufferGeometry, at = g.getAttribute('position'), order = g.index, total = order ? order.count : at.count, list = Array.isArray(mesh.material) ? mesh.material as Material[] : [mesh.material as Material];
    for (const { start, count, materialIndex } of g.groups.length && list.length > 1 ? g.groups : [{ start: 0, count: total, materialIndex: 0 }]) {
      const m = list[materialIndex ?? 0]; if (!m) continue;
      let sum = 0;
      for (let i = start; i + 2 < Math.min(start + count, total); i += 3) { const [p, q, r] = [a, b, c].map((v, j) => v.fromBufferAttribute(at, order ? order.getX(i + j) : i + j).applyMatrix4(mesh.matrixWorld)); sum += q.sub(p).cross(r.sub(p)).length() / 2; }
      area.set(m, (area.get(m) ?? 0) + sum);
    }
  }
  const all = [...area].sort((p, q) => q[1] - p[1]), named = all.find(([m]) => partOf(m.name) === 'paint');
  return (named ?? all.find(([m]) => { const s = m as MeshStandardMaterial; return partOf(m.name) === 'plain' && !NOT_PAINT.test(m.name) && !s.map && !m.transparent && (s.color?.r ?? 0) + (s.color?.g ?? 0) + (s.color?.b ?? 0) > 0.06; }))?.[0] ?? null;
}
/** Axle of the wheel a mesh belongs to, as height and place along the car; zeros when it is none. */
function hubOf(mesh: Object3D, fit: Matrix4, known: Map<Object3D, [number, number]>): [number, number] {
  let o: Object3D | null = mesh;
  while (o && !(WHEEL.test(o.name) && !NOT_WHEEL.test(o.name))) o = o.parent;
  if (!o) return [0, 0];
  let hub = known.get(o);
  if (!hub) {
    const box = new Box3().setFromObject(o, true).applyMatrix4(fit), size = box.getSize(new Vector3()), middle = box.getCenter(new Vector3());
    // All wheels in one piece, or something flat, cannot turn.
    hub = size.y > 0.3 && size.y < 1.3 && Math.abs(size.y / size.z - 1) < 0.2 ? [middle.y, middle.z] : [0, 0]; known.set(o, hub);
  }
  return hub;
}
function geometry({ data, stride, index }: Surface): BufferGeometry {
  const g = new BufferGeometry(), n = data.length / stride; let from = 0;
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['look', 4], ['hub', 2], ['uv', 2]] as const) {
    const out = new Float32Array(n * size); for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) out[i * size + k] = data[i * stride + from + k];
    g.setAttribute(name, new BufferAttribute(out, size)); from += size;
  }
  g.setIndex(new BufferAttribute(n < 65536 ? new Uint16Array(index) : index, 1));
  return g;
}

/** Simplifies surfaces beside the game, so that no frame waits for it. */
export class Shrinker {
  private readonly worker = new Worker(new URL('./shrink.worker.ts', import.meta.url), { type: 'module' });
  private readonly waiting = new Map<number, { done: (l: Surface[]) => void; fail: (e: Error) => void }>();
  private next = 0;
  constructor() {
    this.worker.onmessage = ({ data }: MessageEvent<Answer>) => { this.waiting.get(data.id)?.done(data.levels); this.waiting.delete(data.id); };
    this.worker.onerror = e => { for (const w of this.waiting.values()) w.fail(new Error(e.message)); this.waiting.clear(); };
  }
  run(surface: Surface, triangles: number[]): Promise<Surface[]> {
    const id = this.next++;
    return new Promise((done, fail) => { this.waiting.set(id, { done, fail }); this.worker.postMessage({ id, surface, triangles } satisfies Wish, [surface.data.buffer, surface.index.buffer]); });
  }
  close(): void { this.worker.terminate(); }
}
