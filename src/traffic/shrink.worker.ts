import { MeshoptSimplifier } from 'meshoptimizer/simplifier';

/** One surface of a model: corners with their properties, `stride` numbers each (place, direction, colour, ...), and the triangles. */
export interface Surface { data: Float32Array; stride: number; index: Uint32Array }
export interface Wish { id: number; surface: Surface; /** Triangles wanted for each distance, from near to far. */ triangles: number[] }
export interface Answer { id: number; levels: Surface[] }

/** Leave out corners that no triangle uses. */
function compact({ data, stride }: Surface, index: Uint32Array): Surface {
  const place = new Map<number, number>(), out = new Uint32Array(index.length);
  index.forEach((v, i) => { let at = place.get(v); if (at === undefined) place.set(v, at = place.size); out[i] = at; });
  const kept = new Float32Array(place.size * stride);
  for (const [from, to] of place) kept.set(data.subarray(from * stride, (from + 1) * stride), to * stride);
  return { data: kept, stride, index: out };
}
/** Corners that are the same in everything become one, or nothing could be simplified across them. */
function weld({ data, stride, index }: Surface): Surface {
  const seen = new Map<string, number>(), same = new Uint32Array(data.length / stride);
  for (let i = 0; i < same.length; i++) { const key = Array.from(data.subarray(i * stride, (i + 1) * stride), v => Math.round(v * 2000)).join(); const at = seen.get(key); if (at === undefined) seen.set(key, i); same[i] = at ?? i; }
  return compact({ data, stride, index }, index.map(v => same[v]));
}

onmessage = async ({ data: { id, surface, triangles } }: MessageEvent<Wish>) => {
  await MeshoptSimplifier.ready;
  const whole = weld(surface), { data, stride } = whole, n = data.length / stride, extra = Math.min(8, stride - 3);
  const place = new Float32Array(n * 3), rest = new Float32Array(n * extra);
  for (let i = 0; i < n; i++) { place.set(data.subarray(i * stride, i * stride + 3), i * 3); rest.set(data.subarray(i * stride + 3, i * stride + 3 + extra), i * extra); }
  const weights = [0.25, 0.25, 0.25, 0.6, 0.6, 0.6, 0.3, 0.3].slice(0, extra), levels = triangles.map(want => {
    if (whole.index.length <= want * 3) return whole;
    let [index] = MeshoptSimplifier.simplifyWithAttributes(whole.index, place, 3, rest, extra, weights, null, want * 3, 1, ['Prune', 'Permissive']);
    if (index.length > want * 6) [index] = MeshoptSimplifier.simplifySloppy(whole.index, place, 3, null, want * 3, 1);
    return compact(whole, index);
  });
  // A level may be the whole surface: a buffer can be handed over only once.
  const answer: Answer = { id, levels: levels.map((l, i) => levels.indexOf(l) === i ? l : { ...l, data: l.data.slice(), index: l.index.slice() }) };
  postMessage(answer, { transfer: answer.levels.flatMap(l => [l.data.buffer, l.index.buffer]) });
};
