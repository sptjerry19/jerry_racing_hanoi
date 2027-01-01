import view from '../config/view.json';
import { clamp } from './math';

/** Radians per pixel at a sensitivity of 1. */
const { turn, lift, spike } = view.mouse;

/**
 * Moving the mouse turns the camera, with no button held. While driving the pointer is locked to the picture, so it never runs into
 * the edge of the screen; Esc or another window gives it back. Where the browser refuses the lock, moving over the picture works too.
 */
export class MouseLook {
  /** The player's own factor. */
  speed = 1;
  private on = false;
  private tried = 0;
  private touch: { id: number; x: number; y: number } | null = null;

  /** `move` gets radians to the left and up; `lost` is called when the player pressed Esc, not when they went to another window. */
  constructor(private readonly view: HTMLElement, private readonly move: (yaw: number, lift: number) => void, lost: () => void) {
    document.addEventListener('mousemove', e => {
      if (!this.on || (!this.locked && e.target !== view)) return;
      // Browsers now and then report one huge step right after the lock.
      if (Math.abs(e.movementX) > spike || Math.abs(e.movementY) > spike) return;
      this.by(e.movementX, e.movementY, 1);
    });
    document.addEventListener('pointerlockchange', () => { view.classList.toggle('locked', this.locked); if (this.locked && !this.on) document.exitPointerLock(); if (!this.locked && this.on) this.released(lost); });
    // The browser wants a key or a click before it locks the pointer again.
    view.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { this.touch ??= { id: e.pointerId, x: e.clientX, y: e.clientY }; view.setPointerCapture(e.pointerId); } else this.grab(); });
    addEventListener('keydown', e => { if (e.code !== 'Escape' && !e.repeat) this.grab(); });
    view.addEventListener('pointermove', e => { const t = this.touch; if (t?.id !== e.pointerId) return; this.by(e.clientX - t.x, e.clientY - t.y, 2); t.x = e.clientX; t.y = e.clientY; });
    for (const type of ['pointerup', 'pointercancel'] as const) view.addEventListener(type, e => { if (this.touch?.id === e.pointerId) this.touch = null; });
    view.addEventListener('contextmenu', e => e.preventDefault());
  }

  get locked(): boolean { return document.pointerLockElement === this.view; }
  /** Take the pointer for looking around, or give it back for a menu. */
  use(on: boolean): void {
    this.on = on;
    if (on) this.grab(); else if (this.locked) document.exitPointerLock();
  }
  /** The browser lets the pointer go for Esc and for another window alike, and may tell so before the page has lost the focus: look a moment later. */
  private released(lost: () => void): void {
    setTimeout(() => { if (this.on && !this.locked && !document.hidden && document.hasFocus()) lost(); }, 80);
  }
  private grab(): void {
    const now = performance.now();
    if (!this.on || this.locked || now - this.tried < 300) return;
    this.tried = now;
    try { void (this.view.requestPointerLock() as Promise<void> | undefined)?.catch(() => { /* refused: the next key or click asks again */ }); } catch { /* not supported */ }
  }
  private by(x: number, y: number, factor: number): void { const k = clamp(this.speed, 0.1, 5) * factor; this.move(-x * turn * k, y * lift * k); }
}
