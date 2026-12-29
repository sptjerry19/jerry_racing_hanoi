import view from '../config/view.json';

export const QUALITIES = ['low', 'medium', 'high'] as const;
export type Quality = typeof QUALITIES[number];
/** What the player asked for. */
export type Choice = Quality | 'auto';
export interface Look { name: string; /** Highest pixel ratio. */ pixelRatio: number; shadow: number; /** Metres of textured houses and of plain ones. */ blocks: number; mass: number; /** Factor on the distance of the landmarks' near models. */ landmarks: number; /** Metres of moving traffic. */ traffic: number }
export const LOOKS: Record<Quality, Look> = view.quality;
const KEY = 'vd3.quality';

export const isChoice = (v: unknown): v is Choice => v === 'auto' || QUALITIES.includes(v as Quality);
/** The remembered choice; `auto` when there is none or the browser keeps nothing. */
export function savedChoice(): Choice { try { const v = localStorage.getItem(KEY); return isChoice(v) ? v : 'auto'; } catch { return 'auto'; } }
export function saveChoice(c: Choice): void { try { localStorage.setItem(KEY, c); } catch { /* private window: lasts until the page closes */ } }

/** The best setting whose measured frame fits the budget (ms), from the top down. */
export function pickQuality(measure: (q: Quality) => number, budget: number): Quality {
  for (let i = QUALITIES.length - 1; i > 0; i--) if (measure(QUALITIES[i]) <= budget) return QUALITIES[i];
  return QUALITIES[0];
}

/** Notices when frames stay slow, so the picture can be made simpler. Single hitches do not count. */
export class FrameWatch {
  private frames = 0;
  private slow = 0;
  private time = 0;
  constructor(private readonly slowMs: number, private readonly seconds: number) {}
  /** Add a frame; true when a third of the last stretch was slow. */
  add(ms: number): boolean {
    this.frames++; this.time += ms; if (ms > this.slowMs) this.slow++;
    if (this.time < this.seconds * 1000) return false;
    const bad = this.slow > this.frames / 3;
    this.reset();
    return bad;
  }
  reset(): void { this.frames = this.slow = this.time = 0; }
}
