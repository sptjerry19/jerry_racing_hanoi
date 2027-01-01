// Drives off, then goes to another tab and to another window, as Alt+Tab does: the car has to go on by itself, and the player gets it back.
//   npm run build && npm run away
import { mkdirSync, writeFileSync } from 'node:fs';
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { takeChrome } from './chrome-lock.mjs';

const out = 'production/evidence';
mkdirSync(out, { recursive: true });
const release = await takeChrome();
let server, browser;
const report = {}, problems = [];
const check = (name, ok, seen) => { console.error(ok ? 'ok   ' : 'WRONG', name); report[name] = { ok: !!ok, seen }; if (!ok) problems.push(name); };
try {
  server = await preview({ preview: { port: 5197, strictPort: false }, logLevel: 'error' });
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const context = await browser.newContext({ viewport: { width: 960, height: 540 } });
  // A Chrome without a window never hides a page, so `outOfSight` does to it what Chrome does to a hidden one: no frames, and timers of a second at least. Workers are left alone, as there.
  await context.addInitScript(() => {
    let out = location.search.includes('hidden'); const later = window.setTimeout.bind(window), every = window.setInterval.bind(window), frame = window.requestAnimationFrame.bind(window), held = [];
    window.setTimeout = (f, ms = 0, ...a) => later(f, out ? Math.max(1000, ms) : ms, ...a); window.setInterval = (f, ms = 0, ...a) => every(f, out ? Math.max(1000, ms) : ms, ...a);
    window.requestAnimationFrame = f => frame(t => { if (out) held.push(f); else f(t); });
    Object.defineProperty(document, 'hidden', { get: () => out, configurable: true });
    document.hasFocus = () => window.focused ?? !out;
    window.outOfSight = on => { out = on; if (!on) for (const f of held.splice(0)) window.requestAnimationFrame(f); if (on) document.exitPointerLock(); window.dispatchEvent(new Event(on ? 'blur' : 'focus')); document.dispatchEvent(new Event('visibilitychange')); };
    window.otherWindow = on => { window.focused = !on; if (on) document.exitPointerLock(); window.dispatchEvent(new Event(on ? 'blur' : 'focus')); };
  });
  const open = async query => {
    const page = await context.newPage(), t0 = Date.now();
    page.on('console', m => { if (['error', 'warning'].includes(m.type())) problems.push(m.text()); });
    page.on('pageerror', e => problems.push(String(e)));
    await page.goto(server.resolvedUrls.local[0] + query, { waitUntil: 'commit' });
    await page.waitForFunction(() => window.game, null, { timeout: 60000, polling: 100 });
    return { page, seconds: (Date.now() - t0) / 1000 };
  };
  const seen = await open('?dev&home'), { page } = seen, wait = ms => new Promise(r => setTimeout(r, ms));
  await page.waitForFunction(() => window.game.crowdReady, null, { timeout: 60000, polling: 100 });
  const state = () => page.evaluate(() => { const g = window.game; return { s: +g.car.s.toFixed(1), kmh: Math.round(g.car.speed * 3.6), d: +g.car.d.toFixed(1), menu: g.menu.open, locked: g.mouse.locked, pilot: !!g.pilot, cruising: g.cruising, frames: g.renderer.info.render.frame }; });
  const driveOff = async () => {
    if ((await state()).menu) await page.click('[data-go=drive]');
    await page.waitForFunction(() => !window.game.arriving, null, { timeout: 15000 });
    await page.evaluate(() => { window.game.traffic.fill('normal'); window.game.put(1000, 6.875, 1, true); });
    await page.keyboard.down('KeyW'); await wait(2500);
  };
  const outOfSight = on => page.evaluate(o => window.outOfSight(o), on), otherWindow = on => page.evaluate(o => window.otherWindow(o), on);
  const over = async ms => { await wait(500); const a = await state(); await wait(ms); return [a, await state()]; };

  await driveOff(); check('the mouse is caught at first', (await state()).locked, null);
  await outOfSight(true); let [a, b] = await over(5000);
  check('a hidden page drives on', !b.menu && b.pilot && b.s - a.s > 50 && b.kmh > 15, [a, b]);
  check('nothing is drawn meanwhile', b.frames === a.frames, b.frames - a.frames);
  await page.keyboard.up('KeyW'); await outOfSight(false); [a, b] = await over(800);
  check('it still drives when the player comes back', !b.menu && b.pilot && b.s > a.s && b.frames > a.frames, [a, b]);
  await page.keyboard.down('KeyA'); await wait(150); await page.keyboard.up('KeyA'); await wait(150); b = await state();
  check('a key takes the wheel again', !b.pilot && !b.menu, b);

  await driveOff(); await otherWindow(true); await page.keyboard.up('KeyW'); [a, b] = await over(3000);
  check('another window over a page in sight: drives on, no menu', !b.menu && b.pilot && b.s - a.s > 30, [a, b]);
  // The browser may forget to say that the player is back: the first key tells.
  await page.evaluate(() => { window.focused = true; }); await page.keyboard.down('KeyD'); await wait(200); await page.keyboard.up('KeyD'); await wait(100); b = await state();
  check('the first key counts even without a focus event', !b.pilot && !b.menu, b);

  await page.keyboard.press('KeyP'); await wait(1500); await outOfSight(true); [a, b] = await over(3500);
  check('sightseeing goes on in a hidden page', b.cruising && b.s - a.s > 20, [a, b]);
  await outOfSight(false); await page.keyboard.press('KeyP'); await page.evaluate(() => window.game.put(1000, 6.875, 1, true)); await outOfSight(true); [a, b] = await over(1500);
  check('a car that stands stays where it is', !b.pilot && Math.abs(b.s - a.s) < 0.1, [a, b]);
  await outOfSight(false); await driveOff(); await page.keyboard.up('KeyW'); await page.keyboard.press('KeyG'); await wait(300); await outOfSight(true); [a, b] = await over(1500);
  check('a paused game stays paused', b.menu && Math.abs(b.s - a.s) < 0.01, [a, b]);
  await outOfSight(false); await page.keyboard.press('Escape'); await wait(500); await page.evaluate(() => document.exitPointerLock()); await wait(400);
  check('letting the pointer go in the game itself, as Esc does, still pauses', (await state()).menu, await state());
  await page.close();
  const hidden = await open('?dev&hidden'); check('loads in a hidden page as well', hidden.seconds < seen.seconds * 3 + 5, [seen.seconds, hidden.seconds]);
} finally { await browser?.close(); await server?.close(); release(); }
report.problems = [...new Set(problems)];
writeFileSync(`${out}/away-check.json`, JSON.stringify(report, null, 1));
if (report.problems.length) { console.log(JSON.stringify(report, null, 1)); process.exitCode = 1; }
