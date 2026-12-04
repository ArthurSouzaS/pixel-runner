import { describe, expect, it } from 'vitest';
import { TRACKS } from '../src/logic/jukebox';
import { WORLD_SONGS } from '../src/audio/songs';

describe('jukebox', () => {
  it('toda música da lista existe', () => {
    for (const tr of TRACKS) expect(tr.song in WORLD_SONGS, tr.song).toBe(true);
  });
  it('começo do jogo: só as músicas de menu, vila, mapa, mundo 1 e créditos', () => {
    const p = { unlockedLevels: 1, bestTimes: {}, storySeen: [] };
    expect(TRACKS.filter((t) => t.open(p)).map((t) => t.song)).toEqual(['menu', 'village', 'worldmap', 'world1', 'credits']);
  });
  it('chegar ao chefe libera a música da luta', () => {
    const p = { unlockedLevels: 5, bestTimes: {}, storySeen: [] };
    expect(TRACKS.find((t) => t.song === 'boss1')!.open(p)).toBe(true);
    expect(TRACKS.find((t) => t.song === 'world2')!.open(p)).toBe(false);
  });
});
