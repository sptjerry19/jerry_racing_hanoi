import { KeySteer } from './KeySteer';
import { approach } from './math';
import type { Controls } from '../vehicle/Vehicle';

export type Command = 'reset' | 'camera' | 'car' | 'level' | 'cruise' | 'mute' | 'help' | 'names' | 'assist' | 'faster' | 'slower' | 'menu' | 'quality' | 'weather' | 'hour' | 'music' | 'nextSong' | 'lastSong';
/** Moving through a menu. */
export type Nav = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back';
const KEYS: Record<string, Command> = {
  KeyR: 'reset', KeyC: 'camera', KeyV: 'car', KeyL: 'level', KeyP: 'cruise', KeyM: 'mute', KeyH: 'help', KeyN: 'names', KeyT: 'assist', KeyG: 'menu', Escape: 'menu', KeyQ: 'quality',
  KeyO: 'weather', KeyI: 'hour', KeyK: 'music', Period: 'nextSong', Comma: 'lastSong',
  KeyW: 'faster', ArrowUp: 'faster', KeyS: 'slower', ArrowDown: 'slower',
};
/** Standard gamepad: Y camera, B reset, X car, Start menu, Back sightseeing, shoulders weather and next song; cross: up menu, right level, down names, left quality. */
const BUTTONS: Record<number, Command> = { 3: 'camera', 1: 'reset', 2: 'car', 9: 'menu', 8: 'cruise', 4: 'weather', 5: 'nextSong', 12: 'menu', 15: 'level', 13: 'names', 14: 'quality' };
const NAV_KEYS: Record<string, Nav> = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Escape: 'back', KeyG: 'back' };
const NAV_BUTTONS: Record<number, Nav> = { 12: 'up', 13: 'down', 14: 'left', 15: 'right', 0: 'ok', 1: 'back', 9: 'back' };

/** Keyboard and gamepad to car controls, and the mouse wheel; for turning the camera see MouseLook. Keys wind the wheel and the pedals on over time. */
export class DriveInput {
  readonly controls: Controls = { throttle: 0, brake: 0, steer: 0, handbrake: false };
  /** Steering key held now: -1 right, 1 left. Always 0 with a stick. */
  steerKey = 0;
  /** False while a stick steers: it needs no help. */
  keyboard = true;
  lookBack = false;
  /** The player drives: any control. */
  active = false;
  /** The player takes the wheel: steering, handbrake or a gamepad. */
  grabs = false;
  /** Stick deflection for looking around. */
  readonly look = { x: 0, y: 0 };
  /** Set while a menu is open: it gets the keys, and the car none. */
  menu: ((n: Nav) => void) | null = null;
  private readonly down = new Set<string>();
  private readonly buttons = new Set<number>();
  private readonly keys = new KeySteer();

  constructor(private readonly command: (c: Command) => void, view: HTMLElement, zoom: (by: number) => void) {
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      // Enter and Space press the chosen button by themselves.
      if (this.menu) { const n = NAV_KEYS[e.code]; if (n) { e.preventDefault(); if (!e.repeat || n !== 'back') this.menu(n); } return; }
      if (/^Arrow|^Space$/.test(e.code)) { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); }
      if (e.repeat) return;
      this.down.add(e.code);
      if (KEYS[e.code]) command(KEYS[e.code]);
    });
    addEventListener('keyup', e => this.down.delete(e.code));
    addEventListener('blur', () => this.down.clear());
    view.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(Math.sign(e.deltaY) * 0.1)); }, { passive: false });
  }

  /** Forget held keys: after a pause or a jump. */
  release(): void { this.down.clear(); Object.assign(this.controls, { throttle: 0, brake: 0, steer: 0, handbrake: false }); this.active = this.grabs = false; this.steerKey = 0; }

  update(dt: number, speed: number): void {
    const { controls, down } = this, key = (...codes: string[]) => codes.some(c => down.has(c)) ? 1 : 0;
    let throttle = key('KeyW', 'ArrowUp'), brake = key('KeyS', 'ArrowDown');
    const steer = key('KeyA', 'ArrowLeft') - key('KeyD', 'ArrowRight');
    let handbrake = key('Space') > 0, stick: number | null = null, analog = false;
    this.lookBack = key('KeyB') > 0; this.look.x = this.look.y = 0;
    const pad = navigator.getGamepads?.().find(p => p?.connected && p.mapping === 'standard');
    if (pad && this.menu) this.press(pad, NAV_BUTTONS, n => this.menu?.(n));
    else if (pad) {
      const free = (v = 0) => Math.abs(v) < 0.1 ? 0 : (Math.abs(v) - 0.1) / 0.9 * Math.sign(v);
      const x = free(pad.axes[0]), right = pad.buttons[7]?.value ?? 0, left = pad.buttons[6]?.value ?? 0;
      if (x || right > 0.03 || left > 0.03) { analog = true; throttle = right; brake = left; stick = -Math.sign(x) * Math.abs(x) ** 1.6; }
      this.look.x = free(pad.axes[2]); this.look.y = free(pad.axes[3]);
      handbrake ||= !!pad.buttons[0]?.pressed;
      this.lookBack ||= !!pad.buttons[11]?.pressed;
      this.press(pad, BUTTONS, c => this.command(c));
    }
    if (this.menu) { this.release(); return; }
    this.grabs = steer !== 0 || handbrake || analog;
    this.active = this.grabs || throttle > 0 || brake > 0;
    controls.throttle = analog ? throttle : approach(controls.throttle, throttle, dt / (throttle ? 0.55 : 0.12));
    controls.brake = analog ? brake : approach(controls.brake, brake, dt / (brake ? 0.4 : 0.1));
    if (analog) this.keyboard = false; else if (this.active) this.keyboard = true;
    this.steerKey = stick === null ? steer : 0;
    controls.steer = stick === null ? this.keys.update(steer, speed, dt) : stick;
    controls.handbrake = handbrake;
  }

  /** Buttons that went down since the last look. All are watched, so one held while a menu opens does not count again in it. */
  private press<T>(pad: Gamepad, map: Record<number, T>, act: (t: T) => void): void {
    pad.buttons.forEach((b, i) => {
      if (!b.pressed) this.buttons.delete(i);
      else if (!this.buttons.has(i)) { this.buttons.add(i); if (i in map) act(map[i]); }
    });
  }
}
