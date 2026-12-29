/** A song in the music folder. */
export interface Song { file: string; title: string }
const KINDS = /\.(mp3|m4a|aac|ogg|opus|wav|flac)$/i;

/** Songs among the names of the files in the folder, in the order a person would sort them. */
export const songsOf = (files: string[]): Song[] => files.filter(f => KINDS.test(f) && !f.startsWith('.')).sort((a, b) => a.localeCompare(b, 'vi', { numeric: true, sensitivity: 'base' })).map(file => ({ file, title: titleOf(file) }));
/** "03 - Hà_Nội  đêm.mp3" becomes "Hà Nội đêm". */
export const titleOf = (file: string): string => { const name = file.replace(KINDS, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim(); return name.replace(/^\d{1,3}\s*[-.)]\s*(?=\S)/, '') || name; };

/** The song after or before `at` in a list of `count`; with `shuffle` any other one. `random` from 0 to 1. */
export function following(at: number, count: number, by: number, shuffle: boolean, random: number): number {
  if (count < 2) return 0;
  return shuffle ? (at + 1 + Math.floor(random * (count - 1))) % count : (at + by + count) % count;
}
