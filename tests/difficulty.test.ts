import { describe, expect, it } from 'vitest';
import { MAX_DIFFICULTY, storyDifficulty } from '../src/logic/difficulty';

describe('dificuldade dos inimigos', () => {
  it('começa em 1 e sobe pouco dentro do mundo', () => {
    expect(storyDifficulty(0)).toBe(1);
    expect(storyDifficulty(4)).toBeCloseTo(1.32);
    expect(storyDifficulty(5)).toBeCloseTo(1.08);
  });

  it('nunca passa do teto, mesmo nas últimas fases (antes chegava a quase 7x)', () => {
    for (let i = 0; i < 50; i++) expect(storyDifficulty(i)).toBeLessThanOrEqual(MAX_DIFFICULTY);
    expect(storyDifficulty(49)).toBe(MAX_DIFFICULTY);
    expect(storyDifficulty(200)).toBeLessThanOrEqual(MAX_DIFFICULTY);
  });
});
