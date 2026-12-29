import { describe, expect, it } from 'vitest';
import handling from '../src/config/handling.json';
import { Track, trackData } from '../src/track/Track';
import { AMOUNTS, type Body, type Mover, overlap, Traffic } from '../src/traffic/Traffic';
import { Autopilot, CALM } from '../src/vehicle/Autopilot';
import { CARS } from '../src/vehicle/CarSpec';
import { idleControls, Vehicle } from '../src/vehicle/Vehicle';

const DT = handling.step, track = new Track(trackData), { from, to } = track.route;
const bodies: Body[] = [{ kind: 'car', length: 4.5, width: 1.9 }, { kind: 'car', length: 11, width: 2.5 }, { kind: 'bike', length: 1.9, width: 0.75 }];
const player = (s: number, d: number, dir: number, high: boolean, kmh = 0) => { const car = new Vehicle(CARS.porsche, track); car.place(s, d, dir, high ? track.deckY(s) : 0); car.vx = Math.sin(car.heading) * kmh / 3.6; car.vz = Math.cos(car.heading) * kmh / 3.6; return car; };
const away = player(3000, 0, 1, false); away.x += 5000; away.d = 5000;
/** Traffic round station 3000, where most of these tests play. */
const make = (amount: typeof AMOUNTS[number] = 'normal', seed = 5) => { const t = new Traffic(track, bodies, seed); t.fill(amount); t.clear(away); return t; };
/** Smallest free space between two that follow each other in a lane. */
const tightest = (t: Traffic) => { let least = Infinity; t.lanes.forEach((l, k) => l.forEach((m, i) => { const n = l[(i + 1) % l.length]; if (n !== m && Math.abs(n.shift - m.shift) < 1) least = Math.min(least, t.loops[k].ahead(m.u, n.u) - (m.body.length + n.body.length) / 2); })); return least; };
const run = (t: Traffic, car: Vehicle, seconds: number, each: (time: number) => void = () => {}) => { for (let i = 0; i < seconds / DT; i++) { t.step(DT, car); each(i * DT); } };

describe('lanes', () => {
  it('are closed lines without jumps, on the right side of the road and on its surface', () => {
    for (const loop of make('none').loops) {
      let last = loop.at(loop.length - 1);
      for (let u = 0; u < loop.length; u += 1) {
        const p = loop.at(u);
        expect(Math.hypot(p.x - last.x, p.z - last.z)).toBeLessThan(1.15); expect(Math.abs(Math.sin((p.heading - last.heading) / 2))).toBeLessThan(0.12);
        const surface = track.surface(p.s, p.d, p.y + 0.3, 0.6); expect(Math.abs(surface.y - p.y)).toBeLessThan(0.12);
        for (const side of [1, -1]) if (loop.straight(p.s, 100) && p.d * side > 0) expect(Math.cos(p.heading - track.route.frame(p.s).heading) * side).toBeGreaterThan(0.99);
        expect(loop.limitAt(u)).toBeGreaterThan(2);
        last = p;
      }
    }
  }, 30000);
  it('touch no wall, post or kerb', () => {
    const wrong: string[] = [];
    for (const loop of make('none').loops) { for (let u = 0; u < loop.length; u += 4) {
      const p = loop.at(u), here = { s: p.s, d: p.d }, half = loop.rule.kind === 'bike' ? 0.4 : 1, name = `${loop.rule.d} at ${Math.round(p.s)}, ${p.d.toFixed(1)}`;
      for (const w of [half, -half]) if (track.wallContact(track.route.project(p.x + Math.cos(p.heading) * w, p.z - Math.sin(p.heading) * w, p.s), here, p.y)) wrong.push(name);
      for (const post of track.postsAt(p.s)) if (Math.abs(post.s - p.s) < 4 && p.y + 0.4 > post.y0 && p.y + 0.4 < post.y1 && Math.hypot(post.x - p.x, post.z - p.z) - post.radius < half) wrong.push(`${name}, post`);
    } }
    expect(wrong).toEqual([]);
  }, 30000);
  it('lie on the ground only beside a road, turning inside its stretch', () => {
    const ground = make('none').loops.filter(l => l.rule.level === 'ground');
    expect(ground.length).toBe(4 * track.roads.length);
    for (const loop of ground) for (let u = 0; u < loop.length; u += 3) { const { s } = loop.at(u); expect(s).toBeGreaterThan(loop.span[0]); expect(s).toBeLessThan(loop.span[1]); }
  }, 30000);
  it('find a place again', () => { for (const loop of make('none').loops) for (let u = 3; u < loop.length; u += 61) { const p = loop.at(u), back = loop.find(p)!; expect([loop.rule.d, Math.round(p.s), Math.min(loop.ahead(u, back), loop.ahead(back, u)) < 0.6]).toEqual([loop.rule.d, Math.round(p.s), true]); } });
});

describe('traffic', () => {
  it('fills the road round the player by the amount asked for, the same for the same seed', () => {
    const counts = AMOUNTS.map(a => make(a).count); expect(counts[0]).toBe(0); for (let i = 1; i < counts.length; i++) expect(counts[i]).toBeGreaterThan(counts[i - 1]);
    const a = make('normal', 3), b = make('normal', 3); run(a, away, 5); run(b, away, 5); expect(a.lanes[0].map(m => m.u)).toEqual(b.lanes[0].map(m => m.u));
    expect(new Set(a.lanes.flat().map(m => m.model)).size).toBe(bodies.length);
  });
  it('flows for minutes without touching, stopping or losing anyone, and changes lanes', () => {
    const t = make('busy'), n = t.count, lane = new Map(t.lanes.flat().map(m => [m.id, m.lane])); let least = Infinity, changed = 0;
    run(t, away, 120, time => { if (Math.round(time / DT) % 120) return; least = Math.min(least, tightest(t)); for (const m of t.lanes.flat()) if (lane.get(m.id) !== m.lane) { changed++; lane.set(m.id, m.lane); } });
    const all = t.lanes.flat(); expect(Math.abs(t.count - n)).toBeLessThan(n * 0.04); expect(least).toBeGreaterThan(0.8); expect(changed).toBeGreaterThan(20);
    t.lanes.forEach(l => l.forEach((m, i) => { if (i) expect(m.u).toBeGreaterThanOrEqual(l[i - 1].u); }));
    expect(all.filter(m => m.v < 1).length).toBeLessThan(all.length * 0.02); 
    // The slowest sets the pace of a full lane.
    expect(all.reduce((a, m) => a + m.v, 0) / all.reduce((a, m) => a + m.want, 0)).toBeGreaterThan(0.65);
    // Nobody leaves a long empty road behind a queue.
    t.lanes.forEach((l, k) => { for (const arc of t.loops[k].window(3000, 1300)) {
      const along = l.map(m => t.loops[k].ahead(arc.start, m.u)).filter(a => a <= arc.length).sort((a, b) => a - b);
      expect(Math.max(...along.slice(1).map((a, i) => a - along[i]))).toBeLessThan(arc.length / along.length * 6);
    } });
  }, 30000);
  it('stops behind a car that stands in its lane, or goes round it', () => {
    for (const [s, d, dir, high] of [[2000, 6.875, 1, true], [2500, -24.75, -1, false], [1200, 27.5, 1, false]] as const) {
      const t = make('busy'), car = player(s, d, dir, high); t.clear(car); let hits = 0; run(t, car, 35, () => { if (car.impact) hits++; });
      expect(hits).toBe(0); expect(Math.hypot(car.vx, car.vz)).toBe(0);
    }
  }, 30000);
  it('keeps clear of the place where the player is put down', () => {
    const t = make('busy'); for (const s of [60, 900, 3000, 5900]) for (const [d, high] of [[6.875, true], [24.75, false]] as const) { const car = player(s, d, 1, high); t.clear(car); let near = Infinity; t.near(car, 60, m => { const p = t.place(m); if (Math.abs(p.y - car.y) < 2 && Math.abs(p.d - d) < 1.5) near = Math.min(near, Math.hypot(p.x - car.x, p.z - car.z)); }); expect(near).toBeGreaterThan(18); }
  });
  it('is hit, spins, loses the player speed, and drives on after a while', () => {
    const t = make('light'), target = t.lanes[1].find(m => { const s = t.loops[1].at(m.u).s; return m.body.length < 5 && s > 2800 && s < 3200; })!, at = t.place(target);
    const dir = at.d > 0 ? 1 : -1, car = player(at.s - dir * 9, at.d + dir * 0.6, dir, true, 160), before = car.speed; let most = 0, turned = 0, hit = 0;
    for (let i = 0; i < 2 / DT; i++) { car.step(DT, idleControls()); t.step(DT, car); most = Math.max(most, target.v); turned = Math.max(turned, Math.abs(target.turn)); hit = Math.max(hit, car.impact); }
    expect(hit).toBeGreaterThan(5); expect(most).toBeGreaterThan(target.want + 2); expect(turned).toBeGreaterThan(0.02); expect(car.speed).toBeLessThan(before - 5);
    for (const v of [car.x, car.y, car.vx, target.u, target.shift, target.turn]) expect(Number.isFinite(v)).toBe(true);
    run(t, away, 25); expect(target.stunned).toBeNull(); expect(target.v).toBeGreaterThan(5); expect(Math.abs(target.turn)).toBeLessThan(0.05);
  });
  it('is not touched while a tool drives', () => { const t = make('busy'); t.solid = false; const car = player(2000, 6.875, 1, true, 150); for (let i = 0; i < 5 / DT; i++) { car.step(DT, idleControls()); t.step(DT, car); } expect(car.impact).toBe(0); });
  it('gives a car that drives itself a speed at which it never runs into anyone', () => {
    const t = make('busy'), car = player(1500, 6.875, 1, true, 40); t.clear(car); expect(t.freeSpeed(car)).toBeGreaterThan(5);
    let lead: Mover | undefined; t.near(car, 60, m => { const p = t.place(m); if (Math.abs(p.d - 6.875) < 1 && p.s > car.s) lead ??= m; });
    if (lead) { lead.v = 0; const p = t.place(lead), close = player(p.s - 9, p.d, 1, true, 10); expect(t.freeSpeed(close)).toBeLessThan(2); }
  });
  it('costs little', () => { const t = make('busy'), from = performance.now(); run(t, player(2000, 6.875, 1, true), 5); const ms = (performance.now() - from) / (5 / DT); console.log(`FEEL traffic: ${t.count} vehicles, ${ms.toFixed(3)} ms a step`); expect(ms).toBeLessThan(1); });
});

describe('traffic near the player only', () => {
  /** A player that only tells where it is: the road is driven by moving it. */
  const ghost = (s: number) => { const car = player(s, 6.875, 1, true); car.x += 5000; car.d = 5000; return car; };
  const counts = (t: Traffic, level: 'deck' | 'ground') => t.lanes.reduce((n, l, k) => n + (t.loops[k].rule.level === level ? l.length : 0), 0);
  const drive = (t: Traffic, car: Vehicle, seconds: number, mps: number, each: () => void = () => {}) => run(t, car, seconds, () => { car.s += mps * DT; each(); });

  it('is as dense at every place, from one end to the other, and costs the same', () => {
    const t = make('normal'), deck: number[] = [], whole: number[] = [];
    for (const s of [from + 5, from + 900, -6000, -3000, 500, 3000, 9000, 12500, 16000, to - 900, to - 5]) {
      t.clear(ghost(s)); deck.push(counts(t, 'deck'));
      if (track.roads.some(([a, b]) => s > a + 1300 && s < b - 1300)) whole.push(counts(t, 'ground'));
      expect(t.count).toBeLessThan(1100);
    }
    expect(new Set(deck).size).toBe(1); expect(deck[0]).toBeGreaterThan(150);
    expect(whole.length).toBeGreaterThan(2); expect(new Set(whole).size).toBe(1);
    // Where there is no ground road within reach, nobody drives below.
    t.clear(ghost(from + 100)); expect(counts(t, 'ground')).toBe(0);
  });
  it('lets nobody appear or vanish within 600 m, however fast the player goes, and keeps its number', () => {
    for (const mps of [0, 25, 90, -90]) {
      const t = make('normal'), car = ghost(mps < 0 ? 9000 : 500), known = new Set<Mover>(); t.clear(car); t.lanes.flat().forEach(m => known.add(m));
      const n = t.count; let near = Infinity, steps = 0, fewest = n, most = n, came = 0;
      drive(t, car, 60, mps, () => {
        if (steps++ % 12) return;
        const now = new Set(t.lanes.flat());
        for (const m of now) if (!known.has(m)) { came++; known.add(m); near = Math.min(near, Math.abs(t.loops[m.lane].at(m.u).s - car.s)); }
        for (const m of known) if (!now.has(m)) { known.delete(m); near = Math.min(near, Math.abs(t.loops[m.lane].at(m.u).s - car.s)); }
        fewest = Math.min(fewest, t.count); most = Math.max(most, t.count);
      });
      expect(came).toBeGreaterThan(20); expect(near).toBeGreaterThan(600); expect(fewest).toBeGreaterThan(n * 0.93); expect(most).toBeLessThanOrEqual(n * 1.01);
    }
  }, 60000);
  it('runs into nobody while the player drives along for minutes, in the thickest traffic', () => {
    const t = make('busy'), car = ghost(-4000); t.clear(car); let least = Infinity, steps = 0;
    drive(t, car, 180, 30, () => { if (!(steps++ % 60)) least = Math.min(least, tightest(t)); });
    expect(least).toBeGreaterThan(0.8);
    const all = t.lanes.flat(); expect(all.filter(m => m.v < 1).length).toBeLessThan(all.length * 0.02);
  }, 60000);
  it('turns back at the ends of a ground road', () => {
    const [a, b] = track.roads[0];
    for (const [s, dir] of [[a + 200, -1], [b - 200, 1]]) {
      const t = make('busy'), car = ghost(s), side = new Map<Mover, number>(); t.clear(car); let turned = 0, steps = 0;
      run(t, car, 60, () => { if (steps++ % 60) return; t.lanes.forEach((l, k) => { if (t.loops[k].rule.level !== 'ground') return; for (const m of l) { const p = t.loops[k].at(m.u), now = Math.sign(p.d); if (side.get(m) === dir && now === -dir && Math.abs(p.s - s) < 1000) turned++; side.set(m, now); } }); });
      expect(turned).toBeGreaterThan(5);
    }
  }, 60000);
  it('is there at once after a jump, with room for the player', () => {
    const t = make('busy'), car = player(-3000, 6.875, 1, true); t.clear(car);
    const jump = player(15000, 24.75, 1, false); t.step(DT, jump);
    let round = 0, close = Infinity;
    t.near(jump, 500, m => { const p = t.place(m); round++; if (Math.abs(p.y - jump.y) < 2 && Math.abs(p.d - 24.75) < 1.5) close = Math.min(close, Math.hypot(p.x - jump.x, p.z - jump.z)); });
    expect(round).toBeGreaterThan(150); expect(close).toBeGreaterThan(18);
    t.near(player(-3000, 6.875, 1, true), 500, () => { throw new Error('left behind'); });
  });
});

describe('boxes', () => {
  it('meet and part where they should', () => {
    expect(overlap(0, 0, 0, 2, 1, 0, 4.1, 0, 2, 1)).toBeNull(); expect(overlap(0, 0, 0, 2, 1, 2.2, 0, 0, 2, 1)).toBeNull();
    const hit = overlap(0, 0, 0, 2, 1, 0.2, 3.8, 0, 2, 1)!; expect(hit.depth).toBeCloseTo(0.2, 5); expect(hit.nz).toBeCloseTo(-1, 5); expect(hit.pz).toBeCloseTo(1.9, 1);
    expect(overlap(0, 0, Math.PI / 2, 2, 1, 0, 2.5, 0, 2, 1)).not.toBeNull(); expect(overlap(0, 0, Math.PI / 2, 2, 1, 0, 3.1, 0, 2, 1)).toBeNull();
  });
});

describe('sightseeing', () => {
  it('touches nobody when the road has just been filled again round a car that stands', () => {
    const wrong: string[] = [];
    for (let seed = 1; seed <= 12; seed++) {
      const car = player(2300, 6.875, 1, true), t = new Traffic(track, bodies, seed);
      t.fill('normal'); t.clear(car);
      // The amount is changed with nothing else said: those who come in must leave the player room.
      t.fill('busy');
      const pilot = new Autopilot(track, Autopilot.join(track, car)!, 50 / 3.6, car, CALM);
      for (let i = 0; i < 12 / DT; i++) {
        pilot.topSpeed = Math.min(50 / 3.6, t.freeSpeed(car)); car.step(DT, pilot.drive(car)); t.step(DT, car);
        if (car.impact > 0.8) { wrong.push(`seed ${seed} at ${(i * DT).toFixed(1)} s: ${car.impact.toFixed(1)}`); break; }
        car.impact = 0;
      }
    }
    expect(wrong).toEqual([]);
  }, 30000);
});
