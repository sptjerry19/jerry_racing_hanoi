// Frame times, drawing work, memory and tile loading of the built game, on this machine.
//   npx vite build && node tools/perf.mjs          about a minute: one drive of 12 s per scene
//   node tools/perf.mjs --full                     3 drives of 60 s after 10 s of warm-up per scene, and cold loads
//   --quality low|medium|high (default high)       --only empty|porsche|lamborghini
//   --traffic none|light|normal|busy (default normal)
//   --sky rain,21 (weather and hour; default clear,15.5), or --sky changing: another weather every 2 s while the hours fly
// Chrome, 1920 x 1080, pixel ratio 1. Scenes: the map without a car model, then with each car. The drives cover
// kilometres of road, on the elevated road, the road below and over the ramps. Writes production/evidence/perf.json.
// "late" counts tiles that the car came within 100 m of before their houses had facades: it should be 0.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { takeChrome } from './chrome-lock.mjs';

const args = process.argv.slice(2), after = name => args[args.indexOf(name) + 1], full = args.includes('--full');
const quality = args.includes('--quality') ? after('--quality') : 'high', only = args.includes('--only') ? after('--only') : null;
const others = args.includes('--traffic') ? after('--traffic') : 'normal';
const sky = args.includes('--sky') ? after('--sky') : 'clear,15.5';
const [seconds, warm] = full ? [60, 10] : [12, 2];
const drives = [['deck', 200, 300], ['ground', 120, 2900], ['tour', 100, 2300]].slice(0, full ? 3 : 1);
const scenes = ['empty', 'porsche', 'lamborghini'].filter(s => !only || s === only);
const release = await takeChrome(full ? 30 : 9), began = Date.now();
const report = { quality, sky, traffic: others, target: '95% of frames within 16.7 ms', mode: full ? '3 x 60 s' : '1 x 12 s', scenes: {}, problems: [] };
let server, browser;
const open = async (scene, net) => {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 }), page = await context.newPage();
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) report.problems.push(`${scene}: ${m.text()}`); });
  page.on('pageerror', e => report.problems.push(`${scene}: ${e}`));
  if (net) { const cdp = await context.newCDPSession(page); await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: net.ms, downloadThroughput: net.mbit * 125000, uploadThroughput: net.mbit * 125000 }); }
  await page.addInitScript(q => localStorage.setItem('vd3.quality', q), quality);
  await page.goto(`${server.resolvedUrls.local[0]}?dev&${scene === 'empty' ? 'empty' : `car=${scene}`}`);
  await page.waitForFunction(() => window.game, null, { timeout: 120000 });
  await page.evaluate(sky => {
    const { game } = window, [weather, hour] = sky.split(',');
    if (hour) { game.clock.setWeather(weather, true); game.clock.hour = Number(hour); return; }
    setInterval(() => game.clock.nextWeather(), 2000); setInterval(() => { game.clock.hour += 0.05; }, 20);
  }, sky);
  await page.bringToFront();
  return { page, context };
};
/** Seconds until the car can be driven, with nothing in the cache. */
const cold = async net => {
  const { page, context } = await open('porsche', net);
  const result = await page.evaluate(() => ({ playableSeconds: +(window.readyAfter / 1000).toFixed(2), kilobytes: Math.round(performance.getEntriesByType('resource').reduce((a, r) => a + r.transferSize, 0) / 1000), tilesStanding: window.game.tiles.progress }));
  await context.close();
  return result;
};
const drive = (page, [name, kmh, from]) => page.evaluate(([name, kmh, from, seconds, warm]) => new Promise(done => {
  const { game } = window, { info } = game.renderer, { tiles } = game, times = [], work = [];
  game.help(false); game.cruise(false); game.camera.view = 'chase'; game.demo(name, kmh, from);
  const count = () => ({ late: tiles.late, errors: tiles.loader.stats.errors, delays: tiles.delays.length });
  let before = count();
  let start = 0, last = 0, calls = 0, triangles = 0, metres = 0, s = game.car.s;
  const t0 = performance.now(), sorted = list => { const a = [...list].sort((x, y) => x - y); return (p, digits = 1) => +(a[Math.floor((a.length - 1) * p)] ?? 0).toFixed(digits); };
  const tick = now => {
    metres += Math.abs(game.car.s - s); s = game.car.s;
    if (now - t0 > warm * 1000) { if (!start) { start = now; before = count(); game.jobs.worst = 0; } if (last) { times.push(now - last); work.push(game.work); } last = now; calls = Math.max(calls, info.render.calls); triangles = Math.max(triangles, info.render.triangles); }
    if (!start || now - start < seconds * 1000) return requestAnimationFrame(tick);
    const q = sorted(times), w = sorted(work), d = sorted(tiles.delays.slice(before.delays));
    done({
      road: name, kmh, metres: Math.round(metres), frames: times.length, p50: q(0.5), p95: q(0.95), p99: q(0.99), worst: q(1),
      // A screen of 60 Hz shows a frame every 16.7 ms, give or take a few tenths; one that came later missed its turn.
      onTimePercent: +(times.filter(t => t < 17.7).length / times.length * 100).toFixed(2), scriptP95: w(0.95), scriptWorst: w(1), longestJob: +game.jobs.worst.toFixed(1),
      calls, triangles, heapMB: Math.round(performance.memory.usedJSHeapSize / 1e6), geometries: info.memory.geometries, textures: info.memory.textures,
      tiles: { shown: tiles.delays.length - before.delays, delayMedian: d(0.5, 2), delayWorst: d(1, 2), errors: tiles.loader.stats.errors - before.errors, failures: tiles.loader.stats.failures, late: tiles.late - before.late },
    });
  };
  requestAnimationFrame(tick);
}), [name, kmh, from, seconds, warm].flat());
/** Whole time of one frame until the graphics card has finished it, at a few places, ms. Not held back by the screen's rhythm. */
const cost = page => page.evaluate(async q => {
  const out = {};
  for (const [name, s, high] of [['Keangnam', 1450, true], ['Trung Hòa', 3050, true], ['phố nhà ống', 5750, false]]) {
    const { game } = window; game.put(s, high ? 6.45 : 24.8, 1, high);
    await new Promise(r => setTimeout(r, 300)); while (!game.settled) await new Promise(r => setTimeout(r, 50));
    out[name] = +game.measure(q).toFixed(1);
  }
  return out;
}, quality);
try {
  server = await preview({ preview: { port: 5320, strictPort: false }, logLevel: 'error' });
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] });
  report.coldLoad = { local: await cold(null), '20 Mbit/s, 40 ms': await cold({ mbit: 20, ms: 40 }) };
  for (const scene of scenes) {
    const { page, context } = await open(scene); await page.waitForFunction(() => window.game.crowdReady, null, { timeout: 60000 }); await page.evaluate(a => { window.game.traffic.fill(a); }, others);
    const result = report.scenes[scene] = { drives: [] };
    report.gpu ??= await page.evaluate(() => { const g = window.game.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER); });
    for (const d of drives) result.drives.push(await drive(page, d));
    result.wholeFrameMs = await cost(page);
    await context.close();
  }
  if (full) {
    // Tiles over a slow line, at the speed of a fast car.
    const { page, context } = await open('porsche', { mbit: 20, ms: 40 });
    report.slowLine = await drive(page, ['deck', 200, 300]); await context.close();
  }
} finally { await browser?.close(); await server?.close(); release(); }
report.tookSeconds = Math.round((Date.now() - began) / 1000);
report.problems = [...new Set(report.problems)];
mkdirSync('production/evidence', { recursive: true });
writeFileSync(`production/evidence/perf${full ? '-full' : ''}${sky === 'clear,15.5' ? '' : `-${sky.replace(',', '-')}`}${others === 'normal' ? '' : `-${others}`}.json`, JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
