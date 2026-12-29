import type { MeshStandardMaterial, WebGLProgramParametersWithUniforms } from 'three';
import setup from '../config/sky.json';

/** 0 to 1: how far the windows of the city are lit. Shared by all facades. */
export const nightfall = { value: 0 };
const share = { value: setup.lamps.windows };

const HEAD = /* glsl */`
uniform float nightfall, nightShare; uniform vec3 nightCells;
float nightHash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;
/** Lit rooms: a cell of the facade is one window or bay on one floor; the vertex colour makes neighbours differ. Far away single rooms melt into an even glow, so nothing flickers. */
const body = (map: boolean): string => /* glsl */`
{
  vec3 upright = normalize(vNormal) * mat3(viewMatrix), here = cameraPosition - vViewPosition * mat3(viewMatrix);
  vec2 roomAt = ${map ? 'vMapUv' : 'vUv'} * nightCells.xy;
  // Without a known grid, rooms are measured out on the wall itself.
  if (nightCells.x == 0.0) roomAt = vec2(dot(here.xz, normalize(vec2(upright.z, -upright.x) + 1e-5)) / 3.6, here.y / 3.5);
  float blur = smoothstep(0.35, 1.1, max(fwidth(roomAt.x), fwidth(roomAt.y)));
  if (nightfall > 0.001) {
    vec2 room = floor(roomAt), inRoom = fract(roomAt), seed = floor(vColor.rg * 61.0 + 0.5);
    float r = nightHash(room + seed.x * 7.0 + seed.y * 3.0), tone = nightHash(room.yx + 17.0 + seed.y);
    float lit = mix(step(r, nightShare), nightShare, blur);
    ${map
      ? 'float pane = nightCells.z > 0.5 ? mix(smoothstep(0.24, 0.3, inRoom.y) * (1.0 - smoothstep(0.84, 0.9, inRoom.y)) * smoothstep(0.03, 0.07, abs(fract(inRoom.x * 3.0) - 0.5)) * (0.22 + 0.5 * inRoom.y * inRoom.y), 0.22, blur) : 1.0 - smoothstep(0.16, 0.42, dot(sampledDiffuseColor.rgb, vec3(0.3333)));'
      : 'float pane = mix(step(0.25, inRoom.x) * step(inRoom.x, 0.78) * step(0.3, inRoom.y) * step(inRoom.y, 0.8), 0.27, blur) * step(4.0, vUv.y);'}
    vec3 lamp = mix(vec3(1.0, 0.62, 0.28), vec3(0.72, 0.86, 1.0), smoothstep(0.62, 0.8, tone));
    totalEmissiveRadiance += lamp * lit * pane * (0.35 + tone * 0.75) * nightfall * step(abs(upright.y), 0.35);
  }
}
`;

/**
 * Let the windows of a facade glow after dark. `cells`: rooms across and up in one repeat of the picture, or per metre for a
 * wall without a picture; null when the picture has no grid of rooms that could be told. `glass`: the whole bay is a pane; otherwise only what the picture shows dark.
 */
export function litWindows<M extends MeshStandardMaterial>(m: M, cells: [number, number] | null, glass = false): M {
  const pictured = !!m.map, before = m.onBeforeCompile;
  if (!pictured) m.defines = { ...m.defines, USE_UV: '' };
  const rooms = { value: { x: cells?.[0] ?? 0, y: cells?.[1] ?? 0, z: glass ? 1 : 0 } };
  m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms, renderer) => {
    before.call(m, s, renderer);
    Object.assign(s.uniforms, { nightfall, nightShare: share, nightCells: rooms });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${body(pictured)}`);
  };
  m.customProgramCacheKey = () => `night-${pictured}`;
  return m;
}
