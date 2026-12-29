import { type PerspectiveCamera, Vector3 } from 'three';
import type { Landmark } from '../world/CityView';

const REACH = 1100, MOST = 7;

/** Floating names over the landmarks in view, biggest first, never on top of each other. */
export class Labels {
  shown = true;
  /** Put away while the menu is open. */
  hidden = false;
  private readonly root = document.createElement('div');
  private readonly tags: { box: HTMLElement; name: HTMLElement; far: HTMLElement }[] = [];
  private readonly at = new Vector3();

  constructor(private readonly places: Landmark[]) {
    this.root.id = 'labels'; this.root.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < MOST; i++) {
      const box = document.createElement('div'), name = document.createElement('b'), far = document.createElement('span');
      box.append(name, far); box.hidden = true; this.root.append(box); this.tags.push({ box, name, far });
    }
    document.getElementById('view')!.after(this.root);          // over the picture, under the HUD
  }

  update(camera: PerspectiveCamera): void {
    const taken: [number, number, number][] = [];
    if (this.shown && !this.hidden) {
      const seen = [];
      for (const p of this.places) {
        const far = Math.hypot(p.x - camera.position.x, p.z - camera.position.z);
        if (far > REACH || far < 25) continue;
        this.at.set(p.x, p.h + 6, p.z).project(camera);
        if (this.at.z > 1 || Math.abs(this.at.x) > 0.94 || this.at.y < -0.6) continue;
        seen.push({ p, far, x: this.at.x, y: Math.min(0.82, this.at.y), rank: p.v / (far + 150) });
      }
      seen.sort((a, b) => b.rank - a.rank);
      for (const s of seen) {
        const x = (s.x + 1) / 2 * innerWidth, y = (1 - s.y) / 2 * innerHeight, half = s.p.t.length * 4.4 + 16;
        // Clear of the street name and the small map.
        if (y < 155 && x - half < 300 || y < 245 && x + half > innerWidth - 118) continue;
        if (taken.length >= MOST || taken.some(([tx, ty, th]) => Math.abs(tx - x) < th + half && Math.abs(ty - y) < 44)) continue;
        const tag = this.tags[taken.length];
        tag.box.hidden = false; tag.box.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
        tag.box.style.opacity = String(Math.min(1, (REACH - s.far) / 250));
        if (tag.name.textContent !== s.p.t) tag.name.textContent = s.p.t;
        const metres = `${Math.round(s.far / 10) * 10} m`;
        if (tag.far.textContent !== metres) tag.far.textContent = metres;
        taken.push([x, y, half]);
      }
    }
    for (let i = taken.length; i < MOST; i++) this.tags[i].box.hidden = true;
  }
}
