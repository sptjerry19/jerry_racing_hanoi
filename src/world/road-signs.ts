import { BufferGeometry, CanvasTexture, CylinderGeometry, Float32BufferAttribute, MeshBasicMaterial, MeshStandardMaterial, type Object3D, type Scene, SRGBColorSpace } from 'three';
import setup from '../config/junctions.json';
import { junctions, streets, type Track } from '../track/Track';
import { type Place, placer } from './placer';
import { still } from './road-pens';
import { SignPen, type SignLook } from './SignPen';

const GREEN: SignLook = { back: '#0b6b3a', front: '#fff' }, BLUE: SignLook = { back: '#17539c', front: '#fff' };

/** Boards beside and over the road. Destinations and names come from the map; the boards for turning back are the game's own. */
export function drawSigns(scene: Scene, track: Track): void {
  const { data, route } = track, { from: first, to: last } = route, { deck, ground } = data, pen = new SignPen(), limits = new LimitSigns(track);
  const poles: Place[] = [], arms: Place[] = [], steel = new MeshStandardMaterial({ color: '#9aa1a5', metalness: 0.4, roughness: 0.5 });
  // The right-hand side carries traffic towards larger s, the left-hand side the other way.
  const board = (text: string, look: SignLook, s: number, side: number, d: number, y: number, height: number, both = false) => {
    const at = route.toWorld(s, side * d), h = at.heading;
    pen.board(text, look, { x: at.x, y, z: at.z, nx: -Math.sin(h) * side, nz: -Math.cos(h) * side }, height, both);
  };
  const pole = (s: number, side: number, d: number, y: number, height: number) => poles.push({ s: s + side * 0.12, d: side * d, y, scale: [1, height, 1] });
  const edge = deck.halfWidth + 0.25;

  for (const [s, side] of [[last - 300, 1], [last - 140, 1], [first + 300, -1], [first + 140, -1]]) { const y = track.deckY(s) + deck.barrier; board('QUAY ĐẦU ↶', BLUE, s, side, edge + 1.3, y + 3, 1.5); pole(s, side, edge, y, 3.7); }
  for (const ramp of track.ramps) {
    const { side, dir, to } = ramp;
    if (side === dir) {
      // An arm reaching over the road, where the ramp begins.
      const s = ramp.start - dir * 3, y = track.deckY(s), text = `↘ ${to.join('\n') || 'Lối ra'}`, height = 1.15 * Math.max(1, to.length);
      board(text, GREEN, s, side, 9.3, y + 6.4, height);
      const on = setup.through.find(t => t.side === side && t.ramp === ramp.start);
      if (on) board(`↑ ${on.text}`, GREEN, s, side, 3.4, y + 6.4, 1.15);
      pole(s, side, edge, y + deck.barrier, 6); arms.push({ s: s + side * 0.12, d: side * edge, y: y + 6.4, scale: [1, on ? 10 : 5, 1], turn: side > 0 ? 0 : Math.PI });
      limits.add(setup.speed.ramp, ramp.start + dir * (data.ramp.gap + 12), side, deck.halfWidth + ramp.width + 0.2, track.rampY(ramp, ramp.start + dir * (data.ramp.gap + 12)) + deck.barrier);
    } else {
      const s = ramp.start + dir * (ramp.length + 4);
      board('Đường cao tốc\nVành đai 3   CT.37', BLUE, s, side, deck.halfWidth, 4, 2); pole(s, side, deck.halfWidth, 0, 5);
      limits.add(setup.speed.deck, ramp.start - dir * 60, side, edge, track.deckY(ramp.start) + deck.barrier);
    }
  }
  limits.add(setup.speed.deck, first + 420, 1, edge, track.deckY(first + 420) + deck.barrier);
  limits.add(setup.speed.deck, last - 420, -1, edge, track.deckY(last - 420) + deck.barrier);
  // A street's name stands just short of its mouth, where the trees of the pavement leave a gap.
  for (const c of streets.corners) {
    if (!track.roadAt(c.s)) continue;
    const mouth = junctions.mouths.find(m => m.side === c.side && c.s > m.s0 - 6 && c.s < m.s1 + 6), s = mouth ? (c.side > 0 ? mouth.s0 - 1.2 : mouth.s1 + 1.2) : c.s - c.side * 5; board(c.name, BLUE, s, c.side, ground.halfWidth - 0.8, 3.3, 0.6, true); pole(s, c.side, ground.halfWidth - 0.8, 0, 3.1); }
  pen.finish(scene);
  poles.push(...limits.finish(scene));
  const put = placer(scene, route), rod = new CylinderGeometry(0.07, 0.09, 1, 8).translate(0, 0.5, 0);
  put(rod, steel, poles);
  put(new CylinderGeometry(0.08, 0.1, 1, 8).translate(0, 0.5, 0).rotateZ(-Math.PI / 2), steel, arms.map(a => ({ ...a, scale: [a.scale![1], 1, 1] })));
}

/** Round red-rimmed speed limits: one small texture, one mesh. */
class LimitSigns {
  private readonly position: number[] = [];
  private readonly uv: number[] = [];
  private readonly numbers: number[] = [];
  private readonly poles: Place[] = [];
  constructor(private readonly track: Track) {}

  /** `y`: foot of the pole. */
  add(kmh: number, s: number, side: number, d: number, y: number): void {
    let i = this.numbers.indexOf(kmh);
    if (i < 0) i = this.numbers.push(kmh) - 1;
    const n = 24, ring = (k: number) => [Math.cos(k / n * 2 * Math.PI), Math.sin(k / n * 2 * Math.PI)];
    const put = ([a, b]: number[]) => { const p = this.track.route.toWorld(s, side * (d + a * 0.42)); this.position.push(p.x, y + 2.3 + b * 0.42, p.z); this.uv.push(i, a, b); };
    for (let k = 0; k < n; k++) { put([0, 0]); put(ring(k)); put(ring(k + 1)); }
    this.poles.push({ s: s + side * 0.08, d: side * d, y, scale: [0.6, 2.6, 0.6] });
  }
  /** Adds the boards and returns their poles. */
  finish(scene: Object3D): Place[] {
    const size = 128, count = this.numbers.length, canvas = document.createElement('canvas'), c = canvas.getContext('2d')!, uv: number[] = [];
    canvas.width = size * count; canvas.height = size;
    this.numbers.forEach((kmh, i) => {
      const x = size * (i + 0.5);
      c.fillStyle = '#c3141c'; c.fillRect(size * i, 0, size, size);
      c.fillStyle = '#fff'; c.beginPath(); c.arc(x, size / 2, size * 0.38, 0, 7); c.fill();
      c.fillStyle = '#111'; c.font = `700 ${size * 0.42}px "Segoe UI", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(kmh), x, size * 0.53);
    });
    for (let k = 0; k < this.uv.length; k += 3) uv.push((this.uv[k] + 0.5 + this.uv[k + 1] * 0.49) / count, 0.5 + this.uv[k + 2] * 0.49);
    const g = new BufferGeometry(), map = new CanvasTexture(canvas);
    g.setAttribute('position', new Float32BufferAttribute(this.position, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    map.colorSpace = SRGBColorSpace; map.anisotropy = 8;
    still(scene, g, new MeshBasicMaterial({ map, color: '#e4e4e4' }), false, false);
    return this.poles;
  }
}
