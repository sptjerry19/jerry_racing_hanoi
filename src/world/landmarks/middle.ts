import type { Landmark3D } from './kit';
import { MUSEUM } from './middle-museum';
import { NCC } from './middle-ncc';
import { TOWNSCAPE } from './middle-towers';

export const MIDDLE: Landmark3D[] = [...MUSEUM, ...NCC, ...TOWNSCAPE];
