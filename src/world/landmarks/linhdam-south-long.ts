import type { Landmark3D } from './kit';
import { LINHDAM } from './linhdam';
import { KIMVAN } from './linhdam-kimvan';
import { PHAPVAN } from './phapvan';
import { PHAPVAN_SOUTH } from './phapvan-south';
import { THANHTRI } from './thanhtri';

/** The long road south of Nguyễn Xiển: Linh Đàm, Pháp Vân, Lĩnh Nam and Cầu Thanh Trì. */
export const SOUTH_LONG: Landmark3D[] = [...KIMVAN, ...LINHDAM, ...PHAPVAN, ...PHAPVAN_SOUTH, ...THANHTRI];
