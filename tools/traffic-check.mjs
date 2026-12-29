// Tries the traffic in the built game: files dropped into the folder, bumping into somebody, sightseeing among others, and pictures.
//   npm run build && npm run traffic
// The odd models are written into dist/traffic for the time of the check; public/traffic is not touched.
import { existsSync, mkdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { takeChrome } from './chrome-lock.mjs';

const out = 'production/evidence', folder = 'dist/traffic';
mkdirSync(out, { recursive: true });
/** A picture of two colours. */
function png() {
  const chunk = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]), head = Buffer.alloc(4), tail = Buffer.alloc(4); head.writeUInt32BE(data.length); tail.writeUInt32BE(crc32(b)); return Buffer.concat([head, b, tail]); };
  const size = Buffer.alloc(13); size.writeUInt32BE(2, 0); size.writeUInt32BE(1, 4); size[8] = 8; size[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', size), chunk('IDAT', deflateSync(Buffer.from([0, 250, 200, 0, 20, 90, 200]))), chunk('IEND', Buffer.alloc(0))]);
}
/** Two boxes, a body and a cabin, with a picture on them, as a GLB file: no names, nose to -x, in units of its own. */
function odd(unit) {
  const at = [], uv = [], index = [];
  for (const [x0, x1, y0, y1, w] of [[-2.2, 2.2, 0.3, 0.9, 0.9], [-0.8, 1.8, 0.9, 1.5, 0.75]]) {
    const n = at.length / 3; for (let i = 0; i < 8; i++) { at.push((i & 1 ? x1 : x0) * unit, (i & 2 ? y1 : y0) * unit, (i & 4 ? w : -w) * unit); uv.push(i & 1, 0.5); }
    for (const q of [[0, 2, 3, 1], [4, 5, 7, 6], [0, 4, 6, 2], [1, 3, 7, 5], [2, 6, 7, 3], [0, 1, 5, 4]]) index.push(...[0, 1, 2, 0, 2, 3].map(k => n + q[k]));
  }
  const parts = [Buffer.from(new Float32Array(at).buffer), Buffer.from(new Float32Array(uv).buffer), Buffer.from(new Uint32Array(index).buffer), png()], views = []; let length = 0;
  const bin = Buffer.concat(parts.map(p => { views.push({ buffer: 0, byteOffset: length, byteLength: p.length }); const full = Math.ceil(p.length / 4) * 4; length += full; return Buffer.concat([p, Buffer.alloc(full - p.length)]); }));
  const side = k => at.filter((_, i) => i % 3 === k);
  let json = JSON.stringify({
    asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0, TEXCOORD_0: 1 }, indices: 2, material: 0 }] }], buffers: [{ byteLength: bin.length }], bufferViews: views,
    accessors: [{ bufferView: 0, componentType: 5126, count: at.length / 3, type: 'VEC3', min: [0, 1, 2].map(k => Math.min(...side(k))), max: [0, 1, 2].map(k => Math.max(...side(k))) }, { bufferView: 1, componentType: 5126, count: uv.length / 2, type: 'VEC2' }, { bufferView: 2, componentType: 5125, count: index.length, type: 'SCALAR' }],
    materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0 } }], textures: [{ source: 0 }], images: [{ bufferView: 3, mimeType: 'image/png' }],
  });
  json += ' '.repeat((4 - json.length % 4) % 4);
  const head = Buffer.alloc(20), next = Buffer.alloc(8); head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + json.length + bin.length, 8); head.writeUInt32LE(json.length, 12); head.write('JSON', 16); next.writeUInt32LE(bin.length, 0); next.write('BIN\0', 4);
  return Buffer.concat([head, Buffer.from(json), next, bin]);
}
const files = { 'zz xe lạ #1 & quay270.glb': odd(100), 'zz xe hỏng.glb': Buffer.from('not a model') }, crowd = Array.from({ length: 9 }, (_, i) => `zz thêm ${i}.glb`);
const tidy = () => { for (const f of [...Object.keys(files), ...crowd]) if (existsSync(`${folder}/${f}`)) unlinkSync(`${folder}/${f}`); };

const release = await takeChrome(), report = {}, problems = [];
const check = (name, ok, seen) => { report[name] = ok ? 'ok' : { wrong: seen }; if (!ok) problems.push(name); };
let server, browser;
try {
  server = await preview({ preview: { port: 5341, strictPort: false }, logLevel: 'error' });
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const open = async () => {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !m.text().includes('zz xe hỏng')) problems.push(m.text()); });
    page.on('pageerror', e => problems.push(String(e)));
    // Longest frame while the others come, until a second after; the very first pictures of the city are not counted.
    await page.addInitScript(() => { window.frames = []; let last = 0, end = 0; const tick = now => { if (window.game && last) window.frames.push(now - last); if (window.game) last = now; if (window.game?.crowdReady) end ||= now + 1000; if (!end || now < end) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    await page.goto(`${server.resolvedUrls.local[0]}?dev`); await page.waitForFunction(() => window.game, null, { timeout: 60000 });
    return page;
  };
  const settled = page => page.waitForFunction(() => window.game.settled, null, { timeout: 60000 }), shot = (page, name) => page.screenshot({ path: `${out}/${name}.png` });
  const put = async (page, at, [weather, hour], name) => { await page.evaluate(([at, weather, hour]) => { const { game } = window; game.clock.setWeather(weather, true); game.clock.hour = hour; game.put(...at); }, [at, weather, hour]); await page.waitForTimeout(700); await settled(page); await shot(page, name); };
  const start = await open(); await settled(start); await start.waitForTimeout(1100);
  const calm = await start.evaluate(() => ({ models: window.game.crowd.drawn.map(d => d.model.file), count: window.game.traffic.count, longestFrameAsTheyCome: Math.round(Math.max(...window.frames.slice(3))) }));
  report.start = calm;
  await put(start, [1330, 6.875, 1, true, 'chase'], ['clear', 10.5], 'traffic-deck'); await put(start, [4300, 24.8, 1, false, 'far'], ['clear', 16], 'traffic-ground');
  await put(start, [4300, 24.8, 1, false, 'far'], ['clear', 21], 'traffic-night'); await put(start, [1700, 6.875, 1, true, 'chase'], ['rain', 21], 'traffic-rain');
  // Into the back of somebody, by keyboard.
  await start.evaluate(() => { const { game } = window, t = game.traffic; game.put(1500, 6.875, 1, true); const m = t.lanes[1].map(q => [q, t.place(q, 0, {})]).filter(([, p]) => p.d > 0 && p.s > 1530).sort((a, b) => a[1].s - b[1].s)[0]; m[0].v = 0; game.put(m[1].s - 24, m[1].d, 1, true); window.most = 0; const hit = game.audio.hit.bind(game.audio); game.audio.hit = v => { window.most = Math.max(window.most, v); hit(v); }; });
  await start.keyboard.down('KeyW'); await start.waitForFunction(() => window.most > 0.5 || window.game.car.speed > 45, null, { timeout: 20000 }).catch(() => {}); await start.waitForTimeout(150); await shot(start, 'traffic-hit'); await start.keyboard.up('KeyW');
  const hit = await start.evaluate(() => ({ most: +window.most.toFixed(1), kmh: Math.round(window.game.car.speed * 3.6), stunned: window.game.traffic.lanes.flat().filter(m => m.stunned !== null).length }));
  check('somebody can be hit', hit.most > 0.5 && hit.stunned > 0, hit);
  // Sightseeing keeps its distance.
  await start.evaluate(() => { window.game.put(2300, 6.875, 1, true); window.game.traffic.fill('busy'); window.most = 0; }); await start.keyboard.press('KeyP'); await start.waitForTimeout(12000);
  const ride = await start.evaluate(() => ({ most: window.most, cruising: window.game.cruising, kmh: Math.round(window.game.car.speed * 3.6) })); await shot(start, 'traffic-sightseeing');
  check('sightseeing touches nobody', ride.most === 0 && ride.cruising && ride.kmh > 15, ride);
  await start.close();
  // Files dropped into the folder.
  for (const [name, data] of Object.entries(files)) writeFileSync(`${folder}/${name}`, data);
  const odds = await open(); await odds.waitForFunction(() => window.game.crowdReady, null, { timeout: 60000 }); const said = await odds.evaluate(() => document.getElementById('hud').textContent + document.body.textContent);
  const model = await odds.evaluate(() => { const d = window.game.crowd.drawn.map(d => d.model), m = d.find(m => m.file.startsWith('zz xe lạ')); return { all: d.map(m => m.file), found: m && { ...m.body, height: m.height, picture: !!m.parts[0].map } }; });
  check('a model of any size and name is taken', model.found?.kind === 'car' && Math.abs(model.found.length - 4.4) < 0.01 && Math.abs(model.found.width - 1.8) < 0.01 && model.found.picture, model);
  check('a broken file is named and passed over', said.includes('zz xe hỏng.glb') && !model.all.some(f => f.includes('hỏng')) && model.all.length === calm.models.length + 1, model.all);
  await settled(odds);
  await odds.evaluate(() => { const { game } = window; game.loop.timeScale = 0; game.clock.hour = 10.5; game.put(2300, 6.875, 1, true); const t = game.traffic, i = game.crowd.drawn.findIndex(d => d.model.file.startsWith('zz xe lạ')), p = t.lanes.flat().filter(q => q.model === i).map(q => t.place(q, 0, {})).filter(p => p.d > 0).sort((a, b) => Math.abs(a.s - 2300) - Math.abs(b.s - 2300))[0]; const a = p.heading + 0.7; game.photo([p.x + Math.sin(a) * 7, p.y + 1.8, p.z + Math.cos(a) * 7], [p.x, p.y + 0.6, p.z], 45); });
  await odds.waitForTimeout(600); await settled(odds); await shot(odds, 'traffic-any-model'); await odds.close();
  for (const name of crowd) writeFileSync(`${folder}/${name}`, odd(1));
  const many = await open(); await many.waitForFunction(() => window.game.crowdReady, null, { timeout: 60000 });
  const drawn = await many.evaluate(() => window.game.crowd.drawn.map(d => d.model.file)); check('ten at most, by chance', drawn.length === 10 && drawn.some(f => f.startsWith('zz')) && drawn.some(f => !f.startsWith('zz')), drawn);
  await many.close();
} finally { tidy(); await browser?.close(); await server?.close(); release(); }
report.problems = [...new Set(problems)];
writeFileSync(`${out}/traffic-check.json`, JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
if (report.problems.length) process.exitCode = 1;
