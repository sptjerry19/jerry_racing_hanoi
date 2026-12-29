import type { Landmark3D } from './kit';
import { KEANGNAM } from './north-keangnam';
import { BLOCKS } from './north-blocks';
import { OFFICES } from './north-offices';

export const NORTH: Landmark3D[] = [...KEANGNAM, ...OFFICES, ...BLOCKS];
