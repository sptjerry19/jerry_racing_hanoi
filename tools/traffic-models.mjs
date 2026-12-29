// Writes the plain vehicles that the game draws itself into public/traffic: scooters with riders and plain city cars.
//   node tools/traffic-models.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshStandardMaterial } from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { createServer } from 'vite';

globalThis.FileReader ??= class { async readAsArrayBuffer(blob) { this.result = await blob.arrayBuffer(); this.onloadend?.(); } };
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { riders, cityCar } = await vite.ssrLoadModule('/src/world/street-things.ts');
/** What the plain colours of the drawing stand for; `cloth` is dyed in the game. */
const NAMES = { ffffff: ['car_paint', 0.35, 0.3], '39424a': ['glass', 0.05, 0], '161b20': ['glass', 0.08, 0], d8dde0: ['headlight', 0.2, 0], '8f2020': ['taillight', 0.3, 0], '00ff00': ['cloth', 0.9, 0], a7adaf: ['steel', 0.35, 0.8] };
async function save(name, shape, wheels) {
  const g = shape.geometry(), at = g.getAttribute('position'), normal = g.getAttribute('normal'), colour = g.getAttribute('color'), root = new Group(), parts = new Map();
  for (let i = 0; i < at.count; i += 3) {
    const hex = new Color(colour.getX(i), colour.getY(i), colour.getZ(i)).getHexString(), y = Math.max(...[0, 1, 2].map(k => at.getY(i + k)));
    const wheel = wheels.findIndex(w => [0, 1, 2].every(k => Math.abs(Math.hypot(at.getY(i + k) - w.r, at.getZ(i + k) - w.z)) < w.r * 1.02 && Math.abs(at.getX(i + k) - w.x) < w.w) && y <= w.r * 2.02), key = `${wheel}/${hex}`;
    if (!parts.has(key)) parts.set(key, { hex, wheel, p: [], n: [] });
    const part = parts.get(key); for (let k = 0; k < 3; k++) { part.p.push(at.getX(i + k), at.getY(i + k), at.getZ(i + k)); part.n.push(normal.getX(i + k), normal.getY(i + k), normal.getZ(i + k)); }
  }
  const groups = wheels.map((_, i) => { const w = new Group(); w.name = `Wheel_${i}`; root.add(w); return w; });
  for (const { hex, wheel, p, n } of parts.values()) {
    const [called, roughness, metalness] = NAMES[hex] ?? [`plain_${hex}`, 0.75, 0], m = new MeshStandardMaterial({ color: called === 'cloth' ? '#ffffff' : `#${hex}`, roughness, metalness }); m.name = called;
    const b = new BufferGeometry(); b.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); b.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3));
    (wheel < 0 ? root : groups[wheel]).add(new Mesh(b, m));
  }
  const glb = await new GLTFExporter().parseAsync(root, { binary: true });
  mkdirSync('public/traffic', { recursive: true }); writeFileSync(`public/traffic/${name}.glb`, Buffer.from(glb));
  console.log(name, at.count / 3, 'triangles', Math.round(glb.byteLength / 1024), 'KB');
}
const two = [{ x: 0, z: 0.66, r: 0.25, w: 0.07 }, { x: 0, z: -0.62, r: 0.25, w: 0.07 }];
await save('xe-may', riders(1), two);
await save('xe-may-cho-doi', riders(2), two);
for (const [name, kind, zs, r, x] of [['xe-sedan', 'sedan', [1.38, -1.32], 0.32, 0.8], ['xe-suv', 'suv', [1.36, -1.34], 0.36, 0.85], ['xe-16-cho', 'van', [1.75, -1.6], 0.35, 0.92]])
  await save(name, cityCar(kind), zs.flatMap(z => [x, -x].map(at => ({ x: at, z, r, w: 0.13 }))));
await vite.close();
