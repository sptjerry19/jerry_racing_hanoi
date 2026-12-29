import type { Base, Sign } from '../src/world/CityView';
import type { Manifest } from '../src/world/tiles';

const files = import.meta.glob('../public/map/**/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;
export interface TileFile { buildings: number[][]; signs: Sign[]; fronts: number[][] }
/** The map as the game downloads it. */
export const mapFile = <T>(name: string): T => { const f = files[`../public/map/${name}`]; if (!f) throw new Error(`no ${name}`); return f as T; };
export const manifest = mapFile<Manifest>('manifest.json');
export const base = mapFile<Base>('base.json');
/** What build_map.py wrote, before tiles.py cut it. */
export const whole = mapFile<{ buildings: number[][]; signs: Sign[]; fronts: number[][] }>('city.json');
