// Drives the built game at places along the whole road, by day and by night: pictures, frame times and what the
// traffic and the street life cost.   npx vite build && node tools/traffic-drive.mjs [out-folder]
import { mkdirSync, writeFileSync } from 'node:fs';
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { takeChrome } from './chrome-lock.mjs';

const out = process.argv[2] ?? 'shots';
mkdirSync(out, { recursive: true });
// name, station, metres right of the middle, direction, up on the main road
const PLACES = [['thanglong', -7700, 6.875, 1, true], ['phamvandong', -3600, 24.75, 1, false], ['maidich', 60, 24.75, 1, false], ['nguyenxien', 5600, 24.75, 1, false],
  ['linhdam', 9900, 6.875, 1, true], ['phapvan', 11900, 6.875, 1, true], ['yenso', 14000, 24.75, -1, false], ['thanhtri', 17600, 6.875, 1, true]];
const release = await takeChrome(), report = { places: {}, problems: [] };
let server, browser;
try {
  server = await preview({ preview: { port: 5345, strictPort: false }, logLevel: 'error' });
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) report.problems.push(m.text()); });
  page.on('pageerror', e => report.problems.push(String(e)));
  await page.addInitScript(() => localStorage.setItem('vd3.quality', 'high'));
  await page.goto(`${server.resolvedUrls.local[0]}?dev&car=porsche`);
  await page.waitForFunction(() => window.game?.traffic && window.game.settled, null, { timeout: 90000 });
  for (const [light, hour] of [['day', 15.5], ['night', 21]]) for (const [name, ...at] of PLACES) {
    const jump = await page.evaluate(async ([at, hour]) => {
      const { game } = window; game.cruise(false); game.help(false); game.setQuality('high'); game.clock.setWeather('clear', true); game.clock.hour = hour;
      const from = performance.now(); game.put(...at); const put = performance.now() - from;
      while (!game.settled || performance.now() - from < 500) await new Promise(r => requestAnimationFrame(r));
      return { put: Math.round(put), settled: Math.round(performance.now() - from) };
    }, [at, hour]);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${out}/${name}-${light}.png` });
    const drive = await page.evaluate(async () => {
      const { game } = window, frames = [], work = []; let calls = 0, triangles = 0, last = performance.now(), most = 0, fewest = Infinity;
      game.cruiseSpeed = 100; game.cruise(true); if (game.street) game.street.longest = 0;
      const end = last + 8000;
      while (last < end) {
        const now = await new Promise(r => requestAnimationFrame(r)); frames.push(now - last); last = now; work.push(game.work);
        calls = Math.max(calls, game.renderer.info.render.calls); triangles = Math.max(triangles, game.renderer.info.render.triangles);
        most = Math.max(most, game.traffic.count); fewest = Math.min(fewest, game.traffic.count);
      }
      const at = (a, q) => +a.sort((x, y) => x - y)[Math.floor((a.length - 1) * q)].toFixed(1);
      return { p50: at(frames, 0.5), p95: at(frames, 0.95), worst: at(frames, 1), over50: frames.filter(f => f > 50).length, script95: at(work, 0.95), calls, triangles, traffic: [fewest, most], streetStep: +(game.street?.longest ?? 0).toFixed(1), kmh: Math.round(game.car.speed * 3.6), s: Math.round(game.car.s) };
    });
    await page.screenshot({ path: `${out}/${name}-${light}-driven.png` });
    report.places[`${name}-${light}`] = { ...jump, ...drive };
    console.log(name, light, JSON.stringify(report.places[`${name}-${light}`]));
  }
  await page.evaluate(() => { window.game.cruise(false); window.game.put(60, 6.875, 1, true); window.game.help(false); window.game.openMenu(true); });
  await page.waitForTimeout(1200); await page.screenshot({ path: `${out}/menu-places.png` });
} finally { await browser?.close(); await server?.close(); release(); }
report.problems = [...new Set(report.problems)];
writeFileSync(`${out}/traffic-drive.json`, JSON.stringify(report, null, 1));
console.log('problems', JSON.stringify(report.problems.slice(0, 10)));
