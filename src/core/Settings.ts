import { PHASES, type PhaseId, WEATHERS, type WeatherId } from '../world/sky-state';
import { AMOUNTS, type Amount } from '../traffic/Traffic';
import { clamp } from './math';

/** What the player set up; the picture quality has its own place in Quality.ts. */
export interface Settings {
  /** Loudness 0 to 1: engine and tyres, rain and wind, songs. */
  engine: number; nature: number; music: number;
  /** Factor on how far the mouse turns the camera. */
  mouse: number;
  shuffle: boolean;
  /** Help with staying in lane. */
  assist: boolean;
  weather: WeatherId | 'auto'; time: PhaseId | 'auto';
  /** How many others are on the road. */
  traffic: Amount;
}
const KEY = 'vd3.settings';
export const DEFAULTS: Settings = { engine: 0.5, nature: 0.6, music: 0.7, mouse: 1, shuffle: false, assist: true, weather: 'auto', time: 'auto', traffic: 'normal' };

/** Kept values that still make sense, defaults for the rest. */
export function readSettings(text: string | null): Settings {
  let kept: Partial<Record<keyof Settings, unknown>> = {};
  try { const v = JSON.parse(text ?? '{}') as unknown; if (v && typeof v === 'object') kept = v; } catch { /* damaged: start afresh */ }
  const share = (k: 'engine' | 'nature' | 'music' | 'mouse', lo: number, hi: number) => typeof kept[k] === 'number' && Number.isFinite(kept[k]) ? clamp(kept[k], lo, hi) : DEFAULTS[k];
  const flag = (k: 'shuffle' | 'assist') => typeof kept[k] === 'boolean' ? kept[k] : DEFAULTS[k];
  return {
    engine: share('engine', 0, 1), nature: share('nature', 0, 1), music: share('music', 0, 1), mouse: share('mouse', 0.2, 3), shuffle: flag('shuffle'), assist: flag('assist'),
    weather: WEATHERS.includes(kept.weather as WeatherId) ? kept.weather as WeatherId : 'auto', time: PHASES.includes(kept.time as PhaseId) ? kept.time as PhaseId : 'auto',
    traffic: AMOUNTS.includes(kept.traffic as Amount) ? kept.traffic as Amount : DEFAULTS.traffic,
  };
}
export function loadSettings(): Settings { try { return readSettings(localStorage.getItem(KEY)); } catch { return { ...DEFAULTS }; } }
export function saveSettings(s: Settings): void { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private window: lasts until the page closes */ } }
