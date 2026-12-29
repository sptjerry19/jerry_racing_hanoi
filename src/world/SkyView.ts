import { BackSide, Color, DirectionalLight, Fog, HemisphereLight, Mesh, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, Vector3, type WebGLRenderer, type WebGLRenderTarget } from 'three';
import setup from '../config/sky.json';
import { clamp } from '../core/math';
import type { RGB, Sky } from './sky-state';
import { MOON } from './sky-state';

/** The dome, the sun or the moon, the fog and the light that the sky throws on everything. */
export class SkyView {
  readonly sun = new DirectionalLight('#fff', 2.6);
  private readonly fill = new HemisphereLight('#fff', '#fff', 0.7);
  private readonly fog = new Fog('#fff', 260, 2600);
  private readonly dome: Mesh<SphereGeometry, ShaderMaterial>;
  private readonly bare = new Scene();
  private readonly pmrem: PMREMGenerator;
  private env: WebGLRenderTarget | null = null;
  private readonly toLight = new Vector3(0, 1, 0);
  private drift = 0;
  /** Seconds since the reflections were drawn, and the sky they show. */
  private stale = Infinity;
  private drawn: number[] = [];

  constructor(private readonly scene: Scene, renderer: WebGLRenderer) {
    this.dome = dome(); this.pmrem = new PMREMGenerator(renderer);
    const mirror = new Mesh(this.dome.geometry, this.dome.material); mirror.frustumCulled = false; this.bare.add(mirror);
    const { sun } = this;
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 260 });
    sun.shadow.normalBias = 0.05; sun.shadow.bias = -0.0004;
    scene.fog = this.fog;
    scene.add(this.dome, this.fill, sun, sun.target);
  }

  /** Keep the shadows and the sky around the viewer. */
  follow(x: number, y: number, z: number): void {
    // Whole steps, so shadow edges do not crawl.
    const gx = Math.round(x / 4) * 4, gz = Math.round(z / 4) * 4;
    this.sun.target.position.set(gx, y, gz);
    this.sun.position.set(gx, y, gz).addScaledVector(this.toLight, 130);
    this.dome.position.set(x, 0, z);
  }

  update(sky: Sky, dt: number): void {
    const { uniforms } = this.dome.material, { sun, fill, fog, scene } = this, put = (c: Color, [r, g, b]: RGB) => c.setRGB(r, g, b);
    this.drift += dt * sky.wind * 0.006;
    for (const k of ['high', 'haze', 'low'] as const) put(uniforms[k].value, sky[k]);
    put(uniforms.tint.value, sky.sun); uniforms.sun.value.fromArray(sky.sunDir);
    uniforms.cover.value = sky.cover; uniforms.stars.value = sky.stars; uniforms.drift.value = this.drift; uniforms.flash.value = sky.flash; uniforms.gloom.value = sky.gloom;
    put(sun.color, sky.sun); sun.intensity = sky.power; this.toLight.fromArray(sky.lightDir);
    put(fill.color, sky.hemiSky); put(fill.groundColor, sky.hemiGround); fill.intensity = sky.hemi + sky.flash * 2.2;
    put(fog.color, sky.haze); fog.near = sky.near; fog.far = sky.far;
    if (sky.flash) fog.color.addScalar(sky.flash * 0.12);
    scene.environmentIntensity = sky.env;
    this.reflect(sky, dt);
  }

  /** Draw the reflections again when the sky has changed enough to be seen in them, and not every frame. */
  private reflect(sky: Sky, dt: number): void {
    this.stale += dt;
    if (this.stale < setup.envEvery || sky.flash) return;
    const now = [...sky.high, ...sky.haze, ...sky.sunDir.map(v => v * 0.6), sky.cover * 0.4], change = this.drawn.length ? Math.max(...now.map((v, i) => Math.abs(v - this.drawn[i]) / (i < 6 ? 0.25 * (Math.abs(this.drawn[i]) + 0.04) : 0.12))) : 1;
    if (change < 0.25) return;
    this.drawn = now; this.stale = 0;
    const old = this.env;
    this.env = this.pmrem.fromScene(this.bare, 0, 1, 6000, { size: 128 });
    this.scene.environment = this.env.texture;
    old?.dispose();
  }
}

function dome(): Mesh<SphereGeometry, ShaderMaterial> {
  const m = new Mesh(new SphereGeometry(5000, 32, 16), new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false,
    uniforms: {
      haze: { value: new Color() }, high: { value: new Color() }, low: { value: new Color() }, tint: { value: new Color() }, sun: { value: new Vector3(0, 1, 0) }, moon: { value: new Vector3(...MOON).normalize() },
      cover: { value: 0 }, stars: { value: 0 }, drift: { value: 0 }, flash: { value: 0 }, gloom: { value: 0 },
    },
    vertexShader: 'varying vec3 dir; void main(){ dir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform vec3 haze, high, low, tint, sun, moon; uniform float cover, stars, drift, flash, gloom; varying vec3 dir;
      float hash(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(vec3(i, 1.0)), hash(vec3(i + vec2(1, 0), 1.0)), f.x), mix(hash(vec3(i + vec2(0, 1), 1.0)), hash(vec3(i + vec2(1, 1), 1.0)), f.x), f.y); }
      float cloud(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; } return v; }
      void main(){
        vec3 d = normalize(dir); float s = max(dot(d, sun), 0.0), up = clamp(sun.y * 4.0 + 0.6, 0.0, 1.0), clear = 1.0 - smoothstep(0.35, 0.95, cover);
        vec3 c = mix(haze, high, smoothstep(0.02, 0.6, d.y));
        // The red band at the end of the day lies where the sun is.
        float low1 = 1.0 - smoothstep(0.0, 0.3, abs(sun.y)), side = dot(normalize(d.xz + 1e-5), normalize(sun.xz + 1e-5)) * 0.5 + 0.5;
        c = mix(c, mix(high, haze, 0.45), low1 * (1.0 - side) * 0.75 * clear);
        c += tint * pow(s, 6.0) * 0.12 * up * clear + tint * low1 * up * pow(side, 5.0) * exp(-max(d.y, 0.0) * 7.0) * 0.35 * clear;
        if (stars > 0.01 && d.y > 0.0) {
          vec3 g = d * 190.0, i = floor(g); float h = hash(i), r = length(fract(g) - 0.5);
          c += vec3(0.85, 0.92, 1.0) * step(0.9955, h) * (1.0 - smoothstep(0.08, 0.42, r)) * (0.3 + 0.9 * fract(h * 917.0)) * stars * smoothstep(0.02, 0.3, d.y);
          float m = dot(d, moon);
          c += vec3(0.95, 0.96, 1.0) * (smoothstep(0.99962, 0.99972, m) * (0.8 + 0.4 * noise(d.xy * 190.0)) * 1.3 + pow(max(m, 0.0), 260.0) * 0.12) * stars;
        }
        c += tint * pow(s, 1400.0) * 9.0 * up * (0.15 + 0.85 * clear);
        if (d.y > 0.0) {
          vec2 p = d.xz / (d.y + 0.14) * 1.35 + vec2(drift, drift * 0.6);
          float n = cloud(p), edge = mix(0.72, 0.12, cover), a = smoothstep(edge, edge + 0.26, n) * smoothstep(0.0, 0.16, d.y);
          float thick = cloud(p + sun.xz * 0.12 + 0.05) ;
          vec3 light = mix(haze, vec3(dot(haze, vec3(0.3333))), 0.35) * 1.18 + tint * up * clear * 0.16 * (1.0 + 2.0 * pow(s, 4.0)), dark = mix(high, haze, 0.55) * mix(0.82, 0.5, gloom);
          vec3 body = mix(light, dark, clamp(smoothstep(edge, edge + 0.55, thick) * 0.9 + cover * 0.25, 0.0, 1.0));
          c = mix(c, body + flash * vec3(0.7, 0.75, 0.95) * (0.3 + n), a * mix(0.82, 1.0, cover));
        }
        c = mix(c, haze, gloom * (1.0 - smoothstep(0.0, 0.35, d.y)) * 0.8);
        c = mix(c, low, smoothstep(0.0, -0.12, d.y));
        c += (hash(vec3(gl_FragCoord.xy, 3.0)) - 0.5) * 0.004;
        gl_FragColor = vec4(max(c, 0.0), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  // Drawn after the houses, so that only what is left to see of the sky costs anything.
  m.frustumCulled = false; m.renderOrder = 1; m.name = 'sky';
  return m;
}

/** What rain does to a surface: darker and shinier. */
export const soaked = (roughness: number, wet: number, share: number): number => roughness + (setup.wet.roughness - roughness) * clamp(wet * share, 0, 1);
