// Pictures of the built game from any place, for comparing with real photographs.
//   npx vite build && node tools/shot.mjs shots.json out-folder
// shots.json: a list of
//   { "name": "a", "drive": [s, d, dir, high, "chase"|"far"|"hood"|"driver"], "yaw": 0 }    the game's own cameras
//   { "name": "b", "eye": [x, y, z], "look": [x, y, z], "fov": 50 }                        world metres, y up
//   { "name": "c", "at": [s, d, y], "look": [x, y, z], "fov": 50 }                         eye given in road coordinates
// "toward": [s, d, y] in place of "look" gives the target in road coordinates too.
// "hud": true keeps the names and the dials; "size": [w, h] sets the picture (default 1600 x 900).
// "sky": ["rain", 21] sets the weather (src/config/sky.json) and the hour; default clear, 15.5.
// "quality": "low"|"medium"|"high" (default high) and "keys": ["KeyG"], pressed one after the other before the picture.
// Only one Chrome runs at a time on this machine: the script waits for its turn.
import { mkdirSync, readFileSync } from 'node:fs';
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { takeChrome } from './chrome-lock.mjs';

const [file, out = '.'] = process.argv.slice(2), shots = JSON.parse(readFileSync(file, 'utf8'));
mkdirSync(out, { recursive: true });
const release = await takeChrome();
let server, browser;
try {
  server = await preview({ preview: { port: 5300, strictPort: false }, logLevel: 'error' });
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) console.log('console:', m.text()); });
  page.on('pageerror', e => console.log('page error:', String(e)));
  await page.addInitScript(() => localStorage.setItem('vd3.quality', 'high'));
  await page.goto(`${server.resolvedUrls.local[0]}?dev&car=porsche`);
  await page.waitForFunction(() => window.game, null, { timeout: 60000 });
  for (const shot of shots) {
    const [width, height] = shot.size ?? [1600, 900];
    await page.setViewportSize({ width, height });
    await page.evaluate(q => {
      const { game } = window;
      game.help(false); game.setQuality(q.quality ?? 'high');
      const [weather, hour] = q.sky ?? ['clear', 15.5]; game.clock.setWeather(weather, true); game.clock.hour = hour;
      document.getElementById('hud').style.display = document.getElementById('labels').style.display = q.hud ? '' : 'none';
      if (q.drive) { game.photo(null); game.put(...q.drive); if (q.yaw) game.camera.drag(q.yaw, 0); return; }
      const eye = q.eye ?? (([s, d, y]) => { const p = game.track.route.toWorld(s, d); return [p.x, y, p.z]; })(q.at);
      game.photo(eye, q.toward ? (([s, d, y]) => { const p = game.track.route.toWorld(s, d); return [p.x, y, p.z]; })(q.toward) : q.look, q.fov ?? 50);
    }, shot);
    // Two frames for the new place to be noticed, then until its houses and landmarks stand.
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    await page.waitForFunction(() => window.game.settled, null, { timeout: 30000 }).catch(() => console.log(`${shot.name}: still loading after 30 s`));
    await page.waitForTimeout(shot.sky ? 1500 : 400);
    for (const key of shot.keys ?? []) { await page.keyboard.press(key); await page.waitForTimeout(350); }
    await page.screenshot({ path: `${out}/${shot.name}.png` });
    const { calls, triangles } = await page.evaluate(() => { const { calls, triangles } = window.game.renderer.info.render; return { calls, triangles }; });
    console.log(`${out}/${shot.name}.png  draw calls ${calls}, triangles ${triangles}`);
  }
} finally {
  await browser?.close(); await server?.close();
  release();
}
