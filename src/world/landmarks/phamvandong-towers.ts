import { type Kit, type Landmark3D, matt, type Ring } from './kit';
import { landmark, lay, parapet, reach, spot } from './north-kit';
import { flats, machines, punched, sides, strips } from './north-skins';
import { AN_BINH, CIPUTRA, GREEN_STARS, SUNSHINE } from './phamvandong-outlines';
import { toRoad } from './phamvandong-road';

/**
 * The housing estates of towers along Phạm Văn Đồng. Storeys and outlines are OpenStreetMap's; no colour was
 * established for any of them, so they are plain: off-white walls with one quiet accent to tell the estates apart.
 */
const STOREY = 3.3;
interface Estate { rings: Ring[]; floors: number[]; wall: string; accent: string }
export const ESTATES: Record<'sunshine' | 'ciputra' | 'greenStars' | 'anBinh', Estate> = {
  sunshine: { rings: SUNSHINE, floors: [38, 38, 40, 40], wall: '#e6e2d8', accent: '#b9ab8e' },
  ciputra: { rings: CIPUTRA, floors: [29, 40, 29], wall: '#e9e4d6', accent: '#b8a898' },
  greenStars: { rings: GREEN_STARS, floors: [27, 27, 27, 21, 21, 21, 21], wall: '#e4e4df', accent: '#9fa9a2' },
  anBinh: { rings: AN_BINH, floors: [28, 35, 35, 28, 35, 28, 35, 28], wall: '#e5e2da', accent: '#a9a6a0' },
};
function estate({ rings, floors, wall, accent }: Estate, kit: Kit, near: boolean): void {
  rings.forEach((ring, i) => {
    const top = floors[i] * STOREY;
    kit.walls(ring, 0, 13, punched(), accent);
    for (const line of sides(ring)) kit.walls(line, 13, top, reach(line) > 15 ? flats() : punched(), wall, true);
    kit.cap(ring, top, matt(), '#a5a7a2');
    machines(kit, ring, top, 5, accent);
    if (!near) return;
    parapet(kit, ring, top, top + 1.5, matt(), accent);
    for (const line of sides(ring)) if (reach(line) > 18) strips(kit, line, reach(line) / 2, 1.1, 13, top + 1.5, 0.4, accent);
  });
}
/** Vincom Plaza Bắc Từ Liêm is in the base of the towers by the road (OpenStreetMap node 11204387971). */
function greenStars(kit: Kit, near: boolean): void {
  estate(ESTATES.greenStars, kit, near);
  const front = toRoad(GREEN_STARS[1]), l = reach(front);
  lay(kit, front, 0, l, 0, 11, 2.5, matt(), '#eceae4', true);
  kit.sign('VINCOM PLAZA', { back: '#eceae4', front: '#c22a2a' }, spot(front, 0.5, 8.6, 2.8), 2.4);
}

export const TOWERS: Landmark3D[] = [
  landmark('sunshine-city', 'Sunshine City', ESTATES.sunshine.rings, (k, near) => estate(ESTATES.sunshine, k, near)),
  landmark('ciputra-ia20', 'Ciputra IA20', ESTATES.ciputra.rings, (k, near) => estate(ESTATES.ciputra, k, near)),
  landmark('green-stars', 'Chung cư Green Stars', ESTATES.greenStars.rings, greenStars),
  landmark('an-binh-city', 'An Bình City', ESTATES.anBinh.rings, (k, near) => estate(ESTATES.anBinh, k, near)),
];
