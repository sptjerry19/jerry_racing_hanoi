import type { Kind } from './Traffic';

/** What the name of a material says it is; the game's own cars use names like "car_paint". */
export type Part = 'paint' | 'cloth' | 'glass' | 'head' | 'tail' | 'plain';
const PARTS: [Part, RegExp][] = [
  ['tail', /tail|brake.?l|stop.?l|rear.?l|den.?(hau|sau)/i], ['head', /head.?l|front.?l|drl|den.?(pha|truoc)/i], ['glass', /glass|window|windshield|windscreen|kinh/i],
  ['cloth', /cloth|shirt|jacket|quan.?ao/i], ['paint', /paint|car.?body|body.?colou?r|son.?xe/i],
];
export const partOf = (material: string): Part => PARTS.find(([, r]) => r.test(material))?.[0] ?? 'plain';
/** Materials that are surely not the paint, when no name says which one is. */
export const NOT_PAINT = /glass|window|tire|tyre|rubber|wheel|rim|chrome|metal(?!lic)|titan|carbon|alcantara|fabric|textile|flock|black|dark|interior|seat|light|lamp|plastic|leather|grill|skin|helmet/i;
export const WHEEL = /wheel|tire|tyre|(^|[_ .-])(rim|lop|banh)([_ .-]|$)/i, NOT_WHEEL = /steering|arch|spare|well|house|housing|vo.?lang/i;

/** What a file name asks for: "taxi quay180 giu-mau.glb" is turned round and keeps its colour. */
export interface Orders { quarterTurns: number | null; keepColour: boolean; likely: Kind | null; /** Length to give a model whose own size makes no sense, metres. */ length: number }
export function ordersOf(file: string): Orders {
  const name = file.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase(), turn = /quay[ _-]?(90|180|270|0)/.exec(name);
  const bike = /xe[ _-]?may|moto|scooter|bike/.test(name), long = /bus|buyt|truck|xe[ _-]?tai|lorry|container/.test(name);
  return { quarterTurns: turn ? Number(turn[1]) / 90 : null, keepColour: /giu[ _-]?mau/.test(name), likely: bike ? 'bike' : long ? 'car' : null, length: bike ? 1.9 : long ? 9 : 4.5 };
}
/** Whether a model stands with its nose to the back, by where its lamps are along it; null: there is no such lamp. */
export const backwards = (head: number | null, tail: number | null, length: number): boolean => (head !== null || tail !== null) && (head ?? 0) - (tail ?? 0) < -0.2 * length;
/** Factor that brings a model to a believable size: most are in metres, some in centimetres or in units of their own. */
export function scaleFor(length: number, height: number, { likely, length: wanted }: Orders): number {
  const [lo, hi] = likely === 'bike' ? [1.5, 2.8] : wanted > 5 ? [5, 16] : [1.6, 13];
  if (length >= lo && length <= hi && height > 0.8 && height < 4.6) return 1;
  const small = length / 100;
  return small >= lo && small <= hi && height / 100 > 0.8 && height / 100 < 4.6 ? 0.01 : wanted / length;
}
