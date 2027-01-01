import { ACESFilmicToneMapping, PCFShadowMap, Scene, type Texture, Vector3, WebGLRenderer } from 'three';
import { CarAudio } from './audio/CarAudio';
import { Music } from './audio/Music';
import { DriveCamera, keepOut, type View, VIEW_NAMES } from './camera/DriveCamera';
import autopilot from './config/autopilot.json';
import handling from './config/handling.json';
import traffic from './config/traffic.json';
import view from './config/view.json';
import { type Command, DriveInput } from './core/DriveInput';
import { GameLoop } from './core/GameLoop';
import { Jobs } from './core/Jobs';
import { clamp, lerp } from './core/math';
import { mulberry32 } from './core/rng';
import { MouseLook } from './core/MouseLook';
import { type Choice, FrameWatch, LOOKS, pickQuality, QUALITIES, type Quality, saveChoice, savedChoice } from './core/Quality';
import { loadSettings, saveSettings, type Settings } from './core/Settings';
import { Track, trackData } from './track/Track';
import { Hud } from './ui/Hud';
import { Labels } from './ui/Labels';
import { Loading } from './ui/Loading';
import { type Departure, Menu, type Tab } from './ui/Menu';
import { loadModel, type Model, modelFiles, Shrinker } from './traffic/models';
import { Traffic } from './traffic/Traffic';
import { TrafficView } from './traffic/TrafficView';
import { RoadAssist } from './vehicle/assist';
import { Autopilot, CALM, type CircuitName, stranded } from './vehicle/Autopilot';
import { CarModel } from './vehicle/CarModel';
import { CAR_IDS, type CarId, CARS } from './vehicle/CarSpec';
import { type Pose, Vehicle } from './vehicle/Vehicle';
import type { Base, Landmark } from './world/CityView';
import { landmarks, outlines } from './world/landmarks';
import { grounds } from './world/landmarks/grounds';
import { clockText, phaseName, SkyClock, weatherName } from './world/sky-state';
import { loadParked } from './world/street-parked';
import { addStreetscape, type Streetscape } from './world/streetscape';
import { Solids } from './world/tilesSolid';
import { TilesView } from './world/tilesView';
import { WorldView } from './world/WorldView';

/** Wires the simulation to the picture, the sound and the controls. */
export class Game {
  readonly track = new Track(trackData);
  car: Vehicle;
  pilot: Autopilot | null = null;
  readonly renderer: WebGLRenderer;
  readonly camera = new DriveCamera();
  private readonly world: WorldView;
  readonly tiles: TilesView;
  /** Work that is spread over frames: building houses and landmarks. */
  readonly jobs = new Jobs();
  /** Milliseconds of script in the last frame, drawing calls included. */
  work = 0;
  quality: Quality = 'high';
  private choice: Choice = savedChoice();
  private readonly watch = new FrameWatch(view.auto.slow, view.auto.patience);
  private readonly solids = new Solids();
  private readonly upload = (t: Texture): void => this.renderer.initTexture(t);
  private readonly loading = new Loading();
  private readonly menu: Menu;
  readonly settings: Settings = loadSettings();
  /** Time of day and weather. */
  readonly clock = new SkyClock();
  readonly music = new Music();
  readonly mouse: MouseLook;
  /** The player has set off at least once. */
  private begun = false;
  /** When the menu opened: the Esc that opens it must not close it as well. */
  private openedAt = 0;
  /** Time after which the car sets off although tiles are missing, ms; 0 when it is not waiting. */
  private arriving = 0;
  private started = false;
  private swapping = false;
  /** A tool drives, at any speed: the others neither see nor touch the car. */
  private demoing = false;
  private street: Streetscape | null = null;
  private readonly hud: Hud;
  private readonly audio = new CarAudio();
  /** Everyone else on the road, once their models have come. */
  traffic: Traffic | null = null;
  private crowd: TrafficView | null = null;
  private crowdReady = false;
  private readonly input: DriveInput;
  private readonly assist = new RoadAssist();
  /** Sightseeing: the car drives itself, km/h. */
  private cruising = false;
  private cruiseSpeed = 50;
  /** The player looks at another window. */
  private away = false;
  /** Who drives since the player left, until they touch a control again, and how fast, m/s. */
  private relief: Autopilot | null = null;
  private reliefSpeed = 0;
  /** Keeps the game going when the browser stops drawing the page. */
  private readonly heart = new Worker(new URL('./core/beat.worker.ts', import.meta.url), { type: 'module' });
  private labels?: Labels;
  private landmarks: Landmark[] = [];
  private sight: Landmark | null = null;
  private readonly loop: GameLoop;
  private model?: CarModel;
  private readonly models = new Map<CarId, Promise<CarModel>>();
  private joint = 0;
  private rain = 0;
  /** A fixed camera for comparing with photographs. */
  private still: { eye: Vector3; look: Vector3; fov: number } | null = null;
  private before: Pose;
  private now: Pose;

  constructor(canvas: HTMLCanvasElement, private id: CarId) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = ACESFilmicToneMapping; this.renderer.toneMappingExposure = 0.95;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = PCFShadowMap;
    this.world = new WorldView(this.track, this.renderer);
    this.tiles = new TilesView(this.world.scene, this.jobs, this.solids, this.track.route, this.upload);
    this.hud = new Hud(this.track, c => this.command(c));
    this.menu = new Menu({
      place: d => this.go(d), car: c => this.swap(c), quality: c => this.chooseQuality(c), changed: k => this.apply(k),
      drive: () => { this.cruise(false); this.setOff(); }, sightsee: () => { this.setOff(); this.cruise(true); },
      song: at => this.music.play(at), songs: act => void this.songs(act), back: () => { if (this.begun && performance.now() - this.openedAt > 250) this.setOff(); },
    }, this.settings);
    this.input = new DriveInput(c => this.command(c), canvas, by => this.camera.scale(by));
    this.mouse = new MouseLook(canvas, (yaw, lift) => this.camera.drag(yaw, lift), () => this.openMenu(true));
    this.music.onChange = () => this.showSongs();
    this.clock.onLightning = (delay, power) => this.audio.thunder(delay, power);
    for (const k of ['engine', 'nature', 'music', 'mouse', 'shuffle'] as const) this.apply(k);
    if (this.settings.weather !== 'auto') { this.clock.setWeather(this.settings.weather, true); this.clock.freeWeather = false; }
    if (this.settings.time !== 'auto') { this.clock.setPhase(this.settings.time, true); this.clock.freeTime = false; }
    void this.songs('read');
    this.car = new Vehicle(CARS[id], this.track);
    this.car.place(60, trackData.deck.laneOffsets[1], 1, this.track.deckY(60));
    this.before = this.now = this.car.pose();
    this.camera.snap(this.now); this.sky(0);
    addEventListener('resize', () => this.resize());
    this.setQuality(this.choice === 'auto' ? 'high' : this.choice);
    addEventListener('blur', () => this.leave()); addEventListener('focus', () => this.comeBack());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.leave(); else if (document.hasFocus()) this.comeBack(); });
    // Whoever presses a key is back, whatever the browser says; before the key itself is noted, or it would be forgotten again.
    for (const type of ['keydown', 'pointerdown']) addEventListener(type, () => this.comeBack(), true);
    for (const type of ['keydown', 'pointerdown']) addEventListener(type, () => this.audio.unlock());
    this.loop = new GameLoop({
      fixedDt: () => handling.step, maxFrameDt: () => handling.maxFrame,
      step: dt => this.step(dt), render: (alpha, dt, seen) => this.render(alpha, dt, seen),
    });
  }

  /** Load what is needed near the car and begin; the rest follows on the way. `empty` leaves the car out, for measuring the map alone. */
  async start(empty = false): Promise<void> {
    let car = false, broken: unknown, limit = Infinity;
    this.tiles.open().then(city => this.surround(city)).catch(e => console.error(e));
    if (empty) car = true; else this.useCar(this.id).then(() => { car = true; }, e => { broken = e; });
    for (;;) {
      const now = performance.now();
      if (broken) throw broken;
      this.stream(now);
      this.jobs.run(view.build.loading);
      const { tiles } = this, [done, all] = tiles.progress, built = tiles.manifest ? done / Math.max(1, all) : 0;
      if (car && limit === Infinity) limit = now + view.load.firstWait * 1000;
      const text = !tiles.manifest ? 'Đang tải bản đồ…' : !tiles.ready ? `Đang dựng nhà quanh xe: ${done}/${all} đoạn` : !car ? 'Đang tải xe…' : 'Đang dựng địa danh…';
      this.loading.show(text, 0.05 + (car ? 0.25 : 0) + (tiles.manifest ? 0.15 : 0) + built * 0.45);
      if (car && tiles.ready && landmarks.ready) break;
      // The road can be driven without its surroundings: they keep trying to arrive.
      if (now > limit) { this.hud.toast('Mạng chậm: nhà cửa sẽ hiện dần'); break; }
      // By the heartbeat: a page out of sight would load for minutes on its own timers.
      await new Promise<void>(r => { this.heart.onmessage = () => r(); this.heart.postMessage(8); });
    }
    this.heart.onmessage = () => { this.loop.beat(); if (this.away) this.heart.postMessage(autopilot.away.beat); };
    this.loading.show('Đang chuẩn bị hình ảnh…', 0.92);
    await Promise.all([this.renderer.compileAsync(this.world.scene, this.camera.camera), this.renderer.compileAsync(landmarks.samples, this.camera.camera, this.world.scene)]);
    if (this.choice === 'auto') this.setQuality(pickQuality(q => this.measure(q), view.auto.budget));
    this.loading.done();
    this.started = true;
    this.loop.start();
    if (document.hidden) this.leave();
  }

  /** What is always there, once its file has come. */
  private surround(city: Base): void {
    this.solids.set('landmarks', outlines());
    this.landmarks = city.labels; this.labels = new Labels(city.labels);
    this.hud.dots = city.labels.filter(l => l.v >= 140 && Math.abs(l.d) < 350);
    this.menu.setPlaces(this.tiles.manifest!.starts);
    this.world.addCity(city);
    this.streetLife(city).catch(e => console.error(e));
    this.others().catch(e => console.warn(e)).finally(() => { this.crowdReady = true; });
  }
  /** Trees and street life, whenever they are ready: the start does not wait for them. */
  private async streetLife(base: Base): Promise<void> {
    const [buildings, parked] = await Promise.all([this.tiles.roadside(), loadParked().catch(e => { console.warn('public/models/street:', e); return null; })]), stage = new Scene();
    const street = addStreetscape(stage, this.track, { ...base, buildings }, parked, grounds());
    // Shaders first, so that it comes into view without a hitch.
    await this.renderer.compileAsync(stage, this.camera.camera, this.world.scene);
    this.world.scene.add(...stage.children);
    this.street = street;
  }
  /** Read the cars in public/traffic, some of them by chance when there are many, and let them drive. */
  private async others(): Promise<void> {
    const files = await modelFiles(), chance = new URLSearchParams(location.search).has('dev') ? mulberry32(7) : Math.random;
    for (let i = files.length - 1; i > 0; i--) { const j = Math.floor(chance() * (i + 1)); [files[i], files[j]] = [files[j], files[i]]; }
    const shrink = new Shrinker(), models: Model[] = [], broken: string[] = [];
    for (const file of files) { if (models.length >= traffic.models) break; try { models.push(await loadModel(file, shrink)); } catch (e) { broken.push(file); console.warn(`public/traffic/${file}:`, e); } }
    shrink.close();
    if (broken.length) this.hud.toast(`Không đọc được mẫu xe: ${broken.join(', ')}`);
    if (!models.length) return;
    const crowd = new TrafficView(models), stage = new Scene(); stage.add(crowd.root); crowd.rehearse();
    await this.renderer.compileAsync(stage, this.camera.camera, this.world.scene);
    this.world.scene.add(crowd.root); this.crowd = crowd;
    this.traffic = new Traffic(this.track, models.map(m => m.body), Math.floor(chance() * 1e9));
    this.traffic.fill(this.settings.traffic); this.traffic.solid = !this.demoing; this.traffic.clear(this.car);
  }
  /** Ask for the tiles and landmarks round the viewer. True when all of them stand. */
  private stream(now: number): boolean {
    const { car, track, still } = this, look = LOOKS[this.quality];
    let { x, z } = car, { s } = car, h = car.speed > 3 ? Math.atan2(car.vx, car.vz) : car.heading;
    if (still) { ({ x, z } = still.eye); ({ s } = track.route.project(x, z)); h = Math.atan2(still.look.x - x, still.look.z - z); }
    this.world.roam(s, this.jobs);
    this.tiles.update({ s, dir: Math.cos(h - track.route.frame(s).heading) < 0 ? -1 : 1 }, still ? 0 : car.speed, look, now);
    const near = landmarks.update(x, z, look.landmarks, this.jobs, this.upload);
    return near && this.tiles.settled && this.jobs.idle && !!this.street?.ready && this.crowdReady;
  }
  /** Everything round the viewer has been loaded and built. For tools that take pictures. */
  settled = false;

  private resize(): void {
    const { camera } = this.camera;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, LOOKS[this.quality].pixelRatio));
    this.renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  }
  private setQuality(q: Quality): void {
    this.quality = q; this.watch.reset(); this.resize();
    const { shadow } = this.world.sky.sun, size = LOOKS[q].shadow;
    if (shadow.mapSize.x !== size) { shadow.mapSize.set(size, size); shadow.map?.dispose(); shadow.map = null; }
    this.menu.setQuality(this.choice, q);
  }
  private chooseQuality(c: Choice): void {
    this.choice = c; saveChoice(c);
    this.setQuality(c === 'auto' ? pickQuality(q => this.measure(q), view.auto.budget) : c);
    this.hud.toast(`Chất lượng hình: ${c === 'auto' ? 'tự động, ' : ''}${LOOKS[this.quality].name.toLowerCase()}`);
  }
  /** Median time of a frame at a quality, in ms, until the graphics card has finished it. */
  private measure(q: Quality): number {
    this.setQuality(q);
    const gl = this.renderer.getContext(), pixel = new Uint8Array(4), times: number[] = [];
    for (let i = -2; i < view.auto.frames; i++) {
      const from = performance.now();
      this.renderer.render(this.world.scene, this.camera.camera);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      if (i >= 0) times.push(performance.now() - from);
    }
    return times.sort((a, b) => a - b)[times.length >> 1];
  }
  /** The player goes to another window or tab: the game goes on, and somebody else takes the wheel of a moving car. A pause stays a pause. */
  private leave(): void {
    if (this.away || !this.started) return;
    this.away = true; this.heart.postMessage(autopilot.away.beat);
    this.relieve();
  }
  private comeBack(): void {
    if (!this.away) return;
    this.away = false; this.input.release(); this.watch.reset();
    if (this.relief && this.relief === this.pilot) this.hud.toast('Xe đang tự chạy, bấm phím lái để cầm lái');
  }
  /** Drive on for a player who is away, at the speed the car has. Facing the traffic or off every lane it just rolls to a stop. */
  private relieve(): void {
    const { car, track } = this, { from, least, most } = autopilot.away;
    if (this.pilot || this.menu.open || car.forwardSpeed * 3.6 < from) return;
    const name = Autopilot.join(track, car);
    if (!name) return;
    this.reliefSpeed = clamp(car.speed * 3.6, least, most) / 3.6;
    // Calm, but with all of the brakes: it may take over at 300 km/h behind a truck.
    this.pilot = this.relief = new Autopilot(track, name, this.reliefSpeed, car, { ...CALM, brake: 1 }).ease(car);
  }

  /** The first screen: the car waits at the first start while the player chooses. */
  home(): void {
    const first = this.tiles.manifest ? this.menu.choose() : null;
    if (first) this.put(first.s, first.d, first.dir, first.level === 'deck');
    this.openMenu(true);
  }
  private openMenu(show: boolean, tab?: Tab): void {
    if (show === this.menu.open || (show && this.arriving)) return;
    this.input.release(); this.mouse.use(!show); this.camera.parked = show; this.hud.covered = show;
    if (show) {
      const { car } = this;
      this.openedAt = performance.now();
      this.menu.show(car.level === 'ground' ? 'ground' : 'deck', Math.cos(car.heading - this.track.route.frame(car.s).heading), this.begun, tab);
      this.input.menu = n => this.menu.nav(n);
    } else { this.menu.hide(); this.input.menu = null; this.camera.snap(this.now); }
    if (this.labels) this.labels.hidden = show;
    this.loop.timeScale = show ? 0 : 1;
  }
  /** Close the menu and drive; hold the car while houses are still missing around it. */
  private setOff(): void {
    this.openMenu(false);
    if (!this.begun) { this.begun = true; if (this.music.songs.length) this.music.play(); }
    if (!this.tiles.ready) { this.loading.travel(); this.loop.timeScale = 0; this.arriving = performance.now() + view.load.arriveWait * 1000; }
  }
  /** Take the car to a start; the menu stays open and shows it there. */
  private go(d: Departure): void { this.cruise(false, true); this.put(d.s, d.d, d.dir, d.level === 'deck', this.camera.view); }

  /** A setting has changed: put it to work and keep it. */
  private apply(what: keyof Settings): void {
    const { settings: s, clock, audio, music } = this;
    if (what === 'engine') audio.engineLevel = s.engine; else if (what === 'nature') audio.natureLevel = s.nature;
    else if (what === 'music') music.volume = s.music; else if (what === 'mouse') this.mouse.speed = s.mouse; else if (what === 'shuffle') music.shuffle = s.shuffle;
    else if (what === 'weather') { clock.freeWeather = s.weather === 'auto'; if (s.weather !== 'auto') clock.setWeather(s.weather); }
    else if (what === 'traffic') { this.traffic?.fill(s.traffic); this.traffic?.clear(this.car); }
    else if (what === 'time') { clock.freeTime = s.time === 'auto'; if (s.time !== 'auto') clock.setPhase(s.time); }
    saveSettings(s);
  }
  private async songs(act: 'toggle' | 'next' | 'last' | 'read'): Promise<void> {
    const { music } = this;
    if (act === 'toggle') { music.toggle(); return; }
    await music.refresh();
    if (act === 'read') this.showSongs(); else music.skip(act === 'next' ? 1 : -1);
  }
  private showSongs(): void { const { music } = this; this.menu.setSongs(music.songs, music.at, music.playing); this.hud.song(music.song?.title ?? null, music.playing); }

  /** Swap the car; it keeps its place, its speed and its level. */
  async useCar(id: CarId): Promise<void> {
    let pending = this.models.get(id);
    if (!pending) { pending = CarModel.load(CARS[id]); this.models.set(id, pending); pending.catch(() => this.models.delete(id)); }
    const model = await pending, old = this.car;
    this.id = id;
    if (old.spec !== CARS[id]) {
      this.car = new Vehicle(CARS[id], this.track);
      this.car.adopt(old);
      this.before = this.now = this.car.pose();
    }
    if (this.model) this.world.scene.remove(this.model.root);
    this.model = model;
    this.world.scene.add(model.root);
    this.menu.setCar(id); this.hud.setCar(CARS[id].name); this.audio.setVoice(CARS[id].engineVoice);
  }

  /** Let the car drive itself round a circuit: from its start, or already rolling at station `from`. */
  demo(name: CircuitName, kmh: number, from?: number): void {
    const at = Autopilot.start(this.track, name), { car } = this;
    if (from !== undefined) at.s = from;
    car.place(at.s, at.d, at.dir, from === undefined ? at.y : name === 'ground' && this.track.roadAt(at.s) ? 0 : this.track.deckY(at.s));
    if (from !== undefined) { car.vx = Math.sin(car.heading) * kmh / 3.6; car.vz = Math.cos(car.heading) * kmh / 3.6; }
    this.pilot = new Autopilot(this.track, name, kmh / 3.6, this.car);
    this.demoing = true; this.settle();
  }
  /** Put the car somewhere: for screenshots. */
  put(s: number, d: number, dir: number, high: boolean, view: View = 'chase'): void {
    this.pilot = null; this.demoing = false; this.car.place(s, d, dir, high ? this.track.deckY(s) : 0); this.camera.view = view; this.settle();
  }
  /** Hold the camera at a point in the world, or let it go with null. For tools/shot.mjs. */
  photo(eye: [number, number, number] | null, look: [number, number, number] = [0, 0, 0], fov = 50): void {
    this.still = eye && { eye: new Vector3(...eye), look: new Vector3(...look), fov };
    this.camera.camera.fov = fov; this.camera.camera.updateProjectionMatrix();
  }
  /** Open the menu at the list of keys, or close it. */
  help(show: boolean): void { this.openMenu(show, 'keys'); }

  /** Start or stop sightseeing. The car sets off from where it is; only a car standing the wrong way is put back in lane. */
  cruise(on: boolean, quiet = false): void {
    if (on === this.cruising) return;
    this.cruising = on; this.camera.film = on;
    if (!on) { this.pilot = null; this.sight = null; if (!quiet) this.hud.toast('Bạn cầm lái'); return; }
    let name = Autopilot.join(this.track, this.car);
    // Past the last way up of the ground road, sightseeing goes on up on the main road.
    if (!name) { this.car.recover(stranded(this.track, this.car) || undefined); this.settle(); name = Autopilot.join(this.track, this.car) ?? 'deck'; }
    this.pilot = new Autopilot(this.track, name, this.cruiseSpeed / 3.6, this.car, CALM);
  }

  /** The landmark to look at now: big, near, and not yet passed. */
  private chooseSight(): void {
    const { car } = this, sin = Math.sin(car.heading), cos = Math.cos(car.heading);
    const rank = (l: Landmark) => {
      const dx = l.x - car.x, dz = l.z - car.z, far = Math.hypot(dx, dz), ahead = dx * sin + dz * cos;
      return ahead < (l === this.sight ? -0.5 : 0.05) * far || far > 700 || far < 40 ? 0 : l.v / (far + 120) * (l === this.sight ? 1.5 : 1);
    };
    let best = 0; let found: Landmark | null = null;
    for (const l of this.landmarks) { const r = rank(l); if (r > best) { best = r; found = l; } }
    this.sight = found;
  }

  private readonly keepOut = (p: Vector3): void => keepOut(p, this.car, this.track, this.solids);

  private settle(): void { if (this.traffic) { this.traffic.solid = !this.demoing; this.traffic.clear(this.car); } this.before = this.now = this.car.pose(); this.camera.snap(this.now); this.hud.resetLaunch(); }

  private command(c: Command): void {
    const { car, hud, track } = this;
    if (c === 'faster' || c === 'slower') {
      if (this.cruising) { this.cruiseSpeed = clamp(this.cruiseSpeed + (c === 'faster' ? 10 : -10), 20, 100); this.pilot!.topSpeed = this.cruiseSpeed / 3.6; }
    } else if (c === 'cruise') this.cruise(!this.cruising);
    else if (c === 'reset') { this.cruise(false); this.pilot = null; car.recover(); this.settle(); }
    else if (c === 'camera') hud.toast(VIEW_NAMES[this.camera.next()]);
    else if (c === 'car') this.swap(CAR_IDS[(CAR_IDS.indexOf(this.id) + 1) % CAR_IDS.length]);
    else if (c === 'menu') this.openMenu(true);
    else if (c === 'weather') { const w = this.clock.nextWeather(); hud.toast(weatherName(w)); if (!this.clock.freeWeather) { this.settings.weather = w; saveSettings(this.settings); this.menu.sync(); } }
    else if (c === 'hour') { const p = this.clock.nextPhase(); hud.toast(phaseName(p)); if (!this.clock.freeTime) { this.settings.time = p; saveSettings(this.settings); this.menu.sync(); } }
    else if (c === 'music' || c === 'nextSong' || c === 'lastSong') {
      const { music } = this, some = music.songs.length > 0;
      void this.songs(!some ? 'read' : c === 'music' ? 'toggle' : c === 'nextSong' ? 'next' : 'last').then(() => {
        if (!some) music.play();
        hud.toast(!music.song ? 'Chưa có nhạc: bỏ file mp3 vào thư mục public/music' : music.wanted ? `Đang phát: ${music.song.title}` : 'Dừng nhạc');
      });
    }
    else if (c === 'quality') { const all: Choice[] = ['auto', ...QUALITIES]; this.chooseQuality(all[(all.indexOf(this.choice) + 1) % all.length]); }
    else if (c === 'names') { if (this.labels) { this.labels.shown = !this.labels.shown; hud.toast(this.labels.shown ? 'Hiện tên địa danh' : 'Ẩn tên địa danh'); } }
    else if (c === 'assist') { this.settings.assist = !this.settings.assist; this.apply('assist'); this.menu.sync(); hud.toast(this.settings.assist ? 'Hỗ trợ giữ lái: bật' : 'Hỗ trợ giữ lái: tắt'); }
    else if (c === 'level') {
      const main = track.onMain(car.s, car.d, car.y);
      if (main && !track.roadAt(car.s)) { hud.toast('Đoạn này không có đường dưới'); return; }
      this.cruise(false); this.pilot = null; car.recover(!main); this.settle();
    }
    else if (c === 'mute') { this.audio.muted = this.music.muted = !this.audio.muted; hud.toast(this.audio.muted ? 'Tắt tiếng' : 'Bật tiếng'); }
    else this.openMenu(true, 'keys');
  }
  private swap(id: CarId): void {
    if (this.swapping || id === this.id) return;
    this.swapping = true;
    this.useCar(id).catch(() => this.hud.toast('Không tải được xe, hãy thử lại')).finally(() => { this.swapping = false; });
  }
  /** Let the clock run and put the sky on everything. */
  private sky(dt: number): void {
    const { car, clock, camera: { camera, view: seen, film, parked } } = this, moving = this.loop?.timeScale ?? 0;
    clock.update(dt, moving > 0 || !this.begun);
    const sky = clock.state, { deck } = this.track.data, pose = this.now;
    this.world.weather(sky, dt, {
      x: pose.x, y: pose.y, z: pose.z, heading: pose.heading, s: car.s, vx: car.vx * moving, vz: car.vz * moving,
      covered: car.level === 'ground' && Math.abs(car.d) < deck.halfWidth && this.track.deckY(car.s) > 3 ? 1 : 0, inside: !film && !parked && (seen === 'driver' || seen === 'hood'),
    }, this.renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360)));
    this.model?.lights(sky.lit);
    this.rain = sky.rain; this.hud.sky(`${clockText(sky.hour)} · ${weatherName(clock.weather)}`);
  }

  private step(dt: number): void {
    this.before = this.now;
    const { car, input } = this;
    if (this.pilot) {
      // Sightseeing, or driving on for a player who is away: among the others. A tool's pilot knows its own speed.
      const pace = this.cruising ? this.cruiseSpeed / 3.6 : this.pilot === this.relief ? this.reliefSpeed : 0;
      if (pace && this.traffic) this.pilot.topSpeed = Math.min(pace, this.traffic.freeSpeed(car));
      car.step(dt, this.pilot.drive(car, pace && this.traffic?.solid ? this.traffic : undefined, dt));
    }
    else {
      const { controls } = input, steer = this.settings.assist && !controls.handbrake && input.keyboard ? this.assist.update(car, input.steerKey, controls.steer) : controls.steer;
      car.step(dt, { ...controls, steer });
    }
    this.traffic?.step(dt, car);
    // Expansion joints of the elevated road.
    const { spacing } = this.track.data.piers, joint = Math.floor((car.s + spacing / 2) / spacing);
    if (joint !== this.joint && car.level === 'deck' && car.speed > 4) { this.model?.bump(0.12); this.audio.thud(clamp(car.speed / 45, 0.2, 0.9)); }
    this.joint = joint;
    this.now = this.car.pose();
    if (this.car.impact) {
      if (this.car.impact > 0.8) { this.audio.hit(this.car.impact); this.camera.bump(this.car.impact / 12); }
      this.car.impact = 0;
    }
  }

  private render(alpha: number, dt: number, seen: boolean): void {
    const { input } = this, begun = performance.now();
    input.update(dt, this.car.speed);
    if (input.look.x || input.look.y) this.camera.drag(-input.look.x * 2.6 * dt, input.look.y * 1.6 * dt);
    // A gamepad keeps its last state while another window has the focus.
    const grabs = input.grabs && !this.away, active = input.active && !this.away;
    if (this.cruising) { if (grabs) this.cruise(false); else this.chooseSight(); }
    else if (active) this.pilot = null;
    const { car, before: a, now: b } = this;
    const pose: Pose = {
      x: lerp(a.x, b.x, alpha), y: lerp(a.y, b.y, alpha), z: lerp(a.z, b.z, alpha), heading: lerp(a.heading, b.heading, alpha),
      pitch: lerp(a.pitch, b.pitch, alpha), wheelTurn: lerp(a.wheelTurn, b.wheelTurn, alpha), steer: lerp(a.steer, b.steer, alpha),
    };
    const forward = car.forwardSpeed, left = car.vx * Math.cos(car.heading) - car.vz * Math.sin(car.heading);
    this.model?.update(pose, car.accelForward, car.accelLeft, car.braking, dt);
    this.model?.setInside(!this.camera.film && !this.camera.parked && (this.camera.view === 'driver' || this.camera.view === 'hood'));
    this.camera.update(pose, { speed: car.speed, slip: forward > 3 ? Math.atan2(left, forward) : 0, accelForward: car.accelForward, back: input.lookBack, sight: this.sight }, dt, this.keepOut);
    const eye = this.camera.camera.position;
    if (this.still) {
      const { camera } = this.camera;
      eye.copy(this.still.eye); camera.lookAt(this.still.look); camera.fov = this.still.fov; camera.updateProjectionMatrix();
    }
    this.world.follow(eye.x, pose.y, eye.z);
    this.sky(Math.min(dt, 0.1));
    if (this.crowd && this.traffic) {
      // While the player still chooses, the city goes on.
      if (!this.begun && this.menu.open) for (let left = Math.min(dt, 0.05); left > 0; left -= handling.step) this.traffic.step(handling.step, car);
      const { lit, gloom } = this.clock.state;
      this.crowd.update(this.traffic, this.camera.camera, this.still ? this.track.route.project(eye.x, eye.z).s : car.s, LOOKS[this.quality].traffic, this.loop.timeScale ? (1 - alpha) * handling.step : 0, lit, Math.min(1, gloom * 0.8), this.renderer.domElement.height / (2 * Math.tan(this.camera.camera.fov * Math.PI / 360)));
    }
    this.audio.update(this.menu.open ? car.spec.idle : car.rpm, this.menu.open ? 0 : this.pilot ? 0.3 : input.controls.throttle, this.menu.open ? 0 : car.slide, this.menu.open ? 0 : car.speed, this.cruising || this.menu.open, this.rain);
    this.hud.update(car, dt);
    const { sight } = this;
    this.hud.cruise(this.cruising ? { kmh: this.cruiseSpeed, sight: sight ? `${(sight.x - car.x) * Math.cos(car.heading) - (sight.z - car.z) * Math.sin(car.heading) > 0 ? 'Bên trái' : 'Bên phải'}: ${sight.t}` : '' } : null);
    this.labels?.update(this.camera.camera);
    this.settled = this.stream(begun);
    if (this.arriving && (this.tiles.ready || begun > this.arriving)) { this.arriving = 0; this.loop.timeScale = 1; this.loading.done(); }
    if (seen) this.renderer.render(this.world.scene, this.camera.camera);
    this.jobs.run(this.arriving ? view.build.loading : view.build.playing);
    this.work = performance.now() - begun;
    if (this.choice === 'auto' && this.quality !== 'low' && !this.arriving && !this.away && this.watch.add(dt * 1000)) {
      this.setQuality(this.quality === 'high' ? 'medium' : 'low'); this.hud.toast(`Giảm chất lượng hình cho mượt: ${LOOKS[this.quality].name.toLowerCase()}`);
    }
  }
}
