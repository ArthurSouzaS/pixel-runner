import { describe, expect, it } from 'vitest';
import { emptyStats } from '../src/logic/stats';
import { AVAILABLE_TROPHIES, TROPHIES, earnedTrophies } from '../src/logic/trophies';

describe('prateleira de troféus', () => {
  const base = { stats: emptyStats(), unlockedLevels: 1, abilities: [], storySeen: [], achievements: [] };
  it('começa vazia num jogo novo', () => expect(earnedTrophies(base)).toEqual([]));
  it('vai enchendo com o progresso', () => {
    expect(earnedTrophies({ ...base, unlockedLevels: 6 })).toEqual(['world1']);
    const stats = { ...emptyStats(), bossCore: 1, bossStorm: 1, bossEclipse: 1 };
    const all = earnedTrophies({ stats, unlockedLevels: 25, abilities: ['a', 'b', 'c'], storySeen: ['world4', 'world5', 'world6', 'world7', 'world8', 'world9', 'world10', 'world11', 'secret-cleared:orelha', 'secret-cleared:vulto', 'secret-cleared:magma', 'secret-cleared:reflexo', 'secret-cleared:bonus-1', 'secret-cleared:bonus-2', 'secret-cleared:bonus-3', 'hard-complete', 'stars-all', 'rush-cleared'], achievements: Array.from({ length: 20 }, (_, i) => `a${i}`) });
    expect(all).toHaveLength(AVAILABLE_TROPHIES.length);
    // Três prateleiras de 10, agora todas preenchidas (sem lugares "em breve").
    expect(TROPHIES).toHaveLength(30);
    expect(TROPHIES.some((t) => t.soon)).toBe(false);
  });
});
