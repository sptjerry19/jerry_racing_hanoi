import type { Landmark3D } from './kit';
import { BRT } from './south-brt';
import { METRO } from './south-metro';
import { TOWERS } from './south-towers';

export const SOUTH: Landmark3D[] = [...METRO, ...TOWERS, ...BRT];
