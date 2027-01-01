// Makes the light GLB of a car from the whole surfaces that tools/blender/export_car.py has read.
//   node tools/lighten-car.mjs <folder with parts.json> <out.glb> [error in mm for the body, default 0.5] [error in mm for the wheels]
// Triangles go only where the shape does not need them: no point of a surface may move further than the error, and the
// shading of the studio counts as part of the shape. So flat panels become cheap while lamps, letters and edges stay.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MeshoptEncoder } from 'meshoptimizer/encoder';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';

const [folder, out, body = '0.5', wheel = body] = process.argv.slice(2);
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const { materials, nodes } = JSON.parse(readFileSync(join(folder, 'parts.json'), 'utf8')), bin = readFileSync(join(folder, 'parts.bin'));
/** How far the light may lean before it counts like a surface that is off by one error. Paint shows every dent in its highlights. */
const LEAN = Number(process.env.LEAN ?? 0.16), PAINT = Number(process.env.PAINT ?? 0.04);

/** Corners with the same place and direction become one. */
function weld(corners) {
  const n = corners.length / 6, seen = new Map(), index = new Uint32Array(n), place = [], lean = [];
  for (let i = 0; i < n; i++) {
    const c = corners.subarray(i * 6, i * 6 + 6), key = `${Math.round(c[0] * 2e4)},${Math.round(c[1] * 2e4)},${Math.round(c[2] * 2e4)},${Math.round(c[3] * 60)},${Math.round(c[4] * 60)},${Math.round(c[5] * 60)}`;
    let at = seen.get(key); if (at === undefined) { seen.set(key, at = place.length / 3); place.push(c[0], c[1], c[2]); lean.push(c[3], c[4], c[5]); }
    index[i] = at;
  }
  return { index: index.filter((_, i) => { const t = i - i % 3; return index[t] !== index[t + 1] && index[t + 1] !== index[t + 2] && index[t] !== index[t + 2]; }), place: new Float32Array(place), lean: new Float32Array(lean) };
}
function lighten({ index, place, lean }, error, bend) {
  const w = error / bend, [less] = MeshoptSimplifier.simplifyWithAttributes(index, place, 3, lean, 3, [w, w, w], null, 0, error, ['ErrorAbsolute', 'Prune']);
  const [order, count] = MeshoptEncoder.reorderMesh(less, true, true), p = new Float32Array(count * 3), l = new Float32Array(count * 4);
  order.forEach((to, from) => { if (to === 0xffffffff) return; for (let k = 0; k < 3; k++) { p[to * 3 + k] = place[from * 3 + k]; l[to * 4 + k] = lean[from * 3 + k]; } });
  return { index: less, place: p, lean: l, count };
}

const chunks = []; let length = 0, whole = 0;
const json = {
  asset: { version: '2.0', generator: 'vd3-racing tools/lighten-car.mjs' }, extensionsUsed: ['EXT_meshopt_compression', 'KHR_mesh_quantization'], extensionsRequired: ['EXT_meshopt_compression', 'KHR_mesh_quantization'],
  scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], accessors: [], bufferViews: [], buffers: [],
  materials: Object.entries(materials).map(([name, m]) => ({ name, doubleSided: true, pbrMetallicRoughness: { baseColorFactor: [...m.colour, 1], metallicFactor: m.metallic, roughnessFactor: m.roughness } })),
};
/** One stream of the file, packed; `whole` is where it lies once unpacked. */
function view(packed, count, stride, mode, filter, target) {
  json.bufferViews.push({ buffer: 1, byteOffset: whole, byteLength: count * stride, ...(mode === 'ATTRIBUTES' ? { byteStride: stride } : {}), target, extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: length, byteLength: packed.length, byteStride: stride, count, mode, ...(filter ? { filter } : {}) } } });
  const pad = -packed.length & 3; chunks.push(packed, new Uint8Array(pad)); length += packed.length + pad; whole += count * stride; whole += -whole & 3;
  return json.bufferViews.length - 1;
}
const accessor = a => json.accessors.push(a) - 1, names = Object.keys(materials);
let sum = 0;
for (const { name, at, surfaces } of nodes) {
  const error = (name === 'Body' ? Number(body) : Number(wheel)) / 1000, primitives = []; let triangles = 0;
  for (const s of surfaces) {
    const m = lighten(weld(new Float32Array(bin.buffer.slice(bin.byteOffset + s.from, bin.byteOffset + s.from + s.corners * 24))), error, s.material === 'car_paint' ? PAINT : LEAN); if (!m.index.length) continue;
    const low = [0, 1, 2].map(k => { let v = Infinity; for (let i = k; i < m.place.length; i += 3) v = Math.min(v, m.place[i]); return v; }), high = [0, 1, 2].map(k => { let v = -Infinity; for (let i = k; i < m.place.length; i += 3) v = Math.max(v, m.place[i]); return v; });
    primitives.push({
      attributes: {
        POSITION: accessor({ bufferView: view(MeshoptEncoder.encodeVertexBuffer(MeshoptEncoder.encodeFilterExp(m.place, m.count, 12, 16), m.count, 12), m.count, 12, 'ATTRIBUTES', 'EXPONENTIAL', 34962), componentType: 5126, count: m.count, type: 'VEC3', min: low, max: high }),
        // 12 bits: with 8 the highlights on paint show a dent at every corner.
        NORMAL: accessor({ bufferView: view(MeshoptEncoder.encodeVertexBuffer(MeshoptEncoder.encodeFilterOct(m.lean, m.count, 8, 12), m.count, 8), m.count, 8, 'ATTRIBUTES', 'OCTAHEDRAL', 34962), componentType: 5122, normalized: true, count: m.count, type: 'VEC3' }),
      },
      indices: accessor({ bufferView: view(MeshoptEncoder.encodeIndexBuffer(new Uint8Array(m.index.buffer, m.index.byteOffset, m.index.byteLength), m.index.length, 4), m.index.length, 4, 'TRIANGLES', null, 34963), componentType: 5125, count: m.index.length, type: 'SCALAR' }),
      material: names.indexOf(s.material),
    });
    triangles += m.index.length / 3;
  }
  json.scenes[0].nodes.push(json.nodes.push({ name, mesh: json.meshes.push({ name, primitives }) - 1, translation: at }) - 1);
  sum += triangles; console.log('PART', name, triangles, 'of', surfaces.reduce((n, s) => n + s.corners / 3, 0));
}
json.buffers.push({ byteLength: length }, { byteLength: whole, extensions: { EXT_meshopt_compression: { fallback: true } } });
const text = Buffer.from(JSON.stringify(json)), head = Buffer.concat([text, Buffer.alloc(-text.length & 3, 32)]), data = Buffer.concat(chunks), start = Buffer.alloc(20), mid = Buffer.alloc(8);
start.write('glTF', 0); start.writeUInt32LE(2, 4); start.writeUInt32LE(28 + head.length + data.length, 8); start.writeUInt32LE(head.length, 12); start.write('JSON', 16); mid.writeUInt32LE(data.length, 0); mid.write('BIN\0', 4);
writeFileSync(out, Buffer.concat([start, head, mid, data]));
console.log('TOTAL', sum, 'triangles', Math.round((28 + head.length + data.length) / 1024), 'KB');
