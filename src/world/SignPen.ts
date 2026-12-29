import { BufferGeometry, CanvasTexture, Float32BufferAttribute, Mesh, MeshBasicMaterial, SRGBColorSpace, type Scene } from 'three';

const PAGE = 2048, ROW = 76;
export interface SignLook { back: string; front: string; /** Several lines are drawn one above the other. */ lines?: number }
interface Cell { page: number; u0: number; u1: number; v0: number; v1: number; aspect: number }

/** Writes many short texts into a few shared textures and lays them on boards: one draw call per texture. */
export class SignPen {
  private readonly pages: { context: CanvasRenderingContext2D; position: number[]; uv: number[] }[] = [];
  private readonly cells = new Map<string, Cell>();
  private x = PAGE;
  private y = PAGE;
  private height = 0;

  /** Width over height of a text's board. */
  aspect(text: string, look: SignLook): number { return this.cell(text, look).aspect; }

  /** A board facing (nx, nz), centred at (x, y, z). `both`: readable from behind too. */
  board(text: string, look: SignLook, at: { x: number; y: number; z: number; nx: number; nz: number }, height: number, both = false): void {
    const cell = this.cell(text, look), half = height * cell.aspect / 2, page = this.pages[cell.page];
    for (const side of both ? [1, -1] : [1]) {
      const nx = at.nx * side, nz = at.nz * side, rx = nz, rz = -nx;            // to the reader's right
      // Wall corners in city.json are rounded to 0.1 m: stay clear of the wall.
      const off = both ? 0.06 : 0.28, x = at.x + nx * off, z = at.z + nz * off;
      const corner = (r: number, up: number, u: number, v: number) => { page.position.push(x + rx * half * r, at.y + height / 2 * up, z + rz * half * r); page.uv.push(u, v); };
      corner(-1, -1, cell.u0, cell.v0); corner(1, -1, cell.u1, cell.v0); corner(1, 1, cell.u1, cell.v1);
      corner(-1, -1, cell.u0, cell.v0); corner(1, 1, cell.u1, cell.v1); corner(-1, 1, cell.u0, cell.v1);
    }
  }

  finish(scene: Scene): void {
    for (const page of this.pages) {
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new Float32BufferAttribute(page.position, 3));
      geometry.setAttribute('uv', new Float32BufferAttribute(page.uv, 2));
      const map = new CanvasTexture(page.context.canvas);
      map.colorSpace = SRGBColorSpace; map.anisotropy = 8;
      const mesh = new Mesh(geometry, new MeshBasicMaterial({ map, color: '#e4e4e4' }));
      mesh.matrixAutoUpdate = false;
      scene.add(mesh);
    }
  }

  private cell(text: string, look: SignLook): Cell {
    const key = `${look.back}|${look.front}|${text}`, known = this.cells.get(key);
    if (known) return known;
    const lines = text.split('\n'), tall = ROW * lines.length;
    const font = '600 48px "Segoe UI", system-ui, sans-serif';
    let c = this.pages.at(-1)?.context;
    if (!c) c = this.open();
    c.font = font;
    const wide = Math.max(...lines.map(l => c!.measureText(l).width)), width = Math.min(PAGE - 8, Math.ceil(wide + 40));
    if (this.x + width > PAGE) { this.x = 0; this.y += this.height; this.height = 0; }
    if (this.y + tall > PAGE) { c = this.open(); c.font = font; }
    this.height = Math.max(this.height, tall);
    const { x, y } = this;
    c.fillStyle = look.back; c.fillRect(x, y, width, tall);
    c.strokeStyle = look.front; c.globalAlpha = 0.55; c.lineWidth = 3; c.strokeRect(x + 6, y + 6, width - 12, tall - 12); c.globalAlpha = 1;
    c.fillStyle = look.front; c.textAlign = 'center'; c.textBaseline = 'middle';
    lines.forEach((l, i) => c!.fillText(l, x + width / 2, y + ROW * (i + 0.53), width - 28));
    const cell = { page: this.pages.length - 1, u0: (x + 1) / PAGE, u1: (x + width - 1) / PAGE, v0: 1 - (y + tall - 1) / PAGE, v1: 1 - (y + 1) / PAGE, aspect: width / tall };
    this.x += width;
    this.cells.set(key, cell);
    return cell;
  }
  private open(): CanvasRenderingContext2D {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = PAGE;
    const context = canvas.getContext('2d')!;
    this.pages.push({ context, position: [], uv: [] });
    this.x = this.y = this.height = 0;
    return context;
  }
}
