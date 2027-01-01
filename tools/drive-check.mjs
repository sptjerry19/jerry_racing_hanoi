// Opens the built game in Chrome, takes pictures, tries the controls and measures frame times while the car drives itself.
// For the thorough measurement see perf.mjs.
//   npm run build && npm run drive
import { mkdirSync, writeFileSync } from 'node:fs';
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { takeChrome } from './chrome-lock.mjs';

const out = 'production/evidence', only = process.argv[2];
mkdirSync(out, { recursive: true });
const release = await takeChrome();
const server = await preview({ preview: { port: 5193, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const problems = [];
async function open(car, prepare) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await prepare?.(page);
  page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !(prepare && /Failed to load/.test(m.text()))) problems.push(`${car}: ${m.text()}`); });
  page.on('pageerror', e => problems.push(`${car}: ${e}`));
  await page.goto(`http://localhost:5193/?dev&car=${car}`);
  await page.waitForFunction(() => window.game, null, { timeout: 40000 });
  return page;
}
const shots = [
  ['porsche', 'start', null],
  ['porsche', 'keangnam', [1330, 6.45, 1, true, 'chase']],
  ['porsche', 'driver', [3230, 6.45, 1, true, 'driver']],
  ['porsche', 'exit-sign', [2690, 6.45, 1, true, 'far']],
  ['porsche', 'ground-shops', [4300, 28.3, 1, false, 'chase']],
  ['lamborghini', 'ground', [1200, -24.8, -1, false, 'far']],
  ['lamborghini', 'khuat-duy-tien', [3420, 6.45, 1, true, 'far']],
  ['porsche', 'big-c', [3090, -24.8, -1, false, 'far']],
  ['lamborghini', 'nguyen-trai', [5300, -6.45, -1, true, 'chase']],
];
const report = {};
/** How many others are on the road: none while the keys are tried, or one of them would be hit. */
const others = (page, amount) => page.waitForFunction(() => window.game.crowdReady, null, { timeout: 40000 }).then(() => page.evaluate(a => { window.game.traffic.fill(a); }, amount));
/** Pictures and real key presses. */
async function look(car, page) {
  for (const [who, name, at] of shots) {
    if (who !== car) continue;
    if (at) await page.evaluate(a => { window.game.help(false); window.game.put(...a); }, at);
    await page.waitForTimeout(150); await page.waitForFunction(() => window.game.settled, null, { timeout: 20000 });
    await page.screenshot({ path: `${out}/${car}-${name}.png` });
  }
  const state = () => page.evaluate(() => { const g = window.game, c = g.camera.camera, a = Math.atan2(g.car.x - c.position.x, g.car.z - c.position.z) - g.car.heading; return { kmh: Math.round(g.car.speed * 3.6), d: +g.car.d.toFixed(2), impact: g.car.impact, cruising: g.cruising, pilot: g.pilot?.name ?? null, circling: +Math.atan2(Math.sin(a), Math.cos(a)).toFixed(2) }; });
  const result = report[car] = {}; await others(page, 'none');
  await page.evaluate(() => window.game.put(1000, 6.45, 1, true));
  await page.keyboard.down('KeyW'); await page.waitForTimeout(2500); result.accelerated = await state();
  await page.keyboard.down('KeyA'); await page.waitForTimeout(400); await page.keyboard.up('KeyA'); await page.waitForTimeout(1200); result.afterLeftTap = await state();
  // Turn the camera with the mouse, while driving.
  await page.mouse.move(900, 400); await page.waitForTimeout(100); await page.mouse.move(1300, 430, { steps: 8 }); await page.waitForTimeout(400);
  result.cameraTurned = await state(); await page.screenshot({ path: `${out}/${car}-look-around.png` });
  await page.waitForTimeout(3800); result.cameraBack = await state();
  await page.keyboard.up('KeyW');
  // Sightseeing from where the car is.
  await page.evaluate(() => window.game.put(1150, 6.45, 1, true)); await page.keyboard.press('KeyP');
  for (const [i, wait] of [[1, 3500], [2, 0], [3, 0]]) { if (i > 1) await page.keyboard.press('KeyC'); await page.waitForTimeout(wait || 1500); await page.screenshot({ path: `${out}/${car}-sightseeing-${i}.png` }); }
  result.sightseeing = await state();
  await page.keyboard.down('KeyD'); await page.waitForTimeout(80); await page.keyboard.up('KeyD'); result.tookTheWheel = await state();
}
/** Starts, levels, swaps, pauses, and a server that fails: each line of the result says what was seen. */
async function mechanics() {
  // Every tile fails twice before it comes.
  const failed = new Map();
  const page = await open('porsche', p => p.route('**/map/tiles/*.json*', r => { const n = failed.get(r.request().url()) ?? 0; failed.set(r.request().url(), n + 1); return n < 2 ? r.abort() : r.continue(); }));
  const result = report.mechanics = {}, wait = ms => page.waitForTimeout(ms);
  const state = () => page.evaluate(() => { const g = window.game; return { s: Math.round(g.car.s), d: +g.car.d.toFixed(1), level: g.car.level, dir: Math.cos(g.car.heading - g.track.route.frame(g.car.s).heading) > 0 ? 1 : -1, kmh: Math.round(g.car.speed * 3.6), car: g.car.spec.name, quality: g.quality, menu: g.menu.open, tiles: g.tiles.progress.join('/') }; });
  result.playableWhileTilesFail = await state();
  await page.waitForFunction(() => window.game.settled, null, { timeout: 40000 });
  result.tilesAfterRetries = { ...(await state()), errors: await page.evaluate(() => window.game.tiles.loader.stats.errors) };
  await page.unroute('**/map/tiles/*.json*'); await others(page, 'none');
  const arrived = () => page.waitForFunction(() => !window.game.arriving, null, { timeout: 10000 });
  // By keyboard: the road below, towards Mai Dich, at the third place.
  await page.evaluate(() => window.game.help(false)); await page.keyboard.press('KeyG'); await wait(100);
  await page.click('#menu [data-level=ground]'); await page.click('#menu [data-dir="-1"]');
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.focus('#menu [data-go=drive]'); await page.keyboard.press('Enter'); await arrived(); await wait(200);
  result.startByKeyboard = await state(); await page.screenshot({ path: `${out}/start-below.png` });
  await page.keyboard.press('KeyL'); await wait(100); result.levelUp = await state();
  await page.keyboard.press('KeyR'); await wait(100); result.reset = await state();
  await page.keyboard.down('KeyW'); await wait(3000); const before = await state(); await page.keyboard.press('KeyV');
  await page.waitForFunction(name => window.game.car.spec.name !== name, before.car, { timeout: 20000 }); result.swapMoving = [before, await state()]; await page.keyboard.up('KeyW');
  // A hidden tab drives on; for the browser's own way of hiding one see away-check.mjs.
  const hide = hidden => page.evaluate(h => { Object.defineProperty(document, 'hidden', { value: h, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);
  await hide(true); const s0 = (await state()).s; await wait(700); const s1 = (await state()).s; await hide(false); await wait(700); result.hiddenTab = { movedWhileHidden: s1 - s0, movedAfter: (await state()).s - s1 };
  // A gamepad: cross up opens the menu at the way out; one up is the lowest place in sight, A takes it and lands on the way out again, so down and A drive on. Then the right trigger.
  await page.evaluate(() => { const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [pad]; window.tap = async (i, ms = 80) => { pad.buttons[i] = { pressed: true, value: 1 }; await new Promise(r => setTimeout(r, ms)); pad.buttons[i] = { pressed: false, value: 0 }; await new Promise(r => setTimeout(r, 80)); }; });
  for (const button of [12, 12, 0, 13, 0]) await page.evaluate(b => window.tap(b), button);
  await arrived(); await page.evaluate(() => window.tap(7, 1500));
  result.startByGamepad = await state();
  if (result.startByGamepad.menu || result.startByGamepad.kmh < 5) problems.push(`gamepad: the drive was not taken up again: ${JSON.stringify(result.startByGamepad)}`);
  await page.keyboard.press('KeyQ'); await wait(300); result.qualityKey = { ...(await state()), kept: await page.evaluate(() => localStorage.getItem('vd3.quality')) };
  // Sightseeing on the road below, over many tiles.
  await page.evaluate(() => { window.game.put(3500, 24.8, 1, false); }); await page.keyboard.press('KeyP');
  await wait(2500); await page.screenshot({ path: `${out}/sightseeing-below.png` }); result.sightseeingBelow = await state();
  await page.close();
}
/** Frame times at 200 km/h over the part with the towers, on one level. */
async function measure(car, page, level) {
  await page.bringToFront(); await others(page, 'normal');
  const result = await page.evaluate(name => new Promise(done => {
    const { game } = window;
    game.cruise(false); game.camera.view = 'chase'; game.demo(name, 200, 1350);
    const from = game.car.s, times = [], t0 = performance.now(), info = game.renderer.info.render;
    let last = 0, calls = 0, triangles = 0;
    const tick = now => {
      if (last && now - t0 > 500) times.push(now - last);
      last = now; calls = Math.max(calls, info.calls); triangles = Math.max(triangles, info.triangles);
      if (now - t0 < 5500) return requestAnimationFrame(tick);
      times.sort((a, b) => a - b);
      const q = p => +times[Math.floor((times.length - 1) * p)].toFixed(1);
      done({ frames: times.length, medianMs: q(0.5), p95Ms: q(0.95), p99Ms: q(0.99), worstMs: q(1), calls, triangles, metres: Math.round(game.car.s - from), stillPiloted: !!game.pilot });
    };
    requestAnimationFrame(tick);
  }), level);
  await page.screenshot({ path: `${out}/${car}-moving${level === 'deck' ? '' : '-' + level}.png` });
  report[car][level] = result;
}
try {
  const cars = ['porsche', 'lamborghini'].filter(c => !only || only === c);
  // One page at a time, or they disturb each other.
  for (const car of cars) {
    const page = await open(car);
    report.gpu ??= await page.evaluate(() => { const g = window.game.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER); });
    await look(car, page);
    for (const level of ['deck', 'ground']) await measure(car, page, level);
    await page.close();
  }
  await mechanics();
} finally { await browser.close(); await server.close(); release(); }
report.problems = [...new Set(problems)];
writeFileSync(`${out}/drive-check.json`, JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
