/** Something the camera must not enter: corners as x, z, x, z..., from height `base` to `top`. */
export interface Solid { ring: ArrayLike<number>; base: number; top: number }
interface Box extends Solid { x0: number; z0: number; x1: number; z1: number }

/** Outlines of houses and landmarks near the car. They come and go with the tiles. Cars never reach them: the road has its own walls. */
export class Solids {
  private readonly groups = new Map<string | number, Box[]>();

  set(key: string | number, solids: Solid[]): void {
    this.groups.set(key, solids.map(s => {
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (let i = 0; i < s.ring.length; i += 2) { x0 = Math.min(x0, s.ring[i]); x1 = Math.max(x1, s.ring[i]); z0 = Math.min(z0, s.ring[i + 1]); z1 = Math.max(z1, s.ring[i + 1]); }
      return { ...s, x0, z0, x1, z1 };
    }));
  }
  delete(key: string | number): void { this.groups.delete(key); }

  /** True inside a solid or closer than `clear` metres to one. */
  hit(x: number, y: number, z: number, clear: number): boolean {
    for (const boxes of this.groups.values()) for (const b of boxes) {
      if (x < b.x0 - clear || x > b.x1 + clear || z < b.z0 - clear || z > b.z1 + clear || y < b.base - clear || y > b.top + clear) continue;
      if (within(x, z, b.ring, clear)) return true;
    }
    return false;
  }
  /** How much of the way from `from` to `to` is free, 0 to 1. The road itself, where `open` is true, never blocks. */
  free(from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }, clear: number, open: (x: number, z: number) => boolean): number {
    const size = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z), n = Math.max(1, Math.ceil(size / 0.5));
    for (let i = 1; i <= n; i++) {
      const t = i / n, x = from.x + (to.x - from.x) * t, z = from.z + (to.z - from.z) * t;
      if (this.hit(x, from.y + (to.y - from.y) * t, z, clear) && !open(x, z)) return (i - 1) / n;
    }
    return 1;
  }
}

function within(x: number, z: number, r: ArrayLike<number>, clear: number): boolean {
  let hit = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const ax = r[j], az = r[j + 1], bx = r[i], bz = r[i + 1];
    if (az > z !== bz > z && x < (ax - bx) * (z - bz) / (az - bz) + bx) hit = !hit;
    const dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    if ((x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2 < clear * clear) return true;
  }
  return hit;
}
