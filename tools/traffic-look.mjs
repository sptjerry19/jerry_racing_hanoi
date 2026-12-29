// Close pictures of every model in public/traffic as it drives in the built game, at the three levels of detail.
//   npx vite build && node tools/traffic-look.mjs [out-folder] [hour] [part of a file name]
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { takeChrome } from './chrome-lock.mjs';

const [out = 'production/evidence/traffic', hour = '10.5', only = ''] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const release = await takeChrome();
let server, browser;
try {
  server = await preview({ preview: { port: 5330, strictPort: false }, logLevel: 'error' });
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) console.log('console:', m.text()); });
  page.on('pageerror', e => console.log('page error:', String(e)));
  await page.goto(`${server.resolvedUrls.local[0]}?dev`);
  await page.waitForFunction(() => window.game?.traffic && window.game.settled, null, { timeout: 60000 });
  await page.evaluate(h => { const { game } = window; game.clock.hour = Number(h); game.put(2300, 6.875, 1, true); for (const id of ['hud', 'labels']) document.getElementById(id).style.display = 'none'; game.loop.timeScale = 0; }, hour);
  const models = await page.evaluate(() => window.game.crowd.drawn.map(({ model }) => ({ file: model.file, ...model.body, height: model.height, triangles: [0, 1, 2].map(k => model.parts.reduce((n, p) => n + p.levels[k].index.count / 3, 0)) })));
  for (const [i, m] of models.entries()) {
    if (!m.file.includes(only)) continue;
    console.log(`${m.file}: ${m.kind}, ${m.length.toFixed(2)} x ${m.width.toFixed(2)} x ${m.height.toFixed(2)} m, triangles ${m.triangles.join(' / ')}`);
    for (const [name, far, side, fov] of [['near', 7, 1, 45], ['back', 7, -1, 45], ['middle', 60, -0.8, 7]]) {
      await page.evaluate(([i, far, side, fov]) => {
        const { game } = window, t = game.traffic, m = t.lanes.flat().filter(q => q.model === i).map(q => [q, t.place(q, 0, {})]).filter(([, p]) => p.d > 0).sort((a, b) => Math.abs(a[1].s - 2300) - Math.abs(b[1].s - 2300)).map(([, p]) => p).find((p, _, all) => { let near = 0; t.near(p, 13, () => near++); return near < 2; }) ?? t.place(t.lanes.flat().find(q => q.model === i), 0, {});
        const a = m.heading + (side > 0 ? 0.6 : Math.PI + 0.6 * Math.abs(side));
        game.photo([m.x + Math.sin(a) * far, m.y + (far > 20 ? 4 : 1.6), m.z + Math.cos(a) * far], [m.x, m.y + 0.6, m.z], fov);
      }, [i, far, side, fov]);
      await page.waitForTimeout(250); await page.waitForFunction(() => window.game.settled, null, { timeout: 20000 }).catch(() => {}); await page.waitForTimeout(100);
      await page.screenshot({ path: `${out}/${m.file.replace(/\.glb$/, '')}-${name}.png` });
    }
  }
} finally { await browser?.close(); await server?.close(); release(); }
