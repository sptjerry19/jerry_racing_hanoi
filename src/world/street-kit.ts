import {
  BufferGeometry, Color, Float32BufferAttribute, Group, InstancedMesh, LOD, type Material, Matrix4, Mesh, MeshStandardMaterial, Object3D, Quaternion, Vector3,
} from 'three';

const UP = new Vector3(0, 1, 0);
type P3 = [x: number, y: number, z: number];

/** Coloured triangles for street objects: +z is the front, y up, metres. Cheap to copy, so a whole street becomes one mesh. */
export class Shape {
  private position: number[] = [];
  private normal: number[] = [];
  private uv: number[] = [];
  private colour: number[] = [];
  private paint = new Color(1, 1, 1);
  get empty(): boolean { return !this.position.length; }

  tint(colour: string): this { this.paint.set(colour); return this; }
  /** One corner; three make a triangle. */
  corner(x: number, y: number, z: number, nx: number, ny: number, nz: number, u = 0, v = 0): void {
    this.position.push(x, y, z); this.normal.push(nx, ny, nz); this.uv.push(u, v); this.colour.push(this.paint.r, this.paint.g, this.paint.b);
  }
  /** Flat face through a, b, c, d, seen from the side where they run anticlockwise. `box`: place on the texture. */
  face(a: P3, b: P3, c: P3, d: P3, box: [number, number, number, number] = [0, 0, 0, 0]): this {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    const n: P3 = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], size = Math.hypot(...n) || 1, [u0, v0, u1, v1] = box;
    const at = ([x, y, z]: P3, u: number, v: number) => this.corner(x, y, z, n[0] / size, n[1] / size, n[2] / size, u, v);
    at(a, u0, v0); at(b, u1, v0); at(c, u1, v1); at(a, u0, v0); at(c, u1, v1); at(d, u0, v1);
    return this;
  }
  /** Box standing on y, `lean` pushes its top along z. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, lean = 0): this {
    const p = (i: number, j: number, k: number): P3 => [x + w * (i - 0.5), y + h * j, z + d * (k - 0.5) + lean * j];
    this.face(p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)).face(p(1, 0, 0), p(0, 0, 0), p(0, 1, 0), p(1, 1, 0));
    this.face(p(1, 0, 1), p(1, 0, 0), p(1, 1, 0), p(1, 1, 1)).face(p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0));
    return this.face(p(0, 1, 1), p(1, 1, 1), p(1, 1, 0), p(0, 1, 0));
  }
  /** Round bar from a to b, without ends unless `cap`. */
  bar(a: P3, b: P3, r0: number, r1 = r0, sides = 6, cap = false): this {
    const axis = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), p = new Vector3(Math.abs(axis.y) > 0.9 ? 1 : 0, Math.abs(axis.y) > 0.9 ? 0 : 1, 0).cross(axis).normalize(), q = axis.clone().cross(p);
    const ring = (i: number) => { const t = i / sides * Math.PI * 2; return p.clone().multiplyScalar(Math.cos(t)).addScaledVector(q, Math.sin(t)); };
    for (let i = 0; i < sides; i++) {
      const m = ring(i), n = ring(i + 1), at = (o: P3, v: Vector3, r: number) => this.corner(o[0] + v.x * r, o[1] + v.y * r, o[2] + v.z * r, v.x, v.y, v.z);
      at(a, m, r0); at(a, n, r0); at(b, n, r1); at(a, m, r0); at(b, n, r1); at(b, m, r1);
      if (!cap) continue;
      for (const [o, r, s] of [[a, r0, -1], [b, r1, 1]] as const) {
        const end = (v: Vector3 | null) => this.corner(o[0] + (v ? v.x * r : 0), o[1] + (v ? v.y * r : 0), o[2] + (v ? v.z * r : 0), axis.x * s, axis.y * s, axis.z * s);
        end(null); end(s > 0 ? m : n); end(s > 0 ? n : m);
      }
    }
    return this;
  }
  /** Outline in (z, y), anticlockwise seen from +x, stretched over the width w. */
  slab(outline: [number, number][], w: number, x = 0): this {
    const n = outline.length;
    for (let i = 0; i < n; i++) { const [z0, y0] = outline[i], [z1, y1] = outline[(i + 1) % n]; this.face([x + w / 2, y0, z0], [x - w / 2, y0, z0], [x - w / 2, y1, z1], [x + w / 2, y1, z1]); }
    for (let i = 1; i < n - 1; i++) for (const s of [1, -1]) for (const k of s > 0 ? [0, i + 1, i] : [0, i, i + 1]) this.corner(x + s * w / 2, outline[k][1], outline[k][0], s, 0, 0);
    return this;
  }
  /** Copy another shape in, turned about y, then moved. `wash` colours its white parts. */
  put(other: Shape, x: number, y: number, z: number, turn = 0, size = 1, wash?: Color): this {
    const c = Math.cos(turn), s = Math.sin(turn), { position: p, normal: n, uv, colour } = other;
    for (let i = 0; i < p.length; i += 3) {
      this.position.push(x + (p[i] * c + p[i + 2] * s) * size, y + p[i + 1] * size, z + (p[i + 2] * c - p[i] * s) * size);
      this.normal.push(n[i] * c + n[i + 2] * s, n[i + 1], n[i + 2] * c - n[i] * s);
      this.colour.push(colour[i] * (wash?.r ?? 1), colour[i + 1] * (wash?.g ?? 1), colour[i + 2] * (wash?.b ?? 1));
    }
    for (const v of uv) this.uv.push(v);
    return this;
  }
  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    for (const [name, data, size] of [['position', this.position, 3], ['normal', this.normal, 3], ['uv', this.uv, 2], ['color', this.colour, 3]] as const) g.setAttribute(name, new Float32BufferAttribute(data, size));
    return g;
  }
}

/** The one material of all painted street objects. */
export const painted = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: 2 });

/** Where an object stands in the world. `wash` colours its white parts. */
export interface Stand { x: number; z: number; turn: number; size?: number; tall?: number; y?: number; wash?: Color }

/** Something repeated: drawn from one geometry. The middle of the group is subtracted, see `cutOff`. */
export function repeat(geometry: BufferGeometry, material: Material, stands: Stand[], middle: { x: number; z: number }, cast = true): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, stands.length), m = new Matrix4(), white = new Color(1, 1, 1), washed = stands.some(p => p.wash);
  stands.forEach((p, i) => {
    const size = p.size ?? 1;
    mesh.setMatrixAt(i, m.compose(new Vector3(p.x - middle.x, p.y ?? 0, p.z - middle.z), new Quaternion().setFromAxisAngle(UP, p.turn), new Vector3(size, size * (p.tall ?? 1), size)));
    if (washed) mesh.setColorAt(i, p.wash ?? white);
  });
  mesh.castShadow = cast; mesh.receiveShadow = true; mesh.computeBoundingSphere();
  return mesh;
}
export function solid(shape: Shape, material: Material, cast = true): Mesh {
  const mesh = new Mesh(shape.geometry(), material);
  mesh.castShadow = cast; mesh.receiveShadow = true;
  return mesh;
}
/** Shows `near` up to `reach` metres from the middle, then `far` or nothing. Children are placed relative to the middle. */
export function cutOff(middle: { x: number; z: number }, near: Object3D[], reach: number, far?: Object3D): LOD {
  const lod = new LOD(), group = new Group();
  if (near.length) group.add(...near);
  lod.addLevel(group, 0); lod.addLevel(far ?? new Object3D(), reach, 0.06);
  lod.position.set(middle.x, 0, middle.z);
  lod.updateMatrixWorld(true);
  lod.traverse(o => { o.matrixAutoUpdate = false; });
  return lod;
}
