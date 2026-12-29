// Goes through the first screen, looking around with the mouse, the sky and the music in the built game, and takes pictures.
//   npm run build && npm run menu
// The songs are short tones written into dist/music for the time of the check; public/music is not touched.
import { existsSync, mkdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { takeChrome } from './chrome-lock.mjs';

const out = 'production/evidence', folder = 'dist/music';
mkdirSync(out, { recursive: true }); mkdirSync(folder, { recursive: true });
/** A quiet tone as a WAV file. */
function tone(seconds, hz) {
  const n = Math.round(seconds * 8000), b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / 8000 * hz * 6.283) * 2000), 44 + i * 2);
  return b;
}
const songs = { 'zz thử 1 - Hà Nội đêm mưa.wav': tone(20, 330), 'zz thử 2 #100% & [chill].wav': tone(30, 440), 'zz thử 3_hỏng.mp3': Buffer.from('not a song') }, added = 'zz thử 4 thêm sau.wav';
const tidy = () => { for (const f of [...Object.keys(songs), added]) if (existsSync(`${folder}/${f}`)) unlinkSync(`${folder}/${f}`); };

const release = await takeChrome();
let server, browser;
const report = {}, problems = [];
const check = (name, ok, seen) => { report[name] = ok ? 'ok' : { wrong: seen }; if (!ok) problems.push(name); };
try {
  server = await preview({ preview: { port: 5196, strictPort: false }, logLevel: 'error' });
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } }), url = server.resolvedUrls.local[0];
  const open = async (query = '?dev&home') => {
    const page = await context.newPage();
    page.on('console', m => { if (['error', 'warning'].includes(m.type())) problems.push(m.text()); });
    page.on('pageerror', e => problems.push(String(e)));
    await page.goto(url + query);
    if (query) await page.waitForFunction(() => window.game, null, { timeout: 60000 });
    return page;
  };
  let page = await open();
  const wait = ms => page.waitForTimeout(ms), shot = name => page.screenshot({ path: `${out}/${name}.png` });
  const state = () => page.evaluate(() => {
    const g = window.game, c = g.camera.camera.position, m = g.music;
    return { menu: g.menu.open, s: g.car.s, kmh: g.car.speed * 3.6, level: g.car.level, car: g.car.spec.name, weather: g.clock.weather, hour: g.clock.hour, locked: g.mouse.locked, around: Math.atan2(c.x - g.car.x, c.z - g.car.z) - g.car.heading,
      cruising: g.cruising, songs: m.songs.map(s => s.title), song: m.song?.title ?? null, playing: m.playing, time: m.player.currentTime, volume: m.player.volume };
  });
  const turned = (a, b) => Math.abs(Math.atan2(Math.sin(a.around - b.around), Math.cos(a.around - b.around)));
  const settled = () => page.waitForFunction(() => window.game.settled, null, { timeout: 30000 });

  // The first screen, tab by tab.
  await settled(); await wait(600); await shot('home');
  let a = await state(), b;
  check('waits on the first screen', a.menu && a.kmh < 0.1, a);
  for (const tab of ['sky', 'music', 'setup', 'keys']) { await page.click(`[data-tab=${tab}]`); await wait(250); await shot(`home-${tab}`); }
  await page.setViewportSize({ width: 1100, height: 620 }); await page.click('[data-tab=keys]'); await wait(200); await shot('home-small');
  const cut = await page.evaluate(() => { const r = document.querySelector('[data-go=drive]').getBoundingClientRect(); return r.bottom > innerHeight || r.right > innerWidth; });
  check('fits a small window', !cut, cut);
  await page.setViewportSize({ width: 1920, height: 1080 });
  // Choices.
  await page.click('[data-tab=trip]'); await page.click('[data-car=lamborghini]'); await page.waitForFunction(() => /Lam/.test(window.game.car.spec.name), null, { timeout: 20000 });
  await page.click('[data-level=ground]'); await page.click('[data-place="6"]'); await wait(300); b = await state();
  check('a start is shown behind the menu', b.menu && b.level === 'ground' && Math.abs(b.s - a.s) > 300, b);
  await page.click('[data-tab=sky]'); await page.click('[data-weather=rain]'); await page.click('[data-time=night]'); await settled(); await wait(9000); await shot('home-rain-night'); b = await state();
  check('weather and night chosen', b.weather === 'rain' && (b.hour > 19 || b.hour < 5), b);
  // Songs dropped into the folder.
  for (const [name, data] of Object.entries(songs)) writeFileSync(`${folder}/${name}`, data);
  await page.click('[data-tab=music]'); await wait(300); b = await state(); await shot('home-songs');
  check('songs are listed', b.songs.length >= 3 && b.songs.some(t => t.includes('#100% & [chill]')), b.songs);
  await page.focus('[data-set=music]'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await wait(100);
  check('volume by keyboard', (await state()).volume < b.volume, await state());
  // Others on the road: by the row in the menu; none while driving here, or one of them would be hit.
  const others = async amount => { await page.click(`[data-traffic=${amount}]`); await wait(100); return page.evaluate(() => window.game.traffic.count); };
  await page.click('[data-tab=trip]'); const counts = []; for (const amount of ['light', 'normal', 'busy']) counts.push(await others(amount));
  await shot('home-busy'); counts.push(await others('none')); check('the amount of traffic is chosen', counts[0] > 0 && counts[0] < counts[1] && counts[1] < counts[2] && counts[3] === 0, counts);
  // Setting off.
  await page.click('[data-tab=trip]'); await page.click('[data-go=drive]'); await page.waitForFunction(() => !window.game.arriving, null, { timeout: 15000 }); await wait(1200); a = await state();
  check('sets off with music', !a.menu && a.playing, a); check('the mouse is caught', a.locked, a.locked);
  // Only for the check: from the first of its own songs on.
  await page.evaluate(() => { const m = window.game.music; m.play(m.songs.findIndex(s => s.title.startsWith('zz thử 1'))); });
  await wait(900); a = await state(); await wait(500); b = await state();
  check('the song runs', b.time > a.time && b.song.includes('Hà Nội'), b);
  writeFileSync(`${folder}/${added}`, tone(2, 550));
  await page.evaluate(() => { window.game.music.player.currentTime = 19.5; }); await wait(1500); b = await state();
  check('the next song follows by itself', b.playing && b.song.includes('#100%'), b);
  check('a song added while driving turns up', b.songs.some(t => t.includes('thêm sau')), b.songs);
  await page.keyboard.press('Period'); await wait(1200); b = await state(); check('a broken file is passed over', b.playing && b.song.includes('thêm sau'), b);
  await page.keyboard.press('KeyK'); await wait(200); b = await state(); check('K stops', !b.playing, b);
  await page.keyboard.press('Comma'); await wait(500); b = await state(); check('comma goes back', b.playing || b.song !== null, b);
  // The mouse turns the camera with no button held, standing and driving.
  await page.mouse.move(900, 500); await wait(300); a = await state();
  await page.mouse.move(1250, 500, { steps: 12 }); await wait(150); b = await state(); check('the mouse turns the camera', turned(a, b) > 0.4, turned(a, b));
  await page.keyboard.down('KeyW'); await wait(2500); await page.mouse.move(900, 520, { steps: 12 }); await wait(120); await shot('drive-rain-night'); a = await state();
  await page.mouse.move(600, 520, { steps: 12 }); await wait(120); b = await state(); check('and while driving', turned(a, b) > 0.3 && b.kmh > 40, [turned(a, b), b.kmh]);
  await page.keyboard.up('KeyW');
  // Weather and time by key: how long until it can be seen.
  const seen = [];
  for (let i = 0; i < 5; i++) { await page.keyboard.press('KeyO'); await wait(100); seen.push((await state()).weather); }
  check('O goes through every weather', new Set(seen).size === 5, seen);
  a = await state(); await page.keyboard.press('KeyI'); await wait(5000); b = await state(); check('I winds the clock on', Math.abs(b.hour - a.hour) > 1, [a.hour, b.hour]);
  // Pause: Esc, or the pointer let go by the browser.
  await page.keyboard.press('Escape'); await wait(400); a = await state(); await shot('pause'); await wait(600); b = await state();
  check('Esc pauses', a.menu && b.menu && Math.abs(a.s - b.s) < 0.01, [a.menu, b.menu, b.s - a.s]);
  await page.keyboard.press('Escape'); await wait(400); check('Esc goes on', !(await state()).menu, null);
  await wait(1500); await page.keyboard.press('KeyB'); await wait(200); await page.evaluate(() => document.exitPointerLock()); await wait(300); check('losing the pointer pauses', (await state()).menu, null);
  await page.click('[data-go=sightsee]'); await wait(1500); b = await state(); check('sightseeing from the menu', b.cruising && !b.menu, b);
  // Settings outlive the page, without ?dev.
  await page.close(); page = await open(''); await page.waitForSelector('#menu:not([hidden])', { timeout: 60000 });
  const kept = await page.evaluate(() => ({ stored: JSON.parse(localStorage.getItem('vd3.settings')), night: document.querySelector('#menu [data-time][aria-pressed=true]')?.dataset.time }));
  check('settings are kept', kept.stored.music < 0.7 && kept.stored.traffic === 'none' && kept.night !== 'auto', kept);
  await page.close();
} finally { tidy(); await browser?.close(); await server?.close(); release(); }
report.problems = [...new Set(problems)];
writeFileSync(`${out}/menu-check.json`, JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
if (report.problems.length) process.exitCode = 1;
