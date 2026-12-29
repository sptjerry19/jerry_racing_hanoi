import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { mulberry32 } from '../core/rng';

function paint(size: number, metres: number, draw: (c: CanvasRenderingContext2D, random: () => number) => void): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d')!, mulberry32(7));
  const t = new CanvasTexture(canvas);
  t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(1 / metres, 1 / metres);
  t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}
/** Grain that makes speed readable. `base` and `spread` are grey levels, `tint` the share of red, green and blue. */
export const grain = (base: number, spread: number, metres: number, [r, g, b] = [1, 1, 1.01]): CanvasTexture => paint(256, metres, (c, random) => {
  const image = c.createImageData(256, 256);
  for (let i = 0; i < image.data.length; i += 4) {
    const v = base + (random() - 0.5) * spread;
    image.data[i] = v * r; image.data[i + 1] = v * g; image.data[i + 2] = v * b; image.data[i + 3] = 255;
  }
  c.putImageData(image, 0, 0);
  for (let i = 0; i < 26; i++) {
    c.fillStyle = `rgba(${random() < 0.5 ? '0,0,0' : '255,255,255'},${0.01 + random() * 0.018})`;
    c.beginPath(); c.ellipse(random() * 256, random() * 256, 8 + random() * 40, 4 + random() * 14, random() * 3, 0, 7); c.fill();
  }
});
