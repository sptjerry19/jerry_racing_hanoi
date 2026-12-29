import { describe, expect, it } from 'vitest';
import { following, songsOf, titleOf } from '../src/audio/songs';
import { DEFAULTS, readSettings } from '../src/core/Settings';

describe('songs from a folder', () => {
  it('takes sound files only, in the order a person expects', () => {
    expect(songsOf(['10 b.mp3', '2 a.MP3', 'bìa.jpg', '.ẩn.mp3', 'list.json', 'Đêm.flac', 'c.m4a']).map(s => s.file)).toEqual(['2 a.MP3', '10 b.mp3', 'c.m4a', 'Đêm.flac']);
  });
  it('makes titles from file names', () => {
    expect(titleOf('03 - Hà_Nội  đêm.mp3')).toBe('Hà Nội đêm'); expect(titleOf('12. Mưa.mp3')).toBe('Mưa'); expect(titleOf('1999.mp3')).toBe('1999'); expect(titleOf('24 giờ.mp3')).toBe('24 giờ'); expect(titleOf('a.b & c #1.mp3')).toBe('a.b & c #1');
  });
  it('goes round the list both ways', () => { expect(following(2, 3, 1, false, 0)).toBe(0); expect(following(0, 3, -1, false, 0)).toBe(2); expect(following(0, 1, 1, true, 0.9)).toBe(0); });
  it('never shuffles to the same song', () => { for (let at = 0; at < 4; at++) { const seen = new Set<number>(); for (let r = 0; r < 1; r += 0.05) seen.add(following(at, 4, 1, true, r)); expect(seen.has(at)).toBe(false); expect(seen.size).toBe(3); } });
});

describe('kept settings', () => {
  it('survive a round trip', () => { const mine = { ...DEFAULTS, music: 0.3, mouse: 2, shuffle: true, weather: 'rain' as const, time: 'night' as const, traffic: 'busy' as const }; expect(readSettings(JSON.stringify(mine))).toEqual(mine); });
  it('fall back to what is sensible when damaged or old', () => {
    for (const text of [null, '', '{', 'null', '5', '[]', '{"music":"loud","weather":"snow","time":7,"traffic":"full","assist":1}']) expect(readSettings(text)).toEqual(DEFAULTS);
    expect(readSettings('{"music":9,"mouse":-4}')).toMatchObject({ music: 1, mouse: 0.2 });
  });
});
