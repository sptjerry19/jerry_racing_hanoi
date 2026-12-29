import { BufferGeometry, CanvasTexture, Float32BufferAttribute, Mesh, MeshBasicMaterial, SRGBColorSpace } from 'three';
import type { SignLook } from './SignPen';

const ROW = 76, FONT = '600 48px "Segoe UI", system-ui, sans-serif';
interface Text { look: SignLook; lines: string[]; width: number; x: number; y: number }
interface Board { text: Text; x: number; y: number; z: number; nx: number; nz: number; height: number; both: boolean }
let ruler: CanvasRenderingContext2D | null = null;

/** Boards of one tile or landmark on one texture, cut to the size they need, so they can come and go together. */
export class SignSheet {
  private readonly texts = new Map<string, Text>();
  private readonly boards: Board[] = [];

  /** Width over height of a text's board. */
  aspect(text: string, look: SignLook): number { const t = this.text(text, look); return t.width / (ROW * t.lines.length); }
  /** A board facing (nx, nz), centred at (x, y, z). `both`: readable from behind too. */
  board(text: string, look: SignLook, { x, y, z, nx, nz }: { x: number; y: number; z: number; nx: number; nz: number }, height: number, both = false): void {
    this.boards.push({ text: this.text(text, look), x, y, z, nx, nz, height, both });
  }

  /** The finished mesh, or null without boards. Its texture and material belong to it alone. */
  finish(): Mesh | null {
    if (!this.boards.length) return null;
    const texts = [...this.texts.values()].sort((a, b) => b.lines.length - a.lines.length || b.width - a.width);
    const area = texts.reduce((sum, t) => sum + t.width * t.lines.length * ROW, 0), wide = area > 900000 ? 2048 : 1024;
    // Rows from top to bottom, the tall ones first.
    let x = 0, y = 0, row = 0;
    for (const t of texts) {
      const tall = ROW * t.lines.length;
      if (x + t.width > wide) { x = 0; y += row; row = 0; }
      t.x = x; t.y = y; x += t.width; row = Math.max(row, tall);
    }
    const canvas = document.createElement('canvas'); canvas.width = wide; canvas.height = Math.min(4096, y + row);
    const c = canvas.getContext('2d')!;
    c.font = FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3;
    for (const t of texts) {
      const tall = ROW * t.lines.length;
      c.fillStyle = t.look.back; c.fillRect(t.x, t.y, t.width, tall);
      c.strokeStyle = t.look.front; c.globalAlpha = 0.55; c.strokeRect(t.x + 6, t.y + 6, t.width - 12, tall - 12); c.globalAlpha = 1;
      c.fillStyle = t.look.front; t.lines.forEach((l, i) => c.fillText(l, t.x + t.width / 2, t.y + ROW * (i + 0.53), t.width - 28));
    }
    const position: number[] = [], uv: number[] = [];
    for (const { text: t, both, height, ...at } of this.boards) {
      const half = height * t.width / (ROW * t.lines.length) / 2, u0 = (t.x + 1) / wide, u1 = (t.x + t.width - 1) / wide, v1 = 1 - (t.y + 1) / canvas.height, v0 = 1 - (t.y + ROW * t.lines.length - 1) / canvas.height;
      for (const side of both ? [1, -1] : [1]) {
        const nx = at.nx * side, nz = at.nz * side;
        // Wall corners in the map files are rounded to 0.1 m: stay clear of the wall.
        const off = both ? 0.06 : 0.28, bx = at.x + nx * off, bz = at.z + nz * off;
        for (const [r, up] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { position.push(bx + nz * half * r, at.y + height / 2 * up, bz - nx * half * r); uv.push(r < 0 ? u0 : u1, up < 0 ? v0 : v1); }
      }
    }
    const geometry = new BufferGeometry(), map = new CanvasTexture(canvas);
    geometry.setAttribute('position', new Float32BufferAttribute(position, 3)); geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    map.colorSpace = SRGBColorSpace; map.anisotropy = 8;
    const mesh = new Mesh(geometry, new MeshBasicMaterial({ map, color: '#e4e4e4' }));
    mesh.matrixAutoUpdate = false;
    return mesh;
  }

  private text(text: string, look: SignLook): Text {
    const key = `${look.back}|${look.front}|${text}`;
    let t = this.texts.get(key);
    if (!t) {
      ruler ??= document.createElement('canvas').getContext('2d')!; ruler.font = FONT;
      const lines = text.split('\n');
      this.texts.set(key, t = { look, lines, width: Math.min(1016, Math.ceil(Math.max(...lines.map(l => ruler!.measureText(l).width)) + 40)), x: 0, y: 0 });
    }
    return t;
  }
}
/** Free a mesh made by `finish`. */
export function dropSheet(mesh: Mesh): void { const m = mesh.material as MeshBasicMaterial; m.map?.dispose(); m.dispose(); mesh.geometry.dispose(); }
