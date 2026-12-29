import { clamp } from '../core/math';
import { following, type Song, songsOf } from './songs';

const ROOT = `${import.meta.env.BASE_URL}music/`;
const LAST = 'vd3.song';

/** Plays the songs of the folder public/music one after the other. The list is read again now and then, so new files turn up by themselves. */
export class Music {
  songs: Song[] = [];
  at = 0;
  shuffle = false;
  /** Called when the song, the list or playing changes. */
  onChange: (() => void) | null = null;
  /** The player wants to hear music. */
  wanted = false;
  private readonly player = new Audio();
  private readonly past: string[] = [];
  /** Songs in a row that could not be played. */
  private failed = 0;
  private held = false;

  constructor() {
    this.player.preload = 'auto';
    this.player.addEventListener('ended', () => void this.refresh().then(() => this.skip(1)));
    this.player.addEventListener('playing', () => { this.failed = 0; this.onChange?.(); });
    this.player.addEventListener('pause', () => this.onChange?.());
    this.player.addEventListener('error', () => { if (this.player.src && this.wanted && ++this.failed < this.songs.length) this.skip(1); else { this.wanted = false; this.onChange?.(); } });
    const media = navigator.mediaSession;
    media?.setActionHandler('play', () => this.play()); media?.setActionHandler('pause', () => this.stop());
    media?.setActionHandler('nexttrack', () => this.skip(1)); media?.setActionHandler('previoustrack', () => this.skip(-1));
  }

  get song(): Song | null { return this.songs[this.at] ?? null; }
  get playing(): boolean { return this.wanted && !this.player.paused; }
  /** Share of the song that has been played. */
  get progress(): number { return this.player.duration ? this.player.currentTime / this.player.duration : 0; }
  set volume(v: number) { this.player.volume = clamp(v, 0, 1) ** 1.6; }
  set muted(v: boolean) { this.player.muted = v; }

  /** Read the folder again. The song that plays goes on. */
  async refresh(): Promise<void> {
    try {
      const answer = await fetch(`${ROOT}list.json`, { cache: 'no-store' });
      if (!answer.ok) return;
      const songs = songsOf(await answer.json() as string[]), now = this.song?.file ?? remembered(), changed = songs.length !== this.songs.length || songs.some((s, i) => s.file !== this.songs[i].file);
      this.songs = songs; this.at = Math.max(0, songs.findIndex(s => s.file === now));
      if (changed) this.onChange?.();
    } catch { /* no list: no music */ }
  }

  /** Go on with the song, or begin one of the list. */
  play(at = this.at): void {
    const song = this.songs[at];
    if (!song) return;
    this.wanted = true;
    const src = new URL(ROOT + encodeURIComponent(song.file), location.href).href;
    if (this.player.src !== src) {
      if (this.player.src && this.songs[this.at]) this.past.push(this.songs[this.at].file);
      this.player.src = src; this.at = at;
      try { localStorage.setItem(LAST, song.file); } catch { /* not kept */ }
      if (navigator.mediaSession && window.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title: song.title, artist: 'VĐ3 Racing' });
    }
    this.player.play().catch((e: DOMException) => { if (e.name === 'NotAllowedError') { this.wanted = false; this.onChange?.(); } });
    this.onChange?.();
  }
  stop(): void { this.wanted = false; this.player.pause(); this.onChange?.(); }
  toggle(): void { if (this.playing) this.stop(); else this.play(); }
  skip(by: 1 | -1): void {
    if (!this.songs.length) return;
    const before = by < 0 && this.shuffle ? this.songs.findIndex(s => s.file === this.past.at(-1)) : -1;
    if (before >= 0) { this.past.pop(); this.play(before); this.past.pop(); return; }
    const next = following(this.at, this.songs.length, by, this.shuffle, Math.random());
    if (next === this.at) this.player.currentTime = 0;
    this.play(next);
  }
  /** Silence while the tab is hidden; the song goes on afterwards. */
  hold(on: boolean): void {
    if (on && this.playing) { this.held = true; this.player.pause(); } else if (!on && this.held) { this.held = false; if (this.wanted) void this.player.play().catch(() => { /* the next key press starts it */ }); }
  }
}
function remembered(): string | null { try { return localStorage.getItem(LAST); } catch { return null; } }
