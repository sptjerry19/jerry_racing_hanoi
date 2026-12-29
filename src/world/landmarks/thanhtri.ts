import { ownUnderside } from '../road-deck';
import { type Kit, type Landmark3D, matt, metal, type Ring } from './kit';
import { at, BRIDGE as B, BUFF, CONCRETE, type Cut, GLOBE, GREY, ORANGE, RED, ribbon, stand, TAR, TRACK, WHITE } from './thanhtri-parts';

/** The `name` of the sections of track.json whose underside is drawn here: give it to `ownUnderside` of road-deck.ts. */
export const THANH_TRI_SECTION = 'Cầu Thanh Trì';
// The engine then leaves out its girders and piers along the bridge.
ownUnderside.add(THANH_TRI_SECTION);
const spans = TRACK.data.sections.filter(x => x.name === THANH_TRI_SECTION);
/** Stations of the two ends of the bridge. */
export const ENDS: [number, number] = [Math.min(...spans.map(x => x.s0)), Math.max(...spans.map(x => x.s1))];
const y = (s: number) => TRACK.deckY(s);

/** Stations of the piers: every 50 m on land, about 130 m over the main channel; none where the deck is nearly down. */
export const PIERS: number[] = (() => {
  const list = [...B.river];
  for (let s = B.river[0] - B.span; s > ENDS[0]; s -= B.span) list.push(s);
  for (let s = B.river[B.river.length - 1] + B.span; s < ENDS[1]; s += B.span) list.push(s);
  return list.filter(s => y(s) > 4.5).sort((a, b) => a - b);
})();
/** Depth of the box girders: constant on land, deeper over the river piers. */
function depth(s: number): number {
  const i = B.river.findIndex((a, k) => k + 1 < B.river.length && s >= a && s <= B.river[k + 1]);
  if (i < 0) return B.girder;
  const t = (s - B.river[i]) / (B.river[i + 1] - B.river[i]);
  return B.riverGirder + B.haunch * (2 * t - 1) ** 2;
}

/** What is under and beside the engine's deck: two box girders, the slab, the motorbike lanes and the piers. */
function structure(kit: Kit, s0: number, s1: number, step: number): void {
  const low = (s: number, h: number) => Math.max(-0.1, y(s) - h), under = (s: number) => low(s, B.slab);
  for (const side of [1, -1]) {
    ribbon(kit, s0, s1, step, s => [[side * B.lane, y(s)], [side * B.half, y(s)]], TAR);
    ribbon(kit, s0, s1, step, s => [[side * B.half, y(s)], [side * B.half, under(s)]], CONCRETE);
    ribbon(kit, s0, s1, step, s => {
      const foot = low(s, B.slab + depth(s)), d = side * B.web;
      return [[d - 4.6, under(s)], [d - 3, foot], [d + 3, foot], [d + 4.6, under(s)]] as Cut[];
    }, CONCRETE);
  }
  ribbon(kit, s0, s1, step, s => [[-B.half, under(s)], [B.half, under(s)]], '#a39e93');
  for (const s of PIERS) if (s >= s0 && s < s1) {
    const top = y(s) - B.slab - depth(s), wet = B.river.includes(s), along = wet ? B.pierAlong + 1.5 : B.pierAlong;
    for (const side of [1, -1]) {
      stand(kit, s, side * B.web, B.pierAcross, along, -1.5, top - 0.7, BUFF);
      stand(kit, s, side * B.web, B.pierAcross + 0.6, along + 0.4, top - 0.7, top, BUFF);
      if (wet) stand(kit, s, side * B.web, B.pierAcross + 3, along + 3, -1.5, 1.2, CONCRETE);
    }
  }
}

/** A lantern: eight by four faces. */
function globe(kit: Kit, x: number, h: number, z: number, r: number, n = 8): void {
  kit.sheet(n, n / 2, (u, v) => { const a = u * 2 * Math.PI, b = (v - 0.5) * Math.PI; return [x + Math.cos(a) * Math.cos(b) * r, h + Math.sin(b) * r, z + Math.sin(a) * Math.cos(b) * r]; }, GLOBE, '#e9ecea');
}
/** White pole with two globes, one under the other, at both edges. */
function lamps(kit: Kit, s0: number, s1: number, near: boolean): void {
  const step = near ? B.lamp : B.lamp * 3;
  for (let s = Math.ceil(s0 / step) * step; s < s1; s += step) for (const side of [1, -1]) {
    const d = side * (B.half - 0.2), base = y(s), [x, z] = at(s, d);
    stand(kit, s, d, near ? 0.16 : 0.22, near ? 0.16 : 0.22, base, base + 8.6, WHITE);
    globe(kit, x, base + 9, z, 0.42, near ? 8 : 4);
    const [p, q] = at(s, d - side * 0.55);
    globe(kit, p, base + 7.7, q, 0.38, near ? 8 : 4);
    if (near) stand(kit, s, d - side * 0.27, 0.55, 0.07, base + 7.25, base + 7.33, WHITE);
  }
}

/** Banded posts and tube rails between motorway and motorbike lane, the grey railing with orange squares at the edge. */
function furniture(kit: Kit, s0: number, s1: number): void {
  const k = B.post;
  /** A face along the road between two stations, at offset d, from h0 to h1 over the deck. */
  const flat = (a: number, b: number, d: number, h0: number, h1: number, colour: string, material = matt()) => {
    const p = at(a, d), q = at(b, d), u = y(a), v = y(b);
    kit.quad([p[0], u + h0, p[1]], [q[0], v + h0, q[1]], [q[0], v + h1, q[1]], [p[0], u + h1, p[1]], material, colour);
  };
  for (let s = Math.ceil(s0 / k) * k; s < s1; s += k) {
    const next = Math.min(ENDS[1], s + k), mid = (s + next) / 2;
    for (const side of [1, -1]) {
      // Red and white post: its road face stands on the engine's wall line, so no car reaches into it.
      const inner = side * 11.48, out = side * 11.86;
      for (const [h0, h1, colour] of [[0, 0.3, WHITE], [0.3, 0.62, RED], [0.62, 0.94, WHITE], [0.94, 1.24, RED], [1.24, 1.34, WHITE]] as const) {
        flat(s, s + 0.45, inner, h0, h1, colour);
        for (const e of [s, s + 0.45]) { const p = at(e, inner), q = at(e, out), h = y(e); kit.quad([p[0], h + h0, p[1]], [q[0], h + h0, q[1]], [q[0], h + h1, q[1]], [p[0], h + h1, p[1]], matt(), colour); }
      }
      for (const h of [0.55, 1.12]) { flat(s + 0.45, mid, side * 11.49, h, h + 0.09, h > 1 ? WHITE : RED); flat(mid, next, side * 11.49, h, h + 0.09, h > 1 ? RED : WHITE); }
      // Edge of the bridge.
      const rail = side * (B.half - 0.18), face = side * (B.half - 0.36);
      flat(s, next, face, 0, 0.3, CONCRETE);
      stand(kit, s + 0.2, rail, 0.34, 0.34, y(s), y(s) + 1.28, GREY);
      stand(kit, s + 0.2, rail, 0.26, 0.26, y(s) + 1.28, y(s) + 1.42, ORANGE);
      flat(s + 0.08, s + 0.32, face, 0.72, 0.96, ORANGE);
      for (const h of [0.45, 0.8, 1.1]) flat(s + 0.4, next, rail, h - 0.06, h + 0.06, GREY, metal());
      const o = side * (B.half - 0.23);
      for (const [a, b, h0, h1] of [[-0.3, 0.3, 0.53, 0.6], [-0.3, 0.3, 1.02, 1.09], [-0.3, -0.22, 0.6, 1.02], [0.22, 0.3, 0.6, 1.02], [-0.04, 0.04, 0.6, 1.02], [-0.22, 0.22, 0.78, 0.84]]) flat(mid + a, mid + b, o, h0, h1, ORANGE);
    }
  }
}

/** Strips at the two edges, clear of the lanes: houses of the map keep out of them, and the camera is never pushed. */
const strips = (s0: number, s1: number): Ring[] => [1, -1].map(side => {
  const along = Array.from({ length: 9 }, (_, i) => s0 + (s1 - s0) * i / 8);
  return [...along.map(s => at(s, side * 12.2)), ...along.reverse().map(s => at(s, side * 19))];
});

const PIECES = Math.ceil((ENDS[1] - ENDS[0]) / 250);
/** Cầu Thanh Trì in pieces of about 240 m, so that posts, rails and lamps are built only round the car. */
export const THANHTRI: Landmark3D[] = Array.from({ length: PIECES }, (_, i) => {
  const s0 = ENDS[0] + (ENDS[1] - ENDS[0]) * i / PIECES, s1 = ENDS[0] + (ENDS[1] - ENDS[0]) * (i + 1) / PIECES, [x, z] = at((s0 + s1) / 2, 0);
  return {
    id: `thanh-tri-${i + 1}`, name: THANH_TRI_SECTION, x, z, clear: strips(s0, s1),
    near: kit => { structure(kit, s0, s1, 12); furniture(kit, s0, s1); lamps(kit, s0, s1, true); },
    far: kit => {
      structure(kit, s0, s1, 25); lamps(kit, s0, s1, false);
      for (const side of [1, -1]) ribbon(kit, s0, s1, 25, s => [[side * (B.half - 0.2), y(s) + 0.3], [side * (B.half - 0.2), y(s) + 1.3]], GREY);
    },
  };
});
