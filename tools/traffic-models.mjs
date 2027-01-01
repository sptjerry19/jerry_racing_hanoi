// Makes the plain vehicles of the game with Blender: the moving ones into public/traffic, the parked ones into public/models/street.
//   node tools/traffic-models.mjs
// Blender is taken from $BLENDER, then the PATH, then E:\. The shapes are drawn by tools/blender/city.
import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** What each script draws, and where its models go. */
const MOVING = 'public/traffic', PARKED = 'public/models/street';
const MODELS = [
  ['cars.py', 'xe-sedan', `${MOVING}/xe-sedan.glb`, `${PARKED}/sedan.glb`], ['cars.py', 'xe-suv', `${MOVING}/xe-suv.glb`, `${PARKED}/suv.glb`], ['cars.py', 'xe-16-cho', `${MOVING}/xe-16-cho.glb`],
  ['bikes.py', 'xe-may', `${MOVING}/xe-may.glb`], ['bikes.py', 'xe-may-cho-doi', `${MOVING}/xe-may-cho-doi.glb`], ['bikes.py', 'xe-may-do', `${PARKED}/scooter.glb`],
];
const blender = process.env.BLENDER ?? (spawnSync('blender', ['--version']).error ? 'E:/blender.exe' : 'blender');
const out = mkdtempSync(join(tmpdir(), 'vd3-models-'));
const make = ([script, name, ...to]) => new Promise((done, fail) => {
  const run = spawn(blender, ['--background', '--factory-startup', '--python-exit-code', '1', '--python', `tools/blender/city/${script}`, '--', out, name]);
  let log = ''; for (const s of [run.stdout, run.stderr]) s.on('data', d => { log += d; });
  run.on('error', fail);
  run.on('close', code => {
    const made = join(out, `${name}.glb`);
    if (code || !existsSync(made)) return fail(new Error(`${name}: Blender ended with ${code}\n${log.slice(-1500)}`));
    for (const file of to) copyFileSync(made, file);
    console.log(log.match(/^MODEL.*$/m)?.[0].trim() ?? name, Math.round(statSync(made).size / 1024), 'KB');
    done();
  });
});
for (const folder of [MOVING, PARKED]) mkdirSync(folder, { recursive: true });
try { await Promise.all(MODELS.map(make)); } finally { rmSync(out, { recursive: true, force: true }); }
