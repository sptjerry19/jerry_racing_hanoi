import type { Song } from '../audio/songs';
import type { Nav } from '../core/DriveInput';
import { type Choice, LOOKS, type Quality, QUALITIES } from '../core/Quality';
import type { Settings } from '../core/Settings';
import { CAR_IDS, type CarId, CARS } from '../vehicle/CarSpec';
import { AMOUNTS, type Amount } from '../traffic/Traffic';
import { PHASES, phaseName, WEATHERS, weatherName } from '../world/sky-state';
import { trackData } from '../track/Track';
import type { StartLevel, StartPlace } from '../world/tiles';

export interface Departure { name: string; level: StartLevel; dir: number; s: number; d: number }
export type Tab = 'trip' | 'sky' | 'music' | 'setup' | 'keys';
const CROWD: Record<Amount, string> = { none: 'Không có', light: 'Vắng', normal: 'Vừa', busy: 'Đông' };
const TABS: Record<Tab, string> = { trip: 'Chuyến đi', sky: 'Bầu trời', music: 'Nhạc', setup: 'Cài đặt', keys: 'Phím' };

/** What the menu asks the game to do. */
export interface MenuActions {
  /** Take the car to a start; the menu stays. */
  place(d: Departure): void;
  car(id: CarId): void;
  drive(): void;
  sightsee(): void;
  quality(c: Choice): void;
  /** The settings have been changed in place. */
  changed(what: keyof Settings): void;
  song(at: number): void;
  songs(act: 'toggle' | 'next' | 'last' | 'read'): void;
  /** Esc: back to the road, if the drive has begun. */
  back(): void;
}

/** The first screen and the pause: where to start, the car, the sky, songs and settings. Works with the mouse, the keyboard and a gamepad. */
export class Menu {
  private readonly root = document.createElement('div');
  private places: StartPlace[] = [];
  private level: StartLevel = 'deck';
  private dir = 1;
  private at = -1;

  constructor(private readonly act: MenuActions, private readonly settings: Settings) {
    this.root.id = 'menu'; this.root.hidden = true;
    this.root.setAttribute('role', 'dialog'); this.root.setAttribute('aria-label', 'Vành đai 3');
    const root = import.meta.env.BASE_URL;
    const pick = (group: string, value: string | number, text: string) => `<button data-${group}="${value}" aria-pressed="false">${text}</button>`;
    const slider = (key: string, text: string, max = 1, min = 0) => `<label class="slider"><span>${text}</span><input type="range" data-set="${key}" min="${min}" max="${max}" step="0.05"><output></output></label>`;
    const panel = (tab: Tab, html: string) => `<section role="tabpanel" data-panel="${tab}" hidden>${html}</section>`;
    this.root.innerHTML = `
      <header><strong>VÀNH ĐAI 3</strong><span>Cầu Thăng Long – Cầu Thanh Trì, Hà Nội</span></header>
      <nav role="tablist">${Object.entries(TABS).map(([id, name]) => `<button role="tab" data-tab="${id}" aria-selected="false">${name}</button>`).join('')}</nav>
      <div class="panels">
      ${panel('trip', `
        <h2>Xe</h2><div class="row">${CAR_IDS.map(id => pick('car', id, CARS[id].name)).join('')}</div>
        <h2>Đường</h2>
        <div class="row">${pick('level', 'deck', 'Trên cao')}${pick('level', 'ground', 'Dưới thấp')}</div>
        <div class="row">${pick('dir', 1, 'Về Thanh Trì ↓')}${pick('dir', -1, 'Về Thăng Long ↑')}</div>
        <h2>Xe trên đường</h2><div class="row">${AMOUNTS.map(a => pick('traffic', a, CROWD[a])).join('')}</div>
        <h2>Điểm xuất phát</h2><div class="places"></div>`)}
      ${panel('sky', `
        <h2>Thời tiết</h2><div class="grid">${pick('weather', 'auto', 'Tự đổi')}${WEATHERS.map(w => pick('weather', w, weatherName(w))).join('')}</div>
        <h2>Thời gian</h2><div class="grid">${pick('time', 'auto', 'Tự trôi')}${PHASES.map(p => pick('time', p, phaseName(p))).join('')}</div>
        <p>Để tự đổi thì cứ gần một phút lại sang kiểu trời khác, và một ngày đêm dài khoảng 7 phút. Khi đang lái, bấm O để đổi thời tiết, I để tua tới buổi kế tiếp.</p>`)}
      ${panel('music', `
        <div class="player"><p data-now></p><div class="row"><button data-song="last" aria-label="Bài trước">⏮</button><button data-song="toggle" class="main" data-play></button><button data-song="next" aria-label="Bài sau">⏭</button><button data-flag="shuffle" aria-pressed="false">Trộn bài</button></div>${slider('music', 'Âm lượng nhạc')}</div>
        <div class="songs"></div>
        <p class="none">Bỏ file mp3 vào thư mục <code>public/music</code> của game rồi đọc lại.</p>
        <div class="row"><button data-song="read">Đọc lại thư mục nhạc</button></div>`)}
      ${panel('setup', `
        <h2>Âm thanh</h2>${slider('engine', 'Tiếng xe')}${slider('nature', 'Mưa, gió, sấm')}
        <h2>Lái và nhìn</h2>${slider('mouse', 'Độ nhạy chuột', 3, 0.2)}<div class="row"><button data-flag="assist" aria-pressed="false">Hỗ trợ giữ lái</button></div>
        <h2>Chất lượng hình</h2><div class="row">${pick('quality', 'auto', 'Tự động')}${QUALITIES.map(q => pick('quality', q, LOOKS[q].name)).join('')}</div>`)}
      ${panel('keys', `
        <dl>
          <dt>W A S D / mũi tên</dt><dd>Ga, phanh, đánh lái</dd><dt>Space</dt><dd>Phanh tay</dd>
          <dt>Di chuột</dt><dd>Nhìn quanh, lăn để gần / xa</dd><dt>C, B</dt><dd>Đổi góc nhìn, nhìn sau</dd>
          <dt>Esc hoặc G</dt><dd>Mở / đóng bảng này</dd><dt>P</dt><dd>Tự lái ngắm cảnh</dd>
          <dt>O, I</dt><dd>Đổi thời tiết, tua thời gian</dd><dt>K</dt><dd>Phát / dừng nhạc</dd><dt>&lt; &gt;</dt><dd>Bài trước, bài sau</dd>
          <dt>V, R</dt><dd>Đổi xe, đặt lại xe</dd><dt>L</dt><dd>Đổi tầng: trên cao / dưới thấp</dd><dt>N, T</dt><dd>Tên địa danh, hỗ trợ giữ lái</dd><dt>Q, M</dt><dd>Chất lượng hình, tắt tiếng</dd>
        </dl>
        <p>Tay cầm: RT ga, LT phanh, cần phải nhìn quanh, A phanh tay, Y góc nhìn, LB thời tiết, RB bài sau, Start mở bảng này.</p>
        <p>Tuyến đường, nhà và tên địa danh: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a> (ODbL). Tải dữ liệu: <a href="${root}map/city.json" download>nhà và phố</a>, <a href="${root}map/route.json" download>tuyến đường</a>. <a href="${root}licenses.md" target="_blank">Giấy phép phần mềm</a>. Màu nhà, phần lớn chiều cao nhà thấp và biển hàng quán chung là ước lượng của game.</p>`)}
      </div>
      <footer><button class="main" data-go="drive">Lái xe</button><button data-go="sightsee">Đi ngắm cảnh</button></footer>`;
    document.body.append(this.root);
    this.root.addEventListener('click', e => this.click((e.target as HTMLElement).closest('button')));
    this.root.addEventListener('input', e => {
      const box = e.target as HTMLInputElement, key = box.dataset.set as 'engine' | 'nature' | 'music' | 'mouse' | undefined; if (!key) return;
      settings[key] = Number(box.value); this.sync(); act.changed(key);
    });
    this.tab('trip'); this.sync();
  }

  private click(b: HTMLButtonElement | null): void {
    if (!b) return;
    const { act, settings } = this, { tab, level, dir, quality, place, car, weather, time, traffic, song, track, flag, go } = b.dataset;
    if (tab) this.tab(tab as Tab);
    if (car) act.car(car as CarId);
    if (level) this.level = level as StartLevel;
    if (dir) this.dir = Number(dir);
    if (place) this.at = Number(place);
    if (level || dir || place) {
      const d = this.at >= 0 ? this.departure(this.at) : null;
      // A bridge has no road below: the buttons then say where the car really is.
      if (d) this.level = d.level;
      this.mark(); if (d) act.place(d);
    }
    if (quality) act.quality(quality as Choice);
    if (weather) { settings.weather = weather as Settings['weather']; this.sync(); act.changed('weather'); }
    if (time) { settings.time = time as Settings['time']; this.sync(); act.changed('time'); }
    if (traffic) { settings.traffic = traffic as Amount; this.sync(); act.changed('traffic'); }
    if (flag) { const k = flag as 'shuffle' | 'assist'; settings[k] = !settings[k]; this.sync(); act.changed(k); }
    if (song) act.songs(song as 'toggle' | 'next' | 'last' | 'read');
    if (track) act.song(Number(track));
    if (go === 'drive') act.drive(); else if (go === 'sightsee') act.sightsee();
  }
  private departure(place: number): Departure {
    const p = this.places[place], on = (level: StartLevel) => p.from.find(f => f.level === level && f.dir === this.dir);
    return { ...(on(this.level) ?? on('deck')!), name: p.name };
  }

  get open(): boolean { return !this.root.hidden; }
  /** The list of places, once the map has come. */
  setPlaces(places: StartPlace[]): void {
    this.places = places;
    this.one('.places').replaceChildren(...places.map((p, i) => {
      const b = document.createElement('button'), km = document.createElement('small');
      b.dataset.place = String(i); b.textContent = p.name; km.textContent = `km ${((p.s - trackData.from) / 1000).toFixed(1).replace('.', ',')}${p.from.some(f => f.level === 'ground') ? '' : ' · chỉ trên cao'}`;
      b.append(km); return b;
    }));
    this.mark();
  }
  /** `now`: what is in use, shown next to "automatic". */
  setQuality(choice: Choice, now: Quality): void {
    this.press('quality', choice);
    this.one('[data-quality="auto"]').textContent = choice === 'auto' ? `Tự động (${LOOKS[now].name.toLowerCase()})` : 'Tự động';
  }
  setCar(id: CarId): void { this.press('car', id); }
  /** The list of songs and what plays. */
  setSongs(songs: Song[], at: number, playing: boolean): void {
    const box = this.one('.songs');
    if (box.childElementCount !== songs.length || songs.some((s, i) => box.children[i].textContent !== s.title)) box.replaceChildren(...songs.map((s, i) => { const b = document.createElement('button'); b.dataset.track = String(i); b.textContent = s.title; return b; }));
    [...box.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === at)));
    this.one('[data-now]').textContent = songs[at]?.title ?? 'Chưa có bài hát nào';
    this.one('[data-play]').textContent = playing ? 'Dừng' : 'Phát'; this.one('.none').hidden = songs.length > 0;
    for (const b of this.root.querySelectorAll<HTMLButtonElement>('.player [data-song]')) b.disabled = !songs.length;
  }
  /** Show the settings as they are now. */
  sync(): void {
    const { settings } = this;
    for (const box of this.root.querySelectorAll<HTMLInputElement>('[data-set]')) {
      const v = settings[box.dataset.set as 'engine' | 'nature' | 'music' | 'mouse'];
      box.value = String(v); (box.nextElementSibling as HTMLOutputElement).value = `${Math.round(v * 100)}%`;
    }
    for (const b of this.root.querySelectorAll<HTMLElement>('[data-flag]')) b.setAttribute('aria-pressed', String(settings[b.dataset.flag as 'shuffle' | 'assist']));
    this.press('weather', settings.weather); this.press('time', settings.time); this.press('traffic', settings.traffic);
  }

  /** Open with the level and direction the car has now. `begun`: a drive is waiting to go on. */
  show(level: StartLevel, dir: number, begun: boolean, tab: Tab = 'trip'): void {
    this.level = level; this.dir = dir < 0 ? -1 : 1; if (begun) this.at = -1; this.mark(); this.tab(tab);
    this.one('[data-go="drive"]').textContent = begun ? 'Lái tiếp' : 'Lái xe';
    this.root.hidden = false; this.one('[data-go="drive"]').focus();
  }
  /** Mark a start as chosen, without going there: Mai Dịch when none is named. */
  choose(place = this.places.findIndex(p => p.name === 'Mai Dịch')): Departure { this.at = place; this.mark(); return this.departure(place); }
  hide(): void { this.root.hidden = true; (document.activeElement as HTMLElement | null)?.blur(); }

  nav(n: Nav): void {
    if (n === 'back') { this.act.back(); return; }
    const at = document.activeElement as HTMLElement | null;
    // A start has been taken: the next press drives, however long the list.
    if (n === 'ok') { at?.click(); if (at?.dataset.place) this.one('[data-go="drive"]').focus(); return; }
    if (at instanceof HTMLInputElement && (n === 'left' || n === 'right')) { if (n === 'left') at.stepDown(); else at.stepUp(); at.dispatchEvent(new Event('input', { bubbles: true })); return; }
    // The nearest control that way on the screen.
    const all = [...this.root.querySelectorAll<HTMLElement>('button:not(:disabled), input')].filter(b => b.offsetParent), here = (at && all.includes(at) ? at : all[0]).getBoundingClientRect();
    // From outside the scrolled panels only what shows there counts: rows scrolled away lie under the buttons below.
    const panels = this.one('.panels'), view = panels.getBoundingClientRect(), outside = !(at && panels.contains(at));
    const middle = (r: DOMRect) => [r.left + r.width / 2, r.top + r.height / 2], [x, y] = middle(here), sideways = n === 'left' || n === 'right', sign = n === 'right' || n === 'down' ? 1 : -1;
    let best = Infinity, found: HTMLElement | null = null;
    for (const b of all) {
      const [bx, by] = middle(b.getBoundingClientRect());
      if (outside && panels.contains(b) && (by < view.top || by > view.bottom)) continue;
      const along = (sideways ? bx - x : by - y) * sign, across = Math.abs(sideways ? by - y : bx - x);
      if (b === at || along < 4 || (sideways && across > here.height / 2)) continue;
      const away = along + across * (sideways ? 1 : 0.3); if (away < best) { best = away; found = b; }
    }
    found?.focus();
  }
  private tab(tab: Tab): void {
    for (const b of this.root.querySelectorAll<HTMLElement>('[data-tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
    for (const p of this.root.querySelectorAll<HTMLElement>('[data-panel]')) p.hidden = p.dataset.panel !== tab;
    if (tab === 'music') this.act.songs('read');
  }
  private one(what: string): HTMLElement { return this.root.querySelector<HTMLElement>(what)!; }
  private press(group: string, value: string | number): void { for (const b of this.root.querySelectorAll<HTMLElement>(`[data-${group}]`)) b.setAttribute('aria-pressed', String(b.dataset[group] === String(value))); }
  private mark(): void { this.press('level', this.level); this.press('dir', this.dir); this.press('place', this.at); }
}
